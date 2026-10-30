# BookLie: Arquitetura

## 1. Visão geral

```
iPhone (PWA instalado)
 ├─ React UI ──lê──> Dexie (IndexedDB)  <── fonte da verdade da tela, zero delay
 │      └─escreve─> Dexie + outbox
 ├─ sync.ts ──push outbox / pull por synced_at──> Supabase Postgres (RLS)
 ├─ books-api.ts ──fetch direto──> Open Library / Google Books
 └─ Service Worker (vite-plugin-pwa): cache do app + capas, recebe push

Supabase
 ├─ Auth (Google)
 ├─ Postgres: profiles, books, readings, reading_logs, push_subscriptions
 ├─ Storage: bucket book-images (fotos de capa/lombada, v1.1)
 └─ pg_cron a cada 15 min ──> Edge Function send-reminders ──> Web Push (v1.1)
```

## 2. Stack

| Camada | Escolha | Por quê |
|---|---|---|
| UI | React 19 + TypeScript + Vite | padrão, rápido |
| Rotas | `react-router` (modo SPA) | 7 rotas, nada mais |
| Estilo | Tailwind CSS v4, com os tokens em variáveis CSS (`@theme`) | trocar cor/tema em um lugar só |
| Ícones | `lucide-react` | traço fino parecido com SF Symbols |
| Dados locais | `dexie` + `dexie-react-hooks` (`useLiveQuery`) | a tela reage ao IndexedDB; não precisa de Redux/Zustand |
| Backend | `@supabase/supabase-js` | Auth Google, Postgres, Storage, Edge Functions |
| PWA | `vite-plugin-pwa` (Workbox) | manifest, service worker, cache offline |
| Testes | `vitest` | regras de `src/lib/reading.ts` e merge do sync |
| Hospedagem | Vercel (grátis) em `booklieee.vercel.app` | deploy no push |
| v1.1 | `barcode-detector` (polyfill com zxing-wasm) ou `@zxing/browser` | o Safari não tem `BarcodeDetector` nativo. Escolher na hora com um teste no iPhone |

Animação: Motion (`motion/react`). Tela aberta por toque sobe de baixo como um sheet (`Stack` no App: a de trás recua; ao voltar, a de cima desce; cada tela rola na própria camada fixa). Sheets sobem, saem descendo e fecham arrastando a alça. Conteúdo que troca no lugar (abas de baixo, abas do livro e da Estante, passos do onboarding) desliza a tela inteira na ordem dos itens com `Swap` (indo para a direita da barra, a nova vem da direita); arrastar a tela para o lado troca a aba de baixo. Confete e banner continuam em CSS.

Não usar: gerenciador de estado global, biblioteca de componentes, ORM.

## 3. Estrutura de pastas

```
src/
  main.tsx               # monta app, registra SW
  App.tsx                # rotas + tab bar
  styles/tokens.css      # variáveis CSS (cores, raio, vidro) + @theme do Tailwind
  lib/
    supabase.ts          # createClient
    db.ts                # schema Dexie + funções de escrita (sempre via outbox)
    sync.ts              # push/pull
    books-api.ts         # Open Library + Google Books -> BookCandidate
    reading.ts           # progresso, meta, streak (funções puras) + reading.test.ts
    day.ts               # "hoje" no fuso do perfil
    messages.ts          # sorteio das mensagens (MESSAGES.md)
  screens/               # Today, Shelf, AddBook, BookDetail, Stats, Profile, Onboarding
  components/            # Sheet, GlassBar, BookCover, Spine, ProgressBar, Stars, Heatmap...
supabase/
  migrations/            # SQL de DATA_MODEL.md
  functions/send-reminders/index.ts   # v1.1
  functions/chat/index.ts             # chat com a Amelie: repassa o streaming do OpenRouter (modelos :free, segredo OPENROUTER_API_KEY), 50 mensagens/dia
public/                  # ícones, apple-touch-icon
```

## 4. Offline-first e sincronização

### Escrita (sem delay)
1. A UI chama uma função de `db.ts` (ex.: `addLog`, `updateReading`).
2. Na mesma transação Dexie: grava a linha com `updated_at = new Date().toISOString()` e adiciona `{table, id}` à tabela `outbox`.
3. `useLiveQuery` atualiza a tela na hora.
4. Chama `sync()` sem esperar (fire-and-forget).

IDs são `crypto.randomUUID()` gerados no cliente, então a linha já existe antes de chegar no servidor.

Apagar = `deleted_at = agora` (soft delete). As consultas da UI filtram `deleted_at == null`.

### `sync()`
- Roda: depois de cada escrita, ao abrir o app, no evento `online` e em `visibilitychange → visible`. Um flag impede duas execuções ao mesmo tempo.
- **Push:** para cada tabela, lê as linhas atuais dos ids no outbox e faz `upsert` em lote no Supabase. Se der certo, remove do outbox só as entradas enviadas. Se der erro, mantém e tenta na próxima vez.
- **Pull:** para cada tabela, `select * where synced_at > cursor − 60s order by synced_at`. Aplica cada linha remota no Dexie **só se** `remota.updated_at >= local.updated_at`. Salva o novo cursor em `meta`. A janela de 60 s cobre transações que fecharam fora de ordem, e reaplicar é inofensivo.
- **Conflito:** a edição mais recente vence (`updated_at`). O servidor garante isso com um trigger (ver `DATA_MODEL.md`), e o cliente com a regra do pull.
- `synced_at` é preenchido pelo **servidor** (`now()`), então o cursor não depende do relógio do celular.
- Ordem do push: `profiles → books → readings → reading_logs` (respeita as foreign keys).

### Logout
Apaga o banco Dexie inteiro antes de `supabase.auth.signOut()`, para a próxima conta não ver os dados da anterior. Se ainda houver itens no outbox, avisa "Há mudanças não enviadas. Sair mesmo assim?".

## 5. Livros externos (`books-api.ts`)

Tudo vira um `BookCandidate`: `{ source, sourceId, title, authors[], isbn13?, pageCount?, publisher?, year?, synopsis?, subjects[], coverUrl? }`.

**Open Library** (sem chave):
- Busca: `https://openlibrary.org/search.json?q={termo}&fields=key,title,author_name,cover_i,number_of_pages_median,isbn,first_publish_year,subject&limit=20&lang=pt`
  - `lang=pt` prefere edições em português sem excluir as outras.
  - Conferir na implementação que `number_of_pages_median`, `isbn` e `subject` vêm no `fields` (a doc oficial não lista esses campos, mas eles existem no índice).
- Capa: `https://covers.openlibrary.org/b/id/{cover_i}-L.jpg?default=false`. Usar **sempre o `cover_i`**: a busca de capa por ISBN tem limite de 100 requisições a cada 5 min por IP; por ID não tem. `default=false` dá 404 quando não há capa, em vez de uma imagem em branco.
- Sinopse: `https://openlibrary.org{key}.json` → `description` (string ou `{value}`), costuma estar em inglês.
- ISBN (v1.1, scanner): `search.json?q=isbn:{isbn}`.

**Google Books** (precisa de API key):
- Busca: `https://www.googleapis.com/books/v1/volumes?q={termo}&langRestrict=pt&maxResults=20&printType=books&key={VITE_GOOGLE_BOOKS_KEY}`
- Por ISBN: `q=isbn:{isbn}`. Campos: `volumeInfo.{title, authors, publisher, publishedDate, description, pageCount, categories, imageLinks.thumbnail, industryIdentifiers}`.
- Capa: trocar `http:` por `https:` na `thumbnail`.
- A chave fica exposta no navegador, então **restringir no Google Cloud Console** por referrer HTTP (`booklieee.vercel.app/*`, `localhost:*`) e só para a Books API. Conferir a cota diária no console.

**Parecidos (v1.1):** `search.json?q=subject:"{subject}"` com o 1º assunto do livro, e `author:"{autor}"`. Juntar, tirar livros que ela já tem (por ISBN ou título+autor) e mostrar até 12.

## 6. Imagens

- A capa remota (`books.cover_url`) é usada direto no `<img>`. O service worker guarda as imagens com `CacheFirst` (cache `covers`, até 300 itens, 60 dias), para funcionar offline.
- **Cor da lombada:** ao salvar o livro, desenhar a capa em um canvas 1×1 e ler a cor média. Se o canvas ficar "tainted" (imagem sem CORS) ou falhar, usar uma cor fixa escolhida por hash do título numa paleta de 8 tons. Salvar em `books.spine_color`.
- **Fotos (v1.1):** `<input type="file" accept="image/*" capture="environment">`. Reduzir no cliente para no máximo 1200 px no maior lado, JPEG 0,8, via canvas. Guardar o Blob em `pending_uploads` do Dexie (funciona offline). O sync envia para `book-images/{user_id}/{book_id}/{cover|spine}-{horário}.jpg` e grava o caminho em `books.cover_path`/`spine_path`. A foto dela tem prioridade sobre `cover_url`.

## 7. Autenticação

- `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })`.
- No Google Cloud: criar o OAuth Client (Web), com a URL de callback do Supabase. A tela de consentimento pode ficar em "Testing" com o e-mail dela e o seu como test users (escopos básicos não precisam de verificação).
- No Supabase: URL do site = `https://booklieee.vercel.app`; Redirect URLs = produção + `http://localhost:5173`.
- **⚠️ iOS:** o app instalado na Tela de Início tem um armazenamento **separado** do Safari. Um login feito no Safari não passa para o app instalado. Por isso o onboarding é **instalar primeiro, depois logar** (ver `SCREENS.md`). Testar logo no começo (Fase 0) se o redirect do Google volta para dentro do app instalado no iPhone dela.

## 8. Push (v1.1)

Requisitos do iOS (WebKit): iOS/iPadOS **16.4+**, app **adicionado à Tela de Início**, manifest com `display: standalone`, e a permissão pedida **em resposta a um toque** dela.

1. **Chaves VAPID:** gerar uma vez (`npx web-push generate-vapid-keys`). A pública vai em `VITE_VAPID_PUBLIC_KEY`; a privada vai nos secrets da Edge Function.
2. **Assinar:** no botão "Ativar lembretes da Amelie": `Notification.requestPermission()` → `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → `upsert` direto em `push_subscriptions`. Precisa de internet; sem internet, mostrar erro e deixar tentar de novo.
3. **Agendamento:** `pg_cron` a cada 15 min chama `send-reminders` via `pg_net`, com a URL do projeto e a secret key guardadas no **Vault** (padrão da doc do Supabase "Scheduling Edge Functions"). A função tem `verify_jwt = false` e só aceita a secret key.
4. **`send-reminders`:**
   - Busca perfis com `reminder_enabled`, em que a hora local (`now() at time zone timezone`) está em `[reminder_time, reminder_time + 15 min)` e `last_reminder_on < hoje local`.
   - Para cada um: `pages_remaining_today(user_id, hoje_local)`. Se for `> 0`, sorteia uma mensagem de "Lembrete do dia" e envia para todas as assinaturas dela.
   - Resposta 404/410 do push service: apagar a assinatura.
   - Grava `last_reminder_on = hoje_local` (mesmo se não enviou porque a meta foi batida, para não checar de novo).
5. **Service worker:** `push` → `showNotification(título, {body, icon})`. `notificationclick` → abre `/`.
6. Biblioteca de Web Push na Edge Function (Deno): testar `npm:web-push` primeiro. Se der problema com as APIs de criptografia, usar `jsr:@negrel/webpush`.

## 9. PWA / iOS

- Manifest: `name: "BookLie"`, `display: "standalone"`, `orientation: "portrait"`, `background_color` e `theme_color` = `--bg` do tema claro (`#FDF1F4`), `lang: "pt-BR"`, ícones 192 e 512 (+ `maskable`), gerados no build por `pwa-assets.config.ts` a partir de `public/amelie.png`.
- `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style = black-translucent`, `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` (180×180, **sem transparência**).
- Respeitar `env(safe-area-inset-*)` no topo e na tab bar.
- Detectar se está instalado: `matchMedia('(display-mode: standalone)').matches || navigator.standalone`.
- Service worker com `registerType: 'autoUpdate'`. O app shell vai no precache; o `NetworkFirst` não é necessário (os dados vêm do Dexie).

## 10. Variáveis de ambiente

| Nome | Onde |
|---|---|
| `VITE_PUBLIC_SUPABASE_URL`, `VITE_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | criadas pela integração Supabase da Vercel + `.env.local` |
| `VITE_GOOGLE_BOOKS_KEY` | Vercel + `.env.local` (restrita por referrer) |
| `VITE_VAPID_PUBLIC_KEY` | Vercel (v1.1) |
| `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:`) | secrets da Edge Function (v1.1) |

`.env.local` fica fora do git. Criar `.env.example` só com os nomes.

## 11. Ordem de implementação

0. **Fase 0, validar riscos no iPhone dela:** projeto Vite + PWA mínimo publicado na Vercel, instalado na Tela de Início, com login Google funcionando dentro do app instalado.
1. Tokens CSS + componentes de vidro + tab bar + rotas vazias.
2. Supabase: migrations, RLS, triggers. Dexie: schema + `db.ts` + `sync.ts` (+ teste do merge).
3. `reading.ts` com os casos de teste do PRD §6.
4. Adicionar livro (busca + manual) → Estante → Detalhe → Registrar → Hoje → Terminar/avaliar/reler.
5. Onboarding e Perfil. **Fim da v1.**
6. v1.1: push → fotos → scanner → estatísticas → parecidos.

## 12. Riscos conhecidos

| Risco | Mitigação |
|---|---|
| Redirect do Google OAuth dentro do PWA instalado no iOS | Fase 0 testa antes de tudo |
| iOS abaixo de 16.4 = sem push | Conferir a versão do iPhone dela; o app funciona sem push |
| `backdrop-filter` pesado em iPhone antigo | Vidro só nas superfícies listadas em `DESIGN.md`; nunca em listas longas |
| Cota da Google Books | Busca com debounce de 400 ms; a Open Library é a principal |
| Regra da meta duplicada em TS e SQL | Mesmos casos de teste (PRD §6) nos dois |
