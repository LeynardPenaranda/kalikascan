import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Alert } from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as MediaLibrary from "expo-media-library";
import { s, vs } from "react-native-size-matters";
import Entypo from "@expo/vector-icons/Entypo";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { AppColors } from "../../styles/colors";
import ZoomablePhotoPreview from "./ZoomablePhotoPreview";
import AppheaderText from "../ui/AppheaderText";
import ScanningScreen from "./ScanningScreen";
import useLocation from "../../hooks/useLocation";
import PermissionFallback from "../PermissionFallback";
import LocationPickerModal from "./LocationPickerModal";
import ActionAlert from "../ui/ActionAlert";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";

interface CameraProps {
  setIsCameraOpen: React.Dispatch<React.SetStateAction<boolean>>;
}
type LatLng = { latitude: number; longitude: number };

export default function Camera({ setIsCameraOpen }: CameraProps) {
  const { latitude, longitude, servicesDisabled, permissionDenied, isLoading } =
    useLocation();
  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [photos, setPhotos] = useState<any[]>([]);
  const [tourchOn, setTourchOn] = useState(false);
  const cameraRef = useRef<CameraView | null>(null);
  const [isScanning, setIsScanning] = useState(false);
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

      // silent check first (won't open Photos UI)
      const current = await MediaLibrary.getPermissionsAsync();
      if (mounted) setMediaPerm(current);

      // request only if not granted yet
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
      // e.scale starts at 1.0
      const next = clamp(zoomStart.current + (e.scale - 1) * 0.35, 0, 1);
      setZoom(next);
    });

  // Handle permissions
  if (!permission) {
    // Camera permissions are still loading.
    return <View />;
  }

  // If permissions are not granted, show the fallback UI with a button to request permissions again
  if (!permission.granted) {
    return (
      <PermissionFallback
        title="Camera access needed"
        message="Please allow camera permission so you can scan and identify plants."
        buttonText="Grant permission"
        iconName="camera"
        onRetry={requestPermission}
      />
    );
  }

  // Toggle between front and back camera
  function toggleCameraFacing() {
    setFacing((current) => (current === "back" ? "front" : "back"));
  }

  // Toggle torch on/off
  const toggleEnableTourch = () => {
    setTourchOn(!tourchOn);
  };

  // Take photo function
  const handleTakePhoto = async () => {
    if (cameraRef.current && photos.length < 3) {
      const options = { quality: 0.5, base64: true, exif: false };
      const newPhoto = await cameraRef.current.takePictureAsync(options);

      // ✅ auto save to gallery if setting is ON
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

  // Remove photo function
  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const getFinalLocation = () => {
    // Gallery scans MUST use picked location
    if (requiresPickedLocation) return pickedLocation;

    // Camera scans can use picked OR GPS
    if (pickedLocation) return pickedLocation;
    if (latitude && longitude) return { latitude, longitude };

    return null;
  };

  // Press scan function - navigates to scanning screen and passes photos and location
  const pressScan = () => {
    //  If gallery images, force picking a location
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
        "Please wait for GPS or choose an image instead.",
      );
      return;
    }

    setIsScanning(true);
  };

  // If scanning, show the scanning screen with the photos and location
  if (isScanning) {
    if (photos.length === 0) return null;

    const imageUris = photos.map((p) => p.uri);
    const imageBase64 = photos.map((p) => p.base64);

    const finalLocation = getFinalLocation();

    if (!finalLocation) {
      Alert.alert("Location not ready", "Please pick a location first.");
      setIsScanning(false);
      return null;
    }

    return (
      <ScanningScreen
        imagesUri={imageUris}
        imagesBase64={imageBase64}
        userLocation={finalLocation}
      />
    );
  }

  const showOpeningMapMessage = () => {
    setIsOpeningMap(true);
    // fallback in case modal takes time or fails
    setTimeout(() => setIsOpeningMap(false), 2000);
  };

  // Image picker function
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

      //  Force user to pick a location for gallery scans
      setRequiresPickedLocation(true);
      setPickedLocation(null);

      // If location services are disabled, show your alert
      if (servicesDisabled || permissionDenied) {
        setShowLocationAlert(true);
        return;
      }

      //  Open the map modal even if GPS coords are not ready
      showOpeningMapMessage();
      setTimeout(() => setIsLocationModalOpen(true), 150);
    } catch (e) {
      console.log("pickFromGallery error:", e);
      Alert.alert("Error", "Something went wrong while opening your gallery.");
    } finally {
      setOpeningImage(false);
    }
  };

  return (
    <>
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
                fontSize: s(15),
                textDecorationLine: "underline",
              }}
            >
              Please take at least three clear photos to ensure accurate plant
              identification.
            </AppheaderText>
          </View>
        )}
        <View style={styles.cameraToolBarContainer}>
          <TouchableOpacity onPress={() => setIsCameraOpen(false)}>
            <Ionicons name="close" size={28} color="white" />
          </TouchableOpacity>
          <View
            style={{
              flexDirection: "row",
              gap: s(10),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <TouchableOpacity onPress={toggleEnableTourch}>
              {tourchOn ? (
                <MaterialIcons name="lightbulb" size={30} color="yellow" />
              ) : (
                <MaterialIcons
                  name="lightbulb-outline"
                  size={30}
                  color="white"
                />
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

          {/* Bottom photo preview boxes (3 slots) */}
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
          <View>
            <TouchableOpacity onPress={pickFromGallery} disabled={openingImage}>
              {openingImage ? (
                <ActivityIndicator color="#569033" />
              ) : (
                <Ionicons name="image" size={38} color={AppColors.button} />
              )}
            </TouchableOpacity>
          </View>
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

          <View>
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
          description="For a better experience, please turn on device location and location accuracy. KalikaScan uses this to save where the plant was found and place scans on the community map."
          confirmText="Turn on"
          cancelText="No thanks"
          openSettings
          onCancel={() => setShowLocationAlert(false)}
          onConfirm={() => setShowLocationAlert(false)}
        />
      </View>
    </>
  );
}

const BUTTON_SIZE = s(80);
const GAP = s(6);
const RING_SIZE = BUTTON_SIZE + GAP * 2;
const PREVIEW_SIZE = s(55);

const styles = StyleSheet.create({
  container: {
    justifyContent: "center",
    position: "absolute",
    zIndex: 1,
    backgroundColor: "white",
    width: "100%",
    height: "100%",
  },

  message: {
    textAlign: "center",
    paddingBottom: 10,
  },

  camera: {
    flex: 1,
  },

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
    zIndex: 1,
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

  /* Photo preview container */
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
