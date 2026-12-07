"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { tr } from "@/lib/tr";

export default function InvitePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4 py-8">
      <div className="w-full max-w-md rounded-[24px] border border-line bg-white p-6 text-center shadow-pop">
        <div className="mb-4 flex justify-center">
          <BrandLogo variant="full" size="md" />
        </div>
        <h1 className="text-xl font-bold text-ink">{tr("Akses Google Sheets Mandiri")}</h1>
        <p className="mt-2 text-sm text-ink-2">
          {tr("Setiap client menggunakan salinan Google Spreadsheet & Apps Script sendiri. Untuk menghubungkan perangkat lain ke spreadsheet Anda, tempel URL Web App Apps Script di halaman Masuk / Pengaturan.")}
        </p>
        <Link
          href="/sign-in"
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--color-action)] px-6 text-sm font-semibold text-white"
        >
          {tr("Hubungkan Google Sheets")}
        </Link>
      </div>
    </main>
  );
}
