import { FC, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import useLocation from "../../hooks/useLocation";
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

function isValidCoord(lat: any, lng: any) {
  const latNum = Number(lat);
  const lngNum = Number(lng);

  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return false;
  if (latNum < -90 || latNum > 90) return false;
  if (lngNum < -180 || lngNum > 180) return false;
  if (latNum === 0 && lngNum === 0) return false;

  return true;
}

const MapScreen: FC = () => {
  const {
    latitude,
    longitude,
    isLoading,
    permissionDenied,
    servicesDisabled,
    retry,
  } = useLocation();

  const mapRef = useRef<MapView | null>(null);

  const [mapScansRaw, setMapScansRaw] = useState<MapScanDoc[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  //  selection by ID for modal/highlight
  const [selectedId, setSelectedId] = useState<string | null>(null);

  //  this ref is the REAL navigator index (updates instantly)
  const indexRef = useRef<number>(0);

  const mapScans = useMemo(() => {
    return mapScansRaw.filter((p) =>
      isValidCoord(p?.location?.latitude, p?.location?.longitude),
    );
  }, [mapScansRaw]);

  const selectedPost = useMemo(() => {
    if (!selectedId) return null;
    return mapScans.find((p) => p.id === selectedId) ?? null;
  }, [selectedId, mapScans]);

  useEffect(() => {
    const ref = collection(db, "map_scans");
    const q = query(
      ref,
      orderBy("createdAt", "desc"),
      orderBy("__name__", "desc"),
      limit(200),
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const posts: MapScanDoc[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MapScanDoc, "id">),
        }));

        setMapScansRaw(posts);
        setLoadingPosts(false);

        // ✅ keep indexRef valid if list changes
        if (indexRef.current >= posts.length) indexRef.current = 0;

        // ✅ if selectedId disappears, clear it
        setSelectedId((prev) => {
          if (!prev) return null;
          const stillExists = posts.some((p) => p.id === prev);
          return stillExists ? prev : null;
        });
      },
      (err) => {
        console.log("map_scans realtime error:", err);
        setLoadingPosts(false);
      },
    );

    return () => unsub();
  }, []);

  const focusPost = useCallback((post: MapScanDoc) => {
    const lat = Number(post.location.latitude);
    const lng = Number(post.location.longitude);

    if (!isValidCoord(lat, lng)) return;

    const region: Region = {
      latitude: lat,
      longitude: lng,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    };

    mapRef.current?.animateToRegion(region, 350);
  }, []);

  const selectByIndex = useCallback(
    (idx: number) => {
      if (mapScans.length === 0) return;

      const safeIndex =
        ((idx % mapScans.length) + mapScans.length) % mapScans.length;

      indexRef.current = safeIndex; // ✅ update immediately

      const post = mapScans[safeIndex];
      if (!post) return;

      setSelectedId(post.id);
      focusPost(post);
    },
    [mapScans, focusPost],
  );

  const handleNext = useCallback(() => {
    if (mapScans.length === 0) return;
    selectByIndex(indexRef.current + 1);
  }, [mapScans.length, selectByIndex]);

  const handlePrev = useCallback(() => {
    if (mapScans.length === 0) return;
    selectByIndex(indexRef.current - 1);
  }, [mapScans.length, selectByIndex]);

  const showPostsLoading = loadingPosts && mapScans.length === 0;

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

  return (
    <>
      <MapView
        ref={(r) => {
          mapRef.current = r;
        }}
        style={{ flex: 1 }}
        showsUserLocation
        followsUserLocation={selectedId === null}
        initialRegion={{
          latitude,
          longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        onPress={() => setSelectedId(null)}
      >
        {mapScans.map((post, idx) => {
          return (
            <Marker
              key={post.id}
              coordinate={{
                latitude: Number(post.location.latitude),
                longitude: Number(post.location.longitude),
              }}
              pinColor={"green"}
              title={post.plant?.scientificName ?? "Unknown"}
              description={post.caption ?? ""}
              onPress={() => {
                // ✅ when user taps a marker, sync indexRef too
                indexRef.current = idx;
                setSelectedId(post.id);
                focusPost(post);
              }}
            />
          );
        })}
      </MapView>

      <View style={styles.navControls} pointerEvents="box-none">
        <View pointerEvents="auto" style={{ flexDirection: "row", gap: 10 }}>
          <TouchableOpacity
            style={[
              styles.navBtn,
              mapScans.length === 0 && styles.navBtnDisabled,
            ]}
            onPress={handlePrev}
            disabled={mapScans.length === 0}
          >
            <Text style={styles.navText}>Prev</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navBtn,
              mapScans.length === 0 && styles.navBtnDisabled,
            ]}
            onPress={handleNext}
            disabled={mapScans.length === 0}
          >
            <Text style={styles.navText}>Next</Text>
          </TouchableOpacity>
        </View>
      </View>

      {showPostsLoading && (
        <View style={styles.postsLoading}>
          <ActivityIndicator />
          <Text style={{ marginTop: 8 }}>Loading map posts...</Text>
        </View>
      )}

      {selectedPost && (
        <MapModal
          visible={selectedPost != null}
          selectedPost={selectedPost}
          onClose={() => setSelectedId(null)}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  postsLoading: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
    backgroundColor: "white",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  navControls: {
    position: "absolute",
    top: 16,
    alignSelf: "center",
  },
  navBtn: {
    backgroundColor: "white",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    elevation: 3,
  },
  navBtnDisabled: { opacity: 0.5 },
  navText: { fontWeight: "700" },
});

export default MapScreen;
