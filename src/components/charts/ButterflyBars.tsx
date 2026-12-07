"use client";

import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, type ChartStatus } from "./types";

export type ButterflyRow = {
  label: string;
  left: number;
  right: number;
  leftFormatted?: string;
  rightFormatted?: string;
};

export function ButterflyBars({
  rows,
  leftLabel,
  rightLabel,
  summary,
  currency = "IDR",
  status = "ready",
  onRetry,
}: {
  rows: ButterflyRow[];
  leftLabel: string;
  rightLabel: string;
  summary: string;
  currency?: string;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const totalLeft = rows.reduce((s, r) => s + Math.max(0, r.left), 0);
  const totalRight = rows.reduce((s, r) => s + Math.max(0, r.right), 0);
  const total = totalLeft + totalRight;
  const maxVal = Math.max(1, ...rows.flatMap((r) => [Math.abs(r.left), Math.abs(r.right)]));
  const hasData = rows.length > 0 && total > 0;

  const leftPct = total > 0 ? `${Math.round((totalLeft / total) * 100)}%` : "0%";
  const rightPct = total > 0 ? `${Math.round((totalRight / total) * 100)}%` : "0%";

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Umur", leftLabel, rightLabel]}
      tableRows={rows.map((r) => [r.label, r.leftFormatted ?? r.left, r.rightFormatted ?? r.right])}
      csvFilename="piutang-vs-utang.csv"
    >
      <div role="img" aria-label={summary} className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-ink">
            {leftLabel} <span className="text-[var(--chart-4)] tnum">({leftPct})</span>
          </span>
          <span className="text-ink">
            <span className="text-[var(--chart-6)] tnum">({rightPct})</span> {rightLabel}
          </span>
        </div>
        <div className="space-y-2.5">
          {rows.map((r, idx) => {
            const lw = Math.min(100, (Math.max(0, r.left) / maxVal) * 100);
            const rw = Math.min(100, (Math.max(0, r.right) / maxVal) * 100);
            return (
              <div key={r.label} data-point={idx} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="text-[11px] text-ink-2 tnum">{r.leftFormatted ?? formatCompactIdr(r.left, currency)}</span>
                  <div className="flex h-3 w-full max-w-[160px] justify-end overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-[var(--chart-4)]" style={{ width: `${lw.toFixed(1)}%` }} />
                  </div>
                </div>
                <span className="w-16 text-center text-[11px] font-semibold text-ink">{r.label}</span>
                <div className="flex items-center gap-1.5">
                  <div className="flex h-3 w-full max-w-[160px] overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-[var(--chart-6)]" style={{ width: `${rw.toFixed(1)}%` }} />
                  </div>
                  <span className="text-[11px] text-ink-2 tnum">{r.rightFormatted ?? formatCompactIdr(r.right, currency)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ChartFrame>
  );
}
