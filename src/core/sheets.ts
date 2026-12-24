// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import { REKA_TEMPLATES } from "./rekaTemplates.ts";
import { CATALOG } from "./catalog.ts";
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

type Template = {
  id: string;
  subsystem: string;
  title: string;
  document_no: string;
  revision: number;
};
export const TEMPLATES: Template[] = [
  {
    id: "tcms",
    subsystem: "TCMS",
    title: "TCMS (simulasi)",
    document_no: "DEMO-TCMS",
    revision: 1,
  },
  {
    id: "cabin",
    subsystem: "Cabin Selection",
    title: "Function System Cabin Selection",
    document_no: "FT-REKA-86.1-KU001",
    revision: 0,
  },
  {
    id: "engine",
    subsystem: "Engine",
    title: "Function Test Of Engine",
    document_no: "FT-REKA-86.1-KU003",
    revision: 0,
  },
  {
    id: "horn",
    subsystem: "Horn",
    title: "Function System Of Horn Control",
    document_no: "FT-REKA-86.1-KU006",
    revision: 0,
  },
  {
    id: "lighting",
    subsystem: "Lighting",
    title: "Function Test of Lighting Control Circuit",
    document_no: "FT-REKA-86.1-KU007",
    revision: 0,
  },
  {
    id: "door",
    subsystem: "Door Control",
    title: "Function Test of Door Circuit Control",
    document_no: "FT-REKA-86.1-KU008",
    revision: 0,
  },
  {
    id: "ac-control",
    subsystem: "AC Control",
    title: "Function Test of AC Control Circuit",
    document_no: "FT-REKA-86.1-KU010",
    revision: 0,
  },
  {
    id: "wiper",
    subsystem: "Wiper & Washer",
    title: "Function System of Wiper & Washer",
    document_no: "FT-REKA-86.1-KU011",
    revision: 0,
  },
  {
    id: "signal",
    subsystem: "Signal Lamp",
    title: "Function System Signal Lamp",
    document_no: "FT-REKA-86.1-KU012",
    revision: 0,
  },
  {
    id: "hvac",
    subsystem: "HVAC",
    title: "Function Test of Air Conditioning Control",
    document_no: "INS-REKA-86.1-G14012",
    revision: 0,
  },
  {
    id: "rectifier",
    subsystem: "Rectifier",
    title: "Function Rectifier",
    document_no: "FT-REKA-86.1-G14028",
    revision: 0,
  },
  {
    id: "software",
    subsystem: "Software",
    title: "INSPECTION SHEET OF SOFTWARE VERSION",
    document_no: "IS-A18015",
    revision: 0,
  },
  {
    id: "curve",
    subsystem: "Mesin Uji Kurva",
    title: "INSPECTION SHEET OF MESIN UJI KURVA",
    document_no: "IS-07F701",
    revision: 0,
  },
];
export function sourceTemplate(source: string) {
  return source.startsWith("reka-v140:")
    ? REKA_TEMPLATES[source.slice(10).split("@")[0]]
    : undefined;
}
export function templateCases(
  id: string,
  sheet: Sheet,
  projectId: string,
  nextId: () => string,
  variant?: string,
): ProjectCase[] {
  const t = TEMPLATES.find((t) => t.id === id);
  if (!t) throw new Error("Template tidak tersedia.");
  if (id === "tcms")
    return CATALOG.map((c) => ({
      ...c,
      id: nextId(),
      code: c.id,
      revision: sheet.revision,
      subsystem: sheet.subsystem,
      project_id: projectId,
      sheet_id: sheet.id,
      section: "Fungsi",
      marking: "",
      location: "",
    }));
  const source = REKA_TEMPLATES[id];
  if (source.variants.length && !source.variants.includes(variant || ""))
    throw new Error("Pilih konfigurasi pengujian sesuai unit.");
  return source.items
    .filter(
      (i) =>
        !source.variants.length ||
        i.section === "Visual" ||
        i.section === variant,
    )
    .map((i) =>
      buildCase(
        {
          ...caseInput(),
          code: i.code,
          section: i.section,
          name: i.name,
          criteria: i.criteria,
          instruction: i.instruction,
          marking: i.marking,
          location: i.location,
          optionA: i.options[0],
          optionB: i.options[1],
          expected: i.options[0],
          source: {
            template: id,
            page: i.page,
            no: i.conditional ? "Tidak bernomor" : i.no,
            document: t.document_no,
            fields: i.fields,
            conditional: i.conditional,
          },
        },
        sheet,
        projectId,
        nextId(),
      ),
    );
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
