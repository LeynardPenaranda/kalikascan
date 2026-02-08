import React from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";

export default function CustomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const counter = useSelector(
    (state: RootState) => state.scanImagesSlice.tempCounter,
  );

  return (
    <View style={styles.tabBarContainer}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;

        // Normalize label to string or ReactNode
        let label: React.ReactNode;
        if (typeof options.tabBarLabel === "function") {
          label = options.tabBarLabel({
            focused: isFocused,
            color: isFocused ? "green" : "gray",
            position: "below-icon",
            children: route.name,
          });
        } else if (typeof options.tabBarLabel === "string") {
          label = options.tabBarLabel;
        } else if (options.title) {
          label = options.title;
        } else {
          label = route.name;
        }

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

        const onLongPress = () => {
          navigation.emit({
            type: "tabLongPress",
            target: route.key,
          });
        };

        let iconName = "ellipse";
        if (route.name === "HomeScreen") iconName = "home";
        else if (route.name === "MapScreen") iconName = "map";
        else if (route.name === "ChatbotScreen") iconName = "chatbubbles";
        else if (route.name === "ProfileScreen") iconName = "person";

        return (
          <TouchableOpacity
            key={index}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.tabButton}
          >
            <Ionicons
              name={iconName as any}
              size={24}
              color={isFocused ? "green" : "gray"}
            />
            {route.name === "MapScreen" && counter > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{counter}</Text>
              </View>
            )}
            {/* Only render string children inside Text */}
            <Text style={{ color: isFocused ? "green" : "gray", fontSize: 12 }}>
              {typeof label === "string" ? label : null}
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
});
