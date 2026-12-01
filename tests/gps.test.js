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
