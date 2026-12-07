-- 039_r26_dashboard.sql — R26 · preferensi Beranda (D-R26-3)
--
-- Aditif: menambah kolom pada `user_preferences` (037) untuk menyimpan HAL PER PENGGUNA:
--   dashboard    : { range: "today"|"7d"|"30d"|"month"|"lastMonth"|"year"|{from,to}, mode }
--   greeting     : teks sapaan Beranda (<=80 karakter, teks polos)
--   display_name : nama panggilan (<=40 karakter) yang dipakai pada sapaan
-- Tidak ada kolom baru untuk data bisnis: subjudul/nama bisnis tetap di `workspace_identity`.
-- RLS, policy `own_row_only`, dan GRANT sudah berlaku dari 037 (kolom baru mengikuti tabelnya).

ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS dashboard jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS greeting text;
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS display_name text;

ALTER TABLE user_preferences DROP CONSTRAINT IF EXISTS user_preferences_greeting_len;
ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_greeting_len
  CHECK (greeting IS NULL OR char_length(greeting) <= 80);

ALTER TABLE user_preferences DROP CONSTRAINT IF EXISTS user_preferences_display_name_len;
ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_display_name_len
  CHECK (display_name IS NULL OR (char_length(display_name) >= 1 AND char_length(display_name) <= 40));

COMMENT ON COLUMN user_preferences.dashboard IS
  'Preferensi Beranda per pengguna (rentang tanggal + mode). Lihat docs/design/R26_BERANDA.md.';