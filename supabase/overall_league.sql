-- Sum existing per-game league points across games and days.
-- Overall podiums and wins are daily overall finishes, not individual-game finishes.
create function public.overall_leaderboard_rows(p_start date,p_end date)
returns table(player_id uuid,name text,total bigint,victories bigint,podiums bigint)
language sql stable security invoker set search_path='' as $$
  with game_points as (
    select r.played_on,p.public_id,p.name,
           10 * rank() over (partition by r.game,r.played_on order by r.score asc) as points
    from public.results r join public.players p on p.id=r.player_id
    where p.published and r.played_on between p_start and p_end
  ), daily_totals as (
    select played_on,public_id,name,sum(points)::bigint as points
    from game_points group by played_on,public_id,name
  ), daily_ranks as (
    select d.*,rank() over (partition by d.played_on order by d.points desc) as position,
           count(*) over (partition by d.played_on) as players
    from daily_totals d
  )
  select d.public_id,d.name,sum(d.points)::bigint,
         count(*) filter(where d.players>1 and d.position=1),
         count(*) filter(where d.players>1 and d.position<=3)
  from daily_ranks d group by d.public_id,d.name
$$;
revoke all on function public.overall_leaderboard_rows(date,date) from public,anon,authenticated;
grant execute on function public.overall_leaderboard_rows(date,date) to service_role;
