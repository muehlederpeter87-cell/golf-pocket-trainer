-- Golf Pocket Trainer · Runden-Eingang fürs Konto (v4.215.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Voraussetzung: account.sql ist ausgeführt. Das Skript kann gefahrlos noch einmal ausgeführt werden.
--
-- Wozu: Das Garmin-Skript (tools/garmin/garmin_export.py … --hochladen) legt Runden hier ab, statt eine Datei
-- zu erzeugen. Die App holt sie beim nächsten Abgleich, übernimmt sie mit demselben Import wie bei einer
-- Runden-Datei (keine doppelten Runden, eigene Einträge bleiben) und löscht sie danach aus dem Eingang.
-- So schreibt das Skript nie direkt in den gespeicherten App-Stand und kommt keinem Gerät in die Quere.
--
-- Jeder sieht und löscht nur den Eingang seines eigenen Kontos (auth.uid()). Die Tabelle ist per
-- Row Level Security gesperrt, erreichbar sind nur die Funktionen unten.

create table if not exists public.import_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null,
  source text not null default '',
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_key)
);

alter table public.import_inbox enable row level security;
revoke all on public.import_inbox from anon, authenticated;

-- Runden ablegen. p_items = [{ "key": "garmin-123", "payload": { "app": "golf-pocket-trainer", "rounds": [...] } }, ...]
-- Gleicher Schlüssel ersetzt den alten Eintrag (z. B. wenn Garmin eine Scorecard nachträglich geändert hat).
create or replace function public.import_add(p_source text, p_items jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_key text;
  v_count int;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'bad data'; end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'too many'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_key := v_item->>'key';
    if v_key is null or length(v_key) < 1 or length(v_key) > 80 then raise exception 'bad key'; end if;
    if jsonb_typeof(v_item->'payload') is distinct from 'object' then raise exception 'bad data'; end if;
    if octet_length((v_item->'payload')::text) > 200 * 1024 then raise exception 'too large'; end if;
    insert into import_inbox (user_id, item_key, source, payload)
    values (v_uid, v_key, left(coalesce(p_source, ''), 20), v_item->'payload')
    on conflict (user_id, item_key) do update
      set payload = excluded.payload, source = excluded.source, created_at = now();
  end loop;
  select count(*) into v_count from import_inbox where user_id = v_uid;
  if v_count > 1000 then raise exception 'inbox full'; end if;
  return json_build_object('count', v_count);
end $$;

-- Was im eigenen Eingang wartet (älteste zuerst, höchstens 300 auf einmal)
create or replace function public.import_inbox()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'key', item_key, 'source', source, 'payload', payload, 'at', created_at)
    order by created_at), '[]'::json)
  from (select * from import_inbox where user_id = auth.uid() order by created_at limit 300) t;
$$;

-- Übernommene Einträge löschen
create or replace function public.import_done(p_ids uuid[])
returns void language sql security definer set search_path = public as $$
  delete from import_inbox where user_id = auth.uid() and id = any(p_ids);
$$;

revoke execute on function public.import_add(text, jsonb) from public, anon;
revoke execute on function public.import_inbox() from public, anon;
revoke execute on function public.import_done(uuid[]) from public, anon;
grant execute on function public.import_add(text, jsonb) to authenticated;
grant execute on function public.import_inbox() to authenticated;
grant execute on function public.import_done(uuid[]) to authenticated;
