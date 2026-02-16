import { db } from "../../config/firebase";
import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  limit,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  increment,
  getDoc,
  where,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import type { PlantScanSummary } from "../../utils/plantIdSummary";
import { getReadableLocation } from "../../utils/getReadableLocation";
import { PlantIdTopSuggestion } from "../../types/plantId";

/** ✅ Comment inside the post doc */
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
  uid: string; // ✅ required for toggling
  displayName: string;
  photoURL: string;
  role: UserRole; // should be "expert"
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

  // arrays store expert snapshots
  expertValidatedBy: ExpertSnapshot[];
  invalidatedByExpert: ExpertSnapshot[];

  comments: MapScanComment[];
  commentsCount: number;

  userSnapshot?: MapScanUserSnapshot;
  rawSummary?: {
    topSuggestion?: PlantIdTopSuggestion;
  };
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
};

export type MapScanCommentDoc = {
  id: string;
  uid: string;
  text: string;
  createdAt?: any; // Firestore Timestamp
  user?: CommentUserSnapshot;
  repliesCount?: number;
};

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

export async function saveMapScan(params: {
  uid: string;
  summary: PlantScanSummary;
  location: { latitude: number; longitude: number };
  caption: string;
  barangay?: string;
  purok?: string;
}) {
  const ref = collection(db, "map_scans");
  const top = params.summary.topSuggestion;

  const uniquePostKey = buildUniquePostKey({
    uid: params.uid,
    summary: params.summary,
  });

  const exists = await hasUserPostedScan({ uid: params.uid, uniquePostKey });
  if (exists) return "ALREADY_POSTED";

  const userSnapshot = await getUserSnapshot(params.uid);

  //  readable location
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

  //  Expert posts are "already verified" by default:
  // We store the expert’s snapshot in expertValidatedBy immediately.
  const expertValidatedBy: ExpertSnapshot[] = [];
  if (userSnapshot.role === "expert") {
    const expertSnap = await getExpertSnapshot(params.uid);
    expertValidatedBy.push(expertSnap);
  }

  const docRef = await addDoc(ref, {
    uid: params.uid,
    uniquePostKey,
    caption: params.caption,
    createdAt: serverTimestamp(),
    location: params.location,
    readableLocation,
    barangay: params.barangay?.trim() ? params.barangay.trim() : null,
    purok: params.purok?.trim() ? params.purok.trim() : null,

    plant: {
      scientificName: top?.name ?? "Unknown",
      commonNames: top?.common_names ?? [],
      description: top?.description ?? "",
      imageUrls: params.summary.imageUrls ?? [],
    },

    likes: [],
    expertValidatedBy, // auto-verified if expert posted
    invalidatedByExpert: [], //  empty by default
    comments: [],
    commentsCount: 0,

    userSnapshot,
    rawSummary: params.summary,
  });

  return docRef.id;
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

/** Add comment to a post */
export async function addCommentToMapScan(params: {
  postId: string;
  uid: string;
  text: string;
  user: CommentUserSnapshot;
}) {
  const trimmed = params.text.trim();
  if (!trimmed) return;

  if (!params.postId) throw new Error("Missing postId");
  if (!params.uid) throw new Error("Missing uid");

  const DEFAULT_AVATAR =
    "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png";

  // Firestore-safe snapshot: never store undefined
  const safeUser: CommentUserSnapshot = {
    uid: params.user.uid ?? params.uid,
    displayName: params.user.displayName ?? "Unknown",
    email: params.user.email ?? "N/A",
    role: (params.user.role as any) ?? "regular",

    // IMPORTANT: always a string (no undefined)
    photoURL: params.user.photoURL ?? DEFAULT_AVATAR,
  };

  // 1) add comment to subcollection
  await addDoc(collection(db, "map_scans", params.postId, "comments"), {
    uid: params.uid,
    text: trimmed,
    user: safeUser,
    createdAt: serverTimestamp(), // ✅ allowed in addDoc
  });

  // 2) increment count in parent doc
  await updateDoc(doc(db, "map_scans", params.postId), {
    commentsCount: increment(1),
  });
}

// Delete Comment
export async function deleteCommentFromMapScan(params: {
  postId: string;
  commentId: string;
}) {
  if (!params.postId || !params.commentId) return;

  // 1) read replies first (so we know how many)
  const repliesCol = collection(
    db,
    "map_scans",
    params.postId,
    "comments",
    params.commentId,
    "replies",
  );

  const repliesSnap = await getDocs(repliesCol);
  const repliesCount = repliesSnap.size;

  // 2) delete all replies docs
  await Promise.all(
    repliesSnap.docs.map((d) =>
      deleteDoc(
        doc(
          db,
          "map_scans",
          params.postId,
          "comments",
          params.commentId,
          "replies",
          d.id,
        ),
      ),
    ),
  );

  // 3) delete the comment doc
  await deleteDoc(
    doc(db, "map_scans", params.postId, "comments", params.commentId),
  );

  // 4) decrement post commentsCount by (1 comment + repliesCount)
  await updateDoc(doc(db, "map_scans", params.postId), {
    commentsCount: increment(-(1 + repliesCount)),
  });
}

// Add reply comment
export async function addReplyToComment(params: {
  postId: string;
  commentId: string;
  uid: string;
  text: string;
  user: CommentUserSnapshot;
}) {
  const trimmed = params.text.trim();
  if (!trimmed) return;

  if (!params.postId) throw new Error("Missing postId");
  if (!params.commentId) throw new Error("Missing commentId");
  if (!params.uid) throw new Error("Missing uid");

  const DEFAULT_AVATAR =
    "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png";

  const safeUser: CommentUserSnapshot = {
    uid: params.user.uid ?? params.uid,
    displayName: params.user.displayName ?? "Unknown",
    email: params.user.email ?? "N/A",
    role: (params.user.role as any) ?? "regular",
    photoURL: params.user.photoURL ?? DEFAULT_AVATAR,
  };

  // 1) add reply doc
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
      user: safeUser,
      createdAt: serverTimestamp(),
    },
  );

  // 2) increment repliesCount on comment doc
  await updateDoc(
    doc(db, "map_scans", params.postId, "comments", params.commentId),
    { repliesCount: increment(1) },
  );

  // ✅ 3) also count replies into post commentsCount
  await updateDoc(doc(db, "map_scans", params.postId), {
    commentsCount: increment(1),
  });
}

// Delete reply (optional, only if you need it)
export async function deleteReplyFromComment(params: {
  postId: string;
  commentId: string;
  replyId: string;
}) {
  if (!params.postId || !params.commentId || !params.replyId) return;

  await deleteDoc(
    doc(
      db,
      "map_scans",
      params.postId,
      "comments",
      params.commentId,
      "replies",
      params.replyId,
    ),
  );

  // 1) decrement repliesCount on comment doc
  await updateDoc(
    doc(db, "map_scans", params.postId, "comments", params.commentId),
    { repliesCount: increment(-1) },
  );

  // 2) also decrement post commentsCount
  await updateDoc(doc(db, "map_scans", params.postId), {
    commentsCount: increment(-1),
  });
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
}

/**  Toggle expert validate (adds/removes ExpertSnapshot) */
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

  //  if validating, remove this expert from invalidated list
  const nextInvalidated = removeSnapshot(invalidated, params.expertUid);

  await updateDoc(ref, {
    expertValidatedBy: nextValidated,
    invalidatedByExpert: nextInvalidated,
  });
}

/**  Toggle expert invalidate (adds/removes ExpertSnapshot) */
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

  // if invalidating, remove this expert from validated list
  const nextValidated = removeSnapshot(validated, params.expertUid);

  await updateDoc(ref, {
    invalidatedByExpert: nextInvalidated,
    expertValidatedBy: nextValidated,
  });
}
// Delete Map Scan or Post in Map
export async function deleteMapScanByUniquePostKey(params: {
  uid: string;
  uniquePostKey: string;
}) {
  const { uid, uniquePostKey } = params;

  const col = collection(db, "map_scans");

  const q = query(
    col,
    where("uid", "==", uid),
    where("uniquePostKey", "==", uniquePostKey),
  );

  const snap = await getDocs(q);

  if (snap.empty) return { status: "NOT_FOUND" as const, deleted: 0 };

  await Promise.all(
    snap.docs.map((d) => deleteDoc(doc(db, "map_scans", d.id))),
  );

  return { status: "DELETED" as const, deleted: snap.size };
}

export async function updateUserPhotoInMapScans(params: {
  uid: string;
  newPhotoURL: string;
}) {
  const { uid, newPhotoURL } = params;

  const col = collection(db, "map_scans");
  const q = query(col, where("uid", "==", uid));

  const snap = await getDocs(q);
  if (snap.empty) return { updated: 0 };

  // batch writes (500 limit per batch)
  let updated = 0;
  let batch = writeBatch(db);
  let opCount = 0;

  for (const d of snap.docs) {
    batch.update(d.ref, {
      "userSnapshot.photoURL": newPhotoURL,
    });
    updated++;
    opCount++;

    if (opCount >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  }

  if (opCount > 0) await batch.commit();

  return { updated };
}

export async function updateExpertPhotoInMapScans(params: {
  uid: string;
  newPhotoURL: string;
}) {
  const { uid, newPhotoURL } = params;

  const col = collection(db, "map_scans");
  const q = query(col, limit(200)); // or higher, but you already fetch 200

  const snap = await getDocs(q);
  if (snap.empty) return { updated: 0 };

  let updated = 0;
  let batch = writeBatch(db);
  let opCount = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data() as any;

    const validated: any[] = data.expertValidatedBy ?? [];
    const invalidated: any[] = data.invalidatedByExpert ?? [];

    let changed = false;

    const nextValidated = validated.map((x) => {
      if (x?.uid === uid && x.photoURL !== newPhotoURL) {
        changed = true;
        return { ...x, photoURL: newPhotoURL };
      }
      return x;
    });

    const nextInvalidated = invalidated.map((x) => {
      if (x?.uid === uid && x.photoURL !== newPhotoURL) {
        changed = true;
        return { ...x, photoURL: newPhotoURL };
      }
      return x;
    });

    if (!changed) continue;

    batch.update(docSnap.ref, {
      expertValidatedBy: nextValidated,
      invalidatedByExpert: nextInvalidated,
    });

    updated++;
    opCount++;

    if (opCount >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  }

  if (opCount > 0) await batch.commit();

  return { updated };
}
