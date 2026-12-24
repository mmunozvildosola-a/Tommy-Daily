-- Apply after schema.sql. Private identity aliases reconcile phone/LID variants.
begin;
create table public.whatsapp_identities (
  jid text primary key check (jid ~ '^[0-9]{1,25}@(s\.whatsapp\.net|lid)$'),
  player_id uuid not null references public.players(id) on delete cascade
);
create index whatsapp_identities_player on public.whatsapp_identities(player_id);
alter table public.whatsapp_identities enable row level security;
revoke all on public.whatsapp_identities from public,anon,authenticated;
grant select,insert,update,delete on public.whatsapp_identities to service_role;
insert into public.whatsapp_identities(jid,player_id)
  select whatsapp_id,id from public.players where whatsapp_id ~ '^[0-9]{1,25}@(s\.whatsapp\.net|lid)$';
create function public.resolve_whatsapp_player(p_sender text,p_alt text,p_name text,p_rename boolean,p_allow_create boolean)
returns uuid language plpgsql set search_path='' as $$
declare
  found_ids uuid[];
  resolved uuid;
  alias_name text;
begin
  if p_sender is null or p_sender !~ '^[0-9]{1,25}@(s\.whatsapp\.net|lid)$'
    or (p_alt is not null and p_alt !~ '^[0-9]{1,25}@(s\.whatsapp\.net|lid)$') then
    raise exception 'Invalid sender';
  end if;
  if p_rename and (p_name is null or char_length(p_name) not between 1 and 60) then
    raise exception 'Invalid alias';
  end if;
  -- Serialize resolution to prevent races when simultaneous phone/LID messages arrive.
  perform pg_advisory_xact_lock(827436921);
  select array_agg(distinct ids.id) into found_ids from (
    select player_id as id from public.whatsapp_identities where jid in (p_sender,p_alt)
    union select id from public.players where whatsapp_id in (p_sender,p_alt)
  ) ids;
  if coalesce(cardinality(found_ids),0)>1 then raise exception 'Conflicting WhatsApp identities'; end if;
  resolved:=found_ids[1];
  if resolved is null then
    if not p_allow_create then return null; end if;
    alias_name:=case when p_name is not null and char_length(p_name) between 1 and 60 then p_name else 'Jugador '||substr(gen_random_uuid()::text,1,8) end;
    insert into public.players(name,whatsapp_id,published) values(alias_name,p_sender,true) returning id into resolved;
  elsif p_rename then
    update public.players set name=p_name,published=true where id=resolved;
  end if;
  insert into public.whatsapp_identities(jid,player_id) values(p_sender,resolved) on conflict do nothing;
  if p_alt is not null and p_alt<>p_sender then
    insert into public.whatsapp_identities(jid,player_id) values(p_alt,resolved) on conflict do nothing;
  end if;
  return resolved;
end;
$$;
revoke all on function public.resolve_whatsapp_player(text,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.resolve_whatsapp_player(text,text,text,boolean,boolean) to service_role;
commit;
