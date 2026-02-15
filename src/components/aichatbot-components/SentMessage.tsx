import React, { FC, memo, useMemo } from "react";
import { StyleSheet, View, Text } from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";

interface Props {
  message: string;
}

// optional readability formatting (safe + cheap)
function formatUserMessage(text: string) {
  return String(text ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
}

const SentMessageComponent: FC<Props> = ({ message }) => {
  const pretty = useMemo(() => formatUserMessage(message), [message]);

  return (
    <View style={styles.container}>
      <View style={styles.messageContainer}>
        <Text style={styles.textMessage}>{pretty}</Text>
      </View>
    </View>
  );
};

/**
 *  Memoize to prevent unnecessary re-renders
 */
const SentMessage = memo(SentMessageComponent, (prev, next) => {
  return prev.message === next.message;
});

export default SentMessage;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginVertical: vs(4),
  },
  messageContainer: {
    backgroundColor: AppColors.sentMessage,
    borderTopLeftRadius: s(20),
    borderBottomLeftRadius: s(20),
    borderBottomRightRadius: s(20),
    maxWidth: "80%",
    padding: s(12),
    marginRight: s(5),
  },
  textMessage: {
    fontSize: s(16),
    color: "white",
    fontFamily: "Poppins-Medium",
    lineHeight: vs(22),
  },
});
