import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { User } from "firebase/auth";
import { db } from "../../config/firebase";
import { DEFAULT_AVATAR } from "../../constants/defaultAvatar";

export const getUserDocument = async (uid: string) => {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) return null;

  const data = snap.data();

  return {
    uid: data.uid ?? uid,
    email: data.email ?? null,
    displayName: data.displayName ?? "Anonymous",
    photoURL: data.photoURL ?? DEFAULT_AVATAR,
    createdAt: data.createdAt ?? null,
    role: data.role ?? "regular",
  };
};
export const createUserDocumentIfNotExists = async (user: User) => {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email ?? null,
      displayName: user.displayName ?? "Anonymous",
      photoURL: user.photoURL ?? DEFAULT_AVATAR,
      role: "regular",
      isExpert: false,
      createdAt: serverTimestamp(),
    });
  }
};
