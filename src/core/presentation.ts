// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
export function displaySection(section: string): string {
  return section;
}

export function displayInstruction(value: string): string {
  return value.trim();
}

export function displayItemText(value: string): string {
  return value.trim();
}

export function attemptLabel(n: number | undefined): string {
  return "Uji ke-" + (n ?? "?");
}
