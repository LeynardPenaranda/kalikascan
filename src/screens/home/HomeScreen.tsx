// screens/home/HomeScreen.tsx
import React, { FC, useCallback, useMemo, useRef, useState } from "react";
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
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";
import { AntDesign, FontAwesome } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import AppheaderText from "../../components/ui/AppheaderText";
import AppText from "../../components/ui/AppText";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { NavigationStackParamList } from "../../types/navigation";

import useLocation from "../../hooks/useLocation";

// ✅ refactored utils
import {
  getGreetingNow,
  getHeaderSubtitleNow,
  computeDiscoveredCount,
} from "../../utils/homeHelper";

//  your refactored cards (separate files)
import SectionHeader from "../../components/home-cards/SectionHeader";
import RecentPlantCard from "../../components/home-cards/RecentPlantCard";
import FlorinCard from "../../components/home-cards/FlorinCard";
import NearbyCard from "../../components/home-cards/NearbyCard";
import MyGardenCard from "../../components/home-cards/MyGardenCard";

import ResultDetailsModal from "../../components/ui/ResultDetailsModal";

import type { PlantScanHome } from "../../types/home";
import {
  useNearbyDiscoveries,
  useRecentPlantScans,
} from "../../hooks/useRecentPlantScans";

const HomeScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<NavigationStackParamList>>();
  const { imageUrl, displayName, uid } = useSelector(
    (state: RootState) => state.userSlice,
  );

  const [search, setSearch] = useState("");

  //  Proper ref type for RN TextInput
  const inputRef = useRef<TextInput>(null);

  //  modal state
  const [selectedScan, setSelectedScan] = useState<PlantScanHome | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // ✅ greeting + subtitle (dynamic)
  const greeting = useMemo(() => getGreetingNow(), []);
  const headerSubtitle = useMemo(() => getHeaderSubtitleNow(), []);

  //  location
  const { latitude, longitude } = useLocation();

  //  recent scans
  const { scans: recentScans, loading: loadingScans } =
    useRecentPlantScans(uid);

  //  nearby discoveries
  const { items: nearbyItems, loading: loadingNearby } = useNearbyDiscoveries({
    latitude,
    longitude,
    maxResults: 3,
    withinMeters: 5000,
  });

  const discoveredCount = useMemo(
    () => computeDiscoveredCount(recentScans),
    [recentScans],
  );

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

  const goChatbotTab = useCallback(() => {
    navigation.navigate("ChatbotScreen" as any);
  }, [navigation]);

  // modal open/close
  const openDetails = useCallback((scan: PlantScanHome) => {
    setSelectedScan(scan);
    setDetailsOpen(true);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsOpen(false);
    setSelectedScan(null);
  }, []);

  // list item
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

  //  prevent double navigation
  const searchingRef = useRef(false);

  const triggerSearch = useCallback(() => {
    const q = search.trim();

    if (!q) {
      // if empty, just focus input
      inputRef.current?.focus();
      return;
    }

    if (searchingRef.current) return;
    searchingRef.current = true;

    Keyboard.dismiss();

    navigation.navigate("PlantSearchResultsScreen" as any, {
      initialQuery: q,
    });

    //  clear text after search
    setSearch("");

    setTimeout(() => {
      searchingRef.current = false;
    }, 350);
  }, [navigation, search]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.introUserContainer}>
        <View style={{ flex: 1, paddingRight: s(10) }}>
          <AppheaderText style={{ color: "white" }}>
            {greeting.label}, {firstName || "there"} {greeting.emoji}
          </AppheaderText>

          {/* ✅ dynamic subtitle */}
          <AppText style={{ color: "white" }}>{headerSubtitle}</AppText>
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

      {/* Search input (KEEP DESIGN EXACTLY) */}
      {/*  Wrap to ensure taps focus the input */}
      <Pressable
        style={styles.inputContainer}
        onPress={() => inputRef.current?.focus()}
      >
        <TextInput
          //  FIX: callback ref must return void
          ref={(r) => {
            inputRef.current = r;
          }}
          style={styles.input}
          placeholder="Search a Plant"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          onSubmitEditing={triggerSearch}
          //  FIX: blurOnSubmit deprecated -> use submitBehavior
          submitBehavior="blurAndSubmit"
        />

        {/*  Icon pressable but not blocking input */}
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
      >
        <View
          style={{ width: "100%", height: vs(40), paddingHorizontal: s(20) }}
        >
          <TouchableOpacity
            style={{
              backgroundColor: AppColors.button,
              width: "100%",
              height: "100%",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              borderRadius: s(10),
              elevation: s(10),
              gap: s(10),
            }}
          >
            <Text style={{ color: "white" }}>Plant Health Assessment</Text>
            <AntDesign name="scan" size={20} color="white" />
          </TouchableOpacity>
        </View>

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

      <ResultDetailsModal
        visible={detailsOpen}
        onClose={closeDetails}
        scan={selectedScan as any}
      />
    </View>
  );
};

export default HomeScreen;

// -----------------------------
// Styles (UNCHANGED)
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

  // DO NOT CHANGE your input design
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
  hCardTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: s(13),
    color: "#1B1B1B",
  },
  hCardSub: {
    fontFamily: "Poppins-Regular",
    fontSize: s(12),
    color: "#6E6E6E",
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
    color: "#1B1B1B",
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
    backgroundColor: AppColors.button,
    borderRadius: s(12),
    paddingVertical: vs(12),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: s(8),
  },
  primaryBtnText: {
    fontFamily: "Poppins-SemiBold",
    color: "white",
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
