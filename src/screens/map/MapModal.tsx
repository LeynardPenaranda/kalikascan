// MapModal.tsx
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
import OverlappingAvatars from "../../components/ui/OverlappingAvatars";
import ExpertsListModal from "../../components/ExpertsListModal";
import { AppColors } from "../../styles/colors";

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

  const [expertsModalVisible, setExpertsModalVisible] = useState(false);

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

  const toUserRole = (r: unknown): UserRole =>
    r === "expert" ? "expert" : "regular";

  //  IMAGES: prefer plant.imageUrls, fallback to rawSummary.imageUrls (if any)
  const images = useMemo(() => {
    const plantUrls = selectedPost?.plant?.imageUrls ?? [];
    if (plantUrls.length > 0) return plantUrls;

    const rawUrls = (selectedPost as any)?.rawSummary?.imageUrls ?? [];
    return rawUrls;
  }, [selectedPost]);

  //  TOP SUGGESTION from Plant.id is here:
  const topSuggestion = useMemo(() => {
    return (selectedPost as any)?.rawSummary?.topSuggestion ?? null;
  }, [selectedPost]);

  //  MAIN NAME: show Top Suggestion name first, else plant.scientificName
  const mainName = useMemo(() => {
    return (
      topSuggestion?.name ?? selectedPost?.plant?.scientificName ?? "Unknown"
    );
  }, [topSuggestion, selectedPost]);

  const topProbability = topSuggestion?.probability; // number | undefined

  //  Common names: prefer plant.commonNames, fallback to topSuggestion.common_names
  const commonNamesText = useMemo(() => {
    const plantCommon = selectedPost?.plant?.commonNames ?? [];
    if (plantCommon.length > 0) return plantCommon.join(", ");

    const topCommon = topSuggestion?.common_names ?? [];
    if (topCommon.length > 0) return topCommon.join(", ");

    return "N/A";
  }, [selectedPost, topSuggestion]);

  //  Description: prefer plant.description, fallback to topSuggestion.description
  const descriptionText = useMemo(() => {
    const plantDesc = selectedPost?.plant?.description?.trim();
    if (plantDesc) return plantDesc;

    const topDesc = topSuggestion?.description?.trim();
    if (topDesc) return topDesc;

    return "N/A";
  }, [selectedPost, topSuggestion]);

  //  Common uses: from topSuggestion.common_uses (based on your data)
  const commonUsesText = useMemo(() => {
    const uses = topSuggestion?.common_uses?.trim();
    return uses && uses.length > 0 ? uses : "N/A";
  }, [topSuggestion]);

  //  Care tips (optional)
  const bestWatering = topSuggestion?.best_watering ?? null;
  const bestSoilType = topSuggestion?.best_soil_type ?? null;
  const bestLight = topSuggestion?.best_light_condition ?? null;
  const toxicity = topSuggestion?.toxicity ?? null;

  const isExpert =
    selectedPost?.userSnapshot?.role === "expert" ? "Expert" : "Adventurer";

  const caption = selectedPost?.caption?.trim() || "No caption";

  const fullAddress = `${selectedPost.barangay ?? "N/A"}, ${selectedPost.purok ?? "N/A"}, ${
    (selectedPost as any)?.readableLocation ?? "N/A"
  }`;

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

  //  plural helpers
  const expertWord = (count: number) => (count === 1 ? "expert" : "experts");

  // banner logic update:
  // - if invalidatedCount > validatedCount => show invalidated message
  const shouldShowInvalidated =
    invalidatedCount > 0 && invalidatedCount > validatedCount;

  const expertsToShow = shouldShowInvalidated ? invalidatedBy : validatedBy;

  const shouldShowVerified =
    !shouldShowInvalidated && (isExpertPost || validatedCount > 0);

  const bgColor = shouldShowInvalidated
    ? "#D32F2F"
    : shouldShowVerified
      ? "#1DA1F2"
      : "#6d6565";

  const label = shouldShowInvalidated
    ? `This post is not accurate and invalidated by ${invalidatedCount} ${expertWord(
        invalidatedCount,
      )}`
    : shouldShowVerified
      ? isExpertPost
        ? "Verified (posted by an expert)"
        : `Verified by ${validatedCount} ${expertWord(validatedCount)}`
      : "Still not validated by an expert";

  //  Expert controls visibility rules:
  // 1) ONLY visible if the current user is expert
  // 2) NOT visible on posts made by experts
  const showExpertControls = isCurrentUserExpert && !isExpertPost;

  const getConfidence = (p?: number | null) => {
    if (typeof p !== "number") return null;

    if (p >= 0.85) return { label: "High", color: "#2E7D32", bg: "#E8F5E9" };

    if (p >= 0.6) return { label: "Medium", color: "#F9A825", bg: "#FFF8E1" };

    return { label: "Low", color: "#C62828", bg: "#FFEBEE" };
  };

  const confidence = getConfidence(topProbability);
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

          {/*  Banner */}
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

                {/* Expert controls */}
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

              <View style={{ width: s(140), position: "relative" }}>
                {expertsToShow.length > 0 && (
                  <OverlappingAvatars
                    experts={expertsToShow}
                    max={3}
                    label="View all experts"
                    onPress={() => setExpertsModalVisible(true)}
                  />
                )}
              </View>

              <Text style={styles.subTitle}>Captured In: {fullAddress}</Text>

              {/* TOP SUGGESTION block */}
              <Text style={styles.name}>{mainName}</Text>

              {confidence && (
                <View
                  style={[
                    styles.confidenceBadge,
                    { backgroundColor: confidence.bg },
                  ]}
                >
                  <Text
                    style={[
                      styles.confidenceLabel,
                      { color: confidence.color },
                    ]}
                  >
                    Confidence: {confidence.label}
                  </Text>

                  <View style={styles.confidenceDivider} />

                  <Text
                    style={[
                      styles.confidencePercent,
                      { color: confidence.color },
                    ]}
                  >
                    {(topProbability! * 100).toFixed(1)}%
                  </Text>
                </View>
              )}

              <Text style={styles.label}>Common Names</Text>
              <Text style={styles.bodyText}>{commonNamesText}</Text>

              <Text style={styles.label}>Description</Text>
              <Text style={styles.bodyText}>{descriptionText}</Text>

              <Text style={styles.label}>Common Uses</Text>
              <Text style={styles.bodyText}>{commonUsesText}</Text>

              {/* ✅ OPTIONAL: Care tips from topSuggestion */}
              <Text style={styles.label}>Best Watering</Text>
              <Text style={styles.bodyText}>{bestWatering ?? "N/A"}</Text>

              <Text style={styles.label}>Best Soil Type</Text>
              <Text style={styles.bodyText}>{bestSoilType ?? "N/A"}</Text>

              <Text style={styles.label}>Best Light Condition</Text>
              <Text style={styles.bodyText}>{bestLight ?? "N/A"}</Text>

              <Text style={styles.label}>Toxicity</Text>
              <Text style={styles.bodyText}>{toxicity ?? "N/A"}</Text>
            </View>
          </ScrollView>
        </Animated.View>

        <ExpertsListModal
          visible={expertsModalVisible}
          onClose={() => setExpertsModalVisible(false)}
          experts={expertsToShow}
          title={
            shouldShowInvalidated
              ? "Experts who invalidated"
              : "Experts who verified"
          }
        />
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

  name: {
    fontSize: s(28),
    fontFamily: "Poppins-Bold",
    color: AppColors.button,
    paddingVertical: s(10),
  },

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
  confidenceBadge: {
    alignSelf: "center",
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 8,
  },

  confidenceLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 12,
  },

  confidenceDivider: {
    width: 1,
    height: 14,
    backgroundColor: "#00000022",
  },

  confidencePercent: {
    fontFamily: "Poppins-Bold",
    fontSize: 13,
  },
});

export default MapModal;
