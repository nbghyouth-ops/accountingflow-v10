"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTx } from "./use-tx";
import { toCsvBlob } from "./charts/types";

/**
 * Inti tabel profesional (R29 §C.8) — SATU implementasi untuk semua tabel.
 *
 * Fitur: pencarian (debounce 300 ms), pengurutan per kolom (`aria-sort`),
 * filter chip, paginasi 10/25/50 + ringkasan "Menampilkan a–b dari N entri",
 * header lengket, kolom angka rata kanan `tnum`, mode kartu di layar sempit,
 * kerapatan nyaman/ringkas, ekspor CSV yang mengikuti tampilan, skeleton,
 * keadaan kosong/error nyata, dan navigasi keyboard bawaan.
 *
 * `DataTableV2` (server-side) dan `DataTable` (client-side, dipakai halaman
 * lama) sama-sama membungkus komponen ini agar perilakunya tidak bercabang.
 */
export type TableCoreColumn<T> = {
  key: string;
  label: string;
  align?: "left" | "right";
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
};

export type TableCoreFilter = { key: string; label: string };

/**
 * D-R29-20 — kerangka tabel yang meniru STRUKTUR tabel sebenarnya.
 *
 * Tinggi kerangka tebakan selalu meleset dari tinggi data (jumlah baris `pageSize`,
 * pembungkusan teks, kolom kanan). Kerangka ini memakai `<table>`, `<thead>` dengan
 * label kolom yang sama (disembunyikan secara visual, tetap dihitung tingginya) dan
 * `rows` baris `<tr>` berisi kotak setinggi satu baris teks (`h-5`). Hasilnya tinggi
 * kartu tidak berubah ketika data tiba, di desktop maupun mode kartu layar sempit.
 */
function SkeletonTable<T extends Record<string, unknown>>({
  caption,
  columns,
  rows,
  dense,
}: {
  caption: string;
  columns: TableCoreColumn<T>[];
  rows: number;
  dense: boolean;
}) {
  const tx = useTx();
  return (
    <div aria-hidden="true">
      <div className={`table-wrap hidden md:block ${dense ? "table-dense" : ""}`}>
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={c.align === "right" ? "r" : ""}>
                  <span className="inline-flex min-h-[44px] items-center gap-1 font-semibold uppercase tracking-[0.04em] text-transparent">
                    {c.label || "Aksi"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, i) => (
              <tr key={i}>
                {columns.map((c, ci) => (
                  <td key={c.key} className={`${c.align === "right" ? "r" : ""} ${ci === 0 ? "font-medium" : ""}`}>
                    <div className={`skeleton h-5 rounded bg-surface-2 ${c.align === "right" ? "ml-auto w-16" : "w-full max-w-[140px]"}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* BF-170: mode kartu memakai satu kolom `minmax(0, 1fr)`; tanpa itu trek grid
          memakai lebar min-content dan meluap pada 195 px (390 px @ zoom 200%). */}
      <ul className="grid grid-cols-1 gap-2.5 px-0 md:hidden">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="card min-w-0 space-y-1.5 p-4">
            {columns.map((c) => (
              <div key={c.key} className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
                <span className="min-w-0 break-words font-medium text-transparent">{tx(c.label)}</span>
                <div className={`skeleton h-4 shrink-0 rounded bg-surface-2 ${c.align === "right" ? "w-16" : "w-24"}`} />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TableCore<T extends Record<string, unknown>>({
  caption,
  columns,
  rows,
  rowKey,
  filters,
  activeFilter,
  onFilterChange,
  onRowClick,
  loading = false,
  error = null,
  onRetry,
  emptyNode,
  emptyTitle = "Belum ada data",
  emptyHint = "Data akan muncul setelah dicatat.",
  csvFilename = "tabel.csv",
  serverTotal,
  onServerQuery,
  defaultPageSize = 10,
  reserveRows,
  simple = false,
}: {
  caption: string;
  columns: TableCoreColumn<T>[];
  rows: T[];
  rowKey: (row: T, idx: number) => string;
  filters?: TableCoreFilter[];
  activeFilter?: string;
  onFilterChange?: (key: string) => void;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyNode?: ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
  csvFilename?: string;
  serverTotal?: number;
  onServerQuery?: (q: { page: number; pageSize: number; sortKey: string | null; sortDir: "asc" | "desc"; search: string }) => void;
  defaultPageSize?: number;
  /**
   * D-R29-22: jumlah baris ruang yang DIPATOK. Dipakai tabel ringkasan modul yang
   * isinya biasanya lebih pendek dari satu halaman: kerangka sebanyak `reserveRows`
   * tetap ada (tak terlihat) di belakang tabel nyata, sehingga tinggi kartu sama
   * sebelum dan sesudah data tiba — tidak ada isi di bawahnya yang bergeser.
   */
  reserveRows?: number;
  /**
   * R30/WP-B: Mode Sederhana hanya menampilkan kolom inti, pengurutan dasar, tanpa
   * pencarian/filter lanjutan/ekspor. Menyembunyikan KONTROL, bukan data (data tetap
   * ada di server dan dapat dibuka di Mode Lanjutan).
   */
  simple?: boolean;
}) {
  const tx = useTx();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [dense, setDense] = useState(false);
  // D-R29-22: tinggi kerangka/penahan ruang; `reserveRows` hanya dipakai tabel ringkasan.
  const skeletonRows = reserveRows ?? pageSize;

  // Callback disimpan di ref: pemanggil biasanya mengirim arrow baru tiap render,
  // dan memasukkannya ke dependensi efek akan memicu setState tanpa henti.
  // Nilai ref diperbarui di efek (bukan saat render) sesuai aturan React 19.
  const serverQueryRef = useRef(onServerQuery);
  useEffect(() => {
    serverQueryRef.current = onServerQuery;
  }, [onServerQuery]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    serverQueryRef.current?.({ page, pageSize, sortKey, sortDir, search });
  }, [page, pageSize, sortKey, sortDir, search]);

  const filtered = useMemo(() => {
    if (onServerQuery) return rows;
    if (!search) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) =>
      columns.some((c) => {
        const v = c.exportValue ? c.exportValue(r) : r[c.key];
        return String(v ?? "").toLowerCase().includes(q);
      })
    );
  }, [rows, search, columns, onServerQuery]);

  const sorted = useMemo(() => {
    if (onServerQuery || !sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;
    return [...filtered].sort((a, b) => {
      const av = col.sortValue ? col.sortValue(a) : (a[col.key] as string | number);
      const bv = col.sortValue ? col.sortValue(b) : (b[col.key] as string | number);
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av ?? "").localeCompare(String(bv ?? ""), "id");
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, columns, onServerQuery]);

  const total = serverTotal ?? sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = onServerQuery ? sorted : sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  }

  function downloadCsv() {
    const headers = columns.map((c) => c.label);
    const dataRows = sorted.map((r) =>
      columns.map((c) => (c.exportValue ? c.exportValue(r) : String(r[c.key] ?? "")))
    );
    const csv = toCsvBlob(headers, dataRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const startIdx = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(total, safePage * pageSize);
  // BF-R30-01: kotak cari/ekspor tidak boleh hilang saat pencarian menyisakan <=4 baris;
  // tanpa ini pengguna tidak punya cara menghapus kata kunci selain memuat ulang halaman.
  const showToolbar = !simple && (total > 4 || Boolean(filters?.length) || Boolean(search) || Boolean(searchInput));

  return (
    <div className="space-y-3">
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* BF-170: `!w-56` (224 px) dulu memaksa lebar tetap dan meluap 29 px pada lebar
                tata letak 195 px (390 px @ zoom 200%). Di layar sempit input selebar kartu;
                mulai `sm` barulah 224 px. */}
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tx("Cari…")}
              aria-label={tx("Cari di tabel")}
              className="field-input sm:!w-56"
            />
            {filters && filters.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {filters.map((f) => {
                  const active = activeFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => {
                        onFilterChange?.(f.key);
                        setPage(1);
                      }}
                      className={`min-h-[44px] rounded-full border px-3 text-xs font-semibold transition-colors ${
                        active
                          ? "border-[var(--color-action)] bg-[var(--color-action)] text-white"
                          : "border-line bg-white text-ink-2 hover:bg-surface-2"
                      }`}
                    >
                      {tx(f.label)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDense((d) => !d)}
              aria-pressed={dense}
              className="min-h-[44px] rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-surface"
            >
              {dense ? tx("Nyaman") : tx("Ringkas")}
            </button>
            <button
              type="button"
              onClick={downloadCsv}
              disabled={sorted.length === 0}
              className="min-h-[44px] rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-ink hover:bg-surface disabled:opacity-50"
            >
              {tx("Ekspor CSV")}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        // D-R29-20: kerangka = STRUKTUR tabel yang sama (kepala kolom + `pageSize` baris),
        // bukan tinggi tebakan. Dulu 4 baris 216 px lalu data 10 baris ±500 px membuat kartu
        // tumbuh dan mendorong isi di bawahnya (CLS 0,29–0,39 pada 844×390 di mesin
        // berbeban). Dengan struktur yang identik, tinggi tidak berubah saat data tiba.
        <div aria-busy="true">
          <span className="sr-only">{tx("Memuat data")}</span>
          <SkeletonTable caption={caption} columns={columns} rows={skeletonRows} dense={dense} />
        </div>
      ) : error ? (
        <div className="relative">
          <SkeletonTable caption={caption} columns={columns} rows={skeletonRows} dense={dense} />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="text-sm font-semibold text-[var(--color-danger)]">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] rounded-xl bg-[var(--color-action)] px-4 text-xs font-semibold text-white"
              >
                {tx("Coba lagi")}
              </button>
            )}
          </div>
        </div>
      ) : paged.length === 0 ? (
        // Keadaan kosong memakai kerangka yang sama sebagai penahan ruang (tak terlihat),
        // supaya kartu tidak menyusut dan menggeser konten di bawahnya.
        <div className="relative">
          <SkeletonTable caption={caption} columns={columns} rows={skeletonRows} dense={dense} />
          <div className="absolute inset-0 flex w-full flex-col items-center justify-center">
            <div className="w-full">
              {emptyNode ?? (
                <div className="table-wrap flex flex-col items-center justify-center gap-1 p-8 text-center">
                  <p className="text-sm font-semibold text-ink">{tx(emptyTitle)}</p>
                  <p className="text-xs text-ink-2">{tx(emptyHint)}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className={reserveRows ? "grid grid-cols-1" : undefined}>
          {reserveRows ? (
            // D-R29-22: kerangka sebanyak `reserveRows` tetap menempati ruang (tak terlihat,
            // tak terbaca pembaca layar) DI BELAKANG tabel nyata. Bila data lebih pendek,
            // tinggi kartu tetap; bila lebih panjang, kartu tumbuh wajar.
            <div className="invisible col-start-1 row-start-1" aria-hidden="true">
              <SkeletonTable caption={caption} columns={columns} rows={reserveRows} dense={dense} />
            </div>
          ) : null}
          <div className={reserveRows ? "col-start-1 row-start-1 min-w-0" : "contents"}>
          <div className={`table-wrap hidden md:block ${dense ? "table-dense" : ""}`} tabIndex={0}>
            <table>
              <caption className="sr-only">{caption}</caption>
              <thead className="sticky top-0 z-10">
                <tr>
                  {columns.map((c) => {
                    const isSorted = sortKey === c.key;
                    const ariaSort = isSorted ? (sortDir === "asc" ? "ascending" : "descending") : "none";
                    const canSort = c.sortable === true;
                    return (
                      <th key={c.key} scope="col" aria-sort={canSort ? ariaSort : undefined} className={c.align === "right" ? "r" : ""}>
                        {canSort ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.key)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1 font-semibold uppercase tracking-[0.04em] text-ink-2 hover:text-ink"
                          >
                            <span>{tx(c.label)}</span>
                            <span aria-hidden>{isSorted ? (sortDir === "asc" ? "▲" : "▼") : "↕"}</span>
                          </button>
                        ) : (
                          <span className={c.label ? undefined : "sr-only"}>{c.label || tx("Aksi")}</span>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {paged.map((r, idx) => (
                  <tr
                    key={rowKey(r, idx)}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                    className={onRowClick ? "cursor-pointer" : undefined}
                  >
                    {columns.map((c, ci) => (
                      <td
                        key={c.key}
                        className={`${c.align === "right" ? "r tnum" : ""} ${ci === 0 ? "font-medium text-ink" : ""}`}
                      >
                        {c.render(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mode kartu untuk layar sempit (§C.8) */}
          {/* Penanda `data-table-mirror` = cermin baris tabel yang SAMA untuk layar sempit:
              isinya data tenant (nama akun/produk/klien), bukan teks antarmuka. */}
          <ul className="grid grid-cols-1 gap-2.5 md:hidden" data-table-mirror="true">
            {paged.map((r, idx) => (
              <li key={rowKey(r, idx)} className="card min-w-0 space-y-1.5 p-4">
                {columns.map((c) => (
                  <div key={c.key} className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 break-words font-medium text-ink-2">{tx(c.label)}</span>
                    <span className={`min-w-0 break-words text-right ${c.align === "right" ? "tnum font-semibold text-ink" : "text-ink"}`}>{c.render(r)}</span>
                  </div>
                ))}
              </li>
            ))}
          </ul>
          </div>
        </div>
      )}

      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
        <p className="tnum">
          {tx("Menampilkan")} {startIdx}–{endIdx} {tx("dari")} {total} {tx("entri")}
        </p>
        {totalPages > 1 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <select
              aria-label={tx("Baris per halaman")}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="min-h-[44px] rounded-xl border border-line bg-white px-2.5 text-xs text-ink"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink disabled:opacity-45"
            >
              {tx("Sebelumnya")}
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[44px] rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink disabled:opacity-45"
            >
              {tx("Berikutnya")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

