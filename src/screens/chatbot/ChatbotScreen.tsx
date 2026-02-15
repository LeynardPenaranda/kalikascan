// screens/chatbot/ChatbotScreen.tsx
import React, { FC, useCallback, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Image,
  TouchableOpacity,
  FlatList,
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
} from "../../types/navigation";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";

import {
  fetchPlantScans,
  type PlantScanDoc,
} from "../../api/fetch-firebase-docs/plantScans";

/**
 * Consistent confidence:
 * - Always derive confidence from TopSuggestion probability first
 * - If missing, fallback to scan.isPlant.probability
 * - If still missing, fallback to scan.probability (root scan-level)
 * - Normalize values that might be 0..1 OR 0..100
 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw; // handle percent
  return Math.max(0, Math.min(1, normalized)); // clamp 0..1
}

// ✅ IMPORTANT: Explicit return type so label is "High" | "Medium" | "Low"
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

const ChatbotScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const uid = useSelector((s: RootState) => s.userSlice.uid);

  const [scans, setScans] = useState<PlantScanDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;
    const data = await fetchPlantScans(uid);

    setScans(
      [...data].sort((a, b) => {
        const at = a.createdAt?.seconds ? a.createdAt.seconds : 0;
        const bt = b.createdAt?.seconds ? b.createdAt.seconds : 0;
        return bt - at;
      }),
    );
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setLoading(true);
        await load();
        setLoading(false);
      })();
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const openChat = useCallback(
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
        plantName,
        thumbnailUrl,
        confidence, // ✅ typed correctly now
      });
    },
    [navigation],
  );

  return (
    <View style={styles.container}>
      <AppheaderText>Florin Your Plant Assistant</AppheaderText>

      <Image
        source={require("../../assets/ai/Florin.png")}
        style={styles.florinImage}
      />

      <Text style={styles.description}>
        Choose a scanned plant to chat with Florin 🌿
      </Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size={40} color="#2E7D32" />
        </View>
      ) : (
        <View style={styles.listWrap}>
          <FlatList
            data={scans.filter((x) => !!x.accessToken)}
            keyExtractor={(i) => i.id}
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={onRefresh}
            contentContainerStyle={{ paddingBottom: s(120) }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="leaf-outline" size={40} color="#2E7D32" />
                <Text style={styles.emptyTitle}>No scanned plants yet</Text>
                <Text style={styles.emptyText}>
                  Scan a plant first, then come back here to chat with Florin
                  📸🌿
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const title = item.topSuggestion?.name || "Unknown Plant 🌿";
              const thumb = item.imageUrls?.[0];

              const topProbability =
                normalizeProbability(item.topSuggestion?.probability) ??
                normalizeProbability((item as any)?.isPlant?.probability) ??
                normalizeProbability((item as any)?.probability) ??
                null;

              const confidence = getConfidence(topProbability);

              return (
                <TouchableOpacity
                  style={styles.card}
                  onPress={() => openChat(item)}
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
                      Tap to chat with Florin 🌿
                    </Text>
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
                        {confidence.label}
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

                  <Ionicons name="chevron-forward" size={18} color="#111" />
                </TouchableOpacity>
              );
            }}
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
    marginBottom: vs(14),
  },
  listWrap: { flex: 1, width: "100%" },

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

  confidenceBadge: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
    borderWidth: 1,
    marginRight: 6,
  },
  confidenceLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
  },
  confidenceDivider: {
    width: 1,
    height: 12,
    backgroundColor: "#00000022",
  },
  confidencePercent: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
  },

  empty: { alignItems: "center", marginTop: vs(30), paddingHorizontal: s(10) },
  emptyTitle: {
    marginTop: vs(10),
    fontWeight: "800",
    fontSize: s(15),
    color: "#111",
  },
  emptyText: {
    marginTop: vs(6),
    textAlign: "center",
    color: "#4B6B57",
    fontSize: s(12),
    lineHeight: vs(16),
    marginBottom: vs(14),
  },
});
