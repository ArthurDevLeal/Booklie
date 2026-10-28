-- Janela do lembrete em public.due_reminders. Roda numa transação e desfaz tudo. Falha com "R<n>".
begin;

insert into auth.users (id, aud, role, email)
select ('30000000-0000-0000-0000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'r' || n || '@teste.local'
from generate_series(1, 4) n;

-- o perfil nasce pelo trigger; aqui só liga o lembrete (São Paulo = UTC-3)
update public.profiles p set reminder_enabled = t.enabled, reminder_time = t.at, last_reminder_on = t.last, updated_at = now()
from (values (1, true,  time '21:00', null::date),         -- R1: na janela
             (2, true,  time '21:00', date '2026-10-29'),  -- R2: já lembrado hoje
             (3, false, time '21:00', null),               -- R3: desligado
             (4, true,  time '23:45', null)                -- R4: janela até meia-noite
     ) t(n, enabled, at, last)
where p.id = ('30000000-0000-0000-0000-00000000000' || t.n)::uuid;

do $$
declare due uuid[];
begin
  select coalesce(array_agg(user_id), '{}') into due from public.due_reminders('2026-10-30 00:10:00+00') where user_id::text like '30000000%'; -- 21:10 local
  if not '30000000-0000-0000-0000-000000000001' = any(due) then raise exception 'R1'; end if;
  if '30000000-0000-0000-0000-000000000002' = any(due) then raise exception 'R2'; end if;
  if '30000000-0000-0000-0000-000000000003' = any(due) then raise exception 'R3'; end if;

  select coalesce(array_agg(user_id), '{}') into due from public.due_reminders('2026-10-30 00:15:00+00') where user_id::text like '30000000%'; -- 21:15: fora
  if '30000000-0000-0000-0000-000000000001' = any(due) then raise exception 'R1 fim da janela'; end if;

  select coalesce(array_agg(user_id), '{}') into due from public.due_reminders('2026-10-30 02:59:00+00') where user_id::text like '30000000%'; -- 23:59 local
  if not '30000000-0000-0000-0000-000000000004' = any(due) then raise exception 'R4'; end if;
end $$;

rollback;
