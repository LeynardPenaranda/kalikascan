import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../../../config/firebase";

export async function updateUserDocProfile(params: {
  uid: string;
  displayName?: string;
  photoURL?: string;
  photoPublicId?: string | null;
}) {
  const { uid, displayName, photoURL, photoPublicId } = params;
  if (!uid) throw new Error("Missing uid");

  const userRef = doc(db, "users", uid);

  const updates: Record<string, any> = {
    updatedAt: serverTimestamp(),
  };

  // name
  if (typeof displayName === "string" && displayName.trim()) {
    const name = displayName.trim();
    updates.displayName = name;
    updates.username = name;
  }

  // photo url
  if (typeof photoURL === "string" && photoURL.trim()) {
    const url = photoURL.trim();
    updates.photoURL = url;
    updates.imageUrl = url;
  }

  // photo public id (store for delete later)
  if (photoPublicId !== undefined) {
    updates.photoPublicId = photoPublicId; // can be string or null
  }

  await setDoc(userRef, updates, { merge: true });
  return { ok: true };
}

export async function markUserActive(uid: string) {
  if (!uid) throw new Error("Missing uid");

  const userRef = doc(db, "users", uid);

  const updates: Record<string, any> = {
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(userRef, updates, { merge: true });
  return { ok: true };
}
