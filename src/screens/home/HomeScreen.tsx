import React, {
  FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Keyboard,
  Pressable,
  RefreshControl,
  AppState,
  AppStateStatus,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";
import {
  AntDesign,
  FontAwesome,
  FontAwesome5,
  Ionicons,
} from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import AppheaderText from "../../components/ui/AppheaderText";
import AppText from "../../components/ui/AppText";
import {
  NavigationProp,
  useFocusEffect,
  useNavigation,
} from "@react-navigation/native";
import { NavigationStackParamList } from "../../types/navigation";

import useLocation from "../../hooks/useLocation";

// refactored utils
import {
  getGreetingNow,
  getHeaderSubtitleNow,
  computeDiscoveredCount,
} from "../../utils/homeHelper";

// your refactored cards (separate files)
import SectionHeader from "../../components/home-cards/SectionHeader";
import RecentPlantCard from "../../components/home-cards/RecentPlantCard";
import FlorinCard from "../../components/home-cards/FlorinCard";
import NearbyCard from "../../components/home-cards/NearbyCard";
import MyGardenCard from "../../components/home-cards/MyGardenCard";

import ResultDetailsModal from "../../components/ui/ResultDetailsModal";
import HealthAssessmentDetailsModal from "../../components/health-assessment-components/HealthAssessmentDetailsModal";

import type { PlantScanHome } from "../../types/home";
import {
  useNearbyDiscoveries,
  useRecentPlantScans,
} from "../../hooks/useRecentPlantScans";

import {
  fetchHealthAssessmentScans,
  type HealthAssessmentDoc,
} from "../../api/fetch-firebase-docs/healthAssessmentScans";

/**
 * normalize values that might be 0..1 OR 0..100
 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

/**
 * SAME thresholds + colors (consistent badge)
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

// ---------------------------
//  HOME HEALTH LABEL HELPERS (same behavior as MyGarden)
// ---------------------------
function getDiseaseSuggestions(doc: HealthAssessmentDoc): any[] {
  const res = (doc as any)?.response?.result;
  const suggestions = res?.disease?.suggestions;
  return Array.isArray(suggestions) ? suggestions : [];
}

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
 * Accuracy (same as your modal/result logic):
 * - Healthy => use isHealthyProbability
 * - Unhealthy => topDisease.probability
 * - Else => isPlantProbability
 */
function getHealthAccuracyProb(doc: HealthAssessmentDoc): number | null {
  if (doc.isHealthyBinary === true) {
    return normalizeProbability(doc.isHealthyProbability);
  }
  if (doc.isHealthyBinary === false) {
    return normalizeProbability(doc.topDisease?.probability);
  }
  return normalizeProbability(doc.isPlantProbability);
}

/**
 * Dynamic grammar:
 * - Healthy -> "Healthy"
 * - 1 disease -> "Disease: <name>"
 * - 2+ diseases -> "Diseases: <name>"
 */
function getHealthCardLabel(doc: HealthAssessmentDoc) {
  if (doc.isHealthyBinary === true) {
    return { text: "Healthy", tone: "healthy" as const };
  }

  const suggestions = getDiseaseSuggestions(doc);
  const count =
    suggestions.length > 0 ? suggestions.length : doc.topDisease ? 1 : 0;

  const prefix = count <= 1 ? "Disease" : "Diseases";
  const topName = getTopDiseaseName(doc);

  return {
    text: `${prefix}: ${topName ?? "Unknown"}`,
    tone: "disease" as const,
  };
}

const HomeScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<NavigationStackParamList>>();

  const { imageUrl, displayName, uid } = useSelector(
    (state: RootState) => state.userSlice,
  );

  // ✅ Loader gate: if still no uid, show loader (avoids rendering stale home)
  const [waitingForUser, setWaitingForUser] = useState(true);

  useEffect(() => {
    // give auth state a small moment to hydrate (prevents flicker)
    const t = setTimeout(() => setWaitingForUser(!uid), 150);
    return () => clearTimeout(t);
  }, [uid]);

  const [search, setSearch] = useState("");
  const inputRef = useRef<TextInput>(null);

  // ---------------------------
  // PLANT DETAILS MODAL STATE
  // ---------------------------
  const [selectedScan, setSelectedScan] = useState<PlantScanHome | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // ---------------------------
  //  HEALTH DETAILS MODAL STATE
  // ---------------------------
  const [selectedHealth, setSelectedHealth] =
    useState<HealthAssessmentDoc | null>(null);
  const [healthDetailsOpen, setHealthDetailsOpen] = useState(false);

  // greeting + subtitle (dynamic)
  const greeting = useMemo(() => getGreetingNow(), []);
  const headerSubtitle = useMemo(() => getHeaderSubtitleNow(), []);

  // location
  const { latitude, longitude } = useLocation();

  // ---------------------------
  // REFRESH "NUDGE"
  // ---------------------------
  const [refreshTick, setRefreshTick] = useState(0);

  // recent plant scans (hook must accept refreshKey as 2nd arg)
  const { scans: recentScans, loading: loadingScans } = useRecentPlantScans(
    uid,
    refreshTick,
  );

  // nearby discoveries (hook must accept refreshKey in params as refreshKey)
  const { items: nearbyItems, loading: loadingNearby } = useNearbyDiscoveries({
    latitude,
    longitude,
    maxResults: 3,
    withinMeters: 5000,
    refreshKey: refreshTick,
  } as any);

  const discoveredCount = useMemo(
    () => computeDiscoveredCount(recentScans),
    [recentScans],
  );

  // ---------------------------
  // HEALTH ASSESSMENTS
  // ---------------------------
  const [healthScans, setHealthScans] = useState<HealthAssessmentDoc[]>([]);
  const [loadingHealth, setLoadingHealth] = useState(true);

  const loadHealth = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!uid) {
        setHealthScans([]);
        setLoadingHealth(false);
        return;
      }

      try {
        if (!opts?.silent) setLoadingHealth(true);
        const data = await fetchHealthAssessmentScans(uid);
        setHealthScans(data);
      } catch (e) {
        console.log("[Home] fetchHealthAssessmentScans failed:", e);
        setHealthScans([]);
      } finally {
        if (!opts?.silent) setLoadingHealth(false);
      }
    },
    [uid],
  );

  // ✅ One refresh function
  const refreshAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!uid) return;
      await loadHealth({ silent: opts?.silent ?? true });
      setRefreshTick((t) => t + 1);
    },
    [uid, loadHealth],
  );

  // ---------------------------
  // AUTO REFRESH TRIGGERS
  // ---------------------------

  // (1) when uid becomes available (login)
  useEffect(() => {
    if (!uid) return;
    setWaitingForUser(false);
    refreshAll({ silent: false });
  }, [uid, refreshAll]);

  // (2) when user navigates back to this screen
  useFocusEffect(
    useCallback(() => {
      refreshAll({ silent: true });
    }, [refreshAll]),
  );

  // (3) refresh when app resumes
  useEffect(() => {
    const onAppStateChange = (next: AppStateStatus) => {
      if (next === "active") refreshAll({ silent: true });
    };
    const sub = AppState.addEventListener("change", onAppStateChange);
    return () => sub.remove();
  }, [refreshAll]);

  // ---------------------------
  //  PULL-TO-REFRESH
  // ---------------------------
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAll({ silent: false });
    } finally {
      setRefreshing(false);
    }
  }, [refreshAll]);

  // navigation
  const goProfile = useCallback(
    () => navigation.navigate("ProfileScreen" as any),
    [navigation],
  );
  const goGarden = useCallback(
    () => navigation.navigate("MyGardenScreen" as any),
    [navigation],
  );
  const goMap = useCallback(
    () => navigation.navigate("MapScreen" as any),
    [navigation],
  );
  const goChatbotTab = useCallback(
    () => navigation.navigate("ChatbotScreen" as any),
    [navigation],
  );

  // ---------------------------
  // MODAL OPEN/CLOSE (PLANT)
  // ---------------------------
  const openDetails = useCallback((scan: PlantScanHome) => {
    setSelectedScan(scan);
    setDetailsOpen(true);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsOpen(false);
    setSelectedScan(null);
  }, []);

  // ---------------------------
  //  MODAL OPEN/CLOSE (HEALTH)
  // ---------------------------
  const openHealthDetails = useCallback((doc: HealthAssessmentDoc) => {
    setSelectedHealth(doc);
    setHealthDetailsOpen(true);
  }, []);

  const closeHealthDetails = useCallback(() => {
    setHealthDetailsOpen(false);
    setSelectedHealth(null);
  }, []);

  // plant list item
  const renderRecent = useCallback(
    ({ item }: { item: PlantScanHome }) => (
      <RecentPlantCard
        scan={item}
        onPress={() => openDetails(item)}
        styles={styles}
      />
    ),
    [openDetails],
  );

  const firstName = displayName?.trim().split(/\s+/)[0];

  // prevent double navigation
  const searchingRef = useRef(false);

  const triggerSearch = useCallback(() => {
    const q = search.trim();

    if (!q) {
      inputRef.current?.focus();
      return;
    }

    if (searchingRef.current) return;
    searchingRef.current = true;

    Keyboard.dismiss();

    navigation.navigate("PlantSearchResultsScreen" as any, { initialQuery: q });
    setSearch("");

    setTimeout(() => {
      searchingRef.current = false;
    }, 350);
  }, [navigation, search]);

  // HEALTH card renderer
  const renderHealth = useCallback(
    ({ item }: { item: HealthAssessmentDoc }) => {
      const accuracyProb = getHealthAccuracyProb(item);
      const confidence = getConfidence(accuracyProb);
      const label = getHealthCardLabel(item);
      const thumb = item.imageUrls?.[0];

      return (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openHealthDetails(item)}
          style={styles.hCard}
        >
          <View style={styles.hCardImageWrap}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.hCardImage} />
            ) : (
              <View
                style={[
                  styles.hCardImage,
                  { alignItems: "center", justifyContent: "center" },
                ]}
              >
                <Ionicons name="image-outline" size={26} color="#999" />
              </View>
            )}
          </View>

          <View style={styles.hCardInfo}>
            <View
              style={[
                styles.diseasePill,
                label.tone === "healthy" && styles.diseasePillHealthy,
              ]}
            >
              <Text
                style={[
                  styles.diseasePillText,
                  label.tone === "healthy" && styles.diseasePillTextHealthy,
                ]}
                numberOfLines={1}
              >
                {label.text}
              </Text>
            </View>

            {confidence && (
              <View
                style={[
                  styles.confBadge,
                  {
                    backgroundColor: confidence.bg,
                    borderWidth: 1,
                    borderColor: confidence.border,
                  },
                ]}
              >
                <Text style={[styles.confText, { color: confidence.color }]}>
                  {confidence.percent}%
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      );
    },
    [openHealthDetails],
  );

  // ✅ SHOW LOADER WHILE WAITING FOR USER/UID
  if (waitingForUser) {
    return (
      <View
        style={[
          styles.container,
          { alignItems: "center", justifyContent: "center" },
        ]}
      >
        <ActivityIndicator size="large" color={AppColors.button} />
        <Text
          style={{
            marginTop: 10,
            color: "#666",
            fontFamily: "Poppins-Regular",
          }}
        >
          Loading your account...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.introUserContainer}>
        <View style={{ flex: 1, paddingRight: s(10) }}>
          <AppheaderText style={{ color: "white" }}>
            {greeting.label}, {firstName || "there"} {greeting.emoji}
          </AppheaderText>

          <AppText style={{ color: "white", fontSize: s(13) }}>
            {headerSubtitle}
          </AppText>
        </View>

        <TouchableOpacity onPress={goProfile}>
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
        </TouchableOpacity>
      </View>

      {/* Search input */}
      <Pressable
        style={styles.inputContainer}
        onPress={() => inputRef.current?.focus()}
      >
        <TextInput
          ref={(r) => {
            inputRef.current = r;
          }}
          style={styles.input}
          placeholder="Search a Plant"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          onSubmitEditing={triggerSearch}
          submitBehavior="blurAndSubmit"
        />

        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: s(-10), left: s(35) }}
        >
          <Pressable onPress={triggerSearch} hitSlop={12}>
            <FontAwesome name="search" size={20} color="gray" />
          </Pressable>
        </View>
      </Pressable>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={AppColors.button}
            colors={[AppColors.button]}
          />
        }
      >
        <View style={{ width: "100%", paddingHorizontal: s(20) }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate("HealthCameraScreen" as any)}
            style={{
              backgroundColor: AppColors.button,
              width: "100%",
              borderRadius: s(14),
              paddingVertical: vs(14),
              paddingHorizontal: s(16),
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              elevation: s(8),
              shadowColor: "#000",
              shadowOpacity: 0.15,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 6 },
            }}
          >
            <View style={{ flex: 1, paddingRight: s(12) }}>
              <Text
                style={{ color: "white", fontSize: s(14), fontWeight: "700" }}
                numberOfLines={1}
              >
                Scan Plant Health
              </Text>

              <Text
                style={{
                  color: "rgba(255,255,255,0.85)",
                  fontSize: s(11),
                  marginTop: vs(2),
                }}
                numberOfLines={1}
              >
                Detect possible disease from a photo
              </Text>
            </View>

            <View
              style={{ flexDirection: "row", alignItems: "center", gap: s(10) }}
            >
              <View
                style={{
                  width: s(34),
                  height: s(34),
                  borderRadius: s(10),
                  backgroundColor: "rgba(255,255,255,0.18)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AntDesign name="scan" size={18} color="white" />
              </View>

              <View
                style={{
                  width: s(34),
                  height: s(34),
                  borderRadius: s(10),
                  backgroundColor: "rgba(255,255,255,0.18)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FontAwesome5 name="disease" size={16} color="white" />
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Recent Health Assessments */}
        <SectionHeader title="Recent Health Assessments" styles={styles} />

        {loadingHealth ? (
          <View style={{ paddingVertical: vs(16), alignItems: "center" }}>
            <ActivityIndicator size="small" color={AppColors.button} />
            <Text
              style={{
                marginTop: 6,
                color: "#666",
                fontFamily: "Poppins-Regular",
              }}
            >
              Loading health assessments...
            </Text>
          </View>
        ) : (
          <FlatList
            horizontal
            data={healthScans.slice(0, 10)}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: s(16) }}
            renderItem={renderHealth}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  No health scans yet. Try Plant Health Assessment 🩺🌿
                </Text>
              </View>
            }
          />
        )}

        {/* Existing plant scans section */}
        <SectionHeader title="Last Identified" styles={styles} />

        {loadingScans ? (
          <View style={{ paddingVertical: vs(16), alignItems: "center" }}>
            <ActivityIndicator size="small" color={AppColors.button} />
            <Text
              style={{
                marginTop: 6,
                color: "#666",
                fontFamily: "Poppins-Regular",
              }}
            >
              Loading your recent scans...
            </Text>
          </View>
        ) : (
          <FlatList
            horizontal
            data={recentScans}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: s(16) }}
            renderItem={renderRecent}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  No scans yet. Try scanning your first plant 🌿
                </Text>
              </View>
            }
          />
        )}

        <FlorinCard onPressChat={goChatbotTab} styles={styles} />

        <NearbyCard
          items={nearbyItems}
          loading={loadingNearby}
          onPressMap={goMap}
          styles={styles}
        />

        <MyGardenCard
          discoveredCount={discoveredCount}
          onPressCollection={goGarden}
          styles={styles}
        />
      </ScrollView>

      {/* PLANT MODAL */}
      <ResultDetailsModal
        visible={detailsOpen}
        onClose={closeDetails}
        scan={selectedScan as any}
      />

      {/* HEALTH MODAL */}
      <HealthAssessmentDetailsModal
        visible={healthDetailsOpen}
        onClose={closeHealthDetails}
        doc={selectedHealth}
      />
    </View>
  );
};

export default HomeScreen;

// -----------------------------
// Styles
// -----------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BG,
  },

  introUserContainer: {
    width: "100%",
    minHeight: vs(110),
    backgroundColor: "#rgb(122, 179, 86)",
    alignItems: "center",
    justifyContent: "space-around",
    flexDirection: "row",
    paddingHorizontal: s(16),
    paddingVertical: vs(14),
  },

  inputContainer: {
    width: "100%",
    paddingHorizontal: s(20),
    zIndex: 10,
  },
  input: {
    width: "100%",
    height: vs(40),
    borderRadius: s(20),
    backgroundColor: "white",
    position: "absolute",
    alignSelf: "center",
    top: s(-20),
    borderWidth: 1,
    borderColor: "#c5c2c2",
    paddingHorizontal: s(20),
    paddingLeft: s(45),
    fontFamily: "Poppins-Medium",
  },

  avatar: {
    width: vs(50),
    height: vs(50),
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },

  scrollContent: {
    paddingTop: vs(48),
    paddingBottom: vs(120),
  },

  sectionRow: {
    marginTop: vs(10),
    paddingHorizontal: s(16),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: s(14),
    color: "#1B1B1B",
  },
  sectionAction: {
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
    color: AppColors.button,
  },

  hCard: {
    width: s(260),
    height: vs(90),
    borderRadius: s(14),
    backgroundColor: "white",
    marginRight: s(12),
    overflow: "hidden",
    flexDirection: "row",
    borderWidth: 1,
    borderColor: "#C8E6C9",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  hCardImageWrap: {
    width: s(90),
    height: "100%",
    backgroundColor: "#EEE",
  },
  hCardImage: {
    width: "100%",
    height: "100%",
  },
  hCardInfo: {
    flex: 1,
    padding: s(10),
    justifyContent: "center",
    gap: vs(6),
  },

  diseasePill: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: s(10),
    paddingVertical: vs(4),
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  diseasePillText: {
    fontFamily: "Poppins-Bold",
    fontSize: s(11),
    color: "#374151",
  },
  diseasePillHealthy: {
    backgroundColor: "#E8F5E9",
    borderColor: "#C8E6C9",
  },
  diseasePillTextHealthy: {
    color: "#2E7D32",
  },

  confBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: s(10),
    paddingVertical: vs(4),
    borderRadius: s(999),
  },
  confText: {
    fontFamily: "Poppins-Medium",
    fontSize: s(11),
  },

  emptyWrap: {
    paddingHorizontal: s(16),
    paddingVertical: vs(18),
  },
  emptyText: {
    fontFamily: "Poppins-Regular",
    color: "#6E6E6E",
  },

  fullCard: {
    marginTop: vs(14),
    marginHorizontal: s(16),
    borderRadius: s(16),
    backgroundColor: "white",
    padding: s(14),
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },

  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(8),
  },

  cardTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: s(14),
    color: "#1B1B1B",
  },
  cardSubtitle: {
    fontFamily: "Poppins-Regular",
    fontSize: s(12),
    color: "#6E6E6E",
  },
  bold: {
    fontFamily: "Poppins-SemiBold",
    color: "#1B1BB1B",
  },

  florinTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(12),
    marginBottom: vs(12),
  },
  florinImg: {
    width: vs(46),
    height: vs(46),
    borderRadius: vs(23),
    borderWidth: 1,
    borderColor: "#C8E6C9",
    backgroundColor: "#EEE",
  },

  primaryBtn: {
    width: "100%",
    borderColor: "#D9E6DA",
    backgroundColor: "#F6FBF7",
    borderRadius: s(12),
    paddingVertical: vs(12),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: s(8),
  },
  primaryBtnText: {
    fontFamily: "Poppins-SemiBold",
    color: AppColors.button,
    fontSize: s(13),
  },

  secondaryBtn: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#D9E6DA",
    backgroundColor: "#F6FBF7",
    borderRadius: s(12),
    paddingVertical: vs(12),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: s(8),
    marginTop: vs(12),
  },
  secondaryBtnText: {
    fontFamily: "Poppins-SemiBold",
    color: AppColors.button,
    fontSize: s(13),
  },

  discoveryRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: vs(6),
  },
  discoveryDot: {
    width: s(14),
    fontSize: s(16),
    color: "#2E7D32",
  },
  discoveryText: {
    fontFamily: "Poppins-Regular",
    fontSize: s(12),
    color: "#3A3A3A",
    flex: 1,
  },
});
