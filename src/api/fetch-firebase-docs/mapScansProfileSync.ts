import { db } from "../../config/firebase";
import {
  collection,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";

export async function propagateUserSnapshotToMapScans(params: {
  uid: string;
  username: string;
  photoURL: string;
  role: "regular" | "expert";
}) {
  const { uid, username, photoURL, role } = params;

  const col = collection(db, "map_scans");
  const q = query(col, where("uid", "==", uid));

  const snap = await getDocs(q);
  if (snap.empty) return { updated: 0 };

  let batch = writeBatch(db);
  let count = 0;
  let updated = 0;

  for (const d of snap.docs) {
    batch.update(d.ref, {
      userSnapshot: {
        username,
        photoURL,
        role,
      },
    });

    updated++;
    count++;

    // Firestore batch limit safety
    if (count >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      count = 0;
    }
  }

  if (count > 0) await batch.commit();

  return { updated };
}
