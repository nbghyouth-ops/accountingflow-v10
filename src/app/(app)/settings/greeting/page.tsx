"use client";

/**
 * Editor sapaan & identitas Beranda (R27 D.1).
 *
 * `PATCH /v6/dashboard/prefs` sudah ada sejak R26 tetapi belum punya UI. Halaman ini:
 *  - sapaan per pengguna (≤80) + nama panggilan (≤40) + subjudul workspace (≤140, HANYA owner);
 *  - pengganti `{nama}` / `{bisnis}` lewat tombol sisip (bukan hanya dokumentasi);
 *  - pratinjau langsung memakai fungsi yang sama dengan Beranda (`src/lib/greeting.ts`);
 *  - "Kembalikan bawaan" mengosongkan preferensi (server menyimpan NULL);
 *  - tersimpan per akun, jadi berlaku lintas perangkat (bukan localStorage).
 */

import { useEffect, useRef, useState } from "react";
import { tr } from "@/lib/tr";
import { useBiz } from "@/components/shell";
import { useLang } from "@/components/lang-provider";
import { Badge, Button, Card, ErrorBox, Loading, PageHeader, TextField } from "@/components/ui";
import { api, toast, useApi } from "@/lib/client";
import {
  DISPLAY_NAME_MAX,
  GREETING_MAX,
  SUBTITLE_MAX,
  greetingText,
  validateIdentityText,
} from "@/lib/greeting";

type Prefs = { greeting: string | null; displayName: string | null; subtitle: string | null };

export default function GreetingSettings() {
  const biz = useBiz();
  const lang = useLang();
  const { data, error, loading, reload } = useApi<{ item: Prefs }>("/v6/dashboard/prefs");
  // Nama akun untuk pratinjau `{nama}`. Bila perangkat tidak punya sesi Google (D-R27-1),
  // permintaan ini boleh gagal: pratinjau memakai nama panggilan atau jatuh ke "Halo!".
  const me = useApi<{ user?: { name?: string } }>("/account/me");
  const [greeting, setGreeting] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const lastField = useRef<"greeting" | "displayName" | "subtitle">("greeting");
  const loaded = useRef(false);

  const isOwner = biz.role === "owner";

  useEffect(() => {
    if (!data || loaded.current) return;
    loaded.current = true;
    setGreeting(data.item.greeting ?? "");
    setDisplayName(data.item.displayName ?? "");
    setSubtitle(data.item.subtitle ?? "");
  }, [data]);

  const preview = greetingText(lang, { greeting, displayName, subtitle }, {
    accountName: me.data?.user?.name,
    business: biz.business.name,
  });

  function insert(token: string) {
    const field = !isOwner && lastField.current === "subtitle" ? "greeting" : lastField.current;
    if (field === "greeting" && greeting.length + token.length <= GREETING_MAX) setGreeting(greeting + token);
    else if (field === "displayName" && displayName.length + token.length <= DISPLAY_NAME_MAX)
      setDisplayName(displayName + token);
    else if (field === "subtitle" && subtitle.length + token.length <= SUBTITLE_MAX) setSubtitle(subtitle + token);
    else return;
    setErr("");
  }

  async function save(reset = false) {
    const g = reset ? "" : greeting.trim();
    const n = reset ? "" : displayName.trim();
    const s = reset ? "" : subtitle.trim();
    const vg = validateIdentityText(g, GREETING_MAX, lang);
    const vn = validateIdentityText(n, DISPLAY_NAME_MAX, lang);
    const vs = validateIdentityText(s, SUBTITLE_MAX, lang);
    const first = vg || vn || vs;
    if (first) {
      setErr(first);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const body: Record<string, string | null> = { greeting: g || null, displayName: n || null };
      if (isOwner) body.subtitle = s || null;
      const res = await api<{ item: Prefs }>("/v6/dashboard/prefs", { method: "PATCH", body });
      setGreeting(res.item.greeting ?? "");
      setDisplayName(res.item.displayName ?? "");
      setSubtitle(res.item.subtitle ?? "");
      toast(reset ? tr("Sapaan dikembalikan ke bawaan") : tr("Sapaan disimpan"));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;

  const chars = (v: string, max: number) => `${v.length}/${max}`;

  return (
    <>
      <PageHeader
        label={tr("Konfigurasi")}
        title={tr("Sapaan & identitas")}
        desc={tr("Atur sapaan Beranda, nama panggilan, dan subjudul workspace. Tersimpan per akun sehingga berlaku di semua perangkat.")}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={tr("Teks sapaan")} desc={tr("Gunakan {nama} untuk nama panggilan dan {bisnis} untuk nama bisnis.")}>
          <div className="grid gap-4">
            <div>
              <TextField
                label={tr("Sapaan")}
                value={greeting}
                onChange={(v) => {
                  setGreeting(v);
                  setErr("");
                  lastField.current = "greeting";
                }}
                onFocus={() => (lastField.current = "greeting")}
                maxLength={GREETING_MAX}
                placeholder={tr("Halo, {nama}!")}
                help={`${tr("Kosongkan untuk memakai bawaan.")} ${chars(greeting, GREETING_MAX)}`}
                error={validateIdentityText(greeting, GREETING_MAX, lang) || undefined}
              />
            </div>
            <div>
              <TextField
                label={tr("Nama panggilan")}
                value={displayName}
                onChange={(v) => {
                  setDisplayName(v);
                  setErr("");
                  lastField.current = "displayName";
                }}
                onFocus={() => (lastField.current = "displayName")}
                maxLength={DISPLAY_NAME_MAX}
                placeholder={tr("mis. Bu Sari")}
                help={`${tr("Menggantikan nama akun pada sapaan.")} ${chars(displayName, DISPLAY_NAME_MAX)}`}
                error={validateIdentityText(displayName, DISPLAY_NAME_MAX, lang) || undefined}
              />
            </div>
            <div>
              {isOwner ? (
                <TextField
                  label={tr("Subjudul workspace")}
                  value={subtitle}
                  onChange={(v) => {
                    setSubtitle(v);
                    setErr("");
                    lastField.current = "subtitle";
                  }}
                  onFocus={() => (lastField.current = "subtitle")}
                  maxLength={SUBTITLE_MAX}
                  placeholder={tr("Ringkasan keuangan {bisnis} dalam satu tampilan.")}
                  help={`${tr("Terlihat oleh seluruh anggota workspace.")} ${chars(subtitle, SUBTITLE_MAX)}`}
                  error={validateIdentityText(subtitle, SUBTITLE_MAX, lang) || undefined}
                />
              ) : (
                <div className="rounded-xl border border-line bg-surface p-3 text-sm text-ink-2">
                  <Badge>{tr("Hanya pemilik")}</Badge>{" "}
                  {tr("Subjudul workspace hanya dapat diubah pemilik. Sapaan dan nama panggilan Anda tetap dapat diubah.")}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Sisipkan pengganti")}>
              <Button variant="secondary" onClick={() => insert("{nama}")}>{tr("Sisipkan {nama}")}</Button>
              <Button variant="secondary" onClick={() => insert("{bisnis}")}>{tr("Sisipkan {bisnis}")}</Button>
            </div>
            {err && <p className="text-sm text-danger" role="alert">{err}</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void save()} disabled={busy}>{busy ? tr("Menyimpan...") : tr("Simpan")}</Button>
              <Button variant="secondary" onClick={() => void save(true)} disabled={busy}>{tr("Kembalikan bawaan")}</Button>
            </div>
          </div>
        </Card>

        <Card title={tr("Pratinjau")} desc={tr("Persis seperti yang tampil di Beranda.")}>
          <div aria-live="polite" className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-display text-2xl text-ink">{preview.greeting}</p>
            <p className="mt-1 text-sm text-ink-2">{preview.subtitle}</p>
          </div>
          <p className="mt-3 text-xs text-ink-2">
            {tr("Bahasa pratinjau mengikuti bahasa aplikasi. Teks khusus yang Anda tulis tidak diterjemahkan otomatis.")}
          </p>
        </Card>
      </div>
    </>
  );
}