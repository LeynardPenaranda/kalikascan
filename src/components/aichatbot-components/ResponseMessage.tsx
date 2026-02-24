// components/aichatbot-components/ResponseMessage.tsx
import React, { FC, memo, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View, Text, Image, Animated } from "react-native";
import { s, vs } from "react-native-size-matters";
import { AppColors } from "../../styles/colors";
import TypingEffect from "../../screens/chatbot/TypingEffect";

interface Props {
  messageId: string;
  message: string;
  isSkeleton?: boolean;
  animateTyping?: boolean;
}

// ✅ same readability rules as FlorinScreen
function formatReadable(text: string) {
  let t = String(text ?? "");

  t = t
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  t = t.replace(/\n{3,}/g, "\n\n");

  const abbreviations = [
    "e.g.",
    "i.e.",
    "Mr.",
    "Mrs.",
    "Ms.",
    "Dr.",
    "Prof.",
    "Sr.",
    "Jr.",
  ];
  const token = "§§";

  abbreviations.forEach((a) => {
    const safe = a.replace(/\./g, token);
    t = t.split(a).join(safe);
  });

  // ✅ add spacing after sentences (blank line) ONLY for '.' and '!'
  t = t.replace(/([.!])\s+(?=[A-Z0-9])/g, "$1\n\n");

  abbreviations.forEach((a) => {
    const safe = a.replace(/\./g, token);
    t = t.split(safe).join(a);
  });

  return t.trim();
}

// ✅ remove final trailing question mark only if it ends the whole message
function removeEndingQuestionMark(text: string) {
  return String(text ?? "").replace(/\?\s*$/, "");
}

const ResponseMessageComponent: FC<Props> = ({
  messageId,
  message,
  isSkeleton,
  animateTyping,
}) => {
  const opacity = useRef(new Animated.Value(0.35)).current;

  const prettyMessage = useMemo(
    () => removeEndingQuestionMark(formatReadable(message)),
    [message],
  );

  useEffect(() => {
    if (!isSkeleton) return;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [isSkeleton, opacity]);

  return (
    <View style={styles.container}>
      <View style={styles.innerContainer}>
        <Image
          source={require("../../assets/ai/Florin.png")}
          style={styles.floringImage}
        />

        <View style={styles.messageContainer}>
          {isSkeleton ? (
            <View style={{ gap: vs(8) }}>
              <Animated.View
                style={[styles.skelLine, { width: "80%", opacity }]}
              />
              <Animated.View
                style={[styles.skelLine, { width: "92%", opacity }]}
              />
              <Animated.View
                style={[styles.skelLine, { width: "65%", opacity }]}
              />
            </View>
          ) : animateTyping ? (
            <TypingEffect
              runId={messageId}
              text={prettyMessage}
              style={styles.messageText}
              speedMs={60}
            />
          ) : (
            <Text style={styles.messageText}>{prettyMessage}</Text>
          )}
        </View>
      </View>
    </View>
  );
};

const ResponseMessage = memo(ResponseMessageComponent, (prev, next) => {
  return (
    prev.messageId === next.messageId &&
    prev.message === next.message &&
    prev.isSkeleton === next.isSkeleton &&
    prev.animateTyping === next.animateTyping
  );
});

export default ResponseMessage;

const styles = StyleSheet.create({
  container: {
    marginVertical: vs(4),
    paddingHorizontal: s(8),
  },
  innerContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: s(6),
    position: "relative",
  },
  floringImage: {
    width: s(40),
    height: vs(40),
    borderRadius: 20,
    marginBottom: vs(10),
    position: "absolute",
    top: -20,
    zIndex: 1,
  },
  messageContainer: {
    flex: 1,
    backgroundColor: AppColors.responseMessage,
    borderTopRightRadius: s(20),
    borderBottomRightRadius: s(20),
    borderBottomLeftRadius: s(20),
    paddingHorizontal: s(12),
    paddingVertical: vs(10),
    maxWidth: "85%",
    marginLeft: s(40),
  },
  messageText: {
    fontSize: s(16),
    color: "white",
    fontFamily: "Poppins-Medium",
    lineHeight: vs(18),
  },
  skelLine: {
    height: vs(12),
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
});
