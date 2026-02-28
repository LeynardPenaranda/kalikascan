// api/fetch-firebase-docs/mapScans.ts
import { db } from "../../config/firebase";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import type { PlantScanSummary } from "../../utils/plantIdSummary";
import { getReadableLocation } from "../../utils/getReadableLocation";
import { DEFAULT_AVATAR } from "../../constants/defaultAvatar";
import { sendIndiePush } from "../notify";

/** Comment inside the post doc (legacy type; you now store comments in subcollection) */
export type MapScanComment = {
  uid: string;
  text: string;
  createdAt?: any;
};

export type UserRole = "regular" | "expert";

export type MapScanUserSnapshot = {
  username: string;
  photoURL: string;
  role: UserRole;
};

export type ExpertSnapshot = {
  uid: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  email: string;
};

export type MapScanDoc = {
  id: string;
  uid: string;
  uniquePostKey: string;

  caption: string;
  createdAt?: any;

  location: { latitude: number; longitude: number };
  readableLocation?: string | null;
  barangay?: string | null;
  purok?: string | null;

  plant: {
    scientificName: string;
    commonNames: string[];
    description?: string;
    imageUrls: string[];
  };

  likes: string[];

  expertValidatedBy: ExpertSnapshot[];
  invalidatedByExpert: ExpertSnapshot[];

  comments: MapScanComment[]; // legacy
  commentsCount: number;

  userSnapshot?: MapScanUserSnapshot;
  rawSummary?: PlantScanSummary;

  // moderation (optional)
  removed?: boolean;
  removedBy?: string;
  removedAt?: any;
  removeReason?: string;

  // admin helpers
  createdDay?: string; // YYYY-MM-DD
};

export type CommentUserSnapshot = {
  uid: string;
  displayName?: string;
  email?: string;
  role?: string;
  photoURL?: string;
};

export type MapScanReplyDoc = {
  id: string;
  uid: string;
  text: string;
  createdAt?: any;
  user?: CommentUserSnapshot;

  removed?: boolean;
  removedBy?: string;
  removedAt?: any;
  removeReason?: string;
};

export type MapScanCommentDoc = {
  id: string;
  uid: string;
  text: string;
  createdAt?: any;
  user?: CommentUserSnapshot;
  repliesCount?: number;

  removed?: boolean;
  removedBy?: string;
  removedAt?: any;
  removeReason?: string;
};

function dayKeyNow() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Firestore DOES NOT allow `undefined` anywhere in an object.
 * This removes undefined recursively (including in arrays).
 */
function stripUndefined<T>(input: T): T {
  if (input === null) return input;
  if (input === undefined) return input;

  if (Array.isArray(input)) {
    return input
      .filter((x) => x !== undefined)
      .map((x) => stripUndefined(x)) as any;
  }

  if (typeof input === "object") {
    const out: any = {};
    for (const [k, v] of Object.entries(input as any)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out;
  }

  return input;
}

/** Analytics doc refs (prevents invalid odd-segment doc paths) */
function globalAnalyticsRef() {
  // analytics/global
  return doc(db, "analytics", "global");
}

function dailyAnalyticsRef(day: string) {
  // analytics/global/daily/{YYYY-MM-DD}
  return doc(db, "analytics", "global", "daily", day);
}

/** Helper: stable per-user key for "this scan result" */
export function buildUniquePostKey(params: {
  uid: string;
  summary: PlantScanSummary;
}) {
  const top = params.summary?.topSuggestion;
  const scientificName = (top?.name ?? "unknown").trim().toLowerCase();
  const firstImg = (params.summary?.imageUrls?.[0] ?? "").trim().toLowerCase();
  return `${params.uid}__${scientificName}__${firstImg}`;
}

function upsertSnapshot(arr: ExpertSnapshot[], snap: ExpertSnapshot) {
  const exists = arr.some((x) => x.uid === snap.uid);
  return exists ? arr : [...arr, snap];
}

function removeSnapshot(arr: ExpertSnapshot[], uid: string) {
  return arr.filter((x) => x.uid !== uid);
}

async function getExpertSnapshot(uid: string): Promise<ExpertSnapshot> {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    return {
      uid,
      displayName: "Unknown Expert",
      photoURL: "",
      role: "expert",
      email: "",
    };
  }

  const data = snap.data() as any;

  return {
    uid,
    displayName: data.displayName ?? data.username ?? "Unknown Expert",
    photoURL: data.photoURL ?? "",
    role: (data.role ?? (data.isExpert ? "expert" : "regular")) as UserRole,
    email: data.email ?? "",
  };
}

async function getUserSnapshot(uid: string): Promise<MapScanUserSnapshot> {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    return { username: "Unknown", photoURL: "", role: "regular" };
  }

  const data = snap.data() as any;

  return {
    username: data.displayName ?? data.username ?? "Unknown",
    photoURL: data.photoURL ?? "",
    role: (data.role ?? (data.isExpert ? "expert" : "regular")) as UserRole,
  };
}

/** Always use latest user doc for NEW comments/replies */
async function getLatestCommentUserSnapshot(
  uid: string,
): Promise<CommentUserSnapshot> {
  if (!uid) {
    return {
      uid: "unknown",
      displayName: "Unknown",
      email: "N/A",
      role: "regular",
      photoURL: DEFAULT_AVATAR,
    };
  }

  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    return {
      uid,
      displayName: "Unknown",
      email: "N/A",
      role: "regular",
      photoURL: DEFAULT_AVATAR,
    };
  }

  const data = snap.data() as any;

  const displayName =
    String(data.displayName ?? data.username ?? "Unknown").trim() || "Unknown";

  const photoURL =
    String(data.photoURL ?? data.imageUrl ?? DEFAULT_AVATAR).trim() ||
    DEFAULT_AVATAR;

  const role =
    String(data.role ?? (data.isExpert ? "expert" : "regular")).trim() ||
    "regular";

  const email = String(data.email ?? "N/A").trim() || "N/A";

  return { uid, displayName, email, role, photoURL };
}

function toDayKeyFromPost(data: any): string | null {
  if (typeof data?.createdDay === "string" && data.createdDay.length >= 10) {
    return data.createdDay.slice(0, 10);
  }
  const ts = data?.createdAt;
  if (ts && typeof ts.toDate === "function") {
    const d = ts.toDate();
    return d ? d.toISOString().slice(0, 10) : null;
  }
  if (typeof data?.createdAtLocal === "number") {
    const d = new Date(data.createdAtLocal);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  return null;
}

/** Recompute lastMapPostAt so dashboard stays synced */
async function recomputeLastMapPostAt() {
  try {
    const q = query(
      collection(db, "map_scans"),
      orderBy("createdAt", "desc"),
      limit(1),
    );
    const snap = await getDocs(q);
    const newest = snap.docs[0]?.data() as any | undefined;

    const lastMapPostAt = newest?.createdAt ?? null;

    const b = writeBatch(db);
    b.set(globalAnalyticsRef(), { lastMapPostAt }, { merge: true });
    await b.commit();
  } catch (e) {
    console.log("[recomputeLastMapPostAt] failed:", e);
  }
}

/**
 * SAVE POST + analytics + user counters (admin needs totals)
 */
export async function saveMapScan(params: {
  uid: string;
  summary: PlantScanSummary;
  location: { latitude: number; longitude: number };
  caption: string;
  detailedAddress: string; // required
}) {
  if (!params.uid) throw new Error("Missing uid");

  const ref = collection(db, "map_scans");
  const top = params.summary?.topSuggestion;

  const uniquePostKey = buildUniquePostKey({
    uid: params.uid,
    summary: params.summary,
  });

  const exists = await hasUserPostedScan({ uid: params.uid, uniquePostKey });
  if (exists) return "ALREADY_POSTED";

  const userSnapshot = await getUserSnapshot(params.uid);

  // reverse geocode
  let readableLocation: string | null = null;
  try {
    const readable = await getReadableLocation(
      params.location.latitude,
      params.location.longitude,
    );
    readableLocation = readable?.fullAddress ?? null;
  } catch (e) {
    console.log("Failed to get readable location:", e);
  }

  const detailed = params.detailedAddress.trim();
  if (!detailed) throw new Error("Detailed address is required.");

  // Expert posts auto-verified
  const expertValidatedBy: ExpertSnapshot[] = [];
  if (userSnapshot.role === "expert") {
    const expertSnap = await getExpertSnapshot(params.uid);
    expertValidatedBy.push(expertSnap);
  }

  const batch = writeBatch(db);
  const postDocRef = doc(ref); // create id first
  const today = dayKeyNow();

  // Build payload then strip undefined deeply
  const rawPostPayload = stripUndefined({
    uid: params.uid,
    uniquePostKey,
    caption: params.caption,
    createdDay: today,

    location: params.location,
    readableLocation,
    detailedAddress: detailed,

    plant: {
      scientificName: top?.name ?? "Unknown",
      commonNames: top?.common_names ?? [],
      description: top?.description ?? "",
      imageUrls: params.summary?.imageUrls ?? [],
    },

    likes: [],
    expertValidatedBy,
    invalidatedByExpert: [],
    comments: [],
    commentsCount: 0,

    userSnapshot,
    rawSummary: params.summary,
    removed: false,
  });

  // Add Firestore sentinels + ms timestamp AFTER sanitizing
  const postPayload = {
    ...rawPostPayload,
    createdAt: serverTimestamp(),
    createdAtLocal: Date.now(),
  };

  batch.set(postDocRef, postPayload);

  // analytics counters for dashboard
  batch.set(
    globalAnalyticsRef(),
    {
      totalMapPosts: increment(1),
      lastMapPostAt: serverTimestamp(),
    },
    { merge: true },
  );

  // daily counters
  batch.set(
    dailyAnalyticsRef(today),
    {
      mapPosts: increment(1),
      lastUpdatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  // per-user counter
  batch.set(
    doc(db, "users", params.uid),
    {
      postCount: increment(1),
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  try {
    await batch.commit();
  } catch (e: any) {
    console.log("[saveMapScan] batch commit failed:", e?.message ?? e);
    throw e;
  }

  return postDocRef.id;
}

/** Check if user already posted this scan (fast query) */
export async function hasUserPostedScan(params: {
  uid: string;
  uniquePostKey: string;
}) {
  const ref = collection(db, "map_scans");

  const q = query(
    ref,
    where("uid", "==", params.uid),
    where("uniquePostKey", "==", params.uniquePostKey),
    limit(1),
  );

  const snapshot = await getDocs(q);
  return !snapshot.empty;
}

/** Fetch latest posts */
export async function fetchMapScans(): Promise<MapScanDoc[]> {
  const ref = collection(db, "map_scans");
  const q = query(ref, orderBy("createdAt", "desc"), limit(200));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<MapScanDoc, "id">),
  }));
}

/** Add comment */
export async function addCommentToMapScan(params: {
  postId: string;
  uid: string;
  text: string;
  user: CommentUserSnapshot; // ignored
}) {
  const trimmed = params.text.trim();
  if (!trimmed) return;

  if (!params.postId) throw new Error("Missing postId");
  if (!params.uid) throw new Error("Missing uid");

  const safeUser = await getLatestCommentUserSnapshot(params.uid);

  await addDoc(collection(db, "map_scans", params.postId, "comments"), {
    uid: params.uid,
    text: trimmed,
    user: stripUndefined(safeUser),
    createdAt: serverTimestamp(),
    removed: false,
    repliesCount: 0,
  });

  await updateDoc(doc(db, "map_scans", params.postId), {
    commentsCount: increment(1),
  });

  // notify post owner
  const postRef = doc(db, "map_scans", params.postId);
  const postSnap = await getDoc(postRef);
  const postOwnerUid = postSnap.exists() ? (postSnap.data() as any).uid : null;

  if (postOwnerUid && postOwnerUid !== params.uid) {
    const name = safeUser.displayName ?? "Someone";
    await sendIndiePush({
      toUid: postOwnerUid,
      title: "New comment 💬",
      message: `${name} commented on your post.`,
      pushData: { type: "map_comment", postId: params.postId },
    });
  }
}

/** ADD REPLY */
export async function addReplyToComment(params: {
  postId: string;
  commentId: string;
  uid: string;
  text: string;
  user: CommentUserSnapshot; // ignored
}) {
  const trimmed = params.text.trim();
  if (!trimmed) return;

  if (!params.postId) throw new Error("Missing postId");
  if (!params.commentId) throw new Error("Missing commentId");
  if (!params.uid) throw new Error("Missing uid");

  const safeUser = await getLatestCommentUserSnapshot(params.uid);

  await addDoc(
    collection(
      db,
      "map_scans",
      params.postId,
      "comments",
      params.commentId,
      "replies",
    ),
    {
      uid: params.uid,
      text: trimmed,
      user: stripUndefined(safeUser),
      createdAt: serverTimestamp(),
      removed: false,
    },
  );

  const batch = writeBatch(db);

  batch.update(
    doc(db, "map_scans", params.postId, "comments", params.commentId),
    { repliesCount: increment(1) },
  );

  batch.update(doc(db, "map_scans", params.postId), {
    commentsCount: increment(1),
  });

  await batch.commit();

  // notify comment owner
  const commentRef = doc(
    db,
    "map_scans",
    params.postId,
    "comments",
    params.commentId,
  );
  const commentSnap = await getDoc(commentRef);
  const commentOwnerUid = commentSnap.exists()
    ? (commentSnap.data() as any).uid
    : null;

  if (commentOwnerUid && commentOwnerUid !== params.uid) {
    const name = safeUser.displayName ?? "Someone";
    await sendIndiePush({
      toUid: commentOwnerUid,
      title: "New reply 💬",
      message: `${name} replied to your comment.`,
      pushData: {
        type: "map_reply",
        postId: params.postId,
        commentId: params.commentId,
      },
    });
  }
}

/** DELETE ONE REPLY */
export async function deleteReplyFromComment(params: {
  postId: string;
  commentId: string;
  replyId: string;
}) {
  if (!params.postId) throw new Error("Missing postId");
  if (!params.commentId) throw new Error("Missing commentId");
  if (!params.replyId) throw new Error("Missing replyId");

  const replyRef = doc(
    db,
    "map_scans",
    params.postId,
    "comments",
    params.commentId,
    "replies",
    params.replyId,
  );

  const batch = writeBatch(db);

  batch.delete(replyRef);

  batch.update(
    doc(db, "map_scans", params.postId, "comments", params.commentId),
    { repliesCount: increment(-1) },
  );

  batch.update(doc(db, "map_scans", params.postId), {
    commentsCount: increment(-1),
  });

  await batch.commit();
}

/** DELETE COMMENT (and all its replies) */
export async function deleteCommentFromMapScan(params: {
  postId: string;
  commentId: string;
}) {
  if (!params.postId) throw new Error("Missing postId");
  if (!params.commentId) throw new Error("Missing commentId");

  const commentRef = doc(
    db,
    "map_scans",
    params.postId,
    "comments",
    params.commentId,
  );

  const repliesRef = collection(
    db,
    "map_scans",
    params.postId,
    "comments",
    params.commentId,
    "replies",
  );

  const repliesSnap = await getDocs(repliesRef);
  const replyCount = repliesSnap.size;

  const batch = writeBatch(db);

  repliesSnap.docs.forEach((r) => batch.delete(r.ref));
  batch.delete(commentRef);

  batch.update(doc(db, "map_scans", params.postId), {
    commentsCount: increment(-(1 + replyCount)),
  });

  await batch.commit();

  return { ok: true as const, deletedReplies: replyCount };
}

/** Admin-friendly: soft remove */
export async function softRemoveComment(params: {
  postId: string;
  commentId: string;
  adminUid: string;
  reason: "harmful_advice" | "spam" | "other";
}) {
  await updateDoc(
    doc(db, "map_scans", params.postId, "comments", params.commentId),
    {
      removed: true,
      removedBy: params.adminUid,
      removedAt: serverTimestamp(),
      removeReason: params.reason,
    },
  );
}

export async function softRemoveReply(params: {
  postId: string;
  commentId: string;
  replyId: string;
  adminUid: string;
  reason: "harmful_advice" | "spam" | "other";
}) {
  await updateDoc(
    doc(
      db,
      "map_scans",
      params.postId,
      "comments",
      params.commentId,
      "replies",
      params.replyId,
    ),
    {
      removed: true,
      removedBy: params.adminUid,
      removedAt: serverTimestamp(),
      removeReason: params.reason,
    },
  );
}

// Delete map scan by uniquePostKey (used by MyGardenScreen)
export async function deleteMapScanByUniquePostKey(params: {
  uid: string;
  uniquePostKey: string;
}) {
  if (!params.uid) throw new Error("Missing uid");
  if (!params.uniquePostKey) throw new Error("Missing uniquePostKey");

  const ref = collection(db, "map_scans");

  const q = query(
    ref,
    where("uid", "==", params.uid),
    where("uniquePostKey", "==", params.uniquePostKey),
    limit(1),
  );

  const snap = await getDocs(q);

  if (snap.empty) {
    return { ok: false as const, reason: "NOT_FOUND" as const };
  }

  const postId = snap.docs[0].id;

  await deleteMapScanDeep({
    postId,
    ownerUid: params.uid,
  });

  return { ok: true as const, postId };
}

/**
 * Deep delete:
 * - deletes post
 * - deletes all comments
 * - deletes all replies
 * - decrements analytics/global totalMapPosts
 * - decrements analytics/global/daily/{day}.mapPosts
 * - decrements users/{uid}.postCount
 * - recomputes analytics/global.lastMapPostAt (sync dashboard)
 */
export async function deleteMapScanDeep(params: {
  postId: string;
  ownerUid?: string; // optional; we can discover from post doc
}) {
  if (!params.postId) throw new Error("Missing postId");

  const postRef = doc(db, "map_scans", params.postId);

  const postSnap = await getDoc(postRef);
  if (!postSnap.exists()) {
    return { ok: false as const, reason: "POST_NOT_FOUND" as const };
  }

  const postData: any = postSnap.data();

  const ownerUid =
    typeof postData?.uid === "string"
      ? postData.uid
      : (params.ownerUid ?? null);

  const createdDay = toDayKeyFromPost(postData);

  // gather comments + replies
  const commentsCol = collection(db, "map_scans", params.postId, "comments");
  const commentsSnap = await getDocs(commentsCol);

  let batch = writeBatch(db);
  let opCount = 0;

  for (const c of commentsSnap.docs) {
    const commentId = c.id;

    const repliesCol = collection(
      db,
      "map_scans",
      params.postId,
      "comments",
      commentId,
      "replies",
    );
    const repliesSnap = await getDocs(repliesCol);

    for (const r of repliesSnap.docs) {
      batch.delete(r.ref);
      opCount++;
      if (opCount >= 450) {
        await batch.commit();
        batch = writeBatch(db);
        opCount = 0;
      }
    }

    batch.delete(c.ref);
    opCount++;
    if (opCount >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  }

  // delete the post
  batch.delete(postRef);

  // analytics/global
  batch.set(
    globalAnalyticsRef(),
    { totalMapPosts: increment(-1) },
    { merge: true },
  );

  // daily
  if (createdDay) {
    batch.set(
      dailyAnalyticsRef(createdDay),
      { mapPosts: increment(-1), lastUpdatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  // per-user counter (only if we know ownerUid)
  if (ownerUid) {
    batch.set(
      doc(db, "users", ownerUid),
      { postCount: increment(-1), updatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  await batch.commit();

  // keep dashboard synced
  await recomputeLastMapPostAt();

  return { ok: true as const, ownerUid, createdDay };
}

/** Toggle like */
export async function toggleLikeMapScan(params: {
  postId: string;
  uid: string;
}) {
  const ref = doc(db, "map_scans", params.postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as any;
  const likes: string[] = data.likes ?? [];
  const alreadyLiked = likes.includes(params.uid);

  await updateDoc(ref, {
    likes: alreadyLiked ? arrayRemove(params.uid) : arrayUnion(params.uid),
  });

  // notify only when user just liked
  const postOwnerUid = data.uid;
  if (!alreadyLiked && postOwnerUid && postOwnerUid !== params.uid) {
    const liker = await getLatestCommentUserSnapshot(params.uid);
    const name = liker.displayName ?? "Someone";
    await sendIndiePush({
      toUid: postOwnerUid,
      title: "New like 💚",
      message: `${name} liked your post.`,
      pushData: { type: "map_like", postId: params.postId },
    });
  }
}

/** Toggle expert validate + notify post owner */
export async function toggleExpertValidate(params: {
  postId: string;
  expertUid: string;
}) {
  const ref = doc(db, "map_scans", params.postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as any;

  const validated: ExpertSnapshot[] = data.expertValidatedBy ?? [];
  const invalidated: ExpertSnapshot[] = data.invalidatedByExpert ?? [];

  const expertSnap = await getExpertSnapshot(params.expertUid);

  const alreadyValidated = validated.some((x) => x.uid === params.expertUid);

  const nextValidated = alreadyValidated
    ? removeSnapshot(validated, params.expertUid)
    : upsertSnapshot(validated, expertSnap);

  const nextInvalidated = removeSnapshot(invalidated, params.expertUid);

  await updateDoc(ref, {
    expertValidatedBy: nextValidated,
    invalidatedByExpert: nextInvalidated,
  });

  const postOwnerUid = data.uid;
  const justValidated = !alreadyValidated;

  if (justValidated && postOwnerUid && postOwnerUid !== params.expertUid) {
    const expertLabel =
      expertSnap?.displayName?.trim() ||
      expertSnap?.email?.trim() ||
      "An expert";

    await sendIndiePush({
      toUid: postOwnerUid,
      title: "Post validated ✅",
      message: `${expertLabel} validated your post.`,
      pushData: { type: "map_expert_validated", postId: params.postId },
    });
  }
}

/** Toggle expert invalidate + notify post owner */
export async function toggleExpertInvalidate(params: {
  postId: string;
  expertUid: string;
}) {
  const ref = doc(db, "map_scans", params.postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as any;

  const invalidated: ExpertSnapshot[] = data.invalidatedByExpert ?? [];
  const validated: ExpertSnapshot[] = data.expertValidatedBy ?? [];

  const expertSnap = await getExpertSnapshot(params.expertUid);

  const alreadyInvalidated = invalidated.some(
    (x) => x.uid === params.expertUid,
  );

  const nextInvalidated = alreadyInvalidated
    ? removeSnapshot(invalidated, params.expertUid)
    : upsertSnapshot(invalidated, expertSnap);

  const nextValidated = removeSnapshot(validated, params.expertUid);

  await updateDoc(ref, {
    invalidatedByExpert: nextInvalidated,
    expertValidatedBy: nextValidated,
  });

  const postOwnerUid = data.uid;
  const justInvalidated = !alreadyInvalidated;

  if (justInvalidated && postOwnerUid && postOwnerUid !== params.expertUid) {
    const expertLabel =
      expertSnap?.displayName?.trim() ||
      expertSnap?.email?.trim() ||
      "An expert";

    await sendIndiePush({
      toUid: postOwnerUid,
      title: "Post invalidated 🚫",
      message: `${expertLabel} invalidated your post.`,
      pushData: { type: "map_expert_invalidated", postId: params.postId },
    });
  }
}
