// ============================================================================
// Finze — Estado Global e Regras de Negócio
// ============================================================================

import { MONTH_NAMES } from './config.js';
import {
  loadLocalData,
  saveLocalData,
  loadSettings,
  saveSettings,
  fetchFromSheets,
  postToSheets,
  resetLocalData,
} from './api.js';

const now = new Date();
const initialData = loadLocalData();
const initialSettings = loadSettings();

export const state = {
  // Navegação mensal dinâmica (qualquer mês/ano)
  currentYear: now.getFullYear(),
  currentMonth: now.getMonth() + 1, // 1..12

  // UI
  activeTab: 'inicio',
  privacyMode: false,
  selectedCategoryFilter: null,
  filterType: 'all',
  filterStatus: 'all',
  searchQuery: '',
  newTxType: 'expense',

  // Sincronização com Google Sheets
  syncStatus: initialSettings.appsScriptUrl ? 'idle' : 'local', // 'local' | 'idle' | 'syncing' | 'synced' | 'error'
  lastSyncAt: null,

  // Configurações do usuário
  settings: initialSettings,

  // Dados financeiros
  categoryLimits: initialData.categoryLimits,
  wallets: initialData.wallets,
  transactions: initialData.transactions,
};

export function getCurrentMonthId() {
  return `${state.currentYear}-${String(state.currentMonth).padStart(2, '0')}`;
}

export function getCurrentMonthLabel() {
  return `${MONTH_NAMES[state.currentMonth - 1]} ${state.currentYear}`;
}

export function shiftMonth(delta) {
  const date = new Date(state.currentYear, state.currentMonth - 1 + delta, 1);
  state.currentYear = date.getFullYear();
  state.currentMonth = date.getMonth() + 1;
  state.selectedCategoryFilter = null;
}

export function getMonthTransactions() {
  const mId = getCurrentMonthId();
  return state.transactions.filter((t) => t.monthId === mId);
}

export function getTotalPlannedBudget() {
  return Object.values(state.categoryLimits).reduce((acc, v) => acc + Number(v || 0), 0);
}

function persistLocal() {
  saveLocalData(state);
}

async function syncMutation(action, payload, onSyncChange) {
  const url = state.settings.appsScriptUrl?.trim();
  if (!url) {
    state.syncStatus = 'local';
    onSyncChange?.();
    return;
  }

  // Enquanto a estrutura de colunas da aba "Dez" está sendo definida,
  // mantemos as alterações salvas localmente sem enviar ações ainda não mapeadas.
  if (action !== 'ensureSheet' && action !== 'appendRow') {
    onSyncChange?.();
    return;
  }

  state.syncStatus = 'syncing';
  onSyncChange?.();

  try {
    await postToSheets(url, action, payload);
    state.syncStatus = 'synced';
    state.lastSyncAt = new Date();
  } catch (err) {
    console.error('[Finze Sync]', err);
    state.syncStatus = 'error';
  } finally {
    onSyncChange?.();
  }
}

export async function syncWithSheets(onSyncChange) {
  const url = state.settings.appsScriptUrl?.trim();
  if (!url) {
    state.syncStatus = 'local';
    onSyncChange?.();
    return { ok: false, reason: 'no_url' };
  }

  state.syncStatus = 'syncing';
  onSyncChange?.();

  try {
    const res = await fetchFromSheets(url);
    if (res.data) {
      if (Array.isArray(res.data.transactions)) {
        state.transactions = res.data.transactions;
      }
      if (res.data.categoryLimits && Object.keys(res.data.categoryLimits).length > 0) {
        state.categoryLimits = res.data.categoryLimits;
      }
      if (Array.isArray(res.data.wallets) && res.data.wallets.length > 0) {
        state.wallets = res.data.wallets;
      }
      persistLocal();
    }
    state.syncStatus = 'synced';
    state.lastSyncAt = new Date();
    onSyncChange?.();
    return { ok: true };
  } catch (err) {
    console.error('[Finze Sync GET]', err);
    state.syncStatus = 'error';
    onSyncChange?.();
    return { ok: false, error: err.message };
  }
}

export function addTransaction(txData, onSyncChange) {
  const dateStr = txData.date || new Date().toISOString().slice(0, 10);
  const monthId = dateStr.slice(0, 7);
  const newTx = {
    id: `tx_${Date.now()}`,
    monthId,
    date: dateStr,
    title: txData.title.trim(),
    category: txData.category,
    method: txData.method,
    amount: Number(txData.amount),
    type: txData.type,
    status: txData.status,
  };

  state.transactions.unshift(newTx);
  persistLocal();
  syncMutation('addTransaction', newTx, onSyncChange);
  return newTx;
}

export function toggleTransactionStatus(id, onSyncChange) {
  const tx = state.transactions.find((t) => String(t.id) === String(id));
  if (!tx) return null;
  tx.status = tx.status === 'paid' ? 'pending' : 'paid';
  persistLocal();
  syncMutation('updateTransactionStatus', { id: tx.id, status: tx.status }, onSyncChange);
  return tx;
}

export function removeTransaction(id, onSyncChange) {
  state.transactions = state.transactions.filter((t) => String(t.id) !== String(id));
  persistLocal();
  syncMutation('deleteTransaction', { id }, onSyncChange);
}

export function updateCategoryLimit(category, value, onSyncChange) {
  state.categoryLimits[category] = Number(value);
  persistLocal();
  syncMutation('upsertBudget', { category, limit: Number(value) }, onSyncChange);
}

export function updateWalletBalance(walletId, balance, onSyncChange) {
  const wallet = state.wallets.find((w) => w.id === walletId);
  if (!wallet) return null;
  wallet.balance = Number(balance);
  persistLocal();
  syncMutation('upsertWallet', wallet, onSyncChange);
  return wallet;
}

export function updateUserSettings(newSettings) {
  state.settings = {
    ...state.settings,
    ...newSettings,
  };
  saveSettings(state.settings);
  state.syncStatus = state.settings.appsScriptUrl?.trim() ? 'idle' : 'local';
}

export function restoreDemoData() {
  const seed = resetLocalData();
  state.categoryLimits = seed.categoryLimits;
  state.wallets = seed.wallets;
  state.transactions = seed.transactions;
}
