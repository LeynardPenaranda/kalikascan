export async function uploadToCloudinary(imageUri: string): Promise<string> {
  try {
    const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      throw new Error("Missing Cloudinary env vars.");
    }

    const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

    const formData = new FormData();

    // ✅ Use the file object method instead of blob
    formData.append("file", {
      uri: imageUri,
      name: `KalikaScan_scannedImages_${Date.now()}.jpg`,
      type: "image/jpeg",
    } as any);

    formData.append("upload_preset", uploadPreset);

    console.log("Sending to Cloudinary...", uploadUrl);

    const res = await fetch(uploadUrl, {
      method: "POST",
      body: formData,
      // ✅ DO NOT set headers for multipart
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
