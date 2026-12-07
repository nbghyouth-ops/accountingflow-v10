-- 037_r20_companion_tables.sql — R20 · P3 (D-31)
-- Tiga tabel ADITIF untuk pelengkap profesional. Tidak menyentuh tabel yang sudah ada; `learning_progress`
-- dipakai ulang untuk Pusat Belajar (tidak dibuat tabel baru).
--
--   user_preferences    : preferensi per pengguna per workspace (tema kepadatan, bahasa, notifikasi),
--                         sehingga preferensi tidak hilang saat berganti perangkat.
--   workspace_identity  : identitas tampilan workspace (nama panggilan, logo, warna aksen, slogan)
--                         yang dipakai Beranda dan etalase — terpisah dari data akuntansi.
--   user_tour_state     : kemajuan tur onboarding per pengguna per workspace (langkah terakhir,
--                         selesai/ditunda), idempoten lewat PRIMARY KEY gabungan.

CREATE TABLE IF NOT EXISTS user_preferences (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  locale text CHECK (locale IS NULL OR locale IN ('id', 'en')),
  density text NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
  reduce_motion boolean NOT NULL DEFAULT false,
  email_digest boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS workspace_identity (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  display_name text,
  tagline text,
  accent text NOT NULL DEFAULT 'teal' CHECK (accent IN ('teal', 'amber', 'indigo', 'rose', 'slate')),
  logo_object_key text,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_tour_state (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  tour_key text NOT NULL,
  last_step integer NOT NULL DEFAULT 0 CHECK (last_step >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'done', 'dismissed')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id, tour_key)
);

ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences FORCE ROW LEVEL SECURITY;
ALTER TABLE workspace_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_identity FORCE ROW LEVEL SECURITY;
ALTER TABLE user_tour_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_tour_state FORCE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  -- CATATAN PENTING: kebijakan bersifat PERMISSIVE (OR). Karena itu `user_preferences` dan
  -- `user_tour_state` TIDAK diberi kebijakan tenant umum — kalau keduanya dipasang, aturan
  -- "hanya baris pengguna sendiri" akan dilonggarkan oleh OR. Keduanya hanya memakai own_row_only.
  FOREACH t IN ARRAY ARRAY['workspace_identity'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$CREATE POLICY tenant_isolation ON %I FOR ALL
      USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid)
      WITH CHECK (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid)$p$, t);
  END LOOP;
  -- Preferensi & tur hanya untuk PENGGUNA ITU SENDIRI di dalam workspace yang sah.
  EXECUTE 'DROP POLICY IF EXISTS own_row_only ON user_preferences';
  EXECUTE $p$CREATE POLICY own_row_only ON user_preferences FOR ALL
    USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
           AND user_id = NULLIF(current_setting('app.user_id', true), ''))
    WITH CHECK (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
           AND user_id = NULLIF(current_setting('app.user_id', true), ''))$p$;
  EXECUTE 'DROP POLICY IF EXISTS own_row_only ON user_tour_state';
  EXECUTE $p$CREATE POLICY own_row_only ON user_tour_state FOR ALL
    USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
           AND user_id = NULLIF(current_setting('app.user_id', true), ''))
    WITH CHECK (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
           AND user_id = NULLIF(current_setting('app.user_id', true), ''))$p$;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON user_preferences, workspace_identity, user_tour_state TO bf_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_runtime') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON user_preferences, workspace_identity, user_tour_state TO bf_runtime';
  END IF;
END $$;
