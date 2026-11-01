-- Recados do Arthur para ela (texto e/ou foto), em tempo real: o app dela escuta pelo Realtime e toca até ela ver.
-- Só o gestor da loja manda, só para a cliente da loja dele. Ela só marca seen_at.

create table public.love_notes (
  id            uuid primary key,              -- gerado no app (a foto sobe antes com esse nome)
  sender_id     uuid not null default auth.uid() references auth.users on delete cascade,
  recipient_id  uuid not null references auth.users on delete cascade,
  body          text check (length(body) between 1 and 500),
  photo_path    text,
  created_at    timestamptz not null default now(),
  seen_at       timestamptz,
  check (body is not null or photo_path is not null)
);
create index on public.love_notes (recipient_id, created_at) where seen_at is null;

revoke all on public.love_notes from anon, authenticated;
grant select, insert on public.love_notes to authenticated;
grant update (seen_at) on public.love_notes to authenticated;
alter table public.love_notes enable row level security;

create policy members on public.love_notes for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy manager_send on public.love_notes for insert to authenticated
  with check (sender_id = (select auth.uid())
    and exists (select 1 from public.shops s where s.manager_id = (select auth.uid()) and s.customer_id = recipient_id));
create policy recipient_seen on public.love_notes for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

alter publication supabase_realtime add table public.love_notes;
