// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function decode64(s: string): Uint8Array {
  if (s.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(s))
    throw new Error("Base64 tidak valid.");
  const n =
      (s.length / 4) * 3 - (s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0),
    a = new Uint8Array(n);
  for (let i = 0, j = 0; i < s.length; i += 4) {
    const v =
      (ABC.indexOf(s[i]) << 18) |
      (ABC.indexOf(s[i + 1]) << 12) |
      ((ABC.indexOf(s[i + 2]) & 63) << 6) |
      (ABC.indexOf(s[i + 3]) & 63);
    a[j++] = v >> 16;
    if (j < n) a[j++] = v >> 8;
    if (j < n) a[j++] = v;
  }
  return a;
}
export function encode64(a: Uint8Array): string {
  const chunks: string[] = [];
  let s = "";
  for (let i = 0; i < a.length; i += 3) {
    const n = (a[i] << 16) | ((a[i + 1] || 0) << 8) | (a[i + 2] || 0);
    s +=
      ABC[n >> 18] +
      ABC[(n >> 12) & 63] +
      (i + 1 < a.length ? ABC[(n >> 6) & 63] : "=") +
      (i + 2 < a.length ? ABC[n & 63] : "=");
    if (s.length >= 16384) {
      chunks.push(s);
      s = "";
    }
  }
  return chunks.join("") + s;
}
export function ascii(s: string) {
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
export function concat(parts: Uint8Array[]) {
  const a = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    a.set(p, i);
    i += p.length;
  }
  return a;
}
export function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
