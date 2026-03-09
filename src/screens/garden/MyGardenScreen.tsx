import { FC, useCallback, useEffect, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Image,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { RootState } from "../../store/store";
import { useSelector } from "react-redux";
import UserBadge from "../../components/ui/UserBadge";
import { Entypo, Ionicons } from "@expo/vector-icons";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { NavigationStackParamList } from "../../types/navigation";
import AppheaderText from "../../components/ui/AppheaderText";
import ResultDetailsModal from "../../components/ui/ResultDetailsModal";

import {
  fetchPlantScans,
  PlantScanDoc,
  deletePlantScan,
} from "../../api/fetch-firebase-docs/plantScans";

import {
  buildUniquePostKey,
  hasUserPostedScan,
  deleteMapScanByUniquePostKey,
} from "../../api/fetch-firebase-docs/mapScans";

import {
  fetchHealthAssessmentScans,
  deleteHealthAssessmentScan,
  type HealthAssessmentDoc,
} from "../../api/fetch-firebase-docs/healthAssessmentScans";

import { useAlert } from "../../hooks/useAlert";
import ConfirmDeleteModal from "../../components/ui/ConfirmDeleteModal";
import { AppColors } from "../../styles/colors";
import HealthAssessmentDetailsModal from "../../components/health-assessment-components/HealthAssessmentDetailsModal";

type GardenScan = PlantScanDoc & {
  _postKey: string;
  _posted: boolean;
};

type TabKey = "not_posted" | "posted";
type DeleteMode = "MAP_POST" | "PLANT_SCAN" | "HEALTH_SCAN";
type Mode = "plants" | "health";

/**
 * normalize values that might be 0..1 OR 0..100
 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

/**
 * Detect if a plant scan is NOT a plant.
 * Rule kept aligned with ScanningScreen:
 * - explicit binary false => not a plant
 * - OR probability < 10% => not a plant
 */
function isNotPlantScan(scan: any): boolean {
  const binary =
    scan?.isPlant?.binary ??
    scan?.response?.result?.is_plant?.binary ??
    scan?.result?.is_plant?.binary ??
    null;

  const prob =
    normalizeProbability(scan?.isPlant?.probability) ??
    normalizeProbability(scan?.response?.result?.is_plant?.probability) ??
    normalizeProbability(scan?.result?.is_plant?.probability) ??
    normalizeProbability(scan?.probability);

  return binary === false || (typeof prob === "number" && prob < 0.1);
}

/**
 * Detect if a health assessment scan is NOT a plant.
 * Same rule:
 * - explicit binary false => not a plant
 * - OR probability < 10% => not a plant
 */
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

/**
 * SAME thresholds + colors (used for pill)
 */
const getConfidence = (p?: number | null) => {
  if (typeof p !== "number") return null;

  const clamped = Math.max(0, Math.min(1, p));
  const percent = Math.round(clamped * 100);

  if (percent >= 70)
    return {
      value: clamped,
      percent,
      label: "High",
      color: "#2E7D32",
      bg: "#E8F5E9",
      border: "#C8E6C9",
    };

  if (percent >= 40)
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

/**
 * Extract HEALTH confidence SAME LOGIC as HealthAssessment modal/result:
 * - if not plant => use is_plant probability
 * - if healthy => use is_healthy.probability
 * - if unhealthy => use top disease probability
 * - else fallback is_plant.probability
 */
function getHealthConfidenceProb(doc: HealthAssessmentDoc): number | null {
  const res = (doc as any)?.response?.result;
  const notPlant = isNotPlantHealthScan(doc);

  if (notPlant) {
    return (
      normalizeProbability((doc as any)?.isPlantProbability) ??
      normalizeProbability(res?.is_plant?.probability) ??
      normalizeProbability((doc as any)?.probability)
    );
  }

  const isHealthyBinary =
    typeof res?.is_healthy?.binary === "boolean" ? res.is_healthy.binary : null;

  if (isHealthyBinary === true) {
    return normalizeProbability(res?.is_healthy?.probability);
  }

  if (isHealthyBinary === false) {
    const topDiseaseProb = normalizeProbability(
      res?.disease?.suggestions?.[0]?.probability ??
        (doc as any)?.topDisease?.probability,
    );
    return topDiseaseProb;
  }

  const isPlantProb =
    normalizeProbability(res?.is_plant?.probability) ??
    normalizeProbability((doc as any)?.isPlantProbability) ??
    normalizeProbability((doc as any)?.probability);

  return isPlantProb;
}

/**
 * Health badge (percent only, color based on confidence)
 */
function getHealthConfidenceBadge(doc: HealthAssessmentDoc) {
  const p = getHealthConfidenceProb(doc);
  const conf = getConfidence(p);
  if (!conf) return null;

  return {
    percent: conf.percent,
    color: conf.color,
    bg: conf.bg,
    border: conf.border,
  };
}

/**
 * Get disease suggestions array (best effort)
 */
function getDiseaseSuggestions(doc: HealthAssessmentDoc): any[] {
  const res = (doc as any)?.response?.result;
  const suggestions = res?.disease?.suggestions;
  return Array.isArray(suggestions) ? suggestions : [];
}

/**
 * Get top disease name (best effort)
 */
function getTopDiseaseName(doc: HealthAssessmentDoc): string | null {
  const suggestions = getDiseaseSuggestions(doc);

  const first = suggestions[0];
  const name =
    first?.details?.local_name ??
    first?.name ??
    (doc as any)?.topDisease?.details?.local_name ??
    (doc as any)?.topDisease?.name ??
    null;

  return typeof name === "string" && name.trim().length > 0
    ? name.trim()
    : null;
}

/**
 * Dynamic grammar:
 * - If not plant -> "Not a Plant"
 * - If healthy -> "Healthy"
 * - If 1 suggestion -> "Disease: <name>"
 * - If 2+ -> "Diseases: <name>"
 */
function getHealthCardLabel(doc: HealthAssessmentDoc) {
  const res = (doc as any)?.response?.result;
  const notPlant = isNotPlantHealthScan(doc);

  if (notPlant) {
    return { text: "Not a Plant", tone: "not_plant" as const };
  }

  const isHealthyBinary =
    typeof res?.is_healthy?.binary === "boolean" ? res.is_healthy.binary : null;

  if (isHealthyBinary === true) {
    return { text: "Healthy", tone: "healthy" as const };
  }

  const suggestions = getDiseaseSuggestions(doc);
  const count = suggestions.length;

  const prefix = count <= 1 ? "Disease" : "Diseases";
  const topName = getTopDiseaseName(doc);

  return {
    text: `${prefix}: ${topName ?? "Unknown"}`,
    tone: "disease" as const,
  };
}

const MyGardenScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<NavigationStackParamList>>();
  const { showAlert } = useAlert();

  const { role, displayName, imageUrl, email, uid } = useSelector(
    (state: RootState) => state.userSlice,
  );

  // ----- PLANTS modal -----
  const [selectedScan, setSelectedScan] = useState<PlantScanDoc | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // ----- HEALTH modal -----
  const [healthDetailsOpen, setHealthDetailsOpen] = useState(false);
  const [selectedHealth, setSelectedHealth] =
    useState<HealthAssessmentDoc | null>(null);

  // ----- MODE -----
  const [mode, setMode] = useState<Mode>("plants");

  // ----- PLANTS -----
  const [scans, setScans] = useState<GardenScan[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("not_posted");

  // ----- HEALTH -----
  const [healthScans, setHealthScans] = useState<HealthAssessmentDoc[]>([]);

  // shared loading/refresh
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [scanToDelete, setScanToDelete] = useState<GardenScan | null>(null);
  const [healthToDelete, setHealthToDelete] =
    useState<HealthAssessmentDoc | null>(null);
  const [deleteMode, setDeleteMode] = useState<DeleteMode>("MAP_POST");
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const openDetails = (scan: PlantScanDoc) => {
    setSelectedScan(scan);
    setDetailsOpen(true);
  };

  const closeDetails = () => {
    setDetailsOpen(false);
    setSelectedScan(null);
  };

  const openHealthDetails = (doc: HealthAssessmentDoc) => {
    setSelectedHealth(doc);
    setHealthDetailsOpen(true);
  };

  const closeHealthDetails = () => {
    setHealthDetailsOpen(false);
    setSelectedHealth(null);
  };

  const loadAll = useCallback(async () => {
    if (!uid) return;

    try {
      const [plantData, healthData] = await Promise.all([
        fetchPlantScans(uid),
        fetchHealthAssessmentScans(uid),
      ]);

      const withKeys: GardenScan[] = plantData.map((scan) => ({
        ...scan,
        _postKey: buildUniquePostKey({ uid, summary: scan }),
        _posted: false,
      }));

      const postedFlags = await Promise.all(
        withKeys.map(async (scan) => {
          try {
            return await hasUserPostedScan({
              uid,
              uniquePostKey: scan._postKey,
            });
          } catch {
            return false;
          }
        }),
      );

      setScans(
        withKeys.map((scan, idx) => ({
          ...scan,
          _posted: postedFlags[idx],
        })),
      );

      setHealthScans(healthData);
    } catch (e) {
      console.log("Failed to fetch garden data:", e);
    }
  }, [uid]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadAll();
      setLoading(false);
    })();
  }, [loadAll]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  const filteredScans = useMemo(() => {
    return scans.filter((x) =>
      activeTab === "posted" ? x._posted : !x._posted,
    );
  }, [scans, activeTab]);

  // ---- delete actions ----
  const confirmDeleteMapPost = (scan: GardenScan) => {
    setScanToDelete(scan);
    setHealthToDelete(null);
    setDeleteMode("MAP_POST");
    setDeleteModalOpen(true);
  };

  const confirmDeletePlantScan = (scan: GardenScan) => {
    setScanToDelete(scan);
    setHealthToDelete(null);
    setDeleteMode("PLANT_SCAN");
    setDeleteModalOpen(true);
  };

  const confirmDeleteHealthScan = (doc: HealthAssessmentDoc) => {
    setHealthToDelete(doc);
    setScanToDelete(null);
    setDeleteMode("HEALTH_SCAN");
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (deletingKey) return;
    setDeleteModalOpen(false);
    setScanToDelete(null);
    setHealthToDelete(null);
  };

  const handleDeleteConfirmed = async () => {
    if (!uid) return;

    try {
      const key =
        deleteMode === "MAP_POST"
          ? scanToDelete?._postKey
          : deleteMode === "PLANT_SCAN"
            ? scanToDelete?.id
            : healthToDelete?.id;

      if (!key) return;

      setDeletingKey(key);

      if (deleteMode === "MAP_POST" && scanToDelete) {
        await deleteMapScanByUniquePostKey({
          uid,
          uniquePostKey: scanToDelete._postKey,
        });

        setScans((prev) =>
          prev.map((x) =>
            x._postKey === scanToDelete._postKey ? { ...x, _posted: false } : x,
          ),
        );

        showAlert({
          type: "success",
          message: "Deleted",
          description: "Removed from the map successfully.",
        });
      }

      if (deleteMode === "PLANT_SCAN" && scanToDelete) {
        await deletePlantScan({ uid, scanId: scanToDelete.id });
        setScans((prev) => prev.filter((x) => x.id !== scanToDelete.id));

        showAlert({
          type: "success",
          message: "Deleted",
          description: "Removed from My Garden successfully.",
        });
      }

      if (deleteMode === "HEALTH_SCAN" && healthToDelete) {
        await deleteHealthAssessmentScan({ uid, scanId: healthToDelete.id });
        setHealthScans((prev) =>
          prev.filter((x) => x.id !== healthToDelete.id),
        );

        if (selectedHealth?.id === healthToDelete.id) closeHealthDetails();

        showAlert({
          type: "success",
          message: "Deleted",
          description: "Removed health assessment successfully.",
        });
      }

      setDeleteModalOpen(false);
      setScanToDelete(null);
      setHealthToDelete(null);
    } catch (e: any) {
      console.log("Delete failed:", e);
      showAlert({
        type: "danger",
        message: "Delete failed",
        description: e?.message ?? "Please try again.",
      });
    } finally {
      setDeletingKey(null);
    }
  };

  if (!displayName && !imageUrl && !role) {
    return (
      <View style={styles.LoadingContainer}>
        <ActivityIndicator size={50} color="#569033" />
        <AppheaderText>Loading..</AppheaderText>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.profileInfoContainer}>
        <View>
          <Image
            source={
              imageUrl
                ? { uri: imageUrl }
                : {
                    uri: "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png",
                  }
            }
            style={styles.avatar}
          />
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate("ProfileScreen")}
          style={{ flex: 1, paddingLeft: s(10) }}
        >
          <View>
            <View style={styles.nameRow}>
              <View style={styles.nameLeft}>
                <Text style={styles.name}>{displayName}</Text>
                <UserBadge
                  role={role}
                  size="xs"
                  style={{ marginBottom: vs(6) }}
                />
              </View>
              <Entypo name="chevron-right" size={24} color="black" />
            </View>

            <Text style={styles.email}>{email}</Text>
          </View>
        </TouchableOpacity>
      </View>

      <AppheaderText style={{ fontSize: s(30), margin: s(10) }}>
        My Garden
      </AppheaderText>

      {/* Mode switch */}
      <View style={styles.modeTabs}>
        <TouchableOpacity
          style={[styles.modeBtn, mode === "plants" && styles.modeBtnActive]}
          onPress={() => setMode("plants")}
          activeOpacity={0.9}
        >
          <Text
            style={[
              styles.modeText,
              mode === "plants" && styles.modeTextActive,
            ]}
          >
            Plants
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.modeBtn, mode === "health" && styles.modeBtnActive]}
          onPress={() => setMode("health")}
          activeOpacity={0.9}
        >
          <Text
            style={[
              styles.modeText,
              mode === "health" && styles.modeTextActive,
            ]}
          >
            Plants Health
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tabs (plants only) */}
      {mode === "plants" && (
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === "not_posted" && styles.tabBtnActive,
            ]}
            onPress={() => setActiveTab("not_posted")}
            activeOpacity={0.9}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "not_posted" && styles.tabTextActive,
              ]}
            >
              Not Posted
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === "posted" && styles.tabBtnActive,
            ]}
            onPress={() => setActiveTab("posted")}
            activeOpacity={0.9}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === "posted" && styles.tabTextActive,
              ]}
            >
              Posted
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ flex: 1 }}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size={50} color="#569033" />
          </View>
        ) : mode === "plants" ? (
          <FlatList
            data={filteredScans}
            keyExtractor={(item) => item._postKey}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.list}
            renderItem={({ item: scan }) => {
              const isDeleting =
                deletingKey ===
                (activeTab === "posted" ? scan._postKey : scan.id);

              const notPlant = isNotPlantScan(scan);

              const topSuggestionProb = normalizeProbability(
                (scan as any)?.topSuggestion?.probability,
              );
              const isPlantProb = normalizeProbability(
                (scan as any)?.isPlant?.probability,
              );
              const rootProb = normalizeProbability((scan as any)?.probability);

              const finalProb = notPlant
                ? (isPlantProb ?? rootProb)
                : (topSuggestionProb ?? isPlantProb ?? rootProb);

              const confidence = getConfidence(finalProb);

              const displayTitle = notPlant
                ? "Not a Plant"
                : scan.topSuggestion?.name || "Unknown Plant";

              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => openDetails(scan)}
                  style={[
                    styles.cardContainer,
                    notPlant && styles.cardContainerNotPlant,
                  ]}
                >
                  {/* Plants: percent-only badge */}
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
                          styles.confidencePercentOnly,
                          { color: confidence.color },
                        ]}
                      >
                        {confidence.percent}%
                      </Text>
                    </View>
                  )}

                  {scan._posted && activeTab === "posted" && (
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => confirmDeleteMapPost(scan)}
                      disabled={isDeleting}
                      activeOpacity={0.8}
                    >
                      {isDeleting ? (
                        <ActivityIndicator size="small" color="#111" />
                      ) : (
                        <Ionicons name="trash" size={15} color="#F44336" />
                      )}
                    </TouchableOpacity>
                  )}

                  {!scan._posted && activeTab === "not_posted" && (
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => confirmDeletePlantScan(scan)}
                      disabled={isDeleting}
                      activeOpacity={0.8}
                    >
                      {isDeleting ? (
                        <ActivityIndicator size="small" color="#111" />
                      ) : (
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color="#F44336"
                        />
                      )}
                    </TouchableOpacity>
                  )}

                  <View style={styles.imageWrapper}>
                    {scan.imageUrls?.[0] ? (
                      <Image
                        source={{ uri: scan.imageUrls?.[0] }}
                        style={styles.cardImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.cardImage,
                          styles.noImageFallback,
                          notPlant && styles.noImageFallbackNotPlant,
                        ]}
                      >
                        <Ionicons
                          name={notPlant ? "alert-circle-outline" : "image"}
                          size={28}
                          color={notPlant ? "#C62828" : "#999"}
                        />
                      </View>
                    )}
                  </View>

                  <View style={{ padding: 8, overflow: "hidden" }}>
                    <AppheaderText
                      style={[
                        styles.cardTitle,
                        notPlant
                          ? styles.cardTitleNotPlant
                          : { fontFamily: "Poppins-ExtraBoldItalic" },
                      ]}
                      numberOfLines={1}
                    >
                      {displayTitle}
                    </AppheaderText>

                    {notPlant && (
                      <Text style={styles.notPlantSubText} numberOfLines={2}>
                        This scan does not appear to be a plant.
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
            refreshing={refreshing}
            onRefresh={onRefresh}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  {activeTab === "posted"
                    ? "No posted scans yet"
                    : "No scans waiting to be posted"}
                </Text>
                <Text style={styles.emptySub}>
                  {activeTab === "posted"
                    ? "Post a scan to the map to see it here."
                    : "Scan a plant and it will appear here."}
                </Text>
              </View>
            }
          />
        ) : (
          // HEALTH LIST
          <FlatList
            data={healthScans}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const isDeleting = deletingKey === item.id;

              const notPlant = isNotPlantHealthScan(item);
              const badge = getHealthConfidenceBadge(item);
              const label = getHealthCardLabel(item);

              const thumb =
                (item as any)?.imageUrls?.[0] ??
                (item as any)?.images?.[0] ??
                null;

              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => openHealthDetails(item)}
                  style={[
                    styles.cardContainer,
                    notPlant && styles.cardContainerNotPlant,
                  ]}
                >
                  {/* Health: percent-only badge */}
                  {badge && (
                    <View
                      style={[
                        styles.confidenceBadge,
                        {
                          backgroundColor: badge.bg,
                          borderColor: badge.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.confidencePercentOnly,
                          { color: badge.color },
                        ]}
                      >
                        {badge.percent}%
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => confirmDeleteHealthScan(item)}
                    disabled={isDeleting}
                    activeOpacity={0.8}
                  >
                    {isDeleting ? (
                      <ActivityIndicator size="small" color="#111" />
                    ) : (
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color="#F44336"
                      />
                    )}
                  </TouchableOpacity>

                  <View style={styles.imageWrapper}>
                    {thumb ? (
                      <Image
                        source={{ uri: thumb }}
                        style={styles.cardImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.cardImage,
                          styles.noImageFallback,
                          notPlant && styles.noImageFallbackNotPlant,
                        ]}
                      >
                        <Ionicons
                          name={notPlant ? "alert-circle-outline" : "image"}
                          size={28}
                          color={notPlant ? "#C62828" : "#999"}
                        />
                      </View>
                    )}
                  </View>

                  <View style={styles.healthMeta}>
                    <View
                      style={[
                        styles.diseasePill,
                        label.tone === "healthy" && styles.diseasePillHealthy,
                        label.tone === "not_plant" &&
                          styles.diseasePillNotPlant,
                      ]}
                    >
                      <Text
                        style={[
                          styles.diseasePillText,
                          label.tone === "healthy" &&
                            styles.diseasePillTextHealthy,
                          label.tone === "not_plant" &&
                            styles.diseasePillTextNotPlant,
                        ]}
                        numberOfLines={1}
                      >
                        {label.text}
                      </Text>
                    </View>

                    {notPlant && (
                      <Text style={styles.notPlantSubText} numberOfLines={2}>
                        This scan does not appear to be a plant.
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
            refreshing={refreshing}
            onRefresh={onRefresh}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>No health assessments yet</Text>
                <Text style={styles.emptySub}>
                  Scan plant health and it will appear here.
                </Text>
              </View>
            }
          />
        )}

        {/* Plant details modal */}
        <ResultDetailsModal
          visible={detailsOpen}
          onClose={closeDetails}
          scan={selectedScan}
        />

        {/* Health details modal */}
        <HealthAssessmentDetailsModal
          visible={healthDetailsOpen}
          onClose={closeHealthDetails}
          doc={selectedHealth}
        />

        <ConfirmDeleteModal
          visible={deleteModalOpen}
          title={
            deleteMode === "MAP_POST"
              ? "Delete map post?"
              : deleteMode === "PLANT_SCAN"
                ? "Delete scan from My Garden?"
                : "Delete health assessment?"
          }
          message={
            deleteMode === "MAP_POST"
              ? "This will remove it from the map. Your scan will remain in My Garden."
              : deleteMode === "PLANT_SCAN"
                ? "This will permanently remove this scan from your My Garden list."
                : "This will permanently remove this health assessment scan."
          }
          loading={!!deletingKey}
          onCancel={closeDeleteModal}
          onConfirm={handleDeleteConfirmed}
        />
      </View>
    </View>
  );
};

export default MyGardenScreen;

const styles = StyleSheet.create({
  container: { flex: 1 },

  LoadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: s(12),
  },

  profileInfoContainer: {
    width: "100%",
    height: vs(90),
    alignItems: "center",
    justifyContent: "flex-start",
    paddingHorizontal: vs(20),
    flexDirection: "row",
    backgroundColor: "white",
    elevation: 2,
  },

  avatar: {
    width: vs(50),
    height: vs(50),
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },

  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nameLeft: { flexDirection: "row", alignItems: "center", gap: 4 },
  name: { fontFamily: "Poppins-Bold", fontSize: 18 },
  email: { fontFamily: "Poppins-Medium", fontSize: 14, color: "gray" },

  modeTabs: {
    flexDirection: "row",
    marginHorizontal: s(10),
    marginBottom: s(8),
    backgroundColor: "#f1f1f1",
    borderRadius: 999,
    padding: s(4),
  },
  modeBtn: {
    flex: 1,
    paddingVertical: vs(5),
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: AppColors.button,
    marginHorizontal: s(6),
  },
  modeBtnActive: { backgroundColor: "#2E7D32" },
  modeText: { fontFamily: "Poppins-Bold", color: "#444" },
  modeTextActive: { color: "white" },

  tabs: {
    flexDirection: "row",
    marginHorizontal: s(10),
    marginBottom: s(6),
    backgroundColor: "#f1f1f1",
    borderRadius: 999,
    padding: s(4),
  },
  tabBtn: {
    width: "45%",
    paddingVertical: vs(5),
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: AppColors.button,
    marginHorizontal: s(10),
  },
  tabBtnActive: { backgroundColor: "#2E7D32" },
  tabText: { fontFamily: "Poppins-Bold", color: "#444" },
  tabTextActive: { color: "white" },

  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  list: {
    paddingHorizontal: s(10),
    paddingBottom: s(120),
  },
  row: {
    justifyContent: "space-between",
    marginBottom: s(12),
  },

  cardContainer: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#C8E6C9",
    height: vs(170),
    borderRadius: vs(12),
    overflow: "hidden",
    backgroundColor: "white",
    marginHorizontal: s(6),
  },

  cardContainerNotPlant: {
    borderColor: "#FFCDD2",
    backgroundColor: "#FFF8F8",
  },

  confidenceBadge: {
    position: "absolute",
    zIndex: 11,
    top: s(8),
    left: s(8),
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: s(10),
    paddingVertical: vs(4),
    borderRadius: 999,
    borderWidth: 1,
  },
  confidencePercentOnly: {
    fontFamily: "Poppins-Bold",
    fontSize: s(11),
  },

  deleteBtn: {
    position: "absolute",
    zIndex: 12,
    top: s(8),
    right: s(8),
    width: s(28),
    height: s(28),
    borderRadius: 999,
    backgroundColor: "rgba(245, 214, 214, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },

  imageWrapper: { width: "100%", height: "70%" },
  cardImage: { width: "100%", height: "100%" },

  noImageFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },

  noImageFallbackNotPlant: {
    backgroundColor: "#FFEBEE",
  },

  cardTitle: {
    fontSize: s(14),
    textAlign: "center",
    fontFamily: "Poppins-ExtraBoldItalic",
  },

  cardTitleNotPlant: {
    fontSize: s(14),
    textAlign: "center",
    fontFamily: "Poppins-Bold",
    color: "#C62828",
  },

  notPlantSubText: {
    marginTop: vs(2),
    textAlign: "center",
    fontFamily: "Poppins-Regular",
    fontSize: s(10),
    color: "#7A7A7A",
  },

  healthMeta: {
    paddingHorizontal: s(8),
    paddingTop: s(6),
    gap: s(6),
    alignItems: "center",
    justifyContent: "center",
  },

  diseasePill: {
    maxWidth: "95%",
    paddingHorizontal: s(10),
    paddingVertical: vs(3),
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  diseasePillText: {
    fontFamily: "Poppins-Bold",
    fontSize: s(10),
    color: "#374151",
  },

  diseasePillHealthy: {
    backgroundColor: "#E8F5E9",
    borderColor: "#C8E6C9",
  },
  diseasePillTextHealthy: {
    color: "#2E7D32",
  },

  diseasePillNotPlant: {
    backgroundColor: "#FFEBEE",
    borderColor: "#FFCDD2",
  },
  diseasePillTextNotPlant: {
    color: "#C62828",
  },

  emptyBox: { padding: s(18), alignItems: "center" },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: s(16),
    color: "#111",
    textAlign: "center",
  },
  emptySub: {
    marginTop: 6,
    fontFamily: "Poppins-Regular",
    fontSize: s(13),
    color: "#666",
    textAlign: "center",
  },
});
