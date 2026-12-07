-- 029_r20_runtime_grants_ops.sql — R20-P2 / F-15 (lanjutan 028).
--
-- Temuan dari EKSEKUSI, bukan dugaan: smoke dengan role runtime (`bf_runtime`, anggota `bf_app`)
-- gagal `error 42501 permission denied for table api_rate_limits`. Audit katalog lalu menemukan
-- 6 tabel tanpa SELECT sama sekali dan 8 tabel yang hak DML-nya belum lengkap untuk `bf_app`.
-- Di produksi (role LOGIN NOBYPASSRLS) celah ini berarti limiter, status layanan, ekspor, dokumen,
-- anggota, dan undangan akan gagal — bukan masalah uji.
--
-- Aditif & idempoten. Tabel append-only (`bridge_postings`, `journal_*`, `stock_movements`,
-- `audit_events`) TIDAK diberi UPDATE/DELETE di sini — pencabutannya ditegakkan migrasi sebelumnya.

/* Operasional inti: limiter, fallback, flag sistem, sesi darurat. */
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE api_rate_limits TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE auth_rate_limits TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE fallback_events TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE system_flags TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE emergency_sessions TO bf_app;

/* Rahasia aplikasi: hanya dibaca (tidak ada jalur tulis dari runtime). */
GRANT SELECT ON TABLE app_secrets TO bf_app;

/* Transisi status yang memang dilakukan aplikasi (bukan mengubah isi tercatat). */
GRANT UPDATE ON TABLE documents TO bf_app;
GRANT UPDATE ON TABLE export_records TO bf_app;
GRANT UPDATE ON TABLE workspace_members TO bf_app;
GRANT UPDATE, DELETE ON TABLE workspace_invitations TO bf_app;
GRANT UPDATE, DELETE ON TABLE document_templates TO bf_app;
GRANT UPDATE ON TABLE document_template_versions TO bf_app;

/* Urutan/sequence (bila ada kolom serial) — aman bila tidak ada. */
DO $$
BEGIN
  EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bf_app';
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END
$$;
