import { db } from "../../config/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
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
 * Firestore DOES NOT allow `undefined` anywhere in an object.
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
 * Helper: extract confidence + disease name safely (no TS assumptions)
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

function toDayKeyFromDoc(data: any): string | null {
  if (typeof data?.createdDay === "string" && data.createdDay.length >= 10) {
    return data.createdDay.slice(0, 10);
  }

  const ts = data?.createdAt;
  if (ts && typeof ts.toDate === "function") {
    const d = ts.toDate();
    return d ? d.toISOString().slice(0, 10) : null;
  }

  if (typeof data?.createdAtLocal === "number") {
    const d = new Date(data.createdAtLocal);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }

  return null;
}

// -----------------------------
// INTERNAL: recompute lastHealthAssessmentAt (sync dashboard)
// -----------------------------
async function recomputeLastHealthAssessmentAt() {
  try {
    const q = query(
      collection(db, "health_assessments"),
      orderBy("createdAt", "desc"),
      limit(1),
    );
    const snap = await getDocs(q);
    const newest = snap.docs[0]?.data() as any | undefined;

    const lastHealthAssessmentAt = newest?.createdAt ?? null;

    const b = writeBatch(db);
    b.set(
      doc(db, "analytics", "global"),
      { lastHealthAssessmentAt },
      { merge: true },
    );
    await b.commit();
  } catch (e) {
    console.log("[recomputeLastHealthAssessmentAt] failed:", e);
  }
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

  // one ID for both docs
  const userDoc = doc(userCol);
  const globalDoc = doc(globalCol, userDoc.id);

  const batch = writeBatch(db);

  const { confidence, diseaseName } = extractHealthFields(params.summary);
  const success = confidence >= 0.5;
  const today = dayKeyNow();

  // build payload then sanitize undefined deep fields
  const rawPayload = stripUndefined({
    ...params.summary,
    uid: params.uid,

    confidence,
    success,
    diseaseName,
    addressText: params.addressText ?? null,

    createdDay: today,
  });

  // add sentinels AFTER stripUndefined so they don’t get removed
  const payload = {
    ...rawPayload,
    createdAt: serverTimestamp(),
    createdAtLocal: Date.now(),
  };

  batch.set(userDoc, payload);
  batch.set(globalDoc, payload);

  // analytics/global doc for totals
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

  // analytics/global/daily/{YYYY-MM-DD}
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

  // top diseases per day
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

  // per-user counter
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
// DELETE (user/admin + global + analytics decrement + recompute last)
// -----------------------------
export async function deleteHealthAssessmentScan(params: {
  uid?: string; // optional (admin delete might not pass it)
  scanId: string;
}) {
  if (!params.scanId) throw new Error("Missing scanId");

  const globalRef = doc(db, "health_assessments", params.scanId);

  // Discover from global doc first (admin-friendly)
  let uid: string | null = params.uid ?? null;
  let accessToken: string | null = null;
  let diseaseName: string | null = null;
  let createdDay: string | null = null;
  let success: boolean | null = null;

  try {
    const g = await getDoc(globalRef);
    if (g.exists()) {
      const data: any = g.data();
      uid = typeof data?.uid === "string" ? data.uid : uid;

      accessToken = (data?.accessToken ?? null) as string | null;
      diseaseName =
        typeof data?.diseaseName === "string" ? data.diseaseName : null;
      createdDay = toDayKeyFromDoc(data);
      success = typeof data?.success === "boolean" ? data.success : null;
    }
  } catch (e) {
    console.log("[deleteHealthAssessmentScan] global getDoc failed:", e);
  }

  const userRef = uid
    ? doc(db, "users", uid, "health_assessments", params.scanId)
    : null;

  // Fallback: if some fields are missing, try user doc
  if (userRef && (success === null || createdDay === null || !accessToken)) {
    try {
      const u = await getDoc(userRef);
      if (u.exists()) {
        const data: any = u.data();
        accessToken = accessToken ?? data?.accessToken ?? null;
        diseaseName =
          diseaseName ??
          (typeof data?.diseaseName === "string" ? data.diseaseName : null);
        createdDay = createdDay ?? toDayKeyFromDoc(data);
        if (success === null && typeof data?.success === "boolean") {
          success = data.success;
        }
      }
    } catch (e) {
      console.log("[deleteHealthAssessmentScan] user getDoc failed:", e);
    }
  }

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

  if (userRef) batch.delete(userRef);
  batch.delete(globalRef);

  // decrement global totals
  batch.set(
    doc(db, "analytics", "global"),
    {
      totalHealthAssessments: increment(-1),
      totalHealthSuccess: increment(success === true ? -1 : 0),
      totalHealthFail: increment(success === false ? -1 : 0),
      // lastHealthAssessmentAt recomputed after commit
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
  if (uid) {
    batch.set(
      doc(db, "users", uid),
      { healthCount: increment(-1), updatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  try {
    await batch.commit();
  } catch (e: any) {
    console.log(
      "[deleteHealthAssessmentScan] batch commit failed:",
      e?.message ?? e,
    );
    throw e;
  }

  // keep dashboard synced
  await recomputeLastHealthAssessmentAt();

  return true;
}
