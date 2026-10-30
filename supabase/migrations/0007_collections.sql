-- Coleções criadas por ela (DATA_MODEL §2): nome + lista de livros, sincronizada como as outras tabelas.
-- shortcut: book_ids num array (last-write-wins na linha toda); editar a mesma coleção em dois aparelhos offline perde uma das mudanças. Trocar por tabela de ligação se isso acontecer.
create table public.collections (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  book_ids    uuid[] not null default '{}',
  created_at  timestamptz not null,
  updated_at  timestamptz not null,
  synced_at   timestamptz not null default now(),
  deleted_at  timestamptz
);

create index on public.collections (user_id, synced_at, id);
create trigger sync_guard before insert or update on public.collections for each row execute function public.sync_guard();

revoke all on public.collections from anon, authenticated;
grant select, insert, update on public.collections to authenticated;
grant select, insert, update, delete on public.collections to service_role;

alter table public.collections enable row level security;
create policy own on public.collections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
