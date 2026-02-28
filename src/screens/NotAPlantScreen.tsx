import React, { FC, useMemo } from "react";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { vs } from "react-native-size-matters";
import { useNavigation, useRoute } from "@react-navigation/native";

import AutoImageScroller from "../components/camera/AutoImageScroller";

type RouteParams = {
  imagesUri?: string[];
  confidence?: number; // 0..1
};

const NotAPlantScreen: FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const { imagesUri = [], confidence } = (route.params ?? {}) as RouteParams;

  const confidencePct = useMemo(() => {
    if (typeof confidence !== "number" || !Number.isFinite(confidence))
      return null;
    return Math.round(confidence * 100);
  }, [confidence]);

  const goHome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  return (
    <View style={styles.container}>
      {/* Top-right exit */}
      <View style={styles.topRight}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={goHome}
          activeOpacity={0.85}
        >
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>
      </View>

      {/* Image scroller takes remaining height */}
      <View style={styles.scrollerContainer}>
        <AutoImageScroller images={imagesUri} />
      </View>

      {/* Bottom card (fixed height-ish) */}
      <View style={styles.card}>
        <Ionicons name="leaf-outline" size={34} color="#111" />
        <Text style={styles.title}>Not a plant detected 🌿</Text>

        <Text style={styles.subtitle}>
          Try taking a clearer photo of the leaves, bark, or the whole plant in
          good lighting.
        </Text>

        {confidencePct !== null && (
          <Text style={styles.confText}>
            Plant probability: {confidencePct}%
          </Text>
        )}

        <TouchableOpacity
          style={styles.homeBtn}
          onPress={goHome}
          activeOpacity={0.85}
        >
          <Ionicons name="home-outline" size={18} color="white" />
          <Text style={styles.homeBtnText}>Exit to Home</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default NotAPlantScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#72ac51",
  },

  topRight: {
    position: "absolute",
    top: vs(10),
    right: 12,
    zIndex: 5,
  },
  iconBtn: {
    width: 40,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#00000055",
    alignItems: "center",
    justifyContent: "center",
  },

  scrollerContainer: {
    flex: 1, // ✅ take all remaining space
    paddingHorizontal: 16,
    paddingTop: vs(56), // leaves room for close button area
    paddingBottom: vs(10),
  },

  card: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: vs(18),
    backgroundColor: "rgba(255,255,255,0.92)",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    alignItems: "center",
  },

  title: {
    fontSize: 18,
    fontFamily: "Poppins-Bold",
    color: "#111",
    marginTop: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Poppins-Medium",
    color: "#333",
    marginTop: 8,
    textAlign: "center",
    lineHeight: 18,
  },
  confText: {
    marginTop: 10,
    fontSize: 12,
    fontFamily: "Poppins-SemiBold",
    color: "#444",
  },

  homeBtn: {
    marginTop: vs(12),
    backgroundColor: "#111",
    paddingVertical: vs(10),
    paddingHorizontal: 18,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    elevation: 3,
  },
  homeBtnText: {
    color: "white",
    fontFamily: "Poppins-Bold",
    fontSize: 14,
  },
});
