import React, { FC } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  visible: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

const ConfirmDeleteModal: FC<Props> = ({
  visible,
  title = "Delete post?",
  message,
  confirmText = "Delete",
  cancelText = "Cancel",
  loading = false,
  onCancel,
  onConfirm,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        style={styles.overlay}
        onPress={loading ? undefined : onCancel}
      >
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="trash" size={20} color="#F44336" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
            </View>

            <TouchableOpacity onPress={onCancel} disabled={loading}>
              <Ionicons name="close" size={22} color="#333" />
            </TouchableOpacity>
          </View>

          <Text style={styles.message}>{message}</Text>

          <View style={styles.row}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onCancel}
              disabled={loading}
              activeOpacity={0.85}
            >
              <Text style={styles.cancelText}>{cancelText}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmBtn, loading && { opacity: 0.7 }]}
              onPress={onConfirm}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <ActivityIndicator color="white" />
                  <Text style={styles.confirmText}>Deleting...</Text>
                </View>
              ) : (
                <Text style={styles.confirmText}>{confirmText}</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export default ConfirmDeleteModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: s(16),
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: s(14),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: s(10),
  },
  iconCircle: {
    width: s(36),
    height: s(36),
    borderRadius: 999,
    backgroundColor: "#F4433615",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: s(16),
    color: "#111",
  },
  message: {
    fontFamily: "Poppins-Regular",
    fontSize: s(13),
    color: "#444",
    marginBottom: s(14),
    lineHeight: s(18),
  },
  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  cancelBtn: {
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 12,
    backgroundColor: "#f2f2f2",
  },
  cancelText: {
    fontFamily: "Poppins-Bold",
    color: "#333",
  },
  confirmBtn: {
    paddingVertical: vs(10),
    paddingHorizontal: s(14),
    borderRadius: 12,
    backgroundColor: "#F44336",
    minWidth: s(110),
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: {
    color: "white",
    fontFamily: "Poppins-Bold",
  },
});
