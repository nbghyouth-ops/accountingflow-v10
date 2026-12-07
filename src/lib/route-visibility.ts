import { FEATURES } from "./feature-registry";

/**
 * Penegakan status `HIDDEN` (BF-068).
 *
 * Registri fitur menyatakan bahwa rute `HIDDEN` adalah halaman yang sudah dibangun
 * tetapi **tidak boleh** dijangkau pengguna (tidak tertaut dari navigasi/pencarian).
 * Sebelum R29 status itu hanya deklaratif: halaman tetap terbuka bila alamatnya
 * diketik langsung. Modul ini menutup celah tersebut:
 *
 *  - `src/proxy.ts` menitipkan pathname permintaan pada header `x-bf-pathname`;
 *  - `src/app/(app)/layout.tsx` memanggil `notFound()` bila `isHiddenRequest()`
 *    menyatakan path itu `HIDDEN`, sehingga jawabannya **404 dari server** dengan
 *    halaman 404 aplikasi (bukan 200 berisi halaman tersembunyi).
 *
 * Pola rute memakai sintaks registri: `[id]` satu segmen, `[...slug]` banyak segmen.
 */

export const HIDDEN_PATH_HEADER = "x-bf-pathname";

/** Ubah pola rute registri menjadi RegExp utuh (^…$). */
export function routeToRegExp(route: string): RegExp {
  if (route === "/") return /^\/$/;
  const escaped = route
    .split("/")
    .filter((segment, index) => !(index === 0 && segment === ""))
    .map((segment) => {
      if (/^\[\.\.\.[^\]]+\]$/.test(segment)) return "(?:/[^/]+)+";
      if (/^\[[^\]]+\]$/.test(segment)) return "/[^/]+";
      return `/${segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`;
    })
    .join("");
  // Rute akar sudah ditangani di atas; sisanya selalu berawalan "/".
  return new RegExp(`^${escaped}/?$`);
}

/** Daftar pola rute berstatus `HIDDEN` (dibaca dari registri, bukan ditulis ulang). */
export const HIDDEN_ROUTES: readonly string[] = FEATURES.filter((f) => f.status === "HIDDEN").map((f) => f.route);

const HIDDEN_PATTERNS = HIDDEN_ROUTES.map(routeToRegExp);

/** `true` bila path termasuk rute `HIDDEN` pada registri. */
export function isHiddenRoute(path: string, patterns: readonly RegExp[] = HIDDEN_PATTERNS): boolean {
  return patterns.some((re) => re.test(path));
}

/** Dipakai layout server: baca pathname titipan proxy lalu putuskan 404. */
export function isHiddenRequest(headers: { get(name: string): string | null }): boolean {
  const path = headers.get(HIDDEN_PATH_HEADER);
  return Boolean(path) && isHiddenRoute(path as string);
}
