import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { LEGAL_UPDATED, LEGAL_CONTACT_WHATSAPP, type LegalLang, type LegalSection } from "@/lib/legal-content";

/**
 * D-R27-2 · Kerangka halaman legal PUBLIK (tanpa data, tanpa sesi).
 *
 * Dipakai `/legal/terms` dan `/legal/privacy`. Tidak menyentuh basis data sama sekali:
 * halaman ini harus dapat dibuka Google (maupun manusia) kapan pun, termasuk sebelum
 * lisensi aktif, karena URL-nya ditautkan dari layar persetujuan Google OAuth.
 */
export function LegalDocView({
  lang,
  title,
  intro,
  sections,
}: {
  lang: LegalLang;
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  const L = (id: string, en: string) => (lang === "en" ? en : id);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <BrandLogo variant="full" size="md" />
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary-deep"
        >
          ← {L("Kembali", "Back")}
        </Link>
      </div>
      <h1 className="text-[30px] font-bold text-ink">{title}</h1>
      <p className="mt-1 text-xs text-ink-2">
        {L("Terakhir diperbarui", "Last updated")}: {LEGAL_UPDATED[lang]}
      </p>
      <p className="mb-6 mt-3 text-sm text-ink-2">{intro}</p>
      {sections.map((s) => (
        <section key={s.heading} className="mt-6">
          <h2 className="text-lg font-semibold text-ink">{s.heading}</h2>
          {s.body.map((p, i) => (
            <p key={`${s.heading}-${i}`} className="mt-2 text-sm leading-relaxed text-ink-2">
              {p}
            </p>
          ))}
        </section>
      ))}
      <footer className="mt-10 border-t border-line pt-6 text-sm text-ink-2">
        <p>{L("Pertanyaan atau permintaan data?", "Questions or a data request?")}</p>
        <a
          href={LEGAL_CONTACT_WHATSAPP}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-[44px] items-center font-semibold text-primary-deep"
        >
          WhatsApp +62 897-9533-344
        </a>
        <p className="mt-3 text-xs">
          {L(
            "Halaman ini dapat dibuka tanpa masuk, sehingga aman ditautkan dari layar persetujuan Google.",
            "This page opens without signing in, so it is safe to link from Google's consent screen.",
          )}
        </p>
      </footer>
    </main>
  );
}
