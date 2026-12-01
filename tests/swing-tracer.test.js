// Tests für die Flugkurve. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/swing-tracer.js');

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const S = { x: 0.5, y: 0.9, t: 2.0 };
const A = { x: 0.55, y: 0.2, t: 3.5 };
const E = { x: 0.62, y: 0.6, t: 5.0 };

test('Kurve läuft genau durch Abflug, höchsten Punkt und Landung', () => {
  const k = T.tracerApexParam(S, A, E);
  assert.ok(k > 0.15 && k < 0.85);
  const c = T.tracerControl(S, A, E, k);
  const at = u => T.tracerPointAt(S, c, E, u);
  assert.ok(near(at(0).x, S.x) && near(at(0).y, S.y));
  assert.ok(near(at(k).x, A.x) && near(at(k).y, A.y));
  assert.ok(near(at(1).x, E.x) && near(at(1).y, E.y));
});

test('Fortschritt folgt den Zeiten der Punkte', () => {
  const pts = [S, A, E];
  const k = T.tracerApexParam(S, A, E);
  assert.equal(T.tracerProgress(pts, 1.5), null);
  assert.equal(T.tracerProgress(pts, 2.0), 0);
  assert.ok(near(T.tracerProgress(pts, 3.5), k));
  assert.equal(T.tracerProgress(pts, 5.0), 1);
  assert.equal(T.tracerProgress(pts, 9), 1);
  // Alle Punkte im selben Videobild: gleichmäßig in 2,5 s
  const same = [S, { ...A, t: 2 }, { ...E, t: 2 }];
  assert.ok(near(T.tracerProgress(same, 3.25), 0.5));
  assert.equal(T.tracerProgress([S, A], 3), null);
});

test('Pfad bis zum aktuellen Fortschritt', () => {
  const pts = [S, A, E];
  assert.deepEqual(T.tracerPath(pts, null), []);
  const full = T.tracerPath(pts, 1, 40);
  assert.equal(full.length, 41);
  assert.ok(near(full[40].x, E.x) && near(full[40].y, E.y));
  const half = T.tracerPath(pts, 0.5, 40);
  assert.equal(half.length, 21);
  // höchster Punkt der Kurve liegt nicht über dem angetippten (die Kurve überschießt nicht stark)
  const minY = Math.min(...full.map(p => p.y));
  assert.ok(minY > A.y - 0.05);
});
