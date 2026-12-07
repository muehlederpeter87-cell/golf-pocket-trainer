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

test('Grünanfang, -ende und Hindernisse werden geprüft (v4.74.0)', () => {
  assert.deepEqual(G.sanitizeCourseMarks(null), {});
  assert.deepEqual(G.sanitizeCourseMarks([]), {});
  const out = G.sanitizeCourseMarks({
    'own:mein platz': {
      0: { f: { lat: 48.1234567, lon: 14.1, acc: 4.6 }, b: { lat: 'x', lon: 1 }, hz: [{ t: 'bunker', lat: 48.2, lon: 14.2, acc: 8 }, { t: 'lava', lat: 1, lon: 1 }, { t: 'water', lat: 95, lon: 1 }] },
      1: { hz: [] },
      19: { f: { lat: 1, lon: 1 } }
    },
    'kaputt': { 0: { f: { lat: 1, lon: 1 } } }
  });
  assert.deepEqual(out, { 'own:mein platz': { 0: { hz: [{ t: 'bunker', lat: 48.2, lon: 14.2, acc: 8 }], f: { lat: 48.123457, lon: 14.1, acc: 5 } } } });
  const many = G.sanitizeCourseMarks({ 'p:x': { 0: { hz: Array.from({ length: 12 }, () => ({ t: 'water', lat: 1, lon: 1 })) } } });
  assert.equal(many['p:x'][0].hz.length, 8, 'höchstens 8 Hindernisse je Loch');
});

test('Entfernungen eines Lochs: Anfang, Mitte, Ende, Hindernisse', () => {
  const pos = { lat: 48.0, lon: 14.0 };
  const at = m => ({ lat: 48.0 + m / 111195, lon: 14.0 });
  const marks = { f: at(140), b: at(165), hz: [{ t: 'water', ...at(120) }, { t: 'bunker', ...at(95) }, { t: 'bunker', ...at(200) }] };
  const r = G.holeDistances(pos, at(150), marks);
  assert.ok(Math.abs(r.center - 150) < 1);
  assert.ok(Math.abs(r.front - 140) < 1);
  assert.ok(Math.abs(r.back - 165) < 1);
  assert.deepEqual(r.hazards.map(h => [h.t, h.i]), [['bunker', 1], ['water', 0]], 'nach Entfernung sortiert, Bunker hinter dem Grün fehlt');
  // Bunker 30 m hinter dir (Richtung Abschlag) – schon vorbei
  const passed = G.holeDistances(pos, at(150), { hz: [{ t: 'bunker', ...at(-30) }, { t: 'water', ...at(120) }] });
  assert.deepEqual(passed.hazards.map(h => h.t), ['water'], 'Hindernis hinter dir fehlt');
  const noGreen = G.holeDistances(pos, null, marks);
  assert.equal(noGreen.center, null);
  assert.equal(noGreen.hazards.length, 3, 'ohne Grünmitte alle Hindernisse');
  const empty = G.holeDistances(pos, at(150), null);
  assert.equal(empty.front, null);
  assert.deepEqual(empty.hazards, []);
});

test('Automatischer Lochwechsel erst nach dem Weggehen', () => {
  const at = (m, acc = 5) => ({ lat: 48.0 + m / 111195, lon: 14.0, acc });
  assert.equal(G.shouldAutoAdvance(null, at(100)), false);
  assert.equal(G.shouldAutoAdvance(at(0), at(30)), false, 'noch am Grün');
  assert.equal(G.shouldAutoAdvance(at(0), at(G.AUTO_HOLE_LEAVE_M + 5)), true);
  assert.equal(G.shouldAutoAdvance(at(0), at(100, 45)), false, 'Signal zu ungenau');
  assert.equal(G.shouldAutoAdvance(at(0, 45), at(100)), false, 'Startpunkt zu ungenau');
});

/* Schlägerwahl mit gemessenen Weiten und Hindernissen (v4.78.0) */
test('effectiveClubs: ab 3 Messungen zählt die gemessene Weite, sonst das Bag', () => {
  const bag = [
    { name: 'Driver', key: 'driver', min: 190, max: 210 },
    { name: 'Eisen 7', key: 'i7', min: 120, max: 130 },
    { name: 'Eisen 9', key: 'i9', min: null, max: null },
    { name: 'Putter', key: 'putter', min: null, max: null }
  ];
  const shots = [140, 136, 132, 138].map(m => ({ d: '2026-05-01', c: 'Eisen 7', m })).concat([{ d: '2026-05-01', c: 'Driver', m: 230 }]);
  const eff = G.effectiveClubs(bag, shots);
  assert.deepEqual(eff.map(c => [c.name, c.src]), [['Driver', 'bag'], ['Eisen 7', 'measured']]);
  assert.equal(eff[0].n, 1);
  assert.equal(eff[0].avg, 200);
  assert.equal(eff[1].avg, 137);
  assert.ok(eff[1].min <= 132 && eff[1].max >= 140);
  assert.deepEqual(G.effectiveClubs(null, null), []);
});

test('hazardAdvice: sicher drüber, sicher davor, Vorlage', () => {
  const clubs = [
    { name: 'Driver', min: 190, max: 215 },
    { name: 'Holz 5', min: 165, max: 185 },
    { name: 'Eisen 7', min: 120, max: 135 },
    { name: 'Eisen 9', min: 100, max: 112 },
    { name: 'PW', min: 85, max: 98 }
  ];
  // Nach Entfernung sortiert wie in holeDistances: Vorlage 105, Bunker 150, Wasser 205
  const [layup, bunker, water] = G.hazardAdvice(clubs, [
    { t: 'layup', d: 105 }, { t: 'bunker', d: 150 }, { t: 'water', d: 205 }
  ], 300);
  assert.equal(layup.fit.name, 'Eisen 9');
  assert.equal(bunker.carry.name, 'Holz 5');  // min 165 ≥ 160
  assert.equal(bunker.lay.name, 'Eisen 7');   // max 135 ≤ 140
  assert.equal(water.carry, null);            // 215 nötig – Driver-Minimum 190 reicht nicht sicher
  assert.equal(water.lay.name, 'Holz 5');     // max 185 ≤ 195
  // Hindernisse am Grün und ganz nah werden ausgelassen
  assert.deepEqual(G.hazardAdvice(clubs, [{ t: 'bunker', d: 20 }, { t: 'bunker', d: 145 }], 150), []);
  assert.deepEqual(G.hazardAdvice([], [{ t: 'bunker', d: 100 }], 200), []);
});

test('hazardAdvice: Hindernisse außer Reichweite werden ausgelassen', () => {
  const clubs = [{ name: 'Driver', min: 190, max: 220 }, { name: 'Eisen 7', min: 120, max: 135 }];
  assert.deepEqual(G.hazardAdvice(clubs, [{ t: 'water', d: 280 }, { t: 'layup', d: 310 }], 420), []);
  assert.equal(G.hazardAdvice(clubs, [{ t: 'bunker', d: 225 }], 420).length, 1);
});
