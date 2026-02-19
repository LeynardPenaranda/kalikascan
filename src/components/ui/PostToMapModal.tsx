import React, { FC, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

import { AppColors } from "../../styles/colors";
import ImageMapCarousel from "../../screens/map/ImageMapCarousel";

type Props = {
  visible: boolean;
  onClose: () => void;

  images: string[];

  lowConfidenceMessage?: string | null;
  isWarningOpen: boolean;
  onToggleWarning: () => void;

  posting: boolean;
  hasPosted: boolean;

  caption: string;
  onChangeCaption: (v: string) => void;

  detailedAddress: string;
  onChangeDetailedAddress: (v: string) => void;

  onConfirmPost: () => void;
};

const MAX_CAPTION = 180;

const PostToMapModal: FC<Props> = ({
  visible,
  onClose,
  images,
  lowConfidenceMessage,
  isWarningOpen,
  onToggleWarning,
  posting,
  hasPosted,
  caption,
  onChangeCaption,
  detailedAddress,
  onChangeDetailedAddress,
  onConfirmPost,
}) => {
  const [kbHeight, setKbHeight] = useState(0);
  const [kbVisible, setKbVisible] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      setKbVisible(true);
      setKbHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      setKbVisible(false);
      setKbHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const addressError = useMemo(() => {
    const trimmed = detailedAddress.trim();
    if (!trimmed) return "Detailed address is required.";
    if (trimmed.length < 10) return "Please provide a more detailed address.";
    return null;
  }, [detailedAddress]);

  const canPost = !posting && !hasPosted && !addressError;

  const safeClose = () => {
    if (posting) return;
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={safeClose}
    >
      <Pressable style={styles.overlay} onPress={Keyboard.dismiss}>
        <View
          style={[
            styles.wrap,
            kbVisible
              ? { justifyContent: "flex-end", paddingBottom: kbHeight }
              : { justifyContent: "center", paddingBottom: 0 },
          ]}
        >
          <Pressable style={styles.card} onPress={() => {}}>
            {/* header */}
            <View style={styles.header}>
              <Text style={styles.title}>Post to Map</Text>

              {lowConfidenceMessage && (
                <TouchableOpacity
                  style={styles.infoBtn}
                  onPress={onToggleWarning}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="information-circle-outline"
                    size={20}
                    color="#C62828"
                  />
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={safeClose} disabled={posting}>
                <Ionicons name="close" size={22} color="#333" />
              </TouchableOpacity>
            </View>

            {/* images */}
            <View style={{ width: "100%", marginBottom: s(10) }}>
              <ImageMapCarousel images={images} />
            </View>

            {/* low confidence popup */}
            {lowConfidenceMessage && isWarningOpen && (
              <View style={styles.lowConfidenceBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color="#C62828"
                />
                <Text style={styles.lowConfidenceText}>
                  {lowConfidenceMessage}
                </Text>
              </View>
            )}

            <Text style={styles.helperText}>
              Please provide the detailed address where the plant/tree was
              captured so experts can verify and map it accurately.
            </Text>

            {/* Detailed Address (required) */}
            <Text style={styles.label}>Detailed Address (required)</Text>
            <TextInput
              value={detailedAddress}
              onChangeText={onChangeDetailedAddress}
              placeholder="e.g., Brgy. Maulong, Purok 2, near Military Camp, Catbalogan City, Samar"
              style={[styles.input, styles.addressInput]}
              editable={!posting}
              multiline
              textAlignVertical="top"
              numberOfLines={2}
            />

            {addressError ? (
              <Text style={styles.errorText}>{addressError}</Text>
            ) : null}

            {/* Caption */}
            <Text style={styles.label}>Caption (optional)</Text>

            <ScrollView
              style={styles.captionScrollBox}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <TextInput
                value={caption}
                onChangeText={onChangeCaption}
                placeholder="Write something about this scan..."
                style={styles.captionInput}
                multiline
                editable={!posting}
                maxLength={MAX_CAPTION}
                textAlignVertical="top"
                numberOfLines={4}
              />
            </ScrollView>

            <Text style={styles.counter}>
              {caption.length}/{MAX_CAPTION}
            </Text>

            {/* actions */}
            <View style={styles.row}>
              <TouchableOpacity
                style={styles.ghost}
                onPress={safeClose}
                disabled={posting}
              >
                <Text style={styles.ghostText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.primary,
                  (!canPost || posting || hasPosted) && { opacity: 0.7 },
                ]}
                onPress={onConfirmPost}
                disabled={!canPost || posting || hasPosted}
              >
                {posting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.primaryText}>
                    {hasPosted ? "Posted" : "Post"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
};

export default PostToMapModal;

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  wrap: { flex: 1, padding: s(16) },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: s(14),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: s(8),
  },
  title: { fontFamily: "Poppins-Bold", fontSize: s(16) },
  infoBtn: {
    position: "absolute",
    right: s(40),
    top: s(2),
    padding: s(4),
  },

  helperText: {
    textAlign: "center",
    fontFamily: "Poppins-Medium",
    color: AppColors.button,
    marginBottom: s(10),
  },

  label: { fontFamily: "Poppins-Bold", marginBottom: s(6) },

  input: {
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    paddingHorizontal: s(10),
    paddingVertical: vs(10),
    backgroundColor: "#fafafa",
    marginBottom: s(10),
  },

  addressInput: {
    minHeight: vs(40),
  },

  errorText: {
    marginTop: -s(6),
    marginBottom: s(10),
    color: "#C62828",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
  },

  lowConfidenceBox: {
    marginBottom: s(10),
    backgroundColor: "#FFEBEE",
    borderWidth: 1,
    borderColor: "#FFCDD2",
    borderRadius: 12,
    paddingVertical: vs(10),
    paddingHorizontal: s(10),
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  lowConfidenceText: {
    flex: 1,
    color: "#C62828",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
    lineHeight: 16,
  },

  captionScrollBox: {
    maxHeight: vs(170),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    backgroundColor: "#fafafa",
  },
  captionInput: {
    minHeight: vs(90),
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 12,
    padding: s(10),
    backgroundColor: "#fafafa",
    textAlignVertical: "top",
    lineHeight: 18,
  },
  counter: {
    marginTop: s(6),
    textAlign: "right",
    color: "#666",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
  },

  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: s(12),
  },
  ghost: {
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 12,
    backgroundColor: "#f2f2f2",
  },
  ghostText: { fontFamily: "Poppins-Bold", color: "#333" },
  primary: {
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 12,
    backgroundColor: "#2E7D32",
    minWidth: s(90),
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: "white", fontFamily: "Poppins-Bold" },
});
