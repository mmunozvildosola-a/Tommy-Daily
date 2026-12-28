-- Account-exported Orbs history is personal-only, never an input to league ranking.
begin;
create table public.personal_orbs_history (
  player_id uuid not null references public.players(id) on delete cascade,
  played_on date not null,
  score integer not null check(score between 0 and 12),
  round_scores smallint[] not null,
  imported_at timestamptz not null default now(),
  primary key(player_id,played_on),
  constraint personal_orbs_counts_check check (
    array_ndims(round_scores)=1 and array_lower(round_scores,1)=1
    and cardinality(round_scores)=4 and array_position(round_scores,null) is null
    and 0<=all(round_scores) and 3>=all(round_scores)
    and score=round_scores[1]+round_scores[2]+round_scores[3]+round_scores[4])
);
alter table public.personal_orbs_history enable row level security;
revoke all on public.personal_orbs_history from public,anon,authenticated;
grant select,insert,update on public.personal_orbs_history to service_role;

-- Official rows always take precedence; matching historical colors may fill a missing
-- breakdown. Stats-only rows have no opponents and never count in competitive metrics.
create function public.player_profile_with_history(p_public_id uuid,p_end date)
returns table(game text,played_on date,score integer,round_scores smallint[],continents text[],opponents jsonb,stats_only boolean)
language sql stable security invoker set search_path='' as $$
 with player as (
   select p.id from public.players p where p.public_id=p_public_id and p.published
 ), official as (
   select r.* from public.player_profile_rows(p_public_id,p_end) r
 ), historical as (
   select h.* from public.personal_orbs_history h join player p on h.player_id=p.id
   where h.played_on<=p_end
 )
 select r.game,r.played_on,r.score,coalesce(r.round_scores,h.round_scores),
   r.continents,r.opponents,false
 from official r left join historical h on r.game='orbs' and r.played_on=h.played_on and r.score=h.score
 union all
 select 'orbs'::text,h.played_on,h.score,h.round_scores,null::text[],'[]'::jsonb,true
 from historical h
 where not exists(select 1 from official r where r.game='orbs' and r.played_on=h.played_on)
 order by played_on,game
$$;
revoke all on function public.player_profile_with_history(uuid,date) from public,anon,authenticated;
grant execute on function public.player_profile_with_history(uuid,date) to service_role;
commit;
