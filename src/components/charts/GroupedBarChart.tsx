"use client";

import { useState } from "react";
import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, niceTicks, type ChartSeries, type ChartStatus } from "./types";

export function GroupedBarChart({
  series,
  summary,
  currency = "IDR",
  height = 240,
  stacked = false,
  status = "ready",
  onRetry,
}: {
  series: ChartSeries[];
  summary: string;
  currency?: string;
  height?: 160 | 240 | 320;
  stacked?: boolean;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const visible = series.filter((s) => !hidden.has(s.id));
  const labels = series[0]?.points.map((p) => p.label) ?? [];
  const allVals = visible.flatMap((s) => s.points.map((p) => p.value));
  const hasData = labels.length > 0 && allVals.some((v) => v !== 0);

  const W = 680;
  const H = height;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxV = stacked
    ? Math.max(1, ...labels.map((_, i) => visible.reduce((sum, s) => sum + Math.max(0, s.points[i]?.value ?? 0), 0)))
    : Math.max(1, ...allVals);
  const ticks = niceTicks(0, maxV, 4);
  const yMax = ticks[ticks.length - 1] ?? maxV;

  const groupStep = plotW / Math.max(1, labels.length);
  const bw = stacked
    ? Math.max(10, Math.min(34, groupStep - 8))
    : Math.max(6, Math.min(18, (groupStep - 10) / Math.max(1, visible.length)));

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Periode", ...visible.map((s) => s.label)]}
      tableRows={labels.map((lbl, i) => [lbl, ...visible.map((s) => s.points[i]?.formatted ?? s.points[i]?.value ?? 0)])}
      csvFilename="batang.csv"
    >
      <div className="space-y-2">
        {series.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {series.map((s, si) => {
              const off = hidden.has(s.id);
              const color = s.colorVar ?? (si === 0 ? "var(--chart-1)" : "var(--chart-3)");
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    setHidden((prev) => {
                      const next = new Set(prev);
                      if (next.has(s.id)) next.delete(s.id);
                      else if (series.length - next.size > 1) next.add(s.id);
                      return next;
                    })
                  }
                  aria-pressed={!off}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-2.5 text-xs font-medium ${
                    off ? "opacity-45" : "bg-white text-ink"
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        )}
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
          {ticks.map((tk) => {
            const y = padT + plotH - (tk / Math.max(1, yMax)) * plotH;
            return (
              <g key={tk}>
                <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--color-divider)" strokeWidth="1" />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="11" fill="var(--color-ink-2)" className="tnum">
                  {formatCompactIdr(tk, currency)}
                </text>
              </g>
            );
          })}

          {labels.map((lbl, i) => {
            const gx = padL + i * groupStep + groupStep / 2;
            let stackY = padT + plotH;
            return (
              <g key={lbl}>
                {visible.map((s, si) => {
                  const pt = s.points[i];
                  const val = Math.max(0, pt?.value ?? 0);
                  const h = val > 0 ? Math.max(3, (val / Math.max(1, yMax)) * plotH) : 0;
                  const color = s.colorVar ?? (si === 0 ? "var(--chart-1)" : si === 1 ? "var(--chart-3)" : `var(--chart-${(si % 8) + 1})`);
                  const x = stacked ? gx - bw / 2 : gx - (visible.length * bw + (visible.length - 1) * 3) / 2 + si * (bw + 3);
                  const y = stacked ? (stackY -= h) : padT + plotH - h;
                  return (
                    <rect
                      key={`${s.id}-${i}`}
                      data-point={si === 0 ? i : undefined}
                      x={x}
                      y={y}
                      width={bw}
                      height={h}
                      rx={Math.min(6, bw / 2)}
                      fill={color}
                    >
                      <title>{`${lbl} — ${s.label}: ${pt?.formatted ?? formatCompactIdr(val, currency)}`}</title>
                    </rect>
                  );
                })}
                <text x={gx} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-2)">
                  {lbl}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </ChartFrame>
  );
}

