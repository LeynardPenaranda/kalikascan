import React, { FC, useEffect, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Text,
  TextInput,
  Keyboard,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

import { AppColors } from "../../styles/colors";
import AppheaderText from "../ui/AppheaderText";
import AppText from "../ui/AppText";

import type { PlantScanDoc } from "../../api/fetch-firebase-docs/plantScans";
import ResultImageCarousel from "../camera/ResultImageCarousel";
import ImageMapCarousel from "../../screens/map/ImageMapCarousel";
import Dropdown from "../camera/Dropdown";
import SynonymsSection from "../camera/SynonymsSection";

import { auth } from "../../config/firebase";
import {
  saveMapScan,
  buildUniquePostKey,
  hasUserPostedScan,
} from "../../api/fetch-firebase-docs/mapScans";
import { useAlert } from "../../hooks/useAlert";

type Props = {
  visible: boolean;
  onClose: () => void;
  scan: PlantScanDoc | null;
};

const ResultDetailsModal: FC<Props> = ({ visible, onClose, scan }) => {
  const { showAlert } = useAlert();

  const plant = scan?.topSuggestion;
  const images = useMemo(() => scan?.imageUrls ?? [], [scan]);

  const [hasPosted, setHasPosted] = useState(false);
  const [checkingPosted, setCheckingPosted] = useState(false);
  const [posting, setPosting] = useState(false);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [kbHeight, setKbHeight] = useState(0);
  const [kbVisible, setKbVisible] = useState(false);
  const [barangay, setBarangay] = useState("");
  const [purok, setPurok] = useState("");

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

  // Reset states when closing main modal
  useEffect(() => {
    if (!visible) {
      setIsPostModalOpen(false);
      setCaption("");
      setPosting(false);
      setCheckingPosted(false);
      setHasPosted(false);
      setBarangay("");
      setPurok("");
    }
  }, [visible]);

  // Check Firestore if user already posted THIS scan
  useEffect(() => {
    let alive = true;

    const run = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid || !scan) {
        if (alive) setHasPosted(false);
        return;
      }

      try {
        if (alive) setCheckingPosted(true);

        const uniquePostKey = buildUniquePostKey({
          uid,
          summary: scan,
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

    if (visible && scan) run();

    return () => {
      alive = false;
    };
  }, [scan, visible]);

  if (!scan) return null;

  const scanLocation = (scan as any)?.location;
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

      if (!scanLocation) {
        showAlert({
          type: "warning",
          message: "Location missing",
          description: "This scan has no saved location. Please rescan.",
        });
        return;
      }

      // ✅ Final safety check
      const uniquePostKey = buildUniquePostKey({ uid, summary: scan });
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
        summary: scan,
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

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color="#111" />
            </TouchableOpacity>

            <AppheaderText style={styles.headerTitle}>
              Scan Details
            </AppheaderText>

            <View style={{ width: s(34) }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* images */}
            <View style={{ width: "100%" }}>
              <ResultImageCarousel images={images} />
            </View>

            {/* title */}
            <AppheaderText style={styles.title}>
              {plant?.name || "Unknown Plant"}
            </AppheaderText>

            {/* Common Names */}
            <AppText style={styles.sectionLabel}>Common Names</AppText>
            <View style={styles.pillsWrap}>
              {(plant?.common_names ?? []).length > 0 ? (
                (plant?.common_names ?? []).map((name, idx) => (
                  <View key={idx} style={styles.pill}>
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
            <ImageMapCarousel
              images={plant?.similar_images?.map((img) => img.url) || []}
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
              <Dropdown
                header="Toxicity"
                description={plant?.toxicity ?? "N/A"}
              />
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

            {/* extra spacing for bottom bar */}
            <View style={{ height: vs(80) }} />
          </ScrollView>

          {/* Bottom bar */}
          <View style={styles.bottomBar}>
            <TouchableOpacity style={styles.roundBtn} onPress={onClose}>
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
              ) : (
                <>
                  <Ionicons name="paper-plane" size={18} color="white" />
                  <Text style={styles.postBtnText}>Post to Map</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Caption Modal (TRUE keyboard-safe bottom sheet) */}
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
                    <TouchableOpacity
                      onPress={closePostModal}
                      disabled={posting}
                    >
                      <Ionicons name="close" size={22} color="#333" />
                    </TouchableOpacity>
                  </View>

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

                  {/* ✅ max ~10 lines height + scroll inside */}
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
      </View>
    </Modal>
  );
};

export default ResultDetailsModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: s(5),
  },
  card: {
    backgroundColor: AppColors.BG,
    borderRadius: 18,
    overflow: "hidden",
    maxHeight: "92%",
  },
  header: {
    height: vs(52),
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#eaeaea",
    paddingHorizontal: s(10),
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  closeBtn: {
    width: s(34),
    height: s(34),
    borderRadius: 999,
    backgroundColor: "#f2f2f2",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: s(15), textAlign: "center" },

  scrollContent: { paddingBottom: s(18) },
  title: {
    textAlign: "center",
    fontSize: s(28),
    marginTop: s(10),
    marginBottom: s(6),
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

  // ✅ Bottom-sheet caption modal styles
  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  sheetWrap: {
    padding: s(16),
  },
  sheetCard: {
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
  captionLabel: { fontFamily: "Poppins-Bold", marginBottom: s(6) },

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
  // approximate 10 lines: lineHeight(18) * 10 = 180, + padding
  captionScrollBox: {
    maxHeight: vs(210),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    backgroundColor: "#fafafa",
  },

  captionInput: {
    minHeight: vs(90), // about 4 lines
    maxHeight: vs(210), // about 10 lines (the cap)
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    padding: s(10),
    backgroundColor: "#fafafa",
    textAlignVertical: "top",
    lineHeight: 18,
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
  helperText: {
    textAlign: "center",
    fontFamily: "Poppins-Medium",
    color: AppColors.button,
  },
});
