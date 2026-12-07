-- 035_r20_import_uploads.sql — R20 · F-18
-- Unggah berpotongan untuk impor: bagian ≤3 MB, total ≤25 MB, idempoten per `part_no`.
-- Bagian disimpan sementara di database (bytea) dan DIHAPUS setelah penyatuan/penolakan, sehingga
-- tidak ada bagian yatim yang menumpuk. Batas ukuran ditegakkan dua kali: di rute (413) dan di
-- constraint (jaga-jaga bila rute diubah kelak).

CREATE TABLE IF NOT EXISTS import_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  filename text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  parts_total integer NOT NULL CHECK (parts_total > 0 AND parts_total <= 9),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'aborted')),
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS import_upload_parts (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  upload_id uuid NOT NULL REFERENCES import_uploads(id) ON DELETE CASCADE,
  part_no integer NOT NULL CHECK (part_no > 0),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 3145728),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  content bytea NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (upload_id, part_no)
);

CREATE INDEX IF NOT EXISTS import_uploads_open_idx ON import_uploads (workspace_id, status, created_at);

ALTER TABLE import_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_uploads FORCE ROW LEVEL SECURITY;
ALTER TABLE import_upload_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_upload_parts FORCE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['import_uploads', 'import_upload_parts'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$CREATE POLICY tenant_isolation ON %I FOR ALL
      USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid)
      WITH CHECK (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid)$p$, t);
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON import_uploads, import_upload_parts TO bf_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bf_runtime') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON import_uploads, import_upload_parts TO bf_runtime';
  END IF;
END $$;
