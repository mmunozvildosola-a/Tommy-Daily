-- Read-only calendar availability, matching the public leaderboard visibility.
begin;
create or replace function public.dashboard_available_dates(p_end date)
returns date[] language sql stable security invoker set search_path='' as $$
  select coalesce(array_agg(distinct r.played_on order by r.played_on),'{}'::date[])
  from public.results r join public.players p on p.id=r.player_id
  where p.published and r.played_on<=p_end
$$;
revoke all on function public.dashboard_available_dates(date) from public,anon,authenticated;
grant execute on function public.dashboard_available_dates(date) to service_role;
commit;
