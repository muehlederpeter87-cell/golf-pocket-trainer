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

---

# Konto & Geräte-Abgleich einrichten (ab v4.176.0)

Damit du (und deine Freunde) die App mit einem Konto auf mehreren Geräten nutzen könnt. Läuft im **selben**
Supabase-Projekt wie der Cup, kostet nichts extra und dauert etwa 5 Minuten. Voraussetzung: Der Cup ist wie oben
eingerichtet (URL und Schlüssel stehen in `data/cup-config.js`).

1. Im Projekt links **SQL Editor** → **New query**, den ganzen Inhalt von `supabase/account.sql` einfügen und
   **Run** drücken. Es sollte „Success“ erscheinen.
2. Links **Authentication** → **Sign In / Providers** (bzw. **Providers**) → **Email**:
   - **Enable Email provider**: an
   - **Confirm email**: **aus** – sonst müsste jedes neue Konto eine Bestätigungsmail bekommen, und der
     eingebaute Mail-Versand von Supabase schafft nur sehr wenige Mails (für Freunde reicht das nicht).
   - **Minimum password length**: 8 (die App verlangt ohnehin mindestens 8 Zeichen)
   - **Speichern**.
3. Fertig – die App braucht keine neuen Schlüssel. Nach dem Veröffentlichen erscheint unter
   **Menü ⋮ → Konto & Geräte** die Anmeldung.

## So funktioniert es

- Jeder legt in der App mit E-Mail und Passwort ein Konto an. Auf dem zweiten Gerät meldet man sich mit denselben
  Daten an.
- Gespeichert wird pro Konto genau ein Stand: dasselbe wie in der Backup-Datei (Runden, Trainings, Freunde, Bag,
  Profil, Pläne, Challenges, Coach, Cups, Hell/Dunkel, Farbe) – **keine Fotos oder Videos**.
- Änderungen gehen ein paar Sekunden später ins Konto. Beim Öffnen der App holt sie den neuesten Stand.
- Wurde auf zwei Geräten gleichzeitig etwas geändert, fragt die App, welcher Stand bleiben soll. Die Datenbank
  überschreibt nie einen Stand, den das Gerät nicht kannte.
- Jeder sieht nur seinen eigenen Stand: Die Tabelle ist gesperrt, die Funktionen arbeiten nur mit dem angemeldeten
  Konto. Den E-Mail-Adressen der anderen kommt niemand nahe.
- Der vorige Stand bleibt bei jedem Speichern in der Spalte `prev` erhalten (Table Editor → `user_state`) – falls
  jemand aus Versehen einen alten Stand hochlädt.

## Passwort vergessen

Es gibt keine Mail zum Zurücksetzen (siehe „Confirm email: aus“). Wer die App betreut, setzt ein neues Passwort im
**SQL Editor** (E-Mail und Passwort anpassen, dann **Run**):

```sql
update auth.users
set encrypted_password = extensions.crypt('NeuesPasswort123', extensions.gen_salt('bf'))
where email = 'freund@example.com';
```

Danach meldet sich die Person mit dem neuen Passwort an und ändert es in der App unter **Konto & Geräte →
Passwort ändern**. Alternativ unter **Authentication → Users** das Konto löschen: Die Daten auf den Geräten bleiben,
danach ein neues Konto anlegen – die App lädt den Stand vom Gerät hoch.

Wer später doch E-Mails will (Passwort vergessen, Bestätigung): unter **Authentication → Emails → SMTP Settings**
einen kostenlosen Mail-Dienst wie Brevo oder Resend eintragen.

---

# Freunde mit Konto einrichten (ab v4.177.0, Runden teilen ab v4.178.0)

Voraussetzung: Der Konto-Abgleich ist eingerichtet (`account.sql` ausgeführt, „Confirm email“ aus).

1. Im Projekt links **SQL Editor** → **New query**, den ganzen Inhalt von `supabase/friends.sql` einfügen und
   **Run** drücken. Es sollte „Success“ erscheinen.
   Hast du `friends.sql` schon für v4.177.0 ausgeführt: für v4.178.0 einfach **noch einmal** ausführen – das Skript
   ergänzt nur, was fehlt (Runden teilen), und lässt Profile und Freundschaften stehen.
2. Fertig. In der App erscheint unter **Menü ⋮ → Golffreunde** oben die Karte „Freunde mit Konto“.

## So funktioniert es

- Jeder wählt einmal einen **Spielernamen** (3–20 Zeichen: a–z, 0–9, Punkt, Unterstrich), z. B. `peter.golf`.
  Ohne Spielernamen ist man nicht auffindbar.
- Gesucht wird nur nach dem Spielernamen (ganz oder Anfang, ab 2 Zeichen, höchstens 10 Treffer). Eine Liste
  aller Nutzer gibt es nicht, E-Mail-Adressen sieht niemand.
- In der Suche sieht man Spielername, Name und Avatar. Das **Handicap** sehen nur bestätigte Freunde.
- Nimmt jemand eine Anfrage an, landet er bei den Golffreunden. Avatar und Handicap kommen dann automatisch aus
  seinem Profil, der Name bleibt so, wie er bei dir steht (daran hängen die Mitspieler deiner Runden).
- Wer einen verbundenen Golffreund löscht, beendet die Freundschaft für beide.
- Cup-Einladungen gehen nur an bestätigte Freunde und enthalten nur Code und Name des Cups.
- „Nicht mehr auffindbar sein“ löscht den Spielernamen samt allen Freundschaften und Einladungen.

## Runden mit Freunden (ab v4.178.0)

- **Gemeinsame Runde:** Spielst du mit einem verbundenen Golffreund (gleicher Name wie bei deinen Golffreunden),
  geht die beendete Runde der letzten 30 Tage an ihn. Gesendet werden Platz, Datum, Par, Vorgaben, die Schläge aller
  Spieler und die Spielformen – keine Putts, Fairways oder GPS-Daten. Er übernimmt sie unter Golffreunde; die App
  rechnet sie auf seine Sicht um. Ändert der Absender die Runde, kommt sie als „geändert“ noch einmal.
- **Runden sehen:** Mit „Runden mit Freunden teilen“ liegt eine kompakte Liste der letzten 50 Runden im Profil
  (Datum, Platz, Par und Schläge je Loch, Ergebnis). Ein Freund sieht sie nur, wenn ihr **beide** teilt.
  Ausschalten löscht die Liste wieder.

---

# Feedback aus der App empfangen (ab v4.204.0)

Voraussetzung: Das Supabase-Projekt ist in `data/cup-config.js` eingetragen (wie für Cup und Konten).

1. Im Projekt links **SQL Editor** → **New query**, den ganzen Inhalt von `supabase/feedback.sql` einfügen und
   **Run** drücken. Es sollte „Success“ erscheinen.
2. Fertig. In der App steht unter **Menü ⋮ → Einstellungen → Hilfe → Feedback senden** das Formular.

## Feedback lesen

- Im Dashboard links **Table Editor** → Tabelle **feedback**. Neueste Meldungen: nach `created_at` absteigend sortieren.
- Spalten: `kind` (bug = Fehler, idea = Idee, praise = Lob), `message`, `contact` (freiwillig), `app_version`,
  `device_info`, `page` (von wo aus geschrieben wurde).
- Erledigtes kannst du mit der Spalte `done` abhaken (Haken setzen), dann filterst du nach `done = false`.

## So funktioniert es

- Senden geht auch ohne Konto. Lesen kann über die App niemand – nur du im Dashboard.
- Höchstens 3 Meldungen je Gerät und Stunde in der App, 5 auf dem Server. Text bis 2000 Zeichen.
- Ohne Internet bleibt die Meldung auf dem Gerät und wird beim nächsten Online-Sein gesendet.
- Ist `feedback.sql` noch nicht ausgeführt, bleiben die Meldungen auf den Geräten in der Warteschlange und
  kommen an, sobald das Skript läuft.

---

# Garmin-Runden direkt ins Konto (ab v4.215.0)

Voraussetzung: Der Konto-Abgleich ist eingerichtet (`account.sql` ausgeführt).

1. Im Projekt links **SQL Editor** → **New query**, den ganzen Inhalt von `supabase/import.sql` einfügen und
   **Run** drücken. Es sollte „Success“ erscheinen.
2. Fertig. Das Garmin-Programm (`tools/garmin/garmin_export.py … --hochladen`) legt Runden nun im Eingang des
   jeweiligen Kontos ab, die App übernimmt sie beim nächsten Abgleich und leert den Eingang.

Jeder sieht nur seinen eigenen Eingang. Gespeichert wird dort nur, was auch in der Runden-Datei steht (Datum, Platz,
Schläge, Putts, Fairways, Strafschläge, Par, Abschlag), und nur so lange, bis die App die Runde übernommen hat.

---

# Live-Scoring mit Golffreunden (ab v4.240.0)

Voraussetzung: Konto und Freunde sind eingerichtet (`account.sql` und `friends.sql` ausgeführt).

1. Im Projekt links **SQL Editor** → **New query**, den ganzen Inhalt von `supabase/live.sql` einfügen und
   **Run** drücken. Es sollte „Success“ erscheinen.
2. Fertig. Wer eine Runde mit verbundenen Golffreunden startet, kann „Live-Scoring“ einschalten. Die Golffreunde
   sehen die Runde dann unter **Spielen → Runde** und in ihrer eigenen Loch-Eingabe.

Einer zählt den ganzen Flight, nur er kann ändern. Sehen können die Runde nur die bestätigten Freunde, die in ihr
mitspielen. Gespeichert werden Platz, Pars, Vorgaben, Schläge je Loch und Spielformen – keine Putts, kein GPS.
Beendete Live-Runden sind 12 Stunden sichtbar, nach 3 Tagen wird alles gelöscht.

**Ab v4.243.0** (alle Golffreunde dürfen zuschauen, 👏 für Birdies): `live.sql` **noch einmal** ausführen.
Mit „Alle Golffreunde dürfen zuschauen“ sehen alle bestätigten Freunde des Zählers die Runde, nicht nur der Flight.

---

# Kudos für Runden (ab v4.242.0)

Voraussetzung: Konto und Freunde sind eingerichtet (`account.sql` und `friends.sql` ausgeführt).

1. Im Projekt links **SQL Editor** → **New query**, den ganzen Inhalt von `supabase/kudos.sql` einfügen und
   **Run** drücken. Es sollte „Success“ erscheinen.
2. Fertig. Unter jeder aufgeklappten Runde eines Golffreundes steht „👏 Kudos“.

Gespeichert wird nur, wer wem für welche Runde Kudos gegeben hat und wann. Nur zwischen bestätigten Freunden,
nach 180 Tagen wird ein Kudos gelöscht.
