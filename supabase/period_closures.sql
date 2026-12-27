-- One report claim per Santiago calendar date, including period closures.
-- Retain existing report states and IDs. Only unclaimed month-end rows can
-- move to the fixed 23:59 target; ordinary days keep their random schedule.
create or replace function public.claim_daily_report()
returns table(report_date date,claim_id uuid,due_at timestamptz)
language plpgsql set search_path='' as $$
declare
  instant timestamptz := clock_timestamp();
  local_day date := (instant at time zone 'America/Santiago')::date;
  closing boolean := extract(day from local_day+1)=1;
  window_start timestamptz := (local_day + case when closing then time '23:59:00' else time '23:57:00' end) at time zone 'America/Santiago';
  window_end timestamptz := (local_day + time '23:59:30') at time zone 'America/Santiago';
begin
  if instant > window_end then return; end if;
  insert into public.daily_reports as existing(report_date,due_at)
    values(local_day,case when closing then window_start else window_start + floor(random()*151)::int * interval '1 second' end)
    on conflict on constraint daily_reports_pkey do update set due_at=excluded.due_at
      where closing and existing.state='pending' and existing.due_at<>excluded.due_at;
  return query update public.daily_reports r
    set state='claimed',claim_id=gen_random_uuid(),claimed_at=instant
    where r.report_date=local_day and r.state='pending'
      and instant>=r.due_at and instant>=window_start and instant<=window_end
    returning r.report_date,r.claim_id,r.due_at;
end;
$$;
revoke all on function public.claim_daily_report() from public,anon,authenticated;
grant execute on function public.claim_daily_report() to service_role;
