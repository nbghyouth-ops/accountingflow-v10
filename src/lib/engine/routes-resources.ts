import { localStore } from "../local-db/store";
import { toCents } from "../money";
import { RESOURCES } from "../resource-meta";
import { getCoaBySubtype, postJournal } from "./accounting";
import { audit, centsToStr, HttpError, newId, nextNumber, nowIso, requireCtx, todayIn } from "./context";
import type { EngineRoute } from "./routes-core";

const RESOURCE_TABLES: Record<string, string> = {
  clients: "clients",
  "client-contacts": "client_contacts",
  "client-activities": "client_activities",
  products: "products",
  suppliers: "suppliers",
  employees: "employees",
  attendance: "attendance",
  tasks: "tasks",
  projects: "projects",
  assets: "assets",
  campaigns: "campaigns",
  "ops-logs": "ops_logs",
  "booking-resources": "booking_resources",
};

export const resourceRoutes: EngineRoute[] = [
  {
    method: "GET",
    pattern: "/r/:key",
    handler: async ({ params, query }) => {
      const ctx = requireCtx();
      const meta = RESOURCES[params.key];
      const table = RESOURCE_TABLES[params.key];
      if (!meta || !table) throw new HttpError(404, "Resource tidak ditemukan.", "not_found");
      const q = (query.get("q") ?? "").trim().toLowerCase();
      const limit = Math.min(Number(query.get("limit") ?? 200) || 200, 500);
      const items = localStore
        .list(table, (row) => {
          if (row.workspaceId !== ctx.workspaceId) return false;
          for (const f of meta.fields) {
            const qv = query.get(f.name);
            if (qv && String(row[f.name] ?? "") !== qv) return false;
          }
          if (q && !String(row[meta.titleField] ?? "").toLowerCase().includes(q)) return false;
          return true;
        })
        .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
        .slice(0, limit);
      return { items };
    },
  },
  {
    method: "GET",
    pattern: "/r/:key/:id",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const table = RESOURCE_TABLES[params.key];
      if (!table) throw new HttpError(404, "Resource tidak ditemukan.", "not_found");
      const item = localStore.get(table, params.id);
      if (!item || item.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Data tidak ditemukan.", "not_found");
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/r/:key",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const meta = RESOURCES[params.key];
      const table = RESOURCE_TABLES[params.key];
      if (!meta || !table) throw new HttpError(404, "Resource tidak ditemukan.", "not_found");

      for (const f of meta.fields) {
        if (f.required && (body?.[f.name] === undefined || body?.[f.name] === null || body?.[f.name] === "")) {
          throw new HttpError(422, `${f.label} wajib diisi.`, "validation_error");
        }
      }
      const values: Record<string, any> = {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        ...(body ?? {}),
      };
      if (meta.auto && !values[meta.auto.col]) {
        values[meta.auto.col] = await nextNumber(ctx.workspaceId, meta.key, meta.auto.prefix);
      }
      if (params.key === "products" && values.stock === undefined) {
        values.stock = 0;
      }
      const created = await localStore.upsert(table, values as any);
      if (params.key === "client-activities" && values.clientId) {
        await localStore.update("clients", String(values.clientId), { lastActivityAt: nowIso() });
      }
      await audit(ctx, "create", meta.key, created.id);
      return { item: created };
    },
  },
  {
    method: "PATCH",
    pattern: "/r/:key/:id",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const table = RESOURCE_TABLES[params.key];
      if (!table) throw new HttpError(404, "Resource tidak ditemukan.", "not_found");
      const existing = localStore.get(table, params.id);
      if (!existing || existing.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Data tidak ditemukan.", "not_found");
      const updated = await localStore.update(table, params.id, body ?? {});
      await audit(ctx, "update", params.key, params.id);
      return { item: updated };
    },
  },
  {
    method: "DELETE",
    pattern: "/r/:key/:id",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const table = RESOURCE_TABLES[params.key];
      if (!table) throw new HttpError(404, "Resource tidak ditemukan.", "not_found");
      const existing = localStore.get(table, params.id);
      if (!existing || existing.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Data tidak ditemukan.", "not_found");
      await localStore.remove(table, params.id);
      await audit(ctx, "delete", params.key, params.id);
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/crm/clients/:id",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const client = localStore.get("clients", params.id);
      if (!client || client.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Klien tidak ditemukan.", "not_found");
      const invoices = localStore.list("invoices", (i) => i.workspaceId === ctx.workspaceId && i.clientId === client.id && i.status !== "void");
      const payments = localStore.list("payments", (p) => p.workspaceId === ctx.workspaceId && p.clientId === client.id);
      const bookings = localStore.list("bookings", (b) => b.workspaceId === ctx.workspaceId && b.clientId === client.id);
      const projects = localStore.list("projects", (p) => p.workspaceId === ctx.workspaceId && p.clientId === client.id);
      const auditRows = localStore.list("audit_events", (a) => a.workspaceId === ctx.workspaceId && a.entityId === client.id);

      let billed = 0n;
      let paid = 0n;
      for (const inv of invoices) {
        billed += toCents(String(inv.total ?? 0));
        paid += toCents(String(inv.paid ?? 0));
      }
      return {
        client,
        financial: {
          billed: centsToStr(billed),
          paid: centsToStr(paid),
          outstanding: centsToStr(billed - paid > 0n ? billed - paid : 0n),
        },
        invoices,
        payments,
        bookings,
        projects,
        audit: auditRows,
      };
    },
  },
  {
    method: "GET",
    pattern: "/crm/duplicates",
    handler: async () => {
      const ctx = requireCtx();
      const all = localStore.list("clients", (c) => c.workspaceId === ctx.workspaceId);
      const byName = new Map<string, any[]>();
      for (const c of all) {
        const key = String(c.name ?? "").trim().toLowerCase();
        if (!key) continue;
        const arr = byName.get(key) ?? [];
        arr.push(c);
        byName.set(key, arr);
      }
      const groups = Array.from(byName.values()).filter((g) => g.length > 1);
      return { items: groups };
    },
  },
  {
    method: "POST",
    pattern: "/crm/merge",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const keepId = String(body?.keepId ?? "");
      const dropId = String(body?.dropId ?? "");
      if (!keepId || !dropId || keepId === dropId) throw new HttpError(422, "ID klien tidak valid.");
      for (const inv of localStore.list("invoices", (i) => i.workspaceId === ctx.workspaceId && i.clientId === dropId)) {
        await localStore.update("invoices", inv.id, { clientId: keepId });
      }
      await localStore.remove("clients", dropId);
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/bookings",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("bookings", (b) => b.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/bookings",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const client = body?.clientId ? localStore.get("clients", String(body.clientId)) : null;
      const item = await localStore.upsert("bookings", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number: await nextNumber(ctx.workspaceId, "booking", "BK"),
        clientId: client?.id ?? null,
        clientName: body?.clientName ?? client?.name ?? "Tamu",
        resourceId: body?.resourceId ?? null,
        service: String(body?.service ?? "Layanan"),
        startsAt: body?.startsAt ?? nowIso(),
        endsAt: body?.endsAt ?? nowIso(),
        price: String(body?.price ?? "0"),
        status: "confirmed",
        notes: body?.notes ?? "",
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/bookings/:id/status",
    handler: async ({ params, body }) => {
      const updated = await localStore.update("bookings", params.id, { status: String(body?.status ?? "confirmed") });
      return { item: updated };
    },
  },
  {
    method: "POST",
    pattern: "/bookings/:id/reschedule",
    handler: async ({ params, body }) => {
      const updated = await localStore.update("bookings", params.id, {
        startsAt: body?.startsAt,
        endsAt: body?.endsAt,
      });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/p2/leave-requests",
    handler: async () => ({ items: localStore.list("leave_requests", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/leave-requests",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("leave_requests", { id: newId(), workspaceId: ctx.workspaceId, status: "pending", ...body });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/p2/leave-requests/:id/decide",
    handler: async ({ params, body }) => {
      const updated = await localStore.update("leave_requests", params.id, { status: body?.status ?? "approved" });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/p2/payroll-runs",
    handler: async () => ({ items: localStore.list("payroll_runs", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/payroll-runs",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const emps = localStore.list("employees", (e) => e.workspaceId === ctx.workspaceId && e.status !== "inactive");
      let total = 0n;
      for (const e of emps) total += toCents(String(e.salary ?? 0));
      const item = await localStore.upsert("payroll_runs", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        periodKey: body?.periodKey ?? todayIn(ctx.timezone).slice(0, 7),
        employeeCount: emps.length,
        total: centsToStr(total),
        status: "draft",
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/p2/payroll-runs/:id/:action",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const run = localStore.get("payroll_runs", params.id);
      if (!run) throw new HttpError(404, "Payroll tidak ditemukan.");
      if (params.action === "post" && toCents(String(run.total ?? 0)) > 0n) {
        const salCoa = await getCoaBySubtype(ctx, "payroll", "6200");
        const cashAcc = localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];
        if (cashAcc) {
          await postJournal(ctx, {
            date: todayIn(ctx.timezone),
            memo: `Penggajian periode ${run.periodKey}`,
            source: "payroll",
            sourceId: run.id,
            lines: [{ accountId: salCoa.id, debit: run.total }, { accountId: cashAcc.coaAccountId, credit: run.total }],
          });
        }
      }
      const nextStatus = params.action === "post" ? "posted" : params.action === "approve" ? "approved" : run.status;
      const updated = await localStore.update("payroll_runs", run.id, { status: nextStatus });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/p2/shifts",
    handler: async () => ({ items: localStore.list("shifts", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/shifts",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("shifts", { id: newId(), workspaceId: ctx.workspaceId, ...body });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/p2/tasks/:taskId/comments",
    handler: async ({ params }) => ({
      items: localStore.list("task_comments", (x) => x.workspaceId === requireCtx().workspaceId && x.taskId === params.taskId),
    }),
  },
  {
    method: "POST",
    pattern: "/p2/tasks/:taskId/comments",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("task_comments", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        taskId: params.taskId,
        author: ctx.operator,
        text: String(body?.text ?? ""),
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/p2/privacy/dsr",
    handler: async () => ({ items: localStore.list("dsr_requests", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/privacy/dsr",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("dsr_requests", { id: newId(), workspaceId: ctx.workspaceId, status: "logged", ...body });
      return { item };
    },
  },
  // PRD Operational endpoints
  {
    method: "GET",
    pattern: "/prd/assets",
    handler: async () => ({ items: localStore.list("assets", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/assets/:id/depreciate",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const asset = localStore.get("assets", params.id);
      if (!asset || asset.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Aset tidak ditemukan.");
      const cost = toCents(String(asset.purchaseCost ?? 0));
      const salvage = toCents(String(asset.salvageValue ?? 0));
      const months = BigInt(Math.max(1, Number(asset.usefulLifeMonths ?? 12)));
      const dep = cost > salvage ? (cost - salvage) / months : 0n;
      if (dep > 0n) {
        const depExp = await getCoaBySubtype(ctx, "depreciation", "6300");
        const accDep = await getCoaBySubtype(ctx, "accum_dep", "1590");
        await postJournal(ctx, {
          date: todayIn(ctx.timezone),
          memo: `Penyusutan ${asset.name}`,
          source: "depreciation",
          sourceId: asset.id,
          lines: [{ accountId: depExp.id, debit: centsToStr(dep) }, { accountId: accDep.id, credit: centsToStr(dep) }],
        });
        const newAcc = toCents(String(asset.accumulatedDep ?? 0)) + dep;
        await localStore.update("assets", asset.id, { accumulatedDep: centsToStr(newAcc) });
      }
      return { ok: true, depreciation: centsToStr(dep) };
    },
  },
  {
    method: "GET",
    pattern: "/prd/batches",
    handler: async () => ({ items: localStore.list("prd_batches", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/batches",
    handler: async ({ body }) => ({ item: await localStore.upsert("prd_batches", { id: newId(), workspaceId: requireCtx().workspaceId, ...body }) }),
  },
  {
    method: "GET",
    pattern: "/prd/commissions",
    handler: async () => ({ items: localStore.list("prd_commissions", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "GET",
    pattern: "/prd/displays",
    handler: async () => ({ items: localStore.list("prd_displays", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/displays",
    handler: async ({ body }) => ({ item: await localStore.upsert("prd_displays", { id: newId(), workspaceId: requireCtx().workspaceId, ...body }) }),
  },
  {
    method: "PATCH",
    pattern: "/prd/displays/:id",
    handler: async ({ params, body }) => ({ item: await localStore.update("prd_displays", params.id, body ?? {}) }),
  },
  {
    method: "GET",
    pattern: "/prd/recipes",
    handler: async () => ({ items: localStore.list("prd_recipes", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/recipes",
    handler: async ({ body }) => ({ item: await localStore.upsert("prd_recipes", { id: newId(), workspaceId: requireCtx().workspaceId, ...body }) }),
  },
  {
    method: "GET",
    pattern: "/prd/service-costs",
    handler: async () => ({ items: localStore.list("prd_service_costs", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "GET",
    pattern: "/prd/shifts",
    handler: async () => ({ items: localStore.list("cash_sessions", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/shifts/open",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("cash_sessions", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        operator: ctx.operator,
        openingCash: String(body?.openingCash ?? "0"),
        status: "open",
        openedAt: nowIso(),
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/prd/shifts/:id/close",
    handler: async ({ params, body }) => ({
      item: await localStore.update("cash_sessions", params.id, { status: "closed", closingCash: String(body?.closingCash ?? "0"), closedAt: nowIso() }),
    }),
  },
  {
    method: "GET",
    pattern: "/prd/tables",
    handler: async () => ({ items: localStore.list("prd_tables", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/tables",
    handler: async ({ body }) => ({ item: await localStore.upsert("prd_tables", { id: newId(), workspaceId: requireCtx().workspaceId, ...body }) }),
  },
  {
    method: "PATCH",
    pattern: "/prd/tables/:id",
    handler: async ({ params, body }) => ({ item: await localStore.update("prd_tables", params.id, body ?? {}) }),
  },
  {
    method: "GET",
    pattern: "/prd/waste",
    handler: async () => ({ items: localStore.list("prd_waste", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/waste",
    handler: async ({ body }) => ({ item: await localStore.upsert("prd_waste", { id: newId(), workspaceId: requireCtx().workspaceId, ...body }) }),
  },
  {
    method: "GET",
    pattern: "/prd/work-orders",
    handler: async () => ({ items: localStore.list("prd_work_orders", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/prd/work-orders",
    handler: async ({ body }) => ({ item: await localStore.upsert("prd_work_orders", { id: newId(), workspaceId: requireCtx().workspaceId, status: "open", ...body }) }),
  },
  {
    method: "POST",
    pattern: "/prd/work-orders/:id/complete",
    handler: async ({ params }) => ({ item: await localStore.update("prd_work_orders", params.id, { status: "completed", completedAt: nowIso() }) }),
  },
  {
    method: "GET",
    pattern: "/projects/costs",
    handler: async () => {
      const ctx = requireCtx();
      const projects = localStore.list("projects", (p) => p.workspaceId === ctx.workspaceId);
      const txs = localStore.list("finance_transactions", (t) => t.workspaceId === ctx.workspaceId && t.state === "posted");
      return {
        items: projects.map((p) => {
          const spent = txs
            .filter((t) => t.projectId === p.id && t.type === "expense")
            .reduce((s, t) => s + toCents(String(t.amount ?? 0)), 0n);
          return { ...p, actualCost: centsToStr(spent) };
        }),
      };
    },
  },
];
