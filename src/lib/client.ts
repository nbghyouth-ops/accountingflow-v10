"use client";
import { runWithDownloadProgress } from "@/components/download-loader";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { dispatchLocalApi, HttpError, type BlobResponse } from "./engine/dispatch";

let tabToken: string | null = null;
let onLocked: (() => void) | null = null;
export const getTab = () => tabToken;
export const setTab = (t: string | null) => {
  tabToken = t;
};
export const registerLockHandler = (fn: (() => void) | null) => {
  onLocked = fn;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    public errors?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

type CacheEntry = { at: number; data: unknown };
const CACHE_TTL_MS = 10_000;
const memCache = new Map<string, CacheEntry>();

export function invalidateApiCache(pathPrefix?: string): void {
  if (!pathPrefix) {
    memCache.clear();
    return;
  }
  for (const key of [...memCache.keys()]) {
    if (key.includes(pathPrefix)) memCache.delete(key);
  }
}

export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; idem?: string; signal?: AbortSignal } = {},
): Promise<T> {
  const method = (opts.method ?? (opts.body !== undefined ? "POST" : "GET")).toUpperCase();
  if (method === "GET") {
    const hit = memCache.get(path);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return hit.data as T;
    }
  }
  try {
    const res = await dispatchLocalApi(method, path, opts.body);
    if (method === "GET") {
      memCache.set(path, { at: Date.now(), data: res });
    } else {
      invalidateApiCache();
    }
    return res as T;
  } catch (e) {
    if (e instanceof HttpError) {
      if (e.status === 401 && e.code === "locked") onLocked?.();
      throw new ApiError(e.status, e.message, e.code, e.errors);
    }
    throw new ApiError(500, (e as Error).message || "Terjadi kesalahan", "error");
  }
}

export async function apiFile(
  path: string,
  body: unknown,
): Promise<{ blob: Blob; filename: string; rows: number | null }> {
  try {
    const res = (await dispatchLocalApi("POST", path, body)) as BlobResponse;
    return { blob: res.blob, filename: res.filename ?? "ekspor.bin", rows: res.rows ?? null };
  } catch (e) {
    if (e instanceof HttpError) {
      throw new ApiError(e.status, e.message, e.code, e.errors);
    }
    throw new ApiError(500, (e as Error).message || "Gagal mengekspor berkas", "error");
  }
}

export async function apiBlob(path: string): Promise<Blob> {
  try {
    const res = (await dispatchLocalApi("GET", path)) as BlobResponse;
    return res.blob;
  } catch (e) {
    if (e instanceof HttpError) {
      throw new ApiError(e.status, e.message, e.code);
    }
    throw new ApiError(500, (e as Error).message || "Gagal mengunduh berkas", "error");
  }
}

export const newKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();

type ApiState<T> = { data: T | null; error: string | null; loading: boolean };
type ApiAction<T> =
  | { type: "start" }
  | { type: "ok"; data: T }
  | { type: "err"; error: string };

function apiReducer<T>(state: ApiState<T>, action: ApiAction<T>): ApiState<T> {
  if (action.type === "start") return { ...state, loading: true };
  if (action.type === "ok") return { data: action.data, error: null, loading: false };
  return { ...state, error: action.error, loading: false };
}

export function useApi<T = any>(path: string | null) {
  const [state, dispatch] = useReducer(apiReducer<T>, { data: null, error: null, loading: Boolean(path) });
  const seq = useRef(0);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    invalidateApiCache();
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!path) return;
    let active = true;
    const my = ++seq.current;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        if (active && my === seq.current) dispatch({ type: "start" });
        return api<T>(path, { signal: controller.signal });
      })
      .then((d) => {
        if (active && my === seq.current) dispatch({ type: "ok", data: d });
      })
      .catch((e) => {
        if (!active || my !== seq.current) return;
        if ((e as Error).name === "AbortError") return;
        dispatch({ type: "err", error: (e as Error).message });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [path, tick]);

  return { data: state.data, error: state.error, loading: path ? state.loading : false, reload };
}

export function toCsv(columns: { key: string; label: string }[], rows: Record<string, any>[]) {
  const esc = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    columns.map((c) => esc(c.label)).join(","),
    ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(",")),
  ].join("\r\n");
}

export function downloadCsv(name: string, columns: { key: string; label: string }[], rows: Record<string, any>[]) {
  void runWithDownloadProgress(name, "CSV", async (setStep) => {
    setStep("Menyusun berkas CSV…", 65);
    const blob = new Blob(["\uFEFF" + toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}

type ToastMsg = { id: number; text: string; tone: "ok" | "err" };
const listeners = new Set<(t: ToastMsg) => void>();
let tid = 0;
export const toast = (text: string, tone: "ok" | "err" = "ok") =>
  listeners.forEach((l) => l({ id: ++tid, text, tone }));
export function useToasts() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    const l = (t: ToastMsg) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((y) => y.id !== t.id)), 4500);
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return items;
}

export const fmtDate = (d: string | Date | null | undefined) => {
  if (!d) return "—";
  const x = typeof d === "string" ? new Date(d.length === 10 ? d + "T00:00:00" : d) : d;
  return x.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};
export const fmtDateTime = (d: string | Date | null | undefined) => {
  if (!d) return "—";
  return new Date(d).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
export const toInputDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
