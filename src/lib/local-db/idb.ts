/**
 * Low-level IndexedDB persistence adapter for Accounting Flow.
 * Falls back transparently to an in-memory Map when running in SSR or Node.js tests.
 */

const DB_NAME = "accounting_flow_v6";
const DB_VERSION = 1;
const STORE_RECORDS = "records";
const STORE_CONFIG = "config";
const STORE_QUEUE = "sync_queue";

export interface StoredRecord {
  _pk: string; // `${table}::${id}`
  _table: string;
  id: string;
  updatedAt: string;
  deleted?: boolean;
  [key: string]: unknown;
}

export interface SyncQueueItem {
  seq?: number;
  table: string;
  op: "upsert" | "delete";
  row: Record<string, unknown>;
  queuedAt: string;
}

const memRecords = new Map<string, StoredRecord>();
const memConfig = new Map<string, unknown>();
let memQueue: SyncQueueItem[] = [];
let memSeq = 1;

function hasIdb(): boolean {
  return typeof indexedDB !== "undefined";
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        const s = db.createObjectStore(STORE_RECORDS, { keyPath: "_pk" });
        s.createIndex("by_table", "_table", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CONFIG)) {
        db.createObjectStore(STORE_CONFIG, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "seq", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open error"));
  });
  return dbPromise;
}

export async function idbLoadAllRecords(): Promise<StoredRecord[]> {
  if (!hasIdb()) return [...memRecords.values()];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readonly");
    const req = tx.objectStore(STORE_RECORDS).getAll();
    req.onsuccess = () => resolve((req.result as StoredRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPutRecord(rec: StoredRecord): Promise<void> {
  if (!hasIdb()) {
    memRecords.set(rec._pk, rec);
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readwrite");
    tx.objectStore(STORE_RECORDS).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbPutManyRecords(recs: StoredRecord[]): Promise<void> {
  if (recs.length === 0) return;
  if (!hasIdb()) {
    for (const r of recs) memRecords.set(r._pk, r);
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readwrite");
    const store = tx.objectStore(STORE_RECORDS);
    for (const r of recs) store.put(r);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbClearRecords(): Promise<void> {
  if (!hasIdb()) {
    memRecords.clear();
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readwrite");
    tx.objectStore(STORE_RECORDS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbGetAllConfig(): Promise<Record<string, unknown>> {
  if (!hasIdb()) return Object.fromEntries(memConfig.entries());
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONFIG, "readonly");
    const req = tx.objectStore(STORE_CONFIG).getAll();
    req.onsuccess = () => {
      const out: Record<string, unknown> = {};
      for (const item of (req.result as Array<{ key: string; value: unknown }>) ?? []) {
        out[item.key] = item.value;
      }
      resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function idbSetConfig(key: string, value: unknown): Promise<void> {
  if (!hasIdb()) {
    if (value === undefined || value === null) memConfig.delete(key);
    else memConfig.set(key, value);
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONFIG, "readwrite");
    const store = tx.objectStore(STORE_CONFIG);
    if (value === undefined || value === null) store.delete(key);
    else store.put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbClearConfig(): Promise<void> {
  if (!hasIdb()) {
    memConfig.clear();
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONFIG, "readwrite");
    tx.objectStore(STORE_CONFIG).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbEnqueueSync(item: SyncQueueItem): Promise<void> {
  if (!hasIdb()) {
    memQueue.push({ ...item, seq: memSeq++ });
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).add(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbGetSyncQueue(): Promise<SyncQueueItem[]> {
  if (!hasIdb()) return [...memQueue];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readonly");
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => resolve((req.result as SyncQueueItem[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbDeleteSyncItems(seqs: number[]): Promise<void> {
  if (seqs.length === 0) return;
  if (!hasIdb()) {
    const set = new Set(seqs);
    memQueue = memQueue.filter((q) => !q.seq || !set.has(q.seq));
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    for (const s of seqs) store.delete(s);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbClearSyncQueue(): Promise<void> {
  if (!hasIdb()) {
    memQueue = [];
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
