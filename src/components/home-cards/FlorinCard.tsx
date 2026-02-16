import React, { FC } from "react";
import { View, Text, Image, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../../styles/colors";

const FLORIN_IMAGE = require("../../assets/ai/Florin.png");

type Props = {
  onPressChat: () => void;
  styles: any;
};

const FlorinCard: FC<Props> = ({ onPressChat, styles }) => {
  return (
    <View style={[styles.fullCard, { marginTop: 16 }]}>
      <View style={styles.florinTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Ask Florin 🌿</Text>
          <Text style={styles.cardSubtitle}>
            “Is this plant safe for pets?”
          </Text>
        </View>

        <Image source={FLORIN_IMAGE} style={styles.florinImg} />
      </View>

      <Pressable style={styles.primaryBtn} onPress={onPressChat}>
        <Text style={styles.primaryBtnText}>Ask Florin Now</Text>
        <Ionicons
          name="chatbubble-ellipses"
          size={16}
          color={AppColors.button}
        />
      </Pressable>
    </View>
  );
};

export default FlorinCard;
