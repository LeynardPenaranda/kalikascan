import React, { useEffect, useRef, useState } from "react";
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Image,
  Animated,
  StyleSheet as RNStyleSheet,
} from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import {
  Ionicons,
  MaterialCommunityIcons,
  FontAwesome5,
  Octicons,
} from "@expo/vector-icons";

import Camera from "./camera/Camera"; // <-- adjust path if needed

export default function CustomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(100)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: isCameraOpen ? 1 : 0,
        duration: isCameraOpen ? 280 : 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: isCameraOpen ? 0 : 100,
        duration: isCameraOpen ? 280 : 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isCameraOpen, fadeAnim, slideAnim]);

  const getIcon = (routeName: string, focused: boolean) => {
    const color = focused ? "green" : "gray";
    const size = 24;

    switch (routeName) {
      case "HomeScreen":
        return <Octicons name="home-fill" size={size} color={color} />;
      case "MapScreen":
        return (
          <MaterialCommunityIcons
            name="google-maps"
            size={size}
            color={color}
          />
        );
      case "ChatbotScreen":
        return (
          <Image
            source={require("../assets/ai/Florin.png")}
            style={[styles.aiIcon, { opacity: focused ? 1 : 0.5 }]}
            resizeMode="contain"
          />
        );
      case "MyGardenScreen":
        return (
          <MaterialCommunityIcons name="sprout" size={size} color={color} />
        );
      default:
        return <Ionicons name="ellipse" size={size} color={color} />;
    }
  };

  // Split into left 2 and right 2 so we can insert camera in the middle
  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);

  const renderTab = (route: any, indexInState: number) => {
    const { options } = descriptors[route.key];
    const isFocused = state.index === indexInState;

    const label =
      typeof options.tabBarLabel === "string"
        ? options.tabBarLabel
        : (options.title ?? route.name);

    const onPress = () => {
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });

      if (!isFocused && !event.defaultPrevented) {
        navigation.navigate(route.name);
      }
    };

    return (
      <TouchableOpacity
        key={route.key}
        onPress={onPress}
        style={styles.tabButton}
        activeOpacity={0.85}
      >
        {getIcon(route.name, isFocused)}
        <Text style={{ color: isFocused ? "green" : "gray", fontSize: 12 }}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <View style={styles.tabBarContainer}>
        {/* LEFT */}
        <View style={styles.sideRow}>
          {leftRoutes.map((r, i) => renderTab(r, i))}
        </View>

        {/* CENTER CAMERA BUTTON */}
        <View style={styles.cameraSlot}>
          <TouchableOpacity
            style={styles.cameraOuter}
            activeOpacity={0.9}
            onPress={() => setIsCameraOpen(true)}
          >
            <View style={styles.cameraInner}>
              <Ionicons name="camera" size={28} color="white" />
            </View>
          </TouchableOpacity>
        </View>

        {/* RIGHT */}
        <View style={styles.sideRow}>
          {rightRoutes.map((r, i) => renderTab(r, i + 2))}
        </View>
      </View>

      {/* CAMERA OVERLAY */}
      {isCameraOpen && (
        <Animated.View
          style={[
            RNStyleSheet.absoluteFillObject,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Camera setIsCameraOpen={setIsCameraOpen} />
        </Animated.View>
      )}
    </>
  );
}

const BUTTON_SIZE = 60;

const styles = StyleSheet.create({
  tabBarContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    position: "absolute",
    bottom: 20,
    width: "95%",
    alignSelf: "center",
    height: 70,
    borderRadius: 35,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,

    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },

  sideRow: {
    flexDirection: "row",
    flex: 1,
    alignItems: "center",
  },

  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  aiIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },

  // center camera space
  cameraSlot: {
    width: BUTTON_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },

  cameraOuter: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#569033",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },

  cameraInner: {
    width: BUTTON_SIZE * 0.8,
    height: BUTTON_SIZE * 0.8,
    borderRadius: (BUTTON_SIZE * 0.8) / 2,
    backgroundColor: "green",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
});
