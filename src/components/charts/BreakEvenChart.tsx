"use client";

import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, niceTicks, type ChartStatus } from "./types";

export function BreakEvenChart({
  fixedCost,
  variableCostPerUnit,
  avgPricePerUnit,
  breakEvenUnits,
  currency = "IDR",
  status = "ready",
  onRetry,
}: {
  fixedCost: number;
  variableCostPerUnit: number;
  avgPricePerUnit: number;
  breakEvenUnits: number | null;
  currency?: string;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const valid = fixedCost > 0 && avgPricePerUnit > variableCostPerUnit && breakEvenUnits !== null;
  const maxUnits = valid ? Math.max(10, Math.ceil((breakEvenUnits ?? 10) * 1.6)) : 10;
  const pts = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * maxUnits));
  const maxMoney = Math.max(1, ...pts.map((u) => Math.max(fixedCost + variableCostPerUnit * u, avgPricePerUnit * u)));
  const ticks = niceTicks(0, maxMoney, 4);
  const yMax = ticks[ticks.length - 1] ?? maxMoney;

  const W = 680;
  const H = 240;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xAt = (u: number) => padL + (u / Math.max(1, maxUnits)) * plotW;
  const yAt = (v: number) => padT + plotH - (v / Math.max(1, yMax)) * plotH;

  return (
    <ChartFrame
      status={status !== "ready" ? status : valid ? "ready" : "empty"}
      emptyTitle="Data belum cukup untuk menghitung Break-Even"
      emptyHint="Tandai beban tetap di Pengaturan Kategori dan catat minimal 1 penjualan produk bermodal (HPP > 0)."
      onRetry={onRetry}
      tableHeaders={["Unit", "Biaya Tetap", "Biaya Total", "Penjualan"]}
      tableRows={pts.map((u) => [u, fixedCost, fixedCost + variableCostPerUnit * u, avgPricePerUnit * u])}
      csvFilename="break-even.csv"
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Grafik titik impas pada ${breakEvenUnits ?? 0} unit`}
        className="h-auto w-full"
      >
        {ticks.map((tk) => {
          const y = yAt(tk);
          return (
            <g key={tk}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--color-divider)" strokeWidth="1" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="11" fill="var(--color-ink-2)" className="tnum">
                {formatCompactIdr(tk, currency)}
              </text>
            </g>
          );
        })}
        <line x1={xAt(0)} y1={yAt(fixedCost)} x2={xAt(maxUnits)} y2={yAt(fixedCost)} stroke="var(--chart-8)" strokeDasharray="4 4" strokeWidth="1.5" />
        <line x1={xAt(0)} y1={yAt(fixedCost)} x2={xAt(maxUnits)} y2={yAt(fixedCost + variableCostPerUnit * maxUnits)} stroke="var(--chart-5)" strokeWidth="2" />
        <line x1={xAt(0)} y1={yAt(0)} x2={xAt(maxUnits)} y2={yAt(avgPricePerUnit * maxUnits)} stroke="var(--chart-1)" strokeWidth="2.4" />
        {breakEvenUnits !== null && (
          <circle
            data-point={0}
            cx={xAt(breakEvenUnits)}
            cy={yAt(avgPricePerUnit * breakEvenUnits)}
            r="5"
            fill="var(--chart-2)"
            stroke="var(--color-canvas)"
            strokeWidth="2"
          >
            <title>{`Titik impas: ${breakEvenUnits} unit (${formatCompactIdr(avgPricePerUnit * breakEvenUnits, currency)})`}</title>
          </circle>
        )}
        {pts.map((u) => (
          <text key={u} x={xAt(u)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-2)" className="tnum">
            {u}
          </text>
        ))}
      </svg>
    </ChartFrame>
  );
}
