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
