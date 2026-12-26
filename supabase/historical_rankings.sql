-- Historical rankings use first places and podiums, matching the player profile.
-- Solo days are not competitive. Shared daily positions count equally.
create function public.historical_leaderboard_rows(p_start date,p_end date)
returns table(game text,player_id uuid,name text,total bigint,played bigint,average numeric,best integer,victories bigint,podiums bigint)
language sql stable security invoker set search_path='' as $$
  with daily as (
    select r.game,p.public_id,p.name,r.score,
           rank() over (partition by r.game,r.played_on order by r.score desc) as daily_rank,
           count(*) over (partition by r.game,r.played_on) as players
    from public.results r join public.players p on p.id=r.player_id
    where p.published and r.played_on between p_start and p_end
  )
  select d.game,d.public_id,d.name,sum(d.score)::bigint,count(*),avg(d.score),max(d.score),
         count(*) filter(where d.players>1 and d.daily_rank=1),
         count(*) filter(where d.players>1 and d.daily_rank<=3)
  from daily d group by d.game,d.public_id,d.name
$$;
revoke all on function public.historical_leaderboard_rows(date,date) from public,anon,authenticated;
grant execute on function public.historical_leaderboard_rows(date,date) to service_role;
