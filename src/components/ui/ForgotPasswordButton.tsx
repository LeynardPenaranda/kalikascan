import { useState, useEffect, useMemo } from "react";
import { View, Text, ActivityIndicator, Pressable } from "react-native";
import { s } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";

type Props = {
  handleResetPassword: () => Promise<void> | void;

  //  NEW: disable if email is empty (or parent wants to block)
  disabled?: boolean;

  //  optional: allow parent to force loading state
  loading?: boolean;

  //  optional: customize cooldown seconds
  cooldownSeconds?: number;
};

const ForgotPasswordButton = ({
  handleResetPassword,
  disabled = false,
  loading,
  cooldownSeconds = 30,
}: Props) => {
  const [isSending, setIsSending] = useState(false);
  const [timer, setTimer] = useState(0);

  // If parent passes loading, it wins. Otherwise use internal isSending.
  const isBusy = useMemo(() => {
    return typeof loading === "boolean" ? loading : isSending;
  }, [loading, isSending]);

  useEffect(() => {
    if (timer <= 0) return;

    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timer]);

  const onPress = async () => {
    //  disabled if no email, already sending, or in cooldown
    if (disabled || isBusy || timer > 0) return;

    setIsSending(true);
    try {
      await handleResetPassword();
      setTimer(cooldownSeconds);
    } finally {
      setIsSending(false);
    }
  };

  //  Final disabled state:
  // - parent disabled (no email)
  // - sending
  // - cooldown
  const isDisabled = disabled || isBusy || timer > 0;

  return (
    <View
      style={{
        alignItems: "flex-end",
        paddingHorizontal: s(10),
        marginTop: s(5),
      }}
    >
      {isBusy || timer > 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: s(5) }}>
          <ActivityIndicator size="small" color={AppColors.button} />
          <Text style={{ color: AppColors.button, fontSize: s(14) }}>
            {isBusy
              ? "Sending forgot password..."
              : `Check your email — wait ${timer}s to resend`}
          </Text>
        </View>
      ) : (
        <Pressable
          onPress={onPress}
          disabled={isDisabled}
          style={{ opacity: isDisabled ? 0.5 : 1 }}
        >
          <Text style={{ color: AppColors.button, fontSize: s(14) }}>
            Forgot password?
          </Text>
        </Pressable>
      )}
    </View>
  );
};

export default ForgotPasswordButton;
