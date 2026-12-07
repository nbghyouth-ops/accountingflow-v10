-- 028_r20_runtime_grants.sql — R20-P2 / F-15.
--
-- Temuan nyata (bukti: .checkpoints/R20-P2/rls-runtime.json): dengan role runtime
-- NOBYPASSRLS (`bf_runtime`, anggota `bf_app`), suite integrasi gagal
-- `error 42501 permission denied for table "user"`. Penyebabnya bukan uji, melainkan
-- celah grant: tabel identitas dibuat migrasi 006 tanpa GRANT ke `bf_app`, sehingga
-- di produksi (yang WAJIB memakai role LOGIN NOBYPASSRLS) login Google tidak dapat
-- membaca/menulis tabel identitas sama sekali.
--
-- Migrasi ini aditif & idempoten: hanya GRANT, tidak mengubah data, tidak mengunci lama.
-- Tabel identitas bersifat global (bukan bertenant); RLS bertenant tetap berlaku untuk
-- tabel domain dan tidak diubah di sini.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "user" TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE session TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE account TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE verification TO bf_app;

-- Idempoten untuk database yang sudah memakai role runtime sebagai anggota bf_app.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_runtime') THEN
    EXECUTE 'GRANT bf_app TO bf_runtime';
    EXECUTE 'GRANT CONNECT ON DATABASE ' || quote_ident(current_database()) || ' TO bf_runtime';
  END IF;
END
$$;
