<!-- Compatibilidade com o link "voltar ao topo" -->
<a id="readme-top"></a>

<!-- SHIELDS -->
[![Feito para Sarinhah][Sarinhah-shield]][Sarinhah-url]
[![Demo][demo-shield]][demo-url]
[![Último commit][commit-shield]][commit-url]
[![Tamanho do repo][size-shield]][repo-url]
<br />
<br />

<!-- LOGO E TÍTULO -->
<div align="center">
  <a href="https://booklieee.vercel.app">
    <img src="docs/design/app-icon.png" alt="BookLie" width="120" height="120">
  </a>

  <h1 align="center">BookLie</h1>

  <p align="center">
    Sua estante, suas metas de leitura e a Amelie torcendo por você.
    <br />
    Um PWA de leitura feito para iPhone, com meta diária, sequência 🔥, retrospectiva do ano e uma lojinha de biscoitinhos.
    <br />
    <br />
    <a href="https://booklieee.vercel.app"><strong>Abrir o app »</strong></a>
    <br />
    <br />
    <a href="https://github.com/ArthurDevLeal/Booklie/issues/new?labels=bug">Reportar bug</a>
    &middot;
    <a href="https://github.com/ArthurDevLeal/Booklie/issues/new?labels=enhancement">Sugerir recurso</a>
  </p>
</div>

<img src="docs/screenshots/hero.png" alt="Telas do BookLie: detalhe do livro, Hoje e Estatísticas" width="100%">

> 📸 As capturas deste README foram tiradas do app em produção, em viewport de iPhone, com uma **estante de exemplo** (livros reais e capas da Open Library). Elas não são os dados reais de ninguém.

---

<!-- ÍNDICE -->
<details>
  <summary>Índice</summary>
  <ol>
    <li><a href="#sobre">Sobre o projeto</a>
      <ul>
        <li><a href="#telas">Telas</a></li>
      </ul>
    </li>
    <li><a href="#funcionalidades">Funcionalidades</a></li>
    <li><a href="#stack">Feito com</a></li>
    <li><a href="#comecando">Começando</a>
      <ul>
        <li><a href="#prerequisitos">Pré-requisitos</a></li>
        <li><a href="#instalacao">Instalação</a></li>
        <li><a href="#supabase">Configurando o Supabase</a></li>
        <li><a href="#rodando">Rodando e testando</a></li>
      </ul>
    </li>
    <li><a href="#arquitetura">Arquitetura</a>
      <ul>
        <li><a href="#offline">Offline-first e sincronização</a></li>
        <li><a href="#estrutura">Estrutura de pastas</a></li>
      </ul>
    </li>
    <li><a href="#desempenho">Desempenho</a></li>
    <li><a href="#docs">Documentação</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contribuindo">Contribuindo</a></li>
    <li><a href="#licenca">Licença</a></li>
    <li><a href="#contato">Contato</a></li>
    <li><a href="#agradecimentos">Agradecimentos</a></li>
  </ol>
</details>

---

<!-- SOBRE -->
<a id="sobre"></a>
## Sobre o projeto

**BookLie** organiza os livros de uma leitora só: o que ela **quer ler**, o que está **lendo** e o que **já leu**.
O nome vem da **Amelie**, a cachorrinha dela — que é o ícone, a voz e a dona das mensagens do app. É um presente pessoal, não um produto de mercado, então o app conhece um leitor só e fala com ele pelo apelido.

O que ele faz de diferente de um "Skoob da vida":

* **Registrar leitura tem que ser mais rápido que pensar em não registrar.** Dois toques: "estou na página 160" ou "li 20 páginas", com a porcentagem animando na hora.
* **Meta diária que se recalcula sozinha.** Ela escolhe até quando quer terminar o livro; o app calcula páginas por dia, e a meta cai quando ela adianta e sobe quando ela atrasa — sem culpa.
* **Sequência estilo Duolingo, com perdão.** Um dia esquecido por semana é congelado ❄️ em vez de quebrado, e dá para recuperar um dia que ela esqueceu de registrar.
* **Funciona offline de verdade.** A tela lê do IndexedDB (Dexie) e as mudanças sobem para o Supabase quando a rede volta; capas ficam em cache no service worker.
* **Parece nativo do iPhone.** Vidro, safe areas, sheets, tela cheia, tema claro e escuro seguindo o sistema — e nada de cara de template.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

<!-- TELAS -->
<a id="telas"></a>
### Telas

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/estante.png" width="100%" alt="Estante"><br><sub><b>Estante</b> · lista por status, progresso e último registro</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/estante-prateleira.png" width="100%" alt="Prateleira"><br><sub><b>Prateleira</b> · lombadas geradas pela cor da capa</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/livro.png" width="100%" alt="Detalhe do livro"><br><sub><b>Detalhe do livro</b> · capa no hero, progresso e meta</sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/registrar.png" width="100%" alt="Registrar leitura"><br><sub><b>Registrar leitura</b> · prévia ao vivo da porcentagem</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/estatisticas.png" width="100%" alt="Estatísticas"><br><sub><b>Estatísticas</b> · páginas, sequência e meses</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/conquistas.png" width="100%" alt="Conquistas"><br><sub><b>Conquistas</b> · 15 selos e desafios de semana, mês e ano</sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/jornada.png" width="100%" alt="Minha jornada"><br><sub><b>Minha jornada</b> · timeline de tudo que ela terminou</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/loja.png" width="100%" alt="Lojinha da Amelie"><br><sub><b>Lojinha</b> · biscoitinhos, cartão com limite e vitrine</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/leitura.png" width="100%" alt="Hora da leitura"><br><sub><b>Hora da leitura</b> · timer com som gerado no aparelho</sub></td>
  </tr>
</table>

<br>

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/hoje.png" width="78%" alt="Hoje no tema claro"><br><sub><b>Hoje</b> · tema claro</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/hoje-escuro.png" width="78%" alt="Hoje no tema escuro"><br><sub><b>Hoje</b> · tema escuro</sub></td>
  </tr>
</table>

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- FUNCIONALIDADES -->
<a id="funcionalidades"></a>
## Funcionalidades

### 🏠 Hoje
- Carrossel dos livros em leitura com capa em 3D (a grossura do livro vem do número de páginas) e a porcentagem gigante.
- Mensagem sorteada da Amelie (que muda conforme sequência, meta e horário), sequência 🔥, "faltam X páginas hoje" e a semana em foguinhos com congelamento ❄️.
- Fila dos próximos livros e atalhos para conversar, timer e lojinha.
- Fundo vinho vivo (shader em WebGL) que puxa a cor da capa do livro em exibição.

### 📚 Estante
- Abas por status com contador: **Lendo · Quero ler · Lidos · Abandonados**, salvas no aparelho.
- Três visões: lista com progresso, grade de capas e **prateleira com lombadas** geradas pela cor média da capa (largura proporcional às páginas, título vertical).
- Busca por título/autor, menu rápido (Conquistas, Coleções, Citações) e "Ver minha jornada" na aba Lidos.
- Selo **2x, 3x…** nas releituras.

### ➕ Adicionar livro
- Busca simultânea na **Open Library** e na **Google Books**, com resultados em seções e sem duplicar ISBN.
- Cadastro manual como saída quando não acha (ou quando está sem internet).
- **Fotos de capa e de lombada** pela câmera, com recorte por cantos, lupa, realce e prévia de como a lombada fica na prateleira.
- Aviso de livro repetido (mesmo ISBN ou título + autor) e sinopse editável.

### 📝 Registrar leitura
- Dois modos: **"Estou na página X"** e **"Li X páginas"**, com atalhos de +5, +10, +25 e +50.
- Prévia ao vivo ("140 → 160 · +20 páginas · 57%"), aviso de meta batida e pergunta "Terminou? 🎉" ao chegar na última página.
- Correção para trás (página negativa) com confirmação, e histórico **editável** por dia.

### 🎯 Meta, sequência e perdão
- Meta diária calculada com o progresso do **início do dia**: ler a mais adianta e no dia seguinte a meta cai; ler a menos sobe, sem drama.
- Prazo vencido vira "tudo o que falta" e o app oferece escolher nova data.
- Sequência com **1 congelamento por semana** e **recuperação de um dia esquecido** (uma vez por semana).
- A mesma regra existe em TypeScript (`src/lib/reading.ts`) e em SQL (`pages_remaining_today`), testada com os mesmos casos (M1–M6, S1–S5 no `docs/PRD.md`).

### 📖 Detalhe do livro
- Hero com a capa em tela cheia, bloco de identidade, ação principal conforme o status e a barra de progresso com a meta.
- Abas **Detalhes · Histórico · Citações · Parecidos**.
- Timeline do histórico com edição de registro, leituras anteriores e avaliações antigas.
- Menu ⋯ para editar, abandonar, retomar, reler ou excluir (com o histórico).

### ⭐ Avaliação e releitura
- Nota de 1 a 5 **com meia estrela**, arrastando, e comentário de até 2.000 caracteres.
- Reler cria uma nova leitura mantendo o histórico da anterior; o selo "2x" aparece na estante e na jornada.

### 📊 Estatísticas e retrospectiva
- Tiles do ano (livros, páginas, sequência atual e maior), dias lendo, média por dia lido e gráfico de páginas por mês.
- **Retrospectiva** em telas de story: livros do ano, páginas, mês mais forte, favorito, recordes, citação e um PNG 1080×1920 para compartilhar.

### 🏅 Conquistas, coleções e citações
- **15 selos** + desafios automáticos de semana (ler em 5 dias), mês (terminar 2 livros) e ano (meta de livros), com recompensa em biscoitinhos.
- **Coleções** criadas por ela, com mosaico de capas ("Brasileiras", "No meu coração"…).
- **Citações** com foto da página (OCR/recorte) e/ou trecho digitado, e **adesivo PNG** para story nos modelos Capa, Linha, Números e Ficha.

### ⏱️ Hora da leitura
- Timer imersivo com visualizador de som ao redor da Amelie e sons **gerados no aparelho** (chuva, mar, lareira, passarinhos, ruído marrom, música calma, silêncio) — sem arquivo, funciona offline.
- Integração opcional com uma playlist do Spotify e registro das páginas no fim do tempo.

### 🦴 Lojinha da Amelie
- Ela ganha **1 biscoitinho por página lida** e troca por mimos que o Arthur entrega (livros, marca-textos, doces, presentes).
- Cartão com **limite** e saldo que pode ficar negativo (dívida paga com as próximas páginas), extrato, bônus com motivo, pedidos e status de entrega.
- O Arthur vê só o necessário (saldo, extrato e pedidos), com avisos no sino para os dois lados.

### 💬 Amelie de verdade (IA) e recados
- **Chat com a Amelie** via Edge Function no OpenRouter, com o contexto da leitura (estante, meta, sequência) resumido — nunca os registros brutos.
- O chat pode propor registrar leitura ou adicionar livro, mas **só grava depois que ela confirma** no cartão.
- **Recados do Arthur** (texto e/ou foto) aparecem como alerta em qualquer tela, com Realtime + push quando o app está fechado.

### 📱 PWA, offline e acessibilidade
- Instalável na Tela de Início do iPhone (iOS 16.4+), tela cheia, só vertical, com service worker e precache do app shell e das capas.
- **Lembrete push diário** no horário escolhido, de 15 em 15 minutos, só se ainda faltar página.
- Tema **claro, escuro ou automático**, confete opcional, "menos animação" respeitando `prefers-reduced-motion`, toque mínimo de 44×44, contraste AA e `aria-label` em PT-BR.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- STACK -->
<a id="stack"></a>
## Feito com

[![React][react-badge]][react-url]
[![TypeScript][ts-badge]][ts-url]
[![Vite][vite-badge]][vite-url]
[![Tailwind CSS][tailwind-badge]][tailwind-url]
[![Motion][motion-badge]][motion-url]
[![Supabase][supabase-badge]][supabase-url]
[![PWA][pwa-badge]][pwa-url]
[![Vercel][vercel-badge]][vercel-url]
[![Vitest][vitest-badge]][vitest-url]

| Camada | Escolha | Por quê |
|---|---|---|
| UI | React 19 + TypeScript + Vite | rápido de iterar, tipado de ponta a ponta |
| Rotas | `react-router` | poucas rotas, SPA |
| Estilo | Tailwind CSS v4 com tokens em CSS (`@theme`) | trocar cor/tema em um lugar só |
| Animação | Motion (`motion/react`) | sheets, transições entre telas, confete |
| Dados locais | Dexie + `dexie-react-hooks` | a tela lê o IndexedDB e reage sem estado global |
| Backend | Supabase | Auth Google, Postgres com RLS, Storage, Edge Functions |
| Offline | `vite-plugin-pwa` (Workbox) | manifest, service worker, cache de capas |
| Testes | Vitest | regras de negócio (`src/lib/reading.ts`) e merge do sync |
| Deploy | Vercel | deploy no push, `booklieee.vercel.app` |

Extras que fazem a festa: `lucide-react` (ícones), `@number-flow/react` (dígitos rolando), `@paper-design/shaders-react` (o pano vinho em WebGL), `swiper` (abas e carrossel), `tesseract.js` (OCR das citações) e `oxlint` no lugar do ESLint.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- COMEÇANDO -->
<a id="comecando"></a>
## Começando

Para rodar uma cópia local você precisa de uma conta no Supabase (o plano gratuito serve) e de um login Google configurado.

<a id="prerequisitos"></a>
### Pré-requisitos

* [Node.js](https://nodejs.org/) 20.19+ (recomendado 22 ou mais novo) e npm
* [Supabase CLI](https://supabase.com/docs/guides/cli) para aplicar as migrações e publicar as Edge Functions
* Uma conta/projeto no [Supabase](https://supabase.com/)
* (Opcional) chave da [Google Books API](https://developers.google.com/books/docs/v1/getting_started) — a busca funciona só com a Open Library sem ela
* (Opcional) par de chaves VAPID para o push: `npx web-push generate-vapid-keys`

<a id="instalacao"></a>
### Instalação

1. Clone o repositório
   ```sh
   git clone https://github.com/ArthurDevLeal/Booklie.git
   cd Booklie
   ```

2. Instale as dependências
   ```sh
   npm install
   ```

3. Copie o exemplo de variáveis e preencha
   ```sh
   cp .env.example .env.local
   ```
   ```dotenv
   VITE_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publishable
   VITE_GOOGLE_BOOKS_KEY=opcional
   VITE_VAPID_PUBLIC_KEY=opcional
   ```
   > `.env.local` fica fora do git. Na Vercel, as duas variáveis do Supabase são criadas sozinhas pela integração oficial do Supabase.

<a id="supabase"></a>
### Configurando o Supabase

1. **Aplicar as migrações** (`supabase/migrations/0001` a `0014`): esquema, RLS, triggers, `pages_remaining_today`, lojinha, coleções, citações, recados e `pg_cron`.
   ```sh
   supabase link --project-ref SEU_PROJECT_REF
   supabase db push
   ```

2. **Habilitar o login com Google** em *Authentication → Providers → Google* (Client ID e Secret do Google Cloud) e cadastrar as URLs:
   - Site URL: `https://booklieee.vercel.app`
   - Redirect URLs: `https://booklieee.vercel.app` e `http://localhost:5173`

3. **Publicar as Edge Functions**
   ```sh
   supabase functions deploy chat send-note send-reminders
   ```
   e configurar os secrets:
   ```sh
   supabase secrets set OPENROUTER_API_KEY=sua-chave \
     VAPID_PRIVATE_KEY=sua-privada VAPID_SUBJECT=mailto:voce@exemplo.com
   ```

4. **Agendar o lembrete diário**: `pg_cron` a cada 15 minutos chamando `send-reminders` via `pg_net`, com a URL do projeto e a secret key guardadas no **Vault** (migração `0004` já habilita as extensões; o agendamento é feito no dashboard ou por SQL).

5. **Deploy da Vercel**: importe o repositório, mantenha o preset Vite e as variáveis acima. O `vercel.json` cuida das rewrites da SPA e a função `api/capa.ts` serve capas externas com CORS para o gerador de adesivos.

<a id="rodando"></a>
### Rodando e testando

```sh
npm run dev        # desenvolvimento em http://localhost:5173
npm run build      # build de produção (gera o service worker)
npm run preview    # serve o build pronto
npm test           # vitest: regras de leitura, meta, streak, sync e outras funções puras
npm run lint       # oxlint
```

> **Importante no iPhone:** push, instalação e login com Google só funcionam de verdade no app **adicionado à Tela de Início** (iOS 16.4+), e o armazenamento do app instalado é separado do Safari. Por isso o onboarding instala primeiro e loga depois. Teste pela URL do deploy da Vercel, não só pelo `localhost`.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- ARQUITETURA -->
<a id="arquitetura"></a>
## Arquitetura

```
iPhone (PWA instalado)
 ├─ React UI ──lê──> Dexie (IndexedDB)   ← fonte da verdade da tela, zero delay
 │      └─escreve─> Dexie + outbox
 ├─ sync.ts ──push outbox / pull por synced_at──> Supabase Postgres (RLS)
 ├─ books-api.ts ──fetch──> Open Library / Google Books
 └─ Service Worker: app shell + capas em cache, recebe push

Supabase
 ├─ Auth (Google)
 ├─ Postgres: profiles, books, readings, reading_logs, collections, quotes,
 │            app_events, push_subscriptions, love_notes e as tabelas da lojinha
 ├─ Storage: bucket book-images (capas, lombadas, citações e recados)
 ├─ Edge Functions: chat (OpenRouter), send-note (push de recado) e send-reminders
 └─ pg_cron a cada 15 min ──> send-reminders ──> Web Push
```

<a id="offline"></a>
### Offline-first e sincronização

1. A UI **só lê** do Dexie (`useLiveQuery`) e **só escreve** pelas funções de `src/lib/db.ts`.
2. Cada escrita grava a linha e uma entrada no `outbox` **na mesma transação** e dispara `sync()` sem esperar.
3. `sync()` faz **push** em lote (`upsert` respeitando as foreign keys) e **pull** por `synced_at > cursor`, aplicando a linha remota só se `updated_at` for mais novo — conflito é *last-write-wins*.
4. Apagar é **soft delete** (`deleted_at`); o progresso é **derivado** dos registros, nunca uma coluna de cache.
5. IDs são `crypto.randomUUID()` gerados no cliente, então a linha existe antes de chegar ao servidor.
6. "Hoje" sempre vem de `src/lib/day.ts`, no fuso do perfil (`America/Sao_Paulo` por padrão) — nunca de `new Date()` solto.

Exceções conscientes ao offline-first: autenticação, assinatura de push, upload de fotos (entra na fila), a lojinha (saldo conferido no servidor) e o chat/recados (online).

<a id="estrutura"></a>
### Estrutura de pastas

```
src/
  App.tsx                # rotas, pilha de telas e tab bar
  main.tsx               # monta o app, registra o SW
  styles/tokens.css      # cores, raio, vidro — a fonte da verdade do tema
  screens/               # uma tela por arquivo (Today, Shelf, BookDetail, Shop…)
  components/            # Sheet, TabBar, Book3D, Spine, Celebration, WineField…
  lib/
    db.ts                # schema Dexie + única porta de escrita (outbox)
    sync.ts              # push/pull e resolução de conflito
    reading.ts           # progresso, meta, streak, recuperação (funções puras)
    day.ts               # "hoje" no fuso do perfil
    books-api.ts         # Open Library + Google Books
    covers.ts            # cor da lombada / capa gerada
    achievements.ts      # selos e desafios
    shop.ts              # lojinha (direto no Supabase)
    chat.ts              # chat com a Amelie
    notes.ts             # recados do Arthur
    sounds.ts            # sons do timer gerados com Web Audio
    sticker.ts           # adesivos PNG desenhados em canvas
supabase/
  migrations/            # SQL versionado (0001…0014)
  functions/             # chat, send-note, send-reminders (Deno)
  tests/                 # casos SQL das regras de meta e da lojinha
api/capa.ts              # função da Vercel que faz proxy de capas com CORS
docs/                    # PRD, arquitetura, modelo de dados, telas, design e mensagens
scripts/perf/            # benchmarks de navegação e de recorte (headless)
```

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- DESEMPENHO -->
<a id="desempenho"></a>
## Desempenho

O app precisa ser leve no iPhone dela, então tudo é medido antes e depois — e o que não ganha é revertido. O diário completo está em [`PERF.md`](PERF.md); o resumo das conquistas:

| Medida | Antes | Depois |
|---|---|---|
| Trocar de tela e voltar: quadros perdidos (CPU 4×) | 25 | **4** |
| Pior quadro ao voltar | 333 ms | **67 ms** |
| Arrastar o canto no Recortar (rasterização) | 45 ms | **30 ms** |
| Arrastar com Realçar | 65 ms | **39 ms** |

O que mais pesou: as quatro abas ficam **sempre montadas** por baixo (com o endereço congelado e `inert`), então voltar para elas não remonta carrossel, calendário e estante. O bundle inicial ainda é o ponto aberto: ~1 MB (313 KB gzip), com meta de ficar abaixo de 200 KB.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- DOCS -->
<a id="docs"></a>
## Documentação

Este README é o cartão de visitas; o projeto é documentado como se outra pessoa (ou outra IA) fosse mexer nele amanhã:

| Documento | O que tem |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | escopo por versão, regras de negócio (progresso, meta, streak, lojinha) e os casos de teste M1–M6, S1–S5, P1–P2, L1–L7 |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | stack, offline-first/sync, APIs de livros, push, riscos e ordem de implementação |
| [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) | SQL, RLS, triggers e o schema do Dexie |
| [`docs/SCREENS.md`](docs/SCREENS.md) | cada tela, estado e fluxo (inclusive os vazios e os estados de erro) |
| [`docs/DESIGN.md`](docs/DESIGN.md) | tokens, Liquid Glass, tipografia, componentes e movimento |
| [`docs/MESSAGES.md`](docs/MESSAGES.md) | os textos da Amelie |
| [`docs/design/`](docs/design) | ícone, referências visuais e o canvas das telas |
| [`PRODUCT.md`](PRODUCT.md) | propósito, usuária, princípios de produto |
| [`PERF.md`](PERF.md) | o diário de desempenho (inclusive o que não funcionou) |
| [`CLAUDE.md`](CLAUDE.md) | regras do código para quem for editar |

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- ROADMAP -->
<a id="roadmap"></a>
## Roadmap

- [x] **v1** — login Google, onboarding, estante, Hoje, registrar leitura, meta, streak com congelamento, avaliação, releitura e offline-first
- [x] **v1.1** — push diário, estatísticas, parecidos, fotos de capa/lombada com recorte
- [x] **Além do PRD** — coleções, citações com adesivo, lojinha da Amelie, conquistas e desafios, retrospectiva do ano, hora da leitura, chat com a Amelie e recados do Arthur
- [ ] **Mascote da Amelie** com expressões (feliz, esperando, comemorando, dormindo) e animações
- [ ] **Bundle abaixo de 200 KB gzip** — carregar sob demanda as telas raras e pesadas (Retrospectiva, Recortar, Hora da leitura, gestão da lojinha)
- [ ] **Scanner de ISBN** pela câmera (o Safari não tem `BarcodeDetector` nativo; precisa de polyfill wasm)
- [ ] **OCR de capa** para cadastrar livro pela foto

Não planejado (por enquanto): widget na Tela de Início (impossível em PWA no iOS), número no ícone, exportar dados, exclusão de conta, tablet/paisagem, recursos sociais e outros idiomas.

Veja as [issues abertas](https://github.com/ArthurDevLeal/Booklie/issues) para o que está em andamento.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- CONTRIBUINDO -->
<a id="contribuindo"></a>
## Contribuindo

Este é um projeto pessoal — a "product owner" é uma leitora exigente e a única usuária —, mas sugestões e correções são bem-vindas.

1. Abra uma issue descrevendo o problema ou a ideia (com print, se for visual).
2. Faça um fork e crie uma branch: `git checkout -b feature/minha-ideia`.
3. Rode `npm test` e `npm run lint` antes de commitar. Se mexer em regra de leitura, rode também os casos SQL em `supabase/tests/`.
4. Se mexer em cor, use os tokens (`bg-surface`, `text-accent`…) — hex solto em componente é recusado no code review. 😉
5. Abra o Pull Request explicando o **porquê** da mudança.

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- LICENÇA -->
<a id="licenca"></a>
## Licença

Projeto pessoal, **todos os direitos reservados**. Não há licença de código aberto: o código, o ícone da Amelie e os textos são um presente para uma pessoa, não um pacote para redistribuir.

Dependências de terceiros continuam sob as licenças delas; os metadados e as capas dos livros vêm da [Open Library](https://openlibrary.org/) e da [Google Books API](https://developers.google.com/books).

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- CONTATO -->
<a id="contato"></a>
## Contato

**Arthur Dev Leal** — [@ArthurDevLeal](https://github.com/ArthurDevLeal)

Link do projeto: [https://github.com/ArthurDevLeal/Booklie](https://github.com/ArthurDevLeal/Booklie)

App: [booklieee.vercel.app](https://booklieee.vercel.app)

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- AGRADECIMENTOS -->
<a id="agradecimentos"></a>
## Agradecimentos

* 🐶 **Amelie**, que dá nome, cara e voz ao app (e que ganha biscoitinhos de verdade)
* 💗 **Sarinhah**, a leitora para quem tudo isso foi feito
* [Open Library](https://openlibrary.org/) e [Google Books](https://developers.google.com/books) pelas capas e metadados
* [Supabase](https://supabase.com/), [Vercel](https://vercel.com/) e [Dexie](https://dexie.org/) pela base que faz o offline-first funcionar
* [Motion](https://motion.dev/), [Paper Shaders](https://paper.design/), [NumberFlow](https://number-flow.barvian.me/), [Lucide](https://lucide.dev/), [Swiper](https://swiperjs.com/) e [Tesseract.js](https://tesseract.projectnaptha.com/)
* [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque), a fonte dos números grandes
* As referências visuais em [`docs/design/references`](docs/design/references) — Apple, apps de banco, de mangá e de meditação
* [Best-README-Template](https://github.com/othneildrew/Best-README-Template), que inspirou a estrutura deste README

<p align="right">(<a href="#readme-top">voltar ao topo</a>)</p>

---

<!-- LINKS -->
[repo-url]: https://github.com/ArthurDevLeal/Booklie
[Sarinhah-shield]: https://img.shields.io/badge/feito%20para-Sarinhah-9E1F52?style=for-the-badge
[Sarinhah-url]: https://github.com/ArthurDevLeal/Booklie
[demo-shield]: https://img.shields.io/badge/demo-booklieee.vercel.app-9E1F52?style=for-the-badge&logo=vercel&logoColor=white
[demo-url]: https://booklieee.vercel.app
[commit-shield]: https://img.shields.io/github/last-commit/ArthurDevLeal/Booklie?style=for-the-badge
[commit-url]: https://github.com/ArthurDevLeal/Booklie/commits/main
[size-shield]: https://img.shields.io/github/repo-size/ArthurDevLeal/Booklie?style=for-the-badge
[react-badge]: https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[react-url]: https://react.dev/
[ts-badge]: https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[ts-url]: https://www.typescriptlang.org/
[vite-badge]: https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white
[vite-url]: https://vite.dev/
[tailwind-badge]: https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white
[tailwind-url]: https://tailwindcss.com/
[motion-badge]: https://img.shields.io/badge/Motion-14-000000?style=for-the-badge&logo=framer&logoColor=white
[motion-url]: https://motion.dev/
[supabase-badge]: https://img.shields.io/badge/Supabase-2-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white
[supabase-url]: https://supabase.com/
[pwa-badge]: https://img.shields.io/badge/PWA-Workbox-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white
[pwa-url]: https://vite-pwa-org.netlify.app/
[vercel-badge]: https://img.shields.io/badge/Vercel-deploy-000000?style=for-the-badge&logo=vercel&logoColor=white
[vercel-url]: https://vercel.com/
[vitest-badge]: https://img.shields.io/badge/Vitest-5-6E9F18?style=for-the-badge&logo=vitest&logoColor=white
[vitest-url]: https://vitest.dev/
