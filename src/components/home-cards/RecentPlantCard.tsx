import React, { FC } from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { PlantScanHome } from "../../types/home";
import { getConfidence } from "../../utils/homeHelper";

type Props = {
  scan: PlantScanHome;
  onPress: () => void;
  styles: any;
};

const RecentPlantCard: FC<Props> = ({ scan, onPress, styles }) => {
  const img = scan.imageUrls?.[0] || "";
  const name = scan.topSuggestion?.name || "Unknown Plant";
  const p =
    typeof scan.topSuggestion?.probability === "number"
      ? scan.topSuggestion.probability
      : null;

  const conf = getConfidence(p);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.hCard}
    >
      <View style={styles.hCardImageWrap}>
        {img ? (
          <Image
            source={{ uri: img }}
            style={styles.hCardImage}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.hCardImage,
              { alignItems: "center", justifyContent: "center" },
            ]}
          >
            <Ionicons name="image-outline" size={22} color="#999" />
          </View>
        )}
      </View>

      <View style={styles.hCardInfo}>
        <Text
          numberOfLines={1}
          style={[styles.hCardTitle, { fontStyle: "italic" }]}
        >
          {name}
        </Text>

        {conf ? (
          <View style={[styles.confBadge, { backgroundColor: conf.bg }]}>
            <Text style={[styles.confText, { color: conf.color }]}>
              Confidence: {conf.label}
            </Text>
          </View>
        ) : (
          <Text style={styles.hCardSub}>Tap to view details</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default RecentPlantCard;
