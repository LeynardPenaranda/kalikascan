import React, { FC, useEffect, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Keyboard,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";
import ResultImageCarousel from "./ResultImageCarousel";
import { AppColors } from "../../styles/colors";
import AppheaderText from "../ui/AppheaderText";
import AppText from "../ui/AppText";
import ImageMapCarousel from "../../screens/map/ImageMapCarousel";
import Dropdown from "./Dropdown";
import SynonymsSection from "./SynonymsSection";

import useLocation from "../../hooks/useLocation";
import { auth } from "../../config/firebase";
import {
  saveMapScan,
  buildUniquePostKey,
  hasUserPostedScan,
} from "../../api/fetch-firebase-docs/mapScans";
import { useAlert } from "../../hooks/useAlert";

const ResultScreen: FC = () => {
  const navigation = useNavigation<any>();
  const { showAlert } = useAlert();

  const lastScan = useSelector((s: RootState) => s.scanImagesSlice.lastScan);
  const Plantsummary = lastScan?.summary;
  const PlantDescription = Plantsummary?.topSuggestion;

  const { latitude, longitude, errorMsg } = useLocation();
  const scanLocation = lastScan?.location;
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [posting, setPosting] = useState(false);
  const [barangay, setBarangay] = useState("");
  const [purok, setPurok] = useState("");
  const [hasPosted, setHasPosted] = useState(false);
  const [checkingPosted, setCheckingPosted] = useState(false);

  const images = useMemo(() => Plantsummary?.imageUrls ?? [], [Plantsummary]);

  const goHomeAndReset = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  useEffect(() => {
    let alive = true;

    const run = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid || !Plantsummary) {
        if (alive) setHasPosted(false);
        return;
      }

      try {
        if (alive) setCheckingPosted(true);

        const uniquePostKey = buildUniquePostKey({
          uid,
          summary: Plantsummary,
        });

        const already = await hasUserPostedScan({
          uid,
          uniquePostKey,
        });

        if (alive) setHasPosted(already);
      } catch {
        if (alive) setHasPosted(false);
      } finally {
        if (alive) setCheckingPosted(false);
      }
    };

    run();

    return () => {
      alive = false;
    };
  }, [Plantsummary]);

  const openPostModal = () => {
    if (posting || hasPosted || checkingPosted) return;
    setIsPostModalOpen(true);
  };

  const closePostModal = () => {
    if (posting) return;
    setIsPostModalOpen(false);
    setCaption("");
    setBarangay("");
    setPurok("");
  };

  const handleConfirmPost = async () => {
    if (posting || hasPosted || checkingPosted) return;

    try {
      const uid = auth.currentUser?.uid;

      if (!uid) {
        showAlert({
          type: "danger",
          message: "Not logged in",
          description: "Please sign in to post to the map.",
        });
        return;
      }

      if (errorMsg) {
        showAlert({
          type: "danger",
          message: "Location error",
          description: errorMsg,
        });
        return;
      }

      if (!Plantsummary) {
        showAlert({
          type: "danger",
          message: "No scan result",
          description: "There is no scan result to post.",
        });
        return;
      }

      if (!scanLocation) {
        showAlert({
          type: "warning",
          message: "Location missing",
          description: "No saved scan location found. Please rescan.",
        });
        return;
      }

      const uniquePostKey = buildUniquePostKey({ uid, summary: Plantsummary });
      const already = await hasUserPostedScan({ uid, uniquePostKey });
      if (already) {
        setHasPosted(true);
        closePostModal();
        showAlert({
          type: "info",
          message: "Already posted",
          description: "You already posted this scan to the map.",
        });
        return;
      }

      setPosting(true);

      const res = await saveMapScan({
        uid,
        summary: Plantsummary,
        location: scanLocation,
        caption: caption.trim(),
        barangay: barangay.trim(),
        purok: purok.trim(),
      });

      setPosting(false);
      closePostModal();

      if (res === "ALREADY_POSTED") {
        setHasPosted(true);
        showAlert({
          type: "info",
          message: "Already posted",
          description: "You already posted this scan to the map.",
        });
        return;
      }

      setHasPosted(true);

      showAlert({
        type: "success",
        message: "Posted!",
        description: "Your scan is now visible on the map.",
      });
    } catch (e: any) {
      setPosting(false);
      showAlert({
        type: "danger",
        message: "Upload failed",
        description: e?.message ?? "Something went wrong while posting.",
      });
    }
  };

  if (!Plantsummary) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="leaf-outline" size={44} color="#2E7D32" />
          <Text style={styles.emptyTitle}>No scan result found</Text>
          <Text style={styles.emptySubtitle}>
            It looks like there is no saved scan in Redux yet.
          </Text>

          <TouchableOpacity
            style={styles.emptyPrimaryBtn}
            onPress={goHomeAndReset}
          >
            <Ionicons name="home" size={18} color="white" />
            <Text style={styles.emptyPrimaryText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isPostDisabled = posting || hasPosted || checkingPosted;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.topRightBtns}>
          <TouchableOpacity style={styles.iconBtn} onPress={goHomeAndReset}>
            <Ionicons name="close" size={25} color="white" />
          </TouchableOpacity>
        </View>

        <View style={{ width: "100%" }}>
          <ResultImageCarousel images={images} />
        </View>

        <View>
          <AppheaderText style={{ textAlign: "center", fontSize: s(35) }}>
            {PlantDescription?.name}
          </AppheaderText>

          {/* Common Names */}
          <View>
            <AppText style={{ fontFamily: "Poppins-Bold", marginLeft: s(10) }}>
              Common Names
            </AppText>

            <View
              style={{
                backgroundColor: AppColors.BG,
                padding: 12,
                borderRadius: 12,
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              {(PlantDescription?.common_names ?? []).map((name, index) => (
                <View
                  key={index}
                  style={{
                    width: "48%",
                    backgroundColor: "#2E7D32",
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AppText style={{ color: "white", textAlign: "center" }}>
                    {name}
                  </AppText>
                </View>
              ))}

              {(PlantDescription?.common_names?.length ?? 0) === 0 && (
                <View style={styles.inlineEmptyBox}>
                  <Text style={styles.inlineEmptyText}>
                    No common names available.
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* About */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              About
            </AppText>

            <View style={{ paddingHorizontal: s(5) }}>
              <View
                style={{
                  backgroundColor: "#c4c1c15d",
                  paddingHorizontal: s(5),
                  borderRadius: vs(10),
                }}
              >
                <AppText style={{ textAlign: "justify" }}>
                  {PlantDescription?.description ?? "N/A"}
                </AppText>
              </View>
            </View>
          </View>

          {/* Similar Images */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              Similar Images
            </AppText>

            <ImageMapCarousel
              images={
                PlantDescription?.similar_images?.map((img) => img.url) || []
              }
            />
          </View>

          {/* Common Uses */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              Common Uses
            </AppText>

            <View style={{ paddingHorizontal: s(5) }}>
              <View
                style={{
                  backgroundColor: "#c4c1c15d",
                  paddingHorizontal: s(5),
                  borderRadius: vs(10),
                }}
              >
                <AppText style={{ textAlign: "justify" }}>
                  {PlantDescription?.common_uses ?? "N/A"}
                </AppText>
              </View>
            </View>
          </View>

          {/* Taxonomy */}
          <View>
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                marginLeft: s(10),
                marginTop: s(15),
                fontSize: s(18),
              }}
            >
              Taxonomy
            </AppText>

            <View
              style={{
                backgroundColor: "#E5E5E5",
                margin: s(10),
                padding: s(12),
                borderRadius: 12,
              }}
            >
              {Object.entries(PlantDescription?.taxonomy || {}).length === 0 ? (
                <View style={styles.inlineEmptyBox}>
                  <Text style={styles.inlineEmptyText}>
                    No taxonomy available.
                  </Text>
                </View>
              ) : (
                Object.entries(PlantDescription?.taxonomy || {}).map(
                  ([key, value]) => (
                    <View
                      key={key}
                      style={{
                        flexDirection: "row",
                        alignItems: "flex-start",
                        marginBottom: 8,
                      }}
                    >
                      <AppText
                        style={{
                          width: 16,
                          color: "#2E7D32",
                          fontSize: 18,
                          lineHeight: 20,
                        }}
                      >
                        •
                      </AppText>

                      <AppText
                        style={{
                          width: 90,
                          fontFamily: "Poppins-Bold",
                          color: "#333",
                        }}
                      >
                        {key.charAt(0).toUpperCase() + key.slice(1)}:
                      </AppText>

                      <AppText style={{ flex: 1, color: "#333" }}>
                        {String(value)}
                      </AppText>
                    </View>
                  ),
                )
              )}
            </View>
          </View>

          {/* DropDowns */}
          <View style={{ alignItems: "center" }}>
            <Dropdown
              header="Toxicity"
              description={PlantDescription?.toxicity ?? "N/A"}
            />
            <Dropdown
              header="Best Light Condition"
              description={PlantDescription?.best_light_condition ?? "N/A"}
            />
            <Dropdown
              header="Best Soil Type"
              description={PlantDescription?.best_soil_type ?? "N/A"}
            />
            <Dropdown
              header="Best watering"
              description={PlantDescription?.best_watering ?? "N/A"}
            />
          </View>

          <View style={{ marginTop: s(10), alignItems: "center" }}>
            <SynonymsSection synonyms={PlantDescription?.synonyms} />
          </View>
        </View>
      </ScrollView>

      {/* Sticky bottom bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.cameraCircle} onPress={goHomeAndReset}>
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.postBtnWide, isPostDisabled && styles.postBtnDisabled]}
          onPress={openPostModal}
          disabled={isPostDisabled}
        >
          {checkingPosted ? (
            <>
              <ActivityIndicator color="white" />
              <Text style={styles.postBtnText}>Checking...</Text>
            </>
          ) : hasPosted ? (
            <>
              <Ionicons name="checkmark-circle" size={18} color="white" />
              <Text style={styles.postBtnText}>Posted</Text>
            </>
          ) : (
            <>
              <Ionicons name="paper-plane" size={18} color="white" />
              <Text style={styles.postBtnText}>Post to Map</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/*  Post Modal (Keyboard-safe Bottom Sheet) */}
      <Modal
        visible={isPostModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closePostModal}
      >
        <Pressable style={styles.sheetOverlay} onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.sheetOverlay}
          >
            {/* tap outside closes */}
            <Pressable style={{ flex: 1 }} onPress={closePostModal} />

            {/* bottom sheet */}
            <View style={styles.sheetCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Post to Map</Text>
                <TouchableOpacity onPress={closePostModal} disabled={posting}>
                  <Ionicons name="close" size={22} color="#333" />
                </TouchableOpacity>
              </View>

              {/*  scroll inside so keyboard won’t hide fields */}
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: s(10) }}
              >
                <View style={{ width: "100%", marginBottom: s(10) }}>
                  <ImageMapCarousel images={images} />
                </View>

                <Text style={styles.helperText}>
                  Providing the barangay and purok helps experts accurately
                  locate the plant or tree and improves map records.
                </Text>
                <Text style={styles.captionLabel}>Barangay (optional)</Text>
                <TextInput
                  value={barangay}
                  onChangeText={setBarangay}
                  placeholder="e.g., Barangay 06"
                  style={styles.smallInput}
                  editable={!posting}
                />

                <Text style={styles.captionLabel}>
                  Purok / Sitio (optional)
                </Text>
                <TextInput
                  value={purok}
                  onChangeText={setPurok}
                  placeholder="e.g., Purok 3"
                  style={styles.smallInput}
                  editable={!posting}
                />

                <Text style={styles.captionLabel}>Caption (optional)</Text>

                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  placeholder="Write something about this scan..."
                  style={styles.captionInput}
                  multiline
                  maxLength={180}
                  editable={!posting}
                  textAlignVertical="top"
                />
              </ScrollView>

              <View style={styles.modalRow}>
                <TouchableOpacity
                  style={styles.modalGhost}
                  onPress={closePostModal}
                  disabled={posting}
                >
                  <Text style={styles.modalGhostText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalPrimary,
                    (posting || hasPosted) && { opacity: 0.75 },
                  ]}
                  onPress={handleConfirmPost}
                  disabled={posting || hasPosted}
                >
                  {posting ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={styles.modalPrimaryText}>
                      {hasPosted ? "Posted" : "Post"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
};

export default ResultScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.BG },
  scrollContent: { paddingBottom: 140 },

  topRightBtns: {
    position: "absolute",
    top: s(10),
    right: s(10),
    zIndex: 2,
    flexDirection: "row",
    gap: 10,
  },
  iconBtn: {
    width: s(40),
    height: vs(35),
    borderRadius: vs(15),
    backgroundColor: "#0000004d",
    alignItems: "center",
    justifyContent: "center",
  },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: s(12),
    paddingTop: s(10),
    paddingBottom: s(14),
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#e5e5e5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  cameraCircle: {
    width: s(55),
    height: s(55),
    borderRadius: s(55) / 2,
    backgroundColor: "#111",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
  },

  postBtnWide: {
    width: "70%",
    height: vs(50),
    borderRadius: 999,
    backgroundColor: "#2E7D32",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    elevation: 3,
  },
  postBtnDisabled: { opacity: 0.6 },
  postBtnText: {
    color: "white",
    fontFamily: "Poppins-Bold",
    fontSize: s(14),
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: s(16),
  },
  modalCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: s(14),
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: s(8),
  },
  modalTitle: { fontFamily: "Poppins-Bold", fontSize: s(16) },

  captionLabel: {
    fontFamily: "Poppins-Bold",
    marginBottom: s(6),
  },

  smallInput: {
    height: vs(44),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    paddingHorizontal: s(10),
    backgroundColor: "#fafafa",
    marginBottom: s(10),
  },

  captionInput: {
    minHeight: vs(90),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    padding: s(10),
    textAlignVertical: "top",
    backgroundColor: "#fafafa",
  },

  modalRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: s(12),
  },
  modalGhost: {
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 12,
    backgroundColor: "#f2f2f2",
  },
  modalGhostText: { fontFamily: "Poppins-Bold", color: "#333" },
  modalPrimary: {
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 12,
    backgroundColor: "#2E7D32",
    minWidth: s(90),
    alignItems: "center",
    justifyContent: "center",
  },
  modalPrimaryText: { color: "white", fontFamily: "Poppins-Bold" },

  emptyState: {
    flex: 1,
    padding: s(18),
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: s(18),
    color: "#111",
    textAlign: "center",
    marginTop: s(6),
  },
  emptySubtitle: {
    fontFamily: "Poppins-Regular",
    fontSize: s(13),
    color: "#555",
    textAlign: "center",
    maxWidth: 320,
    marginBottom: s(10),
  },
  emptyPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#2E7D32",
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 999,
    marginTop: s(6),
  },
  emptyPrimaryText: { color: "white", fontFamily: "Poppins-Bold" },

  inlineEmptyBox: {
    width: "100%",
    paddingVertical: vs(14),
    paddingHorizontal: s(10),
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#eaeaea",
    alignItems: "center",
    justifyContent: "center",
  },
  inlineEmptyText: {
    fontFamily: "Poppins-Regular",
    color: "#666",
    textAlign: "center",
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },

  sheetCard: {
    backgroundColor: "white",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: s(14),
    maxHeight: "85%",
  },

  helperText: {
    textAlign: "center",
    fontFamily: "Poppins-Medium",
    color: AppColors.button,
  },
});
