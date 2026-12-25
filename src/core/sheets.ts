// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import type { CaseInput, ProjectCase, Sheet, TestCase, Unit } from "./types.ts";

export const SECTIONS = [
  "Visual",
  "Koneksi",
  "Fungsi",
  "Dokumen",
  "Software",
  "Komponen",
  "Lainnya",
] as const;
export function unitLabel(u: Unit) {
  return [
    u.trainset ? "TS " + u.trainset : "",
    u.product_no || "Unit lama (no. produk belum tercatat)",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function numberValue(input: string) {
  const v = input.trim().replace(",", ".");
  return /^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(v) &&
    Number.isFinite(Number(v))
    ? Number(v)
    : null;
}
export function clean(
  value: string,
  label: string,
  limit: number,
  required = false,
) {
  const v = value.trim();
  if (v.length > limit || (required && !v))
    throw new Error(label + " tidak valid (maks. " + limit + " karakter).");
  return v;
}
export function buildCase(
  input: CaseInput,
  sheet: Sheet,
  projectId: string,
  id: string,
): ProjectCase {
  const code = clean(input.code, "No. item", 80, true),
    name = clean(input.name, "Test item", 180, true),
    section = clean(input.section, "Kelompok", 80, true);
  const base = {
    id,
    code,
    name,
    section,
    sheet_id: sheet.id,
    project_id: projectId,
    revision: sheet.revision,
    subsystem: sheet.subsystem,
    criteria: clean(input.criteria, "Standard / kriteria", 1200, true),
    instruction: clean(input.instruction, "Kondisi / instruksi", 1200),
    marking: clean(input.marking, "Marking", 160),
    location: clean(input.location, "Lokasi", 160),
    source: input.source,
  };
  if (input.kind === "number") {
    const minimum = numberValue(input.minimum),
      maximum = numberValue(input.maximum),
      unit = clean(input.unit, "Satuan", 30, true);
    if (minimum === null || maximum === null || minimum > maximum)
      throw new Error("Batas minimum dan maksimum tidak valid.");
    return { ...base, kind: "number", minimum, maximum, unit };
  }
  const expected = clean(input.expected, "Expected result", 80, true);
  if (input.kind === "text") return { ...base, kind: "text", expected };
  if (input.kind !== "choice") throw new Error("Jenis input tidak valid.");
  const a = clean(input.optionA, "Pilihan pertama", 80, true),
    b = clean(input.optionB, "Pilihan kedua", 80, true);
  if (a === b || ![a, b].includes(expected))
    throw new Error("Pilihan dan expected result tidak valid.");
  return { ...base, kind: "choice", options: [a, b], expected };
}
export function caseInput(c?: ProjectCase): CaseInput {
  return {
    id: c?.id,
    source: c?.source,
    code: c?.code || "",
    name: c?.name || "",
    section: c?.section || "Visual",
    criteria: c?.criteria || "",
    instruction: c?.instruction || "",
    marking: c?.marking || "",
    location: c?.location || "",
    kind: c?.kind || "choice",
    minimum: c?.kind === "number" ? String(c.minimum) : "",
    maximum: c?.kind === "number" ? String(c.maximum) : "",
    unit: c?.kind === "number" ? c.unit : "",
    optionA: c?.kind === "choice" ? c.options[0] : "OK",
    optionB: c?.kind === "choice" ? c.options[1] : "NOK",
    expected: c && c.kind !== "number" ? c.expected : "OK",
  };
}
export function expectedLabel(c: TestCase) {
  return c.kind === "number"
    ? c.minimum + " – " + c.maximum + " " + c.unit
    : c.expected;
}

export function observationText(
  c: ProjectCase,
  values: Record<string, string>,
  observed: string,
) {
  const fields = c.source?.fields;
  if (fields?.length) {
    return fields
      .map((f) => f + ": " + clean(values[f] || "", f, 160, true))
      .join("\n");
  }
  return clean(observed, "Hasil aktual / pengukuran", 1000);
}
