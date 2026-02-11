import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";

type Props = {
  role: "regular" | "expert" | null;
  size?: "xs" | "sm" | "md";
  style?: StyleProp<ViewStyle>;
};

export default function UserBadge({ role, size = "sm", style }: Props) {
  const isExpert = role === "expert";

  const sizes = {
    xs: { circle: 18, icon: 12 },
    sm: { circle: 22, icon: 16 },
    md: { circle: 28, icon: 20 },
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
        },

        isExpert && {
          backgroundColor: "#FFFFFF",
          borderColor: "#DDE3EA",
          borderWidth: 1.5,
          elevation: 2,
        },

        !isExpert && {
          backgroundColor: "#E8F5E9",
          borderColor: "#C8E6C9",
          borderWidth: 2,
        },

        style,
      ]}
    >
      {isExpert ? (
        <MaterialIcons name="verified" size={icon * 1.25} color="#1DA1F2" />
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
  },
});
