# Garmin-Golf-Import

Holt deine Golfrunden aus Garmin Connect und macht daraus eine Runden-Datei, die du in der App
unter **Verlauf → Runden → Runden importieren** lädst. Das Skript läuft auf deinem Rechner oder Heimserver,
nicht in der App: Die App hat keinen Server und soll dein Garmin-Passwort nie sehen.

> **Inoffiziell.** Garmin hat keine offizielle Schnittstelle für Golfdaten. Das Skript nutzt die
> Bibliothek [`garminconnect`](https://pypi.org/project/garminconnect/), die dieselben internen
> Adressen abfragt wie die Garmin-Connect-Website. Garmin kann das jederzeit ändern, dann hilft
> meist ein Update der Bibliothek (`pip install -U garminconnect`).

Zum Weitergeben an jemanden ohne Programmier-Erfahrung: [ANLEITUNG.md](ANLEITUNG.md) (Schritt für Schritt,
Windows und Mac).

## Einrichten

```bash
python3 -m venv ~/garmin-golf && . ~/garmin-golf/bin/activate
pip install garminconnect
```

## Benutzen

```bash
# Beim ersten Mal: Passwort und ggf. MFA-Code werden abgefragt, danach reichen die Tokens in ~/.garminconnect
python3 tools/garmin/garmin_export.py sync --email du@example.com
```

Das ergibt:

- `garmin-raw/` mit den Rohdaten von Garmin (`summary.json`, `scorecard-<id>.json`). Schon geladene Scorecards werden nicht neu geholt.
- `garmin-runden.json`: die Datei für die App

Einzelne Schritte und Optionen:

| Aufruf | Was passiert |
|---|---|
| `fetch` | nur von Garmin holen |
| `convert` | nur die Rohdaten in `garmin-runden.json` umwandeln (ohne Netz) |
| `pruefen` | Prüfbericht: je Runde, was gelesen wurde, welche Felder Garmin liefert und was fehlt (ohne Netz) |
| `teilen` | `garmin-pruefen.zip` zum Verschicken: Rohdaten ohne Namen, Orte, GPS und Personen-IDs, dazu der Prüfbericht |
| `--since 2026-01-01` | nur Runden ab diesem Tag in die Datei |
| `--shots` | Schlagdaten pro Loch mitspeichern (werden noch nicht umgewandelt) |
| `--refresh` | alle Scorecards neu holen |
| `--raw`, `--out`, `--tokens` | andere Ordner und Dateien |

Statt `--email` gehen auch die Umgebungsvariablen `GARMIN_EMAIL` und `GARMIN_PASSWORD`, etwa für einen
regelmäßigen Job. Das Passwort schreibt das Skript nirgends hin.

## Was übernommen wird

| Garmin | App |
|---|---|
| Datum (Ortszeit), Platzname | Datum, Platz |
| Schläge, Putts, Strafschläge je Loch | Schläge, Putts, Strafschläge |
| Fairway `HIT` / `LEFT` / `RIGHT` | Fairway getroffen / links / rechts (`SHORT`/`LONG` bleibt leer) |
| Par und Hcp-Reihenfolge des Platzes | Par, Stroke Index |
| Abschlag, Course Rating, Slope | Abschlag |

Laufende Runden und Scorecards ohne Schläge werden übersprungen. Gibt es eine Runde in der App schon
(gleiches Datum, gleich viele Löcher, gleiche Schlagzahl), legt der Import keine zweite an, sondern
ergänzt nur leere Felder. Deine eigenen Einträge bleiben unverändert.

**Noch nicht geprüft:** Die Feldnamen stammen aus Community-Skripten, nicht aus einer echten Scorecard.
Wenn bei dir Werte fehlen, schick die Datei aus `teilen`. Der Prüfbericht markiert Lücken mit `!` und
listet Felder pro Loch, die das Skript nicht übernimmt: So fallen umbenannte Felder sofort auf.

## Tests

```bash
python3 -m unittest discover tools/garmin/tests
```
