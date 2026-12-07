-- 031_r20_device_scope.sql — R20-P2 · D-33
-- Masalah nyata: `device_grants` FORCE RLS hanya punya kebijakan per-workspace. Resolusi konteks
-- perangkat (findGrant) terjadi SEBELUM tenant diketahui — ia justru menentukan tenant. Akibatnya,
-- dengan role runtime NOBYPASSRLS, seluruh alur pra-sesi gagal: /dashboard 403 no_grant,
-- /device/unlock 403 no_grant (terbukti di .checkpoints/R20-P2/21-smoke-trace.log).
--
-- Keputusan D-33: pembacaan `device_grants` diizinkan bagi role aplikasi karena otorisasinya
-- adalah bukti kepemilikan token perangkat (cookie `bf_device` bertanda tangan HMAC) yang hanya
-- bisa dipakai server; tidak ada jalur browser yang dapat menyentuh tabel ini. Penulisan tetap
-- dibatasi kebijakan tenant yang sudah ada (kebijakan bersifat permissive OR, jadi INSERT/UPDATE
-- tidak menjadi longgar karena tidak ada kebijakan tulis tambahan di sini).
-- RISIKO SISA (dicatat jujur): galat SQL-injection pada jalur server dapat menghitung pemetaan
-- perangkat→workspace. Mitigasi berlapis: koneksi hanya lewat server, kueri berparameter.
DO $$
BEGIN
  IF to_regclass('public.device_grants') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS device_grants_device_self_select ON device_grants';
    EXECUTE 'CREATE POLICY device_grants_device_self_select ON device_grants FOR SELECT USING (true)';
  END IF;
  -- Kode pairing dibaca sebelum perangkat punya grant (menautkan perangkat ke bisnis).
  IF to_regclass('public.pairing_codes') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS pairing_codes_device_self_select ON pairing_codes';
    EXECUTE 'CREATE POLICY pairing_codes_device_self_select ON pairing_codes FOR SELECT USING (true)';
  END IF;
END $$;

-- Pastikan role runtime tetap hanya punya hak yang diperlukan (idempoten, sama seperti 030).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_runtime') THEN
    EXECUTE 'GRANT SELECT ON device_grants, pairing_codes TO bf_runtime';
  END IF;
END $$;
