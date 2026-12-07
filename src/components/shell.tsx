"use client";

import { setActiveLang, tr } from "@/lib/tr";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { api, fmtDateTime, useApi } from "@/lib/client";
import { can, type Permission } from "@/lib/permissions";
import { GROUPS, type NavItem as Item } from "@/lib/navigation";
import { CORE_NAV_KEYS } from "@/lib/mode-profile";
import { requiredPermForPath } from "@/lib/route-perm";
import { resolveLang, t, type Lang } from "@/lib/i18n";
import { LangProvider, useLang } from "./lang-provider";
import { useLock } from "./lock-provider";
import { AccountMenu } from "./account-menu";
import { useScrolled } from "./motion";
import { Button, ErrorBox, Loading, Modal, Toaster } from "./ui";
import { BrandLogo } from "./brand/BrandLogo";
import { BRAND_NAME } from "./brand/brand-config";
import { FallbackBanner } from "./fallback/boundaries";

export type BizCtx = {
  business: any;
  branches: any[];
  warehouses: any[];
  template: any;
  role: string;
  currency: string;
  /** Preferensi bahasa akun (REG-01) yang ikut muatan `/business`; null = belum dipilih. */
  userLocale?: string | null;
  /** D-R27-1: perangkat pairing tanpa akun Google — jangan panggil API akun. */
  delegated?: boolean;
  /** R30/WP-H: status tur ikut muatan `/business` (tanpa GET `/v6/tour` terpisah). */
  tour?: Array<{ tourKey: string; lastStep: number; status: string; updatedAt?: string }>;
  reload: () => void;
  mode: "simple" | "advanced";
  setMode: (m: "simple" | "advanced") => void;
  can: (p: Permission) => boolean;
};
const Ctx = createContext<BizCtx | null>(null);
export const useBiz = () => useContext(Ctx)!;

/** IA v4.1 (D1 §4.1) — 5 grup, label Indonesia, route tidak berubah. */

/** Label navigasi dari kamus i18n (messages/*.json). Fallback: label Indonesia di GROUPS. */
function navText(lang: Lang, key: string, fallback: string) {
  const k = `nav.${key}`;
  const v = t(lang, k);
  return v === k ? fallback : v;
}

/* Ikon garis (stroke 1.7) — satu set untuk sidebar, rail, dan bottom nav. */
const ICONS: Record<string, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" /></>,
  finance: <><path d="M3 7a2 2 0 012-2h14a2 2 0 012 2v2h-4a3 3 0 000 6h4v2a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" /><circle cx="17" cy="12" r="1" /></>,
  sales: <><path d="M3 5h2l2.4 10.2A2 2 0 009.35 17h8.3a2 2 0 001.95-1.55L21 8H6" /><circle cx="10" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></>,
  bookings: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18M9 15h2M13 15h2" /></>,
  products: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></>,
  purchasing: <><path d="M4 6h2l2 11h9l2-8H7" /><path d="M9 20h.01M17 20h.01M14 3v4M12 5h4" /></>,
  crm: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0112 0M16 5.5a3 3 0 010 5.6M18 20a5.5 5.5 0 00-2-4.3" /></>,
  hr: <><circle cx="12" cy="7" r="3.4" /><path d="M5 21a7 7 0 0114 0" /></>,
  tasks: <><path d="M4 6h16M4 12h16M4 18h10" /><path d="M3 5.9l.9.9L5.5 5" /></>,
  operations: <><path d="M4 21V8l8-4 8 4v13" /><path d="M9 21v-6h6v6M8 11h.01M16 11h.01" /></>,
  marketing: <><path d="M4 10v4l12 6V4L4 10z" /><path d="M16 8a4 4 0 010 8M7 14l1 6" /></>,
  projects: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18M9 9v11" /></>,
  assets: <><path d="M3 8a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" /><path d="M9 14h6" /></>,
  reports: <><path d="M4 20V5M4 20h16" /><rect x="7" y="12" width="3" height="5" /><rect x="12" y="9" width="3" height="8" /><rect x="17" y="6" width="3" height="11" /></>,
  export: <><path d="M12 3v12M8 11l4 4 4-4" /><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 11-2.83 2.83l-.06-.06A1.7 1.7 0 0015 19.4a1.7 1.7 0 00-1 1.56V21a2 2 0 11-4 0v-.1A1.7 1.7 0 009 19.4a1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.7 1.7 0 004.6 15a1.7 1.7 0 00-1.56-1H3a2 2 0 110-4h.1A1.7 1.7 0 004.6 9a1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 112.83-2.83l.06.06A1.7 1.7 0 009 4.6h.1A1.7 1.7 0 0010 3V3a2 2 0 114 0v.1A1.7 1.7 0 0015 4.6a1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06A1.7 1.7 0 0019.4 9v.1a1.7 1.7 0 001.56 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>,
  templates: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 10h18M9 10v10" /></>,
  devices: <><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 018 0v3" /></>,
  legal: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.6 2.6 0 015.1.7c0 1.7-2.6 2-2.6 3.6M12 17h.01" /></>,
  marketplace: <><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9h16v10a2 2 0 01-2 2H6a2 2 0 01-2-2V9z" /><path d="M9 21v-6h6v6" /></>,
  storefront: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 010 18M12 3a15 15 0 000 18" /></>,
  rfq: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  personal: <><path d="M4 7a2 2 0 012-2h11a2 2 0 012 2v2h-3a3 3 0 000 6h3v2a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" /><circle cx="17" cy="12" r="1" /></>,
  import: <><path d="M12 3v12" /><path d="M7 11l5 5 5-5" /><path d="M4 21h16" /></>,
  language: <><path d="M4 5h8M8 3v2M6 5c0 4 3 7 6 8M12 5c0 3-2 6-5 8" /><path d="M13 21l4-9 4 9M14.5 18h5" /></>,
  bridge: <><path d="M9 15l6-6" /><path d="M7 12l-2 2a3 3 0 004 4l2-2M17 12l2-2a3 3 0 00-4-4l-2 2" /></>,
  forecast: <><path d="M3 17l5-5 4 4 8-9" /><path d="M16 7h4v4M4 21h16" /></>,
  bi: <><path d="M12 3a9 9 0 109 9h-9V3z" /><path d="M14 3.5A8.5 8.5 0 0120.5 10H14V3.5z" /></>,
  learning: <><path d="M4 5a2 2 0 012-2h12v18H6a2 2 0 01-2-2V5z" /><path d="M8 7h6M8 11h6" /></>,
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></>,
  bell: <><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0" /></>,
};

function NavIcon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {ICONS[name] ?? ICONS.dashboard}
    </svg>
  );
}

/* R20-P3 3.8: TEPAT tujuh langkah (spesifikasi §(d).1). Tiga langkah terakhir memakai penanda
 * `data-tour=nav-*` yang sudah dibuat otomatis oleh sidebar (`nav-${key}`) agar tidak ada atribut
 * `data-tour` ganda pada satu elemen — dicatat di DECISIONS.md D-53. */
// BF-127: fungsi malas — tr() harus dievaluasi saat render, bukan saat modul dimuat.
const TOUR = () => [
  { sel: "[data-tour=greeting]", title: tr("Sapaan & ringkasan"), text: tr("Ringkasan bisnis Anda: rentang tanggal, total kas, penjualan, dan peringatan — semuanya dari data nyata.") },
  { sel: "[data-tour=cash-card]", title: tr("Kartu kas"), text: tr("Saldo kas & bank dikonsolidasikan dari transaksi yang tercatat, bukan angka yang diketik manual.") },
  { sel: "[data-tour=quick-transaction]", title: tr("Transaksi cepat"), text: tr("Catat pemasukan, pengeluaran, atau transfer dengan keypad angka dari sini.") },
  { sel: "[data-tour=sidebar-mode]", title: tr("Mode tampilan"), text: tr("Mode Sederhana menampilkan modul inti; Mode Lanjutan membuka modul operasional. Izin dan data tidak berubah.") },
  { sel: "[data-tour=nav-import]", title: tr("Impor data"), text: tr("Unggah CSV/XLSX: pratinjau kering dulu, peta kolom manual, lalu commit idempoten.") },
  { sel: "[data-tour=nav-reports]", title: tr("Laporan"), text: tr("Laba rugi, arus kas, dan performa marketplace dari jurnal yang sama; ekspor CSV/PDF/XLSX.") },
  { sel: "[data-tour=help]", title: tr("Bantuan & Pusat Belajar"), text: tr("Materi singkat berbasis alur kerja nyata, plus tombol mulai ulang tur ini kapan saja.") },
];

function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("bf-mode", cb);
  window.addEventListener("bf-tour", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("bf-mode", cb);
    window.removeEventListener("bf-tour", cb);
  };
}

export function Shell({
  children,
  authMode = "google",
  emergencyExpiresAt = null,
}: {
  children: ReactNode;
  authMode?: "google" | "device";
  emergencyExpiresAt?: string | null;
}) {
  const { data, error, reload } = useApi<any>("/business");
  // R30/WP-B: preferensi lokal dipisah per workspace agar akun/workspace berbeda di
  // peramban yang sama tidak saling mewarisi mode. Server (`ui_mode`) tetap sumber
  // kebenaran lintas perangkat; kunci ini hanya mempercepat tampilan sebelum muat.
  const modeKey = `bf_mode:${data?.business?.workspaceId ?? data?.business?.id ?? "default"}`;
  const savedMode = useSyncExternalStore(
    subscribeStorage,
    () => (typeof window !== "undefined" ? (localStorage.getItem(modeKey) as "simple" | "advanced" | null) : null),
    () => null,
  );
  const serverMode =
    data?.uiMode === "simple" || data?.uiMode === "advanced" ? (data.uiMode as "simple" | "advanced") : null;
  // R30/WP-B: pilihan lokal (tombol header) tetap menang agar penggantian mode langsung
  // terasa; nilai server mengisi perangkat yang belum pernah memilih (lintas perangkat).
  const mode: "simple" | "advanced" = savedMode ?? serverMode ?? data?.business?.settings?.mode ?? "simple";
  const setMode = useCallback((m: "simple" | "advanced") => {
    const prev = savedMode ?? serverMode ?? null;
    localStorage.setItem(modeKey, m);
    window.dispatchEvent(new Event("bf-mode"));
    // R30/WP-B: untuk akun Google pilihan disimpan per (pengguna, workspace) di server,
    // sehingga bertahan setelah refresh dan di perangkat lain. Perangkat pairing tidak
    // punya identitas akun, jadi cukup preferensi lokal.
    if (authMode === "google") {
      void api("/me/preferences", { method: "PATCH", body: { uiMode: m } })
        .then(() => reload())
        .catch(() => {
          // Server menolak: kembalikan preferensi lokal ke nilai sebelumnya agar header
          // tidak menampilkan mode yang tidak tersimpan.
          if (prev) localStorage.setItem(modeKey, prev);
          else localStorage.removeItem(modeKey);
          window.dispatchEvent(new Event("bf-mode"));
        });
    }
  }, [authMode, modeKey, reload, savedMode, serverMode]);
  // Perangkat baru (belum punya `bf_mode`) mengadopsi pilihan tersimpan akun, lalu
  // menyimpannya lokal agar header dan Beranda memakai mode yang sama tanpa menunggu.
  useEffect(() => {
    if (authMode !== "google" || !serverMode || savedMode) return;
    localStorage.setItem(modeKey, serverMode);
    window.dispatchEvent(new Event("bf-mode"));
  }, [authMode, serverMode, savedMode, modeKey]);

  const value = useMemo<BizCtx | null>(
    () =>
      data
        ? {
            ...data,
            currency: data.business.currency,
            reload,
            mode,
            setMode,
            can: (p: Permission) => can(data.role, p),
          }
        : null,
    [data, mode, reload, setMode],
  );
  if (error) return <div className="p-8"><ErrorBox message={error} onRetry={reload} /></div>;
  if (!value) return <Loading text="Menyiapkan dashboard…" />;
  return (
    <Ctx.Provider value={value}>
      <Frame authMode={authMode} emergencyExpiresAt={emergencyExpiresAt}>{children}</Frame>
      <Toaster />
    </Ctx.Provider>
  );
}

function Frame({
  children,
  authMode = "google",
  emergencyExpiresAt = null,
}: {
  children: ReactNode;
  authMode?: "google" | "device";
  emergencyExpiresAt?: string | null;
}) {
  const biz = useBiz();
  const scrolled = useScrolled();
  const path = usePathname();
  // R30/WP-H: prefetch rute tetangga saat hover/fokus (bukan saat idle) agar jumlah
  // permintaan halaman awal tidak bertambah dan anggaran ≤6 permintaan tetap terukur.
  const router = useRouter();
  // R29: halaman modul yang izinnya tidak dimiliki peran tidak dirender sama sekali.
  // Panel anak (`Orders`, `Bills`, ...) menembak API saat mount; merendernya lalu
  // menerima 403 hanya menghasilkan kotak galat + konsol "Failed to load resource".
  // Izin diambil dari `navigation.ts` supaya sama dengan yang menyembunyikan menu.
  const requiredPerm = requiredPermForPath(path);
  const blocked = requiredPerm && !biz.can(requiredPerm) ? requiredPerm : null;
  const { lock } = useLock();
  const [more, setMore] = useState(false);
  const recommended = new Set<string>(biz.template.modules);
  const coreNav = new Set<string>(CORE_NAV_KEYS);
  const visible = (i: Item) =>
    (!i.perm || biz.can(i.perm)) && (biz.mode === "advanced" || coreNav.has(i.key));
  const mainBranch = biz.branches.find((b: any) => b.isMain)?.name ?? "Pusat";
  // REG-01: pengguna → workspace → peramban → id (bukan hanya bahasa workspace).
  // BF-132: preferensi bahasa kini ikut `/business` (muatan yang sudah diambil Shell),
  // jadi bahasa tidak lagi bergantung pada `/account/me` — rute `auth: "none"` yang
  // dibatasi 40 permintaan/60 dtk per IP di `core.ts`. Pada putaran penuh semua E2E
  // memakai satu IP; bucket itu jenuh lalu 429, dan dulu bahasa tampilan terkunci di
  // bahasa cadangan sampai halaman dimuat ulang (kegagalan tunggal putaran-2).
  // `/account/me` hanya dipakai sebagai cadangan bila muatan lama belum membawa field
  // ini (kompatibilitas), sehingga permintaan tambahan itu hilang pada jalur normal.
  const bizUserLocale = biz.userLocale;
  const { data: me } = useApi<{ user?: { locale?: string | null } }>(bizUserLocale === undefined ? "/account/me" : null);
  const userLocale = bizUserLocale ?? me?.user?.locale ?? null;
  const lang: Lang = resolveLang({
    userLocale,
    workspaceLanguage: biz.business.language ?? null,
    navigatorLanguage: typeof navigator !== "undefined" ? navigator.language : null,
  });
  // BF-127: JSX sidebar/topbar memanggil `tr()` LANGSUNG di badan Frame, yaitu sebelum
  // LangProvider (anak) sempat menyetel bahasa aktif. Tanpa baris ini teks tersebut
  // memakai bahasa render sebelumnya (Indonesia pada muat pertama).
  setActiveLang(lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const navLabel = (i: Item) => navText(lang, i.key, i.label);
  const isActive = (href: string) =>
    path === href || (href !== "/reports" && href !== "/dashboard" && path.startsWith(href + "/"));
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter(visible) })).filter((g) => g.items.length);

  return (
    <LangProvider lang={lang}>
    <div className="min-h-dvh bg-[var(--color-app-bg)]">
      <a href="#konten" className="skip-link">
        {tr("Lewati ke konten utama")}
      </a>

      <div className="md:grid md:grid-cols-[88px_minmax(0,1fr)] md:gap-3 md:p-3 xl:grid-cols-[232px_minmax(0,1fr)]">
        {/* ── Sidebar periwinkle: rail 88 px (tablet) → 232 px (desktop) ── */}
        <aside
          data-tour="sidebar"
          aria-label={t(lang, "shell.navMain")}
          className="bf-sidebar sticky top-3 hidden h-[calc(100dvh-1.5rem)] flex-col justify-between overflow-y-auto px-3 py-4 md:flex"
        >
          <div className="min-w-0">
            <div className="mb-5 flex items-center justify-center gap-2.5 px-1 xl:justify-start">
              {/* Sidebar rail 88 px: wordmark disembunyikan; pada xl (232 px) tampil penuh. */}
              <BrandLogo
                variant="full"
                size="md"
                className="[&_[data-brand-wordmark]]:hidden xl:[&_[data-brand-wordmark]]:block"
              />
            </div>
            <nav className="space-y-4">
              {groups.map((g) => (
                <div key={g.title}>
                  <p className="mb-1 hidden px-3 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--color-on-accent)] xl:block">
                    {t(lang, `navGroup.${g.key}`)}
                  </p>
                  <ul className="space-y-0.5">
                    {g.items.map((i) => {
                      const active = isActive(i.href);
                      return (
                        <li key={i.href}>
                          <Link
                            href={i.href}
                            data-tour={`nav-${i.key}`}
                            aria-current={active ? "page" : undefined}
                            title={navLabel(i)}
                            onMouseEnter={() => router.prefetch(i.href)}
                            onFocus={() => router.prefetch(i.href)}
                            className="bf-nav-item justify-center xl:justify-start"
                          >
                            <NavIcon name={i.key} />
                            <span className="hidden min-w-0 flex-1 truncate xl:block">{navLabel(i)}</span>
                            {recommended.has(i.key) && (
                              <span
                                title={t(lang, "shell.templatePriorityTitle")}
                                aria-label={t(lang, "shell.templatePriorityLabel")}
                                className={`hidden h-2 w-2 shrink-0 rounded-full xl:block ${active ? "bg-[var(--color-accent)]" : "bg-[var(--color-action)]/45"}`}
                              />
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div data-tour="sidebar-mode" className="mt-4 hidden rounded-[20px] bg-white/70 p-3.5 xl:block">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--color-on-accent)]">{tr("Mode Tampilan")}</p>
            <p className="mt-1 text-sm font-bold text-ink">{biz.mode === "simple" ? tr("Mode Sederhana") : tr("Mode Lanjutan")}</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--color-on-accent)]">
              {biz.mode === "simple" ? tr("Menampilkan modul inti usaha Anda.") : tr("Semua modul operasional & HR aktif.")}
            </p>
            <button
              type="button"
              onClick={() => biz.setMode(biz.mode === "simple" ? "advanced" : "simple")}
              title={biz.mode === "simple" ? tr("Coba Lanjutan — tampilkan modul operasional & analitik tanpa mengubah data") : tr("Kembali ke Sederhana")}
              className="mt-3 min-h-[44px] w-full rounded-full bg-[var(--color-action)] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--color-action-hover)]"
            >
              {biz.mode === "simple" ? tr("Coba Lanjutan") : tr("Kembali ke Sederhana")}
            </button>
          </div>
          <button
            type="button"
            onClick={() => biz.setMode(biz.mode === "simple" ? "advanced" : "simple")}
            className="mx-auto mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/70 text-[11px] font-bold text-ink xl:hidden"
            title={biz.mode === "simple" ? tr("Coba Lanjutan") : tr("Kembali ke Sederhana")}
          >
            {biz.mode === "simple" ? "S" : "L"}
            <span className="sr-only">{biz.mode === "simple" ? tr("Coba Lanjutan") : tr("Kembali ke Sederhana")}</span>
          </button>
        </aside>

        {/* ── Kolom konten ── */}
        <div className="min-w-0 bg-transparent md:min-h-[calc(100dvh-1.5rem)]">
          {/* BF-144: pada lebar tata letak sangat sempit (390 px @ zoom 200% = 195 px CSS)
              tombol 44 px tidak muat sebaris. Baris atas dibiarkan MEMBUNGKUS (bukan
              disembunyikan/dipotong) sehingga semua kendali tetap terjangkau tanpa
              overflow horizontal — perilaku reflow WCAG 1.4.10. */}
          <header
            data-tour="topbar"
            className={`topbar sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-transparent bg-[var(--color-app-bg)]/95 px-3 backdrop-blur max-[359px]:h-auto max-[359px]:min-h-12 max-[359px]:flex-wrap max-[359px]:gap-1 max-[359px]:py-1 md:h-16 md:gap-3 md:px-6 ${
              scrolled ? "topbar-scrolled border-line" : ""
            }`}
          >
            <button
              aria-label={t(lang, "shell.openModules")}
              onClick={() => setMore(true)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-surface md:hidden"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            {/* Header ponsel: lambang merek berdiri sendiri (tanpa wordmark agar tidak
                menggeser tombol lain); target sentuh 44 px. */}
            <Link
              href="/dashboard"
              aria-label={t(lang, "shell.home")}
              title={BRAND_NAME}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full md:hidden"
            >
              <BrandLogo variant="mark" size="sm" />
            </Link>

            <div data-tour="biz" className="flex min-w-0 items-center gap-2.5">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-accent)] text-[11.5px] font-bold text-ink md:h-10 md:w-10 md:text-sm">
                {biz.business.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 leading-tight">
                {/* R26 §3.2: nama panjang dipotong dengan ellipsis TETAPI judul penuh tersedia. */}
                <Link href="/settings" title={biz.business.name} className="hidden min-h-[44px] w-full min-w-0 items-center text-[13px] font-bold text-ink hover:underline lg:flex md:text-sm">
                  {/* BF-158: `truncate` pada elemen flex tidak menghasilkan elipsis (teks menjadi
                      anonymous flex item) → nama panjang terpotong keras. Span di dalam yang
                      memotong, sehingga ellipsis benar-benar tampil. */}
                  <span className="min-w-0 truncate">{biz.business.name}</span>
                </Link>
                {/* BF-165: teks ini dipotong (truncate) di lebar sempit; tanpa `title` isinya
                    tidak bisa dibaca utuh sama sekali. Judul penuh menjaga aksesibilitas. */}
                <p
                  className="hidden truncate text-[11px] text-ink-2 md:block"
                  title={`${mainBranch}${biz.branches.length > 1 ? ` (+${biz.branches.length - 1})` : ""} · ${t(lang, "shell.device")}`}
                >
                  {mainBranch}
                  {biz.branches.length > 1 ? ` (+${biz.branches.length - 1})` : ""} · {t(lang, "shell.device")}
                </p>
              </div>
            </div>

            <div className="hidden flex-1 md:block">
              <GlobalSearch />
            </div>

            <ContextSwitcher />

            {/* BF-144: tanpa `shrink-0` klaster ini boleh menyusut dan MEMBUNGKUS isinya
                pada lebar tata letak sangat sempit (390 px @ zoom 200% = 195 px CSS),
                sehingga tidak ada lagi overflow horizontal 9 px dari /products. */}
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-[359px]:gap-1 md:gap-2">
              {/* D-R29-22: lebar slot chip perangkat DIPATOK. Isinya bertambah saat
                  `/device/me` menjawab; tanpa kotak tetap, chip melebar dan menggeser
                  tombol lain. Ditampilkan hanya di layar lebar (2xl) tempat ruang cukup. */}
              <div className="hidden w-[168px] shrink-0 2xl:block">
                <DeviceChip />
              </div>
              <LanguageSwitch />
              <button
                type="button"
                onClick={() => biz.setMode(biz.mode === "simple" ? "advanced" : "simple")}
                title={biz.mode === "simple" ? tr("Coba Lanjutan — tampilkan modul operasional & analitik tanpa mengubah data") : tr("Kembali ke Sederhana")}
                className="hidden h-11 min-w-11 items-center gap-1.5 rounded-full border border-line px-3 text-[11px] font-bold text-ink hover:bg-surface md:flex"
              >
                <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-[var(--color-app-bg)] text-[10px]">
                  {biz.mode === "simple" ? "S" : "L"}
                </span>
                <span className="hidden xl:inline">{biz.mode === "simple" ? tr("Mode Sederhana") : tr("Mode Lanjutan")}</span>
                <span className="sr-only">{biz.mode === "simple" ? tr("Coba Lanjutan") : tr("Kembali ke Sederhana")}</span>
              </button>
              <Bell />
              <Link
                href="/help"
                data-tour="help"
                aria-label={t(lang, "shell.help")}
                title={t(lang, "shell.help")}
                className="hidden h-11 w-11 place-items-center rounded-full border border-line text-ink hover:bg-surface md:grid"
              >
                <NavIcon name="help" />
              </Link>
              <button
                type="button"
                onClick={lock}
                aria-label={t(lang, "shell.lock")}
                title={t(lang, "shell.lock")}
                className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink hover:bg-surface md:h-11 md:w-11"
              >
                <NavIcon name="lock" />
              </button>
              <AccountMenu currentWorkspaceName={biz.business.name} enabled={!biz.delegated} />
            </div>
          </header>

          {emergencyExpiresAt ? (
            <FallbackBanner kind="emergency" expiresAt={emergencyExpiresAt} />
          ) : authMode === "device" ? (
            <FallbackBanner kind="device_mode" />
          ) : null}

          <main id="konten" className="safe-pb px-3 pb-24 pt-4 md:px-6 md:pb-6 md:pt-5">
            <div key={path} className="anim-page-enter mx-auto max-w-[1280px]">
              {blocked ? <NoAccess perm={blocked} role={biz.role ?? "-"} /> : children}
            </div>
          </main>
        </div>
      </div>
      <MobileNav path={path} onMore={() => setMore(true)} groups={groups} lang={lang} />
      <MobileMenu open={more} onClose={() => setMore(false)} groups={groups} path={path} lang={lang} />
      <Tour />
    </div>
    </LangProvider>
  );
}

function LanguageSwitch() {
  const biz = useBiz();
  const lang = biz.business.language === "en" ? "en" : "id";
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try {
      const next = lang === "en" ? "id" : "en";
      // Preferensi pengguna (lintas perangkat) + cadangan bahasa workspace.
      await api("/account/preferences", { method: "PATCH", body: { locale: next } }).catch(() => null);
      await api("/v6/preferences", { method: "PATCH", body: { language: next } });
      window.location.reload();
    } catch {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={busy}
      aria-label={lang === "en" ? "EN — ganti bahasa ke Indonesia" : "ID — switch language to English"}
      title={lang === "en" ? "Ganti ke Bahasa Indonesia" : "Switch to English"}
      className="grid h-11 min-w-[44px] place-items-center rounded-full border border-line px-2 text-[11.5px] font-bold text-ink hover:bg-surface disabled:opacity-50 md:h-11"
    >
      {lang === "en" ? "EN" : "ID"}
    </button>
  );
}

function DeviceChip() {
  const { data } = useApi<any>("/device/me");
  const lang = useLang();
  // D-R29-22: nama perangkat baru tiba setelah `/device/me` menjawab. Dulu teks itu
  // membuat chip melebar 30 px dan mendorong seluruh tombol di kanannya (pergeseran
  // 48 px terukur pada header). Sekarang chip memakai kotak selebar TETAP dari render
  // pertama; teks panjang dipotong, judul penuh tetap ada di `title`.
  return (
    <span
      className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink-2"
      title={t(lang, "shell.deviceTitle")}
    >
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-ok)]" />
      <span className="truncate">{data?.deviceName ?? t(lang, "shell.device")} · {data?.role ?? t(lang, "status.active")}</span>
    </span>
  );
}

/* Bottom navigation 5 slot (D1 §4.4) — Beranda · Keuangan · Kasir · Stok · Lainnya */
function MobileNav({ path, onMore, groups, lang }: { path: string; onMore: () => void; groups: { key: string; title: string; items: Item[] }[]; lang: Lang }) {
  const allowed = new Set(groups.flatMap((g) => g.items.map((i) => i.href)));
  const slot = (href: string) => (path === href ? "page" : undefined);
  // Label slot sengaja PENDEK: label navigasi penuh ("Penjualan & Kasir") tidak muat
  // di 1/5 lebar 360 px dan saling menimpa (ditemukan pada tangkapan layar R6).
  const short = (key: string, fallback: string) => {
    const k = `nav.short.${key}`;
    const v = t(lang, k);
    return v === k ? fallback : v;
  };
  const items: { href?: string; key: string; label: string; onClick?: () => void; current?: boolean }[] = [
    { href: "/dashboard", key: "dashboard", label: short("dashboard", "Beranda"), current: path === "/dashboard" },
    { href: "/finance", key: "finance", label: short("finance", "Keuangan"), current: path === "/finance" },
    { href: "/sales", key: "sales", label: short("sales", "Kasir"), current: path === "/sales" },
    { href: "/products", key: "products", label: short("products", "Stok"), current: path === "/products" },
    { key: "more", label: short("more", t(lang, "nav.more")), onClick: onMore },
  ];
  return (
    <nav aria-label={t(lang, "shell.quickNav")} className="bf-bottom-nav md:hidden">
      {items.map((i) => {
        const locked = i.href ? !allowed.has(i.href) : false;
        const inner = (
          <>
            <span className="bf-nav-ico"><NavIcon name={i.key} /></span>
            <span className="w-full min-w-0 truncate px-0.5 text-center">{i.label}</span>
          </>
        );
        if (i.onClick) {
          return (
            <button key={i.key} type="button" onClick={i.onClick} aria-haspopup="dialog">
              {inner}
            </button>
          );
        }
        if (locked) {
          return (
            <span key={i.key} aria-disabled="true" className="pointer-events-none opacity-40">
              {inner}
            </span>
          );
        }
        return (
          <Link key={i.key} href={i.href!} aria-current={i.current ? "page" : undefined}>
            {inner}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * ContextSwitcher + ContextBar (PRD Frontend v5.0 §4): Bisnis vs Pribadi.
 * Personal hanya tampil untuk owner (izin `personal:read`). Penanda konteks selalu berupa teks
 * (bukan hanya warna) agar tetap terbaca tanpa persepsi warna.
 */
function ContextSwitcher() {
  const biz = useBiz();
  const path = usePathname();
  const lang = useLang();
  const personalAllowed = biz.can("personal:read");
  const onPersonal = path === "/personal" || path.startsWith("/personal/");
  const onBusiness = path === "/dashboard" || path.startsWith("/dashboard/");
  const label = onPersonal ? t(lang, "shell.personal") : t(lang, "shell.business");
  return (
    <div className="hidden items-center gap-2 md:flex" role="group" aria-label={t(lang, "shell.dataContext")}>
      <span className="rounded-full border border-line px-2 py-1 text-[10.5px] font-bold uppercase tracking-wide text-ink-2">
        {t(lang, "shell.contextPrefix")} {label}
      </span>
      <Link
        href="/dashboard"
        aria-current={!onPersonal ? "page" : undefined}
        className={`inline-flex min-h-[44px] items-center rounded-full px-2.5 text-[11.5px] font-semibold ${!onPersonal ? "bg-[var(--color-action)] text-white" : "border border-line text-ink hover:bg-surface"}`}
      >
        {t(lang, "shell.business")}
      </Link>
      {personalAllowed && (
        <Link
          href="/personal"
          aria-current={onPersonal ? "page" : undefined}
          className={`inline-flex min-h-[44px] items-center rounded-full px-2.5 text-[11.5px] font-semibold ${onPersonal ? "bg-[var(--color-accent)] text-[var(--color-ink)]" : "border border-line text-ink hover:bg-surface"}`}
        >
          {t(lang, "shell.personalOwner")}
        </Link>
      )}
    </div>
  );
}

function MobileMenu({
  open,
  onClose,
  groups,
  path,
  lang,
}: {
  open: boolean;
  onClose: () => void;
  groups: { key: string; title: string; items: Item[] }[];
  path: string;
  lang: "id" | "en";
}) {
  return (
    <Modal open={open} onClose={onClose} title={t(lang, "shell.allModules")}>
      <nav aria-label={t(lang, "shell.allModules")} className="space-y-5">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="mb-1.5 px-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-2">{t(lang, `navGroup.${g.key}`)}</p>
            <ul className="grid gap-1">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    onClick={onClose}
                    aria-current={path === i.href ? "page" : undefined}
                    className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-3 text-sm font-medium ${
                      path === i.href ? "bg-[var(--color-action)] text-white" : "bg-surface text-ink"
                    }`}
                  >
                    <NavIcon name={i.key} />
                    <span className="truncate">{navText(lang, i.key, i.label)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </Modal>
  );
}

function Bell() {
  const [open, setOpen] = useState(false);
  const { data, reload } = useApi<any>(open ? "/notifications" : null);
  const items: any[] = data?.items ?? [];
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <div className="relative">
      <button
        aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-11 w-11 place-items-center rounded-full border border-line text-ink hover:bg-surface md:h-11 md:w-11"
      >
        <NavIcon name="bell" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--color-danger)]" aria-hidden />
        )}
      </button>
      {open && (
        <div className="anim-drop-in absolute right-0 z-30 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-[20px] border border-line bg-white p-4 shadow-pop">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">{tr("Notifikasi")}</p>
            {unread > 0 && (
              <button
                className="inline-flex min-h-[44px] items-center text-xs font-semibold text-ink underline"
                onClick={async () => {
                  await api("/notifications/read", { body: {} });
                  reload();
                }}
              >
                Tandai dibaca
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="py-4 text-center text-sm text-ink-2">{tr("Belum ada notifikasi.")}</p>
          ) : (
            <ul className="max-h-72 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id} className="border-t border-divider py-2 text-sm">
                  <p className={n.readAt ? "text-ink-2" : "font-semibold"}>{n.title}</p>
                  {n.body && <p className="text-xs text-ink-2">{n.body}</p>}
                  <p className="text-[11px] text-ink-2">{fmtDateTime(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function GlobalSearch() {
  const lang = useLang();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<any[]>([]);
  const router = useRouter();
  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    const t = setTimeout(() => {
      api<any>(`/search?q=${encodeURIComponent(trimmed)}`)
        .then((d) => setRes(d.items))
        .catch(() => setRes([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const visibleRes = q.trim().length >= 2 ? res : [];
  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      <label className="sr-only" htmlFor="gsearch">
        {tr("Cari klien, produk, atau faktur")}
      </label>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden>
        <NavIcon name="search" />
      </span>
      <input
        id="gsearch"
        value={q}
        onChange={(e) => {
          const v = e.target.value;
          setQ(v);
          if (v.trim().length < 2) setRes([]);
        }}
        placeholder={t(lang, "shell.searchPlaceholder")}
        className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-ink-2 focus:border-[var(--color-action)] focus:outline-none"
        autoComplete="off"
      />
      {q.trim().length >= 2 && (
        <ul className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-pop">
          {visibleRes.length === 0 ? (
            <li className="px-3 py-2 text-sm text-ink-2">{t(lang, "shell.noResults")}</li>
          ) : (
            visibleRes.map((r) => (
              <li key={r.type + r.id}>
                <button
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface"
                  onClick={() => {
                    setQ("");
                    setRes([]);
                    router.push(r.href);
                  }}
                >
                  <span className="truncate font-medium">{r.label}</span>
                  <span className="shrink-0 text-xs text-ink-2">{r.type}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

/* ───────── Guided tour (dapat dihentikan & dilanjutkan) ───────── */
export function startTour() {
  localStorage.setItem("bf_tour", "running");
  localStorage.setItem("bf_tour_step", "0");
  window.dispatchEvent(new Event("bf-tour"));
}

function Tour() {
  const lang = useLang();
  const biz = useBiz();
  const tourSnapshot = useSyncExternalStore(
    subscribeStorage,
    () =>
      typeof window !== "undefined"
        ? `${localStorage.getItem("bf_tour") ?? ""}|${localStorage.getItem("bf_tour_step") ?? "0"}`
        : "|0",
    () => "|0",
  );
  const [rawState, rawStep] = tourSnapshot.split("|");
  const state = rawState || null;
  const step = Number(rawStep || 0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (state !== "running") return;
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector(TOUR()[step]?.sel);
      el?.scrollIntoView({ block: "nearest" });
      setRect(el ? el.getBoundingClientRect() : null);
    });
    return () => cancelAnimationFrame(raf);
  }, [state, step]);

  // Sinkronkan status tur dari server (lintas perangkat). Server adalah sumber kebenaran bila
  // pengguna sudah menyelesaikan/melewati tur di perangkat lain. Data ini menumpang muatan
  // `/business` (R30/WP-H), bukan permintaan terpisah.
  useEffect(() => {
    const rec = (biz.tour ?? []).find((x) => x.tourKey === "welcome");
    if (!rec) return;
    if (rec.status === "done" || rec.status === "dismissed") {
      if (localStorage.getItem("bf_tour") === "pending") {
        localStorage.setItem("bf_tour", "dismissed");
        window.dispatchEvent(new Event("bf-tour"));
      }
      return;
    }
    if (localStorage.getItem("bf_tour") !== "pending") {
      localStorage.setItem("bf_tour", "running");
      localStorage.setItem("bf_tour_step", String(rec.lastStep ?? 0));
      window.dispatchEvent(new Event("bf-tour"));
    }
  }, [biz.tour]);

  const set = (s: string | null, n = step) => {
    if (s) localStorage.setItem("bf_tour", s);
    localStorage.setItem("bf_tour_step", String(n));
    window.dispatchEvent(new Event("bf-tour"));
    // R20-P3 3.8: status disimpan di server per pengguna+workspace → perangkat kedua tidak
    // memunculkan tur lagi. Kegagalan jaringan tidak menghalangi tur lokal (fire-and-forget).
    const statusMap: Record<string, "active" | "done" | "dismissed"> = {
      running: "active", paused: "active", pending: "active", done: "done", dismissed: "dismissed",
    };
    void api("/v6/tour", { method: "POST", body: { tourKey: "welcome", step: n, status: statusMap[s ?? "active"] ?? "active" } }).catch(() => null);
  };

  if (state === "pending") {
    return (
      <Modal open onClose={() => set("dismissed")} title={t(lang, "shell.tourTitle")}>
        <p className="mb-4 text-sm text-ink-2">{t(lang, "shell.tourBody")}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => set("dismissed")}>
            {t(lang, "shell.later")}
          </Button>
          <Button onClick={() => set("running", 0)}>{t(lang, "shell.startTour")}</Button>
        </div>
      </Modal>
    );
  }
  if (state !== "running") return null;
  const s = TOUR()[step];
  return (
    <>
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[55] rounded-xl ring-4 ring-[var(--color-gold)]"
          style={{ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }}
        />
      )}
      <div
        role="dialog"
        aria-label={`Tur: ${s.title}`}
        className="fixed bottom-24 left-1/2 z-[56] w-[min(94vw,420px)] -translate-x-1/2 rounded-2xl border border-line bg-white p-4 shadow-pop md:bottom-4"
      >
        <p className="text-xs font-semibold text-ink-2">
          Langkah {step + 1}  {tr("dari")} {TOUR().length}
        </p>
        <h2 className="text-base font-bold">{s.title}</h2>
        <p className="mt-1 text-sm text-ink-2">{s.text}</p>
        <div className="mt-3 flex justify-between gap-2">
          <Button variant="ghost" onClick={() => set("paused")}>
            Hentikan
          </Button>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="secondary" onClick={() => set("running", step - 1)}>
                
                {tr("Kembali")}
              </Button>
            )}
            {step < TOUR().length - 1 ? (
              <Button onClick={() => set("running", step + 1)}>{tr("Lanjut")}</Button>
            ) : (
              <Button onClick={() => set("done", 0)}>{tr("Selesai")}</Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** R29: layar netral saat peran tidak punya izin baca modul halaman ini. */
function NoAccess({ perm, role }: { perm: Permission; role: string }) {
  return (
    <section
      role="alert"
      className="mx-auto max-w-xl rounded-2xl border border-line bg-white p-6 text-center"
    >
      <h1 className="text-lg font-semibold text-ink">{tr("Halaman ini tidak tersedia untuk peran Anda.")}</h1>
      <p className="mt-2 text-sm text-ink-2">
        {tr("Peran")} <strong>{role}</strong> {tr("tidak memiliki izin")} <code className="rounded bg-[var(--color-app-bg)] px-1">{perm}</code>.{" "}
        {tr("Hubungi pemilik usaha bila akses memang diperlukan.")}
      </p>
      <Link
        href="/dashboard"
        className="mt-4 inline-flex min-h-[44px] items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-primary-bg"
      >
        {tr("Kembali ke Beranda")}
      </Link>
    </section>
  );
}
