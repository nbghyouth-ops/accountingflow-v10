#!/usr/bin/env node
/**
 * scripts/vercel-migrate.mjs — migrasi pada TAHAP BUILD (D-26, penyesuaian D-01).
 *
 * Aturan:
 *  - Hanya berjalan bila `VERCEL=1` DAN `DATABASE_URL` terisi. Selain itu: no-op sukses (exit 0),
 *    supaya `npm run build` tetap jalan tanpa ENV (syarat R20 §P10.3).
 *  - Memakai host TANPA `-pooler` bila ada (PgBouncer mode transaksi tidak cocok untuk DDL + advisory lock),
 *    dan kembali ke URL asli bila penurunan gagal.
 *  - Kunci advisory pada SATU koneksi migrasi (dua build bersamaan tidak saling menimpa).
 *  - Idempoten: semua migrasi kanonis dijalankan lewat `scripts/migrate.mjs` (checksum + `[ok]`).
 *  - **Build GAGAL KERAS** bila migrasi gagal: jangan pernah men-deploy aplikasi dengan skema salah.
 *  - Log TIDAK pernah mencetak DSN/rahasia.
 */
import { spawnSync } from "node:child_process";

const DSN = (process.env.DATABASE_URL || "").trim();
const onVercel = process.env.VERCEL === "1" || process.env.VERCEL === "true";

function maskHost(url) {
  try {
    const u = new URL(url);
    const host = u.hostname;
    const parts = host.split(".");
    const masked = parts.length > 2 ? `${parts[0].slice(0, 6)}…${parts[parts.length - 1]}` : "…";
    return `${u.protocol}//${masked}/${u.pathname.replace(/^\//, "")}`;
  } catch {
    return "(DSN tidak dapat diurai)";
  }
}

function nonPooled(url) {
  try {
    const u = new URL(url);
    if (!u.hostname.includes("-pooler")) return null;
    u.hostname = u.hostname.replace("-pooler", "");
    return u.toString();
  } catch {
    return null;
  }
}

if (!onVercel) {
  console.log("[vercel-migrate] dilewati (bukan tahap build Vercel) — tidak ada perubahan");
  process.exit(0);
}
if (!DSN) {
  console.log("[vercel-migrate] dilewati (DATABASE_URL kosong) — build tanpa ENV tetap sah");
  process.exit(0);
}

const candidate = nonPooled(DSN);
const target = candidate || DSN;
console.log(`[vercel-migrate] target: ${maskHost(target)}${candidate ? " (host tanpa -pooler)" : " (URL asli)"}`);

const timeoutMs = Number(process.env.BF_VERCEL_MIGRATE_TIMEOUT_MS || 180_000);
const started = Date.now();
const res = spawnSync(process.execPath, ["scripts/migrate.mjs"], {
  env: { ...process.env, DATABASE_URL: target, BF_MIGRATE_STAGE: "vercel-build" },
  stdio: "inherit",
  timeout: timeoutMs,
});

if (res.error) {
  console.error(`[vercel-migrate] GAGAL: ${res.error.code === "ETIMEDOUT" ? "batas waktu" : res.error.message}`);
  process.exit(1);
}
if (res.status !== 0) {
  console.error(`[vercel-migrate] GAGAL: migrate.mjs exit ${res.status}. Build dibatalkan (skema tidak boleh salah).`);
  process.exit(1);
}
console.log(`[vercel-migrate] selesai dalam ${Math.round((Date.now() - started) / 1000)} dtk — skema siap`);
if (candidate) {
  console.log("[vercel-migrate] catatan: bila host tanpa -pooler tidak dapat dijangkau, deploy ulang dengan BF_VERCEL_MIGRATE_POOLED=1");
}
