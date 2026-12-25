// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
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

export function masterRevision(source: string): number {
  const value = source.match(/@(\d+)$/);
  return value ? Number(value[1]) : 0;
}
