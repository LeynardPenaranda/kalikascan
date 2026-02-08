import { db } from "../../config/firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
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
