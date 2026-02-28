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
import { LatLng } from "../../types/healthAssessments";

type HealthScanRoute = RouteProp<AuthStackParamList, "HealthScanningScreen">;

const isValidLocation = (loc: any): loc is LatLng => {
  return (
    !!loc &&
    typeof loc.latitude === "number" &&
    Number.isFinite(loc.latitude) &&
    typeof loc.longitude === "number" &&
    Number.isFinite(loc.longitude)
  );
};

const HealthAssessmentScanningScreen: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();
  const route = useRoute<HealthScanRoute>();

  // ✅ SAFELY read params (route.params can be undefined)
  const params = route.params as
    | {
        imagesUri: string[];
        imagesBase64: string[];
        userLocation: LatLng;
      }
    | undefined;

  const imagesUri = params?.imagesUri ?? [];
  const imagesBase64 = params?.imagesBase64 ?? [];
  const userLocation = params?.userLocation;

  const { uid } = useSelector((s: RootState) => s.userSlice);
  const { status, error, lastHealthScan } = useSelector(
    (s: RootState) => s.healthAssessmentSlice,
  );

  const myRunId = useRef<string>(
    `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  ).current;

  const startedRef = useRef(false);
  const navigatedRef = useRef(false);

  const goHomeAndReset = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "SecuredMainBottomTabs" }],
    });
  };

  useEffect(() => {
    const start = async () => {
      if (startedRef.current) return;

      // ✅ if params missing, don't run
      if (!params) return;

      if (!uid) return;
      if (!imagesUri?.length) return;
      if (!isValidLocation(userLocation)) return;

      startedRef.current = true;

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
  }, [params, uid, imagesUri, imagesBase64, userLocation, dispatch, myRunId]);

  useEffect(() => {
    if (navigatedRef.current) return;

    if (status === "succeeded" && lastHealthScan?.runId === myRunId) {
      // ✅ read from summary + full response safely
      const isPlantBinary =
        lastHealthScan.response?.result?.is_plant?.binary ?? null;
      const isPlantProb01 = lastHealthScan.isPlantProbability;

      const notPlant =
        isPlantBinary === false ||
        (typeof isPlantProb01 === "number" && isPlantProb01 < 0.1);

      navigatedRef.current = true;

      navigation.reset({
        index: 0,
        routes: [
          notPlant
            ? {
                name: "NotAPlantScreen",
                params: {
                  imagesUri,
                  confidence: isPlantProb01,
                },
              }
            : { name: "HealthAssessmentResultScreen" },
        ],
      });
    }
  }, [status, lastHealthScan, myRunId, navigation, imagesUri]);

  const errorMessage = useMemo(() => {
    if (status !== "failed") return null;
    const msg = typeof error === "string" ? error.trim() : "";
    return msg.length ? msg : "Something went wrong. Please try again.";
  }, [status, error]);

  // ✅ if you reached this screen without params, show a friendly fallback instead of crashing
  if (!params) {
    return (
      <View style={styles.container}>
        <View style={[styles.messageContainer, { marginTop: vs(40) }]}>
          <Text style={styles.title}>Missing scan data</Text>
          <Text style={styles.subtitle}>
            We couldn’t find the photos to analyze. Please try scanning again
            from the camera screen.
          </Text>

          <TouchableOpacity
            style={[styles.homeBtn, { marginTop: vs(18) }]}
            onPress={goHomeAndReset}
            activeOpacity={0.85}
          >
            <Ionicons name="home-outline" size={18} color="white" />
            <Text style={styles.homeBtnText}>Go back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const waitingForLocation = !isValidLocation(userLocation);
  const waitingForImages = !imagesUri?.length;

  return (
    <View style={styles.container}>
      <View style={styles.scrollerContainer}>
        <AutoImageScroller images={imagesUri ?? []} />
      </View>

      <View style={styles.messageContainer}>
        <Text style={styles.title}>Checking plant health...</Text>

        {waitingForImages ? (
          <Text style={styles.subtitle}>Preparing photos...</Text>
        ) : waitingForLocation ? (
          <Text style={styles.subtitle}>Getting your location...</Text>
        ) : status === "loading" ? (
          <>
            <ActivityIndicator size="large" color="white" />
            <Text style={styles.subtitle}>Analyzing your photos 🩺🌿</Text>
          </>
        ) : status === "failed" ? (
          <>
            <Text style={styles.errorText}>❌ {errorMessage}</Text>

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
            <ActivityIndicator size="small" color={AppColors.button} />
            <Text style={[styles.subtitle, { marginTop: vs(8) }]}>
              Preparing assessment...
            </Text>
          </>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Hold tight! We’re analyzing {imagesBase64?.length ?? 0}{" "}
          {(imagesBase64?.length ?? 0) === 1 ? "photo" : "photos"} 🌿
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
