import React, { FC, useEffect, useMemo, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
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
import { Ionicons } from "@expo/vector-icons";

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

function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw; // supports 0..100 or 0..1
  return Math.max(0, Math.min(1, normalized));
}

const ScanningScreen: FC<Props> = ({
  imagesUri,
  imagesBase64,
  userLocation,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();

  const { uid } = useSelector((s: RootState) => s.userSlice);

  //  include activeRunId (important!)
  const { status, error, lastScan, activeRunId } = useSelector(
    (s: RootState) => s.scanImagesSlice,
  );

  // unique run id for THIS screen mount
  const myRunId = useRef<string>(
    `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  ).current;

  // prevent double-trigger if deps change (location/images arriving slightly later)
  const startedRef = useRef(false);

  // prevent double-navigation
  const navigatedRef = useRef(false);

  useEffect(() => {
    const start = async () => {
      if (startedRef.current) return;

      if (!uid) return;
      if (!imagesUri?.length) return;

      // Guard location to avoid undefined lat/lng getting saved to Firestore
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
  }, [uid, imagesUri, userLocation, dispatch, myRunId]);

  useEffect(() => {
    //  helpful debug (remove later)
    // console.log("SCAN STATE:", {
    //   status,
    //   myRunId,
    //   activeRunId,
    //   lastRunId: lastScan?.runId,
    //   hasLastScan: !!lastScan,
    // });

    if (navigatedRef.current) return;

    //  IMPORTANT: use activeRunId gate (more reliable than lastScan.runId)
    if (status === "succeeded" && activeRunId === myRunId && lastScan) {
      const summary = lastScan.summary;

      const binary = summary?.isPlant?.binary; // strongest signal
      const isPlantProb01 =
        normalizeProbability(summary?.isPlant?.probability) ??
        normalizeProbability(summary?.probability); // fallback

      //  Redirect rule: below 10% OR explicit binary false
      const notPlant =
        binary === false ||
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
                  confidence: isPlantProb01, // optional display 0..1
                },
              }
            : { name: "ResultScreen" },
        ],
      });
    }
  }, [status, activeRunId, myRunId, lastScan, navigation, imagesUri]);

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
            <Text style={styles.subtitle}>We're scanning your plants 🌿</Text>
          </>
        ) : status === "failed" ? (
          <>
            <Text style={styles.subtitle}>❌ {errorMessage}</Text>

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
