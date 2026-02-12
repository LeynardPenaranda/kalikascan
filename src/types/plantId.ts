// types/plantId.ts

export type PlantIdSimilarImage = {
  url: string;
  url_small?: string;
  similarity?: number; // 0 - 1
  citation?: string;
  license_name?: string;
};

export type PlantIdTaxonomy = {
  kingdom?: string;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
};

export type PlantIdWatering = {
  min?: number;
  max?: number;
};

export type PlantIdTopSuggestion = {
  id?: string;
  name?: string;
  probability?: number;
  rank?: string;

  gbif_id?: number;
  inaturalist_id?: number;
  image?: string;
  url?: string;

  description?: string;
  common_names?: string[];
  synonyms?: string[];

  common_uses?: string;
  cultural_significance?: string;

  best_light_condition?: string;
  best_soil_type?: string;
  best_watering?: string;
  toxicity?: string;

  edible_parts?: string[];

  taxonomy?: PlantIdTaxonomy;
  watering?: PlantIdWatering;

  similar_images?: PlantIdSimilarImage[];
};
