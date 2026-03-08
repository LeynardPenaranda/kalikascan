import React, { FC, useEffect, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";
import * as Clipboard from "expo-clipboard";

import ResultImageCarousel from "./ResultImageCarousel";
import { AppColors } from "../../styles/colors";
import AppheaderText from "../ui/AppheaderText";
import AppText from "../ui/AppText";

import Dropdown from "./Dropdown";
import SynonymsSection from "./SynonymsSection";
import SimilarImagesCarousel from "../ui/SimilarImagesCarousel";

import { auth } from "../../config/firebase";
import {
  saveMapScan,
  buildUniquePostKey,
  hasUserPostedScan,
} from "../../api/fetch-firebase-docs/mapScans";
import { useAlert } from "../../hooks/useAlert";

import PostToMapModal from "../ui/PostToMapModal";

/**
 * Consistent confidence:
 * - Always derive confidence from TopSuggestion probability first
 * - If missing, fallback to scan.isPlant.probability
 * - If still missing, fallback to scan.probability (root scan-level)
 * - Normalize values that might be 0..1 OR 0..100
 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

function getConfidence(p?: number | null) {
  if (typeof p !== "number") return null;

  const clamped = Math.max(0, Math.min(1, p));
  const percent = Math.round(clamped * 100);

  if (percent >= 70) {
    return {
      value: clamped,
      percent,
      label: "High",
      color: "#2E7D32",
      bg: "#E8F5E9",
      border: "#C8E6C9",
    };
  }

  if (percent >= 40) {
    return {
      value: clamped,
      percent,
      label: "Medium",
      color: "#F9A825",
      bg: "#FFF8E1",
      border: "#FFECB3",
    };
  }

  return {
    value: clamped,
    percent,
    label: "Low",
    color: "#C62828",
    bg: "#FFEBEE",
    border: "#FFCDD2",
  };
}

const ResultScreen: FC = () => {
  const navigation = useNavigation<any>();
  const { showAlert } = useAlert();

  const lastScan = useSelector((s: RootState) => s.scanImagesSlice.lastScan);
  const Plantsummary = lastScan?.summary;
  const plant = Plantsummary?.topSuggestion;
  const scanLocation = lastScan?.location;

  const images = useMemo(() => Plantsummary?.imageUrls ?? [], [Plantsummary]);

  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [detailedAddress, setDetailedAddress] = useState("");

  const [posting, setPosting] = useState(false);
  const [hasPosted, setHasPosted] = useState(false);
  const [checkingPosted, setCheckingPosted] = useState(false);

  // low confidence toggle (optional)
  const [isWarningOpen, setIsWarningOpen] = useState(false);

  useEffect(() => {
    // reset modal states when summary changes (new scan)
    setIsPostModalOpen(false);
    setCaption("");
    setDetailedAddress("");
    setPosting(false);
    setHasPosted(false);
    setCheckingPosted(false);
    setIsWarningOpen(false);
  }, [Plantsummary]);

  const goHomeAndReset = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  // already posted check
  useEffect(() => {
    let alive = true;

    const run = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid || !Plantsummary) return;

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

  // consistent confidence source
  const topProbability = useMemo(() => {
    const fromTopSuggestion = normalizeProbability(plant?.probability);
    const fromIsPlant = normalizeProbability(
      (Plantsummary as any)?.isPlant?.probability,
    );
    const fromRoot = normalizeProbability((Plantsummary as any)?.probability);
    return fromTopSuggestion ?? fromIsPlant ?? fromRoot ?? null;
  }, [plant?.probability, Plantsummary]);

  const confidence = useMemo(
    () => getConfidence(topProbability),
    [topProbability],
  );

  const lowConfidenceMessage = useMemo(() => {
    if (!confidence) return null;
    if (confidence.label !== "Low") return null;

    return "Low confidence. Try scanning again with better lighting and multiple angles (leaves, bark, full shape). If you think it still looks correct, you can post it to the map so experts can validate it.";
  }, [confidence]);

  // watering (root first then topSuggestion.watering)
  const wateringRange = useMemo(() => {
    const root = (Plantsummary as any)?.watering;
    const top = (plant as any)?.watering;

    const min =
      typeof root?.min === "number"
        ? root.min
        : typeof top?.min === "number"
          ? top.min
          : null;

    const max =
      typeof root?.max === "number"
        ? root.max
        : typeof top?.max === "number"
          ? top.max
          : null;

    if (min === null && max === null) return null;
    return { min, max };
  }, [Plantsummary, plant]);

  const isPostDisabled = posting || hasPosted || checkingPosted;

  const openPostModal = () => {
    if (isPostDisabled) return;
    setIsPostModalOpen(true);
  };

  const closePostModal = () => {
    if (posting) return;
    setIsPostModalOpen(false);
    setCaption("");
    setDetailedAddress("");
    setIsWarningOpen(false);
  };

  const handleCopyScientificName = async () => {
    const text = plant?.name?.trim();
    if (!text) {
      showAlert({
        type: "warning",
        message: "Nothing to copy",
        description: "No scientific name available.",
      });
      return;
    }

    await Clipboard.setStringAsync(text);
    showAlert({
      type: "success",
      message: "Copied!",
      description: "Scientific name copied to clipboard.",
    });
  };

  const handleConfirmPost = async () => {
    if (isPostDisabled) return;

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

      if (!Plantsummary) return;

      if (!scanLocation) {
        showAlert({
          type: "warning",
          message: "Location missing",
          description: "This scan has no saved location. Please rescan.",
        });
        return;
      }

      const addr = detailedAddress.trim();
      if (!addr) {
        showAlert({
          type: "warning",
          message: "Address required",
          description: "Please provide the detailed address before posting.",
        });
        return;
      }

      // prevent duplicates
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
        detailedAddress: addr, //  NEW REQUIRED FIELD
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
        description: e?.message ?? "Something went wrong.",
      });
    }
  };

  if (!Plantsummary) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="leaf-outline" size={44} color="#2E7D32" />
          <Text style={styles.emptyTitle}>No scan result found</Text>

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

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* top right close */}
        <View style={styles.topRightBtns}>
          <TouchableOpacity style={styles.iconBtn} onPress={goHomeAndReset}>
            <Ionicons name="close" size={25} color="white" />
          </TouchableOpacity>
        </View>

        {/* images */}
        <View style={{ width: "100%" }}>
          <ResultImageCarousel images={images} />
        </View>

        {/* Scientific name + Copy */}
        <View style={styles.titleRow}>
          <AppheaderText
            style={[styles.title, { fontFamily: "Poppins-ExtraBoldItalic" }]}
          >
            {plant?.name || "Unknown Plant"}
          </AppheaderText>

          <TouchableOpacity
            style={styles.copyBtn}
            onPress={handleCopyScientificName}
            activeOpacity={0.8}
          >
            <Ionicons name="copy-outline" size={18} color="white" />
            <Text style={styles.copyBtnText}>Copy</Text>
          </TouchableOpacity>
        </View>

        {/* Confidence badge + Watering */}
        {(confidence || wateringRange) && (
          <View style={styles.metaRow}>
            {confidence && (
              <View
                style={[
                  styles.confidenceBadge,
                  {
                    backgroundColor: confidence.bg,
                    borderColor: confidence.border,
                  },
                ]}
              >
                <Text
                  style={[styles.confidenceLabel, { color: confidence.color }]}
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
                  {confidence.percent}%
                </Text>
              </View>
            )}

            {wateringRange && (
              <View style={styles.waterPill}>
                <Ionicons name="water-outline" size={16} color="#0f5132" />
                <Text style={styles.waterText}>
                  Water/day:{" "}
                  {typeof wateringRange.min === "number"
                    ? wateringRange.min
                    : "N/A"}
                  {" - "}
                  {typeof wateringRange.max === "number"
                    ? wateringRange.max
                    : "N/A"}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Low confidence helper message */}
        {lowConfidenceMessage && (
          <View style={styles.lowConfidenceBox}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color="#C62828"
            />
            <Text style={styles.lowConfidenceText}>{lowConfidenceMessage}</Text>
          </View>
        )}

        {/* Common Names */}
        <AppText style={styles.sectionLabel}>Common Names</AppText>
        <View style={styles.pillsWrap}>
          {(plant?.common_names ?? []).length > 0 ? (
            (plant?.common_names ?? []).map((name, idx) => (
              <View key={`${name}-${idx}`} style={styles.pill}>
                <AppText style={styles.pillText}>{name}</AppText>
              </View>
            ))
          ) : (
            <View style={styles.inlineBox}>
              <AppText style={styles.inlineText}>
                No common names available.
              </AppText>
            </View>
          )}
        </View>

        {/* About */}
        <AppText style={styles.sectionLabel}>About</AppText>
        <View style={styles.grayBox}>
          <AppText style={{ textAlign: "justify" }}>
            {plant?.description ?? "N/A"}
          </AppText>
        </View>

        {/* Similar Images */}
        <AppText style={styles.sectionLabel}>Similar Images</AppText>
        <SimilarImagesCarousel
          items={
            plant?.similar_images?.map((img) => ({
              url: img.url,
              similarity: img.similarity,
              citation: img.citation,
              license_name: img.license_name,
            })) || []
          }
        />

        {/* Common Uses */}
        <AppText style={styles.sectionLabel}>Common Uses</AppText>
        <View style={styles.grayBox}>
          <AppText style={{ textAlign: "justify" }}>
            {plant?.common_uses ?? "N/A"}
          </AppText>
        </View>

        {/* Taxonomy */}
        <AppText style={styles.sectionLabel}>Taxonomy</AppText>
        <View style={styles.taxBox}>
          {Object.entries(plant?.taxonomy || {}).length === 0 ? (
            <View style={styles.inlineBox}>
              <AppText style={styles.inlineText}>
                No taxonomy available.
              </AppText>
            </View>
          ) : (
            Object.entries(plant?.taxonomy || {}).map(([key, value]) => (
              <View key={key} style={styles.taxRow}>
                <AppText style={styles.dot}>•</AppText>
                <AppText style={styles.taxKey}>
                  {key.charAt(0).toUpperCase() + key.slice(1)}:
                </AppText>
                <AppText style={styles.taxValue}>{String(value)}</AppText>
              </View>
            ))
          )}
        </View>

        {/* Dropdowns */}
        <View style={{ alignItems: "center" }}>
          <Dropdown header="Toxicity" description={plant?.toxicity ?? "N/A"} />
          <Dropdown
            header="Best Light Condition"
            description={plant?.best_light_condition ?? "N/A"}
          />
          <Dropdown
            header="Best Soil Type"
            description={plant?.best_soil_type ?? "N/A"}
          />
          <Dropdown
            header="Best watering"
            description={plant?.best_watering ?? "N/A"}
          />
        </View>

        {/* Synonyms */}
        <View style={{ marginTop: s(10), alignItems: "center" }}>
          <SynonymsSection synonyms={plant?.synonyms} />
        </View>

        <View style={{ height: vs(90) }} />
      </ScrollView>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.roundBtn} onPress={goHomeAndReset}>
          <Ionicons name="close" size={20} color="white" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.postBtn, isPostDisabled && styles.postBtnDisabled]}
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
          ) : posting ? (
            <ActivityIndicator color="white" />
          ) : (
            <>
              <Ionicons name="paper-plane" size={18} color="white" />
              <Text style={styles.postBtnText}>Post to Map</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Post Modal */}
      <PostToMapModal
        visible={isPostModalOpen}
        onClose={closePostModal}
        images={images}
        lowConfidenceMessage={lowConfidenceMessage}
        isWarningOpen={isWarningOpen}
        onToggleWarning={() => setIsWarningOpen((v) => !v)}
        posting={posting}
        hasPosted={hasPosted}
        caption={caption}
        onChangeCaption={setCaption}
        detailedAddress={detailedAddress}
        onChangeDetailedAddress={setDetailedAddress}
        onConfirmPost={handleConfirmPost}
      />
    </View>
  );
};

export default ResultScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.BG },

  scrollContent: { paddingBottom: 120 },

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

  titleRow: {
    marginTop: s(10),
    paddingHorizontal: s(10),
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: s(10),
  },
  title: { textAlign: "center", fontSize: s(26), flexShrink: 1 },

  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#2E7D32",
    paddingHorizontal: s(10),
    paddingVertical: vs(6),
    borderRadius: 999,
  },
  copyBtnText: { color: "white", fontFamily: "Poppins-Bold", fontSize: s(12) },

  metaRow: {
    marginTop: s(8),
    paddingHorizontal: s(10),
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },

  confidenceBadge: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 8,
    borderWidth: 1,
  },
  confidenceLabel: { fontFamily: "Poppins-Bold", fontSize: 12 },
  confidenceDivider: { width: 1, height: 14, backgroundColor: "#00000022" },
  confidencePercent: { fontFamily: "Poppins-Bold", fontSize: 13 },

  waterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#dcfce7",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    paddingHorizontal: s(10),
    paddingVertical: vs(6),
    borderRadius: 999,
  },
  waterText: { color: "#0f5132", fontFamily: "Poppins-Bold", fontSize: s(12) },

  lowConfidenceBox: {
    marginTop: s(10),
    marginHorizontal: s(10),
    backgroundColor: "#FFEBEE",
    borderWidth: 1,
    borderColor: "#FFCDD2",
    borderRadius: 12,
    paddingVertical: vs(10),
    paddingHorizontal: s(10),
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  lowConfidenceText: {
    flex: 1,
    color: "#C62828",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
    lineHeight: 16,
  },

  sectionLabel: {
    fontFamily: "Poppins-Bold",
    marginLeft: s(10),
    marginTop: s(14),
    fontSize: s(16),
  },

  pillsWrap: {
    backgroundColor: AppColors.BG,
    padding: 12,
    borderRadius: 12,
    marginHorizontal: s(10),
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  pill: {
    width: "48%",
    backgroundColor: "#2E7D32",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { color: "white", textAlign: "center" },

  grayBox: {
    backgroundColor: "#c4c1c15d",
    marginHorizontal: s(10),
    padding: s(10),
    borderRadius: vs(10),
  },

  taxBox: {
    backgroundColor: "#E5E5E5",
    margin: s(10),
    padding: s(12),
    borderRadius: 12,
  },
  taxRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
  dot: { width: 16, color: "#2E7D32", fontSize: 18, lineHeight: 20 },
  taxKey: { width: 90, fontFamily: "Poppins-Bold", color: "#333" },
  taxValue: { flex: 1, color: "#333" },

  inlineBox: {
    width: "100%",
    paddingVertical: vs(14),
    paddingHorizontal: s(10),
    borderRadius: 12,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#eaeaea",
    alignItems: "center",
    justifyContent: "center",
  },
  inlineText: {
    fontFamily: "Poppins-Regular",
    color: "#666",
    textAlign: "center",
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

  roundBtn: {
    width: s(50),
    height: s(50),
    borderRadius: 999,
    backgroundColor: "#111",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
  },

  postBtn: {
    width: "72%",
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
  postBtnText: { color: "white", fontFamily: "Poppins-Bold", fontSize: s(14) },

  // empty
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
});
