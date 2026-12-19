# Golf Pocket Trainer

Trainings- und Platzbegleiter als installierbare Web-App (PWA). Läuft komplett im Browser,
ohne Server und ohne Build-Schritt: Dateien hochladen, fertig. Alle Nutzerdaten liegen in `localStorage`;
mit einem freiwilligen Konto (Supabase) werden sie zusätzlich zwischen Geräten abgeglichen.

## Aufbau

```
index.html            HTML-Gerüst, lädt CSS, Inhaltsdaten und App-Logik
css/app.css           gesamtes Design
data/*.js             Inhalte als globale Konstanten (werden vor js/app.js geladen)
  changelog.js        Versionsverlauf (CHANGELOG_ENTRIES)
  mental.js           Zitate, frühere Range-Checkliste (nur für alte Einträge)
  technique.js        Schlagtechnik, Schläger-Vergleich
  warmups.js          Warm-up-Routinen
  drills.js           Drills und Material
  rules.js            Golfregeln
  scratch.js          Spielstrategie · 8 Prinzipien (früher „Weg zu Scratch“)
  challenge.js        40-Tage- und Themen-Challenges
  courses.js          hinterlegte Plätze (Sterngartl, Donau, 23 weitere in Oberösterreich, 5 in Bad Griesbach; Quellen im Kommentar, getestet), Schläger-Katalog
  cup-config.js       Zugang zum Supabase-Projekt für den gemeinsamen Cup (leer = aus)
js/round-stats.js     Rechenlogik der Runden (reine Funktionen, getestet)
js/game-modes.js      Spielformen einer Runde (Matchplay, Vierball, Bestball-Aggregat, Vierer, Greensome, Scramble, 4-2-0, Skins), mehrere Spiele pro Runde (Start, Beenden) und Cups (Jahreswertung, Cup-Sieger; getestet)
js/rounds.js          Scorekarte mit Mitspielern, Loch-Eingabe, Rundenliste, Statistik-Ansicht, Import
js/courses.js         Plätze (Course-Datenbank, eigene Plätze)
js/cup-sync.js        gemeinsamer Cup über Supabase (freiwillig, bis zu 10 Cups gleichzeitig, Doppel-Erkennung, Tabelle, Freunde mit Konto automatisch zugeordnet)
js/account-sync.js    Konto & Geräte-Abgleich über Supabase (E-Mail + Passwort, freiwillig; gleicht den Backup-Inhalt ab, fragt bei Konflikten; getestet)
js/bag.js             Mein Bag (Schläger, Weiten, Lücken)
js/friends.js         Golffreunde (feste Mitspieler mit Handicap-Index, Avatar, Bilanz je Freund)
js/friends-online.js  Freunde mit Konto: Spielername, Suche, Einladungslink, Anfragen, Verknüpfung mit den Golffreunden (Avatar, Handicap), Cup-Einladungen (getestet)
js/round-share.js     Runden mit Freunden: geteilte Runden ansehen, gemeinsame Runde an verbundene Mitspieler schicken und aus ihrer Sicht übernehmen, Runden der Freunde im Verlauf einblenden (getestet)
js/live-round.js      Live-Scoring: einer zählt den Flight, verbundene Golffreunde schauen live mit (Wertung, Spielform, Scorekarte), auf Wunsch alle Golffreunde; 👏 für Birdies; eigene mitgetrackte Runde wird am Schluss mit der des Zählers zusammengeführt (getestet)
js/kudos.js           Kudos für Runden von Golffreunden: 👏 an aufgeklappten Runden der Freunde, Hinweis und Anzeige in den eigenen Runden (getestet)
js/form-share.js      Golf-Form & Statistik teilen, Rangliste unter Freunden (auch in der Statistik) (getestet)
js/avatars.js         Golfer-Avatare fürs Profilbild, für Golffreunde und den Coach (Liste der Bilder in img/avatars)
js/profile.js         Mein Profil (Name, Heimatclub/-platz, Abschlag, Wertung, Spielhand, Ziel-Handicap, Profilbild)
js/share-card.js      Ergebnis und Jahreswertung als Bild teilen (Scorekarten-Grafik)
js/day-tip.js         Tagestipp vom Coach auf „Heute“, wenn nichts geplant ist (Form, Trainings, Schwächen, Termine, Jahreszeit, Wetter von Open-Meteo am Heimatplatz; getestet)
js/gps.js             GPS in der Loch-Eingabe: Entfernungen (Grün, Hindernisse), Einmessen, Schlägervorschlag,
                      Schlag messen, Schläge tracken, automatischer Lochwechsel
js/shots.js           Getrackte Schläge: Strokes Gained nach Bereichen, Streuung je Schläger
js/newcomer.js        Einstieg für Neue: Loch-Eingabe ohne Details als Start, „Für dich empfohlen“ bei den Drills (getestet)
js/hcp.js             Handicap-Index (Eingabe, Anzeige, aus Runden übernehmen)
js/challenge.js       Challenges (40-Tage, Themen, eigene Challenge, Titelbilder, Ausrüstung)
js/technique.js       Schlagtechnik, Profi-Video, Schläger-Vergleich, Video-Schwunganalyse
js/swing-pose.js      Automatische Schwunganalyse (Körpererkennung, Schlüsselbilder, Tempo, Kopf, Haltung)
js/swing-tracer.js    Flugkurve zum Antippen (Kurve durch 3 Punkte, mitwachsend, Clip-Export)
js/training.js        Warm-up mit Timer, Drills (Rubriken nach Thema, Filter nach Ort)
js/rules.js           Golfregeln mit Skizzen, Spielstrategie (8 Prinzipien), Coach-Verweis aufs passende Prinzip
js/progress.js        Level, XP, Abzeichen, Golf-Form, Bestwerte, Wochenkarte
js/checkin.js         Täglicher Trainings-Check-in (Fokus, Ort, Dauer → Trainingsplan)
js/coach.js           Coach auf der Runde (Briefing, Loch-Tipps, mentaler Reset, Turnier-Modus, Fazit) und im Training (Drill-Hinweise, Lob, Pause), Trends über Wochen, Jahresreport (wird am Jahresende gespeichert), Monatsreport
js/coach-log.js       Coach-Verlauf: Empfehlungen, angenommene Vorschläge, Runden und Reports, Wirkung vorher/nachher
js/backup-guard.js    Backup-Erinnerung auf „Heute“ und dauerhafter Browser-Speicher
js/hcp-forecast.js    Handicap-Prognose: wann das Ziel-Handicap etwa erreicht ist (Trend aus Differentials bzw. HCP-Index)
js/calendar.js        Plans → Kalender (eigener Trainingsplan, Vorbereitung auf Runde/Turnier, Challenge-Karte, Challenge-Einheiten, geplante Trainings/Runden/Turniere, .ics-Export)
js/today.js           Plans → Heute (was ansteht, Spontanes Training, Runde spielen, Als Nächstes), Activity-Verlauf
js/performance.js     Performance (eine Seite): Handicap, Coach mit direktem Challenge-Knopf, „Deine Zahlen“ als Liste (je Zeile eine Unterseite), letzte Runde
js/celebrate.js       Erfolgsmeldung mit Ton (Training, Runde, Challenge geschafft)
js/session-timer.js   Trainings-Timer (läuft bei Training/Challenge-Einheit mit, Bildschirm bleibt an)
js/metronome.js       Eingebautes Metronom für Rhythmus-Drills und den Rhythmus-Test (3:1-Schwung, Putt-Rhythmus; Tempo je Drill gemerkt, beim Test fest; getestet)
js/data-manage.js     Menü ⋮ → Daten verwalten: der einzige Ort, um Fortschritt im Ganzen zurückzusetzen
js/whats-new.js       Dialog „Was ist neu?“ – zeigt die neuen Einträge aus data/changelog.js
js/tour.js            Tour beim ersten Start: wofür die App ist, 5 Fragen (Ziel, Spielstärke, Handicap, Profil, Coach), ein erster Schritt (getestet)
js/setup-check.js     Setup-Check vor dem ersten Ball (Griff, Ausrichtung, Ballposition, Routine) im Warm-up und im Trainingsplan (getestet)
js/strategy-minute.js Strategie-Minute vom Coach auf „Heute“ und „Strategie heute“ im Runden-Briefing (getestet)
js/theme-colors.js    Farbe & Design: Farb-Themes der App (Fairway, Links, Küste, Graphit; data-palette) und Hell/Dunkel (getestet)
js/app.js             Kern: Speichern/Laden, Backup, Design-Modus, Navigation, Dialoge,
                      und der Start der App (wird als Letztes geladen)
tests/                Tests mit dem eingebauten Node-Testrunner
sw.js                 Service Worker (Offline-Cache)
tools/garmin/         Skript für den Rechner: Garmin-Golf-Runden → Runden-Datei oder direkt ins Konto (eigene Anleitung)
supabase/             cup.sql (gemeinsamer Cup), account.sql (Konto & Geräte-Abgleich), friends.sql (Freunde mit Konto), import.sql (Runden-Eingang fürs Garmin-Skript), live.sql (Live-Scoring), kudos.sql (Kudos) und Anleitung SETUP.md
manifest.webmanifest  PWA-Manifest
icons/                App-Icons
img/avatars/          Golfer-Avatare (WebP, 192 px)
```

### So hängen die Dateien zusammen

Alle Skripte sind klassische Skripte ohne Module: Was eine Datei auf oberster Ebene mit
`function`, `const` oder `let` anlegt, ist in allen anderen Dateien sichtbar. Die App startet
erst bei `DOMContentLoaded` (am Ende von `js/app.js`) – dann sind alle Dateien geladen, und
Funktionen dürfen sich gegenseitig aufrufen, egal in welcher Datei sie stehen.

Eine Regel gibt es: Was beim **Laden** sofort ausgeführt wird (z. B. `const X = TRAINING_DRILLS.filter(…)`),
darf nur auf Dateien zugreifen, die in `index.html` **davor** stehen. Deshalb kommen die
Inhaltsdaten (`data/`) zuerst und `js/app.js` zuletzt.

## Tests

```
node --test
```

Braucht nur Node.js (ab Version 18), keine Pakete. Läuft auch automatisch bei jedem Push und Pull Request (GitHub Actions).

## Release-Checkliste

1. `APP_VERSION` in `js/app.js` und `VERSION` in `sw.js` erhöhen, Version in `index.html` (Titel, Anzeige) anpassen.
2. Eintrag oben in `data/changelog.js` ergänzen (`latest: true` nur beim neuesten). Der Dialog
   „Was ist neu?“ zeigt diese Einträge automatisch – dort ist nichts von Hand anzupassen.
3. Neue Dateien in `SHELL_FILES` in `sw.js` und als `<script>`/`<link>` in `index.html` eintragen
   (ein Test prüft, dass beides zusammenpasst).

Lokal testen: `python3 -m http.server` im Projektordner, dann http://localhost:8000 öffnen
(der Service Worker funktioniert nicht über `file://`).
