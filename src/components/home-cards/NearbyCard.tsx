import React, { FC } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../../styles/colors";
import type { NearbyDiscovery } from "../../types/home";

type Props = {
  items: NearbyDiscovery[];
  loading: boolean;
  onPressMap: () => void;
  styles: any;
};

const NearbyCard: FC<Props> = ({ items, loading, onPressMap, styles }) => {
  return (
    <View style={styles.fullCard}>
      <View style={styles.cardHeaderRow}>
        <Text style={styles.cardTitle}>Nearby Discoveries 📍</Text>
        <Ionicons name="location-outline" size={18} color="#2E7D32" />
      </View>

      {loading ? (
        <View style={{ paddingVertical: 8, alignItems: "center" }}>
          <ActivityIndicator size="small" color={AppColors.button} />
          <Text
            style={{
              marginTop: 6,
              color: "#666",
              fontFamily: "Poppins-Regular",
            }}
          >
            Finding nearby posts...
          </Text>
        </View>
      ) : items.length === 0 ? (
        <Text style={styles.cardSubtitle}>
          No nearby posts yet. Be the first to post a plant 🌿
        </Text>
      ) : (
        items.map((x) => (
          <View key={x.id} style={styles.discoveryRow}>
            <Text style={styles.discoveryDot}>•</Text>
            <Text style={styles.discoveryText} numberOfLines={1}>
              {x.name}
              {x.distanceText ? ` — ${x.distanceText} away` : ""}
            </Text>
          </View>
        ))
      )}

      <Pressable style={styles.secondaryBtn} onPress={onPressMap}>
        <Text style={styles.secondaryBtnText}>Open Map</Text>
        <Ionicons name="map" size={16} color={AppColors.button} />
      </Pressable>
    </View>
  );
};

export default NearbyCard;
