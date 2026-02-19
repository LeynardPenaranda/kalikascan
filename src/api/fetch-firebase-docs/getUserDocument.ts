import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { User } from "firebase/auth";
import { db } from "../../config/firebase";
import { DEFAULT_AVATAR } from "../../constants/defaultAvatar";

type Role = "regular" | "expert" | null;

export const getUserDocument = async (uid: string) => {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) return null;

  const data = snap.data() as any;

  return {
    uid: data.uid ?? uid,
    email: data.email ?? null,
    displayName: data.displayName ?? "Anonymous",
    username: data.username ?? data.displayName ?? "Anonymous",

    photoURL: data.photoURL ?? data.imageUrl ?? DEFAULT_AVATAR,
    imageUrl: data.imageUrl ?? data.photoURL ?? DEFAULT_AVATAR,

    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,

    // roles
    role: (data.role ?? "regular") as Role,
    isExpert: data.isExpert ?? false,

    // moderation
    banned: data.banned ?? false,
    bannedReason: data.bannedReason ?? null,

    // activity counters
    scanCount: typeof data.scanCount === "number" ? data.scanCount : 0,
    healthCount: typeof data.healthCount === "number" ? data.healthCount : 0,
    postCount: typeof data.postCount === "number" ? data.postCount : 0,

    // active tracking
    lastActiveAt: data.lastActiveAt ?? null,
  };
};

export const createUserDocumentIfNotExists = async (user: User) => {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) return;

  // safe fallbacks
  const displayName =
    (typeof user.displayName === "string" && user.displayName.trim()) ||
    "Anonymous";

  const photoURL =
    (typeof user.photoURL === "string" && user.photoURL.trim()) ||
    DEFAULT_AVATAR;

  await setDoc(userRef, {
    uid: user.uid,
    email: user.email ?? null,

    displayName,
    username: displayName, // compatibility

    photoURL,
    imageUrl: photoURL, // compatibility

    role: "regular",
    isExpert: false,

    banned: false,
    bannedReason: null,

    scanCount: 0,
    healthCount: 0,
    postCount: 0,

    // ok to set initial value; you'll update this on login/app open too
    lastActiveAt: serverTimestamp(),

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

// import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
// import { User } from "firebase/auth";
// import { db } from "../../config/firebase";
// import { DEFAULT_AVATAR } from "../../constants/defaultAvatar";

// export const getUserDocument = async (uid: string) => {
//   const userRef = doc(db, "users", uid);
//   const snap = await getDoc(userRef);

//   if (!snap.exists()) return null;

//   const data = snap.data();

//   return {
//     uid: data.uid ?? uid,
//     email: data.email ?? null,
//     displayName: data.displayName ?? "Anonymous",
//     photoURL: data.photoURL ?? DEFAULT_AVATAR,
//     createdAt: data.createdAt ?? null,
//     role: data.role ?? "regular",
//   };
// };
// export const createUserDocumentIfNotExists = async (user: User) => {
//   const userRef = doc(db, "users", user.uid);
//   const userSnap = await getDoc(userRef);

//   if (!userSnap.exists()) {
//     await setDoc(userRef, {
//       uid: user.uid,
//       email: user.email ?? null,
//       displayName: user.displayName ?? "Anonymous",
//       photoURL: user.photoURL ?? DEFAULT_AVATAR,
//       role: "regular",
//       isExpert: false,
//       createdAt: serverTimestamp(),
//     });
//   }
// };
