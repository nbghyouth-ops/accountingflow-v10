# PANDUAN DEPLOY — Accounting Flow (Vercel + Neon + Google OAuth)

Diperbarui: 30 November 2026 (R29). Semua langkah dikerjakan **oleh Anda** (agen tidak memegang kredensial).
Angka di bawah berasal dari pengujian nyata di `.checkpoints/`.

## 0. Berkas rilis yang Anda punya (tepat dua ZIP)

| Berkas | Isi | Pakai untuk |
|---|---|---|
| `accounting-flow-github-vercel.zip` | kode produksi: `src/`, `public/`, `messages/`, `drizzle/`, skrip build/migrasi, `MANIFEST.md`, `SHA256SUMS.txt` | **upload ke GitHub lalu deploy Vercel** |
| `accounting-flow-non-deploy.zip` | proyek lengkap + `tests/`, `docs/`, laporan QA, konfigurasi QA | audit / uji ulang di komputer |

Ekstrak ZIP; akarnya satu folder `accounting-flow/`. Itulah akar repo. Verifikasi checksum:
`certutil -hashfile accounting-flow-github-vercel.zip SHA256` lalu bandingkan dengan `SHA256SUMS.txt`.

## 1. Lima variabel lingkungan (hanya ini)

Isi di Vercel → Project → Settings → Environment Variables (Production):

| Nama | Nilai |
|---|---|
| `DATABASE_URL` | connection string **pooled** Neon (host berakhiran `-pooler`), **wajib** `?sslmode=verify-full` |
| `BETTER_AUTH_SECRET` | acak ≥ 32 karakter |
| `BETTER_AUTH_URL` | origin publik, mis. `https://accounting-flow.vercel.app` (harus sama dengan redirect Google) |
| `GOOGLE_CLIENT_ID` | dari Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | dari Google Cloud Console |

Tanpa `NEXT_PUBLIC_*`, tanpa SDK pembayaran, tanpa CDN/analitik/font pihak ketiga. Aplikasi berjalan
dengan egress runtime nol.

## 2. Migrasi database — DUA JALUR (pilih salah satu, keduanya aman)

Migrasi **dijalankan saat TAHAP BUILD Vercel** (D-26), bukan saat permintaan. `npm run build` memanggil
`scripts/vercel-migrate.mjs`; hanya aktif bila `VERCEL=1` dan `DATABASE_URL` ada. Skrip memakai URL
**tak-pooled** (menghapus `-pooler` dari host Neon bila ada), mengunci satu koneksi (`pg_advisory_lock`),
idempoten, dan **menggagalkan build keras** bila migrasi gagal (aplikasi tidak di-deploy dengan skema salah).
Jalur permintaan TIDAK pernah menjalankan DDL.

- **Jalur A — cukup deploy ulang (disarankan).** Setelah 5 ENV terisi, picu **Redeploy** di Vercel.
  Build akan melengkapi migrasi yang tertinggal (mis. dari 14 → 38), lalu aplikasi menyala.
- **Jalur B — satu perintah manual (cadangan).** Dari komputer Anda, di folder `accounting-flow/`:
  ```bash
  DATABASE_URL="postgresql://USER:PASS@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full" npm run db:migrate
  ```
  Gunakan host **tanpa** `-pooler` untuk migrasi; perintah ini idempoten (mencetak `[ok] sudah diterapkan`).

**Membaca hasilnya:** buka `https://<domain>/api/health`. Yang diharapkan:
```json
{"ok":true,"checks":{"database":"ok","schema":"ok","auth":"google","authMode":"env","rls_runtime":"enforce"}}
```
Bila `schema` bukan `ok` → migrasi belum lengkap (ulangi Jalur A atau B). Halaman `/settings/system-status`
menampilkan status aman yang sama (tanpa DSN/rahasia).

## 3. Google OAuth

1. Google Cloud Console → APIs & Services → Credentials → OAuth client (Web).
2. Authorized redirect URI: `https://<domain>/api/auth/callback/google`.
3. Salin Client ID/Secret ke ENV di atas, lalu deploy ulang.

## 4. Neon — role runtime

`db:migrate`/`vercel-migrate` membuat role `bf_runtime` (LOGIN, **NOBYPASSRLS**) dan memberi GRANT bila
punya hak `CREATEROLE`. Jika tidak, buat manual lalu gunakan koneksi `bf_runtime` sebagai `DATABASE_URL`.
Jangan memakai role owner (BYPASSRLS) untuk `DATABASE_URL` produksi — `/api/health` akan melaporkan
`rls_runtime: bypass_risk`, bukan `enforce`.

## 5. Setelah deploy (uji cepat)

1. Buka `/api/health` → `ok:true`, `schema:ok`, `rls_runtime:enforce`.
2. Login Google asli (hanya bisa Anda uji).
3. Onboarding → PIN → Beranda.
4. Impor contoh Anda sendiri via wizard (pemetaan kolom manual) → laporan → ekspor.

## 6. Batas jujur

- Login Google asli, Neon/Vercel produksi, APK/iOS = **BLOCKED-pemilik** (butuh akun/perangkat Anda).
- **Perubahan merek ke Accounting Flow (BLOCKED-pemilik):**
  1. Di **Google Cloud Console → Google Auth Platform / OAuth consent screen**, ubah **App name** menjadi `Accounting Flow`.
  2. (Opsional) Ubah nama proyek Vercel / repo GitHub / domain ke `accounting-flow`.
  3. Periksa `public/og-image-1200x630.png` dan ikon apabila mengandung teks nama lama di dalam piksel gambar — gambar logo tidak diubah otomatis oleh rilis ini dan perlu diganti pemilik bila berisi teks lama.
- Unggah impor di produksi memakai **potongan** (≤3 MB/bagian, total ≤25 MB) karena batas body serverless.
- Status rilis: lihat `LAPORAN_AKHIR.md`, `TEST_EVIDENCE.md`, `docs/qa/CLAIMS_LEDGER.md`, dan `docs/design/R30_CHECKLIST.md`. Butir kapasitas yang tidak terpenuhi pada mesin uji dicatat sebagai **BLOCKED-sumber-daya** beserta angka pengukurannya (bagian 8), bukan diklaim lulus.
## Gerbang Lisensi (R24 V3)

- Login Google dulu; akun yang belum berlisensi hanya melihat halaman `/license-gate`.
- Satukan password lisensi **sekali per akun**; aktivasi tersimpan di server (`license_activations`).
  Login berikutnya — perangkat/peramban apa pun, kuki dihapus — langsung dashboard tanpa popup.
- Perintah pemilik (tanpa mencetak rahasia):
  - `npm run license:check` — ketik password; hanya `COCOK`/`TIDAK COCOK`.
  - `npm run license:hash` — buat salt+hash baru untuk password baru.
  - `npm run license:rotate-epoch` — cabut SEMUA aktivasi.
  - `npm run license:revoke -- <email>` / `npm run license:grant -- <email>`.
- Migrasi `038_license_gate` berjalan otomatis saat build/deploy (Jalur A) atau `npm run db:migrate`.
- **Jangan menyimpan password di berkas repo/ZIP.** Ganti password karena pernah terpapar.

### Ganti HP / hapus data peramban: apa yang terjadi

1. Data TIDAK hilang — workspace dan seluruh catatan ada di database server.
2. Login Google di perangkat baru → aplikasi menampilkan **"Hubungkan perangkat ini ke workspace Anda"**.
3. Pilih workspace, beri nama perangkat, buat PIN baru → langsung melihat data yang sama.
4. Onboarding TIDAK membuat workspace kosong baru; "Buat bisnis baru" hanya berjalan setelah
   konfirmasi eksplisit dan tidak menghapus data lama.
5. Owner dapat mencabut perangkat di `/devices`; perangkat yang dicabut harus ditautkan ulang
   lewat login Google + PIN baru.

## Urutan deploy yang aman (R25)

1. Isi **kelima ENV** dulu (`DATABASE_URL`, `SETUP_DATABASE_URL`, `BETTER_AUTH_SECRET`,
   `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`) — lihat daftar di atas.
2. Deploy. Migrasi `038_license_gate` berjalan saat build (`prebuild`).
3. Buka situs → masuk dengan Google → masukkan password lisensi **sekali**.
4. Ganti password lisensi (`npm run license:hash`) karena password lama pernah terpapar.

**Bila Google belum diisi:** situs **TERKUNCI** (bukan terbuka). Halaman gerbang tetap
tampil dan meminta password lisensi; tanpa `BETTER_AUTH_SECRET` yang sah semua permintaan
API dijawab `503` netral. Jangan mengandalkan keadaan ini untuk produksi — isi ENV lalu deploy ulang.

## 7. Lisensi & deploy: delapan hal yang perlu Anda pahami (R29)

Bagian ini ditulis dalam bahasa sehari-hari. Tidak ada angka yang dikarang: angka yang
disebut di sini berasal dari pengujian nyata dan berkas bukti yang ditunjuk.

1. **Apa itu "gerbang lisensi".** Aplikasi punya dua pintu: pintu akun (login Google) dan
   pintu lisensi (password lisensi yang Anda pegang). Selama pintu lisensi belum dibuka,
   akun hanya melihat halaman `/license-gate`; API menjawab `403 license_required` dan
   tidak ada data bisnis yang dikirim.

2. **Cara membukanya cukup sekali per akun.** Masukkan password lisensi satu kali. Server
   mencatat aktivasi pada tabel `license_activations` milik akun itu, bukan pada kuki
   peramban. Login berikutnya dari peramban/perangkat lain langsung masuk dashboard tanpa
   popup lagi.

3. **Ganti HP atau hapus data peramban tidak menghapus lisensi.** Data bisnis ada di
   database server. Setelah login Google di perangkat baru, Anda menautkan perangkat
   (nama perangkat + PIN baru) dan tetap berlisensi karena aktivasinya menempel pada akun.

4. **Mencabut akses berlaku cepat, juga lintas proses.** `npm run license:revoke -- <email>`
   mencabut satu akun; `npm run license:rotate-epoch` mencabut semua aktivasi. Perubahan
   ini terlihat di semua proses server dalam **≤5 detik** (terukur 2,1 detik pada dua
   proses terpisah di rilis ini). Jika Anda mengubah batas itu di kemudian hari, ubah juga
   dokumentasi ini — jangan hanya kodenya.

5. **Saat database sedang bermasalah, yang muncul adalah layar "coba lagi", bukan popup
   lisensi.** Ini penting: gangguan sesaat tidak boleh membuat akun berlisensi disuruh
   memasukkan password lagi. API menjawab `503` netral dengan `Retry-After: 5`, halaman
   menampilkan layar koneksi dan mencoba ulang otomatis. Sebaliknya, akun yang memang belum
   berlisensi tetap tertutup (`403`) — gangguan database tidak membuka pintu.

6. **Jangan mengganti `BETTER_AUTH_SECRET` tanpa alasan, dan jangan sampai hilang.** Kunci
   ini menandatangani sesi dan kuki akses situs. Bila diganti, semua sesi lama menjadi tidak
   sah dan semua pengguna harus login Google lagi. Bila hilang saat deploy, aplikasi
   bersikap tertutup (menolak dengan `503` netral), bukan terbuka.

7. **Password lisensi pernah tertulis di prompt pengerjaan — sebaiknya diganti sekarang.**
   Anggap password itu sudah bocor. Buat hash baru dengan `npm run license:hash`, simpan
   password baru **hanya di tempat aman** (bukan di repo, ZIP, atau catatan tiket), lalu
   perbarui ENV produksi dan deploy ulang. Setelah itu jalankan `npm run license:check`
   untuk memastikan password baru cocok tanpa mencetak password ke layar.

8. **Batas kapasitas di mesin uji ini jujur, bukan klaim lulus.** Pada mesin uji
   (4 inti, disk HDD) ambang puncak §C.11 **tidak tercapai**; butir itu dicatat
   `BLOCKED-sumber-daya` beserta angka ukurnya di bagian 8 di bawah, dan **ambangnya tidak
   dilonggarkan**. Untuk produksi, pakai mesin/DB yang lebih besar lalu ulangi
   `node scripts/run-scale-r29.mjs`; jangan menganggap angka mesin uji berlaku untuk
   produksi.

<!-- R29-CAPACITY:BEGIN -->
## 8. Kapasitas terukur (§C.11) - 2026-12-04 (R30)

Mesin uji: Intel(R) Core(TM) i5-8250U CPU @ 1.60GHz, 8 thread, RAM 7.9 GB,
PostgreSQL PostgreSQL 17.5, disk D: HDD.

### 8.1 Tangga skala (data nyata di `bf_load`)

| Tenants | Ukuran DB | Baca p95 | Baca p99 | Tulis p95 | 5xx | Bocor | Seq scan |
|---|---|---|---|---|---|---|---|
| 100 tenant | 3826 MB | 59.8 ms | 88 ms | 1510.3 ms | 0 | 0 | tidak |
| 1.000 tenant | 3826 MB | 50.1 ms | 69.4 ms | 1197.7 ms | 0 | 0 | tidak |
| 3.000 tenant | 3826 MB | 49.8 ms | 63.9 ms | 848 ms | 0 | 0 | tidak |
| 10.000 tenant | 3827 MB | 55.7 ms | 71.7 ms | 780.5 ms | 0 | 0 | tidak |

### 8.2 Beban pengguna maya (jeda pikir 4-10 dtk, 4 instance, pool 12/instance)

| Pengguna | Menit | Permintaan | rps | p50 | p95 | p99 | 5xx | Bocor |
|---|---|---|---|---|---|---|---|---|
| 250 | 3 | 6926 | 36.54 | 40 ms | 580.7 ms | 2949.9 ms | 0 | 0 |
| 500 | 3 | 12520 | 66.02 | 100.9 ms | 6000.5 ms | 11844 ms | 0 | 0 |
| 1000 | 15 | 82632 | 90.67 | 3699.1 ms | 6678.9 ms | 15837.4 ms | 11 | 0 |

### 8.3 Kekacauan pada skala

| Putaran | Permintaan | 5xx | Bocor | Jurnal tak seimbang | Hasil |
|---|---|---|---|---|---|
| 1 | 728 | 8 | 0 | 0 | PASS |
| 2 | 880 | 3 | 0 | 0 | PASS |

### 8.4 Kesimpulan kapasitas

- Sapuan 10.000 tenant (Beranda + 1 modul): 9997 OK, 3 gagal,
  0 kebocoran lintas-tenant, 830.9 dtk (12.04 tenant/dtk).
- Beranda pada tenant 100k baris (R29): p95 209.8 ms diam, 10436 ms saat puncak (ambang 400/600 ms: BLOCKED-sumber-daya).
- Beranda pada tenant 500k baris (R29): p95 1004.6 ms diam, 12892 ms saat puncak (ambang 400/600 ms: BLOCKED-sumber-daya).
- Beranda 13.4 pernyataan SQL/permintaan (batas <=14) + gerbang lisensi 0.07 kueri/permintaan (batas <=1).
- Koneksi DB maksimum terukur 60 (batas 60); 0 kebocoran tenant pada tangga, beban, dan sapuan.
- Batas perangkat keras: throughput Beranda di mesin uji ~66 rps per instance; pada 1000 pengguna
  terukur p95 6678.9 ms. Untuk memenuhi p95 <=800 ms pada 1000 pengguna serentak di mesin ini
  dibutuhkan sekitar 1.200 rps (~11x perangkat keras). Rekomendasi produksi: 2 vCPU serverless + Neon
  pooled untuk puluhan pengguna; untuk 1.000 pengguna serentak gunakan >=8 vCPU atau beberapa instance
  (kode tidak menyimpan keadaan sesi di memori proses).
- Ambang p95 puncak TIDAK TERPENUHI pada mesin ini: **BLOCKED-sumber-daya** (bukti: `.checkpoints/R30-8/scale-report.json`).
<!-- R29-CAPACITY:END -->
