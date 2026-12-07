-- R27-3 (D-R27-7): indeks aditif untuk Beranda pada 200k baris jurnal.
-- Semua `IF NOT EXISTS`, tanpa mengubah data/kolom; aman untuk DB lama.
-- 1) Saldo kas/bank + laba: agregasi baris jurnal per akun tanpa heap fetch.
CREATE INDEX IF NOT EXISTS jl_ws_account_amt
  ON journal_lines (workspace_id, account_id)
  INCLUDE (entry_id, debit, credit);

-- 2) Laba: filter status+tanggal entri (index-only) sebelum menelusuri baris jurnal.
CREATE INDEX IF NOT EXISTS je_ws_status_date
  ON journal_entries (workspace_id, status, entry_date)
  INCLUDE (id);

-- 3) Piutang/hutang terbuka: hanya faktur/tagihan belum lunas yang dipindai.
CREATE INDEX IF NOT EXISTS inv_open_cover
  ON invoices (workspace_id)
  INCLUDE (total, paid, due_date)
  WHERE status IN ('unpaid', 'partial');

CREATE INDEX IF NOT EXISTS sb_open_cover
  ON supplier_bills (workspace_id)
  INCLUDE (total, paid)
  WHERE status IN ('unpaid', 'partial');
