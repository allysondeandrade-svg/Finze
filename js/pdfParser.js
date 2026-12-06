// ============================================================================
// Finze — Leitor de Faturas em PDF (Multi-bancos BR via PDF.js)
// ============================================================================

const SUBSCRIPTION_KEYWORDS = [
  'AMAZONPRIME',
  'AMAZON PRIME',
  'AMAZON AD FREE',
  'NETFLIX',
  'SPOTIFY',
  'DISNEY',
  'HBO',
  'GLOBOPLAY',
  'YOUTUBE',
  'GOOGLE ONE',
  'GOOGLE STORAGE',
  'APPLE.COM',
  'ICLOUD',
  'CANVA',
  'CHATGPT',
  'OPENAI',
  'GYMPASS',
  'WELLHUB',
  'TOTALPASS',
  'UBER ONE',
  'MELI+',
  'MELIMAIS',
  'SEM PARAR',
  'VELOE',
  'ASSINATURA',
  'MENSALIDADE',
  'ANUIDADE',
  'PARAMOUNT',
  'STAR+',
  'PRIME VIDEO',
  'DEEZER',
  'MICROSOFT 365',
  'ADOBE',
];

const IGNORED_LINE_PATTERNS = [
  /PAGAMENTO\s*(DE\s*FATURA|RECEBIDO|MINIMO|M[IÍ]NIMO|TOTAL|PARCIAL|ON\s*LINE|VIA\s*CONTA|EFETUADO)/i,
  /SUBTOTAL/i,
  /TOTAL\s*(GERAL|DA\s*FATURA|PROXIMAS|PR[OÓ]XIMAS|PARCELADO|A\s*PAGAR)/i,
  /FATURA\s*ANTERIOR/i,
  /SALDO\s*(ANTERIOR|FINANCIADO|TOTAL)/i,
  /LIMITE\s*(TOTAL|UTILIZADO|DISPON[IÍ]VEL)/i,
  /CR[EÉ]DITOS\s*E\s*ESTORNOS/i,
  /DESPESAS\s*DO\s*M[EÊ]S/i,
  /ENCARGOS\s*(COBRADOS|PR[OÓ]XIMOS?|EM\s*CASO|DO\s*ROTATIVO|FINANCEIROS)/i,
  /TOTAL\s*A\s*PAGAR\s*EM\s*ENCARGOS/i,
  /VALOR\s*(TOTAL|QUE\s*ENTRAR[AÁ])/i,
  /VENCIMENTO/i,
  /FECHAMENTO/i,
];

function normalizeDescription(rawDesc) {
  const cleaned = String(rawDesc || '')
    .replace(/\\\//g, '/')
    .replace(/\s+-\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (/o\s*por\s*do\s*sol/i.test(cleaned)) {
    return 'Padaria';
  }
  return cleaned;
}

function parseBRLAmount(str) {
  const cleaned = String(str || '')
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function detectBillingType(description) {
  const upper = description.toUpperCase();

  // 1. Parcelado: PARC10/10, PARC 02/12, PARCELA 1\/2, PARCELA 2/6, 03/10, 2 DE 10
  const normalizedForParc = description.replace(/\\\//g, '/');
  const parcMatch =
    normalizedForParc.match(/(?:PARC(?:ELA)?\.?\s*)(\d{1,2})\s*\/\s*(\d{1,2})/i) ||
    normalizedForParc.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/) ||
    normalizedForParc.match(/\b(\d{1,2})\s+de\s+(\d{1,2})\b/i);

  if (parcMatch) {
    const startInst = parseInt(parcMatch[1], 10);
    const totalInst = parseInt(parcMatch[2], 10);
    if (startInst >= 1 && totalInst >= 2 && startInst <= totalInst && totalInst <= 60) {
      return {
        billingType: 'parcelado',
        startInstallment: startInst,
        totalInstallments: totalInst,
      };
    }
  }

  // 2. Assinatura: palavras-chave recorrentes conhecidas
  if (SUBSCRIPTION_KEYWORDS.some((kw) => upper.includes(kw))) {
    return {
      billingType: 'assinatura',
      startInstallment: 1,
      totalInstallments: 1,
    };
  }

  // 3. Em aberto quando não souber categorizar com certeza
  return {
    billingType: '',
    startInstallment: 1,
    totalInstallments: 1,
  };
}

/**
 * Reconstrói linhas visuais de uma página PDF agrupando itens pela coordenada Y.
 */
function extractLinesFromTextContent(textContent, pageWidth = 600) {
  const rows = [];
  const yTolerance = 5.5;

  for (const item of textContent.items) {
    const text = String(item.str || '').trim();
    if (!text) continue;
    const x = item.transform[4];
    const y = item.transform[5];

    let row = rows.find((r) => Math.abs(r.y - y) <= yTolerance);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ x, text });
  }

  // Ordena de cima para baixo (Y decrescente no PDF) e da esquerda para a direita (X crescente)
  rows.sort((a, b) => b.y - a.y);

  const fullLines = [];
  const leftColLines = [];
  const splitX = pageWidth * 0.57;

  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
    const full = row.items.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim();
    if (full) fullLines.push(full);

    // Suporte a faturas em 2 colunas (ex: Itaú: compras/serviços na coluna esquerda)
    const leftItems = row.items.filter((i) => i.x < splitX);
    if (leftItems.length > 0 && leftItems.length < row.items.length) {
      const leftText = leftItems.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim();
      if (leftText) leftColLines.push(leftText);
    }
  }

  return { fullLines, leftColLines };
}

/**
 * Extrai lançamentos de fatura a partir de um arquivo PDF (PicPay, Nubank, Itaú, Inter, C6, etc.).
 */
export async function parseInvoicePdf(file) {
  if (!window.pdfjsLib) {
    throw new Error('Biblioteca PDF.js não carregada. Recarregue a página e tente novamente.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const candidateLines = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const { fullLines, leftColLines } = extractLinesFromTextContent(content, viewport.width);
    candidateLines.push(...fullLines, ...leftColLines);
  }

  // Padrão 1: DD/MM (ou DD/MM/AAAA) + descrição + valor BRL (PicPay, Itaú, C6, etc.)
  // Padrão 2: DD MMM (ou DD MMM, AAAA — Nubank, InfinitePay)
  // Padrão 3: DD de mmm. AAAA (Inter, ex: 20 de ago. 2026 JIM.COM* AILSON ROSA (Parcela 03 de 03) - R$ 463,33)
  // Padrão 4: Encargos/Multa/Juros/IOF sem data (ex: Itaú "Multa por atraso 2,00 % 12,50", "IOF de financiamento ... 3,20")
  const lineRegexNumericDate = /^(\d{1,2}\/\d{2}(?:\/\d{2,4})?)\s+(.+?)\s+(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*,\d{2})$/;
  const lineRegexTextDate = /^(\d{1,2}\s+(?:de\s+)?[A-ZÇ]{3}\.?(?:,?\s+\d{2,4})?)\s+(.+?)\s+(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*,\d{2})$/i;
  const lineRegexFee = /^((?:Multa|Juros(?:\s+de\s+mora|\s+mora|\s+do\s+rotativo)?|Encargos(?:\s+Financiamento|\s+de\s+Financiamento)?|IOF(?:\s+de\s+financiamento|\s+Rotativo|\s+Adicional|\s+Di[aá]rio)?)\b[^0-9]*?)(?:\s+[\d.,]+\s*%.*)?\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})$/i;

  const parsedItems = [];
  const seenKeys = new Set();
  let inSimulationBlock = false;
  let detectedInvoiceTotal = null;

  const totalPatterns = [
    /Total\s+geral\s+dos\s+lan[çc]amentos\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /Subtotal\s+dos\s+lan[çc]amentos\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /Total\s+dos\s+lan[çc]amentos\s+atuais\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
    /Total\s+(?:da\s+sua\s+fatura|da\s+fatura|desta\s+fatura)\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i,
  ];

  for (const line of candidateLines) {
    // Detecta o valor total oficial da fatura para conferência
    if (detectedInvoiceTotal === null) {
      for (const rx of totalPatterns) {
        const tm = line.match(rx);
        if (tm) {
          const val = parseBRLAmount(tm[1]);
          if (val > 0) {
            detectedInvoiceTotal = val;
            break;
          }
        }
      }
    }

    // Ignora blocos de simulação de crédito rotativo / pagamento mínimo
    if (/Encargos\s+pr[oó]ximos\s+per[ií]odos|Em\s+caso\s+de\s+pagamento\s+m[ií]nimo|Simula[çc][aã]o\s+de\s+Compras/i.test(line)) {
      inSimulationBlock = true;
      continue;
    }
    if (/Transa[çc][õo]es\s+Nacionais|Lan[çc]amentos:\s*(compras|produtos)|Despesas\s+da\s+fatura|Todos\s+os\s+lan[çc]amentos/i.test(line)) {
      inSimulationBlock = false;
    }

    if (IGNORED_LINE_PATTERNS.some((rx) => rx.test(line))) continue;

    let rawDate = '';
    let rawDesc = '';
    let rawAmount = '';
    let isFeeLine = false;

    const match = line.match(lineRegexNumericDate) || line.match(lineRegexTextDate);
    if (match) {
      rawDate = match[1].trim();
      rawDesc = match[2].trim();
      rawAmount = match[3].trim();
    } else if (!inSimulationBlock) {
      const feeMatch = line.match(lineRegexFee);
      if (!feeMatch) continue;
      rawDate = 'ENCARGO';
      rawDesc = feeMatch[1].replace(/[(:]+$/, '').trim();
      rawAmount = feeMatch[2].trim();
      isFeeLine = true;
    } else {
      continue;
    }

    // Ignora valores negativos (pagamentos/estornos) ou zerados
    if (rawAmount.startsWith('-')) continue;
    const amount = parseBRLAmount(rawAmount);
    if (amount <= 0) continue;

    if (IGNORED_LINE_PATTERNS.some((rx) => rx.test(rawDesc))) continue;

    // Evita duplicar caso a mesma linha apareça em fullLines e leftColLines
    const dedupKey = `${rawDate}|${rawDesc}|${amount}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const description = normalizeDescription(rawDesc);
    const billing = isFeeLine
      ? { billingType: 'pontual', startInstallment: 1, totalInstallments: 1 }
      : detectBillingType(rawDesc);

    parsedItems.push({
      description,
      amount,
      owner: 'Allyson',
      billingType: billing.billingType,
      startInstallment: billing.startInstallment,
      totalInstallments: billing.totalInstallments,
    });
  }

  parsedItems.expectedTotal = detectedInvoiceTotal;
  return parsedItems;
}

function parseFlexibleAmount(str) {
  const cleaned = String(str || '')
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return NaN;

  // Formato BR (1.234,56 ou 360,00)
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  // Formato US / Nubank CSV (360.00 ou 1234.56)
  return parseFloat(cleaned);
}

function splitCsvLine(line, delimiter) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Extrai lançamentos de fatura a partir de um arquivo CSV (Nubank, C6, Inter, Itaú, PicPay, etc.).
 */
export async function parseInvoiceCsv(file) {
  const text = await file.text();
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (!lines.length) return [];

  // Detecta delimitador predominante (; ou , ou tab)
  const sample = lines[0];
  const semiCount = (sample.match(/;/g) || []).length;
  const commaCount = (sample.match(/,/g) || []).length;
  const tabCount = (sample.match(/\t/g) || []).length;
  const delimiter = tabCount > semiCount && tabCount > commaCount ? '\t' : semiCount >= commaCount && semiCount > 0 ? ';' : ',';

  const rows = lines.map((l) => splitCsvLine(l, delimiter));
  const firstRowLower = rows[0].map((c) => c.toLowerCase());

  let descIdx = firstRowLower.findIndex((h) =>
    /(descri|estabelec|title|lan[çc]amento|hist[oó]rico|merchant)/i.test(h)
  );
  if (descIdx === -1) {
    descIdx = firstRowLower.findIndex((h) => /nome/i.test(h) && !/cart[aã]o/i.test(h));
  }

  let amountIdx = firstRowLower.findIndex((h) => /valor\s*\(?em\s*r\$\)?|valor\s*r\$/i.test(h));
  if (amountIdx === -1) {
    amountIdx = firstRowLower.findIndex(
      (h) => /(valor|amount|pre[çc]o|total)/i.test(h) && !/(us\$|d[oó]lar|cota[çc][aã]o)/i.test(h)
    );
  }
  const parcelIdx = firstRowLower.findIndex((h) => /parcela/i.test(h));

  const hasHeader = descIdx !== -1 || amountIdx !== -1;
  const startRow = hasHeader ? 1 : 0;

  // Fallback se não houver cabeçalho reconhecido (ex: Data, Descrição, Valor)
  if (descIdx === -1) descIdx = rows[startRow]?.length >= 3 ? 1 : 0;
  if (amountIdx === -1) amountIdx = (rows[startRow]?.length || 1) - 1;

  const parsedItems = [];

  for (let i = startRow; i < rows.length; i++) {
    const cols = rows[i];
    if (!cols || cols.length < 2) continue;

    const rawDesc = String(cols[descIdx] || '').trim();
    const rawAmountStr = String(cols[amountIdx] || '').trim();
    if (!rawDesc || !rawAmountStr) continue;

    const amount = parseFlexibleAmount(rawAmountStr);
    if (isNaN(amount) || amount <= 0) continue;

    const parcelCell = parcelIdx !== -1 ? String(cols[parcelIdx] || '').trim() : '';
    const billing = detectBillingType(parcelCell ? `${rawDesc} ${parcelCell}` : rawDesc);
    if (!billing.billingType && /^([uú]nica|1\/1)$/i.test(parcelCell)) {
      billing.billingType = 'pontual';
    }
    const description = normalizeDescription(rawDesc);

    parsedItems.push({
      description,
      amount,
      owner: 'Allyson',
      billingType: billing.billingType,
      startInstallment: billing.startInstallment,
      totalInstallments: billing.totalInstallments,
    });
  }

  return parsedItems;
}

/**
 * Aceita automaticamente arquivo PDF ou CSV de fatura.
 */
export async function parseInvoiceFile(file) {
  const name = String(file?.name || '').toLowerCase();
  const type = String(file?.type || '').toLowerCase();
  if (name.endsWith('.csv') || type.includes('csv')) {
    return parseInvoiceCsv(file);
  }
  return parseInvoicePdf(file);
}
