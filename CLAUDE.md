# BookLie

PWA de leitura para iPhone, feito para a namorada do Arthur ("Poquela"). O nome vem da cachorrinha Amelie. Interface toda em PT-BR.

## Leia antes de mexer
- `docs/PRD.md`: escopo (v1, v1.1, futuro) e **regras de negócio** (meta, streak, progresso), com os casos de teste.
- `docs/ARCHITECTURE.md`: stack, offline-first/sync, APIs de livros, push, ordem de implementação.
- `docs/DATA_MODEL.md`: SQL, RLS, schema Dexie.
- `docs/SCREENS.md`: cada tela, estado e fluxo.
- `docs/DESIGN.md`: tokens, Liquid Glass, tipografia, componentes.
- `docs/MESSAGES.md`: textos da Amelie.

## Stack
React + TypeScript + Vite, Tailwind v4 (tokens em variáveis CSS), Motion, Dexie, Supabase (Auth Google, Postgres, Storage, Edge Functions), vite-plugin-pwa, vitest, Vercel.

## Regras do código
- **Offline-first:** a UI lê só do Dexie (`useLiveQuery`) e escreve só por funções de `src/lib/db.ts`, que gravam no Dexie + `outbox` na mesma transação. A UI nunca chama o Supabase para dados. Exceções: auth, assinatura de push, upload de fotos (que passa pelo sync), a lojinha (`src/lib/shop.ts`, só online, saldo conferido no servidor) e o chat com a Amelie (`src/lib/chat.ts`, só online, Edge Function `chat` com o OpenRouter; o histórico fica só no Dexie, sem sync) e os recados do Arthur (`src/lib/notes.ts`, só online, Realtime na tabela `love_notes`; o alerta `NoteAlert` cobre qualquer tela e toca até ela tocar em "Vi!"; a Edge Function `send-note` manda o push para o app fechado).
- IDs com `crypto.randomUUID()` no cliente. Apagar = `deleted_at`. Colunas em snake_case iguais no Dexie e no Postgres.
- Progresso, meta e streak são **derivados** em `src/lib/reading.ts` (funções puras). Não criar colunas de cache para isso.
- A regra da meta também existe em SQL (`pages_remaining_today`). Mudou uma, muda a outra, e os casos M1 a M6 do PRD §6 continuam passando.
- "Hoje" sempre vem de `src/lib/day.ts` (fuso do perfil), nunca de `new Date()` direto.
- Cores só pelos tokens (`bg-surface`, `text-accent`...). Nada de hex solto em componente.
- Vidro só nos lugares listados em DESIGN §3.
- Textos visíveis em PT-BR; mensagens da Amelie só vindas de `MESSAGES.md`/`messages.ts`. Única exceção: as respostas do chat, geradas por IA com a persona da Amelie (`supabase/functions/chat`). Ações propostas pelo chat só gravam depois que ela confirma no cartão.
- Sem gerenciador de estado global. Componentes e pacotes externos de UI (shadcn, 21st.dev, Magic UI, NumberFlow, shaders...) são permitidos quando deixam o design melhor: copie ou instale, depois adapte aos tokens (nada de cor solta) e ao `prefers-reduced-motion`. Animação com Motion (`motion/react`, nunca `framer-motion`); o `MotionConfig reducedMotion="user"` fica no App.
- Painel (sheet) abre pelo endereço com `usePanel` (`?painel=…`): o voltar fecha e o link abre direto.

## Comandos (depois do scaffold)
- `npm run dev`: desenvolvimento
- `npm test`: vitest
- `npm run build`: build de produção (gera o service worker)

## Testar no iPhone
Push, instalação e login só funcionam de verdade no app instalado na Tela de Início (iOS 16.4+). Testar pela URL de preview da Vercel, não só pelo localhost.
