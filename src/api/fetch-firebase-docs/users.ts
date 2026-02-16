import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { updateProfile, updateEmail } from "firebase/auth";
import { auth, db } from "../../config/firebase";

export type UpdateUserProfileInput = {
  displayName?: string;
  photoURL?: string; // Cloudinary secure_url
  cloudinaryPublicId?: string; // store this so you can delete/replace later
  email?: string; // only if you want to support changing email
};

export async function updateUserProfile(params: {
  uid: string;
  data: UpdateUserProfileInput;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not authenticated");

  // 1) Update Firebase Auth (displayName/photoURL)
  const authUpdates: { displayName?: string; photoURL?: string } = {};
  if (params.data.displayName)
    authUpdates.displayName = params.data.displayName;
  if (params.data.photoURL) authUpdates.photoURL = params.data.photoURL;

  if (Object.keys(authUpdates).length) {
    await updateProfile(user, authUpdates);
  }

  // 2) Optional: update email (often requires recent login / reauth)
  if (params.data.email && params.data.email !== user.email) {
    await updateEmail(user, params.data.email);
  }

  // 3) Update Firestore user doc
  const userRef = doc(db, "users", params.uid);
  await updateDoc(userRef, {
    ...(params.data.displayName
      ? { displayName: params.data.displayName }
      : {}),
    ...(params.data.photoURL ? { imageUrl: params.data.photoURL } : {}),
    ...(params.data.cloudinaryPublicId
      ? { cloudinaryPublicId: params.data.cloudinaryPublicId }
      : {}),
    ...(params.data.email ? { email: params.data.email } : {}),
    updatedAt: serverTimestamp(),
  });
}
