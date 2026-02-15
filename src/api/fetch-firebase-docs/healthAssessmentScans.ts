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

import type { HealthAssessmentSummary } from "../../types/healthAssessments";

// Firestore doc type
export type HealthAssessmentDoc = HealthAssessmentSummary & {
  id: string;
  createdAt?: any;
};

export async function saveHealthAssessmentScan(params: {
  uid: string;
  summary: HealthAssessmentSummary;
}) {
  const ref = collection(db, "users", params.uid, "health_assessments");

  const docRef = await addDoc(ref, {
    ...params.summary,
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function fetchHealthAssessmentScans(
  uid: string,
): Promise<HealthAssessmentDoc[]> {
  const ref = collection(db, "users", uid, "health_assessments");
  const q = query(ref, orderBy("createdAt", "desc"));

  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as HealthAssessmentDoc[];
}

export async function fetchHealthAssessmentScanById(params: {
  uid: string;
  scanId: string;
}): Promise<HealthAssessmentDoc | null> {
  const ref = doc(db, "users", params.uid, "health_assessments", params.scanId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  return { id: snap.id, ...(snap.data() as any) } as HealthAssessmentDoc;
}

export async function deleteHealthAssessmentScan(params: {
  uid: string;
  scanId: string;
}) {
  const ref = doc(db, "users", params.uid, "health_assessments", params.scanId);
  await deleteDoc(ref);
  return true;
}
