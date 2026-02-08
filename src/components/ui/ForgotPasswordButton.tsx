import { useState, useEffect } from "react";
import { View, Text, ActivityIndicator, Pressable } from "react-native";
import { s } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";

const ForgotPasswordButton = ({
  handleResetPassword,
}: {
  handleResetPassword: any;
}) => {
  const [isSending, setIsSending] = useState(false);
  const [timer, setTimer] = useState(0); // cooldown timer

  useEffect(() => {
    if (timer <= 0) return; // nothing to do if timer is 0

    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval); // cleanup on unmount
  }, [timer]);

  const onPress = async () => {
    if (timer > 0) return; // safety, should not trigger
    setIsSending(true);
    try {
      await handleResetPassword();
      setTimer(30); // start 30-second cooldown
    } finally {
      setIsSending(false);
    }
  };

  return (
    <View
      style={{
        alignItems: "flex-end",
        paddingHorizontal: s(10),
        marginTop: s(5),
      }}
    >
      {isSending || timer > 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: s(5) }}>
          <ActivityIndicator size="small" color={AppColors.button} />
          <Text style={{ color: AppColors.button, fontSize: s(14) }}>
            {isSending
              ? "Sending Forgot Password"
              : `Check your EMAIL - Please wait ${timer}s to resend`}
          </Text>
        </View>
      ) : (
        <Pressable onPress={onPress}>
          <Text style={{ color: AppColors.button, fontSize: s(14) }}>
            Forgot password?
          </Text>
        </Pressable>
      )}
    </View>
  );
};

export default ForgotPasswordButton;
