import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

type Props = {
  role: "regular" | "expert" | null;
  size?: "xs" | "sm" | "md";
  style?: StyleProp<ViewStyle>;
};

export default function UserBadge({ role, size = "sm", style }: Props) {
  const isExpert = role === "expert";

  const sizes = {
    xs: { circle: 18, icon: 10 },
    sm: { circle: 22, icon: 12 },
    md: { circle: 28, icon: 16 },
  };

  const { circle, icon } = sizes[size];

  return (
    <View
      style={[
        styles.badge,
        {
          width: circle,
          height: circle,
          borderRadius: circle / 2,
          backgroundColor: isExpert ? "#0081dd" : "#E8F5E9",
          borderColor: isExpert ? "white" : "#C8E6C9",
          borderWidth: 2,
        },
        style,
      ]}
    >
      {isExpert ? (
        <Ionicons name="checkmark" size={icon + 2} color="white" />
      ) : (
        <MaterialCommunityIcons name="sprout" size={icon} color="#2E7D32" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
});
