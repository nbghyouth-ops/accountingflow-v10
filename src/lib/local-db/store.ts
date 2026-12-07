import {
  idbClearConfig,
  idbClearRecords,
  idbClearSyncQueue,
  idbEnqueueSync,
  idbGetAllConfig,
  idbLoadAllRecords,
  idbPutManyRecords,
  idbPutRecord,
  idbSetConfig,
  type StoredRecord,
} from "./idb";

export type Row = Record<string, any> & { id: string };

type SyncTrigger = () => void;
let onMutated: SyncTrigger | null = null;
export function registerSyncTrigger(fn: SyncTrigger | null) {
  onMutated = fn;
}

class LocalStore {
  private tables = new Map<string, Map<string, Row>>();
  private config = new Map<string, unknown>();
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;

  async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    if (this.loadingPromise) return this.loadingPromise;
    this.loadingPromise = (async () => {
      const [recs, cfg] = await Promise.all([idbLoadAllRecords(), idbGetAllConfig()]);
      this.tables.clear();
      for (const rec of recs) {
        if (rec.deleted) continue;
        const { _pk: _p, _table, ...rest } = rec;
        let map = this.tables.get(_table);
        if (!map) {
          map = new Map();
          this.tables.set(_table, map);
        }
        map.set(rec.id, rest as Row);
      }
      this.config.clear();
      for (const [k, v] of Object.entries(cfg)) {
        this.config.set(k, v);
      }
      this.loaded = true;
      this.loadingPromise = null;
    })();
    return this.loadingPromise;
  }

  private tableMap(table: string): Map<string, Row> {
    let map = this.tables.get(table);
    if (!map) {
      map = new Map();
      this.tables.set(table, map);
    }
    return map;
  }

  list<T extends Row = Row>(table: string, pred?: (row: T) => boolean): T[] {
    const map = this.tables.get(table);
    if (!map) return [];
    const all = Array.from(map.values()) as T[];
    return pred ? all.filter(pred) : all;
  }

  get<T extends Row = Row>(table: string, id: string): T | null {
    const map = this.tables.get(table);
    if (!map) return null;
    return (map.get(id) as T | undefined) ?? null;
  }

  async upsert<T extends Row = Row>(table: string, row: T, opts: { skipSync?: boolean } = {}): Promise<T> {
    const now = new Date().toISOString();
    const full: T = {
      ...row,
      createdAt: row.createdAt ?? now,
      updatedAt: row.updatedAt ?? now,
      deleted: false,
    };
    this.tableMap(table).set(full.id, full);
    const stored: StoredRecord = {
      ...full,
      _pk: `${table}::${full.id}`,
      _table: table,
    };
    await idbPutRecord(stored);
    if (!opts.skipSync) {
      await idbEnqueueSync({ table, op: "upsert", row: full, queuedAt: now });
      onMutated?.();
    }
    return full;
  }

  async update<T extends Row = Row>(
    table: string,
    id: string,
    patch: Partial<T>,
    opts: { skipSync?: boolean } = {},
  ): Promise<T | null> {
    const existing = this.get<T>(table, id);
    if (!existing) return null;
    const updated: T = {
      ...existing,
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    return this.upsert(table, updated, opts);
  }

  async remove(table: string, id: string, opts: { skipSync?: boolean } = {}): Promise<boolean> {
    const existing = this.get(table, id);
    if (!existing) return false;
    this.tableMap(table).delete(id);
    const now = new Date().toISOString();
    const tombstone: StoredRecord = {
      ...existing,
      id,
      deleted: true,
      updatedAt: now,
      _pk: `${table}::${id}`,
      _table: table,
    };
    await idbPutRecord(tombstone);
    if (!opts.skipSync) {
      await idbEnqueueSync({ table, op: "delete", row: { ...existing, id, deleted: true, updatedAt: now }, queuedAt: now });
      onMutated?.();
    }
    return true;
  }

  getConfig<T = unknown>(key: string, fallback?: T): T {
    if (this.config.has(key)) return this.config.get(key) as T;
    return fallback as T;
  }

  async setConfig(key: string, value: unknown): Promise<void> {
    if (value === undefined || value === null) this.config.delete(key);
    else this.config.set(key, value);
    await idbSetConfig(key, value);
  }

  /** Replace/merge entire tables from Google Sheets pull or backup restore. */
  async applySnapshot(tablesData: Record<string, Row[]>): Promise<number> {
    const batch: StoredRecord[] = [];
    let count = 0;
    for (const [table, rows] of Object.entries(tablesData)) {
      if (!Array.isArray(rows)) continue;
      const map = this.tableMap(table);
      map.clear();
      for (const r of rows) {
        if (!r || !r.id) continue;
        if (r.deleted) {
          batch.push({ ...r, _pk: `${table}::${r.id}`, _table: table, deleted: true });
          continue;
        }
        map.set(r.id, r);
        batch.push({ ...r, _pk: `${table}::${r.id}`, _table: table, deleted: false });
        count++;
      }
    }
    await idbPutManyRecords(batch);
    return count;
  }

  exportAllTables(): Record<string, Row[]> {
    const out: Record<string, Row[]> = {};
    for (const [table, map] of this.tables.entries()) {
      out[table] = Array.from(map.values());
    }
    return out;
  }

  async resetAll(keepConfigKeys: string[] = []): Promise<void> {
    const kept = new Map<string, unknown>();
    for (const k of keepConfigKeys) {
      if (this.config.has(k)) kept.set(k, this.config.get(k));
    }
    this.tables.clear();
    this.config.clear();
    await Promise.all([idbClearRecords(), idbClearConfig(), idbClearSyncQueue()]);
    for (const [k, v] of kept.entries()) {
      await this.setConfig(k, v);
    }
  }

  /** For testing: reset in-memory state so ensureLoaded re-reads fresh store */
  _resetMemoryForTest() {
    this.tables.clear();
    this.config.clear();
    this.loaded = false;
    this.loadingPromise = null;
  }
}

export const localStore = new LocalStore();
