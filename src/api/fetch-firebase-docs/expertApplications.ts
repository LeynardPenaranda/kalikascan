// api/fetch-firebase-docs/expertApplications.ts
import { db } from "../../config/firebase";
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";

// -----------------------------
// Types
// -----------------------------
export type ExpertApplicationStatus = "pending" | "approved" | "rejected";

export type ExpertApplicationDoc = {
  id: string;

  uid: string;
  displayName: string;
  email: string;

  phoneNumber: string; // normalized +639...
  profession: string;
  specialization: string;
  yearsExperience: number;

  organization?: string | null;
  location?: string | null;
  credentialsLink?: string | null;
  note?: string | null;

  status: ExpertApplicationStatus;

  createdAt?: any;
  reviewedAt?: any;
  reviewedBy?: string | null;
  adminNote?: string | null;
};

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
// Phone helpers (PH)
// Accepts: 09XXXXXXXXX, 9XXXXXXXXX, +639XXXXXXXXX, 639XXXXXXXXX
// Returns: +639XXXXXXXXX
// -----------------------------
export function normalizePhilippinePhone(raw: string) {
  const s = String(raw ?? "")
    .trim()
    .replace(/\s|-/g, "");

  if (!s) {
    return { ok: false as const, value: "", message: "Phone is required." };
  }

  if (/^\+639\d{9}$/.test(s)) return { ok: true as const, value: s };
  if (/^639\d{9}$/.test(s)) return { ok: true as const, value: `+${s}` };
  if (/^09\d{9}$/.test(s))
    return { ok: true as const, value: `+63${s.slice(1)}` };
  if (/^9\d{9}$/.test(s)) return { ok: true as const, value: `+63${s}` };

  return {
    ok: false as const,
    value: "",
    message: "Invalid PH number. Use 09XXXXXXXXX or +639XXXXXXXXX.",
  };
}

// -----------------------------
// Prevent duplicate "pending" applications for same uid
// ✅ IMPORTANT: query USER mirror (NOT global) to avoid permission issues.
// -----------------------------
export async function hasPendingExpertApplication(uid: string) {
  if (!uid) return false;

  const ref = collection(db, "users", uid, "expert_applications");
  const q = query(ref, where("status", "==", "pending"), limit(1));

  const snap = await getDocs(q);
  return !snap.empty;
}

// -----------------------------
// SAVE (global + per-user mirror)
// -----------------------------
export async function submitExpertApplication(params: {
  uid: string;
  displayName: string;
  email: string;

  phoneNumber: string; // already normalized
  profession: string;
  specialization: string;
  yearsExperience: number;

  organization?: string | null;
  location?: string | null;
  credentialsLink?: string | null;
  note?: string | null;
}) {
  if (!params.uid) throw new Error("Missing uid");

  // prevent duplicates (using user mirror)
  const alreadyPending = await hasPendingExpertApplication(params.uid);
  if (alreadyPending) {
    throw new Error("You already have a pending expert application.");
  }

  const globalCol = collection(db, "expert_applications");
  const userCol = collection(db, "users", params.uid, "expert_applications");

  const globalDoc = doc(globalCol); // new id
  const userDoc = doc(userCol, globalDoc.id); // same id

  const rawPayload: Omit<ExpertApplicationDoc, "id"> = {
    uid: params.uid,
    displayName: (params.displayName ?? "Unknown").trim() || "Unknown",
    email: (params.email ?? "N/A").trim() || "N/A",

    phoneNumber: params.phoneNumber,
    profession: (params.profession ?? "").trim(),
    specialization: (params.specialization ?? "").trim(),
    yearsExperience: Number(params.yearsExperience || 0),

    organization: (params.organization ?? null) as any,
    location: (params.location ?? null) as any,
    credentialsLink: (params.credentialsLink ?? null) as any,
    note: (params.note ?? null) as any,

    status: "pending",
    createdAt: serverTimestamp(),

    reviewedAt: null,
    reviewedBy: null,
    adminNote: null,
  };

  const payload = stripUndefined(rawPayload);

  const batch = writeBatch(db);
  batch.set(globalDoc, payload);
  batch.set(userDoc, payload);

  await batch.commit();
  return globalDoc.id;
}

// -----------------------------
// FETCH (admin/global list)
// NOTE: requires admin custom claim for read.
// -----------------------------
export async function fetchExpertApplicationsGlobal(params?: {
  status?: ExpertApplicationStatus;
  limitCount?: number;
}) {
  const ref = collection(db, "expert_applications");

  const q = params?.status
    ? query(
        ref,
        where("status", "==", params.status),
        orderBy("createdAt", "desc"),
        limit(params.limitCount ?? 50),
      )
    : query(ref, orderBy("createdAt", "desc"), limit(params?.limitCount ?? 50));

  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as DocumentData),
  })) as ExpertApplicationDoc[];
}

// -----------------------------
// FETCH (user history) - uses per-user mirror collection
// -----------------------------
export async function fetchMyExpertApplications(uid: string, limitCount = 30) {
  if (!uid) return [];

  const ref = collection(db, "users", uid, "expert_applications");
  const q = query(ref, orderBy("createdAt", "desc"), limit(limitCount));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as DocumentData),
  })) as ExpertApplicationDoc[];
}

// -----------------------------
// ADMIN: update status (approve/reject)
// NOTE: requires admin custom claim for update on both docs.
// -----------------------------
export async function setExpertApplicationStatus(params: {
  applicationId: string;
  uid: string;
  status: ExpertApplicationStatus;
  reviewedBy?: string | null;
  adminNote?: string | null;
}) {
  if (!params.applicationId) throw new Error("Missing applicationId");
  if (!params.uid) throw new Error("Missing uid");

  const globalRef = doc(db, "expert_applications", params.applicationId);
  const userRef = doc(
    db,
    "users",
    params.uid,
    "expert_applications",
    params.applicationId,
  );

  const patch = stripUndefined({
    status: params.status,
    reviewedAt: serverTimestamp(),
    reviewedBy: params.reviewedBy ?? null,
    adminNote: params.adminNote ?? null,
  });

  const batch = writeBatch(db);
  batch.set(globalRef, patch, { merge: true });
  batch.set(userRef, patch, { merge: true });
  await batch.commit();

  return true;
}
