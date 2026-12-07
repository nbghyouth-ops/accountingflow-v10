/**
 * Kamus istilah mode (R20_SPEC §(c), P3-UI 3.3).
 *
 * Mode Sederhana memakai istilah kerja sehari-hari; Mode Lanjutan memakai istilah akuntansi
 * baku. Label DAN tes membaca dari kamus yang SAMA sehingga tidak ada dua sumber kebenaran.
 * Hanya MENGGANTI TEKS — tidak mengubah rute, izin, atau data.
 */
import type { ModeTier } from "./mode-profile";

export type Lang = "id" | "en";

type TermPair = { id: [string, string]; en: [string, string] };

/**
 * Setiap entri: `[istilah Mode Sederhana, istilah Mode Lanjutan]`.
 * Kunci bersifat stabil (dipakai kode & tes), bukan teks yang tampil.
 */
export const MODE_TERMS: Record<string, TermPair> = {
  ledger: { id: ["Catatan transaksi", "Jurnal umum"], en: ["Transaction log", "General journal"] },
  chartOfAccounts: { id: ["Daftar akun", "Bagan akun (COA)"], en: ["Account list", "Chart of accounts (COA)"] },
  trialBalance: { id: ["Ringkasan saldo", "Neraca saldo"], en: ["Balance summary", "Trial balance"] },
  periodClose: { id: ["Tutup buku", "Penutupan periode"], en: ["Close books", "Period close"] },
  reconciliation: { id: ["Cocokkan bank", "Rekonsiliasi bank"], en: ["Match bank", "Bank reconciliation"] },
  depreciation: { id: ["Penyusutan barang", "Penyusutan aset"], en: ["Item depreciation", "Asset depreciation"] },
  accrual: { id: ["Beban berjalan", "Akrual"], en: ["Running expense", "Accrual"] },
  journalEntry: { id: ["Catatan", "Entri jurnal"], en: ["Entry", "Journal entry"] },
  receivable: { id: ["Belum dibayar klien", "Piutang usaha"], en: ["Unpaid by client", "Accounts receivable"] },
  payable: { id: ["Belum dibayar ke pemasok", "Utang usaha"], en: ["Unpaid to supplier", "Accounts payable"] },
  cashFlow: { id: ["Aliran uang", "Arus kas"], en: ["Money flow", "Cash flow"] },
  income: { id: ["Uang masuk", "Pendapatan"], en: ["Money in", "Revenue"] },
  expense: { id: ["Uang keluar", "Beban"], en: ["Money out", "Expense"] },
  profit: { id: ["Untung", "Laba bersih"], en: ["Profit", "Net profit"] },
  valuation: { id: ["Nilai barang", "Valuasi persediaan"], en: ["Item value", "Inventory valuation"] },
  overhead: { id: ["Biaya operasional", "Overhead"], en: ["Operating cost", "Overhead"] },
};

/** Apakah kunci istilah dikenal (tes menjaga daftar ini tetap konsisten). */
export function hasModeTerm(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(MODE_TERMS, key);
}

/**
 * Istilah untuk sebuah kunci pada bahasa & mode tertentu.
 * Bahasa tak dikenal jatuh ke `id`; kunci tak dikenal mengembalikan `fallback` apa adanya
 * (bukan mengarang istilah).
 */
export function modeTerm(key: string, lang: Lang, mode: ModeTier, fallback: string): string {
  const pair = MODE_TERMS[key];
  if (!pair) return fallback;
  const table = lang === "en" ? pair.en : pair.id;
  return mode === "advanced" ? table[1] : table[0];
}

/** Daftar kunci istilah (untuk pengujian kelengkapan). */
export const MODE_TERM_KEYS: string[] = Object.keys(MODE_TERMS);
