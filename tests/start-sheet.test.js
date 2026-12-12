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
