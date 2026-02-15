// screens/chatbot/FlorinScreen.tsx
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
import { askFlorinStream, getFlorinConversation } from "../../api/florinChat";

import type {
  PlantIdConversationMessage,
  PlantIdConversationResponse,
} from "../../types/florin";
import type { AuthStackParamList } from "../../types/navigation";

export type ChatMessageType = "question" | "answer";

export interface ChatMessage {
  id: string;
  content: string;
  type: ChatMessageType;
  created: string;
  isSkeleton?: boolean;
  animateTyping?: boolean; // only true for *new* final answers
}

const FLORIN_INTRO_LOCAL: ChatMessage = {
  id: "intro",
  type: "answer",
  created: new Date().toISOString(),
  content:
    "Hi, I’m Florin 🌿 I’ll guide you through details about this plant such as identification, care, and possible uses. Tap a question chip above or type your own question whenever you're ready.",
  animateTyping: false,
};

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

  // add spacing after sentence end before next sentence-like start
  t = t.replace(/([.!?])\s+(?=[A-Z0-9\u{1F300}-\u{1FAFF}])/gu, "$1\n\n");

  abbreviations.forEach((a) => {
    const safe = a.replace(/\./g, token);
    t = t.split(safe).join(a);
  });

  return t.trim();
}

// Convert server messages to UI messages (NO typing for history)
function toUiMessages(messages: PlantIdConversationMessage[]): ChatMessage[] {
  return messages.map((m, idx) => ({
    id: `${m.created}_${idx}`,
    content: formatReadable(m.content),
    type: m.type,
    created: m.created,
    animateTyping: false,
  }));
}

const FlorinScreen: FC = () => {
  const navigation = useNavigation<NavigationProp<AuthStackParamList>>();
  const route = useRoute<RouteProp<AuthStackParamList, "FlorinScreen">>();
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  const [messageData, setMessageData] = useState<ChatMessage[]>([
    FLORIN_INTRO_LOCAL,
  ]);
  const [msgInput, setMsgInput] = useState("");
  const [sending, setSending] = useState(false);

  const sendingRef = useRef(false);
  const [keyboardH, setKeyboardH] = useState(0);

  const accessToken: string | null = route.params?.accessToken ?? null;
  const plantName: string | null = route.params?.plantName ?? null;
  const confidence = route.params?.confidence ?? null;

  // ✅ Auto-open low confidence banner (dismissible)
  const [showLowConfidence, setShowLowConfidence] = useState(false);
  const dismissedLowConfidenceRef = useRef(false);

  useEffect(() => {
    const isLow = confidence?.label === "Low";
    if (isLow && !dismissedLowConfidenceRef.current) {
      setShowLowConfidence(true);
    } else {
      setShowLowConfidence(false);
    }
  }, [confidence?.label]);

  const canChat = useMemo(
    () => typeof accessToken === "string" && accessToken.length > 0,
    [accessToken],
  );

  // Inverted chat: bottom = offset 0
  const reversedData = useMemo(() => {
    return [...messageData].reverse();
  }, [messageData]);

  // near bottom detection (in inverted: near bottom means offset is small)
  const [isNearBottom, setIsNearBottom] = useState(true);
  const isNearBottomRef = useRef(true);
  const setNearBottom = (v: boolean) => {
    isNearBottomRef.current = v;
    setIsNearBottom(v);
  };

  const scrollToBottom = useCallback((animated = true) => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated });
  }, []);

  // keyboard listeners
  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardH(e.endCoordinates?.height ?? 0);
      if (isNearBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom(true));
      }
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardH(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollToBottom]);

  // Load conversation
  const loadConversation = useCallback(async () => {
    if (!canChat || !accessToken) {
      setMessageData([FLORIN_INTRO_LOCAL]);
      return;
    }

    try {
      const loadId = `load_${Date.now()}`;
      setMessageData([
        FLORIN_INTRO_LOCAL,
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

      setMessageData(
        ui.length ? [FLORIN_INTRO_LOCAL, ...ui] : [FLORIN_INTRO_LOCAL],
      );

      requestAnimationFrame(() => scrollToBottom(false));
      setNearBottom(true);
    } catch (err: any) {
      // silently reset to intro
      setMessageData([FLORIN_INTRO_LOCAL]);
      requestAnimationFrame(() => scrollToBottom(false));
      setNearBottom(true);
    }
  }, [accessToken, canChat, scrollToBottom]);

  useFocusEffect(
    useCallback(() => {
      loadConversation();
    }, [loadConversation]),
  );

  // auto-scroll only if user is near bottom (and new message appended)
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
          onDelta: (delta) => {
            const d = String(delta ?? "");
            if (d.trim() === "[DONE]") return;
            buffer += d;
          },
        });

        const finalText = formatReadable(
          ensureEmoji(buffer.trim() ? buffer : "Done (no text received)"),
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
        const status = err?.status ?? err?.response?.status;

        if (status === 404) {
          setMessageData([FLORIN_INTRO_LOCAL]);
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
    [accessToken, canChat],
  );

  const onMessageSent = useCallback(async () => {
    const q = msgInput.trim();
    if (!q) return;
    setMsgInput("");
    await sendQuestion(q);
  }, [msgInput, sendQuestion]);

  const renderItem: ListRenderItem<ChatMessage> = useCallback(({ item }) => {
    if (item.type === "question") {
      return <SentMessage message={item.content} />;
    }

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
    const nearBottom = contentOffset.y < 120; // inverted list: bottom ~ 0
    if (nearBottom !== isNearBottomRef.current) {
      setNearBottom(nearBottom);
    }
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
            Choose a scanned plant card to start chatting with Florin.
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

          {/* ✅ Low confidence warning banner (auto-opens, user can close) */}
          {showLowConfidence && confidence?.label === "Low" && (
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

          <SuggestionChips plantName={plantName} onPick={sendQuestion} />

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
            disabled={sending}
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

  // ✅ Low confidence banner styles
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
  lowConfidenceClose: {
    paddingTop: 2,
  },
});
