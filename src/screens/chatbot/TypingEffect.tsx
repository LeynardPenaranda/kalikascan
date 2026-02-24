// screens/chatbot/TypingEffect.tsx
import React, { FC, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, TextStyle, StyleProp } from "react-native";

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
  speedMs?: number;
  speedMultiplier?: number;
  runId: string;
}

function tokenizePreserveNewlines(input: string) {
  const t = String(input ?? "");
  if (!t.trim()) return [];

  const parts = t.split(/(\n+)/g);
  const tokens: string[] = [];

  for (const p of parts) {
    if (!p) continue;

    if (p.startsWith("\n")) {
      tokens.push(p);
      continue;
    }

    const words = p.split(/\s+/g).filter(Boolean);
    tokens.push(...words);
  }

  return tokens;
}

function appendToken(prev: string, token: string) {
  if (!token) return prev;
  if (token.startsWith("\n")) return prev + token;

  const needsSpace =
    prev.length > 0 && !prev.endsWith("\n") && !prev.endsWith(" ");
  return needsSpace ? `${prev} ${token}` : `${prev}${token}`;
}

const TypingEffect: FC<Props> = ({
  text,
  style,
  speedMs = 60,
  speedMultiplier = 2,
  runId,
}) => {
  const [displayText, setDisplayText] = useState("");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  const tokens = useMemo(() => tokenizePreserveNewlines(text), [text]);

  const config = useMemo(() => {
    const count = tokens.length;

    if (count <= 18) return { instant: true, tickMs: 0, step: 0 };

    // Keep it consistently “typing-like”
    const step = 1; // 👈 important: 1 token per tick = smoothest

    const baseTick =
      count > 220
        ? Math.max(speedMs, 120)
        : count > 140
          ? Math.max(speedMs, 110)
          : count > 80
            ? Math.max(speedMs, 100)
            : Math.max(speedMs, 90);

    const tickMs = Math.round(baseTick * speedMultiplier);

    return { instant: false, tickMs, step };
  }, [tokens.length, speedMs, speedMultiplier]);

  useEffect(() => {
    cancelledRef.current = false;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setDisplayText("");
    if (tokens.length === 0) return;

    if (config.instant) {
      let out = "";
      for (const tk of tokens) out = appendToken(out, tk);
      setDisplayText(out);
      return;
    }

    let index = 0;
    let current = "";

    const tick = () => {
      if (cancelledRef.current) return;

      const end = Math.min(tokens.length, index + config.step);
      for (; index < end; index++) {
        current = appendToken(current, tokens[index]);
      }
      setDisplayText(current);

      if (index < tokens.length) {
        timerRef.current = setTimeout(tick, config.tickMs);
      }
    };

    // start
    tick();

    return () => {
      cancelledRef.current = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [runId, tokens, config.instant, config.step, config.tickMs]);

  return <Text style={[styles.text, style]}>{displayText}</Text>;
};

const styles = StyleSheet.create({
  text: {
    fontFamily: "Poppins-Medium",
    color: "white",
  },
});

export default TypingEffect;
