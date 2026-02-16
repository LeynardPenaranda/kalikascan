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
import { deleteFlorinConversation, FlorinApiError } from "../florinChat";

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

/**
 *  Delete the health assessment doc AND its Plant.id conversation (if it exists).
 * - Reads the doc first to get accessToken
 * - Attempts to delete conversation (404/NOT_FOUND is fine)
 * - Deletes Firestore doc
 */
export async function deleteHealthAssessmentScan(params: {
  uid: string;
  scanId: string;
}) {
  // 1) Read doc to find accessToken (if any)
  const ref = doc(db, "users", params.uid, "health_assessments", params.scanId);
  const snap = await getDoc(ref);

  const accessToken: string | null = snap.exists()
    ? ((snap.data() as any)?.accessToken ?? null)
    : null;

  // 2) Delete Plant.id conversation if we have a token
  if (accessToken) {
    try {
      await deleteFlorinConversation(accessToken);
    } catch (err: any) {
      // If conversation doesn't exist anymore, ignore
      if (err instanceof FlorinApiError && err.code === "NOT_FOUND") {
        // ok
      } else {
        // optional: log, but don't block deletion
        console.log(
          "[deleteHealthAssessmentScan] conversation delete failed:",
          err,
        );
      }
    }
  }

  // 3) Delete Firestore doc (even if conversation delete failed)
  await deleteDoc(ref);

  return true;
}
