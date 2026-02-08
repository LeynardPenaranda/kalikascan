import { FC, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";
import { s, vs } from "react-native-size-matters";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { useDispatch } from "react-redux";
import { setUserData } from "../../store/reducers/userSlice";
import { auth } from "../../config/firebase";
import { AppColors } from "../../styles/colors";
import {
  createUserDocumentIfNotExists,
  getUserDocument,
} from "../../api/fetch-firebase-docs/getUserDocument";

interface Props {
  title?: string;
}

GoogleSignin.configure({
  webClientId:
    "305535942522-8r818450geemiru950vdh7k9fm8muejn.apps.googleusercontent.com",
});

const CustomGoogleButton: FC<Props> = ({ title = "Sign in with Google" }) => {
  const [isLoading, setIsLoading] = useState(false);
  const dispatch = useDispatch();

  // const signIn = async () => {
  //   try {
  //     setIsLoading(true);

  //     await GoogleSignin.hasPlayServices({
  //       showPlayServicesUpdateDialog: true,
  //     });

  //     const signInResult = await GoogleSignin.signIn();
  //     //@ts-ignore
  //     const idToken = signInResult.idToken || signInResult?.data?.idToken;
  //     if (!idToken) throw new Error("No ID token found");

  //     const credential = GoogleAuthProvider.credential(idToken);
  //     const userCredential = await signInWithCredential(auth, credential);

  //     const user = userCredential.user;
  //     const userData = {
  //       uid: user.uid,
  //       email: user.email,
  //       displayName: user.displayName,
  //       imageUrl: user.photoURL,
  //       creationTime: user.metadata.creationTime,
  //     };
  //     dispatch(setUserData(userData));

  //     console.log("Google user signed in:", userData);
  //   } catch (error) {
  //     console.log("Google Sign-In error:", error);
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };

  const signIn = async () => {
    try {
      setIsLoading(true);

      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      const signInResult = await GoogleSignin.signIn();
      //@ts-ignore
      const idToken = signInResult.idToken || signInResult?.data?.idToken;
      if (!idToken) throw new Error("No ID token found");

      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);

      // ✅ Ensure Firestore doc exists
      await createUserDocumentIfNotExists(userCredential.user);

      // ✅ Fetch Firestore doc
      const firestoreUser = await getUserDocument(userCredential.user.uid);

      // ✅ Dispatch user with role
      dispatch(
        setUserData({
          uid: firestoreUser?.uid || userCredential.user.uid,
          email: firestoreUser?.email || userCredential.user.email,
          displayName:
            firestoreUser?.displayName || userCredential.user.displayName,
          imageUrl: firestoreUser?.photoURL || userCredential.user.photoURL,
          creationTime:
            firestoreUser?.createdAt?.toDate?.()?.toISOString() || // Firestore timestamp
            userCredential.user.metadata.creationTime || // already string
            new Date().toISOString(), // fallback if undefined
          role: firestoreUser?.role || "regular",
        }),
      );

      // console.log("Google user signed in:", firestoreUser);
    } catch (error) {
      console.log("Google Sign-In error:", error);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <TouchableOpacity
      style={[styles.button, isLoading && styles.disabledButton]}
      onPress={signIn}
      disabled={isLoading}
      activeOpacity={0.8}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={AppColors.button} />
      ) : (
        <View style={styles.content}>
          <Image
            source={require("../../assets/images/Google.png")} // Add Google logo in your assets
            style={styles.logo}
          />
          <Text style={styles.text}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: "100%",
    height: vs(56), // same as AppButton
    borderRadius: vs(10),
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: AppColors.button, // same green as AppButton
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  disabledButton: {
    opacity: 0.7,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: s(24),
    height: s(24),
    marginRight: s(10),
  },
  text: {
    fontFamily: "Poppins-Medium",
    fontSize: s(18),
    color: AppColors.text,
  },
});

export default CustomGoogleButton;
