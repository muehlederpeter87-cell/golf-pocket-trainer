// Tests für die GPS-Rechenlogik. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../js/gps.js');

test('Entfernung zweier Punkte (Haversine)', () => {
  const a = { lat: 48.0, lon: 14.0 };
  assert.equal(G.gpsDistance(a, a), 0);
  // 0,001° Breite ≈ 111,2 m
  assert.ok(Math.abs(G.gpsDistance(a, { lat: 48.001, lon: 14.0 }) - 111.2) < 0.5);
  // 0,001° Länge bei 48° Breite ≈ 74,4 m
  assert.ok(Math.abs(G.gpsDistance(a, { lat: 48.0, lon: 14.001 }) - 74.4) < 0.5);
  // symmetrisch
  const b = { lat: 48.3061, lon: 14.2858 };
  assert.equal(G.gpsDistance(a, b), G.gpsDistance(b, a));
});

test('Platz-Schlüssel und Loch-Index', () => {
  assert.equal(G.gpsCourseKey('sterngartl', 'GC Sterngartl'), 'p:sterngartl');
  assert.equal(G.gpsCourseKey(null, '  Mein  Platz '), 'own:mein platz');
  assert.equal(G.gpsCourseKey(null, ''), null);
  assert.equal(G.gpsHoleIndex(10, true), 1);
  assert.equal(G.gpsHoleIndex(10, false), 10);
});

test('Gespeicherte Grüns werden geprüft', () => {
  assert.deepEqual(G.sanitizeCourseGreens(null), {});
  assert.deepEqual(G.sanitizeCourseGreens([]), {});
  const out = G.sanitizeCourseGreens({
    'p:sterngartl': { 0: { lat: 48.1234567, lon: 14.7654321, acc: 6.4 }, 18: { lat: 1, lon: 1 }, 2: { lat: 'x', lon: 1 }, 3: { lat: 91, lon: 0 } },
    'own:leer': { 0: null },
    'kaputt': { 0: { lat: 1, lon: 1 } }
  });
  assert.deepEqual(out, { 'p:sterngartl': { 0: { lat: 48.123457, lon: 14.765432, acc: 6 } } });
});

test('Entfernung formatieren', () => {
  assert.equal(G.formatGpsDistance(142.4), '142 m');
  assert.equal(G.formatGpsDistance(1530), '1,5 km');
});

const BAG = [
  { name: 'Driver', min: 190, max: 220 },
  { name: 'Eisen 7', min: 110, max: 130 },
  { name: 'Eisen 8', min: 100, max: 120 },
  { name: 'Sand Wedge', min: 55, max: 75 },
  { name: 'Putter', min: null, max: null }
];

test('Schläger für eine Entfernung', () => {
  assert.deepEqual(G.clubForDistance(BAG, 125).clubs.map(c => c.name), ['Eisen 7']);
  // Überschneidung: beide, kürzerer zuerst
  assert.deepEqual(G.clubForDistance(BAG, 115).clubs.map(c => c.name), ['Eisen 8', 'Eisen 7']);
  assert.equal(G.clubForDistance(BAG, 260).type, 'far');
  assert.equal(G.clubForDistance(BAG, 30).type, 'short');
  const near = G.clubForDistance(BAG, 145);
  assert.equal(near.type, 'near');
  assert.equal(near.clubs[0].name, 'Eisen 7');
  assert.equal(G.clubForDistance([], 100).type, 'none');
  assert.equal(G.clubForDistance(BAG, 0).type, 'none');
});

test('Gemessene Schläge auswerten und prüfen', () => {
  const shots = [120, 124, 128, 132, 150].map(m => ({ d: '2026-12-01', c: 'Eisen 7', m }));
  const st = G.shotStatsFor(shots, 'Eisen 7');
  assert.deepEqual(st, { n: 5, avg: 131, lo: 124, hi: 136, best: 150 });
  // wenige, sehr ähnliche Messungen: Bereich mindestens ±5 m
  const tight = G.shotStatsFor([124, 125, 126].map(m => ({ d: '2026-12-01', c: 'E7', m })), 'E7');
  assert.equal(tight.lo, 120);
  assert.equal(tight.hi, 130);
  assert.equal(G.shotStatsFor(shots, 'Driver'), null);
  const clean = G.sanitizeShotLog([
    { d: '2026-12-01', c: ' Eisen 7 ', m: 128.4 },
    { d: '2026-12-01', c: 'Eisen 7', m: 2 },
    { d: 'gestern', c: 'Eisen 7', m: 120 },
    { d: '2026-12-01', c: '', m: 120 },
    null
  ]);
  assert.deepEqual(clean, [{ d: '2026-12-01', c: 'Eisen 7', m: 128 }]);
  assert.deepEqual(G.sanitizeShotLog('x'), []);
});
