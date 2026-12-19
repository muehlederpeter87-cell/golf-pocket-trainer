-- Golf Pocket Trainer · Kudos für Runden von Golffreunden (v4.242.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Voraussetzung: account.sql und friends.sql sind schon ausgeführt. Das Skript kann gefahrlos noch einmal laufen.
--
-- Aufbau:
-- - kudos: Wer (from_uid) feiert welche Runde (target = ID der Runde beim Freund) von wem (to_uid).
--   Nur zwischen bestätigten Freunden. Je Runde und Freund höchstens ein Kudos, zurücknehmen geht.
-- - Gespeichert wird nur, wer wem für welche Runde Kudos gegeben hat und wann – sonst nichts.
--   Nach 180 Tagen wird ein Kudos gelöscht.
-- Die Tabelle ist per Row Level Security gesperrt; die App kommt nur über die Funktionen unten an die Daten.

create table if not exists public.kudos (
  from_uid uuid not null references auth.users(id) on delete cascade,
  to_uid uuid not null references auth.users(id) on delete cascade,
  target text not null check (target ~ '^r[a-z0-9]{1,24}$'),
  created_at timestamptz not null default now(),
  primary key (from_uid, to_uid, target)
);

create index if not exists kudos_to_idx on public.kudos (to_uid, created_at desc);

alter table public.kudos enable row level security;
revoke all on public.kudos from anon, authenticated;

-- Kudos geben (p_on = true) oder zurücknehmen (false)
create or replace function public.kudos_set(p_uid uuid, p_target text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.friend_rel(p_uid) is distinct from 'accepted' then raise exception 'not friends'; end if;
  if p_target is null or p_target !~ '^r[a-z0-9]{1,24}$' then raise exception 'bad target'; end if;
  delete from kudos where created_at < now() - interval '180 days';
  if coalesce(p_on, false) then
    insert into kudos (from_uid, to_uid, target) values (auth.uid(), p_uid, p_target) on conflict do nothing;
  else
    delete from kudos where from_uid = auth.uid() and to_uid = p_uid and target = p_target;
  end if;
end $$;

-- Kudos, die ich bekommen habe (letzte 180 Tage, nur von Leuten, mit denen ich noch befreundet bin)
create or replace function public.kudos_mine()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'from_uid', k.from_uid, 'target', k.target, 'at', k.created_at,
    'from', coalesce(p.display_name, ''), 'username', coalesce(p.username, '')
  ) order by k.created_at desc), '[]'::json)
  from (select * from kudos where to_uid = auth.uid() and created_at > now() - interval '180 days'
        order by created_at desc limit 500) k
  left join profiles p on p.user_id = k.from_uid
  where public.friend_rel(k.from_uid) = 'accepted';
$$;

-- Kudos, die ich gegeben habe (damit der Knopf weiß, ob er schon gedrückt ist)
create or replace function public.kudos_given()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('to_uid', to_uid, 'target', target)), '[]'::json)
  from (select to_uid, target from kudos where from_uid = auth.uid() and created_at > now() - interval '180 days'
        order by created_at desc limit 1000) k;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['kudos_set(uuid, text, boolean)', 'kudos_mine()', 'kudos_given()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
