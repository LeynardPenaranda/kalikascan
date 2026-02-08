import React, { FC, useEffect, useRef, useState } from "react";
import { View, TouchableOpacity, StyleSheet, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AppText from "../ui/AppText";

type DropdownProps = {
  header: string;
  description: string | React.ReactNode;
  defaultOpen?: boolean;
};

const Dropdown: FC<DropdownProps> = ({
  header,
  description,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [renderBody, setRenderBody] = useState(defaultOpen);

  const progress = useRef(new Animated.Value(defaultOpen ? 1 : 0)).current;

  useEffect(() => {
    if (open) setRenderBody(true);

    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 180,
      useNativeDriver: true, // ✅ smooth
    }).start(({ finished }) => {
      if (finished && !open) setRenderBody(false); // unmount after collapse
    });
  }, [open, progress]);

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  const animatedOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const animatedTranslateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-6, 0],
  });

  const content =
    typeof description === "string" ? (
      <AppText style={styles.descText}>{description}</AppText>
    ) : (
      description
    );

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setOpen((prev) => !prev)}
        style={styles.headerRow}
      >
        <AppText style={styles.headerText}>{header}</AppText>

        <Animated.View style={{ transform: [{ rotate }] }}>
          <Ionicons name="chevron-down" size={18} color="#2E7D32" />
        </Animated.View>
      </TouchableOpacity>

      {renderBody && (
        <Animated.View
          style={{
            opacity: animatedOpacity,
            transform: [{ translateY: animatedTranslateY }],
          }}
        >
          <View style={styles.body}>{content}</View>
          <View style={styles.divider} />
        </Animated.View>
      )}
    </View>
  );
};

export default Dropdown;

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#E5E5E5",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginVertical: 8,
    width: "95%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerText: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    color: "#222",
    flex: 1,
  },
  body: {
    marginTop: 10,
    paddingTop: 10,
  },
  divider: {
    marginTop: 10,
    height: 1,
    backgroundColor: "rgba(0,0,0,0.08)",
  },
  descText: {
    color: "#333",
    lineHeight: 20,
    textAlign: "justify",
  },
});
