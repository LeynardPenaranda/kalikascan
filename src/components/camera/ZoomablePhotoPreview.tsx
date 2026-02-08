import React, { useState } from "react";
import { View, Image, Modal, TouchableOpacity, StyleSheet } from "react-native";
import ImageViewer from "react-native-image-zoom-viewer";
import { Ionicons } from "@expo/vector-icons";
import { s } from "react-native-size-matters";

interface Props {
  uri: string;
  onRemove: () => void;
}

const PREVIEW_SIZE = s(55);

export default function ZoomablePhotoPreview({ uri, onRemove }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      {/* OLD-STYLE PHOTO BOX */}
      <View style={styles.photoBox}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.touchable}
          onPress={() => setVisible(true)}
        >
          <Image source={{ uri }} style={styles.previewImage} />
        </TouchableOpacity>

        {/* OLD remove button style */}
        <TouchableOpacity style={styles.removeButton} onPress={onRemove}>
          <Ionicons name="close" size={16} color="white" />
        </TouchableOpacity>
      </View>

      {/* Zoom modal */}
      <Modal
        visible={visible}
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <ImageViewer
          imageUrls={[{ url: uri }]}
          enableSwipeDown
          onSwipeDown={() => setVisible(false)}
          renderIndicator={() => <View />}
          renderHeader={() => (
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setVisible(false)}
            >
              <Ionicons name="close" size={28} color="white" />
            </TouchableOpacity>
          )}
        />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  photoBox: {
    width: PREVIEW_SIZE,
    height: PREVIEW_SIZE,
    borderWidth: s(2),
    borderColor: "#569033",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },

  touchable: {
    width: "100%",
    height: "100%",
  },

  previewImage: {
    width: "100%",
    height: "100%",
    borderRadius: s(5),
  },

  removeButton: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },

  closeButton: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 10,
  },
});
