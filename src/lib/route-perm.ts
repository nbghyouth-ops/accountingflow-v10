import { GROUPS } from "./navigation";
import type { Permission } from "./permissions";

/**
 * Peta path halaman -> izin baca modul (R29).
 *
 * Sebelum ini keputusan izin hanya ditegakkan di API: peran yang tidak punya
 * `purchasing:read` tetap bisa mengetik `/purchasing` di bilah alamat, halaman
 * merender penuh, lalu panel-panelnya menembak API dan menerima 403. Pengguna
 * melihat kotak galat dan konsol penuh "Failed to load resource".
 *
 * Sumber tunggal tetap `navigation.ts` (izin yang sama yang menyembunyikan menu),
 * jadi tidak ada daftar izin kedua yang bisa menyimpang. Pencocokan memakai
 * prefiks segmen terpanjang: `/reports/export` memakai aturan eksplisitnya bila
 * ada, jika tidak mewarisi `/reports`.
 */
const RULES: ReadonlyArray<{ href: string; perm: Permission }> = GROUPS.flatMap((g) => g.items)
  .filter((item): item is typeof item & { perm: Permission } => Boolean(item.perm))
  .map((item) => ({ href: item.href, perm: item.perm }))
  .sort((a, b) => b.href.length - a.href.length);

export function requiredPermForPath(pathname: string): Permission | null {
  const path = (pathname.split("?")[0] ?? "").replace(/\/+$/, "") || "/";
  for (const rule of RULES) {
    if (path === rule.href || path.startsWith(`${rule.href}/`)) return rule.perm;
  }
  return null;
}
