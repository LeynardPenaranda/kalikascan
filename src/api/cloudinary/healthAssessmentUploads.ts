// Upload Health Assessment scanned images to Cloudinary
export async function uploadToCloudinaryHealthAssessment(
  imageUri: string,
): Promise<string> {
  const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error("Missing Cloudinary env vars.");
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

  // date subfolders
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");

  //  requested MAIN FIXED FOLDER
  const folder = `health-assessments-scanned-images/${year}/${month}`;

  const formData = new FormData();

  formData.append("file", {
    uri: imageUri,
    name: `health_${Date.now()}.jpg`,
    type: "image/jpeg",
  } as any);

  formData.append("upload_preset", uploadPreset);
  formData.append("folder", folder);

  const res = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`Cloudinary upload failed: ${text}`);

  const data = JSON.parse(text);
  if (!data?.secure_url) throw new Error("Cloudinary: missing secure_url");

  return data.secure_url as string;
}

export async function uploadManyToCloudinaryHealthAssessment(
  imageUris: string[],
) {
  // sequential upload (safe + simple)
  const urls: string[] = [];
  for (const uri of imageUris) {
    const url = await uploadToCloudinaryHealthAssessment(uri);
    urls.push(url);
  }
  return urls;
}
