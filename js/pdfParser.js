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
  'PARAMOUNT',
  'STAR+',
  'PRIME VIDEO',
  'DEEZER',
  'MICROSOFT 365',
  'ADOBE',
];

const IGNORED_LINE_PATTERNS = [
  /PAGAMENTO\s*(DE\s*FATURA|RECEBIDO|MINIMO|M[IÍ]NIMO|TOTAL|PARCIAL)/i,
  /SUBTOTAL/i,
  /TOTAL\s*(GERAL|DA\s*FATURA|PROXIMAS|PR[OÓ]XIMAS|PARCELADO|A\s*PAGAR)/i,
  /FATURA\s*ANTERIOR/i,
  /SALDO\s*(ANTERIOR|FINANCIADO|TOTAL)/i,
  /LIMITE\s*(TOTAL|UTILIZADO|DISPON[IÍ]VEL)/i,
  /CR[EÉ]DITOS\s*E\s*ESTORNOS/i,
  /DESPESAS\s*DO\s*M[EÊ]S/i,
  /ENCARGOS/i,
  /VALOR\s*(TOTAL|QUE\s*ENTRAR[AÁ])/i,
  /VENCIMENTO/i,
  /FECHAMENTO/i,
];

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

  // 1. Parcelado: PARC10/10, PARC 02/12, PARCELA 2/6, 03/10, 2 DE 10
  const parcMatch =
    description.match(/(?:PARC(?:ELA)?\.?\s*)(\d{1,2})\s*\/\s*(\d{1,2})/i) ||
    description.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/) ||
    description.match(/\b(\d{1,2})\s+de\s+(\d{1,2})\b/i);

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
function extractLinesFromTextContent(textContent) {
  const rows = [];
  const yTolerance = 3.5;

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
  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    return row.items.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim();
  });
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

  const allLines = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageLines = extractLinesFromTextContent(content);
    allLines.push(...pageLines);
  }

  // Padrão 1: DD/MM (ou DD/MM/AAAA) + descrição + valor BRL (ex: 20/01 MAGALU FL 1522PARC10/10 360,00)
  // Padrão 2: DD MMM (Nubank/Inter, ex: 05 OUT SPOTIFY 21,90)
  const lineRegexNumericDate = /^(\d{2}\/\d{2}(?:\/\d{2,4})?)\s+(.+?)\s+(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*,\d{2})$/;
  const lineRegexTextDate = /^(\d{2}\s+[A-ZÇ]{3})\s+(.+?)\s+(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*,\d{2})$/i;

  const parsedItems = [];

  for (const line of allLines) {
    if (IGNORED_LINE_PATTERNS.some((rx) => rx.test(line))) continue;

    const match = line.match(lineRegexNumericDate) || line.match(lineRegexTextDate);
    if (!match) continue;

    const rawDesc = match[2].trim();
    const rawAmount = match[3].trim();

    // Ignora valores negativos (pagamentos/estornos) ou zerados
    if (rawAmount.startsWith('-')) continue;
    const amount = parseBRLAmount(rawAmount);
    if (amount <= 0) continue;

    if (IGNORED_LINE_PATTERNS.some((rx) => rx.test(rawDesc))) continue;

    const billing = detectBillingType(rawDesc);

    parsedItems.push({
      description: rawDesc,
      amount,
      owner: 'Allyson',
      billingType: billing.billingType,
      startInstallment: billing.startInstallment,
      totalInstallments: billing.totalInstallments,
    });
  }

  return parsedItems;
}
