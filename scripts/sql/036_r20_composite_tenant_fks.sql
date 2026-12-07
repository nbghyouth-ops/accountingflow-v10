-- 036_r20_composite_tenant_fks.sql — R20 · F-07
-- Temuan: 127 FOREIGN KEY dari tabel bertenant ke tabel bertenant TIDAK menyertakan `workspace_id`,
-- sehingga basis data sendiri tidak mencegah referensi lintas tenant (mis. `journal_lines.account_id`
-- menunjuk akun milik workspace lain). RLS menyembunyikan baris, tetapi integritas rujukan tetap bocor.
--
-- Perbaikan: setiap FK seperti itu diganti versi KOMPOSIT `(workspace_id, <kolom>)` →
-- `(workspace_id, <kolom>)`, dengan UNIQUE (workspace_id, id) pada tabel induk. Aksi ON DELETE /
-- ON UPDATE dipertahankan persis. Seluruhnya dalam satu transaksi: bila ada baris yang melanggar,
-- migrasi gagal dan tidak ada perubahan setengah jadi.
DO $$
DECLARE
  r record;
  child_cols text;
  parent_cols text;
  act text;
BEGIN
  FOR r IN
    SELECT k.conname AS conname,
           ch.relname AS child,
           pa.relname AS parent,
           (SELECT array_agg(at.attname ORDER BY u.ord)
              FROM unnest(k.conkey) WITH ORDINALITY u(attnum, ord)
              JOIN pg_attribute at ON at.attrelid = k.conrelid AND at.attnum = u.attnum) AS ccols,
           (SELECT array_agg(at.attname ORDER BY u.ord)
              FROM unnest(k.confkey) WITH ORDINALITY u(attnum, ord)
              JOIN pg_attribute at ON at.attrelid = k.confrelid AND at.attnum = u.attnum) AS pcols,
           k.confdeltype AS deltype,
           k.confupdtype AS updtype
    FROM pg_constraint k
    JOIN pg_class ch ON ch.oid = k.conrelid
    JOIN pg_class pa ON pa.oid = k.confrelid
    WHERE k.contype = 'f'
      AND k.connamespace = 'public'::regnamespace
      AND EXISTS (SELECT 1 FROM information_schema.columns c
                   WHERE c.table_schema = 'public' AND c.table_name = ch.relname AND c.column_name = 'workspace_id')
      AND EXISTS (SELECT 1 FROM information_schema.columns c
                   WHERE c.table_schema = 'public' AND c.table_name = pa.relname AND c.column_name = 'workspace_id')
      AND NOT EXISTS (SELECT 1 FROM unnest(k.conkey) a
                        JOIN pg_attribute at ON at.attrelid = k.conrelid AND at.attnum = a
                        WHERE at.attname = 'workspace_id')
    ORDER BY ch.relname, k.conname
  LOOP
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON %I (workspace_id, id)',
                   r.parent || '_workspace_id_id_uniq', r.parent);

    child_cols := 'workspace_id, ' || array_to_string(r.ccols, ', ');
    parent_cols := 'workspace_id, ' || array_to_string(r.pcols, ', ');
    act := CASE r.deltype
             WHEN 'c' THEN ' ON DELETE CASCADE'
             WHEN 'n' THEN ' ON DELETE SET NULL'
             WHEN 'r' THEN ' ON DELETE RESTRICT'
             WHEN 'd' THEN ' ON DELETE SET DEFAULT'
             ELSE '' END
        || CASE r.updtype
             WHEN 'c' THEN ' ON UPDATE CASCADE'
             WHEN 'n' THEN ' ON UPDATE SET NULL'
             WHEN 'r' THEN ' ON UPDATE RESTRICT'
             WHEN 'd' THEN ' ON UPDATE SET DEFAULT'
             ELSE '' END;

    EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', r.child, r.conname);
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %I (%s)%s',
                   r.child, r.conname, child_cols, r.parent, parent_cols, act);
  END LOOP;
END $$;
