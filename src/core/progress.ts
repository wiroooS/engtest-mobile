// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import { summarize } from "./catalog.ts";
import type { Dataset, Unit } from "./types.ts";
import {
  trainsetKey,
  unitKey,
  unitInventoryForTrainset,
  type UnitInventoryItem,
} from "./trainset.ts";

export type UnitProgress = {
  projectId: string;
  unitId: string;
  qcUid: string;
  qcName: string;
  trainset: string;
  productNo: string;
  total: number;
  pass: number;
  fail: number;
  pending: number;
  formsTotal: number;
  formsFinalized: number;
};
export type RemoteUnitProgress = UnitProgress & { updatedAt: string | null };
export type TrainsetProgress = {
  trainset: string;
  units: number;
  total: number;
  pass: number;
  fail: number;
  pending: number;
  formsTotal: number;
  formsFinalized: number;
  progress: number;
};

export function buildUnitProgress(
  dataset: Dataset,
  unit: Unit,
  projectId: string,
  qcUid: string,
  qcName: string,
): UnitProgress {
  const unitSheets = dataset.sheets.filter((s) => s.unit_id === unit.id);
  const items = dataset.cases.filter((c) =>
    unitSheets.some((s) => s.id === c.sheet_id),
  );
  const stats = summarize(items, dataset.results, unit.project_id);
  return {
    projectId,
    unitId: unit.id,
    qcUid,
    qcName,
    trainset: unit.trainset,
    productNo: unit.product_no,
    total: stats.total,
    pass: stats.pass,
    fail: stats.fail,
    pending: stats.pending,
    formsTotal: unitSheets.length,
    formsFinalized: unitSheets.filter((s) =>
      dataset.locked_sheets.includes(s.id),
    ).length,
  };
}
export function summarizeTrainset(
  trainset: string,
  records: UnitProgress[],
): TrainsetProgress {
  const selected = records.filter(
    (p) => trainsetKey(p.trainset) === trainsetKey(trainset),
  );
  const total = selected.reduce((sum, p) => sum + p.total, 0),
    pass = selected.reduce((sum, p) => sum + p.pass, 0),
    fail = selected.reduce((sum, p) => sum + p.fail, 0),
    pending = selected.reduce((sum, p) => sum + p.pending, 0);
  const formsTotal = selected.reduce((sum, p) => sum + p.formsTotal, 0),
    formsFinalized = selected.reduce((sum, p) => sum + p.formsFinalized, 0);
  return {
    trainset,
    units: selected.length,
    total,
    pass,
    fail,
    pending,
    formsTotal,
    formsFinalized,
    progress: total ? (pass + fail) / total : 0,
  };
}
export function decodeProgress(raw: unknown, id: string): RemoteUnitProgress {
  if (!raw || typeof raw !== "object")
    throw Error("Data progres cloud tidak valid.");
  const d = raw as Record<string, unknown>;
  if (
    d.unitId !== id ||
    !["projectId", "unitId", "qcUid", "qcName", "trainset", "productNo"].every(
      (k) => typeof d[k] === "string" && !!(d[k] as string).trim(),
    )
  )
    throw Error("Identitas progres cloud tidak valid.");
  for (const key of [
    "total",
    "pass",
    "fail",
    "pending",
    "formsTotal",
    "formsFinalized",
  ])
    if (!Number.isSafeInteger(d[key]) || (d[key] as number) < 0)
      throw Error("Angka progres cloud tidak valid.");
  if (
    (d.pass as number) + (d.fail as number) + (d.pending as number) !==
      d.total ||
    (d.formsFinalized as number) > (d.formsTotal as number)
  )
    throw Error("Jumlah progres tidak konsisten.");
  const timestamp = d.updatedAt as { toDate?: () => Date } | undefined;
  return {
    projectId: d.projectId as string,
    unitId: id,
    qcUid: d.qcUid as string,
    qcName: d.qcName as string,
    trainset: d.trainset as string,
    productNo: d.productNo as string,
    total: d.total as number,
    pass: d.pass as number,
    fail: d.fail as number,
    pending: d.pending as number,
    formsTotal: d.formsTotal as number,
    formsFinalized: d.formsFinalized as number,
    updatedAt:
      typeof timestamp?.toDate === "function"
        ? timestamp.toDate().toISOString()
        : null,
  };
}

export type PlannedTrainsetProgress = TrainsetProgress & { registered: number };

// The denominator includes units which QC has not started yet.
export function summarizePlannedTrainset(
  trainset: string,
  inventory: UnitInventoryItem[],
  records: UnitProgress[],
  mandatoryPerUnit: number,
  formsPerUnit: number,
): PlannedTrainsetProgress {
  const numbers = unitInventoryForTrainset(inventory, trainset);
  if (!numbers.length) {
    const old = summarizeTrainset(trainset, records);
    return { ...old, registered: old.units };
  }
  const rows = new Map<string, UnitProgress>();
  for (const record of records) {
    if (trainsetKey(record.trainset) !== trainsetKey(trainset)) continue;
    const key = unitKey(record.trainset, record.productNo);
    const old = rows.get(key);
    if (
      !old ||
      ((record as RemoteUnitProgress).updatedAt ?? "") >
        ((old as RemoteUnitProgress).updatedAt ?? "")
    )
      rows.set(key, record);
  }
  let total = 0,
    pass = 0,
    fail = 0,
    pending = 0,
    formsTotal = 0,
    formsFinalized = 0,
    registered = 0;
  for (const productNo of numbers) {
    const actual = rows.get(unitKey(trainset, productNo));
    if (actual) {
      total += actual.total;
      pass += actual.pass;
      fail += actual.fail;
      pending += actual.pending;
      formsTotal += actual.formsTotal;
      formsFinalized += actual.formsFinalized;
      registered++;
    } else {
      total += mandatoryPerUnit;
      pending += mandatoryPerUnit;
      formsTotal += formsPerUnit;
    }
  }
  return {
    trainset,
    units: numbers.length,
    registered,
    total,
    pass,
    fail,
    pending,
    formsTotal,
    formsFinalized,
    progress: total ? (pass + fail) / total : 0,
  };
}
