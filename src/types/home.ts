export type PlantScanHome = {
  id: string;
  createdAt?: any;
  imageUrls?: string[];
  topSuggestion?: {
    name?: string | null;
    probability?: number | null;
  };
  rawSummary?: any;
};

export type NearbyDiscovery = {
  id: string;
  name: string;
  distanceText: string;
  distanceMeters: number;
  imageUrl?: string | null;
  readableLocation?: string | null;
};
