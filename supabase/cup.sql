-- Golf Pocket Trainer · Gemeinsamer Saison-Cup (v4.165.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Das Skript kann gefahrlos noch einmal ausgeführt werden (z. B. nach einem Update).
--
-- Aufbau: Es gibt keine Konten. Wer den Cup-Code kennt, sieht den Cup und kann Spiele eintragen.
-- Die Tabellen sind per Row Level Security komplett gesperrt; die App kommt nur über die Funktionen
-- unten an die Daten (jede verlangt den Cup-Code). Gespeichert werden je Spiel nur Datum, Platzname,
-- Spielernamen und wer gewonnen hat – keine Schläge, kein Handicap, kein Standort.
-- Jedes Handy hat eine zufällige Geräte-ID; ändern und löschen kann man nur die eigenen Einträge.

create extension if not exists pgcrypto;

create table if not exists public.cups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  season int not null,
  created_at timestamptz not null default now()
);

create table if not exists public.cup_rounds (
  id uuid primary key default gen_random_uuid(),
  cup_id uuid not null references public.cups(id) on delete cascade,
  round_key text not null,
  payload jsonb not null,
  device text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cup_id, round_key)
);

alter table public.cups enable row level security;
alter table public.cup_rounds enable row level security;
revoke all on public.cups from anon, authenticated;
revoke all on public.cup_rounds from anon, authenticated;

-- Cup anlegen: liefert Code, Name und Saison
create or replace function public.cup_create(p_name text, p_season int)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_alpha constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_name text := left(btrim(coalesce(p_name, '')), 40);
  v_code text;
  v_bytes bytea;
begin
  if v_name = '' then raise exception 'name required'; end if;
  if p_season is null or p_season < 2000 or p_season > 2100 then raise exception 'bad season'; end if;
  loop
    v_bytes := gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alpha, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from cups where code = v_code);
  end loop;
  insert into cups (code, name, season) values (v_code, v_name, p_season);
  return json_build_object('code', v_code, 'name', v_name, 'season', p_season);
end $$;

-- Cup über den Code finden (null, wenn es ihn nicht gibt)
create or replace function public.cup_info(p_code text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('code', code, 'name', name, 'season', season)
  from cups where code = upper(btrim(p_code));
$$;

-- Alle Spiele des Cups; mine = von diesem Gerät eingetragen
create or replace function public.cup_rounds(p_code text, p_device text)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'key', r.round_key, 'payload', r.payload, 'mine', r.device = p_device, 'at', r.updated_at
  ) order by r.created_at), '[]'::json)
  from cup_rounds r join cups c on c.id = r.cup_id
  where c.code = upper(btrim(p_code));
$$;

-- Spiel eintragen. Hat schon jemand dieselbe Runde eingetragen (gleiches Datum, Platz, Spieler),
-- bleibt dessen Eintrag stehen ('exists'); eigene Einträge werden aktualisiert ('updated').
create or replace function public.cup_submit(p_code text, p_device text, p_key text, p_payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_cup uuid;
  v_dev text;
begin
  select id into v_cup from cups where code = upper(btrim(p_code));
  if v_cup is null then raise exception 'cup not found'; end if;
  if coalesce(length(p_device), 0) not between 16 and 64 then raise exception 'bad device'; end if;
  if coalesce(length(p_key), 0) not between 1 and 300 then raise exception 'bad key'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or length(p_payload::text) > 16000 then
    raise exception 'bad payload';
  end if;
  select device into v_dev from cup_rounds where cup_id = v_cup and round_key = p_key;
  if v_dev is null then
    if (select count(*) from cup_rounds where cup_id = v_cup) >= 3000 then raise exception 'cup full'; end if;
    insert into cup_rounds (cup_id, round_key, payload, device) values (v_cup, p_key, p_payload, p_device);
    return 'inserted';
  elsif v_dev = p_device then
    update cup_rounds set payload = p_payload, updated_at = now() where cup_id = v_cup and round_key = p_key;
    return 'updated';
  end if;
  return 'exists';
end $$;

-- Eigenen Eintrag löschen
create or replace function public.cup_delete(p_code text, p_device text, p_key text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_n int;
begin
  delete from cup_rounds r using cups c
  where c.id = r.cup_id and c.code = upper(btrim(p_code)) and r.round_key = p_key and r.device = p_device;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

revoke all on function public.cup_create(text, int) from public;
revoke all on function public.cup_info(text) from public;
revoke all on function public.cup_rounds(text, text) from public;
revoke all on function public.cup_submit(text, text, text, jsonb) from public;
revoke all on function public.cup_delete(text, text, text) from public;
grant execute on function public.cup_create(text, int) to anon, authenticated;
grant execute on function public.cup_info(text) to anon, authenticated;
grant execute on function public.cup_rounds(text, text) to anon, authenticated;
grant execute on function public.cup_submit(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.cup_delete(text, text, text) to anon, authenticated;
