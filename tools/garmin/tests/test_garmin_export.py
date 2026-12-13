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
