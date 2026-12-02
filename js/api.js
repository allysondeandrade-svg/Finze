// ============================================================================
// Finze — Camada de Dados (LocalStorage + Google Sheets via Apps Script)
// ============================================================================

import { APP_CONFIG, createSeedData } from './config.js';

export function loadSettings() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.settings);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      userName: parsed.userName || 'Allyson',
      appsScriptUrl: parsed.appsScriptUrl ?? APP_CONFIG.defaultAppsScriptUrl,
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
    return {
      categoryLimits: parsed.categoryLimits || createSeedData().categoryLimits,
      wallets: parsed.wallets || createSeedData().wallets,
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
    wallets: data.wallets,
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
 * Busca todos os dados da planilha Google Sheets via Apps Script Web App.
 */
export async function fetchFromSheets(appsScriptUrl) {
  if (!appsScriptUrl) {
    return { ok: false, reason: 'no_url' };
  }

  const url = `${appsScriptUrl}${appsScriptUrl.includes('?') ? '&' : '?'}action=getAll&_t=${Date.now()}`;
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
