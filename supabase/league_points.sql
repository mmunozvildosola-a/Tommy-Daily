-- Apply after schema.sql. The original native-score RPC is unchanged.
-- Ascending competition rank is 1 + the number of strictly lower scores.
create function public.league_leaderboard_rows(p_start date,p_end date)
returns table(game text,player_id uuid,name text,total bigint,played bigint,average numeric,best integer)
language sql stable security invoker set search_path='' as $$
  with daily as (
    select r.game,p.public_id,p.name,r.score,
           10 * rank() over (partition by r.game,r.played_on order by r.score asc) as league_points
    from public.results r join public.players p on p.id=r.player_id
    where p.published and r.played_on between p_start and p_end
  )
  select d.game,d.public_id,d.name,sum(d.league_points)::bigint,count(*),avg(d.score),max(d.score)
  from daily d
  group by d.game,d.public_id,d.name
$$;
revoke all on function public.league_leaderboard_rows(date,date) from public,anon,authenticated;
grant execute on function public.league_leaderboard_rows(date,date) to service_role;
