import React, { FC, useCallback, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Image,
  TouchableOpacity,
  SectionList,
  ActivityIndicator,
} from "react-native";
import AppheaderText from "../../components/ui/AppheaderText";
import { s, vs } from "react-native-size-matters";
import {
  NavigationProp,
  useNavigation,
  useFocusEffect,
} from "@react-navigation/native";
import type {
  AuthStackParamList,
  ConfidenceInfo,
  FlorinHealthContext,
} from "../../types/navigation";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";

import {
  fetchPlantScans,
  type PlantScanDoc,
} from "../../api/fetch-firebase-docs/plantScans";

import {
  fetchHealthAssessmentScans,
  type HealthAssessmentDoc,
} from "../../api/fetch-firebase-docs/healthAssessmentScans";

/** Normalize 0..1 or 0..100 into 0..1 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

function getConfidence(p?: number | null): ConfidenceInfo {
  if (typeof p !== "number") return null;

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
}

type SectionRow =
  | { kind: "health"; doc: HealthAssessmentDoc }
  | { kind: "plant"; doc: PlantScanDoc };

type SectionType = {
  title: string;
  data: SectionRow[];
  emptyText: string;
};

const ChatbotScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const uid = useSelector((s: RootState) => s.userSlice.uid);

  const [plantScans, setPlantScans] = useState<PlantScanDoc[]>([]);
  const [healthScans, setHealthScans] = useState<HealthAssessmentDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;

    const [plants, health] = await Promise.all([
      fetchPlantScans(uid),
      fetchHealthAssessmentScans(uid),
    ]);

    setPlantScans(plants ?? []);
    setHealthScans(health ?? []);
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      (async () => {
        setLoading(true);
        await load();
        if (mounted) setLoading(false);
      })();

      return () => {
        mounted = false;
      };
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const healthList = useMemo(
    () => (healthScans ?? []).filter((x) => !!(x as any)?.accessToken),
    [healthScans],
  );

  const plantList = useMemo(
    () => (plantScans ?? []).filter((x) => !!x.accessToken),
    [plantScans],
  );

  const openPlantChat = useCallback(
    (scan: PlantScanDoc) => {
      const token = scan.accessToken ?? null;
      if (!token) return;

      const plantName = scan.topSuggestion?.name || "Unknown Plant";
      const thumbnailUrl = scan.imageUrls?.[0] ?? null;

      const topProbability =
        normalizeProbability(scan.topSuggestion?.probability) ??
        normalizeProbability((scan as any)?.isPlant?.probability) ??
        normalizeProbability((scan as any)?.probability) ??
        null;

      const confidence = getConfidence(topProbability);

      navigation.navigate("FlorinScreen", {
        accessToken: token,
        mode: "plant",
        plantName,
        thumbnailUrl,
        confidence,
      });
    },
    [navigation],
  );

  const openHealthChat = useCallback(
    (h: HealthAssessmentDoc) => {
      const token = (h as any)?.accessToken ?? null;
      if (!token) return;

      const thumb = (h as any)?.imageUrls?.[0] ?? null;

      const healthContext: FlorinHealthContext = {
        isHealthyBinary: (h as any)?.isHealthyBinary ?? null,
        isHealthyProbability: normalizeProbability(
          (h as any)?.isHealthyProbability,
        ),
        topDiseaseName: (h as any)?.topDisease?.name ?? null,
        topDiseaseProbability: normalizeProbability(
          (h as any)?.topDisease?.probability,
        ),
      };

      navigation.navigate("FlorinScreen", {
        accessToken: token,
        mode: "health",
        thumbnailUrl: thumb,
        healthContext,
        plantName: null,
        confidence: null,
      });
    },
    [navigation],
  );

  /**  Show percent for Low / Medium / High (all) */
  const renderPercentBadge = useCallback((conf: ConfidenceInfo) => {
    if (!conf) return null;

    return (
      <View
        style={[
          styles.percentBadge,
          { backgroundColor: conf.bg, borderColor: conf.border },
        ]}
      >
        <Text style={[styles.percentText, { color: conf.color }]}>
          {conf.percent}%
        </Text>
      </View>
    );
  }, []);

  const sections: SectionType[] = useMemo(() => {
    return [
      {
        title: "Health Assessments",
        data: healthList.map((doc) => ({ kind: "health" as const, doc })),
        emptyText: "No health assessments yet 🩺",
      },
      {
        title: "Plant Scans",
        data: plantList.map((doc) => ({ kind: "plant" as const, doc })),
        emptyText: "No plant scans yet 🌿",
      },
    ];
  }, [healthList, plantList]);

  const renderItem = useCallback(
    ({ item }: { item: SectionRow }) => {
      if (item.kind === "plant") {
        const doc = item.doc as PlantScanDoc;
        const title = doc.topSuggestion?.name || "Unknown Plant 🌿";
        const thumb = doc.imageUrls?.[0];

        const topProbability =
          normalizeProbability(doc.topSuggestion?.probability) ??
          normalizeProbability((doc as any)?.isPlant?.probability) ??
          normalizeProbability((doc as any)?.probability) ??
          null;

        const confidence = getConfidence(topProbability);

        return (
          <TouchableOpacity
            style={styles.card}
            onPress={() => openPlantChat(doc)}
            activeOpacity={0.88}
          >
            <View style={styles.thumb}>
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.thumbImg} />
              ) : (
                <Ionicons name="leaf" size={18} color="#2E7D32" />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {title}
              </Text>
              <Text style={styles.cardSub} numberOfLines={1}>
                Tap to chat 🌿
              </Text>
            </View>

            {renderPercentBadge(confidence)}

            <Ionicons name="chevron-forward" size={18} color="#111" />
          </TouchableOpacity>
        );
      }

      // health assessment
      const h = item.doc as HealthAssessmentDoc;
      const thumb = (h as any)?.imageUrls?.[0];

      const isHealthy = (h as any)?.isHealthyBinary === true;
      const healthyP = normalizeProbability((h as any)?.isHealthyProbability);
      const diseaseName = (h as any)?.topDisease?.name ?? "Possible issue";
      const diseaseP = normalizeProbability(
        (h as any)?.topDisease?.probability,
      );

      // choose a single probability to badge
      const chosenP = isHealthy ? healthyP : diseaseP;
      const chosenConf = getConfidence(chosenP);

      return (
        <TouchableOpacity
          style={styles.card}
          onPress={() => openHealthChat(h)}
          activeOpacity={0.88}
        >
          <View style={styles.thumb}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.thumbImg} />
            ) : (
              <Ionicons name="medkit-outline" size={18} color="#2E7D32" />
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              Health Assessment 🩺
            </Text>
            <Text style={styles.cardSub} numberOfLines={1}>
              {isHealthy ? "All good • " : `${diseaseName} • `}Tap to chat 🌿
            </Text>
          </View>

          {renderPercentBadge(chosenConf)}

          <Ionicons name="chevron-forward" size={18} color="#111" />
        </TouchableOpacity>
      );
    },
    [openPlantChat, openHealthChat, renderPercentBadge],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionType }) => {
      return <Text style={styles.sectionTitle}>{section.title}</Text>;
    },
    [],
  );

  const renderSectionFooter = useCallback(
    ({ section }: { section: SectionType }) => {
      if (section.data?.length) return null;
      return (
        <View style={styles.sectionEmpty}>
          <Text style={styles.sectionEmptyText}>{section.emptyText}</Text>
        </View>
      );
    },
    [],
  );

  return (
    <View style={styles.container}>
      <AppheaderText>Florin Your Plant Assistant</AppheaderText>

      <Image
        source={require("../../assets/ai/Florin.png")}
        style={styles.florinImage}
      />

      <Text style={styles.description}>
        Chat about plant scans or health assessments 🌿🩺
      </Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size={40} color="#2E7D32" />
        </View>
      ) : (
        <View style={styles.listWrap}>
          <SectionList
            sections={sections}
            keyExtractor={(row, index) =>
              `${row.kind}_${(row.doc as any)?.id ?? index}`
            }
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            renderSectionFooter={renderSectionFooter}
            stickySectionHeadersEnabled
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={onRefresh}
            contentContainerStyle={{ paddingBottom: s(120) }}
          />
        </View>
      )}
    </View>
  );
};

export default ChatbotScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    paddingTop: vs(40),
    paddingHorizontal: s(16),
    backgroundColor: "#F6FFF8",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  florinImage: { width: s(130), height: vs(130), marginVertical: vs(14) },
  description: {
    textAlign: "center",
    fontSize: s(13),
    lineHeight: vs(18),
    color: "#2F3E34",
    marginBottom: vs(12),
  },
  listWrap: { flex: 1, width: "100%" },

  // sticky header label
  sectionTitle: {
    fontSize: s(13),
    fontWeight: "900",
    color: "#111",
    paddingVertical: vs(8),
    paddingHorizontal: s(2),
    backgroundColor: "#F6FFF8",
  },

  sectionEmpty: {
    backgroundColor: "white",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#eaeaea",
    padding: s(12),
    marginBottom: vs(10),
  },
  sectionEmptyText: {
    color: "#4B6B57",
    fontSize: s(12),
    fontWeight: "700",
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "white",
    borderRadius: 14,
    padding: s(12),
    marginBottom: vs(10),
    elevation: 2,
    borderWidth: 1,
    borderColor: "#eaeaea",
  },
  thumb: {
    width: s(42),
    height: s(42),
    borderRadius: 12,
    backgroundColor: "#EAF7EE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbImg: { width: "100%", height: "100%" },

  cardTitle: { fontWeight: "800", color: "#111", fontSize: s(13) },
  cardSub: { color: "#666", fontSize: s(11), marginTop: 2 },

  // percent-only badge (shows for low/medium/high)
  percentBadge: {
    alignSelf: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 6,
  },
  percentText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
  },
});
