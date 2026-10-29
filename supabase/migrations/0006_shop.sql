-- Lojinha (PRD §4.8, DATA_MODEL §8). Ela ganha 1 biscoitinho por página registrada desde a ativação, mais os
-- bônus do Arthur, e gasta resgatando itens. O cartão tem limite: o saldo pode ir até -credit_limit, e as
-- próximas páginas pagam a dívida primeiro. O saldo é sempre calculado (shop_balance_of), nunca guardado.
-- Tudo que mexe no saldo passa pelas funções daqui (security definer), que conferem quem chama.
-- Mesma regra de src/lib/points.ts: mudou uma, muda a outra. Teste: supabase/tests/shop.sql.

-- ===== quem pode abrir uma loja =====
-- preenchido à mão (o e-mail não vai para o git): insert into public.shop_managers values ('...');
create table public.shop_managers (email text primary key check (email = lower(email)));

-- ===== a loja: um gestor (Arthur) e uma cliente (ela) =====
create table public.shops (
  id           uuid primary key default gen_random_uuid(),
  manager_id   uuid not null unique references auth.users on delete cascade,
  customer_id  uuid not null unique references auth.users on delete cascade,
  started_on   date not null,                -- só os registros a partir deste dia contam
  credit_limit int  not null default 800 check (credit_limit between 0 and 100000),
  created_at   timestamptz not null default now(),
  check (manager_id <> customer_id)
);

create table public.shop_items (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops on delete cascade,
  category    text not null check (category in ('book','highlighter','sweet','gift')),
  name        text not null check (length(name) between 1 and 80),
  price       int  not null check (price between 1 and 100000),
  photo_path  text,
  sold_out    boolean not null default false,
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.shop_bonuses (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops on delete cascade,
  points      int  not null check (points between 1 and 100000),
  reason      text not null check (length(reason) between 1 and 120),
  created_at  timestamptz not null default now()
);

create table public.shop_orders (
  id          uuid primary key,              -- gerado no app: reenviar o mesmo resgate não cobra duas vezes
  shop_id     uuid not null references public.shops on delete cascade,
  item_id     uuid not null references public.shop_items,
  item_name   text not null,                 -- como estava no resgate; o item pode mudar depois
  unit_price  int  not null check (unit_price > 0),
  quantity    int  not null check (quantity between 1 and 99),
  total       int  generated always as (unit_price * quantity) stored,
  status      text not null default 'pending' check (status in ('pending','delivered','canceled','refused')),
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);

-- marco já avisado: cair abaixo e voltar não avisa de novo
create table public.shop_milestones (
  shop_id     uuid not null references public.shops on delete cascade,
  points      int  not null,
  reached_at  timestamptz not null default now(),
  primary key (shop_id, points)
);

-- avisos do sino (o push da v1.1 vai ler daqui). O texto vem do app (messages.ts) pelo `kind` + `data`.
create table public.shop_notifications (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops on delete cascade,
  recipient_id  uuid not null references auth.users on delete cascade,
  kind          text not null check (kind in ('milestone','redeemed','canceled','delivered','refused','bonus')),
  data          jsonb not null default '{}',
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);

create index on public.shop_items (shop_id);
create index on public.shop_bonuses (shop_id);
create index on public.shop_orders (shop_id, created_at desc);
create index on public.shop_notifications (recipient_id, created_at desc);

-- ===== acesso: leitura pelos dois da loja, escrita só pelas funções (exceto itens, que o gestor edita) =====
revoke all on public.shop_managers, public.shops, public.shop_items, public.shop_bonuses, public.shop_orders,
  public.shop_milestones, public.shop_notifications from anon, authenticated;
grant select on public.shops, public.shop_items, public.shop_bonuses, public.shop_orders, public.shop_notifications to authenticated;
grant insert, update on public.shop_items to authenticated;
grant update (read_at) on public.shop_notifications to authenticated;

alter table public.shop_managers      enable row level security;
alter table public.shops              enable row level security;
alter table public.shop_items         enable row level security;
alter table public.shop_bonuses       enable row level security;
alter table public.shop_orders        enable row level security;
alter table public.shop_milestones    enable row level security;
alter table public.shop_notifications enable row level security;

create policy members on public.shops for select to authenticated
  using ((select auth.uid()) in (manager_id, customer_id));

create policy members on public.shop_items for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and (select auth.uid()) in (s.manager_id, s.customer_id)));
create policy manager_insert on public.shop_items for insert to authenticated
  with check (exists (select 1 from public.shops s where s.id = shop_id and s.manager_id = (select auth.uid())));
create policy manager_update on public.shop_items for update to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and s.manager_id = (select auth.uid())))
  with check (exists (select 1 from public.shops s where s.id = shop_id and s.manager_id = (select auth.uid())));

create policy members on public.shop_bonuses for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and (select auth.uid()) in (s.manager_id, s.customer_id)));

create policy members on public.shop_orders for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and (select auth.uid()) in (s.manager_id, s.customer_id)));

create policy own on public.shop_notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy own_read on public.shop_notifications for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

-- ===== regras (internas: o app não chama direto) =====

-- saldo = páginas desde a ativação + bônus − resgates pendentes e entregues. Negativo = dívida.
create or replace function public.shop_balance_of(p_shop uuid)
returns int language sql stable security definer set search_path = '' as $$
  select (
    coalesce((select sum(l.pages) from public.reading_logs l join public.shops s on s.id = p_shop
              where l.user_id = s.customer_id and l.deleted_at is null and l.logged_on >= s.started_on), 0)
    + coalesce((select sum(b.points) from public.shop_bonuses b where b.shop_id = p_shop), 0)
    - coalesce((select sum(o.total) from public.shop_orders o where o.shop_id = p_shop and o.status in ('pending','delivered')), 0)
  )::int;
$$;

-- apelido dela, para os avisos do Arthur
create or replace function public.shop_customer_name(p_shop uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(p.nickname, 'Poquela') from public.shops s left join public.profiles p on p.id = s.customer_id where s.id = p_shop;
$$;

-- avisa o Arthur de cada marco (100, 500, 1000, 2000) alcançado pela primeira vez, pelo saldo já sem a dívida
create or replace function public.shop_check_milestones(p_shop uuid)
returns void language sql security definer set search_path = '' as $$
  with reached as (
    insert into public.shop_milestones (shop_id, points)
    select p_shop, m from unnest(array[100, 500, 1000, 2000]) m
    where m <= public.shop_balance_of(p_shop)
    on conflict do nothing
    returning points
  )
  insert into public.shop_notifications (shop_id, recipient_id, kind, data)
  select p_shop, s.manager_id, 'milestone', jsonb_build_object('points', r.points, 'name', public.shop_customer_name(p_shop))
  from reached r join public.shops s on s.id = p_shop;
$$;

-- registro de leitura novo ou editado pode cruzar um marco
create or replace function public.shop_on_reading_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.shop_check_milestones(s.id) from public.shops s where s.customer_id = new.user_id;
  return null;
exception when others then
  -- a lojinha nunca pode segurar o sync dos registros
  raise warning 'lojinha: marcos não conferidos (%)', sqlerrm;
  return null;
end $$;

create trigger shop_milestones after insert or update on public.reading_logs
  for each row execute function public.shop_on_reading_log();

revoke execute on function public.shop_balance_of(uuid), public.shop_customer_name(uuid),
  public.shop_check_milestones(uuid), public.shop_on_reading_log() from public, anon, authenticated;

-- ===== o que o app chama (erros: exceção com um código curto na mensagem; o app traduz) =====

-- quem eu sou na lojinha: gestor?, a loja (com o saldo) e quantos avisos não lidos
create or replace function public.shop_me()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'is_manager', exists (select 1 from public.shop_managers m join auth.users u on lower(u.email) = m.email where u.id = auth.uid()),
    'shop', (select to_jsonb(s) || jsonb_build_object(
                      'role', case when s.manager_id = auth.uid() then 'manager' else 'customer' end,
                      'balance', public.shop_balance_of(s.id),
                      'customer_name', public.shop_customer_name(s.id))
             from public.shops s where auth.uid() in (s.manager_id, s.customer_id)),
    'unread', (select count(*) from public.shop_notifications n where n.recipient_id = auth.uid() and n.read_at is null)
  );
$$;

-- extrato: um lançamento por dia de leitura, por bônus e por resgate (os cancelados aparecem, mas não contam)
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
    select (o.created_at at time zone tz)::date, 'order', -o.total,
           case when o.quantity > 1 then o.item_name || ' ×' || o.quantity else o.item_name end, o.status, o.created_at
    from public.shop_orders o where o.shop_id = p_shop
    order by 1 desc, 6 desc;
end $$;

-- o Arthur abre a loja para a conta dela (pelo e-mail do Google). A contagem começa hoje, no fuso dela.
create or replace function public.shop_activate(p_customer_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  customer uuid;
  shop uuid;
begin
  if not exists (select 1 from public.shop_managers m join auth.users u on lower(u.email) = m.email where u.id = auth.uid()) then
    raise exception 'not_manager';
  end if;
  if exists (select 1 from public.shops where manager_id = auth.uid()) then raise exception 'already_active'; end if;
  select id into customer from auth.users where lower(email) = lower(trim(p_customer_email));
  if customer is null or customer = auth.uid() then raise exception 'customer_not_found'; end if;
  if exists (select 1 from public.shops where customer_id = customer) then raise exception 'already_active'; end if;
  insert into public.shops (manager_id, customer_id, started_on)
  select auth.uid(), customer, (now() at time zone coalesce(p.timezone, 'America/Sao_Paulo'))::date
  from (select 1) one left join public.profiles p on p.id = customer
  returning id into shop;
  return shop;
end $$;

create or replace function public.shop_set_limit(p_shop uuid, p_limit int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_limit is null or p_limit not between 0 and 100000 then raise exception 'invalid_input'; end if;
  update public.shops set credit_limit = p_limit where id = p_shop and manager_id = auth.uid();
  if not found then raise exception 'not_manager'; end if;
end $$;

create or replace function public.shop_give_bonus(p_shop uuid, p_points int, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.shops;
begin
  select * into s from public.shops where id = p_shop and manager_id = auth.uid();
  if not found then raise exception 'not_manager'; end if;
  if p_points is null or p_points not between 1 and 100000 or length(trim(coalesce(p_reason, ''))) not between 1 and 120 then
    raise exception 'invalid_input';
  end if;
  insert into public.shop_bonuses (shop_id, points, reason) values (p_shop, p_points, trim(p_reason));
  insert into public.shop_notifications (shop_id, recipient_id, kind, data)
  values (p_shop, s.customer_id, 'bonus', jsonb_build_object('points', p_points, 'reason', trim(p_reason)));
  perform public.shop_check_milestones(p_shop);
end $$;

-- resgate: trava a loja (dois resgates ao mesmo tempo não passam juntos do limite) e confere o saldo aqui no servidor
create or replace function public.shop_redeem(p_order uuid, p_item uuid, p_quantity int)
returns public.shop_orders language plpgsql security definer set search_path = '' as $$
declare
  item public.shop_items;
  s public.shops;
  existing public.shop_orders;
  created public.shop_orders;
begin
  select * into item from public.shop_items where id = p_item;
  if not found then raise exception 'item_unavailable'; end if;
  select * into s from public.shops where id = item.shop_id and customer_id = auth.uid() for update;
  if not found then raise exception 'not_customer'; end if;

  -- mesmo pedido reenviado (rede caiu no meio): devolve o que já foi feito, sem cobrar de novo
  select * into existing from public.shop_orders where id = p_order;
  if found then
    if existing.shop_id <> s.id or existing.item_id <> p_item or existing.quantity <> p_quantity then
      raise exception 'invalid_input';
    end if;
    return existing;
  end if;

  if item.deleted_at is not null or item.sold_out then raise exception 'item_unavailable'; end if;
  if p_quantity is null or p_quantity not between 1 and 99 then raise exception 'invalid_input'; end if;
  if public.shop_balance_of(s.id) - item.price * p_quantity < -s.credit_limit then raise exception 'over_limit'; end if;

  insert into public.shop_orders (id, shop_id, item_id, item_name, unit_price, quantity)
  values (p_order, s.id, item.id, item.name, item.price, p_quantity)
  returning * into created;
  insert into public.shop_notifications (shop_id, recipient_id, kind, data)
  values (s.id, s.manager_id, 'redeemed', jsonb_build_object(
    'name', public.shop_customer_name(s.id), 'item', item.name, 'quantity', p_quantity, 'total', created.total));
  return created;
end $$;

-- ela cancela um pedido ainda pendente; os biscoitinhos voltam
create or replace function public.shop_cancel_order(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.shop_orders;
  s public.shops;
begin
  select * into o from public.shop_orders where id = p_order for update;
  select * into s from public.shops where id = o.shop_id and customer_id = auth.uid();
  if not found then raise exception 'not_customer'; end if;
  if o.status <> 'pending' then raise exception 'order_closed'; end if;
  update public.shop_orders set status = 'canceled', closed_at = now() where id = p_order;
  insert into public.shop_notifications (shop_id, recipient_id, kind, data)
  values (s.id, s.manager_id, 'canceled', jsonb_build_object('name', public.shop_customer_name(s.id), 'item', o.item_name, 'quantity', o.quantity, 'total', o.total));
  perform public.shop_check_milestones(s.id);
end $$;

-- o Arthur entrega ou recusa (recusado devolve os biscoitinhos)
create or replace function public.shop_close_order(p_order uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.shop_orders;
  s public.shops;
begin
  if p_status not in ('delivered', 'refused') then raise exception 'invalid_input'; end if;
  select * into o from public.shop_orders where id = p_order for update;
  select * into s from public.shops where id = o.shop_id and manager_id = auth.uid();
  if not found then raise exception 'not_manager'; end if;
  if o.status <> 'pending' then raise exception 'order_closed'; end if;
  update public.shop_orders set status = p_status, closed_at = now() where id = p_order;
  insert into public.shop_notifications (shop_id, recipient_id, kind, data)
  values (s.id, s.customer_id, p_status, jsonb_build_object('item', o.item_name, 'quantity', o.quantity, 'total', o.total));
  if p_status = 'refused' then perform public.shop_check_milestones(s.id); end if;
end $$;

revoke execute on function public.shop_me(), public.shop_statement(uuid), public.shop_activate(text),
  public.shop_set_limit(uuid, int), public.shop_give_bonus(uuid, int, text), public.shop_redeem(uuid, uuid, int),
  public.shop_cancel_order(uuid), public.shop_close_order(uuid, text) from public, anon;
grant execute on function public.shop_me(), public.shop_statement(uuid), public.shop_activate(text),
  public.shop_set_limit(uuid, int), public.shop_give_bonus(uuid, int, text), public.shop_redeem(uuid, uuid, int),
  public.shop_cancel_order(uuid), public.shop_close_order(uuid, text) to authenticated;
