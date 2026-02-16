import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../../../config/firebase";

export async function updateUserDocProfile(params: {
  uid: string;
  displayName?: string;
  photoURL?: string;
}) {
  const { uid, displayName, photoURL } = params;
  if (!uid) throw new Error("Missing uid");

  const userRef = doc(db, "users", uid);

  const updates: Record<string, any> = {
    updatedAt: serverTimestamp(),
  };

  // keep both fields because you have username + displayName in the DB
  if (typeof displayName === "string" && displayName.trim()) {
    updates.displayName = displayName.trim();
    updates.username = displayName.trim();
  }

  // keep both fields because your app uses imageUrl + your map uses photoURL
  if (typeof photoURL === "string" && photoURL.trim()) {
    updates.photoURL = photoURL.trim();
    updates.imageUrl = photoURL.trim();
  }

  await updateDoc(userRef, updates);

  return { ok: true };
}
