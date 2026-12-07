"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `true` hanya setelah hidrasi di peramban, `false` saat render server dan hidrasi awal.
 *
 * Dipakai untuk teks yang diterjemahkan `tr()`: modul server selalu berbahasa `id`,
 * sehingga teks hasil `tr()` di HTML pertama berbahasa Indonesia. Menundanya sampai
 * hidrasi membuat cat pertama bebas teks bahasa salah (BF-127) tanpa `setState` di
 * dalam efek (dilarang `react-hooks/set-state-in-effect`).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
