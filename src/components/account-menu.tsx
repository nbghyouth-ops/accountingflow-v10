"use client";
import { tr } from "@/lib/tr";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/client";
import { useSyncStatus } from "@/lib/local-db/sync";
import { signOut } from "@/lib/sign-out";

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
}

export { signOut };

export function AccountMenu({ currentWorkspaceName, enabled = true }: { currentWorkspaceName?: string; enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const { data, error } = useApi<any>(enabled ? "/account/me" : null);
  const sync = useSyncStatus();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const user = data?.user as { name: string; email: string } | undefined;
  if (!user) {
    if (!enabled || error) return null;
    return (
      <div className="relative" aria-hidden="true">
        <span className="block h-11 w-11 rounded-full border border-line bg-surface-2" />
      </div>
    );
  }
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${initials(user.name)} — menu workspace ${user.name}`}
        onClick={() => setOpen((v) => !v)}
        className="grid h-11 w-11 place-items-center overflow-hidden rounded-full border border-line bg-primary-bg text-sm font-bold text-primary-deep"
      >
        {initials(user.name)}
      </button>
      {open && (
        <div role="menu" className="anim-drop-in absolute right-0 top-12 z-40 w-[min(20rem,calc(100vw-2rem))] rounded-[20px] border border-line bg-white p-2 shadow-pop">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-bold text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-2">
              {sync.gasUrl ? `Sheets: ${sync.spreadsheetName || "Terhubung"}` : "Penyimpanan Perangkat Lokal"}
            </p>
            {currentWorkspaceName && <p className="mt-1 truncate text-xs text-ink-2">Workspace: {currentWorkspaceName}</p>}
          </div>
          <div className="my-1 border-t border-divider" />
          <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface">
            {tr("Pengaturan & Google Sheets")}
          </Link>
          <Link role="menuitem" href="/settings/security" onClick={() => setOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface">
            {tr("PIN & Keamanan Perangkat")}
          </Link>
          <button role="menuitem" type="button" onClick={() => void signOut("/")} className="flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-sm font-medium text-ink-2 hover:bg-surface">
            {tr("Halaman Awal")}
          </button>
        </div>
      )}
    </div>
  );
}
