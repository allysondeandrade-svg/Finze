// ============================================================================
// Finze — Configurações Globais
// ============================================================================

export const APP_CONFIG = {
  name: 'Finze',
  tagline: 'Controle Financeiro Pessoal',
  spreadsheetId: '1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg',
  spreadsheetUrl:
    'https://docs.google.com/spreadsheets/d/1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg/edit?gid=2039880830#gid=2039880830',
  // URL do Web App do Google Apps Script publicada para a planilha do Finze
  defaultAppsScriptUrl:
    'https://script.google.com/macros/s/AKfycbzz8gJs6HZi5pSfH11W8cPhI0-PKKQNDhzu5sdV3Ah3twxUybeYJe8E17led8OLjkpV/exec',
  defaultSheetName: 'Dez',
  storageKeys: {
    data: 'finze_data_v1',
    settings: 'finze_settings_v1',
    theme: 'finze_theme_v1',
  },
};

export const BRAND_COLORS = {
  deep: '#0c343d',
  primary: '#134f5c',
  accent: '#45818e',
};

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export const CATEGORY_META = {
  'Alimentação': {
    icon: 'utensils',
    hex: '#f59e0b',
    bg: 'bg-amber-500/15',
    text: 'text-amber-600 dark:text-amber-400',
  },
  'Moradia': {
    icon: 'home',
    hex: '#134f5c',
    bg: 'bg-finze-600/15 dark:bg-finze-400/15',
    text: 'text-finze-600 dark:text-finze-300',
  },
  'Transporte': {
    icon: 'car',
    hex: '#45818e',
    bg: 'bg-finze-400/15',
    text: 'text-finze-500 dark:text-finze-300',
  },
  'Lazer': {
    icon: 'ticket',
    hex: '#f43f5e',
    bg: 'bg-rose-500/15',
    text: 'text-rose-600 dark:text-rose-400',
  },
  'Saúde': {
    icon: 'heart-pulse',
    hex: '#10b981',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  'Assinaturas': {
    icon: 'repeat',
    hex: '#8b5cf6',
    bg: 'bg-violet-500/15',
    text: 'text-violet-600 dark:text-violet-400',
  },
  'Outros': {
    icon: 'tag',
    hex: '#64748b',
    bg: 'bg-slate-500/15',
    text: 'text-slate-600 dark:text-slate-400',
  },
  'Renda': {
    icon: 'briefcase',
    hex: '#16a34a',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
};

export const EXPENSE_CATEGORIES = [
  'Alimentação',
  'Moradia',
  'Transporte',
  'Lazer',
  'Saúde',
  'Assinaturas',
  'Outros',
];

export const PAYMENT_METHODS = [
  'Débito',
  'Crédito',
  'Pix',
  'Dinheiro',
  'VR',
];

// Responsáveis pelos lançamentos nas faturas dos cartões
export const CARD_OWNERS = [
  { id: 'Allyson', label: 'Allyson', hex: '#15803d' },       // Verde Escuro
  { id: 'Elisangela', label: 'Elisangela', hex: '#7c3aed' }, // Roxo Violeta
  { id: 'JBC ELETRO', label: 'JBC ELETRO', hex: '#ca8a04' }, // Mostarda
];

// Lista oficial de cartões de crédito com dia de vencimento e identidade visual
export const DEFAULT_CARDS = [
  {
    id: 'card_picpay_5',
    dueDay: 5,
    name: 'PicPay',
    brandBg: '#11C76F',
    brandText: '#FFFFFF',
    brandBorder: '#11C76F',
  },
  {
    id: 'card_c6bank_5',
    dueDay: 5,
    name: 'C6Bank',
    brandBg: '#18181B',
    brandText: '#FFFFFF',
    brandBorder: '#3F3F46',
  },
  {
    id: 'card_itau_10',
    dueDay: 10,
    name: 'Itaú',
    brandBg: '#EC7000',
    brandText: '#FFFFFF',
    brandBorder: '#EC7000',
  },
  {
    id: 'card_itau_17',
    dueDay: 17,
    name: 'Itaú',
    brandBg: '#EC7000',
    brandText: '#FFFFFF',
    brandBorder: '#EC7000',
  },
  {
    id: 'card_inter_18',
    dueDay: 18,
    name: 'Inter',
    brandBg: '#FF7A00',
    brandText: '#FFFFFF',
    brandBorder: '#FF7A00',
  },
  {
    id: 'card_nubank_20',
    dueDay: 20,
    name: 'Nubank',
    brandBg: '#820AD1',
    brandText: '#FFFFFF',
    brandBorder: '#820AD1',
  },
  {
    id: 'card_nubank_pj_20',
    dueDay: 20,
    name: 'Nubank PJ',
    brandBg: '#4C0677',
    brandText: '#FFFFFF',
    brandBorder: '#7C2AE8',
  },
  {
    id: 'card_mais_20',
    dueDay: 20,
    name: 'Mais',
    brandBg: '#00A8D6',
    brandText: '#FFFFFF',
    brandBorder: '#0095BE',
  },
  {
    id: 'card_itau_21',
    dueDay: 21,
    name: 'Itaú',
    brandBg: '#EC7000',
    brandText: '#FFFFFF',
    brandBorder: '#EC7000',
  },
  {
    id: 'card_infinitepay_26',
    dueDay: 26,
    name: 'InfinitePay',
    brandBg: '#14141F',
    brandText: '#FFFFFF',
    brandBorder: '#14141F',
    brandRingGradient: 'linear-gradient(180deg, #00E626 0%, #A3E635 55%, #FACC15 100%)',
  },
  {
    id: 'card_itau_28',
    dueDay: 28,
    name: 'Itaú',
    brandBg: '#EC7000',
    brandText: '#FFFFFF',
    brandBorder: '#EC7000',
  },
];

// Despesas fixas mensais iniciais (ordenadas por dia de vencimento)
export const DEFAULT_FIXED_EXPENSES = [
  { id: 'fexp_violao', dueDay: 5, name: 'Aula de Violão', amount: 190, startMonthId: '2000-01' },
  { id: 'fexp_contador', dueDay: 10, name: 'Contador', amount: 100, startMonthId: '2000-01' },
  { id: 'fexp_academia', dueDay: 30, name: 'Academia', amount: 135, startMonthId: '2000-01' },
  { id: 'fexp_dentista', dueDay: 30, name: 'Dentista', amount: 300, startMonthId: '2000-01' },
  { id: 'fexp_racao', dueDay: 30, name: 'Ração', amount: 150, startMonthId: '2000-01' },
  { id: 'fexp_aluguel', dueDay: 30, name: 'Aluguel', amount: 500, startMonthId: '2000-01' },
  { id: 'fexp_luz', dueDay: 30, name: 'Luz', amount: 200, startMonthId: '2000-01' },
  { id: 'fexp_comida', dueDay: 30, name: 'Comida', amount: 500, startMonthId: '2000-01' },
  { id: 'fexp_aluguel_escritorio', dueDay: 30, name: 'Aluguel Escritório', amount: 475, startMonthId: '2000-01' },
];

// Dados iniciais de demonstração (carregados apenas no primeiro uso local)
export function createSeedData() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const pad = (n) => String(n).padStart(2, '0');
  const currentMonthId = `${year}-${pad(month)}`;
  const todayIso = `${year}-${pad(month)}-${pad(now.getDate())}`;

  const prevDate = new Date(year, now.getMonth() - 1, 15);
  const prevMonthId = `${prevDate.getFullYear()}-${pad(prevDate.getMonth() + 1)}`;

  const dayStr = (d) => `${year}-${pad(month)}-${pad(Math.max(1, Math.min(28, d)))}`;

  return {
    categoryLimits: {
      'Alimentação': 1000,
      'Moradia': 1500,
      'Transporte': 500,
      'Lazer': 400,
      'Saúde': 350,
      'Assinaturas': 250,
    },
    cards: DEFAULT_CARDS.map((c) => ({ ...c })),
    cardItems: [],
    fixedExpenses: DEFAULT_FIXED_EXPENSES.map((e) => ({ ...e })),
    transactions: [
      { id: 'tx_101', monthId: currentMonthId, date: todayIso, title: 'Aluguel + Condomínio', category: 'Moradia', method: 'Pix', amount: 1250.00, type: 'expense', status: 'paid' },
      { id: 'tx_102', monthId: currentMonthId, date: todayIso, title: 'Supermercado Mensal', category: 'Alimentação', method: 'VR', amount: 520.00, type: 'expense', status: 'paid' },
      { id: 'tx_103', monthId: currentMonthId, date: todayIso, title: 'Salário do Mês', category: 'Renda', method: 'Débito', amount: 5200.00, type: 'income', status: 'paid' },
      { id: 'tx_104', monthId: currentMonthId, date: dayStr(Math.max(1, now.getDate() - 1)), title: 'Combustível / Uber', category: 'Transporte', method: 'Crédito', amount: 260.00, type: 'expense', status: 'paid' },
      { id: 'tx_105', monthId: currentMonthId, date: dayStr(Math.max(1, now.getDate() - 1)), title: 'Cinema + Jantar', category: 'Lazer', method: 'Crédito', amount: 320.00, type: 'expense', status: 'paid' },
      { id: 'tx_106', monthId: currentMonthId, date: dayStr(Math.max(1, now.getDate() - 2)), title: 'Padaria & Café', category: 'Alimentação', method: 'Dinheiro', amount: 180.00, type: 'expense', status: 'paid' },
      { id: 'tx_107', monthId: currentMonthId, date: dayStr(Math.max(1, now.getDate() - 3)), title: 'Farmácia', category: 'Saúde', method: 'Débito', amount: 190.00, type: 'expense', status: 'pending' },
      { id: 'tx_108', monthId: currentMonthId, date: dayStr(Math.max(1, now.getDate() - 3)), title: 'Streaming & Música', category: 'Assinaturas', method: 'Crédito', amount: 120.00, type: 'expense', status: 'paid' },
      { id: 'tx_109', monthId: currentMonthId, date: dayStr(Math.max(1, now.getDate() - 4)), title: 'Freela / Extra', category: 'Renda', method: 'Pix', amount: 550.00, type: 'income', status: 'paid' },
      { id: 'tx_201', monthId: prevMonthId, date: `${prevMonthId}-05`, title: 'Salário Anterior', category: 'Renda', method: 'Débito', amount: 5200.00, type: 'income', status: 'paid' },
      { id: 'tx_202', monthId: prevMonthId, date: `${prevMonthId}-10`, title: 'Aluguel', category: 'Moradia', method: 'Pix', amount: 1250.00, type: 'expense', status: 'paid' },
      { id: 'tx_203', monthId: prevMonthId, date: `${prevMonthId}-18`, title: 'Feira e Mercado', category: 'Alimentação', method: 'VR', amount: 740.00, type: 'expense', status: 'paid' },
    ],
  };
}
