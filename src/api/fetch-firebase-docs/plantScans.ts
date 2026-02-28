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

import type { PlantScanSummary } from "../../utils/plantIdSummary";
import { deleteFlorinConversation } from "../florinChat";
import { deletePlantIdIdentification } from "../plantId";

// -----------------------------
// Types
// -----------------------------
export type PlantScanDoc = PlantScanSummary & {
  id: string;
  createdAt?: any;

  // admin-friendly fields (stored on save)
  uid?: string;
  confidence?: number;
  success?: boolean;
  addressText?: string | null;

  // admin helpers
  createdDay?: string; // YYYY-MM-DD
};

function dayKeyNow() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Firestore DOES NOT allow `undefined` anywhere in an object.
 * This removes undefined recursively (including in arrays).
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
// SAVE
// -----------------------------
export async function savePlantScan(params: {
  uid: string;
  summary: PlantScanSummary;
  addressText?: string | null;
}) {
  if (!params.uid) throw new Error("Missing uid");

  const userCol = collection(db, "users", params.uid, "plant_scans");
  const globalCol = collection(db, "plant_scans");

  const userDoc = doc(userCol);
  const globalDoc = doc(globalCol, userDoc.id);

  const batch = writeBatch(db);

  const confidence =
    params.summary?.topSuggestion?.probability ??
    (params.summary as any)?.probability ??
    0;

  const success = confidence >= 0.5;
  const today = dayKeyNow();

  const rawPayload = {
    ...params.summary,
    uid: params.uid,
    confidence,
    success,
    addressText: params.addressText ?? null,
    createdDay: today,
    createdAt: serverTimestamp(),
  };

  const payload = stripUndefined(rawPayload);

  // write scan docs (user + global)
  batch.set(userDoc, payload);
  batch.set(globalDoc, payload);

  // analytics/global
  batch.set(
    doc(db, "analytics", "global"),
    {
      totalPlantScans: increment(1),
      lastPlantScanAt: serverTimestamp(),
      totalPlantScanSuccess: increment(success ? 1 : 0),
      totalPlantScanFail: increment(success ? 0 : 1),
    },
    { merge: true },
  );

  // analytics/global/daily/{YYYY-MM-DD}
  batch.set(
    doc(db, "analytics", "global", "daily", today),
    {
      plantScans: increment(1),
      successCount: increment(success ? 1 : 0),
      failCount: increment(success ? 0 : 1),
      lastUpdatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  // per-user counters
  batch.set(
    doc(db, "users", params.uid),
    {
      scanCount: increment(1),
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  try {
    await batch.commit();
  } catch (e: any) {
    console.log("[savePlantScan] batch commit failed:", e?.message ?? e);
    throw e;
  }

  return userDoc.id;
}

// -----------------------------
// FETCH (user history)
// -----------------------------
export async function fetchPlantScans(uid: string): Promise<PlantScanDoc[]> {
  const ref = collection(db, "users", uid, "plant_scans");
  const q = query(ref, orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as any),
  })) as PlantScanDoc[];
}

// -----------------------------
// OPTIONAL: Fetch global scans for admin
// -----------------------------
export async function fetchGlobalPlantScans(): Promise<PlantScanDoc[]> {
  const ref = collection(db, "plant_scans");
  const q = query(ref, orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as any),
  })) as PlantScanDoc[];
}

// -----------------------------
// INTERNAL: recompute lastPlantScanAt
// -----------------------------
async function recomputeLastPlantScanAt() {
  try {
    const q = query(
      collection(db, "plant_scans"),
      orderBy("createdAt", "desc"),
      limit(1),
    );
    const snap = await getDocs(q);
    const newest = snap.docs[0]?.data() as any | undefined;

    // If there are no scans left, set lastPlantScanAt to null.
    // (You can also delete the field instead, but null is simple.)
    const lastPlantScanAt = newest?.createdAt ?? null;

    const b = writeBatch(db);
    b.set(doc(db, "analytics", "global"), { lastPlantScanAt }, { merge: true });
    await b.commit();
  } catch (e) {
    console.log("[recomputeLastPlantScanAt] failed:", e);
  }
}

// -----------------------------
// DELETE (works for user + admin deletes)
// -----------------------------
export async function deletePlantScan(params: {
  uid?: string;
  scanId: string;
}) {
  if (!params.scanId) throw new Error("Missing scanId");

  const globalDocRef = doc(db, "plant_scans", params.scanId);

  // We may not know uid in admin delete, so discover it from global doc first
  let uid: string | null = params.uid ?? null;
  let accessToken: string | null = null;
  let createdDay: string | null = null;
  let success: boolean | null = null;

  // 1) Read GLOBAL doc first (best for admin deletes)
  try {
    const g = await getDoc(globalDocRef);
    if (g.exists()) {
      const data: any = g.data();
      uid = typeof data?.uid === "string" ? data.uid : uid;

      accessToken = (data?.accessToken ?? null) as string | null;
      createdDay = toDayKeyFromDoc(data);
      success = typeof data?.success === "boolean" ? data.success : null;
    }
  } catch (e) {
    console.log("[deletePlantScan] global getDoc failed:", e);
  }

  // 2) If still missing info, try reading USER doc (fallback)
  const userDocRef = uid
    ? doc(db, "users", uid, "plant_scans", params.scanId)
    : null;

  if (userDocRef && (success === null || createdDay === null || !accessToken)) {
    try {
      const u = await getDoc(userDocRef);
      if (u.exists()) {
        const data: any = u.data();
        accessToken = accessToken ?? data?.accessToken ?? null;
        createdDay = createdDay ?? toDayKeyFromDoc(data);
        if (success === null && typeof data?.success === "boolean") {
          success = data.success;
        }
      }
    } catch (e) {
      console.log("[deletePlantScan] user getDoc failed:", e);
    }
  }

  // 3) Clean up external resources (best effort)
  if (accessToken) {
    try {
      await deletePlantIdIdentification(accessToken);
    } catch {}
    try {
      await deleteFlorinConversation(accessToken);
    } catch {}
  }

  // 4) Batch delete + counters
  const batch = writeBatch(db);

  // delete docs
  if (userDocRef) batch.delete(userDocRef);
  batch.delete(globalDocRef);

  // analytics/global (always decrement totalPlantScans)
  batch.set(
    doc(db, "analytics", "global"),
    {
      totalPlantScans: increment(-1),
      totalPlantScanSuccess: increment(success === true ? -1 : 0),
      totalPlantScanFail: increment(success === false ? -1 : 0),
      // lastPlantScanAt recomputed after commit
    },
    { merge: true },
  );

  // analytics/global/daily/{YYYY-MM-DD}
  if (createdDay) {
    batch.set(
      doc(db, "analytics", "global", "daily", createdDay),
      {
        plantScans: increment(-1),
        successCount: increment(success === true ? -1 : 0),
        failCount: increment(success === false ? -1 : 0),
        lastUpdatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  // per-user scanCount
  if (uid) {
    batch.set(
      doc(db, "users", uid),
      { scanCount: increment(-1), updatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  try {
    await batch.commit();
  } catch (e: any) {
    console.log("[deletePlantScan] batch commit failed:", e?.message ?? e);
    throw e;
  }

  // 5) Keep dashboard synced: recompute lastPlantScanAt
  await recomputeLastPlantScanAt();

  return true;
}
