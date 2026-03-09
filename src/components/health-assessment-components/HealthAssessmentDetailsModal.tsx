// components/ui/HealthAssessmentDetailsModal.tsx
import React, { FC, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

import { AppColors } from "../../styles/colors";

import ResultImageCarousel from "../camera/ResultImageCarousel";

import type { PlantIdDiseaseSuggestion } from "../../types/healthAssessments";
import type { HealthAssessmentDoc } from "../../api/fetch-firebase-docs/healthAssessmentScans";
import { fetchHealthAssessmentScanById } from "../../api/fetch-firebase-docs/healthAssessmentScans";
import AppText from "../ui/AppText";
import SimilarImagesCarousel from "../ui/SimilarImagesCarousel";
import AppheaderText from "../ui/AppheaderText";

type Props = {
  visible: boolean;
  onClose: () => void;

  /** Use EITHER doc OR (uid+scanId) */
  doc?: HealthAssessmentDoc | null;

  uid?: string;
  scanId?: string | null;
};

/** normalize 0..1 or 0..100 to 0..1 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

/** Detect if health scan is not a plant */
function isNotPlantHealthScan(doc: any): boolean {
  const binary =
    doc?.isPlantBinary ??
    doc?.response?.result?.is_plant?.binary ??
    doc?.result?.is_plant?.binary ??
    null;

  const prob =
    normalizeProbability(doc?.isPlantProbability) ??
    normalizeProbability(doc?.response?.result?.is_plant?.probability) ??
    normalizeProbability(doc?.result?.is_plant?.probability) ??
    normalizeProbability(doc?.probability);

  return binary === false || (typeof prob === "number" && prob < 0.1);
}

/** SAME thresholds + colors as your app */
function getConfidence(p?: number | null) {
  if (typeof p !== "number") return null;

  const clamped = Math.max(0, Math.min(1, p));
  const percent = Math.round(clamped * 100);

  if (percent >= 70)
    return {
      value: clamped,
      percent,
      label: "High" as const,
      color: "#2E7D32",
      bg: "#E8F5E9",
      border: "#C8E6C9",
    };

  if (percent >= 40)
    return {
      value: clamped,
      percent,
      label: "Medium" as const,
      color: "#F9A825",
      bg: "#FFF8E1",
      border: "#FFECB3",
    };

  return {
    value: clamped,
    percent,
    label: "Low" as const,
    color: "#C62828",
    bg: "#FFEBEE",
    border: "#FFCDD2",
  };
}

/** Alert palette for the big title area */
function getHealthPalette(
  state: "healthy" | "unhealthy" | "not_plant" | "unknown",
) {
  if (state === "healthy") {
    return {
      accent: "#2E7D32",
      softBg: "#E8F5E9",
      border: "#C8E6C9",
      icon: "leaf-outline" as const,
    };
  }

  if (state === "not_plant") {
    return {
      accent: "#C62828",
      softBg: "#FFEBEE",
      border: "#FFCDD2",
      icon: "ban-outline" as const,
    };
  }

  return {
    accent: "#C62828",
    softBg: "#FFEBEE",
    border: "#FFCDD2",
    icon: "warning-outline" as const,
  };
}

const TreatmentBlock: FC<{ title: string; items?: string[] }> = ({
  title,
  items,
}) => {
  if (!items?.length) return null;
  return (
    <View style={{ marginTop: s(10) }}>
      <AppText style={styles.sectionLabel}>{title}</AppText>
      <View style={styles.grayBox}>
        {items.map((t, idx) => (
          <Text key={`${title}-${idx}`} style={styles.bullet}>
            • {t}
          </Text>
        ))}
      </View>
    </View>
  );
};

const DiseaseCard: FC<{ d: PlantIdDiseaseSuggestion; index: number }> = ({
  d,
  index,
}) => {
  const prob = normalizeProbability(d.probability) ?? 0;
  const conf = getConfidence(prob);

  const pillBg = conf?.label === "Low" ? "#FFEBEE" : (conf?.bg ?? "#f3f4f6");
  const pillBorder =
    conf?.label === "Low" ? "#FFCDD2" : (conf?.border ?? "#e5e7eb");
  const pillTextColor =
    conf?.label === "Low" ? "#C62828" : (conf?.color ?? "#374151");

  return (
    <View style={styles.diseaseCard}>
      <View style={styles.diseaseHeader}>
        <Text style={styles.diseaseTitle}>
          {index + 1}. {d.details?.local_name || d.name}
        </Text>

        <View
          style={[
            styles.diseasePill,
            { backgroundColor: pillBg, borderColor: pillBorder },
          ]}
        >
          <Ionicons name="analytics-outline" size={14} color={pillTextColor} />
          <Text style={[styles.diseasePillText, { color: pillTextColor }]}>
            {conf?.label ?? "—"} · {conf?.percent ?? 0}%
          </Text>
        </View>
      </View>

      {!!d.details?.description && (
        <View style={styles.grayBox}>
          <AppText style={{ textAlign: "justify" }}>
            {d.details.description}
          </AppText>
        </View>
      )}

      <TreatmentBlock
        title="Biological treatment"
        items={d.details?.treatment?.biological}
      />
      <TreatmentBlock
        title="Chemical treatment"
        items={d.details?.treatment?.chemical}
      />
      <TreatmentBlock
        title="Prevention"
        items={d.details?.treatment?.prevention}
      />

      {(d.similar_images?.length ?? 0) > 0 && (
        <View style={{ marginTop: s(10) }}>
          <AppText style={styles.sectionLabel}>
            Similar cases (same suspected disease)
          </AppText>
          <SimilarImagesCarousel
            items={
              d.similar_images?.map((img) => ({
                url: img.url,
                similarity: img.similarity,
                citation: img.citation,
                license_name: img.license_name,
              })) || []
            }
          />
        </View>
      )}
    </View>
  );
};

const HealthAssessmentDetailsModal: FC<Props> = ({
  visible,
  onClose,
  doc,
  uid,
  scanId,
}) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<HealthAssessmentDoc | null>(doc ?? null);

  useEffect(() => {
    setData(doc ?? null);
  }, [doc]);

  useEffect(() => {
    if (!visible) return;
    if (doc) return;
    if (!uid || !scanId) return;

    (async () => {
      try {
        setLoading(true);
        const res = await fetchHealthAssessmentScanById({ uid, scanId });
        setData(res);
      } catch (e) {
        console.log("[HealthModal] fetch by id failed:", e);
        setData(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [visible, doc, uid, scanId]);

  const images = useMemo(() => data?.imageUrls ?? [], [data]);
  const notPlant = useMemo(() => isNotPlantHealthScan(data), [data]);

  const isHealthy = useMemo(() => {
    if (!data || notPlant) return null;
    return data?.isHealthyBinary ?? null;
  }, [data, notPlant]);

  const healthState = useMemo(() => {
    if (notPlant) return "not_plant" as const;
    if (isHealthy === true) return "healthy" as const;
    if (isHealthy === false) return "unhealthy" as const;
    return "unknown" as const;
  }, [notPlant, isHealthy]);

  const healthPalette = useMemo(
    () => getHealthPalette(healthState),
    [healthState],
  );

  const confidenceProb = useMemo(() => {
    if (!data) return null;

    if (notPlant) {
      return (
        normalizeProbability(data.isPlantProbability) ??
        normalizeProbability(
          (data as any)?.response?.result?.is_plant?.probability,
        ) ??
        normalizeProbability((data as any)?.probability)
      );
    }

    if (data.isHealthyBinary === true) {
      return normalizeProbability(data.isHealthyProbability);
    }

    if (data.isHealthyBinary === false) {
      return normalizeProbability(data.topDisease?.probability);
    }

    return normalizeProbability(data.isPlantProbability);
  }, [data, notPlant]);

  const confidence = useMemo(
    () => getConfidence(confidenceProb),
    [confidenceProb],
  );

  const isLowConfidence = confidence?.label === "Low";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <AppheaderText style={styles.headerTitle}>
              Health Assessment
            </AppheaderText>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={22} color="#111" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={AppColors.button} />
              <Text style={styles.loadingText}>Loading health result...</Text>
            </View>
          ) : !data ? (
            <View style={styles.loadingBox}>
              <Ionicons name="alert-circle-outline" size={36} color="#C62828" />
              <Text style={styles.loadingText}>No health result found.</Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: vs(20) }}
            >
              <View style={{ width: "100%" }}>
                <ResultImageCarousel images={images} />
              </View>

              <View style={styles.titleRow}>
                <View
                  style={[
                    styles.statusCard,
                    {
                      backgroundColor: healthPalette.softBg,
                      borderColor: healthPalette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statusIconWrap,
                      { backgroundColor: healthPalette.accent },
                    ]}
                  >
                    <Ionicons
                      name={healthPalette.icon}
                      size={20}
                      color="white"
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <AppheaderText
                      style={[styles.title, { color: healthPalette.accent }]}
                    >
                      {notPlant
                        ? "Not a Plant"
                        : isHealthy === true
                          ? "Plant looks healthy"
                          : "Plant may be unhealthy"}
                    </AppheaderText>

                    <AppText style={styles.subTitle}>
                      {notPlant
                        ? "This scanned image does not appear to be a plant."
                        : isHealthy === true
                          ? "No major disease signals detected."
                          : "This looks like an issue—check the results below."}
                    </AppText>
                  </View>
                </View>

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
                      {notPlant
                        ? "Plant Confidence"
                        : `Confidence: ${confidence.label}`}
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

                {notPlant && (
                  <View style={styles.notPlantWarn}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={18}
                      color="#C62828"
                    />
                    <Text style={styles.notPlantWarnText}>
                      This scanned image does not appear to be a plant. Please
                      try again using a clearer plant photo with visible leaves,
                      stem, bark, or the whole plant.
                    </Text>
                  </View>
                )}

                {isLowConfidence && (
                  <View style={styles.lowConfidenceWarn}>
                    <Ionicons
                      name="warning-outline"
                      size={18}
                      color="#C62828"
                    />
                    <Text style={styles.lowConfidenceWarnText}>
                      {notPlant
                        ? "This scan has very low plant confidence. Try scanning again with a clearer plant photo under brighter lighting."
                        : "Low confidence detected. Try scanning again with brighter lighting, a closer shot, and focus on the affected area (leaf spots, yellowing, mold, pests). 📸"}
                    </Text>
                  </View>
                )}
              </View>

              {!!data.questionText && isHealthy === false && !notPlant && (
                <View style={styles.questionBox}>
                  <Ionicons
                    name="help-circle-outline"
                    size={18}
                    color="#1f2937"
                  />
                  <Text style={styles.questionText}>{data.questionText}</Text>
                </View>
              )}

              {notPlant ? (
                <View style={{ marginTop: s(10), marginHorizontal: s(10) }}>
                  <AppText style={styles.sectionLabel}>Result</AppText>
                  <View style={styles.grayBox}>
                    <AppText style={{ textAlign: "justify" }}>
                      We could not identify this scan as a plant. To improve the
                      result, retake the photo with better lighting, less blur,
                      and make sure the plant is the main subject in the image.
                    </AppText>
                  </View>
                </View>
              ) : isHealthy === true ? (
                <View style={{ marginTop: s(10), marginHorizontal: s(10) }}>
                  <View style={styles.grayBox}>
                    <AppText style={{ textAlign: "justify" }}>
                      Tip: For best results, capture clear photos of leaves
                      (front/back), stem, and any affected areas under bright
                      light. 📸
                    </AppText>
                  </View>
                </View>
              ) : (
                <View style={{ marginTop: s(10) }}>
                  <AppText style={styles.sectionLabel}>
                    Possible diseases / issues
                  </AppText>

                  {(data.diseaseSuggestions ?? []).length > 0 ? (
                    <View style={{ paddingHorizontal: s(10), gap: s(10) }}>
                      {data.diseaseSuggestions.slice(0, 5).map((d, idx) => (
                        <DiseaseCard key={d.id ?? `${idx}`} d={d} index={idx} />
                      ))}
                    </View>
                  ) : (
                    <View
                      style={[styles.inlineBox, { marginHorizontal: s(10) }]}
                    >
                      <AppText style={styles.inlineText}>
                        No disease suggestions returned.
                      </AppText>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default HealthAssessmentDetailsModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "#00000066",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "95%",
    backgroundColor: AppColors.BG,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: "hidden",
    paddingBottom: s(40),
  },

  headerRow: {
    backgroundColor: "white",
    paddingHorizontal: s(12),
    paddingVertical: vs(12),
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontSize: s(16),
  },
  closeBtn: {
    width: s(36),
    height: s(36),
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f2f2f2",
  },

  loadingBox: {
    padding: s(18),
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    fontFamily: "Poppins-Medium",
    color: "#666",
  },

  titleRow: {
    marginTop: s(12),
    paddingHorizontal: s(10),
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: s(8),
  },

  statusCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: vs(12),
    paddingHorizontal: s(12),
    flexDirection: "row",
    alignItems: "center",
    gap: s(12),
  },
  statusIconWrap: {
    width: s(38),
    height: s(38),
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },

  title: { textAlign: "left", fontSize: s(20), flexShrink: 1 },
  subTitle: {
    textAlign: "left",
    color: "#444",
    fontSize: s(12),
    marginTop: vs(2),
  },

  confidenceBadge: {
    marginTop: s(6),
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

  notPlantWarn: {
    marginTop: s(8),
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
  notPlantWarnText: {
    flex: 1,
    color: "#C62828",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
    lineHeight: 16,
  },

  lowConfidenceWarn: {
    marginTop: s(8),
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
  lowConfidenceWarnText: {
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

  grayBox: {
    backgroundColor: "#c4c1c15d",
    marginTop: s(8),
    padding: s(10),
    borderRadius: vs(10),
  },

  questionBox: {
    marginTop: s(10),
    marginHorizontal: s(10),
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    borderRadius: 12,
    paddingVertical: vs(10),
    paddingHorizontal: s(10),
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  questionText: {
    flex: 1,
    color: "#1f2937",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
    lineHeight: 16,
  },

  diseaseCard: {
    backgroundColor: "white",
    borderRadius: 14,
    padding: s(12),
    borderWidth: 1,
    borderColor: "#eee",
  },
  diseaseHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: s(10),
  },
  diseaseTitle: {
    flex: 1,
    fontFamily: "Poppins-Bold",
    fontSize: s(14),
    color: "#111",
  },
  diseasePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: s(10),
    paddingVertical: vs(6),
    borderRadius: 999,
    borderWidth: 1,
  },
  diseasePillText: {
    fontFamily: "Poppins-Bold",
    fontSize: s(12),
  },

  bullet: {
    fontFamily: "Poppins-Regular",
    color: "#222",
    lineHeight: 18,
    marginBottom: 6,
  },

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
    marginTop: s(10),
  },
  inlineText: {
    fontFamily: "Poppins-Regular",
    color: "#666",
    textAlign: "center",
  },
});
