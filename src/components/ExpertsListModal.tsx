import React, { FC, useMemo } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  Pressable,
  Platform,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { Ionicons } from "@expo/vector-icons";
import UserBadge from "./ui/UserBadge";

type UserRole = "regular" | "expert";

type Expert = {
  uid: string;
  photoURL?: string;
  displayName?: string;
  email?: string;
  role?: UserRole;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  experts: Expert[];
  title?: string;
};

const FALLBACK =
  "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png";

const ExpertsListModal: FC<Props> = ({
  visible,
  onClose,
  experts,
  title = "Experts",
}) => {
  const list = useMemo(() => experts ?? [], [experts]);

  const toUserRole = (role: unknown): UserRole =>
    role === "expert" ? "expert" : "regular";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />

      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>

          <TouchableOpacity onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={vs(22)} color="#111" />
          </TouchableOpacity>
        </View>

        {list.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No experts yet.</Text>
          </View>
        ) : (
          <FlatList
            data={list}
            keyExtractor={(item) => item.uid}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            decelerationRate="fast"
            bounces
            alwaysBounceVertical
            overScrollMode="always"
            contentContainerStyle={styles.listContent}
            ListFooterComponent={<View style={{ height: vs(50) }} />}
            renderItem={({ item }) => (
              <View style={styles.item}>
                <Image
                  source={{ uri: item.photoURL || FALLBACK }}
                  style={styles.avatar}
                />

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>
                      {item.displayName ?? "Unknown"}
                    </Text>

                    <UserBadge
                      role={toUserRole(item.role ?? "expert")}
                      size="xs"
                      style={styles.badge}
                    />
                  </View>

                  <Text style={styles.email}>{item.email ?? "No email"}</Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </Modal>
  );
};

export default ExpertsListModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "50%",
    backgroundColor: "white",
    borderTopLeftRadius: s(18),
    borderTopRightRadius: s(18),
    paddingHorizontal: s(14),
    paddingTop: vs(12),
    paddingBottom: vs(24),
    ...Platform.select({
      android: { elevation: 10 },
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: -3 },
      },
    }),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    marginBottom: vs(10),
  },
  title: {
    fontSize: vs(15),
    fontWeight: "700",
    color: "#111",
  },

  // ✅ paddingBottom 50 requested
  listContent: {
    paddingBottom: vs(50),
  },

  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(10),
    paddingVertical: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#f2f2f2",
  },
  avatar: {
    width: vs(38),
    height: vs(38),
    borderRadius: vs(19),
    backgroundColor: "#eee",
  },

  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(8),
    flexWrap: "wrap",
  },
  name: {
    fontSize: vs(13),
    fontWeight: "700",
    color: "#111",
  },
  badge: {
    marginTop: 0,
  },
  email: {
    fontSize: vs(11),
    color: "#666",
    marginTop: vs(2),
  },

  empty: {
    paddingVertical: vs(20),
    alignItems: "center",
  },
  emptyText: {
    color: "#666",
    fontSize: vs(12),
  },
});
