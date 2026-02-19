import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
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
    const name = displayName.trim();
    updates.displayName = name;
    updates.username = name;
  }

  // keep both fields because your app uses imageUrl + your map uses photoURL
  if (typeof photoURL === "string" && photoURL.trim()) {
    const url = photoURL.trim();
    updates.photoURL = url;
    updates.imageUrl = url;
  }

  //  IMPORTANT:
  // updateDoc() fails if the document doesn't exist.
  // setDoc(..., { merge:true }) works whether or not it exists.
  await setDoc(userRef, updates, { merge: true });

  return { ok: true };
}

/**
 * NEW: For "Active users today" admin metric
 * Call this on app open / after login.
 */
export async function markUserActive(uid: string) {
  if (!uid) throw new Error("Missing uid");

  // same idea: safe even if doc doesn't exist yet
  await setDoc(
    doc(db, "users", uid),
    {
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return { ok: true };
}
// import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
// import { db } from "../../../config/firebase";

// export async function updateUserDocProfile(params: {
//   uid: string;
//   displayName?: string;
//   photoURL?: string;
// }) {
//   const { uid, displayName, photoURL } = params;
//   if (!uid) throw new Error("Missing uid");

//   const userRef = doc(db, "users", uid);

//   const updates: Record<string, any> = {
//     updatedAt: serverTimestamp(),
//   };

//   // keep both fields because you have username + displayName in the DB
//   if (typeof displayName === "string" && displayName.trim()) {
//     updates.displayName = displayName.trim();
//     updates.username = displayName.trim();
//   }

//   // keep both fields because your app uses imageUrl + your map uses photoURL
//   if (typeof photoURL === "string" && photoURL.trim()) {
//     updates.photoURL = photoURL.trim();
//     updates.imageUrl = photoURL.trim();
//   }

//   await updateDoc(userRef, updates);

//   return { ok: true };
// }
