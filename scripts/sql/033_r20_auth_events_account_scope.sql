-- 033_r20_auth_events_account_scope.sql — R20-P2 · D-35
-- Regresi/hambatan nyata: `POST /account/preferences` menulis auth_events dengan workspace_id NULL
-- (peristiwa tingkat AKUN, bukan tenant). Kebijakan lama menuntut workspace_id = app.workspace_id,
-- sehingga INSERT ditolak RLS 42501 dan preferensi bahasa gagal tersimpan
-- (.checkpoints/R20-P2/32-smoke-v6-final3.log + log server BF_DEBUG_DB=1).
--
-- Keputusan D-35: tambahkan kebijakan aditif (permissive OR) untuk baris berlingkup akun. Syaratnya
-- ketat: workspace_id NULL **dan** user_id sama dengan app.user_id yang ditetapkan server setelah
-- validasi sesi. Baris tenant tetap hanya terlihat lewat kebijakan tenant_isolation.
DO $$
BEGIN
  IF to_regclass('public.auth_events') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS auth_events_account_scope ON auth_events';
    EXECUTE $p$CREATE POLICY auth_events_account_scope ON auth_events FOR ALL
      USING (workspace_id IS NULL AND user_id = NULLIF(current_setting('app.user_id', true), ''))
      WITH CHECK (workspace_id IS NULL AND user_id = NULLIF(current_setting('app.user_id', true), ''))$p$;
  END IF;
END $$;
