import { db } from "../../config/firebase";
import {
  collection,
  collectionGroup,
  doc,
  getDocs,
  limit,
  query,
  where,
  writeBatch,
  orderBy,
} from "firebase/firestore";

export type UserRole = "regular" | "expert";

const DEFAULT_AVATAR =
  "https://res.cloudinary.com/dn2iechhl/image/upload/v1770614019/dnvu5qi7voondxp2zpmg.png";

function safeString(v: any, fallback = ""): string {
  return typeof v === "string" && v.trim() ? v.trim() : fallback;
}

function safeRole(v: any): UserRole {
  return v === "expert" ? "expert" : "regular";
}

function isIndexError(e: any) {
  const msg = String(e?.message ?? e);
  return (
    msg.includes("requires a COLLECTION_GROUP") ||
    msg.includes("requires an index") ||
    msg.includes("COLLECTION_GROUP_ASC")
  );
}

/** ✅ Update the author snapshot in POSTS (map_scans docs) */
export async function propagateUserSnapshotToMapScans(params: {
  uid: string;
  username: string;
  photoURL: string;
  role: UserRole;
}) {
  const uid = safeString(params.uid);
  const username = safeString(params.username, "Unknown");
  const photoURL = safeString(params.photoURL, DEFAULT_AVATAR);
  const role = safeRole(params.role);

  if (!uid) throw new Error("Missing uid");

  const col = collection(db, "map_scans");
  const q = query(col, where("uid", "==", uid));

  const snap = await getDocs(q);
  if (snap.empty) return { updated: 0 };

  let batch = writeBatch(db);
  let opCount = 0;
  let updated = 0;

  for (const d of snap.docs) {
    batch.update(d.ref, { userSnapshot: { username, photoURL, role } });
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

/**
 * ✅ Primary: uses collectionGroup (needs index)
 * ✅ Fallback: if missing index, scans recent posts and updates subcollections (NO index needed)
 */
export async function propagateUserSnapshotToMapScanComments(params: {
  uid: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  email?: string;
}): Promise<
  | {
      ok: true;
      updatedComments: number;
      updatedReplies: number;
      mode: "collectionGroup" | "fallbackNoIndex";
    }
  | { ok: false; reason: "OTHER_ERROR"; message: string }
> {
  const uid = safeString(params.uid);
  const displayName = safeString(params.displayName, "Unknown");
  const photoURL = safeString(params.photoURL, DEFAULT_AVATAR);
  const role = safeRole(params.role);
  const email = safeString(params.email, "N/A");

  if (!uid) throw new Error("Missing uid");

  // ---------------------------
  // 1) TRY collectionGroup (fast)
  // ---------------------------
  try {
    let updatedComments = 0;
    let updatedReplies = 0;

    // COMMENTS
    {
      const qComments = query(
        collectionGroup(db, "comments"),
        where("uid", "==", uid),
      );
      const snap = await getDocs(qComments);

      let batch = writeBatch(db);
      let opCount = 0;

      for (const d of snap.docs) {
        batch.update(d.ref, {
          "user.uid": uid,
          "user.displayName": displayName,
          "user.photoURL": photoURL,
          "user.role": role,
          "user.email": email,
        });

        updatedComments++;
        opCount++;

        if (opCount >= 450) {
          await batch.commit();
          batch = writeBatch(db);
          opCount = 0;
        }
      }

      if (opCount > 0) await batch.commit();
    }

    // REPLIES
    {
      const qReplies = query(
        collectionGroup(db, "replies"),
        where("uid", "==", uid),
      );
      const snap = await getDocs(qReplies);

      let batch = writeBatch(db);
      let opCount = 0;

      for (const d of snap.docs) {
        batch.update(d.ref, {
          "user.uid": uid,
          "user.displayName": displayName,
          "user.photoURL": photoURL,
          "user.role": role,
          "user.email": email,
        });

        updatedReplies++;
        opCount++;

        if (opCount >= 450) {
          await batch.commit();
          batch = writeBatch(db);
          opCount = 0;
        }
      }

      if (opCount > 0) await batch.commit();
    }

    return {
      ok: true,
      updatedComments,
      updatedReplies,
      mode: "collectionGroup",
    };
  } catch (e: any) {
    // ---------------------------
    // 2) FALLBACK: NO-INDEX scan
    // ---------------------------
    if (!isIndexError(e)) {
      return {
        ok: false,
        reason: "OTHER_ERROR",
        message: String(e?.message ?? e),
      };
    }

    // Scan recent posts (adjust limit if you want)
    const postsSnap = await getDocs(
      query(
        collection(db, "map_scans"),
        orderBy("createdAt", "desc"),
        limit(300),
      ),
    );

    let updatedComments = 0;
    let updatedReplies = 0;

    let batch = writeBatch(db);
    let opCount = 0;

    for (const post of postsSnap.docs) {
      const postId = post.id;

      // Update COMMENTS authored by uid in this post (no index needed)
      const commentsSnap = await getDocs(
        query(
          collection(db, "map_scans", postId, "comments"),
          where("uid", "==", uid),
        ),
      );

      for (const c of commentsSnap.docs) {
        batch.update(c.ref, {
          "user.uid": uid,
          "user.displayName": displayName,
          "user.photoURL": photoURL,
          "user.role": role,
          "user.email": email,
        });

        updatedComments++;
        opCount++;

        if (opCount >= 450) {
          await batch.commit();
          batch = writeBatch(db);
          opCount = 0;
        }
      }

      // Replies can exist under ANY comment, so we must scan comments IDs.
      // We only read comment IDs (limit to reduce cost).
      const allCommentsSnap = await getDocs(
        query(collection(db, "map_scans", postId, "comments"), limit(80)),
      );

      for (const c of allCommentsSnap.docs) {
        const commentId = c.id;

        const repliesSnap = await getDocs(
          query(
            collection(
              db,
              "map_scans",
              postId,
              "comments",
              commentId,
              "replies",
            ),
            where("uid", "==", uid),
          ),
        );

        for (const r of repliesSnap.docs) {
          batch.update(r.ref, {
            "user.uid": uid,
            "user.displayName": displayName,
            "user.photoURL": photoURL,
            "user.role": role,
            "user.email": email,
          });

          updatedReplies++;
          opCount++;

          if (opCount >= 450) {
            await batch.commit();
            batch = writeBatch(db);
            batch = writeBatch(db);
            opCount = 0;
          }
        }
      }
    }

    if (opCount > 0) await batch.commit();

    return {
      ok: true,
      updatedComments,
      updatedReplies,
      mode: "fallbackNoIndex",
    };
  }
}
