import React, { FC, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Pressable,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NavigationProp, RouteProp } from "@react-navigation/native";
import { FontAwesome } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

import { AppColors } from "../../styles/colors";
import type { AuthStackParamList } from "../../types/navigation";

import {
  searchPlantIdByName,
  type PlantIdNameSearchEntity,
} from "../../api/plantIdNameSearch";

import {
  fetchPlantIdKbPlantDetails,
  type PlantIdKbPlantDetails,
} from "../../api/plantIdKbPlantDetails";

import PlantKbDetailsModal from "../../components/ui/PlantKbDetailsModal";

type R = RouteProp<AuthStackParamList, "PlantSearchResultsScreen">;

const PlantSearchResultsScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const route = useRoute<R>();

  const [query, setQuery] = useState(route.params?.initialQuery ?? "");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<PlantIdNameSearchEntity[]>([]);

  //  modal state
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsData, setDetailsData] = useState<PlantIdKbPlantDetails | null>(
    null,
  );

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  //  prevent double tap -> double fetch
  const fetchingRef = useRef(false);

  const normalizedQuery = useMemo(() => query.trim(), [query]);

  const runSearch = async (q: string) => {
    const clean = q.trim();
    if (!clean) {
      setErr(null);
      setData([]);
      return;
    }

    try {
      setLoading(true);
      setErr(null);
      const res = await searchPlantIdByName({ q: clean });
      setData(res?.entities ?? []);
    } catch (e: any) {
      setErr(e?.message ?? "Search failed.");
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  //  live search debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      runSearch(normalizedQuery);
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [normalizedQuery]);

  const onSubmit = () => {
    Keyboard.dismiss();
    runSearch(normalizedQuery);
  };

  const closeDetailsModal = () => {
    setDetailsOpen(false);
    setDetailsLoading(false);
    setDetailsError(null);
    setDetailsData(null);
    fetchingRef.current = false;
  };

  const onPressEntity = async (entity: PlantIdNameSearchEntity) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      setDetailsError(null);
      setDetailsData(null);
      setDetailsLoading(true);
      setDetailsOpen(true);

      const res = await fetchPlantIdKbPlantDetails({
        accessToken: entity.access_token,
      });

      setDetailsData(res);
    } catch (e: any) {
      setDetailsError(e?.message ?? "Failed to load plant details.");
    } finally {
      setDetailsLoading(false);
      // allow another fetch after a short delay (prevents spam double taps)
      setTimeout(() => {
        fetchingRef.current = false;
      }, 250);
    }
  };

  const renderItem = ({ item }: { item: PlantIdNameSearchEntity }) => {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.card}
        onPress={() => onPressEntity(item)}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.entityName}>{item.entity_name}</Text>
          <Text style={styles.matchedIn}>
            Matched in:{" "}
            <Text style={styles.matchedInBold}>{item.matched_in}</Text>
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top search */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Search a Plant"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          submitBehavior="blurAndSubmit"
          autoFocus
        />

        {/* optional: make the icon pressable too */}
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: s(14), left: s(35) }}
        >
          <Pressable onPress={onSubmit} hitSlop={12}>
            <FontAwesome name="search" size={20} color="gray" />
          </Pressable>
        </View>
      </View>

      <View style={styles.content}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator />
            <Text style={styles.helperText}>Searching...</Text>
          </View>
        ) : err ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{err}</Text>
          </View>
        ) : normalizedQuery.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.helperText}>Type a plant name to search.</Text>
          </View>
        ) : data.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.helperText}>No results.</Text>
          </View>
        ) : (
          <FlatList
            data={data}
            keyExtractor={(it) => it.access_token}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: vs(18) }}
          />
        )}

        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}
        >
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      {/*  Full screen KB details modal */}
      <PlantKbDetailsModal
        visible={detailsOpen}
        onClose={closeDetailsModal}
        loading={detailsLoading}
        data={detailsData}
        error={detailsError}
      />
    </View>
  );
};

export default PlantSearchResultsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BG,
  },

  inputContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(16),
    marginBottom: vs(10),
  },
  input: {
    width: "90%",
    paddingVertical: vs(12),
    paddingHorizontal: s(52),
    borderRadius: s(18),
    backgroundColor: "white",
    fontSize: s(14),
    fontFamily: "Poppins-Medium",
    borderWidth: 1,
    borderColor: "#c5c2c2",
  },

  content: {
    flex: 1,
    paddingHorizontal: s(16),
  },

  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: vs(24),
    gap: vs(8),
  },

  helperText: {
    color: "#666",
    fontSize: s(13),
    fontFamily: "Poppins-Regular",
    textAlign: "center",
  },

  errorText: {
    color: "crimson",
    fontSize: s(13),
    fontFamily: "Poppins-Bold",
    textAlign: "center",
    paddingHorizontal: s(16),
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: s(12),
    borderRadius: s(14),
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#e5e5e5",
    marginBottom: vs(10),
    gap: s(10),
  },

  entityName: {
    fontSize: s(15),
    fontWeight: "700",
    color: "#111",
    marginBottom: vs(2),
    fontFamily: "Poppins-Bold",
  },

  matchedIn: {
    fontSize: s(12),
    color: "#666",
    fontFamily: "Poppins-Regular",
  },

  matchedInBold: {
    fontWeight: "700",
    color: "#111",
    fontFamily: "Poppins-Bold",
  },

  backBtn: {
    alignSelf: "center",
    paddingHorizontal: s(18),
    paddingVertical: vs(10),
    borderRadius: s(12),
    backgroundColor: AppColors.button,
    marginBottom: vs(16),
    marginTop: vs(6),
  },
  backBtnText: {
    color: "white",
    fontWeight: "800",
    fontSize: s(13),
    fontFamily: "Poppins-Bold",
  },
});
