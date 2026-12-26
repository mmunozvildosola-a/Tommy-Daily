-- Existing results remain intact; round data is optional and only filled on verified matches.
alter table public.results add column round_scores smallint[];
alter table public.results add constraint round_scores_check check (
  round_scores is null or (
    game in ('maptap','magnitudle') and array_ndims(round_scores)=1 and array_lower(round_scores,1)=1 and cardinality(round_scores)=5
    and array_position(round_scores,null) is null and 0<=all(round_scores) and 100>=all(round_scores)
    and score=case when game='maptap' then round_scores[1]+round_scores[2]+2*round_scores[3]+3*round_scores[4]+3*round_scores[5]
    else round_scores[1]+round_scores[2]+round_scores[3]+round_scores[4]+round_scores[5] end
  )
);
create table public.maptap_continents (
  played_on date primary key,
  continents text[] check (continents is null or (array_ndims(continents)=1 and array_lower(continents,1)=1 and cardinality(continents)=5 and continents <@ array['Africa','Asia','Europe','North America','South America','Oceania','Antarctica','Unknown']::text[] and array_position(continents,null) is null)),
  checked_at timestamptz not null default now()
);
alter table public.maptap_continents enable row level security;
revoke all on public.maptap_continents from public,anon,authenticated;
grant select,insert,update on public.maptap_continents to service_role;

create function public.register_score_rounds(p_player uuid,p_game text,p_date date,p_puzzle text,p_score integer,p_source text,p_rounds smallint[])
returns text language plpgsql security invoker set search_path='' as $$
declare status text;
begin
  status:=public.register_score(p_player,p_game,p_date,p_puzzle,p_score,p_source);
  if status in ('saved','duplicate') and p_rounds is not null then
    update public.results set round_scores=p_rounds
    where player_id=p_player and game=p_game and played_on=p_date and puzzle=p_puzzle and score=p_score and round_scores is null;
  end if;
  return status;
end $$;
revoke all on function public.register_score_rounds(uuid,text,date,text,integer,text,smallint[]) from public,anon,authenticated;
grant execute on function public.register_score_rounds(uuid,text,date,text,integer,text,smallint[]) to service_role;

create function public.player_profile_rows(p_public_id uuid,p_end date)
returns table(game text,played_on date,score integer,round_scores smallint[],continents text[],opponents jsonb)
language sql stable security invoker set search_path='' as $$
  select r.game,r.played_on,r.score,r.round_scores,
    case when r.game='maptap' and r.played_on<p_end then m.continents else null end,
    coalesce((select jsonb_agg(jsonb_build_object('id',op.public_id,'name',op.name,'score',o.score) order by op.public_id)
      from public.results o join public.players op on op.id=o.player_id
      where o.game=r.game and o.played_on=r.played_on and o.player_id<>r.player_id and op.published),'[]'::jsonb)
  from public.results r join public.players p on p.id=r.player_id
  left join public.maptap_continents m on m.played_on=r.played_on
  where p.public_id=p_public_id and p.published and r.played_on<=p_end
  order by r.played_on,r.game
$$;
revoke all on function public.player_profile_rows(uuid,date) from public,anon,authenticated;
grant execute on function public.player_profile_rows(uuid,date) to service_role;
