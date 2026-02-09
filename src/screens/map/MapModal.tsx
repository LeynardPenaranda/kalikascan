import { FC, useEffect, useMemo, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  Animated,
  TouchableOpacity,
  Dimensions,
  TouchableWithoutFeedback,
} from "react-native";
import { PlantData } from "../../utils/plantsData";
import ImageMapCarousel from "./ImageMapCarousel";
import type { MapScanDoc } from "../../api/fetch-firebase-docs/mapScans";

interface Props {
  onClose: () => void;
  selectedPlant?: PlantData | null;
  selectedPost?: MapScanDoc | null; // ✅ NEW
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const MapModal: FC<Props> = ({ onClose, selectedPlant, selectedPost }) => {
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleClose = () => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 300,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  // ✅ Decide what to display
  const mode = selectedPost ? "post" : "local";

  const title = useMemo(() => {
    if (mode === "post") return "Map Post";
    return "Plant Details";
  }, [mode]);

  const images = useMemo(() => {
    if (mode === "post") return selectedPost?.plant?.imageUrls ?? [];
    return selectedPlant?.images ?? [];
  }, [mode, selectedPost, selectedPlant]);

  const mainName = useMemo(() => {
    if (mode === "post")
      return selectedPost?.plant?.scientificName ?? "Unknown";
    // if your PlantData has name/scientificName, adjust here:
    return (selectedPlant as any)?.name ?? "Unknown";
  }, [mode, selectedPost, selectedPlant]);

  const subtitle = useMemo(() => {
    if (mode === "post") {
      const u = selectedPost?.userSnapshot?.username ?? "Unknown";
      return `Posted by ${u}`;
    }
    return "From local dataset";
  }, [mode, selectedPost]);

  return (
    <View style={styles.overlay}>
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <Animated.View
        style={[styles.container, { transform: [{ translateY: slideAnim }] }]}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subTitle}>{subtitle}</Text>
          </View>

          <TouchableOpacity onPress={handleClose}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <ImageMapCarousel images={images} />

          <View style={styles.section}>
            <Text style={styles.name}>{mainName}</Text>

            {mode === "post" ? (
              <>
                <Text style={styles.label}>Caption</Text>
                <Text style={styles.bodyText}>
                  {selectedPost?.caption?.trim() || "No caption"}
                </Text>

                <Text style={styles.label}>Common Names</Text>
                <Text style={styles.bodyText}>
                  {(selectedPost?.plant?.commonNames ?? []).length > 0
                    ? (selectedPost?.plant?.commonNames ?? []).join(", ")
                    : "N/A"}
                </Text>

                <Text style={styles.label}>Description</Text>
                <Text style={styles.bodyText}>
                  {selectedPost?.plant?.description?.trim() || "N/A"}
                </Text>
              </>
            ) : (
              <>
                {/* ✅ Local dataset (adjust fields to your PlantData) */}
                <Text style={styles.label}>Info</Text>
                <Text style={styles.bodyText}>
                  {((selectedPlant as any)?.description ?? "N/A").toString()}
                </Text>
              </>
            )}
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  container: {
    width: "100%",
    height: "80%",
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e6e6e6",
  },
  title: { fontSize: 18, fontWeight: "bold" },
  subTitle: { marginTop: 2, color: "#666", fontSize: 12 },
  closeText: { color: "red", fontWeight: "bold" },

  content: { flex: 1 },
  section: { padding: 14 },

  name: { fontSize: 18, fontWeight: "bold", marginBottom: 10 },

  label: { fontWeight: "bold", marginTop: 10, marginBottom: 4 },
  bodyText: { color: "#333", lineHeight: 18 },
});

export default MapModal;
