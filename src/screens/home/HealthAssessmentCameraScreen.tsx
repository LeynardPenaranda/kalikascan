import React from "react";
import { StyleSheet, View } from "react-native";
import HealthAssessmentCamera from "../../components/health-assessment-components/HealthAssessmentCamera";

export default function HealthAssessmentCameraScreen() {
  return (
    <View style={styles.container}>
      {/* setIsCameraOpen is handled by navigation now */}
      <HealthAssessmentCamera setIsCameraOpen={() => {}} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "black",
  },
});
