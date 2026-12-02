/**
 * ============================================================================
 * Finze — Backend Google Apps Script para Google Sheets
 * Planilha vinculada: 1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg
 * ============================================================================
 *
 * Estrutura atual: utiliza exclusivamente a aba "Dez" (sem criar abas extras
 * de Lançamentos, Orçamentos ou Carteiras). Novas abas e colunas serão
 * adicionadas conforme a evolução do Finze.
 *
 * COMO PUBLICAR:
 * 1. Abra sua planilha no Google Sheets.
 * 2. Vá em Extensões > Apps Script.
 * 3. Apague o conteúdo padrão e cole este código.
 * 4. Clique em Salvar e depois em Implantar > Nova implantação.
 * 5. Tipo: "App da Web"
 *    - Executar como: "Eu"
 *    - Quem pode acessar: "Qualquer pessoa"
 * 6. Autorize o script e copie a URL gerada (termina com /exec).
 * 7. Cole a URL em Configurações no app Finze (ou em js/config.js).
 */

const SPREADSHEET_ID = '1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg';
const DEFAULT_SHEET_NAME = 'Dez';

function getSpreadsheet() {
  try {
    return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
}

/**
 * Obtém a aba informada (padrão: "Dez"). Se não existir, cria vazia sem
 * alterar nenhuma outra aba da planilha.
 */
function getOrCreateMonthSheet(sheetName) {
  const name = sheetName || DEFAULT_SHEET_NAME;
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'getSheet';
    const sheetName = params.sheet || DEFAULT_SHEET_NAME;

    if (action === 'initSheet') {
      const sheet = getOrCreateMonthSheet(sheetName);
      return jsonResponse({ ok: true, sheet: sheet.getName() });
    }

    if (action === 'getSheet' || action === 'getAll') {
      const sheet = getOrCreateMonthSheet(sheetName);
      const values = sheet.getDataRange().getValues();
      return jsonResponse({
        ok: true,
        sheet: sheet.getName(),
        rows: values,
      });
    }

    return jsonResponse({ ok: true, message: 'Finze API ativa', sheet: DEFAULT_SHEET_NAME });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;
    const sheetName = body.sheet || DEFAULT_SHEET_NAME;
    const payload = body.payload || {};

    if (action === 'ensureSheet') {
      const sheet = getOrCreateMonthSheet(sheetName);
      return jsonResponse({ ok: true, sheet: sheet.getName() });
    }

    if (action === 'appendRow' && Array.isArray(payload.row)) {
      const sheet = getOrCreateMonthSheet(sheetName);
      sheet.appendRow(payload.row);
      return jsonResponse({ ok: true, sheet: sheet.getName() });
    }

    return jsonResponse({ ok: false, error: 'Ação não configurada: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}
