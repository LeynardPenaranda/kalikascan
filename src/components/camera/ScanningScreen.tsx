import React, { FC, useEffect, useRef } from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import AutoImageScroller from "./AutoImageScroller";
import { vs } from "react-native-size-matters";
import { useDispatch, useSelector } from "react-redux";
import {
  runPlantScan,
  resetScanState,
  resetScanPersisted,
} from "../../store/reducers/scanImagesSlice";
import type { RootState, AppDispatch } from "../../store/store";
import { useNavigation } from "@react-navigation/native";
import { AppColors } from "../../styles/colors";

type Location = { latitude: number; longitude: number };

interface Props {
  imagesUri: string[];
  imagesBase64: string[];
  userLocation: Location; // passed from previous screen/hook
}

const isValidLocation = (loc: any): loc is Location => {
  return (
    !!loc &&
    typeof loc.latitude === "number" &&
    Number.isFinite(loc.latitude) &&
    typeof loc.longitude === "number" &&
    Number.isFinite(loc.longitude)
  );
};

const ScanningScreen: FC<Props> = ({
  imagesUri,
  imagesBase64,
  userLocation,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();

  const { uid } = useSelector((s: RootState) => s.userSlice);
  const { status, error, lastScan } = useSelector(
    (s: RootState) => s.scanImagesSlice,
  );

  // unique run id for THIS screen mount
  const myRunId = useRef<string>(
    `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  ).current;

  // prevent double-trigger if deps change (location/images arriving slightly later)
  const startedRef = useRef(false);

  useEffect(() => {
    const start = async () => {
      if (startedRef.current) return;

      if (!uid) return;
      if (!imagesUri?.length) return;

      // ✅ Guard location to avoid undefined lat/lng getting saved to Firestore
      if (!isValidLocation(userLocation)) return;

      startedRef.current = true;

      dispatch(resetScanState());

      // unwrap so errors are caught here (optional)
      try {
        await dispatch(resetScanPersisted()).unwrap();
      } catch {
        // if reset fails, allow retry
        startedRef.current = false;
        return;
      }

      dispatch(
        runPlantScan({
          uid,
          imagesUri,
          location: userLocation, // safe now
          runId: myRunId,
        }),
      );
    };

    start();
    // ✅ include everything you use
  }, [uid, imagesUri, userLocation, dispatch, myRunId]);

  useEffect(() => {
    // only navigate if succeeded scan belongs to THIS run
    if (status === "succeeded" && lastScan?.runId === myRunId) {
      navigation.reset({
        index: 0,
        routes: [{ name: "ResultScreen" }],
      });
    }
  }, [status, lastScan?.runId, myRunId, navigation]);

  // nicer message while waiting for location/images
  const waitingForLocation = !isValidLocation(userLocation);
  const waitingForImages = !imagesUri?.length;

  return (
    <View style={styles.container}>
      <View style={styles.scrollerContainer}>
        <AutoImageScroller images={imagesUri ?? []} />
      </View>

      <View style={styles.messageContainer}>
        <Text style={styles.title}>Scanning your plants...</Text>

        {waitingForImages ? (
          <Text style={styles.subtitle}>Preparing photos...</Text>
        ) : waitingForLocation ? (
          <Text style={styles.subtitle}>Getting your location...</Text>
        ) : status === "loading" ? (
          <>
            <ActivityIndicator size="large" color="white" />
            <Text style={styles.subtitle}>We're scanning your photo 🌿</Text>
          </>
        ) : status === "failed" ? (
          <Text style={styles.subtitle}>❌ {error}</Text>
        ) : (
          <Text style={styles.subtitle}>Preparing scan...</Text>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Hold tight! We're analyzing {imagesBase64?.length ?? 0}{" "}
          {(imagesBase64?.length ?? 0) === 1 ? "photo" : "photos"} 🌿
        </Text>
        <Text style={styles.footerSubText}>This may take a few seconds...</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#72ac51",
    paddingHorizontal: 16,
  },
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
    fontFamily: "Poppins-Regular",
  },
  footerText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    fontFamily: "Poppins-SemiBold",
  },
});

export default ScanningScreen;
