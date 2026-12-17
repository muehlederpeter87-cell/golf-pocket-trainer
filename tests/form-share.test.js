'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/form-share.js');

const agg = { rounds: 8, toPar18: 12.345, putts18: 31.66, fwPct: 52.4, girPct: 33.3, udPct: null, pen18: 1.25 };

test('Zusammenfassung fürs Profil: Form, Trend und Hauptwerte gerundet', () => {
  const p = F.fsBuildPayload({ value: 72.4, weekAgo: 66.8, status: 'In Form' }, agg, '2026-12-17');
  assert.deepEqual(p, { v: 1, at: '2026-12-17', f: 72, fd: 5, fs: 'In Form', n: 8, st: { toPar: 12.3, putts: 31.7, fw: 52, gir: 33, pen: 1.3 } });
  // ohne Runden: nur die Form
  assert.deepEqual(F.fsBuildPayload({ value: 40, weekAgo: null, status: 'Im Aufbau' }, null, '2026-12-17'), { v: 1, at: '2026-12-17', f: 40, fs: 'Im Aufbau' });
});

test('Daten eines Freundes prüfen', () => {
  assert.equal(F.fsSanitize(null), null);
  assert.equal(F.fsSanitize({ at: '2026-12-17' }), null);
  const s = F.fsSanitize({ at: '2026-12-17', f: 72, fd: -3, fs: 'In Form', n: 10, st: { toPar: 8.4, putts: 999, fw: 50, evil: 1 } });
  assert.deepEqual(s, { at: '2026-12-17', f: 72, fd: -3, fs: 'In Form', n: 10, st: { toPar: 8.4, fw: 50 } });
  assert.equal(F.fsSanitize({ f: 'x', st: 'y' }), null);
});

test('Vergleich: besser je Richtung, Golf-Form oben', () => {
  const me = { f: 60, st: { toPar: 10.2, putts: 32, fw: 55, gir: 30 } };
  const him = { f: 72, st: { toPar: 8.4, putts: 33.5, fw: 55, pen: 1 } };
  const rows = F.fsCompareRows(me, him);
  assert.deepEqual(rows.map(r => [r.k, r.better]), [['form', 'him'], ['toPar', 'him'], ['putts', 'me'], ['fw', null], ['gir', null], ['pen', null]]);
  assert.equal(rows[1].me, '+10,2');
  assert.equal(rows[3].him, '55 %');
  assert.equal(rows[4].him, '–');
});

test('Kurze Zeile mit Trend', () => {
  assert.equal(F.fsFormLine({ f: 72, fs: 'In Form', fd: 5 }), 'Golf-Form 72 · In Form · ↑ 5');
  assert.equal(F.fsFormLine({ f: 30, fd: -4 }), 'Golf-Form 30 · ↓ 4');
  assert.equal(F.fsFormLine({ f: 50, fd: 0 }), 'Golf-Form 50');
  assert.equal(F.fsFormLine(null), '');
  assert.equal(F.fsFormat('par', 0), '±0');
  assert.equal(F.fsFormat('par', -1.5), '−1,5');
});

test('Mindestmenge je Wert, Netto und Rundenzeitraum im Profil', () => {
  const a = { rounds: 2, holes: 27, toPar18: 14, puttHoles: 18, putts18: 33, fwHoles: 20, fwPct: 40, girHoles: 27, girPct: 25, scrambleTry: 6, udPct: 50, pen18: 2 };
  const p = F.fsBuildPayload(null, a, '2026-12-17', { net: -1.04, from: '2026-05-01', to: '2026-12-10' });
  assert.deepEqual(p.st, { toPar: 14, net: -1, fw: 40, gir: 25, pen: 2 });
  assert.equal(p.r0, '2026-05-01');
  assert.equal(p.r1, '2026-12-10');
  const s = F.fsSanitize({ ...p, st: { ...p.st, net: -99 } });
  assert.equal(s.st.net, undefined);
  assert.equal(s.r0, '2026-05-01');
});

test('Rundenauswahl: höchstens 10, nur letzte 12 Monate', () => {
  const rounds = ['2026-12-10', '2026-11-01', '2026-01-02', '2025-12-17', '2025-12-16'].map(date => ({ date }));
  assert.deepEqual(F.fsWindowRounds(rounds, '2026-12-17').map(r => r.date), ['2026-12-10', '2026-11-01', '2026-01-02', '2025-12-17']);
  const many = Array.from({ length: 14 }, (_, i) => ({ date: `2026-10-${String(20 - i).padStart(2, '0')}` }));
  assert.equal(F.fsWindowRounds(many, '2026-12-17').length, 10);
});

test('Netto über Par: Vorgabe anteilig, nur Runden mit Vorgabe', () => {
  assert.equal(F.fsNetPer18([{ toPar: 20, played: 18, ch: 18 }, { toPar: 30, played: 18, ch: null }]), 2);
  assert.equal(F.fsNetPer18([{ toPar: 10, played: 9, ch: 18 }, { toPar: 12, played: 18, ch: 14 }]), (1 + -2) / 27 * 18);
  assert.equal(F.fsNetPer18([{ toPar: 10, played: 9, ch: 18 }]), null);
});

test('Rangliste: Richtung, gleiche Plätze, Balken, ohne Wert', () => {
  const e = [
    { id: 'me', name: 'Du', me: true, s: { f: 60, st: { putts: 32 } } },
    { id: 'a', name: 'Anna', s: { f: 72, st: { putts: 30, fw: 50 } } },
    { id: 'b', name: 'Ben', s: { f: 60, st: {} } },
    { id: 'c', name: 'Carl', s: null }
  ];
  const form = F.fsRanking(e, 'form');
  assert.deepEqual(form.rows.map(r => [r.id, r.rank, r.bar]), [['a', 1, 100], ['me', 2, 30], ['b', 2, 30]]);
  assert.equal(form.myRank, 2);
  assert.deepEqual(form.none, ['Carl']);
  const putts = F.fsRanking(e, 'putts');
  assert.deepEqual(putts.rows.map(r => [r.id, r.text]), [['a', '30,0'], ['me', '32,0']]);
  assert.deepEqual(putts.none, ['Ben', 'Carl']);
  assert.equal(F.fsRanking(e, 'fw').myRank, null);
  assert.equal(F.fsRanking(e, 'nope').count, 0);
});

test('Dein Flight in der Statistik: Kurzfassung und Handicap-Rangliste', () => {
  const rows = [1, 2, 3, 4, 5].map(i => ({ id: `x${i}`, me: i === 5 }));
  assert.deepEqual(F.fsCompactRows(rows, 3).map(r => r.id), ['x1', 'x2', 'x3', 'x5']);
  assert.deepEqual(F.fsCompactRows(rows.slice(0, 3), 3).map(r => r.id), ['x1', 'x2', 'x3']);
  const rk = F.fsHcpRanking([{ id: 'me', name: 'Du', me: true, hi: 12.4 }, { id: 'a', name: 'Anna', hi: 8.1 }, { id: 'b', name: 'Ben', hi: -1.2 }, { id: 'c', name: 'Carl', hi: null }]);
  assert.deepEqual(rk.rows.map(r => [r.id, r.text]), [['b', '+1,2'], ['a', '8,1'], ['me', '12,4']]);
  assert.equal(rk.myRank, 3);
  assert.deepEqual(rk.none, ['Carl']);
});

test('Deine Zahlen im Flight: Durchschnitt ohne mich und Trend je Richtung', () => {
  const e = [{ me: true, s: { st: { putts: 30 } } }, { s: { st: { putts: 32, fw: 50 } } }, { s: { st: { putts: 33 } } }, { s: null }];
  assert.equal(F.fsFlightAvg(e, 'putts'), 32.5);
  assert.equal(F.fsFlightAvg(e, 'gir'), null);
  assert.deepEqual(F.fsTrend('putts', 31.2, 32.5), { d: 31.2 - 32.5, better: true, text: '↓ 1,3' });
  assert.equal(F.fsTrend('fw', 55, 50).better, true);
  assert.equal(F.fsTrend('fw', 55, 50).text, '↑ 5 %');
  assert.equal(F.fsTrend('toPar', 6.4, 5.1).better, false);
  assert.equal(F.fsTrend('fw', 50.4, 50), null);
  assert.equal(F.fsTrend('putts', 31, undefined), null);
});
