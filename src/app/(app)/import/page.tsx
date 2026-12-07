"use client";
import { ModuleOverview } from "@/components/ModuleOverview";

import { tr } from "@/lib/tr";
import { useBiz } from "@/components/shell";
import { ImportCenter } from "@/components/import-center";
import { ImportRecording } from "@/components/import-recording";
import { Badge, Card, PageHeader, useTx } from "@/components/ui";
import { IMPORT_TARGETS } from "@/lib/import-targets";

/**
 * Pusat Import (F9).
 *
 * Semua 13 target pada registry (`lib/import-targets.ts`) benar-benar berfungsi:
 * unduh templat, validasi kering per baris, konfirmasi, riwayat, dan rollback.
 */
export default function ImportPage() {
  const biz = useBiz();
  const tx = useTx();
  return (
    <>
      <PageHeader
        label={tr("Data")}
        title={tr("Pusat Import")}
        desc={tr("Impor data dari berkas CSV: pilih template, unggah, validasi kering, lalu konfirmasi. Validasi tidak menulis apa pun sampai Anda menekan konfirmasi.")}
      />
      <ModuleOverview scope="import" />

      <Card
        title={tr("Template impor")}
        desc={tr("Template menentukan kolom yang dibaca. Kolom tambahan diabaikan; kolom wajib yang kosong dilaporkan per baris.")}
      >
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {IMPORT_TARGETS.map((tpl) => (
            <li
              key={tpl.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2"
            >
              <span className="text-sm font-medium text-ink-main">{tx(tr(tpl.label))}</span>
              <Badge status="active">{tx(tr("Aktif"))}</Badge>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-secondary">
          {tx(tr("Semua templat di atas terhubung ke validasi, penyimpanan, riwayat, dan rollback pada pusat impor di bawah."))}
        </p>
      </Card>

      <div className="mt-4">
        {/* Impor PENCATATAN (marketplace/bank) — record only, prompt R7-C §6. */}
        <ImportRecording canWrite={biz.can("import:write")} />
      </div>

      <div className="mt-4">
        <ImportCenter />
      </div>
    </>
  );
}
