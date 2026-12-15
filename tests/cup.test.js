'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../js/game-modes.js');

// cup-sync.js nutzt die globalen Funktionen der App; hier: Spiele kommen direkt aus r.games
global.tallyStandings = G.tallyStandings;
global.cleanCourseName = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '');
global.roundStandingsGames = r => (r.games || []).map(g => ({
  label: g.label,
  ps: g.ps.map(([name, side, rank], i) => ({ key: i ? name.toLowerCase() : '', name: i ? name : 'Ich', side, rank }))
}));
const C = require('../js/cup-sync.js');

// Einzel: Rangfolge der Spieler, ich zuerst
const round = (id, date, players, ranks, course = 'GC Regau') => ({
  id, date, course, status: 'done',
  games: [{ label: 'Einzel · Stableford', ps: players.map((n, i) => [n, i, ranks[i]]) }]
});

test('Dieselbe Runde ergibt auf allen Handys denselben Schlüssel', () => {
  // Peter zählt mit Max und Anna, Max zählt dieselbe Runde auf seinem Handy (anderer Platzname)
  const peter = C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max', 'Anna'], [1, 2, 3])], 'Peter', 2026);
  const max = C.cupEntriesFromRounds([round('r9', '2026-05-01', ['Ich', 'peter ', 'Anna'], [2, 1, 3], 'Golfclub Regau')], 'Max', 2026);
  assert.equal(peter.length, 1);
  assert.equal(peter[0].key, max[0].key);
  assert.equal(peter[0].key, '2026-05-01|anna,max,peter');
  assert.deepEqual(peter[0].payload.games[0].ps.map(p => p.n), ['Peter', 'Max', 'Anna']);
});

test('Doppelt eingetragene Runde zählt in der Tabelle nur einmal', () => {
  const a = C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max'], [1, 2])], 'Peter', 2026);
  const b = C.cupEntriesFromRounds([round('r2', '2026-05-01', ['Ich', 'Peter'], [2, 1])], 'Max', 2026);
  const y = C.cupStandings([...a, ...b], 'Peter', 2026);
  assert.equal(y.rounds, 1);
  const peter = y.rows.find(x => x.key === 'peter');
  assert.equal(peter.w, 1);
  assert.equal(peter.me, true);
  assert.equal(y.rows.find(x => x.key === 'max').l, 1);
  assert.deepEqual(y.duels, [{ name: 'Max', w: 1, h: 0, l: 0 }]);
});

test('Zwei Runden derselben Gruppe am selben Tag bleiben getrennt', () => {
  const e = C.cupEntriesFromRounds([
    round('rb', '2026-06-02', ['Ich', 'Max'], [2, 1]),
    round('ra', '2026-06-02', ['Ich', 'Max'], [1, 2])
  ], 'Peter', 2026);
  assert.deepEqual(e.map(x => [x.roundId, x.key]), [['ra', '2026-06-02|max,peter'], ['rb', '2026-06-02|max,peter#2']]);
  assert.equal(C.cupStandings(e, 'Peter', 2026).rounds, 2);
});

test('Nur Runden der Cup-Saison, nur mit gewerteten Spielen', () => {
  const e = C.cupEntriesFromRounds([
    round('r1', '2025-09-01', ['Ich', 'Max'], [1, 2]),
    { id: 'r2', date: '2026-04-01', status: 'done', games: [] },
    { ...round('r3', '2026-04-02', ['Ich', 'Max'], [1, 2]), status: 'active' },
    round('r4', '2026-04-03', ['Ich', 'Max'], [1, 2])
  ], 'Peter', 2026);
  assert.deepEqual(e.map(x => x.roundId), ['r4']);
  assert.deepEqual(C.cupEntriesFromRounds([round('r4', '2026-04-03', ['Ich', 'Max'], [1, 2])], '  ', 2026), []);
});

test('Abgleich: neu, geändert, Schlüssel gewechselt, gelöscht', () => {
  const e = C.cupEntriesFromRounds([
    round('r1', '2026-05-01', ['Ich', 'Max'], [1, 2]),
    round('r2', '2026-05-02', ['Ich', 'Max'], [1, 2]),
    round('r3', '2026-05-03', ['Ich', 'Anna'], [1, 2])
  ], 'Peter', 2026);
  const h = x => JSON.stringify(x.payload);
  const sent = {
    r1: { k: e[0].key, h: h(e[0]) },          // unverändert
    r2: { k: e[1].key, h: 'alt' },            // geändert
    r3: { k: '2026-05-03|max,peter', h: '' }, // Mitspieler geändert
    r0: { k: '2026-04-01|max,peter', h: '' }  // lokal gelöscht
  };
  const plan = C.cupSyncPlan(e, sent);
  assert.deepEqual(plan.upload.map(x => x.roundId), ['r2', 'r3']);
  assert.deepEqual(plan.remove, [
    { roundId: 'r3', key: '2026-05-03|max,peter', keep: true },
    { roundId: 'r0', key: '2026-04-01|max,peter' }
  ]);
});

test('Cup-Code wird bereinigt', () => {
  assert.equal(C.cupCleanCode(' ab3d-ef7h x'), 'AB3DEF7H');
});

test('yearStandings unverändert über tallyStandings', () => {
  const y = G.tallyStandings([[{ key: '', name: 'Ich', side: 0, rank: 1 }, { key: 'max', name: 'Max', side: 1, rank: 1 }]], '');
  assert.equal(y.rows.find(x => x.me).h, 1);
  assert.deepEqual(y.duels, [{ name: 'Max', w: 0, h: 1, l: 0 }]);
});

test('Namen aus dem Cup: jede Person einmal, häufigste Schreibweise, alphabetisch', () => {
  const e = [
    ...C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max', 'Anna'], [1, 2, 3])], 'Peter', 2026),
    ...C.cupEntriesFromRounds([round('r2', '2026-05-02', ['Ich', 'max', 'Peter'], [1, 2, 3])], 'Max', 2026),
    ...C.cupEntriesFromRounds([round('r3', '2026-05-03', ['Ich', 'Max'], [1, 2])], 'Österle', 2026),
    { key: 'kaputt', payload: null }
  ];
  assert.deepEqual(C.cupNamesFromEntries(e), ['Anna', 'Max', 'Österle', 'Peter']);
  assert.deepEqual(C.cupNamesFromEntries([]), []);
});

test('Vorschlag „Wer bist du?“ aus dem Profilnamen', () => {
  const names = ['Anna', 'Max', 'Peter'];
  assert.equal(C.cupGuessName(names, 'Peter Muster'), 'Peter');
  assert.equal(C.cupGuessName(names, ' max '), 'Max');
  assert.equal(C.cupGuessName(names, 'Lisa'), '');
  assert.equal(C.cupGuessName(names, ''), '');
});

test('Namen zuordnen: „Maxi“ wird zu „Max“, die gemeinsame Runde zählt wieder einmal', () => {
  const mine = [round('r1', '2026-05-01', ['Ich', 'Maxi', 'Anna'], [1, 2, 3])];
  const maxEntries = C.cupEntriesFromRounds([round('r9', '2026-05-01', ['Ich', 'Peter', 'Anna'], [2, 1, 3])], 'Max', 2026)
    .map(e => ({ ...e, mine: false }));
  // ohne Zuordnung: zwei verschiedene Schlüssel, Max doppelt
  const before = C.cupEntriesFromRounds(mine, 'Peter', 2026);
  assert.notEqual(before[0].key, maxEntries[0].key);
  assert.equal(C.cupStandings([...maxEntries, ...before], 'Peter', 2026).rounds, 2);
  // Abfrage: nur „Maxi“ ist offen (Anna kommt bei Max vor, Peter bin ich), „Max“ als Vorschlag zuerst
  const m = C.cupNameMatches(mine, 2026, 'Peter', [...maxEntries, ...before.map(e => ({ ...e, mine: true }))], {});
  assert.deepEqual(m.map(x => [x.name, x.open, x.options[0]]), [['Maxi', true, 'Max']]);
  assert.deepEqual(m[0].options, ['Max', 'Anna']);
  // mit Zuordnung: gleicher Schlüssel, Runde einmal, kein Maxi mehr in der Tabelle
  const after = C.cupEntriesFromRounds(mine, 'Peter', 2026, { maxi: 'Max' });
  assert.equal(after[0].key, maxEntries[0].key);
  const y = C.cupStandings([...maxEntries, ...after], 'Peter', 2026);
  assert.equal(y.rounds, 1);
  assert.deepEqual(y.rows.map(x => x.name).sort(), ['Anna', 'Max', 'Peter']);
  // entschieden: bleibt in der Liste (änderbar), aber nicht mehr offen
  const done = C.cupNameMatches(mine, 2026, 'Peter', maxEntries, { maxi: 'Max' });
  assert.deepEqual(done.map(x => [x.name, x.to, x.open]), [['Maxi', 'Max', false]]);
  // „Eigener Spieler“: Name bleibt, Frage verschwindet
  const own = C.cupNameMatches(mine, 2026, 'Peter', maxEntries, { maxi: 'Maxi' });
  assert.deepEqual(own.map(x => [x.to, x.open]), [['Maxi', false]]);
  assert.equal(C.cupEntriesFromRounds(mine, 'Peter', 2026, { maxi: 'Maxi' })[0].key, before[0].key);
});

test('Spiele im Cup: neueste zuerst, doppelte Runde einmal, Team-Sieg und Unentschieden', () => {
  const team = { id: 'r2', date: '2026-06-10', course: 'GC Regau', status: 'done',
    games: [{ label: 'Bestball-Aggregat', ps: [['Ich', 0, 1], ['Anna', 0, 1], ['Max', 1, 2], ['Ben', 1, 2]] }] };
  const draw = { id: 'r3', date: '2026-06-12', course: 'GC Donau', status: 'done',
    games: [{ label: 'Matchplay', ps: [['Ich', 0, 1], ['Max', 1, 1]] }] };
  const a = C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max'], [2, 1]), team, draw], 'Peter', 2026).map(e => ({ ...e, mine: true }));
  const b = C.cupEntriesFromRounds([round('r9', '2026-05-01', ['Ich', 'Peter'], [1, 2])], 'Max', 2026);
  const old = C.cupEntriesFromRounds([round('r0', '2025-08-01', ['Ich', 'Max'], [1, 2])], 'Peter', 2025);
  const log = C.cupGameLog([...a, ...b, ...old], 2026);
  assert.deepEqual(log.map(g => g.date), ['2026-06-12', '2026-06-10', '2026-05-01']);
  assert.deepEqual(log[0], { key: a[2].key, date: '2026-06-12', course: 'GC Donau', label: 'Matchplay', winners: ['Peter', 'Max'], others: [], draw: true, team: false, mine: true, manual: false });
  assert.deepEqual([log[1].winners, log[1].others, log[1].team, log[1].draw], [['Peter', 'Anna'], ['Max', 'Ben'], true, false]);
  assert.deepEqual([log[2].winners, log[2].others], [['Max'], ['Peter']]);
  assert.equal(log.length, C.cupStandings([...a, ...b], 'Peter', 2026).rounds);
});

test('Cup-Stand als WhatsApp-Text: Tabelle, letzte Spiele, Code', () => {
  const team = { id: 'r2', date: '2026-06-10', course: 'GC Regau', status: 'done',
    games: [{ label: 'Bestball-Aggregat', ps: [['Ich', 0, 1], ['Anna', 0, 1], ['Max', 1, 2], ['Ben', 1, 2]] }] };
  const entries = C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max'], [2, 1]), team], 'Peter', 2026);
  const text = C.cupStandingsText({ name: 'Freunde-Cup', season: 2026, code: 'AB3DEF7H', me: 'Peter', entries }, d => d.slice(8) + '.' + d.slice(5, 7) + '.', 'https://example.org/');
  const lines = text.split('\n');
  assert.equal(lines[0], '🏆 Freunde-Cup 2026 · 2 Spiele');
  assert.ok(lines.includes('🥇 Anna – 1 Punkt (1 Spiel, 1–0–0)'));
  assert.ok(lines.includes('🥈 Max – 1 Punkt (2 Spiele, 1–0–1)'));
  assert.ok(lines.includes('• 10.06. GC Regau, Bestball-Aggregat: Peter & Anna vor Max, Ben'));
  assert.ok(lines.includes('• 01.05. GC Regau, Einzel · Stableford: Max vor Peter'));
  assert.ok(text.includes('Code AB3DEF7H\nhttps://example.org/'));
  assert.equal(C.cupStandingsText({ name: 'Saison-Cup 2026', season: 2026, code: 'X', me: 'Peter', entries: [] }).split('\n')[0], '🏆 Saison-Cup 2026 · 0 Spiele');
});

test('Ergebnis nachtragen: Einzel, Team, Fehler, gleicher Schlüssel wie aus der App', () => {
  const one = C.cupManualPayload({ date: '2026-07-04', course: ' GC Regau ', label: 'Matchplay', players: [{ n: 'Peter' }, { n: 'Max', win: true }, { n: 'max' }] }, 2026);
  assert.equal(one.base, '2026-07-04|max,peter');
  assert.deepEqual(one.payload, { v: 1, date: '2026-07-04', course: 'GC Regau', manual: true, games: [{ label: 'Matchplay', ps: [{ n: 'Peter', s: 0, r: 2 }, { n: 'Max', s: 1, r: 1 }] }] });
  // gleicher Schlüssel wie dieselbe Runde, die Max in der App gezählt hat → zählt nur einmal
  const app = C.cupEntriesFromRounds([round('r9', '2026-07-04', ['Ich', 'Peter'], [1, 2])], 'Max', 2026);
  assert.equal(app[0].key, one.base);
  const y = C.cupStandings([...app, { key: one.base, payload: one.payload }], 'Peter', 2026);
  assert.equal(y.rounds, 1);

  const team = C.cupManualPayload({ date: '2026-07-05', label: 'Bestball-Aggregat', team: true, result: 'b',
    players: [{ n: 'Peter', side: 0 }, { n: 'Anna', side: 0 }, { n: 'Max', side: 1 }, { n: 'Ben', side: 1 }] }, 2026);
  assert.deepEqual(team.payload.games[0].ps.map(p => [p.n, p.s, p.r]), [['Peter', 0, 2], ['Anna', 0, 2], ['Max', 1, 1], ['Ben', 1, 1]]);
  assert.equal(team.payload.course, 'Golfrunde');
  const draw = C.cupManualPayload({ date: '2026-07-05', team: true, result: 'draw', players: [{ n: 'A', side: 0 }, { n: 'B', side: 1 }] }, 2026);
  assert.deepEqual(draw.payload.games[0].ps.map(p => p.r), [1, 1]);
  assert.equal(draw.payload.games[0].label, 'Teamspiel');
  const ys = C.cupStandings([{ key: team.base, payload: team.payload }], 'Peter', 2026);
  assert.deepEqual(ys.rows.filter(x => x.pts === 1).map(x => x.name).sort(), ['Ben', 'Max']);

  const err = f => C.cupManualPayload(f, 2026).error;
  assert.match(err({ date: '2025-07-04', players: [{ n: 'A', win: true }, { n: 'B' }] }), /2026/);
  assert.match(err({ date: '', players: [] }), /Datum/);
  assert.match(err({ date: '2026-07-04', players: [{ n: 'A', win: true }] }), /zwei Spieler/);
  assert.match(err({ date: '2026-07-04', players: [{ n: 'A' }, { n: 'B' }] }), /gewonnen/);
  assert.match(err({ date: '2026-07-04', team: true, result: 'a', players: [{ n: 'A', side: 0 }, { n: 'B', side: 0 }] }), /zwei Teams/);
  assert.match(err({ date: '2026-07-04', team: true, players: [{ n: 'A', side: 0 }, { n: 'B', side: 1 }] }), /Team gewonnen/);

  assert.equal(C.cupFreeKey('k', []), 'k');
  assert.equal(C.cupFreeKey('k', ['k', 'k#2']), 'k#3');
  const entries = C.cupManualEntries({ manual: { m1: { key: 'k', payload: one.payload }, m2: null } });
  assert.deepEqual(entries.map(e => [e.roundId, e.key]), [['m1', 'k']]);
  // gelöschtes Nachtragen wird beim Abgleich aus dem Cup entfernt
  assert.deepEqual(C.cupSyncPlan([], { m1: { k: 'k', h: '' } }).remove, [{ roundId: 'm1', key: 'k' }]);
});
