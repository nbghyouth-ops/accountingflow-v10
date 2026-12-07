-- R30 / WP-B — mode tampilan per (pengguna, workspace).
--
-- Sebelumnya mode hanya ada di localStorage peramban (`bf_mode`) dan di JSONB
-- `dashboard.mode`; perangkat hasil pairing tidak punya baris preferensi sehingga
-- selalu memakai mode bisnis. Kolom eksplisit membuat mode bertahan antar-perangkat
-- tanpa cookie dan tanpa mengubah migrasi beku (013).
--
-- Idempoten: aman dijalankan pada DB yang sudah punya kolom/constraint.
-- Rollback tertulis:
--   ALTER TABLE user_preferences DROP CONSTRAINT IF EXISTS user_preferences_ui_mode_check;
--   ALTER TABLE user_preferences DROP COLUMN IF EXISTS ui_mode;

ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS ui_mode text;

-- Pengguna yang sudah memilih "advanced" di JSONB tidak kehilangan pilihan.
UPDATE user_preferences
   SET ui_mode = 'advanced'
 WHERE ui_mode IS NULL
   AND dashboard->>'mode' = 'advanced';

UPDATE user_preferences SET ui_mode = 'simple' WHERE ui_mode IS NULL;

ALTER TABLE user_preferences ALTER COLUMN ui_mode SET DEFAULT 'simple';
ALTER TABLE user_preferences ALTER COLUMN ui_mode SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_ui_mode_check'
  ) THEN
    ALTER TABLE user_preferences
      ADD CONSTRAINT user_preferences_ui_mode_check
      CHECK (ui_mode IN ('simple', 'advanced'));
  END IF;
END $$;
