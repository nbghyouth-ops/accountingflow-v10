# Panduan Deploy & Pemakaian Multi-Client — Accounting Flow (Google Sheets + Apps Script)

## Ringkasan Arsitektur
- **Frontend**: Next.js Static Export (`out/`), deploy manual ke **Vercel** atau **Netlify** tanpa perlu database server, tanpa Neon/Postgres, dan tanpa Google OAuth / password login.
- **Database per Client**:
  1. **Perangkat Client (IndexedDB)**: Seluruh data transaksi, jurnal, produk, faktur, klien, HR, dan keuangan pribadi tersimpan lokal di masing-masing perangkat client secara instan.
  2. **Google Sheets + Apps Script Pribadi**: Setiap client menyalin template Google Spreadsheet + `gas/Code.gs` ke akun Google miliknya sendiri dan men-deploy Web App URL. Data tersinkron otomatis dua arah!

---

## Bagian 1: Menyiapkan Template Google Sheets (Sekali Saja oleh Pemilik)
1. Buka [Google Sheets](https://sheets.google.com) dan buat 1 Spreadsheet baru bernama **Accounting Flow — Master Template**.
2. Klik **Extensions → Apps Script**.
3. Hapus kode bawaan, lalu tempel seluruh isi file `gas/Code.gs`.
4. (Opsional) Aktifkan `appsscript.json` di Project Settings → *Show "appsscript.json" manifest file in editor*, lalu tempel isi `gas/appsscript.json`.
5. Simpan, lalu kembali ke Spreadsheet dan muat ulang halaman. Akan muncul menu **Accounting Flow → Inisialisasi / Periksa Semua Sheet**. Jalankan sekali agar seluruh tab database terbentuk rapi.
6. Klik **Share → Anyone with the link (Viewer)**, lalu bagikan link dengan akhiran `/copy`:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/copy`
   *(Opsional)* Set environment variable `NEXT_PUBLIC_TEMPLATE_SHEET_URL` di Vercel/Netlify dengan URL `/copy` tersebut agar tombol **Google Spreadsheet Template** di dalam aplikasi langsung mengarah ke salinan milik Anda.

---

## Bagian 2: Deploy Manual ke Vercel atau Netlify
### Opsi A — Vercel (Manual CLI atau GitHub Import)
1. Buka folder proyek `accounting-flow`.
2. Jalankan `npm install && npm run build` (atau impor langsung ke Vercel — `vercel.json` sudah otomatis mengatur `outputDirectory: "out"` dan rewrites).
3. Jika deploy via CLI:
   ```bash
   npm install -g vercel
   vercel --prod
   ```

### Opsi B — Netlify (Manual Drag & Drop atau Git)
1. Jalankan `npm install && npm run build` di komputer Anda.
2. Buka [Netlify Drop](https://app.netlify.com/drop) dan seret folder `out/` hasil build (file `_redirects` sudah otomatis ikut di dalam `out/`).
3. Atau hubungkan ke GitHub/GitLab — `netlify.toml` sudah otomatis mengatur `command = "npm run build"` dan `publish = "out"`.

---

## Bagian 3: Cara Pakai untuk Setiap Client (Praktis 1 Menit)
1. Client membuka URL aplikasi Anda (tanpa login Google, tanpa password).
2. Client mengisi **Onboarding** (Nama Bisnis, Kas Awal, Kategori, PIN opsional).
3. Untuk menyambungkan ke Google Sheets pribadi miliknya:
   - Klik link **Google Spreadsheet Template** → **Make a copy** ke Google Drive masing-masing.
   - Di salinan Spreadsheet tersebut, buka **Extensions → Apps Script → Deploy → New deployment → Web app**.
   - Pilih **Execute as: Me** dan **Who has access: Anyone**, lalu klik **Deploy** dan salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).
   - Tempel URL tersebut di **Pengaturan → Sinkronisasi Google Sheets** (atau saat Onboarding) lalu klik **Hubungkan Google Sheets** & **Kirim Semua ke Sheets**.
4. Selesai! Banyak client bisa memakai aplikasi secara bersamaan dengan spreadsheet dan perangkat masing-masing tanpa saling bercampur.
