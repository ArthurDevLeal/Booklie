-- Casos L1 a L7 do PRD §6 para a lojinha (mesmos de src/lib/points.test.ts).
-- Roda inteiro numa transação e desfaz tudo no fim. Falha com "L<n>" se um caso quebrar.
-- auth.uid() vem de request.jwt.claims: trocamos de "conta" com set_config.
begin;

insert into auth.users (id, aud, role, email) values
  ('a0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'gestor@teste.local'),
  ('a0000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'cliente@teste.local');
insert into public.shop_managers values ('gestor@teste.local');

insert into public.books (id, user_id, source, title, page_count, updated_at)
values ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'manual', 'L', 2000, now());
insert into public.readings (id, user_id, book_id, status, updated_at)
values ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'reading', now());

do $$
declare
  shop uuid;
  item uuid;
  o public.shop_orders;
  gestor constant text := '{"sub":"a0000000-0000-0000-0000-000000000001"}';
  cliente constant text := '{"sub":"a0000000-0000-0000-0000-000000000002"}';
begin
  perform set_config('request.jwt.claims', gestor, true);
  shop := public.shop_activate('Cliente@Teste.local');
  update public.shops set started_on = '2026-10-29' where id = shop;
  insert into public.shop_items (shop_id, category, name, price) values (shop, 'gift', 'Caneca', 300) returning id into item;

  -- L1: registro de antes da ativação não conta
  insert into public.reading_logs (id, user_id, reading_id, logged_on, pages, updated_at)
  values (gen_random_uuid(), 'a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', '2026-10-28', 500, now());
  assert public.shop_balance_of(shop) = 0, 'L1';

  -- L2: 120 páginas + bônus de 50 = 170; o marco de 100 avisa o gestor uma vez
  insert into public.reading_logs (id, user_id, reading_id, logged_on, pages, updated_at)
  values (gen_random_uuid(), 'a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', '2026-10-29', 120, now());
  perform public.shop_give_bonus(shop, 50, 'Terminou um livro difícil');
  assert public.shop_balance_of(shop) = 170, 'L2 saldo';
  assert (select count(*) from public.shop_notifications where kind = 'milestone') = 1, 'L2 marco';

  -- L3: gasta além do saldo até o limite (170 − 900 = −730 ≥ −800); passar disso é recusado
  perform set_config('request.jwt.claims', cliente, true);
  o := public.shop_redeem('d0000000-0000-0000-0000-000000000001', item, 3);
  assert o.total = 900 and public.shop_balance_of(shop) = -730, 'L3 dentro do limite';
  begin
    perform public.shop_redeem(gen_random_uuid(), item, 1);
    assert false, 'L3 passou do limite';
  exception when raise_exception then
    assert sqlerrm = 'over_limit', 'L3 código ' || sqlerrm;
  end;

  -- L4: o mesmo pedido reenviado não cobra de novo
  o := public.shop_redeem('d0000000-0000-0000-0000-000000000001', item, 3);
  assert public.shop_balance_of(shop) = -730, 'L4';

  -- L5: páginas novas pagam a dívida primeiro
  insert into public.reading_logs (id, user_id, reading_id, logged_on, pages, updated_at)
  values (gen_random_uuid(), 'a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', '2026-10-30', 200, now());
  assert public.shop_balance_of(shop) = -530, 'L5';

  -- L6: cancelar devolve; o marco de 100 não avisa de novo
  perform public.shop_cancel_order('d0000000-0000-0000-0000-000000000001');
  assert public.shop_balance_of(shop) = 370, 'L6 saldo';
  assert (select count(*) from public.shop_notifications where kind = 'milestone') = 1, 'L6 marco repetido';

  -- L7: recusado devolve; entregue continua descontado
  o := public.shop_redeem(gen_random_uuid(), item, 1);
  perform set_config('request.jwt.claims', gestor, true);
  perform public.shop_close_order(o.id, 'refused');
  assert public.shop_balance_of(shop) = 370, 'L7 recusado';
  perform set_config('request.jwt.claims', cliente, true);
  o := public.shop_redeem(gen_random_uuid(), item, 1);
  perform set_config('request.jwt.claims', gestor, true);
  perform public.shop_close_order(o.id, 'delivered');
  assert public.shop_balance_of(shop) = 70, 'L7 entregue';

  -- extrato: 2 dias de leitura desde a ativação + 1 bônus + 3 pedidos (cancelado, recusado e entregue aparecem)
  assert (select count(*) from public.shop_statement(shop)) = 6, 'extrato';
  assert (public.shop_me() -> 'shop' ->> 'balance')::int = 70, 'shop_me';

  raise notice 'L1 a L7 ok';
end $$;

rollback;
