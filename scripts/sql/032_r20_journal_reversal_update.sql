-- 032_r20_journal_reversal_update.sql — R20-P2 · D-34
-- Regresi yang ditemukan dari eksekusi (bukan dugaan):
--   POST /finance/transactions/:id/reverse → 42501 "permission denied for table journal_entries"
--   (.checkpoints/R20-P2/24-smoke-trace3.log + log server BF_DEBUG_DB=1).
-- Penyebab: daftar `append_only` di 030 mencabut UPDATE pada `journal_entries`, padahal skema ini
-- menyimpan tautan pembalikan DI TABEL ITU (`status`, `reversed_by_id`). Pembalikan jurnal adalah
-- operasi sah yang wajib berhasil.
--
-- Keputusan D-34: `journal_entries` mengizinkan UPDATE (untuk status/reversed_by_id); DELETE tetap
-- dicabut sehingga jurnal tidak dapat dihapus. `journal_lines`, `audit_events`, `stock_movements`,
-- dan `bridge_postings` tetap murni append-only (SELECT/INSERT saja).
DO $$
BEGIN
  IF to_regclass('public.journal_entries') IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON journal_entries TO bf_app';
    EXECUTE 'REVOKE DELETE ON journal_entries FROM bf_app';
  END IF;
  IF to_regclass('public.journal_entries') IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_runtime') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON journal_entries TO bf_runtime';
    EXECUTE 'REVOKE DELETE ON journal_entries FROM bf_runtime';
  END IF;
END $$;
