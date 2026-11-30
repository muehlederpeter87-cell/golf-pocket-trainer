# Golf Pocket Trainer

Trainings- und Platzbegleiter als installierbare Web-App (PWA). Läuft komplett im Browser,
ohne Server und ohne Build-Schritt: Dateien hochladen, fertig. Alle Nutzerdaten liegen in `localStorage`.

## Aufbau

```
index.html            HTML-Gerüst, lädt CSS, Inhaltsdaten und App-Logik
css/app.css           gesamtes Design
data/*.js             Inhalte als globale Konstanten (werden vor js/app.js geladen)
  changelog.js        Versionsverlauf (CHANGELOG_ENTRIES)
  mental.js           Zitate, Range-Checkliste
  technique.js        Schlagtechnik, Schläger-Vergleich
  warmups.js          Warm-up-Routinen
  drills.js           Drills und Material
  rules.js            Golfregeln
  scratch.js          Weg zu Scratch
  challenge.js        40-Tage- und Themen-Challenges
  courses.js          hinterlegte Plätze, Schläger-Katalog
js/round-stats.js     Rechenlogik der Runden (reine Funktionen, getestet)
js/rounds.js          Scorekarte, Loch-Eingabe, Rundenliste, Statistik-Ansicht, Import
js/courses.js         Plätze (Course-Datenbank, eigene Plätze)
js/bag.js             Mein Bag (Schläger, Weiten, Lücken)
js/hcp.js             Handicap-Index (Eingabe, Anzeige, aus Runden übernehmen)
js/challenge.js       Challenges (40-Tage, Themen, eigene Challenge, Titelbilder, Ausrüstung)
js/technique.js       Schlagtechnik, Profi-Video, Schläger-Vergleich, Video-Schwunganalyse
js/training.js        Warm-up mit Timer, Drills (Range, Platz, Indoor)
js/rules.js           Golfregeln mit Skizzen, Weg zu Scratch (8 Säulen)
js/progress.js        Level, XP, Abzeichen, Golf-Form, Bestwerte, Wochenkarte
js/checkin.js         Täglicher Trainings-Check-in (Fokus, Ort, Dauer → Trainingsplan)
js/app.js             App-Logik und Oberfläche (Navigation, Runden, Challenge, …)
tests/                Tests mit dem eingebauten Node-Testrunner
sw.js                 Service Worker (Offline-Cache)
manifest.webmanifest  PWA-Manifest
icons/                App-Icons
```

## Tests

```
node --test
```

Braucht nur Node.js (ab Version 18), keine Pakete. Läuft auch automatisch bei jedem Push und Pull Request (GitHub Actions).

## Release-Checkliste

1. `APP_VERSION` in `js/app.js` und `VERSION` in `sw.js` erhöhen, Version in `index.html` (Titel, Anzeige) anpassen.
2. Eintrag oben in `data/changelog.js` ergänzen (`latest: true` nur beim neuesten).
3. Neue Dateien in `SHELL_FILES` in `sw.js` und als `<script>`/`<link>` in `index.html` eintragen
   (ein Test prüft, dass beides zusammenpasst).

Lokal testen: `python3 -m http.server` im Projektordner, dann http://localhost:8000 öffnen
(der Service Worker funktioniert nicht über `file://`).
