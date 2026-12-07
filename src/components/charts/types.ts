/**
 * Shared types and pure formatting helpers for Accounting Flow custom SVG charts.
 * Zero runtime dependencies; money values arrive as minor-unit strings/numbers from server.
 */

export type ChartStatus = "ready" | "loading" | "empty" | "error";

export type ChartPoint = {
  label: string;
  value: number;
  /** Exact formatted value from server (used in tooltip/table). */
  formatted?: string;
  href?: string;
};

export type ChartSeries = {
  id: string;
  label: string;
  colorVar?: string;
  points: ChartPoint[];
};

export function formatCompactIdr(val: number, currency = "IDR"): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  const prefix = currency === "IDR" ? "Rp" : `${currency} `;
  if (abs >= 1_000_000_000) return `${sign}${prefix}${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (abs >= 1_000_000) return `${sign}${prefix}${(abs / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  if (abs >= 1_000) return `${sign}${prefix}${(abs / 1_000).toFixed(0)} rb`;
  return `${sign}${prefix}${Math.round(abs)}`;
}

export function niceTicks(minVal: number, maxVal: number, count = 4): number[] {
  const lo = Math.min(0, minVal);
  const hi = Math.max(lo + 1, maxVal);
  const span = hi - lo;
  const rawStep = span / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const start = Math.floor(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= hi + step * 0.5 && ticks.length < 8; v += step) {
    ticks.push(v);
  }
  return ticks;
}

export function toCsvBlob(headers: string[], rows: (string | number)[][]): string {
  const esc = (c: string | number) => {
    let s = String(c ?? "");
    // R30/WP-I: netralkan formula injection (sama dengan ekspor server & `toCsv`).
    // Angka negatif biasa ("-500") tetap utuh agar nominal laporan tidak rusak.
    if (/^[=+@\t\r]/.test(s) || (s.startsWith("-") && !/^-\d+(?:\.\d+)?$/.test(s))) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}
