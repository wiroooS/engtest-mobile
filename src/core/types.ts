// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
export type Status = "PASS" | "FAIL";
export type Phase = "FAT" | "SAT" | "COMMISSIONING";
export type User = { id: string; name: string; email: string };
export type Project = {
  id: string;
  owner_id: string;
  name: string;
  trainset: string;
  phase: Phase;
  revision: number;
  archived: number;
  created_at: string;
  updated_at: string;
};
export type Unit = {
  id: string;
  project_id: string;
  trainset: string;
  product_no: string;
};
export type Sheet = {
  id: string;
  unit_id: string;
  subsystem: string;
  title: string;
  document_no: string;
  revision: number;
  part_no: string;
  reference: string;
  tools: string;
  conditions: string;
  source_template: string;
};
export type Result = {
  id: string;
  owner_id: string;
  project_id: string;
  test_case_id: string;
  case_id?: string;
  procedure_revision: number;
  actual: string;
  status: Status;
  note: string;
  executed_at: string;
  has_photo: number;
  attempt_no?: number;
  engineer_name?: string;
  ncr_ref?: string;
  observed?: string;
};
type Base = {
  id: string;
  revision: number;
  name: string;
  subsystem: string;
  instruction: string;
  criteria: string;
};
export type TestCase = Base &
  (
    | { kind: "number"; unit: string; minimum: number; maximum: number }
    | { kind: "choice"; options: string[]; expected: string }
    | { kind: "text"; expected: string }
  );
export type SourceRef = {
  template: string;
  page: number;
  no: string;
  document: string;
  fields?: string[];
  conditional?: boolean;
};
export type ProjectCase = TestCase & {
  sheet_id: string;
  project_id: string;
  code: string;
  section: string;
  marking: string;
  location: string;
  source?: SourceRef;
};
export type CaseInput = {
  id?: string;
  code: string;
  section: string;
  name: string;
  instruction: string;
  criteria: string;
  marking: string;
  location: string;
  kind: "number" | "choice" | "text";
  unit: string;
  minimum: string;
  maximum: string;
  optionA: string;
  optionB: string;
  expected: string;
  source?: SourceRef;
};
export type SheetInput = Omit<
  Sheet,
  "id" | "unit_id" | "source_template" | "revision"
> & {
  id?: string;
  revision: number;
  template?: string;
  templateVariant?: string;
};
export type Dataset = {
  projects: Project[];
  units: Unit[];
  sheets: Sheet[];
  results: Result[];
  cases: ProjectCase[];
  locked_sheets: string[];
};

export type Signatory = {
  name: string;
  nip: string;
  position: string;
  date: string;
};
export type InspectionAmendment = {
  previous_report_id: string;
  reason: string;
  opened_at: string;
};
export type InspectionSnapshot = {
  id: string;
  revision: number;
  amendment: InspectionAmendment | null;
  sheet: Sheet;
  unit: Unit;
  items: ProjectCase[];
  records: Result[];
  tools: string;
  checked: Signatory;
  approved: Signatory;
  status: "OK" | "NOK";
  created_at: string;
};
