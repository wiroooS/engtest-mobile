// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import type { Unit } from "./types.ts";

export type TrainsetGroup = { key: string; number: string; units: Unit[] };

export function trainsetKey(number: string): string {
  return number.trim().toLocaleLowerCase("id");
}

export function trainsetLabel(number: string): string {
  return number.trim()
    ? "Trainset " + number.trim()
    : "Tanpa trainset (rekaman lama)";
}

// Keep the original trainset number for display and use a normalized key for grouping.
export function groupTrainsets(
  units: Unit[],
  projectId: string,
): TrainsetGroup[] {
  const groups = new Map<string, TrainsetGroup>();
  for (const unit of units) {
    if (unit.project_id !== projectId) continue;
    const number = unit.trainset.trim(),
      key = trainsetKey(number);
    let group = groups.get(key);
    if (!group) {
      group = { key, number, units: [] };
      groups.set(key, group);
    }
    group.units.push(unit);
  }
  return [...groups.values()].sort((a, b) =>
    a.number.localeCompare(b.number, "id", {
      numeric: true,
      sensitivity: "base",
    }),
  );
}

// Catalogue entries remain visible even before QC registers a car.
export function availableTrainsets(
  numbers: string[],
  units: Unit[],
  projectId: string,
): TrainsetGroup[] {
  const local = groupTrainsets(units, projectId),
    groups = new Map(local.map((x) => [x.key, x]));
  for (const number of numbers) {
    const key = trainsetKey(number);
    const previous = groups.get(key);
    groups.set(key, { key, number, units: previous?.units ?? [] });
  }
  return [...groups.values()].sort((a, b) =>
    a.number.localeCompare(b.number, "id", {
      numeric: true,
      sensitivity: "base",
    }),
  );
}

export function expandTrainsetCount(
  current: string[],
  count: number,
): string[] {
  if (!Number.isSafeInteger(count) || count < 0 || count > 100)
    throw Error("Jumlah trainset harus 0 sampai 100.");
  if (count < current.length)
    throw Error("Hapus trainset secara manual sebelum mengurangi jumlah.");
  const next = [...current],
    keys = new Set(current.map(trainsetKey));
  for (let n = 1; next.length < count; n++) {
    const candidate = String(n).padStart(2, "0");
    if (!keys.has(trainsetKey(candidate))) {
      next.push(candidate);
      keys.add(trainsetKey(candidate));
    }
  }
  return next;
}

export type UnitInventoryItem = { trainset: string; productNo: string };

export function unitKey(trainset: string, productNo: string): string {
  return trainsetKey(trainset) + "/" + productNo.trim().toLocaleLowerCase("id");
}

export function unitInventoryForTrainset(
  inventory: UnitInventoryItem[],
  trainset: string,
): string[] {
  return inventory
    .filter((i) => trainsetKey(i.trainset) === trainsetKey(trainset))
    .map((i) => i.productNo)
    .sort((a, b) =>
      a.localeCompare(b, "id", { numeric: true, sensitivity: "base" }),
    );
}
