-- Atividade no app (abriu, fechou, timer), para o Arthur acompanhar na lojinha e saber quando dar um mimo.
-- O app só insere (fila local, idempotente pelo id); quem lê é o gestor da loja, pela função shop_activity.

create table public.app_events (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  kind         text not null check (kind in ('open', 'close', 'timer')),
  minutes      int check (minutes between 1 and 180), -- só no timer
  occurred_at  timestamptz not null,
  created_at   timestamptz not null default now()
);
create index on public.app_events (user_id, occurred_at desc);

revoke all on public.app_events from anon, authenticated;
grant select, insert on public.app_events to authenticated;
alter table public.app_events enable row level security;
create policy own on public.app_events for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.app_events for insert to authenticated with check (user_id = (select auth.uid()));

-- o que ela fez desde p_since: eventos do app e páginas registradas (com o livro), do mais novo ao mais antigo.
-- day = dia no fuso dela, como o extrato.
create or replace function public.shop_activity(p_shop uuid, p_since timestamptz)
returns table (day date, at timestamptz, kind text, minutes int, pages int, title text)
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.shops;
  tz text;
begin
  select * into s from public.shops where id = p_shop;
  if not found then raise exception 'shop_not_found'; end if;
  if s.manager_id <> auth.uid() then raise exception 'not_manager'; end if;
  select coalesce(p.timezone, 'America/Sao_Paulo') into tz from public.profiles p where p.id = s.customer_id;
  tz := coalesce(tz, 'America/Sao_Paulo');
  return query
    select (e.occurred_at at time zone tz)::date, e.occurred_at, e.kind, e.minutes, null::int, null::text
    from public.app_events e
    where e.user_id = s.customer_id and e.occurred_at >= p_since
    union all
    select l.logged_on, l.created_at, 'pages', null::int, l.pages, b.title
    from public.reading_logs l
    join public.readings r on r.id = l.reading_id
    join public.books b on b.id = r.book_id
    where l.user_id = s.customer_id and l.deleted_at is null and l.created_at >= p_since
    order by 2 desc;
end $$;

revoke execute on function public.shop_activity(uuid, timestamptz) from public, anon;
grant execute on function public.shop_activity(uuid, timestamptz) to authenticated;
