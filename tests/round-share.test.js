const test = require('node:test');
const assert = require('node:assert/strict');
const { rsRoundSummary, rsShareList, rsRoundsToSend, rsFlipRound, rsFindDuplicate, rsDaysBetween } = require('../js/round-share.js');

const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';
const pars = [4, 4, 3, 5, 4, 4, 3, 5, 4];

// Peter (ich), Max (verbunden), Eva (nicht verbunden), Tom; Vierball: Peter+Eva gegen Max+Tom
function round(extra) {
  return {
    id: 'r1', date: '2026-12-10', course: 'Sterngartl', holes: 9, status: 'done', cur: 0,
    tee: { label: 'Gelb', cr: 35.5, slope: 125 }, si: [1, 3, 5, 7, 9, 2, 4, 6, 8], len: null, hi: 12.4,
    h: pars.map((par, i) => ({ par, s: par + (i % 2), p: 2, fw: 'hit', pen: 0, sand: null, ap: null, d1: null, cl: 'Driver', sh: [{ lat: 1, lon: 2 }] })),
    pl: [
      { n: 'Max', hi: 20.1, s: pars.map(p => p + 1) },
      { n: 'Eva', hi: 30, s: pars.map(p => p + 2) },
      { n: 'Tom', hi: 8, s: pars.map(p => p) }
    ],
    games: [{ id: 'g1', k: 'fourball', t: [0, 1, 0, 1], gross: false, from: 0, end: null }],
    ...extra
  };
}

test('Tage zwischen zwei Daten', () => {
  assert.equal(rsDaysBetween('2026-12-10', '2026-12-17'), 7);
  assert.equal(rsDaysBetween('2026-03-28', '2026-03-30'), 2);
});

test('Zusammenfassung für „Runden sehen“ ohne Details', () => {
  const x = rsRoundSummary(round());
  assert.equal(x.strokes, pars.reduce((a, b) => a + b, 0) + 4);
  assert.equal(x.toPar, 4);
  assert.equal(x.played, 9);
  assert.equal(x.with, 3);
  assert.equal(x.tee, 'Gelb');
  assert.deepEqual(x.par, pars);
  assert.equal(x.stb, null, 'Stableford nur bei 18 Loch');
  const p18 = [...pars, ...pars];
  const r18 = round({ holes: 18, tee: { label: 'Gelb', cr: 71, slope: 125 }, si: Array.from({ length: 18 }, (_, i) => i + 1), h: p18.map(par => ({ par, s: par })), pl: [] });
  assert.equal(typeof rsRoundSummary(r18).stb, 'number');
  assert.ok(!('h' in x) && !('pl' in x), 'keine Putts, GPS, Mitspieler-Scores');
});

test('Geteilt werden nur beendete Runden mit Score, neueste zuerst', () => {
  const list = rsShareList([
    round({ id: 'ra', date: '2026-05-01' }),
    round({ id: 'rb', date: '2026-07-01' }),
    round({ id: 'rc', status: 'active' }),
    round({ id: 'rd', h: pars.map(par => ({ par, s: null })) })
  ]);
  assert.deepEqual(list.map(x => x.id), ['rb', 'ra']);
  assert.equal(rsShareList(Array.from({ length: 80 }, (_, i) => round({ id: `r${i}` }))).length, 50);
});

test('Gesendet wird nur an verbundene Mitspieler mit Score, in den letzten 30 Tagen', () => {
  const friends = [{ n: 'max', uid: U1 }, { n: 'Tom', uid: U2 }, { n: 'Eva' }];
  const todo = rsRoundsToSend([round()], friends, {}, '2026-12-17');
  assert.deepEqual(todo.map(t => [t.uid, t.payload.idx]), [[U1, 1], [U2, 3]]);
  assert.deepEqual(todo[0].payload.uids, [null, U1, null, U2]);
  assert.equal(todo[0].key, `r1:${U1}`);
  // Nichts Persönliches außer den Scores
  assert.deepEqual(Object.keys(todo[0].payload.round.h[0]), ['par', 's']);
  // Schon gesendet (gleicher Hash) → nicht noch einmal; geändert → wieder
  const sent = { [todo[0].key]: todo[0].hash, [todo[1].key]: todo[1].hash };
  assert.equal(rsRoundsToSend([round()], friends, sent, '2026-12-17').length, 0);
  assert.equal(rsRoundsToSend([round({ course: 'Donau' })], friends, sent, '2026-12-17').length, 2);
  // Zu alt, laufend, ohne Mitspieler-Score
  assert.equal(rsRoundsToSend([round({ date: '2026-10-01' })], friends, {}, '2026-12-17').length, 0);
  assert.equal(rsRoundsToSend([round({ status: 'active' })], friends, {}, '2026-12-17').length, 0);
  const noScore = round({ games: [] });
  noScore.pl[0].s = pars.map(() => null);
  assert.deepEqual(rsRoundsToSend([noScore], friends, {}, '2026-12-17').map(t => t.uid), [U2]);
});

test('Umrechnung auf die Sicht des Mitspielers', () => {
  const [toMax] = rsRoundsToSend([round()], [{ n: 'Max', uid: U1 }, { n: 'Tom', uid: U2 }], {}, '2026-12-17');
  const f = rsFlipRound(toMax.payload, { senderName: 'Peter', nameOf: uid => (uid === U2 ? 'Tommy' : ''), newId: 'rnew' });
  assert.equal(f.id, 'rnew');
  assert.equal(f.hi, 20.1, 'Handicap des Empfängers');
  assert.deepEqual(f.h.map(x => x.s), pars.map(p => p + 1), 'seine Schläge sind jetzt „ich“');
  assert.equal(f.h[0].p, null, 'keine fremden Putts');
  assert.equal(f.h[0].cl, null);
  assert.ok(!('sh' in f.h[0]), 'keine GPS-Daten');
  assert.deepEqual(f.pl.map(p => p.n), ['Peter', 'Eva', 'Tommy'], 'Absender + übrige Mitspieler, eigener Name für verbundene');
  assert.deepEqual(f.pl[0].s, pars.map((p, i) => p + (i % 2)));
  assert.equal(f.pl[0].hi, 12.4);
  // Max war in Team B → Teams gedreht, Max jetzt in Team A mit Tom
  assert.deepEqual(f.games[0].t, [0, 1, 1, 0]);
  assert.deepEqual(f.si, round().si);
  assert.equal(f.tee.label, 'Gelb');
});

test('Team-Ball: Team-Scores werden mitgetauscht', () => {
  const r = round({ games: [{ id: 'g1', k: 'scramble', t: [0, 1, 0, 1], gross: false, from: 0, end: null, ts: [pars.map(() => 4), pars.map(() => 5)] }] });
  const [toMax] = rsRoundsToSend([r], [{ n: 'Max', uid: U1 }], {}, '2026-12-17');
  const f = rsFlipRound(toMax.payload, { senderName: 'Peter' });
  assert.deepEqual(f.games[0].t, [0, 1, 1, 0]);
  assert.deepEqual(f.games[0].ts[0], pars.map(() => 5), 'Team A ist jetzt Max\' Team');
  assert.deepEqual(f.games[0].ts[1], pars.map(() => 4));
  // Empfänger im selben Team: nichts zu tauschen
  const [toEva] = rsRoundsToSend([r], [{ n: 'Eva', uid: U2 }], {}, '2026-12-17');
  const g = rsFlipRound(toEva.payload, { senderName: 'Peter' });
  assert.deepEqual(g.games[0].t, [0, 0, 1, 1]);
  assert.deepEqual(g.games[0].ts[0], pars.map(() => 4));
});

test('Matchplay zu zweit', () => {
  const r = round({ pl: [{ n: 'Max', hi: 20.1, s: pars.map(p => p + 1) }], games: [{ id: 'g1', k: 'match', t: [0, 0], gross: false, from: 0, end: null }] });
  const [t] = rsRoundsToSend([r], [{ n: 'Max', uid: U1 }], {}, '2026-12-17');
  const f = rsFlipRound(t.payload, { senderName: 'Peter' });
  assert.deepEqual(f.pl.map(p => p.n), ['Peter']);
  assert.equal(f.games[0].k, 'match');
  assert.deepEqual(f.games[0].t, [0, 0]);
});

test('Doppelte Runde wird erkannt', () => {
  const mine = [{ id: 'rx', date: '2026-12-10', course: ' sterngartl ' }, { id: 'ry', date: '2026-12-11', course: 'Sterngartl' }];
  assert.equal(rsFindDuplicate(mine, { date: '2026-12-10', course: 'Sterngartl' }).id, 'rx');
  assert.equal(rsFindDuplicate(mine, { date: '2026-12-12', course: 'Sterngartl' }), null);
});

test('Übernommene Runden gehen nicht zurück (v4.192.0)', () => {
  const r = { id: 'r1', date: '2026-12-15', course: 'GC Regau', status: 'done', holes: 9, h: Array.from({ length: 9 }, () => ({ par: 4, s: 5 })), pl: [{ n: 'Max', hi: 18, s: Array(9).fill(5) }] };
  const friends = [{ id: 'f1', n: 'Max', uid: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' }];
  assert.equal(rsRoundsToSend([r], friends, {}, '2026-12-17').length, 1);
  assert.equal(rsRoundsToSend([r], friends, {}, '2026-12-17', 30, ['r1']).length, 0);
  assert.equal(rsRoundsToSend([r], friends, {}, '2026-12-17', 30, ['r9']).length, 1);
});

test('Übernommene Runde: Empfänger bekommt seinen Abschlag, Absender seinen (v4.196.0)', () => {
  const weiss = { label: 'Weiß', cr: 70.3, slope: 128 };
  const rot = { label: 'Rot (Damen)', cr: 70.3, slope: 121 };
  const payload = { v: 1, idx: 1, uids: [null, 'u1'], round: {
    id: 'r1', date: '2026-12-10', course: 'GC Sterngartl', holes: 18, tee: weiss, si: null, len: Array(18).fill(300), hi: 2.5,
    h: Array(18).fill(null).map(() => ({ par: 4, s: 4 })), pl: [{ n: 'Anna', hi: 30, s: Array(18).fill(5), tee: rot }] } };
  const f = rsFlipRound(payload, { senderName: 'Peter', newId: 'rx' });
  assert.deepEqual(f.tee, rot);
  assert.equal(f.len, null);
  assert.deepEqual(f.pl[0].tee, weiss);
});

test('Verlauf mit Runden der Freunde: nach Datum, eigene zuerst, ungültige weg', () => {
  const { rsFeedMerge } = require('../js/round-share.js');
  const mine = [{ id: 'a', date: '2026-12-10' }, { id: 'b', date: '2026-11-01' }];
  const f = { id: 'f1', n: 'Alois' };
  const list = [{ f, rounds: [{ id: 'x', date: '2026-12-10', par: [4], s: [5] }, { id: 'y', date: '2026-11-20', par: [4], s: [4] }, { id: 'z', date: 'kaputt', par: [], s: [] }, { id: 'w', date: '2026-10-01' }] }];
  const out = rsFeedMerge(mine, list);
  assert.deepEqual(out.map(it => (it.me ? it.r.id : `${it.f.n}:${it.x.id}`)), ['a', 'Alois:x', 'Alois:y', 'b']);
  assert.equal(rsFeedMerge(mine, []).length, 2);
});
