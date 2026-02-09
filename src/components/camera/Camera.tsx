import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { s, vs } from "react-native-size-matters";
import Entypo from "@expo/vector-icons/Entypo";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { AppColors } from "../../styles/colors";
import ImagePickerExample from "./CameraImagePicker";
import ZoomablePhotoPreview from "./ZoomablePhotoPreview";
import AppheaderText from "../ui/AppheaderText";
import ScanningScreen from "./ScanningScreen";
import useLocation from "../../hooks/useLocation";
import PermissionFallback from "../PermissionFallback";
import LocationPickerModal from "./LocationPickerModal";
import ActionAlert from "../ui/ActionAlert";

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
      const options = { quality: 1, base64: true, exif: false };
      const newPhoto = await cameraRef.current.takePictureAsync(options);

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

  // Press scan function - navigates to scanning screen and passes photos and location
  const pressScan = () => {
    setIsScanning(true);
  };

  // If scanning, show the scanning screen with the photos and location
  if (isScanning) {
    if (photos.length === 0) return null;

    // Map both arrays
    const imageUris = photos.map((p) => p.uri);
    const imageBase64 = photos.map((p) => p.base64);

    return (
      <ScanningScreen
        imagesUri={imageUris} // For display
        imagesBase64={imageBase64} // For API
        userLocation={pickedLocation ?? { latitude, longitude }} // Use picked location if available, otherwise use current location
      />
    );
  }

  // Image picker function

  const pickFromGallery = async () => {
    // wait for location check
    if (isLoading) return;

    // show your custom alert if location is not usable
    if (servicesDisabled || permissionDenied) {
      setShowLocationAlert(true);
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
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
      quality: 1,
      base64: true,
      // exif: true, // optional (see note below)
    });

    if (result.canceled) return;

    const validAssets = result.assets.filter((a) => a.base64);
    const newPhotos = validAssets.map((a) => ({
      uri: a.uri,
      base64: a.base64!,
    }));

    setPhotos((prev) => [...prev, ...newPhotos].slice(0, 3));

    // Ask user to pin location for the selected images
    setIsLocationModalOpen(true);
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
            <AppheaderText style={{ color: "white", textAlign: "center" }}>
              Take multiple shots for better results 🌿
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
          <CameraView
            style={styles.camera}
            facing={facing}
            ref={cameraRef}
            enableTorch={tourchOn}
          />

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
            <TouchableOpacity onPress={pickFromGallery}>
              <Ionicons name="image" size={38} color={AppColors.button} />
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
          onCancel={() => setIsLocationModalOpen(false)}
          onConfirm={(coords) => {
            setPickedLocation(coords);
            setIsLocationModalOpen(false);
          }}
        />
        <ActionAlert
          visible={showLocationAlert}
          title="Location needed for mapping"
          description="To place this plant on the map, please enable location services in Settings.
After turning it on, please reopen the app for the change to take effect.
You can still scan the plant, but it won’t appear on the community map."
          confirmText="Open Settings"
          cancelText="Not now"
          openSettings
          onCancel={() => setShowLocationAlert(false)}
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
});
