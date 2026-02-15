export type LatLng = { latitude: number; longitude: number };

export type PlantIdSimilarImage = {
  id: string;
  url: string;
  url_small?: string;
  similarity?: number;
  citation?: string;
  license_name?: string;
  license_url?: string;
};

export type PlantIdTreatment = {
  biological?: string[];
  chemical?: string[];
  prevention?: string[];
};

export type PlantIdDiseaseDetails = {
  local_name?: string | null;
  description?: string | null;
  url?: string | null;
  treatment?: PlantIdTreatment | null;
  classification?: any[];
  common_names?: string[] | null;
  cause?: string | null;
  is_harmful?: boolean;
  language?: string;
  entity_id?: string;
};

export type PlantIdDiseaseSuggestion = {
  id: string;
  name: string;
  probability: number; // 0..1
  similar_images?: PlantIdSimilarImage[];
  details?: PlantIdDiseaseDetails;
};

export type PlantIdHealthAssessmentResponse = {
  access_token: string;
  model_version?: string;
  custom_id?: string | null;
  status: "COMPLETED" | "FAILED" | "PROCESSING" | string;

  input?: {
    latitude?: number;
    longitude?: number;
    similar_images?: boolean;
    images?: string[];
    datetime?: string;
    health?: string;
  };

  result?: {
    disease?: {
      suggestions?: PlantIdDiseaseSuggestion[];
      question?: {
        text?: string;
        translation?: string;
        options?: any;
      };
    };

    is_plant?: {
      probability?: number;
      threshold?: number;
      binary?: boolean;
    };

    is_healthy?: {
      binary?: boolean;
      probability?: number;
      threshold?: number;
    };
  };

  created?: number;
  completed?: number;
};

/**
 * ✅ Main saved summary (used by Redux + Firestore)
 * - Stores Cloudinary image URLs
 * - Stores the FULL Plant.id response so the Result screen can render everything later
 */
export type HealthAssessmentSummary = {
  runId: string;

  // ✅ cloudinary urls
  imageUrls: string[];

  // ✅ keep location grouped
  location: LatLng;

  // ✅ Plant.id token can sometimes be missing/null in edge cases
  accessToken: string | null;

  // probabilities 0..1
  isPlantProbability: number | null;
  isHealthyBinary: boolean | null;
  isHealthyProbability: number | null;

  topDisease: PlantIdDiseaseSuggestion | null;
  diseaseSuggestions: PlantIdDiseaseSuggestion[];

  questionText: string | null;

  // ✅ REQUIRED: save whole response for rendering on result + history screens
  response: PlantIdHealthAssessmentResponse;
};
