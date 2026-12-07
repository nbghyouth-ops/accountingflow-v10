"use client";

import Link from "next/link";
import { tr } from "@/lib/tr";
import { Card } from "@/components/ui";
import type { QuickLink } from "@/lib/quick-links";

/**
 * Pintasan ke halaman yang sah (REAL) tetapi tidak punya tempat alami di navigasi utama.
 * Tanpa ini, gerbang penyelesaian §10(h) menganggap halaman tersebut tidak dapat dijangkau.
 */
export function QuickLinks({
  title,
  desc,
  items,
}: {
  title: string;
  desc?: string;
  items: readonly QuickLink[];
}) {
  return (
    <Card title={title} desc={desc}>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              // 48 px (bukan tepat 44 px): target sentuh 44 px berada di ambang sub-piksel
              // saat zoom/DPI peramban membulatkan tata letak, sehingga terukur 43,99 px
              // dan gagal gerbang WCAG 2.5.8. 48 px memberi margin nyata tanpa mengubah
              // tampilan lain (token warna/tipe tetap).
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface"
            >
              <span>{tr(i.label)}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
