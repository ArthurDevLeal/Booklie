-- Casos M1 a M6 do PRD §6 para public.pages_remaining_today (mesmos de src/lib/reading.test.ts).
-- Roda inteiro numa transação e desfaz tudo no fim. Hoje = 2026-10-29. Falha com "M<n>" se um caso quebrar.
begin;

insert into auth.users (id, aud, role, email)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'm' || n || '@teste.local'
from generate_series(1, 6) n;

-- um livro de 300 páginas e uma leitura por caso: (usuário n, prazo)
insert into public.books (id, user_id, source, title, page_count, updated_at)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid, ('00000000-0000-0000-0000-00000000000' || n)::uuid,
       'manual', 'M' || n, 300, now()
from generate_series(1, 6) n;

insert into public.readings (id, user_id, book_id, status, target_end_on, updated_at)
select ('20000000-0000-0000-0000-00000000000' || n)::uuid, ('00000000-0000-0000-0000-00000000000' || n)::uuid,
       ('10000000-0000-0000-0000-00000000000' || n)::uuid, 'reading', target, now()
from (values (1, date '2026-11-07'),  -- M1: prazo em 10 dias contando hoje
             (2, date '2026-11-07'),  -- M2
             (3, date '2026-11-06'),  -- M3: 9 dias contando hoje
             (4, date '2026-10-28'),  -- M4: prazo era ontem
             (5, null),               -- M5: sem prazo
             (6, date '2026-11-07')   -- M6
     ) t(n, target);

insert into public.reading_logs (id, user_id, reading_id, logged_on, pages, updated_at)
select gen_random_uuid(), ('00000000-0000-0000-0000-00000000000' || n)::uuid,
       ('20000000-0000-0000-0000-00000000000' || n)::uuid, day, pages, now()
from (values (2, date '2026-10-29', 12),   -- M2: leu 12 hoje
             (3, date '2026-10-28', 50),   -- M3: ontem leu 50
             (4, date '2026-10-26', 260),  -- M4: restam 40
             (6, date '2026-10-29', 45)    -- M6: leu mais que a meta
     ) t(n, day, pages);

do $$
declare today date := '2026-10-29';
begin
  assert public.pages_remaining_today('00000000-0000-0000-0000-000000000001', today) = 30, 'M1';
  assert public.pages_remaining_today('00000000-0000-0000-0000-000000000002', today) = 18, 'M2';
  assert public.pages_remaining_today('00000000-0000-0000-0000-000000000003', today) = 28, 'M3';
  assert public.pages_remaining_today('00000000-0000-0000-0000-000000000004', today) = 40, 'M4';
  assert public.pages_remaining_today('00000000-0000-0000-0000-000000000005', today) = 0,  'M5';
  assert public.pages_remaining_today('00000000-0000-0000-0000-000000000006', today) = 0,  'M6';
  raise notice 'M1 a M6 ok';
end $$;

rollback;
