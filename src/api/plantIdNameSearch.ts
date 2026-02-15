import axios from "axios";

const API_KEY = process.env.EXPO_PUBLIC_PLANT_ID_API_KEY;
const BASE = "https://plant.id/api/v3";

export type PlantIdNameSearchEntity = {
  matched_in: string;
  matched_in_type: "entity_name" | "synonym" | string;
  access_token: string;
  match_position: number;
  match_length: number;
  entity_name: string;
};

export type PlantIdNameSearchResponse = {
  entities: PlantIdNameSearchEntity[];
  entities_trimmed: boolean;
  limit: number;
};

export async function searchPlantIdByName(params: {
  q: string;
  limit?: number;
}) {
  if (!API_KEY) throw new Error("Missing Plant.id API key in env.");

  const q = (params.q || "").trim();
  if (!q) {
    const empty: PlantIdNameSearchResponse = {
      entities: [],
      entities_trimmed: false,
      limit: params.limit ?? 10,
    };
    return empty;
  }

  const url = `${BASE}/kb/plants/name_search?q=${encodeURIComponent(q)}`;

  const res = await axios.get<PlantIdNameSearchResponse>(url, {
    headers: {
      "Api-Key": API_KEY,
      "Content-Type": "application/json",
    },
    timeout: 30000,
  });

  return res.data;
}
