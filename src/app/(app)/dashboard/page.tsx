"use client";

import { tr } from "@/lib/tr";
import Link from "next/link";
import { useState } from "react";
import { DualBarChart, SplineAreaChart } from "@/components/charts";
import { Reveal } from "@/components/motion";
import { downloadFinanceTemplateExcel } from "@/lib/excel-export";
import { QuickTx } from "@/components/quick-tx";
import { QuickLinks } from "@/components/quick-links";
import { ADVANCED_LINKS } from "@/lib/quick-links";
import { useBiz } from "@/components/shell";
import { useLang } from "@/components/lang-provider";
import { Badge, Button, Card, DataTable, Empty, ErrorBox, Kpi, Loading, PageHeader, Tabs, TextField } from "@/components/ui";
import { api, downloadCsv, fmtDateTime, toInputDate, useApi } from "@/lib/client";
import { formatMoney } from "@/lib/money";
import { greetingText } from "@/lib/greeting";
import { modeTerm } from "@/lib/mode-terms";
// R26: kartu tambahan dari endpoint agregat + jumlah materi Pusat Belajar dari SUMBER konten
// (bukan angka tetap "Enam materi singkat" yang usang).
import { activityHref, activityText, DashboardExtraCards } from "@/components/dashboard-cards";
import { DashboardAdvanced } from "@/components/dashboard-advanced";
import { DashboardPersonal } from "@/components/dashboard-personal";
import { LEARN_LESSONS } from "@/content/learn";

const ACTION_LABEL: Record<string, string> = {
  "transaction.posted": "Transaksi diposting",
  "transaction.draft": "Draf transaksi",
  "transaction.pending_approval": "Menunggu persetujuan",
  "transaction.reversed": "Transaksi dibalik",
  "sale.recorded": "Penjualan dicatat",
  "sale.checkout": "Penjualan (catatan lama)", // nilai lama pada baris audit yang sudah ada
  create: "Data dibuat",
  update: "Data diubah",
  "invoice.payment": "Pembayaran faktur",
  "po.receive": "Penerimaan barang",
  "stock.adjust": "Penyesuaian stok",
  "workspace.create": "Bisnis dibuat",
};

function icon(path: React.ReactNode) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {path}
    </svg>
  );
}
const WalletIcon = () => icon(<><path d="M3 7a2 2 0 012-2h14a2 2 0 012 2v2h-4a3 3 0 000 6h4v2a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" /><circle cx="17" cy="12" r="1" /></>);
const TrendUpIcon = () => icon(<><path d="M3 17l6-6 4 4 8-8" /><path d="M17 7h4v4" /></>);
const ReceiptIcon = () => icon(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9 8h6M9 12h6M9 16h4" /></>);
const ScaleIcon = () => icon(<><path d="M12 3v18M5 21h14M4 8l3 6a3 3 0 01-6 0l3-6zm16 0l3 6a3 3 0 01-6 0l3-6zM4 8h16" /></>);
const ArrowUpRight = () => icon(<><path d="M7 17L17 7M9 7h8v8" /></>);
const ArrowDownLeft = () => icon(<><path d="M17 7L7 17M15 17H7V9" /></>);
const SwapIcon = () => icon(<><path d="M4 8h13l-3-3M20 16H7l3 3" /></>);

export default function Dashboard() {
  const biz = useBiz();
  const lang = useLang();
  // R30/WP-B: istilah awam di Mode Sederhana, istilah akuntansi di Mode Lanjutan.
  // Hanya teks label; angka dan kueri tidak berubah.
  const term = (key: string, fallback: string) => modeTerm(key, lang, biz.mode, fallback);
  const labelIncome = term("income", tr("Pemasukan"));
  const labelExpense = term("expense", tr("Pengeluaran"));
  const labelReceivable = term("receivable", tr("Piutang usaha"));
  const labelPayable = term("payable", tr("Utang usaha"));
  // Rentang kosong = "pakai rentang tersimpan pengguna" (server yang memutuskan, D-R26-2 §5).
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState("overview");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  // R26 (D-R26-2): SATU permintaan agregat untuk seluruh kartu Beranda.
  // BF-162: mode tampilan (localStorage, per peramban) diteruskan sebagai petunjuk agar
  // perangkat pairing juga menyembunyikan kartu Lanjutan — server tetap memutuskan kartu
  // mana yang berhak dilihat berdasarkan izin peran, bukan dari petunjuk ini.
  const summaryQuery = new URLSearchParams();
  if (from && to) {
    summaryQuery.set("from", from);
    summaryQuery.set("to", to);
  }
  summaryQuery.set("mode", biz.mode);
  const { data: summary, error, loading, reload } = useApi<any>(
    `/v6/dashboard/summary?${summaryQuery.toString()}`,
  );
  const canFinance = biz.can("finance:read");
  const canPersonal = biz.can("personal:read");
  const txApi = useApi<any>(tab === "finance" && canFinance ? "/finance/transactions?limit=8" : null);
  const [qt, setQt] = useState(false);
  // Umpan aktivitas: 20 butir pertama dari ringkasan, "Muat lebih banyak" memakai cursor.
  const [actExtra, setActExtra] = useState<any[]>([]);
  const [actCursor, setActCursor] = useState<string | null | undefined>(undefined);
  const [actBusy, setActBusy] = useState(false);

  const cur = biz.currency;
  const g = summary?.groups ?? {};
  // Bentuk data lama dipertahankan agar kartu yang sudah ditinjau tidak berubah tata letak.
  const fin = summary && (g.cash || g.profit)
    ? {
        cashTotal: g.cash?.total ?? "0",
        income: g.profit?.revenue ?? "0",
        expense: g.profit?.expense ?? "0",
        netCashflow: g.profit?.net ?? "0",
        receivables: { v: g.receivables?.receivable?.open ?? "0", n: g.receivables?.receivable?.count ?? 0 },
        payables: { v: g.receivables?.payable?.open ?? "0", n: g.receivables?.payable?.count ?? 0 },
        pendingApprovals: g.receivables?.pendingApprovals ?? 0,
        budget: g.profit?.budget ?? { budget: "0", actual: "0" },
        series: g.profit?.series ?? [],
      }
    : null;
  const data = summary
    ? {
        ...summary,
        sales: g.sales ? { n: g.sales.countNow, v: g.sales.grossNow } : null,
        tasks: g.agenda?.openTasks ?? null,
        lowStock: g.lowStock?.items ?? [],
        recent: summary.activity?.items ?? [],
      }
    : null;
  const rangeFrom = from || summary?.from || "";
  const rangeTo = to || summary?.to || "";
  const series: any[] = fin?.series ?? [];
  const m = (v: string | number) => formatMoney(v, cur);
  const accounts: any[] = g.cash?.accounts ?? [];
  const clients: any[] = g.clients?.items ?? [];
  const activeAccount = accounts[0]?.id;

  const userName: string | undefined = summary?.user?.name;
  // Sapaan/subjudul mengikuti bahasa aktif dan subjudul workspace (teks kustom `tagline` bila ada).
  // Bawaan per bahasa sesuai spesifikasi 3.2 (ID/EN), bukan literal Indonesia yang dipaku.
  // Aturan teks dipakai bersama editor Pengaturan (`src/lib/greeting.ts`) supaya pratinjau
  // di Pengaturan dan tampilan Beranda tidak pernah berbeda.
  const { greeting, subtitle } = greetingText(
    lang,
    { greeting: summary?.greeting, displayName: summary?.displayName, subtitle: summary?.subtitle },
    { accountName: userName, business: biz.business.name },
  );

  /* ── preset rentang (D-R26-2 §5): dihitung lokal, disimpan per pengguna di server ── */
  const applyPreset = (key: string) => {
    const now = new Date();
    const iso = (d: Date) => toInputDate(d);
    let f = new Date(now);
    let t = new Date(now);
    if (key === "7d") f.setDate(f.getDate() - 6);
    else if (key === "30d") f.setDate(f.getDate() - 29);
    else if (key === "month") f = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (key === "lastMonth") {
      f = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      t = new Date(now.getFullYear(), now.getMonth(), 0);
    } else if (key === "year") f = new Date(now.getFullYear(), 0, 1);
    setFrom(iso(f));
    setTo(iso(t));
    void api("/v6/dashboard/prefs", { method: "PATCH", body: { range: key } }).catch(() => null);
  };
  const exportCsv = () => {
    if (!fin) return;
    downloadCsv(
      `ringkasan-${rangeFrom}_${rangeTo}.csv`,
      [
        { key: "day", label: tr("Tanggal") },
        { key: "income", label: tr("Pendapatan") },
        { key: "expense", label: tr("Beban") },
      ],
      series,
    );
  };

  const en = lang === "en";
  const alerts: { tone: "critical" | "warn" | "info"; title: string; sub: string; badge: string; href: string }[] = [];
  if ((fin?.pendingApprovals ?? 0) > 0) {
    alerts.push({
      tone: "critical",
      title: `${fin?.pendingApprovals ?? 0} ${en ? "expenses awaiting approval" : "pengeluaran menunggu persetujuan"}`,
      sub: en ? "Needs manager review" : "Perlu tinjauan pengelola",
      badge: en ? "Action needed" : "Perlu aksi",
      href: "/finance",
    });
  }
  if (data?.tasks?.overdue > 0) {
    alerts.push({
      tone: "critical",
      title: `${data.tasks.overdue} ${en ? "tasks past due" : "tugas melewati tenggat"}`,
      sub: en ? "Check the team schedule" : "Periksa jadwal tim",
      badge: en ? "Due" : "Tenggat",
      href: "/tasks",
    });
  }
  if (data?.lowStock?.length > 0) {
    alerts.push({
      tone: "warn",
      title: `${data.lowStock.length} ${en ? "products low on stock" : "produk stok menipis"}`,
      sub: data.lowStock.slice(0, 2).map((p: any) => p.name).join(", "),
      badge: en ? "Stock" : "Stok",
      href: "/products",
    });
  }
  if (fin && Number(fin.budget?.budget) > 0) {
    const pct = Math.round((Number(fin.budget.actual) / Number(fin.budget.budget)) * 100);
    alerts.push({
      tone: pct >= 90 ? "warn" : "info",
      title: `${en ? "Budget usage" : "Pemakaian anggaran"} ${pct}%`,
      sub: `${m(fin.budget.actual)} ${en ? "of" : "dari"} ${m(fin.budget.budget)}`,
      badge: en ? "Budget" : "Anggaran",
      href: "/finance",
    });
  }

  const chartData = series.map((s) => ({ label: s.day, a: Number(s.income), b: Number(s.expense) }));

  return (
    <>
      <div data-tour="greeting">
        <PageHeader
          label={tr("Beranda")}
          title={greeting}
          desc={subtitle}
          actions={
            <>
              {/* D-R29-22: lebar kolom tanggal DIPATOK. Input tanggal bawaan peramban
                  melebar saat kosong dan menyempit setelah terisi (151 → 138 px), cukup
                  untuk membuat baris aksi membungkus lalu tidak — header berubah 83 px.
                  Dengan lebar tetap, baris tidak pernah berubah susunan. */}
              <div className="w-[152px] shrink-0">
                <TextField label={tr("Dari")} type="date" value={rangeFrom} onChange={setFrom} max={rangeTo} />
              </div>
              <div className="w-[152px] shrink-0">
                <TextField label={tr("Sampai")} type="date" value={rangeTo} onChange={setTo} min={rangeFrom} />
              </div>
              <Button variant="secondary" onClick={reload}>
                {tr("Segarkan")}
              </Button>
              <Button variant="secondary" onClick={exportCsv} disabled={!fin || !series.length}>
                {tr("Ekspor CSV")}
              </Button>
            </>
          }
        />
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label={tr("Rentang tanggal")}>
        {([
          ["today", tr("Hari ini")],
          ["7d", tr("7 hari")],
          ["30d", tr("30 hari")],
          ["month", tr("Bulan ini")],
          ["lastMonth", tr("Bulan lalu")],
          ["year", tr("Tahun ini")],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => applyPreset(key)}
            className="min-h-[44px] rounded-full border border-line bg-white px-3 text-[11.5px] font-semibold text-ink hover:bg-surface"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { key: "overview", label: tr("Ringkasan") },
            ...(canFinance ? [{ key: "finance", label: tr("Keuangan") }] : []),
            // R27 D.1: konteks Pribadi hanya untuk pemilik (`personal:read` = ownerSpace di server).
            // R30/WP-B: modul Pribadi adalah modul lanjutan — tab hanya tampil di Mode Lanjutan.
            ...(canPersonal && biz.mode === "advanced" ? [{ key: "personal", label: tr("Pribadi") }] : []),
          ]}
          value={tab}
          onChange={setTab}
        />
        <div data-tour="quick-transaction" className="flex flex-wrap gap-2">
          {biz.can("finance:write") && <Button onClick={() => setQt(true)}>{tr("+ Transaksi cepat")}</Button>}
          {biz.can("sales:write") && (
            <Link href="/sales" className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface">
              {tr("Penjualan baru")}
            </Link>
          )}
          {biz.can("reports:read") && (
            <Link href="/reports/export" className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface">
              {tr("Pusat ekspor")}
            </Link>
          )}
        </div>
      </div>

      {/* D-R27-5: tab Pribadi tidak boleh bergantung pada ringkasan bisnis — galat/loading
          ringkasan tidak menutupi dan tidak menghalangi konteks Pribadi. */}
      {error && tab !== "personal" ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : loading && !data && tab !== "personal" ? (
        <Loading minH="70vh" />
      ) : (
        data &&
        tab === "overview" && (
          <div className="grid grid-cols-1 gap-6">
            {/* BF-170: di bawah `xl` kedua grid hanya punya satu trek. Trek `auto` memakai
                lebar min-content sehingga nominal 32 px di kartu saldo (tak bisa dipatah)
                melebarkan trek 275 px dan meluap pada lebar tata letak 195 px. `grid-cols-1`
                = `minmax(0, 1fr)` membatasi trek ke lebar kontainer; teks lalu terpotong elipsis. */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,48fr)_minmax(0,52fr)]">
              {/* ── Kolom kiri ── */}
              {/* BF-166: `content-start` mencegah kartu kanan ditarik setinggi kolom kiri
                  (dulu "Akun kas & bank" menyisakan ratusan px ruang kosong di 1280/1920). */}
              <div className="grid min-w-0 grid-cols-1 content-start gap-5">
                {/* Kartu Total Kas & Bank */}
                <Reveal>
                  {/* `data-tour=cash-card` menempel pada kartu yang SELALU terlihat di tab Ringkasan;
                      penanda lama di tab Keuangan membuat langkah tur tanpa sorotan (anchor yatim). */}
                  <section className="balance-card" aria-labelledby="balance-title" data-metric-id="cash.total" data-tour="cash-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p id="balance-title" className="text-[12.5px] font-semibold text-[var(--color-on-accent)]">{tr("Total Kas & Bank")}</p>
                        <p className="mt-1.5 truncate text-[32px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[38px]">
                          {fin ? m(fin.cashTotal) : "—"}
                        </p>
                        <p className="mt-1 text-[11.5px] font-medium text-[var(--color-on-accent)]">
                          {tr("Saldo terposting seluruh akun kas/bank")} · {rangeFrom} {tr("s.d.")} {rangeTo}
                        </p>
                      </div>
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70 text-ink" aria-hidden>
                        <WalletIcon />
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {biz.can("finance:write") && (
                        <button type="button" onClick={() => setQt(true)} className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl bg-white/70 px-2 py-2 text-[11.5px] font-semibold text-ink hover:bg-white">
                          <span aria-hidden><ArrowDownLeft /></span>
                          {tr("Catat transaksi")}
                        </button>
                      )}
                      {biz.can("sales:write") && (
                        <Link href="/sales" className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl bg-white/70 px-2 py-2 text-[11.5px] font-semibold text-ink hover:bg-white">
                          <span aria-hidden><ReceiptIcon /></span>
                          {tr("Penjualan")}
                        </Link>
                      )}
                      {canFinance && (
                        <Link href="/finance" className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl bg-white/70 px-2 py-2 text-[11.5px] font-semibold text-ink hover:bg-white">
                          <span aria-hidden><SwapIcon /></span>
                          {tr("Transfer")}
                        </Link>
                      )}
                      {biz.can("reports:read") && (
                        <Link href="/reports" className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl bg-white/70 px-2 py-2 text-[11.5px] font-semibold text-ink hover:bg-white">
                          <span aria-hidden><ArrowUpRight /></span>
                          {tr("Laporan")}
                        </Link>
                      )}
                    </div>
                  </section>
                </Reveal>

                {/* Akses cepat klien */}
                {biz.mode === "advanced" && biz.can("crm:read") && (
                  <Card
                    title={tr("Akses cepat klien")}
                    desc={tr("Klien terbaru di workspace ini")}
                    actions={
                      <Link href="/crm" className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink underline">
                        {tr("Kelola klien")}
                      </Link>
                    }
                  >
                    {loading && !clients.length ? (
                      <Loading text={tr("Memuat klien…")} />
                    ) : (
                      <div className="scroll-snap-x">
                        <Link href="/crm" className="account-card grid place-items-center text-center">
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-lg font-bold text-ink" aria-hidden>+</span>
                          <span className="mt-1.5 block text-[11.5px] font-semibold text-ink">{tr("Klien baru")}</span>
                        </Link>
                        {clients.slice(0, 6).map((c: any) => (
                          <Link key={c.id} href={`/crm/${c.id}`} className="account-card">
                            <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-[11px] font-bold text-ink">
                              {String(c.name ?? "?").slice(0, 2).toUpperCase()}
                            </span>
                            <span className="mt-2 block truncate text-[12.5px] font-semibold text-ink">{c.name}</span>
                            <span className="block truncate text-[11px] text-ink-2">{c.phone || c.email || tr("Tanpa kontak")}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </Card>
                )}

                {/* Aktivitas terbaru — kalimat manusiawi, difilter peran di server, tanpa PII mentah */}
                {biz.mode === "advanced" && (
                <Card title={tr("Aktivitas terbaru")} desc={tr("Peristiwa sistem & transaksi terakhir")}>
                  {!data.recent?.length && !actExtra.length ? (
                    <Empty title={tr("Belum ada aktivitas")} hint={tr("Aktivitas penjualan, kas, dan stok akan muncul di sini.")} />
                  ) : (
                    <>
                      <ul className="-mx-1 divide-y divide-divider">
                        {[...(data.recent ?? []), ...actExtra].map((a: any, i: number) => {
                          const href = activityHref(a);
                          const body = (
                            <>
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-ink-2" aria-hidden>
                                <ReceiptIcon />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block break-words text-[13px] font-semibold text-ink">{activityText(a, lang)}</span>
                                <span className="block text-[11.5px] text-ink-2">{fmtDateTime(a.createdAt)}</span>
                              </span>
                            </>
                          );
                          return (
                            <li key={a.id ?? i} className="px-1 py-1">
                              {href ? (
                                <Link href={href} className="flex items-center gap-3 py-1.5 hover:bg-surface">
                                  {body}
                                </Link>
                              ) : (
                                <div className="flex items-center gap-3 py-1.5">{body}</div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                      {(actCursor === undefined ? summary?.activity?.nextCursor : actCursor) && (
                        <button
                          type="button"
                          disabled={actBusy}
                          onClick={async () => {
                            const cursor = actCursor === undefined ? summary?.activity?.nextCursor : actCursor;
                            if (!cursor) return;
                            setActBusy(true);
                            try {
                              const res = await api<any>(`/v6/dashboard/summary?activity=${encodeURIComponent(cursor)}`);
                              setActExtra((x) => [...x, ...(res.activity?.items ?? [])]);
                              setActCursor(res.activity?.nextCursor ?? null);
                            } catch {
                              setActCursor(null);
                            } finally {
                              setActBusy(false);
                            }
                          }}
                          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-line bg-white text-sm font-semibold text-ink disabled:opacity-60"
                        >
                          {actBusy ? tr("Memuat...") : tr("Muat lebih banyak")}
                        </button>
                      )}
                    </>
                  )}
                </Card>
                )}
              </div>

              {/* ── Kolom kanan ── */}
              <div className="grid min-w-0 grid-cols-1 content-start gap-5">
                {/* Carousel akun */}
                {biz.mode === "advanced" && (
                <Card
                  title={tr("Akun kas & bank")}
                  desc={tr("Geser untuk melihat akun lain")}
                  actions={canFinance ? <Link href="/finance" className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink underline">{tr("Kelola")}</Link> : undefined}
                >
                  {!canFinance ? (
                    <Empty title={tr("Belum ada akses keuangan")} hint={tr("Akun kas & bank ditampilkan bila peran Anda memiliki izin keuangan.")} />
                  ) : loading && !accounts.length ? (
                    <Loading text={tr("Memuat akun…")} />
                  ) : !accounts.length ? (
                    <Empty title={tr("Belum ada akun kas")} hint={tr("Tambahkan akun kas atau bank di modul Keuangan.")} action={<Link href="/finance" className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--color-action)] px-4 text-sm font-semibold text-white">{tr("Buka Keuangan")}</Link>} />
                  ) : (
                    <div className="scroll-snap-x">
                      {accounts.map((acc: any) => (
                        <div key={acc.id} className="account-card" data-active={acc.id === activeAccount}>
                          <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-2">{acc.type ?? "kas"}</span>
                          <span className="mt-1 block truncate text-[13px] font-bold text-ink">{acc.name}</span>
                          <span className="tnum mt-4 block text-[17px] font-semibold text-ink">{m(acc.balance ?? 0)}</span>
                          <Link href="/finance" className="mt-3 inline-flex min-h-[44px] items-center text-[11.5px] font-semibold text-ink underline">
                            {tr("Detail & rekonsiliasi")}
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
                )}

                {/* Statistik */}
                <Card
                  title={tr("Statistik")}
                  desc={`${tr("Pendapatan vs beban harian")} · ${rangeFrom} ${tr("s.d.")} ${rangeTo}`}
                  metricId="flow.chart"
                  actions={
                    <div role="group" aria-label={tr("Jenis grafik")} className="inline-flex rounded-full bg-surface p-1">
                      {([["bar", tr("Batang")], ["line", tr("Garis")]] as const).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={chartType === k}
                          onClick={() => setChartType(k)}
                          className={`min-h-[44px] min-w-[44px] rounded-full px-3 text-[11.5px] font-semibold ${chartType === k ? "bg-[var(--color-action)] text-white" : "text-ink-2"}`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  }
                >
                  {!series.length ? (
                    <Empty
                      title={tr("Belum ada transaksi pada periode ini")}
                      hint={tr("Catat pemasukan atau penjualan pertama Anda agar grafik muncul.")}
                      action={biz.can("finance:write") ? <Button onClick={() => setQt(true)}>{tr("+ Transaksi cepat")}</Button> : undefined}
                    />
                  ) : chartType === "bar" ? (
                    <DualBarChart currency={cur} aLabel={labelIncome} bLabel={labelExpense} data={chartData} summary={`${tr("Grafik batang pemasukan dan pengeluaran harian.")} ${tr("Total pemasukan")} ${m(fin?.income ?? 0)}, ${tr("total pengeluaran")} ${m(fin?.expense ?? 0)}.`} />
                  ) : (
                    <SplineAreaChart currency={cur} aLabel={labelIncome} bLabel={labelExpense} data={chartData} summary={tr("Grafik garis pemasukan dan pengeluaran periode terpilih")} />
                  )}

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-2xl bg-[var(--color-action)] p-4 text-white">
                      <p className="text-[11.5px] font-semibold text-white/70">{labelIncome}</p>
                      <p className="tnum mt-1 text-[20px] font-semibold">{fin ? m(fin.income) : "—"}</p>
                    </div>
                    <div className="rounded-2xl bg-[var(--color-accent-soft)] p-4 text-ink">
                      <p className="text-[11.5px] font-semibold text-[var(--color-on-accent)]">{labelExpense}</p>
                      <p className="tnum mt-1 text-[20px] font-semibold">{fin ? m(fin.expense) : "—"}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-ink-2">
                    {tr("Sumber: jurnal akuntansi terposting. Pendapatan, kas, dan laba adalah angka yang berbeda.")}
                  </p>
                </Card>
              </div>
            </div>

            {/* KPI operasional */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {fin && <Kpi pastel="lavender" icon={<WalletIcon />} label={labelReceivable} value={m(fin.receivables.v)} hint={`${fin.receivables.n} ${tr("faktur belum lunas")}`} />}
              {fin && <Kpi label={labelPayable} value={m(fin.payables.v)} hint={`${fin.payables.n} ${tr("tagihan supplier")}`} />}
              {data.sales && <Kpi icon={<TrendUpIcon />} label={tr("Penjualan periode")} value={m(data.sales.v)} hint={`${data.sales.n} ${tr("faktur")}`} />}
              {data.tasks && biz.mode === "advanced" && <Kpi icon={<ScaleIcon />} label={tr("Tugas terbuka")} value={String(data.tasks.open)} hint={`${data.tasks.overdue} ${tr("lewat tenggat")}`} tone={data.tasks.overdue > 0 ? "bad" : undefined} />}
            </div>

            {/* R30/WP-C: analitik Beranda Lanjutan dari satu endpoint batch —
                KPI+sparkline, tiga gauge, heatmap, umur piutang/utang, titik impas,
                "Perlu perhatian", dan dua tabel ringkasan. Mode Sederhana melewatinya. */}
            {biz.mode === "advanced" && rangeFrom && rangeTo && (
              <DashboardAdvanced from={rangeFrom} to={rangeTo} currency={cur} />
            )}

            {/* R26: 12 kelompok kartu — kartu tambahan dari endpoint agregat.
                R30/WP-B: Mode Sederhana hanya menampilkan 4 KPI + tren + peringatan + aksi cepat. */}
            {biz.mode === "advanced" && <DashboardExtraCards summary={summary} onRetry={reload} />}

            {/* R30/WP-B: tautan modul lanjutan disembunyikan di Mode Sederhana; data tetap
                dapat dibuka lewat URL langsung dan tidak dihapus. */}
            {biz.mode === "advanced" && (
            <Card title={tr("Modul Accounting Flow v6")} desc={tr("Alur baru yang siap dipakai — tautan membuka data nyata, bukan contoh.")}>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { href: "/marketplace", label: tr("Marketplace"), desc: tr("Pesanan & settlement") },
                  { href: "/forecast", label: tr("Prakiraan Kas"), desc: tr("13 minggu ke depan"), metric: "forecast.cash" },
                  { href: "/insights", label: tr("Intelijen Bisnis"), desc: tr("Margin & produk teratas") },
                  { href: "/storefront", label: tr("Etalase"), desc: tr("Katalog publik") },
                  { href: "/rfq", label: tr("RFQ"), desc: tr("Permintaan & kutipan") },
                  { href: "/personal", label: tr("Keuangan Pribadi"), desc: tr("Ruang terpisah") },
                  { href: "/bridge", label: tr("Jembatan Pemilik"), desc: tr("Modal & prive") },
                  { href: "/learn", label: tr("Pembelajaran"), desc: `${LEARN_LESSONS.length} ${tr("materi singkat")}` },
                ].map((m) => (
                  <Link key={m.href} href={m.href} data-metric-id={m.metric} className="rounded-2xl border border-line p-3 hover:border-[var(--color-primary-light)]">
                    <span className="block text-[13px] font-semibold text-ink">{m.label}</span>
                    <span className="mt-0.5 block text-[11.5px] text-ink-2">{m.desc}</span>
                  </Link>
                ))}
              </div>
            </Card>
            )}

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
              <Card title={tr("Peringatan")} desc={tr("Pemantauan otomatis dari data aktual")}>
                {alerts.length === 0 ? (
                  <p className="rounded-2xl bg-surface px-4 py-6 text-center text-sm text-ink-2">{tr("Semua metrik aman. Tidak ada peringatan aktif.")}</p>
                ) : (
                  <ul className="grid gap-2.5 sm:grid-cols-2">
                    {alerts.map((a, idx) => (
                      <li key={idx} className="min-w-0">
                        <Link href={a.href} className="flex h-full items-start justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 hover:border-[var(--color-primary-light)]">
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-ink">{a.title}</p>
                            <p className="mt-0.5 break-words text-xs text-ink-2">{a.sub}</p>
                          </div>
                          <Badge tone={a.tone === "critical" ? "bad" : a.tone === "warn" ? "warn" : "info"}>{a.badge}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title={tr("Ekspor & templat")} desc={tr("Unduh data periode terpilih")}>
                <div className="grid gap-2">
                  <Button variant="secondary" onClick={exportCsv} disabled={!series.length} className="justify-start">
                    {tr("Ringkasan CSV")}
                  </Button>
                  <Button variant="secondary" onClick={() => void downloadFinanceTemplateExcel(biz.business.name, cur)} className="justify-start">
                    {tr("Template Excel keuangan")}
                  </Button>
                  {biz.can("reports:read") && (
                    <Link href="/reports/export" className="inline-flex min-h-[44px] items-center justify-between rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-surface">
                      {tr("Pusat ekspor")} <span aria-hidden>→</span>
                    </Link>
                  )}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-2">
                  {tr("Laporan & aktivitas tersedia dalam PDF, JPG, PNG, XLSX, dan CSV. Struk tersedia dalam PDF, JPG, PNG.")}
                </p>
              </Card>
            </div>

            {fin && series.length === 0 && Number(data.sales?.n ?? 0) === 0 && biz.template?.workflow?.length > 0 && (
              <Card title={`${tr("Langkah awal untuk")} ${tr(biz.template.name)}`} desc={tr("Dari konfigurasi template bisnis Anda.")}>
                <ol className="grid gap-2 sm:grid-cols-2">
                  {biz.template.workflow.map((w: any, i: number) => (
                    <li key={i}>
                      <Link href={w.href} className="flex items-center gap-3 rounded-2xl border border-line p-3 text-sm font-medium hover:bg-primary-bg">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--color-accent)] text-xs font-bold text-ink">{i + 1}</span>
                        {tr(w.text)}
                      </Link>
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </div>
        )
      )}

      {data && tab === "finance" && fin && (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <Kpi pastel="lavender" icon={<WalletIcon />} label={tr("Total kas & bank")} value={m(fin.cashTotal)} hint={tr("Saldo konsolidasi")} />
            </div>
            <Kpi icon={<TrendUpIcon />} label={labelReceivable} value={m(fin.receivables.v)} hint={`${fin.receivables.n} ${tr("faktur terbuka")}`} />
            <Kpi icon={<ReceiptIcon />} label={labelPayable} value={m(fin.payables.v)} hint={`${fin.payables.n} tagihan belum lunas`} />
            <Kpi icon={<ScaleIcon />} label={tr("Menunggu persetujuan")} value={String(fin.pendingApprovals ?? 0)} hint={tr("Pengeluaran perlu approval")} />
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <Card
              title={tr("Saldo per akun kas & bank")}
              desc={tr("Daftar rekening & laci kas aktif")}
              metricId="cash.accounts"
              actions={<Link href="/finance" className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink underline">{tr("Kelola akun →")}</Link>}
            >
              {loading && !accounts.length ? (
                <Loading />
              ) : !accounts.length ? (
                <Empty title={tr("Belum ada akun kas")} hint={tr("Tambahkan akun kas atau bank di modul Keuangan.")} />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {accounts.map((acc: any) => (
                    <div key={acc.id} className="rounded-2xl border border-line bg-surface/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate font-semibold text-ink">{acc.name}</p>
                        <Badge tone="info">{acc.type ?? "kas"}</Badge>
                      </div>
                      <p className="tnum mt-2 text-xl font-semibold text-ink">{m(acc.balance ?? 0)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title={tr("Aksi cepat keuangan")} desc={tr("Catat atau tinjau transaksi langsung")}>
              <div className="grid gap-2.5">
                {biz.can("finance:write") && (
                  <Button onClick={() => setQt(true)} className="w-full justify-start">
                    {tr("+ Catat pemasukan / pengeluaran / transfer")}
                  </Button>
                )}
                <Link href="/finance" className="inline-flex min-h-[44px] items-center justify-between rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface">
                  <span>{tr("Buka buku besar & persetujuan")}</span><span aria-hidden>→</span>
                </Link>
                <Link href="/reports" className="inline-flex min-h-[44px] items-center justify-between rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface">
                  <span>{tr("Laporan laba rugi & neraca")}</span><span aria-hidden>→</span>
                </Link>
                <Link href="/reports/export" className="inline-flex min-h-[44px] items-center justify-between rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-surface">
                  <span>{tr("Unduh laporan keuangan")}</span><span aria-hidden>→</span>
                </Link>
              </div>
              {Number(fin.budget?.budget) > 0 && (
                <div className="mt-5 rounded-2xl border border-line bg-surface p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-ink">
                    <span>{tr("Penggunaan anggaran")}</span>
                    <span className="tnum">{Math.round((Number(fin.budget.actual) / Number(fin.budget.budget)) * 100)}%</span>
                  </div>
                  <p className="tnum mt-1 text-xs text-ink-2">{m(fin.budget.actual)} {tr("dari")} {m(fin.budget.budget)}</p>
                  <div className="mt-2 h-2.5 rounded-full bg-line">
                    <div
                      className={`h-2.5 rounded-full ${Number(fin.budget.actual) > Number(fin.budget.budget) ? "bg-[var(--color-danger)]" : "bg-[var(--color-action)]"}`}
                      style={{ width: `${Math.min(100, (Number(fin.budget.actual) / Number(fin.budget.budget)) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </Card>
          </div>

          <Card title={tr("Transaksi keuangan terbaru")} desc={tr("8 entri transaksi kas/bank terakhir")}>
            {txApi.loading ? (
              <Loading />
            ) : (
              <DataTable
                rows={txApi.data?.items ?? []}
                columns={[
                  { key: "txDate", label: tr("Tanggal"), render: (r: any) => <span className="text-xs text-ink-2">{fmtDateTime(r.txDate ?? r.createdAt)}</span> },
                  { key: "type", label: tr("Jenis"), render: (r: any) => <Badge status={r.type} /> },
                  { key: "description", label: tr("Keterangan"), render: (r: any) => r.description || "—" },
                  { key: "status", label: tr("Status"), render: (r: any) => <Badge status={r.status} /> },
                  { key: "amount", label: tr("Nominal"), right: true, render: (r: any) => <span className="tnum font-semibold">{m(r.amount)}</span> },
                ]}
              />
            )}
          </Card>
        </div>
      )}

      {/* R27 D.1 — konteks Pribadi: data pemilik, terpisah total dari angka bisnis di atas. */}
      {tab === "personal" && canPersonal && <DashboardPersonal />}

      {/* BF-163: pintasan ini isinya halaman Lanjutan — mode Sederhana harus menyembunyikannya,
          sama seperti kartu Lanjutan lain (sebelumnya judulnya tetap tampil di mode Sederhana). */}
      {biz.mode === "advanced" && (
        <div className="mt-6">
          <QuickLinks
            title={tr("Pintasan lanjutan")}
            desc={tr("Halaman yang jarang dibuka langsung: analitik, prakiraan, laporan pribadi, produksi, status sistem, dan undangan anggota.")}
            items={[...ADVANCED_LINKS]}
          />
        </div>
      )}

      <QuickTx
        open={qt}
        onClose={() => setQt(false)}
        onDone={() => {
          reload();
          txApi.reload();
        }}
      />
    </>
  );
}
