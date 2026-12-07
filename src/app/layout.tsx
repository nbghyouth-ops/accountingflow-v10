import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { DownloadProgressProvider } from "@/components/download-loader";
import { BrowserCapabilityNotice, NoscriptNotice } from "@/components/fallback/boundaries";
// R20-P3 3.4 (D-29) + R23-P7 (BF-087/CLS): huruf aplikasi di-self-host dari paket lokal
// (subset latin + latin-ext). Berkas WOFF2 disalin ke `public/fonts/` agar `@font-face`
// dapat memakai `font-display: optional` (lihat `globals.css`), sehingga webfont tidak
// menimpa teks setelah cat pertama — akar CLS 0,0886 yang terukur di matriks UI.
// Tidak ada permintaan ke CDN huruf mana pun — dijaga scan:outbound/test:egress.
import "./globals.css";

// Ikon/favicon/OG: berkas konvensi Next di `src/app/` (icon.png, apple-icon.png,
// favicon.ico, opengraph-image.png, twitter-image.png) — semuanya berasal dari paket
// aset merek Accounting Flow (lihat `src/components/brand/brand-config.ts`).
export const metadata: Metadata = {
  // Judul halaman sudah menuliskan "— Accounting Flow" sendiri (pola lama dipertahankan);
  // template judul tidak dipasang agar tidak menjadi "... · Accounting Flow · Accounting Flow".
  title: "Accounting Flow",
  description: "Platform pengelolaan bisnis terpadu: keuangan, penjualan, stok, klien, dan operasional.",
  applicationName: "Accounting Flow",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Accounting Flow",
    description: "Platform pengelolaan bisnis terpadu: keuangan, penjualan, stok, klien, dan operasional.",
    siteName: "Accounting Flow",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "var(--color-accent)",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        {/* Preload huruf latin: dengan `font-display: optional` huruf tersedia sebelum cat
            pertama pada kunjungan berikutnya, tanpa pergeseran tata letak (CLS). */}
        <link rel="preload" href="/fonts/outfit-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <NoscriptNotice />
        <BrowserCapabilityNotice />
        <DownloadProgressProvider>{children}</DownloadProgressProvider>
      </body>
    </html>
  );
}
