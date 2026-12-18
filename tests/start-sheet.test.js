// Tests für das Start-Fenster (reine Funktionen, v4.141.0). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/start-sheet.js');
const T = require('../js/session-timer.js');

test('Dauer aus dem Text lesen', () => {
  assert.equal(S.startSheetDurationMin('45 Min.'), 45);
  assert.equal(S.startSheetDurationMin('ca. 90 Minuten'), 90);
  assert.equal(S.startSheetDurationMin(''), 45);
  assert.equal(S.startSheetDurationMin(undefined, 30), 30);
});

test('Drill-Bezug passt zum Verlaufseintrag und lässt sich zurücklesen', () => {
  const ref = S.startSheetDrillRef('drill-putt-gate', '2026-12-12');
  assert.equal(ref, 'drill-drill-putt-gate@2026-12-12');
  assert.equal(S.startSheetDrillIdFromRef(ref), 'drill-putt-gate');
  assert.equal(S.startSheetDrillIdFromRef('checkin-2026-12-12'), null);
  assert.equal(S.startSheetDrillIdFromRef(''), null);
});

test('Beschriftung des Start-Knopfs', () => {
  assert.equal(S.startSheetPrimaryLabel('challenge'), 'Einheit starten');
  assert.equal(S.startSheetPrimaryLabel('challenge', { started: true }), 'Weiter trainieren');
  assert.equal(S.startSheetPrimaryLabel('drill'), 'Drill starten');
  assert.equal(S.startSheetPrimaryLabel('drill', { doneToday: true }), 'Nochmal trainieren');
  assert.equal(S.startSheetPrimaryLabel('drill', { running: true, doneToday: true }), 'Weiter trainieren');
});

test('Timer akzeptiert Drills', () => {
  const t = T.sanitizeSessionTimer({ kind: 'drill', ref: 'drill-x@2026-12-12', startedAt: 1000, plannedMin: 10 });
  assert.equal(t.kind, 'drill');
  assert.equal(t.plannedMin, 10);
  assert.equal(T.sanitizeSessionTimer({ kind: 'foo', ref: 'x', startedAt: 1000 }), null);
});

// v4.238.0: Aufwärmen als Training
test('Aufwärmen: Timer-Bezug hin und zurück', () => {
  assert.equal(S.startSheetWarmupRef('round15', '2026-12-18'), 'warmup-round15@2026-12-18');
  assert.equal(S.startSheetWarmupKeyFromRef('warmup-round15@2026-12-18'), 'round15');
  assert.equal(S.startSheetWarmupKeyFromRef('drill-x@2026-12-18'), null);
  assert.equal(S.startSheetWarmupKeyFromRef('warmup-round15'), null);
});

test('Aufwärmen: aktuelle Phase, Zeit bis zur nächsten und Ende', () => {
  const phases = [{ startMin: 0, endMin: 3 }, { startMin: 3, endMin: 6 }, { startMin: 6, endMin: 10 }];
  assert.deepEqual(S.startSheetWarmupState(phases, 10, 0), { idx: 0, untilNext: 180, done: false });
  assert.deepEqual(S.startSheetWarmupState(phases, 10, 200000), { idx: 1, untilNext: 160, done: false });
  assert.deepEqual(S.startSheetWarmupState(phases, 10, 9.5 * 60000), { idx: 2, untilNext: 30, done: false });
  assert.equal(S.startSheetWarmupState(phases, 10, 600000).done, true);
  assert.equal(S.startSheetWarmupState(phases, 10, 600000).idx, 3);
});
