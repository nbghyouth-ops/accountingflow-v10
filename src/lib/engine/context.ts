import { localStore, type Row } from "../local-db/store";
import { toCents } from "../money";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "error",
    public errors?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayIn(tz = "Asia/Jakarta"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    /* fallback below */
  }
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function centsToStr(cents: bigint): string {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const whole = abs / 100n;
  const frac = abs % 100n;
  const s = frac === 0n ? `${whole}` : `${whole}.${String(frac).padStart(2, "0")}`;
  return neg ? `-${s}` : s;
}

export function addMoney(a: string | number | null | undefined, b: string | number | null | undefined): string {
  return centsToStr(toCents(String(a ?? 0)) + toCents(String(b ?? 0)));
}

export function subMoney(a: string | number | null | undefined, b: string | number | null | undefined): string {
  return centsToStr(toCents(String(a ?? 0)) - toCents(String(b ?? 0)));
}

export function cmpMoney(a: string | number | null | undefined, b: string | number | null | undefined): number {
  const ca = toCents(String(a ?? 0));
  const cb = toCents(String(b ?? 0));
  return ca < cb ? -1 : ca > cb ? 1 : 0;
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`af-pin-v6:${pin}`);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

export interface EngineCtx {
  workspaceId: string;
  businessId: string;
  deviceId: string;
  role: string;
  operator: string;
  currency: string;
  timezone: string;
}

export function getActiveBusiness(): Row | null {
  const activeWsId = localStore.getConfig<string>("activeWorkspaceId", "");
  const all = localStore.list("businesses", (b) => !b.archived);
  if (activeWsId) {
    const hit = all.find((b) => b.workspaceId === activeWsId);
    if (hit) return hit;
  }
  return all[0] ?? null;
}

export function requireCtx(): EngineCtx {
  const biz = getActiveBusiness();
  if (!biz) {
    throw new HttpError(401, "Workspace belum disiapkan.", "no_workspace");
  }
  const deviceId = localStore.getConfig<string>("deviceId", "") || "local-device";
  const operator = localStore.getConfig<string>("operatorName", "") || "Pemilik";
  return {
    workspaceId: String(biz.workspaceId),
    businessId: String(biz.id),
    deviceId,
    role: "owner",
    operator,
    currency: String(biz.currency || "IDR"),
    timezone: String(biz.timezone || "Asia/Jakarta"),
  };
}

export async function nextNumber(workspaceId: string, key: string, prefix: string): Promise<string> {
  const counters = localStore.getConfig<Record<string, number>>("docCounters", {});
  const ck = `${workspaceId}:${key}`;
  const next = (counters[ck] ?? 0) + 1;
  await localStore.setConfig("docCounters", { ...counters, [ck]: next });
  return `${prefix}-${String(next).padStart(4, "0")}`;
}

export async function audit(
  ctx: EngineCtx,
  action: string,
  entity: string,
  entityId: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  await localStore.upsert("audit_events", {
    id: newId(),
    workspaceId: ctx.workspaceId,
    businessId: ctx.businessId,
    action,
    entity,
    entityId,
    operator: ctx.operator,
    metaJson: meta ?? {},
    createdAt: nowIso(),
  });
}
