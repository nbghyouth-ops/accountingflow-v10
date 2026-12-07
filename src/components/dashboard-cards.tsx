"use client";

/**
 * R26 — kartu Beranda tambahan (D-R26-2). Semua angka berasal dari SATU endpoint
 * `GET /v6/dashboard/summary` (lihat docs/design/R26_BERANDA.md).
 *
 * Setiap kartu menerima `group` berbentuk `{ ok:true, ... }` atau `{ ok:false, error }`:
 * kartu yang gagal menampilkan pesan + tombol "Coba lagi" (memuat ulang ringkasan) tanpa
 * menjatuhkan kartu lain. Tidak ada angka contoh: bila kosong, tampil ajakan nyata.
 */
import Link from "next/link";
import { tr } from "@/lib/tr";
import { Badge, Card, Empty } from "@/components/ui";
import { formatMoney } from "@/lib/money";

export type Group = { ok: boolean; error?: string } & Record<string, unknown>;
export type Summary = {
  from: string;
  to: string;
  currency: string;
  mode: "simple" | "advanced";
  groups: Record<string, Group | undefined>;
  activity: (Group & { items?: ActivityItem[]; nextCursor?: string | null }) | null;
};

export type ActivityItem = {
  id: string;
  action: string;
  resource: string | null;
  resourceId: string | null;
  operator: string | null;
  createdAt: string;
  deviceName: string | null;
};

export const money = (v: unknown, cur: string) => formatMoney(String(v ?? 0), cur);
const num = (v: unknown) => Number(v ?? 0);

/** Label manusiawi untuk aksi audit (bukan `sale.recorded` mentah). */
export function activityText(a: ActivityItem, lang: "id" | "en"): string {
  const who = a.operator ?? (lang === "en" ? "Someone" : "Seseorang");
  const map: Record<string, [string, string]> = {
    "sale.recorded": ["mencatat penjualan", "recorded a sale"],
    "sale.checkout": ["mencatat penjualan", "recorded a sale"],
    "transaction.posted": ["memposting transaksi", "posted a transaction"],
    "transaction.draft": ["menyimpan draf transaksi", "saved a transaction draft"],
    "transaction.pending_approval": ["mengajukan persetujuan transaksi", "submitted a transaction for approval"],
    "transaction.reversed": ["membalik transaksi", "reversed a transaction"],
    "invoice.payment": ["mencatat pembayaran faktur", "recorded an invoice payment"],
    "stock.adjust": ["menyesuaikan stok", "adjusted stock"],
    "po.receive": ["menerima barang pembelian", "received a purchase"],
    "create": ["membuat data", "created a record"],
    "update": ["mengubah data", "updated a record"],
    "workspace.create": ["membuat bisnis", "created the business"],
    "dashboard_prefs": ["mengubah tampilan Beranda", "changed dashboard preferences"],
    // BF-164: peristiwa pairing perangkat tampil mentah ("Sesorang pairing.redeem") di Beranda.
    "pairing.redeem": ["menghubungkan perangkat", "linked a device"],
  };
  const verb = map[a.action]?.[lang === "en" ? 1 : 0] ?? (lang === "en" ? a.action : a.action);
  // Nama objek manusiawi (bukan nama tabel internal).
  const res: Record<string, [string, string]> = {
    sale: ["penjualan", "sale"],
    invoice: ["faktur", "invoice"],
    finance_transaction: ["transaksi keuangan", "finance transaction"],
    transaction: ["transaksi", "transaction"],
    product: ["produk", "product"],
    products: ["produk", "products"],
    client: ["klien", "client"],
    document: ["dokumen", "document"],
    workspace: ["bisnis", "business"],
    dashboard_prefs: ["tampilan Beranda", "dashboard preferences"],
    device: ["perangkat", "device"],
  };
  const label = a.resource ? res[a.resource]?.[lang === "en" ? 1 : 0] : null;
  return `${who} ${verb}${label ? ` · ${label}` : ""}`;
}

/** Tautan objek audit ke halaman nyata (hanya bila masih relevan). */
export function activityHref(a: ActivityItem): string | null {
  if (a.action.startsWith("sale.")) return "/sales";
  if (a.action.startsWith("transaction.") || a.action === "invoice.payment") return "/finance";
  if (a.action === "stock.adjust") return "/products";
  if (a.action === "po.receive") return "/purchasing";
  return null;
}

type CardShellProps = {
  title: string;
  desc?: string;
  group?: Group;
  onRetry: () => void;
  href?: string;
  children: React.ReactNode;
};

/** Pembungkus kartu: menangani `{ok:false}` (galat per kartu) + tautan "Lihat semua". */
export function GroupCard({ title, desc, group, onRetry, href, children }: CardShellProps) {
  return (
    <Card
      title={title}
      desc={desc}
      actions={
        href ? (
          <Link href={href} className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink underline">
            {tr("Lihat semua")}
          </Link>
        ) : undefined
      }
    >
      {group && !group.ok ? (
        <div className="rounded-2xl border border-line bg-surface p-4 text-sm">
          <p className="font-semibold text-ink">{tr("Kartu ini gagal dimuat.")}</p>
          <p className="mt-1 text-xs text-ink-2">
            {tr("Kode")}: {group.error ?? "unavailable"}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink"
          >
            {tr("Coba lagi")}
          </button>
        </div>
      ) : (
        children
      )}
    </Card>
  );
}

export function EmptyReal({ title, hint, action }: { title: string; hint: string; action?: React.ReactNode }) {
  return <Empty title={title} hint={hint} action={action} />;
}

export { num, Badge };

type Props = { summary: Summary; onRetry: () => void };

/** Kartu laba-rugi ringkas + tren. Label beban memakai istilah "Beban" (bukan "pengeluaran"). */
function ProfitCard({ summary, onRetry }: Props) {
  const g = summary.groups.profit;
  const cur = summary.currency;
  const trend = (g?.trend ?? {}) as { percent?: number | null; reason?: string | null };
  return (
    <GroupCard title={tr("Laba rugi ringkas")} desc={`${summary.from} — ${summary.to}`} group={g} onRetry={onRetry} href="/reports/profit-loss">
      <dl className="grid gap-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-2">{tr("Pendapatan")}</dt>
          <dd className="tnum font-semibold text-ink">{money(g?.revenue, cur)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-2">{tr("Beban")}</dt>
          <dd className="tnum font-semibold text-ink">{money(g?.expense, cur)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-divider pt-2">
          <dt className="font-semibold text-ink">{tr("Laba bersih")}</dt>
          <dd className="tnum font-semibold text-ink">{money(g?.net, cur)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[11px] text-ink-2">
        {trend.percent === null || trend.percent === undefined
          ? `${tr("Tren: N/A")} — ${tr(trend.reason === "no_previous_data" ? "belum ada data periode sebelumnya" : "belum ada data pada periode ini")}`
          : `${tr("Tren pendapatan")}: ${trend.percent > 0 ? "+" : ""}${trend.percent}%`}
      </p>
    </GroupCard>
  );
}

function ReceivableCard({ summary, onRetry }: Props) {
  const g = summary.groups.receivables;
  const cur = summary.currency;
  const ar = (g?.receivable ?? {}) as { count?: number; open?: string; overdue?: string; overdueCount?: number };
  const ap = (g?.payable ?? {}) as { count?: number; open?: string };
  return (
    <GroupCard title={tr("Piutang & tagihan jatuh tempo")} group={g} onRetry={onRetry} href="/sales">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-surface p-3">
          <p className="text-[11.5px] font-semibold text-ink-2">{tr("Piutang terbuka")}</p>
          <p className="tnum mt-1 text-lg font-semibold text-ink">{money(ar.open, cur)}</p>
          <p className="mt-0.5 text-[11.5px] text-ink-2">
            {num(ar.count)} {tr("faktur")} · {num(ar.overdueCount)} {tr("jatuh tempo")} ({money(ar.overdue, cur)})
          </p>
        </div>
        <div className="rounded-2xl bg-surface p-3">
          <p className="text-[11.5px] font-semibold text-ink-2">{tr("Utang supplier")}</p>
          <p className="tnum mt-1 text-lg font-semibold text-ink">{money(ap.open, cur)}</p>
          <p className="mt-0.5 text-[11.5px] text-ink-2">
            {num(ap.count)} {tr("tagihan belum lunas")} · {num(g?.pendingApprovals)} {tr("menunggu persetujuan")}
          </p>
        </div>
      </div>
    </GroupCard>
  );
}

function LowStockCard({ summary, onRetry }: Props) {
  const g = summary.groups.lowStock;
  const items = (g?.items ?? []) as { id: string; name: string; onHand: string; reorder: string }[];
  return (
    <GroupCard title={tr("Stok menipis")} desc={`${tr("Ambang")} ${String(g?.threshold ?? "—")}`} group={g} onRetry={onRetry} href="/products">
      {items.length === 0 ? (
        <p className="rounded-2xl bg-surface px-4 py-5 text-center text-sm text-ink-2">
          {tr("Tidak ada produk di bawah ambang.")}
        </p>
      ) : (
        <ul className="divide-y divide-divider">
          {items.slice(0, 5).map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate text-ink" title={p.name}>{p.name}</span>
              <span className="tnum shrink-0 text-ink-2">
                {p.onHand} / {p.reorder}
              </span>
            </li>
          ))}
        </ul>
      )}
    </GroupCard>
  );
}

function ImportsCard({ summary, onRetry }: Props) {
  const g = summary.groups.imports;
  const items = (g?.items ?? []) as { id: string; filename: string; state: string; total: number; invalid: number; kind: string }[];
  return (
    <GroupCard title={tr("Impor terakhir")} desc={`${num(g?.running)} ${tr("job berjalan")}`} group={g} onRetry={onRetry} href="/import">
      {items.length === 0 ? (
        <EmptyReal title={tr("Belum ada impor")} hint={tr("Unggah laporan marketplace/bank pertama Anda.")} />
      ) : (
        <ul className="divide-y divide-divider">
          {items.slice(0, 4).map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate text-ink" title={j.filename}>{j.filename}</span>
              <span className="flex shrink-0 items-center gap-2">
                {num(j.invalid) > 0 && <Badge tone="warn">{num(j.invalid)} {tr("ditolak")}</Badge>}
                <Badge status={j.state} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </GroupCard>
  );
}

function ReconciliationCard({ summary, onRetry }: Props) {
  const g = summary.groups.reconciliation;
  return (
    <GroupCard title={tr("Rekonsiliasi belum cocok")} group={g} onRetry={onRetry} href="/bank">
      <p className="text-sm text-ink">
        <span className="tnum text-2xl font-semibold">{num(g?.unmatched)}</span>{" "}
        {tr("baris mutasi bank belum memiliki pasangan.")}
      </p>
    </GroupCard>
  );
}

function DocumentsCard({ summary, onRetry }: Props) {
  const g = summary.groups.documents;
  const items = (g?.items ?? []) as { id: string; kind: string; number: string; issuedAt: string }[];
  return (
    <GroupCard title={tr("Dokumen bernomor terakhir")} group={g} onRetry={onRetry} href="/documents">
      {items.length === 0 ? (
        <EmptyReal title={tr("Belum ada dokumen terbit")} hint={tr("Terbitkan faktur atau kuitansi dari Penjualan.")} />
      ) : (
        <ul className="divide-y divide-divider">
          {items.slice(0, 4).map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="tnum min-w-0 truncate font-semibold text-ink">{d.number}</span>
              <Badge status={d.kind} />
            </li>
          ))}
        </ul>
      )}
    </GroupCard>
  );
}

function VouchersCard({ summary, onRetry }: Props) {
  const g = summary.groups.vouchers;
  const items = (g?.items ?? []) as { code: string; remaining: number | null; validTo: string }[];
  return (
    <GroupCard title={tr("Voucher aktif")} desc={`${num(g?.count)} ${tr("voucher")} · ${num(g?.quotaRemaining)} ${tr("sisa kuota")}`} group={g} onRetry={onRetry} href="/marketing/vouchers">
      {items.length === 0 ? (
        <EmptyReal title={tr("Belum ada voucher aktif")} hint={tr("Buat voucher di modul Pemasaran.")} />
      ) : (
        <ul className="divide-y divide-divider">
          {items.slice(0, 4).map((v) => (
            <li key={v.code} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="tnum min-w-0 truncate font-semibold text-ink">{v.code}</span>
              <span className="shrink-0 text-[11.5px] text-ink-2">
                {v.remaining === null ? tr("Tanpa batas") : `${v.remaining} ${tr("tersisa")}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </GroupCard>
  );
}

function AgendaCard({ summary, onRetry }: Props) {
  const g = summary.groups.agenda;
  const bookings = (g?.bookings ?? []) as { id: string; startsAt: string; note: string | null }[];
  const tasks = (g?.tasks ?? []) as { id: string; title: string; dueDate: string }[];
  const open = (g?.openTasks ?? {}) as { open?: number; overdue?: number };
  return (
    <GroupCard
      title={tr("Pesanan & tugas mendatang")}
      desc={`${num(open.open)} ${tr("tugas terbuka")} · ${num(open.overdue)} ${tr("lewat tenggat")}`}
      group={g}
      onRetry={onRetry}
      href="/tasks"
    >
      {bookings.length + tasks.length === 0 ? (
        <EmptyReal title={tr("Tidak ada agenda 7 hari ke depan")} hint={tr("Booking dan tugas berjangka akan muncul di sini.")} />
      ) : (
        <ul className="divide-y divide-divider">
          {bookings.slice(0, 3).map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate text-ink">{b.note || tr("Booking")}</span>
              <span className="shrink-0 text-[11.5px] text-ink-2">{b.startsAt.slice(0, 10)}</span>
            </li>
          ))}
          {tasks.slice(0, 3).map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate text-ink">{t.title}</span>
              <span className="shrink-0 text-[11.5px] text-ink-2">{t.dueDate}</span>
            </li>
          ))}
        </ul>
      )}
    </GroupCard>
  );
}

function ChannelsCard({ summary, onRetry }: Props) {
  const g = summary.groups.channels;
  const cur = summary.currency;
  const items = (g?.items ?? []) as { id: string; name: string; gross: string; fee: string; net: string }[];
  return (
    <GroupCard title={tr("Marketplace per kanal")} desc={tr("Bruto · biaya · bersih")} group={g} onRetry={onRetry} href="/reports/marketplace-performance">
      {items.length === 0 ? (
        <EmptyReal title={tr("Belum ada settlement pada periode ini")} hint={tr("Impor laporan settlement marketplace untuk melihat angka per kanal.")} />
      ) : (
        <ul className="divide-y divide-divider">
          {items.slice(0, 4).map((c) => (
            <li key={c.id} className="py-2 text-sm">
              <p className="min-w-0 truncate font-semibold text-ink">{c.name}</p>
              <p className="tnum mt-0.5 text-[11.5px] text-ink-2">
                {money(c.gross, cur)} · −{money(c.fee, cur)} · <span className="font-semibold text-ink">{money(c.net, cur)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </GroupCard>
  );
}

/** Semua kartu tambahan; urutan mengikuti docs/design/R26_BERANDA.md §2. */
export function DashboardExtraCards({ summary, onRetry }: Props) {
  const advanced = summary.mode === "advanced";
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      <ProfitCard summary={summary} onRetry={onRetry} />
      <ReceivableCard summary={summary} onRetry={onRetry} />
      <LowStockCard summary={summary} onRetry={onRetry} />
      <ImportsCard summary={summary} onRetry={onRetry} />
      <DocumentsCard summary={summary} onRetry={onRetry} />
      <AgendaCard summary={summary} onRetry={onRetry} />
      <ChannelsCard summary={summary} onRetry={onRetry} />
      {advanced && <ReconciliationCard summary={summary} onRetry={onRetry} />}
      {advanced && <VouchersCard summary={summary} onRetry={onRetry} />}
    </div>
  );
}