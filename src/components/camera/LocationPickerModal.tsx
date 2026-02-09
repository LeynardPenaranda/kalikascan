import React, { useEffect, useMemo, useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, { Marker, MapPressEvent, Region } from "react-native-maps";
import { s, vs } from "react-native-size-matters";

type LatLng = { latitude: number; longitude: number };

type Props = {
  visible: boolean;
  initialRegion: Region;
  onConfirm: (coords: LatLng) => void;
  onClose?: () => void; // optional (nice to have)
};

export default function LocationPickerModal({
  visible,
  initialRegion,
  onConfirm,
  onClose,
}: Props) {
  const [picked, setPicked] = useState<LatLng | null>(null);

  // ✅ CONTROLLED REGION (this will update when props change)
  const [region, setRegion] = useState<Region>(initialRegion);

  // ✅ whenever modal opens (or initialRegion changes), reset region + marker
  useEffect(() => {
    if (!visible) return;

    setRegion(initialRegion);

    // optional: set default picked marker to center so user can just confirm
    setPicked({
      latitude: initialRegion.latitude,
      longitude: initialRegion.longitude,
    });
  }, [visible, initialRegion]);

  const handlePress = (e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;

    setPicked({ latitude, longitude });

    // ✅ keep map centered where the user tapped
    setRegion((prev) => ({
      ...prev,
      latitude,
      longitude,
    }));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Pin where this photo was taken</Text>
          <Text style={styles.subtitle}>
            Tap on the map to drop a marker, then Confirm.
          </Text>

          <View style={styles.mapWrap}>
            <MapView
              style={StyleSheet.absoluteFill}
              region={region} // ✅ controlled
              onRegionChangeComplete={setRegion}
              onPress={handlePress}
              // ✅ Force remount if you want to be extra sure (optional)
              key={`${visible}-${initialRegion.latitude}-${initialRegion.longitude}`}
            >
              {picked && <Marker coordinate={picked} />}
            </MapView>
          </View>

          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.btn, !picked && styles.btnDisabled]}
              disabled={!picked}
              onPress={() => picked && onConfirm(picked)}
            >
              <Text style={styles.btnText}>Confirm</Text>
            </TouchableOpacity>

            {onClose && (
              <TouchableOpacity
                style={[styles.btn, styles.btnGhost]}
                onPress={onClose}
              >
                <Text style={styles.btnGhostText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#00000077",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "white",
    borderTopLeftRadius: s(18),
    borderTopRightRadius: s(18),
    padding: s(14),
    gap: vs(8),
    height: vs(500),
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: s(15),
  },
  subtitle: {
    fontFamily: "Poppins-Regular",
    fontSize: s(12),
    opacity: 0.7,
  },
  mapWrap: {
    height: vs(260),
    borderRadius: s(14),
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e7e7e7",
  },
  row: {
    flexDirection: "row",
    gap: s(10),
    justifyContent: "flex-end",
    paddingTop: vs(6),
  },
  btn: {
    paddingVertical: vs(10),
    paddingHorizontal: s(16),
    borderRadius: s(14),
    backgroundColor: "#569033",
  },
  btnDisabled: { opacity: 0.45 },
  btnGhost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#d7d7d7",
  },
  btnText: {
    color: "white",
    fontFamily: "Poppins-Bold",
  },
  btnGhostText: {
    color: "#111",
    fontFamily: "Poppins-Bold",
  },
});
