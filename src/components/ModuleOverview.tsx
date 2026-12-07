"use client";

import { useEffect, useRef, useState } from "react";
import { api, useApi } from "@/lib/client";
import { useBiz } from "@/components/shell";
import { Card, Kpi, useTx } from "@/components/ui";
import { DeltaChip } from "@/components/charts";
import {
  AreaLineChart,
  BreakEvenChart,
  ButterflyBars,
  ColumnChart,
  DonutChart,
  GroupedBarChart,
  HBarList,
  HeatTable,
  RingGauge,
  WaterfallChart,
} from "@/components/charts";
import { DataTableV2, type DataTableV2Column } from "@/components/data-table-v2";
type AnalyticsChart = any;
type AnalyticsKpi = any;
type AnalyticsTableMeta = any;
type AnalyticsScope = string;
import { ANALYTICS_SCOPE_PERM } from "@/lib/analytics-perms";
import { ANALYTICS_SHAPE, type AnalyticsChartShape } from "@/lib/analytics-shape";
import { analyticsTier, isCoreAnalyticsScope, visibleColumnCount } from "@/lib/mode-profile";

type AnalyticsResponse = {
  meta: { from: string; to: string; tz: string; currency: string; generatedAt: string };
  kpis: AnalyticsKpi[];
  charts: AnalyticsChart[];
  tables: AnalyticsTableMeta[];
  /** R30/WP-H: halaman pertama tiap tabel, dikirim bersama scope saat `tables=1`. */
  tableData?: Record<string, { items?: Record<string, unknown>[]; total?: number }>;
};

/**
 * Terjemahkan HANYA label buatan sistem pada satu grafik (U-38).
 *
 * Label yang berasal dari baris tenant — nama akun, kategori, produk, klien, catatan —
 * TIDAK PERNAH diterjemahkan. Nama seperti "Penjualan", "Kas", "Pendapatan", atau "Stok"
 * adalah data yang diketik pengguna dan harus tampil apa adanya di mode EN; menerjemahkannya
 * akan mengubah pembukuan. Yang boleh diterjemahkan hanya teks yang dibuat aplikasi:
 * nama seri, judul sumbu, label pusat donat, label kiri/kanan kupu-kupu, langkah waterfall,
 * label/alas an gauge, dan judul grafik.
 */
function translateChart(chart: AnalyticsChart, tx: (s: string) => string): AnalyticsChart {
  if (!chart.ok) return chart;
  switch (chart.type) {
    case "grouped":
    case "area":
      return {
        ...chart,
        data: { ...chart.data, series: chart.data.series.map((s) => ({ ...s, label: tx(s.label) })) },
      };
    case "butterfly":
      return {
        ...chart,
        data: { ...chart.data, leftLabel: tx(chart.data.leftLabel), rightLabel: tx(chart.data.rightLabel) },
      };
    case "gauge":
      return {
        ...chart,
        data: {
          ...chart.data,
          ...(chart.data.label ? { label: tx(chart.data.label) } : {}),
          ...(chart.data.naReason ? { naReason: tx(chart.data.naReason) } : {}),
        },
      };
    case "waterfall":
      return {
        ...chart,
        data: { ...chart.data, steps: chart.data.steps.map((s) => ({ ...s, label: tx(s.label) })) },
      };
    case "donut":
      return chart.data.centerLabel
        ? { ...chart, data: { ...chart.data, centerLabel: tx(chart.data.centerLabel) } }
        : chart;
    // column/hbar/heat: label berasal dari baris tenant (atau tanggal ISO) — jangan disentuh.
    default:
      return chart;
  }
}

/** Render satu grafik bertipe; setiap jenis memakai komponen SVG yang sudah ada. */
function ChartBody({
  chart,
  currency,
  onRetry,
  tx,
}: {
  chart: AnalyticsChart;
  currency: string;
  onRetry: () => void;
  tx: (s: string) => string;
}) {
  const status = chart.ok ? "ready" : "error";
  // Terjemahkan hanya label sistem; label data tenant dibiarkan apa adanya (U-38).
  const c = chart.ok ? translateChart(chart, tx) : chart;
  const summary = tx(chart.title);
  switch (c.type) {
    case "grouped":
      return (
        <GroupedBarChart
          series={c.ok ? c.data.series : []}
          stacked={c.ok ? c.data.stacked : false}
          summary={summary}
          currency={currency}
          height={240}
          status={status}
          onRetry={onRetry}
        />
      );
    case "area":
      return (
        <AreaLineChart
          series={c.ok ? c.data.series : []}
          summary={summary}
          currency={currency}
          height={240}
          status={status}
          onRetry={onRetry}
        />
      );
    case "column":
      return (
        <ColumnChart
          points={c.ok ? c.data.points : []}
          summary={summary}
          currency={currency}
          height={240}
          status={status}
          onRetry={onRetry}
        />
      );
    case "donut":
      return (
        <DonutChart
          slices={c.ok ? c.data.slices : []}
          centerLabel={c.ok ? c.data.centerLabel : undefined}
          summary={summary}
          currency={currency}
          status={status}
          onRetry={onRetry}
        />
      );
    case "hbar":
      return <HBarList items={c.ok ? c.data.items : []} currency={currency} status={status} onRetry={onRetry} />;
    case "butterfly":
      return (
        <ButterflyBars
          rows={c.ok ? c.data.rows : []}
          leftLabel={c.ok ? c.data.leftLabel : ""}
          rightLabel={c.ok ? c.data.rightLabel : ""}
          summary={summary}
          currency={currency}
          status={status}
          onRetry={onRetry}
        />
      );
    case "gauge":
      return (
        <RingGauge
          valuePct={c.ok ? c.data.valuePct : null}
          label={c.ok ? (c.data.label ?? summary) : summary}
          naReason={c.ok ? c.data.naReason : tx("Widget tidak tersedia")}
          summary={summary}
          status={status}
          onRetry={onRetry}
        />
      );
    case "heat":
      return (
        <HeatTable
          columns={c.ok ? c.data.columns : []}
          rows={c.ok ? c.data.rows : []}
          status={status}
          onRetry={onRetry}
        />
      );
    case "waterfall":
      return (
        <WaterfallChart
          steps={c.ok ? c.data.steps : []}
          summary={summary}
          currency={currency}
          status={status}
          onRetry={onRetry}
        />
      );
    case "breakeven":
      return (
        <BreakEvenChart
          fixedCost={c.ok ? c.data.fixedCost : 0}
          variableCostPerUnit={c.ok ? c.data.variableCostPerUnit : 0}
          avgPricePerUnit={c.ok ? c.data.avgPricePerUnit : 0}
          breakEvenUnits={c.ok ? c.data.breakEvenUnits : null}
          currency={currency}
          status={status}
          onRetry={onRetry}
        />
      );
    default:
      return <p className="text-xs text-ink-2">{tx("Widget tidak tersedia")}</p>;
  }
}

/**
 * Antrean tabel ringkasan (U-44).
 *
 * Satu halaman modul dapat memuat beberapa tabel (marketplace: 7). Server membatasi
 * konkurensi kueri berat (6 per workspace, `src/server/load/heavy.ts`) dan menolak
 * kelebihannya dengan 503 `busy`. Mengirim delapan permintaan sekaligus dari SATU
 * halaman membuat halaman itu menolak dirinya sendiri (terukur pada audit §C.13.2).
 * Antrean ini mengirim maksimal DUA permintaan tabel sekaligus (R30-H): cukup responsif
 * untuk halaman dengan beberapa tabel, tetapi tetap jauh di bawah batas server (6 per
 * workspace). Batas server sendiri TIDAK dilonggarkan.
 */
type TableJob = { task: () => Promise<void>; signal: AbortSignal };
const tableJobs: TableJob[] = [];
const TABLE_CONCURRENCY = 2;
let tableActive = 0;
function pumpTableJobs() {
  while (tableActive < TABLE_CONCURRENCY && tableJobs.length > 0) {
    const job = tableJobs.shift() as TableJob;
    if (job.signal.aborted) continue;
    tableActive += 1;
    void job
      .task()
      .catch(() => null)
      .finally(() => {
        tableActive -= 1;
        pumpTableJobs();
      });
  }
}
function enqueueTableJob(signal: AbortSignal, task: () => Promise<void>) {
  const job: TableJob = { task, signal };
  tableJobs.push(job);
  signal.addEventListener(
    "abort",
    () => {
      const i = tableJobs.indexOf(job);
      if (i >= 0) tableJobs.splice(i, 1);
    },
    { once: true },
  );
  pumpTableJobs();
}

/** Tabel server-side per metadata dari server (cari, urut, halaman). */
function ServerTable({
  scope,
  table,
  tick,
  simple,
  initial,
}: {
  scope: AnalyticsScope;
  table: AnalyticsTableMeta;
  tick: number;
  simple: boolean;
  initial?: { items?: Record<string, unknown>[]; total?: number };
}) {
  const tx = useTx();
  const [query, setQuery] = useState<{ page: number; pageSize: number; search: string; sortKey: string | null; sortDir: "asc" | "desc" }>({
    page: 1,
    // D-R29-22: tabel ringkasan menampilkan 5 baris per halaman dan kartunya dipatok
    // setinggi 5 baris (`reserveRows`), jadi tinggi kartu tidak berubah saat data tiba.
    pageSize: 5,
    search: "",
    sortKey: null,
    sortDir: "asc",
  });
  const [state, setState] = useState<{
    items: Record<string, unknown>[];
    total: number;
    loading: boolean;
    error: string | null;
  }>({ items: initial?.items ?? [], total: initial?.total ?? 0, loading: !initial, error: null });
  const [retry, setRetry] = useState(0);
  // Data halaman pertama sudah ikut respons scope; jangan minta ulang saat mount.
  const skipInitialFetch = useRef(Boolean(initial));

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    const ac = new AbortController();
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!ac.signal.aborted) setState((s) => ({ ...s, loading: true, error: null }));
    });
    const params = new URLSearchParams({
      page: String(query.page),
      pageSize: String(query.pageSize),
      q: query.search,
    });
    if (query.sortKey) {
      params.set("sort", query.sortKey);
      params.set("dir", query.sortDir);
    }
    // WAJIB lewat `api()`: rute `/v6/*` ber-`auth: "tab"` menolak permintaan tanpa
    // header `x-tab-session` (dulu `fetch` mentah → SEMUA tabel modul 401 "terkunci"
    // sesudah PIN dibuka). `api()` juga memicu kunci ulang saat sesi tab kedaluwarsa.
    enqueueTableJob(ac.signal, async () => {
      if (cancelled || ac.signal.aborted) return;
      try {
        const json = await api<{ items?: Record<string, unknown>[]; total?: number }>(
          `/v6/analytics/${scope}/tables/${table.key}?${params.toString()}`,
        );
        if (cancelled || ac.signal.aborted) return;
        setState({ items: json.items ?? [], total: json.total ?? 0, loading: false, error: null });
      } catch (err) {
        const e = err as { name?: string; message?: string } | null;
        if (cancelled || ac.signal.aborted || e?.name === "AbortError") return;
        setState((s) => ({ ...s, loading: false, error: String(e?.message ?? "Gagal memuat tabel") }));
      }
    });
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [scope, table.key, query, tick, retry]);

  const allColumns: DataTableV2Column<Record<string, unknown>>[] = table.columns.map((col) => ({
    key: col.key,
    label: tx(col.label),
    align: col.align,
    sortable: true,
    render: (row) => String(row[`${col.key}__f`] ?? "—"),
  }));
  // Mode Sederhana: kolom inti saja (kolom lanjutan tetap ada di Mode Lanjutan).
  const columns = allColumns.slice(0, visibleColumnCount(simple ? "simple" : "advanced", allColumns.length));

  return (
    <Card title={tx(table.title)}>
      <DataTableV2
        caption={tx(table.title)}
        columns={columns}
        rows={state.items}
        rowKey={(row, i) => String(row.id ?? `${table.key}-${i}`)}
        loading={state.loading}
        error={state.error}
        onRetry={() => setRetry((n) => n + 1)}
        serverTotal={state.total}
        reserveRows={5}
        onServerQuery={(q) =>
          setQuery((prev) =>
            prev.page === q.page &&
            prev.pageSize === q.pageSize &&
            prev.search === q.search &&
            prev.sortKey === q.sortKey &&
            prev.sortDir === q.sortDir
              ? prev
              : { page: q.page, pageSize: q.pageSize, search: q.search, sortKey: q.sortKey, sortDir: q.sortDir },
          )
        }
        defaultPageSize={5}
        csvFilename={`${scope}-${table.key}.csv`}
        simple={simple}
      />
    </Card>
  );
}

/**
 * D-R29-21 — kerangka "Ringkasan Modul" berstruktur sama.
 *
 * `ModuleOverview` dulu mengembalikan `<div>` kosong sampai `/v6/analytics/<scope>`
 * menjawab, lalu menyisipkan grid KPI + grafik + tabel di ATAS tab dan isi modul:
 * semua yang ada di bawahnya terdorong turun ribuan piksel (CLS 0,57 terukur).
 * Kerangka ini memakai bentuk NYATA tiap scope (`src/lib/analytics-shape.ts`, hasil
 * `scripts/gen-analytics-shape.mjs`) — jumlah KPI, jenis+jumlah deret tiap grafik,
 * dan kolom tiap tabel — sehingga tinggi kartu tidak berubah saat data tiba.
 * Tidak ada angka tenant yang ditampilkan: hanya kotak abu-abu dan label sistem.
 */
function ChartSkeleton({ chart }: { chart: AnalyticsChartShape }) {
  const listRows = ["hbar", "butterfly", "heat"].includes(chart.type);
  const aspect = ["grouped", "area", "column", "waterfall", "breakeven"].includes(chart.type);
  return (
    <div className="space-y-2" aria-hidden="true">
      {chart.series > 1 && (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: chart.series }, (_, i) => (
            <span key={i} className="inline-flex min-h-[44px] items-center rounded-full border border-line px-2.5">
              <span className="skeleton h-3 w-20 rounded bg-surface-2" />
            </span>
          ))}
        </div>
      )}
      {chart.type === "donut" ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="skeleton h-44 w-44 shrink-0 rounded-full bg-surface-2" />
          <div className="grid w-full min-w-0 flex-1 gap-1.5">
            {Array.from({ length: chart.rows }, (_, i) => (
              <div key={i} className="skeleton h-11 rounded-lg bg-surface-2" />
            ))}
          </div>
        </div>
      ) : chart.type === "gauge" ? (
        <div className="skeleton mx-auto h-40 w-40 rounded-full bg-surface-2" />
      ) : listRows ? (
        <div className="grid gap-1.5">
          {Array.from({ length: Math.max(chart.rows, 4) }, (_, i) => (
            <div key={i} className="skeleton h-11 rounded-lg bg-surface-2" />
          ))}
        </div>
      ) : aspect ? (
        <div className="skeleton w-full rounded-xl bg-surface-2" style={{ aspectRatio: "680 / 240" }} />
      ) : (
        <div className="skeleton h-40 w-full rounded-xl bg-surface-2" />
      )}
    </div>
  );
}

/**
 * R30/WP-H — grafik di bawah lipatan dimuat saat terlihat.
 *
 * Dua grafik pertama langsung dirender (di layar awal). Sisanya memakai
 * `IntersectionObserver` dengan margin 240 px sehingga pengguna tidak melihat lubang,
 * lalu diganti grafik nyata saat mendekati viewport. Kerangka memakai bentuk dari
 * `analytics-shape.ts` sehingga tingginya sama dan CLS tetap 0.
 */
function LazyChartCard({
  chart,
  index,
  shape,
  currency,
  onRetry,
  tx,
}: {
  chart: AnalyticsChart;
  index: number;
  shape: AnalyticsChartShape | undefined;
  currency: string;
  onRetry: () => void;
  tx: (s: string) => string;
}) {
  const immediate = index < 2;
  const [shown, setShown] = useState(immediate);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shown) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return (
    <Card title={tx(chart.title)}>
      <div ref={ref} data-lazy-chart={shown ? "shown" : "pending"}>
        {shown ? (
          <div data-chart-plot="true" tabIndex={0}>
            <ChartBody chart={chart} currency={currency} onRetry={onRetry} tx={tx} />
          </div>
        ) : (
          <ChartSkeleton chart={shape ?? { title: chart.title, type: chart.type, series: 1, rows: 4 }} />
        )}
      </div>
    </Card>
  );
}

function ModuleOverviewSkeleton({
  scope,
  tableKey,
  tableCaption,
  tableColumns,
  simple = false,
}: {
  scope: AnalyticsScope;
  tableKey?: string;
  tableCaption?: string;
  tableColumns?: DataTableV2Column<Record<string, unknown>>[];
  simple?: boolean;
}) {
  const tx = useTx();
  const shape = ANALYTICS_SHAPE[scope];
  if (!shape) return null;
  // R30/WP-B: kerangka Mode Sederhana = 4 KPI + 2 grafik tren + kolom inti, sehingga
  // tinggi halaman tidak melompat saat respons `tier=core` tiba.
  const kpiShape = simple ? shape.kpis.slice(0, 4) : shape.kpis;
  const chartShape = simple
    ? shape.charts
        .filter((c) => c.type !== "gauge" && c.type !== "heat" && c.type !== "butterfly" && c.type !== "breakeven")
        .slice(0, 2)
    : shape.charts;
  const tables = tableKey && tableColumns
    ? [{ title: tableCaption ?? tx("Data Terbaru"), columns: [] as string[] }]
    : shape.tables;
  const singleColumns = tableKey && tableColumns ? tableColumns : null;
  return (
    <div className="mb-6 space-y-4" aria-busy="true">
      <span className="sr-only">{tx("Memuat ringkasan modul")}</span>
      {kpiShape.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpiShape.map((label) => (
            <Kpi
              key={label}
              label={tx(label)}
              value={<span className="skeleton inline-block h-[26px] w-24 rounded bg-surface-2 align-middle" />}
              hint={<span className="skeleton inline-flex h-5 w-20 rounded-full bg-surface-2" />}
            />
          ))}
        </div>
      )}
      {chartShape.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {chartShape.map((chart, i) => (
            <Card key={`${chart.title}-${i}`} title={tx(chart.title)}>
              <ChartSkeleton chart={chart} />
            </Card>
          ))}
        </div>
      )}
      {tables.length > 0 && (
        <div className="space-y-4">
          {tables.map((t, i) => {
            const cols: DataTableV2Column<Record<string, unknown>>[] =
              singleColumns ?? t.columns.map((label, ci) => ({ key: `c${ci}`, label, render: () => null }));
            const columns = simple ? cols.slice(0, 4) : cols;
            return (
              <Card key={`${t.title}-${i}`} title={tx(t.title)}>
                <DataTableV2
                  caption={tx(t.title)}
                  columns={columns}
                  rows={[]}
                  rowKey={(_, idx) => String(idx)}
                  loading
                  serverTotal={0}
                  defaultPageSize={5}
                  reserveRows={5}
                  onServerQuery={() => {}}
                  csvFilename={`${scope}-ringkasan.csv`}
                  simple={simple}
                />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ModuleOverview({
  scope,
  tableKey,
  tableCaption,
  tableColumns,
}: {
  scope: AnalyticsScope;
  tableKey?: string;
  tableCaption?: string;
  tableColumns?: DataTableV2Column<Record<string, unknown>>[];
}) {
  const tx = useTx();
  const biz = useBiz();
  // Peran tanpa izin modul (mis. viewer di /marketplace) tidak boleh memicu permintaan
  // analitik: server menjawab 403 dan konsol peramban mencatat galat. Server tetap
  // menegakkan izin; ini hanya mencegah permintaan yang pasti ditolak.
  const allowed = biz.can(ANALYTICS_SCOPE_PERM[scope]);
  // R30/WP-B: Mode Sederhana hanya meringkas scope inti. Scope lanjutan hanya dapat
  // dicapai lewat URL langsung; di sana data tetap penuh agar mode tidak menghilangkan
  // data yang sudah ada (mode = tampilan, bukan izin).
  const simple = biz.mode === "simple" && isCoreAnalyticsScope(scope);
  const tier = isCoreAnalyticsScope(scope) ? analyticsTier(biz.mode) : "advanced";
  const [tick, setTick] = useState(0);
  const data = useApi<AnalyticsResponse>(allowed ? `/v6/analytics/${scope}?_t=${tick}&tier=${tier}&tables=1` : null);

  const [legacy, setLegacy] = useState<{
    items: Record<string, unknown>[];
    total: number;
    loading: boolean;
    error: string | null;
  }>({ items: [], total: 0, loading: false, error: null });
  const [legacyQuery, setLegacyQuery] = useState({ page: 1, pageSize: 5, search: "" });

  useEffect(() => {
    if (!tableKey || !allowed) return;
    const ac = new AbortController();
    Promise.resolve().then(() => {
      if (!ac.signal.aborted) setLegacy((s) => ({ ...s, loading: true, error: null }));
    });
    fetch(
      `/api/v1/v6/analytics/${scope}/tables/${tableKey}?page=${legacyQuery.page}&pageSize=${legacyQuery.pageSize}&q=${encodeURIComponent(legacyQuery.search)}&tier=${tier}`,
      { signal: ac.signal, cache: "no-store" },
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((json) => setLegacy({ items: json.items ?? [], total: json.total ?? 0, loading: false, error: null }))
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setLegacy((s) => ({ ...s, loading: false, error: String(err?.message ?? "Gagal memuat tabel") }));
        }
      });
    return () => ac.abort();
  }, [scope, tableKey, legacyQuery, tick, allowed, tier]);

  if (!allowed) {
    return (
      <Card title={tx("Ringkasan Modul")}>
        <p className="text-sm text-ink-2">{tx("Anda tidak memiliki izin melihat analitik modul ini.")}</p>
      </Card>
    );
  }

  if (!data.data && !data.error) {
    return (
      <ModuleOverviewSkeleton scope={scope} tableKey={tableKey} tableCaption={tableCaption} tableColumns={tableColumns} simple={simple} />
    );
  }

  if (data.error) {
    return (
      <Card title={tx("Ringkasan Modul")}>
        <div className="flex items-center justify-between gap-3 text-sm text-ink-2">
          <span>{tx("Gagal memuat analitik modul.")}</span>
          <button
            type="button"
            onClick={() => setTick((t) => t + 1)}
            className="min-h-[44px] rounded-xl bg-[var(--color-action)] px-4 text-xs font-semibold text-white"
          >
            {tx("Coba lagi")}
          </button>
        </div>
      </Card>
    );
  }

  const kpis = data.data?.kpis ?? [];
  const charts = data.data?.charts ?? [];
  const tables = data.data?.tables ?? [];
  const currency = data.data?.meta.currency ?? biz.currency;
  const retry = () => setTick((t) => t + 1);

  return (
    <div className="mb-6 space-y-4">
      {kpis.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* U-38: label/naReason dibuat sistem (boleh diterjemahkan); NILAI adalah data
              tenant/angka eksak — jangan pernah lewat `tr()` walau kebetulan sama dengan
              kunci kamus (mis. nama akun "Kas"). */}
          {kpis.map((k) => (
            <Kpi key={k.id} label={tx(k.label)} value={k.text ? tx(k.value) : k.value} hint={<DeltaChip deltaPct={k.deltaPct} naReason={k.naReason ? tx(k.naReason) : undefined} />} />
          ))}
        </div>
      )}

      {/* Grafik tampil di KEDUA mode (U-39): Mode Sederhana wajib punya KPI + grafik +
          tabel. Mode hanya menyaring modul di navigasi, bukan isi ringkasan modul. */}
      {charts.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {charts.map((chart, i) => (
            <LazyChartCard
              key={chart.id}
              chart={chart}
              index={i}
              shape={ANALYTICS_SHAPE[scope]?.charts[i]}
              currency={currency}
              onRetry={retry}
              tx={tx}
            />
          ))}
        </div>
      )}

      {tableKey && tableColumns && (
        <Card title={tableCaption ?? tx("Data Terbaru")}>
          <DataTableV2
            caption={tableCaption ?? tx("Data Terbaru")}
            columns={simple ? tableColumns.slice(0, 4) : tableColumns}
            rows={legacy.items}
            rowKey={(row, i) => String(row.id ?? i)}
            loading={legacy.loading}
            error={legacy.error}
            onRetry={() => setLegacy((s) => ({ ...s, error: null }))}
            serverTotal={legacy.total}
            defaultPageSize={5}
            reserveRows={5}
            onServerQuery={(q) => setLegacyQuery({ page: q.page, pageSize: q.pageSize, search: q.search })}
            csvFilename={`${scope}-${tableKey}.csv`}
            simple={simple}
          />
        </Card>
      )}

      {!tableKey && tables.length > 0 && (
        <div className="space-y-4">
          {tables.map((table) => (
            <ServerTable
              key={table.key}
              scope={scope}
              table={table}
              tick={tick}
              simple={simple}
              initial={data.data?.tableData?.[table.key]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
