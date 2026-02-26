import { createStackNavigator } from "@react-navigation/stack";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";

import AuthStack from "./AuthStackFolder/AuthStack";
import SecuredMainBottomTabs from "./SecuredMainTabs/SecuredMainBottomTabs";
import Loader from "../components/ui/Loader";
import { auth } from "../config/firebase";

import ResultScreen from "../components/camera/ResultScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
import FlorinScreen from "../screens/chatbot/FlorinScreen";
import PlantSearchResultsScreen from "../screens/home/PlantSearchResultsScreen";

import HealthAssessmentResultScreen from "../components/health-assessment-components/HealthAssessmentResultScreen";
import HealthAssessmentScanningScreen from "../components/health-assessment-components/HealthAssessmentScanningScreen";

import type { AuthStackParamList } from "../types/navigation";
import HealthAssessmentCameraScreen from "../screens/home/HealthAssessmentCameraScreen";

//  ADD THIS
import { ensureIndieRegistered } from "../notifications/nativeNotify";

const Stack = createStackNavigator<AuthStackParamList>();

export default function MainAppStack() {
  const [isLoading, setIsLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUserData(user);
      setIsLoading(false);

      //  REGISTER INDIE ID HERE (after login)
      if (user?.uid) {
        try {
          await ensureIndieRegistered({
            uid: user.uid,
            appId: 33429,
            appToken: "s7bde6bMTMDmIHrpD4dk7b",
          });
        } catch (e: any) {
          console.log(
            "[NativeNotify] ensureIndieRegistered failed:",
            e?.message ?? e,
          );
        }
      }
    });

    return unsubscribe;
  }, []);

  if (isLoading) return <Loader />;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {userData ? (
        <>
          <Stack.Screen
            name="SecuredMainBottomTabs"
            component={SecuredMainBottomTabs}
          />

          <Stack.Screen
            name="HealthCameraScreen"
            component={HealthAssessmentCameraScreen}
          />
          <Stack.Screen
            name="HealthScanningScreen"
            component={HealthAssessmentScanningScreen}
          />
          <Stack.Screen
            name="HealthAssessmentResultScreen"
            component={HealthAssessmentResultScreen}
          />

          <Stack.Screen name="ResultScreen" component={ResultScreen} />
          <Stack.Screen name="ProfileScreen" component={ProfileScreen} />
          <Stack.Screen name="FlorinScreen" component={FlorinScreen} />
          <Stack.Screen
            name="PlantSearchResultsScreen"
            component={PlantSearchResultsScreen}
          />
        </>
      ) : (
        <Stack.Screen name="AuthStack" component={AuthStack} />
      )}
    </Stack.Navigator>
  );
}
