import axios from "axios";

const API_KEY = process.env.EXPO_PUBLIC_PLANT_ID_API_KEY;
const LANGUAGE = process.env.EXPO_PUBLIC_PLANT_ID_LANGUAGE || "en";

const DETAILS =
  "common_names,url,description,taxonomy,rank,gbif_id,inaturalist_id,image,synonyms,edible_parts,watering,best_light_condition,best_soil_type,common_uses,cultural_significance,toxicity,best_watering";

export async function identifyPlantId(params: {
  imageUrls: string[];
  latitude: number;
  longitude: number;
}) {
  try {
    if (!API_KEY) throw new Error("Missing Plant.id API key in env.");

    const url = `https://plant.id/api/v3/identification?details=${encodeURIComponent(
      DETAILS,
    )}&language=${encodeURIComponent(LANGUAGE)}`;

    const res = await axios.post(
      url,
      {
        images: params.imageUrls,
        latitude: params.latitude,
        longitude: params.longitude,
        similar_images: true,
      },
      {
        headers: {
          "Api-Key": API_KEY,
          "Content-Type": "application/json",
        },
        timeout: 60000,
      },
    );
    return res.data;
  } catch (error: any) {
    console.log("\n❌ PLANT.ID FAILED ❌");

    if (error.response) {
      console.log("Status:", error.response.status);
      console.log("Headers:", error.response.headers);
      console.log("Data:", error.response.data);
    } else if (error.request) {
      console.log("No response received:", error.request);
    } else {
      console.log("Error message:", error.message);
    }

    console.log("Full error:", error);

    throw error;
  }
}

// delete the identify plant in the plant.id
export async function deletePlantIdIdentification(accessToken: string) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");
  if (!accessToken) return true;

  const url = `https://plant.id/api/v3/identification/${encodeURIComponent(
    accessToken,
  )}`;

  try {
    await axios.delete(url, {
      headers: {
        "Api-Key": API_KEY,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });

    return true;
  } catch (error: any) {
    // Best-effort: treat "already deleted" / "not found" as success
    const status = error?.response?.status;
    if (status === 404 || status === 410) return true;

    // if you want to silently ignore all failures, just "return true" here
    throw error;
  }
}
