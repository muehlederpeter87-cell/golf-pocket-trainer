#!/usr/bin/env python3
"""Garmin-Golf-Scorecards in eine Runden-Datei des Golf Pocket Trainers umwandeln.

Läuft auf deinem Rechner oder Heimserver, nicht in der App. Garmin bietet keine
offizielle Schnittstelle für Golfdaten; das Skript nutzt die inoffizielle Bibliothek
`garminconnect` (pip install garminconnect), die dieselben internen Adressen abfragt
wie die Garmin-Connect-Website. Garmin kann das jederzeit ändern.

Zwei Schritte, auch einzeln aufrufbar:

  fetch    Scorecards von Garmin Connect holen und roh speichern (garmin-raw/)
  convert  gespeicherte Scorecards in eine Runden-Datei der App umwandeln

  python3 garmin_export.py fetch --email du@example.com
  python3 garmin_export.py convert --out garmin-runden.json
  python3 garmin_export.py sync --email du@example.com     # beides nacheinander

Die Runden-Datei lädst du in der App unter „Runden importieren“. Runden, die es dort
schon gibt (gleiches Datum, gleich viele Löcher, gleiche Schlagzahl), werden nicht
doppelt angelegt, sondern nur um fehlende Werte (Putts, Fairways, Strafschläge) ergänzt.

Das Passwort wird nie gespeichert: es kommt aus GARMIN_PASSWORD oder wird abgefragt.
Nach dem ersten Login liegen Tokens in ~/.garminconnect (anpassbar mit --tokens),
spätere Läufe brauchen dann kein Passwort und keinen MFA-Code mehr.
"""
from __future__ import annotations

import argparse
import datetime as dt
import getpass
import json
import os
import re
import sys
import time
from pathlib import Path

APP_ID = 'golf-pocket-trainer'
DEFAULT_PARS_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5]
FAIRWAY = {'HIT': 'hit', 'LEFT': 'left', 'RIGHT': 'right'}


# ---------------------------------------------------------------- Hilfen

def _get(d, *keys):
    """Erster vorhandene Wert unter mehreren möglichen Feldnamen."""
    if not isinstance(d, dict):
        return None
    for k in keys:
        if d.get(k) not in (None, ''):
            return d[k]
    return None


def _int(v, lo, hi):
    try:
        n = int(v)
    except (TypeError, ValueError):
        return None
    if isinstance(v, float) and v != n:
        return None
    return n if lo <= n <= hi else None


def _digits(v):
    """Pars/Hcp-Reihen kommen als "443454…" (je Loch eine Ziffer), als "4,4,3" oder als Liste."""
    if isinstance(v, list):
        return [_int(x, 1, 18) for x in v]
    if isinstance(v, str) and v.strip():
        parts = re.split(r'[,;\s]+', v.strip())
        if len(parts) > 1:
            return [_int(x, 1, 18) for x in parts]
        return [int(c) for c in v.strip() if c.isdigit()]
    return []


def _clean_name(v, n=60):
    return re.sub(r'\s+', ' ', v).strip()[:n] if isinstance(v, str) else ''


def round_id(scorecard_id) -> str:
    """App-Format /^r[a-z0-9]{1,24}$/, stabil je Scorecard (gleiche Datei zweimal = keine Dubletten)."""
    n = int(scorecard_id)
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    s = ''
    while True:
        n, r = divmod(n, 36)
        s = digits[r] + s
        if not n:
            break
    return ('rg' + s)[:25]


def local_date(sc) -> str | None:
    """Spieltag in Ortszeit. startTime ist UTC; formattedStartTime ist schon lokal."""
    loc = _get(sc, 'formattedStartTime', 'startTimeLocal')
    if isinstance(loc, str) and re.match(r'\d{4}-\d{2}-\d{2}', loc):
        return loc[:10]
    raw = _get(sc, 'startTime', 'startTimeGmt')
    if isinstance(raw, (int, float)):  # Millisekunden seit 1970
        return dt.datetime.fromtimestamp(raw / 1000).date().isoformat()
    if isinstance(raw, str):
        try:
            t = dt.datetime.fromisoformat(raw.replace('Z', '+00:00'))
        except ValueError:
            return raw[:10] if re.match(r'\d{4}-\d{2}-\d{2}', raw) else None
        if t.tzinfo is None:
            t = t.replace(tzinfo=dt.timezone.utc)
        return t.astimezone().date().isoformat()
    return None


# ---------------------------------------------------------------- Umwandeln

def convert_scorecard(sc: dict, snapshot: dict | None = None):
    """Eine Garmin-Scorecard → Runde der App. Gibt (runde, None) oder (None, grund) zurück."""
    sid = _get(sc, 'id', 'scorecardId')
    if _int(sid, 1, 10 ** 30) is None:
        return None, 'keine Scorecard-ID'
    if sc.get('inProgress') is True:
        return None, 'Runde läuft noch'
    date = local_date(sc)
    if not date:
        return None, 'kein Datum'

    holes_in = [x for x in (sc.get('holes') or []) if isinstance(x, dict)]
    pars = _digits(_get(snapshot, 'holePars', 'pars') or _get(sc, 'holePars'))
    si = _digits(_get(snapshot, 'holeHandicaps', 'handicaps') or _get(sc, 'holeHandicaps'))
    numbers = [_int(_get(x, 'number', 'holeNumber'), 1, 18) for x in holes_in]
    top = max([n for n in numbers if n] + [len(pars), 0])
    if top == 0:
        return None, 'keine Löcher'
    n_holes = 18 if top > 9 else 9

    h = [{'par': (pars[i] if i < len(pars) and _int(pars[i], 3, 6) else DEFAULT_PARS_18[i]),
          's': None, 'p': None, 'fw': None, 'pen': 0} for i in range(n_holes)]
    for x, num in zip(holes_in, numbers):
        if not num or num > n_holes:
            continue
        hole = h[num - 1]
        s = _int(_get(x, 'strokes', 'score'), 1, 20)
        if s is None:
            continue
        hole['s'] = s
        p = _int(x.get('putts'), 0, 10)
        hole['p'] = min(p, s) if p is not None else None
        fw = str(x.get('fairwayShotOutcome') or '').upper()
        if hole['par'] > 3 and fw in FAIRWAY:
            hole['fw'] = FAIRWAY[fw]
        hole['pen'] = _int(x.get('penalties'), 0, 10) or 0
    if not any(x['s'] is not None for x in h):
        return None, 'keine Schläge eingetragen'

    rnd = {
        'id': round_id(sid),
        'date': date,
        'course': _clean_name(_get(snapshot, 'name', 'courseName') or _get(sc, 'courseName', 'name')) or 'Garmin-Runde',
        'holes': n_holes,
        'status': 'done',
        'h': h,
    }
    if len(si) >= n_holes and all(_int(v, 1, 18) for v in si[:n_holes]):
        rnd['si'] = [int(v) for v in si[:n_holes]]
    tee_name = _clean_name(_get(sc, 'teeBox', 'teeName'), 24)
    try:
        cr, slope = float(sc.get('teeBoxRating')), sc.get('teeBoxSlope')
        if 50 <= cr <= 85 and _int(slope, 55, 155):
            rnd['tee'] = {'label': tee_name, 'cr': round(cr, 1), 'slope': int(slope)}
    except (TypeError, ValueError):
        pass
    if tee_name:
        rnd['ext'] = {'teeName': tee_name}
    return rnd, None


def _snapshots(entry):
    snaps = entry.get('courseSnapshots') if isinstance(entry, dict) else None
    out = {}
    for s in snaps or []:
        if isinstance(s, dict) and s.get('courseSnapshotId') is not None:
            out[str(s['courseSnapshotId'])] = s
    return out


def scorecards_from_detail(detail):
    """Liefert (scorecard, snapshot)-Paare aus einer Antwort von scorecard/detail."""
    entries = detail.get('scorecardDetails') if isinstance(detail, dict) else None
    if entries is None:
        entries = [detail]
    for entry in entries if isinstance(entries, list) else []:
        if not isinstance(entry, dict):
            continue
        sc = entry.get('scorecard', entry)
        snaps = _snapshots(entry)
        snap = snaps.get(str(sc.get('courseSnapshotId'))) or (next(iter(snaps.values())) if len(snaps) == 1 else None)
        yield sc, snap


def convert_dir(raw_dir: Path):
    rounds, skipped, seen = [], [], set()
    for f in sorted(raw_dir.glob('scorecard-*.json')):
        try:
            detail = json.loads(f.read_text(encoding='utf-8'))
        except (OSError, ValueError) as e:
            skipped.append((f.name, f'nicht lesbar: {e}'))
            continue
        for sc, snap in scorecards_from_detail(detail):
            rnd, why = convert_scorecard(sc, snap)
            if why:
                skipped.append((f.name, why))
            elif rnd['id'] not in seen:
                seen.add(rnd['id'])
                rounds.append(rnd)
    rounds.sort(key=lambda r: r['date'], reverse=True)
    return rounds, skipped


def build_payload(rounds):
    return {
        'app': APP_ID,
        'kind': 'rounds',
        'source': 'garmin',
        'exportedAt': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
        'rounds': rounds,
    }


# ---------------------------------------------------------------- Abrufen

def login(email, tokens):
    try:
        from garminconnect import Garmin
    except ImportError:
        sys.exit('Bitte zuerst installieren: pip install garminconnect')
    tokens = str(Path(tokens).expanduser())
    Path(tokens).mkdir(parents=True, exist_ok=True)
    try:
        api = Garmin()
        api.login(tokens)  # gespeicherte Tokens
        return api
    except Exception:
        pass
    if not email:
        sys.exit('Keine gespeicherten Tokens: bitte --email angeben.')
    password = os.getenv('GARMIN_PASSWORD') or getpass.getpass('Garmin-Passwort: ')
    api = Garmin(email, password, prompt_mfa=lambda: input('MFA-Code von Garmin: ').strip())
    api.login(tokens)
    return api


def fetch(api, raw_dir: Path, shots=False, refresh=False, pause=1.0):
    raw_dir.mkdir(parents=True, exist_ok=True)
    summaries, start = [], 0
    while True:
        page = api.get_golf_summary(start=start, limit=100)
        items = page.get('scorecardSummaries', []) if isinstance(page, dict) else (page or [])
        summaries.extend(items)
        if len(items) < 100:
            break
        start += 100
    (raw_dir / 'summary.json').write_text(json.dumps(summaries, indent=1, ensure_ascii=False), encoding='utf-8')
    new = 0
    for s in summaries:
        sid = _get(s, 'id', 'scorecardId')
        if sid is None:
            continue
        f = raw_dir / f'scorecard-{sid}.json'
        if f.exists() and not refresh:
            continue
        f.write_text(json.dumps(api.get_golf_scorecard(sid), indent=1, ensure_ascii=False), encoding='utf-8')
        if shots:
            (raw_dir / f'shots-{sid}.json').write_text(
                json.dumps(api.get_golf_shot_data(sid), indent=1, ensure_ascii=False), encoding='utf-8')
        new += 1
        time.sleep(pause)  # Garmin nicht mit Anfragen fluten
    print(f'{len(summaries)} Scorecards bei Garmin, {new} neu geladen → {raw_dir}/')


# ---------------------------------------------------------------- Aufruf

def main(argv=None):
    ap = argparse.ArgumentParser(description='Garmin-Golf-Scorecards → Runden-Datei des Golf Pocket Trainers')
    ap.add_argument('cmd', choices=['fetch', 'convert', 'sync'])
    ap.add_argument('--email', default=os.getenv('GARMIN_EMAIL'))
    ap.add_argument('--tokens', default=os.getenv('GARMINTOKENS', '~/.garminconnect'))
    ap.add_argument('--raw', default='garmin-raw', help='Ordner für die Rohdaten (Standard: garmin-raw)')
    ap.add_argument('--out', default='garmin-runden.json', help='Runden-Datei für die App')
    ap.add_argument('--since', help='nur Runden ab diesem Tag (JJJJ-MM-TT)')
    ap.add_argument('--shots', action='store_true', help='Schlagdaten pro Loch mitspeichern (noch nicht umgewandelt)')
    ap.add_argument('--refresh', action='store_true', help='schon geladene Scorecards neu holen')
    a = ap.parse_args(argv)
    raw_dir = Path(a.raw)

    if a.cmd in ('fetch', 'sync'):
        fetch(login(a.email, a.tokens), raw_dir, shots=a.shots, refresh=a.refresh)
    if a.cmd in ('convert', 'sync'):
        rounds, skipped = convert_dir(raw_dir)
        if a.since:
            rounds = [r for r in rounds if r['date'] >= a.since]
        Path(a.out).write_text(json.dumps(build_payload(rounds), ensure_ascii=False, indent=1), encoding='utf-8')
        print(f'{len(rounds)} Runden → {a.out}')
        for name, why in skipped:
            print(f'  übersprungen: {name} ({why})')


if __name__ == '__main__':
    main()
