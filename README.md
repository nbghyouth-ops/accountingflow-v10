# Accounting Flow — by nbghstudio

Aplikasi pencatatan bisnis (**record-only**): Accounting Flow hanya **mencatat** kejadian yang terjadi
di luar aplikasi. Tidak ada pembayaran, transfer, pencairan, atau refund yang dieksekusi di sini.

Stack: Next.js 16 (App Router) · TypeScript strict · Drizzle ORM · Zod · PostgreSQL (Neon) · REST `/api/v1`.

## Mulai cepat (lokal)

```bash
npm ci
cp .env.example .env          # isi DATABASE_URL
npm run db:migrate            # idempoten; jumlah migrasi tercetak saat dijalankan
npm run db:check              # ringkasan tabel + cakupan RLS
npm run dev
```

## Gerbang wajib

```bash
npm run verify        # typecheck + lint + unit + build + audit
npm run db:migrate    # butuh DATABASE_URL
npm run db:check
npm run test:integration   # butuh DATABASE_URL + hak CREATEDB
npm start             # produksi
```

Angka hasil uji terakhir **tidak ditulis di README** (agar tidak pernah menyimpang dari bukti).
Sumber tunggal: `LAPORAN_AKHIR.md` dan `TEST_EVIDENCE.md`, yang dibangkitkan
`node scripts/gen-report.mjs` dari berkas bukti di `.checkpoints/`.

Yang **belum** diuji karena membutuhkan akses pemilik: login Google asli di produksi,
Neon/Vercel produksi, perangkat Android fisik, dan beban puncak pada perangkat keras
pemilik (lihat bagian kapasitas di `PANDUAN_DEPLOY_PEMILIK.md`).

## Deploy

Ikuti `PANDUAN_DEPLOY_PEMILIK.md`. Lima ENV: `DATABASE_URL`, `BETTER_AUTH_SECRET`,
`BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

## Catatan struktur

- `functions/` hanya dipakai tes unit/typecheck, bukan runtime Vercel.
- `tests/chaos/chaos.mjs` membutuhkan database kosong (jalur bootstrap perangkat).
- Pengenal teknis `bf_*` (cookie, peran, ENV `BF_*`), migrasi `013_v6_business_flow`, dan nama
  folder kerja sengaja **tidak** diubah oleh penggantian nama merek (D-R29-1/D-R29-2).
