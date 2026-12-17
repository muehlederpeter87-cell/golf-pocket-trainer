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

test('Teamspiel unter „Jeder für sich“ nachgetragen wird repariert (v4.172.2)', () => {
  const old = C.cupManualPayload({ date: '2026-12-16', label: 'Bestball-Aggregat',
    players: [{ n: 'Peter', win: true }, { n: 'Johannes', win: true }, { n: 'Alois' }, { n: 'Christian' }] }, 2026);
  const before = C.cupStandings([{ key: old.base, payload: old.payload }], 'Peter', 2026);
  assert.equal(before.rows.find(x => x.name === 'Peter').h, 1);
  const [fixed] = C.cupManualEntries({ manual: { m1: { key: old.base, payload: old.payload } } });
  assert.deepEqual(fixed.payload.games[0].ps.map(p => [p.n, p.s, p.r]), [['Peter', 0, 1], ['Johannes', 0, 1], ['Alois', 1, 2], ['Christian', 1, 2]]);
  const y = C.cupStandings([{ key: fixed.key, payload: fixed.payload }], 'Peter', 2026);
  assert.deepEqual(y.rows.map(x => [x.name, x.w, x.h, x.l]).filter(r => r[1]).map(r => r[0]).sort(), ['Johannes', 'Peter']);
  assert.ok(C.cupGameLog([{ key: fixed.key, payload: fixed.payload }], 2026)[0].team);
  // Einzel mit geteiltem Sieg und echte Unentschieden bleiben unverändert
  const solo = C.cupManualPayload({ date: '2026-12-16', label: 'Einzel · Stableford', players: [{ n: 'Peter', win: true }, { n: 'Helmut', win: true }] }, 2026);
  assert.equal(C.cupFixManualTeam(solo.payload), solo.payload);
  const three = C.cupManualPayload({ date: '2026-12-16', label: 'Scramble', players: [{ n: 'A', win: true }, { n: 'B', win: true }, { n: 'C', win: true }, { n: 'D' }] }, 2026);
  assert.equal(C.cupFixManualTeam(three.payload), three.payload);
});

test('Nachtragen zu dritt: Zweiter bekommt ½ (v4.173.0)', () => {
  const pl = [{ n: 'Peter', win: true }, { n: 'Helmut', second: true }, { n: 'Johannes' }];
  const f = C.cupManualPayload({ date: '2026-12-16', label: 'Einzel · Stableford', players: pl }, 2026);
  assert.deepEqual(f.payload.games[0].ps.map(p => p.r), [1, 2, 3]);
  const y = C.cupStandings([{ key: f.base, payload: f.payload }], 'Peter', 2026);
  assert.deepEqual(y.rows.map(x => [x.name, x.pts]), [['Peter', 1], ['Helmut', 0.5], ['Johannes', 0]]);
  assert.deepEqual(C.cupGameLog([{ key: f.base, payload: f.payload }], 2026)[0].others, ['Helmut', 'Johannes']);
  // ohne Zweiten wie bisher: beide anderen Platz 2, kein U
  const none = C.cupManualPayload({ date: '2026-12-16', players: [pl[0], { n: 'Helmut' }, pl[2]] }, 2026);
  assert.deepEqual(none.payload.games[0].ps.map(p => p.r), [1, 2, 2]);
  // vier Spieler: „Zweiter“ wird ignoriert
  const four = C.cupManualPayload({ date: '2026-12-16', players: [...pl, { n: 'Alois' }] }, 2026);
  assert.deepEqual(four.payload.games[0].ps.map(p => p.r), [1, 2, 2, 2]);
});

test('Doppelte Namen zusammenführen: „Peter“ und „Peter Mühleder“ (v4.179.0)', () => {
  const e = (key, ps, mine = true) => ({ key, mine, payload: { v: 1, date: '2026-12-16', course: 'GC', games: [{ label: 'Einzel', ps }] } });
  const entries = [
    e('a', [{ n: 'Peter', s: 0, r: 1 }, { n: 'Johannes', s: 0, r: 1 }, { n: 'Alois', s: 1, r: 2 }, { n: 'Christian', s: 1, r: 2 }]),
    e('b', [{ n: 'Peter Mühleder', s: 0, r: 2 }, { n: 'Alois Mühleder', s: 1, r: 1 }]),
    e('c', [{ n: 'Peter', s: 0, r: 1 }, { n: 'Helmut', s: 1, r: 1 }], false)
  ];
  const sug = C.cupMergeSuggestions(entries, []);
  assert.deepEqual(sug.map(x => [x.short, x.long]), [['Alois', 'Alois Mühleder'], ['Peter', 'Peter Mühleder']]);
  assert.deepEqual(C.cupMergeSuggestions(entries, ['peter|peter mühleder']).map(x => x.short), ['Alois']);
  // zwei mögliche lange Namen: kein Vorschlag
  assert.deepEqual(C.cupMergeSuggestions([...entries, e('d', [{ n: 'Peter Huber', s: 0, r: 1 }, { n: 'X', s: 1, r: 2 }])], []).map(x => x.short), ['Alois']);

  const cup = { me: 'Peter', alias: {}, manual: { m1: { key: 'a', payload: entries[0].payload } } };
  C.cupMergeInto(cup, 'Peter', 'Peter Mühleder');
  C.cupMergeInto(cup, 'Alois', 'Alois Mühleder');
  assert.equal(cup.me, 'Peter Mühleder');
  assert.deepEqual(cup.manual.m1.payload.games[0].ps.map(x => x.n), ['Peter Mühleder', 'Johannes', 'Alois Mühleder', 'Christian']);
  // Einträge der Freunde werden in der Anzeige zusammengeführt
  const view = C.cupApplyAlias(entries, cup.alias);
  const y = C.cupStandings(view, cup.me, 2026);
  const pm = y.rows.find(x => x.name === 'Peter Mühleder');
  assert.deepEqual([pm.rounds, pm.me], [3, true]);
  assert.equal(y.rows.filter(x => /^(Peter|Alois)$/.test(x.name)).length, 0);
  assert.deepEqual(C.cupMergeSuggestions(view, []), []);
  // doppelt in einem Spiel nach dem Zusammenführen: zählt einmal
  const dup = C.cupApplyAlias([e('x', [{ n: 'Peter', s: 0, r: 1 }, { n: 'Peter Mühleder', s: 1, r: 2 }])], cup.alias);
  assert.deepEqual(dup[0].payload.games[0].ps.map(x => x.n), ['Peter Mühleder']);
  // Kette und Rückweg
  assert.equal(C.cupAliasName('peter', { peter: 'Pete', pete: 'Peter M' }), 'Peter M');
  const back = { me: 'Peter Mühleder', alias: { peter: 'Peter Mühleder' }, manual: {} };
  C.cupMergeInto(back, 'Peter Mühleder', 'Peter');
  assert.deepEqual(back.alias, { 'peter mühleder': 'Peter' });
  assert.equal(back.me, 'Peter');
});

test('Gespeicherter Cup aus früheren Versionen wird übernommen (mehrere Cups ab v4.172.0)', () => {
  const old = { device: 'a'.repeat(32), code: 'ABCD2345', name: 'Freitagsrunde', season: 2026, me: 'Peter', sent: { r1: { k: 'x', h: 'y' } }, alias: { maxi: 'Max' }, manual: {}, entries: [{ key: 'x', payload: {}, mine: true }], syncedAt: '2026-06-01T10:00:00.000Z' };
  const st = C.cupMigrateStore(old);
  assert.equal(st.device, old.device);
  assert.equal(st.active, 'ABCD2345');
  assert.equal(st.cups.length, 1);
  assert.deepEqual(st.cups[0].sent, old.sent);
  assert.deepEqual(st.cups[0].alias, old.alias);
  assert.equal(st.cups[0].me, 'Peter');
  assert.equal(st.cups[0].season, 2026);
  // Kein Cup: leere Liste; neues Format bleibt; doppelte und kaputte Codes fallen weg
  assert.deepEqual(C.cupMigrateStore({ device: 'd' }), { device: 'd', active: '', cups: [], picks: {} });
  assert.deepEqual(C.cupMigrateStore(null).cups, []);
  const two = C.cupMigrateStore({ device: 'd', active: 'ZZZZ2222', cups: [{ code: 'abcd2345', name: 'A', season: 2026 }, { code: 'ABCD2345', name: 'doppelt' }, { code: 'kurz' }, { code: 'ZZZZ2222', name: 'B', season: 2026 }] });
  assert.deepEqual(two.cups.map(c => c.code), ['ABCD2345', 'ZZZZ2222']);
  assert.equal(two.active, 'ZZZZ2222');
  assert.equal(C.cupMigrateStore({ active: 'NICHTDA1', cups: [{ code: 'ABCD2345' }] }).active, 'ABCD2345');
  const many = C.cupMigrateStore({ cups: Array.from({ length: 15 }, (_, i) => ({ code: `CUPCODE${'ABCDEFGHJKLMNPQ'[i]}` })) });
  assert.equal(many.cups.length, C.CUP_MAX);
});

test('Bei mehreren Cups kommt eine Runde nur in Cups, in denen ein Mitspieler vorkommt', () => {
  const own = C.cupEntriesFromRounds([
    round('r1', '2026-05-01', ['Ich', 'Max'], [1, 2]),
    round('r2', '2026-05-02', ['Ich', 'Anna', 'Lena'], [2, 1, 3]),
    round('r3', '2026-05-03', ['Ich', 'Tom'], [1, 2])
  ], 'Peter', 2026);
  // Freitagsrunde: Max hat schon eingetragen; Club-Cup: Lena kommt in einem nachgetragenen Spiel vor
  const friday = { me: 'Peter', sent: {}, entries: C.cupEntriesFromRounds([round('m1', '2026-04-20', ['Ich', 'Peter'], [1, 2])], 'Max', 2026) };
  const club = { me: 'Peter', sent: {}, entries: [], manual: { m1: { key: 'k', payload: { v: 1, date: '2026-04-10', course: 'GC', manual: true, games: [{ label: 'Einzel', ps: [{ n: 'Lena', s: 0, r: 1 }, { n: 'peter', s: 1, r: 2 }] }] } } } };
  assert.deepEqual(C.cupEntriesForCup(own, friday, false).map(e => e.roundId), ['r1']);
  assert.deepEqual(C.cupEntriesForCup(own, club, false).map(e => e.roundId), ['r2']);
  // Nur ein Cup: alles wie bisher
  assert.equal(C.cupEntriesForCup(own, club, true).length, 3);
  // Schon eingetragene Runde bleibt drin, auch wenn ihr Mitspieler (noch) nicht vorkommt
  assert.deepEqual(C.cupEntriesForCup(own, { ...club, sent: { r3: { k: 'x', h: 'y' } } }, false).map(e => e.roundId), ['r2', 'r3']);
  // Neuer Cup ohne Einträge: noch nichts – der eigene Name allein zählt nicht als Mitspieler
  assert.deepEqual(C.cupEntriesForCup(own, { me: 'Peter', sent: {}, entries: [{ key: 'z', payload: { games: [{ ps: [{ n: 'Peter' }] }] } }] }, false), []);
});

test('Eigene Wahl je Runde: ein, mehrere oder kein Cup', () => {
  const own = C.cupEntriesFromRounds([
    round('r1', '2026-05-01', ['Ich', 'Max'], [1, 2]),
    round('r2', '2026-05-02', ['Ich', 'Tom'], [1, 2])
  ], 'Peter', 2026);
  const a = { code: 'AAAA2222', me: 'Peter', sent: { r1: { k: 'x', h: 'y' } }, entries: C.cupEntriesFromRounds([round('m', '2026-04-01', ['Ich', 'Peter'], [1, 2])], 'Max', 2026) };
  const b = { code: 'BBBB3333', me: 'Peter', sent: {}, entries: [] };
  // Automatisch: r1 nur in A (Max kommt dort vor), r2 nirgends
  assert.deepEqual(C.cupEntriesForCup(own, a, false, {}).map(e => e.roundId), ['r1']);
  assert.deepEqual(C.cupEntriesForCup(own, b, false, {}).map(e => e.roundId), []);
  // Gewählt: r1 nur in B (fliegt aus A, obwohl schon eingetragen), r2 in beiden
  const picks = { r1: ['BBBB3333'], r2: ['AAAA2222', 'BBBB3333'] };
  assert.deepEqual(C.cupEntriesForCup(own, a, false, picks).map(e => e.roundId), ['r2']);
  assert.deepEqual(C.cupEntriesForCup(own, b, false, picks).map(e => e.roundId), ['r1', 'r2']);
  // Nur ein Cup: alles, außer die Runde ist bewusst abgewählt
  assert.deepEqual(C.cupEntriesForCup(own, a, true, { r2: [] }).map(e => e.roundId), ['r1']);
  // Gespeicherte Wahl: nur Codes von Cups, in denen man noch ist
  const st = C.cupMigrateStore({ cups: [{ code: 'AAAA2222' }], picks: { r1: ['aaaa2222', 'GONE9999'], r2: 'kaputt' } });
  assert.deepEqual(st.picks, { r1: ['AAAA2222'] });
});

/* v4.186.0: Spieler mit Konto werden im Cup automatisch zugeordnet */
const UID_PETER = '11111111-2222-3333-4444-555555555555';
const UID_MAX = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

test('Kennzeichen: gleich auf allen Handys, je Cup anders, ohne Konto-ID', () => {
  const t = C.cupUidTag(UID_PETER, 'abcd1234');
  assert.match(t, /^[0-9a-f]{12}$/);
  assert.equal(C.cupUidTag(UID_PETER.toUpperCase(), 'ABCD1234'), t);
  assert.notEqual(C.cupUidTag(UID_PETER, 'ABCD9999'), t);
  assert.notEqual(C.cupUidTag(UID_MAX, 'ABCD1234'), t);
  assert.ok(!t.includes('1111'));
  assert.equal(C.cupUidTag('kein-uid', 'ABCD1234'), '');
  assert.equal(C.cupUidTag(UID_PETER, 'ABC'), '');
});

test('Einträge mit Konto tragen Kennzeichen, ohne Konto bleibt alles wie bisher', () => {
  const tp = C.cupUidTag(UID_PETER, 'ABCD1234');
  const tm = C.cupUidTag(UID_MAX, 'ABCD1234');
  const r = [round('r1', '2026-05-01', ['Ich', 'Maxi', 'Anna'], [1, 2, 3])];
  const plain = C.cupEntriesFromRounds(r, 'Peter', 2026);
  assert.equal(plain[0].payload.who, undefined);
  assert.ok(plain[0].payload.games[0].ps.every(x => x.u === undefined));
  const tagged = C.cupEntriesFromRounds(r, 'Peter', 2026, {}, { me: tp, byName: { maxi: tm } });
  assert.deepEqual(tagged[0].payload.who, { n: 'Peter', u: tp });
  const ps = tagged[0].payload.games[0].ps;
  assert.equal(ps.find(x => x.n === 'Peter').u, tp);
  assert.equal(ps.find(x => x.n === 'Maxi').u, tm);
  assert.equal(ps.find(x => x.n === 'Anna').u, undefined);
  assert.equal(tagged[0].key, plain[0].key);
});

test('Automatisch zuordnen: Golffreund mit Konto läuft unter seinem Cup-Namen', () => {
  const tp = C.cupUidTag(UID_PETER, 'ABCD1234');
  const tm = C.cupUidTag(UID_MAX, 'ABCD1234');
  // Max spielt im Cup als „Max“ und hat mich als „Peter“ eingetragen
  const fromMax = C.cupEntriesFromRounds([round('r9', '2026-05-02', ['Ich', 'Peter', 'Anna'], [1, 2, 3])], 'Max', 2026, {}, { me: tm, byName: { peter: tp } });
  assert.deepEqual(C.cupTagNames(fromMax), { [tm]: 'Max' });
  // Bei mir heißt er „Maxi“ – das wird automatisch „Max“
  const alias = C.cupAutoAlias(fromMax, { maxi: tm });
  assert.deepEqual(alias, { maxi: 'Max' });
  const mine = C.cupEntriesFromRounds([round('r1', '2026-05-02', ['Ich', 'Maxi', 'Anna'], [2, 1, 3])], 'Peter', 2026, alias, { me: tp, byName: { maxi: tm } });
  // Gleicher Schlüssel wie bei Max: die Runde zählt im Cup nur einmal
  assert.equal(mine[0].key, fromMax[0].key);
  // Ohne Konto-Freund keine Zuordnung
  assert.deepEqual(C.cupAutoAlias(fromMax, {}), {});
});

test('Automatisch zuordnen: auch Namen aus Einträgen anderer, aber nie mehrdeutig', () => {
  const tp = C.cupUidTag(UID_PETER, 'ABCD1234');
  const tm = C.cupUidTag(UID_MAX, 'ABCD1234');
  const who = (n, u, ps) => ({ key: n, payload: { v: 1, date: '2026-05-01', games: [{ label: 'Zählspiel', ps }], who: { n, u } } });
  // Peter spielt als „Peter Mühleder“, Max hat ihn als „Peter“ (mit Kennzeichen) eingetragen
  const entries = [
    who('Peter Mühleder', tp, [{ n: 'Peter Mühleder', s: 0, r: 1, u: tp }, { n: 'Anna', s: 1, r: 2 }]),
    who('Max', tm, [{ n: 'Max', s: 0, r: 1, u: tm }, { n: 'Peter', s: 1, r: 2, u: tp }])
  ];
  assert.deepEqual(C.cupAutoAlias(entries, {}), { peter: 'Peter Mühleder' });
  // „Max“ ist schon der Cup-Name von Max – ein anderer Spieler mit Namen Max wird nicht umbenannt
  const clash = [...entries, { key: 'x', payload: { v: 1, date: '2026-05-03', games: [{ label: 'Z', ps: [{ n: 'Max', s: 0, r: 1, u: tp }, { n: 'Anna', s: 1, r: 2 }] }] } }];
  assert.equal(C.cupAutoAlias(clash, {}).max, undefined);
  // Zusammenführen-Vorschlag entfällt, wenn beide ein eigenes Konto haben
  const two = [who('Peter', tm, [{ n: 'Peter', s: 0, r: 1, u: tm }, { n: 'Anna', s: 1, r: 2 }]), entries[0]];
  assert.deepEqual(C.cupMergeSuggestions(two, []), []);
  assert.equal(C.cupMergeSuggestions([entries[1], { key: 'y', payload: { v: 1, date: '2026-05-01', games: [{ label: 'Z', ps: [{ n: 'Max Huber', s: 0, r: 1 }, { n: 'Anna', s: 1, r: 2 }] }] } }], []).length, 1);
});

/* v4.190.0: abweichende Ergebnisse derselben Runde */
test('Abweichendes Ergebnis: nur bei fremdem Eintrag mit anderen Platzierungen', () => {
  const mine = C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max', 'Anna'], [1, 2, 3])], 'Peter', 2026);
  const same = C.cupEntriesFromRounds([round('r9', '2026-05-01', ['Ich', 'Peter', 'Anna'], [2, 1, 3], 'Golfclub Regau')], 'Max', 2026);
  const other = C.cupEntriesFromRounds([round('r9', '2026-05-01', ['Ich', 'Peter', 'Anna'], [1, 2, 3])], 'Max', 2026);
  assert.equal(mine[0].key, other[0].key);
  // Gleiche Platzierungen (anderer Platzname): kein Hinweis
  assert.deepEqual(C.cupResultConflicts(mine, [{ key: same[0].key, payload: same[0].payload, mine: false }], {}), []);
  // Eigener Eintrag zählt: kein Hinweis
  assert.deepEqual(C.cupResultConflicts(mine, [{ key: mine[0].key, payload: other[0].payload, mine: true }], {}), []);
  // Max hat sich als Sieger eingetragen
  const theirs = { ...other[0].payload, who: { n: 'Max', u: 'abcdefabcdef' } };
  const d = C.cupResultConflicts(mine, [{ key: other[0].key, payload: theirs, mine: false }], {});
  assert.equal(d.length, 1);
  assert.equal(d[0].who, 'Max');
  assert.equal(d[0].mine, 'Peter');
  assert.equal(d[0].theirs, 'Max');
  // „Passt so“ für genau diese Fassung
  assert.deepEqual(C.cupResultConflicts(mine, [{ key: other[0].key, payload: theirs, mine: false }], {}, { [d[0].key]: d[0].sig }), []);
  // Zuordnung („Maxi“ im Cup = „Max“ bei mir) wird berücksichtigt
  const maxi = { ...same[0].payload, games: same[0].payload.games.map(g => ({ ...g, ps: g.ps.map(x => (x.n === 'Max' ? { ...x, n: 'Maxi' } : x)) })) };
  assert.equal(C.cupResultConflicts(mine, [{ key: mine[0].key, payload: maxi, mine: false }], {}).length, 1);
  assert.equal(C.cupResultConflicts(mine, [{ key: mine[0].key, payload: maxi, mine: false }], { maxi: 'Max' }).length, 0);
});

/* v4.191.0: Saisonwechsel */
test('Saisonwechsel: vorbei, Nachfolger, Name, Cups je Saison', () => {
  assert.equal(C.cupSeasonOver({ season: 2026 }, '2026-12-31'), false);
  assert.equal(C.cupSeasonOver({ season: 2026 }, '2027-01-01'), true);
  assert.equal(C.cupSeasonOver({}, '2027-01-01'), false);
  const next = { key: C.CUP_NEXT_KEY, payload: { v: 1, next: 'wxyz2345', name: 'Freitagsrunde 2027', season: 2027 } };
  assert.deepEqual(C.cupNextOf([{ key: 'a', payload: {} }, next], 2026), { code: 'WXYZ2345', name: 'Freitagsrunde 2027', season: 2027 });
  assert.equal(C.cupNextOf([next], 2027), null);
  assert.equal(C.cupNextOf([{ key: C.CUP_NEXT_KEY, payload: { next: 'kurz', season: 2027 } }], 2026), null);
  assert.equal(C.cupNextName('Freitagsrunde 2026', 2026, 2027), 'Freitagsrunde 2027');
  assert.equal(C.cupNextName('Sommer-Cup', 2026, 2027), 'Sommer-Cup');
  assert.equal(C.cupSeasonCount([{ season: 2026 }, { season: 2027 }, { season: 2027 }], 2027), 2);
  assert.equal(C.cupSeasonCount([{ season: 2026 }, { season: 2027 }], 2027), 1);
  // Der Nachfolger-Eintrag zählt weder in der Tabelle noch in der Spieleliste
  const entries = [next, ...C.cupEntriesFromRounds([round('r1', '2026-05-01', ['Ich', 'Max'], [1, 2])], 'Peter', 2026)];
  assert.equal(C.cupStandings(entries, 'Peter', 2026).rounds, 1);
  assert.equal(C.cupGameLog(entries, 2026).length, 1);
  assert.deepEqual(C.cupNamesFromEntries(entries), ['Max', 'Peter']);
});

test('Nachbearbeitete Runde bleibt im Cup (v4.192.0)', () => {
  const r = round('r1', '2026-05-01', ['Ich', 'Max'], [1, 2]);
  const editing = { ...r, status: 'active', edit: true };
  const live = { ...r, status: 'active' };
  assert.equal(C.cupEntriesFromRounds([editing], 'Peter', 2026).length, 1);
  assert.equal(C.cupEntriesFromRounds([live], 'Peter', 2026).length, 0);
});
