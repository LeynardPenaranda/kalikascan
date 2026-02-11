import React, { FC, useMemo } from "react";
import { View, Image, Text, StyleSheet, TouchableOpacity } from "react-native";
import { s, vs } from "react-native-size-matters";

type Expert = {
  uid: string;
  photoURL?: string;
  displayName?: string;
  email?: string;
};

type Props = {
  experts: Expert[];
  max?: number; // default 3
  size?: number;
  overlap?: number;
  onPress?: () => void;
  label?: string;
};

const FALLBACK =
  "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png";

const OverlappingAvatars: FC<Props> = ({
  experts,
  max = 3,
  size = vs(22), // 🔹 smaller avatars
  overlap = vs(8), // 🔹 tighter overlap for smaller size
  onPress,
  label = "View all experts",
}) => {
  const list = useMemo(() => experts ?? [], [experts]);
  const visible = list.slice(0, max);
  const remaining = Math.max(0, list.length - max);

  const step = size - overlap;
  const stackWidth = visible.length * step + size;

  return (
    <TouchableOpacity onPress={onPress} style={styles.row} hitSlop={10}>
      <Text style={styles.link}>{label}</Text>

      <View style={[styles.stack, { height: size, width: stackWidth }]}>
        {visible.map((e, idx) => (
          <Image
            key={e.uid}
            source={{ uri: e.photoURL || FALLBACK }}
            style={[
              styles.avatar,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                left: idx * step,
                zIndex: max - idx, // 🔥 FIRST avatar now on TOP
              },
            ]}
          />
        ))}

        {remaining > 0 && (
          <View
            style={[
              styles.moreCircle,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                left: visible.length * step,
                zIndex: 0,
              },
            ]}
          >
            <Text style={styles.moreText}>+{remaining}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default OverlappingAvatars;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: vs(10),
  },
  link: {
    color: "#1DA1F2",
    fontSize: vs(13),
    fontWeight: "600",
  },
  stack: {
    position: "relative",
  },
  avatar: {
    position: "absolute",
    borderWidth: 2,
    borderColor: "white",
    backgroundColor: "#eee",
  },
  moreCircle: {
    position: "absolute",
    backgroundColor: "#E0E0E0",
    borderWidth: 2,
    borderColor: "white",
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: {
    fontSize: vs(10),
    fontWeight: "700",
    color: "#333",
  },
});
