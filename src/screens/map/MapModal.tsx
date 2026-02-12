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
import { MaterialIcons } from "@expo/vector-icons";
import { auth } from "../../config/firebase";
import { RootState } from "../../store/store";
import { useSelector } from "react-redux";
import OverlappingAvatars from "../../components/ui/OverlappingAvatars";
import ExpertsListModal from "../../components/ExpertsListModal";
import { AppColors } from "../../styles/colors";
import InfoDropdown from "../../components/ui/InfoDropdown";
import SimilarImagesCarousel from "../../components/ui/SimilarImagesCarousel";
import SynonymsSection from "../../components/camera/SynonymsSection";
import { PlantIdTopSuggestion } from "../../types/plantId";
import LikeCommentBar from "../../components/ui/LikeCommentBar";
import CommentsModal from "../../components/ui/CommentsModal";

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
  const uidRedux = useSelector((state: RootState) => state.userSlice.uid);
  const displayNameRedux = useSelector(
    (state: RootState) => (state.userSlice as any).displayName,
  ) as string | undefined;
  const emailRedux = useSelector(
    (state: RootState) => (state.userSlice as any).email,
  ) as string | undefined;
  const photoURLRedux = useSelector(
    (state: RootState) => (state.userSlice as any).photoURL,
  ) as string | undefined;
  const usernameRedux = useSelector(
    (state: RootState) => (state.userSlice as any).username,
  ) as string | undefined;

  const [expertsModalVisible, setExpertsModalVisible] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);

  // Caption expand / measure
  const [expanded, setExpanded] = useState(false);
  const [fullLineCount, setFullLineCount] = useState(0);
  const [captionWidth, setCaptionWidth] = useState<number>(0);

  // Expert actions loading
  const [verifying, setVerifying] = useState(false);
  const [invalidating, setInvalidating] = useState(false);

  // ✅ Current user uid (prefer Firebase auth, fallback to redux)
  const currentUid = auth.currentUser?.uid ?? uidRedux ?? null;

  // ✅ FIX: define currentUserSnapshot (for CommentsModal / saving comment user snapshot)
  const currentUserSnapshot = useMemo(() => {
    const authUser = auth.currentUser;

    const displayName =
      displayNameRedux ?? usernameRedux ?? authUser?.displayName ?? "Unknown";

    const email = emailRedux ?? authUser?.email ?? "N/A";
    const photoURL = photoURLRedux ?? authUser?.photoURL ?? undefined;

    return {
      uid: currentUid ?? "",
      displayName,
      email,
      role: role ?? "regular",
      photoURL,
    };
  }, [
    currentUid,
    role,
    displayNameRedux,
    usernameRedux,
    emailRedux,
    photoURLRedux,
  ]);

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

  //Expert onToggle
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
  const topSuggestion = useMemo<PlantIdTopSuggestion | null>(() => {
    return (selectedPost as any)?.rawSummary?.topSuggestion ?? null;
  }, [selectedPost]);

  //  MAIN NAME: show Top Suggestion name first, else plant.scientificName
  const mainName = useMemo(() => {
    return (
      topSuggestion?.name ?? selectedPost?.plant?.scientificName ?? "Unknown"
    );
  }, [topSuggestion, selectedPost]);

  const topProbability = topSuggestion?.probability; // number | undefined

  //  Description: prefer plant.description, fallback to topSuggestion.description
  const descriptionText = useMemo(() => {
    const plantDesc = selectedPost?.plant?.description?.trim();
    if (plantDesc) return plantDesc;

    const topDesc = (topSuggestion as any)?.description?.trim();
    if (topDesc) return topDesc;

    return "N/A";
  }, [selectedPost, topSuggestion]);

  //  Common uses: from topSuggestion.common_uses (based on your data)
  const commonUsesText = useMemo(() => {
    const uses = (topSuggestion as any)?.common_uses?.trim();
    return uses && uses.length > 0 ? uses : "N/A";
  }, [topSuggestion]);

  const culturalSignificance = useMemo(() => {
    const uses = (topSuggestion as any)?.cultural_significance?.trim();
    return uses && uses.length > 0 ? uses : "N/A";
  }, [topSuggestion]);

  // Similar Images
  const similarItems = useMemo(() => {
    const arr = (topSuggestion as any)?.similar_images ?? [];
    if (!Array.isArray(arr)) return [];

    return arr
      .map((img: any) => ({
        url: img?.url,
        similarity: typeof img?.similarity === "number" ? img.similarity : null,
        citation: img?.citation,
        license_name: img?.license_name,
      }))
      .filter((x: any) => typeof x.url === "string" && x.url.length > 0);
  }, [topSuggestion]);

  // Synonyms of the plant
  const synonyms = useMemo(() => {
    const list = (topSuggestion as any)?.synonyms ?? [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  }, [topSuggestion]);

  //  Care tips (optional)
  const bestWatering = (topSuggestion as any)?.best_watering ?? null;
  const bestSoilType = (topSuggestion as any)?.best_soil_type ?? null;
  const bestLight = (topSuggestion as any)?.best_light_condition ?? null;
  const toxicity = (topSuggestion as any)?.toxicity ?? null;

  const isExpert =
    selectedPost?.userSnapshot?.role === "expert" ? "Expert" : "Adventurer";

  const caption = selectedPost?.caption?.trim() || "No caption";

  const fullAddress = `${(selectedPost as any).barangay ?? "N/A"}, ${(selectedPost as any).purok ?? "N/A"}, ${
    (selectedPost as any)?.readableLocation ?? "N/A"
  }`;

  //  ARRAY-DRIVEN verification
  const posterRole = selectedPost.userSnapshot?.role ?? "regular";
  const isExpertPost = posterRole === "expert";

  const validatedBy = (selectedPost as any).expertValidatedBy ?? [];
  const invalidatedBy = (selectedPost as any).invalidatedByExpert ?? [];

  const validatedCount = validatedBy.length;
  const invalidatedCount = invalidatedBy.length;

  // this expert’s current vote (for button text + active state)
  const thisExpertValidated = currentUid
    ? validatedBy.some((x: any) => x.uid === currentUid)
    : false;

  const thisExpertInvalidated = currentUid
    ? invalidatedBy.some((x: any) => x.uid === currentUid)
    : false;

  //  plural helpers
  const expertWord = (count: number) => (count === 1 ? "expert" : "experts");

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
                {/* Heart and Comment */}
                <View>
                  <LikeCommentBar
                    postId={selectedPost.id}
                    likes={(selectedPost as any).likes ?? []}
                    commentsCount={(selectedPost as any).commentsCount ?? 0}
                    currentUid={currentUid ?? ""}
                    onOpenComments={() => setCommentsOpen(true)}
                  />

                  <CommentsModal
                    visible={commentsOpen}
                    onClose={() => setCommentsOpen(false)}
                    postId={selectedPost.id}
                    currentUser={currentUserSnapshot}
                  />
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

              {/* Overlapping Avatars and View all experts */}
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

              {/* Confidence Level or Percentage */}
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
                    {typeof topProbability === "number"
                      ? `${(topProbability * 100).toFixed(1)}%`
                      : "N/A"}
                  </Text>
                </View>
              )}

              {/* Common Names */}
              <Text style={styles.label}>Common Names</Text>
              <View style={styles.badgeContainer}>
                {(
                  selectedPost as any
                ).rawSummary?.topSuggestion?.common_names?.map(
                  (name: string) => (
                    <View key={name} style={styles.CommonNamebadge}>
                      <Text style={styles.badgeText}>{name}</Text>
                    </View>
                  ),
                )}
              </View>

              {/* Description */}
              <View style={styles.boxWhite}>
                <Text style={styles.label}>Description</Text>
                <Text style={styles.bodyText}>{descriptionText}</Text>
              </View>

              {/* Commmon Uses */}
              <InfoDropdown title="Common Uses">
                <Text style={styles.bodyText}>{commonUsesText}</Text>
              </InfoDropdown>

              {/* OPTIONAL: Care tips from topSuggestion */}
              <InfoDropdown title="Toxicity">
                <Text style={styles.bodyText}>{toxicity ?? "N/A"}</Text>
              </InfoDropdown>

              <InfoDropdown title="Best Watering">
                <Text style={styles.bodyText}>{bestWatering ?? "N/A"}</Text>
              </InfoDropdown>

              <InfoDropdown title="Best Soil Type">
                <Text style={styles.bodyText}>{bestSoilType ?? "N/A"}</Text>
              </InfoDropdown>

              <InfoDropdown title="Best Light Condition">
                <Text style={styles.bodyText}>{bestLight ?? "N/A"}</Text>
              </InfoDropdown>

              <InfoDropdown title="Cultural Significance">
                <Text style={styles.bodyText}>
                  {culturalSignificance ?? "N/A"}
                </Text>
              </InfoDropdown>

              {/* Similar Images (with % similarity) */}
              <Text style={styles.label}>Similar Images</Text>
              <SimilarImagesCarousel items={similarItems} />

              {/* Synonyms Section */}
              <View style={{ alignItems: "center" }}>
                <SynonymsSection
                  synonyms={synonyms}
                  header="Synonyms"
                  previewCount={5}
                />
              </View>
            </View>
          </ScrollView>
        </Animated.View>

        {/* Experts who verified Modal */}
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
  badgeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 6,
  },

  CommonNamebadge: {
    backgroundColor: "#2E7D32",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 50,
    marginRight: 6,
    marginBottom: 6,
  },

  badgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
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

  boxWhite: {
    width: "100%",
    backgroundColor: "#fff",
    elevation: 2,
    padding: 10,
    borderRadius: vs(10),
    marginTop: s(5),
  },
});

export default MapModal;
