import { localStore } from "../local-db/store";
import { toCents } from "../money";
import { getCoaBySubtype, postJournal } from "./accounting";
import { audit, centsToStr, HttpError, newId, nextNumber, nowIso, requireCtx, todayIn } from "./context";
import type { EngineRoute } from "./routes-core";

export const v6Routes: EngineRoute[] = [
  // Personal Finance
  {
    method: "GET",
    pattern: "/v6/personal/accounts",
    handler: async () => {
      const ctx = requireCtx();
      return { items: localStore.list("personal_accounts", (a) => a.workspaceId === ctx.workspaceId) };
    },
  },
  {
    method: "POST",
    pattern: "/v6/personal/accounts",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("personal_accounts", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        name: String(body?.name ?? "Akun Pribadi"),
        kind: body?.kind ?? "cash",
        balance: String(body?.balance ?? "0"),
        currency: body?.currency ?? ctx.currency,
        isActive: true,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/personal/transactions",
    handler: async () => {
      const ctx = requireCtx();
      const accMap = new Map(localStore.list("personal_accounts", (a) => a.workspaceId === ctx.workspaceId).map((a) => [a.id, a.name]));
      const items = localStore
        .list("personal_transactions", (t) => t.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.txDate).localeCompare(String(a.txDate)))
        .map((t) => ({ ...t, accountName: accMap.get(t.accountId) ?? "Pribadi" }));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/v6/personal/transactions",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const amt = String(body?.amount ?? "0");
      const amtCents = toCents(amt);
      if (amtCents <= 0n) throw new HttpError(422, "Nominal harus > 0.");
      const acc = localStore.get("personal_accounts", String(body?.accountId ?? ""));
      if (!acc || acc.workspaceId !== ctx.workspaceId) throw new HttpError(422, "Akun pribadi tidak ditemukan.");
      const type = body?.type === "income" ? "income" : body?.type === "transfer" ? "transfer" : "expense";
      const curBal = toCents(String(acc.balance ?? 0));
      if (type === "income") {
        await localStore.update("personal_accounts", acc.id, { balance: centsToStr(curBal + amtCents) });
      } else if (type === "expense") {
        await localStore.update("personal_accounts", acc.id, { balance: centsToStr(curBal - amtCents) });
      } else if (type === "transfer" && body?.toAccountId) {
        const toAcc = localStore.get("personal_accounts", String(body.toAccountId));
        if (toAcc) {
          await localStore.update("personal_accounts", acc.id, { balance: centsToStr(curBal - amtCents) });
          await localStore.update("personal_accounts", toAcc.id, { balance: centsToStr(toCents(String(toAcc.balance ?? 0)) + amtCents) });
        }
      }
      const item = await localStore.upsert("personal_transactions", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        accountId: acc.id,
        toAccountId: body?.toAccountId ?? null,
        type,
        category: body?.category ?? "Umum",
        amount: amt,
        txDate: body?.txDate ?? body?.date ?? todayIn(ctx.timezone),
        note: body?.note ?? "",
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/personal/goals",
    handler: async () => ({ items: localStore.list("personal_goals", (g) => g.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/personal/goals",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("personal_goals", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        name: String(body?.name ?? "Target"),
        targetAmount: String(body?.targetAmount ?? "0"),
        currentAmount: String(body?.currentAmount ?? "0"),
        targetDate: body?.targetDate ?? null,
        status: "active",
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/personal/summary",
    handler: async () => {
      const ctx = requireCtx();
      const accounts = localStore.list("personal_accounts", (a) => a.workspaceId === ctx.workspaceId);
      const txs = localStore.list("personal_transactions", (t) => t.workspaceId === ctx.workspaceId);
      let balance = 0n;
      let income = 0n;
      let expense = 0n;
      for (const a of accounts) balance += toCents(String(a.balance ?? 0));
      for (const t of txs) {
        if (t.type === "income") income += toCents(String(t.amount ?? 0));
        else if (t.type === "expense") expense += toCents(String(t.amount ?? 0));
      }
      return {
        balance: centsToStr(balance),
        income: centsToStr(income),
        expense: centsToStr(expense),
        net: centsToStr(income - expense),
        accountsCount: accounts.length,
        txCount: txs.length,
      };
    },
  },

  // Owner Bridge
  {
    method: "GET",
    pattern: "/v6/bridge/mappings",
    handler: async () => ({ items: localStore.list("bridge_mappings", (m) => m.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/bridge/mappings",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("bridge_mappings", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        name: String(body?.name ?? "Prive / Setoran Pemilik"),
        kind: body?.kind ?? "drawings",
        bizAccountId: body?.bizAccountId ?? null,
        personalAccountId: body?.personalAccountId ?? null,
        isActive: true,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/bridge/postings",
    handler: async () => ({
      items: localStore
        .list("bridge_postings", (p) => p.workspaceId === requireCtx().workspaceId)
        .sort((a, b) => String(b.postedDate).localeCompare(String(a.postedDate))),
    }),
  },
  {
    method: "POST",
    pattern: "/v6/bridge/postings",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const amount = String(body?.amount ?? "0");
      const amtCents = toCents(amount);
      if (amtCents <= 0n) throw new HttpError(422, "Nominal harus > 0.");
      const direction = body?.direction === "personal_to_biz" ? "personal_to_biz" : "biz_to_personal";
      const postedDate = body?.postedDate ?? todayIn(ctx.timezone);
      const bizAcc = (body?.bizAccountId && localStore.get("cash_accounts", String(body.bizAccountId)))
        || localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];
      const pAcc = (body?.personalAccountId && localStore.get("personal_accounts", String(body.personalAccountId)))
        || localStore.list("personal_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];

      if (bizAcc) {
        const eqDraw = await getCoaBySubtype(ctx, "drawings", "3200");
        await postJournal(ctx, {
          date: postedDate,
          memo: `Bridge ${direction === "biz_to_personal" ? "Prive" : "Setoran Modal"}: ${body?.note ?? ""}`,
          source: "bridge",
          sourceId: newId(),
          lines: direction === "biz_to_personal"
            ? [{ accountId: eqDraw.id, debit: amount }, { accountId: bizAcc.coaAccountId, credit: amount }]
            : [{ accountId: bizAcc.coaAccountId, debit: amount }, { accountId: eqDraw.id, credit: amount }],
        });
      }
      if (pAcc) {
        const bal = toCents(String(pAcc.balance ?? 0));
        await localStore.update("personal_accounts", pAcc.id, {
          balance: centsToStr(direction === "biz_to_personal" ? bal + amtCents : bal - amtCents),
        });
        await localStore.upsert("personal_transactions", {
          id: newId(),
          workspaceId: ctx.workspaceId,
          accountId: pAcc.id,
          type: direction === "biz_to_personal" ? "income" : "expense",
          category: "Owner Bridge",
          amount,
          txDate: postedDate,
          note: body?.note ?? "Transfer Bridge Bisnis",
        });
      }
      const item = await localStore.upsert("bridge_postings", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        mappingId: body?.mappingId ?? null,
        direction,
        amount,
        postedDate,
        note: body?.note ?? "",
      });
      return { item };
    },
  },

  // Marketplace
  {
    method: "GET",
    pattern: "/v6/marketplace/channels",
    handler: async () => ({ items: localStore.list("marketplace_channels", (c) => c.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/marketplace/channels",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("marketplace_channels", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        platform: String(body?.platform ?? "Shopee"),
        shopName: String(body?.shopName ?? "Toko Online"),
        shopId: body?.shopId ?? "",
        status: "active",
        feePercent: String(body?.feePercent ?? "0"),
        lastSyncAt: nowIso(),
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/marketplace/sku-mappings",
    handler: async () => ({ items: localStore.list("marketplace_listings", (l) => l.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/marketplace/sku-mappings",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("marketplace_listings", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        channelId: body?.channelId ?? null,
        externalSku: String(body?.externalSku ?? ""),
        productId: body?.productId ?? null,
        title: String(body?.title ?? body?.externalSku ?? "SKU"),
        price: String(body?.price ?? "0"),
        stock: Number(body?.stock ?? 0),
        status: "mapped",
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/marketplace/orders",
    handler: async () => ({
      items: localStore
        .list("marketplace_orders", (o) => o.workspaceId === requireCtx().workspaceId)
        .sort((a, b) => String(b.orderDate).localeCompare(String(a.orderDate))),
    }),
  },
  {
    method: "POST",
    pattern: "/v6/marketplace/orders",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const gross = toCents(String(body?.grossAmount ?? "0"));
      const fee = toCents(String(body?.feeAmount ?? "0"));
      const item = await localStore.upsert("marketplace_orders", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        channelId: body?.channelId ?? null,
        externalOrderId: String(body?.externalOrderId ?? await nextNumber(ctx.workspaceId, "mp", "MP")),
        orderDate: body?.orderDate ?? todayIn(ctx.timezone),
        buyerName: String(body?.buyerName ?? "Pembeli"),
        grossAmount: centsToStr(gross),
        feeAmount: centsToStr(fee),
        netAmount: centsToStr(gross - fee),
        status: body?.status ?? "completed",
        settled: Boolean(body?.settled),
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/marketplace/settlements",
    handler: async () => ({ items: localStore.list("marketplace_settlements", (s) => s.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/marketplace/settlements",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const gross = String(body?.grossTotal ?? "0");
      const fee = String(body?.feeTotal ?? "0");
      const net = centsToStr(toCents(gross) - toCents(fee));
      const cashAcc = (body?.accountId && localStore.get("cash_accounts", String(body.accountId)))
        || localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];
      let jid: string | null = null;
      if (cashAcc && toCents(net) > 0n) {
        const salesCoa = await getCoaBySubtype(ctx, "sales", "4100");
        const feeCoa = await getCoaBySubtype(ctx, "marketplace_fee", "6400");
        const lines: any[] = [
          { accountId: cashAcc.coaAccountId, debit: net },
          { accountId: salesCoa.id, credit: gross },
        ];
        if (toCents(fee) > 0n) lines.push({ accountId: feeCoa.id, debit: fee });
        jid = await postJournal(ctx, {
          date: body?.settledAt ?? todayIn(ctx.timezone),
          memo: `Pencairan Marketplace ${body?.reference ?? ""}`,
          source: "marketplace_settlement",
          sourceId: newId(),
          lines,
        });
      }
      const item = await localStore.upsert("marketplace_settlements", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        channelId: body?.channelId ?? null,
        reference: body?.reference ?? await nextNumber(ctx.workspaceId, "stl", "STL"),
        settledAt: body?.settledAt ?? todayIn(ctx.timezone),
        grossTotal: gross,
        feeTotal: fee,
        netTotal: net,
        accountId: cashAcc?.id ?? null,
        journalId: jid,
      });
      return { item };
    },
  },

  // Storefront
  {
    method: "GET",
    pattern: "/v6/storefront",
    handler: async () => {
      const ctx = requireCtx();
      const item = localStore.list("storefronts", (s) => s.workspaceId === ctx.workspaceId)[0] ?? null;
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/v6/storefront",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const existing = localStore.list("storefronts", (s) => s.workspaceId === ctx.workspaceId)[0];
      const slug = String(body?.slug ?? "toko-saya").toLowerCase().replace(/[^a-z0-9-]/g, "-");
      const item = existing
        ? await localStore.update("storefronts", existing.id, { ...body, slug })
        : await localStore.upsert("storefronts", {
            id: newId(),
            workspaceId: ctx.workspaceId,
            businessId: ctx.businessId,
            slug,
            title: String(body?.title ?? "Etalase"),
            tagline: body?.tagline ?? "",
            about: body?.about ?? "",
            contactPhone: body?.contactPhone ?? "",
            published: Boolean(body?.published ?? true),
          });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/public/storefront/:slug",
    handler: async ({ params }) => {
      const sf = localStore.list("storefronts", (s) => s.slug === params.slug && s.published)[0];
      if (!sf) throw new HttpError(404, "Etalase tidak ditemukan atau belum diterbitkan.");
      const biz = localStore.get("businesses", sf.businessId);
      const prods = localStore.list("products", (p) => p.workspaceId === sf.workspaceId && p.isActive !== false);
      return {
        item: { ...sf, businessName: biz?.name ?? "Bisnis", currency: biz?.currency ?? "IDR" },
        products: prods,
      };
    },
  },

  // RFQ, Vouchers, Documents, Learning, Tour, Rules, Preferences
  {
    method: "GET",
    pattern: "/v6/rfq",
    handler: async () => ({ items: localStore.list("rfq_requests", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/rfq",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("rfq_requests", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number: await nextNumber(ctx.workspaceId, "rfq", "RFQ"),
        status: "open",
        ...body,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/vouchers",
    handler: async () => ({ items: localStore.list("vouchers", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/v6/vouchers",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("vouchers", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        usedCount: 0,
        isActive: true,
        ...body,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/documents",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const kind = query.get("kind");
      return {
        items: localStore.list("documents", (d) => d.workspaceId === ctx.workspaceId && (!kind || d.kind === kind)),
      };
    },
  },
  {
    method: "POST",
    pattern: "/v6/documents",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("documents", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number: await nextNumber(ctx.workspaceId, String(body?.kind ?? "doc"), "DOC"),
        status: "issued",
        issuedAt: todayIn(ctx.timezone),
        ...body,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/v6/documents/:id/void",
    handler: async ({ params }) => ({ item: await localStore.update("documents", params.id, { status: "void" }) }),
  },
  {
    method: "GET",
    pattern: "/v6/documents/templates",
    handler: async () => ({ items: localStore.list("document_templates", (t) => t.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "PATCH",
    pattern: "/v6/documents/templates/:kind",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const existing = localStore.list("document_templates", (t) => t.workspaceId === ctx.workspaceId && t.kind === params.kind)[0];
      const item = existing
        ? await localStore.update("document_templates", existing.id, body ?? {})
        : await localStore.upsert("document_templates", {
            id: newId(),
            workspaceId: ctx.workspaceId,
            businessId: ctx.businessId,
            kind: params.kind,
            ...(body ?? {}),
          });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/learning",
    handler: async () => {
      const ctx = requireCtx();
      return { items: localStore.list("learning_progress", (l) => l.workspaceId === ctx.workspaceId) };
    },
  },
  {
    method: "POST",
    pattern: "/v6/learning/:key",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const existing = localStore.list("learning_progress", (l) => l.workspaceId === ctx.workspaceId && l.lessonKey === params.key)[0];
      const item = existing
        ? await localStore.update("learning_progress", existing.id, { completed: Boolean(body?.completed ?? true), completedAt: nowIso() })
        : await localStore.upsert("learning_progress", {
            id: newId(),
            workspaceId: ctx.workspaceId,
            lessonKey: params.key,
            completed: Boolean(body?.completed ?? true),
            completedAt: nowIso(),
          });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/v6/tour",
    handler: async () => ({ items: localStore.getConfig<any[]>("tourProgress", []) }),
  },
  {
    method: "POST",
    pattern: "/v6/tour",
    handler: async ({ body }) => {
      const list = localStore.getConfig<any[]>("tourProgress", []);
      const filtered = list.filter((x) => x.tourKey !== body?.tourKey);
      filtered.push({
        tourKey: body?.tourKey ?? "main",
        lastStep: Number(body?.lastStep ?? 0),
        status: String(body?.status ?? "completed"),
        updatedAt: nowIso(),
      });
      await localStore.setConfig("tourProgress", filtered);
      return { ok: true, items: filtered };
    },
  },
  {
    method: "GET",
    pattern: "/v6/settings/rules",
    handler: async () => ({ rules: localStore.getConfig("businessRules", {}) }),
  },
  {
    method: "PATCH",
    pattern: "/v6/settings/rules",
    handler: async ({ body }) => {
      const prev = localStore.getConfig<Record<string, any>>("businessRules", {});
      const next = { ...prev, ...(body ?? {}) };
      await localStore.setConfig("businessRules", next);
      return { rules: next };
    },
  },
  {
    method: "GET",
    pattern: "/v6/preferences",
    handler: async () => ({ prefs: localStore.getConfig("v6Prefs", {}) }),
  },
  {
    method: "PATCH",
    pattern: "/v6/preferences",
    handler: async ({ body }) => {
      const prev = localStore.getConfig<Record<string, any>>("v6Prefs", {});
      const next = { ...prev, ...(body ?? {}) };
      await localStore.setConfig("v6Prefs", next);
      return { prefs: next };
    },
  },
  {
    method: "GET",
    pattern: "/v6/suppliers",
    handler: async () => ({ items: localStore.list("suppliers", (s) => s.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "PATCH",
    pattern: "/v6/suppliers/:id",
    handler: async ({ params, body }) => ({ item: await localStore.update("suppliers", params.id, body ?? {}) }),
  },
  // Imports
  {
    method: "POST",
    pattern: "/v6/imports/preview",
    handler: async ({ body }) => ({ rows: Array.isArray(body?.rows) ? body.rows.slice(0, 50) : [], ok: true }),
  },
  {
    method: "GET",
    pattern: "/v6/imports/recording/catalog",
    handler: async () => ({
      targets: [
        { key: "products", label: "Produk & Stok" },
        { key: "clients", label: "Klien / Pelanggan" },
        { key: "suppliers", label: "Pemasok" },
        { key: "finance_transactions", label: "Transaksi Keuangan" },
      ],
    }),
  },
  {
    method: "GET",
    pattern: "/v6/imports/recording/profiles",
    handler: async () => ({ items: localStore.getConfig("importProfiles", []) }),
  },
  {
    method: "POST",
    pattern: "/v6/imports/recording/inspect",
    handler: async ({ body }) => ({ headers: body?.headers ?? [], sample: body?.rows?.slice(0, 5) ?? [] }),
  },
  {
    method: "POST",
    pattern: "/v6/imports/recording/preview",
    handler: async ({ body }) => ({ validCount: (body?.rows ?? []).length, errorCount: 0, preview: (body?.rows ?? []).slice(0, 20) }),
  },
  {
    method: "POST",
    pattern: "/v6/imports/recording/commit",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const target = String(body?.target ?? "products");
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      let inserted = 0;
      for (const r of rows) {
        await localStore.upsert(target, { id: newId(), workspaceId: ctx.workspaceId, businessId: ctx.businessId, ...r });
        inserted++;
      }
      return { ok: true, inserted };
    },
  },
  {
    method: "GET",
    pattern: "/v6/imports/recording/jobs",
    handler: async () => ({ items: [] }),
  },
  {
    method: "GET",
    pattern: "/v6/imports/recording/jobs/:id",
    handler: async ({ params }) => ({ item: { id: params.id, state: "completed" } }),
  },
  {
    method: "POST",
    pattern: "/v6/imports/recording/jobs/:id/advance",
    handler: async ({ params }) => ({ item: { id: params.id, state: "completed" } }),
  },
  {
    method: "POST",
    pattern: "/v6/imports/recording/jobs/:id/cancel",
    handler: async ({ params }) => ({ item: { id: params.id, state: "cancelled" } }),
  },
  {
    method: "POST",
    pattern: "/p2/imports/:id/rollback",
    handler: async () => ({ ok: true }),
  },
  {
    method: "GET",
    pattern: "/p2/imports",
    handler: async () => ({ items: [] }),
  },
  {
    method: "POST",
    pattern: "/p2/imports/commit",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const target = String(body?.target ?? "products");
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      let count = 0;
      for (const r of rows) {
        await localStore.upsert(target, { id: newId(), workspaceId: ctx.workspaceId, businessId: ctx.businessId, ...r });
        count++;
      }
      return { ok: true, count };
    },
  },
];
