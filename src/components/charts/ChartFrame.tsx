"use client";

import type { ReactNode } from "react";
import { useTx } from "@/components/ui";
import { toCsvBlob, type ChartStatus } from "./types";

export function ChartFrame({
  status = "ready",
  emptyTitle = "Belum ada data untuk ditampilkan",
  emptyHint = "Catat transaksi terlebih dahulu agar grafik dapat dihitung.",
  emptyAction,
  onRetry,
  tableHeaders,
  tableRows,
  csvFilename = "grafik.csv",
  children,
}: {
  status?: ChartStatus;
  emptyTitle?: string;
  emptyHint?: string;
  emptyAction?: ReactNode;
  onRetry?: () => void;
  tableHeaders?: string[];
  tableRows?: (string | number)[][];
  csvFilename?: string;
  children: ReactNode;
}) {
  const tx = useTx();

  if (status === "loading") {
    return (
      <div className="space-y-3 py-4" aria-busy="true" aria-label={tx("Memuat grafik")}>
        <div className="skeleton h-40 w-full rounded-xl bg-surface-2" />
        <div className="flex gap-2">
          <div className="skeleton h-3 w-20 rounded bg-surface-2" />
          <div className="skeleton h-3 w-24 rounded bg-surface-2" />
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2/60 p-4 text-center">
        <p className="text-sm font-semibold text-ink">{tx("Gagal memuat grafik")}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] rounded-xl bg-[var(--color-action)] px-4 text-xs font-semibold text-white hover:bg-[var(--color-action-hover)]"
          >
            {tx("Coba lagi")}
          </button>
        )}
      </div>
    );
  }

  if (status === "empty") {
    return (
      <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-2/40 p-5 text-center">
        <p className="text-sm font-semibold text-ink">{tx(emptyTitle)}</p>
        <p className="max-w-md text-xs text-ink-2">{tx(emptyHint)}</p>
        {emptyAction && <div className="mt-1">{emptyAction}</div>}
      </div>
    );
  }

  function downloadCsv() {
    if (!tableHeaders || !tableRows) return;
    const csv = toCsvBlob(tableHeaders, tableRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-2">
      {children}
      {tableHeaders && tableRows && tableRows.length > 0 && (
        <details className="pt-1 text-xs text-ink-2">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 font-medium text-ink-2 hover:text-ink">
            {tx("Lihat sebagai tabel")}
          </summary>
          <div className="mt-2 space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={downloadCsv}
                className="min-h-[44px] rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-surface"
              >
                {tx("Unduh CSV")}
              </button>
            </div>
            <div className="table-wrap max-h-60 overflow-y-auto" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    {tableHeaders.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, ci) => (
                        <td key={ci} className={typeof cell === "number" ? "r tnum" : ""}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      )}
    </div>
  );
}
