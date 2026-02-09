import { FC, useState } from "react";
import { StyleSheet, View, Text, ActivityIndicator, Image } from "react-native";
import MapView, { Marker } from "react-native-maps";
import useLocation from "../../hooks/useLocation";
import { catbaloganPlants, PlantData } from "../../utils/plantsData";
import MapModal from "./MapModal";
import PermissionFallback from "../../components/PermissionFallback";

const MapScreen: FC = () => {
  const {
    latitude,
    longitude,
    errorMsg,
    isLoading,
    permissionDenied,
    servicesDisabled,
    retry,
  } = useLocation();
  const [selectedPlant, setSelectedPlant] = useState<PlantData | null>(null);

  if (permissionDenied || servicesDisabled) {
    return (
      <PermissionFallback
        title={
          servicesDisabled
            ? "Turn on Location Services"
            : "Allow Location Access"
        }
        message={
          servicesDisabled
            ? "Location is currently turned off. Please enable it in your device settings, then reopen the app to continue using the map."
            : "This feature needs location access to show your position. Allow permission in Settings, then reopen the app to apply the changes."
        }
        buttonText="Open Settings"
        onRetry={retry}
      />
    );
  }

  if (isLoading || !latitude || !longitude) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="green" />
        <Text>Getting your location...</Text>
      </View>
    );
  }

  return (
    <>
      <MapView
        style={{ flex: 1 }}
        showsUserLocation
        followsUserLocation
        initialRegion={{
          latitude,
          longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }}
        onPress={() => setSelectedPlant(null)}
      >
        {catbaloganPlants.map((plant, index) => (
          <Marker
            key={index}
            onPress={() => setSelectedPlant(plant)}
            coordinate={{
              latitude: plant.latitude,
              longitude: plant.longitude,
            }}
          />
        ))}
      </MapView>

      {/* Only show modal if a plant is selected */}
      {selectedPlant && (
        <MapModal
          onClose={() => setSelectedPlant(null)}
          selectedPlant={selectedPlant}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  map: { flex: 1 },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});

export default MapScreen;
