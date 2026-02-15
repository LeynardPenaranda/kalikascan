// utils/plantIdSummary.ts

type Location = { latitude: number; longitude: number };

export type IsPlantSummary = {
  probability: number | null;
  threshold: number | null;
  binary: boolean | null;
};

export type TaxonomySummary = {
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
};

export type SimilarImageSummary = {
  url: string;
  url_small?: string;
  similarity?: number;
  citation?: string;
  license_name?: string;
};

export type WateringRangeSummary = {
  min: number | null;
  max: number | null;
};

export type TopSuggestionSummary = {
  id: string | null;
  name: string | null;
  probability: number | null;

  rank: string | null;
  url: string | null;
  gbif_id: number | null;
  inaturalist_id: number | null;

  common_names: string[];
  synonyms: string[];

  taxonomy: TaxonomySummary | null;

  description: string | null;
  best_light_condition: string | null;
  best_soil_type: string | null;
  common_uses: string | null;
  cultural_significance: string | null;
  toxicity: string | null;
  best_watering: string | null;

  // IMPORTANT: make this structured (not any)
  watering: WateringRangeSummary | null;

  edible_parts: any | null;

  image: string | null; // details.image.value
  similar_images: SimilarImageSummary[]; // top suggestion similar images
};

export type PlantScanSummary = {
  provider: "plantid";
  location: Location;
  imageUrls: string[];
  plantIdStatus: string | null;
  modelVersion: string | null;
  isPlant: IsPlantSummary;
  // NEW root fields (so ResultScreen can do Plantsummary.probability + Plantsummary.watering)
  probability: number | null; // scan-level confidence (same as isPlant.probability)
  watering: WateringRangeSummary | null; // min/max per day
  topSuggestion: TopSuggestionSummary | null;
  createdAtLocal: number;
  accessToken?: string | null;
};

function parseWateringRange(input: any): WateringRangeSummary | null {
  if (!input || typeof input !== "object") return null;

  const min =
    typeof input.min === "number" && Number.isFinite(input.min)
      ? input.min
      : null;
  const max =
    typeof input.max === "number" && Number.isFinite(input.max)
      ? input.max
      : null;

  if (min === null && max === null) return null;
  return { min, max };
}

export function buildPlantScanSummary(params: {
  location: Location;
  imageUrls: string[];
  plantIdResponse: any;
}): PlantScanSummary {
  const r = params.plantIdResponse;

  const isPlant = r?.result?.is_plant ?? {};
  const suggestions = r?.result?.classification?.suggestions ?? [];
  const top = suggestions?.[0];
  const details = top?.details ?? {};

  const isPlantProbability =
    typeof isPlant?.probability === "number" ? isPlant.probability : null;

  // ✅ water range typically lives under details.watering
  const wateringFromDetails = parseWateringRange(details?.watering);

  return {
    provider: "plantid",
    location: params.location,
    imageUrls: params.imageUrls,

    plantIdStatus: r?.status ?? null,
    modelVersion: r?.model_version ?? null,

    isPlant: {
      probability: isPlantProbability,
      threshold:
        typeof isPlant?.threshold === "number" ? isPlant.threshold : null,
      binary: typeof isPlant?.binary === "boolean" ? isPlant.binary : null,
    },

    // ✅ NEW root fields your ResultScreen expects
    probability: isPlantProbability,
    watering: wateringFromDetails,

    topSuggestion: top
      ? {
          id: top?.id ?? null,
          name: top?.name ?? null,
          probability:
            typeof top?.probability === "number" ? top.probability : null,

          rank: details?.rank ?? null,
          url: details?.url ?? null,
          gbif_id:
            typeof details?.gbif_id === "number" ? details.gbif_id : null,
          inaturalist_id:
            typeof details?.inaturalist_id === "number"
              ? details.inaturalist_id
              : null,

          common_names: Array.isArray(details?.common_names)
            ? details.common_names
            : [],
          synonyms: Array.isArray(details?.synonyms) ? details.synonyms : [],

          taxonomy: details?.taxonomy ? details.taxonomy : null,

          description: details?.description?.value ?? null,
          best_light_condition: details?.best_light_condition ?? null,
          best_soil_type: details?.best_soil_type ?? null,
          common_uses: details?.common_uses ?? null,
          cultural_significance: details?.cultural_significance ?? null,
          toxicity: details?.toxicity ?? null,
          best_watering: details?.best_watering ?? null,

          // ✅ keep watering here too (optional but helpful)
          watering: wateringFromDetails,

          edible_parts: details?.edible_parts ?? null,

          image: details?.image?.value ?? null,

          similar_images: Array.isArray(top?.similar_images)
            ? top.similar_images
                .filter((img: any) => !!img?.url)
                .map((img: any) => ({
                  url: img.url,
                  url_small: img?.url_small,
                  similarity:
                    typeof img?.similarity === "number"
                      ? img.similarity
                      : undefined,
                  citation: img?.citation,
                  license_name: img?.license_name,
                }))
            : [],
        }
      : null,

    createdAtLocal: Date.now(),
  };
}
