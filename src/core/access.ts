// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
export type Role = "QC" | "QE";
export const ROLE_CACHE_MS = 7 * 24 * 60 * 60 * 1000;
export function decodeRole(value: unknown): Role | null {
  return value === "QC" || value === "QE" ? value : null;
}
export function cachedRole(
  raw: string | null,
  uid: string,
  now = Date.now(),
): Role | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v.uid === uid &&
      typeof v.verifiedAt === "number" &&
      v.verifiedAt <= now &&
      now - v.verifiedAt <= ROLE_CACHE_MS
      ? decodeRole(v.role)
      : null;
  } catch {
    return null;
  }
}
