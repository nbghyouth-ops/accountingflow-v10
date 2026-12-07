"use client";

import { useState } from "react";
import { Badge, Button, Card, TextField } from "@/components/ui";
import { invalidateApiCache, toast } from "@/lib/client";
import { localStore } from "@/lib/local-db/store";
import {
  connectGasUrl,
  disconnectGas,
  pullFromGas,
  pushFullToGas,
  syncPendingToGas,
  testGasConnection,
  useSyncStatus,
} from "@/lib/local-db/sync";
import { tr } from "@/lib/tr";

const DEFAULT_TEMPLATE_URL =
  process.env.NEXT_PUBLIC_TEMPLATE_SHEET_URL ||
  "https://docs.google.com/spreadsheets/create";

export function GoogleSheetsSyncCard({
  compact = false,
  onRestored,
}: {
  compact?: boolean;
  onRestored?: () => void;
}) {
  const status = useSyncStatus();
  const [urlInput, setUrlInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const effectiveUrl = urlInput || status.gasUrl;

  async function handleTestAndConnect() {
    if (!effectiveUrl.trim()) {
      setMsg({ tone: "err", text: "Tempel URL Web App Google Apps Script terlebih dahulu." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await connectGasUrl(effectiveUrl.trim());
      if (!res.ok) {
        setMsg({ tone: "err", text: res.error ?? "Gagal terhubung ke Google Apps Script." });
        return;
      }
      setMsg({
        tone: "ok",
        text: `Terhubung ke "${res.spreadsheetName ?? "Google Sheets"}".`,
      });
      toast(tr("Google Sheets terhubung"));
      setUrlInput("");
    } finally {
      setBusy(false);
    }
  }

  async function handlePushFull() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await pushFullToGas();
      if (!res.ok) {
        setMsg({ tone: "err", text: res.error ?? "Gagal mengirim data ke Google Sheets." });
        return;
      }
      setMsg({ tone: "ok", text: `Berhasil menyinkronkan ${res.rowsWritten} baris data ke Google Sheets.` });
      toast(tr("Data tersinkron ke Google Sheets"));
    } finally {
      setBusy(false);
    }
  }

  async function handlePull() {
    const targetUrl = (urlInput || status.gasUrl).trim();
    if (!targetUrl) {
      setMsg({ tone: "err", text: "Masukkan URL Web App Apps Script terlebih dahulu." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const ping = await testGasConnection(targetUrl);
      if (!ping.ok) {
        setMsg({ tone: "err", text: ping.error ?? "URL tidak dapat dihubungi." });
        return;
      }
      const res = await pullFromGas(targetUrl);
      if (!res.ok) {
        setMsg({ tone: "err", text: res.error ?? "Gagal menarik data dari Google Sheets." });
        return;
      }
      invalidateApiCache();
      setMsg({ tone: "ok", text: `Berhasil memuat ${res.rowsLoaded} baris data dari Google Sheets ke perangkat ini.` });
      toast(tr("Data berhasil ditarik dari Google Sheets"));
      onRestored?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncPending() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await syncPendingToGas();
      if (!res.ok) {
        setMsg({ tone: "err", text: res.error ?? "Gagal menyinkronkan antrean." });
      } else {
        setMsg({ tone: "ok", text: `Sinkronisasi selesai (${res.applied} perubahan).` });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    await disconnectGas();
    setUrlInput("");
    setMsg({ tone: "ok", text: "Koneksi Google Sheets diputus. Data tetap aman di perangkat ini." });
  }

  async function handleExportJson() {
    await localStore.ensureLoaded();
    const payload = {
      app: "Accounting Flow",
      version: "6.0.0",
      exportedAt: new Date().toISOString(),
      tables: localStore.exportAllTables(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `accounting-flow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(tr("Cadangan JSON diunduh"));
  }

  const badgeTone =
    status.state === "synced"
      ? "ok"
      : status.state === "error"
      ? "bad"
      : status.state === "pending" || status.state === "syncing"
      ? "warn"
      : "neutral";

  const statusLabel =
    status.state === "synced"
      ? "Tersinkron ke Google Sheets"
      : status.state === "syncing"
      ? "Menyinkronkan…"
      : status.state === "pending"
      ? `Menunggu sinkron (${status.pendingCount})`
      : status.state === "offline"
      ? "Offline (tersimpan di perangkat)"
      : status.state === "error"
      ? "Gagal sinkron"
      : "Perangkat Lokal (Sheets belum terhubung)";

  return (
    <Card
      title={compact ? tr("Database Google Sheets & Apps Script") : tr("Sinkronisasi Google Sheets (Database Pribadi Client)")}
      desc={tr("Setiap client memiliki salinan Google Spreadsheet & Apps Script sendiri di akun Google miliknya, sementara seluruh data juga tersimpan lokal di perangkat ini.")}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={badgeTone}>{statusLabel}</Badge>
          {status.spreadsheetName && (
            <span className="text-xs font-medium text-ink-2">
              Spreadsheet: <strong className="text-ink">{status.spreadsheetName}</strong>
            </span>
          )}
        </div>
        {status.spreadsheetUrl && (
          <a
            href={status.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-primary-deep underline"
          >
            Buka Google Sheets ↗
          </a>
        )}
      </div>

      <div className="space-y-3">
        <TextField
          label={tr("URL Web App Google Apps Script")}
          value={effectiveUrl}
          onChange={setUrlInput}
          placeholder="https://script.google.com/macros/s/.../exec"
        />

        <div className="flex flex-wrap gap-2">
          <Button onClick={handleTestAndConnect} disabled={busy}>
            {status.gasUrl ? tr("Perbarui & Uji Koneksi") : tr("Hubungkan Google Sheets")}
          </Button>
          {status.gasUrl && (
            <>
              <Button variant="ghost" onClick={handleSyncPending} disabled={busy}>
                {tr("Sinkronkan Perubahan")}
              </Button>
              <Button variant="ghost" onClick={handlePushFull} disabled={busy}>
                {tr("Kirim Semua ke Sheets")}
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={handlePull} disabled={busy}>
            {tr("Tarik Data dari Sheets")}
          </Button>
          {!compact && (
            <Button variant="ghost" onClick={handleExportJson} disabled={busy}>
              {tr("Unduh Backup JSON")}
            </Button>
          )}
          {status.gasUrl && (
            <Button variant="ghost" onClick={handleDisconnect} disabled={busy}>
              {tr("Putuskan")}
            </Button>
          )}
        </div>

        {msg && (
          <p
            role="status"
            className={`rounded-xl p-3 text-sm ${
              msg.tone === "ok"
                ? "bg-[var(--color-ok-bg)] text-[var(--color-ok-text)]"
                : "bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]"
            }`}
          >
            {msg.text}
          </p>
        )}

        <div className="rounded-xl border border-line bg-surface p-3 text-xs text-ink-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ink">{tr("Cara Praktis Menyiapkan Google Sheets Sendiri (1 Menit)")}</span>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="font-semibold text-primary-deep underline"
            >
              {showGuide ? tr("Tutup panduan") : tr("Lihat langkah")}
            </button>
          </div>
          {showGuide && (
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
              <li>
                Buka{" "}
                <a href={DEFAULT_TEMPLATE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-deep underline">
                  Google Spreadsheet Template
                </a>{" "}
                lalu pilih <strong>File → Make a copy</strong> ke Google Drive Anda sendiri (atau buat Spreadsheet baru dan tempel skrip <code>gas/Code.gs</code> di <strong>Extensions → Apps Script</strong>).
              </li>
              <li>
                Di Apps Script, klik <strong>Deploy → New deployment</strong>, pilih jenis <strong>Web app</strong>, set <em>Execute as: Me</em> dan <em>Who has access: Anyone</em>, lalu klik <strong>Deploy</strong>.
              </li>
              <li>Salin <strong>Web app URL</strong> yang muncul, tempel di kolom atas, lalu klik <strong>Hubungkan Google Sheets</strong>.</li>
            </ol>
          )}
        </div>
      </div>
    </Card>
  );
}
