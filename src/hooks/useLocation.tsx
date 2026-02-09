import { useCallback, useEffect, useState } from "react";
import * as Location from "expo-location";
import { Alert, Linking } from "react-native";

const useLocation = () => {
  const [latitude, setLatitude] = useState<number>(0);
  const [longitude, setLongitude] = useState<number>(0);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [permissionDenied, setPermissionDenied] = useState(false);
  const [servicesDisabled, setServicesDisabled] = useState(false);

  const skipLocation = useCallback(() => {
    setLatitude(0);
    setLongitude(0);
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
          "Location turned off",
          "Enable location to automatically pin where the plant was found. You can also continue without it.",
          [
            { text: "Open Settings", onPress: () => Linking.openSettings() },
            {
              text: "Not now",
              style: "cancel",
              onPress: skipLocation,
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
          "Allow location access",
          "We use location to map where plants grow. You may continue without enabling it.",
          [
            { text: "Open Settings", onPress: () => Linking.openSettings() },
            {
              text: "Not now",
              style: "cancel",
              onPress: skipLocation,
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
        setErrorMsg("Unable to get location.");
        skipLocation();
        setIsLoading(false);
        return;
      }

      setLatitude(loc.coords.latitude);
      setLongitude(loc.coords.longitude);
      setIsLoading(false);
    } catch (err: any) {
      console.log("Location error:", err);
      setErrorMsg("Failed to get location.");
      skipLocation();
      setIsLoading(false);
    }
  }, [skipLocation]);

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
    retry: getUserLocation,
    skipLocation, // optional if UI needs manual skip
  };
};

export default useLocation;
