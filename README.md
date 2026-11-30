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
js/app.js             App-Logik (Navigation, Runden, Statistik, Challenge, …)
sw.js                 Service Worker (Offline-Cache)
manifest.webmanifest  PWA-Manifest
icons/                App-Icons
```

## Release-Checkliste

1. `APP_VERSION` in `js/app.js` und `VERSION` in `sw.js` erhöhen, Version in `index.html` (Titel, Anzeige) anpassen.
2. Eintrag oben in `data/changelog.js` ergänzen (`latest: true` nur beim neuesten).
3. Neue Dateien in `SHELL_FILES` in `sw.js` und als `<script>`/`<link>` in `index.html` eintragen.

Lokal testen: `python3 -m http.server` im Projektordner, dann http://localhost:8000 öffnen
(der Service Worker funktioniert nicht über `file://`).
