import React, { FC } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";

export type ActionItem = {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  color?: string;
  destructive?: boolean;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  title?: string;
  onClose: () => void;
  actions: ActionItem[];
};

const ActionMenuModal: FC<Props> = ({
  visible,
  title = "Options",
  onClose,
  actions,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Background press */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        {/* Card */}
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>

          {actions.map((item, index) => {
            const color = item.destructive ? "#F44336" : (item.color ?? "#333");

            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.item,
                  item.destructive && styles.destructiveItem,
                ]}
                activeOpacity={0.85}
                onPress={() => {
                  onClose();
                  setTimeout(item.onPress, 120); // prevents modal flicker
                }}
              >
                {item.icon && (
                  <Ionicons name={item.icon} size={18} color={color} />
                )}

                <Text style={[styles.label, { color }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </Pressable>
      </View>
    </Modal>
  );
};

export default ActionMenuModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    alignItems: "center",
    padding: s(16),
  },

  card: {
    width: "90%",
    maxWidth: 420,
    backgroundColor: "white",
    borderRadius: 16,
    padding: s(14),
    elevation: 8,
  },

  title: {
    fontFamily: "Poppins-Bold",
    fontSize: s(14),
    color: "#111",
    marginBottom: s(10),
  },

  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: vs(13),
    paddingHorizontal: s(12),
    borderRadius: 12,
    backgroundColor: "#f6f6f6",
    marginTop: s(8),
  },

  destructiveItem: {
    backgroundColor: "#F4433612",
  },

  label: {
    fontFamily: "Poppins-Bold",
    fontSize: s(13),
  },
});
