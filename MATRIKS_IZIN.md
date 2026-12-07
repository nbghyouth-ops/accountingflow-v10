# MATRIKS IZIN — Accounting Flow (implementasi `can(role, perm)`)

Diperbarui: 30 November 2026 (putaran R29; isi izin tidak berubah sejak R27).
Sumber aturan: prompt §7.3 + Master PRD v5.0 (lima peran, tanpa "admin").
Bukti otomatis: `tests/unit/permissions-matrix.test.ts` dan smoke kontrak izin 5 peran.

**Catatan R30 (4 Desember 2026).** Isi izin tidak berubah; R30 menambah rute
`/v6/analytics/dashboard`, `/v6/analytics/batch`, dan `PATCH /v6/me/preferences`.
Konsistensi rute x izin diperiksa ulang oleh `tests/unit/permission-route-matrix.test.ts`
dan `tests/unit/permissions-matrix.test.ts` pada R30 (`.checkpoints/R30-unit.log`
303/303), serta `R30-smoke-security.log` 44/0. Peran non-admin tetap 403 pada rute
tulis Pengaturan (dinilai di `tests/integration/wp-f-businesses.test.ts` 7/7).

## Prinsip

1. Hanya lima peran: `owner, manager, cashier, staff, viewer`. Peran tak dikenal **ditolak** (gagal tertutup).
2. `owner` selalu `true` untuk semua modul/aksi.
3. "Sesuai penugasan" / "izin eksplisit" = **ditolak secara default** untuk non-owner.
4. Viewer = baca modul non-sensitif saja. Tidak ada akses HR/payroll, keuangan, pengaturan,
   perangkat, audit, anggota, ekspor, personal.
5. Personal Finance hanya owner (RLS dua lapis di lapisan data, bukan hanya UI).

## Permukaan publik & prinsipal ganda (R27)

Dua keputusan R27 yang menyentuh izin; keduanya diuji `smoke-api` 188 PASS dan
`smoke:security` 44 PASS (`.checkpoints/R29-smoke.log`, `.checkpoints/R29-smoke-security.log`).

**D-R27-2 — halaman publik (mode Google aktif).** Hanya permukaan berikut boleh dibuka
TANPA sesi; semuanya read-only dan tidak memuat data tenant:

| Path | Status | Catatan |
|---|---|---|
| `/sign-in` | publik (200) | permukaan masuk |
| `/legal/terms`, `/legal/privacy` | publik (200), kedua mode | dokumen statis; bahasa dari `Accept-Language` (bawaan `id`) |
| `/license-gate`, `/api/health`, `/api/verify-password`, aset statis | publik | gerbang lisensi mode perangkat |
| `/legal` (dokumen + riwayat persetujuan + permintaan pemilik data) | **terlindungi** | 307 → `/sign-in`; BF-156 |
| seluruh halaman lain, semua `/api/*` | terlindungi | API menjawab 401 `auth_required`; halaman dijawab 307 |

Tidak ada izin modul yang berubah: halaman legal statis tidak memanggil API dan tidak
menambah peran.

**D-R27-1 — prinsipal ganda untuk `/device/pair`.** `POST /api/v1/device/pair` boleh
dipanggil tanpa sesi Google (pembatas laju DB per IP 8/10 menit + kode sekali-pakai +
kadaluarsa). Guard menerima dua prinsipal setara: (a) pengguna berlisensi, atau
(b) perangkat bergrant aktif di workspace yang punya ≥1 anggota `owner` berlisensi
(dicek di DB, cache ≤5 detik, gagal-tertutup). **Delegasi tidak menaikkan tingkat**: aksi
tingkat akun (mis. undang anggota, kelola perangkat, lisensi) tetap menuntut sesi Google →
403 `auth_required` walaupun perangkat valid.

| Aksi | sesi Google berlisensi | perangkat bergrant |
|---|---|---|
| Baca tulis sesuai peran di workspace bergrant | ya | ya (peran perangkat) |
| `/workspace/invitations`, `/devices/pairing`, kelola lisensi | ya | **tidak** (403 `auth_required`) |
| Setelah lisensi owner dicabut (`epoch = 0`) | 401 ≤5 dtk | 401 ≤5 dtk (cache kedaluwarsa) |

## Matriks modul

| Modul | owner | manager | cashier | staff | viewer |
|---|---|---|---|---|---|
| finance | read/write/create/approve/manage | read/write/create | — | — | — |
| sales | semua | read/write/create | read/write/create | — | read |
| inventory | semua | read/write/create | read | read | read |
| purchasing | semua | read/write/create/approve | — | — | read |
| crm | semua | read/write/create | read | read | read |
| hr | semua | — | — | — | — |
| tasks | semua | read/write/create | read | read/write/create | read |
| booking | semua | read/write/create | read/write/create | read/write/create | read |
| ops | semua | read/write/create | read | read/write/create | read |
| marketing | semua | read/write/create | — | — | read |
| projects | semua | read/write/create | — | — | read |
| assets | semua | read/write/create | — | — | read |
| reports | semua | read/write/create | — | — | read |
| export | semua | read + create (owner & manager); HR/payroll/PII & Personal hanya owner | — | — | — |
| settings | semua | read/write/create | — | — | — |
| devices | semua | read | — | — | — |
| audit | semua | — | — | — | — |
| members | semua | — | — | — | — |
| marketplace | semua | — | read | — | — |
| personal | semua | — | — | — | — |
| bridge | semua | — | — | — | — |
| forecast | semua | read | — | — | — |
| bi | semua | read | — | — | read |
| storefront | semua | read | read | — | — |
| rfq | semua | read/write/create | read | — | — |
| learning | semua | read | read | read | read |
| import | semua | read/write (D-27: pratinjau + commit) | — | — | — |

## Perubahan dari R2 (yang tadinya terlalu longgar)

| Sel | R2 | R3 | Alasan |
|---|---|---|---|
| `manager:hr:read/write` | ya | tidak | HR/payroll hanya owner / manajer HR berwenang (default aman) |
| `manager:finance:approve` | ya | tidak | Approve & tutup periode = izin eksplisit |
| `manager:export:create` | ya (REG-02) | tidak | Laporan operasional/penjualan/stok/keuangan; ekspor HR/payroll/PII & Personal tetap tertutup (`hr:read`/`personal:read` = false) |
| `manager:audit:read`, `members:*` | sebagian | tidak | Bukan kewenangan operasional manager |
| `cashier:export:create`, `crm:write` | ya | tidak | Kasir mencatat penjualan; CRM baca saja |
| `staff:booking/sales:write` | booking ya, sales tidak | sama (booking write dipertahankan) | Staf menangani jadwal |
| `viewer:finance/hr/reports` | finance & hr ya | finance & hr tidak; reports ya | Viewer tidak membaca HR/payroll/keuangan |

## Konsekuensi UI

- Item navigasi dengan izin yang tidak dimiliki **tidak tampil** (`visible()` di `shell.tsx`).
- Route server mengembalikan `403 forbidden` untuk sel yang ditolak — diuji smoke:
  kasir → `/finance/transactions` 403, kasir → `/devices/pairing` 403.
- Data owner (Personal) tetap dijaga RLS dua lapis di database; UI saja tidak cukup.

## Yang sudah & belum diuji

- **Sudah diuji (R29):** Matriks izin rute penuh (`permission-route-matrix` pada fuzz API 276 rute × 5 peran + `smoke` 188 PASS + `smoke:security` 44 PASS + `r27-ui-axes` 5 peran). Status: **PASS** (`.checkpoints/R29-fuzz.log`, `.checkpoints/R29-smoke.log`, `.checkpoints/R29-smoke-security.log`).
- **Catatan tetap:** Pengujian login Google OAuth asli dan aktivasi lisensi produksi merupakan `BLOCKED-pemilik`.
