/**
 * Pintasan halaman REAL yang jarang dibuka langsung (dipakai Beranda).
 *
 * Diletakkan di lapisan data (`src/lib/`), bukan di komponen render, supaya label dapat
 * diterjemahkan lewat `tr()` tanpa menjadi "literal komponen" pada gerbang i18n.
 */
export type QuickLink = { href: string; label: string };

export const ADVANCED_LINKS: readonly QuickLink[] = [
  { href: "/reports/bi", label: "BI & Analitik" },
  { href: "/reports/activity", label: "Log Aktivitas" },
  { href: "/reports/marketplace", label: "Laporan Marketplace" },
  { href: "/finance/forecast", label: "Prakiraan Kas" },
  { href: "/finance/owner-bridge", label: "Jembatan Pemilik" },
  { href: "/personal/reports", label: "Laporan Pribadi" },
  { href: "/operations/production", label: "Produksi & Bahan" },
  { href: "/settings/system-status", label: "Status Sistem" },
  { href: "/invite", label: "Undang Anggota" },
];
