import React, { useState, useRef, useEffect } from "react";
import { TouchableOpacity, StyleSheet, View, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s } from "react-native-size-matters";
import Camera from "./camera/Camera";

interface Props {}

export default function FloatingCameraButton({}: Props) {
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current; // initial opacity 0
  const slideAnim = useRef(new Animated.Value(100)).current; // initial slide from bottom

  useEffect(() => {
    if (isCameraOpen) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 100,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isCameraOpen, fadeAnim, slideAnim]);

  return (
    <>
      <View style={styles.wrapper}>
        <TouchableOpacity
          style={styles.floatingButton}
          onPress={() => setIsCameraOpen(true)}
        >
          <Ionicons name="camera" size={28} color="white" />
        </TouchableOpacity>
      </View>

      {isCameraOpen && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Camera setIsCameraOpen={setIsCameraOpen} />
        </Animated.View>
      )}
    </>
  );
}

const BUTTON_SIZE = s(60);
const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    bottom: s(60),
    alignSelf: "center",
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#569033",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingButton: {
    width: BUTTON_SIZE * 0.8,
    height: BUTTON_SIZE * 0.8,
    borderRadius: (BUTTON_SIZE * 0.8) / 2,
    backgroundColor: "green",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#569033",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 4,
  },
});
