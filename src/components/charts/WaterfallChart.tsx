"use client";

import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, niceTicks, type ChartStatus } from "./types";

export type WaterfallStep = {
  label: string;
  value: number;
  formatted?: string;
  kind?: "total" | "delta";
};

export function WaterfallChart({
  steps,
  summary,
  currency = "IDR",
  height = 240,
  status = "ready",
  onRetry,
}: {
  steps: WaterfallStep[];
  summary: string;
  currency?: string;
  height?: 160 | 240 | 320;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const hasData = steps.length > 0 && steps.some((s) => s.value !== 0);
  let running = 0;
  const bars: { label: string; value: number; formatted?: string; kind?: "total" | "delta"; start: number; end: number }[] = [];
  for (const s of steps) {
    if (s.kind === "total") {
      bars.push({ ...s, start: 0, end: s.value });
      running = s.value;
    } else {
      const start = running;
      const end = running + s.value;
      running = end;
      bars.push({ ...s, start, end });
    }
  }

  const minV = Math.min(0, ...bars.flatMap((b) => [b.start, b.end]));
  const maxV = Math.max(1, ...bars.flatMap((b) => [b.start, b.end]));
  const ticks = niceTicks(minV, maxV, 4);
  const yMin = ticks[0] ?? minV;
  const yMax = ticks[ticks.length - 1] ?? maxV;
  const ySpan = Math.max(1, yMax - yMin);

  const W = 680;
  const H = height;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepW = plotW / Math.max(1, bars.length);
  const bw = Math.max(14, Math.min(44, stepW - 12));
  const yAt = (v: number) => padT + plotH - ((v - yMin) / ySpan) * plotH;

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Komponen", "Nilai"]}
      tableRows={steps.map((s) => [s.label, s.formatted ?? s.value])}
      csvFilename="laba-rugi-waterfall.csv"
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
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

        {bars.map((b, i) => {
          const x = padL + i * stepW + (stepW - bw) / 2;
          const y1 = yAt(Math.max(b.start, b.end));
          const y2 = yAt(Math.min(b.start, b.end));
          const h = Math.max(4, y2 - y1);
          const fill =
            b.kind === "total"
              ? "var(--chart-1)"
              : b.value >= 0
                ? "var(--color-success)"
                : "var(--color-danger)";
          return (
            <g key={b.label}>
              <rect data-point={i} x={x} y={y1} width={bw} height={h} rx="6" fill={fill}>
                <title>{`${b.label}: ${b.formatted ?? formatCompactIdr(b.value, currency)}`}</title>
              </rect>
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-2)">
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}
