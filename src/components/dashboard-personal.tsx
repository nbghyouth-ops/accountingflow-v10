"use client";

/**
 * R27 D.1 — Beranda Pribadi (konteks "Pribadi").
 *
 * Ruang data pemilik yang TERPISAH dari data bisnis:
 *  - hanya dibuka pemilik (`personal:read`, rute server memakai `ownerSpace: true` → RLS dua lapis:
 *    RLS baris `owner_id = app.user_id` + konteks owner pada transaksi DB);
 *  - komponen ini HANYA memanggil `/v6/personal/*` dan `/v6/bridge/*`; tidak ada satu pun
 *    angka bisnis di sini dan tidak ada satu pun angka pribadi yang masuk Beranda bisnis;
 *  - setiap kartu gagal sendiri: pesan + "Coba lagi" tanpa menjatuhkan kartu lain;
 *  - tanpa angka contoh: kosong berarti ajakan nyata (buat akun pribadi/anggaran/tujuan).
 *
 * Dijaga tes: `tests/integration/personal-home.test.ts` (isolasi lintas pemilik + paritas angka
 * dengan endpoint sumber) dan `tests/unit/personal-home-isolation.test.ts` (tidak ada endpoint
 * bisnis yang dipanggil, tidak ada angka bisnis yang ditampilkan).
 */
import Link from "next/link";
import { useState } from "react";
import { tr } from "@/lib/tr";
import { useBiz } from "@/components/shell";
import { Badge, Button, Card, DataTable, Empty, Kpi, Loading, TextField } from "@/components/ui";
import { useApi } from "@/lib/client";
import { formatMoney } from "@/lib/money";

type Summary = {
  month: string;
  balance: string;
  income: string;
  expense: string;
  net: string;
  budgets: { category: string; amount: string; spent: string; usage: number | string }[];
  goals: { id: string; name: string; targetAmount: string; savedAmount: string; targetDate: string | null; status: string }[];
};

const monthNow = () => new Date().toISOString().slice(0, 7);

/** Kartu yang gagal menampilkan galatnya sendiri + tombol coba lagi (bukan Beranda yang gagal). */
function CardError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3 text-sm text-ink-2" role="alert">
      <p>{error}</p>
      <Button variant="secondary" className="mt-2" onClick={onRetry}>
        {tr("Coba lagi")}
      </Button>
    </div>
  );
}

export function DashboardPersonal() {
  const biz = useBiz();
  const [month, setMonth] = useState(monthNow);
  const cur = biz.currency;
  const m = (v: unknown) => formatMoney(String(v ?? 0), cur);
  const summary = useApi<Summary>(`/v6/personal/summary?month=${month}`);
  const txs = useApi<{ items: any[] }>("/v6/personal/transactions?limit=5");
  // Jembatan pemilik: pemetaan akun pribadi ↔ akun bisnis dan posting terakhirnya.
  const maps = useApi<{ items: any[] }>("/v6/bridge/mappings");
  const posts = useApi<{ items: any[] }>("/v6/bridge/postings");
  const s = summary.data;

  return (
    <div className="grid gap-6" data-testid="dashboard-personal">
      <Card
        title={tr("Pribadi")}
        desc={tr("Ruang data pemilik yang terpisah dari bisnis. Angka di sini tidak pernah muncul pada laporan usaha.")}
        actions={<TextField label={tr("Bulan")} type="month" value={month} onChange={setMonth} />}
      >
        {summary.error ? (
          <CardError error={summary.error} onRetry={summary.reload} />
        ) : summary.loading && !s ? (
          <Loading text={tr("Memuat ringkasan pribadi...")} />
        ) : s ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Kpi pastel="lavender" label={tr("Saldo pribadi")} value={m(s.balance)} hint={tr("Seluruh akun pribadi")} />
            <Kpi label={tr("Pemasukan bulan ini")} value={m(s.income)} hint={month} />
            <Kpi
              label={tr("Pengeluaran bulan ini")}
              value={m(s.expense)}
              hint={`${tr("Neto")} ${m(s.net)}`}
            />
          </div>
        ) : null}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card
          title={tr("Arus kas pribadi")}
          desc={tr("Transaksi pribadi terakhir — bukan transaksi bisnis.")}
          actions={
            <Link href="/personal" className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink underline">
              {tr("Kelola keuangan pribadi")}
            </Link>
          }
        >
          {txs.error ? (
            <CardError error={txs.error} onRetry={txs.reload} />
          ) : txs.loading && !txs.data ? (
            <Loading />
          ) : (
            <DataTable
              rows={txs.data?.items ?? []}
              caption={tr("Transaksi pribadi terakhir")}
              empty={
                <Empty
                  title={tr("Belum ada transaksi pribadi")}
                  hint={tr("Catat pemasukan atau pengeluaran pribadi di halaman Keuangan Pribadi.")}
                />
              }
              columns={[
                { key: "occurredOn", label: tr("Tanggal") },
                { key: "accountName", label: tr("Akun") },
                { key: "category", label: tr("Kategori") },
                {
                  key: "amount",
                  label: tr("Nilai"),
                  right: true,
                  render: (r: any) => (
                    <span className={r.type === "income" ? "text-good" : "text-ink"}>
                      {r.type === "income" ? "+" : "−"}
                      {m(r.amount)}
                    </span>
                  ),
                },
              ]}
            />
          )}
        </Card>

        <Card title={tr("Tagihan & target")} desc={tr("Anggaran bulan terpilih dan tujuan tabungan pribadi.")}>
          {summary.error ? (
            <CardError error={summary.error} onRetry={summary.reload} />
          ) : summary.loading && !s ? (
            <Loading />
          ) : s ? (
            <div className="grid gap-4">
              <DataTable
                rows={s.budgets ?? []}
                caption={tr("Anggaran pribadi bulan ini")}
                empty={
                  <Empty title={tr("Belum ada anggaran")} hint={tr("Tetapkan anggaran per kategori untuk melihat pemakaian.")} />
                }
                columns={[
                  { key: "category", label: tr("Kategori") },
                  { key: "amount", label: tr("Anggaran"), right: true, render: (r: any) => m(r.amount) },
                  { key: "spent", label: tr("Terpakai"), right: true, render: (r: any) => m(r.spent) },
                  {
                    key: "usage",
                    label: tr("Pemakaian"),
                    right: true,
                    render: (r: any) => (
                      <Badge tone={Number(r.usage) > 100 ? "bad" : Number(r.usage) > 80 ? "warn" : "good"}>{r.usage}%</Badge>
                    ),
                  },
                ]}
              />
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-2">{tr("Tujuan tabungan")}</p>
                {(s.goals ?? []).length === 0 ? (
                  <Empty title={tr("Belum ada tujuan")} hint={tr("Buat tujuan tabungan untuk memantau kemajuan.")} />
                ) : (
                  <ul className="grid gap-3">
                    {(s.goals ?? []).map((goal) => {
                      const target = Number(goal.targetAmount) || 0;
                      const saved = Number(goal.savedAmount) || 0;
                      const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
                      return (
                        <li key={goal.id} className="rounded-xl border border-line bg-white p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-ink">{goal.name}</span>
                            <span className="text-xs text-ink-2">
                              {m(saved)} / {m(target)}
                              {goal.targetDate ? ` · ${goal.targetDate}` : ""}
                            </span>
                          </div>
                          <div
                            className="mt-2 h-2 overflow-hidden rounded-full bg-surface"
                            role="progressbar"
                            aria-label={goal.name}
                            aria-valuenow={pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div className="h-full rounded-full bg-[var(--color-action)]" style={{ width: `${pct}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </Card>
      </div>

      <Card
        title={tr("Jembatan pemilik")}
        desc={tr("Pemetaan antara akun pribadi dan akun bisnis; setiap pemindahan tercatat sebagai posting nyata.")}
        actions={
          <Link href="/bridge" className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-ink underline">
            {tr("Buka jembatan pemilik")}
          </Link>
        }
      >
        {maps.error ? (
          <CardError error={maps.error} onRetry={maps.reload} />
        ) : maps.loading && !maps.data ? (
          <Loading />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs text-ink-2">
                {(maps.data?.items ?? []).length} {tr("pemetaan aktif")}
              </p>
              <DataTable
                rows={(maps.data?.items ?? []).slice(0, 5)}
                caption={tr("Pemetaan jembatan pemilik")}
                empty={
                  <Empty
                    title={tr("Belum ada pemetaan")}
                    hint={tr("Buat pemetaan agar pemindahan dana pribadi ↔ bisnis tercatat rapi.")}
                  />
                }
                columns={[
                  { key: "label", label: tr("Label") },
                  {
                    key: "direction",
                    label: tr("Arah"),
                    render: (r: any) =>
                      r.direction === "personal_to_business" ? tr("Pribadi → bisnis") : tr("Bisnis → pemilik"),
                  },
                  { key: "cashAccountName", label: tr("Akun kas") },
                ]}
              />
            </div>
            <div>
              <p className="mb-2 text-xs text-ink-2">
                {(posts.data?.items ?? []).length} {tr("posting jembatan")}
              </p>
              <DataTable
                rows={(posts.data?.items ?? []).slice(0, 5)}
                caption={tr("Posting jembatan terakhir")}
                empty={<Empty title={tr("Belum ada posting")} hint={tr("Posting muncul setelah pemindahan dicatat.")} />}
                columns={[
                  { key: "postedOn", label: tr("Tanggal") },
                  { key: "label", label: tr("Pemetaan") },
                  {
                    key: "direction",
                    label: tr("Arah"),
                    render: (r: any) =>
                      r.direction === "personal_to_business" ? tr("Pribadi → bisnis") : tr("Bisnis → pemilik"),
                  },
                  { key: "amount", label: tr("Nilai"), right: true, render: (r: any) => m(r.amount) },
                ]}
              />
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-2">
          {tr("Ruang ini tidak muncul pada laporan bisnis dan tidak dapat dibaca workspace lain.")}
        </p>
      </Card>
    </div>
  );
}
