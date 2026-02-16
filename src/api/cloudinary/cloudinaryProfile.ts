export type CloudinaryUploadResult = {
  secureUrl: string;
  publicId: string;
};

export async function uploadToCloudinaryUserProfile(
  imageUri: string,
  uid: string,
): Promise<CloudinaryUploadResult> {
  const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error("Missing Cloudinary env vars.");
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

  //  requested folder
  const folder = `user-profile-pictures-uploads/${uid}`;

  const formData = new FormData();
  formData.append("file", {
    uri: imageUri,
    name: `profile_${uid}_${Date.now()}.jpg`,
    type: "image/jpeg",
  } as any);

  formData.append("upload_preset", uploadPreset);
  formData.append("folder", folder);

  // Unique file id (so you can select older ones later)
  // Note: we let Cloudinary generate public_id automatically inside folder,
  // but you can also set public_id if your unsigned preset allows it.

  const res = await fetch(uploadUrl, { method: "POST", body: formData });

  const text = await res.text();
  if (!res.ok) throw new Error(`Cloudinary upload failed: ${text}`);

  const data = JSON.parse(text);
  if (!data?.secure_url || !data?.public_id) {
    throw new Error("Cloudinary: missing secure_url/public_id");
  }

  return {
    secureUrl: data.secure_url as string,
    publicId: data.public_id as string,
  };
}
