// screens/profile/ProfileScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import React, { FC, useCallback, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Switch,
  ScrollView,
  Modal,
  Pressable,
  ActivityIndicator,
  Alert,
  TextInput,
} from "react-native";
import { AuthStackParamList } from "../../types/navigation";
import { signOut } from "firebase/auth";
import { auth, db } from "../../config/firebase";
import { useDispatch, useSelector } from "react-redux";
import {
  clearUserData,
  setImageUrl,
  setDisplayName as setDisplayNameRedux,
} from "../../store/reducers/userSlice";
import { RootState } from "../../store/store";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { setAutoSaveToGallery } from "../../store/reducers/settingsSlice";
import AppheaderText from "../../components/ui/AppheaderText";
import UserBadge from "../../components/ui/UserBadge";
import AppText from "../../components/ui/AppText";
import { s, vs } from "react-native-size-matters";
import {
  FontAwesome6,
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { formatDate } from "../../utils/formatDate";
import { AppColors } from "../../styles/colors";
import * as ImagePicker from "expo-image-picker";

import {
  getUserProfilePhotoMeta,
  addUploadedProfilePhoto,
  setCurrentProfilePhoto,
  PROFILE_PHOTO_MAX_UPLOADS,
} from "../../api/profilePhotos";
import { uploadToCloudinaryUserProfile } from "../../api/cloudinary/cloudinaryProfile";
import Avatar from "../../components/ui/Avatar";

import {
  propagateUserSnapshotToMapScans,
  propagateUserSnapshotToMapScanComments,
} from "../../api/fetch-firebase-docs/mapScansProfileSync";
import { updateUserDocProfile } from "../../api/fetch-firebase-docs/user/updateUserDocProfile";

import { addDoc, collection, serverTimestamp } from "firebase/firestore";

const DEFAULT_AVATAR =
  "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png";

function isIndexError(e: any) {
  const msg = String(e?.message ?? e);
  return (
    msg.includes("requires a COLLECTION_GROUP") ||
    msg.includes("requires an index") ||
    msg.includes("COLLECTION_GROUP_ASC")
  );
}

const ProfileScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const dispatch = useDispatch();

  const { uid, role, displayName, imageUrl, email, creationTime } = useSelector(
    (state: RootState) => state.userSlice as any,
  );

  const autoSaveToGallery = useSelector(
    (state: RootState) => state.settingsSlice.autoSaveToGallery,
  );

  // local UI image
  const [localImageUrl, setLocalImageUrl] = useState<string | null>(
    imageUrl ?? null,
  );

  // screen-level loader
  const [openingModal, setOpeningModal] = useState(false);

  // Photo modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [savedUrls, setSavedUrls] = useState<string[]>([]);
  const [uploadCount, setUploadCount] = useState<number>(0);

  // Name modal state
  const [nameOpen, setNameOpen] = useState(false);
  const [nameLoading, setNameLoading] = useState(false);
  const [draftName, setDraftName] = useState<string>(displayName ?? "");

  // Expert application
  const [expertApplying, setExpertApplying] = useState(false);

  const remaining = Math.max(0, PROFILE_PHOTO_MAX_UPLOADS - uploadCount);
  const isExpert = role === "expert";
  const roleLabel = isExpert ? "Expert" : "Explorer";

  const avatarUri = useMemo(() => {
    return localImageUrl ?? imageUrl ?? null;
  }, [localImageUrl, imageUrl]);

  const loadProfilePhotos = useCallback(async () => {
    if (!uid) return;
    setPickerLoading(true);
    try {
      const meta = await getUserProfilePhotoMeta(uid);
      setSavedUrls(meta.profilePhotoUrls ?? []);
      setUploadCount(meta.profilePhotoUploadCount ?? 0);
    } catch (e: any) {
      console.log("loadProfilePhotos error:", e?.message ?? e);
    } finally {
      setPickerLoading(false);
    }
  }, [uid]);

  const openPhotoModal = useCallback(async () => {
    if (!uid) return;

    setOpeningModal(true);
    try {
      setPickerOpen(true);
      await loadProfilePhotos();
    } finally {
      setOpeningModal(false);
    }
  }, [uid, loadProfilePhotos]);

  const closePhotoModal = useCallback(() => {
    setPickerOpen(false);
  }, []);

  const openNameModal = useCallback(() => {
    setOpeningModal(true);
    requestAnimationFrame(() => {
      setDraftName(displayName ?? "");
      setNameOpen(true);
      setOpeningModal(false);
    });
  }, [displayName]);

  const closeNameModal = useCallback(() => {
    setNameOpen(false);
  }, []);

  const trySyncComments = useCallback(
    async (nextDisplayName: string, nextPhotoURL: string) => {
      if (!uid) return;

      const res = await propagateUserSnapshotToMapScanComments({
        uid,
        displayName: nextDisplayName || "Unknown",
        photoURL: nextPhotoURL || DEFAULT_AVATAR,
        role: (role ?? "regular") as "regular" | "expert",
        email: email ?? "N/A",
      });

      if (!res.ok) {
        Alert.alert(
          "Profile updated",
          `Profile updated but comment sync failed: ${res.message}`,
        );
        return;
      }
    },
    [uid, role, email],
  );

  //  FULL FIXED
  const handlePickExisting = useCallback(
    async (url: string) => {
      if (!uid) return;

      setPickerLoading(true);
      try {
        await setCurrentProfilePhoto(uid, url);

        await updateUserDocProfile({ uid, photoURL: url });

        //  update post cards
        await propagateUserSnapshotToMapScans({
          uid,
          username: displayName ?? "Unknown",
          photoURL: url,
          role: (role ?? "regular") as "regular" | "expert",
        });

        //  non-blocking comment sync
        await trySyncComments(displayName ?? "Unknown", url);

        setLocalImageUrl(url);
        dispatch(setImageUrl(url));
        closePhotoModal();
      } catch (e: any) {
        Alert.alert("Oops", e?.message ?? "Failed to update profile photo.");
      } finally {
        setPickerLoading(false);
      }
    },
    [uid, closePhotoModal, dispatch, displayName, role, trySyncComments],
  );

  //  FULL FIXED
  const handleUploadNew = useCallback(async () => {
    if (!uid) return;

    if (uploadCount >= PROFILE_PHOTO_MAX_UPLOADS) {
      Alert.alert(
        "Limit reached",
        `You already used ${PROFILE_PHOTO_MAX_UPLOADS}/${PROFILE_PHOTO_MAX_UPLOADS} profile uploads.`,
      );
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Please allow photo library access.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled) return;

    const uri = result.assets?.[0]?.uri;
    if (!uri) return;

    setPickerLoading(true);
    try {
      const uploaded = await uploadToCloudinaryUserProfile(uri, uid);

      const updated = await addUploadedProfilePhoto({
        uid,
        newUrl: uploaded.secureUrl,
      });

      await updateUserDocProfile({ uid, photoURL: uploaded.secureUrl });

      //  update post cards
      await propagateUserSnapshotToMapScans({
        uid,
        username: displayName ?? "Unknown",
        photoURL: uploaded.secureUrl,
        role: (role ?? "regular") as "regular" | "expert",
      });

      //  non-blocking comment sync
      await trySyncComments(displayName ?? "Unknown", uploaded.secureUrl);

      setLocalImageUrl(uploaded.secureUrl);
      dispatch(setImageUrl(uploaded.secureUrl));

      setSavedUrls(updated.profilePhotoUrls);
      setUploadCount(updated.profilePhotoUploadCount);

      Alert.alert(
        "Profile updated",
        `You have ${Math.max(
          0,
          PROFILE_PHOTO_MAX_UPLOADS - updated.profilePhotoUploadCount,
        )}/${PROFILE_PHOTO_MAX_UPLOADS} uploads remaining.`,
      );

      closePhotoModal();
    } catch (e: any) {
      if (String(e?.message).includes("PROFILE_UPLOAD_LIMIT_REACHED")) {
        Alert.alert(
          "Limit reached",
          `You already used ${PROFILE_PHOTO_MAX_UPLOADS}/${PROFILE_PHOTO_MAX_UPLOADS} profile uploads.`,
        );
      } else {
        Alert.alert("Upload failed", e?.message ?? "Something went wrong.");
      }
    } finally {
      setPickerLoading(false);
    }
  }, [
    uid,
    uploadCount,
    closePhotoModal,
    dispatch,
    displayName,
    role,
    trySyncComments,
  ]);

  //  FULL FIXED
  const handleSaveDisplayName = useCallback(async () => {
    if (!uid) return;

    const nextName = (draftName ?? "").trim();
    if (!nextName) {
      Alert.alert("Invalid name", "Please enter a display name.");
      return;
    }

    setNameLoading(true);
    try {
      await updateUserDocProfile({ uid, displayName: nextName });

      const photoToUse = (localImageUrl ?? imageUrl ?? DEFAULT_AVATAR).trim();

      //  update post cards
      await propagateUserSnapshotToMapScans({
        uid,
        username: nextName,
        photoURL: photoToUse,
        role: (role ?? "regular") as "regular" | "expert",
      });

      //  non-blocking comment sync
      await trySyncComments(nextName, photoToUse);

      dispatch(setDisplayNameRedux(nextName));
      Alert.alert("Updated", "Your display name has been updated.");
      closeNameModal();
    } catch (e: any) {
      Alert.alert("Oops", e?.message ?? "Failed to update display name.");
    } finally {
      setNameLoading(false);
    }
  }, [
    uid,
    draftName,
    localImageUrl,
    imageUrl,
    role,
    trySyncComments,
    dispatch,
    closeNameModal,
  ]);

  //  NEW: Apply for expert role (only for regular users)
  const handleApplyForExpert = useCallback(async () => {
    if (!uid) return;
    if (isExpert) {
      Alert.alert("You're already an Expert", "No action needed.");
      return;
    }

    Alert.alert(
      "Apply for Expert",
      "Submit an application to become an Expert?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Submit",
          onPress: async () => {
            setExpertApplying(true);
            try {
              // Store a simple request doc (no undefined fields)
              await addDoc(collection(db, "expert_applications"), {
                uid,
                displayName: (displayName ?? "Unknown").trim() || "Unknown",
                email: (email ?? "N/A").trim() || "N/A",
                currentRole: "regular",
                status: "pending",
                createdAt: serverTimestamp(),
              });

              Alert.alert(
                "Submitted",
                "Your application has been submitted. Please wait for review.",
              );
            } catch (e: any) {
              Alert.alert(
                "Oops",
                e?.message ?? "Failed to submit expert application.",
              );
            } finally {
              setExpertApplying(false);
            }
          },
        },
      ],
    );
  }, [uid, isExpert, displayName, email]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      await GoogleSignin.signOut();

      dispatch(clearUserData());
      await AsyncStorage.removeItem("userData");

      navigation.reset({
        index: 0,
        routes: [
          {
            name: "AuthStack",
            state: { index: 0, routes: [{ name: "SignInScreen" }] },
          },
        ],
      });
    } catch (error) {
      console.log("Logout error:", error);
    }
  };

  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
      {openingModal && (
        <View style={styles.openingOverlay}>
          <View style={styles.openingCard}>
            <ActivityIndicator />
            <Text style={styles.openingText}>Opening…</Text>
          </View>
        </View>
      )}

      {/* Header */}
      <View style={{ position: "absolute", top: s(20), padding: s(20) }}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={30} color="black" />
        </TouchableOpacity>
      </View>

      <View style={styles.container}>
        {/* Profile image */}
        <View style={{ alignItems: "center", gap: 6 }}>
          <Pressable onPress={openPhotoModal}>
            <Avatar uri={avatarUri} size={100} />
          </Pressable>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <UserBadge role={role} size="xs" style={{ marginBottom: s(2) }} />
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                fontSize: 16,
                color: "black",
              }}
            >
              {displayName}
            </AppText>
          </View>

          <AppText>{email}</AppText>
        </View>

        {/* User Info */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
              Profile Information
            </Text>

            <TouchableOpacity onPress={openNameModal}>
              <Ionicons name="pencil" size={20} color="#569033" />
            </TouchableOpacity>
          </View>

          <View style={{ marginTop: s(20) }}>
            <View>
              <Text style={styles.sub}>Username</Text>
              <Text style={styles.title}>{displayName}</Text>
            </View>

            <View>
              <Text style={styles.sub}>Email</Text>
              <Text style={styles.title}>{email}</Text>
            </View>

            <View>
              <Text style={styles.sub}>Joined In</Text>
              <Text style={styles.title}>{formatDate(creationTime)}</Text>
            </View>

            <View>
              <Text style={styles.sub}>Role</Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <UserBadge role={role} size="xs" />
                <Text
                  style={[
                    styles.title,
                    { color: isExpert ? "#0081dd" : "#569033" },
                  ]}
                >
                  {roleLabel}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Settings */}
        <View>
          <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
            Settings
          </Text>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Auto-save photos</Text>
            <Text style={styles.sub}>Save camera shots to your gallery.</Text>
          </View>

          <Switch
            style={{ transform: [{ scale: 1 }] }}
            value={autoSaveToGallery}
            onValueChange={(v) => {
              dispatch(setAutoSaveToGallery(v));
            }}
            trackColor={{ false: "#ccc", true: "#A5D6A7" }}
            thumbColor={autoSaveToGallery ? "#2E7D32" : "#f4f3f4"}
            ios_backgroundColor="#ccc"
          />
        </View>

        {/*  NEW SETTING: Apply for Expert */}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {isExpert ? "Expert status" : "Apply for Expert role"}
            </Text>
            <Text style={styles.sub}>
              {isExpert
                ? "You are already an Expert."
                : "Submit an application to become an Expert reviewer."}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleApplyForExpert}
            disabled={isExpert || expertApplying}
            style={[
              styles.applyBtn,
              (isExpert || expertApplying) && { opacity: 0.6 },
            ]}
          >
            {expertApplying ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Ionicons
                  name={isExpert ? "checkmark-circle" : "paper-plane-outline"}
                  size={18}
                  color="white"
                />
                <Text style={styles.applyBtnText}>
                  {isExpert ? "Expert" : "Apply"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Support */}
        <View>
          <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
            Support
          </Text>
        </View>

        <View style={styles.supportCard}>
          <TouchableOpacity>
            <View style={styles.supportRow}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <FontAwesome6
                  name="hand-holding-heart"
                  size={20}
                  color="black"
                />
                <Text style={styles.title}>Encourage Us</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="black" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity>
            <View style={styles.supportRow}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <FontAwesome6 name="circle-question" size={20} color="black" />
                <Text style={styles.title}>Help</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="black" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity>
            <View style={[styles.supportRow, { borderBottomWidth: 0 }]}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <MaterialCommunityIcons name="email" size={20} color="black" />
                <Text style={styles.title}>Email Us</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="black" />
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <AppheaderText style={{ color: "white" }}>Logout</AppheaderText>
        </TouchableOpacity>
      </View>

      {/* Display Name Modal */}
      <Modal
        visible={nameOpen}
        transparent
        animationType="fade"
        onRequestClose={closeNameModal}
      >
        <Pressable style={styles.modalBackdrop} onPress={closeNameModal}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={{ fontFamily: "Poppins-Bold", fontSize: 16 }}>
                Edit Display Name
              </Text>
              <TouchableOpacity onPress={closeNameModal}>
                <Ionicons name="close" size={22} color="black" />
              </TouchableOpacity>
            </View>

            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Enter display name"
              autoCapitalize="words"
              style={styles.input}
              editable={!nameLoading}
            />

            <TouchableOpacity
              onPress={handleSaveDisplayName}
              disabled={nameLoading}
              style={[styles.saveBtn, nameLoading && { opacity: 0.6 }]}
            >
              {nameLoading ? (
                <ActivityIndicator color="white" />
              ) : (
                <>
                  <Ionicons name="checkmark" size={18} color="white" />
                  <Text style={{ color: "white", fontFamily: "Poppins-Bold" }}>
                    Save
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Photo Picker Modal */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={closePhotoModal}
      >
        <Pressable style={styles.modalBackdrop} onPress={closePhotoModal}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={{ fontFamily: "Poppins-Bold", fontSize: 16 }}>
                Profile Photo
              </Text>
              <TouchableOpacity onPress={closePhotoModal}>
                <Ionicons name="close" size={22} color="black" />
              </TouchableOpacity>
            </View>

            <Text style={[styles.sub, { marginTop: s(6) }]}>
              Uploads used: {uploadCount}/{PROFILE_PHOTO_MAX_UPLOADS} •
              Remaining: {remaining}
            </Text>

            {pickerLoading ? (
              <View style={{ paddingVertical: s(18), alignItems: "center" }}>
                <ActivityIndicator />
              </View>
            ) : (
              <>
                {savedUrls.length > 0 ? (
                  <ScrollView
                    style={{ maxHeight: vs(260), marginTop: s(10) }}
                    showsVerticalScrollIndicator={false}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: s(10),
                      }}
                    >
                      {savedUrls.map((url) => (
                        <TouchableOpacity
                          key={url}
                          onPress={() => handlePickExisting(url)}
                        >
                          <Avatar
                            uri={url}
                            size={78}
                            style={{ borderRadius: s(12) } as any}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[styles.sub, { marginTop: s(10) }]}>
                      Tap a photo to use it.
                    </Text>
                  </ScrollView>
                ) : (
                  <View style={{ marginTop: s(14) }}>
                    <Text style={styles.sub}>
                      No saved profile photos yet. You can upload up to{" "}
                      {PROFILE_PHOTO_MAX_UPLOADS} photos.
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleUploadNew}
                  disabled={
                    uploadCount >= PROFILE_PHOTO_MAX_UPLOADS || pickerLoading
                  }
                  style={[
                    styles.uploadBtn,
                    uploadCount >= PROFILE_PHOTO_MAX_UPLOADS && {
                      opacity: 0.5,
                    },
                  ]}
                >
                  <Ionicons
                    name="cloud-upload-outline"
                    size={18}
                    color="white"
                  />
                  <Text style={{ color: "white", fontFamily: "Poppins-Bold" }}>
                    Upload new photo
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: s(16),
    gap: s(12),
    alignItems: "center",
    paddingVertical: s(40),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(12),
    padding: s(12),
    borderRadius: s(12),
    backgroundColor: "white",
  },
  title: { fontFamily: "Poppins-Bold" },
  sub: { opacity: 0.6, fontSize: s(14) },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  supportCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: s(12),
    paddingHorizontal: s(12),
  },
  supportRow: {
    width: "100%",
    height: vs(50),
    borderBottomWidth: 1,
    borderColor: "#eee",
    justifyContent: "space-between",
    paddingHorizontal: s(12),
    flexDirection: "row",
    alignItems: "center",
  },

  logoutBtn: {
    width: "100%",
    height: vs(50),
    marginVertical: s(40),
    borderWidth: 2,
    borderColor: AppColors.button,
    borderRadius: s(12),
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: AppColors.button,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: s(16),
  },
  modalCard: {
    backgroundColor: "white",
    borderRadius: s(16),
    padding: s(14),
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  uploadBtn: {
    marginTop: s(14),
    height: vs(44),
    borderRadius: s(12),
    backgroundColor: "#569033",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: s(8),
  },

  //  NEW: apply button
  applyBtn: {
    height: vs(40),
    paddingHorizontal: s(12),
    borderRadius: s(12),
    backgroundColor: "#1DA1F2",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: s(6),
  },
  applyBtnText: {
    color: "white",
    fontFamily: "Poppins-Bold",
  },

  input: {
    marginTop: s(12),
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: s(12),
    paddingHorizontal: s(12),
    paddingVertical: s(10),
    fontFamily: "Poppins-Regular",
  },

  saveBtn: {
    marginTop: s(12),
    height: vs(44),
    borderRadius: s(12),
    backgroundColor: "#569033",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: s(8),
  },

  openingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    backgroundColor: "rgba(0,0,0,0.20)",
    justifyContent: "center",
    alignItems: "center",
  },
  openingCard: {
    backgroundColor: "white",
    paddingVertical: s(14),
    paddingHorizontal: s(16),
    borderRadius: s(14),
    flexDirection: "row",
    alignItems: "center",
    gap: s(10),
  },
  openingText: {
    fontFamily: "Poppins-Bold",
    opacity: 0.8,
  },
});

export default ProfileScreen;
