-- 030_r20_runtime_grants_full.sql — R20-P2 / F-15 (penutup kelas bug).
--
-- Temuan EKSEKUSI (bukan dugaan): smoke dengan role runtime `bf_runtime` (anggota `bf_app`) gagal
-- `error 42501 permission denied for table workspace_members` saat onboarding membuat pemilik
-- workspace. Audit katalog: `workspace_members` hanya punya SELECT (dari migrasi 006), `auth_events`
-- dan beberapa tabel lain juga tidak lengkap. Di produksi (role LOGIN NOBYPASSRLS) ini berarti
-- onboarding/undangan/anggota gagal — bug nyata, bukan masalah uji.
--
-- Pendekatan: grant penuh untuk SEMUA tabel public kecuali yang memang append-only / rahasia.
-- Isolasi tenant TIDAK bergantung pada grant, melainkan pada RLS ENABLE+FORCE + policy per tabel
-- (diverifikasi `db:check`) dan pada `withTenant`/`set_config('app.workspace_id')` di kode.
--
-- Aditif, idempoten, tanpa DDL merusak, tanpa kunci lama (grant bersifat metadata cepat).

DO $$
DECLARE
  r record;
  append_only text[] := ARRAY['audit_events','journal_entries','journal_lines','stock_movements','bridge_postings'];
  secrets text[] := ARRAY['app_secrets'];
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
      AND NOT (c.relname = ANY(append_only))
      AND NOT (c.relname = ANY(secrets))
    ORDER BY c.relname
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO bf_app', r.relname);
  END LOOP;

  -- Tabel append-only: hanya menambah (insert) + baca; UPDATE/DELETE tetap dicabut.
  FOR r IN SELECT unnest(append_only) AS relname LOOP
    EXECUTE format('GRANT SELECT, INSERT ON TABLE %I TO bf_app', r.relname);
    EXECUTE format('REVOKE UPDATE, DELETE ON TABLE %I FROM bf_app', r.relname);
  END LOOP;

  -- Rahasia: baca saja.
  FOR r IN SELECT unnest(secrets) AS relname LOOP
    EXECUTE format('GRANT SELECT ON TABLE %I TO bf_app', r.relname);
  END LOOP;

  EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bf_app';
END
$$;
