export type ConfidenceLabel = "High" | "Medium" | "Low";

export type ConfidenceInfo = {
  value: number;
  percent: number;
  label: ConfidenceLabel;
  color: string;
  bg: string;
  border: string;
} | null;

export type FlorinMode = "plant" | "health";

export type FlorinHealthContext = {
  isHealthyBinary?: boolean | null;
  isHealthyProbability?: number | null;
  topDiseaseName?: string | null;
  topDiseaseProbability?: number | null;
};

export type AuthStackParamList = {
  IntroScreen: undefined;
  SignInScreen: undefined;
  SignUpScreen: undefined;
  SecuredMainBottomTabs: undefined;
  AuthStack: undefined;
  NotAPlantScreen: undefined;

  FlorinScreen: {
    accessToken: string | null;
    plantName?: string | null;
    thumbnailUrl?: string | null;
    confidence?: ConfidenceInfo;
    mode?: FlorinMode;
    healthContext?: FlorinHealthContext;
  };

  PlantSearchResultsScreen: {
    initialQuery?: string;
  };

  //  Health flow (navigation-based)
  HealthCameraScreen: undefined;

  HealthScanningScreen: {
    imagesUri: string[];
    imagesBase64: string[];
    userLocation: { latitude: number; longitude: number };
  };

  HealthAssessmentResultScreen: undefined;

  // other screens you already have
  ResultScreen: undefined;
  ProfileScreen: undefined;
};

export type NavigationStackParamList = {
  HomeScreen: undefined;
  MapScreen: undefined;
  ChatbotScreen: undefined;
  ProfileScreen: undefined;
  ScanningScreen: undefined;
};
