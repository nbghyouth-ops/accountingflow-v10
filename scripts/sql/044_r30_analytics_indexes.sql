-- R30 / WP-H — indeks penutup untuk kueri analitik terberat.
--
-- Bukti sebelum: `.checkpoints/R30-3/plan-top10-before2.txt` pada DB skala
-- `bf_load` (1.276.310 journal_entries, 1.000.000 invoices, 300.000 products;
-- EXPLAIN ANALYZE setelah ANALYZE). Kueri laporan keuangan menghabiskan
-- 800.000–2.400.000 buffer karena setiap baris jurnal mengambil heap
-- `journal_lines` lalu heap `coa_accounts` hanya untuk membaca tipe akun.
--
-- Indeks di bawah membuat kedua join itu index-only. Tidak ada kolom/tabel
-- yang diubah; migrasi idempoten dan bisa dibalik:
--   DROP INDEX IF EXISTS jl_entry_cover;
--   DROP INDEX IF EXISTS coa_id_cover;
--   DROP INDEX IF EXISTS sm_ws_biz_created;
--   DROP INDEX IF EXISTS inv_ws_open_cover;

-- 1. entry_id → (account_id, debit, credit) tanpa heap fetch.
CREATE INDEX IF NOT EXISTS jl_entry_cover
  ON journal_lines (entry_id)
  INCLUDE (workspace_id, account_id, debit, credit);

-- 2. Klasifikasi akun (type/subtype) tanpa heap fetch pada join id = account_id.
CREATE INDEX IF NOT EXISTS coa_id_cover
  ON coa_accounts (id)
  INCLUDE (business_id, type, subtype, code, name);

-- 3. Heat pergerakan stok 8 minggu: rentang created_at per tenant.
CREATE INDEX IF NOT EXISTS sm_ws_biz_created
  ON stock_movements (workspace_id, business_id, created_at)
  INCLUDE (quantity);

-- 4. Piutang/utang terbuka: status 'open' ikut tercakup (indeks lama hanya
--    unpaid/partial) dan due_date ikut agar aging tidak membaca heap.
CREATE INDEX IF NOT EXISTS inv_ws_open_cover
  ON invoices (workspace_id, business_id, due_date)
  INCLUDE (total, paid)
  WHERE status IN ('unpaid', 'partial', 'open');

ANALYZE journal_lines;
ANALYZE coa_accounts;
ANALYZE stock_movements;
ANALYZE invoices;
