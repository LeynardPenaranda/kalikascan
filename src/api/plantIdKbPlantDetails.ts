import axios from "axios";

const API_KEY = process.env.EXPO_PUBLIC_PLANT_ID_API_KEY;
const LANGUAGE = process.env.EXPO_PUBLIC_PLANT_ID_LANGUAGE || "en";
const BASE = "https://plant.id/api/v3";

const DETAILS =
  "common_names,url,description,taxonomy,rank,gbif_id,inaturalist_id,image,synonyms,edible_parts,watering,propagation_methods";

export type PlantIdKbMedia = {
  value?: string;
  citation?: string;
  license_name?: string;
  license_url?: string;
};

export type PlantIdKbDescription = PlantIdKbMedia & {
  value?: string;
};

export type PlantIdKbPlantDetails = {
  name?: string;
  common_names?: string[];
  taxonomy?: Record<string, string>;
  url?: string;
  gbif_id?: number;
  inaturalist_id?: number;
  rank?: string;

  description?: PlantIdKbDescription;

  synonyms?: string[];
  image?: PlantIdKbMedia;

  edible_parts?: string[];
  watering?: { min?: number; max?: number };
  propagation_methods?: string[];

  language?: string;
  entity_id?: string;
};

export async function fetchPlantIdKbPlantDetails(params: {
  accessToken: string;
}) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");
  const token = (params.accessToken || "").trim();
  if (!token) throw new Error("Missing access token.");

  const url = `${BASE}/kb/plants/${encodeURIComponent(
    token,
  )}?details=${encodeURIComponent(DETAILS)}&language=${encodeURIComponent(
    LANGUAGE,
  )}`;

  const res = await axios.get<PlantIdKbPlantDetails>(url, {
    headers: {
      "Api-Key": API_KEY,
      "Content-Type": "application/json",
    },
    timeout: 30000,
  });

  return res.data;
}
