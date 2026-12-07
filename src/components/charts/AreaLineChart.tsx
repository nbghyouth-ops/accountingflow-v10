"use client";

import { useId, useState } from "react";
import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, niceTicks, type ChartSeries, type ChartStatus } from "./types";

export function AreaLineChart({
  series,
  summary,
  currency = "IDR",
  height = 240,
  status = "ready",
  onRetry,
  onPointClick,
}: {
  series: ChartSeries[];
  summary: string;
  currency?: string;
  height?: 160 | 240 | 320;
  status?: ChartStatus;
  onRetry?: () => void;
  onPointClick?: (href?: string) => void;
}) {
  const pid = useId().replace(/:/g, "");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const visibleSeries = series.filter((s) => !hidden.has(s.id));
  const labels = series[0]?.points.map((p) => p.label) ?? [];
  const allVals = visibleSeries.flatMap((s) => s.points.map((p) => p.value));
  const hasData = labels.length > 0 && allVals.some((v) => v !== 0);

  const W = 680;
  const H = height;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minV = allVals.length ? Math.min(0, ...allVals) : 0;
  const maxV = allVals.length ? Math.max(1, ...allVals) : 1;
  const ticks = niceTicks(minV, maxV, 4);
  const yMin = ticks[0] ?? 0;
  const yMax = ticks[ticks.length - 1] ?? maxV;
  const ySpan = Math.max(1, yMax - yMin);

  const xAt = (i: number) => padL + (labels.length <= 1 ? plotW / 2 : (i / (labels.length - 1)) * plotW);
  const yAt = (v: number) => padT + plotH - ((v - yMin) / ySpan) * plotH;

  function toggleSeries(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (series.length - next.size > 1) next.add(id);
      return next;
    });
  }

  const tableHeaders = ["Periode", ...visibleSeries.map((s) => s.label)];
  const tableRows = labels.map((lbl, i) => [
    lbl,
    ...visibleSeries.map((s) => s.points[i]?.formatted ?? s.points[i]?.value ?? 0),
  ]);

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={tableHeaders}
      tableRows={tableRows}
      csvFilename="tren-area.csv"
    >
      <div className="space-y-2">
        {series.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {series.map((s, si) => {
              const off = hidden.has(s.id);
              const color = s.colorVar ?? `var(--chart-${(si % 8) + 1})`;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSeries(s.id)}
                  aria-pressed={!off}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-2.5 text-xs font-medium transition-opacity ${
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
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={summary}
          className="h-auto w-full select-none"
          tabIndex={0}
          onKeyDown={(e) => {
            if (!labels.length) return;
            if (e.key === "ArrowRight") setActiveIdx((i) => (i === null ? 0 : Math.min(labels.length - 1, i + 1)));
            if (e.key === "ArrowLeft") setActiveIdx((i) => (i === null ? 0 : Math.max(0, i - 1)));
            if (e.key === "Escape") setActiveIdx(null);
          }}
        >
          <defs>
            {visibleSeries.map((s, si) => {
              const color = s.colorVar ?? `var(--chart-${(si % 8) + 1})`;
              return (
                <linearGradient key={s.id} id={`area-${pid}-${si}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="0.14" />
                  <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
              );
            })}
          </defs>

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

          {visibleSeries.map((s, si) => {
            const color = s.colorVar ?? `var(--chart-${(si % 8) + 1})`;
            const pts = s.points.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.value).toFixed(1)}`);
            const areaPts = [
              `${xAt(0).toFixed(1)},${yAt(yMin).toFixed(1)}`,
              ...pts,
              `${xAt(s.points.length - 1).toFixed(1)},${yAt(yMin).toFixed(1)}`,
            ].join(" ");
            return (
              <g key={s.id}>
                <polygon points={areaPts} fill={`url(#area-${pid}-${si})`} />
                <polyline
                  fill="none"
                  stroke={color}
                  strokeWidth={si === 0 ? "2.4" : "1.8"}
                  strokeDasharray={si > 0 ? "5 4" : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pts.join(" ")}
                />
                {s.points.map((p, i) => (
                  <circle
                    key={`${s.id}-${i}`}
                    data-point={si === 0 ? i : undefined}
                    cx={xAt(i)}
                    cy={yAt(p.value)}
                    r={activeIdx === i ? 5 : 3.5}
                    fill={color}
                    stroke="var(--color-canvas)"
                    strokeWidth="2"
                    className={p.href ? "cursor-pointer" : undefined}
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => p.href && onPointClick?.(p.href)}
                  >
                    <title>{`${p.label} — ${s.label}: ${p.formatted ?? formatCompactIdr(p.value, currency)}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}

          {labels.map((lbl, i) => {
            const step = Math.max(1, Math.ceil(labels.length / 8));
            if (i % step !== 0 && i !== labels.length - 1) return null;
            return (
              <text key={i} x={xAt(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-2)">
                {lbl}
              </text>
            );
          })}
        </svg>

        {activeIdx !== null && labels[activeIdx] && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-3 py-1.5 text-xs text-ink">
            <span className="font-semibold">{labels[activeIdx]}</span>
            {visibleSeries.map((s) => {
              const p = s.points[activeIdx];
              return (
                <span key={s.id} className="tnum text-ink-2">
                  {s.label}: <strong className="text-ink">{p?.formatted ?? formatCompactIdr(p?.value ?? 0, currency)}</strong>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </ChartFrame>
  );
}

