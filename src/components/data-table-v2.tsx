"use client";

import { TableCore, type TableCoreColumn, type TableCoreFilter } from "@/components/table-core";

export type DataTableV2Column<T> = TableCoreColumn<T>;
export type DataTableV2Filter = TableCoreFilter;

/**
 * Tabel v2 dengan data dari server (§C.8). Semua perilaku (urut, cari, filter,
 * paginasi, kerapatan, mode kartu, ekspor) berasal dari `TableCore` agar tabel
 * di seluruh aplikasi konsisten; varian ini hanya menambahkan mode server-side.
 */
export function DataTableV2<T extends Record<string, unknown>>(props: {
  caption: string;
  columns: DataTableV2Column<T>[];
  rows: T[];
  rowKey: (row: T, idx: number) => string;
  filters?: DataTableV2Filter[];
  activeFilter?: string;
  onFilterChange?: (key: string) => void;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyHint?: string;
  csvFilename?: string;
  serverTotal?: number;
  onServerQuery?: (q: { page: number; pageSize: number; sortKey: string | null; sortDir: "asc" | "desc"; search: string }) => void;
  defaultPageSize?: number;
  /** D-R29-22: tinggi kartu dipatok sebanyak baris ini (tabel ringkasan modul). */
  reserveRows?: number;
  /** R30/WP-B: sembunyikan pencarian/filter/ekspor pada Mode Sederhana. */
  simple?: boolean;
}) {
  return <TableCore<T> {...props} />;
}
