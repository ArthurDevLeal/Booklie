-- Recompensas automáticas da lojinha (PRD §4.9): selos e desafios pagam biscoitinhos uma vez cada.
-- O valor é do servidor (pela chave), nunca do app. Mesma tabela de valores de src/lib/achievements.ts (REWARD).
-- shortcut: o servidor confere a chave e paga uma vez só, mas confia no app que a conquista aconteceu. Conferir em SQL se a lojinha um dia tiver mais de uma cliente.

-- meta de livros do ano (desafio anual), escolhida por ela
alter table public.profiles add column year_goal int check (year_goal between 1 and 365);

create table public.shop_rewards (
  shop_id     uuid not null references public.shops on delete cascade,
  key         text not null check (key ~ '^(badge:[a-z0-9_]{1,40}|week:\d{4}-\d{2}-\d{2}|month:\d{4}-\d{2}|year:\d{4})$'),
  points      int  not null check (points > 0),
  reason      text not null check (length(reason) between 1 and 120),
  created_at  timestamptz not null default now(),
  primary key (shop_id, key)
);

revoke all on public.shop_rewards from anon, authenticated;
grant select on public.shop_rewards to authenticated;
alter table public.shop_rewards enable row level security;
create policy members on public.shop_rewards for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_rewards.shop_id and (select auth.uid()) in (s.manager_id, s.customer_id)));

alter table public.shop_notifications drop constraint shop_notifications_kind_check;
alter table public.shop_notifications add constraint shop_notifications_kind_check
  check (kind in ('milestone','redeemed','canceled','delivered','refused','bonus','reward'));

-- selo 50, semana 100, mês 300, ano 1000
create or replace function public.shop_reward_points(p_key text)
returns int language sql immutable set search_path = '' as $$
  select case split_part(p_key, ':', 1) when 'badge' then 50 when 'week' then 100 when 'month' then 300 when 'year' then 1000 end;
$$;

-- saldo = páginas desde a ativação + bônus + recompensas − resgates pendentes e entregues
create or replace function public.shop_balance_of(p_shop uuid)
returns int language sql stable security definer set search_path = '' as $$
  select (
    coalesce((select sum(l.pages) from public.reading_logs l join public.shops s on s.id = p_shop
              where l.user_id = s.customer_id and l.deleted_at is null and l.logged_on >= s.started_on), 0)
    + coalesce((select sum(b.points) from public.shop_bonuses b where b.shop_id = p_shop), 0)
    + coalesce((select sum(r.points) from public.shop_rewards r where r.shop_id = p_shop), 0)
    - coalesce((select sum(o.total) from public.shop_orders o where o.shop_id = p_shop and o.status in ('pending','delivered')), 0)
  )::int;
$$;

-- extrato: recompensas entram como bônus (com o motivo)
create or replace function public.shop_statement(p_shop uuid)
returns table (day date, kind text, points int, label text, status text, at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.shops;
  tz text;
begin
  select * into s from public.shops where id = p_shop and auth.uid() in (manager_id, customer_id);
  if not found then raise exception 'shop_not_found'; end if;
  select coalesce(p.timezone, 'America/Sao_Paulo') into tz from public.profiles p where p.id = s.customer_id;
  tz := coalesce(tz, 'America/Sao_Paulo');
  -- shortcut: sem paginação; um ano de leitura são ~365 linhas. Paginar se o extrato ficar lento.
  return query
    select l.logged_on, 'reading', sum(l.pages)::int, null::text, null::text, max(l.created_at)
    from public.reading_logs l
    where l.user_id = s.customer_id and l.deleted_at is null and l.logged_on >= s.started_on
    group by l.logged_on
    having sum(l.pages) <> 0
    union all
    select (b.created_at at time zone tz)::date, 'bonus', b.points, b.reason, null, b.created_at
    from public.shop_bonuses b where b.shop_id = p_shop
    union all
    select (r.created_at at time zone tz)::date, 'bonus', r.points, r.reason, null, r.created_at
    from public.shop_rewards r where r.shop_id = p_shop
    union all
    select (o.created_at at time zone tz)::date, 'order', -o.total,
           case when o.quantity > 1 then o.item_name || ' ×' || o.quantity else o.item_name end, o.status, o.created_at
    from public.shop_orders o where o.shop_id = p_shop
    order by 1 desc, 6 desc;
end $$;

-- ela pede a recompensa de uma conquista. Devolve os biscoitinhos ganhos agora (0 = já tinha ganho ou ainda não tem loja).
create or replace function public.shop_claim_reward(p_key text, p_reason text)
returns int language plpgsql security definer set search_path = '' as $$
declare
  s public.shops;
  pts int := public.shop_reward_points(p_key);
  tz text;
  today date;
begin
  select * into s from public.shops where customer_id = auth.uid();
  if not found then return 0; end if;
  if pts is null or length(trim(coalesce(p_reason, ''))) not between 1 and 120 then raise exception 'invalid_input'; end if;
  select coalesce(p.timezone, 'America/Sao_Paulo') into tz from public.profiles p where p.id = s.customer_id;
  today := (now() at time zone coalesce(tz, 'America/Sao_Paulo'))::date;
  -- desafio de um período que ainda não começou não paga
  if (p_key like 'week:%' and substr(p_key, 6)::date > today)
     or (p_key like 'month:%' and (substr(p_key, 7) || '-01')::date > today)
     or (p_key like 'year:%' and substr(p_key, 6)::int > extract(year from today)) then
    raise exception 'invalid_input';
  end if;
  insert into public.shop_rewards (shop_id, key, points, reason) values (s.id, p_key, pts, trim(p_reason))
  on conflict do nothing;
  if not found then return 0; end if;
  insert into public.shop_notifications (shop_id, recipient_id, kind, data)
  values (s.id, s.manager_id, 'reward', jsonb_build_object('points', pts, 'reason', trim(p_reason), 'name', public.shop_customer_name(s.id)));
  perform public.shop_check_milestones(s.id);
  return pts;
end $$;

revoke execute on function public.shop_reward_points(text) from public, anon, authenticated;
revoke execute on function public.shop_claim_reward(text, text) from public, anon;
grant execute on function public.shop_claim_reward(text, text) to authenticated;
