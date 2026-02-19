import { FC, useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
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
import { markUserActive } from "../../api/fetch-firebase-docs/user/updateUserDocProfile";

interface Props {
  title?: string;
}

/**
 *  Configure once.
 * If this file is imported multiple times, configure may run repeatedly.
 * This guard prevents duplicate config.
 */
let _googleConfigured = false;
function ensureGoogleConfigured() {
  if (_googleConfigured) return;
  GoogleSignin.configure({
    webClientId:
      "305535942522-8r818450geemiru950vdh7k9fm8muejn.apps.googleusercontent.com",
  });
  _googleConfigured = true;
}

const CustomGoogleButton: FC<Props> = ({ title = "Sign in with Google" }) => {
  const [isLoading, setIsLoading] = useState(false);
  const dispatch = useDispatch();

  // ensure configuration runs once
  useMemo(() => {
    ensureGoogleConfigured();
    return null;
  }, []);

  const signIn = async () => {
    try {
      setIsLoading(true);

      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      const signInResult = await GoogleSignin.signIn();

      //  token extraction: different versions return idToken differently
      const idToken =
        // @ts-ignore
        signInResult?.idToken || signInResult?.data?.idToken || null;

      if (!idToken) throw new Error("No ID token found");

      //  Firebase sign-in
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);

      //  Ensure Firestore user doc exists (admin fields, role, counters, etc.)
      await createUserDocumentIfNotExists(userCredential.user);

      //  Mark active for admin dashboard (Active users today)
      await markUserActive(userCredential.user.uid);

      //  Fetch Firestore doc
      const firestoreUser = await getUserDocument(userCredential.user.uid);

      //  Optional: if you store banned in Firestore, block here
      if ((firestoreUser as any)?.banned) {
        Alert.alert(
          "Account disabled",
          "This account has been disabled by an admin. Please contact support if you think this is a mistake.",
        );
        return;
      }

      //  Dispatch user with role
      dispatch(
        setUserData({
          uid: firestoreUser?.uid || userCredential.user.uid,
          email: firestoreUser?.email || userCredential.user.email,
          displayName:
            firestoreUser?.displayName || userCredential.user.displayName,
          imageUrl: firestoreUser?.photoURL || userCredential.user.photoURL,
          creationTime:
            // Firestore timestamp -> ISO
            // @ts-ignore
            firestoreUser?.createdAt?.toDate?.()?.toISOString?.() ||
            userCredential.user.metadata.creationTime ||
            new Date().toISOString(),
          role: (firestoreUser as any)?.role || "regular",
        }),
      );
    } catch (error: any) {
      //  friendly errors (optional)
      const code = String(error?.code ?? "");
      const msg = String(error?.message ?? "");

      if (code.includes("SIGN_IN_CANCELLED") || msg.includes("cancel")) {
        // user cancelled, no need to scare them
        return;
      }

      console.log("Google Sign-In error:", error);
      Alert.alert("Google Sign-in failed", "Please try again.");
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
            source={require("../../assets/images/Google.png")}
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
    height: vs(56),
    borderRadius: vs(10),
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: AppColors.button,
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
