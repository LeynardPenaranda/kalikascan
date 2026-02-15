import React from "react";
import { StyleSheet, StatusBar } from "react-native";
import AutoImageScroller from "../components/camera/AutoImageScroller";
import { SafeAreaView } from "react-native-safe-area-context";
// adjust path if needed

// Temporary images (replace with your own test images if you want)
const demoImages = [
  "https://images.unsplash.com/photo-1501004318641-b39e6451bec6",
  "https://images.unsplash.com/photo-1466692476868-aef1dfb1e735",
  "https://images.unsplash.com/photo-1524594154908-edd6c10d7d16",
  "https://images.unsplash.com/photo-1497250681960-ef046c08a56e",
  "https://images.unsplash.com/photo-1441974231531-c6227db76b6e",
];

const TempAnimationScreen = () => {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <AutoImageScroller images={demoImages} />
    </SafeAreaView>
  );
};

export default TempAnimationScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a", // dark so animation pops out
  },
});
