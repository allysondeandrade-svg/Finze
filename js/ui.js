// ============================================================================
// Finze — Renderização da Interface (UI)
// ============================================================================

import { CATEGORY_META, EXPENSE_CATEGORIES, MONTH_NAMES, MONTH_SHORT, CARD_OWNERS } from './config.js?v=38';
import {
  state,
  getCurrentMonthId,
  getPreviousMonthId,
  getCurrentMonthLabel,
  getMonthTransactions,
  getTotalPlannedBudget,
  getCardItemsForCurrentMonth,
  getCardTotalForCurrentMonth,
  getAllCardsTotalForMonth,
  getCardOwnerTotals,
  getFixedExpensesForCurrentMonth,
  getFixedExpensesTotalForMonth,
  getFixedExpensesTotalForCurrentMonth,
  isCardPaidInCurrentMonth,
  isFixedExpensePaidInCurrentMonth,
} from './store.js?v=38';

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatBRL(val) {
  return Number(val || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatDateLabel(isoDate) {
  if (!isoDate) return '';
  const today = new Date().toISOString().slice(0, 10);
  const yesterdayDate = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const [, m, d] = isoDate.split('-');
  const monthLabel = MONTH_SHORT[parseInt(m, 10) - 1] || m;

  if (isoDate === today) return `Hoje, ${d} ${monthLabel}`;
  if (isoDate === yesterdayDate) return `Ontem, ${d} ${monthLabel}`;
  return `${d} ${monthLabel}`;
}

export function applyPrivacyMode() {
  document.querySelectorAll('.sensitive-val').forEach((el) => {
    el.classList.toggle('privacy-blur', state.privacyMode);
    el.classList.toggle('privacy-clear', !state.privacyMode);
  });
}

export function renderHeader() {
  const name = state.settings.userName || 'Você';
  const greetingEl = document.getElementById('userGreeting');
  const avatarEl = document.getElementById('userAvatarInitial');
  if (greetingEl) greetingEl.textContent = `Olá, ${name}`;
  if (avatarEl) avatarEl.textContent = name.trim().charAt(0).toUpperCase() || 'F';

  const monthEl = document.getElementById('currentMonthLabel');
  if (monthEl) monthEl.textContent = getCurrentMonthLabel();

  renderSyncBadge();
}

export function renderSyncBadge() {
  const dot = document.getElementById('syncStatusDot');
  const text = document.getElementById('syncStatusText');
  if (!dot || !text) return;

  const map = {
    local: { dotClass: 'bg-amber-400', label: 'Modo Local' },
    idle: { dotClass: 'bg-finze-300', label: 'Google Sheets' },
    syncing: { dotClass: 'bg-sky-400 sync-pulse', label: 'Sincronizando...' },
    synced: { dotClass: 'bg-emerald-400', label: 'Sheets Sincronizado' },
    error: { dotClass: 'bg-rose-400', label: 'Erro no Sync' },
  };

  const info = map[state.syncStatus] || map.local;
  dot.className = `w-2 h-2 rounded-full ${info.dotClass}`;
  text.textContent = info.label;
}

export function renderSummaryAndBudget() {
  const txs = getMonthTransactions();
  const totalIncome = txs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const totalExpense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const balance = totalIncome - totalExpense;

  const currentMonthId = getCurrentMonthId();
  const prevMonthId = getPreviousMonthId();
  const currentFixedExpenses = getFixedExpensesTotalForMonth(currentMonthId);
  const currentCardsTotal = getAllCardsTotalForMonth(currentMonthId);
  const prevFixedExpenses = getFixedExpensesTotalForMonth(prevMonthId);
  const prevCardsTotal = getAllCardsTotalForMonth(prevMonthId);

  const currentCombined = currentFixedExpenses + currentCardsTotal;
  const prevCombined = prevFixedExpenses + prevCardsTotal;

  const allysonCardsTotal = state.cards.reduce(
    (sum, card) => sum + Number(getCardOwnerTotals(card.id).Allyson || 0),
    0
  );
  const allysonMonthBalance = currentFixedExpenses + allysonCardsTotal;

  let pctDiff = 0;
  if (prevCombined > 0) {
    pctDiff = Math.round(((currentCombined - prevCombined) / prevCombined) * 100);
  } else if (currentCombined > 0) {
    pctDiff = 100;
  }

  document.getElementById('monthBalanceDisplay').textContent = formatBRL(allysonMonthBalance);
  document.getElementById('totalIncomeDisplay').textContent = formatBRL(currentFixedExpenses);
  document.getElementById('totalExpenseDisplay').textContent = formatBRL(allysonCardsTotal);

  const arrowIcon = pctDiff < 0 ? 'arrow-down' : 'arrow-up';
  document.getElementById('savingsRateBadge').innerHTML = `
    <i data-lucide="${arrowIcon}" class="w-3.5 h-3.5 text-white"></i>
    <span class="text-white">${Math.abs(pctDiff)}%</span>
  `;

  // Teto de gastos
  const totalBudget = getTotalPlannedBudget();
  const pctUsed = totalBudget > 0 ? Math.min(100, Math.round((totalExpense / totalBudget) * 100)) : 0;
  const remaining = totalBudget - totalExpense;

  const bar = document.getElementById('monthlyBudgetBar');
  bar.style.width = `${pctUsed}%`;
  bar.className = `h-full rounded-full transition-all duration-500 ${
    pctUsed >= 95 ? 'bg-rose-500' : pctUsed >= 75 ? 'bg-amber-500' : 'bg-finze-600 dark:bg-finze-400'
  }`;

  document.getElementById('monthlyBudgetText').textContent = `${formatBRL(totalExpense)} de ${formatBRL(totalBudget)}`;
  const remEl = document.getElementById('monthlyBudgetRemaining');
  if (remaining >= 0) {
    remEl.textContent = `Restam ${formatBRL(remaining)}`;
    remEl.className = 'font-semibold text-emerald-600 dark:text-emerald-400 sensitive-val';
  } else {
    remEl.textContent = `Excedeu ${formatBRL(Math.abs(remaining))}`;
    remEl.className = 'font-semibold text-rose-600 dark:text-rose-400 sensitive-val';
  }
}

export function renderDonutAndCategories() {
  const txs = getMonthTransactions().filter((t) => t.type === 'expense');
  const totalExpense = txs.reduce((s, t) => s + Number(t.amount), 0);

  const totalsByCat = EXPENSE_CATEGORIES.map((cat) => {
    const val = txs.filter((t) => t.category === cat).reduce((s, t) => s + Number(t.amount), 0);
    return { category: cat, amount: val, meta: CATEGORY_META[cat] || CATEGORY_META.Outros };
  })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  document.getElementById('donutCenterTotal').textContent =
    totalExpense >= 1000
      ? `R$ ${(totalExpense / 1000).toFixed(1).replace('.', ',')}k`
      : formatBRL(totalExpense);

  const svg = document.getElementById('donutChartSvg');
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  if (totalExpense === 0) {
    svg.innerHTML = `<circle cx="50" cy="50" r="${radius}" fill="transparent" stroke="currentColor" class="text-slate-200 dark:text-finze-900" stroke-width="14" />`;
  } else {
    svg.innerHTML = totalsByCat
      .map((item) => {
        const pct = item.amount / totalExpense;
        const dashArray = `${pct * circumference} ${circumference}`;
        const dashOffset = -cumulativePercent * circumference;
        cumulativePercent += pct;
        const isSelected = state.selectedCategoryFilter === item.category;
        return `
          <circle
            cx="50" cy="50" r="${radius}"
            fill="transparent"
            stroke="${item.meta.hex}"
            stroke-width="${isSelected ? 17 : 13}"
            stroke-dasharray="${dashArray}"
            stroke-dashoffset="${dashOffset}"
            class="cursor-pointer transition-all duration-300"
            data-action="filter-category"
            data-category="${escapeHtml(item.category)}"
          />
        `;
      })
      .join('');
  }

  const clearBtn = document.getElementById('clearHomeCatFilter');
  clearBtn.classList.toggle('hidden', !state.selectedCategoryFilter);

  const grid = document.getElementById('categoryChipsGrid');
  grid.innerHTML =
    totalsByCat
      .slice(0, 4)
      .map((item) => {
        const isSelected = state.selectedCategoryFilter === item.category;
        const pct = totalExpense > 0 ? Math.round((item.amount / totalExpense) * 100) : 0;
        return `
          <button type="button"
            data-action="filter-category"
            data-category="${escapeHtml(item.category)}"
            class="flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-left transition ${
              isSelected
                ? 'border-finze-400 bg-finze-50 dark:bg-finze-900/70'
                : 'border-slate-100 dark:border-[#183138] bg-slate-50/80 dark:bg-[#091519] hover:border-finze-300/60'
            }">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${item.meta.hex}"></span>
              <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">${escapeHtml(item.category)}</span>
            </div>
            <div class="text-right shrink-0 ml-1">
              <span class="text-[11px] font-bold text-slate-900 dark:text-white sensitive-val">${formatBRL(item.amount)}</span>
              <span class="text-[9px] text-slate-400 ml-0.5">${pct}%</span>
            </div>
          </button>
        `;
      })
      .join('') || `<p class="text-[11px] text-slate-400">Nenhum gasto anotado neste mês.</p>`;
}

function buildTransactionCardHTML(tx, allowDelete = true) {
  const meta = CATEGORY_META[tx.category] || CATEGORY_META.Outros;
  const isIncome = tx.type === 'income';
  const isPaid = tx.status === 'paid';
  const safeId = escapeHtml(tx.id);

  return `
    <div class="group flex items-center justify-between p-3.5 rounded-2xl bg-white dark:bg-[#0d1c21] border border-slate-200/75 dark:border-[#183138] shadow-sm transition hover:border-finze-300 dark:hover:border-finze-500/60">
      <div data-action="toggle-status" data-id="${safeId}" class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
        <div class="w-10 h-10 rounded-2xl ${meta.bg} ${meta.text} flex items-center justify-center shrink-0">
          <i data-lucide="${meta.icon}" class="w-4 h-4"></i>
        </div>
        <div class="min-w-0">
          <p class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(tx.title)}</p>
          <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span class="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#132930] text-slate-600 dark:text-slate-300">${escapeHtml(tx.method)}</span>
            <span class="text-[10px] text-slate-400">• ${formatDateLabel(tx.date)}</span>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0 ml-2">
        <div data-action="toggle-status" data-id="${safeId}" class="text-right cursor-pointer">
          <span class="text-xs font-display font-bold block sensitive-val ${
            isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
          }">
            ${isIncome ? '+' : '-'} ${formatBRL(tx.amount)}
          </span>
          <span class="inline-flex items-center gap-0.5 text-[10px] font-semibold ${
            isPaid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
          }">
            <i data-lucide="${isPaid ? 'check-circle-2' : 'clock'}" class="w-2.5 h-2.5"></i>
            ${isPaid ? (isIncome ? 'Recebido' : 'Pago') : 'Pendente'}
          </span>
        </div>

        ${
          allowDelete
            ? `<div class="flex items-center gap-1">
                <button type="button" data-action="edit-tx" data-id="${safeId}" title="Editar lançamento" class="w-7 h-7 rounded-xl text-slate-400 hover:text-finze-500 hover:bg-finze-500/10 flex items-center justify-center transition">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" data-action="delete-tx" data-id="${safeId}" title="Excluir lançamento" class="w-7 h-7 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>`
            : ''
        }
      </div>
    </div>
  `;
}

export function renderHomeTransactions() {
  let txs = getMonthTransactions();
  if (state.selectedCategoryFilter) {
    txs = txs.filter((t) => t.category === state.selectedCategoryFilter);
  }

  const container = document.getElementById('homeTransactionsList');
  container.innerHTML = txs.length
    ? txs.slice(0, 6).map((t) => buildTransactionCardHTML(t, true)).join('')
    : `<div class="rounded-2xl bg-white dark:bg-[#0d1c21] p-6 text-center border border-dashed border-slate-200 dark:border-[#183138]">
         <p class="text-xs text-slate-400">Nenhum lançamento encontrado para este filtro.</p>
       </div>`;
}

export function renderGroupedTransactions() {
  const q = state.searchQuery.toLowerCase().trim();
  const filtered = getMonthTransactions().filter((t) => {
    const matchType = state.filterType === 'all' || t.type === state.filterType;
    const matchStatus = state.filterStatus === 'all' || t.status === state.filterStatus;
    const matchQuery =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.method.toLowerCase().includes(q);
    return matchType && matchStatus && matchQuery;
  });

  const pendingSummaryEl = document.getElementById('lancamentosPendingSummary');
  if (pendingSummaryEl) {
    if (state.filterStatus === 'pending') {
      const pendingTotal = filtered.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const labelEl = document.getElementById('lancamentosPendingLabel');
      const totalEl = document.getElementById('lancamentosPendingTotal');
      if (labelEl) {
        labelEl.textContent = `Total Pendente (${filtered.length} ${filtered.length === 1 ? 'item' : 'itens'})`;
      }
      if (totalEl) totalEl.textContent = formatBRL(pendingTotal);
      pendingSummaryEl.classList.remove('hidden');
    } else {
      pendingSummaryEl.classList.add('hidden');
    }
  }

  const container = document.getElementById('groupedTransactionsList');
  if (!filtered.length) {
    container.innerHTML = `<p class="text-xs text-center text-slate-400 py-8">Nenhum lançamento encontrado.</p>`;
    return;
  }

  const groups = {};
  filtered.forEach((tx) => {
    if (!groups[tx.date]) groups[tx.date] = [];
    groups[tx.date].push(tx);
  });

  container.innerHTML = Object.keys(groups)
    .sort()
    .reverse()
    .map(
      (dateKey) => `
      <div class="space-y-2">
        <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">${formatDateLabel(dateKey)}</p>
        <div class="space-y-2">
          ${groups[dateKey].map((tx) => buildTransactionCardHTML(tx, true)).join('')}
        </div>
      </div>
    `
    )
    .join('');
}

export function renderBudgetsTab() {
  const txs = getMonthTransactions().filter((t) => t.type === 'expense');
  const totalPlanned = getTotalPlannedBudget();
  const totalSpent = txs.reduce((s, t) => s + Number(t.amount), 0);
  const totalPct = totalPlanned > 0 ? Math.round((totalSpent / totalPlanned) * 100) : 0;

  document.getElementById('budgetPlanTotalLabel').textContent = formatBRL(totalPlanned);
  document.getElementById('budgetPlanUsedPct').textContent = `${totalPct}%`;

  const container = document.getElementById('categoryBudgetsList');
  container.innerHTML = EXPENSE_CATEGORIES
    .map((cat) => {
      const limit = Number(state.categoryLimits[cat] || 0);
      const spent = txs.filter((t) => t.category === cat).reduce((s, t) => s + Number(t.amount), 0);
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const barWidth = Math.min(100, pct);
      const meta = CATEGORY_META[cat] || CATEGORY_META.Outros;

      let barColor = 'bg-finze-500 dark:bg-finze-400';
      let badgeColor = 'text-finze-600 dark:text-finze-300 bg-finze-50 dark:bg-finze-900/70';
      if (pct >= 100) {
        barColor = 'bg-rose-500';
        badgeColor = 'text-rose-600 dark:text-rose-400 bg-rose-500/15';
      } else if (pct >= 75) {
        barColor = 'bg-amber-500';
        badgeColor = 'text-amber-600 dark:text-amber-400 bg-amber-500/15';
      }

      return `
        <div class="rounded-3xl bg-white dark:bg-[#0d1c21] p-4 border border-slate-200/75 dark:border-[#183138] space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl ${meta.bg} ${meta.text} flex items-center justify-center">
                <i data-lucide="${meta.icon}" class="w-4 h-4"></i>
              </div>
              <div>
                <h4 class="text-xs font-bold text-slate-900 dark:text-white">${escapeHtml(cat)}</h4>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 sensitive-val">
                  ${formatBRL(spent)} de ${formatBRL(limit)}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeColor}">${pct}%</span>
              <button type="button" data-action="edit-budget" data-category="${escapeHtml(cat)}" title="Editar teto de ${escapeHtml(cat)}" class="w-7 h-7 rounded-xl bg-slate-100 dark:bg-[#132930] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-finze-600 hover:text-white transition">
                <i data-lucide="pencil" class="w-3 h-3"></i>
              </button>
            </div>
          </div>

          <div class="w-full h-2 bg-slate-100 dark:bg-[#132930] rounded-full overflow-hidden">
            <div class="h-full ${barColor} rounded-full transition-all duration-500" style="width: ${barWidth}%"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderCardsTab() {
  const totalCards = state.cards.reduce((sum, c) => sum + getCardTotalForCurrentMonth(c.id), 0);
  const totalEl = document.getElementById('cardsTotalDisplay');
  if (totalEl) totalEl.textContent = formatBRL(totalCards);

  const summaryEl = document.getElementById('cardsOwnerSummary');
  if (summaryEl) {
    const overallOwnerTotals = Object.fromEntries(CARD_OWNERS.map((o) => [o.id, 0]));
    const unpaidOwnerTotals = Object.fromEntries(CARD_OWNERS.map((o) => [o.id, 0]));
    state.cards.forEach((card) => {
      const cardOwnerTotals = getCardOwnerTotals(card.id);
      const isPaid = isCardPaidInCurrentMonth(card.id);
      CARD_OWNERS.forEach((owner) => {
        const val = Number(cardOwnerTotals[owner.id] || 0);
        overallOwnerTotals[owner.id] += val;
        if (!isPaid) {
          unpaidOwnerTotals[owner.id] += val;
        }
      });
    });

    summaryEl.innerHTML = `
      <div class="grid grid-cols-12 gap-2 items-center">
        <h3 class="col-span-5 text-xs font-display font-bold text-slate-900 dark:text-white">Resumo</h3>
        <span class="col-span-4 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Falta Pagar</span>
        <span class="col-span-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total</span>
      </div>
      <div class="space-y-1.5">
        ${CARD_OWNERS.map((owner) => {
          const unpaid = unpaidOwnerTotals[owner.id] || 0;
          const total = overallOwnerTotals[owner.id] || 0;
          return `
          <div class="grid grid-cols-12 gap-2 items-center text-xs">
            <div class="col-span-5 flex items-center gap-2 min-w-0">
              <span class="w-3 h-3 rounded-full shrink-0" style="background-color: ${owner.hex}"></span>
              <span class="font-bold text-slate-800 dark:text-slate-100 truncate">${escapeHtml(owner.label)}</span>
            </div>
            <span class="col-span-4 text-right font-display font-bold sensitive-val ${
              unpaid > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
            }">${formatBRL(unpaid)}</span>
            <span class="col-span-3 text-right font-display font-bold text-slate-900 dark:text-white sensitive-val">${formatBRL(total)}</span>
          </div>
        `;
        }).join('')}
      </div>
    `;
  }

  const container = document.getElementById('cardsListContainer');
  if (!container) return;

  const ownerColorMap = Object.fromEntries(CARD_OWNERS.map((o) => [o.id, o.hex]));

  container.innerHTML = state.cards
    .map((card) => {
      const cardTotal = getCardTotalForCurrentMonth(card.id);
      const items = getCardItemsForCurrentMonth(card.id);
      const ownerTotals = getCardOwnerTotals(card.id);
      const isExpanded = Boolean(state.expandedCardIds[card.id]);
      const safeId = escapeHtml(card.id);
      const dayLabel = String(card.dueDay).padStart(2, '0');

      const ownerSummaryHtml = `
        <div class="rounded-2xl bg-white dark:bg-[#0d1c21] border border-slate-200/70 dark:border-[#183138] px-3 py-2.5 space-y-1.5">
          ${CARD_OWNERS.map(
            (owner) => `
            <div class="flex items-center justify-between text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-3 h-3 rounded-full shrink-0" style="background-color: ${owner.hex}"></span>
                <span class="font-bold text-slate-800 dark:text-slate-100 truncate">${escapeHtml(owner.label)}</span>
              </div>
              <span class="font-display font-bold text-slate-900 dark:text-white sensitive-val">${formatBRL(ownerTotals[owner.id] || 0)}</span>
            </div>
          `
          ).join('')}
        </div>
      `;

      const detailRows = items.length
        ? `
          <div class="grid grid-cols-12 gap-2 px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/70 dark:border-[#183138]">
            <span class="col-span-6">Descrição</span>
            <span class="col-span-2 text-center">Parcela</span>
            <span class="col-span-4 text-right">Valor</span>
          </div>
          <div class="divide-y divide-slate-100 dark:divide-[#152a31]">
            ${items
              .map((item) => {
                const dotColor = ownerColorMap[item.owner] || ownerColorMap.Allyson;
                return `
              <div class="grid grid-cols-12 gap-2 items-center py-2 px-1">
                <div class="col-span-6 flex items-center gap-2 min-w-0">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" title="${escapeHtml(item.owner || 'Allyson')}" style="background-color: ${dotColor}"></span>
                  <span class="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">${escapeHtml(item.description)}</span>
                </div>
                <span class="col-span-2 text-center">
                  <span class="inline-block px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-[#132930] text-[10px] font-semibold text-slate-600 dark:text-slate-300">${escapeHtml(item.displayInstallment || item.installment || 'À vista')}</span>
                </span>
                <div class="col-span-4 flex items-center justify-end gap-1">
                  <span class="text-xs font-display font-bold text-slate-900 dark:text-white sensitive-val">${formatBRL(item.amount)}</span>
                  <button type="button" data-action="edit-card-item" data-id="${escapeHtml(item.id)}" title="Editar item" class="w-6 h-6 rounded-lg text-slate-400 hover:text-finze-500 hover:bg-finze-500/10 flex items-center justify-center transition shrink-0">
                    <i data-lucide="pencil" class="w-3 h-3"></i>
                  </button>
                  <button type="button" data-action="delete-card-item" data-id="${escapeHtml(item.id)}" title="Excluir item" class="w-6 h-6 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition shrink-0">
                    <i data-lucide="trash-2" class="w-3 h-3"></i>
                  </button>
                </div>
              </div>
            `;
              })
              .join('')}
          </div>
        `
        : `<p class="text-[11px] text-center text-slate-400 py-2">Nenhum lançamento nesta fatura.</p>`;

      const isPaid = isCardPaidInCurrentMonth(card.id);
      return `
        <div class="rounded-3xl ${
          isPaid
            ? 'bg-slate-100/90 dark:bg-[#0a1418] border-slate-200/80 dark:border-[#14252b] opacity-75'
            : 'bg-white dark:bg-[#0d1c21] border-slate-200/75 dark:border-[#183138]'
        } border shadow-sm overflow-hidden transition">
          <div data-action="toggle-card" data-id="${safeId}" class="p-3.5 flex items-center justify-between gap-2.5 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-[#102329] transition">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              ${
                isPaid
                  ? `<div class="w-10 h-10 rounded-2xl bg-slate-200 dark:bg-[#1a2c32] text-slate-500 dark:text-slate-400 border border-slate-300/70 dark:border-[#243c44] flex items-center justify-center font-display font-extrabold text-sm shrink-0">
                       ${dayLabel}
                     </div>`
                  : card.brandRingGradient
                    ? `<div class="w-10 h-10 rounded-2xl p-[3px] shrink-0 shadow-sm" style="background: ${escapeHtml(card.brandRingGradient)};">
                         <div class="w-full h-full rounded-[13px] flex items-center justify-center font-display font-extrabold text-sm"
                              style="background-color: ${escapeHtml(card.brandBg)}; color: ${escapeHtml(card.brandText)};">
                           ${dayLabel}
                         </div>
                       </div>`
                    : `<div class="w-10 h-10 rounded-2xl flex items-center justify-center font-display font-extrabold text-sm shrink-0 shadow-sm"
                            style="background-color: ${escapeHtml(card.brandBg)}; color: ${escapeHtml(card.brandText)}; border: 1px solid ${escapeHtml(card.brandBorder)};">
                         ${dayLabel}
                       </div>`
              }
              <div class="min-w-0 flex-1">
                <h4 class="text-sm font-display font-bold text-slate-900 dark:text-white leading-snug break-words">${escapeHtml(card.name)}</h4>
                <div class="flex items-center gap-1.5 flex-wrap mt-0.5">
                  <span class="text-xs font-display font-extrabold text-finze-600 dark:text-finze-300 sensitive-val">
                    ${formatBRL(cardTotal)}
                  </span>
                  ${
                    items.length > 0
                      ? `<span class="text-[10px] text-slate-400">• ${items.length} ${items.length === 1 ? 'item' : 'itens'}</span>`
                      : ''
                  }
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-action="toggle-card-paid" data-id="${safeId}" title="${isCardPaidInCurrentMonth(card.id) ? 'Pago neste mês' : 'Marcar como pago neste mês'}"
                class="px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition ${
                  isCardPaidInCurrentMonth(card.id)
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-finze-50 dark:bg-finze-900/70 text-finze-700 dark:text-finze-300 border border-finze-200/80 dark:border-finze-700/60 hover:bg-finze-100 dark:hover:bg-finze-800'
                }">
                ${isCardPaidInCurrentMonth(card.id) ? '<i data-lucide="check" class="w-3 h-3"></i>Pago' : 'Pagar'}
              </button>
              <button type="button" data-action="edit-card" data-id="${safeId}" title="Editar data e nome"
                class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#132930] text-slate-500 dark:text-slate-300 hover:text-finze-600 dark:hover:text-finze-300 flex items-center justify-center transition">
                <i data-lucide="pencil" class="w-3 h-3"></i>
              </button>
              <button type="button" aria-label="Abrir detalhamento da fatura"
                class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-200 ${
                  isExpanded
                    ? 'bg-finze-600 text-white rotate-180'
                    : 'bg-slate-100 dark:bg-[#132930] text-slate-600 dark:text-slate-300'
                }">
                <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>

          ${
            isExpanded
              ? `
            <div class="border-t border-slate-100 dark:border-[#183138] bg-slate-50/75 dark:bg-[#091519] px-4 py-3 space-y-3">
              ${ownerSummaryHtml}
              ${detailRows}
              <div class="grid grid-cols-3 gap-1.5">
                <button type="button" data-action="open-add-card-item" data-id="${safeId}"
                  class="w-full py-2 px-1 rounded-xl border border-dashed border-finze-400/60 dark:border-finze-500/50 text-[11px] font-semibold text-finze-600 dark:text-finze-300 hover:bg-finze-50 dark:hover:bg-finze-900/40 flex items-center justify-center gap-1 transition">
                  <i data-lucide="plus" class="w-3.5 h-3.5 shrink-0"></i>
                  <span class="truncate">Adicionar</span>
                </button>
                <button type="button" data-action="open-bulk-card-items" data-id="${safeId}"
                  class="w-full py-2 px-1 rounded-xl border border-dashed border-finze-400/60 dark:border-finze-500/50 text-[11px] font-semibold text-finze-600 dark:text-finze-300 hover:bg-finze-50 dark:hover:bg-finze-900/40 flex items-center justify-center gap-1 transition">
                  <i data-lucide="table" class="w-3.5 h-3.5 shrink-0"></i>
                  <span class="truncate">Em massa</span>
                </button>
                <button type="button" data-action="open-pdf-card-items" data-id="${safeId}"
                  class="w-full py-2 px-1 rounded-xl border border-dashed border-finze-400/60 dark:border-finze-500/50 text-[11px] font-semibold text-finze-600 dark:text-finze-300 hover:bg-finze-50 dark:hover:bg-finze-900/40 flex items-center justify-center gap-1 transition">
                  <i data-lucide="file-up" class="w-3.5 h-3.5 shrink-0"></i>
                  <span class="truncate">Subir Fatura</span>
                </button>
              </div>
            </div>
          `
              : ''
          }
        </div>
      `;
    })
    .join('');
}

export function renderFixedExpensesTab() {
  const expenses = getFixedExpensesForCurrentMonth();
  const total = getFixedExpensesTotalForCurrentMonth();

  const totalEl = document.getElementById('fixedExpensesTotalDisplay');
  if (totalEl) totalEl.textContent = formatBRL(total);

  const container = document.getElementById('fixedExpensesListContainer');
  if (!container) return;

  if (!expenses.length) {
    container.innerHTML = `
      <div class="rounded-3xl bg-white dark:bg-[#0d1c21] p-6 text-center border border-dashed border-slate-200 dark:border-[#183138]">
        <p class="text-xs text-slate-400">Nenhuma despesa cadastrada para este mês.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = expenses
    .map((item) => {
      const dayLabel = String(item.dueDay || 1).padStart(2, '0');
      const safeId = escapeHtml(item.id);
      const isPaid = isFixedExpensePaidInCurrentMonth(item.id);
      return `
        <div class="rounded-3xl ${
          isPaid
            ? 'bg-slate-100/90 dark:bg-[#0a1418] border-slate-200/80 dark:border-[#14252b] opacity-75'
            : 'bg-white dark:bg-[#0d1c21] border-slate-200/75 dark:border-[#183138]'
        } border shadow-sm overflow-hidden transition">
          <div class="p-3.5 flex items-center justify-between gap-2.5">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-10 h-10 rounded-2xl ${
                isPaid
                  ? 'bg-slate-200 dark:bg-[#1a2c32] text-slate-500 dark:text-slate-400 border border-slate-300/70 dark:border-[#243c44]'
                  : 'bg-finze-600 dark:bg-finze-500 text-white shadow-sm'
              } flex items-center justify-center font-display font-extrabold text-sm shrink-0">
                ${dayLabel}
              </div>
              <div class="min-w-0 flex-1">
                <h4 class="text-sm font-display font-bold text-slate-900 dark:text-white leading-snug break-words">${escapeHtml(item.name)}</h4>
                <span class="text-xs font-display font-extrabold text-finze-600 dark:text-finze-300 sensitive-val block mt-0.5">
                  ${formatBRL(item.amount)}
                </span>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-action="toggle-fixed-expense-paid" data-id="${safeId}" title="${isFixedExpensePaidInCurrentMonth(item.id) ? 'Pago neste mês' : 'Marcar como pago neste mês'}"
                class="px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition ${
                  isFixedExpensePaidInCurrentMonth(item.id)
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-finze-50 dark:bg-finze-900/70 text-finze-700 dark:text-finze-300 border border-finze-200/80 dark:border-finze-700/60 hover:bg-finze-100 dark:hover:bg-finze-800'
                }">
                ${isFixedExpensePaidInCurrentMonth(item.id) ? '<i data-lucide="check" class="w-3 h-3"></i>Pago' : 'Pagar'}
              </button>
              <button type="button" data-action="edit-fixed-expense" data-id="${safeId}" title="Editar data e nome"
                class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#132930] text-slate-500 dark:text-slate-300 hover:text-finze-600 dark:hover:text-finze-300 flex items-center justify-center transition">
                <i data-lucide="pencil" class="w-3 h-3"></i>
              </button>
              <button type="button" data-action="delete-fixed-expense" data-id="${safeId}" title="Excluir despesa a partir deste mês"
                class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#132930] text-slate-500 dark:text-slate-300 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderResumoCartoesTab() {
  const container = document.getElementById('resumoCartoesContainer');
  if (!container) return;

  container.innerHTML = CARD_OWNERS.map((owner) => {
    const groupedMap = new Map();
    let ownerTotal = 0;

    state.cards.forEach((card) => {
      const items = getCardItemsForCurrentMonth(card.id);
      items.forEach((item) => {
        const itemOwner = item.owner || 'Allyson';
        if (itemOwner !== owner.id) return;

        const amount = Number(item.amount || 0);
        ownerTotal += amount;

        const cleanName = String(item.description || '').trim();
        const key = `${card.id}||${cleanName.toLowerCase()}`;
        if (!groupedMap.has(key)) {
          groupedMap.set(key, {
            cardName: card.name,
            description: cleanName,
            amount: 0,
            count: 0,
          });
        }
        const entry = groupedMap.get(key);
        entry.amount += amount;
        entry.count += 1;
      });
    });

    const rows = Array.from(groupedMap.values()).sort((a, b) => b.amount - a.amount);

    const rowsHtml = rows.length
      ? `<div class="divide-y divide-slate-100 dark:divide-[#152a31]">
          ${rows
            .map(
              (r) => `
            <div class="flex items-center justify-between gap-2 py-2">
              <div class="min-w-0 flex-1">
                <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug break-words">
                  ${escapeHtml(r.description)}${r.count > 1 ? ` <span class="text-[10px] font-bold text-finze-500 dark:text-finze-300">(${r.count}x)</span>` : ''}
                </p>
                <span class="text-[10px] font-medium text-slate-400">${escapeHtml(r.cardName)}</span>
              </div>
              <span class="text-xs font-display font-bold text-slate-900 dark:text-white sensitive-val shrink-0">
                ${formatBRL(r.amount)}
              </span>
            </div>
          `
            )
            .join('')}
        </div>`
      : `<p class="text-[11px] text-slate-400 py-1">Nenhum gasto neste mês.</p>`;

    return `
      <div class="rounded-3xl bg-white dark:bg-[#0d1c21] border border-slate-200/75 dark:border-[#183138] p-4 shadow-sm space-y-2.5">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#183138]">
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full shrink-0" style="background-color: ${owner.hex}"></span>
            <h3 class="text-sm font-display font-bold text-slate-900 dark:text-white">${escapeHtml(owner.label)}</h3>
          </div>
          <span class="text-sm font-display font-extrabold text-slate-900 dark:text-white sensitive-val">${formatBRL(ownerTotal)}</span>
        </div>
        ${rowsHtml}
      </div>
    `;
  }).join('');
}

export function renderFuturePaymentsTab() {
  const container = document.getElementById('futurePaymentsContainer');
  const totalEl = document.getElementById('futurePaymentsTotalDisplay');
  if (!container) return;

  const cardById = Object.fromEntries(state.cards.map((c) => [c.id, c]));
  const ownerColorMap = Object.fromEntries(CARD_OWNERS.map((o) => [o.id, o.hex]));

  const currentYear = state.currentYear;
  const currentMonth = state.currentMonth;
  const currentAbs = currentYear * 12 + (currentMonth - 1);

  const byMonth = new Map();
  let grandTotal = 0;

  state.cardItems.forEach((item) => {
    if ((item.billingType || 'pontual') !== 'parcelado') return;
    const startMonthId = item.startMonthId || item.monthId;
    if (!startMonthId || !startMonthId.includes('-')) return;

    const [sy, sm] = startMonthId.split('-').map(Number);
    const startAbs = sy * 12 + (sm - 1);
    const startInst = Math.max(1, Number(item.startInstallment || 1));
    const totalInst = Math.max(startInst, Number(item.totalInstallments || 2));
    const remainingCount = totalInst - startInst;

    for (let offset = 0; offset <= remainingCount; offset++) {
      const targetAbs = startAbs + offset;
      if (targetAbs <= currentAbs) continue; // Apenas parcelas futuras (após o mês atual)

      const ty = Math.floor(targetAbs / 12);
      const tm = (targetAbs % 12) + 1;
      const monthKey = `${ty}-${String(tm).padStart(2, '0')}`;
      const monthLabel = `${MONTH_NAMES[tm - 1]} ${ty}`;

      if (!byMonth.has(monthKey)) {
        byMonth.set(monthKey, { monthKey, monthLabel, total: 0, items: [] });
      }
      const bucket = byMonth.get(monthKey);
      const amt = Number(item.amount || 0);
      bucket.total += amt;
      grandTotal += amt;
      bucket.items.push({
        description: item.description,
        cardName: cardById[item.cardId]?.name || 'Cartão',
        owner: item.owner || 'Allyson',
        installment: `${startInst + offset}/${totalInst}`,
        amount: amt,
      });
    }
  });

  if (totalEl) totalEl.textContent = formatBRL(grandTotal);

  const months = Array.from(byMonth.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  if (!months.length) {
    container.innerHTML = `
      <div class="rounded-3xl bg-white dark:bg-[#0d1c21] p-6 text-center border border-dashed border-slate-200 dark:border-[#183138]">
        <p class="text-xs text-slate-400">Nenhuma parcela futura pendente após este mês.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = months
    .map(
      (m) => `
      <div class="rounded-3xl bg-white dark:bg-[#0d1c21] border border-slate-200/75 dark:border-[#183138] p-4 shadow-sm space-y-2.5">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#183138]">
          <h3 class="text-sm font-display font-bold text-slate-900 dark:text-white">${escapeHtml(m.monthLabel)}</h3>
          <span class="text-sm font-display font-extrabold text-finze-600 dark:text-finze-300 sensitive-val">${formatBRL(m.total)}</span>
        </div>
        <div class="divide-y divide-slate-100 dark:divide-[#152a31]">
          ${m.items
            .map((it) => {
              const dotColor = ownerColorMap[it.owner] || ownerColorMap.Allyson;
              return `
              <div class="flex items-center justify-between gap-2 py-2">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" title="${escapeHtml(it.owner)}" style="background-color: ${dotColor}"></span>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug break-words">${escapeHtml(it.description)}</p>
                    <span class="text-[10px] text-slate-400">${escapeHtml(it.cardName)} • Parcela ${escapeHtml(it.installment)}</span>
                  </div>
                </div>
                <span class="text-xs font-display font-bold text-slate-900 dark:text-white sensitive-val shrink-0">${formatBRL(it.amount)}</span>
              </div>
            `;
            })
            .join('')}
        </div>
      </div>
    `
    )
    .join('');
}

export function renderAll() {
  renderHeader();
  renderSummaryAndBudget();
  renderDonutAndCategories();
  renderHomeTransactions();
  renderGroupedTransactions();
  renderBudgetsTab();
  renderFixedExpensesTab();
  renderCardsTab();
  renderResumoCartoesTab();
  renderFuturePaymentsTab();
  applyPrivacyMode();
  if (window.lucide) {
    window.lucide.createIcons();
  }
}
