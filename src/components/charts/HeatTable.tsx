"use client";

import { tr } from "@/lib/tr";
import { ChartFrame } from "./ChartFrame";
import { formatCompactIdr, type ChartStatus } from "./types";

export type HeatRow = {
  label: string;
  cells: { value: number; formatted?: string }[];
};

export function HeatTable({
  columns,
  rows,
  currency = "IDR",
  status = "ready",
  onRetry,
}: {
  columns: string[];
  rows: HeatRow[];
  currency?: string;
  status?: ChartStatus;
  onRetry?: () => void;
}) {
  const maxVal = Math.max(1, ...rows.flatMap((r) => r.cells.map((c) => Math.abs(c.value))));
  const hasData = rows.length > 0 && rows.some((r) => r.cells.some((c) => c.value !== 0));

  return (
    <ChartFrame
      status={status !== "ready" ? status : hasData ? "ready" : "empty"}
      onRetry={onRetry}
      tableHeaders={["Nama", ...columns]}
      tableRows={rows.map((r) => [r.label, ...r.cells.map((c) => c.formatted ?? c.value)])}
      csvFilename="matriks-intensitas.csv"
    >
      <div className="table-wrap" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>{tr("Nama")}</th>
              {columns.map((c) => (
                <th key={c} className="r">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={`${r.label}-${ri}`}>
                <td className="font-medium text-ink">{r.label}</td>
                {r.cells.map((c, ci) => {
                  const alpha = Math.min(0.45, Math.max(0.04, (Math.abs(c.value) / maxVal) * 0.45));
                  return (
                    <td
                      key={ci}
                      className="r tnum font-medium text-ink"
                      style={{ backgroundColor: c.value > 0 ? `rgba(143, 163, 240, ${alpha.toFixed(2)})` : undefined }}
                    >
                      {c.formatted ?? formatCompactIdr(c.value, currency)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartFrame>
  );
}
