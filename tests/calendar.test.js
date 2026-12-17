// Tests für die reine Kalender-Logik (Monatsansicht, Termine, .ics-Export). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calendar.js');

test('Datum prüfen und rechnen', () => {
  assert.equal(C.calIsValidIso('2026-12-08'), true);
  assert.equal(C.calIsValidIso('2026-02-30'), false);
  assert.equal(C.calIsValidIso('8.12.2026'), false);
  assert.equal(C.calIsoAddDays('2026-12-31', 1), '2027-01-01');
  assert.equal(C.calIsoAddDays('2026-03-01', -1), '2026-02-28');
  assert.equal(C.calWeekdayIdx('2026-12-07'), 0); // Montag
  assert.equal(C.calWeekdayIdx('2026-12-13'), 6); // Sonntag
  assert.equal(C.calShiftMonthKey('2026-12', 1), '2027-01');
  assert.equal(C.calShiftMonthKey('2026-01', -1), '2025-12');
});

test('Monatsansicht in ganzen Wochen ab Montag', () => {
  const grid = C.calMonthGrid('2026-12'); // 1.12.2026 ist ein Dienstag
  assert.equal(grid.length % 7, 0);
  assert.equal(grid[0].iso, '2026-11-30');
  assert.equal(grid[0].inMonth, false);
  assert.equal(grid[1].iso, '2026-12-01');
  assert.equal(grid[grid.length - 1].iso, '2027-01-03');
  assert.equal(grid.filter(c => c.inMonth).length, 31);
  const feb = C.calMonthGrid('2027-02'); // beginnt Montag, endet Sonntag
  assert.equal(feb.length, 28);
});

test('Termine bereinigen', () => {
  const list = C.sanitizePlannedEvents([
    { id: 'eabc', date: '2026-12-10', time: '14:30', type: 'round', title: '  Runde  mit Max ', place: 'GC Test', note: 'x', done: false },
    { id: 'eabc', date: '2026-12-11', type: 'training' },            // doppelte ID
    { id: 'edef', date: '2026-12-09', time: '25:00', type: 'training' }, // ungültige Zeit -> ohne Zeit
    { id: 'eghi', date: '2026-13-01', type: 'training' },            // ungültiges Datum
    { id: 'ejkl', date: '2026-12-09', type: 'party' },               // unbekannte Art
    'kaputt'
  ]);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'edef');
  assert.equal(list[0].time, '');
  assert.equal(list[0].title, 'Training');
  assert.equal(list[1].title, 'Runde mit Max');
  assert.deepEqual(C.sanitizePlannedEvents(null), []);
});

test('Wöchentliche Serie', () => {
  let n = 0;
  const base = { date: '2026-12-28', time: '', type: 'training', title: 'Range', place: '', note: '', done: false };
  const one = C.calExpandSeries(base, 0, () => `x${n++}`);
  assert.equal(one.length, 1);
  assert.equal(one[0].series, '');
  const four = C.calExpandSeries(base, 4, () => `x${n++}`);
  assert.deepEqual(four.map(e => e.date), ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18']);
  assert.ok(four.every(e => e.series && e.series === four[0].series));
  assert.equal(new Set(four.map(e => e.id)).size, 4);
});

test('.ics-Export', () => {
  const ics = C.calIcsText([
    { uid: 'e1', date: '2026-12-10', time: '22:30', minutes: 120, title: 'Runde; mit, Max', place: 'GC Test', note: 'Zeile1\nZeile2' },
    { uid: 'e2', date: '2026-12-11', time: '', title: 'Turnier' }
  ], '20261208T100000Z');
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261210T223000\r\n/);
  assert.match(ics, /DTEND:20261211T003000\r\n/); // über Mitternacht
  assert.match(ics, /SUMMARY:Runde\\; mit\\, Max\r\n/);
  assert.match(ics, /DESCRIPTION:Zeile1\\nZeile2\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261211\r\nDTEND;VALUE=DATE:20261212\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  const long = C.calIcsFold(`SUMMARY:${'a'.repeat(100)}`);
  assert.ok(long.split('\r\n').every(l => l.length <= 74));
});

test('Trainingsplan eines Termins bereinigen', () => {
  assert.equal(C.calSanitizePlan(null), null);
  assert.equal(C.calSanitizePlan({ f: ['quatsch'] }), null);
  assert.deepEqual(C.calSanitizePlan({ f: ['shortgame', 'putting', 'driver'], p: 'green', m: 45 }), { f: ['shortgame', 'putting'], p: 'green', m: 45 });
  assert.deepEqual(C.calSanitizePlan({ f: ['mix', 'driver'], p: 'mond', m: 7 }), { f: ['mix'], p: 'both', m: 60 });
  const ev = C.sanitizePlannedEvents([{ id: 'e1', date: '2026-12-10', type: 'round', plan: { f: ['driver'] } }, { id: 'e2', date: '2026-12-10', type: 'training', plan: { f: ['driver'], p: 'range', m: 30 } }]);
  assert.equal(ev[0].plan, null); // nur Trainings haben einen Plan
  assert.deepEqual(ev[1].plan, { f: ['driver'], p: 'range', m: 30 });
});

const W0 = [0, 0, 0, 0, 0, 0, 0, 0];
const W3 = [0, 0, 0, 0, 0, 1, 1, 1];

test('Vorschlag aus den Runden: schwächster Bereich zuerst', () => {
  const s = C.calSuggestTraining([
    { key: 'tee', level: 20, sg: null, weeks: W3 },
    { key: 'approach', level: 21, sg: null, weeks: W3 },
    { key: 'short', level: 30, sg: null, weeks: W3 },
    { key: 'putting', level: 19, sg: null, weeks: W3 }
  ], 18.4);
  assert.equal(s.basis, 'rounds');
  assert.equal(s.primary.key, 'short');
  assert.equal(s.secondary, null); // Rest liegt nah am Handicap
  assert.deepEqual(s.plan, { f: ['shortgame'], p: 'green', m: 60 });
});

test('Vorschlag: lange nicht trainierter Bereich kommt dazu', () => {
  const s = C.calSuggestTraining([
    { key: 'tee', level: 26, sg: null, weeks: W0 },
    { key: 'approach', level: 21, sg: null, weeks: W3 },
    { key: 'short', level: 30, sg: null, weeks: W3 },
    { key: 'putting', level: 19, sg: null, weeks: W3 }
  ], 18.4);
  assert.deepEqual(s.ranked.slice(0, 2).map(x => x.key), ['short', 'tee']);
  assert.equal(s.secondary.key, 'tee');
  assert.deepEqual(s.plan, { f: ['shortgame', 'driver'], p: 'both', m: 60 });
});

test('Vorschlag mit Strokes Gained', () => {
  const s = C.calSuggestTraining([
    { key: 'tee', level: 30, sg: -1.0, weeks: W3 },
    { key: 'approach', level: 20, sg: -4.5, weeks: W3 },
    { key: 'short', level: 20, sg: -1.2, weeks: W3 },
    { key: 'putting', level: 20, sg: -3.0, weeks: W3 }
  ], 18);
  assert.equal(s.basis, 'sg');
  assert.equal(s.primary.key, 'approach');
  assert.equal(s.secondary.key, 'putting');
  assert.deepEqual(s.plan.f, ['irons', 'putting']);
});

test('Vorschlag ohne Runden: nach Training', () => {
  const s = C.calSuggestTraining([
    { key: 'tee', level: null, sg: null, weeks: [1, 1, 1, 1, 1, 1, 1, 1] },
    { key: 'approach', level: null, sg: null, weeks: W3 },
    { key: 'short', level: null, sg: null, weeks: [0, 0, 0, 0, 1, 0, 0, 0] },
    { key: 'putting', level: null, sg: null, weeks: W3 }
  ], null);
  assert.equal(s.basis, 'training');
  assert.equal(s.primary.key, 'short');
  assert.deepEqual(s.plan.f[0], 'shortgame');
});

test('Vorbereitung auf ein Turnier: Phasen rückwärts vom Termin', () => {
  const weak = { f: ['irons'], p: 'range' };
  // Turnier am Samstag, 19.12.; heute 10.12.; 14 Tage gewünscht, aber erst ab heute möglich
  const plan = C.calBuildPrepPlan('2026-12-19', '2026-12-10', 14, 3, weak);
  assert.ok(plan.length >= 3);
  assert.equal(plan[plan.length - 1].date, '2026-12-18');
  assert.equal(plan[plan.length - 1].phase, 'final');
  assert.equal(plan[plan.length - 1].plan.m, 30);
  assert.ok(plan.every(x => x.date >= '2026-12-10' && x.date < '2026-12-19'));
  assert.equal(new Set(plan.map(x => x.date)).size, plan.length);
  assert.deepEqual(plan.map(x => x.date), [...plan.map(x => x.date)].sort());
  // Mehr als 7 Tage vorher: Schwächen, sonst Kurzspiel
  plan.forEach(x => {
    if (x.date <= '2026-12-11') assert.equal(x.phase, 'tech');
    else if (x.date < '2026-12-18') assert.equal(x.phase, 'short');
  });
  assert.deepEqual(plan.find(x => x.phase === 'tech').plan, { f: ['irons'], p: 'range', m: 60 });
});

test('Vorbereitung: Anzahl nach Zeitraum und Einheiten pro Woche', () => {
  const full = C.calBuildPrepPlan('2027-01-30', '2027-01-01', 21, 3, null);
  assert.equal(full.length, 9);
  assert.equal(full[0].date >= '2027-01-09', true);
  assert.equal(full.filter(x => x.phase === 'tech').length > 0, true);
  assert.deepEqual(full[0].plan.f, ['mix']); // ohne Schwächen: Allround
  assert.equal(C.calBuildPrepPlan('2027-01-30', '2027-01-01', 7, 2, null).length, 2);
  // Termin morgen: nur noch heute locker; Termin heute oder vorbei: nichts
  assert.deepEqual(C.calBuildPrepPlan('2027-01-02', '2027-01-01', 14, 3, null).map(x => x.phase), ['final']);
  assert.deepEqual(C.calBuildPrepPlan('2027-01-01', '2027-01-01', 14, 3, null), []);
});

test('Termine bereinigen: Vorbereitung nur bei Training', () => {
  const list = C.sanitizePlannedEvents([
    { id: 'ea1', date: '2026-12-18', type: 'training', prep: 'eturnier' },
    { id: 'ea2', date: '2026-12-18', type: 'round', prep: 'eturnier' },
    { id: 'ea3', date: '2026-12-18', type: 'training', prep: 'kaputt!' }
  ]);
  assert.deepEqual(list.map(e => e.prep), ['eturnier', '', '']);
});

test('Rückblick: besser als der Schnitt, trainierter Bereich hervorgehoben', () => {
  const r = C.calPrepReview({ toPar18: 14, fw: 50, gir: 22, ud: 40, putts: 31 }, { toPar18: 17.2, fw: 48, gir: 20, ud: 28, putts: 34 }, ['short', 'putting'], 4, 4);
  assert.equal(r.tone, 'good');
  assert.match(r.verdict, /^3,2 Schläge besser/);
  assert.match(r.verdict, /Kurzspiel und Putten waren stärker/);
  assert.match(r.verdict, /Alle Einheiten geschafft/);
  const by = Object.fromEntries(r.areas.map(a => [a.key, a]));
  assert.equal(by.short.trend, 'up');
  assert.equal(by.putting.trend, 'up');   // weniger Putts = besser
  assert.equal(by.tee.trend, 'same');      // +2 Prozentpunkte: kein spürbarer Unterschied
  assert.equal(by.short.focus, true);
  assert.equal(by.tee.focus, false);
});

test('Rückblick: schlechter, ohne Vergleich, wenige Einheiten', () => {
  const bad = C.calPrepReview({ toPar18: 20, fw: 40, gir: 20, ud: 20, putts: 36 }, { toPar18: 16, fw: 40, gir: 20, ud: 30, putts: 33 }, ['short'], 1, 4);
  assert.equal(bad.tone, 'bad');
  assert.match(bad.verdict, /Kurzspiel lief schlechter/);
  assert.match(bad.verdict, /1 von 4 Einheiten/);
  const first = C.calPrepReview({ toPar18: 20, fw: null, gir: null, ud: null, putts: 33 }, null, [], 2, 3);
  assert.equal(first.tone, 'neutral');
  assert.equal(first.scoreDelta, null);
  assert.ok(first.areas.every(a => a.trend === null));
  const even = C.calPrepReview({ toPar18: 16.4, fw: 40, gir: 20, ud: 30, putts: 33 }, { toPar18: 16, fw: 40, gir: 20, ud: 30, putts: 33 }, [], 3, 4);
  assert.match(even.verdict, /^Genau auf deinem Schnitt\.$/);
});

test('Rückblick: Aufzählung mit Komma', () => {
  const r = C.calPrepReview({ toPar18: 10, fw: 60, gir: 40, ud: 50, putts: 30 }, { toPar18: 16, fw: 40, gir: 20, ud: 30, putts: 34 }, ['tee', 'short', 'putting'], 3, 3);
  assert.match(r.verdict, /Besonders Abschlag, Kurzspiel und Putten waren stärker/);
});

test('Eigener Plan (v4.122.0): bereinigen', () => {
  assert.equal(C.calSanitizeOwnPlan(null), null);
  assert.equal(C.calSanitizeOwnPlan({ id: 'x1', start: '2026-12-10', f: ['putting'], slots: [{ wd: 1 }] }), null); // falsche ID
  assert.equal(C.calSanitizeOwnPlan({ id: 'p1', start: '2026-12-10', f: [], slots: [{ wd: 1 }] }), null); // kein Schwerpunkt
  const p = C.calSanitizeOwnPlan({ id: 'p1', name: '  Winter  ', start: '2026-12-10', f: ['putting', 'driver', 'irons'], weeks: 5,
    slots: [{ wd: 5, p: 'green', m: 45 }, { wd: 1, p: 'mond', m: 7 }, { wd: 5 }, { wd: 9 }], free: false });
  assert.equal(p.name, 'Winter');
  assert.deepEqual(p.f, ['putting', 'driver']);
  assert.equal(p.weeks, 4); // 5 Wochen gibt es nicht
  assert.deepEqual(p.slots, [{ wd: 1, p: 'both', m: 60 }, { wd: 5, p: 'green', m: 45 }]); // doppelter Tag und Unsinn raus, sortiert
  assert.equal(p.free, false);
});

test('Eigener Plan: Termine an festen Wochentagen, Challenge-Tage frei', () => {
  // 2026-12-07 ist ein Montag; Di (1) und Sa (5), 2 Wochen
  const slots = [{ wd: 1, p: 'range', m: 60 }, { wd: 5, p: 'green', m: 45 }];
  const list = C.calBuildOwnPlan('2026-12-07', 2, slots, []);
  assert.deepEqual(list.map(x => [x.date, x.slot, x.week]), [['2026-12-08', 0, 1], ['2026-12-12', 1, 1], ['2026-12-15', 0, 2], ['2026-12-19', 1, 2]]);
  // Start mitten in der Woche: nur die Tage ab dem Start
  assert.equal(C.calBuildOwnPlan('2026-12-10', 1, slots, []).length, 2); // Sa 12. und Di 15.
  // Challenge am Di 8.: rutscht auf Mi 9.
  const moved = C.calBuildOwnPlan('2026-12-07', 1, slots, ['2026-12-08']);
  assert.equal(moved[0].date, '2026-12-09');
  assert.equal(moved[0].clash, false);
  // Kein freier Tag in Reichweite: bleibt und ist markiert
  const stuck = C.calBuildOwnPlan('2026-12-07', 1, slots, ['2026-12-08', '2026-12-09', '2026-12-10']);
  assert.equal(stuck[0].date, '2026-12-08');
  assert.equal(stuck[0].clash, true);
});

test('Termine eines eigenen Plans behalten ihre Plan-ID', () => {
  const ev = C.sanitizePlannedEvents([{ id: 'e1', date: '2026-12-08', type: 'training', own: 'p1', plan: { f: ['putting'], p: 'green', m: 60 } }, { id: 'e2', date: '2026-12-09', type: 'round', own: 'p1' }]);
  assert.equal(ev[0].own, 'p1');
  assert.equal(ev[1].own, '');
});

test('Vorschlag: Coach-Fokus steht vorne, Rangerster kommt dazu', () => {
  const areas = [
    { key: 'tee', level: 20, sg: null, weeks: W3 },
    { key: 'approach', level: 21, sg: null, weeks: W3 },
    { key: 'short', level: 30, sg: null, weeks: W3 },
    { key: 'putting', level: 19, sg: null, weeks: W3 }
  ];
  const s = C.calSuggestTraining(areas, 18.4, 'tee');
  assert.equal(s.primary.key, 'tee');
  assert.equal(s.primary.lead, true);
  assert.equal(s.secondary.key, 'short');
  assert.deepEqual(s.plan.f, ['driver', 'shortgame']);
  // ohne passenden Coach-Fokus wie bisher
  assert.equal(C.calSuggestTraining(areas, 18.4, 'course').primary.key, 'short');
});
