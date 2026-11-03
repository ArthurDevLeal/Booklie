-- O Arthur pode fechar a lojinha dela "para manutenção": a vitrine some atrás das faixas e o resgate é recusado aqui.
-- shop_me já devolve a coluna nova (to_jsonb(s)).
alter table public.shops add column locked boolean not null default false;

create or replace function public.shop_set_locked(p_shop uuid, p_locked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_locked is null then raise exception 'invalid_input'; end if;
  update public.shops set locked = p_locked where id = p_shop and manager_id = auth.uid();
  if not found then raise exception 'not_manager'; end if;
end $$;

revoke execute on function public.shop_set_locked(uuid, boolean) from public, anon;
grant execute on function public.shop_set_locked(uuid, boolean) to authenticated;

-- igual à 0006, mais a checagem `shop_locked`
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

  if s.locked then raise exception 'shop_locked'; end if;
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
