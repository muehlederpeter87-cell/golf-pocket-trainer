-- Golf Pocket Trainer · Freunde mit Konto (v4.177.0, Runden teilen ab v4.178.0, Golf-Form teilen ab v4.198.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Voraussetzung: account.sql ist schon ausgeführt. Das Skript kann gefahrlos noch einmal ausgeführt werden.
--
-- Aufbau:
-- - profiles: Wer einen Spielernamen wählt, bekommt ein Profil (Spielername, Anzeigename, Avatar, Farbe, Handicap).
--   Ohne Spielername ist man nicht auffindbar.
-- - Suche nur nach dem Spielernamen (ganz oder Anfang, mindestens 2 Zeichen, höchstens 10 Treffer).
--   Es gibt keine Liste aller Nutzer, E-Mail-Adressen sieht niemand.
-- - Das Handicap sehen nur bestätigte Freunde, in der Suche erscheinen nur Spielername, Name und Avatar.
-- - friendships: Anfrage → der andere nimmt an oder lehnt ab. Jeder kann eine Freundschaft wieder lösen.
-- - cup_invites: Einladung in einen Cup an einen bestätigten Freund (nur Code und Name des Cups).
-- - Runden sehen (v4.178.0): Wer „Runden mit Freunden teilen“ einschaltet, legt eine kompakte Liste seiner Runden
--   ins Profil (Datum, Platz, Schläge je Loch, Ergebnis). Ein Freund sieht sie nur, wenn beide teilen.
-- - Golf-Form & Statistik (v4.198.0): Wer „Golf-Form & Statistik mit Freunden teilen“ einschaltet, legt eine kleine
--   Zusammenfassung ins Profil (Golf-Form, Hauptwerte der letzten Runden je 18 Loch). Ein Freund sieht sie nur,
--   wenn beide teilen.
-- - shared_rounds (v4.178.0): Gemeinsam gespielte Runde an einen bestätigten Freund, der sie übernehmen kann.
-- Alle Tabellen sind per Row Level Security gesperrt; die App kommt nur über die Funktionen unten an die Daten.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9_.]{2,19}$'),
  display_name text not null default '',
  avatar text not null default '',
  col int not null default 0,
  hcp numeric(4,1),
  updated_at timestamptz not null default now()
);

-- v4.178.0: Runden mit Freunden teilen
alter table public.profiles add column if not exists share_rounds boolean not null default false;
alter table public.profiles add column if not exists rounds jsonb;

-- v4.198.0: Golf-Form & Statistik mit Freunden teilen
alter table public.profiles add column if not exists share_stats boolean not null default false;
alter table public.profiles add column if not exists stats jsonb;

create table if not exists public.shared_rounds (
  id uuid primary key default gen_random_uuid(),
  from_uid uuid not null references auth.users(id) on delete cascade,
  to_uid uuid not null references auth.users(id) on delete cascade,
  round_key text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (from_uid, to_uid, round_key)
);
alter table public.shared_rounds enable row level security;
revoke all on public.shared_rounds from anon, authenticated;

create table if not exists public.friendships (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending', 'accepted')),
  requested_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);

create table if not exists public.cup_invites (
  id uuid primary key default gen_random_uuid(),
  from_uid uuid not null references auth.users(id) on delete cascade,
  to_uid uuid not null references auth.users(id) on delete cascade,
  code text not null,
  cup_name text not null,
  created_at timestamptz not null default now(),
  unique (to_uid, code)
);

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.cup_invites enable row level security;
revoke all on public.profiles from anon, authenticated;
revoke all on public.friendships from anon, authenticated;
revoke all on public.cup_invites from anon, authenticated;

-- Eigenes Profil (null, solange kein Spielername gewählt ist)
create or replace function public.profile_get_mine()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('username', username, 'name', display_name, 'avatar', avatar, 'col', col, 'hcp', hcp,
                           'share_rounds', share_rounds, 'share_stats', share_stats)
  from profiles where user_id = auth.uid();
$$;

-- Profil anlegen oder ändern. Fehler 'username taken' bzw. 'bad username'.
create or replace function public.profile_save(p_username text, p_name text, p_avatar text, p_col int, p_hcp numeric)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_un text := lower(btrim(coalesce(p_username, '')));
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if v_un !~ '^[a-z0-9][a-z0-9_.]{2,19}$' then raise exception 'bad username'; end if;
  if exists (select 1 from profiles where username = v_un and user_id <> v_uid) then raise exception 'username taken'; end if;
  insert into profiles (user_id, username, display_name, avatar, col, hcp, updated_at)
  values (v_uid, v_un, left(btrim(coalesce(p_name, '')), 24), left(coalesce(p_avatar, ''), 30),
          greatest(0, least(coalesce(p_col, 0), 20)),
          case when p_hcp between -10 and 54 then round(p_hcp, 1) end, now())
  on conflict (user_id) do update
    set username = excluded.username, display_name = excluded.display_name, avatar = excluded.avatar,
        col = excluded.col, hcp = excluded.hcp, updated_at = now();
  return public.profile_get_mine();
exception when unique_violation then
  raise exception 'username taken';
end $$;

-- Profil löschen (man ist danach nicht mehr auffindbar; Freundschaften enden)
create or replace function public.profile_delete()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from friendships where a = auth.uid() or b = auth.uid();
  delete from cup_invites where from_uid = auth.uid() or to_uid = auth.uid();
  delete from shared_rounds where from_uid = auth.uid() or to_uid = auth.uid();
  delete from profiles where user_id = auth.uid();
end $$;

-- Beziehung zwischen mir und einem anderen: 'accepted' | 'outgoing' | 'incoming' | null
create or replace function public.friend_rel(p_other uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when f.status = 'accepted' then 'accepted'
              when f.requested_by = auth.uid() then 'outgoing' else 'incoming' end
  from friendships f
  where f.a = least(auth.uid(), p_other) and f.b = greatest(auth.uid(), p_other);
$$;

-- Suche nach Spielernamen (Anfang), ohne mich selbst; Handicap nur bei Freunden
create or replace function public.profile_search(p_q text)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_q text := lower(btrim(coalesce(p_q, '')));
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  v_q := regexp_replace(v_q, '^@', '');
  if length(v_q) < 2 or v_q !~ '^[a-z0-9_.]+$' then return '[]'::json; end if;
  return coalesce((
    select json_agg(x order by x.exact desc, x.username)
    from (
      select p.user_id as uid, p.username, p.display_name as name, p.avatar, p.col,
             public.friend_rel(p.user_id) as rel,
             case when public.friend_rel(p.user_id) = 'accepted' then p.hcp end as hcp,
             p.username = v_q as exact
      from profiles p
      where p.user_id <> auth.uid() and p.username like replace(v_q, '_', '\_') || '%'
      order by p.username = v_q desc, p.username
      limit 10
    ) x
  ), '[]'::json);
end $$;

-- Freundschaftsanfrage. Hat der andere mich schon angefragt, gilt das als Annehmen.
-- → 'outgoing' | 'accepted'
create or replace function public.friend_request(p_uid uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_rel text;
begin
  if v_me is null then raise exception 'not signed in'; end if;
  if p_uid is null or p_uid = v_me then raise exception 'bad user'; end if;
  if not exists (select 1 from profiles where user_id = v_me) then raise exception 'no profile'; end if;
  if not exists (select 1 from profiles where user_id = p_uid) then raise exception 'bad user'; end if;
  v_rel := public.friend_rel(p_uid);
  if v_rel = 'incoming' then
    update friendships set status = 'accepted' where a = least(v_me, p_uid) and b = greatest(v_me, p_uid);
    return 'accepted';
  end if;
  if v_rel is not null then return v_rel; end if;
  if (select count(*) from friendships where (a = v_me or b = v_me)) >= 100 then raise exception 'too many'; end if;
  insert into friendships (a, b, status, requested_by) values (least(v_me, p_uid), greatest(v_me, p_uid), 'pending', v_me);
  return 'outgoing';
end $$;

-- Anfrage annehmen (true) oder ablehnen (false)
create or replace function public.friend_respond(p_uid uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
begin
  if public.friend_rel(p_uid) is distinct from 'incoming' then return public.friend_rel(p_uid); end if;
  if p_accept then
    update friendships set status = 'accepted' where a = least(v_me, p_uid) and b = greatest(v_me, p_uid);
    return 'accepted';
  end if;
  delete from friendships where a = least(v_me, p_uid) and b = greatest(v_me, p_uid);
  return null;
end $$;

-- Freundschaft lösen bzw. eigene Anfrage zurückziehen
create or replace function public.friend_remove(p_uid uuid)
returns void language sql security definer set search_path = public as $$
  delete from friendships where a = least(auth.uid(), p_uid) and b = greatest(auth.uid(), p_uid);
  delete from cup_invites where (from_uid = auth.uid() and to_uid = p_uid) or (from_uid = p_uid and to_uid = auth.uid());
  delete from shared_rounds where (from_uid = auth.uid() and to_uid = p_uid) or (from_uid = p_uid and to_uid = auth.uid());
$$;

-- Alle Freunde und offenen Anfragen mit Profil; Handicap nur bei bestätigten Freunden
create or replace function public.friends_list()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'uid', p.user_id, 'username', p.username, 'name', p.display_name, 'avatar', p.avatar, 'col', p.col,
    'hcp', case when f.status = 'accepted' then p.hcp end,
    'shares', case when f.status = 'accepted' then p.share_rounds else false end,
    -- v4.198.0: Golf-Form & Statistik – sichtbar nur bei bestätigter Freundschaft, wenn beide teilen
    'stats_on', case when f.status = 'accepted' then p.share_stats else false end,
    'stats', case when f.status = 'accepted' and p.share_stats
                   and coalesce((select m.share_stats from profiles m where m.user_id = auth.uid()), false)
              then p.stats end,
    'rel', case when f.status = 'accepted' then 'accepted' when f.requested_by = auth.uid() then 'outgoing' else 'incoming' end
  ) order by p.username), '[]'::json)
  from friendships f
  join profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end
  where f.a = auth.uid() or f.b = auth.uid();
$$;

-- In einen Cup einladen (nur bestätigte Freunde)
create or replace function public.cup_invite(p_uid uuid, p_code text, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if public.friend_rel(p_uid) is distinct from 'accepted' then raise exception 'not friends'; end if;
  if v_code !~ '^[A-Z0-9]{8}$' then raise exception 'bad code'; end if;
  insert into cup_invites (from_uid, to_uid, code, cup_name)
  values (auth.uid(), p_uid, v_code, left(btrim(coalesce(p_name, 'Cup')), 40))
  on conflict (to_uid, code) do update set from_uid = excluded.from_uid, cup_name = excluded.cup_name, created_at = now();
end $$;

-- Meine Cup-Einladungen
create or replace function public.cup_invites_mine()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'id', i.id, 'code', i.code, 'cup', i.cup_name, 'at', i.created_at,
    'from', coalesce(p.display_name, ''), 'username', coalesce(p.username, '')
  ) order by i.created_at desc), '[]'::json)
  from cup_invites i left join profiles p on p.user_id = i.from_uid
  where i.to_uid = auth.uid();
$$;

-- Einladung erledigt (beigetreten oder abgelehnt)
create or replace function public.cup_invite_done(p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from cup_invites where id = p_id and to_uid = auth.uid();
$$;

-- Runden teilen ein/aus. p_rounds = kompakte Liste (nur wenn an), höchstens 512 KB
create or replace function public.profile_share_rounds(p_on boolean, p_rounds jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where user_id = auth.uid()) then raise exception 'no profile'; end if;
  if p_on and (p_rounds is null or jsonb_typeof(p_rounds) <> 'array') then raise exception 'bad data'; end if;
  if p_on and octet_length(p_rounds::text) > 512 * 1024 then raise exception 'too large'; end if;
  update profiles set share_rounds = coalesce(p_on, false), rounds = case when p_on then p_rounds end
  where user_id = auth.uid();
end $$;

-- Golf-Form & Statistik teilen ein/aus (v4.198.0). p_stats = kleine Zusammenfassung (nur wenn an), höchstens 8 KB
create or replace function public.profile_share_stats(p_on boolean, p_stats jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where user_id = auth.uid()) then raise exception 'no profile'; end if;
  if p_on and (p_stats is null or jsonb_typeof(p_stats) <> 'object') then raise exception 'bad data'; end if;
  if p_on and octet_length(p_stats::text) > 8 * 1024 then raise exception 'too large'; end if;
  update profiles set share_stats = coalesce(p_on, false), stats = case when p_on then p_stats end
  where user_id = auth.uid();
end $$;

-- Runden eines Freundes: nur bei bestätigter Freundschaft und wenn beide teilen
create or replace function public.friend_rounds(p_uid uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_mine boolean;
  v_his boolean;
  v_rounds jsonb;
begin
  if public.friend_rel(p_uid) is distinct from 'accepted' then raise exception 'not friends'; end if;
  select share_rounds into v_mine from profiles where user_id = auth.uid();
  select share_rounds, rounds into v_his, v_rounds from profiles where user_id = p_uid;
  return json_build_object('mine', coalesce(v_mine, false), 'his', coalesce(v_his, false),
    'rounds', case when coalesce(v_mine, false) and coalesce(v_his, false) then coalesce(v_rounds, '[]'::jsonb) end);
end $$;

-- Gemeinsame Runde an einen Freund schicken (ersetzt eine frühere Fassung derselben Runde)
create or replace function public.round_send(p_uid uuid, p_key text, p_payload jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.friend_rel(p_uid) is distinct from 'accepted' then raise exception 'not friends'; end if;
  if p_key is null or length(p_key) > 80 then raise exception 'bad key'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then raise exception 'bad data'; end if;
  if octet_length(p_payload::text) > 200 * 1024 then raise exception 'too large'; end if;
  insert into shared_rounds (from_uid, to_uid, round_key, payload)
  values (auth.uid(), p_uid, p_key, p_payload)
  on conflict (from_uid, to_uid, round_key) do update set payload = excluded.payload, created_at = now();
end $$;

-- Runden, die Freunde mit mir gespielt und geschickt haben
create or replace function public.rounds_inbox()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'id', s.id, 'key', s.round_key, 'from_uid', s.from_uid, 'payload', s.payload, 'at', s.created_at,
    'from', coalesce(p.display_name, ''), 'username', coalesce(p.username, '')
  ) order by s.created_at desc), '[]'::json)
  from shared_rounds s left join profiles p on p.user_id = s.from_uid
  where s.to_uid = auth.uid();
$$;

-- Runde übernommen oder abgelehnt
create or replace function public.round_inbox_done(p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from shared_rounds where id = p_id and to_uid = auth.uid();
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'profile_get_mine()', 'profile_save(text, text, text, int, numeric)', 'profile_delete()', 'friend_rel(uuid)',
    'profile_search(text)', 'friend_request(uuid)', 'friend_respond(uuid, boolean)', 'friend_remove(uuid)',
    'friends_list()', 'cup_invite(uuid, text, text)', 'cup_invites_mine()', 'cup_invite_done(uuid)',
    'profile_share_rounds(boolean, jsonb)', 'friend_rounds(uuid)', 'round_send(uuid, text, jsonb)',
    'rounds_inbox()', 'round_inbox_done(uuid)', 'profile_share_stats(boolean, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
