import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { User } from "firebase/auth";
import { db } from "../../config/firebase";

export const getUserDocument = async (uid: string) => {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) return null;

  const data = snap.data();

  return {
    uid: data.uid ?? uid,
    email: data.email ?? null,
    displayName: data.displayName ?? null,
    photoURL: data.photoURL ?? null,
    createdAt: data.createdAt ?? null,
    role: data.role ?? null, // ✅ keep role
    // isExpert: data.isExpert ?? null (optional, but don't use for role)
  };
};

export const createUserDocumentIfNotExists = async (user: User) => {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      role: "regular", // ✅ DEFAULT ROLE
      isExpert: false, // ✅ DEFAULT FLAG
      createdAt: serverTimestamp(),
    });
  }
};
