import { FC, useEffect } from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import AutoImageScroller from "./AutoScrollingPlantList";
import { vs } from "react-native-size-matters";
import { useDispatch, useSelector } from "react-redux";
import {
  runPlantScan,
  resetScanState,
  resetScanPersisted,
} from "../../store/reducers/scanImagesSlice";
import type { RootState, AppDispatch } from "../../store/store";
import { useNavigation } from "@react-navigation/native";

interface Props {
  imagesUri: string[];
  imagesBase64: string[]; // not used anymore for API
  userLocation: { latitude: number; longitude: number };
}

const ScanningScreen: FC<Props> = ({
  imagesUri,
  imagesBase64,
  userLocation,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<any>();

  const { uid } = useSelector((s: RootState) => s.userSlice);
  const { status, error } = useSelector((s: RootState) => s.scanImagesSlice);

  // 🔵 Start scan (fresh every time you enter this screen)
  useEffect(() => {
    const start = async () => {
      if (!uid) return;
      if (!imagesUri?.length) return;

      // ✅ reset redux + persisted scan slice so it won't auto-navigate
      dispatch(resetScanState());
      await dispatch(resetScanPersisted()).unwrap();

      // ✅ start new scan
      dispatch(
        runPlantScan({
          uid,
          imagesUri,
          location: userLocation,
        }),
      );
    };

    start();
  }, [uid]);

  // 🟢 Navigate when finished
  useEffect(() => {
    if (status === "succeeded") {
      navigation.reset({
        index: 0,
        routes: [{ name: "ResultScreen" }],
      });
    }
  }, [status]);

  return (
    <View style={styles.container}>
      <View style={styles.scrollerContainer}>
        <AutoImageScroller images={imagesUri} />
      </View>

      <View style={styles.messageContainer}>
        <Text style={styles.title}>Scanning your plants...</Text>

        {status === "loading" ? (
          <>
            <ActivityIndicator size="large" color="white" />
            <Text style={styles.subtitle}>
              Uploading photos + analyzing… 🌿
            </Text>
          </>
        ) : status === "failed" ? (
          <Text style={styles.subtitle}>❌ {error}</Text>
        ) : (
          <Text style={styles.subtitle}>Preparing scan...</Text>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Hold tight! We're analyzing {imagesBase64.length}{" "}
          {imagesBase64.length === 1 ? "photo" : "photos"} 🌿
        </Text>
        <Text style={styles.footerSubText}>This may take a few seconds...</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#569033", paddingHorizontal: 16 },
  scrollerContainer: { flex: 1, marginBottom: vs(20) },
  messageContainer: { alignItems: "center", marginBottom: vs(20) },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "white",
    marginBottom: vs(8),
  },
  subtitle: {
    fontSize: 16,
    color: "white",
    textAlign: "center",
    lineHeight: 22,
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

export default ScanningScreen;
