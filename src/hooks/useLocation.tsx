import { useCallback, useEffect, useState } from "react";
import * as Location from "expo-location";
import { Alert, Linking } from "react-native";

const SSU_FALLBACK = {
  latitude: 11.7753,
  longitude: 124.8864,
};

const useLocation = () => {
  const [latitude, setLatitude] = useState<number>(0);
  const [longitude, setLongitude] = useState<number>(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [permissionDenied, setPermissionDenied] = useState(false);
  const [servicesDisabled, setServicesDisabled] = useState(false);

  const redirectToSSU = useCallback(() => {
    setLatitude(SSU_FALLBACK.latitude);
    setLongitude(SSU_FALLBACK.longitude);
  }, []);

  const getUserLocation = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    setPermissionDenied(false);
    setServicesDisabled(false);

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();

      if (!servicesEnabled) {
        setServicesDisabled(true);
        setErrorMsg("Location services are disabled.");

        Alert.alert(
          "Location Services Disabled",
          "Please enable location services to use your current location.",
          [
            { text: "Go to Settings", onPress: () => Linking.openSettings() },
            {
              text: "Continue with SSU",
              style: "cancel",
              onPress: redirectToSSU,
            },
          ],
        );

        setIsLoading(false);
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        setPermissionDenied(true);
        setErrorMsg("Location permission denied.");

        Alert.alert(
          "Permission Denied",
          "Please allow location access to show your current position.",
          [
            { text: "Go to Settings", onPress: () => Linking.openSettings() },
            {
              text: "Continue with SSU",
              style: "cancel",
              onPress: redirectToSSU,
            },
          ],
        );

        setIsLoading(false);
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Lowest,
      });

      if (!loc?.coords) {
        setErrorMsg("Unable to get location. Using SSU fallback.");
        redirectToSSU();
        setIsLoading(false);
        return;
      }

      setLatitude(loc.coords.latitude);
      setLongitude(loc.coords.longitude);
      setIsLoading(false);
    } catch (err: any) {
      console.log("Location error:", err);
      setErrorMsg("Failed to get location. Using SSU fallback.");
      redirectToSSU();
      setIsLoading(false);
    }
  }, [redirectToSSU]);

  useEffect(() => {
    getUserLocation();
  }, [getUserLocation]);

  return {
    latitude,
    longitude,
    errorMsg,
    isLoading,
    permissionDenied,
    servicesDisabled,
    retry: getUserLocation, // ✅ button calls this
    useSSU: redirectToSSU, // optional if you want a "continue" button
  };
};

export default useLocation;
