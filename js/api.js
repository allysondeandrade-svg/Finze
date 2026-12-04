// ============================================================================
// Finze — Camada de Dados (LocalStorage + Google Sheets via Apps Script)
// ============================================================================

import { APP_CONFIG, DEFAULT_CARDS, DEFAULT_FIXED_EXPENSES, EXPENSE_CATEGORIES, createSeedData } from './config.js?v=15';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.settings);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      userName: parsed.userName || 'Allyson',
      appsScriptUrl: parsed.appsScriptUrl || APP_CONFIG.defaultAppsScriptUrl,
    };
  } catch {
    return {
      userName: 'Allyson',
      appsScriptUrl: APP_CONFIG.defaultAppsScriptUrl,
    };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(APP_CONFIG.storageKeys.settings, JSON.stringify(settings));
}

export function loadLocalData() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.data);
    if (!raw) {
      const seed = createSeedData();
      saveLocalData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    const defaultById = Object.fromEntries(DEFAULT_CARDS.map((c) => [c.id, c]));
    const cards =
      Array.isArray(parsed.cards) && parsed.cards.length > 0
        ? parsed.cards.map((c) => (defaultById[c.id] ? { ...defaultById[c.id], ...c } : c))
        : DEFAULT_CARDS.map((c) => ({ ...c }));

    const defaultLimits = createSeedData().categoryLimits;
    const savedLimits = parsed.categoryLimits && typeof parsed.categoryLimits === 'object' ? parsed.categoryLimits : {};
    const categoryLimits = Object.fromEntries(
      EXPENSE_CATEGORIES.map((cat) => [
        cat,
        savedLimits[cat] !== undefined ? Number(savedLimits[cat]) : Number(defaultLimits[cat] || 0),
      ])
    );

    return {
      categoryLimits,
      cards,
      cardItems: Array.isArray(parsed.cardItems) ? parsed.cardItems : [],
      fixedExpenses: Array.isArray(parsed.fixedExpenses)
        ? parsed.fixedExpenses
        : DEFAULT_FIXED_EXPENSES.map((e) => ({ ...e })),
      cardPaidByMonth: parsed.cardPaidByMonth && typeof parsed.cardPaidByMonth === 'object' ? parsed.cardPaidByMonth : {},
      fixedExpensePaidByMonth:
        parsed.fixedExpensePaidByMonth && typeof parsed.fixedExpensePaidByMonth === 'object'
          ? parsed.fixedExpensePaidByMonth
          : {},
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    const seed = createSeedData();
    saveLocalData(seed);
    return seed;
  }
}

export function saveLocalData(data) {
  const payload = {
    categoryLimits: data.categoryLimits,
    cards: data.cards,
    cardItems: data.cardItems,
    fixedExpenses: data.fixedExpenses,
    cardPaidByMonth: data.cardPaidByMonth || {},
    fixedExpensePaidByMonth: data.fixedExpensePaidByMonth || {},
    transactions: data.transactions,
  };
  localStorage.setItem(APP_CONFIG.storageKeys.data, JSON.stringify(payload));
}

export function resetLocalData() {
  const seed = createSeedData();
  saveLocalData(seed);
  return seed;
}

/**
 * Verifica conexão com a planilha Google Sheets via Apps Script (aba padrão: "Dez").
 */
export async function fetchFromSheets(appsScriptUrl, sheetName = APP_CONFIG.defaultSheetName || 'Dez') {
  if (!appsScriptUrl) {
    return { ok: false, reason: 'no_url' };
  }

  const sep = appsScriptUrl.includes('?') ? '&' : '?';
  const url = `${appsScriptUrl}${sep}action=getSheet&sheet=${encodeURIComponent(sheetName)}&_t=${Date.now()}`;
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const json = await response.json();
  if (!json.ok) {
    throw new Error(json.error || 'Erro ao ler dados da planilha');
  }
  return json;
}

/**
 * Envia uma ação de escrita para o Google Apps Script Web App.
 * Usa text/plain para evitar preflight CORS no navegador.
 */
export async function postToSheets(appsScriptUrl, action, payload) {
  if (!appsScriptUrl) {
    return { ok: false, reason: 'no_url' };
  }

  const response = await fetch(appsScriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const json = await response.json();
  if (!json.ok) {
    throw new Error(json.error || 'Erro ao salvar na planilha');
  }
  return json;
}
