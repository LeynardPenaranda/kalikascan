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
    console.log("\n================ PLANT.ID REQUEST ================");
    console.log("API KEY exists:", !!API_KEY);
    console.log("LANG:", LANGUAGE);
    console.log("Images:", params.imageUrls);
    console.log("Lat:", params.latitude, "Lng:", params.longitude);

    if (!API_KEY) throw new Error("Missing Plant.id API key in env.");

    const url = `https://plant.id/api/v3/identification?details=${encodeURIComponent(
      DETAILS,
    )}&language=${encodeURIComponent(LANGUAGE)}`;

    console.log("POST URL:", url);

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

    console.log("PLANT.ID SUCCESS:", res.status);
    console.log("RESULT STATUS:", res.data?.status);
    console.log("===============================================\n");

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
    console.log("===============================================\n");

    throw error;
  }
}
