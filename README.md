# ENGTest

**Aplikasi Mobile Engineering Test & Commissioning**
Versi: **1.0.0** | React Native, Expo Router, TypeScript

ENGTest membantu personel **Quality Control (QC)** mencatat hasil pengujian
subsistem kereta api dan menerbitkan laporan PDF. **Quality Engineer (QE)**
menyusun project, trainset, unit/lambung, subsystem, test item, dan acceptance criteria secara manual.

## Fitur

1. Akun Firebase Authentication dengan peran QE/QC dan rute terproteksi.
2. Project QE: draf, pengelolaan checklist, dan publikasi master ke Firestore.
3. Inspeksi QC: registrasi unit, checklist OK/NOK, catatan, foto, dan retest.
4. History dan catatan tindak lanjut: FlatList, dynamic route, serta Firestore CRUD per UID.
5. Inspection Report: finalisasi, amendemen, pratinjau dan Share PDF pada Android/iOS.

QC yang belum menerima project terbit dari QE melihat katalog kosong. Hasil
inspeksi unit yang sudah terdaftar tetap tersedia pada SQLite secara offline.

## Persyaratan

- Node.js dan npm, perangkat dengan Expo Go yang kompatibel dengan Expo SDK 58.
- Proyek Firebase dengan Authentication **Email/Password** dan Firestore.
- Dua akun uji dengan dokumen `roles/{uid}` berisi `role: "QE"` atau `role: "QC"`.

## Instalasi

```bash
cp .env.example .env.local
npm install
npx tsc --noEmit
npx expo start
```

Di Windows CMD gunakan `copy .env.example .env.local`. Isi file `.env.local`
menggunakan konfigurasi Firebase Web App milik Anda.

Aktifkan Email/Password pada Firebase Authentication dan buat Cloud Firestore
`(default)`. Terapkan isi `firestore.rules` melalui Firebase Console.

Akun uji :

qe.coba@ptrekaindo.co.id

qc.coba@ptrekaindo.co.id

## Alur penggunaan

**QE:** Daftar/login -> tetapkan peran di Console -> Master -> Tambah Project ->
Tetapkan trainset dan unit/lambung -> Tambah Subsystem/Test Item -> Simpan Draf -> Publikasikan.

**QC:** Daftar/login -> Project -> Muat project terbit -> Pilih Trainset ->
Pilih Unit/Lambung -> Subsystem -> Checklist -> History/Retest -> Report -> Preview dan Share PDF.

## Referensi struktur

| Lokasi              | Fungsi                                     |
| ------------------- | ------------------------------------------ |
| `src/app/`        | Halaman, Expo Router, protected routes     |
| `src/components/` | Komponen UI bersama                        |
| `src/core/`       | Validasi, aturan inspeksi, dan laporan PDF |
| `src/data/`       | Repository SQLite dan Firestore            |
| `src/firebase/`   | Inisialisasi Firebase dan kontrol peran    |
| `src/store/`      | Redux Toolkit                              |
| `assets/`         | Logo dan ikon yang dipakai antarmuka       |

## Developer

Akbar Januar Prioatmojo
PT Rekaindo Global Jasa (REKA), (c) 2026.
"# engtest-mobile"
"# engtest-mobile"
"# engtest-mobile"
"# engtest-mobile" 
