import { localStore, type Row } from "../local-db/store";
import { toCents } from "../money";
import { audit, centsToStr, HttpError, newId, nextNumber, nowIso, type EngineCtx } from "./context";

const DEFAULT_COA = [
  { code: "1100", name: "Kas & Bank", type: "asset", subtype: "cash" },
  { code: "1200", name: "Piutang Usaha", type: "asset", subtype: "receivable" },
  { code: "1300", name: "Persediaan Barang", type: "asset", subtype: "inventory" },
  { code: "1500", name: "Aset Tetap", type: "asset", subtype: "fixed_asset" },
  { code: "1590", name: "Akumulasi Penyusutan", type: "asset", subtype: "accum_dep" },
  { code: "2100", name: "Utang Usaha", type: "liability", subtype: "payable" },
  { code: "2200", name: "Utang Pajak", type: "liability", subtype: "tax" },
  { code: "3100", name: "Modal & Saldo Awal", type: "equity", subtype: "opening" },
  { code: "3200", name: "Prive / Penarikan Pemilik", type: "equity", subtype: "drawings" },
  { code: "3300", name: "Laba Ditahan", type: "equity", subtype: "retained" },
  { code: "4100", name: "Pendapatan Penjualan", type: "revenue", subtype: "sales" },
  { code: "4200", name: "Pendapatan Jasa & Lainnya", type: "revenue", subtype: "other_income" },
  { code: "5100", name: "Harga Pokok Penjualan (HPP)", type: "expense", subtype: "cogs" },
  { code: "6100", name: "Beban Operasional", type: "expense", subtype: "operating" },
  { code: "6200", name: "Beban Gaji", type: "expense", subtype: "payroll" },
  { code: "6300", name: "Beban Penyusutan", type: "expense", subtype: "depreciation" },
  { code: "6400", name: "Biaya Platform Marketplace", type: "expense", subtype: "marketplace_fee" },
];

export async function ensureDefaultCoa(workspaceId: string, businessId: string): Promise<Row[]> {
  const existing = localStore.list("coa_accounts", (a) => a.workspaceId === workspaceId);
  if (existing.length > 0) return existing;
  const created: Row[] = [];
  for (const item of DEFAULT_COA) {
    const row = await localStore.upsert("coa_accounts", {
      id: newId(),
      workspaceId,
      businessId,
      code: item.code,
      name: item.name,
      type: item.type,
      subtype: item.subtype,
      isActive: true,
    });
    created.push(row);
  }
  return created;
}

export async function getCoaBySubtype(ctx: EngineCtx, subtype: string, fallbackCode?: string): Promise<Row> {
  const list = await ensureDefaultCoa(ctx.workspaceId, ctx.businessId);
  const hit = list.find((a) => a.subtype === subtype) ?? (fallbackCode ? list.find((a) => a.code === fallbackCode) : undefined);
  if (hit) return hit;
  return localStore.upsert("coa_accounts", {
    id: newId(),
    workspaceId: ctx.workspaceId,
    businessId: ctx.businessId,
    code: fallbackCode ?? "9900",
    name: subtype,
    type: "expense",
    subtype,
    isActive: true,
  });
}

export interface JournalLineInput {
  accountId: string;
  debit?: string | number;
  credit?: string | number;
  memo?: string;
}

export async function postJournal(
  ctx: EngineCtx,
  input: {
    date: string;
    memo: string;
    source: string;
    sourceId: string;
    lines: JournalLineInput[];
  },
): Promise<string> {
  if (!input.lines.length) throw new HttpError(422, "Jurnal wajib memiliki baris.", "empty_journal");

  // Check closed accounting period
  const closed = localStore.list(
    "accounting_periods",
    (p) => p.workspaceId === ctx.workspaceId && p.status === "closed" && input.date >= p.startDate && input.date <= p.endDate,
  );
  if (closed.length > 0) {
    throw new HttpError(409, `Periode ${closed[0].label || closed[0].periodKey} sudah ditutup.`, "period_closed");
  }

  let totalDebit = 0n;
  let totalCredit = 0n;
  for (const l of input.lines) {
    totalDebit += toCents(String(l.debit ?? 0));
    totalCredit += toCents(String(l.credit ?? 0));
  }
  if (totalDebit !== totalCredit || totalDebit <= 0n) {
    throw new HttpError(422, "Jurnal tidak seimbang (Debit harus sama dengan Kredit dan > 0).", "unbalanced_journal");
  }

  const number = await nextNumber(ctx.workspaceId, "journal", "JRN");
  const entryId = newId();
  await localStore.upsert("journal_entries", {
    id: entryId,
    workspaceId: ctx.workspaceId,
    businessId: ctx.businessId,
    number,
    entryDate: input.date,
    memo: input.memo,
    source: input.source,
    sourceId: input.sourceId,
    reversedById: null,
    reversesId: null,
    createdAt: nowIso(),
  });

  for (const l of input.lines) {
    const d = toCents(String(l.debit ?? 0));
    const c = toCents(String(l.credit ?? 0));
    if (d === 0n && c === 0n) continue;
    await localStore.upsert("journal_lines", {
      id: newId(),
      workspaceId: ctx.workspaceId,
      journalId: entryId,
      accountId: l.accountId,
      debit: centsToStr(d),
      credit: centsToStr(c),
      memo: l.memo ?? "",
    });
  }

  return entryId;
}

export async function reverseJournal(ctx: EngineCtx, journalId: string, date: string, memoPrefix = "Pembalikan"): Promise<string> {
  const entry = localStore.get("journal_entries", journalId);
  if (!entry || entry.workspaceId !== ctx.workspaceId) {
    throw new HttpError(404, "Jurnal tidak ditemukan.", "not_found");
  }
  if (entry.reversedById) {
    throw new HttpError(409, "Jurnal sudah pernah dibalik.", "already_reversed");
  }
  const lines = localStore.list("journal_lines", (l) => l.workspaceId === ctx.workspaceId && l.journalId === journalId);
  const revId = await postJournal(ctx, {
    date,
    memo: `${memoPrefix}: ${entry.memo}`,
    source: "reversal",
    sourceId: journalId,
    lines: lines.map((l) => ({
      accountId: l.accountId,
      debit: l.credit,
      credit: l.debit,
      memo: l.memo,
    })),
  });
  await localStore.update("journal_entries", journalId, { reversedById: revId });
  await localStore.update("journal_entries", revId, { reversesId: journalId });
  await audit(ctx, "journal.reverse", "journal_entry", journalId, { reversedById: revId });
  return revId;
}

export function getCoaBalances(
  workspaceId: string,
  fromDate?: string,
  toDate?: string,
): Map<string, { debit: bigint; credit: bigint; net: bigint }> {
  const entries = new Map<string, Row>();
  for (const e of localStore.list("journal_entries", (x) => x.workspaceId === workspaceId)) {
    if (fromDate && e.entryDate < fromDate) continue;
    if (toDate && e.entryDate > toDate) continue;
    entries.set(e.id, e);
  }
  const map = new Map<string, { debit: bigint; credit: bigint; net: bigint }>();
  for (const l of localStore.list("journal_lines", (x) => x.workspaceId === workspaceId)) {
    if (!entries.has(l.journalId)) continue;
    const prev = map.get(l.accountId) ?? { debit: 0n, credit: 0n, net: 0n };
    const d = toCents(String(l.debit ?? 0));
    const c = toCents(String(l.credit ?? 0));
    prev.debit += d;
    prev.credit += c;
    prev.net = prev.debit - prev.credit;
    map.set(l.accountId, prev);
  }
  return map;
}

export function computeProfitLoss(workspaceId: string, fromDate?: string, toDate?: string) {
  const coa = localStore.list("coa_accounts", (a) => a.workspaceId === workspaceId);
  const bals = getCoaBalances(workspaceId, fromDate, toDate);
  let revenueCents = 0n;
  let cogsCents = 0n;
  let expenseCents = 0n;
  const revenueItems: Array<{ code: string; name: string; amount: string }> = [];
  const expenseItems: Array<{ code: string; name: string; amount: string }> = [];

  for (const acc of coa) {
    const b = bals.get(acc.id);
    if (!b) continue;
    if (acc.type === "revenue") {
      const amt = b.credit - b.debit;
      if (amt !== 0n) {
        revenueCents += amt;
        revenueItems.push({ code: acc.code, name: acc.name, amount: centsToStr(amt) });
      }
    } else if (acc.type === "expense") {
      const amt = b.debit - b.credit;
      if (amt !== 0n) {
        if (acc.subtype === "cogs") cogsCents += amt;
        else expenseCents += amt;
        expenseItems.push({ code: acc.code, name: acc.name, amount: centsToStr(amt) });
      }
    }
  }

  const grossProfit = revenueCents - cogsCents;
  const netProfit = grossProfit - expenseCents;
  return {
    revenue: centsToStr(revenueCents),
    cogs: centsToStr(cogsCents),
    grossProfit: centsToStr(grossProfit),
    expense: centsToStr(cogsCents + expenseCents),
    operatingExpense: centsToStr(expenseCents),
    netProfit: centsToStr(netProfit),
    revenueItems,
    expenseItems,
  };
}

export function computeBalanceSheet(workspaceId: string, asOfDate?: string) {
  const coa = localStore.list("coa_accounts", (a) => a.workspaceId === workspaceId);
  const bals = getCoaBalances(workspaceId, undefined, asOfDate);
  let assets = 0n;
  let liabilities = 0n;
  let equity = 0n;
  const assetItems: any[] = [];
  const liabilityItems: any[] = [];
  const equityItems: any[] = [];

  for (const acc of coa) {
    const b = bals.get(acc.id);
    if (!b) continue;
    if (acc.type === "asset") {
      const v = b.debit - b.credit;
      assets += v;
      if (v !== 0n) assetItems.push({ code: acc.code, name: acc.name, amount: centsToStr(v) });
    } else if (acc.type === "liability") {
      const v = b.credit - b.debit;
      liabilities += v;
      if (v !== 0n) liabilityItems.push({ code: acc.code, name: acc.name, amount: centsToStr(v) });
    } else if (acc.type === "equity") {
      const v = b.credit - b.debit;
      equity += v;
      if (v !== 0n) equityItems.push({ code: acc.code, name: acc.name, amount: centsToStr(v) });
    }
  }

  const pl = computeProfitLoss(workspaceId, undefined, asOfDate);
  const retained = toCents(pl.netProfit);
  equity += retained;
  if (retained !== 0n) {
    equityItems.push({ code: "3999", name: "Laba/Rugi Berjalan", amount: centsToStr(retained) });
  }

  return {
    assets: centsToStr(assets),
    liabilities: centsToStr(liabilities),
    equity: centsToStr(equity),
    assetItems,
    liabilityItems,
    equityItems,
  };
}
