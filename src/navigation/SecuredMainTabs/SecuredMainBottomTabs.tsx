import React from "react";
import { View } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import HomeScreen from "../../screens/home/HomeScreen";
import ProfileScreen from "../../screens/profile/ProfileScreen";
import ChatbotScreen from "../../screens/chatbot/ChatbotScreen";
import MapScreen from "../../screens/map/MapScreen";
import CustomTabBar from "../../components/CustomTabBar";
import FloatingCameraButton from "../../components/FloatingCameraButton";
import ResultScreen from "../../components/camera/ResultScreen";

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
        <Tab.Screen
          name="MapScreen"
          component={MapScreen}
          options={{ title: "Map" }}
        />
        <Tab.Screen
          name="ChatbotScreen"
          component={ChatbotScreen}
          options={{ title: "KaliBot" }}
        />
        <Tab.Screen
          name="ProfileScreen"
          component={ProfileScreen}
          options={{ title: "Profile" }}
        />
        {/* <Tab.Screen
          name="ResultScreen"
          component={ResultScreen}
          options={{ title: "Results" }}
        /> */}
      </Tab.Navigator>

      <FloatingCameraButton />
    </View>
  );
}
