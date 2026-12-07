"use client";

/**
 * R30/WP-C — blok analitik Beranda Lanjutan.
 *
 * Satu permintaan tervalidasi ke `GET /v6/analytics/dashboard?tier=advanced`
 * mengisi KPI+sparkline, tiga RingGauge, heatmap arus kas, kupu-kupu umur
 * piutang/utang, titik impas, tabel "Perlu perhatian", dan dua tabel ringkasan.
 * Komponen ini hanya dirender di Mode Lanjutan; Mode Sederhana tidak memanggil
 * endpoint dan tidak mengunduh data/widget lanjutan.
 */
import Link from "next/link";
import { ButterflyBars, BreakEvenChart, DeltaChip, HeatTable, RingGauge, Sparkline } from "@/components/charts";
import { Card, DataTable, Empty, ErrorBox, Loading, type Col } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { useApi } from "@/lib/client";
import { tr } from "@/lib/tr";

type WidgetColumn = { key: string; label: string; align?: "left" | "right"; format?: string };
type WidgetTable = { key: string; title: string; columns: WidgetColumn[]; rows: Record<string, unknown>[] };
type WidgetKpi = {
  id: string;
  label: string;
  value: string;
  deltaPct: number | null;
  naReason?: string;
  spark: number[];
};

function tableColumns(table: WidgetTable, currency: string): Col<Record<string, unknown>>[] {
  return table.columns.map((c) => ({
    key: c.key,
    label: c.label,
    right: c.align === "right",
    render: (row) => {
      const value = row[c.key];
      if (c.format === "money") return formatMoney(value === null || value === undefined ? "0" : String(value), currency);
      if (table.key === "attention" && c.key === "label" && typeof row.href === "string") {
        return (
          <Link href={row.href} className="font-semibold text-ink underline">
            {String(value ?? "")}
          </Link>
        );
      }
      return String(value ?? "");
    },
  }));
}

function WidgetTableCard({ table, currency }: { table: WidgetTable; currency: string }) {
  return (
    <Card title={table.title}>
      {table.rows.length ? (
        <DataTable columns={tableColumns(table, currency)} rows={table.rows} caption={table.title} />
      ) : (
        <Empty title={tr("Belum ada data pada periode ini")} hint={tr("Tabel terisi otomatis begitu ada transaksi yang sesuai.")} />
      )}
    </Card>
  );
}

export function DashboardAdvanced({ from, to, currency }: { from: string; to: string; currency: string }) {
  const qs = new URLSearchParams({ tier: "advanced" });
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  const { data, error, loading, reload } = useApi<any>(from && to ? `/v6/analytics/dashboard?${qs.toString()}` : null);

  if (loading && !data) return <Loading text="Memuat analitik Beranda…" />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const kpis: WidgetKpi[] = Array.isArray(data.kpis) ? data.kpis : [];
  const gauges = (Array.isArray(data.gauges) ? data.gauges : []).filter((g: any) => g?.ok);
  const heat = data.heat?.ok ? data.heat : null;
  const butterfly = data.butterfly?.ok ? data.butterfly : null;
  const breakeven = data.breakeven?.ok ? data.breakeven : null;
  const attention: WidgetTable | null = data.attention?.columns?.length ? data.attention : null;
  const tables: WidgetTable[] = Array.isArray(data.tables) ? data.tables : [];

  return (
    <div className="grid gap-6">
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}

      {kpis.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.id} className="kpi p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[13px] font-semibold text-ink-2">{k.label}</p>
                <DeltaChip deltaPct={k.deltaPct} naReason={k.naReason} />
              </div>
              <p className="kpi-value mt-3 text-[26px] font-semibold leading-tight tracking-tight text-ink">{k.value}</p>
              <Sparkline values={k.spark ?? []} />
            </div>
          ))}
        </div>
      )}

      {gauges.length > 0 && (
        <Card title={tr("Rasio kunci")} desc={tr("Dihitung dari anggaran, jurnal terposting, dan faktur pada periode terpilih.")}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {gauges.map((g: any) => (
              <div key={g.id} className="rounded-2xl border border-line p-3">
                <RingGauge
                  valuePct={g.data.naReason ? null : g.data.valuePct}
                  label={g.title}
                  naReason={g.data.naReason}
                  summary={`${g.title}: ${g.data.valuePct}%${g.data.label ? ` (${g.data.label})` : ""}`}
                />
                {g.data.label ? <p className="mt-1 text-center text-[11.5px] text-ink-2">{g.data.label}</p> : null}
              </div>
            ))}
          </div>
        </Card>
      )}

      {(heat || butterfly) && (
        <div className="grid gap-5 xl:grid-cols-2">
          {heat ? (
            <Card title={heat.title} desc={tr("Arus kas bersih per hari dagang; delapan minggu terakhir.")}>
              <HeatTable columns={heat.data.columns} rows={heat.data.rows} currency={currency} />
            </Card>
          ) : null}
          {butterfly ? (
            <Card title={butterfly.title} desc={tr("Faktur dan tagihan supplier yang masih terbuka, dikelompokkan menurut umur.")}>
              <ButterflyBars
                rows={butterfly.data.rows}
                leftLabel={butterfly.data.leftLabel}
                rightLabel={butterfly.data.rightLabel}
                currency={currency}
                summary={`${butterfly.title}: total piutang ${formatMoney(
                  butterfly.data.rows.reduce((s: number, r: any) => s + (r.left ?? 0), 0),
                  currency,
                )}, total utang ${formatMoney(
                  butterfly.data.rows.reduce((s: number, r: any) => s + (r.right ?? 0), 0),
                  currency,
                )}.`}
              />
            </Card>
          ) : null}
        </div>
      )}

      {breakeven ? (
        <Card title={breakeven.title} desc={tr("Biaya tetap dan biaya variabel (HPP) dari jurnal terposting; harga rata-rata per faktur penjualan.")}>
          <BreakEvenChart
            fixedCost={breakeven.data.fixedCost}
            variableCostPerUnit={breakeven.data.variableCostPerUnit}
            avgPricePerUnit={breakeven.data.avgPricePerUnit}
            breakEvenUnits={breakeven.data.breakEvenUnits}
            currency={currency}
          />
        </Card>
      ) : null}

      {attention ? <WidgetTableCard table={attention} currency={currency} /> : null}

      {tables.length > 0 && (
        <div className="grid gap-5 xl:grid-cols-2">
          {tables.map((table) => (
            <WidgetTableCard key={table.key} table={table} currency={currency} />
          ))}
        </div>
      )}
    </div>
  );
}
