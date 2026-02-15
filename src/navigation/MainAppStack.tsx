import { createStackNavigator } from "@react-navigation/stack";
import AuthStack from "./AuthStackFolder/AuthStack";
import SecuredMainBottomTabs from "./SecuredMainTabs/SecuredMainBottomTabs";
import { useEffect, useState } from "react";
import Loader from "../components/ui/Loader";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../config/firebase";
import ResultScreen from "../components/camera/ResultScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
import FlorinScreen from "../screens/chatbot/FlorinScreen";
import PlantSearchResultsScreen from "../screens/home/PlantSearchResultsScreen";

const Stack = createStackNavigator();

export default function MainAppStack() {
  const [isLoading, setIsLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUserData(user); // user object or null
      setIsLoading(false);
    });

    return unsubscribe; // cleanup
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
