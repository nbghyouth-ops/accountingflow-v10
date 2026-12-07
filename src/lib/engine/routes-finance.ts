import { localStore } from "../local-db/store";
import { toCents } from "../money";
import { ensureDefaultCoa, getCoaBalances, getCoaBySubtype, postJournal, reverseJournal } from "./accounting";
import { audit, centsToStr, HttpError, newId, nextNumber, requireCtx, todayIn } from "./context";
import type { EngineRoute } from "./routes-core";

export const financeRoutes: EngineRoute[] = [
  {
    method: "GET",
    pattern: "/finance/cash-accounts",
    handler: async () => {
      const ctx = requireCtx();
      const accounts = localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId);
      const bals = getCoaBalances(ctx.workspaceId);
      return {
        items: accounts.map((a) => {
          const b = bals.get(a.coaAccountId);
          return {
            id: a.id,
            name: a.name,
            kind: a.kind,
            isActive: a.isActive ?? true,
            coaAccountId: a.coaAccountId,
            balance: b ? centsToStr(b.debit - b.credit) : "0",
          };
        }),
      };
    },
  },
  {
    method: "POST",
    pattern: "/finance/cash-accounts",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const name = String(body?.name ?? "").trim();
      const kind = body?.kind === "bank" ? "bank" : "cash";
      if (!name) throw new HttpError(422, "Nama akun kas/bank wajib diisi.");
      const existingCoa = await ensureDefaultCoa(ctx.workspaceId, ctx.businessId);
      const maxCode = existingCoa
        .filter((a) => String(a.code).startsWith("11"))
        .reduce((m, a) => Math.max(m, Number(a.code) || 1100), 1100);
      const coa = await localStore.upsert("coa_accounts", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        code: String(maxCode + 1),
        name,
        type: "asset",
        subtype: kind,
        isActive: true,
      });
      const acc = await localStore.upsert("cash_accounts", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        name,
        kind,
        coaAccountId: coa.id,
        isActive: true,
      });
      const ob = String(body?.openingBalance ?? "").trim();
      if (ob && toCents(ob) > 0n) {
        const eq = await getCoaBySubtype(ctx, "opening", "3100");
        await postJournal(ctx, {
          date: todayIn(ctx.timezone),
          memo: `Saldo awal ${name}`,
          source: "opening",
          sourceId: acc.id,
          lines: [{ accountId: coa.id, debit: ob }, { accountId: eq.id, credit: ob }],
        });
      }
      await audit(ctx, "create", "cash_account", acc.id);
      return { item: acc };
    },
  },
  {
    method: "GET",
    pattern: "/finance/categories",
    handler: async () => {
      const ctx = requireCtx();
      const cats = localStore.list("finance_categories", (c) => c.workspaceId === ctx.workspaceId);
      const coaMap = new Map(localStore.list("coa_accounts", (a) => a.workspaceId === ctx.workspaceId).map((a) => [a.id, a]));
      return {
        items: cats
          .map((c) => {
            const coa = coaMap.get(c.coaAccountId);
            return {
              id: c.id,
              kind: c.kind,
              name: c.name,
              isActive: c.isActive ?? true,
              coaAccountId: c.coaAccountId,
              code: coa?.code ?? "",
              accountName: coa?.name ?? c.name,
            };
          })
          .sort((a, b) => String(a.kind).localeCompare(String(b.kind)) || String(a.name).localeCompare(String(b.name))),
      };
    },
  },
  {
    method: "POST",
    pattern: "/finance/categories",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const name = String(body?.name ?? "").trim();
      const kind = body?.kind === "income" ? "income" : "expense";
      if (!name) throw new HttpError(422, "Nama kategori wajib diisi.");
      const prefix = kind === "income" ? "41" : "61";
      const coas = await ensureDefaultCoa(ctx.workspaceId, ctx.businessId);
      const maxCode = coas
        .filter((a) => String(a.code).startsWith(prefix))
        .reduce((m, a) => Math.max(m, Number(a.code) || Number(prefix + "00")), Number(prefix + "00"));
      const coa = await localStore.upsert("coa_accounts", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        code: String(maxCode + 1),
        name,
        type: kind === "income" ? "revenue" : "expense",
        subtype: kind === "income" ? "sales" : "operating",
        isActive: true,
      });
      const cat = await localStore.upsert("finance_categories", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        kind,
        name,
        coaAccountId: coa.id,
        isActive: true,
      });
      await audit(ctx, "create", "finance_category", cat.id);
      return { item: cat };
    },
  },
  {
    method: "PATCH",
    pattern: "/finance/categories/:id",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const cat = localStore.get("finance_categories", params.id);
      if (!cat || cat.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Kategori tidak ditemukan.");
      const updated = await localStore.update("finance_categories", cat.id, {
        ...(body?.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body?.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/finance/coa",
    handler: async () => {
      const ctx = requireCtx();
      const coas = await ensureDefaultCoa(ctx.workspaceId, ctx.businessId);
      const bals = getCoaBalances(ctx.workspaceId);
      return {
        items: coas
          .map((a) => {
            const b = bals.get(a.id);
            const raw = b ? b.debit - b.credit : 0n;
            const normal = a.type === "liability" || a.type === "equity" || a.type === "revenue" ? -raw : raw;
            return {
              ...a,
              balance: centsToStr(normal),
            };
          })
          .sort((a, b) => String(a.code).localeCompare(String(b.code))),
      };
    },
  },
  {
    method: "GET",
    pattern: "/finance/transactions",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const type = query.get("type");
      const state = query.get("state");
      const from = query.get("from");
      const to = query.get("to");
      const limit = Math.min(Number(query.get("limit") ?? 100) || 100, 500);
      const cashMap = new Map(localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId).map((a) => [a.id, a.name]));
      const catMap = new Map(localStore.list("finance_categories", (c) => c.workspaceId === ctx.workspaceId).map((c) => [c.id, c.name]));

      const items = localStore
        .list("finance_transactions", (t) => {
          if (t.workspaceId !== ctx.workspaceId) return false;
          if (type && t.type !== type) return false;
          if (state && t.state !== state) return false;
          if (from && t.txDate < from) return false;
          if (to && t.txDate > to) return false;
          return true;
        })
        .sort((a, b) => String(b.txDate).localeCompare(String(a.txDate)) || String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit)
        .map((t) => ({
          ...t,
          accountName: cashMap.get(t.accountId) ?? "Kas",
          toAccountName: t.toAccountId ? cashMap.get(t.toAccountId) ?? "" : null,
          categoryName: t.categoryId ? catMap.get(t.categoryId) ?? "" : (t.type === "transfer" ? "Transfer" : ""),
        }));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/finance/transactions",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const type = body?.type;
      if (!["income", "expense", "transfer"].includes(type)) throw new HttpError(422, "Jenis transaksi tidak valid.");
      const amount = String(body?.amount ?? "").trim();
      if (!amount || toCents(amount) <= 0n) throw new HttpError(422, "Nominal harus lebih dari nol.");
      const acc = localStore.get("cash_accounts", String(body?.accountId ?? ""));
      if (!acc || acc.workspaceId !== ctx.workspaceId) throw new HttpError(422, "Akun kas/bank tidak ditemukan.");

      let debitCoa = "";
      let creditCoa = "";
      if (type === "transfer") {
        const toAcc = localStore.get("cash_accounts", String(body?.toAccountId ?? ""));
        if (!toAcc || toAcc.workspaceId !== ctx.workspaceId) throw new HttpError(422, "Akun tujuan tidak ditemukan.");
        if (toAcc.id === acc.id) throw new HttpError(422, "Akun asal dan tujuan tidak boleh sama.");
        debitCoa = toAcc.coaAccountId;
        creditCoa = acc.coaAccountId;
      } else {
        const cat = localStore.get("finance_categories", String(body?.categoryId ?? ""));
        if (!cat || cat.workspaceId !== ctx.workspaceId) throw new HttpError(422, "Kategori wajib dipilih.");
        if (type === "income") {
          debitCoa = acc.coaAccountId;
          creditCoa = cat.coaAccountId;
        } else {
          debitCoa = cat.coaAccountId;
          creditCoa = acc.coaAccountId;
        }
      }

      const txDate = body?.date || todayIn(ctx.timezone);
      const number = await nextNumber(ctx.workspaceId, "tx", "TX");
      const id = newId();
      const row = await localStore.upsert("finance_transactions", {
        id,
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number,
        type,
        amount,
        accountId: acc.id,
        toAccountId: body?.toAccountId ?? null,
        categoryId: body?.categoryId ?? null,
        txDate,
        txTime: body?.time ?? null,
        note: body?.note ?? null,
        reference: body?.reference ?? null,
        clientId: body?.clientId ?? null,
        supplierName: body?.supplierName ?? null,
        projectId: body?.projectId ?? null,
        state: "posted",
        journalId: null,
      });

      const jid = await postJournal(ctx, {
        date: txDate,
        memo: `${number}${body?.note ? " — " + body.note : ""}`,
        source: type,
        sourceId: id,
        lines: [{ accountId: debitCoa, debit: amount }, { accountId: creditCoa, credit: amount }],
      });
      const updated = await localStore.update("finance_transactions", id, { journalId: jid });
      await audit(ctx, "transaction.posted", "finance_transaction", id, { type, amount });
      return { item: updated };
    },
  },
  {
    method: "POST",
    pattern: "/finance/transactions/:id/approve",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const tx = localStore.get("finance_transactions", params.id);
      if (!tx || tx.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Transaksi tidak ditemukan.");
      const updated = await localStore.update("finance_transactions", tx.id, { state: "posted" });
      await audit(ctx, "transaction.approved", "finance_transaction", tx.id);
      return { item: updated };
    },
  },
  {
    method: "POST",
    pattern: "/finance/transactions/:id/reject",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const tx = localStore.get("finance_transactions", params.id);
      if (!tx || tx.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Transaksi tidak ditemukan.");
      const updated = await localStore.update("finance_transactions", tx.id, { state: "rejected" });
      await audit(ctx, "transaction.rejected", "finance_transaction", tx.id);
      return { item: updated };
    },
  },
  {
    method: "POST",
    pattern: "/finance/transactions/:id/reverse",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const tx = localStore.get("finance_transactions", params.id);
      if (!tx || tx.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Transaksi tidak ditemukan.");
      if (tx.state !== "posted") throw new HttpError(409, "Hanya transaksi berstatus posted yang dapat dibalik.");
      if (tx.journalId) {
        await reverseJournal(ctx, tx.journalId, todayIn(ctx.timezone), body?.reason ? `Batal (${body.reason})` : "Pembalikan");
      }
      const updated = await localStore.update("finance_transactions", tx.id, { state: "reversed" });
      await audit(ctx, "transaction.reversed", "finance_transaction", tx.id, { reason: body?.reason });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/finance/journal",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const limit = Math.min(Number(query.get("limit") ?? 100) || 100, 300);
      const coaMap = new Map(localStore.list("coa_accounts", (a) => a.workspaceId === ctx.workspaceId).map((a) => [a.id, a]));
      const allLines = localStore.list("journal_lines", (l) => l.workspaceId === ctx.workspaceId);
      const linesByEntry = new Map<string, any[]>();
      for (const l of allLines) {
        const arr = linesByEntry.get(l.journalId) ?? [];
        const coa = coaMap.get(l.accountId);
        arr.push({ ...l, accountCode: coa?.code ?? "", accountName: coa?.name ?? "" });
        linesByEntry.set(l.journalId, arr);
      }
      const entries = localStore
        .list("journal_entries", (e) => e.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.entryDate).localeCompare(String(a.entryDate)) || String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit)
        .map((e) => ({ ...e, lines: linesByEntry.get(e.id) ?? [] }));
      return { items: entries };
    },
  },
  {
    method: "GET",
    pattern: "/finance/periods",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("accounting_periods", (p) => p.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.periodKey).localeCompare(String(a.periodKey)));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/finance/periods/close",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const periodKey = String(body?.periodKey ?? todayIn(ctx.timezone).slice(0, 7));
      const existing = localStore.list("accounting_periods", (p) => p.workspaceId === ctx.workspaceId && p.periodKey === periodKey)[0];
      const [y, m] = periodKey.split("-").map(Number);
      const startDate = `${periodKey}-01`;
      const endDate = new Date(y, m, 0).toISOString().slice(0, 10);
      const item = existing
        ? await localStore.update("accounting_periods", existing.id, { status: "closed", closedAt: new Date().toISOString() })
        : await localStore.upsert("accounting_periods", {
            id: newId(),
            workspaceId: ctx.workspaceId,
            businessId: ctx.businessId,
            periodKey,
            label: periodKey,
            startDate,
            endDate,
            status: "closed",
            closedAt: new Date().toISOString(),
          });
      await audit(ctx, "period.close", "accounting_period", item!.id, { periodKey });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/finance/budgets",
    handler: async () => {
      const ctx = requireCtx();
      const budgets = localStore.list("budgets", (b) => b.workspaceId === ctx.workspaceId);
      const catMap = new Map(localStore.list("finance_categories", (c) => c.workspaceId === ctx.workspaceId).map((c) => [c.id, c.name]));
      return { items: budgets.map((b) => ({ ...b, categoryName: catMap.get(b.categoryId) ?? "" })) };
    },
  },
  {
    method: "POST",
    pattern: "/finance/budgets",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("budgets", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        name: String(body?.name ?? "Anggaran"),
        categoryId: body?.categoryId ?? null,
        periodKey: String(body?.periodKey ?? todayIn(ctx.timezone).slice(0, 7)),
        amount: String(body?.amount ?? "0"),
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/finance/receivables",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("invoices", (i) => i.workspaceId === ctx.workspaceId && i.status !== "void" && toCents(String(i.total ?? 0)) > toCents(String(i.paid ?? 0)))
        .map((i) => ({
          id: i.id,
          number: i.number,
          clientName: i.clientName,
          issuedAt: i.issuedAt,
          dueAt: i.dueAt,
          total: i.total,
          paid: i.paid,
          outstanding: centsToStr(toCents(String(i.total ?? 0)) - toCents(String(i.paid ?? 0))),
          status: i.status,
        }));
      return { items };
    },
  },
  {
    method: "GET",
    pattern: "/finance/payables",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("supplier_bills", (b) => b.workspaceId === ctx.workspaceId && b.status !== "void" && toCents(String(b.total ?? 0)) > toCents(String(b.paid ?? 0)))
        .map((b) => ({
          id: b.id,
          number: b.number,
          supplierName: b.supplierName,
          billDate: b.billDate,
          dueDate: b.dueDate,
          total: b.total,
          paid: b.paid,
          outstanding: centsToStr(toCents(String(b.total ?? 0)) - toCents(String(b.paid ?? 0))),
          status: b.status,
        }));
      return { items };
    },
  },
  {
    method: "GET",
    pattern: "/p2/bank-reconciliations",
    handler: async () => {
      const ctx = requireCtx();
      return { items: localStore.list("bank_reconciliations", (x) => x.workspaceId === ctx.workspaceId) };
    },
  },
  {
    method: "POST",
    pattern: "/p2/bank-reconciliations",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("bank_reconciliations", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        accountId: body?.accountId ?? null,
        statementDate: body?.statementDate ?? todayIn(ctx.timezone),
        statementBalance: String(body?.statementBalance ?? "0"),
        bookBalance: String(body?.bookBalance ?? "0"),
        status: "reconciled",
        notes: body?.notes ?? "",
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/bank/aliases",
    handler: async () => {
      const ctx = requireCtx();
      return { items: localStore.list("bank_aliases", (x) => x.workspaceId === ctx.workspaceId) };
    },
  },
  {
    method: "POST",
    pattern: "/v6/bank/aliases",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("bank_aliases", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        pattern: String(body?.pattern ?? ""),
        categoryId: body?.categoryId ?? null,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/v6/bank/lines/:lineId/classify",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const updated = await localStore.update("bank_statement_lines", params.lineId, {
        categoryId: body?.categoryId ?? null,
        classified: true,
      });
      return { item: updated ?? { id: params.lineId, workspaceId: ctx.workspaceId, classified: true } };
    },
  },
  {
    method: "GET",
    pattern: "/v6/reconciliation/matches",
    handler: async () => {
      const ctx = requireCtx();
      return { items: localStore.list("reconciliation_matches", (x) => x.workspaceId === ctx.workspaceId) };
    },
  },
  {
    method: "POST",
    pattern: "/v6/reconciliation/matches",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("reconciliation_matches", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        ...body,
        status: "matched",
      });
      return { item };
    },
  },
  {
    method: "DELETE",
    pattern: "/v6/reconciliation/matches/:id",
    handler: async ({ params }) => {
      await localStore.remove("reconciliation_matches", params.id);
      return { ok: true };
    },
  },
];
