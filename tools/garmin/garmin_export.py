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
  python3 garmin_export.py pruefen    # Prüfbericht: was gelesen wurde, was fehlt
  python3 garmin_export.py teilen     # anonymisierte ZIP zum Verschicken (garmin-pruefen.zip)
  python3 garmin_export.py sync --hochladen --konto du@example.com   # direkt ins App-Konto

Mit --hochladen landen die Runden direkt im Konto des Golf Pocket Trainers (Eingang, supabase/import.sql);
die App übernimmt sie beim nächsten Öffnen. Das App-Passwort wird ebenfalls nie gespeichert, nur eine
Anmeldung in ~/.golf-pocket-trainer-konto.json (anpassbar mit --konto-datei).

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
import hashlib
import time
import urllib.error
import urllib.request
from pathlib import Path

APP_ID = 'golf-pocket-trainer'
DEFAULT_PARS_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5]
FAIRWAY = {'HIT': 'hit', 'LEFT': 'left', 'RIGHT': 'right'}
# Dasselbe Supabase-Projekt wie die App (data/cup-config.js). Der Schlüssel ist absichtlich öffentlich.
APP_URL = os.getenv('GPT_SUPABASE_URL', 'https://svsivhfbhtoccouwatvu.supabase.co')
APP_KEY = os.getenv('GPT_SUPABASE_KEY', 'sb_publishable_br3ZNROUPr1-_w4hB-dYmQ_vOswtArQ')
UPLOAD_BATCH = 50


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
        'src': 'garmin',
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


# ---------------------------------------------------------------- Prüfen

# Felder pro Loch, die convert_scorecard liest. Alles andere zeigt der Prüfbericht als „nicht genutzt“,
# damit umbenannte Felder bei einer echten Scorecard sofort auffallen.
HOLE_FIELDS_USED = {'number', 'holeNumber', 'strokes', 'score', 'putts', 'fairwayShotOutcome', 'penalties'}


def check_scorecard(sc: dict, snap: dict | None, rnd: dict | None) -> list[str]:
    """Was aus einer Scorecard gelesen wurde und was fehlt, als lesbare Zeilen (für den Prüfbericht)."""
    notes = []
    holes_in = [x for x in (sc.get('holes') or []) if isinstance(x, dict)]
    keys = sorted({k for x in holes_in for k in x})
    unused = [k for k in keys if k not in HOLE_FIELDS_USED]
    notes.append('Felder pro Loch bei Garmin: ' + (', '.join(keys) or '–'))
    if unused:
        notes.append('  davon nicht übernommen: ' + ', '.join(unused))
    if rnd is None:
        return notes
    played = [x for x in rnd['h'] if x['s'] is not None]
    pars = _digits(_get(snap, 'holePars', 'pars') or _get(sc, 'holePars'))
    if len(pars) < rnd['holes']:
        notes.append('! Par nicht gefunden: Standard-Pars verwendet, bitte in der App prüfen')
    if 'si' not in rnd:
        notes.append('! Stroke Index (Hcp-Reihenfolge) nicht gefunden')
    if not _get(snap, 'name', 'courseName') and not _get(sc, 'courseName', 'name'):
        notes.append('! Platzname nicht gefunden')
    if not _get(sc, 'formattedStartTime', 'startTimeLocal'):
        notes.append('! Keine Ortszeit: Datum aus UTC berechnet, kann bei Abendrunden um einen Tag abweichen')
    putts = sum(x['p'] is not None for x in played)
    if played and not putts:
        notes.append('! Keine Putts gefunden')
    fw_raw = sorted({str(x.get('fairwayShotOutcome')).upper() for x in holes_in if x.get('fairwayShotOutcome')})
    unknown_fw = [v for v in fw_raw if v not in FAIRWAY and v not in ('SHORT', 'LONG')]
    if unknown_fw:
        notes.append('! Unbekannte Fairway-Werte: ' + ', '.join(unknown_fw))
    if 'tee' not in rnd:
        notes.append('  Abschlag ohne Course Rating/Slope')
    return notes


def round_line(rnd: dict, hide_course=False) -> str:
    played = [x for x in rnd['h'] if x['s'] is not None]
    fw_holes = [x for x in played if x['par'] > 3]
    course = '(Platz)' if hide_course else rnd['course']
    return (f"{rnd['date']}  {course}  ·  {len(played)} Löcher  ·  {sum(x['s'] for x in played)} Schläge"
            f"  ·  Putts {sum(x['p'] is not None for x in played)}/{len(played)}"
            f"  ·  Fairways {sum(x['fw'] is not None for x in fw_holes)}/{len(fw_holes)}"
            f"  ·  Strafen {sum(x['pen'] for x in played)}")


def check_report(raw_dir: Path, hide_course=False) -> str:
    """Prüfbericht über alle gespeicherten Scorecards: je Runde eine Zeile und Hinweise."""
    lines = []
    for f in sorted(raw_dir.glob('scorecard-*.json')):
        try:
            detail = json.loads(f.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            lines += [f.name, '  ! nicht lesbar', '']
            continue
        for sc, snap in scorecards_from_detail(detail):
            rnd, why = convert_scorecard(sc, snap)
            lines.append(round_line(rnd, hide_course) if rnd else f'{f.name}: übersprungen ({why})')
            lines += ['  ' + n for n in check_scorecard(sc, snap, rnd)]
            lines.append('')
    return '\n'.join(lines) if lines else f'Keine Scorecards in {raw_dir}/ – zuerst „fetch“ oder „sync“ ausführen.'


# ---------------------------------------------------------------- Teilen (anonymisiert)

# Schlüssel mit einem dieser Wortteile enthalten Persönliches oder Orte: Wert wird entfernt, der Name bleibt.
PRIVATE_PARTS = {'name', 'nickname', 'display', 'lat', 'lon', 'lng', 'latitude', 'longitude', 'geo', 'coord',
                 'coordinates', 'location', 'position', 'city', 'country', 'province', 'address', 'postal', 'zip',
                 'player', 'user', 'customer', 'profile', 'owner', 'email', 'phone', 'photo', 'image', 'url',
                 'avatar', 'friend', 'note', 'notes', 'comment', 'description'}


def _key_parts(key: str) -> set[str]:
    return {p.lower() for p in re.findall(r'[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+', str(key))}


def redact(obj, hide=False):
    """Entfernt Namen, Orte und Personen-IDs, lässt Aufbau und Feldnamen stehen."""
    if isinstance(obj, dict):
        return {k: redact(v, hide or bool(_key_parts(k) & PRIVATE_PARTS)) for k, v in obj.items()}
    if isinstance(obj, list):
        return [redact(v, hide) for v in obj]
    if not hide or obj is None or isinstance(obj, bool):
        return obj
    return 0 if isinstance(obj, (int, float)) else '(entfernt)'


def share_bundle(raw_dir: Path, out: Path) -> int:
    """Packt Rohdaten (anonymisiert) und Prüfbericht in eine ZIP-Datei zum Verschicken."""
    import zipfile
    files = sorted(raw_dir.glob('*.json'))
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in files:
            try:
                data = json.loads(f.read_text(encoding='utf-8'))
            except (OSError, ValueError):
                continue
            z.writestr(f.name, json.dumps(redact(data), indent=1, ensure_ascii=False))
        z.writestr('pruefbericht.txt', check_report(raw_dir, hide_course=True))
    return len(files)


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
    try:
        return _login(Garmin, email, tokens)
    except KeyboardInterrupt:
        sys.exit('\nAbgebrochen.')
    except Exception as e:  # Klartext statt Stacktrace
        name = type(e).__name__
        if 'TooManyRequests' in name:
            sys.exit('Garmin lässt gerade keine Anmeldung zu (zu viele Versuche). Bitte in einer Stunde nochmal probieren.')
        if 'Authentication' in name:
            sys.exit('Anmeldung bei Garmin fehlgeschlagen: E-Mail, Passwort oder MFA-Code stimmt nicht.')
        sys.exit(f'Keine Verbindung zu Garmin ({name}: {e}). Internet prüfen oder später nochmal probieren; '
                 f'hilft das nicht: pip install -U garminconnect')


def _login(Garmin, email, tokens):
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
    if not summaries:
        print('Garmin Connect hat keine Golfrunden geliefert. Sind die Runden von der Uhr schon '
              'synchronisiert (Garmin Connect oder Garmin Golf App)?')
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


# ---------------------------------------------------------------- Ins App-Konto hochladen

class KontoError(Exception):
    pass


def _konto_request(path, body, token=None):
    headers = {'Content-Type': 'application/json', 'apikey': APP_KEY}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    req = urllib.request.Request(APP_URL.rstrip('/') + path, data=json.dumps(body).encode('utf-8'),
                                 headers=headers, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            text = res.read().decode('utf-8')
    except urllib.error.HTTPError as e:
        try:
            info = json.loads(e.read().decode('utf-8'))
        except ValueError:
            info = {}
        msg = str(info.get('msg') or info.get('message') or info.get('error_description') or '')
        code = str(info.get('error_code') or info.get('code') or info.get('error') or '')
        raise KontoError(konto_error_text(e.code, code, msg)) from None
    except urllib.error.URLError as e:
        raise KontoError(f'Keine Verbindung zum App-Konto ({e.reason}). Internet prüfen.') from None
    return json.loads(text) if text.strip() else None


def konto_error_text(status, code, msg):
    m = msg.lower()
    if code == 'invalid_credentials' or 'invalid login credentials' in m:
        return 'Anmeldung beim App-Konto fehlgeschlagen: E-Mail oder Passwort stimmt nicht.'
    if code == 'PGRST202' or 'could not find the function' in m:
        return 'Der Runden-Eingang ist im Supabase-Projekt noch nicht eingerichtet (supabase/import.sql ausführen).'
    if 'inbox full' in m:
        return 'Im Eingang warten schon zu viele Runden. Öffne zuerst die App, damit sie sie übernimmt.'
    if status == 429:
        return 'Zu viele Versuche beim App-Konto. Bitte in ein paar Minuten nochmal.'
    if status in (400, 401, 403) and ('refresh' in m or 'jwt' in m or code in ('refresh_token_not_found', 'session_not_found')):
        return 'Die Anmeldung beim App-Konto ist abgelaufen. Bitte einmal mit --konto neu anmelden.'
    return f'App-Konto: {msg or code or status}'


def _save_session(path: Path, s: dict):
    data = {'email': (s.get('user') or {}).get('email', ''), 'refresh_token': s['refresh_token']}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding='utf-8')
    try:
        path.chmod(0o600)
    except OSError:
        pass


def konto_login(email, session_file):
    """Gibt ein Zugangs-Token fürs App-Konto zurück. Nutzt die gespeicherte Anmeldung, sonst E-Mail + Passwort."""
    path = Path(session_file).expanduser()
    stored = {}
    if path.exists():
        try:
            stored = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            stored = {}
    same = not email or str(stored.get('email', '')).lower() == email.strip().lower()
    if stored.get('refresh_token') and same:
        try:
            s = _konto_request('/auth/v1/token?grant_type=refresh_token', {'refresh_token': stored['refresh_token']})
            _save_session(path, s)  # Supabase gibt jedes Mal ein neues Erneuerungs-Token aus
            return s['access_token']
        except KontoError:
            if not email:
                raise KontoError('Die Anmeldung beim App-Konto ist abgelaufen. Bitte einmal mit --konto neu anmelden.')
    if not email:
        raise KontoError('Noch nicht beim App-Konto angemeldet: bitte einmal --konto du@example.com angeben '
                         '(E-Mail deines Kontos im Golf Pocket Trainer).')
    password = os.getenv('GPT_KONTO_PASSWORD') or getpass.getpass('Passwort deines App-Kontos (Golf Pocket Trainer): ')
    s = _konto_request('/auth/v1/token?grant_type=password', {'email': email.strip().lower(), 'password': password})
    _save_session(path, s)
    return s['access_token']


def round_hash(rnd: dict) -> str:
    return hashlib.sha256(json.dumps(rnd, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:16]


def pending_uploads(rounds, sent: dict):
    """Nur neue oder geänderte Runden hochladen (sent: Runden-ID → Hash)."""
    return [r for r in rounds if sent.get(r['id']) != round_hash(r)]


def upload_items(rounds):
    return [{'key': r['id'], 'payload': build_payload([r])} for r in rounds]


def upload(rounds, token, sent_file: Path, post=None):
    """Legt neue Runden im Eingang des App-Kontos ab. Gibt die Zahl der hochgeladenen Runden zurück."""
    post = post or (lambda items: _konto_request('/rest/v1/rpc/import_add', {'p_source': 'garmin', 'p_items': items}, token))
    try:
        sent = json.loads(sent_file.read_text(encoding='utf-8')) if sent_file.exists() else {}
    except (OSError, ValueError):
        sent = {}
    todo = pending_uploads(rounds, sent)
    for i in range(0, len(todo), UPLOAD_BATCH):
        batch = todo[i:i + UPLOAD_BATCH]
        post(upload_items(batch))
        for r in batch:
            sent[r['id']] = round_hash(r)
        sent_file.write_text(json.dumps(sent, indent=1), encoding='utf-8')  # nach jedem Teil merken
    return len(todo)


# ---------------------------------------------------------------- Aufruf

def main(argv=None):
    ap = argparse.ArgumentParser(description='Garmin-Golf-Scorecards → Runden-Datei des Golf Pocket Trainers')
    ap.add_argument('cmd', choices=['fetch', 'convert', 'sync', 'hochladen', 'pruefen', 'teilen'],
                    help='sync = holen und umwandeln; hochladen = Rohdaten umwandeln und ins App-Konto laden; '
                         'pruefen = Prüfbericht; teilen = anonymisierte ZIP zum Verschicken')
    ap.add_argument('--email', default=os.getenv('GARMIN_EMAIL'))
    ap.add_argument('--tokens', default=os.getenv('GARMINTOKENS', '~/.garminconnect'))
    ap.add_argument('--raw', default='garmin-raw', help='Ordner für die Rohdaten (Standard: garmin-raw)')
    ap.add_argument('--out', default='garmin-runden.json', help='Runden-Datei für die App')
    ap.add_argument('--since', help='nur Runden ab diesem Tag (JJJJ-MM-TT)')
    ap.add_argument('--shots', action='store_true', help='Schlagdaten pro Loch mitspeichern (noch nicht umgewandelt)')
    ap.add_argument('--refresh', action='store_true', help='schon geladene Scorecards neu holen')
    ap.add_argument('--zip', default='garmin-pruefen.zip', help='Datei für „teilen“ (Standard: garmin-pruefen.zip)')
    ap.add_argument('--hochladen', action='store_true', help='Runden direkt ins App-Konto laden statt nur in die Datei')
    ap.add_argument('--konto', default=os.getenv('GPT_KONTO_EMAIL'),
                    help='E-Mail deines App-Kontos (nur beim ersten Mal nötig)')
    ap.add_argument('--konto-datei', default='~/.golf-pocket-trainer-konto.json', help='gespeicherte Anmeldung fürs App-Konto')
    ap.add_argument('--gesendet', default='garmin-hochgeladen.json', help='merkt sich, welche Runden schon hochgeladen sind')
    a = ap.parse_args(argv)
    raw_dir = Path(a.raw)
    if a.cmd == 'hochladen':
        a.hochladen = True
    if a.hochladen and a.cmd not in ('convert', 'sync', 'hochladen'):
        sys.exit('--hochladen geht nur mit sync, convert oder hochladen.')
    token = None
    if a.hochladen:  # zuerst anmelden: ein Tippfehler fällt auf, bevor Garmin abgefragt wird
        try:
            token = konto_login(a.konto, a.konto_datei)
        except KontoError as e:
            sys.exit(str(e))
        except KeyboardInterrupt:
            sys.exit('\nAbgebrochen.')

    if a.cmd in ('fetch', 'sync'):
        fetch(login(a.email, a.tokens), raw_dir, shots=a.shots, refresh=a.refresh)
    if a.cmd in ('convert', 'sync', 'hochladen'):
        rounds, skipped = convert_dir(raw_dir)
        if a.since:
            rounds = [r for r in rounds if r['date'] >= a.since]
        Path(a.out).write_text(json.dumps(build_payload(rounds), ensure_ascii=False, indent=1), encoding='utf-8')
        for r in rounds:
            print('  ' + round_line(r))
        for name, why in skipped:
            print(f'  übersprungen: {name} ({why})')
        if not a.hochladen:
            print(f'{len(rounds)} Runden → {a.out}  (in der App: Einstellungen → Daten & Backup → Runden importieren)')
        else:
            try:
                n = upload(rounds, token, Path(a.gesendet))
            except KontoError as e:
                sys.exit(str(e))
            print(f'{len(rounds)} Runden gelesen, {n} neu ins App-Konto geladen. '
                  'Die App übernimmt sie beim nächsten Öffnen (angemeldet mit diesem Konto).' if n else
                  f'{len(rounds)} Runden gelesen, alle schon im App-Konto.')
    if a.cmd == 'pruefen':
        print(check_report(raw_dir))
    if a.cmd == 'teilen':
        n = share_bundle(raw_dir, Path(a.zip))
        print(f'{n} Dateien ohne Namen, Orte und Personen-Daten → {a.zip}')


if __name__ == '__main__':
    main()
