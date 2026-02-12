export function cleanFirestore<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  Object.keys(obj).forEach((k) => {
    const v = obj[k];
    if (v === undefined) return; // ✅ drop undefined
    out[k] = v;
  });
  return out;
}
