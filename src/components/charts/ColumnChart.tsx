"use client";

import { useState } from "react";
import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, niceTicks, type ChartPoint, type ChartStatus } from "./types";

export function ColumnChart({
  points,
  summary,
  currency = "IDR",
  height = 240,
  status = "ready",
  onRetry,
  onPointClick,
}: {
  points: ChartPoint[];
  summary: string;
  currency?: string;
  height?: 160 | 240 | 320;
  status?: ChartStatus;
  onRetry?: () => void;
  onPointClick?: (href?: string) => void;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const hasData = points.length > 0 && points.some((p) => p.value !== 0);
  const maxIdx = points.reduce((best, p, i) => (p.value > (points[best]?.value ?? -Infinity) ? i : best), 0);

  const W = 680;
  const H = height;
  const padL = 56;
  const padR = 16;
  const padT = 24;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxV = Math.max(1, ...points.map((p) => p.value));
  const ticks = niceTicks(0, maxV, 4);
  const yMax = ticks[ticks.length - 1] ?? maxV;

  const step = plotW / Math.max(1, points.length);
  const bw = Math.max(10, Math.min(36, step - 6));
  const rx = Math.min(8, bw / 2);

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Label", "Nilai"]}
      tableRows={points.map((p) => [p.label, p.formatted ?? p.value])}
      csvFilename="kolom.csv"
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={summary}
        className="h-auto w-full select-none"
        tabIndex={0}
        onKeyDown={(e) => {
          if (!points.length) return;
          if (e.key === "ArrowRight") setActiveIdx((i) => (i === null ? 0 : Math.min(points.length - 1, i + 1)));
          if (e.key === "ArrowLeft") setActiveIdx((i) => (i === null ? 0 : Math.max(0, i - 1)));
          if (e.key === "Escape") setActiveIdx(null);
        }}
      >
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

        {points.map((p, i) => {
          const h = Math.max(4, (Math.max(0, p.value) / Math.max(1, yMax)) * plotH);
          const x = padL + i * step + (step - bw) / 2;
          const y = padT + plotH - h;
          const isHighlight = activeIdx !== null ? activeIdx === i : i === maxIdx;
          return (
            <g key={p.label}>
              <rect
                data-point={i}
                x={x}
                y={y}
                width={bw}
                height={h}
                rx={rx}
                fill={isHighlight ? "var(--chart-1)" : "var(--chart-3)"}
                className={p.href ? "cursor-pointer" : undefined}
                onMouseEnter={() => setActiveIdx(i)}
                onMouseLeave={() => setActiveIdx(null)}
                onClick={() => p.href && onPointClick?.(p.href)}
              >
                <title>{`${p.label}: ${p.formatted ?? formatCompactIdr(p.value, currency)}`}</title>
              </rect>
              {isHighlight && (
                <g>
                  <rect
                    x={Math.max(padL, Math.min(W - 96, x + bw / 2 - 44))}
                    y={Math.max(2, y - 22)}
                    width="88"
                    height="18"
                    rx="9"
                    fill="var(--color-action)"
                  />
                  <text
                    x={Math.max(padL + 44, Math.min(W - 52, x + bw / 2))}
                    y={Math.max(14, y - 9.5)}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="var(--color-canvas)"
                    className="tnum"
                  >
                    {formatCompactIdr(p.value, currency)}
                  </text>
                </g>
              )}
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-2)">
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}
