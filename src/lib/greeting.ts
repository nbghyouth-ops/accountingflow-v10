/**
 * Sapaan Beranda (D-R26-2 §3.2): satu-satunya tempat aturan teks sapaan/subjudul
 * ditulis, supaya Beranda, editor Pengaturan, dan tinjauan menampilkan hal yang sama
 * (paritas teks, bukan hanya paritas angka).
 *
 * Aturan:
 *  - `{nama}` diisi nama panggilan pengguna (preferensi) atau nama depan akun;
 *  - `{bisnis}` diisi nama bisnis aktif;
 *  - tanpa nama sama sekali, sapaan jatuh ke "Halo!" / "Hello!" (bukan "Halo, !").
 */
export const DEFAULT_GREETING: Record<"id" | "en", string> = {
  id: "Halo, {nama}!",
  en: "Hello, {nama}!",
};

export const DEFAULT_SUBTITLE: Record<"id" | "en", string> = {
  id: "Ringkasan keuangan {bisnis} dalam satu tampilan.",
  en: "A summary of {bisnis} in one view.",
};

export const GREETING_MAX = 80;
export const DISPLAY_NAME_MAX = 40;
export const SUBTITLE_MAX = 140;

/** Isi pengganti `{nama}`/`{bisnis}` pada templat. Templat kosong → bawaan bahasa aktif. */
export function fillTemplate(tpl: string, vars: { name?: string; business?: string }): string {
  return tpl
    .replace(/\{nama\}/g, vars.name ?? "")
    .replace(/\{bisnis\}/g, vars.business ?? "");
}

/** Teks sapaan siap tampil untuk bahasa aktif. */
export function greetingText(
  lang: "id" | "en",
  prefs: { greeting?: string | null; displayName?: string | null; subtitle?: string | null },
  vars: { accountName?: string; business?: string },
): { greeting: string; subtitle: string } {
  const name = (prefs.displayName || vars.accountName?.trim().split(/\s+/)[0] || "").trim();
  const tpl = prefs.greeting?.trim() || DEFAULT_GREETING[lang];
  const subTpl = prefs.subtitle?.trim() || DEFAULT_SUBTITLE[lang];
  const greeting = name ? fillTemplate(tpl, { name, business: vars.business }) : lang === "en" ? "Hello!" : "Halo!";
  return { greeting, subtitle: fillTemplate(subTpl, { name, business: vars.business }) };
}

/** Validasi teks pengguna: polos (tanpa `<`/`>`), panjang terbatas. Kembalikan pesan galat atau "". */
export function validateIdentityText(raw: string, max: number, lang: "id" | "en" = "id"): string {
  const v = raw.trim();
  if (!v) return "";
  if (v.length > max) return lang === "en" ? `Maximum ${max} characters` : `Maksimal ${max} karakter`;
  if (/[<>]/.test(v)) return lang === "en" ? "Text cannot contain < or >" : "Teks tidak boleh memuat karakter < atau >";
  return "";
}
