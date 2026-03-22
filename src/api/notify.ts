import { doc, getDoc } from "firebase/firestore";

import { db } from "../config/firebase";

function isExpoPushToken(token: string) {
  return /^ExponentPushToken\[[^\]]+\]$|^ExpoPushToken\[[^\]]+\]$/.test(token);
}

export async function sendIndiePush(params: {
  toUid: string;
  title: string;
  message: string;
  pushData?: any;
}) {
  if (!params.toUid) {
    return;
  }

  try {
    const userSnap = await getDoc(doc(db, "users", params.toUid));
    if (!userSnap.exists()) {
      console.log("[notify] Recipient user doc not found.");
      return;
    }

    const expoPushToken = (userSnap.data() as any)?.expoPushToken;
    if (typeof expoPushToken !== "string" || !isExpoPushToken(expoPushToken)) {
      console.log("[notify] Recipient has no valid Expo push token.");
      return;
    }

    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: expoPushToken,
        title: params.title,
        body: params.message,
        data: params.pushData ?? {},
        sound: "default",
      }),
    });
  } catch (e: any) {
    console.log("[notify] send failed:", e?.message ?? e);
  }
}
