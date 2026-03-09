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
  KeyboardAvoidingView,
  Platform,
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
import {
  getGreetingNow,
  getHeaderSubtitleNow,
  computeDiscoveredCount,
} from "../../utils/homeHelper";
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

// autocomplete + KB modal
import {
  searchPlantIdByName,
  type PlantIdNameSearchEntity,
} from "../../api/plantIdNameSearch";
import {
  fetchPlantIdKbPlantDetails,
  type PlantIdKbPlantDetails,
} from "../../api/plantIdKbPlantDetails";
import PlantKbDetailsModal from "../../components/ui/PlantKbDetailsModal";

/**
 * normalize values that might be 0..1 OR 0..100
 */
function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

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
 * SAME thresholds + colors (consistent badge)
 */
const getConfidence = (p?: number | null) => {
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
};

// ---------------------------
//  HOME HEALTH LABEL HELPERS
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
 * Accuracy:
 * - Not plant => use plant confidence
 * - Healthy => use isHealthyProbability
 * - Unhealthy => topDisease.probability
 * - Else => isPlantProbability
 */
function getHealthAccuracyProb(doc: HealthAssessmentDoc): number | null {
  if (isNotPlantHealthScan(doc)) {
    return (
      normalizeProbability(doc.isPlantProbability) ??
      normalizeProbability(
        (doc as any)?.response?.result?.is_plant?.probability,
      ) ??
      normalizeProbability((doc as any)?.probability)
    );
  }

  if (doc.isHealthyBinary === true) {
    return normalizeProbability(doc.isHealthyProbability);
  }

  if (doc.isHealthyBinary === false) {
    return normalizeProbability(doc.topDisease?.probability);
  }

  return (
    normalizeProbability(doc.isPlantProbability) ??
    normalizeProbability(
      (doc as any)?.response?.result?.is_plant?.probability,
    ) ??
    normalizeProbability((doc as any)?.probability)
  );
}

function getHealthCardLabel(doc: HealthAssessmentDoc) {
  if (isNotPlantHealthScan(doc)) {
    return { text: "Not a Plant", tone: "not_plant" as const };
  }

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

  const [waitingForUser, setWaitingForUser] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setWaitingForUser(!uid), 150);
    return () => clearTimeout(t);
  }, [uid]);

  const [search, setSearch] = useState("");
  const inputRef = useRef<TextInput>(null);

  const [showSuggest, setShowSuggest] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<PlantIdNameSearchEntity[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [kbOpen, setKbOpen] = useState(false);
  const [kbLoading, setKbLoading] = useState(false);
  const [kbError, setKbError] = useState<string | null>(null);
  const [kbData, setKbData] = useState<PlantIdKbPlantDetails | null>(null);
  const kbFetchingRef = useRef(false);

  const closeKbModal = useCallback(() => {
    setKbOpen(false);
    setKbLoading(false);
    setKbError(null);
    setKbData(null);
    kbFetchingRef.current = false;
  }, []);

  const closeSuggest = useCallback(() => {
    setShowSuggest(false);
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidHide", () => {
      if (search.trim().length === 0) {
        setShowSuggest(false);
        setSuggestions([]);
      }
    });

    return () => sub.remove();
  }, [search]);

  useEffect(() => {
    const q = search.trim();

    if (!q) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setSuggestions([]);
      setSuggestLoading(false);
      setShowSuggest(false);
      return;
    }

    setShowSuggest(true);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      try {
        setSuggestLoading(true);
        const res = await searchPlantIdByName({ q });
        setSuggestions((res?.entities ?? []).slice(0, 20));
      } catch (e) {
        setSuggestions([]);
      } finally {
        setSuggestLoading(false);
      }
    }, 250);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search]);

  const onPressSuggestion = useCallback(
    async (entity: PlantIdNameSearchEntity) => {
      if (kbFetchingRef.current) return;
      kbFetchingRef.current = true;

      try {
        setKbError(null);
        setKbData(null);
        setKbLoading(true);
        setKbOpen(true);

        closeSuggest();
        Keyboard.dismiss();

        const res = await fetchPlantIdKbPlantDetails({
          accessToken: entity.access_token,
        });

        setKbData(res);
      } catch (e: any) {
        setKbError(e?.message ?? "Failed to load plant details.");
      } finally {
        setKbLoading(false);
        setTimeout(() => {
          kbFetchingRef.current = false;
        }, 250);
      }
    },
    [closeSuggest],
  );

  const [selectedScan, setSelectedScan] = useState<PlantScanHome | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [selectedHealth, setSelectedHealth] =
    useState<HealthAssessmentDoc | null>(null);
  const [healthDetailsOpen, setHealthDetailsOpen] = useState(false);

  const greeting = useMemo(() => getGreetingNow(), []);
  const headerSubtitle = useMemo(() => getHeaderSubtitleNow(), []);

  const { latitude, longitude } = useLocation();

  const [refreshTick, setRefreshTick] = useState(0);

  const { scans: recentScans, loading: loadingScans } = useRecentPlantScans(
    uid,
    refreshTick,
  );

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

  const refreshAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!uid) return;
      await loadHealth({ silent: opts?.silent ?? true });

      setRefreshTick((t) => t + 1);
    },
    [uid, loadHealth],
  );

  useEffect(() => {
    if (!uid) return;
    setWaitingForUser(false);
    refreshAll({ silent: false });
  }, [uid, refreshAll]);

  useFocusEffect(
    useCallback(() => {
      refreshAll({ silent: true });
    }, [refreshAll]),
  );

  useEffect(() => {
    const onAppStateChange = (next: AppStateStatus) => {
      if (next === "active") refreshAll({ silent: true });
    };
    const sub = AppState.addEventListener("change", onAppStateChange);
    return () => sub.remove();
  }, [refreshAll]);

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAll({ silent: false });
    } finally {
      setRefreshing(false);
    }
  }, [refreshAll]);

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

  const openDetails = useCallback((scan: PlantScanHome) => {
    setSelectedScan(scan);
    setDetailsOpen(true);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsOpen(false);
    setSelectedScan(null);
  }, []);

  const openHealthDetails = useCallback((doc: HealthAssessmentDoc) => {
    setSelectedHealth(doc);
    setHealthDetailsOpen(true);
  }, []);

  const closeHealthDetails = useCallback(() => {
    setHealthDetailsOpen(false);
    setSelectedHealth(null);
  }, []);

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

  const triggerSearch = useCallback(() => {
    if (search.trim().length === 0) {
      inputRef.current?.focus();
      return;
    }
    Keyboard.dismiss();
  }, [search]);

  const renderHealth = useCallback(
    ({ item }: { item: HealthAssessmentDoc }) => {
      const notPlant = isNotPlantHealthScan(item);
      const accuracyProb = getHealthAccuracyProb(item);
      const confidence = getConfidence(accuracyProb);
      const label = getHealthCardLabel(item);
      const thumb = item.imageUrls?.[0];

      return (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openHealthDetails(item)}
          style={[styles.hCard, notPlant && styles.hCardNotPlant]}
        >
          <View style={styles.hCardImageWrap}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.hCardImage} />
            ) : (
              <View
                style={[
                  styles.hCardImage,
                  styles.hCardImageFallback,
                  notPlant && styles.hCardImageFallbackNotPlant,
                ]}
              >
                <Ionicons
                  name={notPlant ? "alert-circle-outline" : "image-outline"}
                  size={26}
                  color={notPlant ? "#C62828" : "#999"}
                />
              </View>
            )}
          </View>

          <View style={styles.hCardInfo}>
            <View
              style={[
                styles.diseasePill,
                label.tone === "healthy" && styles.diseasePillHealthy,
                label.tone === "not_plant" && styles.diseasePillNotPlant,
              ]}
            >
              <Text
                style={[
                  styles.diseasePillText,
                  label.tone === "healthy" && styles.diseasePillTextHealthy,
                  label.tone === "not_plant" && styles.diseasePillTextNotPlant,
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

            {notPlant && (
              <Text style={styles.hCardNotPlantSubText} numberOfLines={2}>
                This scan does not appear to be a plant.
              </Text>
            )}
          </View>
        </TouchableOpacity>
      );
    },
    [openHealthDetails],
  );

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
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
    >
      <View style={styles.container}>
        <View style={styles.introUserContainer}>
          <View style={{ flex: 1, paddingRight: s(10) }}>
            <AppheaderText style={{ color: "white", fontSize: s(20) }}>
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

        {showSuggest && (
          <Pressable
            style={styles.backdrop}
            onPress={() => {
              closeSuggest();
              Keyboard.dismiss();
            }}
          />
        )}

        <View style={styles.inputContainer}>
          <View style={styles.searchBox}>
            <Pressable onPress={triggerSearch} hitSlop={12}>
              <FontAwesome name="search" size={20} color="gray" />
            </Pressable>

            <TextInput
              ref={(r) => {
                inputRef.current = r;
              }}
              style={styles.input}
              placeholder="Search a Plant"
              value={search}
              onChangeText={(t) => {
                setSearch(t);
                setShowSuggest(t.trim().length > 0);
              }}
              returnKeyType="search"
              onSubmitEditing={triggerSearch}
              onFocus={() => {
                if (search.trim().length > 0) setShowSuggest(true);
              }}
            />
          </View>

          {showSuggest && (
            <View style={styles.suggestPanel}>
              {suggestLoading ? (
                <View style={styles.suggestRow}>
                  <ActivityIndicator />
                  <Text style={styles.suggestHint}>Searching...</Text>
                </View>
              ) : suggestions.length === 0 ? (
                <View style={styles.suggestRow}>
                  <Text style={styles.suggestHint}>No suggestions.</Text>
                </View>
              ) : (
                <FlatList
                  data={suggestions}
                  keyExtractor={(it) => it.access_token}
                  style={{ maxHeight: vs(250) }}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                  renderItem={({ item, index }) => (
                    <Pressable
                      onPress={() => onPressSuggestion(item)}
                      style={({ pressed }) => [
                        styles.suggestItem,
                        pressed && { opacity: 0.7 },
                        index === suggestions.length - 1 && {
                          borderBottomWidth: 0,
                        },
                      ]}
                    >
                      <Text style={styles.suggestTitle} numberOfLines={1}>
                        {item.entity_name}
                      </Text>
                      <Text style={styles.suggestSub} numberOfLines={1}>
                        Matched in:{" "}
                        <Text style={styles.suggestSubBold}>
                          {item.matched_in}
                        </Text>
                      </Text>
                    </Pressable>
                  )}
                />
              )}
            </View>
          )}
        </View>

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
            <Pressable
              onPress={() => navigation.navigate("HealthCameraScreen" as any)}
              android_ripple={{ color: "rgba(255,255,255,0.2)" }}
              style={({ pressed }) => [
                {
                  backgroundColor: AppColors.button,
                  width: "100%",
                  borderRadius: s(16),
                  paddingVertical: vs(16),
                  paddingHorizontal: s(18),
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  elevation: s(10),
                  shadowColor: "#000",
                  shadowOpacity: 0.25,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 8 },
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <View style={{ flex: 1, paddingRight: s(12) }}>
                <Text
                  style={{
                    color: "white",
                    fontSize: s(15),
                    fontWeight: "800",
                  }}
                  numberOfLines={1}
                >
                  Press to Scan Plant Health
                </Text>

                <Text
                  style={{
                    color: "rgba(255,255,255,0.9)",
                    fontSize: s(12),
                    marginTop: vs(4),
                    fontWeight: "500",
                  }}
                  numberOfLines={1}
                >
                  Tap to check your plant for disease
                </Text>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: s(10),
                }}
              >
                <View
                  style={{
                    width: s(38),
                    height: s(38),
                    borderRadius: s(12),
                    backgroundColor: "rgba(255,255,255,0.2)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AntDesign name="scan" size={20} color="white" />
                </View>

                <View
                  style={{
                    width: s(38),
                    height: s(38),
                    borderRadius: s(12),
                    backgroundColor: "rgba(255,255,255,0.2)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <FontAwesome5 name="disease" size={17} color="white" />
                </View>
              </View>
            </Pressable>
          </View>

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
              extraData={refreshTick}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Text style={styles.emptyText}>
                    No health scans yet. Try Plant Health Assessment 🩺🌿
                  </Text>
                </View>
              }
            />
          )}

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
              extraData={refreshTick}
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

        <ResultDetailsModal
          visible={detailsOpen}
          onClose={closeDetails}
          scan={selectedScan as any}
        />

        <HealthAssessmentDetailsModal
          visible={healthDetailsOpen}
          onClose={closeHealthDetails}
          doc={selectedHealth}
        />

        <PlantKbDetailsModal
          visible={kbOpen}
          onClose={closeKbModal}
          loading={kbLoading}
          data={kbData}
          error={kbError}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

export default HomeScreen;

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

  backdrop: {
    position: "absolute",
    top: vs(110),
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 900,
  },

  inputContainer: {
    width: "100%",
    paddingHorizontal: s(20),
    marginTop: vs(-18),
    zIndex: 1000,
    elevation: 1000,
  },

  searchBox: {
    width: "100%",
    height: vs(44),
    borderRadius: s(22),
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#c5c2c2",
    paddingHorizontal: s(14),
    flexDirection: "row",
    alignItems: "center",
    gap: s(10),
  },

  input: {
    flex: 1,
    height: "100%",
    fontFamily: "Poppins-Medium",
    paddingVertical: 0,
    margin: 0,
  },

  suggestPanel: {
    marginTop: vs(8),
    backgroundColor: "white",
    borderRadius: s(14),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 2000,
    zIndex: 2000,
  },

  suggestRow: {
    paddingHorizontal: s(14),
    paddingVertical: vs(12),
    flexDirection: "row",
    alignItems: "center",
    gap: s(10),
  },

  suggestHint: {
    color: "#666",
    fontSize: s(12),
    fontFamily: "Poppins-Regular",
  },

  suggestItem: {
    paddingHorizontal: s(14),
    paddingVertical: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },

  suggestTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: s(13),
    color: "#111",
    marginBottom: vs(2),
  },

  suggestSub: {
    fontFamily: "Poppins-Regular",
    fontSize: s(11),
    color: "#666",
  },

  suggestSubBold: {
    fontFamily: "Poppins-Bold",
    color: "#111",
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

  hCardNotPlant: {
    borderColor: "#FFCDD2",
    backgroundColor: "#FFF8F8",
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

  hCardImageFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },

  hCardImageFallbackNotPlant: {
    backgroundColor: "#FFEBEE",
  },

  hCardInfo: {
    flex: 1,
    padding: s(10),
    justifyContent: "center",
    gap: vs(6),
  },

  hCardTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: s(14),
    color: "#111",
  },

  hCardSub: {
    fontFamily: "Poppins-Regular",
    fontSize: s(11),
    color: "#666",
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

  diseasePillNotPlant: {
    backgroundColor: "#FFEBEE",
    borderColor: "#FFCDD2",
  },

  diseasePillTextNotPlant: {
    color: "#C62828",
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

  hCardNotPlantSubText: {
    marginTop: vs(2),
    fontFamily: "Poppins-Regular",
    fontSize: s(10),
    color: "#7A7A7A",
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
