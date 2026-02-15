import { db } from "../../config/firebase";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import type { PlantScanSummary } from "../../utils/plantIdSummary";
import { deleteFlorinConversation } from "../florinChat";
import { deletePlantIdIdentification } from "../plantId"; // <-- adjust path

export async function savePlantScan(params: {
  uid: string;
  summary: PlantScanSummary;
}) {
  const ref = collection(db, "users", params.uid, "plant_scans");

  const docRef = await addDoc(ref, {
    ...params.summary,
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

export type PlantScanDoc = PlantScanSummary & {
  id: string;
  createdAt?: any;
};

export async function fetchPlantScans(uid: string): Promise<PlantScanDoc[]> {
  const ref = collection(db, "users", uid, "plant_scans");
  const q = query(ref, orderBy("createdAt", "desc"));

  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as PlantScanDoc[];
}

// delete scan + delete Plant.id identification + delete Florin conversation (best-effort)
export async function deletePlantScan(params: { uid: string; scanId: string }) {
  const ref = doc(db, "users", params.uid, "plant_scans", params.scanId);

  // 1) read accessToken first
  let accessToken: string | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data: any = snap.data();
      accessToken = (data?.accessToken ?? null) as string | null;
    }
  } catch {
    // ignore
  }

  // 2) best-effort delete on Plant.id (identification)
  if (accessToken) {
    try {
      await deletePlantIdIdentification(accessToken);
    } catch {
      // ignore if expired/already deleted/etc.
    }

    // 3) best-effort delete Florin conversation (if this is same token)
    try {
      await deleteFlorinConversation(accessToken);
    } catch {
      // ignore if already deleted/expired
    }
  }

  // 4) delete firestore doc last
  await deleteDoc(ref);

  return true;
}
