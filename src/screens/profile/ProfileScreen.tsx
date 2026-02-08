import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { FC } from "react";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { AuthStackParamList } from "../../types/navigation";
import { signOut } from "firebase/auth";
import { auth } from "../../config/firebase";
import { useDispatch, useSelector } from "react-redux";
import { clearUserData } from "../../store/reducers/userSlice";
import { RootState } from "../../store/store";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { Image } from "expo-image";

const ProfileScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const dispatch = useDispatch();
  const { role, displayName, imageUrl } = useSelector(
    (state: RootState) => state.userSlice,
  );
  const handleLogout = async () => {
    try {
      // 1️⃣ Firebase sign out
      await signOut(auth);

      // 2️⃣ Clear Google Sign-In cache (safe even if not signed in)

      await GoogleSignin.signOut();

      // OPTIONAL (stronger logout):
      // await GoogleSignin.revokeAccess();

      // 3️⃣ Clear Redux
      dispatch(clearUserData());

      // 4️⃣ Clear AsyncStorage
      await AsyncStorage.removeItem("userData");

      // 5️⃣ Reset navigation
      navigation.reset({
        index: 0,
        routes: [{ name: "AuthStack" }],
      });
    } catch (error) {
      console.log("Logout error:", error);
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={imageUrl ? { uri: imageUrl } : undefined}
        style={{ width: 150, height: 150, borderRadius: 75 }}
        contentFit="cover"
      />
      <Text>{displayName}</Text>
      <TouchableOpacity onPress={handleLogout}>
        <Text>Logout</Text>
      </TouchableOpacity>

      <View>{role === "regular" && <Text>Regular User</Text>}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {},
});

export default ProfileScreen;
