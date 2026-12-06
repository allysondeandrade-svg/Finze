// ============================================================================
// Finze — Controlador Principal (Eventos, Navegação, Modais e Tema)
// ============================================================================

import { APP_CONFIG } from './config.js?v=38';
import {
  state,
  shiftMonth,
  addTransaction,
  updateTransaction,
  toggleTransactionStatus,
  removeTransaction,
  updateCategoryLimit,
  toggleCardExpanded,
  addCardItem,
  updateCardItem,
  removeCardItem,
  addFixedExpense,
  removeFixedExpense,
  toggleCardPaidInCurrentMonth,
  updateCardMeta,
  toggleFixedExpensePaidInCurrentMonth,
  updateFixedExpenseMeta,
  updateUserSettings,
  syncWithSheets,
  restoreDemoData,
} from './store.js?v=38';
import {
  renderAll,
  renderDonutAndCategories,
  renderHomeTransactions,
  renderGroupedTransactions,
  renderFixedExpensesTab,
  renderCardsTab,
  renderSyncBadge,
  applyPrivacyMode,
} from './ui.js?v=38';
import { parseInvoiceFile } from './pdfParser.js?v=38';

let toastTimeout = null;
let editingTxId = null;
let currentEditAction = null;
let activeCardIdForModal = null;
let editingCardItemId = null;
let selectedCardOwner = 'Allyson';
let selectedCardBillingType = 'pontual';

// ==================== MÁSCARA MONETÁRIA (R$ 0,00) ====================
function formatBRLNumber(num) {
  return Number(num || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function parseCurrencyInput(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10) / 100;
}

function formatCurrencyInput(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return formatBRLNumber(parseInt(digits, 10) / 100);
}

function bindCurrencyInputs() {
  document.querySelectorAll('.currency-input').forEach((input) => {
    input.addEventListener('input', () => {
      input.value = formatCurrencyInput(input.value);
    });
  });
}

// ==================== TOAST ====================
function showToast(msg) {
  const toast = document.getElementById('inAppToast');
  document.getElementById('toastText').textContent = msg;
  toast.classList.remove('opacity-0', '-translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2400);
}

// ==================== TEMA CLARO / ESCURO ====================
function initTheme() {
  const saved = localStorage.getItem(APP_CONFIG.storageKeys.theme);
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = saved ? saved === 'dark' : prefersDark;

  document.documentElement.classList.toggle('dark', shouldBeDark);
  document.documentElement.classList.toggle('light', !shouldBeDark);
  updateThemeButtonLabel(shouldBeDark);
}

function updateThemeButtonLabel(isDark) {
  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.title = isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro';
  }
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  document.documentElement.classList.toggle('light', !isDark);
  localStorage.setItem(APP_CONFIG.storageKeys.theme, isDark ? 'dark' : 'light');
  updateThemeButtonLabel(isDark);
  if (window.lucide) window.lucide.createIcons();
}

// ==================== NAVEGAÇÃO DE ABAS ====================
function switchTab(tabName) {
  state.activeTab = tabName;
  ['inicio', 'lancamentos', 'orcamentos', 'despesas', 'cartoes', 'resumo-cartoes', 'pagamentos-futuros'].forEach((t) => {
    const el = document.getElementById(`tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== tabName);
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('text-finze-600', active);
    btn.classList.toggle('dark:text-finze-300', active);
    btn.classList.toggle('text-slate-400', !active);
    btn.classList.toggle('dark:text-slate-500', !active);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.lucide) window.lucide.createIcons();
}

// ==================== BOTTOM SHEET: NOVA ANOTAÇÃO ====================
function openAddModal(txToEdit = null) {
  const modal = document.getElementById('addTxModal');
  const backdrop = document.getElementById('modalBackdrop');
  const panel = document.getElementById('modalPanel');
  const titleEl = document.getElementById('addTxModalTitle');
  const dateInput = document.getElementById('txDate');

  if (txToEdit) {
    editingTxId = txToEdit.id;
    if (titleEl) titleEl.textContent = 'Editar Lançamento';
    setTxType(txToEdit.type || 'expense');
    document.getElementById('txAmount').value = formatBRLNumber(txToEdit.amount || 0);
    document.getElementById('txTitle').value = txToEdit.title || '';
    if (txToEdit.type !== 'income') {
      setSelectedTxCategory(txToEdit.category || 'Comida');
    }
    setSelectedTxMethod(txToEdit.method || 'Pix');
    setSelectedTxStatus(txToEdit.status || 'paid');
    dateInput.value = txToEdit.date || new Date().toISOString().slice(0, 10);
  } else {
    editingTxId = null;
    if (titleEl) titleEl.textContent = 'Novo Lançamento';
    document.getElementById('transactionForm').reset();
    setTxType('expense');
    setSelectedTxCategory('Comida');
    setSelectedTxMethod('Pix');
    setSelectedTxStatus('paid');
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  modal.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
  requestAnimationFrame(() => {
    backdrop.classList.remove('opacity-0');
    panel.classList.remove('translate-y-full');
  });
}

function closeAddModal() {
  const modal = document.getElementById('addTxModal');
  const backdrop = document.getElementById('modalBackdrop');
  const panel = document.getElementById('modalPanel');

  editingTxId = null;
  backdrop.classList.add('opacity-0');
  panel.classList.add('translate-y-full');
  setTimeout(() => modal.classList.add('hidden'), 280);
}

function setSelectedTxCategory(cat) {
  const input = document.getElementById('txCategory');
  if (input) input.value = cat;

  document.querySelectorAll('.tx-cat-btn').forEach((btn) => {
    const active = btn.dataset.txCategory === cat;
    btn.className = active
      ? 'tx-cat-btn flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl border border-finze-500 bg-finze-600 text-white shadow-sm transition'
      : 'tx-cat-btn flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl border border-slate-200 dark:border-[#1c3840] bg-slate-50 dark:bg-[#081316] text-slate-600 dark:text-slate-300 hover:border-finze-400 transition';
  });
}

function setSelectedTxMethod(method) {
  const input = document.getElementById('txMethod');
  if (input) input.value = method;

  document.querySelectorAll('.tx-method-btn').forEach((btn) => {
    const active = btn.dataset.txMethod === method;
    btn.className = active
      ? 'tx-method-btn flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl border border-finze-500 bg-finze-600 text-white shadow-sm transition'
      : 'tx-method-btn flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl border border-slate-200 dark:border-[#1c3840] bg-slate-50 dark:bg-[#081316] text-slate-600 dark:text-slate-300 hover:border-finze-400 transition';
  });
}

function setSelectedTxStatus(status) {
  const input = document.getElementById('txStatus');
  if (input) input.value = status;

  document.querySelectorAll('.tx-status-btn').forEach((btn) => {
    const isThis = btn.dataset.txStatus === status;
    if (isThis && status === 'paid') {
      btn.className =
        'tx-status-btn py-2 rounded-2xl border border-emerald-500 bg-emerald-600 text-white text-xs font-bold shadow-sm transition';
    } else if (isThis && status === 'pending') {
      btn.className =
        'tx-status-btn py-2 rounded-2xl border border-amber-500 bg-amber-500 text-white text-xs font-bold shadow-sm transition';
    } else {
      btn.className =
        'tx-status-btn py-2 rounded-2xl border border-slate-200 dark:border-[#1c3840] bg-slate-50 dark:bg-[#081316] text-slate-600 dark:text-slate-300 text-xs font-bold hover:border-finze-400 transition';
    }
  });
}

function setTxType(type) {
  state.newTxType = type;
  const expBtn = document.getElementById('typeExpenseBtn');
  const incBtn = document.getElementById('typeIncomeBtn');
  const catWrap = document.getElementById('txCategoryPickerWrap');
  const catInput = document.getElementById('txCategory');

  if (type === 'expense') {
    expBtn.className = 'py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#0d1c21] text-rose-600 dark:text-rose-400 shadow-sm transition';
    incBtn.className = 'py-2 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 transition';
    if (catWrap) catWrap.classList.remove('hidden');
    if (!catInput.value || catInput.value === 'Renda') {
      setSelectedTxCategory('Comida');
    } else {
      setSelectedTxCategory(catInput.value);
    }
  } else {
    incBtn.className = 'py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#0d1c21] text-emerald-600 dark:text-emerald-400 shadow-sm transition';
    expBtn.className = 'py-2 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 transition';
    if (catWrap) catWrap.classList.add('hidden');
    if (catInput) catInput.value = 'Renda';
  }
}

// ==================== MODAL ITEM DE FATURA DO CARTÃO ====================
const OWNER_STYLES = {
  Allyson: { bg: '#15803d', border: '#15803d' },
  Elisangela: { bg: '#7c3aed', border: '#7c3aed' },
  SPLIT: { bg: 'linear-gradient(90deg, #15803d 50%, #7c3aed 50%)', border: '#45818e' },
  'JBC ELETRO': { bg: '#ca8a04', border: '#ca8a04' },
};

function splitAmountInHalf(amount) {
  const half1 = Math.round((Number(amount) / 2) * 100) / 100;
  const half2 = Math.round((Number(amount) - half1) * 100) / 100;
  return [half1, half2];
}

function setSelectedCardOwner(owner) {
  selectedCardOwner = OWNER_STYLES[owner] ? owner : 'Allyson';
  document.querySelectorAll('.card-owner-btn').forEach((btn) => {
    const isSelected = btn.dataset.owner === selectedCardOwner;
    const style = OWNER_STYLES[btn.dataset.owner];
    if (isSelected) {
      btn.style.background = style.bg;
      btn.style.borderColor = style.border;
      btn.style.color = '#ffffff';
      const dot = btn.querySelector('span:first-child');
      if (dot) dot.style.background = '#ffffff';
    } else {
      btn.style.background = '';
      btn.style.borderColor = '';
      btn.style.color = '';
      btn.className = 'card-owner-btn py-2 px-2 rounded-xl text-[11px] font-bold border border-slate-200 dark:border-[#1c3840] bg-slate-50 dark:bg-[#081316] text-slate-700 dark:text-slate-200 transition flex items-center justify-center gap-1.5';
      const dot = btn.querySelector('span:first-child');
      if (dot) dot.style.background = style.bg;
    }
  });
}

function setSelectedCardBillingType(billingType) {
  selectedCardBillingType = ['pontual', 'assinatura', 'parcelado'].includes(billingType)
    ? billingType
    : 'pontual';

  document.querySelectorAll('.card-billing-btn').forEach((btn) => {
    const isSelected = btn.dataset.billing === selectedCardBillingType;
    btn.className = isSelected
      ? 'card-billing-btn py-2 px-2 rounded-xl text-[11px] font-bold border border-finze-600 bg-finze-600 text-white transition flex items-center justify-center gap-1.5 shadow-sm'
      : 'card-billing-btn py-2 px-2 rounded-xl text-[11px] font-bold border border-slate-200 dark:border-[#1c3840] bg-slate-50 dark:bg-[#081316] text-slate-700 dark:text-slate-200 transition flex items-center justify-center gap-1.5';
  });

  const instFields = document.getElementById('cardInstallmentFields');
  if (instFields) {
    instFields.classList.toggle('hidden', selectedCardBillingType !== 'parcelado');
  }
}

function openAddCardItemModal(cardId, itemToEdit = null) {
  const card = state.cards.find((c) => c.id === cardId);
  if (!card) return;
  activeCardIdForModal = cardId;
  editingCardItemId = itemToEdit ? itemToEdit.id : null;

  document.getElementById('cardItemModalTitle').textContent = itemToEdit
    ? `Editar item — ${card.name}`
    : `Fatura ${card.name}`;
  document.getElementById('cardItemModalSubtitle').textContent = `Vencimento dia ${String(card.dueDay).padStart(2, '0')}`;
  document.getElementById('addCardItemForm').reset();

  const saveBtn = document.getElementById('saveCardItemBtn');
  if (saveBtn) saveBtn.textContent = itemToEdit ? 'Salvar' : 'Adicionar';

  const currInst = document.getElementById('cardItemCurrentInst');
  const totalInst = document.getElementById('cardItemTotalInst');

  if (itemToEdit) {
    document.getElementById('cardItemDesc').value = itemToEdit.description || '';
    document.getElementById('cardItemAmount').value = formatBRLNumber(itemToEdit.amount || 0);
    if (currInst) currInst.value = String(itemToEdit.startInstallment || 1);
    if (totalInst) totalInst.value = String(Math.max(2, itemToEdit.totalInstallments || 2));
    setSelectedCardOwner(itemToEdit.owner || 'Allyson');
    setSelectedCardBillingType(itemToEdit.billingType || 'pontual');
  } else {
    if (currInst) currInst.value = '1';
    if (totalInst) totalInst.value = '2';
    setSelectedCardOwner('Allyson');
    setSelectedCardBillingType('pontual');
  }

  document.getElementById('addCardItemModal').classList.remove('hidden');
  document.getElementById('cardItemDesc').focus();
  if (window.lucide) window.lucide.createIcons();
}

function closeAddCardItemModal() {
  document.getElementById('addCardItemModal').classList.add('hidden');
  activeCardIdForModal = null;
  editingCardItemId = null;
}

// ==================== MODAL EDIÇÃO MANUAL (ORÇAMENTO) ====================
function openEditBudgetCategory(cat) {
  currentEditAction = { kind: 'budget', key: cat };
  document.getElementById('editModalTitle').textContent = `Meta: ${cat}`;
  document.getElementById('editModalSubtitle').textContent = 'Defina o limite mensal planejado (R$):';
  document.getElementById('editModalInput').value = formatBRLNumber(state.categoryLimits[cat] ?? 0);
  document.getElementById('editValueModal').classList.remove('hidden');
  document.getElementById('editModalInput').focus();
  if (window.lucide) window.lucide.createIcons();
}

function closeEditModal() {
  document.getElementById('editValueModal').classList.add('hidden');
  currentEditAction = null;
}

// ==================== MODAL CONFIGURAÇÕES & GOOGLE SHEETS ====================
function openSettingsModal() {
  document.getElementById('settingsNameInput').value = state.settings.userName || '';
  document.getElementById('settingsScriptUrlInput').value = state.settings.appsScriptUrl || '';
  document.getElementById('openSheetLink').href = APP_CONFIG.spreadsheetUrl;
  document.getElementById('settingsModal').classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function closeSettingsModal() {
  document.getElementById('settingsModal').classList.add('hidden');
}

async function handleManualSync() {
  if (!state.settings.appsScriptUrl?.trim()) {
    openSettingsModal();
    showToast('Configure a URL do Apps Script para sincronizar');
    return;
  }

  const result = await syncWithSheets(renderSyncBadge);
  if (result.ok) {
    renderAll();
    showToast('Sincronizado com o Google Sheets!');
  } else {
    showToast('Não foi possível sincronizar. Verifique a URL.');
  }
}

// ==================== BINDING DE EVENTOS ====================
function bindEvents() {
  // Tema e Privacidade
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);
  document.getElementById('privacyToggle').addEventListener('click', () => {
    state.privacyMode = !state.privacyMode;
    document.getElementById('eyeIcon').setAttribute('data-lucide', state.privacyMode ? 'eye-off' : 'eye');
    applyPrivacyMode();
    if (window.lucide) window.lucide.createIcons();
  });

  // Configurações e Sync
  document.getElementById('openSettingsBtn').addEventListener('click', openSettingsModal);
  document.getElementById('syncStatusBtn').addEventListener('click', handleManualSync);
  document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsModal);

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const userName = document.getElementById('settingsNameInput').value.trim() || 'Você';
    const appsScriptUrl = document.getElementById('settingsScriptUrlInput').value.trim();

    updateUserSettings({ userName, appsScriptUrl });
    closeSettingsModal();
    renderAll();
    showToast('Configurações salvas!');

    if (appsScriptUrl) {
      await handleManualSync();
    }
  });

  document.getElementById('resetDemoDataBtn').addEventListener('click', () => {
    if (confirm('Deseja restaurar os dados locais de exemplo?')) {
      restoreDemoData();
      renderAll();
      closeSettingsModal();
      showToast('Dados de exemplo restaurados');
    }
  });

  // Seletor de mês
  document.getElementById('prevMonthBtn').addEventListener('click', () => {
    shiftMonth(-1);
    renderAll();
  });
  document.getElementById('nextMonthBtn').addEventListener('click', () => {
    shiftMonth(1);
    renderAll();
  });

  // Navegação inferior + links internos de aba
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Limpar filtro de categoria na Home
  document.getElementById('clearHomeCatFilter').addEventListener('click', () => {
    state.selectedCategoryFilter = null;
    renderDonutAndCategories();
    renderHomeTransactions();
    applyPrivacyMode();
    if (window.lucide) window.lucide.createIcons();
  });

  // Filtros da aba Lançamentos
  document.getElementById('searchTxInput').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderGroupedTransactions();
    applyPrivacyMode();
    if (window.lucide) window.lucide.createIcons();
  });

  document.querySelectorAll('.type-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filterType = btn.dataset.type;
      document.querySelectorAll('.type-pill').forEach((b) => {
        const active = b === btn;
        b.className = active
          ? 'type-pill px-3 py-1.5 rounded-full text-[11px] font-semibold bg-finze-600 text-white'
          : 'type-pill px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white dark:bg-[#0d1c21] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#183138]';
      });
      renderGroupedTransactions();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
    });
  });

  document.querySelectorAll('.status-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filterStatus = btn.dataset.status;
      document.querySelectorAll('.status-pill').forEach((b) => {
        const active = b === btn;
        b.className = active
          ? 'status-pill px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-finze-800 dark:bg-finze-200 text-white dark:text-finze-950'
          : 'status-pill px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-white dark:bg-[#0d1c21] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#183138]';
      });
      renderGroupedTransactions();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
    });
  });

  // Bottom Sheet: Nova Anotação
  document.getElementById('openAddModalBtn').addEventListener('click', () => openAddModal(null));
  document.getElementById('closeAddModalBtn').addEventListener('click', closeAddModal);
  document.getElementById('modalBackdrop').addEventListener('click', closeAddModal);
  document.getElementById('typeExpenseBtn').addEventListener('click', () => setTxType('expense'));
  document.getElementById('typeIncomeBtn').addEventListener('click', () => setTxType('income'));

  document.getElementById('transactionForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseCurrencyInput(document.getElementById('txAmount').value);
    const title = document.getElementById('txTitle').value.trim();
    const category = document.getElementById('txCategory').value;
    const method = document.getElementById('txMethod').value;
    const date = document.getElementById('txDate').value || new Date().toISOString().slice(0, 10);
    const status = document.getElementById('txStatus').value;

    if (!amount || amount <= 0 || !title) return;

    const txPayload = { amount, title, category, method, date, status, type: state.newTxType };
    const wasEditing = Boolean(editingTxId);
    if (wasEditing) {
      updateTransaction(editingTxId, txPayload, renderSyncBadge);
    } else {
      addTransaction(txPayload, renderSyncBadge);
    }

    e.target.reset();
    document.getElementById('txDate').value = new Date().toISOString().slice(0, 10);
    setTxType('expense');
    closeAddModal();
    renderAll();
    showToast(wasEditing ? 'Lançamento atualizado!' : 'Salvo no Finze!');
  });

  // Modal de item na fatura do cartão
  document.getElementById('closeCardItemModalBtn').addEventListener('click', closeAddCardItemModal);
  document.getElementById('cancelCardItemModalBtn').addEventListener('click', closeAddCardItemModal);
  document.querySelectorAll('.card-owner-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSelectedCardOwner(btn.dataset.owner));
  });
  document.querySelectorAll('.card-billing-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSelectedCardBillingType(btn.dataset.billing));
  });
  document.getElementById('addCardItemForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!activeCardIdForModal) return;
    const description = document.getElementById('cardItemDesc').value.trim();
    const amount = parseCurrencyInput(document.getElementById('cardItemAmount').value);
    const startInstallment = parseInt(document.getElementById('cardItemCurrentInst').value, 10) || 1;
    const totalInstallments = parseInt(document.getElementById('cardItemTotalInst').value, 10) || 2;
    if (!description || isNaN(amount) || amount <= 0) return;

    const basePayload = {
      cardId: activeCardIdForModal,
      description,
      amount,
      owner: selectedCardOwner,
      billingType: selectedCardBillingType,
      startInstallment,
      totalInstallments,
    };
    const wasEditing = Boolean(editingCardItemId);

    if (selectedCardOwner === 'SPLIT') {
      const [half1, half2] = splitAmountInHalf(amount);
      if (wasEditing) {
        updateCardItem(editingCardItemId, { ...basePayload, owner: 'Allyson', amount: half1 }, renderSyncBadge);
        addCardItem({ ...basePayload, owner: 'Elisangela', amount: half2 }, renderSyncBadge);
      } else {
        addCardItem({ ...basePayload, owner: 'Allyson', amount: half1 }, renderSyncBadge);
        addCardItem({ ...basePayload, owner: 'Elisangela', amount: half2 }, renderSyncBadge);
      }
    } else if (wasEditing) {
      updateCardItem(editingCardItemId, basePayload, renderSyncBadge);
    } else {
      addCardItem(basePayload, renderSyncBadge);
    }
    closeAddCardItemModal();
    renderAll();
    showToast(
      selectedCardOwner === 'SPLIT'
        ? 'Item dividido 50/50 entre Allyson e Elisangela!'
        : wasEditing
          ? 'Item da fatura atualizado!'
          : 'Item adicionado na fatura!'
    );
  });

  // Seletores de categoria, forma de pagamento e status no modal Novo Lançamento
  document.querySelectorAll('.tx-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSelectedTxCategory(btn.dataset.txCategory);
    });
  });
  setSelectedTxCategory('Comida');

  document.querySelectorAll('.tx-method-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSelectedTxMethod(btn.dataset.txMethod);
    });
  });
  setSelectedTxMethod('Pix');

  document.querySelectorAll('.tx-status-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSelectedTxStatus(btn.dataset.txStatus);
    });
  });
  setSelectedTxStatus('paid');

  // Modal de edição manual
  document.getElementById('closeEditModalBtn').addEventListener('click', closeEditModal);
  document.getElementById('cancelEditModalBtn').addEventListener('click', closeEditModal);
  document.getElementById('editBudgetTotalBtn').addEventListener('click', () => {
    openEditBudgetCategory('Comida');
  });

  // Modal de adicionar despesa fixa
  const openFixedExpenseModal = () => {
    document.getElementById('fixedExpenseForm').reset();
    document.getElementById('fixedExpenseDay').value = '30';
    document.getElementById('fixedExpenseModal').classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => document.getElementById('fixedExpenseName').focus(), 40);
  };
  const closeFixedExpenseModal = () => {
    document.getElementById('fixedExpenseModal').classList.add('hidden');
  };

  document.getElementById('openAddFixedExpenseBtn').addEventListener('click', openFixedExpenseModal);
  document.getElementById('closeFixedExpenseModalBtn').addEventListener('click', closeFixedExpenseModal);
  document.getElementById('cancelFixedExpenseModalBtn').addEventListener('click', closeFixedExpenseModal);
  document.getElementById('fixedExpenseForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const dueDay = parseInt(document.getElementById('fixedExpenseDay').value, 10);
    const name = document.getElementById('fixedExpenseName').value.trim();
    const amount = parseCurrencyInput(document.getElementById('fixedExpenseAmount').value);

    if (!name || isNaN(dueDay) || dueDay < 1 || dueDay > 31 || isNaN(amount) || amount <= 0) {
      showToast('Preencha dia, despesa e valor válidos');
      return;
    }

    addFixedExpense({ dueDay, name, amount }, renderSyncBadge);
    closeFixedExpenseModal();
    renderFixedExpensesTab();
    applyPrivacyMode();
    if (window.lucide) window.lucide.createIcons();
    showToast('Despesa adicionada!');
  });

  // Modal de cadastro em massa de fatura (planilha com cores e ícones)
  let currentBulkCardId = null;
  let currentBulkExpectedTotal = null;

  const updateBulkSummary = () => {
    const rows = document.querySelectorAll('#bulkCardRowsContainer .bulk-row');
    let count = 0;
    let total = 0;
    rows.forEach((row) => {
      const desc = row.querySelector('.bulk-desc')?.value.trim();
      const val = parseCurrencyInput(row.querySelector('.bulk-amount')?.value || '');
      if (desc && !isNaN(val) && val > 0) {
        count += 1;
        total += val;
      }
    });
    const summaryEl = document.getElementById('bulkCardSummaryText');
    if (summaryEl) {
      const totalFormatted = total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      let text = `${count} ${count === 1 ? 'item' : 'itens'} • ${totalFormatted}`;
      if (currentBulkExpectedTotal !== null) {
        const diff = Math.abs(total - currentBulkExpectedTotal);
        if (diff < 0.02) {
          text += ' ✓ Bate com a fatura';
          summaryEl.className = 'text-[11px] font-bold text-emerald-600 dark:text-emerald-400';
        } else {
          const expFmt = currentBulkExpectedTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
          text += ` (Fatura: ${expFmt})`;
          summaryEl.className = 'text-[11px] font-bold text-amber-600 dark:text-amber-400';
        }
      } else {
        summaryEl.className = 'text-[11px] font-semibold text-slate-600 dark:text-slate-300';
      }
      summaryEl.textContent = text;
    }
  };

  const createBulkRowElement = (initialData = null) => {
    const row = document.createElement('div');
    row.className =
      'bulk-row rounded-2xl bg-slate-50 dark:bg-[#081316] border border-slate-200/80 dark:border-[#1c3840] p-2 space-y-1.5';
    const initOwner = initialData?.owner || 'Allyson';
    const initType = initialData !== null ? (initialData.billingType ?? '') : 'pontual';
    const initStartInst = initialData?.startInstallment || 1;
    const initTotalInst = initialData?.totalInstallments || 2;
    const initDesc = initialData?.description || '';
    const initAmount = initialData?.amount ? formatBRLNumber(initialData.amount) : '';

    row.dataset.owner = initOwner;
    row.dataset.billingType = initType;

    const btnClass = (active) =>
      active
        ? 'bulk-type-btn px-2 py-1 rounded-lg bg-finze-600 text-white text-[10px] font-bold flex items-center gap-1 transition'
        : 'bulk-type-btn px-2 py-1 rounded-lg bg-white dark:bg-[#0d1c21] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#183138] text-[10px] font-bold flex items-center gap-1 transition';

    row.innerHTML = `
      <div class="flex items-center gap-2 flex-wrap">
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-bulk-owner="Allyson" title="Allyson" class="bulk-owner-dot w-5 h-5 rounded-full ${initOwner === 'Allyson' ? 'ring-2 ring-offset-1 ring-white dark:ring-offset-[#081316]' : 'opacity-40 hover:opacity-80'} transition" style="background:#15803d"></button>
          <button type="button" data-bulk-owner="Elisangela" title="Elisangela" class="bulk-owner-dot w-5 h-5 rounded-full ${initOwner === 'Elisangela' ? 'ring-2 ring-offset-1 ring-white dark:ring-offset-[#081316]' : 'opacity-40 hover:opacity-80'} transition" style="background:#7c3aed"></button>
          <button type="button" data-bulk-owner="SPLIT" title="Dividir 50/50 (Allyson & Elisangela)" class="bulk-owner-dot w-5 h-5 rounded-full ${initOwner === 'SPLIT' ? 'ring-2 ring-offset-1 ring-white dark:ring-offset-[#081316]' : 'opacity-40 hover:opacity-80'} transition" style="background:linear-gradient(90deg,#15803d 50%,#7c3aed 50%)"></button>
          <button type="button" data-bulk-owner="JBC ELETRO" title="JBC ELETRO" class="bulk-owner-dot w-5 h-5 rounded-full ${initOwner === 'JBC ELETRO' ? 'ring-2 ring-offset-1 ring-white dark:ring-offset-[#081316]' : 'opacity-40 hover:opacity-80'} transition" style="background:#ca8a04"></button>
        </div>

        <span class="w-px h-5 bg-slate-200 dark:bg-[#1c3840] shrink-0"></span>

        <div class="flex items-center gap-1 flex-wrap">
          <button type="button" data-bulk-type="pontual" title="Pontual" class="${btnClass(initType === 'pontual')}">
            <i data-lucide="pin" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" data-bulk-type="assinatura" title="Assinatura" class="${btnClass(initType === 'assinatura')}">
            <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" data-bulk-type="parcelado" title="Parcelado" class="${btnClass(initType === 'parcelado')}">
            <i data-lucide="credit-card" class="w-3.5 h-3.5"></i>
          </button>

          <div class="bulk-parcel-wrap ${initType === 'parcelado' ? 'flex' : 'hidden'} items-center gap-1 ml-1">
            <input type="number" min="1" max="60" value="${initStartInst}" class="bulk-start-inst w-10 px-1.5 py-0.5 rounded-lg bg-white dark:bg-[#0d1c21] border border-slate-200 dark:border-[#183138] text-[11px] font-bold text-center text-slate-900 dark:text-white" />
            <span class="text-[10px] text-slate-400">/</span>
            <input type="number" min="2" max="60" value="${initTotalInst}" class="bulk-total-inst w-10 px-1.5 py-0.5 rounded-lg bg-white dark:bg-[#0d1c21] border border-slate-200 dark:border-[#183138] text-[11px] font-bold text-center text-slate-900 dark:text-white" />
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1.5">
        <input type="text" placeholder="Descrição..." class="bulk-desc flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0d1c21] border border-slate-200/80 dark:border-[#183138] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-finze-400" />

        <input type="text" inputmode="numeric" autocomplete="off" placeholder="R$ 00,00" class="bulk-amount w-28 shrink-0 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0d1c21] border border-slate-200/80 dark:border-[#183138] text-xs font-display font-bold text-right text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-finze-400" />

        <button type="button" class="bulk-remove-row w-6 h-6 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition shrink-0" title="Remover linha">
          <i data-lucide="x" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;

    row.querySelector('.bulk-desc').value = initDesc;
    row.querySelector('.bulk-amount').value = initAmount;

    // Cor do responsável
    row.querySelectorAll('.bulk-owner-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        row.dataset.owner = dot.dataset.bulkOwner;
        row.querySelectorAll('.bulk-owner-dot').forEach((d) => {
          const active = d.dataset.bulkOwner === row.dataset.owner;
          d.classList.toggle('ring-2', active);
          d.classList.toggle('ring-offset-1', active);
          d.classList.toggle('ring-white', active);
          d.classList.toggle('opacity-40', !active);
        });
      });
    });

    // Ícone do tipo (Pontual / Assinatura / Parcelado)
    const parcelWrap = row.querySelector('.bulk-parcel-wrap');
    row.querySelectorAll('.bulk-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.bulkType;
        row.dataset.billingType = type;
        row.querySelectorAll('.bulk-type-btn').forEach((b) => {
          const active = b.dataset.bulkType === type;
          b.className = active
            ? 'bulk-type-btn px-2 py-1 rounded-lg bg-finze-600 text-white text-[10px] font-bold flex items-center gap-1 transition'
            : 'bulk-type-btn px-2 py-1 rounded-lg bg-white dark:bg-[#0d1c21] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#183138] text-[10px] font-bold flex items-center gap-1 transition';
        });
        if (type === 'parcelado') {
          parcelWrap.classList.remove('hidden');
          parcelWrap.classList.add('flex');
        } else {
          parcelWrap.classList.add('hidden');
          parcelWrap.classList.remove('flex');
        }
      });
    });

    // Máscara de moeda no input de valor
    const amountInput = row.querySelector('.bulk-amount');
    amountInput.addEventListener('input', (e) => {
      e.target.value = formatCurrencyInput(e.target.value);
      updateBulkSummary();
    });

    row.querySelector('.bulk-desc').addEventListener('input', updateBulkSummary);
    row.querySelector('.bulk-remove-row').addEventListener('click', () => {
      row.remove();
      updateBulkSummary();
    });

    return row;
  };

  const appendBulkRows = (count = 5) => {
    const container = document.getElementById('bulkCardRowsContainer');
    for (let i = 0; i < count; i++) {
      container.appendChild(createBulkRowElement());
    }
    if (window.lucide) window.lucide.createIcons();
    updateBulkSummary();
  };

  const openBulkCardItemsModal = (cardId, prefilledItems = null) => {
    const card = state.cards.find((c) => String(c.id) === String(cardId));
    if (!card) return;
    currentBulkCardId = card.id;
    currentBulkExpectedTotal =
      prefilledItems && typeof prefilledItems.expectedTotal === 'number' ? prefilledItems.expectedTotal : null;
    document.getElementById('bulkCardModalTitle').textContent = prefilledItems
      ? `Fatura PDF — ${card.name}`
      : `Cadastro em massa — ${card.name}`;
    const container = document.getElementById('bulkCardRowsContainer');
    container.innerHTML = '';
    if (Array.isArray(prefilledItems) && prefilledItems.length > 0) {
      prefilledItems.forEach((item) => container.appendChild(createBulkRowElement(item)));
      updateBulkSummary();
    } else {
      appendBulkRows(5);
    }
    document.getElementById('bulkCardItemsModal').classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
  };

  // Upload de PDF da fatura
  let pendingPdfCardId = null;
  const pdfInput = document.getElementById('cardPdfFileInput');
  if (pdfInput) {
    pdfInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      const cardId = pendingPdfCardId;
      e.target.value = '';
      if (!file || !cardId) return;

      showToast('Lendo fatura...');
      try {
        const items = await parseInvoiceFile(file);
        if (!items.length) {
          showToast('Nenhum lançamento encontrado nesta fatura');
          return;
        }
        openBulkCardItemsModal(cardId, items);
        showToast(`${items.length} ${items.length === 1 ? 'item encontrado' : 'itens encontrados'} na fatura!`);
      } catch (err) {
        console.error('[Finze Fatura]', err);
        showToast('Erro ao ler o arquivo da fatura');
      }
    });
  }

  const closeBulkCardItemsModal = () => {
    document.getElementById('bulkCardItemsModal').classList.add('hidden');
    currentBulkCardId = null;
  };

  document.getElementById('closeBulkCardModalBtn').addEventListener('click', closeBulkCardItemsModal);
  document.getElementById('cancelBulkCardModalBtn').addEventListener('click', closeBulkCardItemsModal);
  document.getElementById('addBulkCardRowsBtn').addEventListener('click', () => appendBulkRows(5));
  document.getElementById('saveBulkCardModalBtn').addEventListener('click', () => {
    if (!currentBulkCardId) return;
    const rows = document.querySelectorAll('#bulkCardRowsContainer .bulk-row');
    let added = 0;

    rows.forEach((row) => {
      const description = row.querySelector('.bulk-desc')?.value.trim();
      const amount = parseCurrencyInput(row.querySelector('.bulk-amount')?.value || '');
      if (!description || isNaN(amount) || amount <= 0) return;

      const owner = row.dataset.owner || 'Allyson';
      const billingType = row.dataset.billingType || 'pontual';
      const startInstallment = parseInt(row.querySelector('.bulk-start-inst')?.value, 10) || 1;
      const totalInstallments = parseInt(row.querySelector('.bulk-total-inst')?.value, 10) || 2;

      if (owner === 'SPLIT') {
        const [half1, half2] = splitAmountInHalf(amount);
        addCardItem(
          {
            cardId: currentBulkCardId,
            description,
            amount: half1,
            owner: 'Allyson',
            billingType,
            startInstallment,
            totalInstallments,
          },
          renderSyncBadge
        );
        addCardItem(
          {
            cardId: currentBulkCardId,
            description,
            amount: half2,
            owner: 'Elisangela',
            billingType,
            startInstallment,
            totalInstallments,
          },
          renderSyncBadge
        );
        added += 2;
      } else {
        addCardItem(
          {
            cardId: currentBulkCardId,
            description,
            amount,
            owner,
            billingType,
            startInstallment,
            totalInstallments,
          },
          renderSyncBadge
        );
        added += 1;
      }
    });

    if (added === 0) {
      showToast('Preencha ao menos uma linha com descrição e valor');
      return;
    }

    closeBulkCardItemsModal();
    renderAll();
    showToast(`${added} ${added === 1 ? 'item adicionado' : 'itens adicionados'} na fatura!`);
  });

  // Modal de edição de nome/data (Cartão ou Despesa)
  let currentMetaEdit = null;
  const openEditItemMetaModal = (kind, id) => {
    const isCard = kind === 'card';
    const item = isCard
      ? state.cards.find((c) => String(c.id) === String(id))
      : state.fixedExpenses.find((e) => String(e.id) === String(id));
    if (!item) return;

    currentMetaEdit = { kind, id };
    document.getElementById('editItemMetaTitle').textContent = isCard ? 'Editar Cartão' : 'Editar Despesa';
    document.getElementById('editItemMetaSubtitle').textContent = isCard
      ? 'Alterar data de vencimento e nome'
      : 'Alterar data, nome e valor';
    document.getElementById('editItemMetaDay').value = String(item.dueDay || 1);
    document.getElementById('editItemMetaName').value = item.name || '';

    const amountWrap = document.getElementById('editItemMetaAmountWrap');
    const amountInput = document.getElementById('editItemMetaAmount');
    if (isCard) {
      amountWrap.classList.add('hidden');
      amountInput.value = '';
    } else {
      amountWrap.classList.remove('hidden');
      amountInput.value = formatBRLNumber(item.amount || 0);
    }

    document.getElementById('editItemMetaModal').classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
    setTimeout(() => document.getElementById('editItemMetaName').focus(), 40);
  };

  const closeEditItemMetaModal = () => {
    document.getElementById('editItemMetaModal').classList.add('hidden');
    currentMetaEdit = null;
  };

  document.getElementById('closeEditItemMetaModalBtn').addEventListener('click', closeEditItemMetaModal);
  document.getElementById('cancelEditItemMetaModalBtn').addEventListener('click', closeEditItemMetaModal);
  document.getElementById('editItemMetaForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!currentMetaEdit) return;

    const dueDay = parseInt(document.getElementById('editItemMetaDay').value, 10);
    const name = document.getElementById('editItemMetaName').value.trim();
    if (!name || isNaN(dueDay) || dueDay < 1 || dueDay > 31) {
      showToast('Preencha data (1-31) e nome válidos');
      return;
    }

    if (currentMetaEdit.kind === 'card') {
      updateCardMeta(currentMetaEdit.id, { name, dueDay }, renderSyncBadge);
      renderCardsTab();
      showToast('Cartão atualizado!');
    } else {
      const amount = parseCurrencyInput(document.getElementById('editItemMetaAmount').value);
      updateFixedExpenseMeta(
        currentMetaEdit.id,
        {
          name,
          dueDay,
          amount: !isNaN(amount) && amount > 0 ? amount : undefined,
        },
        renderSyncBadge
      );
      renderFixedExpensesTab();
      showToast('Despesa atualizada!');
    }

    closeEditItemMetaModal();
    applyPrivacyMode();
    if (window.lucide) window.lucide.createIcons();
  });

  document.getElementById('saveEditModalBtn').addEventListener('click', () => {
    const newVal = parseCurrencyInput(document.getElementById('editModalInput').value);
    if (isNaN(newVal) || newVal < 0 || !currentEditAction) return;

    if (currentEditAction.kind === 'budget') {
      updateCategoryLimit(currentEditAction.key, newVal, renderSyncBadge);
      showToast('Meta atualizada!');
    }

    closeEditModal();
    renderAll();
  });

  // Delegação de eventos para elementos dinâmicos (cards, donut, botões de editar/excluir)
  document.getElementById('appRoot').addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;

    const action = target.dataset.action;

    if (action === 'filter-category') {
      const cat = target.dataset.category;
      state.selectedCategoryFilter = state.selectedCategoryFilter === cat ? null : cat;
      renderDonutAndCategories();
      renderHomeTransactions();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
    } else if (action === 'toggle-status') {
      const tx = toggleTransactionStatus(target.dataset.id, renderSyncBadge);
      if (tx) {
        renderAll();
        showToast(tx.status === 'paid' ? 'Marcado como pago!' : 'Marcado como pendente');
      }
    } else if (action === 'edit-tx') {
      const tx = state.transactions.find((t) => String(t.id) === String(target.dataset.id));
      if (tx) openAddModal(tx);
    } else if (action === 'delete-tx') {
      removeTransaction(target.dataset.id, renderSyncBadge);
      renderAll();
      showToast('Lançamento excluído');
    } else if (action === 'edit-budget') {
      openEditBudgetCategory(target.dataset.category);
    } else if (action === 'toggle-card') {
      toggleCardExpanded(target.dataset.id);
      renderCardsTab();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
    } else if (action === 'open-add-card-item') {
      openAddCardItemModal(target.dataset.id);
    } else if (action === 'open-bulk-card-items') {
      openBulkCardItemsModal(target.dataset.id);
    } else if (action === 'open-pdf-card-items') {
      pendingPdfCardId = target.dataset.id;
      document.getElementById('cardPdfFileInput')?.click();
    } else if (action === 'edit-card-item') {
      const item = state.cardItems.find((i) => String(i.id) === String(target.dataset.id));
      if (item) openAddCardItemModal(item.cardId, item);
    } else if (action === 'delete-card-item') {
      removeCardItem(target.dataset.id, renderSyncBadge);
      renderCardsTab();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
      showToast('Item removido da fatura');
    } else if (action === 'toggle-card-paid') {
      const paid = toggleCardPaidInCurrentMonth(target.dataset.id, renderSyncBadge);
      renderCardsTab();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
      showToast(paid ? 'Cartão marcado como pago neste mês!' : 'Cartão marcado como pendente');
    } else if (action === 'edit-card') {
      openEditItemMetaModal('card', target.dataset.id);
    } else if (action === 'toggle-fixed-expense-paid') {
      const paid = toggleFixedExpensePaidInCurrentMonth(target.dataset.id, renderSyncBadge);
      renderFixedExpensesTab();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
      showToast(paid ? 'Despesa marcada como paga neste mês!' : 'Despesa marcada como pendente');
    } else if (action === 'edit-fixed-expense') {
      openEditItemMetaModal('fixed-expense', target.dataset.id);
    } else if (action === 'delete-fixed-expense') {
      removeFixedExpense(target.dataset.id, renderSyncBadge);
      renderFixedExpensesTab();
      applyPrivacyMode();
      if (window.lucide) window.lucide.createIcons();
      showToast('Despesa removida a partir deste mês');
    }
  });
}

// ==================== BOOTSTRAP ====================
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  bindCurrencyInputs();
  document.getElementById('txDate').value = new Date().toISOString().slice(0, 10);
  bindEvents();
  renderAll();

  // Se já houver URL do Apps Script configurada, sincroniza automaticamente ao abrir
  if (state.settings.appsScriptUrl?.trim()) {
    const res = await syncWithSheets(renderSyncBadge);
    if (res.ok) renderAll();
  }
});
