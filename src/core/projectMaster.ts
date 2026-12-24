// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import {
  baselineMaster,
  MASTER_IDS,
  type MasterId,
  type MasterItem,
} from "./master.ts";
import { buildCase, caseInput, clean, TEMPLATES } from "./sheets.ts";
import type { Phase, ProjectCase, Sheet } from "./types.ts";
import { REKA_TEMPLATES } from "./rekaTemplates.ts";
import { trainsetKey, unitKey, type UnitInventoryItem } from "./trainset.ts";

export const PHASES = ["FAT", "SAT", "COMMISSIONING"] as const;
export type MasterForm = {
  id: string;
  subsystem: string;
  title: string;
  document_no: string;
  revision: number;
  templateId: MasterId | "";
  items: MasterItem[];
};
export type ProjectMaster = {
  id: string;
  name: string;
  phase: Phase;
  revision: number;
  trainsets: string[];
  unitInventory: UnitInventoryItem[];
  forms: MasterForm[];
};
const validId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(v);
const text = (v: unknown, label: string, max: number, required = false) => {
  if (typeof v !== "string") throw Error(label + " tidak valid.");
  return clean(v, label, max, required);
};
export function validateProject(raw: unknown, strict = false): ProjectMaster {
  if (!raw || typeof raw !== "object") throw Error("Project tidak valid.");
  const p = raw as ProjectMaster;
  if (
    !validId(p.id) ||
    !p.id.startsWith("project-") ||
    !PHASES.includes(p.phase) ||
    !Number.isSafeInteger(p.revision) ||
    p.revision < 0 ||
    p.revision > 1000000 ||
    !Array.isArray(p.forms) ||
    p.forms.length > 30
  )
    throw Error("Identitas project tidak valid.");
  // Older published BUILD19 projects have no trainset inventory; keep them readable.
  const inputTrainsets = (p as Partial<ProjectMaster>).trainsets ?? [];
  if (!Array.isArray(inputTrainsets) || inputTrainsets.length > 100)
    throw Error("Jumlah trainset harus 0 sampai 100.");
  const trainsets = inputTrainsets.map((v) =>
    text(v, "Nomor trainset", 80, true),
  );
  if (new Set(trainsets.map(trainsetKey)).size !== trainsets.length)
    throw Error("Nomor trainset harus unik.");
  const hasInventory = Object.prototype.hasOwnProperty.call(p, "unitInventory");
  const rawInventory = (p as Partial<ProjectMaster>).unitInventory ?? [];
  if (!Array.isArray(rawInventory) || rawInventory.length > 500)
    throw Error("Jumlah unit maksimal 500 per project.");
  const unitKeys = new Set<string>(),
    byTrainset = new Map<string, number>();
  const unitInventory: UnitInventoryItem[] = rawInventory.map((raw) => {
    if (!raw || typeof raw !== "object") throw Error("Data unit tidak valid.");
    const trainset = text(raw.trainset, "Trainset unit", 80, true),
      productNo = text(raw.productNo, "Nomor unit/lambung", 80, true);
    const key = trainsetKey(trainset),
      unit = unitKey(trainset, productNo);
    if (!trainsets.some((number) => trainsetKey(number) === key))
      throw Error("Unit harus terdaftar pada trainset project.");
    if (unitKeys.has(unit))
      throw Error("Nomor unit harus unik dalam trainset.");
    unitKeys.add(unit);
    byTrainset.set(key, (byTrainset.get(key) || 0) + 1);
    if ((byTrainset.get(key) || 0) > 40)
      throw Error("Maksimal 40 unit per trainset.");
    return {
      trainset: trainsets.find((number) => trainsetKey(number) === key)!,
      productNo,
    };
  });
  // Older published projects remain readable. New publication requires an inventory.
  if (
    strict &&
    hasInventory &&
    trainsets.some((number) => !byTrainset.has(trainsetKey(number)))
  )
    throw Error("Setiap trainset harus memiliki minimal satu unit/lambung.");
  const ids = new Set<string>(),
    docs = new Set<string>();
  const forms = p.forms.map((f) => {
    if (
      !f ||
      !validId(f.id) ||
      ids.has(f.id) ||
      !Number.isSafeInteger(f.revision) ||
      f.revision < 0 ||
      f.revision > 9999 ||
      !Array.isArray(f.items) ||
      f.items.length > 200 ||
      !(f.templateId === "" || MASTER_IDS.includes(f.templateId))
    )
      throw Error("Subsystem tidak valid.");
    ids.add(f.id);
    const document_no = text(f.document_no, "No. dokumen", 80, true),
      docKey = document_no.toLowerCase();
    if (docs.has(docKey)) throw Error("No. dokumen harus unik dalam project.");
    docs.add(docKey);
    const keys = new Set<string>(),
      itemIds = new Set<string>();
    const items = f.items.map((i) => {
      if (
        !i ||
        !validId(i.id) ||
        itemIds.has(i.id) ||
        typeof i.conditional !== "boolean"
      )
        throw Error("Identitas test item tidak valid.");
      if (
        i.id.startsWith("base-") &&
        (!f.templateId ||
          !/^base-\d+$/.test(i.id) ||
          !REKA_TEMPLATES[f.templateId].items[Number(i.id.slice(5))])
      )
        throw Error("ID item sumber tidak valid.");
      const item = {
        id: i.id,
        section: text(i.section, "Kelompok", 80, true),
        code: text(i.code, "No. item", 80, true),
        name: text(i.name, "Test item", 180, true),
        criteria: text(i.criteria, "Acceptance criteria", 1200, true),
        instruction: text(i.instruction, "Instruksi", 1200),
        marking: text(i.marking, "Marking", 160),
        location: text(i.location, "Lokasi", 160),
        conditional: i.conditional,
      };
      const key = JSON.stringify([
        item.section.toLowerCase(),
        item.code.toLowerCase(),
      ]);
      if (keys.has(key)) throw Error("No. item harus unik dalam kelompok.");
      keys.add(key);
      itemIds.add(i.id);
      return item;
    });
    if (strict && !items.some((i) => !i.conditional))
      throw Error(
        "Setiap subsystem harus memiliki minimal satu test item wajib.",
      );
    return {
      id: f.id,
      subsystem: text(f.subsystem, "Subsystem", 80, true),
      title: text(f.title, "Judul form", 180, true),
      document_no,
      revision: f.revision,
      templateId: f.templateId,
      items,
    };
  });
  if (strict && !forms.length) throw Error("Tambahkan minimal satu subsystem.");
  const result = {
    id: p.id,
    name: text(p.name, "Nama project", 120, true),
    phase: p.phase,
    revision: p.revision,
    trainsets,
    unitInventory,
    forms,
  };
  if (JSON.stringify(result).length * 3 > 600000)
    throw Error("Project melebihi batas 600 kB.");
  return result;
}
export function importForm(id: MasterId, formId: string): MasterForm {
  const t = TEMPLATES.find((t) => t.id === id);
  if (!t) throw Error("Template tidak tersedia.");
  return {
    id: formId,
    subsystem: t.subsystem,
    title: t.title,
    document_no: t.document_no,
    revision: t.revision,
    templateId: id,
    items: baselineMaster(id).items,
  };
}
export function localProjectId(id: string) {
  return "qe-" + id;
}
export function publishedCases(
  form: MasterForm,
  sheet: Sheet,
  pid: string,
  nextId: () => string,
): ProjectCase[] {
  return form.items.map((i) => {
    const original =
      form.templateId && i.id.startsWith("base-")
        ? REKA_TEMPLATES[form.templateId].items[Number(i.id.slice(5))]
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
          template: form.templateId || "qe",
          page: original?.page ?? 0,
          no: original?.no ?? i.code,
          document: sheet.document_no,
          fields: original?.fields,
          conditional: i.conditional,
        },
      },
      sheet,
      pid,
      nextId(),
    );
  });
}
