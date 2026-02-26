import { auth } from "../config/firebase";

export async function replaceProfilePhotoViaNext(params: {
  baseUrl: string;
  imageBase64: string;
  mimeType?: string;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");

  const idToken = await user.getIdToken();
  const url = `${params.baseUrl.replace(/\/+$/, "")}/api/profile/photo`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        imageBase64: params.imageBase64,
        mimeType: params.mimeType ?? "image/jpeg",
      }),
    });
  } catch (e: any) {
    // this is your current error
    throw new Error(
      `Network request failed (cannot reach or upload): ${e?.message ?? e}`,
    );
  }

  const text = await res.text();

  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {}

  if (!res.ok || !json?.ok) {
    throw new Error(json?.error ?? `Server error (${res.status})`);
  }

  return {
    photoURL: String(json.photoURL),
    photoPublicId: String(json.photoPublicId),
  };
}
