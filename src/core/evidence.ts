// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
export const MAX_PHOTO_BYTES = 2048 * 2048;
export function validatePhoto(base64: string): void {
  // Limit the encoded row size for Android SQLite; the picker returns JPEG data.
  if (base64.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4)
    throw new Error(
      "Foto terlalu besar. Pilih foto yang lebih kecil (maks. 1 MiB).",
    );
  if (
    !base64.startsWith("/9j/") ||
    base64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)
  ) {
    throw new Error("Foto JPEG tidak valid.");
  }
  const bytes =
    (base64.length / 4) * 3 -
    (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
  if (bytes > MAX_PHOTO_BYTES)
    throw new Error(
      "Foto terlalu besar. Pilih foto yang lebih kecil (maks. 1 MiB).",
    );
}
export const photoUri = (base64: string) => "data:image/jpeg;base64," + base64;
