import React, { useMemo, useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, { Marker, MapPressEvent, Region } from "react-native-maps";
import { s, vs } from "react-native-size-matters";

type LatLng = { latitude: number; longitude: number };

type Props = {
  visible: boolean;
  initialRegion: Region;
  onCancel: () => void;
  onConfirm: (coords: LatLng) => void;
};

export default function LocationPickerModal({
  visible,
  initialRegion,
  onCancel,
  onConfirm,
}: Props) {
  const [picked, setPicked] = useState<LatLng | null>(null);

  const region = useMemo(() => initialRegion, [initialRegion]);

  const handlePress = (e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setPicked({ latitude, longitude });
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Pin where this photo was taken</Text>
          <Text style={styles.subtitle}>
            Tap on the map to drop a marker, then Confirm.
          </Text>

          <View style={styles.mapWrap}>
            <MapView
              style={StyleSheet.absoluteFill}
              initialRegion={region}
              onPress={handlePress}
            >
              {picked && <Marker coordinate={picked} />}
            </MapView>
          </View>

          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.btn, styles.btnGhost]}
              onPress={onCancel}
            >
              <Text style={[styles.btnText, styles.btnGhostText]}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, !picked && styles.btnDisabled]}
              disabled={!picked}
              onPress={() => picked && onConfirm(picked)}
            >
              <Text style={styles.btnText}>Confirm</Text>
            </TouchableOpacity>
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
