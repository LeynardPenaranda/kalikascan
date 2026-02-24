import { FC, useState } from "react";
import { StyleSheet, View, Text, ScrollView, Pressable } from "react-native";
import { s } from "react-native-size-matters";
import AppheaderText from "../../components/ui/AppheaderText";
import AppText from "../../components/ui/AppText";
import { CloseEyeIcon, OpenEyeIcon } from "../../assets/icons/icons";
import { AppColors } from "../../styles/colors";
import AppButton from "../../components/ui/AppButton";
import { AuthStackParamList } from "../../types/navigation";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import { useForm } from "react-hook-form";
import AppTextInputController from "../../components/ui/input/AppTextInputController";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "../../config/firebase";
import { useAlert } from "../../hooks/useAlert";
import { useDispatch } from "react-redux";
import { setUserData } from "../../store/reducers/userSlice";
import {
  createUserDocumentIfNotExists,
  getUserDocument,
} from "../../api/fetch-firebase-docs/getUserDocument";
import CustomGoogleButton from "./GoogleSignIn";
import { markUserActive } from "../../api/fetch-firebase-docs/user/updateUserDocProfile";
import PartnershipLogoRow from "../../components/ui/PartnershipLogoRow";

const signUpSchema = yup
  .object({
    username: yup
      .string()
      .required("Username is required")
      .min(3, "Username must be greater than 3 characters"),

    email: yup
      .string()
      .email("Please use a valid email")
      .required("Email is required"),

    password: yup
      .string()
      .required("Password is required")
      .min(8, "Password must be at least 8 characters long")
      .matches(
        /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,}$/,
        "Password must contain letters, numbers, and special characters",
      ),
  })
  .required();

interface Props {}

const SignUpScreen: FC<Props> = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const [isOpenEye, setIsOpenEye] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const { showAlert } = useAlert();
  const dispatch = useDispatch();

  const { control, handleSubmit } = useForm({
    resolver: yupResolver(signUpSchema),
    defaultValues: { username: "", email: "", password: "" },
  });

  const SignUpSaved = async (formData: any) => {
    try {
      setIsLoading(true);

      const email = String(formData?.email ?? "").trim();
      const password = String(formData?.password ?? "");
      const username = String(formData?.username ?? "").trim();

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );

      //  update firebase auth displayName
      if (username) {
        await updateProfile(userCredential.user, {
          displayName: username,
        });
      }

      //  Ensure Firestore doc exists (with default role + admin fields)
      await createUserDocumentIfNotExists(userCredential.user);

      //  Mark active for admin dashboard (Active users today)
      await markUserActive(userCredential.user.uid);

      //  Fetch Firestore user doc (role, banned, etc.)
      const firestoreUser = await getUserDocument(userCredential.user.uid);

      // Optional: if you added banned field and want to block immediately
      if (firestoreUser?.banned) {
        showAlert({
          message: "Account disabled",
          type: "danger",
          description:
            "This account has been disabled by an admin. Please contact support if you think this is a mistake.",
        });
        return;
      }

      //  Dispatch to Redux including role
      dispatch(
        setUserData({
          uid: firestoreUser?.uid || userCredential.user.uid,
          email: firestoreUser?.email || userCredential.user.email,
          displayName:
            firestoreUser?.displayName || userCredential.user.displayName,
          imageUrl: firestoreUser?.photoURL || userCredential.user.photoURL,
          creationTime:
            firestoreUser?.createdAt?.toDate?.()?.toISOString?.() ||
            userCredential.user.metadata.creationTime ||
            new Date().toISOString(),
          role: firestoreUser?.role || "regular",
        }),
      );
    } catch (error: any) {
      let errorMessage = "";
      let descriptionMessage = "";

      switch (error?.code) {
        case "auth/email-already-in-use":
          errorMessage = "Email already in use";
          descriptionMessage =
            "This email is already linked to an existing account. Try signing in instead.";
          break;
        case "auth/invalid-email":
          errorMessage = "Invalid email address";
          descriptionMessage =
            "That email doesn’t look right. Please check the format (example@email.com).";
          break;
        case "auth/weak-password":
          errorMessage = "Weak password";
          descriptionMessage =
            "Your password must be at least 8 characters and include letters, numbers, and symbols.";
          break;
        default:
          errorMessage = "Sign up failed";
          descriptionMessage =
            "Something went wrong while creating your account. Please try again.";
      }

      showAlert({
        message: errorMessage,
        type: "danger",
        description: descriptionMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        <View>
          <PartnershipLogoRow />
          <View style={styles.textContainer}>
            <AppheaderText style={{ fontSize: s(38) }}>
              Join KalikaScan
            </AppheaderText>
            <AppText
              style={{
                fontSize: s(15),
                paddingHorizontal: s(50),
                textAlign: "center",
              }}
            >
              Scan and identify trees and plants around you.
            </AppText>
          </View>

          <View style={styles.formContainer}>
            <View>
              <Text style={styles.inputText}>Username</Text>
              <AppTextInputController
                control={control}
                name="username"
                placeholder="Username"
              />
            </View>

            <View>
              <Text style={styles.inputText}>Email Address</Text>
              <AppTextInputController
                control={control}
                name="email"
                placeholder="Email"
                keyboardType="email-address"
              />
            </View>

            <View>
              <Text style={styles.inputText}>Password</Text>
              <View>
                <AppTextInputController
                  control={control}
                  name="password"
                  placeholder="**********"
                  secureTextEntry={isOpenEye}
                />
                {isOpenEye ? (
                  <CloseEyeIcon
                    onPress={() => setIsOpenEye(!isOpenEye)}
                    style={styles.eyeIcon}
                  />
                ) : (
                  <OpenEyeIcon
                    onPress={() => setIsOpenEye(!isOpenEye)}
                    style={styles.eyeIcon}
                  />
                )}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.btnContainer}>
          <AppButton
            title="Sign Up"
            styleTitle={{ fontSize: s(18) }}
            onPress={handleSubmit(SignUpSaved)}
            isLoading={isLoading}
            loadingText="Signing Up..."
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginVertical: s(5),
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: "#ccc" }} />
            <Text style={{ marginHorizontal: s(10) }}>Or</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "#ccc" }} />
          </View>

          {/* Google Sign in */}
          <CustomGoogleButton />
        </View>

        <View
          style={{
            flexDirection: "row",
            gap: s(5),
            alignSelf: "center",
            paddingVertical: s(10),
          }}
        >
          <AppText style={{ fontSize: s(13) }}>
            Already have an account?
          </AppText>
          <Pressable onPress={() => navigation.navigate("SignInScreen")}>
            <AppText
              style={{
                fontSize: s(13),
                color: AppColors.button,
                fontFamily: "Poppins-Bold",
              }}
            >
              Sign In
            </AppText>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingTop: s(20),
    paddingHorizontal: s(10),
    justifyContent: "space-around",
  },
  textContainer: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: s(10),
  },
  formContainer: {
    width: "100%",
    gap: s(10),
  },
  inputText: {
    color: AppColors.inputText,
    fontSize: s(16),
    marginBottom: s(5),
    paddingHorizontal: s(10),
  },
  eyeIcon: {
    position: "absolute",
    right: s(10),
    top: s(18),
  },
  btnContainer: {
    gap: s(5),
    paddingHorizontal: s(10),
    paddingVertical: s(10),
  },
  allLogoContainer: {
    flexDirection: "row",
    gap: s(5),
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});

export default SignUpScreen;
