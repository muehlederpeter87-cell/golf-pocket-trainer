'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../js/game-modes.js');
const RS = require('../js/round-stats.js');

const SI = [1, 3, 5, 7, 9, 11, 13, 15, 17, 2, 4, 6, 8, 10, 12, 14, 16, 18];
const PARS = Array(18).fill(4);

// Runde auf einem Par-72-Platz mit CR 72 / Slope 113: Course Handicap = Index
function round({ me, pl = [], fmt, status = 'done', cur = 17, hi = 10 }) {
  return {
    holes: 18,
    status,
    cur,
    tee: { cr: 72, slope: 113 },
    si: SI.slice(),
    hi,
    h: PARS.map((par, i) => ({ par, s: me[i] ?? null })),
    pl: pl.map(p => ({ n: p.n, hi: p.hi, s: PARS.map((_, i) => p.s[i] ?? null) })),
    fmt
  };
}
const fill = (v, n = 18) => Array(n).fill(v);

test('Spielformen prüfen Spielerzahl und Teams', () => {
  assert.equal(G.gameSetupIssue('stroke', [0], 1), null);
  assert.equal(G.gameSetupIssue('match', [0, 0], 2), null);
  assert.match(G.gameSetupIssue('match', [0, 0, 1], 3), /genau einen/);
  assert.equal(G.gameSetupIssue('fourball', [0, 0, 1, 1], 4), null);
  assert.equal(G.gameSetupIssue('fourball', [0, 0], 2), null);
  assert.ok(G.gameSetupIssue('fourball', [0, 0, 0, 1], 4));
  assert.ok(G.gameSetupIssue('bba', [0, 0], 2));
  assert.equal(G.gameSetupIssue('scramble', [0, 0, 0, 0], 4), null);
  assert.ok(G.gameSetupIssue('foursome', [0, 0, 0, 0], 4));
  assert.equal(G.gameSetupIssue('skins', [0, 0, 0], 3), null);
  assert.deepEqual(G.defaultGameTeams(4), [0, 0, 1, 1]);
  assert.deepEqual(G.defaultGameTeams(2), [0, 0]);
});

test('sanitizeGameFormat: unbekannt → null, Teams aufgefüllt, ich immer Team A', () => {
  assert.equal(G.sanitizeGameFormat(null, 2), null);
  assert.equal(G.sanitizeGameFormat({ k: 'stroke' }, 2), null);
  assert.equal(G.sanitizeGameFormat({ k: 'golf' }, 2), null);
  assert.deepEqual(G.sanitizeGameFormat({ k: 'bba', t: [1, 'x'] }, 4), { k: 'bba', t: [0, 0, 1, 1], gross: false });
  assert.deepEqual(G.sanitizeGameFormat({ k: 'match', gross: true }, 2), { k: 'match', t: [0, 0], gross: true });
});

test('Vorgaben: Lochspiel relativ zum Besten, Vierer 50 %, Greensome 60/40, Scramble 35/15', () => {
  assert.deepEqual(G.gameHandicaps('match', [10, 18], [[0], [1]]).pp, [0, 8]);
  assert.deepEqual(G.gameHandicaps('fourball', [10, 20, 4, 30], [[0, 1], [2, 3]]).pp, [5, 14, 0, 23]);
  assert.deepEqual(G.gameHandicaps('fourball', [10, 20], [[0, 1]]).pp, [9, 17]);
  assert.equal(G.teamBallHandicap('foursome', [10, 21]), 16);
  assert.equal(G.teamBallHandicap('greensome', [20, 10]), 14);
  assert.equal(G.teamBallHandicap('scramble', [20, 10]), 7);
  assert.equal(G.teamBallHandicap('scramble', [8, 16, 24, 32]), 12);
  assert.deepEqual(G.gameHandicaps('foursome', [10, 20, 4, 6], [[0, 1], [2, 3]]).sp, [10, 0]);
});

test('matchStatus: Stand, Dormie und vorzeitiges Ende', () => {
  const st = G.matchStatus([1, 1, 0, null], 18);
  assert.equal(st.up, 2);
  assert.equal(st.played, 3);
  assert.equal(G.matchStatusText(st, 'Ich', 'Anna'), 'Ich 2 auf nach 3 Loch');
  // mehr Löcher Vorsprung als noch zu spielen → sofort entschieden
  const early = G.matchStatus([-1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1], 18);
  assert.ok(early.closedEarly);
  assert.equal(G.matchStatusText(early, 'Ich', 'Anna'), 'Anna gewinnt 4 & 3');
  assert.equal(G.matchStatusText(G.matchStatus([...fill(0, 15), 1, 1, null], 18), 'Ich', 'Anna'), 'Ich gewinne 2 & 1');
  const d2 = G.matchStatus([...fill(0, 16), 1, null], 18);
  assert.ok(d2.dormie);
  assert.match(G.matchStatusText(d2, 'Ich', 'Anna'), /Dormie/);
  assert.equal(G.matchStatusText(G.matchStatus(fill(0), 18), 'A', 'B'), 'Geteilt – All Square');
  assert.equal(G.matchStatusText(G.matchStatus([...fill(0, 17), 1], 18), 'A', 'B'), 'A gewinnt 1 auf');
});

test('Matchplay netto: Vorgabeschläge entscheiden das Loch', () => {
  // Anna HCP 12, ich 10 → Anna bekommt 2 Schläge (Hcp 1 und 2 = Loch 1 und 10)
  const r = round({ me: fill(4), hi: 10, pl: [{ n: 'Anna', hi: 12, s: fill(4) }], fmt: { k: 'match', t: [0, 0] } });
  const g = G.gameResult(r, ['Ich', 'Anna']);
  assert.equal(g.kind, 'match');
  assert.equal(g.net, true);
  assert.equal(g.holes[0].txt, 'B');
  assert.equal(g.holes[9].txt, 'B');
  assert.equal(g.holes[1].txt, '½');
  // nach Loch 17 zwei hinten mit einem zu spielen → 2 & 1, Loch 18 zählt nicht mehr
  assert.equal(g.headline, 'Anna gewinnt 2 & 1');
  assert.equal(g.winner, 1);
  assert.equal(g.holes[17].after, true);
  assert.match(g.note, /Anna \+2/);
  // brutto: alle Löcher geteilt
  r.fmt.gross = true;
  assert.equal(G.gameResult(r, ['Ich', 'Anna']).headline, 'Geteilt – All Square');
});

test('Lochspiel laufend: offene Löcher zählen erst, wenn alle gespielt haben', () => {
  const r = round({ me: [3, 4], status: 'active', cur: 1, pl: [{ n: 'Anna', hi: 10, s: [4] }], fmt: { k: 'match', t: [0, 0] } });
  const g = G.gameResult(r, ['Ich', 'Anna']);
  assert.equal(g.holes[0].txt, 'A');
  assert.equal(g.holes[1], null);
  assert.equal(g.headline, 'Ich 1 auf nach 1 Loch');
});

test('Vierball 2 gegen 2: bester Ball jeder Seite', () => {
  const r = round({
    me: [5, 4, 4], status: 'active', cur: 3, hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [4, 5, 4] }, { n: 'Ben', hi: 0, s: [5, 3, 4] }, { n: 'Carl', hi: 0, s: [5, 5, 3] }],
    fmt: { k: 'fourball', t: [0, 0, 1, 1] }
  });
  const g = G.gameResult(r, ['Ich', 'Anna', 'Ben', 'Carl']);
  assert.equal(g.sides[0].name, 'Ich & Anna');
  assert.deepEqual(g.holes.slice(0, 3).map(h => h.txt), ['A', 'B', 'B']);
  assert.equal(g.headline, 'Ben & Carl 1 auf nach 3 Loch');
});

test('Bestball-Aggregat: 1 Punkt bester Ball, 1 Punkt Summe, Gleichstand zählt nicht, Bonus für Birdie/Eagle', () => {
  const r = round({
    me: [4, 4, 3, 2], status: 'active', cur: 4, hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [6, 4, 3, 5] }, { n: 'Ben', hi: 0, s: [5, 4, 4, 3] }, { n: 'Carl', hi: 0, s: [4, 4, 5, 4] }],
    fmt: { k: 'bba', t: [0, 0, 1, 1] }
  });
  const g = G.gameResult(r, ['Ich', 'Anna', 'Ben', 'Carl']);
  // Loch 1: bester Ball 4:4 (keiner), Summe 10:9 → 0:1
  assert.deepEqual(g.holes[0].pts, [0, 1]);
  // Loch 2: alles gleich → 0:0
  assert.deepEqual(g.holes[1].pts, [0, 0]);
  // Loch 3: bester Ball 3:4, Summe 6:9 → 2:0, dazu zwei Birdies (ich und Anna) → 4:0
  assert.deepEqual(g.holes[2].pts, [4, 0]);
  assert.deepEqual(g.holes[2].bonus, [2, 0]);
  // Loch 4: mein Eagle (2) gegen Bens Birdie (3): bester Ball 1, Summe 7:7 keiner, Bonus 2:1 → 3:1
  assert.deepEqual(g.holes[3].pts, [3, 1]);
  assert.deepEqual(g.points, [7, 2]);
  assert.equal(g.headline, 'Ich & Anna 7 : 2 Ben & Carl nach 4 Loch');
});

test('Vierer: Team-Score beim ersten Spieler, Vorgabe aus 50 % der Summe', () => {
  const r = round({
    me: fill(5), hi: 10,
    pl: [{ n: 'Anna', hi: 20, s: [] }, { n: 'Ben', hi: 4, s: fill(5) }, { n: 'Carl', hi: 6, s: [] }],
    fmt: { k: 'foursome', t: [0, 0, 1, 1] }
  });
  const g = G.gameResult(r, ['Ich', 'Anna', 'Ben', 'Carl']);
  assert.equal(g.teamBall, true);
  assert.deepEqual(g.sides.map(s => s.ph), [10, 0]);
  // 10 Vorgabeschläge auf Hcp 1–10 → zehn Löcher gewonnen, Match nach Loch 14 vorbei (10 auf, 4 zu spielen)
  assert.equal(g.kind, 'match');
  assert.ok(g.status.closedEarly);
  assert.match(g.headline, /^Ich & Anna gewinnen \d+ & \d+$/);
});

test('Scramble als ein Team: Brutto und Netto zu Par', () => {
  const r = round({ me: fill(4), hi: 10, pl: [{ n: 'Anna', hi: 20, s: [] }], fmt: { k: 'scramble', t: [0, 0] } });
  const g = G.gameResult(r, ['Ich', 'Anna']);
  assert.equal(g.kind, 'team');
  assert.equal(g.sides[0].ph, 7);
  assert.equal(g.headline, 'Team-Score: 72 brutto (±0) · 65 netto (−7)');
  // das Einzel-Scoring bleibt eigener Score und zählt normal
  assert.ok(RS.roundDifferential(r));
});

test('Vierball zu zweit: bester Stableford je Loch mit 85 %', () => {
  const r = round({ me: fill(5), hi: 0, pl: [{ n: 'Anna', hi: 0, s: fill(4) }], fmt: { k: 'fourball', t: [0, 0] } });
  const g = G.gameResult(r, ['Ich', 'Anna']);
  assert.equal(g.total, 36);
  assert.equal(g.headline, 'Bester Ball: 36 Stableford-Punkte');
});

test('Skins: Gleichstand trägt weiter, Alleinsieger kassiert', () => {
  const sk = G.skinsResult([[4, 4, 5], [5, 4, 5], null, [3, 3, 3], [4, 5, 5]]);
  assert.deepEqual(sk.won, [[1, 2], [0, 2]]);
  assert.equal(sk.open, 0);
  const r = round({
    me: [4, 5, 4], status: 'active', cur: 3, hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [4, 4, 4] }, { n: 'Ben', hi: 0, s: [5, 5, 4] }],
    fmt: { k: 'skins', t: [0, 0, 0] }
  });
  const g = G.gameResult(r, ['Ich', 'Anna', 'Ben']);
  assert.deepEqual(g.tally, [0, 2, 0]);
  assert.equal(g.open, 1);
  assert.equal(g.headline, 'Anna führt mit 2 Skins nach 3 Loch');
});

test('Ohne Handicap oder bei 9 Loch: brutto mit Hinweis', () => {
  const r = round({ me: fill(4), hi: null, pl: [{ n: 'Anna', hi: 12, s: fill(4) }], fmt: { k: 'match', t: [0, 0] } });
  const g = G.gameResult(r, ['Ich', 'Anna']);
  assert.equal(g.net, false);
  assert.match(g.note, /^Brutto – ohne Vorgabe/);
});

test('Falsche Spielerzahl meldet ein Problem statt zu rechnen', () => {
  const r = round({ me: fill(4), pl: [], fmt: { k: 'match', t: [0] } });
  assert.match(G.gameResult(r).issue, /genau einen/);
  assert.equal(G.gameResult({ ...r, fmt: null }), null);
});

test('Jahreswertung: Siege, Teilungen, Duelle und Zählspiel nach Wertung', () => {
  const match = (date, me, an) => ({ ...round({ me, hi: 10, pl: [{ n: 'Anna', hi: 10, s: an }], fmt: { k: 'match', t: [0, 0] } }), date });
  const rounds = [
    match('2026-05-01', fill(4), [5, ...fill(4, 17)]),            // ich gewinne 1 auf
    match('2026-06-01', fill(4), fill(4)),                         // geteilt
    { ...round({ me: fill(5), hi: 10, pl: [{ n: 'Anna', hi: 10, s: fill(4) }, { n: 'Ben', hi: 10, s: fill(6) }] }), date: '2026-07-01' },
    { ...round({ me: fill(4), hi: 10, pl: [{ n: 'Ben', hi: 10, s: fill(5) }, { n: 'Carl', hi: 10, s: fill(5) }, { n: 'anna', hi: 10, s: fill(6) }], fmt: { k: 'fourball', t: [0, 1, 1, 0] } }), date: '2026-08-01' },
    match('2025-05-01', fill(5), fill(4)),
    { ...round({ me: fill(4), status: 'active', pl: [{ n: 'Anna', hi: 10, s: fill(4) }] }), date: '2026-09-01' },
    { ...round({ me: fill(4), pl: [{ n: 'Anna', hi: 10, s: [4] }] }), date: '2026-09-02' }  // unvollständig
  ];
  const y = G.yearStandings(rounds, '2026');
  assert.equal(y.rounds, 4);
  const by = Object.fromEntries(y.rows.map(x => [x.key, x]));
  // Zählspiel zu dritt (Anna, ich, Ben): als Zweiter bekomme ich ein U (v4.173.0)
  assert.deepEqual([by[''].w, by[''].h, by[''].l, by[''].pts], [2, 2, 0, 3]);
  assert.deepEqual([by.anna.w, by.anna.h, by.anna.l, by.anna.pts], [2, 1, 1, 2.5]);
  assert.equal(by.anna.rounds, 4);
  assert.deepEqual([by.ben.w, by.ben.l, by.carl.l], [0, 2, 1]);
  assert.equal(y.rows[0].key, '');
  assert.equal(y.rows[1].rank, 2);
  const anna = y.duels.find(d => d.name === 'Anna');
  // im Vierball war anna meine Partnerin – das zählt nicht als Duell
  assert.deepEqual([anna.w, anna.h, anna.l], [1, 1, 1]);
  assert.deepEqual(y.duels.map(d => d.name), ['Anna', 'Ben', 'Carl']);
  assert.deepEqual(G.standingsYears(rounds), ['2026', '2025']);
});

test('Zu dritt: Zweiter bekommt ½ nur bei klarer Reihenfolge (v4.173.0)', () => {
  const P = (key, side, rank) => ({ key, name: key, side, rank });
  const res = ps => Object.fromEntries(G.tallyStandings([ps], '').rows.map(x => [x.key, x.w ? 'w' : x.h ? 'h' : 'l']));
  assert.deepEqual(res([P('a', 0, 1), P('b', 1, 2), P('c', 2, 3)]), { a: 'w', b: 'h', c: 'l' });
  // gleicher Platz 2 oder nur der Sieger bekannt: kein U
  assert.deepEqual(res([P('a', 0, 1), P('b', 1, 2), P('c', 2, 2)]), { a: 'w', b: 'l', c: 'l' });
  // geteilter Sieg zu dritt: Dritter bleibt bei 0
  assert.deepEqual(res([P('a', 0, 1), P('b', 1, 1), P('c', 2, 3)]), { a: 'h', b: 'h', c: 'l' });
  // Teams (2 gegen 1) und vier Spieler: unverändert
  assert.deepEqual(res([P('a', 0, 1), P('b', 0, 1), P('c', 1, 2)]), { a: 'w', b: 'w', c: 'l' });
  assert.deepEqual(res([P('a', 0, 1), P('b', 1, 2), P('c', 2, 3), P('d', 3, 4)]), { a: 'w', b: 'l', c: 'l', d: 'l' });
});

test('Runde beendet: laufende Spielformen enden mit (v4.175.0)', () => {
  // Matchplay nach 9 Loch abgebrochen: ich 1 auf – ohne Beenden bliebe das Spiel offen und zählte nicht
  const me = [3, ...fill(4, 8)];
  const r = round({ me, hi: 0, pl: [{ n: 'Anna', hi: 0, s: fill(4, 9) }] });
  r.games = [{ id: 'g1', k: 'match', t: [0, 0], gross: true, from: 0, end: null }];
  assert.equal(G.roundStandingsGames(r).filter(x => x.label === 'Matchplay').length, 0);
  assert.equal(G.endRunningGames(r), 1);
  assert.equal(r.games[0].end, 8);
  const [game] = G.roundStandingsGames(r);
  assert.equal(game.label, 'Matchplay');
  assert.deepEqual(game.ps.map(p => p.rank), [1, 2]);
  // schon beendet oder ohne gewertetes Loch: bleibt
  r.games.push({ id: 'g2', k: 'match', t: [0, 0], gross: true, from: 12, end: null });
  assert.equal(G.endRunningGames(r), 0);
  assert.equal(r.games[1].end, null);
});

test('Spielform „Nur zum Spaß“ zählt nicht (v4.175.0)', () => {
  assert.deepEqual(G.sanitizeGameFormat({ k: 'match', t: [0, 0], nc: true }, 2), { k: 'match', t: [0, 0], gross: false, nc: true });
  assert.deepEqual(G.sanitizeGameFormat({ k: 'match', t: [0, 0], nc: false }, 2), { k: 'match', t: [0, 0], gross: false });
  const r = round({ me: [3, ...fill(4, 17)], hi: 0, pl: [{ n: 'Anna', hi: 0, s: fill(4) }] });
  r.games = [
    { id: 'g1', k: 'match', t: [0, 0], gross: true, from: 0, end: null, nc: true },
    { id: 'g2', k: 'skins', t: [0, 0], gross: true, from: 0, end: null }
  ];
  assert.deepEqual(G.roundStandingsGames(r).map(x => x.label), ['Skins']);
  assert.equal(G.sanitizeRoundGames(r, 2, 18)[0].nc, true);
  // alle Spiele nur zum Spaß: auch keine Einzelwertung als Ersatz
  r.games[1].nc = true;
  assert.deepEqual(G.roundStandingsGames(r), []);
  delete r.games;
  assert.equal(G.roundStandingsGames(r).length, 1);
});

test('Skins nach 18 Loch: Sieger statt Führender', () => {
  const r = round({ me: [3, ...fill(4, 17)], hi: 0, pl: [{ n: 'Anna', hi: 0, s: fill(4) }], fmt: { k: 'skins', t: [0, 0] } });
  assert.equal(G.gameResult(r, ['Ich', 'Anna']).headline, 'Ich gewinne mit 1 Skin');
});

test('4-2-0: Punkte pro Loch und Teilung bei Gleichstand', () => {
  assert.deepEqual(G.points420([3, 4, 5]), [4, 2, 0]);
  assert.deepEqual(G.points420([4, 4, 5]), [3, 3, 0]);
  assert.deepEqual(G.points420([3, 5, 5]), [4, 1, 1]);
  assert.deepEqual(G.points420([4, 4, 4]), [2, 2, 2]);
  assert.deepEqual(G.points420([5, Infinity, 4]), [2, 0, 4]);
  assert.match(G.gameSetupIssue('p420', [0, 0], 2), /zu dritt/);
  assert.equal(G.gameSetupIssue('p420', [0, 0, 0], 3), null);
});

test('4-2-0 über eine Runde: Stand, Sieger und Jahreswertung', () => {
  const r = round({
    me: fill(4), hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [3, ...fill(4, 17)] }, { n: 'Ben', hi: 0, s: fill(5) }],
    fmt: { k: 'p420', t: [0, 0, 0] }
  });
  const g = G.gameResult(r, ['Ich', 'Anna', 'Ben']);
  assert.equal(g.kind, 'tally');
  // Loch 1: Anna 4, ich 2, Ben 0 · Löcher 2–18: ich und Anna 3, Ben 0
  assert.deepEqual(g.tally, [53, 55, 0]);
  assert.equal(g.holes[0].txt, '2·4·0');
  assert.equal(g.headline, 'Anna gewinnt mit 55 Punkten');
  assert.equal(g.winner, 1);
  const y = G.yearStandings([{ ...r, date: '2026-05-01' }], '2026');
  assert.deepEqual(y.rows.map(x => [x.name, x.w, x.h, x.l]), [['Anna', 1, 0, 0], ['Ich', 0, 1, 0], ['Ben', 0, 0, 1]]);
  const live = round({ me: [4, 4], status: 'active', cur: 2, hi: 0, pl: [{ n: 'Anna', hi: 0, s: [3, 5] }, { n: 'Ben', hi: 0, s: [5, 4] }], fmt: { k: 'p420', t: [0, 0, 0] } });
  assert.equal(G.gameResult(live, ['Ich', 'Anna', 'Ben']).headline, 'Ich 2 · Anna 1 · Ben 0 nach 2 Loch');
});

test('Spiele einer Runde: alte Spielform wird zu einem Spiel, Team-Scores aus der Teamzeile', () => {
  const raw = { h: fill(4).map(s => ({ s })), pl: [{ s: fill(5) }, { s: fill(6) }, { s: fill(3) }], fmt: { k: 'foursome', t: [0, 0, 1, 1] } };
  const games = G.sanitizeRoundGames(raw, 4, 18);
  assert.equal(games.length, 1);
  assert.equal(games[0].from, 0);
  assert.equal(games[0].end, null);
  assert.deepEqual(games[0].ts[0], fill(4));
  assert.deepEqual(games[0].ts[1], fill(6));
  // neue Liste: ungültige Einträge fallen weg, Startloch und Ende werden geprüft
  const list = G.sanitizeRoundGames({ games: [{ id: 'g1', k: 'match', from: 9, end: 4 }, { k: 'nope' }, { id: 'g1', k: 'skins', from: 99 }] }, 2, 18);
  assert.deepEqual(list.map(g => [g.k, g.from, g.end]), [['match', 9, null], ['skins', 0, null]]);
  assert.notEqual(list[0].id, list[1].id);
});

test('Team-Ball mit eigenem Team-Score neben dem Einzel-Scoring', () => {
  const r = round({ me: fill(5), hi: 0, pl: [{ n: 'Anna', hi: 0, s: fill(6) }, { n: 'Ben', hi: 0, s: fill(6) }, { n: 'Carl', hi: 0, s: fill(6) }] });
  const game = { id: 'g1', k: 'scramble', t: [0, 0, 1, 1], gross: true, from: 0, end: null, ts: [[3, 4, 4], [4, 4, 5]] };
  const g = G.gameResult({ ...r, status: 'active', cur: 3 }, ['Ich', 'Anna', 'Ben', 'Carl'], game);
  assert.deepEqual(g.holes.slice(0, 4).map(h => h && h.txt), ['A', '½', 'A', null]);
  assert.equal(g.headline, 'Ich & Anna 2 auf nach 3 Loch');
});

test('Spiel ab einem späteren Loch und vorzeitig beendet', () => {
  const r = round({ me: fill(4), hi: 0, pl: [{ n: 'Anna', hi: 0, s: [...fill(5, 12), ...fill(4, 6)] }] });
  const names = ['Ich', 'Anna'];
  // ab Loch 10: nur die Löcher 10–18 zählen, 9 Löcher angesetzt
  const back9 = G.gameResult(r, names, { id: 'g2', k: 'match', t: [0, 0], from: 9, end: null });
  assert.equal(back9.holes[8], null);
  assert.equal(back9.planned, 9);
  assert.equal(back9.headline, 'Ich gewinne 3 & 2');
  // Anna gibt nach Loch 5 auf (ich 5 auf)
  const conceded = G.gameResult(r, names, { id: 'g1', k: 'match', t: [0, 0], from: 0, end: 4 });
  assert.equal(conceded.ended, true);
  assert.equal(conceded.winner, 0);
  assert.equal(conceded.headline, 'Ich gewinne 5 auf – beendet');
  assert.equal(conceded.holes[5], null);
  assert.equal(G.isGameRunning(conceded), false);
  const tied = G.gameResult(round({ me: fill(4), pl: [{ n: 'Anna', hi: 10, s: fill(4) }] }), names, { id: 'g1', k: 'match', t: [0, 0], gross: true, from: 0, end: 2 });
  assert.equal(tied.headline, 'Beendet nach Loch 3 – geteilt');
  assert.equal(tied.winner, -1);
  // Skins beendet: Sieger steht fest
  const skins = G.gameResult(r, names, { id: 'g3', k: 'skins', t: [0, 0], from: 0, end: 1 });
  assert.equal(skins.winner, 0);
  assert.equal(skins.headline, 'Ich gewinne mit 2 Skins');
});

test('Jahreswertung: jedes entschiedene Spiel einer Runde zählt einzeln', () => {
  const r = { ...round({ me: fill(4), hi: 0, pl: [{ n: 'Anna', hi: 0, s: [...fill(5, 9), ...fill(3, 9)] }] }), date: '2026-05-01' };
  r.games = [
    { id: 'g1', k: 'match', t: [0, 0], from: 0, end: 8 },      // vorne 9: ich gewinne
    { id: 'g2', k: 'match', t: [0, 0], from: 9, end: null }    // hinten 9: Anna gewinnt
  ];
  const y = G.yearStandings([r], '2026');
  assert.equal(y.rounds, 2);
  const me = y.rows.find(x => x.me);
  assert.deepEqual([me.w, me.h, me.l], [1, 0, 1]);
  assert.deepEqual(G.standingsYears([r]), ['2026']);
});

test('Team-Ball-Löcher: nur Team-Score, zählen als gespielt', () => {
  const r = round({ me: [4, 4, 4, 4], pl: [{ n: 'Anna', hi: 10, s: [] }] });
  r.games = [
    { id: 'g1', k: 'match', t: [0, 0], from: 0, end: 3 },
    { id: 'g2', k: 'scramble', t: [0, 0], from: 4, end: null, ts: [[null, null, null, null, 3, 4], [null]] }
  ];
  assert.equal(G.teamBallGameAt(r, 2), null);
  assert.equal(G.teamBallGameAt(r, 4).id, 'g2');
  assert.equal(G.teamBallGameAt(r, 17).id, 'g2');
  r.games[1].end = 9;
  assert.equal(G.teamBallGameAt(r, 10), null);
  // 4 eigene + 2 Team-Löcher = 6 gespielt; erst ab 9 gibt es Rundengutschrift
  assert.equal(RS.roundPlayedHoles(r), 6);
  assert.equal(RS.roundCreditHoles(r), null);
});

test('friendRecord: Bilanz gegen und mit einem Mitspieler, je Jahr', () => {
  const PARS = Array(18).fill(4);
  const mk = (id, date, k, t, ben) => ({ id, date, course: 'GC', holes: 18, status: 'done', cur: 17,
    h: PARS.map(par => ({ par, s: 4, p: 2, fw: null, pen: 0 })),
    pl: [{ n: 'Ben', hi: null, s: PARS.map(() => ben) }, { n: 'Anna', hi: null, s: PARS.map(() => 5) }, { n: 'Carl', hi: null, s: PARS.map(() => 6) }],
    games: [{ id: 'g1', k, t, gross: true, from: 0, end: null }] });
  const rounds = [
    mk('a', '2026-05-01', 'match', [0, 1, 0, 0], 5),          // ich gegen Ben, ich gewinne
    mk('b', '2026-06-01', 'fourball', [0, 0, 1, 1], 5),       // Ben ist mein Partner, wir gewinnen
    mk('c', '2025-06-01', 'match', [0, 1, 0, 0], 3)           // Ben gewinnt
  ];
  const fr = G.friendRecord(rounds, ' ben ');
  assert.deepEqual(fr.total.vs, { w: 1, h: 0, l: 1 });
  assert.deepEqual(fr.total.with, { w: 1, h: 0, l: 0 });
  assert.deepEqual(fr.years.map(y => y.year), ['2026', '2025']);
  assert.deepEqual(fr.years[0].vs, { w: 1, h: 0, l: 0 });
  assert.deepEqual(fr.games.map(g => [g.id, g.together, g.res]), [['b', true, 'w'], ['a', false, 'w'], ['c', false, 'l']]);
  assert.equal(fr.games[0].label, 'Vierball-Bestball');
  assert.equal(G.friendRecord(rounds, 'Zoe').games.length, 0);
});

test('Anzeigetafel beim Scoren: Führende zuerst, Stand als Marke', () => {
  const four = round({
    me: [5, 4, 4], status: 'active', cur: 3, hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [4, 5, 4] }, { n: 'Ben', hi: 0, s: [5, 3, 4] }, { n: 'Carl', hi: 0, s: [5, 5, 3] }],
    fmt: { k: 'fourball', t: [0, 0, 1, 1] }
  });
  const b = G.gameBoardData(G.gameResult(four, ['Ich', 'Anna', 'Ben', 'Carl']));
  assert.deepEqual(b.rows, [{ name: 'Ben & Carl', val: '1 AUF', lead: true }, { name: 'Ich & Anna', val: '', lead: false }]);
  assert.equal(b.meta, 'Vierball-Bestball · nach 3 Loch');

  const as = round({ me: [4], status: 'active', cur: 1, pl: [{ n: 'Anna', hi: 10, s: [4] }], fmt: { k: 'match', t: [0, 0] } });
  const a = G.gameBoardData(G.gameResult(as, ['Ich', 'Anna']));
  assert.deepEqual(a.rows.map(x => [x.name, x.val, x.lead]), [['Ich', 'AS', false], ['Anna', '', false]]);

  const none = round({ me: [], status: 'active', cur: 0, pl: [{ n: 'Anna', hi: 10, s: [] }], fmt: { k: 'match', t: [0, 0] } });
  assert.equal(G.gameBoardData(G.gameResult(none, ['Ich', 'Anna'])).meta, 'Matchplay · noch kein Loch');

  const bba = round({
    me: [4, 4, 3, 2], status: 'active', cur: 4, hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [6, 4, 3, 5] }, { n: 'Ben', hi: 0, s: [5, 4, 4, 3] }, { n: 'Carl', hi: 0, s: [4, 4, 5, 4] }],
    fmt: { k: 'bba', t: [0, 0, 1, 1] }
  });
  const p = G.gameBoardData(G.gameResult(bba, ['Ich', 'Anna', 'Ben', 'Carl']));
  assert.deepEqual(p.rows.map(x => [x.name, x.val, x.lead]), [['Ich & Anna', '5 AUF', true], ['Ben & Carl', '', false]]);
  assert.equal(p.meta, 'Bestball-Aggregat · nach 4 Loch');
});

test('Anzeigetafel 4-2-0: Punkte relativ zum Letzten', () => {
  const r = round({
    me: [3, 4], status: 'active', cur: 2, hi: 0,
    pl: [{ n: 'Anna', hi: 0, s: [4, 5] }, { n: 'Ben', hi: 0, s: [5, 3] }],
    fmt: { k: 'p420', t: [0, 0, 0] }
  });
  const g = G.gameResult(r, ['Ich', 'Anna', 'Ben']);
  // Loch 1: Ich 4, Anna 2, Ben 0 · Loch 2: Ben 4, Ich 2, Anna 0 → Ich 6, Ben 4, Anna 2
  assert.deepEqual(g.tally, [6, 2, 4]);
  const b = G.gameBoardData(g);
  assert.deepEqual(b.rows.map(x => [x.name, x.val, x.lead]), [['Ich', '4', true], ['Ben', '2', false], ['Anna', '0', false]]);
  assert.equal(b.meta, '4-2-0 · nach 2 Loch');
});

test('Saison-Cup: Platz, Abstand, Vorsprung und Cup-Sieger der Vorjahre', () => {
  const row = (key, pts, rank, rounds = 4) => ({ key, name: key || 'Ich', me: !key, pts, rank, rounds });
  const behind = G.seasonCupStatus({ rows: [row('anna', 5, 1), row('', 3.5, 2), row('ben', 1, 3)] });
  assert.deepEqual([behind.rank, behind.gap, behind.leading, behind.of], [2, 1.5, false, 3]);
  const ahead = G.seasonCupStatus({ rows: [row('', 5, 1), row('anna', 3, 2)] });
  assert.deepEqual([ahead.leading, ahead.lead, ahead.gap], [true, 2, 0]);
  const tied = G.seasonCupStatus({ rows: [row('anna', 3, 1), row('', 3, 1)] });
  assert.deepEqual([tied.rank, tied.shared, tied.leading], [1, true, false]);
  assert.equal(G.seasonCupStatus({ rows: [row('anna', 3, 1)] }), null);

  const match = (date, me, an) => ({ ...round({ me, hi: 10, pl: [{ n: 'Anna', hi: 10, s: an }], fmt: { k: 'match', t: [0, 0] } }), date });
  const rounds = [
    match('2024-05-01', fill(4), fill(5)),   // 2024: ich gewinne
    match('2025-05-01', fill(5), fill(4)),   // 2025: Anna gewinnt
    match('2026-05-01', fill(4), fill(5))    // laufende Saison zählt nicht
  ];
  const champs = G.seasonCupChampions(rounds, 2026);
  assert.deepEqual(champs.map(c => [c.year, c.names.join(','), c.me]), [['2025', 'Anna', false], ['2024', 'Ich', true]]);
});

test('Spielform-Auswahl: Vorschlag je Spielerzahl, Rest hinter „Weitere“ (v4.161.0)', () => {
  assert.deepEqual(G.visibleGameModes(1, 'stroke', false), { keys: ['stroke'], more: 0 });
  const two = G.visibleGameModes(2, 'stroke', false);
  assert.deepEqual(two.keys, ['stroke', 'match']);
  assert.ok(two.more > 0);
  assert.deepEqual(G.visibleGameModes(3, 'stroke', false).keys, ['stroke', 'p420']);
  assert.deepEqual(G.visibleGameModes(4, 'stroke', false).keys, ['stroke', 'fourball']);
});

test('Spielform-Auswahl: ausgeklappt nur passende Formen, gewählte bleibt sichtbar', () => {
  const all = G.visibleGameModes(3, 'stroke', true);
  assert.equal(all.more, 0);
  for (const k of all.keys) if (k !== 'stroke') assert.equal(G.gameSetupIssue(k, G.defaultGameTeams(3), 3), null, k);
  assert.ok(!all.keys.includes('match'), 'Matchplay geht zu dritt nicht');
  // gewählte Form bleibt, auch wenn sie nicht mehr passt (z. B. Mitspieler entfernt)
  assert.ok(G.visibleGameModes(1, 'match', false).keys.includes('match'));
  assert.ok(G.visibleGameModes(2, 'skins', false).keys.includes('skins'));
  // ohne Einzel (laufende Runde: weiteres Spiel)
  assert.ok(!G.visibleGameModes(2, 'match', false, true).keys.includes('stroke'));
});

test('Entschiedener Vierer: danach gestartetes Einzel-Spiel übernimmt die Restlöcher (v4.193.0)', () => {
  const pl = ['A', 'B', 'C'].map(n => ({ n, hi: 10, s: [] }));
  const r = round({ me: [], pl, status: 'active', cur: 14 });
  const ts = [fill(null), fill(null)];
  for (let i = 0; i < 14; i++) { ts[0][i] = i < 5 ? 3 : 4; ts[1][i] = i < 5 ? 5 : 4; }
  r.games = [{ id: 'g1', k: 'foursome', t: [0, 0, 1, 1], from: 0, end: null, gross: true, ts }];
  const g = G.gameResult(r, null, r.games[0]);
  assert.equal(g.winner, 0);
  assert.equal(G.teamBallGameAt(r, 14).id, 'g1');
  r.games.push({ id: 'g2', k: 'skins', t: [0, 0, 0, 0], from: 14, end: null });
  assert.equal(G.teamBallGameAt(r, 13).id, 'g1');
  assert.equal(G.teamBallGameAt(r, 14), null);
  assert.equal(G.teamBallGameAt(r, 17), null);
  // Fortsetzen nur fürs zuletzt gestartete Spiel
  r.games[0].end = 13;
  assert.equal(G.canResumeGame(r, 'g1'), false);
  r.games[1].end = 15;
  assert.equal(G.canResumeGame(r, 'g2'), true);
});

test('Score-Prüfung beim Start einer Spielform: Einzel- und Team-Scores je Loch', () => {
  const r = round({ me: [4, 5, null, 4], pl: [{ n: 'Anna', hi: 10, s: [null, null, 5] }] });
  assert.deepEqual(G.singleScoreHoles(r, 1, 5), [1, 2, 3]);
  assert.deepEqual(G.singleScoreHoles(r, 4, null), []);
  r.games = [{ id: 'g1', k: 'scramble', t: [0, 0], from: 6, end: null, ts: [[null, null, null, null, null, null, 3, 4, null, 4], []] }];
  assert.deepEqual(G.teamScoreHoles(r, 0, null, null), [6, 7, 9]);
  assert.deepEqual(G.teamScoreHoles(r, 0, null, 'g1'), []);
  assert.equal(G.holeListText([6, 7, 9]), 'Loch 7–8, 10');
  assert.equal(G.holeListText([2]), 'Loch 3');
});

test('Zu zweit als Team: keine Einzelwertung gegeneinander (v4.193.0)', () => {
  const r = round({ me: fill(4), pl: [{ n: 'Anna', hi: 10, s: fill(5) }] });
  assert.equal(G.roundStandingsGames(r).length, 1); // ohne Spiel: Einzel
  r.games = [{ id: 'g1', k: 'fourball', t: [0, 0], from: 0, end: null }];
  assert.deepEqual(G.roundStandingsGames(r), []);
});
