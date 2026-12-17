-- Golf Pocket Trainer · Feedback aus der App (v4.204.0)
--
-- Einmal im Supabase-Projekt ausführen: Dashboard → SQL Editor → New query → diesen Text einfügen → Run.
-- Das Skript kann gefahrlos noch einmal ausgeführt werden.
--
-- Aufbau: Jeder (auch ohne Konto) kann über die Funktion feedback_send eine Meldung schicken.
-- Lesen kann niemand über die App – die Tabelle ist per Row Level Security gesperrt.
-- Du siehst die Meldungen im Dashboard unter Table Editor → feedback (das Dashboard darf alles lesen).
-- Gespeichert werden: Art (Fehler, Idee, Lob), Text, freiwilliger Kontakt, App-Version, Gerät/Browser,
-- die Seite, von der aus geschrieben wurde, und eine zufällige Geräte-ID (nur für die Spam-Grenze).

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('bug', 'idea', 'praise')),
  message text not null check (char_length(message) between 3 and 2000),
  contact text not null default '' check (char_length(contact) <= 120),
  app_version text not null default '' check (char_length(app_version) <= 20),
  device_info text not null default '' check (char_length(device_info) <= 200),
  page text not null default '' check (char_length(page) <= 40),
  device text not null check (char_length(device) between 8 and 64),
  done boolean not null default false
);

create index if not exists feedback_device_time on public.feedback (device, created_at);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

-- Meldung senden. Doppelt gesendete Meldungen (gleiche client_id, z. B. nach einem Verbindungsabbruch)
-- werden nur einmal gespeichert. Höchstens 5 Meldungen je Gerät und Stunde.
create or replace function public.feedback_send(
  p_client_id uuid, p_kind text, p_message text, p_contact text,
  p_app_version text, p_device_info text, p_page text, p_device text
)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_msg text := btrim(coalesce(p_message, ''));
  v_device text := left(btrim(coalesce(p_device, '')), 64);
begin
  if p_client_id is null then raise exception 'client id required'; end if;
  if exists (select 1 from feedback where client_id = p_client_id) then
    return json_build_object('ok', true, 'duplicate', true);
  end if;
  if p_kind not in ('bug', 'idea', 'praise') then raise exception 'bad kind'; end if;
  if char_length(v_msg) < 3 then raise exception 'message too short'; end if;
  if char_length(v_device) < 8 then raise exception 'device required'; end if;
  if (select count(*) from feedback where device = v_device and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many messages';
  end if;
  insert into feedback (client_id, kind, message, contact, app_version, device_info, page, device)
  values (
    p_client_id, p_kind, left(v_msg, 2000),
    left(btrim(coalesce(p_contact, '')), 120),
    left(btrim(coalesce(p_app_version, '')), 20),
    left(btrim(coalesce(p_device_info, '')), 200),
    left(btrim(coalesce(p_page, '')), 40),
    v_device
  );
  return json_build_object('ok', true);
end $$;

revoke all on function public.feedback_send(uuid, text, text, text, text, text, text, text) from public;
grant execute on function public.feedback_send(uuid, text, text, text, text, text, text, text) to anon, authenticated;
