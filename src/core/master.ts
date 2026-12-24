// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import { REKA_TEMPLATES } from "./rekaTemplates.ts";
import { buildCase, caseInput, clean, TEMPLATES } from "./sheets.ts";
import { displayInstruction, displaySection } from "./presentation.ts";
import type { ProjectCase, Sheet } from "./types.ts";

export const MASTER_IDS = [
  "cabin",
  "engine",
  "horn",
  "lighting",
  "door",
  "ac-control",
  "wiper",
  "signal",
] as const;
export type MasterId = (typeof MASTER_IDS)[number];
export type MasterItem = {
  id: string;
  section: string;
  code: string;
  name: string;
  criteria: string;
  instruction: string;
  marking: string;
  location: string;
  conditional: boolean;
};
export type Master = { id: MasterId; revision: number; items: MasterItem[] };
export type MasterPack = Record<MasterId, Master>;
export function baselineMaster(id: MasterId): Master {
  return {
    id,
    revision: 0,
    items: REKA_TEMPLATES[id].items.map((i, index) => ({
      id: "base-" + index,
      section: displaySection(i.section),
      code: i.code,
      name: i.name,
      criteria: i.criteria,
      instruction: displayInstruction(i.instruction),
      marking: i.marking,
      location: i.location,
      conditional: !!i.conditional,
    })),
  };
}
export function validateMaster(raw: unknown, id: MasterId): Master {
  if (!raw || typeof raw !== "object")
    throw Error("Master checklist tidak valid.");
  const m = raw as Master;
  if (
    m.id !== id ||
    !Number.isSafeInteger(m.revision) ||
    m.revision < 0 ||
    m.revision > 1000000 ||
    !Array.isArray(m.items) ||
    m.items.length < 1 ||
    m.items.length > 200
  )
    throw Error("Revisi atau jumlah item master tidak valid.");
  const keys = new Set<string>(),
    ids = new Set<string>();
  const items = m.items.map((i) => {
    if (
      !i ||
      typeof i.id !== "string" ||
      !/^(base-\d+|item-[A-Za-z0-9_-]{1,64})$/.test(i.id) ||
      typeof i.conditional !== "boolean"
    )
      throw Error("Identitas item master tidak valid.");
    if (
      i.id.startsWith("base-") &&
      !REKA_TEMPLATES[id].items[Number(i.id.slice(5))]
    )
      throw Error("ID item sumber tidak valid.");
    const str = (v: unknown, label: string, max: number, required = false) => {
      if (typeof v !== "string") throw Error(label + " tidak valid.");
      return clean(v, label, max, required);
    };
    const item = {
      id: i.id,
      section: str(i.section, "Kelompok", 80, true),
      code: str(i.code, "No. item", 80, true),
      name: str(i.name, "Test item", 180, true),
      criteria: str(i.criteria, "Kriteria", 1200, true),
      instruction: str(i.instruction, "Instruksi", 1200),
      marking: str(i.marking, "Marking", 160),
      location: str(i.location, "Lokasi", 160),
      conditional: i.conditional,
    };
    const key = item.section.toLowerCase() + "\u0000" + item.code.toLowerCase();
    if (keys.has(key) || ids.has(item.id))
      throw Error("Nomor item harus unik dalam satu kelompok.");
    keys.add(key);
    ids.add(item.id);
    return item;
  });
  if (!items.some((i) => !i.conditional))
    throw Error("Master harus memiliki minimal satu item wajib.");
  if (JSON.stringify(items).length * 3 > 600000)
    throw Error("Master melebihi 600 kB.");
  return { id, revision: m.revision, items };
}
export function mutateMaster(
  master: Master,
  action: { kind: "save"; item: MasterItem } | { kind: "delete"; id: string },
): Master {
  let items = [...master.items];
  if (action.kind === "delete") {
    if (!items.some((i) => i.id === action.id))
      throw Error("Item tidak tersedia.");
    items = items.filter((i) => i.id !== action.id);
  } else {
    const position = items.findIndex((i) => i.id === action.item.id);
    if (position >= 0) items[position] = action.item;
    else items.push(action.item);
  }
  return validateMaster(
    { ...master, revision: master.revision + 1, items },
    master.id,
  );
}
export function masterCases(
  master: Master,
  sheet: Sheet,
  project: string,
  nextId: () => string,
): ProjectCase[] {
  const data = validateMaster(master, master.id);
  const doc = TEMPLATES.find((t) => t.id === data.id)!;
  return data.items.map((i) => {
    const original = i.id.startsWith("base-")
      ? REKA_TEMPLATES[data.id].items[Number(i.id.slice(5))]
      : undefined;
    return buildCase(
      {
        ...caseInput(),
        ...i,
        kind: "choice",
        optionA: "OK",
        optionB: "NOK",
        expected: "OK",
        source: {
          template: data.id,
          page: original?.page ?? 0,
          no: original?.no ?? i.code,
          document: doc.document_no,
          fields: original?.fields,
          conditional: i.conditional,
        },
      },
      sheet,
      project,
      nextId(),
    );
  });
}
export function masterRevision(source: string) {
  const value = source.match(/@(\d+)$/);
  return value ? Number(value[1]) : 0;
}
