"use client";

import { useState } from "react";
import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, type ChartStatus } from "./types";

export type DonutSlice = {
  label: string;
  value: number;
  formatted?: string;
};

export function DonutChart({
  slices,
  summary,
  centerLabel = "Total",
  currency = "IDR",
  status = "ready",
  onRetry,
}: {
  slices: DonutSlice[];
  summary: string;
  centerLabel?: string;
  currency?: string;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  const hasData = slices.length > 0 && total > 0;

  const R = 73;
  const C = 2 * Math.PI * R;
  const arcs: { slice: DonutSlice; frac: number; offset: number }[] = [];
  let acc = 0;
  for (const s of slices) {
    const frac = total > 0 ? Math.max(0, s.value) / total : 0;
    arcs.push({ slice: s, frac, offset: -acc * C });
    acc += frac;
  }

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Kategori", "Nilai", "Persentase"]}
      tableRows={slices.map((s) => [
        s.label,
        s.formatted ?? s.value,
        total > 0 ? `${((s.value / total) * 100).toFixed(1)}%` : "0%",
      ])}
      csvFilename="distribusi.csv"
    >
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <svg viewBox="0 0 200 200" role="img" aria-label={summary} className="h-44 w-44 shrink-0">
          {arcs.map(({ slice: s, frac, offset }, idx) => {
            const dash = Math.max(0, frac * C - 2);
            const color = `var(--chart-${(idx % 8) + 1})`;
            const dimmed = selected !== null && selected !== idx;
            return (
              <circle
                key={s.label}
                data-point={idx}
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke={color}
                strokeWidth="22"
                strokeDasharray={`${dash.toFixed(2)} ${C.toFixed(2)}`}
                strokeDashoffset={offset.toFixed(2)}
                transform="rotate(-90 100 100)"
                opacity={dimmed ? 0.3 : 1}
                className="cursor-pointer transition-opacity"
                onClick={() => setSelected((p) => (p === idx ? null : idx))}
              >
                <title>{`${s.label}: ${s.formatted ?? formatCompactIdr(s.value, currency)} (${(frac * 100).toFixed(1)}%)`}</title>
              </circle>
            );
          })}
          <text x="100" y="96" textAnchor="middle" fontSize="18" fontWeight="600" fill="var(--color-ink)" className="tnum">
            {selected !== null && slices[selected]
              ? `${((slices[selected].value / total) * 100).toFixed(1).replace(".", ",")}%`
              : formatCompactIdr(total, currency)}
          </text>
          <text x="100" y="114" textAnchor="middle" fontSize="11" fill="var(--color-ink-2)">
            {selected !== null && slices[selected] ? slices[selected].label.slice(0, 16) : centerLabel}
          </text>
        </svg>

        <ul className="grid w-full min-w-0 flex-1 gap-1.5 text-xs">
          {slices.map((s, idx) => {
            const pct = total > 0 ? ((s.value / total) * 100).toFixed(1).replace(".", ",") : "0,0";
            return (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => setSelected((p) => (p === idx ? null : idx))}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left hover:bg-surface-2 ${
                    selected === idx ? "bg-surface-2 font-semibold" : ""
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--chart-${(idx % 8) + 1})` }} aria-hidden />
                    <span className="truncate text-ink">{s.label}</span>
                  </span>
                  <span className="shrink-0 text-ink-2 tnum">{pct}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </ChartFrame>
  );
}

