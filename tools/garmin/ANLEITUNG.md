# Garmin-Runden in den Golf Pocket Trainer holen: Anleitung zum Testen

Du spielst wie immer mit deiner Garmin-Uhr. Dieses kleine Programm holt deine Golfrunden aus
Garmin Connect und macht daraus eine Datei für die App. Beim ersten Test geht es vor allem darum,
ob alles richtig ankommt: Am Ende schickst du eine Prüf-Datei zurück.

Dauer: etwa 15 Minuten beim ersten Mal. Du brauchst einen Windows-PC oder Mac.

**Gut zu wissen**

- Dein Garmin-Passwort tippst du nur auf deinem Rechner ein. Es wird nirgends gespeichert und nicht
  weitergegeben. Danach merkt sich das Programm eine Anmeldung im Ordner `.garminconnect` in
  deinem Benutzerordner. Löschst du diesen Ordner, bist du wieder abgemeldet.
- Das Programm ist inoffiziell: Garmin bietet für Golfdaten keine offizielle Schnittstelle.
  Es liest nur, es ändert nichts in deinem Garmin-Konto.
- Deine Runden müssen in Garmin Connect angekommen sein (Uhr mit dem Handy synchronisiert).
- Hast du das Programm schon vor April 2026 benutzt: Garmin hat die Anmeldung geändert. Einmal
  `pip install -U garminconnect` ausführen (wie in Schritt 4, nur mit `-U`) und dich neu anmelden.

---

## 1. Python installieren (einmalig)

**Windows:** Auf [python.org/downloads](https://www.python.org/downloads/) die aktuelle Version laden
und installieren. Im ersten Fenster unten **„Add python.exe to PATH“** anhaken.

**Mac:** Das Programm „Terminal“ öffnen, `python3 --version` eintippen und Enter drücken. Kommt eine
Versionsnummer, passt es. Sonst bietet der Mac an, die Entwicklerwerkzeuge zu installieren: zustimmen.

## 2. Programm herunterladen (einmalig)

1. Einen Ordner `garmin-golf` anlegen, zum Beispiel auf dem Schreibtisch.
2. Diese Datei öffnen und mit **Rechtsklick → Speichern unter** als `garmin_export.py` in den Ordner legen:
   [garmin_export.py](https://raw.githubusercontent.com/muehlederpeter87-cell/golf-pocket-trainer/main/tools/garmin/garmin_export.py)

## 3. Terminal im Ordner öffnen

**Windows:** Den Ordner `garmin-golf` im Explorer öffnen, oben in die Adresszeile `powershell`
tippen und Enter drücken.

**Mac:** Im Finder Rechtsklick auf den Ordner `garmin-golf` → **Dienste → Neues Terminal beim Ordner**.

## 4. Einrichten (einmalig)

Diese Zeilen nacheinander eintippen, jeweils mit Enter:

**Windows**

```
py -m venv venv
venv\Scripts\python -m pip install garminconnect
```

**Mac**

```
python3 -m venv venv
venv/bin/python -m pip install garminconnect
```

## 5. Runden holen

`du@example.com` durch deine Garmin-E-Mail ersetzen:

**Windows:** `venv\Scripts\python garmin_export.py sync --email du@example.com`

**Mac:** `venv/bin/python garmin_export.py sync --email du@example.com`

Das Programm fragt nach deinem Garmin-Passwort (beim Tippen ist nichts zu sehen, das ist normal) und,
falls du das eingeschaltet hast, nach dem Code aus der Garmin-Mail oder -App. Danach siehst du je Runde
eine Zeile, etwa:

```
2026-06-14  GC Donau  ·  18 Löcher  ·  92 Schläge  ·  Putts 18/18  ·  Fairways 9/14  ·  Strafen 2
```

Beim nächsten Mal reicht derselbe Befehl, ohne Passwort.

## 6. Prüf-Datei zurückschicken

**Windows:** `venv\Scripts\python garmin_export.py teilen`

**Mac:** `venv/bin/python garmin_export.py teilen`

Im Ordner liegt jetzt `garmin-pruefen.zip`. Die schickst du zurück (Mail oder WhatsApp). Darin sind
deine Scorecards ohne Platznamen, Orte, GPS-Punkte und Personen-Daten, dazu ein kurzer Prüfbericht.
Schläge, Putts, Pars und Datum bleiben drin, damit sich prüfen lässt, ob alles richtig gelesen wird.

## 7. Runden in die App bringen

Es gibt zwei Wege. Beide legen keine Runden doppelt an und lassen deine eigenen Einträge in Ruhe.

**A) Direkt ins Konto (empfohlen, wenn du in der App ein Konto hast)**

`du@example.com` hier durch die E-Mail deines Kontos im Golf Pocket Trainer ersetzen (das kann eine
andere sein als bei Garmin):

**Windows:** `venv\Scripts\python garmin_export.py sync --hochladen --konto du@example.com`

**Mac:** `venv/bin/python garmin_export.py sync --hochladen --konto du@example.com`

Beim ersten Mal fragt das Programm nach dem Passwort deines App-Kontos. Es wird nicht gespeichert; das
Programm merkt sich nur eine Anmeldung in der Datei `.golf-pocket-trainer-konto.json` in deinem
Benutzerordner (löschen = abgemeldet). Ab dann reicht:

**Windows:** `venv\Scripts\python garmin_export.py sync --hochladen`

**Mac:** `venv/bin/python garmin_export.py sync --hochladen`

Öffne danach die App auf dem Handy (angemeldet mit demselben Konto): Die neuen Runden kommen von selbst.
Schon hochgeladene Runden schickt das Programm nicht noch einmal (es merkt sich das in
`garmin-hochgeladen.json` im Ordner).

**B) Mit einer Datei (ohne Konto)**

Im Ordner liegt auch `garmin-runden.json`. Schick sie dir aufs Handy, öffne in der App
**Menü → Einstellungen → Daten & Backup → Runden importieren** und wähle die Datei.

## Für Golffreunde

Jeder Golffreund mit Garmin-Uhr kann das genauso machen: dieselbe Anleitung, auf dem eigenen Rechner,
mit der **eigenen** Garmin-Anmeldung und dem **eigenen** App-Konto. Die Runden landen dann nur in seinem
Konto. Weitergeben musst du nur den Link zu dieser Anleitung, niemals Passwörter oder die Dateien
`.garminconnect` und `.golf-pocket-trainer-konto.json`.

---

**Wenn etwas nicht klappt:** Die Meldung, die das Programm zeigt, abfotografieren oder kopieren
und mitschicken.
