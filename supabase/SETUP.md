# Gemeinsamer Saison-Cup einrichten (Supabase)

Einmalig, dauert etwa 10 Minuten. Der kostenlose Supabase-Tarif reicht für einen Freundeskreis bei Weitem.

1. Auf **supabase.com** ein Konto anlegen und ein **neues Projekt** erstellen
   (Region z. B. *Central EU (Frankfurt)*, das Datenbank-Passwort gut aufheben – die App braucht es nicht).
2. Im Projekt links **SQL Editor** → **New query** öffnen, den ganzen Inhalt von `supabase/cup.sql`
   einfügen und **Run** drücken. Es sollte „Success“ erscheinen.
3. Unter **Project Settings → API** (bzw. **Data API / API Keys**) zwei Werte kopieren:
   - **Project URL**, z. B. `https://abcd1234.supabase.co`
   - den **anon**- bzw. **publishable**-Schlüssel (beginnt mit `eyJ…` oder `sb_publishable_…`)
4. Beide in `data/cup-config.js` eintragen (`url` und `key`) und die App veröffentlichen.
   Danach erscheint unter **Spielen → Saison-Cup** die Karte „Gemeinsamer Cup“.

**Niemals** den `service_role`- bzw. `secret`-Schlüssel eintragen oder weitergeben – der hat Vollzugriff.
Der anon-Schlüssel ist dagegen absichtlich öffentlich: Die Tabellen sind gesperrt, erreichbar sind nur
die Cup-Funktionen, und jede verlangt den Cup-Code.

## So funktioniert es

- Einer gründet den Cup und schickt den 8-stelligen Code über „Freunde einladen“ in die Gruppe.
- Jeder tritt mit dem Code bei und tippt auf seinen **Namen im Cup** (die App zeigt alle Namen, die im
  Cup schon vorkommen) oder gibt ihn neu ein – denselben, mit dem ihn die anderen
  als Mitspieler eintragen (z. B. alle „Max“, nicht einmal „Max“ und einmal „Maxi“).
- Beendete Runden mit Mitspielern werden automatisch eingetragen.
- Spiele, die nicht mit der App gezählt wurden, trägt man über „Ergebnis nachtragen“ ein (nur Sieger bzw.
  Team-Ergebnis). Auch hier zählt dieselbe Runde nur einmal.
- Heißt ein Mitspieler auf einem Handy anders als im Cup (z. B. „Maxi“ statt „Max“), zeigt die App
  „Namen zuordnen“: einmal antippen, wer gemeint ist – dann zählt er als ein Spieler und gemeinsame
  Runden werden nicht doppelt gewertet.
- Zählen mehrere dieselbe Runde mit, wird sie **nur einmal** gewertet: Datum + Spielergruppe ergeben
  einen Schlüssel, die Datenbank nimmt pro Schlüssel nur einen Eintrag an. Löscht der Erste seinen
  Eintrag, springt beim nächsten Abgleich die Runde eines Mitspielers ein.
- Online gespeichert werden nur Datum, Platzname, Spielernamen und Platzierungen.

## Hinweis

Ein kostenloses Supabase-Projekt wird nach etwa einer Woche ohne Zugriffe pausiert und lässt sich im
Dashboard mit einem Klick wieder starten. Während der Saison passiert das durch die Abgleiche nicht.
