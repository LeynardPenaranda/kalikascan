// components/LikeCommentBar.tsx
import React, { FC, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { FontAwesome5 } from "@expo/vector-icons";
import { toggleLikeMapScan } from "../../api/fetch-firebase-docs/mapScans";
import { formatCount } from "../../utils/formatCount";

type Props = {
  postId: string;
  likes: string[];
  commentsCount: number;

  currentUid: string;
  onOpenComments: () => void;

  likedColor?: string;
};

const LikeCommentBar: FC<Props> = ({
  postId,
  likes = [],
  commentsCount = 0,
  currentUid,
  onOpenComments,
  likedColor = "#2E7D32",
}) => {
  // Server truth
  const serverLiked = useMemo(() => {
    return !!currentUid && likes.includes(currentUid);
  }, [likes, currentUid]);

  // ✅ Optimistic UI state (instant)
  const [optimisticLiked, setOptimisticLiked] = useState(serverLiked);
  const [optimisticLikesCount, setOptimisticLikesCount] = useState(
    likes.length,
  );
  const [saving, setSaving] = useState(false);

  // Keep optimistic state in sync when server updates come in
  useEffect(() => {
    setOptimisticLiked(serverLiked);
    setOptimisticLikesCount(likes.length);
  }, [serverLiked, likes.length]);

  const onPressLike = async () => {
    if (!currentUid) return;
    if (saving) return;

    const nextLiked = !optimisticLiked;

    // ✅ 1) Update UI immediately
    setOptimisticLiked(nextLiked);
    setOptimisticLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));

    // ✅ 2) Save to Firestore in background
    try {
      setSaving(true);
      await toggleLikeMapScan({ postId, uid: currentUid });
    } catch (e) {
      // ✅ 3) Revert if failed
      setOptimisticLiked(optimisticLiked);
      setOptimisticLikesCount(likes.length);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.row}>
      {/* Heart */}
      <Pressable
        onPress={onPressLike}
        style={({ pressed }) => [styles.iconRow, pressed && { opacity: 0.75 }]}
        hitSlop={10}
      >
        <FontAwesome5
          name="heart"
          size={22}
          color={optimisticLiked ? likedColor : "black"}
          solid={optimisticLiked}
        />
        <Text>{formatCount(optimisticLikesCount)}</Text>
      </Pressable>

      {/* Comment */}
      <TouchableOpacity
        onPress={onOpenComments}
        style={styles.iconRow}
        activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <FontAwesome5 name="comment" size={22} color="black" />
        <Text>{formatCount(commentsCount)}</Text>
      </TouchableOpacity>
    </View>
  );
};

export default LikeCommentBar;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
  },
  iconRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 12,
  },
});
