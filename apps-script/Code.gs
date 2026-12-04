/**
 * ============================================================================
 * Finze — Backend Google Apps Script para Google Sheets
 * Planilha vinculada: 1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg
 * ============================================================================
 *
 * Abas gerenciadas automaticamente (sem alterar outras abas existentes):
 * 1. Cartoes         -> id, dueDay, name, brandBg, brandText, brandBorder, brandRingGradient, paidMonths
 * 2. Faturas_Cartoes -> id, cardId, startMonthId, description, amount, owner, billingType, startInstallment, totalInstallments
 * 3. Despesas        -> id, dueDay, name, amount, startMonthId, deletedFromMonthId, paidMonths
 * 4. Lancamentos     -> id, monthId, date, title, category, method, amount, type, status
 * 5. Orcamentos      -> category, limit
 *
 * COMO PUBLICAR / ATUALIZAR:
 * 1. Abra sua planilha no Google Sheets.
 * 2. Vá em Extensões > Apps Script.
 * 3. Substitua todo o código por este arquivo e clique em Salvar.
 * 4. Clique em Implantar > Gerenciar implantações > Editar (lápis) > Nova versão > Implantar.
 *    (Se for a primeira vez: Implantar > Nova implantação > App da Web > Executar como: Eu > Quem pode acessar: Qualquer pessoa.)
 */

const SPREADSHEET_ID = '1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg';

const SHEETS = {
  CARDS: {
    name: 'Cartoes',
    headers: ['id', 'dueDay', 'name', 'brandBg', 'brandText', 'brandBorder', 'brandRingGradient', 'paidMonths'],
  },
  CARD_ITEMS: {
    name: 'Faturas_Cartoes',
    headers: ['id', 'cardId', 'startMonthId', 'description', 'amount', 'owner', 'billingType', 'startInstallment', 'totalInstallments'],
  },
  FIXED_EXPENSES: {
    name: 'Despesas',
    headers: ['id', 'dueDay', 'name', 'amount', 'startMonthId', 'deletedFromMonthId', 'paidMonths'],
  },
  TRANSACTIONS: {
    name: 'Lancamentos',
    headers: ['id', 'monthId', 'date', 'title', 'category', 'method', 'amount', 'type', 'status'],
  },
  BUDGETS: {
    name: 'Orcamentos',
    headers: ['category', 'limit'],
  },
};

function getSpreadsheet() {
  try {
    return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
}

function getOrCreateSheet(schema) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(schema.name);
  if (!sheet) {
    sheet = ss.insertSheet(schema.name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
    sheet.getRange(1, 1, 1, schema.headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    // Garante formatação texto simples em colunas de mês/data para o Sheets não converter YYYY-MM em Data
    const textCols = ['startMonthId', 'deletedFromMonthId', 'paidMonths', 'monthId', 'date'];
    textCols.forEach((colName) => {
      const idx = schema.headers.indexOf(colName);
      if (idx !== -1) {
        sheet.getRange(2, idx + 1, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
      }
    });
  }
  return sheet;
}

function formatMonthCellValue(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    return y + '-' + m;
  }
  return String(val).trim();
}

function formatDateCellValue(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }
  return String(val).trim();
}

function parsePaidMonths(raw) {
  if (!raw) return [];
  if (raw instanceof Date) {
    return [formatMonthCellValue(raw)];
  }
  const tokens = String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d{4}-\d{2}$/.test(s));
  const unique = Array.from(new Set(tokens));
  unique.sort();
  return unique;
}

function serializePaidMonths(arr) {
  const clean = Array.from(
    new Set(
      (arr || [])
        .map((s) => String(s || '').trim())
        .filter((s) => /^\d{4}-\d{2}$/.test(s))
    )
  ).sort();
  return clean.join(', ');
}

function readSheetObjects(schema) {
  const sheet = getOrCreateSheet(schema);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, schema.headers.length).getValues();
  return values
    .filter((row) => row.some((cell) => cell !== '' && cell !== null && cell !== undefined))
    .map((row) => {
      const obj = {};
      schema.headers.forEach((h, i) => {
        obj[h] = row[i];
      });
      return obj;
    });
}

function findRowIndexByColumn(sheet, colIndex1Based, targetValue) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const colValues = sheet.getRange(2, colIndex1Based, lastRow - 1, 1).getValues();
  const target = String(targetValue);
  for (let i = 0; i < colValues.length; i++) {
    if (String(colValues[i][0]) === target) {
      return i + 2; // 1-based sheet row
    }
  }
  return -1;
}

function upsertRowById(schema, idValue, record) {
  const sheet = getOrCreateSheet(schema);
  const rowValues = schema.headers.map((h) => (record[h] !== undefined && record[h] !== null ? record[h] : ''));
  const rowIndex = findRowIndexByColumn(sheet, 1, idValue);
  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, schema.headers.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function deleteRowById(schema, idValue) {
  const sheet = getOrCreateSheet(schema);
  const rowIndex = findRowIndexByColumn(sheet, 1, idValue);
  if (rowIndex > 0) {
    sheet.deleteRow(rowIndex);
    return true;
  }
  return false;
}

function togglePaidMonthOnSheet(schema, idValue, monthId, paid, fallbackRecord) {
  const cleanMonth = String(monthId || '').trim();
  if (!/^\d{4}-\d{2}$/.test(cleanMonth)) {
    throw new Error('monthId inválido: ' + monthId);
  }

  const sheet = getOrCreateSheet(schema);
  let rowIndex = findRowIndexByColumn(sheet, 1, idValue);

  if (rowIndex < 0 && fallbackRecord) {
    upsertRowById(schema, idValue, fallbackRecord);
    rowIndex = findRowIndexByColumn(sheet, 1, idValue);
  }
  if (rowIndex < 0) return null;

  const paidColIdx = schema.headers.indexOf('paidMonths') + 1;
  const currentRaw = sheet.getRange(rowIndex, paidColIdx).getValue();
  const months = parsePaidMonths(currentRaw);
  const exists = months.indexOf(cleanMonth) !== -1;

  if (paid && !exists) {
    months.push(cleanMonth);
  } else if (!paid && exists) {
    months.splice(months.indexOf(cleanMonth), 1);
  }

  const serialized = serializePaidMonths(months);
  const cell = sheet.getRange(rowIndex, paidColIdx);
  cell.setNumberFormat('@');
  cell.setValue(serialized);
  return serialized;
}

function buildAllData() {
  const rawCards = readSheetObjects(SHEETS.CARDS);
  const cardPaidByMonth = {};
  const cards = rawCards.map((r) => {
    const id = String(r.id);
    parsePaidMonths(r.paidMonths).forEach((mId) => {
      if (!cardPaidByMonth[mId]) cardPaidByMonth[mId] = {};
      cardPaidByMonth[mId][id] = true;
    });
    return {
      id,
      dueDay: Number(r.dueDay || 1),
      name: String(r.name || ''),
      brandBg: String(r.brandBg || '#134f5c'),
      brandText: String(r.brandText || '#FFFFFF'),
      brandBorder: String(r.brandBorder || '#134f5c'),
      ...(r.brandRingGradient ? { brandRingGradient: String(r.brandRingGradient) } : {}),
    };
  });

  const cardItems = readSheetObjects(SHEETS.CARD_ITEMS).map((r) => {
    const startMonthId = formatMonthCellValue(r.startMonthId);
    const billingType = String(r.billingType || 'pontual');
    const startInstallment = Number(r.startInstallment || 1);
    const totalInstallments = Number(r.totalInstallments || 1);
    return {
      id: String(r.id),
      cardId: String(r.cardId),
      monthId: startMonthId,
      startMonthId,
      description: String(r.description || ''),
      amount: Number(r.amount || 0),
      owner: String(r.owner || 'Allyson'),
      billingType,
      startInstallment,
      totalInstallments,
      installment:
        billingType === 'parcelado'
          ? startInstallment + '/' + totalInstallments
          : billingType === 'assinatura'
            ? 'Assinatura'
            : 'À vista',
    };
  });

  const rawFixed = readSheetObjects(SHEETS.FIXED_EXPENSES);
  const fixedExpensePaidByMonth = {};
  const fixedExpenses = rawFixed.map((r) => {
    const id = String(r.id);
    parsePaidMonths(r.paidMonths).forEach((mId) => {
      if (!fixedExpensePaidByMonth[mId]) fixedExpensePaidByMonth[mId] = {};
      fixedExpensePaidByMonth[mId][id] = true;
    });
    const item = {
      id,
      dueDay: Number(r.dueDay || 1),
      name: String(r.name || ''),
      amount: Number(r.amount || 0),
      startMonthId: formatMonthCellValue(r.startMonthId) || '2000-01',
    };
    const deletedFrom = formatMonthCellValue(r.deletedFromMonthId);
    if (deletedFrom) item.deletedFromMonthId = deletedFrom;
    return item;
  });

  const transactions = readSheetObjects(SHEETS.TRANSACTIONS).map((r) => {
    const dateStr = formatDateCellValue(r.date);
    const monthId = formatMonthCellValue(r.monthId) || (dateStr ? dateStr.slice(0, 7) : '');
    return {
      id: String(r.id),
      monthId,
      date: dateStr,
      title: String(r.title || ''),
      category: String(r.category || 'Outros'),
      method: String(r.method || 'Pix'),
      amount: Number(r.amount || 0),
      type: String(r.type || 'expense'),
      status: String(r.status || 'paid'),
    };
  });

  const categoryLimits = {};
  readSheetObjects(SHEETS.BUDGETS).forEach((r) => {
    if (r.category) {
      categoryLimits[String(r.category)] = Number(r.limit || 0);
    }
  });

  return {
    cards,
    cardItems,
    fixedExpenses,
    cardPaidByMonth,
    fixedExpensePaidByMonth,
    transactions,
    categoryLimits,
  };
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'getAll';

    if (action === 'getAll' || action === 'getSheet') {
      return jsonResponse({ ok: true, data: buildAllData() });
    }

    return jsonResponse({ ok: true, message: 'Finze API ativa' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;
    const p = body.payload || {};

    if (action === 'addTransaction') {
      upsertRowById(SHEETS.TRANSACTIONS, p.id, p);
      return jsonResponse({ ok: true });
    }

    if (action === 'updateTransactionStatus') {
      const sheet = getOrCreateSheet(SHEETS.TRANSACTIONS);
      const rowIndex = findRowIndexByColumn(sheet, 1, p.id);
      if (rowIndex > 0) {
        const statusCol = SHEETS.TRANSACTIONS.headers.indexOf('status') + 1;
        sheet.getRange(rowIndex, statusCol).setValue(String(p.status || 'paid'));
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'deleteTransaction') {
      deleteRowById(SHEETS.TRANSACTIONS, p.id);
      return jsonResponse({ ok: true });
    }

    if (action === 'upsertBudget') {
      upsertRowById(SHEETS.BUDGETS, p.category, { category: p.category, limit: Number(p.limit || 0) });
      return jsonResponse({ ok: true });
    }

    if (action === 'upsertCard') {
      const sheet = getOrCreateSheet(SHEETS.CARDS);
      const rowIndex = findRowIndexByColumn(sheet, 1, p.id);
      const existingPaid = rowIndex > 0
        ? serializePaidMonths(parsePaidMonths(sheet.getRange(rowIndex, SHEETS.CARDS.headers.indexOf('paidMonths') + 1).getValue()))
        : '';
      upsertRowById(SHEETS.CARDS, p.id, { ...p, paidMonths: p.paidMonths !== undefined ? p.paidMonths : existingPaid });
      return jsonResponse({ ok: true });
    }

    if (action === 'toggleCardPaid') {
      const serialized = togglePaidMonthOnSheet(SHEETS.CARDS, p.id, p.monthId, Boolean(p.paid), p.card);
      return jsonResponse({ ok: true, paidMonths: serialized });
    }

    if (action === 'addCardItem') {
      upsertRowById(SHEETS.CARD_ITEMS, p.id, p);
      return jsonResponse({ ok: true });
    }

    if (action === 'deleteCardItem') {
      deleteRowById(SHEETS.CARD_ITEMS, p.id);
      return jsonResponse({ ok: true });
    }

    if (action === 'addFixedExpense' || action === 'updateFixedExpense') {
      const sheet = getOrCreateSheet(SHEETS.FIXED_EXPENSES);
      const rowIndex = findRowIndexByColumn(sheet, 1, p.id);
      const existingPaid = rowIndex > 0
        ? serializePaidMonths(parsePaidMonths(sheet.getRange(rowIndex, SHEETS.FIXED_EXPENSES.headers.indexOf('paidMonths') + 1).getValue()))
        : '';
      upsertRowById(SHEETS.FIXED_EXPENSES, p.id, {
        ...p,
        deletedFromMonthId: p.deletedFromMonthId || '',
        paidMonths: p.paidMonths !== undefined ? p.paidMonths : existingPaid,
      });
      return jsonResponse({ ok: true });
    }

    if (action === 'deleteFixedExpense') {
      if (p.hardDelete) {
        deleteRowById(SHEETS.FIXED_EXPENSES, p.id);
      } else {
        const sheet = getOrCreateSheet(SHEETS.FIXED_EXPENSES);
        let rowIndex = findRowIndexByColumn(sheet, 1, p.id);
        if (rowIndex < 0 && p.expense) {
          upsertRowById(SHEETS.FIXED_EXPENSES, p.id, { ...p.expense, paidMonths: '' });
          rowIndex = findRowIndexByColumn(sheet, 1, p.id);
        }
        if (rowIndex > 0) {
          const delCol = SHEETS.FIXED_EXPENSES.headers.indexOf('deletedFromMonthId') + 1;
          const cell = sheet.getRange(rowIndex, delCol);
          cell.setNumberFormat('@');
          cell.setValue(String(p.monthId || ''));
        }
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'toggleFixedExpensePaid') {
      const serialized = togglePaidMonthOnSheet(SHEETS.FIXED_EXPENSES, p.id, p.monthId, Boolean(p.paid), p.expense);
      return jsonResponse({ ok: true, paidMonths: serialized });
    }

    return jsonResponse({ ok: false, error: 'Ação não configurada: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}
