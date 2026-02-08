// src/hooks/useAlert.ts
import { s } from "react-native-size-matters";
import { showMessage, MessageOptions } from "react-native-flash-message";

type AlertType = "success" | "danger" | "info" | "warning";

interface AlertOptions {
  message: string;
  type?: AlertType; // default 'info'
  description?: string; // optional subtext
}

const ALERT_COLORS: Record<AlertType, { bg: string; text: string }> = {
  success: { bg: "#4CAF50", text: "#FFFFFF" }, // green
  danger: { bg: "#F44336", text: "#FFFFFF" }, // red
  info: { bg: "#2196F3", text: "#FFFFFF" }, // blue
  warning: { bg: "#FFC107", text: "#000000" }, // yellow
};

export const useAlert = () => {
  const showAlert = ({ message, type = "info", description }: AlertOptions) => {
    const colors = ALERT_COLORS[type];

    const options: MessageOptions = {
      message,
      description,
      type, // needed for icon
      icon: "auto",
      duration: 5000,
      floating: true,
      backgroundColor: colors.bg,
      color: colors.text,
      style: {
        borderRadius: s(12),
        marginHorizontal: s(10),
        paddingVertical: s(12),
        paddingHorizontal: s(15),
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
      },
    };

    showMessage(options);
  };

  return { showAlert };
};
