// src/components/PermissionFallback.tsx
import React, { FC } from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

type PermissionFallbackProps = {
  title: string;
  message: string;
  onRetry: () => void | Promise<unknown>;

  buttonText?: string;

  iconName?: keyof typeof Ionicons.glyphMap;
};

const PermissionFallback: FC<PermissionFallbackProps> = ({
  title,
  message,
  onRetry,
  buttonText = "Try again",
  iconName = "location",
}) => {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
        backgroundColor: "white",
      }}
    >
      <View style={{ marginBottom: 30 }}>
        <Image
          source={require("../assets/images/kalikascan-logo.png")}
          style={{ width: s(130), height: vs(130) }}
          resizeMode="contain"
        />
      </View>

      <View
        style={{
          width: "100%",
          maxWidth: 420,
          backgroundColor: "#E5E5E5",
          borderRadius: 16,
          padding: 16,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: "rgba(46,125,50,0.12)",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            {/* 👇 dynamic icon */}
            <Ionicons name={iconName} size={20} color="#2E7D32" />
          </View>

          <Text
            style={{ fontSize: 16, fontWeight: "700", color: "#222", flex: 1 }}
          >
            {title}
          </Text>
        </View>

        <Text style={{ marginTop: 10, color: "#444", lineHeight: 20 }}>
          {message}
        </Text>

        <View style={{ marginTop: 16, gap: 10 }}>
          <TouchableOpacity
            onPress={onRetry}
            activeOpacity={0.85}
            style={{
              backgroundColor: "#2E7D32",
              paddingVertical: 12,
              borderRadius: 12,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Ionicons name="refresh" size={18} color="white" />
            <Text style={{ color: "white", fontWeight: "700" }}>
              {buttonText}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

export default PermissionFallback;
