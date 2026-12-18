-- Golf Pocket Trainer · Live-Scoring (v4.240.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Voraussetzung: account.sql und friends.sql sind schon ausgeführt. Das Skript kann gefahrlos noch einmal laufen.
--
-- Aufbau:
-- - Einer zählt den ganzen Flight (host). Seine laufende Runde liegt kompakt in live_rounds.round
--   (Platz, Pars, Vorgaben, Schläge aller Spieler je Loch, Spielformen) – im selben Format wie eine
--   gemeinsame Runde in friends.sql. Keine Putts, kein GPS.
-- - members: verbundene Golffreunde im Flight (nur bestätigte Freunde). Nur sie sehen die Runde live.
-- - Ändern darf nur der Host. Beendete Runden bleiben 12 Stunden sichtbar, nach 3 Tagen wird alles gelöscht.
-- Die Tabelle ist per Row Level Security gesperrt; die App kommt nur über die Funktionen unten an die Daten.

create table if not exists public.live_rounds (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users(id) on delete cascade,
  members uuid[] not null,
  round jsonb not null,
  status text not null default 'live' check (status in ('live', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists live_rounds_members_idx on public.live_rounds using gin (members);

alter table public.live_rounds enable row level security;
revoke all on public.live_rounds from anon, authenticated;

-- Live-Runde starten. p_members = verbundene Golffreunde im Flight. Gibt die ID zurück.
create or replace function public.live_start(p_round jsonb, p_members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_uid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_round is null or jsonb_typeof(p_round) <> 'object' then raise exception 'bad data'; end if;
  if octet_length(p_round::text) > 64 * 1024 then raise exception 'too large'; end if;
  if p_members is null or cardinality(p_members) < 1 or cardinality(p_members) > 3 then raise exception 'bad members'; end if;
  foreach v_uid in array p_members loop
    if public.friend_rel(v_uid) is distinct from 'accepted' then raise exception 'not friends'; end if;
  end loop;
  -- Aufräumen: alte Runden aller, frühere laufende Runden dieses Hosts beenden
  delete from live_rounds where created_at < now() - interval '3 days';
  update live_rounds set status = 'done', updated_at = now() where host = auth.uid() and status = 'live';
  insert into live_rounds (host, members, round) values (auth.uid(), p_members, p_round)
  returning id into v_id;
  return v_id;
end $$;

-- Neuen Stand hochladen (nur der Host, nur solange die Runde läuft)
create or replace function public.live_update(p_id uuid, p_round jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_round is null or jsonb_typeof(p_round) <> 'object' then raise exception 'bad data'; end if;
  if octet_length(p_round::text) > 64 * 1024 then raise exception 'too large'; end if;
  update live_rounds set round = p_round, updated_at = now() where id = p_id and host = auth.uid() and status = 'live';
  if not found then raise exception 'not found'; end if;
end $$;

-- Runde beenden (nur der Host), optional mit dem letzten Stand
create or replace function public.live_finish(p_id uuid, p_round jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_round is not null and (jsonb_typeof(p_round) <> 'object' or octet_length(p_round::text) > 64 * 1024) then raise exception 'bad data'; end if;
  update live_rounds set round = coalesce(p_round, round), status = 'done', updated_at = now()
  where id = p_id and host = auth.uid();
end $$;

-- Live-Runden, bei denen ich mitspiele: laufende und vor höchstens 12 Stunden beendete
create or replace function public.live_mine()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'id', l.id, 'host', l.host, 'round', l.round, 'status', l.status, 'at', l.updated_at,
    'from', coalesce(p.display_name, ''), 'username', coalesce(p.username, '')
  ) order by l.updated_at desc), '[]'::json)
  from live_rounds l left join profiles p on p.user_id = l.host
  where auth.uid() = any(l.members)
    and (l.status = 'live' and l.created_at > now() - interval '24 hours'
         or l.status = 'done' and l.updated_at > now() - interval '12 hours');
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'live_start(jsonb, uuid[])', 'live_update(uuid, jsonb)', 'live_finish(uuid, jsonb)', 'live_mine()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
