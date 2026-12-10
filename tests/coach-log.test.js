const test = require('node:test');
const assert = require('node:assert');
const { coachLogSanitize, coachLogAdd, coachLogAddRec, coachLogUpsertCourse, coachLogEffect, COACH_LOG_MAX } = require('../js/coach-log.js');
const { coachTrendMetrics, coachFmt } = require('../js/coach.js');

const AREAS = [
  { key: 'threePutts', label: '3-Putts', lowerBetter: true, step: 0.6, fmt: v => coachFmt(v), unit: '3-Putts pro Runde' },
  { key: 'fw', label: 'Abschlag', lowerBetter: false, step: 8, fmt: v => `${Math.round(v)} %`, unit: 'Fairways' }
];

// 18 Löcher, Par 4, threes = Anzahl 3-Putts
function round(date, threes) {
  return { date, h: Array.from({ length: 18 }, (_, i) => ({ par: 4, s: 5, p: i < threes ? 3 : 2, fw: 'hit' })) };
}

test('Coach-Verlauf: ungültige Einträge fallen weg', () => {
  const log = coachLogSanitize([
    { k: 'rec', d: '2026-11-02', topic: 'putting', chal: 'puttking' },
    { k: 'rec', d: '2026-11-02', topic: 'zaubern' },
    { k: 'take', d: '2026-11-03', kind: 'plan', name: '<b>Mein Plan</b>', topic: 'putting', from: 1 },
    { k: 'take', d: '2026-11-03', kind: 'x', name: 'A' },
    { k: 'end', d: 'gestern', kind: 'plan', name: 'A' },
    { k: 'course', d: '2026-11-04', rid: 'r1', b: 1, tips: 2, resets: -3 },
    'Unsinn'
  ]);
  assert.strictEqual(log.length, 3);
  assert.strictEqual(log[1].name, 'bMein Plan/b');
  assert.strictEqual(log[1].from, 1);
  assert.strictEqual(log[2].resets, 0);
  assert.deepStrictEqual(coachLogSanitize(null), []);
});

test('Coach-Verlauf: höchstens 300 Einträge, neueste vorne', () => {
  let log = [];
  for (let i = 0; i < COACH_LOG_MAX + 5; i++) log = coachLogAdd(log, { k: 'end', d: '2026-11-01', kind: 'plan', name: `P${i}`, done: 1, total: 2 });
  assert.strictEqual(log.length, COACH_LOG_MAX);
  assert.strictEqual(log[0].name, `P${COACH_LOG_MAX + 4}`);
});

test('Coach-Verlauf: Empfehlung nur bei Änderung', () => {
  let log = coachLogAddRec([], 'putting', 'puttking', '2026-11-01');
  const same = coachLogAddRec(log, 'putting', 'puttking', '2026-11-02');
  assert.strictEqual(same, log);
  log = coachLogAddRec(log, 'tee', 'fairway', '2026-11-03');
  assert.strictEqual(log.length, 2);
  assert.strictEqual(log[0].topic, 'tee');
});

test('Coach-Verlauf: Runde wird aktualisiert, nicht doppelt', () => {
  let log = coachLogUpsertCourse([], { d: '2026-11-04', rid: 'r1', b: 1, tips: 1 });
  log = coachLogUpsertCourse(log, { d: '2026-11-05', rid: 'r1', b: 1, tips: 3, resets: 1 });
  assert.strictEqual(log.length, 1);
  assert.strictEqual(log[0].tips, 3);
  assert.strictEqual(log[0].d, '2026-11-04');
  const same = coachLogUpsertCourse(log, { d: '2026-11-04', rid: 'r1', b: 1, tips: 3, resets: 1 });
  assert.strictEqual(same, log);
});

test('Coach-Verlauf: Wirkung vorher gegen nachher', () => {
  const before = [round('2026-09-01', 3), round('2026-09-08', 3), round('2026-09-15', 3)];
  const since = '2026-10-01';
  // Zu wenige Runden danach
  const wait = coachLogEffect([...before, round('2026-10-05', 1)], 'putting', since, coachTrendMetrics, AREAS);
  assert.strictEqual(wait.state, 'wait');
  assert.strictEqual(wait.after, 1);
  // Deutlich weniger 3-Putts
  const after = [round('2026-10-05', 1), round('2026-10-12', 1), round('2026-10-19', 0)];
  const eff = coachLogEffect([...before, ...after], 'putting', since, coachTrendMetrics, AREAS);
  assert.strictEqual(eff.state, 'better');
  assert.strictEqual(eff.before, '3');
  // Gleich geblieben
  const flat = coachLogEffect([...before, round('2026-10-05', 3), round('2026-10-12', 3), round('2026-10-19', 3)], 'putting', since, coachTrendMetrics, AREAS);
  assert.strictEqual(flat.state, 'same');
  // Ohne Runden davor kein Vergleich
  assert.strictEqual(coachLogEffect(after, 'putting', since, coachTrendMetrics, AREAS).state, 'none');
});
