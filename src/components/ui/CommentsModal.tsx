import React, { FC, useEffect, useMemo, useRef, useState } from "react";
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
  addReplyToComment,
  deleteReplyFromComment,
  type MapScanCommentDoc,
  type CommentUserSnapshot,
  type MapScanReplyDoc,
} from "../../api/fetch-firebase-docs/mapScans";

import { db } from "../../config/firebase";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  type Unsubscribe,
} from "firebase/firestore";
import { AppColors } from "../../styles/colors";

type Props = {
  visible: boolean;
  onClose: () => void;
  postId: string;
  currentUser: CommentUserSnapshot;
};

type ReplyTarget = { commentId: string; name: string };

type ReplyMenuTarget = {
  commentId: string;
  reply: MapScanReplyDoc;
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

function viewRepliesMoreLabel(count: number) {
  if (count <= 1) return "View 1 reply";
  return `View ${count} replies`;
}
function viewRepliesLessLabel(count: number) {
  if (count <= 1) return "View reply less";
  return "View replies less";
}

// Higher input bar
const INPUT_MIN_HEIGHT = vs(68);
const INPUT_MAX_HEIGHT = vs(190);
const SEND_BTN = s(46);
const MAX_COLLAPSED_LINES = 10;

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

  // menu + delete (for comment)
  const [menuFor, setMenuFor] = useState<MapScanCommentDoc | null>(null);
  const [confirmFor, setConfirmFor] = useState<MapScanCommentDoc | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // reply delete menu + confirm
  const [replyMenuFor, setReplyMenuFor] = useState<ReplyMenuTarget | null>(
    null,
  );
  const [confirmReplyFor, setConfirmReplyFor] =
    useState<ReplyMenuTarget | null>(null);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);

  // reply mode
  const [replyingTo, setReplyingTo] = useState<ReplyTarget | null>(null);

  // show more/less for long comments
  const [expandedComments, setExpandedComments] = useState<
    Record<string, boolean>
  >({});
  const [commentLineCounts, setCommentLineCounts] = useState<
    Record<string, number>
  >({});

  // replies state
  const [expandedReplies, setExpandedReplies] = useState<
    Record<string, boolean>
  >({});
  const [repliesByComment, setRepliesByComment] = useState<
    Record<string, MapScanReplyDoc[]>
  >({});
  const replyUnsubs = useRef<Record<string, Unsubscribe>>({});

  // keyboard listeners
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

  // realtime comments listener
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
              repliesCount: data.repliesCount ?? 0,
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

  // AUTO-CLOSE replies UI when repliesCount becomes 0
  useEffect(() => {
    if (!visible) return;

    const byId = new Map(comments.map((c) => [c.id, c]));

    Object.keys(expandedReplies).forEach((commentId) => {
      const open = expandedReplies[commentId];
      if (!open) return;

      const c = byId.get(commentId);
      const count = c?.repliesCount ?? 0;

      if (count <= 0) {
        setExpandedReplies((p) => ({ ...p, [commentId]: false }));
        setRepliesByComment((p) => {
          const next = { ...p };
          delete next[commentId];
          return next;
        });

        const u = replyUnsubs.current[commentId];
        if (u) u();
        delete replyUnsubs.current[commentId];
      }
    });
  }, [comments, expandedReplies, visible]);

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

      Object.values(replyUnsubs.current).forEach((u) => u?.());
      replyUnsubs.current = {};

      setReplyingTo(null);
      setExpandedComments({});
      setCommentLineCounts({});
      setExpandedReplies({});
      setRepliesByComment({});

      setReplyMenuFor(null);
      setConfirmReplyFor(null);
      setDeletingReplyId(null);
    }
  }, [visible]);

  const sorted = useMemo(() => {
    return [...comments].sort((a, b) => {
      const as = a?.createdAt?.seconds ?? 0;
      const bs = b?.createdAt?.seconds ?? 0;
      return bs - as;
    });
  }, [comments]);

  // absolute input bar sizing
  const inputBarPaddingBottom = vs(40) + (kbVisible ? 0 : insets.bottom);
  const inputBarHeight = vs(10) + INPUT_MIN_HEIGHT + inputBarPaddingBottom;

  const openMenuFor = (item: MapScanCommentDoc) => {
    if (item.uid !== currentUser.uid) return;
    setMenuFor(item);
  };

  const startReply = (comment: MapScanCommentDoc) => {
    const name = comment.user?.displayName ?? "User";
    setReplyingTo({ commentId: comment.id, name });
  };

  const toggleReplies = (commentId: string) => {
    const isOpen = !!expandedReplies[commentId];
    const next = !isOpen;

    // close -> unsubscribe + cleanup rows immediately
    if (!next) {
      setExpandedReplies((p) => ({ ...p, [commentId]: false }));
      setRepliesByComment((p) => {
        const out = { ...p };
        delete out[commentId];
        return out;
      });

      const u = replyUnsubs.current[commentId];
      if (u) u();
      delete replyUnsubs.current[commentId];
      return;
    }

    // open
    setExpandedReplies((p) => ({ ...p, [commentId]: true }));
    if (replyUnsubs.current[commentId]) return;

    const q = query(
      collection(db, "map_scans", postId, "comments", commentId, "replies"),
      orderBy("createdAt", "asc"),
    );

    replyUnsubs.current[commentId] = onSnapshot(
      q,
      (snap) => {
        const rows: MapScanReplyDoc[] = snap.docs.map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            uid: data.uid,
            text: data.text,
            createdAt: data.createdAt,
            user: data.user,
          };
        });

        setRepliesByComment((p) => ({ ...p, [commentId]: rows }));
      },
      (err) => console.log("[Replies] onSnapshot error:", err?.message ?? err),
    );
  };

  const openReplyMenuFor = (commentId: string, reply: MapScanReplyDoc) => {
    if (reply.uid !== currentUser.uid) return;
    setReplyMenuFor({ commentId, reply });
  };

  async function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    if (!currentUser?.uid) {
      console.log("[CommentsModal] Missing currentUser.uid", currentUser);
      return;
    }

    try {
      setSending(true);

      if (replyingTo) {
        await addReplyToComment({
          postId,
          commentId: replyingTo.commentId,
          uid: currentUser.uid,
          text: trimmed,
          user: currentUser,
        });

        setText("");
        setReplyingTo(null);
        Keyboard.dismiss();
        return;
      }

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

  async function doDeleteComment() {
    if (!confirmFor?.id || deletingId) return;

    try {
      setDeletingId(confirmFor.id);

      await deleteCommentFromMapScan({ postId, commentId: confirmFor.id });

      if (replyingTo?.commentId === confirmFor.id) setReplyingTo(null);

      setConfirmFor(null);
    } catch (e: any) {
      console.log("[CommentsModal] delete error:", e?.message ?? e);
    } finally {
      setDeletingId(null);
    }
  }

  async function doDeleteReply() {
    if (!confirmReplyFor || deletingReplyId) return;

    const commentId = confirmReplyFor.commentId;
    const replyId = confirmReplyFor.reply.id;

    try {
      setDeletingReplyId(replyId);

      await deleteReplyFromComment({ postId, commentId, replyId });

      setConfirmReplyFor(null);
    } catch (e: any) {
      console.log("[CommentsModal] delete reply error:", e?.message ?? e);
    } finally {
      setDeletingReplyId(null);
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
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheetWrap,
            kbVisible ? { paddingBottom: kbHeight } : { paddingBottom: 0 },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.title}>Comments</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color="#111" />
              </TouchableOpacity>
            </View>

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

                      const lineCount = commentLineCounts[item.id] ?? 0;
                      const isLong = lineCount > MAX_COLLAPSED_LINES;
                      const expanded = !!expandedComments[item.id];

                      const repliesCount = item.repliesCount ?? 0;
                      const repliesOpen = !!expandedReplies[item.id];
                      const replies = repliesByComment[item.id] ?? [];

                      return (
                        <View key={item.id} style={styles.commentRow}>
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

                            <Text
                              style={styles.commentText}
                              numberOfLines={
                                isLong && !expanded
                                  ? MAX_COLLAPSED_LINES
                                  : undefined
                              }
                              onTextLayout={(e) => {
                                const lines = e.nativeEvent.lines?.length ?? 0;
                                if (!commentLineCounts[item.id] && lines) {
                                  setCommentLineCounts((p) => ({
                                    ...p,
                                    [item.id]: lines,
                                  }));
                                }
                              }}
                            >
                              {item.text}
                            </Text>

                            {isLong && (
                              <TouchableOpacity
                                onPress={() =>
                                  setExpandedComments((p) => ({
                                    ...p,
                                    [item.id]: !expanded,
                                  }))
                                }
                                style={styles.showMoreBtn}
                                activeOpacity={0.7}
                              >
                                <Text style={styles.showMoreText}>
                                  {expanded ? "Show less" : "Show more"}
                                </Text>
                              </TouchableOpacity>
                            )}

                            <View style={styles.actionsRow}>
                              <TouchableOpacity
                                onPress={() => startReply(item)}
                                activeOpacity={0.7}
                                style={styles.actionBtn}
                              >
                                <Text style={styles.actionText}>Reply</Text>
                              </TouchableOpacity>

                              {repliesCount > 0 && (
                                <TouchableOpacity
                                  onPress={() => toggleReplies(item.id)}
                                  activeOpacity={0.7}
                                  style={styles.actionBtn}
                                >
                                  <Text style={styles.actionText}>
                                    {repliesOpen
                                      ? viewRepliesLessLabel(repliesCount)
                                      : viewRepliesMoreLabel(repliesCount)}
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>

                            {repliesOpen && (
                              <View style={styles.repliesWrap}>
                                {repliesCount > 0 && replies.length === 0 ? (
                                  <Text style={styles.repliesEmpty}>
                                    Loading replies…
                                  </Text>
                                ) : replies.length === 0 ? (
                                  <Text style={styles.repliesEmpty}>
                                    No replies yet.
                                  </Text>
                                ) : (
                                  replies.map((r) => {
                                    const rName = r.user?.displayName ?? "User";
                                    const rRole = (r.user?.role ??
                                      "regular") as "regular" | "expert";
                                    const rPhoto = r.user?.photoURL;
                                    const rWhen = timeAgo(r.createdAt);
                                    const canDeleteReply =
                                      r.uid === currentUser.uid;

                                    return (
                                      <View key={r.id} style={styles.replyRow}>
                                        {/* avatar + badge (expert/regular) */}
                                        <View style={styles.replyLeftCol}>
                                          {rPhoto ? (
                                            <Image
                                              source={{ uri: rPhoto }}
                                              style={styles.replyAvatar}
                                            />
                                          ) : (
                                            <View
                                              style={[
                                                styles.replyAvatar,
                                                styles.avatarFallback,
                                              ]}
                                            >
                                              <Ionicons
                                                name="person"
                                                size={14}
                                                color="#666"
                                              />
                                            </View>
                                          )}

                                          <UserBadge
                                            role={rRole}
                                            size="xs"
                                            style={styles.replyBadge}
                                          />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                          <View style={styles.replyTopRow}>
                                            <Text
                                              style={styles.replyName}
                                              numberOfLines={1}
                                            >
                                              {rName}
                                            </Text>

                                            <View style={styles.replyRightRow}>
                                              {!!rWhen && (
                                                <Text style={styles.replyTime}>
                                                  {rWhen}
                                                </Text>
                                              )}

                                              {canDeleteReply && (
                                                <TouchableOpacity
                                                  onPress={() =>
                                                    openReplyMenuFor(item.id, r)
                                                  }
                                                  style={styles.replyMoreBtn}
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
                                                    size={16}
                                                    color="#444"
                                                  />
                                                </TouchableOpacity>
                                              )}
                                            </View>
                                          </View>

                                          <Text style={styles.replyText}>
                                            {r.text}
                                          </Text>
                                        </View>
                                      </View>
                                    );
                                  })
                                )}
                              </View>
                            )}
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </View>

            {/* input bar */}
            <View
              style={[
                styles.inputBar,
                { paddingBottom: inputBarPaddingBottom },
              ]}
            >
              {replyingTo && (
                <View style={styles.replyingBar}>
                  <Text style={styles.replyingText} numberOfLines={1}>
                    Replying to {replyingTo.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setReplyingTo(null)}
                    style={styles.replyingClose}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close" size={18} color="#111" />
                  </TouchableOpacity>
                </View>
              )}

              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={
                  replyingTo
                    ? `Reply to ${replyingTo.name}…`
                    : "Write a comment…"
                }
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

        {/* comment menu */}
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

        {/* confirm delete comment */}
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
          onConfirm={doDeleteComment}
        />

        {/* reply menu */}
        <ActionMenuModal
          visible={!!replyMenuFor}
          title="Reply options"
          onClose={() => setReplyMenuFor(null)}
          actions={[
            {
              label: "Delete",
              icon: "trash-outline",
              destructive: true,
              onPress: () => {
                if (!replyMenuFor) return;
                setConfirmReplyFor(replyMenuFor);
                setReplyMenuFor(null);
              },
            },
          ]}
        />

        {/* confirm delete reply */}
        <ConfirmDeleteModal
          visible={!!confirmReplyFor}
          title="Delete reply?"
          message="Do you want to delete the reply?"
          confirmText="Delete"
          cancelText="Cancel"
          loading={!!deletingReplyId}
          onCancel={() => {
            if (deletingReplyId) return;
            setConfirmReplyFor(null);
          }}
          onConfirm={doDeleteReply}
        />
      </View>
    </Modal>
  );
};

export default CommentsModal;

// styles (same as before; only added 2 tiny styles for reply badge positioning)
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheetWrap: { justifyContent: "flex-end" },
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
  closeBtn: { padding: s(6), borderRadius: 999, backgroundColor: "#f2f2f2" },
  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: vs(20),
  },
  emptyText: { textAlign: "center", color: "#777", paddingVertical: vs(18) },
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
  moreBtn: { padding: 6, borderRadius: 999, backgroundColor: "#f2f2f2" },
  commentText: { color: "#222", marginTop: 3, lineHeight: 18 },
  showMoreBtn: { marginTop: 6, alignSelf: "flex-start" },
  showMoreText: { color: "#111", fontWeight: "700", fontSize: 12 },
  actionsRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  actionBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "#f2f2f2",
  },
  actionText: { fontSize: 12, fontWeight: "700", color: "#111" },
  repliesWrap: {
    marginTop: 10,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: "#eee",
    gap: 10,
  },
  repliesEmpty: { color: "#777", fontSize: 12, paddingVertical: 4 },
  replyRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },

  // NEW: keeps badge attached to the reply avatar
  replyLeftCol: { width: s(34), alignItems: "center" },
  replyBadge: { position: "absolute", top: s(-8), left: s(20) },

  replyAvatar: {
    width: s(26),
    height: s(26),
    borderRadius: 999,
    backgroundColor: "#eee",
  },
  replyTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  replyRightRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  replyMoreBtn: { padding: 6, borderRadius: 999, backgroundColor: "#f2f2f2" },
  replyName: { flex: 1, fontWeight: "700", color: "#111" },
  replyTime: { fontSize: 11, color: "#888" },
  replyText: { color: "#222", marginTop: 2, lineHeight: 18 },
  inputBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: s(5),
    paddingHorizontal: s(14),
    paddingTop: vs(10),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#eee",
    backgroundColor: "white",
    flexDirection: "row",
    gap: s(10),
    alignItems: "flex-end",
  },
  replyingBar: {
    position: "absolute",
    left: s(14),
    right: s(14),
    top: vs(-34),
    height: vs(30),
    borderRadius: 999,
    backgroundColor: "#f2f2f2",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  replyingText: { flex: 1, fontSize: 12, fontWeight: "700", color: "#111" },
  replyingClose: {
    marginLeft: 10,
    padding: 4,
    borderRadius: 999,
    backgroundColor: "#e7e7e7",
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
    backgroundColor: AppColors.button,
  },
});
