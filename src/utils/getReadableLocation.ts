import * as Location from "expo-location";

export type ReadableLocation = {
  fullAddress: string;
};

export async function getReadableLocation(
  latitude: number,
  longitude: number,
): Promise<ReadableLocation | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return null;

    const result = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (!result?.length) return null;

    const p = result[0];

    // ✅ City, Province, Postal Code, Country only
    const fullAddress = [
      p.city, // Catbalogan
      p.region, // Samar (province in PH)
      p.postalCode, // 6700
      p.country, // Philippines
    ]
      .filter(Boolean)
      .join(", ");

    return { fullAddress };
  } catch (e) {
    console.log("Reverse geocode error:", e);
    return null;
  }
}
