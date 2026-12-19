-- Golf Pocket Trainer · Live-Scoring (v4.240.0, offen für alle Golffreunde und Birdie-Kudos ab v4.243.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Voraussetzung: account.sql und friends.sql sind schon ausgeführt. Das Skript kann gefahrlos noch einmal laufen.
--
-- Aufbau:
-- - Einer zählt den ganzen Flight (host). Seine laufende Runde liegt kompakt in live_rounds.round
--   (Platz, Pars, Vorgaben, Schläge aller Spieler je Loch, Spielformen) – im selben Format wie eine
--   gemeinsame Runde in friends.sql. Keine Putts, kein GPS.
-- - members: verbundene Golffreunde im Flight (nur bestätigte Freunde). Nur sie sehen die Runde live.
-- - open (v4.243.0): Der Host kann beim Start „Alle Golffreunde dürfen zuschauen“ wählen. Dann sehen alle seine
--   bestätigten Freunde die Runde live, auch wenn sie nicht mitspielen.
-- - live_cheers (v4.243.0): 👏 von Zuschauern für ein Loch (Birdie oder besser) – nur der Host sieht, wer.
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

-- v4.243.0: offen für alle Golffreunde
alter table public.live_rounds add column if not exists open boolean not null default false;

create table if not exists public.live_cheers (
  round_id uuid not null references public.live_rounds(id) on delete cascade,
  from_uid uuid not null references auth.users(id) on delete cascade,
  hole int not null check (hole between 0 and 17),
  created_at timestamptz not null default now(),
  primary key (round_id, from_uid, hole)
);

alter table public.live_rounds enable row level security;
alter table public.live_cheers enable row level security;
revoke all on public.live_rounds from anon, authenticated;
revoke all on public.live_cheers from anon, authenticated;

-- Darf ich diese Live-Runde sehen? Mitspieler im Flight oder – bei offenen Runden – bestätigter Freund des Hosts
create or replace function public.live_can_view(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from live_rounds l where l.id = p_id and l.host <> auth.uid()
      and (auth.uid() = any(l.members) or (l.open and public.friend_rel(l.host) = 'accepted'))
  );
$$;

-- Live-Runde starten. p_members = verbundene Golffreunde im Flight, p_open = alle Golffreunde dürfen zuschauen.
-- Gibt die ID zurück. (v4.243.0: dritter Parameter; die alte Fassung mit zwei Parametern fällt weg.)
drop function if exists public.live_start(jsonb, uuid[]);
create or replace function public.live_start(p_round jsonb, p_members uuid[], p_open boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_uid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_round is null or jsonb_typeof(p_round) <> 'object' then raise exception 'bad data'; end if;
  if octet_length(p_round::text) > 64 * 1024 then raise exception 'too large'; end if;
  if p_members is null then p_members := '{}'; end if;
  if cardinality(p_members) > 3 or (cardinality(p_members) < 1 and not coalesce(p_open, false)) then raise exception 'bad members'; end if;
  foreach v_uid in array p_members loop
    if public.friend_rel(v_uid) is distinct from 'accepted' then raise exception 'not friends'; end if;
  end loop;
  -- Aufräumen: alte Runden aller, frühere laufende Runden dieses Hosts beenden
  delete from live_rounds where created_at < now() - interval '3 days';
  update live_rounds set status = 'done', updated_at = now() where host = auth.uid() and status = 'live';
  insert into live_rounds (host, members, round, open) values (auth.uid(), p_members, p_round, coalesce(p_open, false))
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

-- Live-Runden, die ich sehen darf: laufende und vor höchstens 12 Stunden beendete.
-- member = ich spiele mit; cheered = Löcher, für die ich schon 👏 gegeben habe.
create or replace function public.live_mine()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'id', l.id, 'host', l.host, 'round', l.round, 'status', l.status, 'at', l.updated_at,
    'member', auth.uid() = any(l.members), 'open', l.open,
    'cheered', (select coalesce(json_agg(c.hole), '[]'::json) from live_cheers c where c.round_id = l.id and c.from_uid = auth.uid()),
    'from', coalesce(p.display_name, ''), 'username', coalesce(p.username, '')
  ) order by l.updated_at desc), '[]'::json)
  from live_rounds l left join profiles p on p.user_id = l.host
  where l.host <> auth.uid()
    and (auth.uid() = any(l.members) or (l.open and public.friend_rel(l.host) = 'accepted'))
    and (l.status = 'live' and l.created_at > now() - interval '24 hours'
         or l.status = 'done' and l.updated_at > now() - interval '12 hours');
$$;

-- 👏 für ein Loch geben (p_on = true) oder zurücknehmen – nur wer die Runde sehen darf
create or replace function public.live_cheer(p_id uuid, p_hole int, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.live_can_view(p_id) then raise exception 'not found'; end if;
  if p_hole is null or p_hole < 0 or p_hole > 17 then raise exception 'bad hole'; end if;
  if coalesce(p_on, false) then
    insert into live_cheers (round_id, from_uid, hole) values (p_id, auth.uid(), p_hole) on conflict do nothing;
  else
    delete from live_cheers where round_id = p_id and from_uid = auth.uid() and hole = p_hole;
  end if;
end $$;

-- 👏 für meine eigene Live-Runde (nur der Host)
create or replace function public.live_cheers(p_id uuid)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'from_uid', c.from_uid, 'hole', c.hole, 'at', c.created_at,
    'from', coalesce(p.display_name, ''), 'username', coalesce(p.username, '')
  ) order by c.created_at), '[]'::json)
  from live_cheers c join live_rounds l on l.id = c.round_id left join profiles p on p.user_id = c.from_uid
  where c.round_id = p_id and l.host = auth.uid();
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'live_start(jsonb, uuid[], boolean)', 'live_update(uuid, jsonb)', 'live_finish(uuid, jsonb)', 'live_mine()',
    'live_can_view(uuid)', 'live_cheer(uuid, int, boolean)', 'live_cheers(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
