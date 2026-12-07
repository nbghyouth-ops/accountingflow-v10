-- R29 U-44(4): indeks ADITIF untuk Beranda/analitik, disusun dari
-- `EXPLAIN (ANALYZE, BUFFERS)` pada tenant 500.214 baris jurnal
-- (.checkpoints/R29-8/plan-9994-cashV2.txt dan plan-9994-profitV1.txt).
--
-- Temuan rencana:
--  * `posted` (CTE cash) = Index Only Scan journal_entries 100.101 baris / 52.384 blok
--    karena memindai SEMUA entri berstatus posted tanpa filter tanggal.
--  * laba memindai entri posted pada rentang tanggal: 33.375 baris / 17.443 blok.
--  * agregasi kas mengurutkan 400.081 baris hasil hash join (Sort 1.666 ms).
-- Indeks parsial `status = 'posted'` memperkecil pemindaian tanpa mengubah data; indeks
-- penutup per akun memungkinkan GROUP BY memakai urutan indeks (GroupAggregate) sehingga
-- tidak perlu mengurutkan seluruh baris.
--
-- Semua `IF NOT EXISTS`, tanpa mengubah kolom/data; aman untuk DB lama dan idempoten.

CREATE INDEX IF NOT EXISTS je_ws_posted_date
  ON journal_entries (workspace_id, entry_date)
  INCLUDE (id)
  WHERE status = 'posted';

CREATE INDEX IF NOT EXISTS jl_ws_account_entry
  ON journal_lines (workspace_id, account_id, entry_id)
  INCLUDE (debit, credit);

-- Faktur: daftar penjualan per rentang terbit kini index-only (total/status ikut indeks),
-- menghindari heap fetch pada 100 ribu faktur tenant berat.
CREATE INDEX IF NOT EXISTS inv_ws_issued_cover
  ON invoices (workspace_id, issued_at)
  INCLUDE (total, status);
