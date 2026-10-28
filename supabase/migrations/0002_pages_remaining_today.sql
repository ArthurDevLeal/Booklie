-- Meta do dia em SQL (DATA_MODEL §3), usada pelo push da v1.1.
-- Mesma regra de src/lib/reading.ts (dailyGoal): mudou uma, muda a outra.
-- Teste: supabase/tests/pages_remaining_today.sql (casos M1 a M6 do PRD §6).
create or replace function public.pages_remaining_today(p_user uuid, p_today date)
returns int language sql stable set search_path = '' as $$
  select coalesce(sum(greatest(goal - today_pages, 0)), 0)::int
  from (
    select
      ceil(
        greatest(b.page_count - coalesce(sum(l.pages) filter (where l.logged_on < p_today), 0), 0)::numeric
        / greatest(r.target_end_on - p_today + 1, 1)
      ) as goal,
      coalesce(sum(l.pages) filter (where l.logged_on = p_today), 0) as today_pages
    from public.readings r
    join public.books b on b.id = r.book_id and b.deleted_at is null
    left join public.reading_logs l on l.reading_id = r.id and l.deleted_at is null
    where r.user_id = p_user
      and r.status = 'reading'
      and r.target_end_on is not null
      and r.deleted_at is null
    group by r.id, b.page_count, r.target_end_on
  ) g;
$$;

-- só o servidor (Edge Function com service_role) chama
revoke execute on function public.pages_remaining_today(uuid, date) from public, anon, authenticated;
grant execute on function public.pages_remaining_today(uuid, date) to service_role;
