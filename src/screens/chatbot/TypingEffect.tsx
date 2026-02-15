// screens/chatbot/TypingEffect.tsx
import React, { FC, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, TextStyle, StyleProp } from "react-native";

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
  speedMs?: number; // base speed
  runId: string; // ✅ rerun only when this changes
}

/**
 * ✅ Tokenize while preserving newline blocks.
 * Produces tokens like: ["Hello", "world", "\n\n", "Next", "sentence"]
 */
function tokenizePreserveNewlines(input: string) {
  const t = String(input ?? "");
  if (!t.trim()) return [];

  const parts = t.split(/(\n+)/g);
  const tokens: string[] = [];

  for (const p of parts) {
    if (!p) continue;

    if (p.startsWith("\n")) {
      tokens.push(p); // "\n" or "\n\n"
      continue;
    }

    const words = p.split(/\s+/g).filter(Boolean);
    tokens.push(...words);
  }

  return tokens;
}

/**
 * ✅ Build text efficiently:
 * - newline tokens append directly
 * - words get a space unless previous char is newline/space
 */
function appendToken(prev: string, token: string) {
  if (!token) return prev;

  if (token.startsWith("\n")) {
    return prev + token;
  }

  const needsSpace =
    prev.length > 0 && !prev.endsWith("\n") && !prev.endsWith(" ");
  return needsSpace ? `${prev} ${token}` : `${prev}${token}`;
}

const TypingEffect: FC<Props> = ({ text, style, speedMs = 60, runId }) => {
  const [displayText, setDisplayText] = useState("");

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelledRef = useRef(false);

  const tokens = useMemo(() => tokenizePreserveNewlines(text), [text]);

  // ✅ Adaptive behavior (big performance win)
  const config = useMemo(() => {
    const count = tokens.length;

    // If very short, just show instantly (no heavy animated typing)
    if (count <= 18) return { instant: true, tickMs: 0, step: 0 };

    // For medium/long texts: type multiple tokens per tick
    // This reduces re-render frequency A LOT.
    const step = count > 220 ? 6 : count > 140 ? 4 : count > 80 ? 3 : 2;

    // Slow down a bit for long texts so it still “feels” like typing
    const tickMs =
      count > 220
        ? Math.max(speedMs, 70)
        : count > 140
          ? Math.max(speedMs, 65)
          : Math.max(speedMs, 55);

    return { instant: false, tickMs, step };
  }, [tokens.length, speedMs]);

  useEffect(() => {
    // stop any prior run
    cancelledRef.current = false;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // reset on new run
    setDisplayText("");

    if (tokens.length === 0) return;

    // ✅ instant mode for short replies
    if (config.instant) {
      // join tokens with correct spacing/newlines
      let out = "";
      for (const tk of tokens) out = appendToken(out, tk);
      setDisplayText(out);
      return;
    }

    // show first chunk immediately
    let index = 0;
    let current = "";

    const pushChunk = () => {
      const end = Math.min(tokens.length, index + config.step);
      for (; index < end; index++) {
        current = appendToken(current, tokens[index]);
      }
      setDisplayText(current);

      if (index >= tokens.length && intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    // first paint
    pushChunk();

    intervalRef.current = setInterval(() => {
      if (cancelledRef.current) return;
      pushChunk();
    }, config.tickMs);

    return () => {
      cancelledRef.current = true;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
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
