// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import type { InspectionSnapshot } from "./types.ts";
import { latestByCase, summarize, inspectionStatus } from "./catalog.ts";
import { HEADERS, FORM_NUMBER, sourceId, QC_PROJECT } from "./reportSource.ts";
import { REKA_TEMPLATES } from "./rekaTemplates.ts";
import { masterRevision } from "./master.ts";
import {
  displaySection,
  displayInstruction,
  displayItemText,
  attemptLabel,
  reportNote,
} from "./presentation.ts";
import { REPORT_LOGO } from "./reportLogo.ts";
import { ascii, concat, decode64 } from "./binary.ts";
export const REPORT_FORMAT = "A4L-B19";
export const MAX_PDF_BYTES = 24 * 1024 * 1024;
const W = 842,
  H = 595,
  M = 26,
  RIGHT = W - M,
  BOTTOM = 38;
const special: Record<string, number> = {
  "–": 150,
  "—": 151,
  "‘": 145,
  "’": 146,
  "“": 147,
  "”": 148,
  "€": 128,
  "…": 133,
  "•": 149,
};
function safe(s: string) {
  return Array.from(s)
    .map((c) => {
      const n = c.codePointAt(0)!;
      return special[c] !== undefined || (n >= 32 && n <= 255) || c === "\n"
        ? c
        : "[U+" + n.toString(16).toUpperCase() + "]";
    })
    .join("");
}
function literal(s: string) {
  return Array.from(safe(s).replace(/\n/g, " "))
    .map((c) => {
      const b = special[c] ?? c.charCodeAt(0);
      return b > 126
        ? "\\" + b.toString(8).padStart(3, "0")
        : c === "(" || c === ")" || c === "\\"
          ? "\\" + c
          : c;
    })
    .join("");
}
// Conservative text width prevents a long source word or note from crossing a column.
function width(s: string, size: number) {
  return Array.from(s).reduce(
    (n, c) =>
      n +
      (c === " "
        ? 0.3
        : /[ilI.,'!:;|]/.test(c)
          ? 0.33
          : /[MW@%]/.test(c)
            ? 0.98
            : /[A-Z0-9]/.test(c)
              ? 0.75
              : 0.66) *
        size,
    0,
  );
}
function wrap(s: string, w: number, size: number): string[] {
  const out: string[] = [];
  for (const para of safe(s).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      if (width(word, size) > w) {
        if (line) {
          out.push(line);
          line = "";
        }
        let part = "";
        for (const ch of word) {
          if (part && width(part + ch, size) > w) {
            out.push(part);
            part = "";
          }
          part += ch;
        }
        line = part;
        continue;
      }
      if (line && width(line + " " + word, size) > w) {
        out.push(line);
        line = word;
      } else line += (line ? " " : "") + word;
    }
    out.push(line);
  }
  return out.length ? out : [""];
}
function jpegDimensions(a: Uint8Array) {
  let i = 2;
  while (i + 8 < a.length && a[i] === 255) {
    const marker = a[i + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    const len = (a[i + 2] << 8) | a[i + 3];
    if (len < 2 || i + 2 + len > a.length) break;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      const h = (a[i + 5] << 8) | a[i + 6],
        w = (a[i + 7] << 8) | a[i + 8],
        components = a[i + 9];
      if (w && h && (components === 1 || components === 3))
        return { w, h, components };
      break;
    }
    i += 2 + len;
  }
  throw new Error("Foto JPEG tidak dapat dimasukkan ke PDF.");
}
class PDF {
  objects: Uint8Array[][] = [];
  pages: { commands: string[]; images: Set<number> }[] = [];
  object(s: string) {
    this.objects.push([ascii(s)]);
    return this.objects.length;
  }
  image(encoded: string) {
    const bytes = decode64(encoded),
      d = jpegDimensions(bytes);
    this.objects.push([
      ascii(
        "<< /Type /XObject /Subtype /Image /Width " +
          d.w +
          " /Height " +
          d.h +
          " /ColorSpace " +
          (d.components === 1 ? "/DeviceGray" : "/DeviceRGB") +
          " /BitsPerComponent 8 /Filter /DCTDecode /Length " +
          bytes.length +
          " >>\nstream\n",
      ),
      bytes,
      ascii("\nendstream"),
    ]);
    return { id: this.objects.length, w: d.w, h: d.h };
  }
  page() {
    const p = { commands: [] as string[], images: new Set<number>() };
    this.pages.push(p);
    return p;
  }
  finish() {
    const kids: number[] = [];
    const font = this.object(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      ),
      bold = this.object(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      );
    const tree = this.object("");
    for (const [i, p] of this.pages.entries()) {
      p.commands.push(
        "0.3 0.3 0.3 rg BT /F1 8 Tf 1 0 0 1 " +
          (W - 105) +
          " 19 Tm (Page " +
          (i + 1) +
          " of " +
          this.pages.length +
          ") Tj ET",
      );
      const stream = p.commands.join("\n");
      const contents = this.object(
        "<< /Length " +
          stream.length +
          " >>\nstream\n" +
          stream +
          "\nendstream",
      );
      const resources =
        "<< /Font << /F1 " +
        font +
        " 0 R /F2 " +
        bold +
        " 0 R >> /XObject << " +
        [...p.images].map((id) => "/Im" + id + " " + id + " 0 R").join(" ") +
        " >> >>";
      kids.push(
        this.object(
          "<< /Type /Page /Parent " +
            tree +
            " 0 R /MediaBox [0 0 " +
            W +
            " " +
            H +
            "] /Resources " +
            resources +
            " /Contents " +
            contents +
            " 0 R >>",
        ),
      );
    }
    this.objects[tree - 1] = [
      ascii(
        "<< /Type /Pages /Count " +
          kids.length +
          " /Kids [" +
          kids.map((id) => id + " 0 R").join(" ") +
          "] >>",
      ),
    ];
    const root = this.object("<< /Type /Catalog /Pages " + tree + " 0 R >>");
    const parts: Uint8Array[] = [ascii("%PDF-1.4\n")],
      offsets = [0];
    let offset = parts[0].length;
    this.objects.forEach((body, i) => {
      offsets.push(offset);
      const p = [ascii(i + 1 + " 0 obj\n"), ...body, ascii("\nendobj\n")];
      parts.push(...p);
      offset += p.reduce((n, x) => n + x.length, 0);
    });
    parts.push(
      ascii(
        "xref\n0 " +
          offsets.length +
          "\n0000000000 65535 f \n" +
          offsets
            .slice(1)
            .map((x) => String(x).padStart(10, "0") + " 00000 n \n")
            .join("") +
          "trailer\n<< /Size " +
          offsets.length +
          " /Root " +
          root +
          " 0 R >>\nstartxref\n" +
          offset +
          "\n%%EOF\n",
      ),
    );
    const bytes = concat(parts);
    if (bytes.length > MAX_PDF_BYTES)
      throw new Error(
        "Laporan melebihi batas PDF 24 MiB. Hubungi pengelola untuk arsip evidence terpisah.",
      );
    return bytes;
  }
}
export function buildReport(
  data: InspectionSnapshot,
  photos: Record<string, string>,
): Uint8Array {
  const { sheet, unit, records: results, items: cases } = data,
    head = HEADERS[sourceId(sheet.source_template)],
    custom = sheet.source_template.startsWith("qe-project:");
  if (!head && !custom)
    throw new Error("Format sumber laporan tidak tersedia.");
  const stats = summarize(cases, results, unit.project_id),
    status = inspectionStatus(stats);
  if (!stats.total || stats.pending || status !== data.status)
    throw new Error("Status snapshot laporan tidak konsisten.");
  if (
    !Number.isSafeInteger(data.revision) ||
    data.revision < 1 ||
    (data.revision > 1 && !data.amendment)
  )
    throw new Error("Revisi snapshot tidak valid.");
  const encodedSize = Object.values(photos).reduce((n, p) => n + p.length, 0);
  if (encodedSize > (MAX_PDF_BYTES * 4) / 3)
    throw new Error("Foto melebihi kapasitas laporan 24 MiB.");
  const pdf = new PDF(),
    logo = pdf.image(REPORT_LOGO),
    latest = latestByCase(results, unit.project_id);
  let p = pdf.page(),
    y = H - M;
  function line(x: number, yy: number, x2: number, y2: number) {
    p.commands.push(
      "0.68 0.70 0.75 RG 0.45 w " +
        x +
        " " +
        yy +
        " m " +
        x2 +
        " " +
        y2 +
        " l S",
    );
  }
  function rect(x: number, top: number, w: number, h: number, fill = false) {
    p.commands.push(
      (fill ? "0.94 0.95 0.98 rg " : "0.68 0.70 0.75 RG ") +
        x +
        " " +
        (top - h) +
        " " +
        w +
        " " +
        h +
        " re " +
        (fill ? "f" : "S"),
    );
  }
  function text(
    x: number,
    yy: number,
    s: string,
    size = 9,
    bold = false,
    color = "0.12 0.15 0.20",
  ) {
    p.commands.push(
      color +
        " rg BT /" +
        (bold ? "F2" : "F1") +
        " " +
        size +
        " Tf 1 0 0 1 " +
        x +
        " " +
        yy +
        " Tm (" +
        literal(s) +
        ") Tj ET",
    );
  }
  function image(
    im: { id: number; w: number; h: number },
    x: number,
    top: number,
    maxW: number,
    maxH: number,
  ) {
    const scale = Math.min(maxW / im.w, maxH / im.h),
      w = im.w * scale,
      h = im.h * scale;
    p.images.add(im.id);
    p.commands.push(
      "q " +
        w +
        " 0 0 " +
        h +
        " " +
        x +
        " " +
        (top - h) +
        " cm /Im" +
        im.id +
        " Do Q",
    );
    return h;
  }
  function footer() {
    if (custom) {
      text(
        M,
        27,
        "ENGTest 1.8.0 / " +
          REPORT_FORMAT +
          " | Rev. laporan " +
          data.revision +
          " | ID " +
          data.id,
        7,
      );
      wrap("Form No. " + sheet.document_no, 625, 7)
        .slice(0, 1)
        .forEach((l) => text(M, 19, l, 7));
    } else
      text(
        M,
        19,
        "Form No. " +
          FORM_NUMBER +
          " | ENGTest 1.8.0 / " +
          REPORT_FORMAT +
          " | Rev. laporan " +
          data.revision +
          " | ID " +
          data.id,
        7,
      );
  }
  function header(first: boolean) {
    y = H - M;
    image(logo, M, y, 130, 40);
    text(
      M + 145,
      y - 15,
      head?.kind || "INSPECTION REPORT",
      14,
      true,
      "0.18 0.18 0.50",
    );
    const documentLines = wrap(
      sheet.document_no +
        " | Rev. " +
        sheet.revision +
        " | Master " +
        masterRevision(sheet.source_template),
      RIGHT - 180 - (M + 145),
      9,
    );
    documentLines.forEach((l, j) => text(M + 145, y - 30 - j * 11, l, 9, true));
    y -= Math.max(45, 34 + documentLines.length * 11);
    line(M, y, RIGHT, y);
    y -= 14;
    const titleLines = wrap(sheet.title, RIGHT - M, 12);
    titleLines.forEach((l, j) => text(M, y - j * 14, l, 12, true));
    y -= titleLines.length * 14 + 1;
    const rows = [
      [
        "Project: " +
          (custom
            ? sheet.reference
            : QC_PROJECT + " (sumber " + head?.project + ")"),
        "Product No.: " + unit.product_no,
      ],
      [
        "Trainset: " + (unit.trainset || "-"),
        "Part No.: " + (sheet.part_no || "-"),
      ],
    ];
    for (const pair of rows) {
      let h = 0;
      pair.forEach((s, i) => {
        const ls = wrap(s, 375, 9);
        ls.forEach((l, j) => text(M + i * 395, y - j * 11, l));
        h = Math.max(h, ls.length * 11);
      });
      y -= h;
    }
    if (first) {
      if (head) {
        y -= 4;
        rect(M, y, 790, 13, true);
        text(
          M + 4,
          y - 10,
          "Identitas dokumen sumber (bukan persetujuan rekaman inspeksi ini)",
          8,
          true,
        );
        y -= 13;
        for (const [i, label] of [
          "Prepared By",
          "Verified By",
          "Approved By",
        ].entries()) {
          const x = M + i * 263,
            texts = [head.prepared, head.verified, head.approved];
          text(x + 4, y - 11, label + ": " + texts[i], 9, true);
          text(x + 4, y - 23, "Tanggal sumber: " + head.dates[i], 8);
        }
        y -= 28;
      }
      for (const s of [
        "Alat ukur / no. seri / kalibrasi: " + data.tools,
        "Kondisi sumber: " + (sheet.conditions || "-"),
        ...(data.amendment
          ? [
              "Amendemen: " + data.amendment.reason,
              "Report sebelumnya: " +
                data.amendment.previous_report_id +
                " | Dibuka: " +
                data.amendment.opened_at,
            ]
          : []),
        ...(REKA_TEMPLATES[sourceId(sheet.source_template)]?.notes || [])
          .map((n) => ({
            section: displaySection(n.section),
            text: reportNote(n.text),
          }))
          .filter((n) => n.text)
          .map((n) => "Catatan teknis (" + n.section + "): " + n.text),
      ]) {
        for (const l of wrap(s, 780, 8)) {
          if (y < BOTTOM + 25) {
            footer();
            p = pdf.page();
            header(false);
          }
          text(M, y - 9, l, 8);
          y -= 10;
        }
      }
      y -= 4;
    } else y -= 5;
  }
  function next() {
    footer();
    p = pdf.page();
    header(false);
  }
  const cols = [42, 155, 235, 73, 150, 135]; // total 790
  function tableHead() {
    if (y < 65) next();
    rect(M, y, 790, 20, true);
    let x = M;
    [
      "No.",
      "Test Item",
      "Standard",
      "Marking",
      "Hasil / Uji",
      "Ket. / lokasi",
    ].forEach((s, i) => {
      rect(x, y, cols[i], 20);
      wrap(s, cols[i] - 6, 8).forEach((l, j) =>
        text(x + 3, y - 9 - j * 9, l, 8, true),
      );
      x += cols[i];
    });
    y -= 20;
  }
  header(true);
  tableHead();
  function logicalRow(values: string[]) {
    const size = 8,
      sets = values.map((s, i) => wrap(s, cols[i] - 8, size));
    let cursor = 0,
      max = Math.max(...sets.map((a) => a.length));
    while (cursor < max) {
      let capacity = Math.floor((y - BOTTOM - 8) / 10);
      if (capacity < 1 || (cursor === 0 && max > capacity && max <= 39)) {
        next();
        tableHead();
        capacity = Math.floor((y - BOTTOM - 8) / 10);
      }
      const n = Math.min(capacity, max - cursor),
        h = n * 10 + 8;
      let x = M;
      sets.forEach((ls, i) => {
        rect(x, y, cols[i], h);
        const lines =
          i === 0 && cursor > 0
            ? wrap(
                values[0].split("\n")[0] + " (lanj.)",
                cols[i] - 8,
                size,
              ).slice(0, n)
            : ls.slice(cursor, cursor + n);
        lines.forEach((l, j) => text(x + 4, y - 11 - j * 10, l, size));
        x += cols[i];
      });
      y -= h;
      cursor += n;
      if (cursor < max) {
        next();
        tableHead();
      }
    }
  }
  for (const c of cases) {
    const attempts = results
        .filter((r) => r.case_id === c.id)
        .sort((a, b) => (a.attempt_no ?? 0) - (b.attempt_no ?? 0)),
      last = latest[c.id];
    const detail = attempts
      .map(
        (r) =>
          attemptLabel(r.attempt_no) +
          ": " +
          (r.status === "PASS" ? "OK" : "NOK") +
          " | " +
          r.actual +
          (r.observed ? " | " + r.observed : "") +
          "\n" +
          r.executed_at +
          " | " +
          (r.engineer_name || "-"),
      )
      .join("\n");
    const remarks = [
      c.location,
      displayInstruction(c.instruction),
      ...attempts.map(
        (r) =>
          attemptLabel(r.attempt_no) +
          (r.note ? ": " + r.note : "") +
          (r.status === "FAIL"
            ? " | NCR " + (r.ncr_ref || "belum tercatat")
            : "") +
          (r.has_photo ? " | Foto " + r.id : ""),
      ),
    ]
      .filter(Boolean)
      .join("\n");
    logicalRow([
      c.code,
      displaySection(c.section) +
        "\n" +
        displayItemText(c.name) +
        (c.source?.conditional ? "\n(Kondisional)" : ""),
      displayItemText(c.criteria),
      c.marking,
      (last
        ? "Terakhir: " + (last.status === "PASS" ? "OK" : "NOK")
        : c.source?.conditional
          ? "Kondisional / belum dicatat"
          : "PENDING") + (detail ? "\n" + detail : ""),
      remarks,
    ]);
  }
  // Sign-off is an independent record, never changes the test status.
  const sign = [data.checked, data.approved],
    labels = ["Checked By", "Approved By"];
  const signLines = sign.map((v) =>
    [
      "Nama: " + (v.name || "-"),
      "NIP: " + (v.nip || "-"),
      "Jabatan: " + (v.position || "-"),
      "Tanggal: " + (v.date || "-"),
    ].flatMap((s) => wrap(s, 383, 8)),
  );
  const boxHeight = Math.max(
    90,
    26 + Math.max(...signLines.map((v) => v.length)) * 10 + 32,
  );
  if (y < boxHeight + 75) next();
  y -= 12;
  text(
    M,
    y,
    "Inspection Status: " +
      status +
      " | OK " +
      stats.pass +
      " | NOK " +
      stats.fail +
      " | Pending " +
      stats.pending,
    11,
    true,
  );
  y -= 15;
  for (let i = 0; i < 2; i++) {
    const x = M + i * 395;
    rect(x, y, 395, boxHeight);
    text(x + 6, y - 13, labels[i], 10, true);
    signLines[i].forEach((l, j) => text(x + 6, y - 26 - j * 10, l, 8));
    text(x + 6, y - boxHeight + 20, "Paraf / tanda tangan:", 8);
    line(x + 6, y - boxHeight + 8, x + 389, y - boxHeight + 8);
  }
  y -= boxHeight + 10;
  text(
    M,
    y,
    "Waktu perangkat: " +
      data.created_at +
      " | Status hasil bukan persetujuan kelayakan produk.",
    8,
  );
  y -= 12;
  for (const r of results.filter((r) => r.has_photo)) {
    const encoded = photos[r.id];
    if (!encoded) throw new Error("Bukti foto hilang: " + r.id);
    next();
    const c = cases.find((c) => c.id === r.case_id);
    text(
      M,
      y,
      "Lampiran foto bukti - No. " +
        (c?.code || "-") +
        " / " +
        attemptLabel(r.attempt_no),
      11,
      true,
    );
    y -= 15;
    text(M, y, "ID hasil: " + r.id + " | " + r.executed_at, 8);
    y -= 10;
    const im = pdf.image(encoded);
    image(im, M, y, 790, y - BOTTOM);
  }
  footer();
  return pdf.finish();
}
