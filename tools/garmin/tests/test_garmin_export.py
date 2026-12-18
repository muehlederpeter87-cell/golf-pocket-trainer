"""Tests für die Umwandlung. Ausführen: python3 -m unittest discover tools/garmin/tests"""
import json
import re
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import garmin_export as G  # noqa: E402


def sample():
    return json.loads((HERE / 'sample-scorecard.json').read_text(encoding='utf-8'))


class ConvertTest(unittest.TestCase):
    def convert(self):
        (sc, snap), = list(G.scorecards_from_detail(sample()))
        rnd, why = G.convert_scorecard(sc, snap)
        self.assertIsNone(why)
        return rnd

    def test_round_basics(self):
        r = self.convert()
        self.assertRegex(r['id'], r'^r[a-z0-9]{1,24}$')
        self.assertEqual(r['id'], G.round_id(123456789))
        self.assertEqual(r['date'], '2026-06-14')  # lokale Zeit aus formattedStartTime
        self.assertEqual(r['course'], 'Beispielplatz Donau')
        self.assertEqual(r['holes'], 18)
        self.assertEqual(len(r['h']), 18)
        self.assertEqual(r['status'], 'done')
        self.assertEqual(r['src'], 'garmin')

    def test_holes(self):
        h = self.convert()['h']
        self.assertEqual([x['par'] for x in h[:4]], [4, 4, 3, 4])
        self.assertEqual(h[0], {'par': 4, 's': 5, 'p': 2, 'fw': 'left', 'pen': 0})
        self.assertEqual(h[1]['fw'], 'hit')
        self.assertIsNone(h[2]['fw'])          # Par 3: kein Fairway
        self.assertEqual(h[3]['p'], 7)         # Putts nie mehr als Schläge
        self.assertEqual(h[3]['pen'], 1)
        self.assertIsNone(h[4]['fw'])          # SHORT/LONG sind kein Fairway-Wert der App
        self.assertIsNone(h[10]['s'])          # nicht gespielt
        self.assertTrue(all(x['s'] is None for x in h[10:]))

    def test_course_info(self):
        r = self.convert()
        self.assertEqual(r['si'][:3], [7, 1, 17])
        self.assertEqual(r['tee'], {'label': 'Gelb', 'cr': 70.4, 'slope': 127})
        self.assertEqual(r['ext'], {'teeName': 'Gelb'})

    def test_skips(self):
        self.assertEqual(G.convert_scorecard({'id': 1, 'inProgress': True, 'startTime': '2026-01-01T10:00:00Z'})[1], 'Runde läuft noch')
        self.assertEqual(G.convert_scorecard({'id': 1, 'startTime': '2026-01-01T10:00:00Z', 'holes': [{'number': 1}]})[1], 'keine Schläge eingetragen')
        self.assertEqual(G.convert_scorecard({'startTime': '2026-01-01T10:00:00Z'})[1], 'keine Scorecard-ID')

    def test_nine_holes_and_utc_date(self):
        sc = {'id': 9, 'startTime': '2026-03-01T10:00:00Z', 'holes': [{'number': i, 'strokes': 4} for i in range(1, 10)]}
        r, _ = G.convert_scorecard(sc)
        self.assertEqual(r['holes'], 9)
        self.assertEqual(r['course'], 'Garmin-Runde')
        self.assertRegex(r['date'], r'^2026-03-0[12]$')

    def test_digits(self):
        self.assertEqual(G._digits('4435'), [4, 4, 3, 5])
        self.assertEqual(G._digits('7, 1, 17'), [7, 1, 17])
        self.assertEqual(G._digits([3, 4]), [3, 4])

    def test_convert_dir_and_payload(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / 'scorecard-123456789.json').write_text(json.dumps(sample()))
            (Path(d) / 'scorecard-kaputt.json').write_text('{')
            rounds, skipped = G.convert_dir(Path(d))
        self.assertEqual(len(rounds), 1)
        self.assertEqual(len(skipped), 1)
        p = G.build_payload(rounds)
        self.assertEqual(p['app'], 'golf-pocket-trainer')
        self.assertTrue(re.match(r'\d{4}-', p['exportedAt']))


if __name__ == '__main__':
    unittest.main()


class CheckAndShareTest(unittest.TestCase):
    def test_check_lists_fields_and_warnings(self):
        (sc, snap), = list(G.scorecards_from_detail(sample()))
        rnd, _ = G.convert_scorecard(sc, snap)
        notes = G.check_scorecard(sc, snap, rnd)
        self.assertIn('fairwayShotOutcome', notes[0])
        self.assertFalse([n for n in notes if n.startswith('!')])  # Beispiel ist vollständig
        # Umbenanntes Feld: Schläge heißen anders → Runde fällt weg, Feld steht als „nicht übernommen“
        bad = {'id': 2, 'startTime': '2026-01-01T10:00:00Z', 'holes': [{'number': 1, 'holeScore': 5}]}
        rnd2, why = G.convert_scorecard(bad)
        self.assertEqual(why, 'keine Schläge eingetragen')
        self.assertIn('holeScore', G.check_scorecard(bad, None, rnd2)[1])

    def test_check_warns_on_default_pars(self):
        sc = {'id': 3, 'startTime': '2026-03-01T10:00:00Z', 'holes': [{'number': i, 'strokes': 4} for i in range(1, 10)]}
        rnd, _ = G.convert_scorecard(sc)
        notes = '\n'.join(G.check_scorecard(sc, None, rnd))
        for word in ('Par nicht gefunden', 'Stroke Index', 'Platzname', 'Ortszeit', 'Keine Putts'):
            self.assertIn(word, notes)

    def test_round_line(self):
        (sc, snap), = list(G.scorecards_from_detail(sample()))
        line = G.round_line(G.convert_scorecard(sc, snap)[0])
        self.assertIn('10 Löcher', line)
        self.assertIn('Putts 10/10', line)

    def test_redact_keeps_structure(self):
        data = {'scorecard': {'id': 7, 'strokes': 5, 'playerProfileId': 99, 'courseName': 'Mein Club',
                              'longestShotDistance': 230, 'teeBox': 'Gelb',
                              'pin': {'lat': 48.1, 'lon': 14.2}, 'location': {'x': 1, 'label': 'Wien'}}}
        r = G.redact(data)['scorecard']
        self.assertEqual((r['id'], r['strokes'], r['teeBox'], r['longestShotDistance']), (7, 5, 'Gelb', 230))
        self.assertEqual((r['playerProfileId'], r['courseName']), (0, '(entfernt)'))
        self.assertEqual(r['pin'], {'lat': 0, 'lon': 0})
        self.assertEqual(r['location'], {'x': 0, 'label': '(entfernt)'})

    def test_share_bundle(self):
        import tempfile
        import zipfile
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / 'scorecard-123456789.json').write_text(json.dumps(sample()))
            out = Path(d) / 'teilen.zip'
            self.assertEqual(G.share_bundle(Path(d), out), 1)
            with zipfile.ZipFile(out) as z:
                self.assertEqual(sorted(z.namelist()), ['pruefbericht.txt', 'scorecard-123456789.json'])
                text = z.read('scorecard-123456789.json').decode()
                self.assertNotIn('Beispielplatz', text)
                self.assertIn('holePars', text)
                report = z.read('pruefbericht.txt').decode()
                self.assertIn('Putts 10/10', report)
                self.assertNotIn('Beispielplatz', report)


class UploadTest(unittest.TestCase):
    def rounds(self):
        (sc, snap), = list(G.scorecards_from_detail(sample()))
        rnd, _ = G.convert_scorecard(sc, snap)
        other = json.loads(json.dumps(rnd))
        other['id'] = 'rother'
        other['date'] = '2026-06-21'
        return [rnd, other]

    def test_items_are_round_files(self):
        items = G.upload_items(self.rounds())
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]['key'], items[0]['payload']['rounds'][0]['id'])
        self.assertEqual(items[0]['payload']['app'], 'golf-pocket-trainer')
        self.assertEqual(items[0]['payload']['source'], 'garmin')
        self.assertEqual(len(items[0]['payload']['rounds']), 1)

    def test_only_new_or_changed_rounds(self):
        import tempfile
        rounds = self.rounds()
        calls = []
        with tempfile.TemporaryDirectory() as d:
            sent = Path(d) / 'sent.json'
            self.assertEqual(G.upload(rounds, 'tok', sent, post=calls.append), 2)
            self.assertEqual(G.upload(rounds, 'tok', sent, post=calls.append), 0)
            rounds[1]['h'][0]['p'] = 3  # Garmin hat die Scorecard geändert
            self.assertEqual(G.upload(rounds, 'tok', sent, post=calls.append), 1)
        self.assertEqual([len(c) for c in calls], [2, 1])
        self.assertEqual(calls[1][0]['key'], 'rother')

    def test_failed_batch_is_retried(self):
        import tempfile
        rounds = self.rounds()

        def fail(items):
            raise G.KontoError('weg')
        with tempfile.TemporaryDirectory() as d:
            sent = Path(d) / 'sent.json'
            with self.assertRaises(G.KontoError):
                G.upload(rounds, 'tok', sent, post=fail)
            self.assertEqual(G.upload(rounds, 'tok', sent, post=lambda items: None), 2)

    def test_error_texts(self):
        self.assertIn('Passwort', G.konto_error_text(400, 'invalid_credentials', ''))
        self.assertIn('import.sql', G.konto_error_text(404, 'PGRST202', ''))
        self.assertIn('App', G.konto_error_text(400, 'P0001', 'inbox full'))
        self.assertIn('neu anmelden', G.konto_error_text(400, 'refresh_token_not_found', 'Invalid Refresh Token'))

    def test_upload_needs_account_first(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(G.KontoError) as cm:
                G.konto_login(None, str(Path(d) / 'konto.json'))
            self.assertIn('--konto', str(cm.exception))

    def test_hochladen_only_with_convert_commands(self):
        with self.assertRaises(SystemExit) as cm:
            G.main(['pruefen', '--hochladen'])
        self.assertIn('--hochladen', str(cm.exception.code))
