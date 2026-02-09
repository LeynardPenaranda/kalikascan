import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { FC } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { AuthStackParamList } from "../../types/navigation";
import { signOut } from "firebase/auth";
import { auth } from "../../config/firebase";
import { useDispatch, useSelector } from "react-redux";
import { clearUserData } from "../../store/reducers/userSlice";
import { RootState } from "../../store/store";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { Image } from "expo-image";
import { setAutoSaveToGallery } from "../../store/reducers/settingsSlice";
import AppheaderText from "../../components/ui/AppheaderText";
import UserBadge from "../../components/ui/UserBadge";
import AppText from "../../components/ui/AppText";
import { s, vs } from "react-native-size-matters";
import {
  FontAwesome,
  FontAwesome6,
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { formatDate } from "../../utils/formatDate";
import { AppColors } from "../../styles/colors";

const ProfileScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const dispatch = useDispatch();

  const { role, displayName, imageUrl, email, creationTime } = useSelector(
    (state: RootState) => state.userSlice,
  );

  const autoSaveToGallery = useSelector(
    (state: RootState) => state.settingsSlice.autoSaveToGallery,
  );

  const handleLogout = async () => {
    try {
      await signOut(auth);
      await GoogleSignin.signOut();

      dispatch(clearUserData());
      await AsyncStorage.removeItem("userData");

      navigation.reset({
        index: 0,
        routes: [
          {
            name: "AuthStack",
            state: {
              index: 0,
              routes: [{ name: "SignInScreen" }],
            },
          },
        ],
      });
    } catch (error) {
      console.log("Logout error:", error);
    }
  };

  const isExpert = role === "expert" ? "Expert" : "Explorer";
  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
      {/* CUSTOM HEADER */}
      <View
        style={{
          position: "absolute",
          top: s(20),
          padding: s(20),
        }}
      >
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={30} color="black" />
        </TouchableOpacity>
      </View>

      <View style={styles.container}>
        {/* Profile image */}
        <View style={{ alignItems: "center", gap: 6 }}>
          <Image
            source={
              imageUrl
                ? { uri: imageUrl }
                : {
                    uri: "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png",
                  }
            }
            style={{
              width: 100,
              height: 100,
              borderRadius: 60,
              borderWidth: 1,
              borderColor: "#C8E6C9",
            }}
            contentFit="cover"
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
            }}
          >
            <UserBadge role={role} size="xs" style={{ marginBottom: s(2) }} />
            <AppText
              style={{
                fontFamily: "Poppins-Bold",
                fontSize: 16,
                color: "black",
              }}
            >
              {displayName}
            </AppText>
          </View>
          <AppText>{email}</AppText>
        </View>

        {/* User Info  */}
        <View
          style={{
            width: "100%",
            backgroundColor: "white",
            borderRadius: 12,
            padding: 12,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
              Profile Information
            </Text>
            <TouchableOpacity>
              <Ionicons name="pencil" size={20} color="#569033" />
            </TouchableOpacity>
          </View>

          <View style={{ marginTop: s(20) }}>
            <View>
              <Text style={styles.sub}>Username</Text>
              <Text style={styles.title}>{displayName}</Text>
            </View>
            <View>
              <Text style={styles.sub}>Email</Text>
              <Text style={styles.title}>{email}</Text>
            </View>

            <View>
              <Text style={styles.sub}>Joined In</Text>
              <Text style={styles.title}>{formatDate(creationTime)}</Text>
            </View>
            <View>
              <Text style={styles.sub}>Role</Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <UserBadge role={role} size="xs" />
                <Text
                  style={[
                    styles.title,
                    { color: role === "expert" ? "#0081dd" : "#569033" },
                  ]}
                >
                  {isExpert}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Settings */}
        <View>
          <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
            Settings
          </Text>
        </View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Auto-save photos</Text>
            <Text style={styles.sub}>Save camera shots to your gallery.</Text>
          </View>

          <Switch
            style={{ transform: [{ scale: 1 }] }}
            value={autoSaveToGallery}
            onValueChange={(v) => {
              dispatch(setAutoSaveToGallery(v));
            }}
            trackColor={{ false: "#ccc", true: "#A5D6A7" }} // background
            thumbColor={autoSaveToGallery ? "#2E7D32" : "#f4f3f4"} // circle
            ios_backgroundColor="#ccc"
          />
        </View>
        <View style={styles.row}>
          <TouchableOpacity
            style={{ flex: 1, flexDirection: "row", height: vs(25) }}
          >
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Ionicons name="globe" size={20} color="black" />
              <Text style={styles.title}>Set Language</Text>
            </View>

            <Ionicons name="chevron-forward" size={20} color="black" />
          </TouchableOpacity>
        </View>
        <View style={styles.row}>
          {role === "expert" ? (
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                height: vs(25),
                alignItems: "center",
              }}
            >
              <UserBadge
                role={"expert"}
                size="sm"
                style={{ marginRight: s(8) }}
              />
              <Text style={styles.title}>Already an Expert!</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={{ flex: 1, flexDirection: "row", height: vs(25) }}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <FontAwesome name="send" size={20} color="black" />
                <Text style={styles.title}>Apply for an Expert Role</Text>
              </View>

              <Ionicons name="chevron-forward" size={20} color="black" />
            </TouchableOpacity>
          )}
        </View>

        <View>
          <Text style={{ fontFamily: "Poppins-Bold", fontSize: 18 }}>
            Support
          </Text>
        </View>
        <View
          style={{
            width: "100%",
            backgroundColor: "white",
            borderRadius: s(12),
            paddingHorizontal: s(12),
          }}
        >
          <TouchableOpacity>
            <View
              style={{
                width: "100%",
                height: vs(50),
                borderBottomWidth: 1,
                borderColor: "#eee",
                justifyContent: "space-between",
                paddingHorizontal: s(12),
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <FontAwesome6
                  name="hand-holding-heart"
                  size={20}
                  color="black"
                />
                <Text style={styles.title}>Encourage Us</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="black" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity>
            <View
              style={{
                width: "100%",
                height: vs(50),
                borderBottomWidth: 1,
                borderColor: "#eee",
                justifyContent: "space-between",
                paddingHorizontal: s(12),
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <FontAwesome6 name="circle-question" size={20} color="black" />
                <Text style={styles.title}>Help</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="black" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity>
            <View
              style={{
                width: "100%",
                height: vs(50),
                borderBottomWidth: 1,
                borderColor: "#eee",
                justifyContent: "space-between",
                paddingHorizontal: s(12),
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <MaterialCommunityIcons name="email" size={20} color="black" />
                <Text style={styles.title}>Email Us</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="black" />
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleLogout}
          style={{
            width: "100%",
            height: vs(50),
            marginVertical: s(40),
            borderWidth: 2,
            borderColor: AppColors.button,
            borderRadius: s(12),
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: AppColors.button,
          }}
        >
          <AppheaderText style={{ color: "white" }}>Logout</AppheaderText>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: s(16),
    gap: s(12),
    alignItems: "center",
    paddingVertical: s(40),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(12),
    padding: s(12),
    borderRadius: s(12),
    backgroundColor: "white",
  },
  title: { fontFamily: "Poppins-Bold" },
  sub: { opacity: 0.6, fontSize: s(14) },
});

export default ProfileScreen;
