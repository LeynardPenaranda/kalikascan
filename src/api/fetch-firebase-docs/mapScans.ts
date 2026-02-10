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
} from "firebase/firestore";
import type { PlantScanSummary } from "../../utils/plantIdSummary";

/** ✅ Comment inside the post doc */
export type MapScanComment = {
  uid: string;
  text: string;
  createdAt?: any;
};

export type MapScanDoc = {
  id: string;
  uid: string;

  /** ✅ NEW: Unique key so we can check if this scan was already posted by this user */
  uniquePostKey: string;

  caption: string;
  createdAt?: any;

  location: { latitude: number; longitude: number };

  plant: {
    scientificName: string;
    commonNames: string[];
    description?: string;
    imageUrls: string[];
  };

  likes: string[]; // uid array
  expertValidatedBy: string[]; // expert uid array

  comments: MapScanComment[];
  commentsCount: number;

  userSnapshot?: {
    username?: string;
    photoURL?: string;
  };

  rawSummary?: PlantScanSummary;
};

/**
 * ✅ Helper:
 * Create a stable key that represents "this scan result".
 * - Uses scientificName + first image url (if available) to reduce duplicates.
 * - Also includes uid to make it "per user".
 *
 * NOTE: If you have a better stable ID (like lastScan.firestoreId), use that instead.
 */
export function buildUniquePostKey(params: {
  uid: string;
  summary: PlantScanSummary;
}) {
  const top = params.summary?.topSuggestion;
  const scientificName = (top?.name ?? "unknown").trim().toLowerCase();
  const firstImg = (params.summary?.imageUrls?.[0] ?? "").trim().toLowerCase();

  // Keep it short but consistent
  return `${params.uid}__${scientificName}__${firstImg}`;
}

export async function saveMapScan(params: {
  uid: string;
  summary: PlantScanSummary;
  location: { latitude: number; longitude: number };
  caption: string;
  userSnapshot?: { username?: string; photoURL?: string };
}) {
  const ref = collection(db, "map_scans");
  const top = params.summary.topSuggestion;

  const uniquePostKey = buildUniquePostKey({
    uid: params.uid,
    summary: params.summary,
  });

  // ✅ OPTIONAL SAFETY: prevent duplicates at write-time (best effort)
  // If you want hard prevention, you'd typically use a deterministic docId,
  // but this is already good for UI + basic prevention.
  const exists = await hasUserPostedScan({
    uid: params.uid,
    uniquePostKey,
  });
  if (exists) {
    // return something meaningful
    return "ALREADY_POSTED";
  }

  const docRef = await addDoc(ref, {
    uid: params.uid,
    uniquePostKey, // ✅ store it
    caption: params.caption,
    createdAt: serverTimestamp(),

    location: params.location,

    plant: {
      scientificName: top?.name ?? "Unknown",
      commonNames: top?.common_names ?? [],
      description: top?.description ?? "",
      imageUrls: params.summary.imageUrls ?? [],
    },

    likes: [],
    expertValidatedBy: [],

    comments: [],
    commentsCount: 0,

    userSnapshot: params.userSnapshot ?? null,
    rawSummary: params.summary,
  });

  return docRef.id;
}

/** ✅ Check if user already posted this scan (fast query) */
export async function hasUserPostedScan(params: {
  uid: string;
  uniquePostKey: string;
}): Promise<boolean> {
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

/** ✅ Fetch latest posts */
export async function fetchMapScans(): Promise<MapScanDoc[]> {
  const ref = collection(db, "map_scans");
  const q = query(ref, orderBy("createdAt", "desc"), limit(200));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<MapScanDoc, "id">),
  }));
}

/** ✅ Add comment to a post (array) */
export async function addCommentToMapScan(params: {
  postId: string;
  uid: string;
  text: string;
}) {
  const trimmed = params.text.trim();
  if (!trimmed) return;

  const ref = doc(db, "map_scans", params.postId);

  await updateDoc(ref, {
    comments: arrayUnion({
      uid: params.uid,
      text: trimmed,
      createdAt: serverTimestamp(),
    }),
    commentsCount: increment(1),
  });
}

/** ✅ Toggle like (adds uid if not liked, removes if already liked) */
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

/** ✅ Toggle expert validation (same as likes, but experts only in UI) */
export async function toggleExpertValidate(params: {
  postId: string;
  expertUid: string;
}) {
  const ref = doc(db, "map_scans", params.postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as any;
  const validated: string[] = data.expertValidatedBy ?? [];
  const alreadyValidated = validated.includes(params.expertUid);

  await updateDoc(ref, {
    expertValidatedBy: alreadyValidated
      ? arrayRemove(params.expertUid)
      : arrayUnion(params.expertUid),
  });
}

export async function deleteMapScanByUniquePostKey(params: {
  uid: string;
  uniquePostKey: string;
}) {
  const { uid, uniquePostKey } = params;

  // ✅ IMPORTANT: must match your real collection name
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
