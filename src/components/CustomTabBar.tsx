import React from "react";
import { View, TouchableOpacity, Text, StyleSheet, Image } from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";

import {
  Ionicons,
  MaterialCommunityIcons,
  Feather,
  FontAwesome5,
  Octicons,
} from "@expo/vector-icons";

export default function CustomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const getIcon = (routeName: string, focused: boolean) => {
    const color = focused ? "green" : "gray";
    const size = 24;

    switch (routeName) {
      case "HomeScreen":
        return <Octicons name="home-fill" size={size} color={color} />;
      case "MapScreen":
        return <FontAwesome5 name="map-marked-alt" size={size} color={color} />;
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

  return (
    <View style={styles.tabBarContainer}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;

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
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            onPress={onPress}
            style={styles.tabButton}
          >
            {getIcon(route.name, isFocused)}

            <Text style={{ color: isFocused ? "green" : "gray", fontSize: 12 }}>
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    position: "absolute",
    bottom: 20,
    width: "95%", // changed from left/right to width
    alignSelf: "center", // center the tab bar horizontally
    height: 70,
    borderRadius: 35,
    justifyContent: "space-around",
    alignItems: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  tabButton: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  badge: {
    position: "absolute",
    top: 5,
    right: 25,
    backgroundColor: "red",
    borderRadius: 8,
    paddingHorizontal: 4,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  aiIcon: {
    width: 26,
    height: 26,
    borderRadius: 13, // makes it circular
  },
});
