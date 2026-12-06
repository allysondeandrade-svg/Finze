// ============================================================================
// Finze — Estado Global e Regras de Negócio
// ============================================================================

import { MONTH_NAMES } from './config.js?v=38';
import {
  loadLocalData,
  saveLocalData,
  loadSettings,
  saveSettings,
  fetchFromSheets,
  postToSheets,
  resetLocalData,
} from './api.js?v=38';

function makeUniqueId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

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
  expandedCardIds: {},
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
  cards: initialData.cards,
  cardItems: initialData.cardItems,
  fixedExpenses: initialData.fixedExpenses,
  cardPaidByMonth: initialData.cardPaidByMonth || {},
  fixedExpensePaidByMonth: initialData.fixedExpensePaidByMonth || {},
  transactions: initialData.transactions,
};

export function getCurrentMonthId() {
  return `${state.currentYear}-${String(state.currentMonth).padStart(2, '0')}`;
}

export function getPreviousMonthId() {
  const prev = new Date(state.currentYear, state.currentMonth - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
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
      if (Array.isArray(res.data.transactions) && res.data.transactions.length > 0) {
        state.transactions = res.data.transactions;
      }
      if (res.data.categoryLimits && Object.keys(res.data.categoryLimits).length > 0) {
        state.categoryLimits = { ...state.categoryLimits, ...res.data.categoryLimits };
      }
      if (Array.isArray(res.data.cards) && res.data.cards.length > 0) {
        const byId = Object.fromEntries(res.data.cards.map((c) => [c.id, c]));
        state.cards = state.cards.map((c) => (byId[c.id] ? { ...c, ...byId[c.id] } : c));
        res.data.cards.forEach((c) => {
          if (!state.cards.some((existing) => existing.id === c.id)) {
            state.cards.push(c);
          }
        });
        state.cards.sort((a, b) => Number(a.dueDay || 1) - Number(b.dueDay || 1));
      }
      if (Array.isArray(res.data.cardItems) && res.data.cardItems.length > 0) {
        state.cardItems = res.data.cardItems;
      }
      if (Array.isArray(res.data.fixedExpenses) && res.data.fixedExpenses.length > 0) {
        state.fixedExpenses = res.data.fixedExpenses;
      }
      if (res.data.cardPaidByMonth && Object.keys(res.data.cardPaidByMonth).length > 0) {
        state.cardPaidByMonth = res.data.cardPaidByMonth;
      }
      if (res.data.fixedExpensePaidByMonth && Object.keys(res.data.fixedExpensePaidByMonth).length > 0) {
        state.fixedExpensePaidByMonth = res.data.fixedExpensePaidByMonth;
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
    id: makeUniqueId('tx'),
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

export function updateTransaction(id, txData, onSyncChange) {
  const tx = state.transactions.find((t) => String(t.id) === String(id));
  if (!tx) return null;

  const dateStr = txData.date || tx.date || new Date().toISOString().slice(0, 10);
  tx.monthId = dateStr.slice(0, 7);
  tx.date = dateStr;
  tx.title = txData.title.trim();
  tx.category = txData.category;
  tx.method = txData.method;
  tx.amount = Number(txData.amount);
  tx.type = txData.type;
  tx.status = txData.status;

  persistLocal();
  syncMutation('addTransaction', tx, onSyncChange);
  return tx;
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

function monthDiff(fromMonthId, toMonthId) {
  if (!fromMonthId || !toMonthId) return 0;
  const [fy, fm] = fromMonthId.split('-').map(Number);
  const [ty, tm] = toMonthId.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function getCardItemsForMonth(cardId, targetMonthId) {
  const result = [];

  for (const item of state.cardItems) {
    if (item.cardId !== cardId) continue;

    const startMonth = item.startMonthId || item.monthId;
    const diff = monthDiff(startMonth, targetMonthId);
    const billingType = item.billingType || 'pontual';

    if (billingType === 'pontual') {
      if (diff === 0) {
        result.push({
          ...item,
          displayInstallment: item.installment || 'À vista',
        });
      }
    } else if (billingType === 'assinatura') {
      if (diff >= 0) {
        result.push({
          ...item,
          displayInstallment: 'Assinatura',
        });
      }
    } else if (billingType === 'parcelado') {
      const startInst = Math.max(1, Number(item.startInstallment || 1));
      const totalInst = Math.max(startInst, Number(item.totalInstallments || 2));
      const currentInst = startInst + diff;
      if (diff >= 0 && currentInst <= totalInst) {
        result.push({
          ...item,
          displayInstallment: `${currentInst}/${totalInst}`,
        });
      }
    }
  }

  return result;
}

export function getCardItemsForCurrentMonth(cardId) {
  return getCardItemsForMonth(cardId, getCurrentMonthId());
}

export function getCardTotalForCurrentMonth(cardId) {
  return getCardItemsForCurrentMonth(cardId).reduce((sum, item) => sum + Number(item.amount || 0), 0);
}

export function getAllCardsTotalForMonth(targetMonthId) {
  return state.cards.reduce(
    (sum, card) =>
      sum + getCardItemsForMonth(card.id, targetMonthId).reduce((s, item) => s + Number(item.amount || 0), 0),
    0
  );
}

export function getCardOwnerTotals(cardId) {
  const totals = {
    Allyson: 0,
    Elisangela: 0,
    'JBC ELETRO': 0,
  };
  getCardItemsForCurrentMonth(cardId).forEach((item) => {
    const key = item.owner && keyExists(totals, item.owner) ? item.owner : 'Allyson';
    totals[key] += Number(item.amount || 0);
  });
  return totals;
}

function keyExists(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function toggleCardExpanded(cardId) {
  state.expandedCardIds[cardId] = !state.expandedCardIds[cardId];
}

export function addCardItem(
  { cardId, description, amount, owner, billingType = 'pontual', startInstallment = 1, totalInstallments = 1 },
  onSyncChange
) {
  const currentMonthId = getCurrentMonthId();
  const safeStart = Math.max(1, parseInt(startInstallment, 10) || 1);
  const safeTotal = Math.max(safeStart, parseInt(totalInstallments, 10) || safeStart);

  const item = {
    id: makeUniqueId('ci'),
    cardId,
    monthId: currentMonthId,
    startMonthId: currentMonthId,
    description: description.trim(),
    amount: Number(amount),
    owner: owner || 'Allyson',
    billingType,
    startInstallment: billingType === 'parcelado' ? safeStart : 1,
    totalInstallments: billingType === 'parcelado' ? safeTotal : 1,
    installment:
      billingType === 'parcelado'
        ? `${safeStart}/${safeTotal}`
        : billingType === 'assinatura'
          ? 'Assinatura'
          : 'À vista',
  };
  state.cardItems.unshift(item);
  persistLocal();
  syncMutation('addCardItem', item, onSyncChange);
  return item;
}

export function updateCardItem(
  itemId,
  { description, amount, owner, billingType = 'pontual', startInstallment = 1, totalInstallments = 1 },
  onSyncChange
) {
  const item = state.cardItems.find((i) => String(i.id) === String(itemId));
  if (!item) return null;

  const safeStart = Math.max(1, parseInt(startInstallment, 10) || 1);
  const safeTotal = Math.max(safeStart, parseInt(totalInstallments, 10) || safeStart);

  item.description = description.trim();
  item.amount = Number(amount);
  item.owner = owner || 'Allyson';
  item.billingType = billingType;
  item.startInstallment = billingType === 'parcelado' ? safeStart : 1;
  item.totalInstallments = billingType === 'parcelado' ? safeTotal : 1;
  item.installment =
    billingType === 'parcelado'
      ? `${safeStart}/${safeTotal}`
      : billingType === 'assinatura'
        ? 'Assinatura'
        : 'À vista';

  persistLocal();
  syncMutation('addCardItem', item, onSyncChange);
  return item;
}

export function removeCardItem(itemId, onSyncChange) {
  state.cardItems = state.cardItems.filter((item) => String(item.id) !== String(itemId));
  persistLocal();
  syncMutation('deleteCardItem', { id: itemId }, onSyncChange);
}

export function getFixedExpensesForMonth(targetMonthId) {
  return state.fixedExpenses
    .filter((item) => {
      const startOk = monthDiff(item.startMonthId || '2000-01', targetMonthId) >= 0;
      const notDeleted = !item.deletedFromMonthId || monthDiff(targetMonthId, item.deletedFromMonthId) > 0;
      return startOk && notDeleted;
    })
    .sort((a, b) => Number(a.dueDay || 1) - Number(b.dueDay || 1));
}

export function getFixedExpensesForCurrentMonth() {
  return getFixedExpensesForMonth(getCurrentMonthId());
}

export function getFixedExpensesTotalForMonth(targetMonthId) {
  return getFixedExpensesForMonth(targetMonthId).reduce((sum, item) => sum + Number(item.amount || 0), 0);
}

export function getFixedExpensesTotalForCurrentMonth() {
  return getFixedExpensesTotalForMonth(getCurrentMonthId());
}

export function addFixedExpense({ dueDay, name, amount }, onSyncChange) {
  const currentMonthId = getCurrentMonthId();
  const safeDay = Math.max(1, Math.min(31, parseInt(dueDay, 10) || 1));
  const item = {
    id: makeUniqueId('fexp'),
    dueDay: safeDay,
    name: name.trim(),
    amount: Number(amount),
    startMonthId: currentMonthId,
  };
  state.fixedExpenses.push(item);
  persistLocal();
  syncMutation('addFixedExpense', item, onSyncChange);
  return item;
}

export function removeFixedExpense(expenseId, onSyncChange) {
  const idx = state.fixedExpenses.findIndex((item) => String(item.id) === String(expenseId));
  if (idx === -1) return;

  const item = state.fixedExpenses[idx];
  const currentMonthId = getCurrentMonthId();
  const isHardDelete = monthDiff(item.startMonthId || '2000-01', currentMonthId) <= 0;

  if (isHardDelete) {
    state.fixedExpenses.splice(idx, 1);
  } else {
    item.deletedFromMonthId = currentMonthId;
  }

  persistLocal();
  syncMutation(
    'deleteFixedExpense',
    { id: expenseId, monthId: currentMonthId, hardDelete: isHardDelete, expense: item },
    onSyncChange
  );
}

export function isCardPaidInCurrentMonth(cardId) {
  const mId = getCurrentMonthId();
  return Boolean(state.cardPaidByMonth?.[mId]?.[cardId]);
}

export function toggleCardPaidInCurrentMonth(cardId, onSyncChange) {
  const mId = getCurrentMonthId();
  if (!state.cardPaidByMonth[mId]) state.cardPaidByMonth[mId] = {};
  const next = !state.cardPaidByMonth[mId][cardId];
  state.cardPaidByMonth[mId][cardId] = next;
  persistLocal();
  const card = state.cards.find((c) => String(c.id) === String(cardId));
  syncMutation('toggleCardPaid', { id: cardId, monthId: mId, paid: next, card }, onSyncChange);
  return next;
}

export function updateCardMeta(cardId, { name, dueDay }, onSyncChange) {
  const card = state.cards.find((c) => String(c.id) === String(cardId));
  if (!card) return null;
  if (name && name.trim()) card.name = name.trim();
  const parsedDay = parseInt(dueDay, 10);
  if (!isNaN(parsedDay)) card.dueDay = Math.max(1, Math.min(31, parsedDay));
  state.cards.sort((a, b) => Number(a.dueDay || 1) - Number(b.dueDay || 1));
  persistLocal();
  syncMutation('upsertCard', card, onSyncChange);
  return card;
}

export function isFixedExpensePaidInCurrentMonth(expenseId) {
  const mId = getCurrentMonthId();
  return Boolean(state.fixedExpensePaidByMonth?.[mId]?.[expenseId]);
}

export function toggleFixedExpensePaidInCurrentMonth(expenseId, onSyncChange) {
  const mId = getCurrentMonthId();
  if (!state.fixedExpensePaidByMonth[mId]) state.fixedExpensePaidByMonth[mId] = {};
  const next = !state.fixedExpensePaidByMonth[mId][expenseId];
  state.fixedExpensePaidByMonth[mId][expenseId] = next;
  persistLocal();
  const expense = state.fixedExpenses.find((e) => String(e.id) === String(expenseId));
  syncMutation('toggleFixedExpensePaid', { id: expenseId, monthId: mId, paid: next, expense }, onSyncChange);
  return next;
}

export function updateFixedExpenseMeta(expenseId, { name, dueDay, amount }, onSyncChange) {
  const item = state.fixedExpenses.find((e) => String(e.id) === String(expenseId));
  if (!item) return null;
  if (name && name.trim()) item.name = name.trim();
  const parsedDay = parseInt(dueDay, 10);
  if (!isNaN(parsedDay)) item.dueDay = Math.max(1, Math.min(31, parsedDay));
  if (amount !== undefined && !isNaN(Number(amount)) && Number(amount) >= 0) {
    item.amount = Number(amount);
  }
  persistLocal();
  syncMutation('updateFixedExpense', item, onSyncChange);
  return item;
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
  state.cards = seed.cards;
  state.cardItems = seed.cardItems;
  state.fixedExpenses = seed.fixedExpenses;
  state.cardPaidByMonth = {};
  state.fixedExpensePaidByMonth = {};
  state.transactions = seed.transactions;
}
