import React, {
  FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  StyleSheet,
  View,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Text,
  Platform,
  Keyboard,
  ListRenderItem,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  NavigationProp,
  useNavigation,
  useRoute,
  useFocusEffect,
  RouteProp,
} from "@react-navigation/native";
import { s, vs } from "react-native-size-matters";

import AIHeader from "../../components/aichatbot-components/AIHeader";
import SentMessage from "../../components/aichatbot-components/SentMessage";
import ResponseMessage from "../../components/aichatbot-components/ResponseMessage";
import ChatInput from "./ChatInput";
import { AppColors } from "../../styles/colors";

import SuggestionChips from "../../components/aichatbot-components/SuggestionChips";
import {
  askFlorinStream,
  getFlorinConversation,
  deleteFlorinConversation,
  FlorinApiError,
} from "../../api/florinChat";

import type {
  PlantIdConversationMessage,
  PlantIdConversationResponse,
} from "../../types/florin";
import type {
  AuthStackParamList,
  FlorinMode,
  FlorinHealthContext,
  ConfidenceInfo,
} from "../../types/navigation";

export type ChatMessageType = "question" | "answer";

export interface ChatMessage {
  id: string;
  content: string;
  type: ChatMessageType;
  created: string;
  isSkeleton?: boolean;
  animateTyping?: boolean;
}

function normalizeProbability(raw: any): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const normalized = raw > 1 ? raw / 100 : raw;
  return Math.max(0, Math.min(1, normalized));
}

function getConfidence(p?: number | null): ConfidenceInfo {
  if (typeof p !== "number") return null;

  const clamped = Math.max(0, Math.min(1, p));
  const percent = Math.round(clamped * 100);

  if (clamped >= 0.85)
    return {
      value: clamped,
      percent,
      label: "High",
      color: "#2E7D32",
      bg: "#E8F5E9",
      border: "#C8E6C9",
    };

  if (clamped >= 0.6)
    return {
      value: clamped,
      percent,
      label: "Medium",
      color: "#F9A825",
      bg: "#FFF8E1",
      border: "#FFECB3",
    };

  return {
    value: clamped,
    percent,
    label: "Low",
    color: "#C62828",
    bg: "#FFEBEE",
    border: "#FFCDD2",
  };
}

// emoji guard
function hasEmoji(text: string) {
  return /[\u{1F300}-\u{1FAFF}]/u.test(text);
}
function ensureEmoji(text: string) {
  const t = (text ?? "").trim();
  if (!t) return t;
  if (hasEmoji(t)) return t;
  return `${t} 🌿`;
}

// readability formatting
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

  // paragraph breaks after sentence end
  t = t.replace(/([.!?])\s+(?=[A-Z0-9\u{1F300}-\u{1FAFF}])/gu, "$1\n\n");

  abbreviations.forEach((a) => {
    const safe = a.replace(/\./g, token);
    t = t.split(safe).join(a);
  });

  return t.trim();
}

/**
 *  Removes stray trailing '?' from statements while keeping real questions.
 * - Keeps URLs / code-ish lines unchanged
 * - Keeps '?' if the line looks like a real question
 */
function sanitizeQuestionMarks(text: string) {
  const lines = String(text ?? "").split("\n");

  const cleaned = lines.map((line) => {
    const s = line.trim();
    if (!s) return line;

    // Don’t touch URLs / code fences / bullet lines
    if (/https?:\/\/\S+/i.test(s)) return line;
    if (/^```/.test(s)) return line;
    if (/^[-*]\s/.test(s)) return line;

    if (s.endsWith("?")) {
      const lower = s.toLowerCase();

      const looksLikeQuestion =
        /^(who|what|when|where|why|how|can|could|would|should|is|are|do|does|did|will|may|might)\b/.test(
          lower,
        ) ||
        /\b(any|which|or)\b.*\?$/.test(lower) ||
        /\bplease\b.*\?$/.test(lower);

      if (!looksLikeQuestion) {
        // remove ONLY the trailing question mark
        return line.replace(/\?\s*$/, "");
      }
    }

    return line;
  });

  return cleaned.join("\n");
}

function toUiMessages(messages: PlantIdConversationMessage[]): ChatMessage[] {
  return messages.map((m, idx) => ({
    id: `${m.created}_${idx}`,
    content: sanitizeQuestionMarks(formatReadable(m.content)),
    type: m.type,
    created: m.created,
    animateTyping: false,
  }));
}

function buildIntro(params: {
  mode: FlorinMode;
  plantName?: string | null;
  topDiseaseName?: string | null;
}) {
  if (params.mode === "health") {
    const disease = params.topDiseaseName?.trim();
    return ensureEmoji(
      formatReadable(
        `Hi, I’m Florin 🌿 I can help you understand this health assessment and what to do next.\n\n${
          disease
            ? `Detected topic: ${disease}.`
            : "Share what you’re seeing and I’ll guide you."
        }\n\nTap a chip above or type your question anytime.`,
      ),
    );
  }

  const name = params.plantName?.trim() || "this plant";
  return ensureEmoji(
    formatReadable(
      `Hi, I’m Florin 🌿 I’ll guide you through details about ${name} such as identification, care, and possible uses.\n\nTap a chip above or type your message whenever you're ready.`,
    ),
  );
}

const FlorinScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const route = useRoute<RouteProp<AuthStackParamList, "FlorinScreen">>();
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  const accessToken: string | null = route.params?.accessToken ?? null;
  const mode: FlorinMode = (route.params?.mode ?? "plant") as FlorinMode;

  const plantName: string | null = route.params?.plantName ?? null;
  const confidence = route.params?.confidence ?? null;

  const healthContext: FlorinHealthContext | null =
    (route.params as any)?.healthContext ?? null;

  const topDiseaseName = healthContext?.topDiseaseName ?? null;

  const introMsg: ChatMessage = useMemo(() => {
    return {
      id: "intro",
      type: "answer",
      created: new Date().toISOString(),
      content: buildIntro({ mode, plantName, topDiseaseName }),
      animateTyping: false,
    };
  }, [mode, plantName, topDiseaseName]);

  const [messageData, setMessageData] = useState<ChatMessage[]>([introMsg]);
  const [msgInput, setMsgInput] = useState("");
  const [sending, setSending] = useState(false);

  const sendingRef = useRef(false);
  const [keyboardH, setKeyboardH] = useState(0);

  const [limitReached, setLimitReached] = useState(false);
  const hasHistoryRef = useRef(false);

  // Plant low confidence warning
  const [showLowConfidence, setShowLowConfidence] = useState(false);
  const dismissedLowConfidenceRef = useRef(false);

  // Health low confidence warning
  const [showHealthLow, setShowHealthLow] = useState(false);
  const dismissedHealthLowRef = useRef(false);

  useEffect(() => {
    // keep intro synced
    setMessageData((prev) => {
      if (prev.length && prev[0]?.id === "intro")
        return [introMsg, ...prev.slice(1)];
      return [introMsg, ...prev];
    });
  }, [introMsg]);

  useEffect(() => {
    if (mode !== "plant") {
      setShowLowConfidence(false);
      return;
    }
    const isLow = confidence?.label === "Low";
    if (isLow && !dismissedLowConfidenceRef.current) setShowLowConfidence(true);
    else setShowLowConfidence(false);
  }, [confidence?.label, mode]);

  useEffect(() => {
    if (mode !== "health") {
      setShowHealthLow(false);
      return;
    }

    const isHealthy = healthContext?.isHealthyBinary === true;
    const p = isHealthy
      ? healthContext?.isHealthyProbability
      : healthContext?.topDiseaseProbability;

    const conf = getConfidence(typeof p === "number" ? p : null);

    if (conf?.label === "Low" && !dismissedHealthLowRef.current)
      setShowHealthLow(true);
    else setShowHealthLow(false);
  }, [
    mode,
    healthContext?.isHealthyBinary,
    healthContext?.isHealthyProbability,
    healthContext?.topDiseaseProbability,
  ]);

  const canChat = useMemo(
    () => typeof accessToken === "string" && accessToken.length > 0,
    [accessToken],
  );

  const chatDisabled = sending || limitReached;

  const reversedData = useMemo(() => [...messageData].reverse(), [messageData]);

  const [isNearBottom, setIsNearBottom] = useState(true);
  const isNearBottomRef = useRef(true);
  const setNearBottom = (v: boolean) => {
    isNearBottomRef.current = v;
    setIsNearBottom(v);
  };

  const scrollToBottom = useCallback((animated = true) => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated });
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardH(e.endCoordinates?.height ?? 0);
      if (isNearBottomRef.current)
        requestAnimationFrame(() => scrollToBottom(true));
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardH(0),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollToBottom]);

  const contextLabel = mode === "health" ? "this assessment" : "this plant";

  const loadConversation = useCallback(async () => {
    if (!canChat || !accessToken) {
      setMessageData([introMsg]);
      setLimitReached(false);
      hasHistoryRef.current = false;
      return;
    }

    try {
      setLimitReached(false);

      const loadId = `load_${Date.now()}`;
      setMessageData([
        introMsg,
        {
          id: loadId,
          type: "answer",
          created: new Date().toISOString(),
          content: "",
          isSkeleton: true,
          animateTyping: false,
        },
      ]);

      const data: PlantIdConversationResponse =
        await getFlorinConversation(accessToken);

      const msgs = Array.isArray(data?.messages) ? data.messages : [];
      const ui = msgs.length ? toUiMessages(msgs) : [];

      setMessageData(ui.length ? [introMsg, ...ui] : [introMsg]);
      hasHistoryRef.current = ui.length > 0;

      requestAnimationFrame(() => scrollToBottom(false));
      setNearBottom(true);
    } catch (err: any) {
      if (err instanceof FlorinApiError && err.code === "LIMIT_REACHED") {
        setLimitReached(true);
        setMessageData([
          introMsg,
          {
            id: `limit_${Date.now()}`,
            type: "answer",
            created: new Date().toISOString(),
            content: sanitizeQuestionMarks(
              formatReadable(
                ensureEmoji(
                  `You’ve reached today’s chat limit for ${contextLabel}.\n\nYou can still view your previous messages above. Try again later, or reset the conversation if you want to start fresh.`,
                ),
              ),
            ),
            animateTyping: false,
          },
        ]);
        requestAnimationFrame(() => scrollToBottom(false));
        setNearBottom(true);
        return;
      }

      setMessageData([introMsg]);
      setLimitReached(false);
      hasHistoryRef.current = false;
      requestAnimationFrame(() => scrollToBottom(false));
      setNearBottom(true);
    }
  }, [accessToken, canChat, scrollToBottom, introMsg, contextLabel]);

  useFocusEffect(
    useCallback(() => {
      loadConversation();
    }, [loadConversation]),
  );

  const prevLenRef = useRef(messageData.length);
  useEffect(() => {
    const prevLen = prevLenRef.current;
    if (messageData.length > prevLen && isNearBottomRef.current) {
      requestAnimationFrame(() => scrollToBottom(true));
    }
    prevLenRef.current = messageData.length;
  }, [messageData.length, scrollToBottom]);

  const sendQuestion = useCallback(
    async (questionText: string) => {
      const q = questionText.trim();
      if (!q) return;
      if (!canChat || !accessToken) return;
      if (limitReached) return;

      if (sendingRef.current) return;
      sendingRef.current = true;
      setSending(true);

      const userMsg: ChatMessage = {
        id: `q_${Date.now()}`,
        content: q,
        type: "question",
        created: new Date().toISOString(),
      };

      const streamId = `stream_${Date.now()}`;
      const skeletonMsg: ChatMessage = {
        id: streamId,
        type: "answer",
        created: new Date().toISOString(),
        content: "",
        isSkeleton: true,
        animateTyping: false,
      };

      setMessageData((prev) => [...prev, userMsg, skeletonMsg]);

      try {
        let buffer = "";

        await askFlorinStream({
          accessToken,
          question: q,
          isFirstMessage: !hasHistoryRef.current,
          onDelta: (delta) => {
            const d = String(delta ?? "");
            if (d.trim() === "[DONE]") return;
            buffer += d;
          },
        });

        hasHistoryRef.current = true;

        const finalText = sanitizeQuestionMarks(
          formatReadable(
            ensureEmoji(buffer.trim() ? buffer : "Done (no text received)"),
          ),
        );

        setMessageData((prev) =>
          prev.map((m) =>
            m.id === streamId
              ? {
                  ...m,
                  isSkeleton: false,
                  content: finalText,
                  animateTyping: true,
                }
              : m,
          ),
        );
      } catch (err: any) {
        if (err instanceof FlorinApiError && err.code === "LIMIT_REACHED") {
          setLimitReached(true);

          setMessageData((prev) =>
            prev.map((m) =>
              m.id === streamId
                ? {
                    ...m,
                    isSkeleton: false,
                    content: sanitizeQuestionMarks(
                      formatReadable(
                        ensureEmoji(
                          `You’ve reached the chat limit for ${contextLabel}.\n\nYou can view your previous conversation, and try again later.`,
                        ),
                      ),
                    ),
                    animateTyping: false,
                  }
                : m,
            ),
          );
        } else if (err instanceof FlorinApiError && err.code === "NOT_FOUND") {
          setMessageData([introMsg]);
          setLimitReached(false);
          hasHistoryRef.current = false;
        } else {
          setMessageData((prev) => [
            ...prev.filter((m) => m.id !== streamId),
            {
              id: `err_${Date.now()}`,
              type: "answer",
              created: new Date().toISOString(),
              content: "Oops—something failed 😅 Please try again.",
              animateTyping: false,
            },
          ]);
        }
      } finally {
        setSending(false);
        sendingRef.current = false;
      }
    },
    [accessToken, canChat, limitReached, introMsg, contextLabel],
  );

  const onMessageSent = useCallback(async () => {
    const q = msgInput.trim();
    if (!q) return;
    setMsgInput("");
    await sendQuestion(q);
  }, [msgInput, sendQuestion]);

  const onResetConversation = useCallback(async () => {
    if (!accessToken) return;
    try {
      setSending(true);
      await deleteFlorinConversation(accessToken);
      setLimitReached(false);
      hasHistoryRef.current = false;
      setMessageData([introMsg]);
      requestAnimationFrame(() => scrollToBottom(false));
      setNearBottom(true);
    } catch {
      // ignore
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
  }, [accessToken, scrollToBottom, introMsg]);

  const renderItem: ListRenderItem<ChatMessage> = useCallback(({ item }) => {
    if (item.type === "question") return <SentMessage message={item.content} />;

    return (
      <ResponseMessage
        messageId={item.id}
        message={item.content}
        isSkeleton={item.isSkeleton}
        animateTyping={item.animateTyping}
      />
    );
  }, []);

  const keyExtractor = useCallback((item: ChatMessage) => item.id, []);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset } = e.nativeEvent;
    const nearBottom = contentOffset.y < 120;
    if (nearBottom !== isNearBottomRef.current) setNearBottom(nearBottom);
  }, []);

  if (!accessToken) {
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={30} color="white" />
          </TouchableOpacity>
        </View>

        <View style={styles.emptyWrap}>
          <Ionicons name="leaf-outline" size={44} color="#2E7D32" />
          <Text style={styles.emptyTitle}>Scan required 📸🌿</Text>
          <Text style={styles.emptySub}>
            Choose a plant scan or health assessment card to start chatting.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={30} color="white" />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: AppColors.BG }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? vs(70) : 0}
        >
          <AIHeader />

          {/* LIMIT REACHED BANNER */}
          {limitReached && (
            <View style={styles.limitWrap}>
              <View style={styles.limitLeft}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color="#8E3B00"
                />
                <Text style={styles.limitText}>
                  Chat limit reached for {contextLabel}. Try again later, or
                  reset the conversation.
                </Text>
              </View>

              <TouchableOpacity
                onPress={onResetConversation}
                disabled={sending}
                style={[styles.limitResetBtn, sending && { opacity: 0.6 }]}
              >
                <Ionicons name="refresh" size={16} color="#8E3B00" />
                <Text style={styles.limitResetText}>Reset</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* HEALTH LOW CONFIDENCE BANNER */}
          {mode === "health" && showHealthLow && (
            <View style={styles.healthLowWrap}>
              <View style={styles.healthLowLeft}>
                <Ionicons name="warning-outline" size={18} color="#C62828" />
                <Text style={styles.healthLowText}>
                  Low confidence on this health assessment, so the result may be
                  inaccurate. Consider rescanning with clearer lighting and
                  closer focus. 📸🩺
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => {
                  dismissedHealthLowRef.current = true;
                  setShowHealthLow(false);
                }}
                style={styles.healthLowClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color="#C62828" />
              </TouchableOpacity>
            </View>
          )}

          {/* PLANT LOW CONFIDENCE BANNER */}
          {mode === "plant" &&
            showLowConfidence &&
            confidence?.label === "Low" && (
              <View style={styles.lowConfidenceWrap}>
                <View style={styles.lowConfidenceLeft}>
                  <Ionicons name="warning-outline" size={18} color="#C62828" />
                  <Text style={styles.lowConfidenceText}>
                    Low confidence: this scan may not match the real plant, so
                    details may be inaccurate. Try rescanning with clearer
                    lighting and multiple angles. 📸🌿
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    dismissedLowConfidenceRef.current = true;
                    setShowLowConfidence(false);
                  }}
                  style={styles.lowConfidenceClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={18} color="#C62828" />
                </TouchableOpacity>
              </View>
            )}

          {/* IMPORTANT: your SuggestionChips must accept these props */}
          <SuggestionChips
            mode={mode}
            plantName={plantName}
            healthContext={healthContext}
            onPick={sendQuestion}
          />

          <View style={{ flex: 1 }}>
            <FlatList
              ref={flatListRef}
              inverted
              data={reversedData}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              keyboardShouldPersistTaps="handled"
              onScroll={onScroll}
              scrollEventThrottle={16}
              contentContainerStyle={{
                paddingBottom:
                  vs(12) + (Platform.OS === "android" ? keyboardH : 0),
                flexGrow: 1,
              }}
              removeClippedSubviews={Platform.OS === "android"}
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={7}
              updateCellsBatchingPeriod={50}
            />

            {!isNearBottom && (
              <TouchableOpacity
                activeOpacity={0.9}
                style={styles.scrollToBottomBtn}
                onPress={() => {
                  setNearBottom(true);
                  scrollToBottom(true);
                }}
              >
                <Ionicons name="chevron-down" size={18} color="white" />
                <Text style={styles.scrollToBottomText}>New messages</Text>
              </TouchableOpacity>
            )}
          </View>

          <ChatInput
            messageValue={msgInput}
            setMessageValue={setMsgInput}
            onMessageSent={onMessageSent}
            disabled={chatDisabled}
          />
        </KeyboardAvoidingView>
      </View>
    </View>
  );
};

export default FlorinScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.BG },
  topBar: {
    height: vs(56),
    justifyContent: "space-between",
    alignItems: "center",
    flexDirection: "row",
    position: "absolute",
    zIndex: 2,
    width: "100%",
    paddingHorizontal: s(10),
  },
  backBtn: { width: s(60), justifyContent: "center" },
  content: { flex: 1, backgroundColor: AppColors.BG },

  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: s(18),
    gap: 10,
  },
  emptyTitle: { fontSize: s(16), fontWeight: "800", color: "#111" },
  emptySub: { textAlign: "center", color: "#4B6B57", fontSize: s(12) },

  scrollToBottomBtn: {
    position: "absolute",
    right: s(14),
    bottom: vs(14),
    backgroundColor: "rgba(46,125,50,0.95)",
    borderRadius: 999,
    paddingHorizontal: s(12),
    paddingVertical: vs(8),
    flexDirection: "row",
    alignItems: "center",
    gap: s(6),
    elevation: 3,
  },
  scrollToBottomText: {
    color: "white",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
  },

  // LIMIT banner
  limitWrap: {
    marginHorizontal: s(12),
    marginTop: vs(10),
    marginBottom: vs(6),
    backgroundColor: "#FFF3E0",
    borderColor: "#FFE0B2",
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: vs(10),
    paddingHorizontal: s(10),
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: s(10),
  },
  limitLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: s(8),
  },
  limitText: {
    flex: 1,
    color: "#8E3B00",
    fontSize: s(12),
    lineHeight: vs(16),
    fontFamily: "Poppins-Medium",
  },
  limitResetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: s(6),
    paddingHorizontal: s(10),
    paddingVertical: vs(6),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#FFE0B2",
    backgroundColor: "#FFFFFF",
  },
  limitResetText: {
    color: "#8E3B00",
    fontFamily: "Poppins-Medium",
    fontSize: s(12),
  },

  // Plant low confidence banner
  lowConfidenceWrap: {
    marginHorizontal: s(12),
    marginTop: vs(10),
    marginBottom: vs(6),
    backgroundColor: "#FFEBEE",
    borderColor: "#FFCDD2",
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: vs(10),
    paddingHorizontal: s(10),
    flexDirection: "row",
    alignItems: "flex-start",
    gap: s(8),
  },
  lowConfidenceLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: s(8),
  },
  lowConfidenceText: {
    flex: 1,
    color: "#7A1C1C",
    fontSize: s(12),
    lineHeight: vs(16),
    fontFamily: "Poppins-Medium",
  },
  lowConfidenceClose: { paddingTop: 2 },

  // Health low confidence banner
  healthLowWrap: {
    marginHorizontal: s(12),
    marginTop: vs(10),
    marginBottom: vs(6),
    backgroundColor: "#FFEBEE",
    borderColor: "#FFCDD2",
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: vs(10),
    paddingHorizontal: s(10),
    flexDirection: "row",
    alignItems: "flex-start",
    gap: s(8),
  },
  healthLowLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: s(8),
  },
  healthLowText: {
    flex: 1,
    color: "#7A1C1C",
    fontSize: s(12),
    lineHeight: vs(16),
    fontFamily: "Poppins-Medium",
  },
  healthLowClose: { paddingTop: 2 },
});
