// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
export const FINDING_STATES = ["OPEN", "CLOSED"] as const;
export type FindingState = (typeof FINDING_STATES)[number];
export type FindingInput = { note: string; status: FindingState };
export type Finding = FindingInput & {
  uid: string;
  resultId: string;
  revision: number;
};
export function validResultId(id: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(id);
}
export function normalizeFinding(input: FindingInput): FindingInput {
  const note = input.note.trim();
  if (!note || note.length > 500)
    throw Error("Catatan wajib, maksimal 500 karakter.");
  if (!FINDING_STATES.includes(input.status))
    throw Error("Status tindak lanjut tidak valid.");
  return { note, status: input.status };
}
export function decodeFinding(
  raw: unknown,
  uid: string,
  resultId: string,
): Finding {
  if (!raw || typeof raw !== "object") throw Error("Data cloud tidak valid.");
  const r = raw as Partial<Finding>;
  if (
    r.uid !== uid ||
    r.resultId !== resultId ||
    !validResultId(resultId) ||
    typeof r.note !== "string" ||
    typeof r.status !== "string" ||
    typeof r.revision !== "number" ||
    !Number.isSafeInteger(r.revision) ||
    r.revision < 1
  )
    throw Error("Data cloud tidak valid.");
  return {
    ...normalizeFinding({ note: r.note, status: r.status as FindingState }),
    uid,
    resultId,
    revision: r.revision,
  };
}
export function nextFindingRevision(
  current: Finding | null,
  expected: number | null,
): number {
  if ((current?.revision ?? null) !== expected)
    throw Error(
      "Catatan berubah di cloud. Muat ulang sebelum menyimpan atau menghapus.",
    );
  const revision = (current?.revision ?? 0) + 1;
  if (!Number.isSafeInteger(revision)) throw Error("Batas revisi tercapai.");
  return revision;
}
