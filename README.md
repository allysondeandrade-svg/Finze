# Finze — Controle Financeiro Pessoal

Aplicativo web mobile-first (PWA) para controle de finanças pessoais, hospedado no **GitHub Pages** e integrado ao **Google Sheets** como base de dados.

## Paleta de Cores

- **Profundo:** `#0c343d`
- **Primário:** `#134f5c`
- **Destaque:** `#45818e`
- **Modo Claro & Modo Escuro** com alternância instantânea e persistência local.

## Estrutura do Projeto

```text
Finpes/
├── index.html             # Interface principal do Finze (mobile-first / PWA)
├── manifest.json          # Manifesto PWA (instalação na tela inicial)
├── favicon.svg            # Ícone oficial do Finze
├── css/
│   └── styles.css         # Tokens da marca, animações e ajustes visuais
├── js/
│   ├── config.js          # ID da planilha, categorias, meios e dados iniciais
│   ├── api.js             # Comunicação com Google Apps Script + fallback localStorage
│   ├── store.js           # Estado da aplicação, filtros e regras de negócio
│   ├── ui.js              # Renderização de cards, gráfico de rosca e listas
│   └── app.js             # Eventos, navegação, modais, tema e sincronização
└── apps-script/
    └── Code.gs            # Script para colar no Google Sheets (API JSON gratuita)
```

## Como Hospedar no GitHub Pages

1. Crie um repositório novo no GitHub (ex: `finze`).
2. Conecte esta pasta local ao repositório e envie os arquivos:
   ```bash
   git remote add origin https://github.com/SEU-USUARIO/finze.git
   git push -u origin main
   ```
3. No GitHub, abra **Settings → Pages**.
4. Em **Build and deployment → Source**, selecione **Deploy from a branch**.
5. Escolha a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
6. Em poucos instantes o Finze estará online em `https://SEU-USUARIO.github.io/finze/`.

## Como Conectar à Planilha do Google Sheets

1. Abra sua planilha do Finze no Google Sheets.
2. No menu superior, clique em **Extensões → Apps Script**.
3. Copie todo o conteúdo de `apps-script/Code.gs`, cole no editor e salve.
4. Clique em **Implantar → Nova implantação → App da Web**:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
5. Copie a URL gerada (termina em `/exec`).
6. Abra o Finze, clique no ícone de **Configurações (engrenagem)** e cole a URL (ou coloque em `defaultAppsScriptUrl` no arquivo `js/config.js`).

> O script trabalha inicialmente apenas com a aba `Dez`, preservando todas as demais abas já existentes na sua planilha. Novas abas e colunas serão configuradas conforme o desenvolvimento do Finze.
