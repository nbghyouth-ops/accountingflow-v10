import { localStore } from "../local-db/store";
import { computeBalanceSheet, computeProfitLoss } from "./accounting";
import { newId, nowIso, requireCtx, todayIn } from "./context";
import type { EngineRoute } from "./routes-core";

export interface BlobResponse {
  __isBlobResponse: true;
  blob: Blob;
  filename: string;
  rows: number | null;
}

function csvEscape(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildCsvBlob(headers: string[], rows: unknown[][]): Blob {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ];
  return new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
}

async function buildXlsxBlob(sheetName: string, headers: string[], rows: unknown[][]): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);
  ws.addRow(headers);
  ws.getRow(1).font = { bold: true };
  for (const r of rows) ws.addRow(r);
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function buildPdfBlob(title: string, lines: string[]): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(title, 14, 18);
  doc.setFontSize(10);
  let y = 28;
  for (const line of lines) {
    if (y > 280) {
      doc.addPage();
      y = 18;
    }
    doc.text(line, 14, y);
    y += 6;
  }
  return doc.output("blob");
}

export const exportRoutes: EngineRoute[] = [
  {
    method: "POST",
    pattern: "/exports/reports",
    handler: async ({ body }): Promise<BlobResponse> => {
      const ctx = requireCtx();
      const format = String(body?.format ?? "csv").toLowerCase();
      const kind = String(body?.kind ?? body?.reportKind ?? "profit_loss");
      const from = body?.from || todayIn(ctx.timezone).slice(0, 7) + "-01";
      const to = body?.to || todayIn(ctx.timezone);

      let headers: string[] = ["Kode", "Akun", "Nominal"];
      let rows: unknown[][] = [];
      let title = "Laporan Keuangan";

      if (kind === "balance_sheet") {
        title = "Neraca (Balance Sheet)";
        const bs = computeBalanceSheet(ctx.workspaceId, to);
        for (const i of bs.assetItems) rows.push([i.code, i.name, i.amount]);
        for (const i of bs.liabilityItems) rows.push([i.code, i.name, i.amount]);
        for (const i of bs.equityItems) rows.push([i.code, i.name, i.amount]);
      } else {
        title = "Laba Rugi (Profit & Loss)";
        const pl = computeProfitLoss(ctx.workspaceId, from, to);
        for (const i of pl.revenueItems) rows.push([i.code, i.name, i.amount]);
        for (const i of pl.expenseItems) rows.push([i.code, i.name, `-${i.amount}`]);
        rows.push(["", "Laba Bersih", pl.netProfit]);
      }

      const expId = newId();
      await localStore.upsert("export_jobs", {
        id: expId,
        workspaceId: ctx.workspaceId,
        kind,
        format,
        status: "completed",
        rowCount: rows.length,
        createdAt: nowIso(),
      });

      if (format === "xlsx") {
        const blob = await buildXlsxBlob(kind, headers, rows);
        return { __isBlobResponse: true, blob, filename: `${kind}-${to}.xlsx`, rows: rows.length };
      }
      if (format === "pdf") {
        const blob = await buildPdfBlob(title, rows.map((r) => r.join("  |  ")));
        return { __isBlobResponse: true, blob, filename: `${kind}-${to}.pdf`, rows: rows.length };
      }
      const blob = buildCsvBlob(headers, rows);
      return { __isBlobResponse: true, blob, filename: `${kind}-${to}.csv`, rows: rows.length };
    },
  },
  {
    method: "POST",
    pattern: "/exports/receipt",
    handler: async ({ body }): Promise<BlobResponse> => {
      const ctx = requireCtx();
      const inv = body?.invoiceId ? localStore.get("invoices", String(body.invoiceId)) : null;
      const lines = inv
        ? [
            `Nomor: ${inv.number}`,
            `Tanggal: ${inv.issuedAt}`,
            `Klien: ${inv.clientName}`,
            `Total: ${inv.total} ${ctx.currency}`,
            `Dibayar: ${inv.paid} ${ctx.currency}`,
            `Status: ${inv.status}`,
          ]
        : [`Workspace: ${ctx.workspaceId}`, `Tanggal: ${todayIn(ctx.timezone)}`];
      const blob = await buildPdfBlob("Bukti Transaksi — Accounting Flow", lines);
      return { __isBlobResponse: true, blob, filename: `struk-${inv?.number ?? "tx"}.pdf`, rows: lines.length };
    },
  },
  {
    method: "POST",
    pattern: "/exports/activity",
    handler: async ({ body }): Promise<BlobResponse> => {
      const ctx = requireCtx();
      const format = String(body?.format ?? "csv").toLowerCase();
      const events = localStore.list("audit_events", (a) => a.workspaceId === ctx.workspaceId);
      const headers = ["Waktu", "Aksi", "Entitas", "Operator"];
      const rows = events.map((e) => [e.createdAt, e.action, e.entity, e.operator]);
      const blob = format === "xlsx"
        ? await buildXlsxBlob("Aktivitas", headers, rows)
        : buildCsvBlob(headers, rows);
      return { __isBlobResponse: true, blob, filename: `aktivitas.${format === "xlsx" ? "xlsx" : "csv"}`, rows: rows.length };
    },
  },
  {
    method: "GET",
    pattern: "/v6/documents/:id/pdf",
    handler: async ({ params }): Promise<BlobResponse> => {
      const doc = localStore.get("documents", params.id);
      const lines = doc
        ? [`Nomor: ${doc.number}`, `Judul: ${doc.title ?? doc.kind}`, `Tanggal: ${doc.issuedAt}`, `Status: ${doc.status}`]
        : ["Dokumen tidak ditemukan"];
      const blob = await buildPdfBlob(doc?.title ?? "Dokumen", lines);
      return { __isBlobResponse: true, blob, filename: `${doc?.number ?? params.id}.pdf`, rows: lines.length };
    },
  },
  {
    method: "GET",
    pattern: "/exports/history",
    handler: async () => ({
      items: localStore.list("export_jobs", (e) => e.workspaceId === requireCtx().workspaceId),
    }),
  },
  {
    method: "GET",
    pattern: "/exports/templates/list",
    handler: async () => ({ items: localStore.getConfig("exportTemplates", []) }),
  },
  {
    method: "POST",
    pattern: "/exports/templates",
    handler: async ({ body }) => {
      const list = localStore.getConfig<any[]>("exportTemplates", []);
      const item = { id: newId(), ...body, createdAt: nowIso() };
      list.push(item);
      await localStore.setConfig("exportTemplates", list);
      return { item };
    },
  },
  {
    method: "GET",
    pattern: "/exports/verify",
    handler: async () => ({ ok: true }),
  },
  {
    method: "GET",
    pattern: "/exports/:id",
    handler: async ({ params }) => ({ item: localStore.get("export_jobs", params.id) }),
  },
  {
    method: "POST",
    pattern: "/exports/:id/complete",
    handler: async ({ params }) => ({ item: await localStore.update("export_jobs", params.id, { status: "completed" }) }),
  },
  {
    method: "POST",
    pattern: "/exports/:id/fail",
    handler: async ({ params }) => ({ item: await localStore.update("export_jobs", params.id, { status: "failed" }) }),
  },
  {
    method: "GET",
    pattern: "/files",
    handler: async ({ query }) => {
      const ctx = requireCtx();
      const entityType = query.get("entityType");
      const entityId = query.get("entityId");
      return {
        items: localStore.list(
          "files",
          (f) => f.workspaceId === ctx.workspaceId && (!entityType || f.entityType === entityType) && (!entityId || f.entityId === entityId),
        ),
      };
    },
  },
  {
    method: "POST",
    pattern: "/files",
    handler: async ({ body }) => {
      const ctx = requireCtx();
      const item = await localStore.upsert("files", {
        id: newId(),
        workspaceId: ctx.workspaceId,
        ...body,
      });
      return { item };
    },
  },
  {
    method: "DELETE",
    pattern: "/files/:id",
    handler: async ({ params }) => {
      await localStore.remove("files", params.id);
      return { ok: true };
    },
  },
];
