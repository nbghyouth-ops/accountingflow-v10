import { localStore } from "../local-db/store";
import { toCents } from "../money";
import { getCoaBySubtype, postJournal, reverseJournal } from "./accounting";
import { audit, centsToStr, HttpError, newId, nextNumber, nowIso, requireCtx, todayIn } from "./context";
import type { EngineRoute } from "./routes-core";

export const salesRoutes: EngineRoute[] = [
  {
    method: "GET",
    pattern: "/sales/invoices",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const status = query.get("status");
      const items = localStore
        .list("invoices", (i) => {
          if (i.workspaceId !== ctx.workspaceId) return false;
          if (status && i.status !== status) return false;
          return true;
        })
        .sort((a, b) => String(b.issuedAt).localeCompare(String(a.issuedAt)) || String(b.createdAt).localeCompare(String(a.createdAt)));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/sales/record",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const linesInput = Array.isArray(body?.lines) ? body.lines : [];
      if (linesInput.length === 0) throw new HttpError(422, "Minimal 1 item penjualan wajib diisi.");

      const warehouse = localStore.list("warehouses", (w) => w.workspaceId === ctx.workspaceId)[0];
      const issuedAt = body?.issuedAt || body?.date || todayIn(ctx.timezone);
      let subtotalCents = 0n;
      let cogsCents = 0n;
      const resolvedLines: any[] = [];

      for (const l of linesInput) {
        const qty = Number(l.qty ?? 1);
        if (!(qty > 0)) throw new HttpError(422, "Jumlah item harus > 0.");
        const prod = l.productId ? localStore.get("products", String(l.productId)) : null;
        const unitPrice = String(l.price ?? prod?.price ?? "0");
        const lineTotal = (toCents(unitPrice) * BigInt(Math.round(qty * 1000))) / 1000n;
        subtotalCents += lineTotal;

        const unitCost = String(prod?.cost ?? "0");
        const lineCogs = (toCents(unitCost) * BigInt(Math.round(qty * 1000))) / 1000n;
        cogsCents += lineCogs;

        if (prod && prod.trackStock !== false) {
          const nextStock = Number(prod.stock ?? 0) - qty;
          await localStore.update("products", prod.id, { stock: nextStock });
          await localStore.upsert("stock_movements", {
            id: newId(),
            workspaceId: ctx.workspaceId,
            businessId: ctx.businessId,
            productId: prod.id,
            warehouseId: warehouse?.id ?? null,
            kind: "sale",
            qtyDelta: -qty,
            unitCost,
            reference: "Penjualan",
            notes: l.name ?? prod.name,
            movedAt: nowIso(),
          });
        }
        resolvedLines.push({
          id: newId(),
          productId: prod?.id ?? null,
          name: l.name ?? prod?.name ?? "Item",
          qty,
          price: unitPrice,
          total: centsToStr(lineTotal),
        });
      }

      const discountCents = toCents(String(body?.discount ?? "0"));
      const taxCents = toCents(String(body?.tax ?? "0"));
      const totalCentsVal = subtotalCents - discountCents + taxCents;
      if (totalCentsVal < 0n) throw new HttpError(422, "Total faktur tidak boleh negatif.");

      const paidNowCents = body?.paidAmount ? toCents(String(body.paidAmount)) : (body?.markPaid ? totalCentsVal : 0n);
      const client = body?.clientId ? localStore.get("clients", String(body.clientId)) : null;
      const number = await nextNumber(ctx.workspaceId, "invoice", "INV");
      const invoiceId = newId();
      const status = paidNowCents >= totalCentsVal ? "paid" : paidNowCents > 0n ? "partial" : "unpaid";

      // Journal: Debit AR (1200), Credit Sales (4100) + Tax (2200)
      const arCoa = await getCoaBySubtype(ctx, "receivable", "1200");
      const salesCoa = await getCoaBySubtype(ctx, "sales", "4100");
      const journalLines: Array<{ accountId: string; debit?: string; credit?: string }> = [
        { accountId: arCoa.id, debit: centsToStr(totalCentsVal) },
        { accountId: salesCoa.id, credit: centsToStr(subtotalCents - discountCents > 0n ? subtotalCents - discountCents : 0n) },
      ];
      if (taxCents > 0n) {
        const taxCoa = await getCoaBySubtype(ctx, "tax", "2200");
        journalLines.push({ accountId: taxCoa.id, credit: centsToStr(taxCents) });
      }
      if (cogsCents > 0n) {
        const cogsCoa = await getCoaBySubtype(ctx, "cogs", "5100");
        const invCoa = await getCoaBySubtype(ctx, "inventory", "1300");
        journalLines.push({ accountId: cogsCoa.id, debit: centsToStr(cogsCents) });
        journalLines.push({ accountId: invCoa.id, credit: centsToStr(cogsCents) });
      }

      const journalId = totalCentsVal > 0n
        ? await postJournal(ctx, {
            date: issuedAt,
            memo: `Penjualan ${number}${client ? " — " + client.name : ""}`,
            source: "sale",
            sourceId: invoiceId,
            lines: journalLines,
          })
        : null;

      const invoice = await localStore.upsert("invoices", {
        id: invoiceId,
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number,
        clientId: client?.id ?? null,
        clientName: body?.clientName ?? client?.name ?? "Pelanggan Umum",
        issuedAt,
        dueAt: body?.dueAt ?? issuedAt,
        subtotal: centsToStr(subtotalCents),
        discount: centsToStr(discountCents),
        tax: centsToStr(taxCents),
        total: centsToStr(totalCentsVal),
        paid: centsToStr(paidNowCents),
        status,
        channel: body?.channel ?? "pos",
        notes: body?.notes ?? null,
        voucherCode: body?.voucherCode ?? null,
        journalId,
        linesJson: resolvedLines,
      });

      if (paidNowCents > 0n) {
        const cashAcc = (body?.accountId && localStore.get("cash_accounts", String(body.accountId)))
          || localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];
        if (cashAcc) {
          const payNum = await nextNumber(ctx.workspaceId, "payment", "PAY");
          const payId = newId();
          const payJournal = await postJournal(ctx, {
            date: issuedAt,
            memo: `Pembayaran ${number} (${payNum})`,
            source: "payment",
            sourceId: payId,
            lines: [
              { accountId: cashAcc.coaAccountId, debit: centsToStr(paidNowCents) },
              { accountId: arCoa.id, credit: centsToStr(paidNowCents) },
            ],
          });
          await localStore.upsert("payments", {
            id: payId,
            workspaceId: ctx.workspaceId,
            businessId: ctx.businessId,
            number: payNum,
            invoiceId,
            clientId: client?.id ?? null,
            accountId: cashAcc.id,
            amount: centsToStr(paidNowCents),
            paidAt: nowIso(),
            method: body?.method ?? "cash",
            reference: body?.reference ?? null,
            notes: body?.notes ?? null,
            reversed: false,
            journalId: payJournal,
          });
        }
      }

      await audit(ctx, "sale.recorded", "invoice", invoiceId, { number, total: invoice.total });
      return { item: invoice };
    },
  },
  {
    method: "POST",
    pattern: "/sales/invoices/:id/record-payment",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const inv = localStore.get("invoices", params.id);
      if (!inv || inv.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Faktur tidak ditemukan.");
      const amt = String(body?.amount ?? "").trim();
      const amtCents = toCents(amt);
      if (amtCents <= 0n) throw new HttpError(422, "Nominal pembayaran harus > 0.");
      const remaining = toCents(String(inv.total)) - toCents(String(inv.paid ?? 0));
      if (amtCents > remaining) throw new HttpError(422, "Nominal melebihi sisa tagihan.");

      const cashAcc = (body?.accountId && localStore.get("cash_accounts", String(body.accountId)))
        || localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];
      if (!cashAcc) throw new HttpError(422, "Akun kas/bank belum tersedia.");

      const arCoa = await getCoaBySubtype(ctx, "receivable", "1200");
      const payDate = body?.date || todayIn(ctx.timezone);
      const payNum = await nextNumber(ctx.workspaceId, "payment", "PAY");
      const payId = newId();
      const payJournal = await postJournal(ctx, {
        date: payDate,
        memo: `Pembayaran ${inv.number} (${payNum})`,
        source: "payment",
        sourceId: payId,
        lines: [
          { accountId: cashAcc.coaAccountId, debit: amt },
          { accountId: arCoa.id, credit: amt },
        ],
      });

      const payment = await localStore.upsert("payments", {
        id: payId,
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number: payNum,
        invoiceId: inv.id,
        clientId: inv.clientId,
        accountId: cashAcc.id,
        amount: amt,
        paidAt: nowIso(),
        method: body?.method ?? "transfer",
        reference: body?.reference ?? null,
        notes: body?.notes ?? null,
        reversed: false,
        journalId: payJournal,
      });

      const newPaid = toCents(String(inv.paid ?? 0)) + amtCents;
      const newStatus = newPaid >= toCents(String(inv.total)) ? "paid" : "partial";
      const updatedInv = await localStore.update("invoices", inv.id, {
        paid: centsToStr(newPaid),
        status: newStatus,
      });
      await audit(ctx, "invoice.payment", "invoice", inv.id, { amount: amt });
      return { item: updatedInv, payment };
    },
  },
  {
    method: "POST",
    pattern: "/sales/invoices/:id/reverse",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const inv = localStore.get("invoices", params.id);
      if (!inv || inv.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Faktur tidak ditemukan.");
      if (inv.status === "void") throw new HttpError(409, "Faktur sudah dibatalkan.");
      if (inv.journalId) await reverseJournal(ctx, inv.journalId, todayIn(ctx.timezone), "Batal faktur");
      const updated = await localStore.update("invoices", inv.id, { status: "void" });
      await audit(ctx, "invoice.reverse", "invoice", inv.id, { reason: body?.reason });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/cash/sessions",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("cash_sessions", (s) => s.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/cash/open",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const openExisting = localStore.list("cash_sessions", (s) => s.workspaceId === ctx.workspaceId && s.status === "open")[0];
      if (openExisting) throw new HttpError(409, "Masih ada sesi kasir yang terbuka.");
      const item = await localStore.upsert("cash_sessions", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        accountId: body?.accountId ?? null,
        operator: ctx.operator,
        openingCash: String(body?.openingCash ?? "0"),
        closingCash: null,
        expectedCash: String(body?.openingCash ?? "0"),
        variance: "0",
        status: "open",
        openedAt: nowIso(),
        closedAt: null,
        notes: body?.notes ?? null,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/cash/:id/close",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const ses = localStore.get("cash_sessions", params.id);
      if (!ses || ses.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Sesi tidak ditemukan.");
      const closing = String(body?.closingCash ?? ses.openingCash ?? "0");
      const variance = centsToStr(toCents(closing) - toCents(String(ses.expectedCash ?? ses.openingCash ?? "0")));
      const updated = await localStore.update("cash_sessions", ses.id, {
        closingCash: closing,
        variance,
        status: "closed",
        closedAt: nowIso(),
        notes: body?.notes ?? ses.notes,
      });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/inventory/stock",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore.list("products", (p) => p.workspaceId === ctx.workspaceId);
      return { items };
    },
  },
  {
    method: "GET",
    pattern: "/inventory/movements",
    handler: async () => {
      const ctx = requireCtx();
      const prodMap = new Map(localStore.list("products", (p) => p.workspaceId === ctx.workspaceId).map((p) => [p.id, p.name]));
      const items = localStore
        .list("stock_movements", (m) => m.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.movedAt).localeCompare(String(a.movedAt)))
        .map((m) => ({ ...m, productName: prodMap.get(m.productId) ?? "Produk" }));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/inventory/adjust",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const prod = localStore.get("products", String(body?.productId ?? ""));
      if (!prod || prod.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Produk tidak ditemukan.");
      const delta = Number(body?.qtyDelta ?? 0);
      if (!Number.isFinite(delta) || delta === 0) throw new HttpError(422, "Perubahan stok tidak boleh 0.");
      const nextStock = Number(prod.stock ?? 0) + delta;
      await localStore.update("products", prod.id, { stock: nextStock });
      const mv = await localStore.upsert("stock_movements", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        productId: prod.id,
        warehouseId: body?.warehouseId ?? null,
        kind: "adjustment",
        qtyDelta: delta,
        unitCost: String(prod.cost ?? "0"),
        reference: body?.reference ?? "Penyesuaian",
        notes: body?.notes ?? "",
        movedAt: nowIso(),
      });
      await audit(ctx, "stock.adjust", "product", prod.id, { delta, nextStock });
      return { item: mv, stock: nextStock };
    },
  },
  {
    method: "GET",
    pattern: "/purchasing/orders",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("purchase_orders", (o) => o.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.orderDate).localeCompare(String(a.orderDate)));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/purchasing/orders",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const supplier = body?.supplierId ? localStore.get("suppliers", String(body.supplierId)) : null;
      const lines = Array.isArray(body?.lines) ? body.lines : [];
      let totalCents = 0n;
      for (const l of lines) {
        totalCents += (toCents(String(l.cost ?? l.price ?? 0)) * BigInt(Math.round(Number(l.qty ?? 1) * 1000))) / 1000n;
      }
      if (totalCents === 0n && body?.total) totalCents = toCents(String(body.total));
      const number = await nextNumber(ctx.workspaceId, "po", "PO");
      const item = await localStore.upsert("purchase_orders", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number,
        supplierId: supplier?.id ?? null,
        supplierName: body?.supplierName ?? supplier?.name ?? "Pemasok",
        orderDate: body?.orderDate ?? todayIn(ctx.timezone),
        expectedDate: body?.expectedDate ?? null,
        total: centsToStr(totalCents),
        status: "ordered",
        notes: body?.notes ?? "",
        linesJson: lines,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/purchasing/orders/:id/receive",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const po = localStore.get("purchase_orders", params.id);
      if (!po || po.workspaceId !== ctx.workspaceId) throw new HttpError(404, "PO tidak ditemukan.");
      if (po.status === "received") throw new HttpError(409, "PO sudah diterima.");
      const lines = Array.isArray(po.linesJson) ? po.linesJson : [];
      for (const l of lines) {
        if (!l.productId) continue;
        const prod = localStore.get("products", String(l.productId));
        if (prod) {
          const qty = Number(l.qty ?? 0);
          await localStore.update("products", prod.id, { stock: Number(prod.stock ?? 0) + qty });
          await localStore.upsert("stock_movements", {
            id: newId(),
            workspaceId: ctx.workspaceId,
            businessId: ctx.businessId,
            productId: prod.id,
            kind: "purchase",
            qtyDelta: qty,
            unitCost: String(l.cost ?? prod.cost ?? "0"),
            reference: po.number,
            notes: `Penerimaan ${po.number}`,
            movedAt: nowIso(),
          });
        }
      }
      const invCoa = await getCoaBySubtype(ctx, "inventory", "1300");
      const apCoa = await getCoaBySubtype(ctx, "payable", "2100");
      const billNum = await nextNumber(ctx.workspaceId, "bill", "BILL");
      const billId = newId();
      const jid = toCents(String(po.total ?? 0)) > 0n
        ? await postJournal(ctx, {
            date: todayIn(ctx.timezone),
            memo: `Penerimaan ${po.number} (${billNum})`,
            source: "purchase",
            sourceId: billId,
            lines: [
              { accountId: invCoa.id, debit: po.total },
              { accountId: apCoa.id, credit: po.total },
            ],
          })
        : null;
      await localStore.upsert("supplier_bills", {
        id: billId,
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number: billNum,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        poId: po.id,
        billDate: todayIn(ctx.timezone),
        dueDate: todayIn(ctx.timezone),
        total: po.total,
        paid: "0",
        status: "unpaid",
        journalId: jid,
        notes: `Dari ${po.number}`,
      });
      const updated = await localStore.update("purchase_orders", po.id, { status: "received" });
      await audit(ctx, "po.receive", "purchase_order", po.id);
      return { item: updated };
    },
  },
  {
    method: "POST",
    pattern: "/purchasing/orders/:id/cancel",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const po = localStore.get("purchase_orders", params.id);
      if (!po || po.workspaceId !== ctx.workspaceId) throw new HttpError(404, "PO tidak ditemukan.");
      const updated = await localStore.update("purchase_orders", po.id, { status: "cancelled" });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/purchasing/bills",
    handler: async () => {
      const ctx = requireCtx();
      const items = localStore
        .list("supplier_bills", (b) => b.workspaceId === ctx.workspaceId)
        .sort((a, b) => String(b.billDate).localeCompare(String(a.billDate)));
      return { items };
    },
  },
  {
    method: "POST",
    pattern: "/purchasing/bills",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const supplier = body?.supplierId ? localStore.get("suppliers", String(body.supplierId)) : null;
      const total = String(body?.total ?? "0");
      if (toCents(total) <= 0n) throw new HttpError(422, "Nominal tagihan harus > 0.");
      const number = await nextNumber(ctx.workspaceId, "bill", "BILL");
      const billId = newId();
      const expCoa = await getCoaBySubtype(ctx, "operating", "6100");
      const apCoa = await getCoaBySubtype(ctx, "payable", "2100");
      const billDate = body?.billDate ?? todayIn(ctx.timezone);
      const jid = await postJournal(ctx, {
        date: billDate,
        memo: `Tagihan pemasok ${number}`,
        source: "bill",
        sourceId: billId,
        lines: [{ accountId: expCoa.id, debit: total }, { accountId: apCoa.id, credit: total }],
      });
      const item = await localStore.upsert("supplier_bills", {
        id: billId,
        workspaceId: ctx.workspaceId,
        businessId: ctx.businessId,
        number,
        supplierId: supplier?.id ?? null,
        supplierName: body?.supplierName ?? supplier?.name ?? "Pemasok",
        poId: body?.poId ?? null,
        billDate,
        dueDate: body?.dueDate ?? billDate,
        total,
        paid: "0",
        status: "unpaid",
        journalId: jid,
        notes: body?.notes ?? "",
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/purchasing/bills/:id/record-payment",
    handler: async ({ params, body }) => {
      const ctx = requireCtx();
      const bill = localStore.get("supplier_bills", params.id);
      if (!bill || bill.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Tagihan tidak ditemukan.");
      const amt = String(body?.amount ?? "").trim();
      const amtCents = toCents(amt);
      if (amtCents <= 0n) throw new HttpError(422, "Nominal pembayaran harus > 0.");
      const cashAcc = (body?.accountId && localStore.get("cash_accounts", String(body.accountId)))
        || localStore.list("cash_accounts", (a) => a.workspaceId === ctx.workspaceId)[0];
      if (!cashAcc) throw new HttpError(422, "Akun kas/bank belum tersedia.");
      const apCoa = await getCoaBySubtype(ctx, "payable", "2100");
      await postJournal(ctx, {
        date: body?.date ?? todayIn(ctx.timezone),
        memo: `Bayar tagihan ${bill.number}`,
        source: "bill_payment",
        sourceId: bill.id,
        lines: [{ accountId: apCoa.id, debit: amt }, { accountId: cashAcc.coaAccountId, credit: amt }],
      });
      const newPaid = toCents(String(bill.paid ?? 0)) + amtCents;
      const newStatus = newPaid >= toCents(String(bill.total)) ? "paid" : "partial";
      const updated = await localStore.update("supplier_bills", bill.id, {
        paid: centsToStr(newPaid),
        status: newStatus,
      });
      return { item: updated };
    },
  },
  // P2 operational endpoints
  {
    method: "GET",
    pattern: "/p2/credit-notes",
    handler: async () => ({ items: localStore.list("credit_notes", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/credit-notes",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("credit_notes", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        number: await nextNumber(ctx.workspaceId, "cn", "CN"),
        ...body,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/p2/quotations",
    handler: async () => ({ items: localStore.list("quotations", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/quotations",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("quotations", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        number: await nextNumber(ctx.workspaceId, "qt", "QT"),
        status: "draft",
        ...body,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/p2/quotations/:id/convert",
    handler: async ({ params }) => {
      const ctx = requireCtx();
      const q = localStore.get("quotations", params.id);
      if (!q || q.workspaceId !== ctx.workspaceId) throw new HttpError(404, "Penawaran tidak ditemukan.");
      await localStore.update("quotations", q.id, { status: "converted" });
      return { ok: true };
    },
  },
  {
    method: "GET",
    pattern: "/p2/sales-orders",
    handler: async () => ({ items: localStore.list("sales_orders", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/sales-orders",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("sales_orders", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        number: await nextNumber(ctx.workspaceId, "so", "SO"),
        status: "open",
        ...body,
      });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/p2/purchase-requests",
    handler: async () => ({ items: localStore.list("purchase_requests", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/purchase-requests",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("purchase_requests", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        number: await nextNumber(ctx.workspaceId, "pr", "PR"),
        status: "pending",
        ...body,
      });
      return { item };
    },
  },
  {
    method: "POST",
    pattern: "/p2/purchase-requests/:id/approve",
    handler: async ({ params }) => {
      const updated = await localStore.update("purchase_requests", params.id, { status: "approved" });
      return { item: updated };
    },
  },
  {
    method: "GET",
    pattern: "/p2/stock-counts",
    handler: async () => ({ items: localStore.list("stock_counts", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/stock-counts",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("stock_counts", { id: newId(), workspaceId: ctx.workspaceId, ...body });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/p2/stock-transfers",
    handler: async () => ({ items: localStore.list("stock_transfers", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/stock-transfers",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("stock_transfers", { id: newId(), workspaceId: ctx.workspaceId, ...body });
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/p2/supplier-returns",
    handler: async () => ({ items: localStore.list("supplier_returns", (x) => x.workspaceId === requireCtx().workspaceId) }),
  },
  {
    method: "POST",
    pattern: "/p2/supplier-returns",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("supplier_returns", { id: newId(), workspaceId: ctx.workspaceId, ...body });
      return { item };
    },
  },
];
