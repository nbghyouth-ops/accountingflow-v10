"use client";

import { ChartFrame } from "./ChartFrame";
import { DeltaChip } from "./StatusPill";
import { formatCompactIdr, type ChartStatus } from "./types";

export type HBarItem = {
  label: string;
  value: number;
  formatted?: string;
  deltaPct?: number | null;
  href?: string;
};

export function HBarList({
  items,
  currency = "IDR",
  status = "ready",
  onRetry,
  onItemClick,
}: {
  items: HBarItem[];
  currency?: string;
  status?: ChartStatus;
  onRetry?: () => void;
  onItemClick?: (href?: string) => void;
}) {
  const maxV = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  const hasData = items.length > 0 && items.some((i) => i.value !== 0);

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Item", "Nilai"]}
      tableRows={items.map((i) => [i.label, i.formatted ?? i.value])}
      csvFilename="peringkat.csv"
    >
      <ul className="space-y-3">
        {items.map((item, idx) => {
          const pct = Math.min(100, Math.max(2, (Math.abs(item.value) / maxV) * 100));
          return (
            <li key={`${item.label}-${idx}`} data-point={idx} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                {item.href ? (
                  <button
                    type="button"
                    onClick={() => onItemClick?.(item.href)}
                    className="min-w-0 truncate text-left font-medium text-ink hover:underline"
                    title={item.label}
                  >
                    {item.label}
                  </button>
                ) : (
                  <span className="min-w-0 truncate font-medium text-ink" title={item.label}>
                    {item.label}
                  </span>
                )}
                <div className="flex shrink-0 items-center gap-1.5">
                  {item.deltaPct !== undefined && <DeltaChip deltaPct={item.deltaPct} />}
                  <span className="font-semibold text-ink tnum">{item.formatted ?? formatCompactIdr(item.value, currency)}</span>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct.toFixed(1)}%`,
                    background: idx === 0 ? "var(--chart-1)" : "var(--chart-2)",
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </ChartFrame>
  );
}
