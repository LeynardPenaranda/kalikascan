import { PlantScanHome } from "../types/home";

export function getGreetingNow() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { label: "Good morning", emoji: "🌤️" };
  if (h >= 12 && h < 17) return { label: "Good afternoon", emoji: "☀️" };
  return { label: "Good evening", emoji: "🌙" };
}

export function isValidCoord(lat: any, lng: any) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return false;
  if (latNum < -90 || latNum > 90) return false;
  if (lngNum < -180 || lngNum > 180) return false;
  if (latNum === 0 && lngNum === 0) return false;
  return true;
}

// Haversine (meters)
export function distanceMeters(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;

  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);

  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(m: number) {
  if (!Number.isFinite(m)) return "";
  if (m < 1000) return `${Math.round(m)}m`;
  return `${(m / 1000).toFixed(1)}km`;
}

export function getConfidence(p?: number | null) {
  if (typeof p !== "number") return null;
  if (p >= 0.85) return { label: "High", color: "#2E7D32", bg: "#E8F5E9" };
  if (p >= 0.6) return { label: "Medium", color: "#F9A825", bg: "#FFF8E1" };
  return { label: "Low", color: "#C62828", bg: "#FFEBEE" };
}

export function computeDiscoveredCount(scans: PlantScanHome[]) {
  const set = new Set<string>();
  for (const scan of scans) {
    const key = (scan.topSuggestion?.name || "").trim();
    if (key) set.add(key.toLowerCase());
  }
  return set.size;
}
