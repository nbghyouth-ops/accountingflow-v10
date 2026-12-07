import { localStore, type Row } from "../local-db/store";
import { toCents } from "../money";
import { templateByKey } from "../templates";
import { ensureDefaultCoa, getCoaBySubtype, postJournal } from "./accounting";
import {
  audit,
  getActiveBusiness,
  hashPin,
  HttpError,
  newId,
  nowIso,
  requireCtx,
  todayIn,
} from "./context";

export type RouteHandler = (req: {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: any;
}) => Promise<any>;

export interface EngineRoute {
  method: string;
  pattern: string;
  handler: RouteHandler;
}

export const coreRoutes: EngineRoute[] = [
  {
    method: "GET",
    pattern: "/health",
    handler: async () => {
      const gasUrl = localStore.getConfig<string>("gasUrl", "");
      return {
        ok: true,
        checks: {
          database: "IndexedDB (Perangkat Lokal)",
          schema: gasUrl ? "Google Sheets + Apps Script (Terhubung)" : "IndexedDB Siap (Sheets opsional)",
          auth: "Tanpa Login Google / Password (Mandiri)",
          authMode: "device_sheets",
        },
        perf: { p50: 1, p95: 3, p99: 5 },
      };
    },
  },
  {
    method: "GET",
    pattern: "/account/me",
    handler: async () => {
      const biz = getActiveBusiness();
      const operatorName = localStore.getConfig<string>("operatorName", "Pemilik");
      const gasUrl = localStore.getConfig<string>("gasUrl", "");
      const spreadsheetName = localStore.getConfig<string>("spreadsheetName", "");
      return {
        user: {
          id: localStore.getConfig<string>("deviceId", "local-device"),
          name: operatorName,
          email: spreadsheetName ? `Sheets: ${spreadsheetName}` : "Perangkat Lokal",
          image: null,
          mode: gasUrl ? "google_sheets" : "local_device",
        },
        workspace: biz ? { id: biz.workspaceId, name: biz.name } : null,
      };
    },
  },
  {
    method: "PATCH",
    pattern: "/account/preferences",
    handler: async ({ body }) => {
      if (body?.locale) await localStore.setConfig("userLocale", String(body.locale));
      if (body?.greeting) await localStore.setConfig("greeting", body.greeting);
      return { ok: true, locale: localStore.getConfig("userLocale", "id") };
    },
  },
  {
    method: "GET",
    pattern: "/me/preferences",
    handler: async () => ({
      locale: localStore.getConfig<string>("userLocale", "id"),
      mode: localStore.getConfig<string>("uiMode", "simple"),
      greeting: localStore.getConfig("greeting", null),
    }),
  },
  {
    method: "PATCH",
    pattern: "/me/preferences",
    handler: async ({ body }) => {
      if (body?.locale) await localStore.setConfig("userLocale", String(body.locale));
      if (body?.mode) await localStore.setConfig("uiMode", String(body.mode));
      if (body?.greeting !== undefined) await localStore.setConfig("greeting", body.greeting);
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/account/sessions",
    handler: async () => ({
      items: [
        {
          id: localStore.getConfig<string>("deviceId", "local-device"),
          deviceName: localStore.getConfig<string>("deviceName", "Perangkat Ini"),
          current: true,
          lastSeenAt: nowIso(),
        },
      ],
    }),
  },
  {
    method: "POST",
    pattern: "/account/sessions/revoke",
    handler: async () => ({ ok: true }),
  },
  {
    method: "GET",
    pattern: "/device/status",
    handler: async () => {
      const biz = getActiveBusiness();
      const pinHash = localStore.getConfig<string>("pinHash", "");
      return {
        configured: Boolean(biz),
        pinRequired: Boolean(pinHash),
        pinLength: localStore.getConfig<number>("pinLength", 6),
        businessName: biz?.name ?? "",
        deviceName: localStore.getConfig<string>("deviceName", "Perangkat Ini"),
        operatorName: localStore.getConfig<string>("operatorName", "Pemilik"),
      };
    },
  },
  {
    method: "POST",
    pattern: "/device/unlock",
    handler: async ({ body }) => {
      const pinHash = localStore.getConfig<string>("pinHash", "");
      if (!pinHash) return { tab: `tab_${newId()}` };
      const pin = String(body?.pin ?? "");
      if (!/^\d{4,6}$/.test(pin)) throw new HttpError(401, "PIN harus 4–6 angka.", "bad_pin");
      const h = await hashPin(pin);
      if (h !== pinHash) throw new HttpError(401, "PIN salah.", "bad_pin");
      return { tab: `tab_${newId()}` };
    },
  },
  {
    method: "POST",
    pattern: "/device/lock",
    handler: async () => ({ ok: true }),
  },
  {
    method: "POST",
    pattern: "/device/heartbeat",
    handler: async () => ({ ok: true }),
  },
  {
    method: "POST",
    pattern: "/device/change-pin",
    handler: async ({ body }) => {
      const pin = String(body?.pin ?? "");
      const confirm = String(body?.confirm ?? "");
      if (!pin && body?.disable) {
        await localStore.setConfig("pinHash", "");
        await localStore.setConfig("pinEnabled", false);
        return { tab: `tab_${newId()}`, pinEnabled: false };
      }
      if (!/^\d{4,6}$/.test(pin)) throw new HttpError(422, "PIN harus 4–6 angka.", "invalid_pin");
      if (pin !== confirm) throw new HttpError(422, "Konfirmasi PIN tidak sama.", "pin_mismatch");
      await localStore.setConfig("pinHash", await hashPin(pin));
      await localStore.setConfig("pinLength", pin.length);
      await localStore.setConfig("pinEnabled", true);
      return { tab: `tab_${newId()}`, pinEnabled: true };
    },
  },
  {
    method: "GET",
    pattern: "/device/me",
    handler: async () => {
      const ctx = requireCtx();
      return {
        id: ctx.deviceId,
        name: localStore.getConfig<string>("deviceName", "Perangkat Ini"),
        operatorName: ctx.operator,
        role: ctx.role,
        pinEnabled: Boolean(localStore.getConfig<string>("pinHash", "")),
      };
    },
  },
  {
    method: "PATCH",
    pattern: "/device/me",
    handler: async ({ body }) => {
      if (body?.operatorName) await localStore.setConfig("operatorName", String(body.operatorName).trim());
      if (body?.name) await localStore.setConfig("deviceName", String(body.name).trim());
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/devices",
    handler: async () => {
      const ctx = requireCtx();
      return {
        items: [
          {
            id: ctx.deviceId,
            name: localStore.getConfig<string>("deviceName", "Perangkat Ini"),
            operatorName: ctx.operator,
            role: "owner",
            status: "active",
            lastSeenAt: nowIso(),
          },
        ],
      };
    },
  },
  {
    method: "POST",
    pattern: "/devices/pairing",
    handler: async () => ({
      code: Math.random().toString().slice(2, 8),
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      note: "Untuk sinkronisasi antar perangkat, salin URL Web App Google Apps Script Anda di Pengaturan → Google Sheets.",
    }),
  },
  {
    method: "POST",
    pattern: "/device/link",
    handler: async () => ({ ok: true }),
  },
  {
    method: "POST",
    pattern: "/device/pair",
    handler: async () => ({ ok: true }),
  },
  {
    method: "PATCH",
    pattern: "/devices/:id",
    handler: async ({ body }) => {
      if (body?.name) await localStore.setConfig("deviceName", String(body.name));
      return { ok: true };
    },
  },
  {
    method: "POST",
    pattern: "/devices/:id/revoke",
    handler: async () => ({ ok: true }),
  },
  {
    method: "GET",
    pattern: "/auth/emergency/status",
    handler: async () => ({ available: false, reason: "not_needed" }),
  },
  {
    method: "POST",
    pattern: "/auth/device-bootstrap",
    handler: async () => ({ ok: true }),
  },
  {
    method: "GET",
    pattern: "/onboarding/draft",
    handler: async () => {
      const biz = getActiveBusiness();
      const draft = localStore.getConfig<Record<string, any> | null>("onboardingDraft", null);
      const step = localStore.getConfig<number>("onboardingStep", 0);
      const pinSet = Boolean(localStore.getConfig<string>("pinHash", ""));
      return {
        completed: Boolean(biz),
        draft,
        step,
        pinSet: pinSet || localStore.getConfig<boolean>("pinSkipped", false),
      };
    },
  },
  {
    method: "POST",
    pattern: "/onboarding/draft",
    handler: async ({ body }) => {
      if (body?.data) await localStore.setConfig("onboardingDraft", body.data);
      if (typeof body?.step === "number") await localStore.setConfig("onboardingStep", body.step);
      return { ok: true };
    },
  },
  {
    method: "POST",
    pattern: "/onboarding/pin",
    handler: async ({ body }) => {
      if (body?.skip) {
        await localStore.setConfig("pinHash", "");
        await localStore.setConfig("pinEnabled", false);
        await localStore.setConfig("pinSkipped", true);
        return { ok: true, skipped: true };
      }
      const pin = String(body?.pin ?? "");
      const confirm = String(body?.confirm ?? "");
      if (!/^\d{4,6}$/.test(pin)) throw new HttpError(422, "PIN harus 4–6 angka.", "invalid_pin");
      if (pin !== confirm) throw new HttpError(422, "Konfirmasi PIN tidak sama.", "pin_mismatch");
      await localStore.setConfig("pinHash", await hashPin(pin));
      await localStore.setConfig("pinLength", pin.length);
      await localStore.setConfig("pinEnabled", true);
      await localStore.setConfig("pinSkipped", false);
      return { ok: true };
    },
  },
  {
    method: "POST",
    pattern: "/onboarding/complete",
    handler: async ({ body }) => {
      const d = body?.data ?? body ?? {};
      const name = String(d.name ?? "").trim();
      if (name.length < 2) throw new HttpError(422, "Nama bisnis minimal 2 karakter.", "invalid_name");

      const workspaceId = newId();
      const businessId = newId();
      const deviceId = localStore.getConfig<string>("deviceId", "") || newId();
      const currency = String(d.currency || "IDR");
      const timezone = String(d.timezone || "Asia/Jakarta");
      const language = String(d.language || "id");
      const ownerName = String(d.ownerName || "Pemilik").trim();
      const deviceName = String(d.deviceName || "Perangkat Utama").trim();

      await localStore.setConfig("deviceId", deviceId);
      await localStore.setConfig("operatorName", ownerName);
      await localStore.setConfig("deviceName", deviceName);
      await localStore.setConfig("activeWorkspaceId", workspaceId);
      await localStore.setConfig("userLocale", language);
      await localStore.setConfig("uiMode", d.mode === "advanced" ? "advanced" : "simple");

      await localStore.upsert("businesses", {
        id: businessId,
        workspaceId,
        name,
        legalName: d.legalName || null,
        tradeName: d.tradeName || null,
        slogan: d.slogan || null,
        description: d.description || null,
        industry: d.industry || null,
        templateKey: d.templateKey || "retail",
        businessModel: d.businessModel || null,
        scale: d.scale || null,
        country: d.country || "Indonesia",
        province: d.province || null,
        city: d.city || null,
        address: d.address || null,
        timezone,
        language,
        dateFormat: d.dateFormat || "DD/MM/YYYY",
        currency,
        fiscalStartMonth: Number(d.fiscalStartMonth || 1),
        mode: d.mode === "advanced" ? "advanced" : "simple",
        settingsJson: {
          modules: d.modules ?? [],
          taxRate: "0",
          approvalThreshold: "0",
        },
        archived: false,
      });

      const mainBranchId = newId();
      await localStore.upsert("branches", {
        id: mainBranchId,
        workspaceId,
        businessId,
        name: String(d.mainBranchName || "Pusat").trim(),
        address: d.address || null,
        isMain: true,
        isActive: true,
      });

      const extraBranches = Array.isArray(d.extraBranches) ? d.extraBranches : [];
      for (const eb of extraBranches) {
        if (!String(eb).trim()) continue;
        await localStore.upsert("branches", {
          id: newId(),
          workspaceId,
          businessId,
          name: String(eb).trim(),
          address: null,
          isMain: false,
          isActive: true,
        });
      }

      await localStore.upsert("warehouses", {
        id: newId(),
        workspaceId,
        businessId,
        branchId: mainBranchId,
        name: "Gudang Utama",
        isMain: true,
        isActive: true,
      });

      const ctx = {
        workspaceId,
        businessId,
        deviceId,
        role: "owner",
        operator: ownerName,
        currency,
        timezone,
      };
      await ensureDefaultCoa(workspaceId, businessId);
      const openingEq = await getCoaBySubtype(ctx, "opening", "3100");

      // Cash accounts
      const cashList = Array.isArray(d.cashAccounts) && d.cashAccounts.length > 0
        ? d.cashAccounts
        : [{ name: "Kas Utama", kind: "cash", openingBalance: "" }];
      let cashIdx = 1;
      for (const ca of cashList) {
        if (!String(ca?.name ?? "").trim()) continue;
        const code = String(1100 + cashIdx++);
        const coa = await localStore.upsert("coa_accounts", {
          id: newId(),
          workspaceId,
          businessId,
          code,
          name: String(ca.name).trim(),
          type: "asset",
          subtype: ca.kind === "bank" ? "bank" : "cash",
          isActive: true,
        });
        const acc = await localStore.upsert("cash_accounts", {
          id: newId(),
          workspaceId,
          businessId,
          name: String(ca.name).trim(),
          kind: ca.kind === "bank" ? "bank" : "cash",
          coaAccountId: coa.id,
          isActive: true,
        });
        const ob = String(ca.openingBalance ?? "").trim();
        if (ob && toCents(ob) > 0n) {
          await postJournal(ctx, {
            date: todayIn(timezone),
            memo: `Saldo awal ${acc.name}`,
            source: "opening",
            sourceId: acc.id,
            lines: [
              { accountId: coa.id, debit: ob },
              { accountId: openingEq.id, credit: ob },
            ],
          });
        }
      }

      // Categories
      const incCats = Array.isArray(d.incomeCategories) ? d.incomeCategories : ["Pendapatan Penjualan"];
      let incIdx = 1;
      for (const cName of incCats) {
        if (!String(cName).trim()) continue;
        const coa = await localStore.upsert("coa_accounts", {
          id: newId(),
          workspaceId,
          businessId,
          code: String(4100 + incIdx++),
          name: String(cName).trim(),
          type: "revenue",
          subtype: "sales",
          isActive: true,
        });
        await localStore.upsert("finance_categories", {
          id: newId(),
          workspaceId,
          businessId,
          kind: "income",
          name: String(cName).trim(),
          coaAccountId: coa.id,
          isActive: true,
        });
      }

      const expCats = Array.isArray(d.expenseCategories) ? d.expenseCategories : ["Beban Operasional"];
      let expIdx = 1;
      for (const cName of expCats) {
        if (!String(cName).trim()) continue;
        const coa = await localStore.upsert("coa_accounts", {
          id: newId(),
          workspaceId,
          businessId,
          code: String(6100 + expIdx++),
          name: String(cName).trim(),
          type: "expense",
          subtype: "operating",
          isActive: true,
        });
        await localStore.upsert("finance_categories", {
          id: newId(),
          workspaceId,
          businessId,
          kind: "expense",
          name: String(cName).trim(),
          coaAccountId: coa.id,
          isActive: true,
        });
      }

      // Initial personal account
      await localStore.upsert("personal_accounts", {
        id: newId(),
        workspaceId,
        name: "Dompet Pribadi",
        kind: "cash",
        balance: "0",
        currency,
        isActive: true,
      });

      await localStore.setConfig("onboardingDraft", null);
      await localStore.setConfig("onboardingStep", 0);
      await audit(ctx, "workspace.create", "business", businessId, { name });

      return { ok: true, workspaceId, businessId };
    },
  },
  {
    method: "GET",
    pattern: "/business",
    handler: async () => {
      const ctx = requireCtx();
      const business = getActiveBusiness()!;
      const branches = localStore.list("branches", (b) => b.workspaceId === ctx.workspaceId);
      const warehouses = localStore.list("warehouses", (w) => w.workspaceId === ctx.workspaceId);
      const tpl = templateByKey(String(business.templateKey || "retail"));
      const tour = localStore.getConfig<any[]>("tourProgress", []);
      return {
        business: { ...business, settings: business.settingsJson ?? {} },
        branches,
        warehouses,
        template: tpl,
        role: ctx.role,
        currency: ctx.currency,
        userLocale: localStore.getConfig<string | null>("userLocale", null),
        delegated: false,
        tour,
      };
    },
  },
  {
    method: "PATCH",
    pattern: "/business",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const biz = getActiveBusiness()!;
      const patch: Record<string, any> = {};
      for (const k of ["name", "legalName", "tradeName", "slogan", "description", "address", "currency", "timezone", "language", "mode"]) {
        if (body?.[k] !== undefined) patch[k] = body[k];
      }
      if (body?.settings) {
        patch.settingsJson = { ...(biz.settingsJson ?? {}), ...body.settings };
      }
      const updated = await localStore.update("businesses", biz.id, patch);
      await audit(ctx, "update", "business", biz.id);
      return { business: updated };
    },
  },
  {
    method: "GET",
    pattern: "/businesses",
    handler: async () => {
      const ctx = requireCtx();
      const all = localStore.list("businesses");
      const activeCount = all.filter((b) => !b.archived).length;
      return {
        items: all.map((b) => ({
          workspaceId: b.workspaceId,
          businessId: b.id,
          name: b.name,
          role: "owner",
          archived: Boolean(b.archived),
          current: b.workspaceId === ctx.workspaceId,
          linked: true,
          canManage: true,
        })),
        limit: 10,
        activeCount,
        canCreate: activeCount < 10,
      };
    },
  },
  {
    method: "POST",
    pattern: "/businesses",
    handler: async ({ body }) => {
      const name = String(body?.name ?? "").trim();
      if (name.length < 2) throw new HttpError(422, "Nama bisnis minimal 2 karakter.");
      const workspaceId = newId();
      const businessId = newId();
      const currency = String(body?.currency || "IDR");
      const timezone = String(body?.timezone || "Asia/Jakarta");
      const language = String(body?.language || "id");
      const biz = await localStore.upsert("businesses", {
        id: businessId,
        workspaceId,
        name,
        templateKey: body?.templateKey || "retail",
        currency,
        timezone,
        language,
        mode: "simple",
        settingsJson: { taxRate: "0", approvalThreshold: "0" },
        archived: false,
      });
      await localStore.upsert("branches", { id: newId(), workspaceId, businessId, name: "Pusat", isMain: true, isActive: true });
      await localStore.upsert("warehouses", { id: newId(), workspaceId, businessId, name: "Gudang Utama", isMain: true, isActive: true });
      await ensureDefaultCoa(workspaceId, businessId);
      return { item: biz };
    },
  },
  {
    method: "POST",
    pattern: "/businesses/:id/switch",
    handler: async ({ params }) => {
      const target = localStore.list("businesses", (b) => b.workspaceId === params.id || b.id === params.id)[0];
      if (!target) throw new HttpError(404, "Bisnis tidak ditemukan.");
      await localStore.setConfig("activeWorkspaceId", target.workspaceId);
      return { ok: true, workspaceId: target.workspaceId };
    },
  },
  {
    method: "POST",
    pattern: "/businesses/:id/archive",
    handler: async ({ params }) => {
      const target = localStore.list("businesses", (b) => b.workspaceId === params.id || b.id === params.id)[0];
      if (!target) throw new HttpError(404, "Bisnis tidak ditemukan.");
      await localStore.update("businesses", target.id, { archived: true });
      return { ok: true };
    },
  },
  {
    method: "POST",
    pattern: "/businesses/:id/restore",
    handler: async ({ params }) => {
      const target = localStore.list("businesses", (b) => b.workspaceId === params.id || b.id === params.id)[0];
      if (!target) throw new HttpError(404, "Bisnis tidak ditemukan.");
      await localStore.update("businesses", target.id, { archived: false });
      return { ok: true };
    },
  },
  {
    method: "POST",
    pattern: "/branches",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const name = String(body?.name ?? "").trim();
      if (!name) throw new HttpError(422, "Nama cabang wajib diisi.");
      const item = await localStore.upsert("branches", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        name,
        address: body?.address || null,
        isMain: false,
        isActive: true,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/warehouses",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const name = String(body?.name ?? "").trim();
      if (!name) throw new HttpError(422, "Nama gudang wajib diisi.");
      const item = await localStore.upsert("warehouses", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        name,
        isMain: false,
        isActive: true,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/audit",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const limit = Math.min(Number(query.get("limit") ?? 50) || 50, 200);
      const items = localStore
        .list("audit_events", (a) => a.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit);
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/notifications/read",
    handler: async () => ({ ok: true }),
  },
  {
    method: "GET",
    pattern: "/legal",
    handler: async () => ({
      acceptances: localStore.getConfig("legalAcceptances", [
        { doc: "terms", version: "1.0", acceptedAt: nowIso() },
        { doc: "privacy", version: "1.0", acceptedAt: nowIso() },
      ]),
    }),
  },
  {
    method: "GET",
    pattern: "/workspace/members",
    handler: async () => {
      const ctx = requireCtx();
      return {
        items: [
          {
            userId: ctx.deviceId,
            name: ctx.operator,
            email: localStore.getConfig<string>("spreadsheetName", "Perangkat Lokal"),
            role: "owner",
            status: "active",
          },
        ],
      };
    },
  },
  {
    method: "POST",
    pattern: "/workspace/claim",
    handler: async () => ({ ok: true }),
  },
  {
    method: "PATCH",
    pattern: "/workspace/members/:userId",
    handler: async () => ({ ok: true }),
  },
  {
    method: "POST",
    pattern: "/invitations/accept",
    handler: async () => ({ ok: true }),
  },
  {
    method: "POST",
    pattern: "/workspace/invitations",
    handler: async () => {
      throw new HttpError(400, "Mode Google Sheets Mandiri: bagikan salinan Google Spreadsheet Anda secara langsung di Google Drive.", "sheets_share");
    },
  },
  {
    method: "GET",
    pattern: "/search",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const q = (query.get("q") ?? "").trim().toLowerCase();
      if (!q) return { items: [] };
      const results: any[] = [];
      for (const c of localStore.list("clients", (x) => x.workspaceId === ctx.workspaceId)) {
        if (String(c.name ?? "").toLowerCase().includes(q)) {
          results.push({ type: "client", id: c.id, title: c.name, subtitle: c.code, href: `/crm/${c.id}` });
        }
      }
      for (const p of localStore.list("products", (x) => x.workspaceId === ctx.workspaceId)) {
        if (String(p.name ?? "").toLowerCase().includes(q) || String(p.sku ?? "").toLowerCase().includes(q)) {
          results.push({ type: "product", id: p.id, title: p.name, subtitle: p.sku, href: `/products/${p.id}/edit` });
        }
      }
      for (const inv of localStore.list("invoices", (x) => x.workspaceId === ctx.workspaceId)) {
        if (String(inv.number ?? "").toLowerCase().includes(q)) {
          results.push({ type: "invoice", id: inv.id, title: inv.number, subtitle: inv.clientName, href: `/sales` });
        }
      }
      return { items: results.slice(0, 20) };
    },
  },
];
