-- 038_license_gate.sql — R24 · gerbang lisensi V3 (D-R24-7…10)
--
-- Aktivasi diikat ke AKUN GOOGLE (`"user".id`), bukan kuki perangkat. Satu password
-- lisensi dipakai semua pembeli; tiap akun memasukkannya SEKALI dan aktivasi tersimpan
-- permanen di server. Tidak ada kuki lisensi, tidak ada ENV baru.
--
-- Tabel NON-tenant (tanpa workspace_id, tanpa PII):
--   license_state      : satu baris, `epoch` global untuk pencabutan massal.
--   license_activations: satu baris per akun berlisensi; berlaku bila epoch = license_state.epoch.
--   license_attempts   : pembatas laju percobaan password (tahan multi-instance).
--
-- Aditif + idempoten. Tidak menyentuh tabel lama, tidak mengubah policy RLS tenant.

CREATE TABLE IF NOT EXISTS license_state (
  id smallint PRIMARY KEY CHECK (id = 1),
  epoch integer NOT NULL DEFAULT 1 CHECK (epoch > 0),
  activated_at timestamptz,
  last_verified_at timestamptz
);

INSERT INTO license_state (id, epoch) VALUES (1, 1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS license_activations (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  activated_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL CHECK (source IN ('password', 'invite')),
  epoch integer NOT NULL
);

CREATE INDEX IF NOT EXISTS license_activations_epoch ON license_activations (epoch);

CREATE TABLE IF NOT EXISTS license_attempts (
  bucket text PRIMARY KEY,
  fail_count integer NOT NULL DEFAULT 0 CHECK (fail_count >= 0),
  window_start timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

CREATE INDEX IF NOT EXISTS license_attempts_window ON license_attempts (window_start);

-- Role runtime (bf_runtime adalah anggota bf_app) butuh akses minimal. Tidak ada DELETE
-- pada aktivasi: pencabutan dilakukan lewat `epoch` / `license:revoke` (perkakas pemilik).
GRANT SELECT, INSERT, UPDATE ON TABLE license_state TO bf_app;
-- UPDATE dipakai `license:revoke` (menyetel epoch = 0). DELETE tidak diberikan ke role runtime.
GRANT SELECT, INSERT, UPDATE ON TABLE license_activations TO bf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE license_attempts TO bf_app;
