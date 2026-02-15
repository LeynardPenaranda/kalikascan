export type ConfidenceLabel = "High" | "Medium" | "Low";

export type ConfidenceInfo = {
  value: number;
  percent: number;
  label: ConfidenceLabel;
  color: string;
  bg: string;
  border: string;
} | null;

export type AuthStackParamList = {
  IntroScreen: undefined;
  SignInScreen: undefined;
  SignUpScreen: undefined;
  SecuredMainBottomTabs: undefined;
  AuthStack: undefined;
  FlorinScreen: {
    accessToken: string | null;
    plantName?: string | null;
    thumbnailUrl?: string | null;
    confidence?: ConfidenceInfo;
  };
  PlantSearchResultsScreen: {
    initialQuery?: string;
  };
};
export type NavigationStackParamList = {
  HomeScreen: undefined;
  MapScreen: undefined;
  ChatbotScreen: undefined;
  ProfileScreen: undefined;
  ScanningScreen: undefined;
};

// const navigation = useNavigation<NavigationProp<RootStackParamList>>();
