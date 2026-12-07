"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { invalidateApiCache } from "@/lib/client";
import { localStore } from "@/lib/local-db/store";
import { pullFromGas, testGasConnection } from "@/lib/local-db/sync";
import { tr } from "@/lib/tr";

function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function SheetIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M3 9h18M9 9v12" />
    </svg>
  );
}

export function SignInPanel({ next = "/dashboard" }: { configured?: boolean; reason?: string; error?: string; next?: string }) {
  const router = useRouter();
  const [hasWorkspace, setHasWorkspace] = useState(false);
  const [bizName, setBizName] = useState("");
  const [showRestore, setShowRestore] = useState(false);
  const [gasUrl, setGasUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void localStore.ensureLoaded().then(() => {
      const all = localStore.list("businesses", (b) => !b.archived);
      if (all.length > 0) {
        setHasWorkspace(true);
        setBizName(String(all[0].name ?? "Workspace"));
      }
    });
  }, []);

  async function handleRestoreFromSheets(e: React.FormEvent) {
    e.preventDefault();
    if (!gasUrl.trim()) {
      setMsg("Masukkan URL Web App Google Apps Script Anda.");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const ping = await testGasConnection(gasUrl.trim());
      if (!ping.ok) {
        setMsg(ping.error ?? "Tidak dapat terhubung ke Google Apps Script.");
        return;
      }
      const res = await pullFromGas(gasUrl.trim());
      if (!res.ok) {
        setMsg(res.error ?? "Gagal memuat data dari Google Sheets.");
        return;
      }
      invalidateApiCache();
      const bizList = localStore.list("businesses", (b) => !b.archived);
      if (bizList.length > 0) {
        await localStore.setConfig("activeWorkspaceId", bizList[0].workspaceId);
        router.push(next || "/dashboard");
      } else {
        router.push("/onboarding");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5">
      {hasWorkspace ? (
        <Link
          href={next || "/dashboard"}
          className="flex min-h-[52px] w-full items-center gap-3 rounded-full bg-[var(--color-action)] pl-4 pr-4 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--color-action-hover)]"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15">
            <SheetIcon />
          </span>
          <span className="min-w-0 flex-1 truncate text-left">
            {tr("Buka Dashboard")}: {bizName}
          </span>
          <ArrowIcon />
        </Link>
      ) : (
        <Link
          href="/onboarding"
          className="flex min-h-[52px] w-full items-center gap-3 rounded-full bg-[var(--color-action)] pl-4 pr-4 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--color-action-hover)]"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15">
            <SheetIcon />
          </span>
          <span className="min-w-0 flex-1 text-left">{tr("Mulai Setup Bisnis Baru")}</span>
          <ArrowIcon />
        </Link>
      )}

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowRestore((v) => !v)}
          className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface"
        >
          {showRestore ? tr("Tutup pemulihan Google Sheets") : tr("Sudah punya Google Sheets? Hubungkan & Pulihkan")}
        </button>
      </div>

      {showRestore && (
        <form onSubmit={handleRestoreFromSheets} className="mt-3 space-y-2.5 rounded-2xl border border-line bg-white p-4">
          <label htmlFor="gas-restore-url" className="block text-xs font-semibold text-ink">
            {tr("URL Web App Google Apps Script Anda")}
          </label>
          <input
            id="gas-restore-url"
            type="url"
            value={gasUrl}
            onChange={(e) => setGasUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="field-input w-full"
            required
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--color-action)] px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? tr("Menarik data dari Google Sheets…") : tr("Hubungkan & Buka Workspace")}
          </button>
        </form>
      )}

      <div aria-live="assertive" className="min-h-[1.25rem]">
        {msg && <p role="alert" className="mt-3 rounded-xl bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">{msg}</p>}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-ink-2">
        {tr("Dengan melanjutkan, Anda menyetujui")}{" "}
        <Link href="/legal/terms" className="font-semibold text-ink underline">{tr("Syarat Layanan")}</Link>{" "}
        {tr("dan")}{" "}
        <Link href="/legal/privacy" className="font-semibold text-ink underline">{tr("Kebijakan Privasi")}</Link>.
      </p>
    </div>
  );
}
