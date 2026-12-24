// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
// Preserve the original source rows and persisted snapshots for traceability.
// Convert only paper-specific labels at presentation time.
const SECTION_LABELS: Record<string, string> = {
  "Cabin · Hal. 4–5": "Cabin · Kelompok 1",
  "Underframe · Hal. 4–5": "Underframe · Kelompok 1",
  "Cabin · Hal. 6–7": "Cabin · Kelompok 2",
  "Underframe · Hal. 6–7": "Underframe · Kelompok 2",
  "Motor Wiper 1 · Hal. 4–5": "Motor Wiper 1 · Kelompok 1",
  "Motor Wiper 2 · Hal. 6–7": "Motor Wiper 2 · Kelompok 2",
  "Motor Wiper 1 · Hal. 6–7": "Motor Wiper 1 · Kelompok 3",
};
export function displaySection(section: string) {
  return SECTION_LABELS[section] || section;
}
export function displayInstruction(value: string) {
  return value
    .replace(
      /Cek 1, Cek 2, Cek 3\. Lihat catatan pengulangan pada hal\. 3\./gi,
      "",
    )
    .replace(/Rujuk gambar pada halaman sumber bila tersedia\./gi, "")
    .replace(/Rujuk blok diagnostik asli\./gi, "")
    .trim();
}
export function displayItemText(value: string) {
  return value.trim();
}
export function attemptLabel(n: number | undefined) {
  return "Uji ke-" + (n ?? "?");
}
export function reportNote(value: string) {
  // Retain technical notes; drop directions for filling paper cells and page references.
  const v = value
    .replace(
      /^Catatan\s*:\s*Hasil Pengujian 2 (?:dan 3 )?di lakukan jika pada pengujian 1 tidak memenuhi standard\s*$/i,
      "Lakukan pengujian ulang jika hasil pertama tidak memenuhi standar.",
    )
    .replace(
      /^Catatan\s*:\s*Hasil Pengujian 2 (?:dan 3 )?di lakukan jika pada pengujian 1 (?:telah )?memenuhi standard\s*$/i,
      "Lakukan pengujian ulang jika hasil pertama memenuhi standar.",
    )
    .replace(
      /\*\*\*\s*Jika kondisi tidak sesuai maka cek function (?:di\s*)?bawah\s*:?/gi,
      "Jika kondisi tidak sesuai, lakukan pemeriksaan diagnostik.",
    )
    .replace(
      /Catatan\s*:\s*tuliskan OK\s*\/\s*NOK pada kolom hasil pengujian,\s*/gi,
      "",
    )
    .replace(/^Hal\.\s*\d+:\s*.*rujuk gambar asli\.?$/gi, "")
    .replace(/^Lanjutan marking item .* dari halaman \d+\.?$/gi, "")
    .trim();
  return v;
}
