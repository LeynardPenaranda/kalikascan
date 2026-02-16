import { db } from "../config/firebase";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";

export type UserProfilePhotoMeta = {
  imageUrl?: string | null;
  profilePhotoUrls: string[];
  profilePhotoUploadCount: number;
};

const MAX_PROFILE_UPLOADS = 10;

export async function getUserProfilePhotoMeta(
  uid: string,
): Promise<UserProfilePhotoMeta> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);

  const data = snap.exists() ? snap.data() : {};

  return {
    imageUrl: (data?.imageUrl as string | undefined) ?? null,
    profilePhotoUrls: (data?.profilePhotoUrls as string[] | undefined) ?? [],
    profilePhotoUploadCount:
      (data?.profilePhotoUploadCount as number | undefined) ?? 0,
  };
}

export async function setCurrentProfilePhoto(uid: string, imageUrl: string) {
  const ref = doc(db, "users", uid);
  await updateDoc(ref, {
    imageUrl,
    updatedAt: serverTimestamp(),
  });
}

export async function addUploadedProfilePhoto(params: {
  uid: string;
  newUrl: string;
}) {
  const ref = doc(db, "users", params.uid);
  const snap = await getDoc(ref);
  const data = snap.exists() ? snap.data() : {};

  const urls = (data?.profilePhotoUrls as string[] | undefined) ?? [];
  const count = (data?.profilePhotoUploadCount as number | undefined) ?? 0;

  if (count >= MAX_PROFILE_UPLOADS) {
    throw new Error("PROFILE_UPLOAD_LIMIT_REACHED");
  }

  // Avoid duplicates
  const nextUrls = urls.includes(params.newUrl)
    ? urls
    : [...urls, params.newUrl];

  // Hard cap storage as well (just in case)
  const cappedUrls = nextUrls.slice(0, MAX_PROFILE_UPLOADS);

  await updateDoc(ref, {
    imageUrl: params.newUrl,
    profilePhotoUrls: cappedUrls,
    profilePhotoUploadCount: count + 1,
    updatedAt: serverTimestamp(),
  });

  return {
    profilePhotoUrls: cappedUrls,
    profilePhotoUploadCount: count + 1,
  };
}

export const PROFILE_PHOTO_MAX_UPLOADS = MAX_PROFILE_UPLOADS;
