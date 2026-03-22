import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "./firebase";

export function setupNotificationsUI() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function registerExpoPushToken(uid: string) {
  if (!uid) return null;
  if (!Device.isDevice) {
    console.log("[notifications] Push registration skipped on simulator.");
    return null;
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#3f7941",
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;

    if (finalStatus !== "granted") {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    await setDoc(
      doc(db, "users", uid),
      {
        notificationPermissionStatus: finalStatus,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    if (finalStatus !== "granted") {
      console.log("[notifications] Permission not granted.");
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    if (!projectId) {
      console.log("[notifications] Missing EAS projectId.");
      return null;
    }

    const token = (
      await Notifications.getExpoPushTokenAsync({
        projectId,
      })
    ).data;

    await setDoc(
      doc(db, "users", uid),
      {
        expoPushToken: token,
        notificationPermissionStatus: finalStatus,
        expoPushTokenUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    return token;
  } catch (error: any) {
    console.log(
      "[notifications] registerExpoPushToken failed:",
      error?.message ?? error,
    );
    return null;
  }
}
