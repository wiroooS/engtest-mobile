// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
export const QC_PROJECT = "Kereta Ukur (MYC)";
export const FORM_NUMBER = "IV-01.015 Rev.B";
type SourceHeader = {
  kind: string;
  project: string;
  prepared: string;
  verified: string;
  approved: string;
  dates: [string, string, string];
};
export const HEADERS: Record<string, SourceHeader> = {
  cabin: {
    kind: "INSPECTION SHEET",
    project: "K. UKUR MYC",
    prepared: "Pandu Rahmat P.",
    verified: "Ahmad Maherul S.",
    approved: "Rizqi Ervani",
    dates: ["10 Mei 2021", "18 Mei 2021", "Mei 2021"],
  },
  engine: {
    kind: "INSPECTION SHEET",
    project: "K. UKUR MYC",
    prepared: "Nugrahadi Handoko.",
    verified: "Pandu Rahmad.",
    approved: "Ahmad Maherul",
    dates: ["20-09-2021", "20-09-2021", "20-09-2021"],
  },
  horn: {
    kind: "FUNCTION TEST",
    project: "K UKUR",
    prepared: "NHD",
    verified: "PNR",
    approved: "AMS",
    dates: ["17 Juni 2021", "Juni 2021", "Juni 2021"],
  },
  lighting: {
    kind: "INSPECTION SHEET",
    project: "K UKUR",
    prepared: "NHD",
    verified: "PNR",
    approved: "AMS",
    dates: ["22 Juni 2021", "Juni 2021", "Juni 2021"],
  },
  door: {
    kind: "FUNCTION TEST",
    project: "Kereta Ukur",
    prepared: "Tony ageng s",
    verified: "Nugrahadi Handoko",
    approved: "Ahmad Maherul",
    dates: ["15 September 2021", "15 September 2021", "15 September 2021"],
  },
  "ac-control": {
    kind: "FUNCTION TEST",
    project: "Kereta Ukur",
    prepared: "Tony ageng s",
    verified: "Nugrahadi Handoko",
    approved: "Ahmad Maherul",
    dates: ["20 September 2021", "20 September 2021", "20 September 2021"],
  },
  wiper: {
    kind: "FUNCTION TEST",
    project: "K UKUR",
    prepared: "NHD",
    verified: "PNR",
    approved: "AMS",
    dates: ["17 Juni 2021", "18 Juni 2021", "20 Juni 2021"],
  },
  signal: {
    kind: "INSPECTION SHEET",
    project: "K. UKUR MYC",
    prepared: "Nugrahadi H",
    verified: "Pandu Rahmat P.",
    approved: "Ahmad Maherul",
    dates: ["28 Mei 2021", "28 Mei 2021", "Mei 2021"],
  },
};
export function sourceId(source: string) {
  return source.startsWith("reka-v140:") ? source.slice(10).split("@")[0] : "";
}
