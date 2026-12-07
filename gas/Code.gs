/**
 * Accounting Flow — Google Apps Script & Google Sheets Database Backend (v6.0.0)
 *
 * Arsitektur Multi-Client Mandiri:
 * - Setiap client menyalin Google Spreadsheet ini ke akun Google miliknya sendiri.
 * - Setiap client men-deploy script ini sebagai Web App ("Execute as: Me", "Who has access: Anyone").
 * - Semua data bisnis, akuntansi, stok, CRM, HR, dan keuangan pribadi tersimpan rapi
 *   di masing-masing tab Google Sheets milik client, dan disinkronkan dua arah dengan
 *   perangkat client (IndexedDB).
 */

var APP_VERSION = "6.0.0";
var META_SHEET = "_meta";

var TABLE_SCHEMAS = {
  _meta: ["key", "value", "updatedAt"],
  businesses: ["id", "workspaceId", "name", "legalName", "tradeName", "slogan", "description", "industry", "templateKey", "businessModel", "scale", "country", "province", "city", "address", "timezone", "language", "dateFormat", "currency", "fiscalStartMonth", "mode", "settingsJson", "archived", "createdAt", "updatedAt", "deleted"],
  branches: ["id", "workspaceId", "businessId", "name", "address", "isMain", "isActive", "createdAt", "updatedAt", "deleted"],
  warehouses: ["id", "workspaceId", "businessId", "branchId", "name", "isMain", "isActive", "createdAt", "updatedAt", "deleted"],
  coa_accounts: ["id", "workspaceId", "businessId", "code", "name", "type", "subtype", "isActive", "createdAt", "updatedAt", "deleted"],
  cash_accounts: ["id", "workspaceId", "businessId", "name", "kind", "coaAccountId", "isActive", "createdAt", "updatedAt", "deleted"],
  finance_categories: ["id", "workspaceId", "businessId", "kind", "name", "coaAccountId", "isActive", "createdAt", "updatedAt", "deleted"],
  accounting_periods: ["id", "workspaceId", "businessId", "periodKey", "label", "startDate", "endDate", "status", "closedAt", "createdAt", "updatedAt", "deleted"],
  journal_entries: ["id", "workspaceId", "businessId", "number", "entryDate", "memo", "source", "sourceId", "reversedById", "reversesId", "createdAt", "updatedAt", "deleted"],
  journal_lines: ["id", "workspaceId", "journalId", "accountId", "debit", "credit", "memo", "createdAt", "updatedAt", "deleted"],
  finance_transactions: ["id", "workspaceId", "businessId", "number", "type", "amount", "accountId", "toAccountId", "categoryId", "txDate", "txTime", "note", "reference", "clientId", "supplierName", "projectId", "state", "journalId", "createdAt", "updatedAt", "deleted"],
  budgets: ["id", "workspaceId", "businessId", "name", "categoryId", "periodKey", "amount", "createdAt", "updatedAt", "deleted"],
  clients: ["id", "workspaceId", "businessId", "code", "name", "type", "legalName", "phone", "email", "industry", "source", "address", "notes", "status", "lastActivityAt", "createdAt", "updatedAt", "deleted"],
  client_contacts: ["id", "workspaceId", "businessId", "clientId", "name", "role", "phone", "email", "isPrimary", "createdAt", "updatedAt", "deleted"],
  client_activities: ["id", "workspaceId", "businessId", "clientId", "kind", "summary", "notes", "activityDate", "isInternal", "createdAt", "updatedAt", "deleted"],
  products: ["id", "workspaceId", "businessId", "sku", "name", "category", "unit", "price", "cost", "stock", "minStock", "trackStock", "isActive", "description", "createdAt", "updatedAt", "deleted"],
  stock_movements: ["id", "workspaceId", "businessId", "productId", "warehouseId", "kind", "qtyDelta", "unitCost", "reference", "notes", "movedAt", "createdAt", "updatedAt", "deleted"],
  invoices: ["id", "workspaceId", "businessId", "number", "clientId", "clientName", "issuedAt", "dueAt", "subtotal", "discount", "tax", "total", "paid", "status", "channel", "notes", "voucherCode", "journalId", "linesJson", "createdAt", "updatedAt", "deleted"],
  payments: ["id", "workspaceId", "businessId", "number", "invoiceId", "clientId", "accountId", "amount", "paidAt", "method", "reference", "notes", "reversed", "journalId", "createdAt", "updatedAt", "deleted"],
  cash_sessions: ["id", "workspaceId", "businessId", "accountId", "operator", "openingCash", "closingCash", "expectedCash", "variance", "status", "openedAt", "closedAt", "notes", "createdAt", "updatedAt", "deleted"],
  suppliers: ["id", "workspaceId", "businessId", "code", "name", "phone", "email", "address", "notes", "status", "createdAt", "updatedAt", "deleted"],
  purchase_orders: ["id", "workspaceId", "businessId", "number", "supplierId", "supplierName", "orderDate", "expectedDate", "total", "status", "notes", "linesJson", "createdAt", "updatedAt", "deleted"],
  supplier_bills: ["id", "workspaceId", "businessId", "number", "supplierId", "supplierName", "poId", "billDate", "dueDate", "total", "paid", "status", "journalId", "notes", "createdAt", "updatedAt", "deleted"],
  employees: ["id", "workspaceId", "businessId", "code", "name", "position", "department", "phone", "email", "salary", "status", "joinedAt", "createdAt", "updatedAt", "deleted"],
  attendance: ["id", "workspaceId", "businessId", "employeeId", "employeeName", "workDate", "status", "checkIn", "checkOut", "notes", "createdAt", "updatedAt", "deleted"],
  tasks: ["id", "workspaceId", "businessId", "title", "description", "status", "priority", "dueDate", "assignee", "projectId", "createdAt", "updatedAt", "deleted"],
  projects: ["id", "workspaceId", "businessId", "code", "name", "clientId", "status", "progress", "budget", "startDate", "endDate", "notes", "createdAt", "updatedAt", "deleted"],
  assets: ["id", "workspaceId", "businessId", "code", "name", "category", "purchaseDate", "purchaseCost", "salvageValue", "usefulLifeMonths", "accumulatedDep", "status", "notes", "createdAt", "updatedAt", "deleted"],
  campaigns: ["id", "workspaceId", "businessId", "name", "channel", "budget", "spent", "status", "startDate", "endDate", "notes", "createdAt", "updatedAt", "deleted"],
  ops_logs: ["id", "workspaceId", "businessId", "title", "category", "severity", "notes", "loggedAt", "createdAt", "updatedAt", "deleted"],
  booking_resources: ["id", "workspaceId", "businessId", "name", "kind", "capacity", "isActive", "notes", "createdAt", "updatedAt", "deleted"],
  bookings: ["id", "workspaceId", "businessId", "number", "clientId", "clientName", "resourceId", "service", "startsAt", "endsAt", "price", "status", "notes", "createdAt", "updatedAt", "deleted"],
  marketplace_channels: ["id", "workspaceId", "businessId", "platform", "shopName", "shopId", "status", "feePercent", "lastSyncAt", "createdAt", "updatedAt", "deleted"],
  marketplace_listings: ["id", "workspaceId", "businessId", "channelId", "externalSku", "productId", "title", "price", "stock", "status", "createdAt", "updatedAt", "deleted"],
  marketplace_orders: ["id", "workspaceId", "businessId", "channelId", "externalOrderId", "orderDate", "buyerName", "grossAmount", "feeAmount", "netAmount", "status", "settled", "itemsJson", "createdAt", "updatedAt", "deleted"],
  marketplace_settlements: ["id", "workspaceId", "businessId", "channelId", "reference", "settledAt", "grossTotal", "feeTotal", "netTotal", "accountId", "journalId", "createdAt", "updatedAt", "deleted"],
  personal_accounts: ["id", "workspaceId", "name", "kind", "balance", "currency", "isActive", "createdAt", "updatedAt", "deleted"],
  personal_transactions: ["id", "workspaceId", "accountId", "toAccountId", "type", "category", "amount", "txDate", "note", "createdAt", "updatedAt", "deleted"],
  personal_budgets: ["id", "workspaceId", "category", "periodKey", "limitAmount", "createdAt", "updatedAt", "deleted"],
  personal_goals: ["id", "workspaceId", "name", "targetAmount", "currentAmount", "targetDate", "status", "createdAt", "updatedAt", "deleted"],
  bridge_mappings: ["id", "workspaceId", "businessId", "name", "kind", "bizAccountId", "personalAccountId", "isActive", "createdAt", "updatedAt", "deleted"],
  bridge_postings: ["id", "workspaceId", "businessId", "mappingId", "direction", "amount", "postedDate", "note", "bizTxId", "personalTxId", "createdAt", "updatedAt", "deleted"],
  storefronts: ["id", "workspaceId", "businessId", "slug", "title", "tagline", "about", "contactPhone", "published", "createdAt", "updatedAt", "deleted"],
  rfq_requests: ["id", "workspaceId", "businessId", "number", "title", "clientId", "dueDate", "status", "itemsJson", "notes", "createdAt", "updatedAt", "deleted"],
  rfq_quotes: ["id", "workspaceId", "businessId", "rfqId", "supplierId", "total", "validUntil", "status", "notes", "createdAt", "updatedAt", "deleted"],
  vouchers: ["id", "workspaceId", "businessId", "code", "name", "kind", "value", "minPurchase", "maxDiscount", "quota", "usedCount", "validFrom", "validUntil", "isActive", "createdAt", "updatedAt", "deleted"],
  documents: ["id", "workspaceId", "businessId", "kind", "number", "title", "entityType", "entityId", "status", "payloadJson", "issuedAt", "createdAt", "updatedAt", "deleted"],
  document_templates: ["id", "workspaceId", "businessId", "kind", "headerText", "footerText", "accentColor", "showLogo", "updatedAt", "deleted"],
  learning_progress: ["id", "workspaceId", "lessonKey", "completed", "completedAt", "updatedAt", "deleted"],
  audit_events: ["id", "workspaceId", "businessId", "action", "entity", "entityId", "operator", "metaJson", "createdAt", "updatedAt", "deleted"]
};

/**
 * Menu kustom di Google Sheets agar client mudah cek status atau inisialisasi manual.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Accounting Flow")
    .addItem("Inisialisasi / Periksa Semua Sheet", "menuInitSheets")
    .addItem("Lihat Info & Jumlah Data", "menuShowStats")
    .addToUi();
}

function menuInitSheets() {
  var count = initAllSheets();
  SpreadsheetApp.getUi().alert(
    "Inisialisasi selesai! Total " + count + " tab database siap digunakan."
  );
}

function menuShowStats() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  var totalRows = 0;
  for (var i = 0; i < sheets.length; i++) {
    var lr = sheets[i].getLastRow();
    if (lr > 1) totalRows += lr - 1;
  }
  SpreadsheetApp.getUi().alert(
    "Spreadsheet: " + ss.getName() + "\n" +
    "Versi Schema: " + APP_VERSION + "\n" +
    "Jumlah Tab: " + sheets.length + "\n" +
    "Total Baris Data: " + totalRows
  );
}

/**
 * Pastikan seluruh sheet tersedia dengan header terformat rapi.
 */
function initAllSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var existing = {};
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    existing[sheets[i].getName()] = sheets[i];
  }

  var tableNames = Object.keys(TABLE_SCHEMAS);
  var created = 0;
  for (var t = 0; t < tableNames.length; t++) {
    var name = tableNames[t];
    var headers = TABLE_SCHEMAS[name];
    var sheet = existing[name];
    if (!sheet) {
      sheet = ss.insertSheet(name);
      created++;
    }
    ensureSheetHeaders(sheet, headers);
  }

  // Set _meta defaults
  var metaSheet = ss.getSheetByName(META_SHEET);
  if (metaSheet && metaSheet.getLastRow() <= 1) {
    var now = new Date().toISOString();
    metaSheet.appendRow(["schema_version", APP_VERSION, now]);
    metaSheet.appendRow(["created_at", now, now]);
  }
  return tableNames.length;
}

function ensureSheetHeaders(sheet, headers) {
  var lastCol = sheet.getLastColumn();
  if (sheet.getLastRow() === 0 || lastCol === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground("#4F46E5");
    headerRange.setFontColor("#FFFFFF");
    headerRange.setFontWeight("bold");
    return;
  }
  // Jika ada kolom baru di versi terbaru, tambahkan di ujung kanan tanpa merusak data lama
  var currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var missing = [];
  for (var i = 0; i < headers.length; i++) {
    if (currentHeaders.indexOf(headers[i]) === -1) {
      missing.push(headers[i]);
    }
  }
  if (missing.length > 0) {
    var startCol = lastCol + 1;
    var range = sheet.getRange(1, startCol, 1, missing.length);
    range.setValues([missing]);
    range.setBackground("#4F46E5");
    range.setFontColor("#FFFFFF");
    range.setFontWeight("bold");
  }
}

function getOrCreateTableSheet(ss, tableName) {
  var sheet = ss.getSheetByName(tableName);
  var schemaHeaders = TABLE_SCHEMAS[tableName] || ["id", "payloadJson", "updatedAt", "deleted"];
  if (!sheet) {
    sheet = ss.insertSheet(tableName);
    ensureSheetHeaders(sheet, schemaHeaders);
  } else if (sheet.getLastRow() === 0) {
    ensureSheetHeaders(sheet, schemaHeaders);
  }
  return sheet;
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET endpoint:
 * - ?action=ping : cek koneksi + info spreadsheet
 * - ?action=pull : tarik seluruh data tabel
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : "ping";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "ping") {
      if (!ss.getSheetByName(META_SHEET)) {
        initAllSheets();
      }
      return jsonOut({
        ok: true,
        app: "Accounting Flow Apps Script",
        version: APP_VERSION,
        spreadsheetId: ss.getId(),
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        sheetCount: ss.getSheets().length,
        serverTime: new Date().toISOString()
      });
    }

    if (action === "pull") {
      var since = (e && e.parameter && e.parameter.since) ? String(e.parameter.since) : null;
      return jsonOut(pullAllTables(ss, since));
    }

    return jsonOut({ ok: false, error: "Action GET tidak dikenal: " + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * POST endpoint (menerima text/plain JSON agar bebas CORS preflight di browser):
 * - action: "ping" | "init" | "pull" | "push_batch" | "push_full" | "reset"
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var body = JSON.parse(raw);
    var action = body.action || "ping";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "ping") {
      if (!ss.getSheetByName(META_SHEET)) {
        initAllSheets();
      }
      return jsonOut({
        ok: true,
        app: "Accounting Flow Apps Script",
        version: APP_VERSION,
        spreadsheetId: ss.getId(),
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        sheetCount: ss.getSheets().length,
        serverTime: new Date().toISOString()
      });
    }

    if (action === "init") {
      var count = initAllSheets();
      return jsonOut({
        ok: true,
        sheetCount: count,
        spreadsheetId: ss.getId(),
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        serverTime: new Date().toISOString()
      });
    }

    if (action === "pull") {
      return jsonOut(pullAllTables(ss, body.since || null));
    }

    if (action === "push_batch") {
      var changes = Array.isArray(body.changes) ? body.changes : [];
      var applied = applyBatchChanges(ss, changes);
      updateMetaValue(ss, "last_synced_at", new Date().toISOString());
      return jsonOut({
        ok: true,
        applied: applied,
        syncedAt: new Date().toISOString()
      });
    }

    if (action === "push_full") {
      var tables = body.tables || {};
      var total = applyFullSnapshot(ss, tables);
      updateMetaValue(ss, "last_synced_at", new Date().toISOString());
      return jsonOut({
        ok: true,
        rowsWritten: total,
        syncedAt: new Date().toISOString()
      });
    }

    if (action === "reset") {
      var sheetNames = Object.keys(TABLE_SCHEMAS);
      for (var i = 0; i < sheetNames.length; i++) {
        var name = sheetNames[i];
        if (name === META_SHEET) continue;
        var sh = ss.getSheetByName(name);
        if (sh && sh.getLastRow() > 1) {
          sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
        }
      }
      updateMetaValue(ss, "last_reset_at", new Date().toISOString());
      return jsonOut({ ok: true, serverTime: new Date().toISOString() });
    }

    return jsonOut({ ok: false, error: "Action POST tidak dikenal: " + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (_ignore) {}
  }
}

function updateMetaValue(ss, key, val) {
  var sheet = getOrCreateTableSheet(ss, META_SHEET);
  var lastRow = sheet.getLastRow();
  var now = new Date().toISOString();
  if (lastRow > 1) {
    var keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === key) {
        sheet.getRange(i + 2, 2, 1, 2).setValues([[val, now]]);
        return;
      }
    }
  }
  sheet.appendRow([key, val, now]);
}

function serializeCell(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return v;
}

function deserializeRow(headers, values) {
  var row = {};
  for (var i = 0; i < headers.length; i++) {
    var h = headers[i];
    var v = values[i];
    if (v === "" || v === undefined) {
      row[h] = null;
    } else if (h.slice(-4) === "Json" && typeof v === "string") {
      try { row[h] = JSON.parse(v); } catch (_e) { row[h] = v; }
    } else if ((h === "deleted" || h === "isActive" || h === "isMain" || h === "isPrimary" || h === "isInternal" || h === "trackStock" || h === "reversed" || h === "settled" || h === "published" || h === "completed" || h === "archived" || h === "showLogo") && typeof v === "string") {
      row[h] = v === "true" || v === "TRUE";
    } else if (v instanceof Date) {
      row[h] = v.toISOString();
    } else {
      row[h] = v;
    }
  }
  return row;
}

function pullAllTables(ss, sinceIso) {
  var result = {};
  var tableNames = Object.keys(TABLE_SCHEMAS);
  for (var t = 0; t < tableNames.length; t++) {
    var name = tableNames[t];
    if (name === META_SHEET) continue;
    var sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() <= 1) {
      result[name] = [];
      continue;
    }
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    var data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = data[0];
    var rows = [];
    for (var r = 1; r < data.length; r++) {
      var obj = deserializeRow(headers, data[r]);
      if (!obj.id) continue;
      if (sinceIso && obj.updatedAt && String(obj.updatedAt) < sinceIso) continue;
      rows.push(obj);
    }
    result[name] = rows;
  }
  return {
    ok: true,
    version: APP_VERSION,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    tables: result,
    syncedAt: new Date().toISOString()
  };
}

function applyBatchChanges(ss, changes) {
  var byTable = {};
  for (var i = 0; i < changes.length; i++) {
    var ch = changes[i];
    if (!ch || !ch.table || !ch.row || !ch.row.id) continue;
    if (!byTable[ch.table]) byTable[ch.table] = [];
    byTable[ch.table].push(ch);
  }

  var applied = 0;
  var tables = Object.keys(byTable);
  for (var t = 0; t < tables.length; t++) {
    var tableName = tables[t];
    var sheet = getOrCreateTableSheet(ss, tableName);
    var lastCol = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    var idColIdx = headers.indexOf("id");
    if (idColIdx === -1) continue;

    var lastRow = sheet.getLastRow();
    var idToRowNum = {};
    if (lastRow > 1) {
      var idVals = sheet.getRange(2, idColIdx + 1, lastRow - 1, 1).getValues();
      for (var r = 0; r < idVals.length; r++) {
        var rid = String(idVals[r][0] || "");
        if (rid) idToRowNum[rid] = r + 2;
      }
    }

    var toAppend = [];
    var items = byTable[tableName];
    for (var j = 0; j < items.length; j++) {
      var item = items[j];
      var rowObj = item.row;
      if (item.op === "delete") {
        rowObj.deleted = true;
      }
      if (!rowObj.updatedAt) {
        rowObj.updatedAt = new Date().toISOString();
      }
      var rowArr = [];
      for (var c = 0; c < headers.length; c++) {
        var colName = headers[c];
        rowArr.push(serializeCell(rowObj[colName]));
      }
      var existingRowNum = idToRowNum[String(rowObj.id)];
      if (existingRowNum) {
        sheet.getRange(existingRowNum, 1, 1, headers.length).setValues([rowArr]);
      } else {
        idToRowNum[String(rowObj.id)] = lastRow + toAppend.length + 1;
        toAppend.push(rowArr);
      }
      applied++;
    }

    if (toAppend.length > 0) {
      sheet.getRange(lastRow + 1, 1, toAppend.length, headers.length).setValues(toAppend);
    }
  }
  return applied;
}

function applyFullSnapshot(ss, tables) {
  initAllSheets();
  var total = 0;
  var names = Object.keys(tables);
  for (var t = 0; t < names.length; t++) {
    var tableName = names[t];
    if (tableName === META_SHEET) continue;
    var rows = tables[tableName];
    if (!Array.isArray(rows)) continue;
    var sheet = getOrCreateTableSheet(ss, tableName);
    var lastCol = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
    }
    if (rows.length === 0) continue;
    var matrix = [];
    for (var r = 0; r < rows.length; r++) {
      var obj = rows[r];
      var line = [];
      for (var c = 0; c < headers.length; c++) {
        line.push(serializeCell(obj[headers[c]]));
      }
      matrix.push(line);
    }
    sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
    total += matrix.length;
  }
  return total;
}
