import React from "react";
import {
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { s, vs } from "react-native-size-matters";

type Props = {
  visible: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  onCancel: () => void;
  onConfirm?: () => void;
  openSettings?: boolean;
};

export default function ActionAlert({
  visible,
  title,
  description,
  confirmText = "OK",
  cancelText = "Cancel",
  onCancel,
  onConfirm,
  openSettings,
}: Props) {
  const handleConfirm = async () => {
    if (openSettings) {
      await Linking.openSettings();
    }
    onConfirm?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.desc}>{description}</Text>

          <View style={styles.row}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelText}>{cancelText}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm}>
              <Text style={styles.confirmText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "#00000066",
    justifyContent: "center",
    alignItems: "center",
    padding: s(20),
  },
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: s(18),
    padding: s(18),
    gap: vs(10),
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: s(16),
    textAlign: "center",
  },
  desc: {
    fontFamily: "Poppins-Regular",
    fontSize: s(13),
    opacity: 0.75,
    textAlign: "justify",
    lineHeight: s(18),
    paddingHorizontal: s(4),
  },
  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: s(10),
    marginTop: vs(8),
  },
  cancelBtn: {
    paddingVertical: vs(8),
    paddingHorizontal: s(14),
  },
  cancelText: {
    fontFamily: "Poppins-Bold",
    color: "#666",
  },
  confirmBtn: {
    backgroundColor: "#569033",
    paddingVertical: vs(8),
    paddingHorizontal: s(16),
    borderRadius: s(12),
  },
  confirmText: {
    color: "white",
    fontFamily: "Poppins-Bold",
  },
});
