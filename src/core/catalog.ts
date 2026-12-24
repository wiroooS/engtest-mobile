// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import type { TestCase, Result, Status, ProjectCase } from "./types.ts";
export const CATALOG: TestCase[] = [
  {
    id: "TC-001",
    revision: 1,
    name: "Power Supply Test",
    kind: "number",
    subsystem: "TCMS",
    instruction: "Catat tegangan berdasarkan prosedur yang berlaku.",
    criteria: "22.8 - 25.2 VDC (simulasi)",
    unit: "VDC",
    minimum: 22.8,
    maximum: 25.2,
  },
  {
    id: "TC-002",
    revision: 1,
    name: "Digital Input Test",
    kind: "choice",
    subsystem: "TCMS",
    instruction: "Bandingkan status input aktual dengan expected result.",
    criteria: "MATCH (simulasi)",
    options: ["MATCH", "MISMATCH"],
    expected: "MATCH",
  },
  {
    id: "TC-003",
    revision: 1,
    name: "TRDP Communication Test",
    kind: "choice",
    subsystem: "TCMS",
    instruction: "Catat apakah telegram uji diterima.",
    criteria: "RECEIVED (simulasi)",
    options: ["RECEIVED", "NOT RECEIVED"],
    expected: "RECEIVED",
  },
  {
    id: "TC-004",
    revision: 1,
    name: "HMI Functional Test",
    kind: "choice",
    subsystem: "TCMS",
    instruction: "Bandingkan tampilan HMI dengan expected result.",
    criteria: "MATCH (simulasi)",
    options: ["MATCH", "MISMATCH"],
    expected: "MATCH",
  },
];
export function evaluate(c: TestCase, input: string): Status | null {
  const value = input.trim();
  if (c.kind === "text")
    return value ? (value === c.expected ? "PASS" : "FAIL") : null;
  if (c.kind === "choice")
    return c.options.includes(value)
      ? value === c.expected
        ? "PASS"
        : "FAIL"
      : null;
  const v = value.replace(",", ".");
  if (
    !/^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(v) ||
    !Number.isFinite(Number(v))
  )
    return null;
  return Number(v) >= c.minimum && Number(v) <= c.maximum ? "PASS" : "FAIL";
}
export function latestByCase(results: Result[], projectId: string) {
  const latest: Record<string, Result> = {};
  for (const r of results) {
    if (r.project_id !== projectId) continue;
    const key = r.case_id ?? r.test_case_id,
      previous = latest[key];
    if (
      !previous ||
      (r.attempt_no != null && previous.attempt_no != null
        ? r.attempt_no > previous.attempt_no
        : previous.executed_at < r.executed_at)
    )
      latest[key] = r;
  }
  return latest;
}
export function summarize(
  cases: TestCase[],
  results: Result[],
  projectId: string,
) {
  const latest = latestByCase(results, projectId);
  // Conditional diagnostic checks are supplementary, not part of required inspection progress.
  cases = cases.filter((c) => !(c as ProjectCase).source?.conditional);
  const total = cases.length;
  const pass = cases.filter((c) => latest[c.id]?.status === "PASS").length,
    fail = cases.filter((c) => latest[c.id]?.status === "FAIL").length;
  return {
    pass,
    fail,
    total,
    pending: total - pass - fail,
    progress: total ? (pass + fail) / total : 0,
  };
}

// Inspection status is derived from latest recorded attempts, not an approval.
export function inspectionStatus(stats: {
  total: number;
  pass: number;
  fail: number;
}) {
  if (!stats.total) return "EMPTY" as const;
  if (stats.fail > 0) return "NOK" as const;
  return stats.pass === stats.total ? ("OK" as const) : ("PENDING" as const);
}
