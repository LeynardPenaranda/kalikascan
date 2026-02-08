import { FC, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { s } from "react-native-size-matters";
import AppheaderText from "../../components/ui/AppheaderText";
import AppText from "../../components/ui/AppText";

import { CloseEyeIcon, OpenEyeIcon } from "../../assets/icons/icons";
import { AppColors } from "../../styles/colors";
import AppButton from "../../components/ui/AppButton";
import { AuthStackParamList } from "../../types/navigation";
import { NavigationProp, useNavigation } from "@react-navigation/native";
import AppTextInputController from "../../components/ui/input/AppTextInputController";
import { useForm } from "react-hook-form";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth } from "../../config/firebase";
import { useAlert } from "../../hooks/useAlert";
import { useDispatch } from "react-redux";
import { setUserData } from "../../store/reducers/userSlice";
import {
  createUserDocumentIfNotExists,
  getUserDocument,
} from "../../api/fetch-firebase-docs/getUserDocument";
import ForgotPasswordButton from "../../components/ui/ForgotPasswordButton";
import CustomGoogleButton from "./GoogleSignIn";

interface Props {}

const signInSchema = yup
  .object({
    email: yup
      .string()
      .email("Please use a valid email")
      .required("Email is required"),

    password: yup.string().required("Password is required"),
  })
  .required();

const SignInScreen: FC<Props> = (props) => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const [isOpenEye, setIsOpenEye] = useState(true);
  const { showAlert } = useAlert();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSendingForgotPass, setIsSendingForgotPass] = useState(false);

  const { control, handleSubmit } = useForm({
    resolver: yupResolver(signInSchema),
  });

  const dispatch = useDispatch();

  // this handle the reset password
  const handleResetPassword = async (formData: any) => {
    if (!formData.email) {
      showAlert({
        message: "Email required",
        type: "warning",
        description: "Please enter your email address to reset your password.",
      });
      return;
    }

    try {
      setIsSendingForgotPass(true);
      await sendPasswordResetEmail(auth, formData.email);

      showAlert({
        message: "Reset email sent",
        type: "success",
        description:
          "Check your inbox (and SPAM folder). We sent you a link to reset your password.",
      });
    } catch (error: any) {
      let message = "Failed to send reset email.";
      let description = "Please try again later.";

      switch (error.code) {
        case "auth/user-not-found":
          message = "No account found";
          description = "There is no account associated with this email.";
          break;
        case "auth/invalid-email":
          message = "Invalid email";
          description = "Please enter a valid email address.";
          break;
        case "auth/too-many-requests":
          message = "Too many requests";
          description = "Please wait a few minutes before trying again.";
          break;
      }

      showAlert({
        message,
        type: "danger",
        description,
      });
    } finally {
      setIsSendingForgotPass(false);
    }
  };

  // const SignInUser = async (formData: any) => {
  //   try {
  //     setIsLoggingIn(true);
  //     const userCredential = await signInWithEmailAndPassword(
  //       auth,
  //       formData.email,
  //       formData.password,
  //     );

  //     const userData = {
  //       uid: userCredential.user.uid,
  //       email: userCredential.user.email,
  //       displayName: userCredential.user.displayName,
  //       imageUrl: userCredential.user.photoURL,
  //       creationTime: userCredential.user.metadata.creationTime,
  //     };

  //     dispatch(setUserData(userData));
  //   } catch (error: any) {
  //     let errorMessage = "";
  //     let descriptionMessage = "";
  //     switch (error.code) {
  //       case "auth/user-not-found":
  //         errorMessage = "No account found with this email.";
  //         descriptionMessage =
  //           "We couldn’t find an account with this email. Please double-check your email or create a new account.";
  //         break;
  //       case "auth/wrong-password":
  //         errorMessage = "Incorrect credentials. Please try again.";
  //         descriptionMessage =
  //           "Hmm, that credentials doesn’t seem right. Try again carefully or reset it if you forgot.";
  //         break;
  //       case "auth/invalid-email":
  //         errorMessage = "The email address is invalid.";
  //         descriptionMessage =
  //           "That email doesn’t look correct. Please check for typos (example@example.com).";
  //         break;
  //       case "auth/invalid-credential":
  //         errorMessage = "Incorrect credentials. Please try again.";
  //         descriptionMessage =
  //           "Hmm, that credentials doesn’t seem right. Try again carefully or reset it if you forgot.";
  //         break;
  //       case "auth/user-disabled":
  //         errorMessage = "This account has been disabled by an admin.";
  //         descriptionMessage =
  //           "This account is currently disabled. Reach out to support if you think this is a mistake.";
  //         break;
  //         break;
  //       case "auth/too-many-requests":
  //         errorMessage = "Too many attempts. Please try again later.";
  //         descriptionMessage =
  //           "We’ve detected multiple attempts. Please wait a few minutes and try again.";
  //         break;
  //       default:
  //         errorMessage = "An error occurred. Please try again.";
  //         descriptionMessage =
  //           "Something went wrong. Check your credentials carefully and try again.";
  //     }

  //     showAlert({
  //       message: errorMessage,
  //       type: "danger",
  //       description: descriptionMessage,
  //     });
  //   } finally {
  //     setIsLoggingIn(false);
  //   }
  // };

  // This sign in or logged in user when click

  const SignInUser = async (formData: any) => {
    try {
      setIsLoggingIn(true);
      const userCredential = await signInWithEmailAndPassword(
        auth,
        formData.email,
        formData.password,
      );

      // ✅ Ensure doc exists in case user signed up before Firestore integration
      await createUserDocumentIfNotExists(userCredential.user);

      // ✅ Fetch Firestore data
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
    } catch (error: any) {
      let errorMessage = "";
      let descriptionMessage = "";
      switch (error.code) {
        case "auth/user-not-found":
          errorMessage = "No account found with this email.";
          descriptionMessage =
            "We couldn’t find an account with this email. Please double-check your email or create a new account.";
          break;
        case "auth/wrong-password":
          errorMessage = "Incorrect credentials. Please try again.";
          descriptionMessage =
            "Hmm, that credentials doesn’t seem right. Try again carefully or reset it if you forgot.";
          break;
        case "auth/invalid-email":
          errorMessage = "The email address is invalid.";
          descriptionMessage =
            "That email doesn’t look correct. Please check for typos (example@example.com).";
          break;
        case "auth/invalid-credential":
          errorMessage = "Incorrect credentials. Please try again.";
          descriptionMessage =
            "Hmm, that credentials doesn’t seem right. Try again carefully or reset it if you forgot.";
          break;
        case "auth/user-disabled":
          errorMessage = "This account has been disabled by an admin.";
          descriptionMessage =
            "This account is currently disabled. Reach out to support if you think this is a mistake.";
          break;
          break;
        case "auth/too-many-requests":
          errorMessage = "Too many attempts. Please try again later.";
          descriptionMessage =
            "We’ve detected multiple attempts. Please wait a few minutes and try again.";
          break;
        default:
          errorMessage = "An error occurred. Please try again.";
          descriptionMessage =
            "Something went wrong. Check your credentials carefully and try again.";
      }

      showAlert({
        message: errorMessage,
        type: "danger",
        description: descriptionMessage,
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        <View>
          <View style={styles.textContainer}>
            <AppheaderText style={{ fontSize: s(38) }}>
              Welcome Back!
            </AppheaderText>
            <AppText
              style={{
                fontSize: s(15),
                paddingHorizontal: s(50),
                textAlign: "center",
              }}
            >
              Continue exploring nature with KalikaScan.
            </AppText>
          </View>
          <View style={styles.formContainer}>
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
          <View
            style={{
              alignItems: "flex-end",
              paddingHorizontal: s(10),
              marginTop: s(5),
            }}
          >
            <ForgotPasswordButton
              handleResetPassword={handleSubmit(handleResetPassword)}
            />
          </View>
        </View>
        <View style={styles.btnContainer}>
          <AppButton
            title="Sign In"
            styleTitle={{ fontSize: s(18) }}
            onPress={handleSubmit(SignInUser)}
            isLoading={isLoggingIn}
            loadingText="Signing In.."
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
        <View style={{ flexDirection: "row", gap: s(5), alignSelf: "center" }}>
          <AppText style={{ fontSize: s(13) }}>Don't have an account?</AppText>
          <Pressable onPress={() => navigation.navigate("SignUpScreen")}>
            <AppText
              style={{
                fontSize: s(13),
                color: AppColors.button,
                fontFamily: "Poppins-Bold",
              }}
            >
              Sign Up
            </AppText>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: s(20),
    paddingHorizontal: s(10),
    justifyContent: "space-around",
  },
  textContainer: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: s(20),
    gap: s(20),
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
});

export default SignInScreen;
