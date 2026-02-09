import { FC, useEffect, useMemo, useState } from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import MapView, { Marker } from "react-native-maps";
import useLocation from "../../hooks/useLocation";
import { catbaloganPlants, PlantData } from "../../utils/plantsData";
import MapModal from "./MapModal";
import PermissionFallback from "../../components/PermissionFallback";

import { db } from "../../config/firebase";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import type { MapScanDoc } from "../../api/fetch-firebase-docs/mapScans";

const MapScreen: FC = () => {
  const {
    latitude,
    longitude,
    errorMsg,
    isLoading,
    permissionDenied,
    servicesDisabled,
    retry,
  } = useLocation();

  const [selectedPlant, setSelectedPlant] = useState<PlantData | null>(null);
  const [selectedPost, setSelectedPost] = useState<MapScanDoc | null>(null);

  // ✅ Firestore posts (real-time)
  const [mapScans, setMapScans] = useState<MapScanDoc[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  useEffect(() => {
    // ✅ Real-time listener
    const ref = collection(db, "map_scans");
    const q = query(ref, orderBy("createdAt", "desc"), limit(200));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const posts: MapScanDoc[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MapScanDoc, "id">),
        }));

        setMapScans(posts);
        setLoadingPosts(false);
      },
      (err) => {
        console.log("map_scans realtime error:", err);
        setLoadingPosts(false);
      },
    );

    return () => unsub();
  }, []);

  if (permissionDenied || servicesDisabled) {
    return (
      <PermissionFallback
        title={
          servicesDisabled
            ? "Turn on Location Services"
            : "Allow Location Access"
        }
        message={
          servicesDisabled
            ? "Location is currently turned off. Please enable it in your device settings, then reopen the app to continue using the map."
            : "This feature needs location access to show your position. Allow permission in Settings, then reopen the app to apply the changes."
        }
        buttonText="Open Settings"
        onRetry={retry}
      />
    );
  }

  if (isLoading || !latitude || !longitude) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="green" />
        <Text>Getting your location...</Text>
      </View>
    );
  }

  const showPostsLoading = loadingPosts && mapScans.length === 0;

  return (
    <>
      <MapView
        style={{ flex: 1 }}
        showsUserLocation
        followsUserLocation
        initialRegion={{
          latitude,
          longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }}
        onPress={() => {
          setSelectedPlant(null);
          setSelectedPost(null);
        }}
      >
        {/* existing dataset markers */}
        {catbaloganPlants.map((plant, index) => (
          <Marker
            key={`local-${index}`}
            onPress={() => {
              setSelectedPlant(plant);
              setSelectedPost(null);
            }}
            coordinate={{
              latitude: plant.latitude,
              longitude: plant.longitude,
            }}
          />
        ))}

        {/* ✅ REAL-TIME Firestore map_scans markers */}
        {mapScans.map((post) => (
          <Marker
            key={`post-${post.id}`}
            coordinate={{
              latitude: post.location.latitude,
              longitude: post.location.longitude,
            }}
            onPress={() => {
              setSelectedPost(post);
              setSelectedPlant(null);
            }}
            title={post.plant?.scientificName ?? "Unknown"}
            description={post.caption ?? ""}
          />
        ))}
      </MapView>

      {/* optional loading overlay */}
      {showPostsLoading && (
        <View style={styles.postsLoading}>
          <ActivityIndicator />
          <Text style={{ marginTop: 8 }}>Loading map posts...</Text>
        </View>
      )}

      {/* ✅ ONE modal that can show local plant OR firestore post */}
      {(selectedPlant || selectedPost) && (
        <MapModal
          onClose={() => {
            setSelectedPlant(null);
            setSelectedPost(null);
          }}
          selectedPlant={selectedPlant}
          selectedPost={selectedPost}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  postsLoading: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
    backgroundColor: "white",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
});

export default MapScreen;
