# Finze — Contexto e Regras do Projeto

Este arquivo resume a arquitetura, regras de negócio e preferências combinadas para o aplicativo **Finze** (`https://allysondeandrade-svg.github.io/Finze/`), hospedado no GitHub Pages (repositório `allysondeandrade-svg/Finze`, branch `main`).

## 1. Estrutura e Cache-Busting
- **Frontend**: `index.html`, `css/styles.css`, `js/config.js`, `js/api.js`, `js/store.js`, `js/ui.js`, `js/app.js`, `js/pdfParser.js`, `avatar.png`.
- **Backend Google Sheets**: `apps-script/Code.gs` (planilha `1YU8kpzQZgTI8IOMHohBQkQ3b0RXKqTrJ0BB9FvypjSg`).
- **REGRA CRÍTICA de módulos ES**: todos os imports (`index.html`, `api.js`, `store.js`, `ui.js`, `app.js`) usam o mesmo query param de versão (atualmente `?v=38`). Sempre incrementar **todos juntos** para evitar instâncias duplicadas de `state` no navegador.
- Sempre fazer `git commit` e `git push origin main` ao finalizar alterações para publicar no GitHub Pages.

## 2. Abas e Telas do Aplicativo
- **Barra inferior**: `Início`, `Lançamentos`, `+` (Novo Lançamento), `Despesas`, `Cartões`.
- **Início**:
  - Avatar com foto (`avatar.png` sem fundo, adaptando ao tema claro/escuro).
  - Card Hero: **Balanço do Mês** = `Despesas fixas + Cartões de Allyson`; subcards **Despesas** e **Cartões** (apenas Allyson) com ícones e valores brancos; badge superior com seta `↑/↓` e variação percentual do mês atual vs anterior em branco.
  - Botões de acesso rápido: **Orçamento**, **Resumo Cartões** (gastos agrupados por responsável e estabelecimento — mesmo nome no mesmo cartão soma em 1 linha) e **Pagamentos Futuros** (parcelas futuras pendentes mês a mês).
- **Lançamentos**:
  - Categorias de despesa (botões com ícones): `Comida`, `Bebida`, `Mercado`, `Farmácia`, `Outros` (e `Renda` para receitas).
  - Formas de pagamento (botões com ícones): `Pix`, `Débito`, `Crédito`, `Dinheiro`, `VR`.
  - Status em 2 botões: `Pago` e `Pendente`.
  - Edição de lançamentos (lápis) e resumo com valor total ao filtrar por **Pendentes**.
- **Despesas**:
  - Despesas fixas mensais ordenadas por dia de vencimento, nome completo sem corte no mobile, botões `Pagar/Pago` (por mês, deixando o card e o ícone do dia acinzentados), `Editar` (lápis) e `Excluir` (remove a partir do mês atual mantendo meses anteriores).
- **Cartões**:
  - Card **Resumo** no topo com colunas `Falta Pagar` e `Total` para os 3 responsáveis: **Allyson** (verde `#15803d`), **Elisangela** (roxo `#7c3aed`) e **JBC ELETRO** (mostarda `#ca8a04`).
  - Cada cartão tem `Pagar/Pago` (por mês, deixando o card e o ícone do dia em cor neutra), `Editar` (nome e dia) e expansão com itens da fatura (com `Editar` e `Excluir`).
  - **Divisão 50/50** (bolinha meio verde, meio roxo): divide o valor em 2 linhas (Allyson e Elisangela) preservando centavos exatos.
  - 3 modos de lançamento: **Adicionar**, **Em massa** (planilha rápida com cores, ícones Pino/Calendário/Cartão e máscara `R$ 00,00`) e **Subir Fatura** (aceita `.pdf` e `.csv` com conferência automática do valor total da fatura).

## 3. Regras do Leitor de Faturas (`js/pdfParser.js`)
- Suporta **CSV** (Nubank, C6 Bank priorizando `Valor (em R$)` e `Descrição`, Inter, etc.) e **PDF** via PDF.js:
  - **PicPay**: `DD/MM`, `PARC10/10`, ignora simulação de crédito rotativo.
  - **Itaú**: layout em 2 colunas (compras + produtos/serviços), captura `Multa`, `Juros/Juros de mora`, `Encargos Financiamento` e `IOF` (> 0), apelido automático `OPorDoSol` → `Padaria`.
  - **InfinitePay**: data `DD MMM, AAAA` e `Parcela 1\/2`.
  - **Inter**: data `DD de mmm. AAAA`, limpa `-` do beneficiário, ignora `PAGAMENTO ON LINE`.

## 4. Google Sheets (`apps-script/Code.gs`)
- 5 abas criadas automaticamente: `Cartoes`, `Faturas_Cartoes`, `Despesas`, `Lancamentos`, `Orcamentos`.
- Status de pagamento por mês salvo na coluna `paidMonths` (texto `@`, ex: `2026-11, 2026-12`) com `LockService` no `doPost`.
- IDs sempre gerados com `makeUniqueId` (`prefix_timestamp_random`) para evitar sobrescrita no cadastro em massa.
