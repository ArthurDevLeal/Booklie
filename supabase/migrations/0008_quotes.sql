-- Citações (DATA_MODEL §2): trecho de um livro, digitado e/ou foto recortada da página (bucket book-images).
create table public.quotes (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  book_id     uuid not null references public.books on delete cascade,
  text        text check (char_length(text) <= 2000),
  page        int check (page >= 1),
  photo_path  text,
  created_at  timestamptz not null,
  updated_at  timestamptz not null,
  synced_at   timestamptz not null default now(),
  deleted_at  timestamptz
);

create index on public.quotes (user_id, synced_at, id);
create index on public.quotes (book_id);
create trigger sync_guard before insert or update on public.quotes for each row execute function public.sync_guard();

revoke all on public.quotes from anon, authenticated;
grant select, insert, update on public.quotes to authenticated;
grant select, insert, update, delete on public.quotes to service_role;

alter table public.quotes enable row level security;
-- a citação só pode apontar para um livro da mesma conta
create policy own on public.quotes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.books b where b.id = quotes.book_id and b.user_id = (select auth.uid()))
  );
