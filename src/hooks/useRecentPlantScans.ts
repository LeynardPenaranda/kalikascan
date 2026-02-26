import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";

import { NearbyDiscovery, PlantScanHome } from "../types/home";
import { db } from "../config/firebase";
import { MapScanDoc } from "../api/fetch-firebase-docs/mapScans";
import {
  distanceMeters,
  formatDistance,
  isValidCoord,
} from "../utils/homeHelper";

/**
 * Recent Plant Scans listener
 * - refreshKey: any number you can bump to force re-subscribe (auto refresh on focus/login)
 */
export function useRecentPlantScans(
  uid?: string | null,
  refreshKey: number = 0,
) {
  const [scans, setScans] = useState<PlantScanHome[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setScans([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const ref = collection(db, "users", uid, "plant_scans");
    const q = query(ref, orderBy("createdAt", "desc"), limit(10));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const next = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as any),
        })) as PlantScanHome[];

        setScans(next);
        setLoading(false);
      },
      (err) => {
        console.log("Home recent scans listener error:", err);
        setScans([]);
        setLoading(false);
      },
    );

    return () => unsub();
    //  refreshKey included so it re-subscribes when you bump it
  }, [uid, refreshKey]);

  return { scans, loading };
}

type NearbyParams = {
  latitude?: number | null;
  longitude?: number | null;
  maxResults?: number;
  withinMeters?: number;
  /**
   * bump this to force re-subscribe
   */
  refreshKey?: number;
};

export function useNearbyDiscoveries(params: NearbyParams) {
  const {
    latitude,
    longitude,
    maxResults = 3,
    withinMeters = 5000,
    refreshKey = 0,
  } = params;

  const [items, setItems] = useState<NearbyDiscovery[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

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

        // no location yet
        if (!latitude || !longitude) {
          const latest = posts.slice(0, maxResults).map((p) => ({
            id: p.id,
            name: p.plant?.scientificName ?? "Unknown Plant",
            distanceText: "",
            distanceMeters: Number.POSITIVE_INFINITY,
            imageUrl: p.plant?.imageUrls?.[0] ?? null,
            readableLocation: p.readableLocation ?? null,
          }));

          setItems(latest);
          setLoading(false);
          return;
        }

        const computed = posts
          .filter((p) =>
            isValidCoord(p?.location?.latitude, p?.location?.longitude),
          )
          .map((p) => {
            const lat = Number(p.location.latitude);
            const lng = Number(p.location.longitude);
            const meters = distanceMeters(latitude, longitude, lat, lng);

            return {
              id: p.id,
              name: p.plant?.scientificName ?? "Unknown Plant",
              distanceText: formatDistance(meters),
              distanceMeters: meters,
              imageUrl: p.plant?.imageUrls?.[0] ?? null,
              readableLocation: p.readableLocation ?? null,
            } satisfies NearbyDiscovery;
          })
          .filter((x) => x.distanceMeters <= withinMeters)
          .sort((a, b) => a.distanceMeters - b.distanceMeters)
          .slice(0, maxResults);

        setItems(computed);
        setLoading(false);
      },
      (err) => {
        console.log("Nearby discoveries listener error:", err);
        setItems([]);
        setLoading(false);
      },
    );

    return () => unsub();
    //  refreshKey included so it re-subscribes when you bump it
  }, [latitude, longitude, maxResults, withinMeters, refreshKey]);

  return { items, loading };
}
