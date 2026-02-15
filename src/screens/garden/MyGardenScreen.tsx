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

import { useAlert } from "../../hooks/useAlert";
import ConfirmDeleteModal from "../../components/ui/ConfirmDeleteModal";
import { AppColors } from "../../styles/colors";

type GardenScan = PlantScanDoc & {
  _postKey: string;
  _posted: boolean;
};

type TabKey = "not_posted" | "posted";
type DeleteMode = "MAP_POST" | "PLANT_SCAN";

/**
 * ✅ SAME normalization as ResultDetailsModal
 * - normalize values that might be 0..1 OR 0..100
 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;

  // handle 85 -> 0.85 if stored as percent
  const normalized = raw > 1 ? raw / 100 : raw;

  // clamp 0..1
  return Math.max(0, Math.min(1, normalized));
}

/**
 * ✅ SAME thresholds + colors as ResultDetailsModal
 */
const getConfidence = (p?: number | null) => {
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
};

const MyGardenScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<NavigationStackParamList>>();
  const { showAlert } = useAlert();

  const { role, displayName, imageUrl, email, uid } = useSelector(
    (state: RootState) => state.userSlice,
  );

  const [selectedScan, setSelectedScan] = useState<PlantScanDoc | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [scans, setScans] = useState<GardenScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("not_posted");

  // delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [scanToDelete, setScanToDelete] = useState<GardenScan | null>(null);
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

  const loadScans = useCallback(async () => {
    if (!uid) return;

    try {
      const data = await fetchPlantScans(uid);

      const withKeys: GardenScan[] = data.map((scan) => ({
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
    } catch (e) {
      console.log("Failed to fetch scans:", e);
    }
  }, [uid]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadScans();
      setLoading(false);
    })();
  }, [loadScans]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadScans();
    setRefreshing(false);
  }, [loadScans]);

  const filteredScans = useMemo(() => {
    return scans.filter((x) =>
      activeTab === "posted" ? x._posted : !x._posted,
    );
  }, [scans, activeTab]);

  // Open modal for delete (map post)
  const confirmDeleteMapPost = (scan: GardenScan) => {
    setScanToDelete(scan);
    setDeleteMode("MAP_POST");
    setDeleteModalOpen(true);
  };

  // Open modal for delete (plant scan)
  const confirmDeletePlantScan = (scan: GardenScan) => {
    setScanToDelete(scan);
    setDeleteMode("PLANT_SCAN");
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (deletingKey) return;
    setDeleteModalOpen(false);
    setScanToDelete(null);
  };

  const handleDeleteConfirmed = async () => {
    if (!uid || !scanToDelete) return;

    const key =
      deleteMode === "MAP_POST" ? scanToDelete._postKey : scanToDelete.id;

    try {
      setDeletingKey(key);

      if (deleteMode === "MAP_POST") {
        await deleteMapScanByUniquePostKey({
          uid,
          uniquePostKey: scanToDelete._postKey,
        });

        // just mark as not posted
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
      } else {
        // Delete from plant_scans
        await deletePlantScan({ uid, scanId: scanToDelete.id });

        // remove from list entirely
        setScans((prev) => prev.filter((x) => x.id !== scanToDelete.id));

        showAlert({
          type: "success",
          message: "Deleted",
          description: "Removed from My Garden successfully.",
        });
      }

      setDeleteModalOpen(false);
      setScanToDelete(null);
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
        My KalikaScan
      </AppheaderText>

      {/* Tabs */}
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
          style={[styles.tabBtn, activeTab === "posted" && styles.tabBtnActive]}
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

      <View style={{ flex: 1 }}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size={50} color="#569033" />
          </View>
        ) : (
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

              // ✅ consistent confidence source (same as modal)
              const topSuggestionProb = normalizeProbability(
                (scan as any)?.topSuggestion?.probability,
              );
              const isPlantProb = normalizeProbability(
                (scan as any)?.isPlant?.probability,
              );
              const rootProb = normalizeProbability((scan as any)?.probability);

              const finalProb = topSuggestionProb ?? isPlantProb ?? rootProb;
              const confidence = getConfidence(finalProb);

              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => openDetails(scan)}
                  style={styles.cardContainer}
                >
                  {/* ✅ Confidence badge - SAME look as ResultDetailsModal */}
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

                  {/* Delete icon for POSTED (map post) */}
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

                  {/* Delete icon for NOT POSTED (plant scan doc) */}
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
                    <Image
                      source={{ uri: scan.imageUrls?.[0] }}
                      style={styles.cardImage}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={{ padding: 8, overflow: "hidden" }}>
                    <AppheaderText style={styles.cardTitle}>
                      {scan.topSuggestion?.name || "Unknown Plant"}
                    </AppheaderText>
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
        )}

        <ResultDetailsModal
          visible={detailsOpen}
          onClose={closeDetails}
          scan={selectedScan}
        />

        <ConfirmDeleteModal
          visible={deleteModalOpen}
          title={
            deleteMode === "MAP_POST"
              ? "Delete map post?"
              : "Delete scan from My Garden?"
          }
          message={
            deleteMode === "MAP_POST"
              ? "This will remove it from the map. Your scan will remain in My Garden."
              : "This will permanently remove this scan from your My Garden list."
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
    paddingVertical: vs(10),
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
    height: vs(150),
    borderRadius: vs(12),
    overflow: "hidden",
    backgroundColor: "white",
    marginHorizontal: s(6),
  },

  // ✅ same badge style as ResultDetailsModal (scaled for card)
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
    gap: 8,
    borderWidth: 1,
  },
  confidenceLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: s(11),
  },
  confidenceDivider: {
    width: 1,
    height: 12,
    backgroundColor: "#00000022",
  },
  confidencePercent: {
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

  cardTitle: { fontSize: s(16), textAlign: "center" },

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
