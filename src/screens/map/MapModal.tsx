import { FC, useEffect, useMemo, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  Animated,
  TouchableOpacity,
  Dimensions,
  TouchableWithoutFeedback,
  Image,
  ScrollView,
  Modal,
  Platform,
} from "react-native";
import ImageMapCarousel from "./ImageMapCarousel";
import type { MapScanDoc } from "../../api/fetch-firebase-docs/mapScans";
import { s, vs } from "react-native-size-matters";
import UserBadge from "../../components/ui/UserBadge";

interface Props {
  visible: boolean;
  onClose: () => void;
  selectedPost: MapScanDoc;
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
type UserRole = "regular" | "expert";

const MapModal: FC<Props> = ({ visible, onClose, selectedPost }) => {
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useEffect(() => {
    if (!visible) return;

    // reset so it always animates from bottom when opened
    slideAnim.setValue(SCREEN_HEIGHT);

    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [visible, slideAnim]);

  const handleClose = () => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 300,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  const toUserRole = (role: unknown): UserRole =>
    role === "expert" ? "expert" : "regular";

  const images = useMemo(
    () => selectedPost?.plant?.imageUrls ?? [],
    [selectedPost],
  );

  const mainName = useMemo(
    () => selectedPost?.plant?.scientificName ?? "Unknown",
    [selectedPost],
  );

  const isExpert =
    selectedPost?.userSnapshot?.role === "expert" ? "Expert" : "Adventurer";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[styles.container, { transform: [{ translateY: slideAnim }] }]}
        >
          <View style={styles.header}>
            {/* Modal Header */}
            <View style={styles.userRow}>
              <UserBadge
                role={toUserRole(selectedPost.userSnapshot?.role)}
                size="xs"
                style={styles.badge}
              />

              <Image
                source={
                  selectedPost?.userSnapshot?.photoURL
                    ? { uri: selectedPost.userSnapshot.photoURL }
                    : {
                        uri: "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png",
                      }
                }
                style={styles.avatar}
              />

              <View>
                <Text style={styles.subTitle}>
                  {selectedPost?.userSnapshot?.username ?? "Unknown"}
                </Text>
                <Text
                  style={[
                    styles.roleText,
                    { color: isExpert === "Expert" ? "#0081dd" : "#2E7D32" },
                  ]}
                >
                  {isExpert}
                </Text>
              </View>
            </View>

            <TouchableOpacity onPress={handleClose}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>

          {/* Content Section */}
          <View style={styles.content}>
            <View style={{ paddingHorizontal: s(10), paddingBottom: s(14) }}>
              <Text style={styles.label}>Caption</Text>
              <Text style={styles.bodyText}>
                {selectedPost?.caption?.trim() || "No caption"}
              </Text>
            </View>
            <ImageMapCarousel images={images} />

            {/* starting here */}
            <ScrollView
              style={styles.section}
              contentContainerStyle={styles.sectionContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.name}>{mainName}</Text>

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
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.3)",
  },

  container: {
    width: "100%",
    height: "90%",
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,

    // iOS shadow
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,

    // Android elevation
    elevation: 20,

    overflow: "hidden",
    // help ensure it sits above in weird cases
    zIndex: 9999,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e6e6e6",
  },

  userRow: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },

  badge: { position: "absolute", top: 0, zIndex: 1, left: s(38) },

  avatar: {
    width: s(50),
    height: vs(45),
    borderRadius: s(25),
    borderWidth: 1,
    borderColor: "#497B2C",
  },

  subTitle: { marginTop: 2, color: "#666", fontSize: 12 },
  roleText: { fontFamily: "Poppins-Bold", fontSize: 12 },
  closeText: { color: "red", fontWeight: "bold" },

  content: { flex: 1 },
  section: { flex: 1 },
  sectionContent: {
    paddingTop: s(14),
    paddingBottom: Platform.OS === "ios" ? s(40) : s(24),
    paddingHorizontal: s(20),
  },

  name: { fontSize: 18, fontWeight: "bold", marginBottom: 10 },
  label: { fontWeight: "bold", marginTop: 10, marginBottom: 4 },
  bodyText: { color: "#333", lineHeight: 18, textAlign: "justify" },
});

export default MapModal;
