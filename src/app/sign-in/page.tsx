import Link from "next/link";
import { tr } from "@/lib/tr";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { SignInPanel } from "@/components/sign-in-panel";

export const metadata = { title: "Buka Workspace — Accounting Flow" };

export default function SignInPage() {
  return (
    <main className="min-h-dvh bg-white">
      <div className="mx-auto grid min-h-dvh max-w-[1240px] items-stretch gap-0 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 lg:py-10">
        <section className="flex flex-col justify-center" aria-labelledby="signin-title">
          <div className="w-full max-w-[460px]">
            <Link href="/" aria-label={tr("Kembali ke halaman awal Accounting Flow")}>
              <BrandLogo variant="full" size="xl" priority />
            </Link>
            <h1 id="signin-title" className="mt-7 text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[30px]">
              {tr("Buka Workspace Anda")}
            </h1>
            <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">
              {tr("Mulai pembukuan baru di perangkat ini atau hubungkan salinan Google Spreadsheet & Apps Script milik Anda untuk memulihkan data.")}
            </p>

            <div className="mt-6 rounded-[24px] border border-line bg-[var(--color-surface-2)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold text-ink">{tr("Akses Workspace")}</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-ink-2">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--color-ok)]" />
                  Google Sheets + Lokal
                </span>
              </div>
              <SignInPanel next="/dashboard" />
            </div>

            <p className="mt-5 text-center text-xs text-ink-2">
              {tr("Belum punya workspace?")}{" "}
              <Link href="/onboarding" className="font-semibold text-ink underline">
                Siapkan bisnis baru
              </Link>
            </p>
          </div>
        </section>

        <aside className="hidden lg:flex lg:items-center">
          <div className="arch relative w-full overflow-hidden px-9 pb-10 pt-16">
            <div className="relative mx-auto max-w-[360px] rounded-[24px] bg-white/80 p-5">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--color-on-accent)]">{tr("Yang Anda dapatkan")}</p>
              <ul className="mt-3 space-y-2.5 text-[13.5px] text-ink">
                {[
                  "Satu tempat untuk penjualan, stok, kas, dan laporan.",
                  "Seluruh data tersimpan di perangkat Anda & Google Sheets pribadi.",
                  "PIN opsional di perangkat untuk privasi tambahan.",
                ].map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-action)]" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <p className="relative mt-6 text-center text-[11.5px] font-medium text-[var(--color-on-accent)]">
              {tr("Tanpa login Google atau password pusat — 100% kendali Anda.")}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
