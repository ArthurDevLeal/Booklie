-- Quem recebe o lembrete agora (ARCHITECTURE §8): lembrete ligado, hora local na janela
-- [reminder_time, reminder_time + 15 min) e ainda não lembrado hoje (dia local).
-- Usada pela Edge Function send-reminders; p_now existe para o teste.
create or replace function public.due_reminders(p_now timestamptz default now())
returns table (user_id uuid, nickname text, today date, falta int, livro text)
language sql stable set search_path = '' as $$
  select p.id, p.nickname, l.local::date, public.pages_remaining_today(p.id, l.local::date),
         (select b.title from public.readings r
          join public.books b on b.id = r.book_id and b.deleted_at is null
          where r.user_id = p.id and r.status = 'reading' and r.deleted_at is null
          order by r.updated_at desc limit 1)
  from public.profiles p
  cross join lateral (select p_now at time zone p.timezone as local) l
  where p.reminder_enabled and p.deleted_at is null
    -- subtração de time: 23:50 com lembrete às 23:45 dá 5 min, sem virar o dia
    and l.local::time - p.reminder_time >= interval '0'
    and l.local::time - p.reminder_time < interval '15 minutes'
    and (p.last_reminder_on is null or p.last_reminder_on < l.local::date);
$$;

revoke execute on function public.due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.due_reminders(timestamptz) to service_role;
