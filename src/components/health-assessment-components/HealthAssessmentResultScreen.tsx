import React, { FC, useMemo } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";

import { AppColors } from "../../styles/colors";
import AppheaderText from "../../components/ui/AppheaderText";
import AppText from "../../components/ui/AppText";
import ResultImageCarousel from "../../components/camera/ResultImageCarousel";
import SimilarImagesCarousel from "../../components/ui/SimilarImagesCarousel";
import type { RootState } from "../../store/store";
import { PlantIdDiseaseSuggestion } from "../../types/healthAssessments";

/** normalize 0..1 or 0..100 to 0..1 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

/** SAME thresholds + colors as your app */
function getConfidence(p?: number | null) {
  if (typeof p !== "number") return null;

  const clamped = Math.max(0, Math.min(1, p));
  const percent = Math.round(clamped * 100);

  if (clamped >= 0.85)
    return {
      value: clamped,
      percent,
      label: "High" as const,
      color: "#2E7D32",
      bg: "#E8F5E9",
      border: "#C8E6C9",
    };

  if (clamped >= 0.6)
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
function getHealthPalette(isHealthy: boolean | null) {
  if (isHealthy === true) {
    return {
      accent: "#2E7D32",
      softBg: "#E8F5E9",
      border: "#C8E6C9",
      icon: "leaf-outline" as const,
    };
  }

  // unhealthy / unknown -> alert red (still friendly)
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

  // pill must be red if LOW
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

const HealthAssessmentResultScreen: FC = () => {
  const navigation = useNavigation<any>();

  const summary = useSelector(
    (s: RootState) => s.healthAssessmentSlice.lastHealthScan,
  );

  const images = useMemo(() => summary?.imageUrls ?? [], [summary]);
  const isHealthy = summary?.isHealthyBinary ?? null;

  const healthPalette = useMemo(() => getHealthPalette(isHealthy), [isHealthy]);

  const confidenceProb = useMemo(() => {
    if (!summary) return null;

    if (summary.isHealthyBinary === true) {
      return normalizeProbability(summary.isHealthyProbability);
    }
    if (summary.isHealthyBinary === false) {
      return normalizeProbability(summary.topDisease?.probability);
    }
    return normalizeProbability(summary.isPlantProbability);
  }, [summary]);

  const confidence = useMemo(
    () => getConfidence(confidenceProb),
    [confidenceProb],
  );
  const isLowConfidence = confidence?.label === "Low";

  const goHomeAndReset = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  // ✅ FIX: Scan Again should not use goBack (can fail). Go straight to camera.
  const onScanAgain = () => {
    navigation.navigate("HealthCameraScreen" as any);
  };

  if (!summary) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="medkit-outline" size={44} color="#2E7D32" />
          <Text style={styles.emptyTitle}>No health result found</Text>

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
        <View style={styles.topRightBtns}>
          <TouchableOpacity style={styles.iconBtn} onPress={goHomeAndReset}>
            <Ionicons name="close" size={25} color="white" />
          </TouchableOpacity>
        </View>

        <View style={{ width: "100%" }}>
          <ResultImageCarousel images={images} />
        </View>

        {/* ✅ Redesigned alert/healthy header */}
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
              <Ionicons name={healthPalette.icon} size={20} color="white" />
            </View>

            <View style={{ flex: 1 }}>
              <AppheaderText
                style={[styles.title, { color: healthPalette.accent }]}
              >
                {isHealthy === true
                  ? "Plant looks healthy"
                  : "Plant may be unhealthy"}
              </AppheaderText>

              <AppText style={styles.subTitle}>
                {isHealthy === true
                  ? "No major disease signals detected."
                  : "This looks like an issue—check the results below."}
              </AppText>
            </View>
          </View>

          {/* Confidence badge */}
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
                style={[styles.confidencePercent, { color: confidence.color }]}
              >
                {confidence.percent}%
              </Text>
            </View>
          )}

          {/* low confidence warning */}
          {isLowConfidence && (
            <View style={styles.lowConfidenceWarn}>
              <Ionicons name="warning-outline" size={18} color="#C62828" />
              <Text style={styles.lowConfidenceWarnText}>
                Low confidence detected. Try scanning again with brighter
                lighting, a closer shot, and focus on the affected area (leaf
                spots, yellowing, mold, pests). 📸
              </Text>
            </View>
          )}
        </View>

        {!!summary.questionText && isHealthy === false && (
          <View style={styles.questionBox}>
            <Ionicons name="help-circle-outline" size={18} color="#1f2937" />
            <Text style={styles.questionText}>{summary.questionText}</Text>
          </View>
        )}

        {isHealthy === true ? (
          <View style={{ marginTop: s(10), marginHorizontal: s(10) }}>
            <View style={styles.grayBox}>
              <AppText style={{ textAlign: "justify" }}>
                Tip: For best results, capture clear photos of leaves
                (front/back), stem, and any affected areas under bright light.
                📸
              </AppText>
            </View>
          </View>
        ) : (
          <View style={{ marginTop: s(10) }}>
            <AppText style={styles.sectionLabel}>
              Possible diseases / issues
            </AppText>

            {(summary.diseaseSuggestions ?? []).length > 0 ? (
              <View style={{ paddingHorizontal: s(10), gap: s(10) }}>
                {summary.diseaseSuggestions.slice(0, 5).map((d, idx) => (
                  <DiseaseCard key={d.id ?? `${idx}`} d={d} index={idx} />
                ))}
              </View>
            ) : (
              <View style={[styles.inlineBox, { marginHorizontal: s(10) }]}>
                <AppText style={styles.inlineText}>
                  No disease suggestions returned.
                </AppText>
              </View>
            )}
          </View>
        )}

        <View style={{ height: vs(90) }} />
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.roundBtn} onPress={goHomeAndReset}>
          <Ionicons name="close" size={20} color="white" />
        </TouchableOpacity>

        {/* ✅ Scan Again stays GREEN like before + fixed navigation */}
        <TouchableOpacity style={styles.primaryBtn} onPress={onScanAgain}>
          <Ionicons name="camera-outline" size={18} color="white" />
          <Text style={styles.primaryBtnText}>Scan Again</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default HealthAssessmentResultScreen;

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

  primaryBtn: {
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
  primaryBtnText: {
    color: "white",
    fontFamily: "Poppins-Bold",
    fontSize: s(14),
  },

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
