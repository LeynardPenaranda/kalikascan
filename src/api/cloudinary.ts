// Upload Scanned Images to cloudinary
export async function uploadToCloudinary(imageUri: string): Promise<string> {
  try {
    const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      throw new Error("Missing Cloudinary env vars.");
    }

    const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

    const formData = new FormData();

    //  date subfolders
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");

    //  MAIN FIXED FOLDER
    const folder = `kalikascan-scanned-images/${year}/${month}`;

    formData.append("file", {
      uri: imageUri,
      name: `kalikascan_${Date.now()}.jpg`,
      type: "image/jpeg",
    } as any);

    formData.append("upload_preset", uploadPreset);

    //  THIS CREATES THE FOLDER IN CLOUDINARY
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
  } catch (error) {
    console.log(error);
    throw error;
  }
}

export async function uploadManyToCloudinary(imageUris: string[]) {
  const urls: string[] = [];

  for (const uri of imageUris) {
    const url = await uploadToCloudinary(uri);
    urls.push(url);
  }

  return urls;
}
