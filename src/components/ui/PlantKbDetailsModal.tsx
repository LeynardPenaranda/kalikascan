import React, { FC, useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Pressable,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppColors } from "../../styles/colors";
import AppheaderText from "./AppheaderText";
import AppText from "./AppText";

import type { PlantIdKbPlantDetails } from "../../api/plantIdKbPlantDetails";

type Props = {
  visible: boolean;
  onClose: () => void;
  loading?: boolean;
  data: PlantIdKbPlantDetails | null;
  error?: string | null;
};

const PlantKbDetailsModal: FC<Props> = ({
  visible,
  onClose,
  loading = false,
  data,
  error,
}) => {
  useEffect(() => {
    // reset local state later if needed
  }, [visible]);

  const imageUrl = useMemo(() => data?.image?.value?.trim(), [data]);
  const title = useMemo(() => data?.name?.trim() || "Plant Details", [data]);

  const taxonomyEntries = useMemo(() => {
    const t = data?.taxonomy || {};
    return Object.entries(t);
  }, [data]);

  const wateringText = useMemo(() => {
    const min = data?.watering?.min;
    const max = data?.watering?.max;
    if (typeof min !== "number" && typeof max !== "number") return null;
    return `${typeof min === "number" ? min : "N/A"} - ${
      typeof max === "number" ? max : "N/A"
    }`;
  }, [data]);

  const referenceUrl = useMemo(() => data?.url?.trim() || "", [data]);

  const handleCopyUrl = async () => {
    const url = referenceUrl.trim();
    if (!url) return;
    await Clipboard.setStringAsync(url);
    // no button, no extra UI – just copy silently
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        {/* ✅ Safe Area wrapper so it won't exceed/notch/home indicator */}
        <SafeAreaView style={styles.safeCard} edges={["top", "bottom"]}>
          {/* header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color="#111" />
            </TouchableOpacity>

            <AppheaderText style={styles.headerTitle}>
              Plant Information
            </AppheaderText>

            <View style={{ width: s(34) }} />
          </View>

          {/* content */}
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Loading / Error */}
            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={AppColors.button} />
                <Text style={styles.helperText}>Loading plant details...</Text>
              </View>
            ) : error ? (
              <View style={styles.centerBox}>
                <Ionicons name="warning-outline" size={22} color="#C62828" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : !data ? (
              <View style={styles.centerBox}>
                <Text style={styles.helperText}>No data to show.</Text>
              </View>
            ) : (
              <>
                {/* Image */}
                <View style={styles.heroWrap}>
                  {imageUrl ? (
                    <Image
                      source={{ uri: imageUrl }}
                      style={styles.heroImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.heroFallback}>
                      <Ionicons name="image-outline" size={28} color="#777" />
                      <Text style={styles.helperText}>No image available.</Text>
                    </View>
                  )}
                </View>

                {/* Title */}
                <View style={styles.titleRow}>
                  <AppheaderText style={styles.title}>{title}</AppheaderText>

                  {!!data.rank && (
                    <View style={styles.rankPill}>
                      <Text style={styles.rankText}>
                        {String(data.rank).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Meta pills */}
                <View style={styles.metaRow}>
                  {!!wateringText && (
                    <View style={styles.metaPill}>
                      <Ionicons
                        name="water-outline"
                        size={16}
                        color="#0f5132"
                      />
                      <Text style={styles.metaText}>
                        Water/day: {wateringText}
                      </Text>
                    </View>
                  )}

                  {typeof data.gbif_id === "number" && (
                    <View style={styles.metaPillGray}>
                      <Text style={styles.metaTextGray}>
                        GBIF: {data.gbif_id}
                      </Text>
                    </View>
                  )}

                  {typeof data.inaturalist_id === "number" && (
                    <View style={styles.metaPillGray}>
                      <Text style={styles.metaTextGray}>
                        iNat: {data.inaturalist_id}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Common Names */}
                <AppText style={styles.sectionLabel}>Common Names</AppText>
                <View style={styles.pillsWrap}>
                  {(data.common_names || []).length > 0 ? (
                    (data.common_names || []).map((name, idx) => (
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

                {/* Description */}
                <AppText style={styles.sectionLabel}>About</AppText>
                <View style={styles.grayBox}>
                  <AppText style={{ textAlign: "justify" }}>
                    {data.description?.value?.trim() || "N/A"}
                  </AppText>
                </View>

                {/* Edible parts */}
                <AppText style={styles.sectionLabel}>Edible Parts</AppText>
                <View style={styles.pillsWrap}>
                  {(data.edible_parts || []).length > 0 ? (
                    (data.edible_parts || []).map((p, idx) => (
                      <View key={`${p}-${idx}`} style={styles.pillAlt}>
                        <AppText style={styles.pillAltText}>{p}</AppText>
                      </View>
                    ))
                  ) : (
                    <View style={styles.inlineBox}>
                      <AppText style={styles.inlineText}>N/A</AppText>
                    </View>
                  )}
                </View>

                {/* Propagation */}
                <AppText style={styles.sectionLabel}>
                  Propagation Methods
                </AppText>
                <View style={styles.pillsWrap}>
                  {(data.propagation_methods || []).length > 0 ? (
                    (data.propagation_methods || []).map((m, idx) => (
                      <View key={`${m}-${idx}`} style={styles.pillAlt}>
                        <AppText style={styles.pillAltText}>{m}</AppText>
                      </View>
                    ))
                  ) : (
                    <View style={styles.inlineBox}>
                      <AppText style={styles.inlineText}>N/A</AppText>
                    </View>
                  )}
                </View>

                {/* Taxonomy */}
                <AppText style={styles.sectionLabel}>Taxonomy</AppText>
                <View style={styles.taxBox}>
                  {taxonomyEntries.length === 0 ? (
                    <View style={styles.inlineBox}>
                      <AppText style={styles.inlineText}>
                        No taxonomy available.
                      </AppText>
                    </View>
                  ) : (
                    taxonomyEntries.map(([key, value]) => (
                      <View key={key} style={styles.taxRow}>
                        <AppText style={styles.dot}>•</AppText>
                        <AppText style={styles.taxKey}>
                          {key.charAt(0).toUpperCase() + key.slice(1)}:
                        </AppText>
                        <AppText style={styles.taxValue}>
                          {String(value)}
                        </AppText>
                      </View>
                    ))
                  )}
                </View>

                {/* Synonyms */}
                <AppText style={styles.sectionLabel}>Synonyms</AppText>
                <View style={styles.grayBox}>
                  <AppText>
                    {(data.synonyms || []).length > 0
                      ? (data.synonyms || []).join(", ")
                      : "N/A"}
                  </AppText>
                </View>

                {/* Links (tap to copy silently) */}
                <AppText style={styles.sectionLabel}>
                  Reference URL (tap to copy)
                </AppText>
                <Pressable
                  onPress={handleCopyUrl}
                  disabled={!referenceUrl}
                  style={({ pressed }) => [
                    styles.grayBox,
                    pressed && referenceUrl ? { opacity: 0.85 } : null,
                  ]}
                >
                  <AppText style={styles.urlText}>
                    {referenceUrl || "N/A"}
                  </AppText>
                </Pressable>

                {/* spacer so bottom bar never overlaps content */}
                <View style={{ height: vs(90) }} />
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

export default PlantKbDetailsModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
  },

  // ✅ SafeAreaView is the full-screen "card"
  safeCard: {
    flex: 1,
    width: "100%",
    backgroundColor: AppColors.BG,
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

  centerBox: {
    paddingTop: vs(24),
    alignItems: "center",
    justifyContent: "center",
    gap: vs(10),
  },
  helperText: {
    color: "#666",
    fontFamily: "Poppins-Regular",
  },
  errorText: {
    color: "#C62828",
    fontFamily: "Poppins-Bold",
    paddingHorizontal: s(16),
    textAlign: "center",
  },

  heroWrap: {
    width: "100%",
    height: vs(240),
    backgroundColor: "#eee",
  },
  heroImg: {
    width: "100%",
    height: "100%",
  },
  heroFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: vs(6),
  },

  titleRow: {
    marginTop: s(10),
    paddingHorizontal: s(12),
    alignItems: "center",
    justifyContent: "center",
    gap: s(8),
  },
  title: { textAlign: "center", fontSize: s(26) },

  rankPill: {
    paddingHorizontal: s(12),
    paddingVertical: vs(6),
    borderRadius: 999,
    backgroundColor: "#E8F5E9",
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  rankText: { color: "#2E7D32", fontFamily: "Poppins-Bold", fontSize: s(12) },

  metaRow: {
    marginTop: s(10),
    paddingHorizontal: s(12),
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  metaPill: {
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
  metaText: { color: "#0f5132", fontFamily: "Poppins-Bold", fontSize: s(12) },

  metaPillGray: {
    backgroundColor: "#f2f2f2",
    borderWidth: 1,
    borderColor: "#e5e5e5",
    paddingHorizontal: s(10),
    paddingVertical: vs(6),
    borderRadius: 999,
  },
  metaTextGray: { color: "#333", fontFamily: "Poppins-Bold", fontSize: s(12) },

  sectionLabel: {
    fontFamily: "Poppins-Bold",
    marginLeft: s(12),
    marginTop: s(14),
    fontSize: s(16),
  },

  pillsWrap: {
    backgroundColor: AppColors.BG,
    padding: 12,
    borderRadius: 12,
    marginHorizontal: s(12),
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

  pillAlt: {
    width: "48%",
    backgroundColor: "#111",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  pillAltText: { color: "white", textAlign: "center" },

  grayBox: {
    backgroundColor: "#c4c1c15d",
    marginHorizontal: s(12),
    padding: s(10),
    borderRadius: vs(10),
  },

  // ✅ make URL look tappable without adding a button
  urlText: {
    textDecorationLine: "underline",
  },

  taxBox: {
    backgroundColor: "#E5E5E5",
    marginHorizontal: s(12),
    marginTop: s(10),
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
  bottomInfo: {
    flex: 1,
    height: vs(50),
    marginLeft: s(10),
    borderRadius: 999,
    backgroundColor: "#f2f2f2",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomInfoText: {
    fontFamily: "Poppins-Bold",
    color: "#333",
    fontSize: s(13),
  },
});
