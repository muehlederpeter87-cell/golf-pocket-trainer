const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeLiveInfo, lvIsUploader, lvMergeTarget, lvSpectatorRound, lvBirdies, lvNewBirdies, lvPartnerUids, lvPayload, lvPlayedHoles, lvViewRound, lvMergeRounds, lvDiffText } = require('../js/live-round.js');

const HOST = '00000000-0000-0000-0000-000000000000';
const MAX = '11111111-1111-1111-1111-111111111111';
const TOM = '33333333-3333-3333-3333-333333333333';
const pars = [4, 4, 3, 5, 4, 4, 3, 5, 4];

// Peter zählt: Max (verbunden), Eva (ohne Konto), Tom (verbunden); Matchplay-Vierball Peter+Eva gegen Max+Tom
function hostRound() {
  return {
    id: 'rhost1', date: '2026-12-18', course: 'Sterngartl', holes: 9, status: 'active', cur: 2,
    tee: { label: 'Gelb', cr: 35.5, slope: 125 }, si: [1, 3, 5, 7, 9, 2, 4, 6, 8], len: null, hi: 12.4,
    h: pars.map((par, i) => ({ par, s: i < 3 ? par : null, p: i < 3 ? 2 : null, fw: 'hit', pen: 0, sand: null, ap: null, d1: null, cl: null })),
    pl: [
      { n: 'Max', hi: 20.1, s: [5, 5, 4] },
      { n: 'Eva', hi: 30, s: [6, 5] },
      { n: 'Tom', hi: 8, s: [4, 4, 3] }
    ],
    games: [{ id: 'g1', k: 'fourball', t: [0, 1, 0, 1], gross: false, from: 0, end: null }],
    live: { id: '', h: true }
  };
}

const friends = [
  { id: 'f1', n: 'Max', uid: MAX },
  { id: 'f2', n: 'Eva' },
  { id: 'f3', n: 'tom', uid: TOM }
];

test('Live-Info an der Runde wird geprüft', () => {
  assert.deepEqual(sanitizeLiveInfo({ id: '', h: true }), { id: '', h: true });
  assert.deepEqual(sanitizeLiveInfo({ id: MAX.toUpperCase(), h: true, x: 1 }), { id: MAX, h: true });
  assert.deepEqual(sanitizeLiveInfo({ id: 'kaputt', h: true }), { id: '', h: true });
  assert.equal(sanitizeLiveInfo({ id: MAX }), null);
  assert.equal(sanitizeLiveInfo(null), null);
  assert.equal(sanitizeLiveInfo([1]), null);
  assert.deepEqual(sanitizeLiveInfo({ id: '', h: true, dev: 'dabc123' }), { id: '', h: true, dev: 'dabc123' });
  assert.deepEqual(sanitizeLiveInfo({ id: '', h: true, dev: 'X<script>' }), { id: '', h: true });
});

test('Nur das Gerät, das die Runde gestartet hat, lädt hoch', () => {
  assert.equal(lvIsUploader({ id: '', h: true, dev: 'dabc123' }, 'dabc123'), true);
  assert.equal(lvIsUploader({ id: '', h: true, dev: 'dabc123' }, 'dzzz999'), false, 'anderes eigenes Gerät (per Konto-Abgleich)');
  assert.equal(lvIsUploader({ id: '', h: true }, 'dzzz999'), true, 'Runden ohne Gerätekennung');
  assert.equal(lvIsUploader(null, 'dabc123'), false);
});

test('Zusammenführen nur bei gleicher Lochzahl', () => {
  const find = (rounds, f) => rounds.find(r => r.date === f.date && r.course === f.course) || null;
  const own9 = { id: 'r9', date: '2026-12-18', course: 'Sterngartl', holes: 9 };
  const own18 = { id: 'r18', date: '2026-12-18', course: 'Sterngartl', holes: 18 };
  const scorer = { date: '2026-12-18', course: 'Sterngartl', holes: 9 };
  assert.equal(lvMergeTarget([own9], scorer, find), own9);
  assert.equal(lvMergeTarget([own18], scorer, find), null);
  assert.equal(lvMergeTarget([], scorer, find), null);
});

test('Mitspieler mit Konto über den Namen (Groß-/Kleinschreibung egal)', () => {
  assert.deepEqual(lvPartnerUids(hostRound(), friends), [MAX, null, TOM]);
  assert.deepEqual(lvPartnerUids({ pl: [] }, friends), []);
});

test('Stand für den Server: alle Schläge und Spielformen, keine Details', () => {
  const p = lvPayload(hostRound(), [MAX, null, TOM]);
  assert.deepEqual(p.uids, [null, MAX, null, TOM]);
  assert.equal(p.cur, 2);
  assert.deepEqual(p.round.h[0], { par: 4, s: 4 });
  assert.equal(p.round.pl[0].s[2], 4);
  assert.equal(p.round.games[0].k, 'fourball');
  const text = JSON.stringify(p);
  assert.ok(!text.includes('"fw"') && !text.includes('"p":'), 'keine Fairways oder Putts');
  assert.ok(!text.includes('live'), 'die Live-Info selbst geht nicht mit');
});

test('Gespielte Löcher: das letzte, auf dem irgendwer etwas stehen hat', () => {
  const p = lvPayload(hostRound(), [MAX, null, TOM]);
  assert.equal(lvPlayedHoles(p.round), 3);
  assert.equal(lvPlayedHoles({ h: pars.map(par => ({ par, s: null })), pl: [] }), 0);
  const team = { h: pars.map(par => ({ par, s: null })), pl: [], games: [{ ts: [[null, 5], []] }] };
  assert.equal(lvPlayedHoles(team), 2);
});

test('Live-Runde aus Sicht von Max: er ist „Ich“, Peter Mitspieler, Teams gedreht', () => {
  const item = { host: HOST, round: lvPayload(hostRound(), [MAX, null, TOM]) };
  const fr = lvViewRound(item, { uid: MAX, senderName: 'Peter', nameOf: uid => (uid === TOM ? 'Tommy' : '') });
  assert.equal(fr.status, 'active');
  assert.equal(fr.cur, 2);
  assert.deepEqual(fr.h.slice(0, 3).map(x => x.s), [5, 5, 4]);
  assert.equal(fr.hi, 20.1);
  assert.deepEqual(fr.pl.map(p => p.n), ['Peter', 'Eva', 'Tommy']);
  assert.deepEqual(fr.pl[0].s.slice(0, 3), [4, 4, 3]);
  // Max war Team B → wird Team A, alle anderen mitgedreht
  assert.deepEqual(fr.games[0].t, [0, 1, 1, 0]);
});

test('Wer nicht in der Runde ist, bekommt keine Ansicht', () => {
  const item = { host: HOST, round: lvPayload(hostRound(), [MAX, null, TOM]) };
  assert.equal(lvViewRound(item, { uid: '99999999-9999-9999-9999-999999999999' }), null);
  assert.equal(lvViewRound(item, { uid: null }), null);
  assert.equal(lvViewRound({ host: HOST, round: { uids: [] } }, { uid: MAX }), null);
});

test('Zusammenführen: Details bleiben, Schläge, Mitspieler und Spielformen kommen vom Zähler', () => {
  const item = { host: HOST, round: lvPayload({ ...hostRound(), status: 'done' }, [MAX, null, TOM]) };
  const scorer = lvViewRound(item, { uid: MAX, senderName: 'Peter' });
  // Max hat selbst mitgetrackt: Putts, Fairways, GPS – auf Loch 2 hat er 6 statt 5, Loch 4 hat nur er
  const own = {
    id: 'rmax1', date: '2026-12-18', course: 'Sterngartl', holes: 9, status: 'done', cur: 8, hi: 20.3,
    tee: { label: 'Gelb', cr: 35.5, slope: 125 }, si: null, len: null,
    h: pars.map((par, i) => ({ par, s: [5, 6, 4, 6][i] ?? null, p: [2, 6, 2, 2][i] ?? null, fw: i === 0 ? 'left' : null, pen: 0, sand: null, ap: null, d1: null, cl: null, sh: i === 0 ? [{ lat: 1, lon: 2 }] : undefined })),
    pl: [{ n: 'Peter', hi: 12.4, s: [] }]
  };
  const { round, diffs } = lvMergeRounds(own, scorer);
  assert.equal(round.id, 'rmax1');
  assert.deepEqual(round.h.slice(0, 4).map(x => x.s), [5, 5, 4, 6], 'Zähler gilt, wo er etwas hat');
  assert.equal(round.h[1].p, 5, 'Putts nie mehr als Schläge');
  assert.equal(round.h[0].fw, 'left');
  assert.deepEqual(round.h[0].sh, [{ lat: 1, lon: 2 }]);
  assert.equal(round.hi, 20.3, 'eigenes Handicap bleibt');
  assert.deepEqual(round.si, [1, 3, 5, 7, 9, 2, 4, 6, 8], 'fehlende Vorgabenverteilung kommt vom Zähler');
  assert.deepEqual(round.pl.map(p => p.n), ['Peter', 'Eva', 'Tom']);
  assert.deepEqual(round.games[0].t, [0, 1, 1, 0]);
  assert.deepEqual(diffs, [{ hole: 2, own: 6, scorer: 5 }]);
  assert.equal(own.h[1].s, 6, 'die eigene Runde selbst bleibt unverändert');
});

test('Zusammenführen ohne Spielform beim Zähler nimmt alte Spielformen weg', () => {
  const r = hostRound();
  delete r.games;
  const scorer = lvViewRound({ host: HOST, round: lvPayload(r, [MAX, null, TOM]) }, { uid: MAX });
  const own = { ...hostRound(), id: 'rmax2', games: [{ id: 'g9', k: 'skins', t: [0, 0, 0, 0] }] };
  assert.equal(lvMergeRounds(own, scorer).round.games, undefined);
});

test('Hinweis auf abweichende Löcher', () => {
  assert.equal(lvDiffText([]), '');
  assert.match(lvDiffText([{ hole: 2, own: 6, scorer: 5 }]), /^Ein Loch weicht vom Zähler ab \(Loch 2: 6 → 5\)/);
  const many = [1, 2, 3, 4, 5].map(h => ({ hole: h, own: 5, scorer: 4 }));
  assert.match(lvDiffText(many), /^5 Löcher weichen .* …\) – es gilt der Zähler\.$/);
});

test('Offen für alle Golffreunde wird an der Runde gemerkt', () => {
  assert.deepEqual(sanitizeLiveInfo({ id: '', h: true, open: true }), { id: '', h: true, open: true });
  assert.deepEqual(sanitizeLiveInfo({ id: '', h: true, open: true, nf: true }), { id: '', h: true, open: true, nf: true });
  assert.deepEqual(sanitizeLiveInfo({ id: '', h: true, nf: true }), { id: '', h: true }, 'nf nur zusammen mit open');
});

test('Zuschauer ohne eigenen Platz in der Runde: Sicht des Zählers mit seinem Namen', () => {
  const item = { host: HOST, round: lvPayload(hostRound(), [MAX, null, TOM]) };
  const sp = lvSpectatorRound(item, { hostName: 'Peter', nameOf: uid => (uid === TOM ? 'Tommy' : '') });
  assert.equal(sp.spec, 'Peter');
  assert.equal(sp.status, 'active');
  assert.equal(sp.cur, 2);
  assert.deepEqual(sp.h.slice(0, 3).map(x => x.s), [4, 4, 3]);
  assert.deepEqual(sp.pl.map(p => p.n), ['Max', 'Eva', 'Tommy']);
  assert.deepEqual(sp.games[0].t, [0, 1, 0, 1], 'Teams wie beim Zähler');
  assert.equal(lvSpectatorRound({ round: {} }, {}), null);
});

test('Birdies und besser des Zählers', () => {
  const h = [{ par: 4, s: 3 }, { par: 5, s: 3 }, { par: 3, s: 1 }, { par: 4, s: 4 }, { par: 5, s: 2 }, { par: 4, s: null }];
  assert.deepEqual(lvBirdies({ h }), [
    { hole: 0, label: 'Birdie' }, { hole: 1, label: 'Eagle' }, { hole: 2, label: 'Hole-in-One' }, { hole: 4, label: 'Albatros' }
  ]);
  assert.deepEqual(lvBirdies(null), []);
});

test('Neue Birdies nur bei schon bekannten, laufenden Runden', () => {
  const round = { round: { h: [{ par: 4, s: 3 }, { par: 4, s: 4 }, { par: 3, s: 2 }] } };
  const items = [{ id: 'a', status: 'live', round }, { id: 'b', status: 'live', round }, { id: 'c', status: 'done', round }];
  const out = lvNewBirdies(items, ['a:0'], ['a', 'c']);
  assert.deepEqual(out.map(b => `${b.id}:${b.hole}:${b.label}`), ['a:2:Birdie']);
});
