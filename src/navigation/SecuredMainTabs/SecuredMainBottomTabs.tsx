import React from "react";
import { View } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import HomeScreen from "../../screens/home/HomeScreen";
import ChatbotScreen from "../../screens/chatbot/ChatbotScreen";
import MapScreen from "../../screens/map/MapScreen";
import CustomTabBar from "../../components/CustomTabBar";
import FloatingCameraButton from "../../components/FloatingCameraButton";

import MyGardenScreen from "../../screens/garden/MyGardenScreen";
import TempAnimationScreen from "../../screens/TempAnimationScreen";

const Tab = createBottomTabNavigator();

export default function SecuredMainBottomTabs() {
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <CustomTabBar {...props} />}
      >
        <Tab.Screen
          name="HomeScreen"
          component={HomeScreen}
          options={{ title: "Home" }}
        />
        {/* <Tab.Screen
          name="TempAnimationScreen"
          component={TempAnimationScreen}
          options={{ title: "Home" }}
        /> */}

        <Tab.Screen
          name="MapScreen"
          component={MapScreen}
          options={{ title: "Posts Map" }}
        />
        <Tab.Screen
          name="ChatbotScreen"
          component={ChatbotScreen}
          options={{ title: "Ask Florin" }}
        />
        <Tab.Screen
          name="MyGardenScreen"
          component={MyGardenScreen}
          options={{ title: "My KalikaScan" }}
        />
      </Tab.Navigator>

      <FloatingCameraButton />
    </View>
  );
}
