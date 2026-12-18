// Tests für den Abschlag aufs Logo (v4.233.0). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/tee-shot.js');

test('Drive-Weiten bleiben in ihren Bereichen', () => {
  for (let i = 0; i <= 100; i++) {
    for (let j = 0; j <= 10; j++) {
      const r = T.teeShotResult(i / 100, j / 10);
      assert.ok(Number.isInteger(r.meters));
      const range = { top: [15, 50], slice: [120, 180], good: [180, 300], monster: [300, 340] }[r.kind];
      assert.ok(range, `unbekannte Art ${r.kind}`);
      assert.ok(r.meters >= range[0] && r.meters <= range[1], `${r.kind} ${r.meters} m`);
    }
  }
});

test('Fehlschläge und Monster-Drives sind selten', () => {
  assert.equal(T.teeShotResult(0.01, 0.5).kind, 'top');
  assert.equal(T.teeShotResult(0.1, 0.5).kind, 'slice');
  assert.equal(T.teeShotResult(0.5, 0.5).kind, 'good');
  assert.equal(T.teeShotResult(0.99, 0.5).kind, 'monster');
});

test('Texte', () => {
  assert.match(T.teeShotText({ meters: 250, kind: 'good' }, false), /250 m/);
  assert.match(T.teeShotText({ meters: 310, kind: 'monster' }, true), /Neuer Rekord: 310 m/);
  assert.match(T.teeShotText({ meters: 30, kind: 'top' }, false), /Getoppt/);
});

test('Easter Egg erst bei 5 schnellen Tipps', () => {
  const now = 10000;
  assert.equal(T.teeShotIsCombo([now - 800, now - 600, now - 400, now - 200], now), false);
  assert.equal(T.teeShotIsCombo([now - 800, now - 600, now - 400, now - 200, now], now), true);
  assert.equal(T.teeShotIsCombo([now - T.TEE_COMBO_WINDOW_MS - 1, now - 600, now - 400, now - 200, now], now), false);
});
