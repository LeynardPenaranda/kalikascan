import { db } from "../../config/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import type { HealthAssessmentSummary } from "../../types/healthAssessments";
import { deleteFlorinConversation, FlorinApiError } from "../florinChat";

// -----------------------------
// Types
// -----------------------------
export type HealthAssessmentDoc = HealthAssessmentSummary & {
  id: string;
  createdAt?: any;

  // admin-friendly fields
  uid?: string;
  confidence?: number;
  success?: boolean;
  diseaseName?: string | null;
  addressText?: string | null;

  // admin helpers
  createdDay?: string; // YYYY-MM-DD
};

function dayKeyNow() {
  return new Date().toISOString().slice(0, 10);
}

/**
 *  Firestore DOES NOT allow `undefined` anywhere in an object.
 * This removes undefined recursively (including arrays).
 */
function stripUndefined<T>(input: T): T {
  if (input === null) return input;
  if (input === undefined) return input;

  if (Array.isArray(input)) {
    return input
      .filter((x) => x !== undefined)
      .map((x) => stripUndefined(x)) as any;
  }

  if (typeof input === "object") {
    const out: any = {};
    for (const [k, v] of Object.entries(input as any)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out;
  }

  return input;
}

/**
 * ✅ Helper: extract confidence + disease name safely (no TS assumptions)
 */
function extractHealthFields(summary: HealthAssessmentSummary): {
  confidence: number;
  diseaseName: string | null;
} {
  const s: any = summary as any;

  const confidence =
    (typeof s?.confidence === "number" ? s.confidence : null) ??
    (typeof s?.probability === "number" ? s.probability : null) ??
    (typeof s?.topDisease?.probability === "number"
      ? s.topDisease.probability
      : null) ??
    (typeof s?.topDisease?.confidence === "number"
      ? s.topDisease.confidence
      : null) ??
    (Array.isArray(s?.labels) && typeof s.labels?.[0]?.probability === "number"
      ? s.labels[0].probability
      : null) ??
    0;

  const diseaseName =
    (typeof s?.diseaseName === "string" ? s.diseaseName : null) ??
    (typeof s?.topDisease?.name === "string" ? s.topDisease.name : null) ??
    (typeof s?.label?.text === "string" ? s.label.text : null) ??
    (Array.isArray(s?.labels) && typeof s.labels?.[0]?.text === "string"
      ? s.labels[0].text
      : null) ??
    null;

  return { confidence, diseaseName };
}

// -----------------------------
// SAVE (user copy + global copy + analytics)
// -----------------------------
export async function saveHealthAssessmentScan(params: {
  uid: string;
  summary: HealthAssessmentSummary;
  addressText?: string | null;
}) {
  if (!params.uid) throw new Error("Missing uid");

  const userCol = collection(db, "users", params.uid, "health_assessments");
  const globalCol = collection(db, "health_assessments");

  // ✅ one ID for both docs
  const userDoc = doc(userCol);
  const globalDoc = doc(globalCol, userDoc.id);

  const batch = writeBatch(db);

  const { confidence, diseaseName } = extractHealthFields(params.summary);
  const success = confidence >= 0.5;
  const today = dayKeyNow();

  // ✅ build payload then sanitize undefined deep fields
  const rawPayload = {
    ...params.summary,
    uid: params.uid,

    confidence,
    success,
    diseaseName,
    addressText: params.addressText ?? null,

    createdDay: today,
    createdAt: serverTimestamp(),
  };

  const payload = stripUndefined(rawPayload);

  batch.set(userDoc, payload);
  batch.set(globalDoc, payload);

  // ✅ analytics/global doc for totals
  batch.set(
    doc(db, "analytics", "global"),
    {
      totalHealthAssessments: increment(1),
      lastHealthAssessmentAt: serverTimestamp(),
      totalHealthSuccess: increment(success ? 1 : 0),
      totalHealthFail: increment(success ? 0 : 1),
    },
    { merge: true },
  );

  // ✅ FIXED PATH: analytics/global/daily/{YYYY-MM-DD}
  batch.set(
    doc(db, "analytics", "global", "daily", today),
    {
      healthAssessments: increment(1),
      healthSuccessCount: increment(success ? 1 : 0),
      healthFailCount: increment(success ? 0 : 1),
      lastUpdatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  // ✅ Optional: Top diseases per day (also under global)
  if (diseaseName) {
    batch.set(
      doc(
        db,
        "analytics",
        "global",
        "diseaseTop",
        today,
        "diseases",
        diseaseName,
      ),
      { count: increment(1), lastUpdatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  // ✅ per-user counter
  batch.set(
    doc(db, "users", params.uid),
    {
      healthCount: increment(1),
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  try {
    await batch.commit();
  } catch (e: any) {
    console.log(
      "[saveHealthAssessmentScan] batch commit failed:",
      e?.message ?? e,
    );
    throw e;
  }

  return userDoc.id;
}

// -----------------------------
// FETCH (user history)
// -----------------------------
export async function fetchHealthAssessmentScans(
  uid: string,
): Promise<HealthAssessmentDoc[]> {
  const ref = collection(db, "users", uid, "health_assessments");
  const q = query(ref, orderBy("createdAt", "desc"));

  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as any),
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

// -----------------------------
// DELETE (user + global + analytics decrement)
// -----------------------------
export async function deleteHealthAssessmentScan(params: {
  uid: string;
  scanId: string;
}) {
  if (!params.uid || !params.scanId) throw new Error("Missing uid/scanId");

  const userRef = doc(
    db,
    "users",
    params.uid,
    "health_assessments",
    params.scanId,
  );
  const globalRef = doc(db, "health_assessments", params.scanId);

  const snap = await getDoc(userRef);
  const data: any = snap.exists() ? snap.data() : null;

  const accessToken: string | null = data?.accessToken ?? null;
  const diseaseName: string | null =
    typeof data?.diseaseName === "string" ? data.diseaseName : null;

  const createdDay: string | null =
    typeof data?.createdDay === "string"
      ? data.createdDay
      : (() => {
          const ts = data?.createdAt;
          const d =
            typeof ts?.toDate === "function"
              ? ts.toDate()
              : typeof data?.createdAtLocal === "number"
                ? new Date(data.createdAtLocal)
                : null;
          return d ? d.toISOString().slice(0, 10) : null;
        })();

  const success: boolean | null =
    typeof data?.success === "boolean" ? data.success : null;

  // best-effort delete conversation
  if (accessToken) {
    try {
      await deleteFlorinConversation(accessToken);
    } catch (err: any) {
      if (!(err instanceof FlorinApiError && err.code === "NOT_FOUND")) {
        console.log(
          "[deleteHealthAssessmentScan] conversation delete failed:",
          err,
        );
      }
    }
  }

  const batch = writeBatch(db);

  batch.delete(userRef);
  batch.delete(globalRef);

  // decrement global totals
  batch.set(
    doc(db, "analytics", "global"),
    {
      totalHealthAssessments: increment(-1),
      totalHealthSuccess: increment(success === true ? -1 : 0),
      totalHealthFail: increment(success === false ? -1 : 0),
    },
    { merge: true },
  );

  // decrement daily totals if we know the day
  if (createdDay) {
    batch.set(
      doc(db, "analytics", "global", "daily", createdDay),
      {
        healthAssessments: increment(-1),
        healthSuccessCount: increment(success === true ? -1 : 0),
        healthFailCount: increment(success === false ? -1 : 0),
        lastUpdatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    if (diseaseName) {
      batch.set(
        doc(
          db,
          "analytics",
          "global",
          "diseaseTop",
          createdDay,
          "diseases",
          diseaseName,
        ),
        { count: increment(-1), lastUpdatedAt: serverTimestamp() },
        { merge: true },
      );
    }
  }

  // decrement per-user counter
  batch.set(
    doc(db, "users", params.uid),
    { healthCount: increment(-1), updatedAt: serverTimestamp() },
    { merge: true },
  );

  try {
    await batch.commit();
  } catch (e: any) {
    console.log(
      "[deleteHealthAssessmentScan] batch commit failed:",
      e?.message ?? e,
    );
    throw e;
  }

  return true;
}

// import { db } from "../../config/firebase";
// import {
//   addDoc,
//   collection,
//   deleteDoc,
//   doc,
//   getDoc,
//   getDocs,
//   orderBy,
//   query,
//   serverTimestamp,
// } from "firebase/firestore";

// import type { HealthAssessmentSummary } from "../../types/healthAssessments";
// import { deleteFlorinConversation, FlorinApiError } from "../florinChat";

// // Firestore doc type
// export type HealthAssessmentDoc = HealthAssessmentSummary & {
//   id: string;
//   createdAt?: any;
// };

// export async function saveHealthAssessmentScan(params: {
//   uid: string;
//   summary: HealthAssessmentSummary;
// }) {
//   const ref = collection(db, "users", params.uid, "health_assessments");

//   const docRef = await addDoc(ref, {
//     ...params.summary,
//     createdAt: serverTimestamp(),
//   });

//   return docRef.id;
// }

// export async function fetchHealthAssessmentScans(
//   uid: string,
// ): Promise<HealthAssessmentDoc[]> {
//   const ref = collection(db, "users", uid, "health_assessments");
//   const q = query(ref, orderBy("createdAt", "desc"));

//   const snapshot = await getDocs(q);

//   return snapshot.docs.map((d) => ({
//     id: d.id,
//     ...d.data(),
//   })) as HealthAssessmentDoc[];
// }

// export async function fetchHealthAssessmentScanById(params: {
//   uid: string;
//   scanId: string;
// }): Promise<HealthAssessmentDoc | null> {
//   const ref = doc(db, "users", params.uid, "health_assessments", params.scanId);
//   const snap = await getDoc(ref);
//   if (!snap.exists()) return null;

//   return { id: snap.id, ...(snap.data() as any) } as HealthAssessmentDoc;
// }

// /**
//  *  Delete the health assessment doc AND its Plant.id conversation (if it exists).
//  * - Reads the doc first to get accessToken
//  * - Attempts to delete conversation (404/NOT_FOUND is fine)
//  * - Deletes Firestore doc
//  */
// export async function deleteHealthAssessmentScan(params: {
//   uid: string;
//   scanId: string;
// }) {
//   // 1) Read doc to find accessToken (if any)
//   const ref = doc(db, "users", params.uid, "health_assessments", params.scanId);
//   const snap = await getDoc(ref);

//   const accessToken: string | null = snap.exists()
//     ? ((snap.data() as any)?.accessToken ?? null)
//     : null;

//   // 2) Delete Plant.id conversation if we have a token
//   if (accessToken) {
//     try {
//       await deleteFlorinConversation(accessToken);
//     } catch (err: any) {
//       // If conversation doesn't exist anymore, ignore
//       if (err instanceof FlorinApiError && err.code === "NOT_FOUND") {
//         // ok
//       } else {
//         // optional: log, but don't block deletion
//         console.log(
//           "[deleteHealthAssessmentScan] conversation delete failed:",
//           err,
//         );
//       }
//     }
//   }

//   // 3) Delete Firestore doc (even if conversation delete failed)
//   await deleteDoc(ref);

//   return true;
// }
