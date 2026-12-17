-- Golf Pocket Trainer · Konto & Geräte-Abgleich (v4.176.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Das Skript kann gefahrlos noch einmal ausgeführt werden (z. B. nach einem Update).
-- Es ergänzt das Projekt des gemeinsamen Cups (cup.sql); beide laufen nebeneinander.
--
-- Aufbau: Jeder meldet sich mit E-Mail und Passwort an (Supabase Auth). Pro Konto gibt es genau eine Zeile
-- mit dem kompletten Datenstand der App (dasselbe wie in der Backup-Datei). Die Tabelle ist per
-- Row Level Security gesperrt; die App kommt nur über die Funktionen unten an die Daten, und jede
-- arbeitet ausschließlich mit der Zeile des angemeldeten Kontos (auth.uid()).
-- Der vorige Stand bleibt beim Speichern in prev/prev_at erhalten – als Sicherheitsnetz, falls ein
-- Gerät aus Versehen einen älteren Stand hochlädt (wiederherstellbar im Dashboard über den Table Editor).

create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  device text not null default '',
  updated_at timestamptz not null default now(),
  prev jsonb,
  prev_at timestamptz
);

alter table public.user_state enable row level security;
revoke all on public.user_state from anon, authenticated;

-- Nur Zeitpunkt und Gerät des Cloud-Stands (null, wenn es noch keinen gibt) – für den schnellen Vergleich
create or replace function public.state_info()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('at', updated_at, 'device', device)
  from user_state where user_id = auth.uid();
$$;

-- Der ganze Cloud-Stand (null, wenn es noch keinen gibt)
create or replace function public.state_get()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('at', updated_at, 'device', device, 'data', data)
  from user_state where user_id = auth.uid();
$$;

-- Stand speichern. p_base = Zeitpunkt des Cloud-Stands, auf dem das Gerät aufbaut.
-- Hat inzwischen ein anderes Gerät gespeichert, wird nichts überschrieben ('conflict': true),
-- außer p_force ist gesetzt (der Nutzer hat ausdrücklich „diesen Stand behalten“ gewählt).
create or replace function public.state_save(p_data jsonb, p_base timestamptz, p_device text, p_force boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_cur timestamptz;
  v_now timestamptz := clock_timestamp();
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'bad data'; end if;
  if octet_length(p_data::text) > 5 * 1024 * 1024 then raise exception 'too large'; end if;
  select updated_at into v_cur from user_state where user_id = v_uid for update;
  if found and not coalesce(p_force, false) and (p_base is null or v_cur <> p_base) then
    return json_build_object('conflict', true, 'at', v_cur);
  end if;
  insert into user_state (user_id, data, device, updated_at)
  values (v_uid, p_data, left(coalesce(p_device, ''), 40), v_now)
  on conflict (user_id) do update
    set prev = user_state.data, prev_at = user_state.updated_at,
        data = excluded.data, device = excluded.device, updated_at = excluded.updated_at;
  return json_build_object('conflict', false, 'at', v_now);
end $$;

-- Eigenes Konto samt Cloud-Stand löschen (die Daten auf den Geräten bleiben)
create or replace function public.account_delete()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.state_info() from public, anon;
revoke execute on function public.state_get() from public, anon;
revoke execute on function public.state_save(jsonb, timestamptz, text, boolean) from public, anon;
revoke execute on function public.account_delete() from public, anon;
grant execute on function public.state_info() to authenticated;
grant execute on function public.state_get() to authenticated;
grant execute on function public.state_save(jsonb, timestamptz, text, boolean) to authenticated;
grant execute on function public.account_delete() to authenticated;
