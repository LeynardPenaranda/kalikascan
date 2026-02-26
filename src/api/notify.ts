import { auth } from "../config/firebase";

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL; // e.g. https://your-vercel-domain.com

export async function sendIndiePush(params: {
  toUid: string;
  title: string;
  message: string;
  pushData?: any;
}) {
  if (!BASE_URL) {
    console.log("[notify] Missing EXPO_PUBLIC_API_BASE_URL");
    return;
  }

  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) return;

  await fetch(`${BASE_URL}/api/notify/indie`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  }).catch((e) => console.log("[notify] send failed:", e?.message ?? e));
}
