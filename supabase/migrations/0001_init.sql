-- BookLie: migration inicial (DATA_MODEL.md §2)

-- ===== utilidades =====
create or replace function public.sync_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- edição mais antiga perde (last-write-wins pelo relógio do cliente)
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := now();
  return new;
end $$;

-- ===== profiles =====
create table public.profiles (
  id               uuid primary key references auth.users on delete cascade,
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  nickname         text not null default 'Poquela',
  timezone         text not null default 'America/Sao_Paulo',
  reminder_enabled boolean not null default false,
  reminder_time    time not null default '21:00',
  last_reminder_on date,                       -- escrito só pela Edge Function; o push do app não envia
  onboarded        boolean not null default false,
  updated_at       timestamptz not null,
  synced_at        timestamptz not null default now(),
  deleted_at       timestamptz,
  check (id = user_id),
  check (extract(minute from reminder_time)::int % 15 = 0)
);

-- O perfil nasce no servidor junto com a conta. O app só baixa e edita:
-- se o app criasse um perfil padrão num aparelho novo, o updated_at mais novo
-- sobrescreveria o perfil verdadeiro (onboarded, apelido) pelo last-write-wins.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- updated_at no passado: qualquer edição do app vence, mesmo com o relógio do celular atrasado
  insert into public.profiles (id, user_id, updated_at)
  values (new.id, new.id, to_timestamp(0))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- contas que já existiam antes desta migration
insert into public.profiles (id, user_id, updated_at)
select id, id, to_timestamp(0) from auth.users
on conflict (id) do nothing;

-- ===== books =====
create table public.books (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  source         text not null check (source in ('openlibrary','googlebooks','manual')),
  source_id      text,
  isbn13         text,
  title          text not null check (length(title) between 1 and 300),
  authors        text[] not null default '{}',
  publisher      text,
  published_year int,
  synopsis       text check (length(synopsis) <= 10000),
  subjects       text[] not null default '{}',
  page_count     int not null check (page_count between 1 and 20000),
  cover_url      text,
  cover_path     text,
  spine_path     text,
  spine_color    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null,
  synced_at      timestamptz not null default now(),
  deleted_at     timestamptz
);

-- ===== readings =====
create table public.readings (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  book_id        uuid not null references public.books on delete cascade,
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
-- sem unique (book_id, reading_number): ver DATA_MODEL §2

-- ===== reading_logs =====
create table public.reading_logs (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  reading_id  uuid not null references public.readings on delete cascade,
  logged_on   date not null,
  pages       int  not null check (pages <> 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null,
  synced_at   timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ===== push_subscriptions (v1.1) =====
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- ===== índices =====
-- (synced_at, id): ordem total para o pull paginar sem pular linhas
-- (um upsert em lote grava o mesmo now() em todas as linhas)
create index on public.profiles     (user_id, synced_at, id);
create index on public.books        (user_id, synced_at, id);
create index on public.readings     (user_id, synced_at, id);
create index on public.readings     (book_id);
create index on public.reading_logs (user_id, synced_at, id);
create index on public.reading_logs (reading_id, logged_on);
create index on public.push_subscriptions (user_id);

-- ===== triggers =====
create trigger sync_guard before insert or update on public.profiles     for each row execute function public.sync_guard();
create trigger sync_guard before insert or update on public.books        for each row execute function public.sync_guard();
create trigger sync_guard before insert or update on public.readings     for each row execute function public.sync_guard();
create trigger sync_guard before insert or update on public.reading_logs for each row execute function public.sync_guard();

-- ===== acesso =====
-- O Supabase dá ALL por padrão; tira tudo e devolve só o necessário.
-- Apagar é sempre soft delete (deleted_at): um DELETE de verdade não chegaria nos outros aparelhos.
revoke all on public.profiles, public.books, public.readings, public.reading_logs, public.push_subscriptions from anon, authenticated;
grant select, insert, update on public.profiles, public.books, public.readings, public.reading_logs to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
-- Edge Function do lembrete (v1.1), caso o projeto não dê grants automáticos
grant select, insert, update, delete on public.profiles, public.books, public.readings, public.reading_logs, public.push_subscriptions to service_role;

alter table public.profiles           enable row level security;
alter table public.books              enable row level security;
alter table public.readings           enable row level security;
alter table public.reading_logs       enable row level security;
alter table public.push_subscriptions enable row level security;

create policy own on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy own on public.books for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- a leitura só pode apontar para um livro da mesma conta
create policy own on public.readings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b where b.id = readings.book_id and b.user_id = (select auth.uid()))
  );

-- o registro só pode apontar para uma leitura da mesma conta
create policy own on public.reading_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.readings r where r.id = reading_logs.reading_id and r.user_id = (select auth.uid()))
  );

create policy own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
