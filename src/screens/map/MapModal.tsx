import { FC, useEffect, useMemo, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Animated,
  TouchableOpacity,
  Dimensions,
  TouchableWithoutFeedback,
  Image,
  ScrollView,
  Modal,
  Platform,
  Pressable,
} from "react-native";
import ImageMapCarousel from "./ImageMapCarousel";
import {
  toggleExpertInvalidate,
  toggleExpertValidate,
  type MapScanDoc,
} from "../../api/fetch-firebase-docs/mapScans";
import { s, vs } from "react-native-size-matters";
import UserBadge from "../../components/ui/UserBadge";
import { Feather, FontAwesome5, MaterialIcons } from "@expo/vector-icons";
import { auth } from "../../config/firebase";
import { RootState } from "../../store/store";
import { useSelector } from "react-redux";

interface Props {
  visible: boolean;
  onClose: () => void;
  selectedPost: MapScanDoc;
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
type UserRole = "regular" | "expert";

const MapModal: FC<Props> = ({ visible, onClose, selectedPost }) => {
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const role = useSelector((s: RootState) => s.userSlice.role) as UserRole;

  // Caption expand / measure
  const [expanded, setExpanded] = useState(false);
  const [fullLineCount, setFullLineCount] = useState(0);
  const [captionWidth, setCaptionWidth] = useState<number>(0);

  // Expert actions loading
  const [verifying, setVerifying] = useState(false);
  const [invalidating, setInvalidating] = useState(false);

  const currentUid = auth.currentUser?.uid ?? null;

  useEffect(() => {
    if (!visible) return;

    slideAnim.setValue(SCREEN_HEIGHT);

    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [visible, slideAnim]);

  useEffect(() => {
    setExpanded(false);
    setFullLineCount(0);
    setCaptionWidth(0);
  }, [visible, selectedPost?.id]);

  const isCurrentUserExpert = role === "expert";

  const onToggleVerify = async () => {
    if (!currentUid || !isCurrentUserExpert) return;
    if (invalidating || verifying) return;

    try {
      setVerifying(true);
      await toggleExpertValidate({
        postId: selectedPost.id,
        expertUid: currentUid,
      });
    } finally {
      setVerifying(false);
    }
  };

  const onToggleInvalidate = async () => {
    if (!currentUid || !isCurrentUserExpert) return;
    if (invalidating || verifying) return;

    try {
      setInvalidating(true);
      await toggleExpertInvalidate({
        postId: selectedPost.id,
        expertUid: currentUid,
      });
    } finally {
      setInvalidating(false);
    }
  };

  const handleClose = () => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 300,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  const toUserRole = (role: unknown): UserRole =>
    role === "expert" ? "expert" : "regular";

  const images = useMemo(
    () => selectedPost?.plant?.imageUrls ?? [],
    [selectedPost],
  );

  const mainName = useMemo(
    () => selectedPost?.plant?.scientificName ?? "Unknown",
    [selectedPost],
  );

  const isExpert =
    selectedPost?.userSnapshot?.role === "expert" ? "Expert" : "Adventurer";

  const caption = selectedPost?.caption?.trim() || "No caption";

  const fullAddress = `${selectedPost.barangay ?? "N/A"}, ${selectedPost.purok ?? "N/A"}, ${selectedPost.readableLocation ?? "N/A"}`;

  //  ARRAY-DRIVEN verification
  const posterRole = selectedPost.userSnapshot?.role ?? "regular";
  const isExpertPost = posterRole === "expert";

  const validatedBy = selectedPost.expertValidatedBy ?? [];
  const invalidatedBy = selectedPost.invalidatedByExpert ?? [];

  const validatedCount = validatedBy.length;
  const invalidatedCount = invalidatedBy.length;

  // this expert’s current vote (for button text + active state)
  const thisExpertValidated = currentUid
    ? validatedBy.some((x) => x.uid === currentUid)
    : false;

  const thisExpertInvalidated = currentUid
    ? invalidatedBy.some((x) => x.uid === currentUid)
    : false;

  // ✅ plural helpers
  const expertWord = (count: number) => (count === 1 ? "expert" : "experts");

  // ✅ banner logic update:
  // - if invalidatedCount > validatedCount => show invalidated message
  // - invalidated still overrides verified when it's the winner
  const shouldShowInvalidated =
    invalidatedCount > 0 && invalidatedCount > validatedCount;

  const shouldShowVerified =
    !shouldShowInvalidated && (isExpertPost || validatedCount > 0);

  const bgColor = shouldShowInvalidated
    ? "#D32F2F"
    : shouldShowVerified
      ? "#1DA1F2"
      : "#6d6565";

  const label = shouldShowInvalidated
    ? `This post is not accurate and invalidated by ${invalidatedCount} ${expertWord(invalidatedCount)}`
    : shouldShowVerified
      ? isExpertPost
        ? "Verified (posted by an expert)"
        : `Verified by ${validatedCount} ${expertWord(validatedCount)}`
      : "Still not validated by an expert";

  // ✅ Expert controls visibility rules:
  // 1) ONLY visible if the current user is expert
  // 2) NOT visible on posts made by experts
  const showExpertControls = isCurrentUserExpert && !isExpertPost;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[styles.container, { transform: [{ translateY: slideAnim }] }]}
        >
          <View style={styles.header}>
            {/* Modal Header */}
            <View style={styles.userRow}>
              <UserBadge
                role={toUserRole(selectedPost.userSnapshot?.role)}
                size="xs"
                style={styles.badge}
              />

              <Image
                source={
                  selectedPost?.userSnapshot?.photoURL
                    ? { uri: selectedPost.userSnapshot.photoURL }
                    : {
                        uri: "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png",
                      }
                }
                style={styles.avatar}
              />

              <View>
                <Text style={styles.subTitle}>
                  {selectedPost?.userSnapshot?.username ?? "Unknown"}
                </Text>
                <Text
                  style={[
                    styles.roleText,
                    { color: isExpert === "Expert" ? "#0081dd" : "#2E7D32" },
                  ]}
                >
                  {isExpert}
                </Text>
              </View>
            </View>

            <TouchableOpacity onPress={handleClose}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>

          {/* ✅ Banner (dynamic plural + invalidated wins when bigger) */}
          <View
            style={{
              width: "100%",
              minHeight: vs(24),
              paddingVertical: vs(4),
              backgroundColor: bgColor,
              justifyContent: "center",
              alignItems: "center",
              flexDirection: "row",
              gap: 6,
            }}
          >
            {shouldShowVerified && (
              <MaterialIcons name="verified" size={vs(16)} color="white" />
            )}
            {shouldShowInvalidated && (
              <MaterialIcons name="dangerous" size={vs(16)} color="white" />
            )}

            <Text
              style={{ color: "white", fontSize: vs(11), textAlign: "center" }}
            >
              {label}
            </Text>
          </View>

          {/* Content Section */}
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Caption Block with width measurement */}
            <View
              style={styles.captionBlock}
              onLayout={(e) => setCaptionWidth(e.nativeEvent.layout.width)}
            >
              <Text style={styles.label}>Caption</Text>

              {/* Hidden measurer */}
              <Text
                style={[
                  styles.captionText,
                  styles.hiddenMeasure,
                  captionWidth ? { width: captionWidth } : null,
                ]}
                onTextLayout={(e) => {
                  const lines = e.nativeEvent.lines.length;
                  if (lines !== fullLineCount) setFullLineCount(lines);
                }}
              >
                {caption}
              </Text>

              {/* Visible caption */}
              <Text
                style={styles.captionText}
                numberOfLines={expanded ? undefined : 10}
              >
                {caption}
              </Text>

              {fullLineCount > 10 && (
                <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={10}>
                  <Text style={styles.readMore}>
                    {expanded ? "Show less" : "Read more"}
                  </Text>
                </Pressable>
              )}
            </View>

            <ImageMapCarousel images={images} />

            {/* Details section */}
            <View style={styles.sectionContent}>
              <View
                style={{
                  flexDirection: "row",
                  gap: 20,
                  marginBottom: 10,
                  alignItems: "center",
                  justifyContent: "flex-start",
                  flexWrap: "wrap",
                }}
              >
                <View
                  style={{ flexDirection: "row", gap: 2, alignItems: "center" }}
                >
                  <Feather name="heart" size={24} color="black" />
                  <Text>{selectedPost.likes.length}</Text>
                </View>

                <View
                  style={{ flexDirection: "row", gap: 2, alignItems: "center" }}
                >
                  <FontAwesome5 name="comment" size={24} color="black" />
                  <Text>{selectedPost.commentsCount}</Text>
                </View>

                {/* ✅ Expert controls (only expert viewer, NOT on expert posts) */}
                {showExpertControls && (
                  <View style={styles.expertActions}>
                    <TouchableOpacity
                      style={[
                        styles.verifyBtn,
                        thisExpertValidated && styles.verifyBtnActive,
                        verifying && { opacity: 0.7 },
                      ]}
                      onPress={onToggleVerify}
                      disabled={verifying || invalidating}
                    >
                      <MaterialIcons
                        name="verified"
                        size={vs(18)}
                        color="white"
                      />
                      <Text style={styles.expertBtnText}>
                        {thisExpertValidated ? "Unverify" : "Verify"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.invalidateBtn,
                        thisExpertInvalidated && styles.invalidateBtnActive,
                        invalidating && { opacity: 0.7 },
                      ]}
                      onPress={onToggleInvalidate}
                      disabled={verifying || invalidating}
                    >
                      <MaterialIcons
                        name="dangerous"
                        size={vs(18)}
                        color="white"
                      />
                      <Text style={styles.expertBtnText}>
                        {thisExpertInvalidated ? "Undo" : "Invalidate"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              <Text style={styles.subTitle}>Captured In: {fullAddress}</Text>

              <Text style={styles.name}>{mainName}</Text>

              <Text style={styles.label}>Common Names</Text>
              <Text style={styles.bodyText}>
                {(selectedPost?.plant?.commonNames ?? []).length > 0
                  ? (selectedPost?.plant?.commonNames ?? []).join(", ")
                  : "N/A"}
              </Text>

              <Text style={styles.label}>Description</Text>
              <Text style={styles.bodyText}>
                {selectedPost?.plant?.description?.trim() || "N/A"}
              </Text>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.3)",
  },

  container: {
    width: "100%",
    height: "90%",
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,

    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,

    elevation: 20,
    overflow: "hidden",
    zIndex: 9999,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e6e6e6",
  },

  userRow: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },

  badge: { position: "absolute", top: 0, zIndex: 1, left: s(38) },

  avatar: {
    width: s(50),
    height: vs(45),
    borderRadius: s(25),
    borderWidth: 1,
    borderColor: "#497B2C",
  },

  subTitle: { marginTop: 2, color: "#666", fontSize: 12 },
  roleText: { fontFamily: "Poppins-Bold", fontSize: 12 },
  closeText: { color: "red", fontWeight: "bold" },

  content: { flex: 1 },

  scrollContent: {
    paddingBottom: Platform.OS === "ios" ? s(40) : s(54),
  },

  captionBlock: {
    paddingHorizontal: s(10),
    paddingBottom: s(14),
    position: "relative",
  },

  sectionContent: {
    paddingTop: s(14),
    paddingHorizontal: s(10),
  },

  name: { fontSize: 18, fontWeight: "bold", marginBottom: 10 },
  label: { fontWeight: "bold", marginTop: 10, marginBottom: 4 },
  bodyText: { color: "#333", lineHeight: 18, textAlign: "justify" },

  captionText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#2b2b2b",
    textAlign: "justify",
  },

  readMore: {
    marginTop: 4,
    color: "#1DA1F2",
    fontSize: 13,
    fontWeight: "600",
  },

  hiddenMeasure: {
    position: "absolute",
    opacity: 0,
    zIndex: -1,
    left: 0,
    top: 0,
  },

  expertActions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: s(10),
  },

  verifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: s(6),
    paddingVertical: vs(5),
    paddingHorizontal: s(16),
    borderRadius: 12,
    backgroundColor: "#1DA1F2",
  },

  verifyBtnActive: {
    backgroundColor: "#167cc0",
  },

  invalidateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: s(6),
    paddingVertical: vs(5),
    paddingHorizontal: s(16),
    borderRadius: 12,
    backgroundColor: "#D32F2F",
  },

  invalidateBtnActive: {
    backgroundColor: "#B71C1C",
  },

  expertBtnText: {
    color: "white",
    fontFamily: "Poppins-Bold",
    fontSize: s(12),
  },
});

export default MapModal;
