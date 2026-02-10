import { db } from "../../config/firebase";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import type { PlantScanSummary } from "../../utils/plantIdSummary";

export async function savePlantScan(params: {
  uid: string;
  summary: PlantScanSummary;
}) {
  const ref = collection(db, "users", params.uid, "plant_scans");

  const docRef = await addDoc(ref, {
    ...params.summary,
    createdAt: serverTimestamp(), // server time
  });

  return docRef.id;
}

export type PlantScanDoc = PlantScanSummary & {
  id: string;
  createdAt?: any;
};

export async function fetchPlantScans(uid: string): Promise<PlantScanDoc[]> {
  const ref = collection(db, "users", uid, "plant_scans");

  // newest first
  const q = query(ref, orderBy("createdAt", "desc"));

  const snapshot = await getDocs(q);

  const scans: PlantScanDoc[] = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as PlantScanDoc[];

  return scans;
}

export async function deletePlantScan(params: { uid: string; scanId: string }) {
  const ref = doc(db, "users", params.uid, "plant_scans", params.scanId);
  await deleteDoc(ref);
  return true;
}
