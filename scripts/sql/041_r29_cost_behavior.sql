-- R29-6 (§C.12): kolom cost_behavior pada finance_categories untuk kalkulasi Break-Even nyata.
ALTER TABLE finance_categories
  ADD COLUMN IF NOT EXISTS cost_behavior text NOT NULL DEFAULT 'variable';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_categories_cost_behavior_chk'
  ) THEN
    ALTER TABLE finance_categories
      ADD CONSTRAINT finance_categories_cost_behavior_chk CHECK (cost_behavior IN ('fixed', 'variable'));
  END IF;
END $$;

-- R29-8 (§C.11): indeks aditif untuk analitik penjualan/jurnal pada skala 10.000 tenant.
CREATE INDEX IF NOT EXISTS idx_invoices_biz_date_status ON invoices (business_id, issued_at, status);
CREATE INDEX IF NOT EXISTS idx_journal_entries_biz_date ON journal_entries (business_id, entry_date DESC);
