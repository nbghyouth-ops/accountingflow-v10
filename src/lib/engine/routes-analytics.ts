import { localStore } from "../local-db/store";
import { toCents } from "../money";
import { computeBalanceSheet, computeProfitLoss, getCoaBalances } from "./accounting";
import { centsToStr, requireCtx, todayIn } from "./context";
import type { EngineRoute } from "./routes-core";

function dateRangeDefaults(query: URLSearchParams, tz: string) {
  const to = query.get("to") || todayIn(tz);
  const d = new Date(to + "T00:00:00");
  d.setDate(d.getDate() - 29);
  const from = query.get("from") || d.toISOString().slice(0, 10);
  return { from, to };
}

export const analyticsRoutes: EngineRoute[] = [
  {
    method: "GET",
    pattern: "/v6/dashboard/prefs",
    handler: async () => ({
      prefs: localStore.getConfig("dashboardPrefs", { range: "30d" }),
    }),
  },
  {
    method: "PATCH",
    pattern: "/v6/dashboard/prefs",
    handler: async ({ body }) => {
      const prev = localStore.getConfig<Record<string, any>>("dashboardPrefs", { range: "30d" });
      const next = { ...prev, ...(body ?? {}) };
      await localStore.setConfig("dashboardPrefs", next);
      return { prefs: next };
    },
  },
  {
    method: "GET",
    pattern: "/v6/dashboard/summary",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);

      const cashAccounts = localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId);
      const bals = getCoaBalances(ctx.workspaceId);
      let cashTotalCents = 0n;
      const accounts = cashAccounts.map((a) => {
        const b = bals.get(a.coaAccountId);
        const bal = b ? b.debit - b.credit : 0n;
        cashTotalCents += bal;
        return { id: a.id, name: a.name, kind: a.kind, balance: centsToStr(bal) };
      });

      const pl = computeProfitLoss(ctx.workspaceId, from, to);

      // Daily series
      const txs = localStore.list("finance_transactions", (t) => t.workspaceId === ctx.workspaceId && t.state === "posted");
      const invoices = localStore.list("invoices", (i) => i.workspaceId === ctx.workspaceId && i.status !== "void");
      const byDay = new Map<string, { income: bigint; expense: bigint }>();
      for (const t of txs) {
        if (t.txDate < from || t.txDate > to) continue;
        const cur = byDay.get(t.txDate) ?? { income: 0n, expense: 0n };
        if (t.type === "income") cur.income += toCents(String(t.amount ?? 0));
        else if (t.type === "expense") cur.expense += toCents(String(t.amount ?? 0));
        byDay.set(t.txDate, cur);
      }
      for (const inv of invoices) {
        if (inv.issuedAt < from || inv.issuedAt > to) continue;
        const cur = byDay.get(inv.issuedAt) ?? { income: 0n, expense: 0n };
        cur.income += toCents(String(inv.total ?? 0));
        byDay.set(inv.issuedAt, cur);
      }
      const series = Array.from(byDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([day, v]) => ({ day, income: Number(centsToStr(v.income)), expense: Number(centsToStr(v.expense)) }));

      // Receivables & Payables
      let recOpen = 0n;
      let recCount = 0;
      for (const i of invoices) {
        const rem = toCents(String(i.total ?? 0)) - toCents(String(i.paid ?? 0));
        if (rem > 0n) {
          recOpen += rem;
          recCount++;
        }
      }
      const bills = localStore.list("supplier_bills", (b) => b.workspaceId === ctx.workspaceId && b.status !== "void");
      let payOpen = 0n;
      let payCount = 0;
      for (const b of bills) {
        const rem = toCents(String(b.total ?? 0)) - toCents(String(b.paid ?? 0));
        if (rem > 0n) {
          payOpen += rem;
          payCount++;
        }
      }
      const pendingApprovals = localStore.list(
        "finance_transactions",
        (t) => t.workspaceId === ctx.workspaceId && t.state === "pending_approval",
      ).length;

      // Budgets
      const budgets = localStore.list("budgets", (b) => b.workspaceId === ctx.workspaceId);
      const budgetTotal = budgets.reduce((s, b) => s + toCents(String(b.amount ?? 0)), 0n);

      // Sales in range
      const rangeSales = invoices.filter((i) => i.issuedAt >= from && i.issuedAt <= to);
      const grossNow = rangeSales.reduce((s, i) => s + toCents(String(i.total ?? 0)), 0n);

      // Tasks & low stock
      const tasks = localStore.list("tasks", (t) => t.workspaceId === ctx.workspaceId && t.status !== "done");
      const today = todayIn(ctx.timezone);
      const overdue = tasks.filter((t) => t.dueDate && t.dueDate < today).length;
      const lowStock = localStore.list(
        "products",
        (p) => p.workspaceId === ctx.workspaceId && p.trackStock !== false && Number(p.stock ?? 0) <= Number(p.minStock ?? 5),
      );
      const clients = localStore.list("clients", (c) => c.workspaceId === ctx.workspaceId).slice(0, 20);

      const activityItems = localStore
        .list("audit_events", (a) => a.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 20);

      const greetingCfg = localStore.getConfig<Record<string, any>>("greeting", {});

      return {
        from,
        to,
        user: { name: ctx.operator },
        greeting: greetingCfg?.greeting ?? null,
        displayName: greetingCfg?.displayName ?? ctx.operator,
        subtitle: greetingCfg?.subtitle ?? null,
        groups: {
          cash: { total: centsToStr(cashTotalCents), accounts },
          profit: {
            revenue: pl.revenue,
            expense: pl.expense,
            net: pl.netProfit,
            budget: { budget: centsToStr(budgetTotal), actual: pl.expense },
            series,
          },
          receivables: {
            receivable: { open: centsToStr(recOpen), count: recCount },
            payable: { open: centsToStr(payOpen), count: payCount },
            pendingApprovals,
          },
          sales: { countNow: rangeSales.length, grossNow: centsToStr(grossNow) },
          agenda: { openTasks: { total: tasks.length, overdue } },
          lowStock: { items: lowStock },
          clients: { items: clients },
        },
        activity: { items: activityItems, nextCursor: null },
      };
    },
  },
  {
    method: "GET",
    pattern: "/v6/analytics/batch",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);
      const pl = computeProfitLoss(ctx.workspaceId, from, to);
      const bs = computeBalanceSheet(ctx.workspaceId, to);
      return { from, to, profitLoss: pl, balanceSheet: bs, metrics: {} };
    },
  },
  {
    method: "GET",
    pattern: "/v6/analytics/dashboard",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);
      return { from, to, profitLoss: computeProfitLoss(ctx.workspaceId, from, to) };
    },
  },
  {
    method: "GET",
    pattern: "/v6/analytics/:scope",
    handler: async ({ params, query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);
      const pl = computeProfitLoss(ctx.workspaceId, from, to);
      const bs = computeBalanceSheet(ctx.workspaceId, to);
      return { scope: params.scope, from, to, profitLoss: pl, balanceSheet: bs, charts: [], kpis: [] };
    },
  },
  {
    method: "GET",
    pattern: "/v6/analytics/:scope/tables/:tableKey",
    handler: async () => ({ rows: [], total: 0 }),
  },
  {
    method: "GET",
    pattern: "/v6/bi",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);
      return {
        from,
        to,
        profitLoss: computeProfitLoss(ctx.workspaceId, from, to),
        balanceSheet: computeBalanceSheet(ctx.workspaceId, to),
      };
    },
  },
  {
    method: "GET",
    pattern: "/v6/forecast",
    handler: async () => {
      const ctx = requireCtx();
      const pl = computeProfitLoss(ctx.workspaceId);
      const rev = Number(pl.revenue || 0);
      const exp = Number(pl.expense || 0);
      const avgMonthlyRev = Math.round(rev);
      const avgMonthlyExp = Math.round(exp);
      const months = [1, 2, 3, 4, 5, 6].map((i) => {
        const d = new Date();
        d.setMonth(d.getMonth() + i);
        return {
          month: d.toISOString().slice(0, 7),
          projectedRevenue: avgMonthlyRev,
          projectedExpense: avgMonthlyExp,
          projectedNet: avgMonthlyRev - avgMonthlyExp,
        };
      });
      return { months, summary: pl };
    },
  },
  {
    method: "GET",
    pattern: "/reports/revenue-overview",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);
      const invoices = localStore.list("invoices", (i) => i.workspaceId === ctx.workspaceId && i.status !== "void" && i.issuedAt >= from && i.issuedAt <= to);
      const total = invoices.reduce((s, i) => s + toCents(String(i.total ?? 0)), 0n);
      return { from, to, total: centsToStr(total), count: invoices.length, items: invoices };
    },
  },
  {
    method: "GET",
    pattern: "/reports/profit-loss-detail",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const { from, to } = dateRangeDefaults(query, ctx.timezone);
      return { from, to, ...computeProfitLoss(ctx.workspaceId, from, to) };
    },
  },
  {
    method: "GET",
    pattern: "/reports/marketplace-performance",
    handler: async () => {
      const ctx = requireCtx();
      const channels = localStore.list("marketplace_channels", (c) => c.workspaceId === ctx.workspaceId);
      const orders = localStore.list("marketplace_orders", (o) => o.workspaceId === ctx.workspaceId);
      return {
        channels: channels.map((ch) => {
          const chOrders = orders.filter((o) => o.channelId === ch.id);
          const gross = chOrders.reduce((s, o) => s + toCents(String(o.grossAmount ?? 0)), 0n);
          const fee = chOrders.reduce((s, o) => s + toCents(String(o.feeAmount ?? 0)), 0n);
          return {
            ...ch,
            orderCount: chOrders.length,
            gross: centsToStr(gross),
            fee: centsToStr(fee),
            net: centsToStr(gross - fee),
          };
        }),
      };
    },
  },
];
