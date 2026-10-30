-- Lembrete só se ela ainda não leu no dia (Perfil). Desligado por padrão: quem já usa continua igual.
alter table public.profiles add column reminder_only_unread boolean not null default false;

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
    and (p.last_reminder_on is null or p.last_reminder_on < l.local::date)
    and not (p.reminder_only_unread and exists (
      select 1 from public.reading_logs g
      where g.user_id = p.id and g.deleted_at is null and g.logged_on = l.local::date and g.pages > 0));
$$;
