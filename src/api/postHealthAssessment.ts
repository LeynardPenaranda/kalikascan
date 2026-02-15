import axios from "axios";
import { PlantIdHealthAssessmentResponse } from "../types/healthAssessments";

const API_KEY = process.env.EXPO_PUBLIC_PLANT_ID_API_KEY;
const BASE = "https://plant.id/api/v3";

export async function healthAssessPlant(params: {
  imagesBase64: string[];
  latitude: number;
  longitude: number;
  similarImages?: boolean;
}) {
  if (!API_KEY) throw new Error("Missing EXPO_PUBLIC_PLANT_ID_API_KEY");

  const url =
    `${BASE}/health_assessment` +
    `?details=local_name,description,url,treatment,classification,common_names,cause`;

  const payload = {
    images: params.imagesBase64,
    latitude: params.latitude,
    longitude: params.longitude,
    similar_images: params.similarImages ?? true,
  };

  const res = await axios.post<PlantIdHealthAssessmentResponse>(url, payload, {
    headers: {
      "Api-Key": API_KEY,
      "Content-Type": "application/json",
    },
    timeout: 60_000,
  });

  return res.data;
}
