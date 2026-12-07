"use client";

import { tr } from "@/lib/tr";
import { useLang } from "./lang-provider";

/**
 * Terjemahan teks UI yang ikut berlangganan konteks bahasa (REG-01).
 *
 * `tr()` membaca bahasa aktif dari variabel modul yang disetel `LangProvider`.
 * Komponen dalam subtree halaman tidak dirender ulang saat preferensi pengguna
 * (en) tiba setelah render pertama, sehingga teksnya tertinggal dalam bahasa
 * awal. Hook ini berlangganan konteks agar komponen akar selalu benar.
 */
export function useTx(): (id: string) => string {
  useLang();
  return tr;
}
