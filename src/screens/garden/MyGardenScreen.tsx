import { FC, useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Image,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { RootState } from "../../store/store";
import { useSelector } from "react-redux";
import UserBadge from "../../components/ui/UserBadge";
import { Entypo } from "@expo/vector-icons";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { NavigationStackParamList } from "../../types/navigation";
import AppheaderText from "../../components/ui/AppheaderText";
import {
  fetchPlantScans,
  PlantScanDoc,
} from "../../api/fetch-firebase-docs/plantScans";

interface Props {}

const MyGardenScreen: FC<Props> = (props) => {
  const navigation = useNavigation<NavigationProp<NavigationStackParamList>>();

  const { role, displayName, imageUrl, email, uid } = useSelector(
    (state: RootState) => state.userSlice,
  );

  const [scans, setScans] = useState<PlantScanDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const fetchScans = async () => {
      const data = await fetchPlantScans(uid!);
      setScans(data);
      setLoading(false);
    };
    fetchScans();
  }, []);

  if (!displayName && !imageUrl && !role) {
    return (
      <View style={styles.LoadingContainer}>
        <ActivityIndicator size={50} color="#569033" />
        <AppheaderText>Loading..</AppheaderText>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.profileInfoContainer}>
        <View>
          <Image
            source={
              imageUrl
                ? { uri: imageUrl }
                : {
                    uri: "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png",
                  }
            }
            style={{
              width: vs(50),
              height: vs(50),
              borderRadius: 50,
              borderWidth: 1,
              borderColor: "#C8E6C9",
            }}
          />
        </View>
        <TouchableOpacity onPress={() => navigation.navigate("ProfileScreen")}>
          <View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
                  {displayName}
                </Text>
                <UserBadge
                  role={role}
                  size="xs"
                  style={{ marginBottom: vs(6) }}
                />
              </View>
              <Entypo name="chevron-right" size={24} color="black" />
            </View>
            <Text
              style={{
                fontFamily: "Poppins-Medium",
                fontSize: 14,
                color: "gray",
              }}
            >
              {email}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
      <AppheaderText style={{ fontSize: s(30), margin: s(10) }}>
        My Garden
      </AppheaderText>

      {loading ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator size={50} color="#569033" />
        </View>
      ) : (
        <FlatList
          data={scans}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item: scan }) => (
            <View style={styles.cardContainer}>
              <View style={styles.imageWrapper}>
                <Image
                  source={{
                    uri: scan.imageUrls[0] || undefined,
                  }}
                  style={styles.cardImage}
                  resizeMode="cover"
                />
              </View>

              <View style={{ padding: 8, overflow: "hidden" }}>
                <AppheaderText style={{ fontSize: s(16), textAlign: "center" }}>
                  {scan.topSuggestion?.name || "Unknown Plant"}
                </AppheaderText>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  LoadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: s(12),
  },
  profileInfoContainer: {
    width: "100%",
    height: vs(90),
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: vs(20),
    flexDirection: "row",
    backgroundColor: "white",
    elevation: 2,
  },
  cardContainer: {
    borderWidth: 1,
    borderColor: "#C8E6C9",
    width: "50%",
    height: vs(150),
    borderRadius: vs(12),
    overflow: "hidden",
    backgroundColor: "white",
  },

  imageWrapper: {
    width: "100%",
    height: "70%",
  },

  cardImage: {
    width: "100%",
    height: "100%",
  },
});

export default MyGardenScreen;
