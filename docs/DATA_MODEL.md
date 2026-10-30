# BookLie: Modelo de dados

Regras gerais:
- Toda tabela sincronizada tem `id uuid` (gerado no cliente), `user_id`, `updated_at` (relógio do cliente, decide conflitos), `synced_at` (relógio do servidor, cursor do pull) e `deleted_at` (soft delete).
- O Dexie usa **os mesmos nomes de colunas** do Postgres (snake_case), sem conversão.
- RLS: cada usuário só lê e escreve as próprias linhas.
- O progresso é **derivado** dos registros (`sum(pages)`), sem coluna `current_page`.

## 1. Diagrama

```
profiles (1 por usuário)
books 1 ──< readings 1 ──< reading_logs
push_subscriptions (v1.1, não sincroniza com o Dexie)
shops 1 ──< shop_items, shop_bonuses, shop_orders, shop_notifications, shop_milestones  (lojinha, §8; fora do Dexie)
```

## 2. SQL (migration inicial)

> A versão aplicada está em `supabase/migrations/0001_init.sql`. Ela segue este SQL com quatro mudanças (28/10/2026):
> 1. **O perfil nasce no servidor** (trigger `on_auth_user_created` em `auth.users` + backfill), com `updated_at = 1970-01-01` para qualquer edição do app vencer mesmo com o relógio do celular atrasado. O app só baixa e edita o perfil. Se o app criasse um perfil padrão num aparelho novo, o `updated_at` mais novo sobrescreveria o perfil verdadeiro pelo last-write-wins.
> 2. **O push não envia `last_reminder_on` nem `synced_at`**: o servidor é o dono delas.
> 3. O "ponto de atenção" abaixo foi aplicado: as policies de `readings` e `reading_logs` conferem o dono do `book_id`/`reading_id`.
> 4. Policies com `(select auth.uid())` (recomendação do Supabase), grants explícitos (`revoke all` antes, porque o Supabase dá ALL por padrão) e **sem DELETE** para o app nas tabelas sincronizadas (apagar é soft delete).
> 5. Índices do pull em `(user_id, synced_at, id)` e o pull ordena por `synced_at, id`: um upsert em lote grava o mesmo `synced_at` em todas as linhas, e sem desempate a paginação pularia linhas.
> 6. Pendente para a v1.1: `push_subscriptions.endpoint` é único entre contas. Ao sair da conta, apagar a assinatura do aparelho antes do `signOut`.

```sql
-- ===== utilidades =====
create or replace function sync_guard() returns trigger
language plpgsql as $$
begin
  -- edição mais antiga perde (last-write-wins pelo relógio do cliente)
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := now();
  return new;
end $$;

-- ===== profiles =====
create table profiles (
  id               uuid primary key references auth.users on delete cascade,
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  nickname         text not null default 'Poquela',
  timezone         text not null default 'America/Sao_Paulo',
  reminder_enabled boolean not null default false,
  reminder_time    time not null default '21:00',
  last_reminder_on date,                       -- escrito só pela Edge Function
  onboarded        boolean not null default false,
  updated_at       timestamptz not null,
  synced_at        timestamptz not null default now(),
  deleted_at       timestamptz,
  check (id = user_id),
  check (extract(minute from reminder_time)::int % 15 = 0)
);

-- ===== books =====
create table books (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  source       text not null check (source in ('openlibrary','googlebooks','manual')),
  source_id    text,                            -- key da OL ("/works/OL..W") ou id do volume GB
  isbn13       text,
  title        text not null check (length(title) between 1 and 300),
  authors      text[] not null default '{}',
  publisher    text,
  published_year int,
  synopsis     text check (length(synopsis) <= 10000),
  subjects     text[] not null default '{}',
  page_count   int not null check (page_count between 1 and 20000),
  cover_url    text,                            -- capa remota
  cover_path   text,                            -- foto dela no Storage (v1.1), tem prioridade
  spine_path   text,                            -- foto da lombada (v1.1)
  spine_color  text,                            -- '#RRGGBB'
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null,
  synced_at    timestamptz not null default now(),
  deleted_at   timestamptz
);

-- ===== readings =====
create table readings (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  book_id        uuid not null references books on delete cascade,
  reading_number int  not null default 1 check (reading_number >= 1),
  status         text not null check (status in ('want','reading','finished','abandoned')),
  started_on     date,
  target_end_on  date,
  finished_on    date,
  rating         numeric(2,1) check (rating between 1 and 5 and rating * 2 = floor(rating * 2)),
  review         text check (length(review) <= 2000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null,
  synced_at      timestamptz not null default now(),
  deleted_at     timestamptz,
  check (target_end_on is null or started_on is null or target_end_on >= started_on)
);
-- sem unique (book_id, reading_number): dois aparelhos offline podem criar a mesma releitura,
-- e uma constraint faria o push falhar para sempre. A UI usa a de maior reading_number.

-- ===== reading_logs =====
create table reading_logs (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  reading_id  uuid not null references readings on delete cascade,
  logged_on   date not null,                    -- dia local no fuso do perfil
  pages       int  not null check (pages <> 0), -- avanço (negativo = correção)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null,
  synced_at   timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ===== push_subscriptions (v1.1) =====
create table push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- ===== índices =====
create index on books        (user_id, synced_at);
create index on readings     (user_id, synced_at);
create index on readings     (book_id);
create index on reading_logs (user_id, synced_at);
create index on reading_logs (reading_id, logged_on);
create index on profiles     (user_id, synced_at);

-- ===== triggers =====
create trigger sync_guard before insert or update on profiles     for each row execute function sync_guard();
create trigger sync_guard before insert or update on books        for each row execute function sync_guard();
create trigger sync_guard before insert or update on readings     for each row execute function sync_guard();
create trigger sync_guard before insert or update on reading_logs for each row execute function sync_guard();

-- ===== RLS =====
alter table profiles           enable row level security;
alter table books              enable row level security;
alter table readings           enable row level security;
alter table reading_logs       enable row level security;
alter table push_subscriptions enable row level security;

create policy own on profiles           for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on books              for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on readings           for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on reading_logs       for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
```

> Ponto de atenção: o usuário poderia escrever um `reading_id` ou `book_id` de outra conta numa linha dele. Não vaza dados (o RLS bloqueia a leitura), mas, se quiser fechar, adicionar à policy de `readings`: `and exists (select 1 from books b where b.id = book_id and b.user_id = auth.uid())`, e o mesmo em `reading_logs` com `readings`.

## 3. Função da meta (usada pelo push, v1.1)

Mesma regra de `src/lib/reading.ts` (PRD §4.2). Precisa passar nos casos M1 a M6 do PRD §6.

```sql
create or replace function pages_remaining_today(p_user uuid, p_today date)
returns int language sql stable as $$
  select coalesce(sum(greatest(goal - today_pages, 0)), 0)::int
  from (
    select
      ceil(
        greatest(b.page_count - coalesce(sum(l.pages) filter (where l.logged_on < p_today), 0), 0)::numeric
        / greatest(r.target_end_on - p_today + 1, 1)
      ) as goal,
      coalesce(sum(l.pages) filter (where l.logged_on = p_today), 0) as today_pages
    from readings r
    join books b on b.id = r.book_id and b.deleted_at is null
    left join reading_logs l on l.reading_id = r.id and l.deleted_at is null
    where r.user_id = p_user
      and r.status = 'reading'
      and r.target_end_on is not null
      and r.deleted_at is null
    group by r.id, b.page_count, r.target_end_on
  ) g;
$$;
revoke execute on function pages_remaining_today from anon, authenticated;
```

## 4. Storage (v1.1)

- Bucket `book-images`, **público para leitura**: são fotos de capa de livro, e os caminhos usam uuid. URL pública cacheável pelo service worker, sem URL assinada.
- Escrita só na pasta do próprio usuário:

```sql
create policy "own folder write" on storage.objects for insert to authenticated
  with check (bucket_id = 'book-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'book-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'book-images' and (storage.foldername(name))[1] = auth.uid()::text);
```

Caminho: `{user_id}/{book_id}/cover-{horário da foto}.jpg` (e `spine-…`). Cada foto nova ganha um nome novo, então a URL só muda quando a foto muda e o cache offline continua valendo; a foto anterior é apagada depois do envio. Migration: `0005_book_images.sql` (inclui a policy de select, que o upload com `upsert` precisa).

## 5. Agendamento do push (v1.1)

Rodar uma vez no SQL Editor (fora das migrations, por causa dos segredos):

```sql
select vault.create_secret('https://<projeto>.supabase.co', 'project_url');
select vault.create_secret('<secret key>', 'secret_key');

select cron.schedule('send-reminders', '*/15 * * * *', $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type','application/json',
               'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'secret_key')),
    body    := '{}'::jsonb);
$$);
```

## 6. Dexie (cliente)

```ts
db.version(1).stores({
  profiles:        'id',
  books:           'id',
  readings:        'id, book_id',
  reading_logs:    'id, reading_id, logged_on',
  outbox:          '++seq, table, id',      // { table, id }
  pending_uploads: 'id',                     // { id, book_id, kind: 'cover'|'spine', blob } (v1.1)
  meta:            'key',                    // { key: 'cursor:books', value: '2026-...' }
});
```

`push_subscriptions`, `last_reminder_on` e as tabelas da lojinha não passam pelo Dexie. Do `shop_me` fica só a última resposta em `meta` (`key: 'shop'`), para o Hoje mostrar o card da lojinha offline.

## 7. Consultas derivadas (cliente)

| Precisa de | Como |
|---|---|
| Status do livro na estante | Leitura com maior `reading_number` do `book_id` |
| Página atual / % | `sum(pages)` dos logs da leitura, limitado a `[0, page_count]` |
| Meta e "falta hoje" | `reading.ts` com os logs + `hoje` de `day.ts` |
| Streak / maior streak | `reading.ts` com o conjunto de `logged_on` em que a soma positiva do dia ≥ 1 |
| Calendário (v1.1) | soma de `pages > 0` por `logged_on` nos últimos 365 dias |

O volume é de centenas de livros e milhares de registros, então calcular tudo em memória a cada render (memoizado) é suficiente.

## 8. Lojinha (migration `0006_shop.sql`)

Regras no PRD §4.8, casos L1 a L7 no PRD §6 (teste: `supabase/tests/shop.sql`, que roda numa transação e desfaz tudo).

| Tabela | O quê | Quem escreve |
|---|---|---|
| `shop_managers` | e-mails que podem abrir loja | à mão, no SQL do Supabase (o e-mail não vai para o git) |
| `shops` | gestor, cliente, `started_on`, `credit_limit` (800) | `shop_activate`, `shop_set_limit` |
| `shop_items` | vitrine: seção, nome, preço, foto, esgotado, `deleted_at` | o gestor, direto (RLS) |
| `shop_bonuses` | bônus com motivo (só soma) | `shop_give_bonus` |
| `shop_orders` | resgate: id do app, nome e preço como estavam, quantidade, `total`, status | `shop_redeem`, `shop_cancel_order`, `shop_close_order` |
| `shop_milestones` | marcos já avisados | `shop_check_milestones` |
| `shop_notifications` | avisos do sino: `kind` + `data` (o texto vem do app) | as funções acima; o dono só marca `read_at` |

- **Saldo** (`shop_balance_of`, nunca guardado): `sum(pages)` dela desde `started_on` + bônus − pedidos `pending`/`delivered`.
- Todas as funções são `security definer` e conferem `auth.uid()`. Erros são exceções com um código curto (`over_limit`, `item_unavailable`, `order_closed`, `not_manager`...) que `src/lib/shop.ts` traduz.
- `shop_redeem` trava a linha da loja (`for update`): dois resgates ao mesmo tempo não passam juntos do limite.
- O gatilho `shop_milestones` em `reading_logs` (after insert/update) confere os marcos; qualquer erro vira `warning` e nunca segura o sync.
- Fotos dos itens: bucket `book-images`, na pasta do Arthur (`{manager_id}/shop/{item_id}-{horário}.jpg`).

## Coleções (`0007_collections.sql`)
`collections(id, user_id, name ≤ 60, book_ids uuid[], created_at, updated_at, synced_at, deleted_at)`, RLS `own`, sincronizada como as outras (Dexie v3, depois de `reading_logs` no push). Livro excluído some da coleção na leitura (`alive`), sem reescrever a linha. Array em vez de tabela de ligação: edição da mesma coleção em dois aparelhos offline perde uma das mudanças (last-write-wins).

## Citações (`0008_quotes.sql`)
`quotes(id, user_id, book_id, text ≤ 2000, page ≥ 1, photo_path, created_at, updated_at, synced_at, deleted_at)`, RLS `own` com o livro da mesma conta, Dexie v4 (`id, book_id`). A foto vai para `book-images/{user}/{book}/quote-{id}-{horário}.jpg` pela fila `pending_uploads` (`kind: 'quote'`, id `{quote_id}:quote`); até subir, a tela mostra o blob da fila.

## Recompensas (`0009_rewards.sql`)
`profiles.year_goal int (1–365)`. `shop_rewards(shop_id, key, points, reason, created_at)`, PK `(shop_id, key)`: cada conquista paga uma vez. `shop_claim_reward(key, reason)` (só a cliente) define o valor pela chave, recusa período futuro, avisa o Arthur (`reward`) e confere marcos. Saldo e extrato somam as recompensas (como bônus). No app, `meta` guarda `visto:{chave}` e `pago:{chave}`.
