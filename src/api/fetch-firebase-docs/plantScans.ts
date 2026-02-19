// api/fetch-firebase-docs/plantScans.ts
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
    params.summary?.probability ??
    0;

  const success = confidence >= 0.5;
  const today = dayKeyNow();

  // ✅ build then sanitize (remove undefined)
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
// DELETE
// -----------------------------
export async function deletePlantScan(params: { uid: string; scanId: string }) {
  if (!params.uid || !params.scanId) throw new Error("Missing uid/scanId");

  const userDocRef = doc(db, "users", params.uid, "plant_scans", params.scanId);
  const globalDocRef = doc(db, "plant_scans", params.scanId);

  let accessToken: string | null = null;
  let createdDay: string | null = null;
  let success: boolean | null = null;

  try {
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const data: any = snap.data();
      accessToken = (data?.accessToken ?? null) as string | null;

      createdDay =
        typeof data?.createdDay === "string" ? data.createdDay : null;
      success = typeof data?.success === "boolean" ? data.success : null;

      if (!createdDay) {
        const ts = data?.createdAt;
        const d =
          typeof ts?.toDate === "function"
            ? ts.toDate()
            : typeof data?.createdAtLocal === "number"
              ? new Date(data.createdAtLocal)
              : null;

        createdDay = d ? d.toISOString().slice(0, 10) : null;
      }
    }
  } catch {
    // ignore
  }

  if (accessToken) {
    try {
      await deletePlantIdIdentification(accessToken);
    } catch {}
    try {
      await deleteFlorinConversation(accessToken);
    } catch {}
  }

  const batch = writeBatch(db);

  batch.delete(userDocRef);
  batch.delete(globalDocRef);

  batch.set(
    doc(db, "analytics", "global"),
    {
      totalPlantScans: increment(-1),
      totalPlantScanSuccess: increment(success === true ? -1 : 0),
      totalPlantScanFail: increment(success === false ? -1 : 0),
    },
    { merge: true },
  );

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

  batch.set(
    doc(db, "users", params.uid),
    { scanCount: increment(-1), updatedAt: serverTimestamp() },
    { merge: true },
  );

  try {
    await batch.commit();
  } catch (e: any) {
    console.log("[deletePlantScan] batch commit failed:", e?.message ?? e);
    throw e;
  }

  return true;
}
