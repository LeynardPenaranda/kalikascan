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
  Pressable,
  Keyboard,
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
import SimilarImagesCarousel from "../ui/SimilarImagesCarousel";

const ResultScreen: FC = () => {
  const navigation = useNavigation<any>();
  const { showAlert } = useAlert();

  const lastScan = useSelector((s: RootState) => s.scanImagesSlice.lastScan);

  const Plantsummary = lastScan?.summary;
  const PlantDescription = Plantsummary?.topSuggestion;

  const { errorMsg } = useLocation();
  const scanLocation = lastScan?.location;
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [posting, setPosting] = useState(false);
  const [barangay, setBarangay] = useState("");
  const [purok, setPurok] = useState("");
  const [hasPosted, setHasPosted] = useState(false);
  const [checkingPosted, setCheckingPosted] = useState(false);

  // Keyboard handling
  const [kbHeight, setKbHeight] = useState(0);
  const [kbVisible, setKbVisible] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      setKbVisible(true);
      setKbHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      setKbVisible(false);
      setKbHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const images = useMemo(() => Plantsummary?.imageUrls ?? [], [Plantsummary]);

  // confidence helper (green -> red)
  const getConfidence = (p?: number | null) => {
    if (typeof p !== "number") return null;

    // clamp 0..1
    const clamped = Math.max(0, Math.min(1, p));
    const percent = Math.round(clamped * 100);

    if (clamped >= 0.85)
      return {
        value: clamped,
        percent,
        label: "High",
        color: "#2E7D32",
        bg: "#E8F5E9",
        border: "#C8E6C9",
      };

    if (clamped >= 0.6)
      return {
        value: clamped,
        percent,
        label: "Medium",
        color: "#F9A825",
        bg: "#FFF8E1",
        border: "#FFECB3",
      };

    return {
      value: clamped,
      percent,
      label: "Low",
      color: "#C62828",
      bg: "#FFEBEE",
      border: "#FFCDD2",
    };
  };

  // CONFIDENCE (prefer scan-level probability, fallback to topSuggestion probability)
  const topProbability = useMemo(() => {
    const p =
      typeof Plantsummary?.probability === "number"
        ? Plantsummary.probability
        : typeof PlantDescription?.probability === "number"
          ? PlantDescription.probability
          : null;

    return typeof p === "number" ? Math.max(0, Math.min(1, p)) : null;
  }, [Plantsummary?.probability, PlantDescription?.probability]);

  const confidence = useMemo(
    () => getConfidence(topProbability),
    [topProbability],
  );

  //  LOW confidence helper message
  const lowConfidenceMessage = useMemo(() => {
    if (!confidence) return null;
    if (confidence.label !== "Low") return null;

    return "Low confidence. Try scanning again with better lighting and multiple angles (leaves, bark, full shape). If you think it still looks correct, you can post it to the map so experts can validate it.";
  }, [confidence]);

  // WATERING min/max
  const wateringRange = useMemo(() => {
    const min =
      typeof Plantsummary?.watering?.min === "number"
        ? Plantsummary.watering.min
        : null;
    const max =
      typeof Plantsummary?.watering?.max === "number"
        ? Plantsummary.watering.max
        : null;

    if (min === null && max === null) return null;
    return { min, max };
  }, [Plantsummary?.watering?.min, Plantsummary?.watering?.max]);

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

  const isPostDisabled = posting || hasPosted || checkingPosted;

  const openPostModal = () => {
    if (isPostDisabled) return;
    setIsPostModalOpen(true);
  };

  const closePostModal = () => {
    if (posting) return;
    Keyboard.dismiss();
    setIsPostModalOpen(false);
    setCaption("");
    setBarangay("");
    setPurok("");
  };

  const handleCopyScientificName = async () => {
    const text = PlantDescription?.name?.trim();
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

  const scientificName = PlantDescription?.name ?? "Unknown";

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
          {/* Scientific name + Copy */}
          <View style={styles.titleRow}>
            <AppheaderText style={styles.titleText}>
              {scientificName}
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

          {/* ✅ Confidence badge (RED/GREEN) + Watering */}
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

          {/* ✅ Low confidence helper message */}
          {lowConfidenceMessage && (
            <View style={styles.lowConfidenceBox}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color="#C62828"
              />
              <Text style={styles.lowConfidenceText}>
                {lowConfidenceMessage}
              </Text>
            </View>
          )}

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

            <SimilarImagesCarousel
              items={
                PlantDescription?.similar_images?.map((img) => ({
                  url: img.url,
                  similarity: img.similarity, // this becomes %
                  citation: img.citation,
                  license_name: img.license_name,
                })) || []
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

      {/* Post Modal */}
      <Modal
        visible={isPostModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closePostModal}
      >
        <Pressable style={styles.captionOverlay} onPress={Keyboard.dismiss}>
          <View
            style={[
              styles.captionWrap,
              kbVisible
                ? { justifyContent: "flex-end", paddingBottom: kbHeight }
                : { justifyContent: "center", paddingBottom: 0 },
            ]}
          >
            <Pressable style={styles.captionCard} onPress={() => {}}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Post to Map</Text>
                {lowConfidenceMessage && (
                  <TouchableOpacity
                    style={{
                      position: "absolute",
                      top: s(3),
                      right: s(40),
                    }}
                    onPress={() => setIsWarningOpen(!isWarningOpen)}
                  >
                    <Ionicons
                      name="information-circle-outline"
                      size={20}
                      color="#C62828"
                    />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={closePostModal} disabled={posting}>
                  <Ionicons name="close" size={22} color="#333" />
                </TouchableOpacity>
              </View>

              <View style={{ width: "100%", marginBottom: s(10) }}>
                <ImageMapCarousel images={images} />
              </View>

              {/* low confidence reminder inside modal too */}
              {isWarningOpen && (
                <View style={[styles.lowConfidencePopUpBox, { marginTop: 0 }]}>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color="#C62828"
                  />
                  <Text style={styles.lowConfidenceText}>
                    {lowConfidenceMessage}
                  </Text>
                </View>
              )}

              <Text style={styles.helperText}>
                Providing the barangay and purok helps experts accurately locate
                the plant or tree and improves map records.
              </Text>

              <Text style={styles.captionLabel}>Barangay (optional)</Text>
              <TextInput
                value={barangay}
                onChangeText={setBarangay}
                placeholder="e.g., Barangay 06"
                style={styles.smallInput}
                editable={!posting}
              />

              <Text style={styles.captionLabel}>Purok / Sitio (optional)</Text>
              <TextInput
                value={purok}
                onChangeText={setPurok}
                placeholder="e.g., Purok 3"
                style={styles.smallInput}
                editable={!posting}
              />

              <Text style={styles.captionLabel}>Caption (optional)</Text>

              <ScrollView
                style={styles.captionScrollBox}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  placeholder="Write something about this scan..."
                  style={styles.captionInput}
                  multiline
                  editable={!posting}
                  maxLength={180}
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
            </Pressable>
          </View>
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

  titleRow: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: s(10),
    paddingHorizontal: s(10),
    marginTop: s(10),
  },
  titleText: { textAlign: "center", fontSize: s(28), flexShrink: 1 },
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

  // ✅ NEW badge like your sample (Confidence: label | percent) w/ red & green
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

  // Water pill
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

  //  Low confidence helper message
  lowConfidencePopUpBox: {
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
    position: "absolute",
    top: s(50),
    right: s(5),
  },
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

  captionOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  captionWrap: {
    flex: 1,
    padding: s(16),
  },
  captionCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: s(14),
  },
  captionScrollBox: {
    maxHeight: vs(210),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    backgroundColor: "#fafafa",
  },
  captionInput: {
    minHeight: vs(90),
    maxHeight: vs(210),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    padding: s(10),
    backgroundColor: "#fafafa",
    textAlignVertical: "top",
    lineHeight: 18,
  },

  helperText: {
    textAlign: "center",
    fontFamily: "Poppins-Medium",
    color: AppColors.button,
  },
});
