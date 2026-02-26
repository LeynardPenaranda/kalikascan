import React, { FC, useEffect, useMemo, useRef } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { vs } from "react-native-size-matters";
import { Ionicons } from "@expo/vector-icons";

import AutoImageScroller from "../camera/AutoImageScroller";
import { AppColors } from "../../styles/colors";
import type { RootState, AppDispatch } from "../../store/store";
import {
  resetHealthAssessmentState,
  runHealthAssessment,
} from "../../store/reducers/healthAssessmentSlice";

import type { AuthStackParamList } from "../../types/navigation";

type HealthScanRoute = RouteProp<AuthStackParamList, "HealthScanningScreen">;

const HealthAssessmentScanningScreen: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();
  const route = useRoute<HealthScanRoute>();

  const { imagesUri, imagesBase64, userLocation } = route.params;

  const { uid } = useSelector((s: RootState) => s.userSlice);
  const { status, error, lastHealthScan } = useSelector(
    (s: RootState) => s.healthAssessmentSlice,
  );

  const myRunId = useRef<string>(
    `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  ).current;

  useEffect(() => {
    const start = async () => {
      if (!uid) return;
      if (!imagesUri?.length) return;

      dispatch(resetHealthAssessmentState());

      dispatch(
        runHealthAssessment({
          uid,
          imagesUri,
          imagesBase64,
          location: userLocation,
          runId: myRunId,
        }),
      );
    };

    start();
  }, [uid, imagesUri, imagesBase64, userLocation, dispatch, myRunId]);

  useEffect(() => {
    if (status === "succeeded" && lastHealthScan?.runId === myRunId) {
      navigation.reset({
        index: 0,
        routes: [{ name: "HealthAssessmentResultScreen" }],
      });
    }
  }, [status, lastHealthScan?.runId, myRunId, navigation]);

  const goHomeAndReset = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  const errorMessage = useMemo(() => {
    if (status !== "failed") return null;
    const msg = typeof error === "string" ? error.trim() : "";
    return msg.length ? msg : "Something went wrong. Please try again.";
  }, [status, error]);

  return (
    <View style={styles.container}>
      <View style={styles.scrollerContainer}>
        <AutoImageScroller images={imagesUri} />
      </View>

      <View style={styles.messageContainer}>
        <Text style={styles.title}>Checking plant health...</Text>

        {status === "loading" ? (
          <>
            <ActivityIndicator size="large" color="white" />
            <Text style={styles.subtitle}>Analyzing your photos 🩺🌿</Text>
          </>
        ) : status === "failed" ? (
          <>
            <Text style={styles.errorText}>❌ {errorMessage}</Text>

            {/*  Only show this button when there's an error */}
            <TouchableOpacity
              style={styles.homeBtn}
              onPress={goHomeAndReset}
              activeOpacity={0.85}
            >
              <Ionicons name="home-outline" size={18} color="white" />
              <Text style={styles.homeBtnText}>Go back to Home</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {/* loader for preparing */}
            <ActivityIndicator size="small" color={AppColors.button} />
            <Text style={[styles.subtitle, { marginTop: vs(8) }]}>
              Preparing assessment...
            </Text>
          </>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Hold tight! We’re analyzing {imagesBase64.length}{" "}
          {imagesBase64.length === 1 ? "photo" : "photos"} 🌿
        </Text>
        <Text style={styles.footerSubText}>This may take a few seconds...</Text>
      </View>
    </View>
  );
};

export default HealthAssessmentScanningScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#72ac51", paddingHorizontal: 16 },
  scrollerContainer: { flex: 1, marginBottom: vs(20) },
  messageContainer: { alignItems: "center", marginBottom: vs(20) },
  title: {
    fontSize: 22,
    fontFamily: "Poppins-Bold",
    color: "black",
    marginBottom: vs(8),
  },
  subtitle: {
    fontSize: 16,
    color: "black",
    textAlign: "center",
    lineHeight: 22,
    fontFamily: "Poppins-Medium",
  },

  errorText: {
    fontSize: 16,
    color: "#111",
    textAlign: "center",
    lineHeight: 22,
    fontFamily: "Poppins-Medium",
    marginTop: vs(6),
  },

  // ✅ Button shown only on error
  homeBtn: {
    marginTop: vs(14),
    backgroundColor: "#111",
    paddingVertical: vs(10),
    paddingHorizontal: 16,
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

  footer: {
    height: vs(60),
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 12,
    marginBottom: vs(20),
  },
  footerSubText: {
    fontSize: 14,
    color: "#555",
    marginTop: 4,
    textAlign: "center",
  },
  footerText: { fontSize: 16, fontWeight: "600", color: "#333" },
});
