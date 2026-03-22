import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Alert } from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as MediaLibrary from "expo-media-library";
import { s, vs } from "react-native-size-matters";
import Entypo from "@expo/vector-icons/Entypo";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { AppColors } from "../../styles/colors";
import ZoomablePhotoPreview from "../camera/ZoomablePhotoPreview";
import AppheaderText from "../ui/AppheaderText";
import useLocation from "../../hooks/useLocation";
import PermissionFallback from "../PermissionFallback";
import LocationPickerModal from "../camera/LocationPickerModal";
import ActionAlert from "../ui/ActionAlert";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";

import { useNavigation } from "@react-navigation/native";
import type { NavigationProp } from "@react-navigation/native";
import type { AuthStackParamList } from "../../types/navigation";

interface CameraProps {
  setIsCameraOpen: React.Dispatch<React.SetStateAction<boolean>>;
}
type LatLng = { latitude: number; longitude: number };

export default function HealthAssessmentCamera({
  setIsCameraOpen,
}: CameraProps) {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();

  const { latitude, longitude, servicesDisabled, permissionDenied, isLoading } =
    useLocation();

  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [photos, setPhotos] = useState<any[]>([]);
  const [tourchOn, setTourchOn] = useState(false);
  const cameraRef = useRef<CameraView | null>(null);

  const [pickedLocation, setPickedLocation] = useState<LatLng | null>(null);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [showLocationAlert, setShowLocationAlert] = useState(false);
  const [isOpeningMap, setIsOpeningMap] = useState(false);
  const [openingImage, setOpeningImage] = useState(false);
  const [requiresPickedLocation, setRequiresPickedLocation] = useState(false);

  const [mediaPerm, setMediaPerm] =
    useState<MediaLibrary.PermissionResponse | null>(null);

  const [zoom, setZoom] = useState(0);
  const zoomStart = useRef(0);

  const autoSaveToGallery = useSelector(
    (state: RootState) => state.settingsSlice.autoSaveToGallery,
  );

  useEffect(() => {
    if (isLocationModalOpen) setIsOpeningMap(false);
  }, [isLocationModalOpen]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      if (!autoSaveToGallery) {
        if (mounted) setMediaPerm(null);
        return;
      }

      const current = await MediaLibrary.getPermissionsAsync();
      if (mounted) setMediaPerm(current);

      if (current.status !== "granted") {
        const asked = await MediaLibrary.requestPermissionsAsync();
        if (mounted) setMediaPerm(asked);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [autoSaveToGallery]);

  const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, v));

  const pinchGesture = Gesture.Pinch()
    .runOnJS(true)
    .onBegin(() => {
      zoomStart.current = zoom;
    })
    .onUpdate((e) => {
      const next = clamp(zoomStart.current + (e.scale - 1) * 0.35, 0, 1);
      setZoom(next);
    });

  if (!permission) return <View />;

  if (!permission.granted) {
    return (
      <PermissionFallback
        title="Camera access needed"
        message="Please allow camera permission so you can scan plant health."
        buttonText="Grant permission"
        iconName="camera"
        onRetry={requestPermission}
      />
    );
  }

  function toggleCameraFacing() {
    setFacing((current) => (current === "back" ? "front" : "back"));
  }

  const toggleEnableTourch = () => {
    setTourchOn(!tourchOn);
  };

  const handleTakePhoto = async () => {
    if (cameraRef.current && photos.length < 3) {
      const options = { quality: 0.5, base64: true, exif: false };
      const newPhoto = await cameraRef.current.takePictureAsync(options);

      if (autoSaveToGallery) {
        if (mediaPerm?.status === "granted") {
          const asset = await MediaLibrary.createAssetAsync(newPhoto.uri);
          const albumName = "KalikaScan";
          const album = await MediaLibrary.getAlbumAsync(albumName);

          if (!album)
            await MediaLibrary.createAlbumAsync(albumName, asset, false);
          else await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
        } else {
          Alert.alert(
            "Can’t save to gallery",
            "Please allow Photos permission in Settings to enable auto-save.",
          );
        }
      }

      setPhotos((prev) => [
        ...prev,
        { uri: newPhoto.uri, base64: newPhoto.base64 },
      ]);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const getFinalLocation = () => {
    if (requiresPickedLocation) return pickedLocation;
    if (pickedLocation) return pickedLocation;
    if (latitude && longitude) return { latitude, longitude };
    return null;
  };

  const showOpeningMapMessage = () => {
    setIsOpeningMap(true);
    setTimeout(() => setIsOpeningMap(false), 2000);
  };

  const pickFromGallery = async () => {
    if (openingImage) return;
    setOpeningImage(true);

    try {
      if (isLoading) {
        Alert.alert("Getting location…", "Try again in a moment.");
        return;
      }

      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Gallery access is needed.");
        return;
      }

      const remainingSlots = 3 - photos.length;
      if (remainingSlots <= 0) {
        Alert.alert("Limit reached", "You can only select up to 3 images.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.4,
        base64: true,
      });

      if (result.canceled) return;

      const validAssets = result.assets.filter((a) => a.base64);
      const newPhotos = validAssets.map((a) => ({
        uri: a.uri,
        base64: a.base64!,
      }));

      setPhotos((prev) => [...prev, ...newPhotos].slice(0, 3));

      setRequiresPickedLocation(true);
      setPickedLocation(null);

      if (servicesDisabled || permissionDenied) {
        setShowLocationAlert(true);
        return;
      }

      showOpeningMapMessage();
      setTimeout(() => setIsLocationModalOpen(true), 150);
    } catch (e) {
      console.log("pickFromGallery error:", e);
      Alert.alert("Error", "Something went wrong while opening your gallery.");
    } finally {
      setOpeningImage(false);
    }
  };

  const pressScan = () => {
    if (requiresPickedLocation && !pickedLocation) {
      setIsLocationModalOpen(true);
      Alert.alert(
        "Pick a location",
        "Please tap the map and confirm a location before scanning.",
      );
      return;
    }

    const finalLocation = getFinalLocation();
    if (!finalLocation) {
      if (servicesDisabled || permissionDenied) {
        setShowLocationAlert(true);
        return;
      }

      Alert.alert(
        "Location not ready",
        "Please wait for GPS or choose an image from the gallery.",
      );
      return;
    }

    if (photos.length === 0) return;

    const imagesUri = photos.map((p) => p.uri);
    const imagesBase64 = photos.map((p) => p.base64);

    navigation.navigate("HealthScanningScreen", {
      imagesUri,
      imagesBase64,
      userLocation: finalLocation,
    });
  };

  return (
    <View style={styles.container}>
      {photos.length === 0 && (
        <View
          style={{
            position: "absolute",
            top: s(50),
            zIndex: 1,
            alignSelf: "center",
            paddingHorizontal: s(50),
          }}
        >
          <AppheaderText
            style={{
              color: "white",
              textAlign: "center",
              textDecorationLine: "underline",
            }}
          >
            Focus the camera clearly on the affected areas to improve assessment
            accuracy.
          </AppheaderText>
        </View>
      )}

      <View style={styles.cameraToolBarContainer}>
        <TouchableOpacity
          onPress={() => {
            // ✅ since this is a screen, just go back
            navigation.goBack();
          }}
        >
          <Ionicons name="close" size={28} color="white" />
        </TouchableOpacity>

        <View
          style={{ flexDirection: "row", gap: s(10), alignItems: "center" }}
        >
          <TouchableOpacity onPress={toggleEnableTourch}>
            {tourchOn ? (
              <MaterialIcons name="lightbulb" size={30} color="yellow" />
            ) : (
              <MaterialIcons name="lightbulb-outline" size={30} color="white" />
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={toggleCameraFacing}>
            <Entypo name="retweet" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.cameraViewContainer}>
        <GestureDetector gesture={pinchGesture}>
          <View style={{ flex: 1 }}>
            <CameraView
              style={styles.camera}
              facing={facing}
              ref={cameraRef}
              enableTorch={tourchOn}
              zoom={zoom}
            />
          </View>
        </GestureDetector>

        <View style={styles.photoPreviewContainer}>
          {[0, 1, 2].map((i) => {
            const photo = photos[i];
            return (
              <View key={i} style={styles.photoBox}>
                {photo ? (
                  <ZoomablePhotoPreview
                    uri={photo.uri}
                    onRemove={() => handleRemovePhoto(i)}
                  />
                ) : (
                  <Ionicons name="add" size={28} color="white" />
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity onPress={pickFromGallery} disabled={openingImage}>
          {openingImage ? (
            <ActivityIndicator color="#569033" />
          ) : (
            <Ionicons name="image" size={38} color={AppColors.button} />
          )}
        </TouchableOpacity>

        <View style={styles.outerContainerPressButton}>
          <View style={styles.outlineRing} />
          <TouchableOpacity
            style={styles.Pressbutton}
            onPress={handleTakePhoto}
            activeOpacity={0.85}
          >
            <Ionicons name="camera" size={28} color="white" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={{
            backgroundColor:
              photos.length === 0 ? "#d1c8c8b9" : AppColors.button,
            paddingHorizontal: s(18),
            paddingVertical: s(12),
            borderRadius: vs(20),
          }}
          disabled={photos.length === 0}
          onPress={pressScan}
        >
          <Text
            style={{
              color: photos.length === 0 ? "#0000003a" : "white",
              fontFamily: "Poppins-Bold",
            }}
          >
            Scan
          </Text>
        </TouchableOpacity>
      </View>

      <LocationPickerModal
        visible={isLocationModalOpen}
        initialRegion={{
          latitude: pickedLocation?.latitude ?? latitude,
          longitude: pickedLocation?.longitude ?? longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        onConfirm={(coords) => {
          setPickedLocation(coords);
          setRequiresPickedLocation(false);
          setIsLocationModalOpen(false);
          setIsOpeningMap(false);
        }}
        onClose={() => {
          setIsLocationModalOpen(false);
          setIsOpeningMap(false);
        }}
      />

      {isOpeningMap && (
        <View style={styles.openingMapOverlay}>
          <View style={styles.openingMapCard}>
            <ActivityIndicator color="white" />
            <Text style={styles.openingMapText}>Opening map…</Text>
          </View>
        </View>
      )}

      <ActionAlert
        visible={showLocationAlert}
        title="Turn on location"
        description="For a better experience, please turn on device location and location accuracy. KalikaScan uses this to save where the health scan was captured and link it to the map."
        confirmText="Turn on"
        cancelText="No thanks"
        openSettings
        onCancel={() => setShowLocationAlert(false)}
        onConfirm={() => setShowLocationAlert(false)}
      />
    </View>
  );
}

const BUTTON_SIZE = s(80);
const GAP = s(6);
const RING_SIZE = BUTTON_SIZE + GAP * 2;
const PREVIEW_SIZE = s(55);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
  },
  camera: { flex: 1 },

  buttonContainer: {
    width: "100%",
    height: vs(136),
    backgroundColor: "white",
    position: "absolute",
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  Pressbutton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: AppColors.button,
    alignItems: "center",
    justifyContent: "center",
    elevation: 12,
  },
  outerContainerPressButton: {
    width: RING_SIZE + s(10),
    height: RING_SIZE + s(10),
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingLeft: s(20),
  },
  outlineRing: {
    position: "absolute",
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: s(2),
    borderColor: "#569033",
    opacity: 0.9,
    right: s(-5),
  },
  cameraToolBarContainer: {
    position: "absolute",
    top: 0,
    zIndex: 2,
    width: "100%",
    paddingVertical: vs(10),
    paddingHorizontal: s(5),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cameraViewContainer: {
    width: "100%",
    height: "80%",
    position: "absolute",
    top: 0,
  },
  photoPreviewContainer: {
    position: "absolute",
    flexDirection: "row",
    gap: s(8),
    bottom: s(10),
    alignSelf: "center",
  },
  photoBox: {
    width: PREVIEW_SIZE,
    height: PREVIEW_SIZE,
    borderWidth: s(2),
    borderColor: "#569033",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  openingMapOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    justifyContent: "center",
    alignItems: "center",
  },
  openingMapCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(10),
    backgroundColor: "rgba(0,0,0,0.75)",
    paddingHorizontal: s(16),
    paddingVertical: s(12),
    borderRadius: s(12),
  },
  openingMapText: {
    color: "white",
    fontFamily: "Poppins-Medium",
    fontSize: s(14),
  },
});
