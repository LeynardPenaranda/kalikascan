// components/ui/CommentsModal.tsx
import React, { FC, useEffect, useMemo, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Keyboard,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, vs } from "react-native-size-matters";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import UserBadge from "../../components/ui/UserBadge";
import ConfirmDeleteModal from "../../components/ui/ConfirmDeleteModal";
import ActionMenuModal from "../../components/ui/ActionMenuModal";

import {
  addCommentToMapScan,
  deleteCommentFromMapScan,
  type MapScanCommentDoc,
  type CommentUserSnapshot,
} from "../../api/fetch-firebase-docs/mapScans";

import { db } from "../../config/firebase";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  type Unsubscribe,
} from "firebase/firestore";

type Props = {
  visible: boolean;
  onClose: () => void;
  postId: string;
  currentUser: CommentUserSnapshot;
};

function timeAgo(ts: any) {
  const ms =
    typeof ts?.toMillis === "function"
      ? ts.toMillis()
      : typeof ts?.seconds === "number"
        ? ts.seconds * 1000
        : typeof ts === "number"
          ? ts
          : 0;

  if (!ms) return "";
  const diff = Date.now() - ms;

  const sec = Math.floor(diff / 1000);
  if (sec < 10) return "just now";
  if (sec < 60) return `${sec}s ago`;

  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;

  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;

  return new Date(ms).toLocaleDateString();
}

// ✅ Higher input bar
const INPUT_MIN_HEIGHT = vs(68);
const INPUT_MAX_HEIGHT = vs(190);
const SEND_BTN = s(46);

const CommentsModal: FC<Props> = ({
  visible,
  onClose,
  postId,
  currentUser,
}) => {
  const insets = useSafeAreaInsets();

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const [kbHeight, setKbHeight] = useState(0);
  const [kbVisible, setKbVisible] = useState(false);

  const [loading, setLoading] = useState(false);
  const [comments, setComments] = useState<MapScanCommentDoc[]>([]);

  // menu + delete
  const [menuFor, setMenuFor] = useState<MapScanCommentDoc | null>(null);
  const [confirmFor, setConfirmFor] = useState<MapScanCommentDoc | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // ✅ keyboard listeners (same behavior as ResultDetailsModal)
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      setKbVisible(true);
      setKbHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      setKbVisible(false);
      setKbHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // ✅ realtime comments listener
  useEffect(() => {
    let unsub: Unsubscribe | null = null;

    if (visible && postId) {
      setLoading(true);

      const q = query(
        collection(db, "map_scans", postId, "comments"),
        orderBy("createdAt", "desc"),
      );

      unsub = onSnapshot(
        q,
        (snap) => {
          const rows: MapScanCommentDoc[] = snap.docs.map((d) => {
            const data = d.data() as any;
            return {
              id: d.id,
              uid: data.uid,
              text: data.text,
              createdAt: data.createdAt,
              user: data.user,
            };
          });

          setComments(rows);
          setLoading(false);
        },
        (err) => {
          console.log("[CommentsModal] onSnapshot error:", err?.message ?? err);
          setLoading(false);
        },
      );
    }

    return () => {
      if (unsub) unsub();
    };
  }, [visible, postId]);

  // cleanup when modal closes
  useEffect(() => {
    if (!visible) {
      setText("");
      setSending(false);
      setKbHeight(0);
      setKbVisible(false);
      setComments([]);
      setLoading(false);
      setMenuFor(null);
      setConfirmFor(null);
      setDeletingId(null);
    }
  }, [visible]);

  const sorted = useMemo(() => {
    return [...comments].sort((a, b) => {
      const as = a?.createdAt?.seconds ?? 0;
      const bs = b?.createdAt?.seconds ?? 0;
      return bs - as;
    });
  }, [comments]);

  // ✅ absolute input bar sizing
  const inputBarPaddingBottom = vs(10) + (kbVisible ? 0 : insets.bottom);
  const inputBarHeight = vs(10) + INPUT_MIN_HEIGHT + inputBarPaddingBottom; // top padding + min input + bottom

  async function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    if (!currentUser?.uid) {
      console.log("[CommentsModal] Missing currentUser.uid", currentUser);
      return;
    }

    try {
      setSending(true);
      await addCommentToMapScan({
        postId,
        uid: currentUser.uid,
        text: trimmed,
        user: currentUser,
      });
      setText("");
      Keyboard.dismiss();
    } catch (e: any) {
      console.log("[CommentsModal] send error:", e?.message ?? e);
    } finally {
      setSending(false);
    }
  }

  const openMenuFor = (item: MapScanCommentDoc) => {
    if (item.uid !== currentUser.uid) return; // ✅ only owner
    setMenuFor(item);
  };

  async function doDelete() {
    if (!confirmFor?.id || deletingId) return;

    try {
      setDeletingId(confirmFor.id);
      await deleteCommentFromMapScan({ postId, commentId: confirmFor.id });
      setConfirmFor(null);
    } catch (e: any) {
      console.log("[CommentsModal] delete error:", e?.message ?? e);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* ✅ TAP BACKGROUND TO CLOSE */}
        <Pressable style={styles.backdrop} onPress={onClose} />

        {/* ✅ SHEET WRAP (pushes up with keyboard height) */}
        <View
          style={[
            styles.sheetWrap,
            kbVisible ? { paddingBottom: kbHeight } : { paddingBottom: 0 },
          ]}
          pointerEvents="box-none"
        >
          {/* ✅ IMPORTANT: use View (NOT Pressable) so ScrollView can scroll */}
          <View style={styles.sheet}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Comments</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color="#111" />
              </TouchableOpacity>
            </View>

            {/* Comments */}
            <View style={{ flex: 1 }}>
              {loading ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator />
                  <Text style={{ color: "#666", marginTop: 8 }}>
                    Loading comments…
                  </Text>
                </View>
              ) : (
                <ScrollView
                  style={{ flex: 1 }}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{
                    paddingBottom: inputBarHeight + vs(34),
                    flexGrow: 1,
                  }}
                >
                  {sorted.length === 0 ? (
                    <Text style={styles.emptyText}>
                      No comments yet. Be the first!
                    </Text>
                  ) : (
                    sorted.map((item) => {
                      const name = item.user?.displayName ?? "User";
                      const role = (item.user?.role ?? "regular") as
                        | "regular"
                        | "expert";
                      const photo = item.user?.photoURL;
                      const when = timeAgo(item.createdAt);

                      const canDelete = item.uid === currentUser.uid;

                      return (
                        <View key={item.id} style={styles.commentRow}>
                          {/* Left */}
                          <View style={styles.leftCol}>
                            {photo ? (
                              <Image
                                source={{ uri: photo }}
                                style={styles.avatar}
                              />
                            ) : (
                              <View
                                style={[styles.avatar, styles.avatarFallback]}
                              >
                                <Ionicons
                                  name="person"
                                  size={16}
                                  color="#666"
                                />
                              </View>
                            )}

                            <UserBadge
                              role={role}
                              size="xs"
                              style={styles.badge}
                            />
                          </View>

                          {/* Right */}
                          <View style={{ flex: 1 }}>
                            <View style={styles.topRow}>
                              <Text
                                style={styles.commentHeader}
                                numberOfLines={1}
                              >
                                {name}
                              </Text>

                              <View style={styles.rightRow}>
                                {!!when && (
                                  <Text style={styles.timeText}>
                                    commented {when}
                                  </Text>
                                )}

                                {canDelete && (
                                  <TouchableOpacity
                                    onPress={() => openMenuFor(item)}
                                    style={styles.moreBtn}
                                    activeOpacity={0.7}
                                    hitSlop={{
                                      top: 10,
                                      bottom: 10,
                                      left: 10,
                                      right: 10,
                                    }}
                                  >
                                    <Ionicons
                                      name="ellipsis-horizontal"
                                      size={18}
                                      color="#444"
                                    />
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>

                            <Text style={styles.commentText}>{item.text}</Text>
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </View>

            {/* ABSOLUTE INPUT BAR (higher + keyboard-safe) */}
            <View
              style={[
                styles.inputBar,
                { paddingBottom: inputBarPaddingBottom },
              ]}
            >
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Write a comment…"
                style={styles.input}
                multiline
                maxLength={400}
                editable={!sending}
                textAlignVertical="top"
              />

              <TouchableOpacity
                onPress={handleSend}
                disabled={sending || !text.trim()}
                style={[
                  styles.sendBtn,
                  (sending || !text.trim()) && { opacity: 0.5 },
                ]}
                activeOpacity={0.85}
              >
                {sending ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Ionicons name="send" size={18} color="white" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* CENTER SCREEN MENU */}
        <ActionMenuModal
          visible={!!menuFor}
          title="Comment options"
          onClose={() => setMenuFor(null)}
          actions={[
            {
              label: "Delete",
              icon: "trash-outline",
              destructive: true,
              onPress: () => {
                if (!menuFor) return;
                setConfirmFor(menuFor);
              },
            },
          ]}
        />

        {/* CONFIRM DELETE */}
        <ConfirmDeleteModal
          visible={!!confirmFor}
          title="Delete comment?"
          message="Do you want to delete the comment?"
          confirmText="Delete"
          cancelText="Cancel"
          loading={!!deletingId}
          onCancel={() => {
            if (deletingId) return;
            setConfirmFor(null);
          }}
          onConfirm={doDelete}
        />
      </View>
    </Modal>
  );
};

export default CommentsModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },

  //  background close zone
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  sheetWrap: {
    justifyContent: "flex-end",
  },

  // width 100% + 70% height
  sheet: {
    width: "100%",
    height: "80%",
    backgroundColor: "white",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: s(14),
    paddingTop: vs(12),
    overflow: "hidden",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: vs(10),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#eee",
  },
  title: { fontSize: s(15), fontWeight: "700", color: "#111" },
  closeBtn: {
    padding: s(6),
    borderRadius: 999,
    backgroundColor: "#f2f2f2",
  },

  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: vs(20),
  },

  emptyText: {
    textAlign: "center",
    color: "#777",
    paddingVertical: vs(18),
  },

  commentRow: {
    flexDirection: "row",
    gap: s(10),
    paddingVertical: vs(10),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#f0f0f0",
  },

  leftCol: { width: s(42), alignItems: "center" },

  avatar: {
    width: s(34),
    height: s(34),
    borderRadius: 999,
    backgroundColor: "#eee",
  },
  avatarFallback: { alignItems: "center", justifyContent: "center" },

  badge: { marginTop: vs(6), position: "absolute", top: s(-15), left: s(0) },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },

  commentHeader: { flex: 1, fontWeight: "700", color: "#111" },

  rightRow: { flexDirection: "row", alignItems: "center", gap: 8 },

  timeText: { fontSize: 11, color: "#888" },

  moreBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: "#f2f2f2",
  },

  commentText: { color: "#222", marginTop: 3, lineHeight: 18 },

  // absolute input bar
  inputBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: s(40),
    paddingHorizontal: s(14),
    paddingTop: vs(10),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#eee",
    backgroundColor: "white",
    flexDirection: "row",
    gap: s(10),
    alignItems: "flex-end",
  },

  input: {
    flex: 1,
    minHeight: INPUT_MIN_HEIGHT,
    maxHeight: INPUT_MAX_HEIGHT,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    borderRadius: 12,
    paddingHorizontal: s(12),
    paddingVertical: vs(12),
    backgroundColor: "#fafafa",
  },

  sendBtn: {
    width: SEND_BTN,
    height: SEND_BTN,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#111",
  },
});
