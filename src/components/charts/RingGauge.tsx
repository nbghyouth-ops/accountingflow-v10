"use client";

import { ChartFrame } from "./ChartFrame";
import type { ChartStatus } from "./types";

export function RingGauge({
  valuePct,
  label,
  summary,
  naReason,
  status = "ready",
  onRetry,
}: {
  valuePct: number | null;
  label: string;
  summary: string;
  naReason?: string;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const R = 64;
  const C = 2 * Math.PI * R;
  const clamped = valuePct === null ? 0 : Math.min(100, Math.max(0, Math.abs(valuePct)));
  const dash = (clamped / 100) * C;
  const isNeg = (valuePct ?? 0) < 0;

  return (
    <ChartFrame
      status={status}
      onRetry={onRetry}
      tableHeaders={["Metrik", "Nilai"]}
      tableRows={[[label, valuePct === null ? `N/A (${naReason ?? "periode lalu kosong"})` : `${valuePct.toFixed(1)}%`]]}
      csvFilename="pertumbuhan.csv"
    >
      <div className="flex flex-col items-center justify-center py-2">
        <svg viewBox="0 0 160 160" role="img" aria-label={summary} className="h-40 w-40">
          <circle cx="80" cy="80" r={R} fill="none" stroke="var(--color-surface-2)" strokeWidth="14" />
          {valuePct !== null && (
            <circle
              data-point={0}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke={isNeg ? "var(--color-danger)" : "var(--chart-2)"}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${dash.toFixed(2)} ${C.toFixed(2)}`}
              transform="rotate(-90 80 80)"
            />
          )}
          <text x="80" y="78" textAnchor="middle" fontSize="22" fontWeight="600" fill="var(--color-ink)" className="tnum">
            {valuePct === null ? "N/A" : `${valuePct > 0 ? "+" : ""}${valuePct.toFixed(1).replace(".", ",")}%`}
          </text>
          <text x="80" y="98" textAnchor="middle" fontSize="11" fill="var(--color-ink-2)">
            {valuePct === null ? (naReason ?? "Periode lalu kosong").slice(0, 20) : label}
          </text>
        </svg>
      </div>
    </ChartFrame>
  );
}
