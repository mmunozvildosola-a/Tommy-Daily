-- Run once in a fresh Supabase project as its administrator.
begin;
create table public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  public_id uuid not null unique default gen_random_uuid(),
  published boolean not null default false,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  whatsapp_id text unique
);
create table public.results (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  game text not null check (game in ('orbs','krillion','maptap','magnitudle')),
  puzzle text not null check (char_length(puzzle) between 1 and 32),
  played_on date not null,
  score integer not null check (score >= 0 and score <= 1000000 and (game <> 'orbs' or score <= 12) and (game <> 'magnitudle' or score <= 500)),
  source text not null check (source in ('web-ocr','web-text','whatsapp')),
  created_at timestamptz not null default now(),
  unique(player_id, game, puzzle),
  unique(player_id, game, played_on)
);
create index results_range on public.results(played_on,game);
alter table public.players enable row level security;
alter table public.results enable row level security;
-- No public/anonymous user table policies: access is mediated by protected server routes.
revoke all on public.players,public.results from public,anon,authenticated;
grant select,insert,update,delete on public.players,public.results to service_role;
grant usage,select on sequence public.results_id_seq to service_role;
create function public.register_score(p_player uuid,p_game text,p_date date,p_puzzle text,p_score integer,p_source text)
returns text language plpgsql set search_path=public as $$
declare existing public.results%rowtype;
begin
  insert into public.results(player_id,game,puzzle,played_on,score,source)
    values(p_player,p_game,p_puzzle,p_date,p_score,p_source)
    on conflict do nothing;
  if found then return 'saved'; end if;
  select * into existing from public.results where player_id=p_player and game=p_game
    and (played_on=p_date or puzzle=p_puzzle) limit 1;
  if found and existing.played_on=p_date and existing.puzzle=p_puzzle and existing.score=p_score then return 'duplicate'; end if;
  return 'conflict';
end;
$$;
create function public.leaderboard_rows(p_start date,p_end date)
returns table(game text,player_id uuid,name text,total bigint,played bigint,average numeric,best integer)
language sql stable set search_path=public as $$
  select r.game,p.public_id,p.name,sum(r.score),count(*),avg(r.score),max(r.score)
    from public.results r join public.players p on p.id=r.player_id
    where p.published and r.played_on between p_start and p_end
    group by r.game,p.public_id,p.name
$$;
revoke all on function public.register_score(uuid,text,date,text,integer,text) from public,anon,authenticated;
revoke all on function public.leaderboard_rows(date,date) from public,anon,authenticated;
grant execute on function public.register_score(uuid,text,date,text,integer,text) to service_role;
grant execute on function public.leaderboard_rows(date,date) to service_role;
-- A single persistent random instant per Santiago calendar day.
create table public.daily_reports (
  report_date date primary key,
  due_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending','claimed','sent')),
  claim_id uuid unique,
  claimed_at timestamptz,
  sent_at timestamptz
);
alter table public.daily_reports enable row level security;
revoke all on public.daily_reports from public,anon,authenticated;
grant select,insert,update on public.daily_reports to service_role;
create function public.claim_daily_report()
returns table(report_date date,claim_id uuid,due_at timestamptz)
language plpgsql set search_path='' as $$
declare
  instant timestamptz := clock_timestamp();
  local_day date := (instant at time zone 'America/Santiago')::date;
  window_start timestamptz := (local_day + time '23:57:00') at time zone 'America/Santiago';
  window_end timestamptz := (local_day + time '23:59:30') at time zone 'America/Santiago';
begin
  if instant > window_end then return; end if;
  insert into public.daily_reports(report_date,due_at)
    values(local_day,window_start + floor(random()*151)::int * interval '1 second')
    on conflict do nothing;
  return query update public.daily_reports r
    set state='claimed',claim_id=gen_random_uuid(),claimed_at=instant
    where r.report_date=local_day and r.state='pending'
      and instant>=r.due_at and instant<=window_end
    returning r.report_date,r.claim_id,r.due_at;
end;
$$;
create function public.ack_daily_report(p_claim uuid)
returns boolean language plpgsql set search_path='' as $$
begin
  update public.daily_reports set state='sent',sent_at=clock_timestamp()
  where claim_id=p_claim and state='claimed';
  return found or exists(select 1 from public.daily_reports where claim_id=p_claim and state='sent');
end;
$$;
revoke all on function public.claim_daily_report() from public,anon,authenticated;
revoke all on function public.ack_daily_report(uuid) from public,anon,authenticated;
grant execute on function public.claim_daily_report() to service_role;
grant execute on function public.ack_daily_report(uuid) to service_role;
commit;
