// Tests für den Trainings-Timer (reine Funktionen). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/session-timer.js');

test('Zeit formatieren', () => {
  assert.equal(T.sessionTimerFormat(0), '0:00');
  assert.equal(T.sessionTimerFormat(754000), '12:34');
  assert.equal(T.sessionTimerFormat(3725000), '1:02:05');
  assert.equal(T.sessionTimerFormat(-5), '0:00');
});

test('Grenze: doppelte Planzeit, 30 bis 180 Minuten', () => {
  assert.equal(T.sessionTimerLimitMin(45), 90);
  assert.equal(T.sessionTimerLimitMin(10), 30);
  assert.equal(T.sessionTimerLimitMin(120), 180);
  assert.equal(T.sessionTimerLimitMin(undefined), 90);
});

test('Timer-Stand bereinigen', () => {
  assert.equal(T.sanitizeSessionTimer(null), null);
  assert.equal(T.sanitizeSessionTimer({ kind: 'party', ref: 'x', startedAt: 1 }), null);
  assert.equal(T.sanitizeSessionTimer({ kind: 'checkin', ref: '', startedAt: 1 }), null);
  assert.equal(T.sanitizeSessionTimer({ kind: 'checkin', ref: 'x', startedAt: 'nope' }), null);
  const s = T.sanitizeSessionTimer({ kind: 'challenge', ref: 'c|3', day: 3, label: 'Tag 3', plannedMin: '30', startedAt: 1000 });
  assert.deepEqual(s, { kind: 'challenge', ref: 'c|3', day: 3, label: 'Tag 3', plannedMin: 30, startedAt: 1000 });
  assert.equal(T.sanitizeSessionTimer({ kind: 'checkin', ref: 'x', startedAt: 1 }).plannedMin, 45);
});

test('Gezählte Minuten: echte Zeit, nach Ablauf die Planzeit', () => {
  const st = { kind: 'checkin', ref: 'x', plannedMin: 45, startedAt: 0 };
  assert.deepEqual(T.sessionTimerResolve(st, 38 * 60000 + 20000), { elapsedMs: 38 * 60000 + 20000, expired: false, countMin: 38 });
  const late = T.sessionTimerResolve(st, 5 * 3600000);
  assert.equal(late.expired, true);
  assert.equal(late.countMin, 45);
  assert.equal(late.elapsedMs, 90 * 60000);
  assert.equal(T.sessionTimerResolve(st, -1000).elapsedMs, 0);
});

test('Activity-Text mit gemessener Zeit', () => {
  assert.equal(T.sessionTimerDetail('45 Min. · Range', 38), '45 Min. · Range · 38 Min. trainiert');
  assert.equal(T.sessionTimerDetail('45 Min. · Range · 38 Min. trainiert', 41), '45 Min. · Range · 41 Min. trainiert');
  assert.equal(T.sessionTimerDetail(undefined, 5), ' · 5 Min. trainiert');
});
