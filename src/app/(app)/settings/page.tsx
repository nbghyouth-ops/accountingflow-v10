"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { tr } from "@/lib/tr";
import { ImportCenter } from "@/components/import-center";
import { GoogleSheetsSyncCard } from "@/components/google-sheets-sync";
import { useBiz } from "@/components/shell";
import {
  Badge, Button, Card, DataTable, Modal, PageHeader, SelectField, TextArea, TextField,
} from "@/components/ui";
import { api, invalidateApiCache, toast, useApi } from "@/lib/client";

type BusinessRow = {
  workspaceId: string;
  businessId: string;
  name: string;
  role: string;
  archived: boolean;
  current: boolean;
  linked: boolean;
  canManage: boolean;
};

/**
 * R30/WP-F — Pengaturan terpadu (8 bagian + pencarian + multi-bisnis).
 *
 * Aturan yang dijaga:
 *  - Nama/identitas badan usaha hanya boleh diubah PEMILIK; server menolak manager
 *    dengan 403 (bukan sekadar menyembunyikan tombol).
 *  - Daftar bisnis berasal dari keanggotaan akun; beralih bisnis menautkan perangkat
 *    bila belum tertaut, lalu memuat ulang data tanpa kehilangan sesi tab (PIN tetap).
 *  - Arsip tidak menghapus data: bisnis tetap bisa dibuka/dipulihkan, dan slot aktif
 *    (maksimal 5) dibebaskan agar bisnis baru bisa dibuat.
 */
export default function Settings() {
  const biz = useBiz();
  // Kunci pada id bisnis membuat form identitas ikut ter-reset saat beralih bisnis
  // (setara "sinkronkan setelah bisnis aktif berubah") tanpa setState di dalam effect.
  return <SettingsView key={biz.business.id} />;
}

function SettingsView() {
  const biz = useBiz();
  const router = useRouter();
  const b = biz.business;
  const s = b.settings ?? {};
  const isOwner = biz.role === "owner";
  const canRules = biz.can("settings:write");

  const [q, setQ] = useState("");
  const [f, setF] = useState({
    name: b.name,
    legalName: b.legalName ?? "",
    tradeName: b.tradeName ?? "",
    slogan: b.slogan ?? "",
    description: b.description ?? "",
    address: b.address ?? "",
    taxRate: String(s.taxRate ?? "0"),
    approvalThreshold: String(s.approvalThreshold ?? "0"),
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [br, setBr] = useState("");
  const [wh, setWh] = useState("");

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(b.name);
  const [confirmRename, setConfirmRename] = useState(false);

  const { data: listData, reload: reloadList } = useApi<{
    items: BusinessRow[];
    limit: number;
    activeCount: number;
    canCreate: boolean;
  }>("/businesses");
  const [newBiz, setNewBiz] = useState({
    name: "",
    templateKey: "retail",
    currency: b.currency,
    timezone: b.timezone,
    language: "id",
  });
  const [creating, setCreating] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<BusinessRow | null>(null);

  // Form identitas diinisialisasi dari bisnis aktif dan di-reset oleh `key` pada
  // wrapper di atas ketika bisnis berganti; tidak ada sinkronisasi lewat effect.
  const set = (k: string) => (v: string) => {
    setErr("");
    setF((x) => ({ ...x, [k]: v }));
  };

  async function saveProfile() {
    setBusy(true);
    setErr("");
    try {
      await api("/business", {
        method: "PATCH",
        body: {
          legalName: f.legalName || null,
          tradeName: f.tradeName || null,
          slogan: f.slogan || null,
          description: f.description || null,
          address: f.address || null,
        },
      });
      toast(tr("Profil bisnis disimpan"));
      biz.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveRules() {
    setBusy(true);
    setErr("");
    try {
      await api("/business", {
        method: "PATCH",
        body: { taxRate: f.taxRate || "0", approvalThreshold: f.approvalThreshold || "0" },
      });
      toast(tr("Aturan bisnis disimpan"));
      biz.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function renameBusiness() {
    const name = nameDraft.trim();
    if (name.length < 2) {
      setErr(tr("Nama bisnis minimal 2 karakter."));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await api("/business", { method: "PATCH", body: { name } });
      toast(tr("Nama bisnis diperbarui"));
      setConfirmRename(false);
      setEditingName(false);
      invalidateApiCache();
      biz.reload();
      reloadList();
    } catch (e) {
      setErr((e as Error).message);
      setConfirmRename(false);
    } finally {
      setBusy(false);
    }
  }

  async function add(path: string, body: unknown, reset: () => void) {
    try {
      await api(path, { body });
      toast(tr("Ditambahkan"));
      reset();
      biz.reload();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  async function createBusiness() {
    setCreating(true);
    setErr("");
    try {
      await api("/businesses", { method: "POST", body: newBiz });
      toast(tr("Bisnis baru dibuat. Gunakan Beralih untuk membukanya."));
      setNewBiz({ ...newBiz, name: "" });
      invalidateApiCache("/businesses");
      reloadList();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setCreating(false);
    }
  }

  async function switchBusiness(row: BusinessRow) {
    setSwitching(row.workspaceId);
    setErr("");
    try {
      await api(`/businesses/${row.workspaceId}/switch`, { method: "POST", body: {} });
      // Cache GET memuat data bisnis lama; bersihkan sebelum memuat ulang.
      invalidateApiCache();
      biz.reload();
      reloadList();
      router.refresh();
      router.push("/dashboard");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSwitching(null);
    }
  }

  async function archiveBusiness(row: BusinessRow) {
    try {
      await api(`/businesses/${row.workspaceId}/archive`, { method: "POST", body: {} });
      toast(tr("Bisnis diarsipkan. Data tetap tersimpan."));
      setConfirmArchive(null);
      invalidateApiCache();
      reloadList();
      if (row.current) biz.reload();
    } catch (e) {
      toast((e as Error).message, "err");
      setConfirmArchive(null);
    }
  }

  async function restoreBusiness(row: BusinessRow) {
    try {
      await api(`/businesses/${row.workspaceId}/restore`, { method: "POST", body: {} });
      toast(tr("Bisnis dipulihkan"));
      invalidateApiCache();
      reloadList();
      if (row.current) biz.reload();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  // —8 bagian + pencarian: kata kunci menutupi sinonim agar mudah ditemukan.
  const sections = useMemo(
    () => [
      { id: "profil", title: tr("Profil bisnis"), kw: "nama legal dagang slogan deskripsi alamat identitas rename" },
      { id: "aturan", title: tr("Aturan bisnis"), kw: "pajak tarif ambang persetujuan aturan" },
      { id: "tampilan", title: tr("Mode & tampilan"), kw: "sederhana lanjutan simple advanced mode tampilan" },
      { id: "lokasi", title: tr("Cabang & gudang"), kw: "cabang gudang lokasi warehouse branch" },
      { id: "bisnis", title: tr("Kelola bisnis"), kw: "multi bisnis beralih buat arsip pulihkan switch create archive restore" },
      { id: "akun", title: tr("Akun, anggota & keamanan"), kw: "akun anggota keamanan pin perangkat sesi undangan" },
      { id: "data", title: tr("Data & impor"), kw: "impor ekspor data audit cadangan template" },
      { id: "lisensi", title: tr("Lisensi & sistem"), kw: "lisensi status sistem kesehatan versi" },
    ],
    [],
  );
  const needle = q.trim().toLowerCase();
  const shown = sections.filter((x) => !needle || `${x.title} ${x.kw}`.toLowerCase().includes(needle));
  const show = (id: string) => shown.some((x) => x.id === id);
  const list = listData?.items ?? [];
  const limit = listData?.limit ?? 5;
  const activeCount = listData?.activeCount ?? list.filter((x) => !x.archived).length;
  const quotaFull = activeCount >= limit;

  return (
    <>
      <PageHeader
        label={tr("Configuration")}
        title={tr("Pengaturan & Data Master")}
        desc={tr("Delapan bagian: profil, aturan bisnis, tampilan, cabang/gudang, kelola bisnis, akun & keamanan, data, serta lisensi.")}
      />

      <div className="mb-6 grid gap-3">
        <TextField
          label={tr("Cari pengaturan")}
          value={q}
          onChange={setQ}
          placeholder={tr("Contoh: nama, pajak, cabang, arsip, impor, keamanan")}
          help={tr("Menyaring bagian di bawah. Semua bagian tetap dapat dibuka lewat tautan cepat.")}
        />
        <nav aria-label={tr("Bagian pengaturan")} className="flex min-w-0 flex-wrap gap-2">
          {sections.map((x) => (
            <a
              key={x.id}
              href={`#${x.id}`}
              className="inline-flex min-h-11 max-w-full items-center break-words rounded-full border border-line px-3 py-2 text-center text-xs font-semibold text-ink-2 hover:border-[var(--color-accent)] hover:text-ink"
            >
              {tr(x.title)}
            </a>
          ))}
          <span className="min-w-0 self-center break-words text-xs text-ink-2">
            {tr("Menampilkan")} {shown.length} {tr("dari")} {sections.length} {tr("bagian")}
          </span>
        </nav>
      </div>

      {err && (
        <p role="alert" className="mb-4 rounded-lg bg-[var(--color-danger-bg-alt)] px-3 py-2 text-sm text-[var(--color-danger-deep)]">
          {err}
        </p>
      )}

      {b.status === "archived" && (
        <p role="status" className="mb-4 rounded-lg bg-[var(--color-warn-bg)] px-3 py-2 text-sm text-ink">
          {tr("Bisnis ini diarsipkan. Data tetap tersimpan; pulihkan dari bagian Kelola bisnis bila ingin memakainya lagi.")}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {show("profil") && (
          <div id="profil" className="scroll-mt-24 min-w-0">
            <Card
              title={tr("Profil bisnis")}
              desc={tr("Identitas yang tampil di header, laporan, dan template impor.")}
              actions={
                isOwner && !editingName ? (
                  <Button variant="secondary" onClick={() => { setNameDraft(b.name); setEditingName(true); }} disabled={busy}>
                    {tr("Ubah nama")}
                  </Button>
                ) : null
              }
            >
              <div className="grid gap-3">
                {editingName ? (
                  <div className="grid gap-2 rounded-xl border border-line p-3">
                    <TextField
                      label={tr("Nama bisnis baru")}
                      value={nameDraft}
                      onChange={setNameDraft}
                      help={tr("Nama langsung dipakai di header, laporan, dan template impor setelah disimpan.")}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => setConfirmRename(true)} disabled={busy || nameDraft.trim().length < 2}>
                        {tr("Simpan nama")}
                      </Button>
                      <Button variant="secondary" onClick={() => { setEditingName(false); setNameDraft(b.name); }} disabled={busy}>
                        {tr("Batal")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-lg font-bold text-ink" data-testid="settings-business-name">{b.name}</p>
                )}
                <TextField label={tr("Nama badan hukum")} value={f.legalName} onChange={set("legalName")} disabled={!isOwner} />
                <TextField label={tr("Nama dagang")} value={f.tradeName} onChange={set("tradeName")} disabled={!isOwner} />
                <TextField label={tr("Slogan")} value={f.slogan} onChange={set("slogan")} disabled={!isOwner} />
                <TextArea label={tr("Deskripsi")} value={f.description} onChange={set("description")} />
                <TextArea label={tr("Alamat")} value={f.address} onChange={set("address")} />
                <p className="text-xs text-ink-2">
                  {tr("Mata uang")} ({b.currency}), {tr("zona waktu")} ({b.timezone}), {tr("dan format tanggal ditetapkan saat onboarding dan tidak diubah di sini agar riwayat transaksi konsisten.")}
                </p>
                {!isOwner && <p className="text-xs text-ink-2">{tr("Hanya pemilik bisnis yang dapat mengubah identitas. Aturan bisnis tetap dapat diubah sesuai izin.")}</p>}
                {isOwner && (
                  <div>
                    <Button loading={busy} onClick={saveProfile}>{tr("Simpan profil")}</Button>
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {show("aturan") && (
          <div id="aturan" className="scroll-mt-24 min-w-0">
            <Card
              title={tr("Aturan bisnis")}
              desc={tr("Presedensi: Platform → Workspace → Bisnis → Cabang → Modul. Saat ini aturan tingkat Bisnis berikut tersedia.")}
            >
              <div className="grid gap-3">
                <TextField
                  label={tr("Tarif pajak penjualan (%)")}
                  inputMode="decimal"
                  value={f.taxRate}
                  onChange={(v) => set("taxRate")(v.replace(/[^\d.]/g, ""))}
                  help={tr("Diterapkan pada penjualan POS. Isi 0 bila tidak memungut pajak.")}
                  disabled={!canRules}
                />
                <TextField
                  label={`${tr("Ambang persetujuan pengeluaran")} (${b.currency})`}
                  inputMode="numeric"
                  value={f.approvalThreshold}
                  onChange={(v) => set("approvalThreshold")(v.replace(/\D/g, ""))}
                  help={tr("Pengeluaran di atas nilai ini menunggu persetujuan. 0 = tanpa persetujuan.")}
                  disabled={!canRules}
                />
                {canRules ? (
                  <div>
                    <Button loading={busy} onClick={saveRules}>{tr("Simpan aturan")}</Button>
                  </div>
                ) : (
                  <p className="text-xs text-ink-2">{tr("Peran Anda tidak dapat mengubah aturan bisnis.")}</p>
                )}
              </div>
            </Card>
          </div>
        )}

        {show("tampilan") && (
          <div id="tampilan" className="scroll-mt-24 min-w-0">
            <Card
              title={tr("Mode & tampilan")}
              desc={tr("Mode hanya mengubah tampilan dan pengelompokan fitur. Izin, data, dan tautan tidak berubah.")}
            >
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={biz.mode === "simple" ? "primary" : "secondary"}
                  aria-pressed={biz.mode === "simple"}
                  onClick={() => biz.setMode("simple")}
                >
                  {tr("Sederhana")}
                </Button>
                <Button
                  variant={biz.mode === "advanced" ? "primary" : "secondary"}
                  aria-pressed={biz.mode === "advanced"}
                  onClick={() => biz.setMode("advanced")}
                >
                  {tr("Lanjutan")}
                </Button>
              </div>
              <p className="mt-3 text-xs text-ink-2">
                {tr("Pilihan disimpan per pengguna dan bisnis, sehingga bertahan setelah muat ulang dan di perangkat lain.")}
              </p>
            </Card>
          </div>
        )}

        {show("lokasi") && (
          <div id="lokasi" className="scroll-mt-24 min-w-0">
            <Card title={tr("Cabang")}>
              <DataTable
                rows={biz.branches}
                caption={tr("Cabang")}
                columns={[
                  { key: "name", label: tr("Nama") },
                  { key: "code", label: tr("Kode") },
                  { key: "isMain", label: "", render: (r: { isMain?: boolean }) => (r.isMain ? <Badge tone="info">{tr("Utama")}</Badge> : null) },
                ]}
              />
              {canRules && (
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void add("/branches", { name: br }, () => setBr(""));
                  }}
                >
                  <input
                    aria-label={tr("Nama cabang baru")}
                    className="field-input"
                    placeholder={tr("Nama cabang baru")}
                    value={br}
                    onChange={(e) => setBr(e.target.value)}
                  />
                  <Button type="submit" disabled={!br.trim()}>{tr("Tambah")}</Button>
                </form>
              )}
            </Card>
            <div className="mt-6">
              <Card title={tr("Gudang")}>
                <DataTable
                  rows={biz.warehouses}
                  caption={tr("Gudang")}
                  columns={[
                    { key: "name", label: tr("Nama") },
                    { key: "isDefault", label: "", render: (r: { isDefault?: boolean }) => (r.isDefault ? <Badge tone="info">{tr("Utama")}</Badge> : null) },
                  ]}
                />
                {canRules && (
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void add("/warehouses", { name: wh }, () => setWh(""));
                    }}
                  >
                    <input
                      aria-label={tr("Nama gudang baru")}
                      className="field-input"
                      placeholder={tr("Nama gudang baru")}
                      value={wh}
                      onChange={(e) => setWh(e.target.value)}
                    />
                    <Button type="submit" disabled={!wh.trim()}>{tr("Tambah")}</Button>
                  </form>
                )}
              </Card>
            </div>
          </div>
        )}

        {show("bisnis") && (
          <div id="bisnis" className="scroll-mt-24 min-w-0 lg:col-span-2">
            <Card
              title={tr("Kelola bisnis")}
              desc={tr("Satu akun dapat mengelola beberapa bisnis. Batas") + ` ${limit} ` + tr("bisnis aktif; bisnis yang diarsipkan tidak dihitung.")}
            >
              <p className="mb-3 text-xs text-ink-2">
                {tr("Bisnis aktif")}: <strong>{activeCount}</strong> / {limit}
                {listData?.canCreate === false && ` — ${tr("Membuat bisnis baru memerlukan akun Google.")}`}
              </p>
              <div
                role="region"
                aria-label={tr("Daftar bisnis akun")}
                tabIndex={0}
                className="overflow-x-auto"
              >
                <table className="w-full text-sm">
                  <caption className="sr-only">{tr("Daftar bisnis akun")}</caption>
                  <thead>
                    <tr className="border-b border-divider text-left text-xs uppercase tracking-wide text-ink-2">
                      <th className="py-2 pr-3">{tr("Nama")}</th>
                      <th className="py-2 pr-3">{tr("Peran")}</th>
                      <th className="py-2 pr-3">{tr("Status")}</th>
                      <th className="py-2">{tr("Tindakan")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((row) => (
                      <tr key={row.workspaceId} className="border-b border-divider last:border-0">
                        <td className="py-2 pr-3 font-semibold text-ink">
                          {row.name}
                          {row.current && <Badge tone="info">{tr("Saat ini")}</Badge>}
                        </td>
                        <td className="py-2 pr-3 text-ink-2">{row.role}</td>
                        <td className="py-2 pr-3">
                          {row.archived ? <Badge tone="warn">{tr("Diarsipkan")}</Badge> : <Badge tone="ok">{tr("Aktif")}</Badge>}
                          {!row.linked && <Badge tone="muted">{tr("Belum tertaut")}</Badge>}
                        </td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-2">
                            {!row.current && (
                              <Button
                                variant="secondary"
                                loading={switching === row.workspaceId}
                                disabled={row.archived}
                                onClick={() => void switchBusiness(row)}
                              >
                                {tr("Beralih")}
                              </Button>
                            )}
                            {row.canManage && !row.archived && !row.current && (
                              <Button variant="danger" onClick={() => setConfirmArchive(row)}>{tr("Arsipkan")}</Button>
                            )}
                            {row.canManage && row.archived && (
                              <Button variant="secondary" onClick={() => void restoreBusiness(row)}>{tr("Pulihkan")}</Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {list.length === 0 && (
                      <tr><td colSpan={4} className="py-4 text-center text-ink-2">{tr("Belum ada bisnis terdaftar.")}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {listData?.canCreate !== false && (
                <div className="mt-4 grid gap-2 rounded-xl border border-line p-3">
                  <p className="text-sm font-bold text-ink">{tr("Buat bisnis baru")}</p>
                  <TextField label={tr("Nama bisnis")} value={newBiz.name} onChange={(v) => setNewBiz((x) => ({ ...x, name: v }))} />
                  <SelectField
                    label={tr("Template bisnis")}
                    value={newBiz.templateKey}
                    onChange={(v) => setNewBiz((x) => ({ ...x, templateKey: v }))}
                    options={[
                      { value: "retail", label: tr("Warung & Retail") },
                      { value: "fnb", label: tr("Restoran & Cafe") },
                      { value: "laundry", label: tr("Laundry") },
                      { value: "salon", label: tr("Salon & Barbershop") },
                      { value: "workshop", label: tr("Bengkel") },
                      { value: "fashion", label: tr("Fashion & Butik") },
                      { value: "professional", label: tr("Jasa Profesional") },
                      { value: "other", label: tr("Bisnis Lainnya") },
                    ]}
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <SelectField
                      label={tr("Mata uang")}
                      value={newBiz.currency}
                      onChange={(v) => setNewBiz((x) => ({ ...x, currency: v }))}
                      options={["IDR", "USD", "EUR", "SGD", "MYR", "JPY"].map((c) => ({ value: c, label: c }))}
                    />
                    <TextField label={tr("Zona waktu")} value={newBiz.timezone} onChange={(v) => setNewBiz((x) => ({ ...x, timezone: v }))} />
                  </div>
                  <div className="flex items-center gap-3">
                    <Button loading={creating} disabled={quotaFull || newBiz.name.trim().length < 2} onClick={() => void createBusiness()}>
                      {tr("Buat bisnis")}
                    </Button>
                    {quotaFull && <span className="text-xs text-ink-2">{tr("Batas bisnis aktif tercapai. Arsipkan salah satu terlebih dahulu.")}</span>}
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}

        {show("akun") && (
          <div id="akun" className="scroll-mt-24 min-w-0">
            <Card title={tr("Akun, anggota & keamanan")} desc={tr("Sesi Google, perangkat, PIN, anggota, dan undangan.")}>
              <p className="text-sm text-ink-2">
                {tr("Peran Anda di bisnis ini")}: <strong>{biz.role}</strong>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/settings/security" className="btn-secondary inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold">
                  {tr("Akun & keamanan")}
                </Link>
                <Link href="/devices" className="btn-secondary inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold">
                  {tr("Perangkat & PIN")}
                </Link>
              </div>
            </Card>
          </div>
        )}

        {show("data") && (
          <div id="data" className="scroll-mt-24 min-w-0 lg:col-span-2">
            <Card title={tr("Data & impor")} desc={tr("Impor massal 13 jenis data, ekspor laporan, dan jejak audit.")}>
              <div className="mb-4 flex flex-wrap gap-2">
                <Link href="/import" className="btn-secondary inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold">
                  {tr("Pusat Import")}
                </Link>
                <Link href="/reports/export" className="btn-secondary inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold">
                  {tr("Pusat Ekspor")}
                </Link>
                <Link href="/settings/security" className="btn-secondary inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold">
                  {tr("Audit & sesi")}
                </Link>
              </div>
              <ImportCenter />
            </Card>
          </div>
        )}

        {show("lisensi") && (
          <div id="lisensi" className="scroll-mt-24 min-w-0">
            <Card title={tr("Lisensi & sistem")} desc={tr("Status lisensi akun dan kesehatan layanan.")}>
              <p className="text-sm text-ink-2">
                {tr("Lisensi akun aktif. Bila status berubah, aplikasi akan mengarahkan ke gerbang lisensi secara otomatis.")}
              </p>
              <div className="mt-3">
                <Link href="/settings/system-status" className="btn-secondary inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold">
                  {tr("Buka status sistem")}
                </Link>
              </div>
            </Card>
          </div>
        )}

        {shown.length === 0 && (
          <p className="rounded-xl border border-line bg-white px-4 py-6 text-center text-sm text-ink-2">
            {tr("Tidak ada bagian yang cocok. Kosongkan pencarian untuk menampilkan delapan bagian.")}
          </p>
        )}
      </div>

      <Modal
        open={confirmRename}
        onClose={() => setConfirmRename(false)}
        title={tr("Konfirmasi ubah nama bisnis")}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmRename(false)} disabled={busy}>{tr("Batal")}</Button>
            <Button loading={busy} onClick={() => void renameBusiness()}>{tr("Ya, ubah nama")}</Button>
          </div>
        }
      >
        <p className="text-sm text-ink">
          {tr("Nama bisnis akan diganti dari")} <strong>{b.name}</strong> {tr("menjadi")} <strong>{nameDraft.trim()}</strong>.
          {tr("Perubahan tercatat di audit dan langsung tampil di header, laporan, serta template impor.")}
        </p>
      </Modal>

      <Modal
        open={Boolean(confirmArchive)}
        onClose={() => setConfirmArchive(null)}
        title={tr("Arsipkan bisnis?")}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmArchive(null)}>{tr("Batal")}</Button>
            <Button variant="danger" onClick={() => confirmArchive && void archiveBusiness(confirmArchive)}>{tr("Arsipkan")}</Button>
          </div>
        }
      >
        <p className="text-sm text-ink">
          <strong>{confirmArchive?.name}</strong> {tr("akan disembunyikan dari daftar aktif. Data tidak dihapus dan bisnis dapat dipulihkan kapan saja.")}
        </p>
      </Modal>
    </>
  );
}
