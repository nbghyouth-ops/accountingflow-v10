"use client";

import { useEffect, useState } from "react";
import { idbClearSyncQueue, idbDeleteSyncItems, idbGetSyncQueue } from "./idb";
import { localStore, registerSyncTrigger, type Row } from "./store";

export type SyncState = "unconfigured" | "synced" | "syncing" | "pending" | "offline" | "error";

export interface SyncStatus {
  state: SyncState;
  gasUrl: string;
  spreadsheetName: string;
  spreadsheetUrl: string;
  lastSyncedAt: string | null;
  pendingCount: number;
  lastError: string | null;
}

const listeners = new Set<(s: SyncStatus) => void>();
let currentState: SyncState = "unconfigured";
let lastError: string | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncingInFlight = false;

export function isValidGasUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" && (u.hostname === "script.google.com" || u.hostname === "script.googleusercontent.com");
  } catch {
    return false;
  }
}

export async function getSyncStatusSnapshot(): Promise<SyncStatus> {
  await localStore.ensureLoaded();
  const gasUrl = localStore.getConfig<string>("gasUrl", "") ?? "";
  const spreadsheetName = localStore.getConfig<string>("spreadsheetName", "") ?? "";
  const spreadsheetUrl = localStore.getConfig<string>("spreadsheetUrl", "") ?? "";
  const lastSyncedAt = localStore.getConfig<string | null>("lastSyncedAt", null);
  const q = await idbGetSyncQueue();
  let state: SyncState = currentState;
  if (!gasUrl) state = "unconfigured";
  else if (typeof navigator !== "undefined" && !navigator.onLine) state = "offline";
  else if (syncingInFlight) state = "syncing";
  else if (lastError) state = "error";
  else if (q.length > 0) state = "pending";
  else state = "synced";
  return {
    state,
    gasUrl,
    spreadsheetName,
    spreadsheetUrl,
    lastSyncedAt,
    pendingCount: q.length,
    lastError,
  };
}

async function emitStatus() {
  const snap = await getSyncStatusSnapshot();
  listeners.forEach((fn) => fn(snap));
}

export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>({
    state: "unconfigured",
    gasUrl: "",
    spreadsheetName: "",
    spreadsheetUrl: "",
    lastSyncedAt: null,
    pendingCount: 0,
    lastError: null,
  });

  useEffect(() => {
    let active = true;
    void getSyncStatusSnapshot().then((s) => {
      if (active) setStatus(s);
    });
    const fn = (s: SyncStatus) => {
      if (active) setStatus(s);
    };
    listeners.add(fn);
    return () => {
      active = false;
      listeners.delete(fn);
    };
  }, []);

  return status;
}

async function postGas(gasUrl: string, payload: unknown): Promise<any> {
  const res = await fetch(gasUrl.trim(), {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("Respons Apps Script bukan JSON yang valid. Pastikan Web App diakses oleh 'Anyone / Siapa saja'.");
  }
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || `HTTP ${res.status} dari Apps Script`);
  }
  return json;
}

export async function testGasConnection(gasUrl: string): Promise<{
  ok: boolean;
  spreadsheetId?: string;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  sheetCount?: number;
  version?: string;
  error?: string;
}> {
  if (!isValidGasUrl(gasUrl)) {
    return {
      ok: false,
      error: "URL harus berupa Web App Google Apps Script yang valid (https://script.google.com/macros/s/.../exec).",
    };
  }
  try {
    const u = new URL(gasUrl.trim());
    u.searchParams.set("action", "ping");
    const res = await fetch(u.toString(), { method: "GET", redirect: "follow" });
    const text = await res.text();
    const json = JSON.parse(text);
    if (!json?.ok) return { ok: false, error: json?.error || "Gagal terhubung ke Apps Script." };
    return json;
  } catch (e) {
    return { ok: false, error: (e as Error).message || "Tidak dapat menghubungi Apps Script." };
  }
}

export async function connectGasUrl(gasUrl: string): Promise<{
  ok: boolean;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  error?: string;
}> {
  const ping = await testGasConnection(gasUrl);
  if (!ping.ok) return ping;
  await localStore.setConfig("gasUrl", gasUrl.trim());
  await localStore.setConfig("spreadsheetId", ping.spreadsheetId ?? "");
  await localStore.setConfig("spreadsheetName", ping.spreadsheetName ?? "Google Sheets");
  await localStore.setConfig("spreadsheetUrl", ping.spreadsheetUrl ?? "");
  lastError = null;
  await emitStatus();
  return {
    ok: true,
    spreadsheetName: ping.spreadsheetName,
    spreadsheetUrl: ping.spreadsheetUrl,
  };
}

export async function disconnectGas(): Promise<void> {
  await localStore.setConfig("gasUrl", "");
  await localStore.setConfig("spreadsheetId", "");
  await localStore.setConfig("spreadsheetName", "");
  await localStore.setConfig("spreadsheetUrl", "");
  lastError = null;
  await emitStatus();
}

export async function syncPendingToGas(): Promise<{ ok: boolean; applied: number; error?: string }> {
  await localStore.ensureLoaded();
  const gasUrl = localStore.getConfig<string>("gasUrl", "");
  if (!gasUrl) return { ok: false, applied: 0, error: "Google Sheets belum dihubungkan." };
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    await emitStatus();
    return { ok: false, applied: 0, error: "Perangkat sedang offline." };
  }
  if (syncingInFlight) return { ok: true, applied: 0 };

  const queue = await idbGetSyncQueue();
  if (queue.length === 0) {
    lastError = null;
    await emitStatus();
    return { ok: true, applied: 0 };
  }

  syncingInFlight = true;
  currentState = "syncing";
  await emitStatus();

  try {
    // Deduplicate by table+id keeping latest operation
    const latest = new Map<string, (typeof queue)[number]>();
    const seqs: number[] = [];
    for (const item of queue) {
      if (item.seq !== undefined) seqs.push(item.seq);
      const key = `${item.table}::${String(item.row.id)}`;
      latest.set(key, item);
    }
    const changes = Array.from(latest.values()).map((c) => ({
      table: c.table,
      op: c.op,
      row: c.row,
    }));

    // Send in chunks of 100 to stay well within GAS execution limits
    let totalApplied = 0;
    for (let i = 0; i < changes.length; i += 100) {
      const chunk = changes.slice(i, i + 100);
      const res = await postGas(gasUrl, { action: "push_batch", changes: chunk });
      totalApplied += Number(res.applied ?? chunk.length);
    }

    await idbDeleteSyncItems(seqs);
    const now = new Date().toISOString();
    await localStore.setConfig("lastSyncedAt", now);
    lastError = null;
    currentState = "synced";
    syncingInFlight = false;
    await emitStatus();
    return { ok: true, applied: totalApplied };
  } catch (e) {
    lastError = (e as Error).message;
    currentState = "error";
    syncingInFlight = false;
    await emitStatus();
    return { ok: false, applied: 0, error: lastError };
  }
}

export async function pushFullToGas(): Promise<{ ok: boolean; rowsWritten: number; error?: string }> {
  await localStore.ensureLoaded();
  const gasUrl = localStore.getConfig<string>("gasUrl", "");
  if (!gasUrl) return { ok: false, rowsWritten: 0, error: "Google Sheets belum dihubungkan." };
  syncingInFlight = true;
  currentState = "syncing";
  await emitStatus();
  try {
    const tables = localStore.exportAllTables();
    const res = await postGas(gasUrl, { action: "push_full", tables });
    await idbClearSyncQueue();
    const now = new Date().toISOString();
    await localStore.setConfig("lastSyncedAt", now);
    lastError = null;
    syncingInFlight = false;
    currentState = "synced";
    await emitStatus();
    return { ok: true, rowsWritten: Number(res.rowsWritten ?? 0) };
  } catch (e) {
    lastError = (e as Error).message;
    syncingInFlight = false;
    currentState = "error";
    await emitStatus();
    return { ok: false, rowsWritten: 0, error: lastError };
  }
}

export async function pullFromGas(overrideUrl?: string): Promise<{ ok: boolean; rowsLoaded: number; error?: string }> {
  await localStore.ensureLoaded();
  const gasUrl = (overrideUrl ?? localStore.getConfig<string>("gasUrl", "")).trim();
  if (!gasUrl) return { ok: false, rowsLoaded: 0, error: "URL Apps Script belum diisi." };
  syncingInFlight = true;
  currentState = "syncing";
  await emitStatus();
  try {
    if (overrideUrl) {
      const conn = await connectGasUrl(gasUrl);
      if (!conn.ok) {
        syncingInFlight = false;
        lastError = conn.error ?? "Gagal terhubung.";
        currentState = "error";
        await emitStatus();
        return { ok: false, rowsLoaded: 0, error: lastError };
      }
    }
    const res = await postGas(gasUrl, { action: "pull" });
    const tables = (res.tables ?? {}) as Record<string, Row[]>;
    const count = await localStore.applySnapshot(tables);
    await idbClearSyncQueue();
    const now = new Date().toISOString();
    await localStore.setConfig("lastSyncedAt", now);
    lastError = null;
    syncingInFlight = false;
    currentState = "synced";
    await emitStatus();
    return { ok: true, rowsLoaded: count };
  } catch (e) {
    lastError = (e as Error).message;
    syncingInFlight = false;
    currentState = "error";
    await emitStatus();
    return { ok: false, rowsLoaded: 0, error: lastError };
  }
}

// Automatically schedule background batch sync 1.5s after any local mutation
registerSyncTrigger(() => {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    void syncPendingToGas();
  }, 1500);
  void emitStatus();
});
