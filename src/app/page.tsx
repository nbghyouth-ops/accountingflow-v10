import Link from "next/link";
import { tr } from "@/lib/tr";
import { LandingPreview } from "@/components/landing-preview";
import { SignInPanel } from "@/components/sign-in-panel";

export const metadata = {
  title: "Accounting Flow — Keuangan bisnis & pribadi dalam satu dashboard",
  description:
    "Accounting Flow menyatukan penjualan, stok, keuangan, klien, dan laporan dalam satu dashboard dengan database Google Sheets & Apps Script pribadi di perangkat Anda.",
};

export default function Welcome() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-5 sm:h-20 sm:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--color-accent)]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-action)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 17l5-6 4 3 8-9" />
                <path d="M16 5h4v4" />
              </svg>
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[17px] font-bold tracking-tight text-ink sm:text-[19px]">{tr("Accounting Flow")}</span>
              <span className="block text-[10px] font-medium tracking-wide text-ink-2">by nbghstudio</span>
            </span>
          </Link>

          <nav aria-label={tr("Navigasi halaman awal")} className="ml-6 hidden items-center gap-6 md:flex">
            <a href="#fitur" className="text-[13.5px] font-medium text-ink-2 hover:text-ink">{tr("Fitur Utama")}</a>
            <a href="#fitur" className="text-[13.5px] font-medium text-ink-2 hover:text-ink">{tr("Keuangan Bisnis")}</a>
            <a href="#keamanan" className="text-[13.5px] font-medium text-ink-2 hover:text-ink">{tr("Keamanan")}</a>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <a href="#masuk" className="hidden min-h-[44px] items-center px-3 text-sm font-semibold text-ink sm:inline-flex">
              Buka App
            </a>
            <Link href="/onboarding" className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--color-action)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-action-hover)]">
              Mulai Sekarang
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="hero-glow">
          <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:gap-12 lg:py-16">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-2">
                <span aria-hidden className="h-2 w-2 rounded-full bg-[var(--color-action)]" />
                Platform keuangan bisnis &amp; pribadi terpadu
              </p>
              <h1 className="mt-4 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[44px] xl:text-[52px]">
                Kendalikan <span className="hl-periwinkle">arus kas</span> {tr("keuangan bisnis dan keuangan pribadi dalam satu dashboard.")}
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--color-body)] sm:text-[16.5px]">
                {tr("Penjualan, stok, pembelian, klien, dan laporan tersambung ke satu pembukuan. Setiap client memiliki salinan Google Sheets & Apps Script sendiri, dan seluruh data tersimpan aman di perangkat Anda.")}
              </p>

              <div id="masuk" className="mt-7 max-w-[520px] rounded-[24px] border border-line bg-[var(--color-surface-2)] p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[19px] font-bold tracking-tight text-ink">{tr("Mulai Workspace Anda")}</h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-ink-2">
                    <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--color-ok)]" />
                    Google Sheets + Lokal
                  </span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">
                  {tr("Tanpa login atau password rumit. Data langsung tersimpan di perangkat Anda dan tersinkron ke Google Spreadsheet pribadi Anda.")}
                </p>

                <SignInPanel next="/dashboard" />

                <div className="mt-5 flex gap-3 border-t border-line pt-4">
                  <span aria-hidden className="mt-0.5 text-ink-2">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" />
                      <path d="M9 12l2 2 4-4" />
                    </svg>
                  </span>
                  <p className="text-xs leading-relaxed text-ink-2">
                    {tr("Privasi 100% milik Anda: database tersimpan di perangkat Anda dan di salinan Google Sheets milik Anda sendiri.")}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative flex justify-center lg:justify-end">
              <div className="arch relative w-full max-w-[520px] px-4 pb-6 pt-12 sm:px-8 sm:pb-8 sm:pt-14">
                <LandingPreview />
              </div>
            </div>
          </div>
        </section>

        <section id="fitur" className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8 sm:py-14">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-2">{tr("Satu pembukuan, semua modul")}</p>
          <h2 className="mt-2 max-w-2xl text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">
            {tr("Semua catatan bisnis & pribadi terhubung ke Google Sheets Anda.")}
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              { tag: "KAS & JURNAL", title: "Pembukuan berpasangan otomatis", body: "Setiap transaksi pemasukan, pengeluaran, dan transfer membentuk jurnal seimbang serta memperbarui saldo kas secara langsung." },
              { tag: "PENJUALAN & STOK", title: "Faktur, kasir POS, dan persediaan", body: "Penjualan memotong stok, menghitung HPP, mencatat piutang atau pembayaran, dan menghasilkan bukti cetak PDF maupun XLSX." },
              { tag: "GOOGLE SHEETS SYNC", title: "Database pribadi tiap client", body: "Setiap client menyalin template Google Sheets & Apps Script ke akun Google miliknya sendiri—praktis, mandiri, dan aman." },
            ].map((c) => (
              <article key={c.tag} className="rounded-[20px] border border-line bg-white p-6">
                <span className="inline-block rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-on-accent)]">
                  {c.tag}
                </span>
                <h3 className="mt-3 text-[17px] font-bold tracking-tight text-ink">{c.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{c.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="keamanan" className="mx-auto max-w-[1240px] px-5 pb-12 sm:px-8">
          <div className="rounded-[24px] border border-line bg-[var(--color-surface-2)] p-6 sm:p-8">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-2">{tr("Arsitektur Mandiri")}</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-ink">{tr("Data bisnis Anda sepenuhnya di tangan Anda.")}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-2">
              {tr("Tidak ada server pusat yang mengintip data keuangan Anda. Seluruh data tersimpan di IndexedDB perangkat Anda dan disinkronkan langsung ke Google Spreadsheet milik Anda melalui Apps Script Web App Anda sendiri.")}
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-ink">
              <Link href="/guide" className="underline">{tr("Panduan Memulai")}</Link>
              <Link href="/legal/terms" className="underline">{tr("Syarat Layanan")}</Link>
              <Link href="/legal/privacy" className="underline">{tr("Kebijakan Privasi")}</Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
