import AsyncStorage from "@react-native-async-storage/async-storage";
import { registerIndieID } from "native-notify";

const KEY_PREFIX = "nn_indie_registered_uid:";

export async function ensureIndieRegistered(params: {
  uid: string;
  appId: number;
  appToken: string;
}) {
  if (!params.uid) return;

  const key = `${KEY_PREFIX}${params.uid}`;
  const already = await AsyncStorage.getItem(key);
  if (already === "1") return;

  await registerIndieID(params.uid, params.appId, params.appToken);
  await AsyncStorage.setItem(key, "1");
}
