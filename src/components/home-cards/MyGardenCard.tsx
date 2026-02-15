import React, { FC } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { AppColors } from "../../styles/colors";

type Props = {
  discoveredCount: number;
  onPressCollection: () => void;
  styles: any;
};

const MyGardenCard: FC<Props> = ({
  discoveredCount,
  onPressCollection,
  styles,
}) => {
  return (
    <View style={[styles.fullCard, { marginBottom: 24 }]}>
      <View style={styles.cardHeaderRow}>
        <Text style={styles.cardTitle}>My KalikaScan 🌱</Text>
        <Ionicons name="flower-outline" size={18} color="#2E7D32" />
      </View>

      <Text style={styles.cardSubtitle}>
        You discovered <Text style={styles.bold}>{discoveredCount}</Text> plants
      </Text>

      <Pressable style={styles.secondaryBtn} onPress={onPressCollection}>
        <Text style={styles.secondaryBtnText}>View Collection</Text>
        <MaterialCommunityIcons
          name="sprout"
          size={16}
          color={AppColors.button}
        />
      </Pressable>
    </View>
  );
};

export default MyGardenCard;
