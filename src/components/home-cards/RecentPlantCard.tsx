import React, { FC, useMemo } from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { PlantScanHome } from "../../types/home";
import { getConfidence } from "../../utils/homeHelper";

type Props = {
  scan: PlantScanHome;
  onPress: () => void;
  styles: any;
};

function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

function isNotPlantScan(scan: PlantScanHome): boolean {
  const raw = scan as any;

  const binary =
    raw?.isPlant?.binary ??
    raw?.response?.result?.is_plant?.binary ??
    raw?.result?.is_plant?.binary ??
    null;

  const prob =
    normalizeProbability(raw?.isPlant?.probability) ??
    normalizeProbability(raw?.response?.result?.is_plant?.probability) ??
    normalizeProbability(raw?.result?.is_plant?.probability) ??
    normalizeProbability(raw?.probability);

  return binary === false || (typeof prob === "number" && prob < 0.1);
}

const RecentPlantCard: FC<Props> = ({ scan, onPress, styles }) => {
  const raw = scan as any;
  const img = scan.imageUrls?.[0] || "";

  const notPlant = useMemo(() => isNotPlantScan(scan), [scan]);

  const name = notPlant
    ? "Not a Plant"
    : scan.topSuggestion?.name || "Unknown Plant";

  const probability = notPlant
    ? (normalizeProbability(raw?.isPlant?.probability) ??
      normalizeProbability(raw?.response?.result?.is_plant?.probability) ??
      normalizeProbability(raw?.result?.is_plant?.probability) ??
      normalizeProbability(raw?.probability))
    : (normalizeProbability(scan.topSuggestion?.probability) ??
      normalizeProbability(raw?.isPlant?.probability) ??
      normalizeProbability(raw?.response?.result?.is_plant?.probability) ??
      normalizeProbability(raw?.result?.is_plant?.probability) ??
      normalizeProbability(raw?.probability));

  const conf = getConfidence(probability);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.hCard,
        notPlant && {
          borderColor: "#FFCDD2",
          backgroundColor: "#FFF8F8",
        },
      ]}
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
              {
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: notPlant ? "#FFEBEE" : "#F2F2F2",
              },
            ]}
          >
            <Ionicons
              name={notPlant ? "alert-circle-outline" : "image-outline"}
              size={22}
              color={notPlant ? "#C62828" : "#999"}
            />
          </View>
        )}
      </View>

      <View style={styles.hCardInfo}>
        <Text
          numberOfLines={1}
          style={[
            styles.hCardTitle,
            notPlant
              ? {
                  fontStyle: "normal",
                  color: "#C62828",
                  fontFamily: "Poppins-Bold",
                }
              : { fontStyle: "italic" },
          ]}
        >
          {name}
        </Text>

        {conf ? (
          <View
            style={[
              styles.confBadge,
              {
                backgroundColor: conf.bg,
              },
            ]}
          >
            <Text style={[styles.confText, { color: conf.color }]}>
              {notPlant
                ? `Plant Confidence: ${Math.round(probability! * 100)}%`
                : `Confidence: ${conf.label}`}
            </Text>
          </View>
        ) : (
          <Text style={styles.hCardSub}>
            {notPlant
              ? "This scan does not appear to be a plant."
              : "Tap to view details"}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default RecentPlantCard;
