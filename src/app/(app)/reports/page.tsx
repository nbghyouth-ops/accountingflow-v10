"use client";
import { ModuleOverview } from "@/components/ModuleOverview";
 
import { tr } from "@/lib/tr";
import { useState } from "react";
import { useBiz } from "@/components/shell";
import { Button, Card, DataTable, Empty, ErrorBox, Loading, PageHeader, SelectField, TextField, type Col } from "@/components/ui";
import { downloadCsv, toInputDate, useApi } from "@/lib/client";
import { downloadTableExcel } from "@/lib/excel-export";
import { formatMoney } from "@/lib/money";
import { reportTypesFor } from "@/lib/mode-profile";

const REPORTS = [
  ["trial-balance", "Neraca Saldo", "finance:read"], ["profit-loss", "Laba Rugi", "finance:read"], ["balance-sheet", "Neraca", "finance:read"], ["cash-flow", "Arus Kas", "finance:read"], ["ledger", "Buku Besar", "finance:read"],
  ["sales-daily", "Penjualan Harian", "sales:read"], ["sales-products", "Penjualan per Produk", "sales:read"], ["inventory-valuation", "Nilai Persediaan", "inventory:read"], ["client-summary", "Ringkasan Keuangan Klien", "crm:read"],
] as const;
const MONEY_KEYS = new Set(["debit", "credit", "amount", "balance", "inflow", "outflow", "net", "total", "paid", "tax", "revenue", "cost", "value", "avgCost", "billed", "outstanding"]);

export default function Reports() {
  const biz = useBiz();
  const availAll = REPORTS.filter((r) => biz.can(r[2] as any));
  // R30/WP-B: Mode Sederhana menampilkan tiga laporan siap-baca; Mode Lanjutan semua.
  const avail = reportTypesFor(biz.mode, availAll.map((r) => r[0]))
    .map((key) => availAll.find((r) => r[0] === key))
    .filter((r): r is (typeof REPORTS)[number] => Boolean(r));
  const d = new Date(); const f0 = new Date(d.getFullYear(), d.getMonth(), 1);
  const [selected, setName] = useState<string>(avail[0]?.[0] ?? "");
  const name = avail.some((r) => r[0] === selected) ? selected : (avail[0]?.[0] ?? "");
  const [from, setFrom] = useState(toInputDate(f0)); const [to, setTo] = useState(toInputDate(d)); const [acc, setAcc] = useState("");
  const coa = useApi<any>(name === "ledger" ? "/finance/coa" : null);
  const path = name && (name !== "ledger" || acc) ? `/reports/${name}?from=${from}&to=${to}${acc ? `&accountId=${acc}` : ""}` : null;
  const { data, error, loading, reload } = useApi<any>(path);

  const cols: Col[] = (data?.columns ?? []).map((c: any) => ({ key: c.key, label: c.label, right: c.align === "right", render: (r: any) => MONEY_KEYS.has(c.key) && r[c.key] !== "" && r[c.key] !== undefined ? formatMoney(r[c.key], biz.currency) : (r[c.key] ?? "") }));
  if (!avail.length) return <Empty title={tr("Tidak ada laporan untuk peran perangkat ini")} />;
  return (
    <>
      <PageHeader label={tr("Reports")} title={tr("Laporan & Analitik")} desc={tr("Semua angka bersumber dari jurnal dan transaksi sah. Ekspor tersedia dalam CSV dan Excel (.xlsx) dengan format rapi.")}
        actions={
          // R29 (BF-172/BF-173): slot aksi SELALU ada supaya tinggi header tidak berubah
          // saat data laporan tiba (CLS 390x844 /reports sempat 0,0548). Selama data belum
          // ada tombol disembunyikan (`invisible`), BUKAN `disabled`: tombol disabled
          // berlatar `--color-disabled` (kontras 2,53:1) dan sempat tertangkap axe
          // tepat saat transisi warna ke aktif (responsive-a11y & r29-ui-structure /reports).
          // `visibility:hidden` tetap memesan ruang 44 px, axe melewatinya, dan handler di
          // bawah sudah menjaga `data` sehingga klik sebelum data tidak melakukan apa pun.
          <div className={`flex flex-wrap gap-2${data ? "" : " invisible"}`} aria-hidden={data ? undefined : true}>
            <Button variant="secondary" onClick={() => data && downloadCsv(`${name}-${from}_${to}.csv`, data.columns, data.rows)}>{tr("Ekspor CSV")}</Button>
            <Button onClick={() => data && void downloadTableExcel(data.title, `${name}-${from}_${to}.xlsx`, data.columns.map((c: any) => c.label), data.rows.map((r: any) => data.columns.map((c: any) => MONEY_KEYS.has(c.key) && r[c.key] !== "" && r[c.key] !== undefined ? Number(r[c.key]) : (r[c.key] ?? ""))), biz.currency)}>{tr("Unduh Excel (.xlsx)")}</Button>
          </div>
        } />
      <ModuleOverview scope="reports" />
      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField label={tr("Laporan")} value={name} onChange={setName} options={avail.map((r) => ({ value: r[0], label: tr(r[1]) }))} />
          <TextField label={tr("Dari")} type="date" value={from} onChange={setFrom} max={to} /><TextField label={tr("Sampai / per tanggal")} type="date" value={to} onChange={setTo} min={from} />
          {name === "ledger" && <SelectField label={tr("Akun")} value={acc} onChange={setAcc} placeholder={tr("Pilih akun")} options={(coa.data?.items ?? []).map((a: any) => ({ value: a.id, label: `${a.code} ${a.name}` }))} />}
        </div>
      </Card>
      {!path ? <Empty title={tr("Pilih akun untuk menampilkan buku besar")} /> : error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : data && (
        <Card title={tr(data.title)} desc={data.description ? tr(data.description) : undefined}><DataTable rows={data.rows} columns={cols} caption={tr(data.title)} empty={<Empty title={tr("Tidak ada data pada rentang ini")} hint={tr("Ubah rentang tanggal atau catat transaksi terlebih dahulu.")} />} /></Card>)}
    </>
  );
}
