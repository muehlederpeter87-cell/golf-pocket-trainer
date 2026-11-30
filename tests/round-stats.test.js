// Tests für die Rechenlogik der Runden. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/round-stats.js');

// Loch-Hilfe: Standardwerte wie in der App, einzelne Felder überschreibbar
const hole = (par, s, p, extra = {}) => ({ par, s, p, fw: null, pen: 0, sand: null, ap: null, d1: null, cl: null, ...extra });
const round = (h, extra = {}) => ({ holes: h.length, h, ...extra });
const PARS_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5]; // Par 72

test('Formatierung', () => {
  assert.equal(S.formatToPar(0), '±0');
  assert.equal(S.formatToPar(3), '+3');
  assert.equal(S.formatToPar(-2), '−2');
  assert.equal(S.formatDec(1.25), '1,3');
  assert.equal(S.formatDec(29.5, 0), '30');
});

test('Score-Namen und -Klassen', () => {
  assert.equal(S.scoreName(1, 3), 'Hole in One!');
  assert.equal(S.scoreName(2, 5), 'Albatros');
  assert.equal(S.scoreName(3, 5), 'Eagle');
  assert.equal(S.scoreName(3, 4), 'Birdie');
  assert.equal(S.scoreName(4, 4), 'Par');
  assert.equal(S.scoreName(5, 4), 'Bogey');
  assert.equal(S.scoreName(6, 4), 'Doppelbogey');
  assert.equal(S.scoreName(8, 4), '+4');
  assert.equal(S.scoreClass(null, 4), '');
  assert.equal(S.scoreClass(3, 5), 'eagle');
  assert.equal(S.scoreClass(4, 4), '');
  assert.equal(S.scoreClass(7, 4), 'double');
});

test('Grün in Regulation', () => {
  assert.equal(S.holeHitGir(hole(4, 4, 2)), true);   // 2 Schläge aufs Grün
  assert.equal(S.holeHitGir(hole(4, 3, 1)), true);   // Birdie
  assert.equal(S.holeHitGir(hole(4, 5, 2)), false);  // 3 Schläge aufs Grün
  assert.equal(S.holeHitGir(hole(3, 3, 2)), true);
  assert.equal(S.holeHitGir(hole(5, 5, 3)), true);   // Par 5: 2 Schläge aufs Grün
  assert.equal(S.holeHitGir(hole(5, 6, 2)), false);  // Par 5: 4 Schläge aufs Grün
  assert.equal(S.holeHitGir(hole(4, 4, null)), false); // ohne Putts nicht bestimmbar
  assert.equal(S.holeHitGir(hole(4, null, 2)), false);
});

test('Rundenstatistik: Grundwerte', () => {
  const st = S.computeRoundStats(round([
    hole(4, 3, 1, { fw: 'hit' }),   // Birdie, GIR
    hole(4, 4, 2, { fw: 'left' }),  // Par, GIR
    hole(3, 5, 3),                  // Doppelbogey, kein GIR (2 Schläge aufs Grün), 3-Putt
    hole(5, 6, 2, { fw: 'right', pen: 1 }), // Bogey, kein GIR
    hole(4, null, null)             // nicht gespielt
  ]));
  assert.equal(st.played, 4);
  assert.equal(st.strokes, 18);
  assert.equal(st.par, 16);
  assert.equal(st.toPar, 2);
  assert.equal(st.putts, 8);
  assert.equal(st.puttHoles, 4);
  assert.equal(st.threePutts, 1);
  assert.equal(st.gir, 2);
  assert.equal(st.girHoles, 4);
  assert.deepEqual([st.birdies, st.pars, st.bogeys, st.doubles], [1, 1, 1, 1]);
  assert.equal(st.pen, 1);
  // Fairways nur auf Par 4/5
  assert.deepEqual([st.fwHoles, st.fwHit, st.fwLeft, st.fwRight], [3, 1, 1, 1]);
});

test('Up & Down und Scrambling (nur bei verfehltem Grün)', () => {
  const st = S.computeRoundStats(round([
    hole(4, 4, 1),  // Grün verfehlt, Chip + 1 Putt = Par → Up & Down und Scrambling
    hole(4, 5, 1),  // Grün verfehlt, 1 Putt, aber Bogey → Up & Down, kein Scrambling
    hole(4, 4, 0),  // Chip-in zum Par → beides
    hole(5, 5, 3),  // Par 5 mit 2 Schlägen aufs Grün = GIR → kein Versuch
    hole(4, 6, 2),  // Grün verfehlt, 2 Putts → nichts
    hole(4, 4, 2)   // GIR → zählt nicht als Versuch
  ]));
  assert.equal(st.scrambleTry, 4);
  assert.equal(st.udOk, 3);
  assert.equal(st.scrambleOk, 2);
});

test('Sand Save und Sandschläge', () => {
  const st = S.computeRoundStats(round([
    hole(4, 4, 1, { sand: 1 }), // Save
    hole(4, 6, 2, { sand: 2 }), // kein Save
    hole(3, 3, 2, { sand: 0 }), // erfasst, kein Versuch
    hole(4, 5, 2)               // nicht erfasst
  ]));
  assert.equal(st.sandHoles, 3);
  assert.equal(st.sand, 3);
  assert.equal(st.sandTry, 2);
  assert.equal(st.sandOk, 1);
});

test('Schlag ins Grün und Abstand erster Putt', () => {
  const st = S.computeRoundStats(round([
    hole(4, 4, 2, { ap: 'green', d1: 3 }),
    hole(4, 4, 1, { ap: 'green', d1: 0 }),
    hole(4, 5, 3, { ap: 'short', d1: 3 }),
    hole(4, 4, 0, { ap: 'left', d1: 2 }) // Chip-in: Abstand zählt nicht
  ]));
  assert.equal(st.apHoles, 4);
  assert.deepEqual(st.ap, { green: 2, short: 1, long: 0, left: 1, right: 0 });
  assert.equal(st.d1Holes, 3);
  assert.equal(st.d1Sum, S.PUTT_DIST[3].mid * 2 + S.PUTT_DIST[0].mid);
  assert.deepEqual(st.d1[3], { n: 2, one: 0, three: 1 });
  assert.deepEqual(st.d1[0], { n: 1, one: 1, three: 0 });
  assert.equal(st.d1[2].n, 0);
});

test('Importierte Runde: Rundensummen ersetzen fehlende Lochwerte', () => {
  const h = PARS_18.map(par => hole(par, par + 1, null));
  const st = S.computeRoundStats(round(h, { ext: { putts: 33, fwPct: 50, girPct: 25 } }));
  assert.equal(st.putts, 33);
  assert.equal(st.puttHoles, 18);
  assert.equal(st.fwHoles, 14);
  assert.equal(st.fwHit, 7);
  assert.equal(st.girHoles, 18);
  assert.equal(st.gir, 5); // round(4,5)
});

test('Aggregat über mehrere Runden, hochgerechnet auf 18 Loch', () => {
  const nine = (s, p) => round([4, 4, 3, 5, 4, 4, 3, 4, 5].map(par => hole(par, par + s, p)));
  const agg = S.computeRoundsAggregate([nine(1, 2), nine(0, 2)]); // +9 und ±0 über 18 Loch
  assert.equal(agg.rounds, 2);
  assert.equal(agg.holes, 18);
  assert.equal(agg.toPar18, 9);
  assert.equal(agg.putts18, 36);
  assert.equal(agg.girPct, 50);
  assert.equal(agg.scrambleTry, 9);
  assert.equal(agg.scramblePct, 0);
  assert.equal(agg.udPct, 0);
  assert.equal(agg.fwPct, null); // keine Fairways erfasst
  assert.equal(agg.sandTry, 0);
  assert.equal(S.computeRoundsAggregate([]).toPar18, null);
});

test('Vorgabeschläge je Loch (WHS)', () => {
  assert.equal(S.strokesReceived(null, 1), 0);
  assert.equal(S.strokesReceived(18, 18), 1);
  assert.equal(S.strokesReceived(20, 2), 2);   // 18 + 2 → Hcp 1 und 2 bekommen zwei
  assert.equal(S.strokesReceived(20, 3), 1);
  assert.equal(S.strokesReceived(5, 6), 0);
  assert.equal(S.strokesReceived(-2, 18), -1); // Plus 2: auf den zwei leichtesten Löchern zurück
  assert.equal(S.strokesReceived(-2, 17), -1);
  assert.equal(S.strokesReceived(-2, 16), 0);
  // Summe über 18 Löcher = Spielvorgabe
  const sis = Array.from({ length: 18 }, (_, i) => i + 1);
  for (const ch of [-3, 0, 7, 18, 25, 40]) {
    assert.equal(sis.reduce((a, si) => a + S.strokesReceived(ch, si), 0), ch, `ch ${ch}`);
  }
});

test('Stableford', () => {
  assert.equal(S.holeStableford(hole(4, 4, 2), 0), 2);
  assert.equal(S.holeStableford(hole(4, 5, 2), 1), 2);
  assert.equal(S.holeStableford(hole(4, 3, 1), 1), 4);
  assert.equal(S.holeStableford(hole(4, 9, 2), 1), 0); // nie negativ
  assert.equal(S.holeStableford(hole(4, null, null), 1), 0);
});

test('Spielvorgabe und Score-Differential', () => {
  const tee = { cr: 72, slope: 113 };
  const si = Array.from({ length: 18 }, (_, i) => i + 1);
  const allPar = round(PARS_18.map(par => hole(par, par, 2)), { tee, hi: 0, si });
  assert.equal(S.roundCourseHcp(allPar), 0);
  assert.deepEqual(S.roundDifferential(allPar), { ags: 72, diff: 0 });

  // HCP 10, Slope 130, CR 71 → 10 × 130/113 + (71 − 72) = 10,5 → 11
  assert.equal(S.roundCourseHcp(round(PARS_18.map(par => hole(par, par, 2)), { tee: { cr: 71, slope: 130 }, hi: 10 })), 11);

  // Netto-Doppelbogey als Obergrenze: mit Spielvorgabe 0 zählt eine 10 auf Par 4 nur als 6
  const blowUp = round(PARS_18.map((par, i) => hole(par, i === 0 ? 10 : par, 2)), { tee, hi: 0, si });
  assert.equal(S.roundDifferential(blowUp).ags, 74);
  // ohne Handicap: Obergrenze Par + 5
  const noHi = round(PARS_18.map((par, i) => hole(par, i === 0 ? 12 : par, 2)), { tee });
  assert.equal(S.roundCourseHcp(noHi), null);
  assert.equal(S.roundDifferential(noHi).ags, 77);

  // Differential = 113/Slope × (AGS − CR), auf eine Stelle gerundet
  const r = round(PARS_18.map(par => hole(par, par + 1, 2)), { tee: { cr: 70.4, slope: 125 } });
  assert.equal(S.roundDifferential(r).diff, Math.round((113 / 125) * (90 - 70.4) * 10) / 10);

  // nur vollständige 18-Loch-Runden mit Abschlag
  assert.equal(S.roundDifferential(round(PARS_18.map(par => hole(par, par, 2)))), null);
  assert.equal(S.roundDifferential(round(PARS_18.map((par, i) => hole(par, i ? par : null, 2)), { tee })), null);
});

test('Häufigster Fehlschlag ins Grün', () => {
  const agg = ap => ({ ap: { green: 0, short: 0, long: 0, left: 0, right: 0, ...ap } });
  assert.equal(S.approachMissPattern(agg({ short: 3 })), null); // unter 4 Fehlschlägen
  assert.deepEqual(S.approachMissPattern(agg({ short: 3, left: 1, green: 9 })), { key: 'short', label: 'Kurz', pct: 75 });
  assert.equal(S.approachMissPattern(agg({ short: 1, long: 1, left: 1, right: 1, green: 2 })), null); // kein Muster
});

test('Größtes Score-Leck', () => {
  const base = { holes: 18, toPar18: 18, putts18: null, girPct: null, fwPct: null, pen18: null, ap: { green: 0, short: 0, long: 0, left: 0, right: 0 } };
  assert.equal(S.findBiggestLeak({ ...base, holes: 8 }), null);
  assert.equal(S.findBiggestLeak({ ...base, toPar18: null }), null);
  assert.equal(S.findBiggestLeak(base).key, 'wedges'); // nichts erfasst → ausgeglichen
  // Bei +18 sind 32,7 Putts typisch → 38 Putts kosten ~5,3 Schläge
  const putting = S.findBiggestLeak({ ...base, putts18: 38, pen18: 1.5 });
  assert.equal(putting.key, 'putting');
  assert.match(putting.title, /^Putten · geschätzt ca\. 5,3 Schläge/);
  assert.equal(S.findBiggestLeak({ ...base, putts18: 32, pen18: 6 }).key, 'warmup');
});

test('Runde als Training gutschreiben', () => {
  const r = n => round(PARS_18.map((par, i) => hole(par, i < n ? par : null, null)));
  assert.equal(S.roundCreditHoles(r(8)), null);
  assert.equal(S.roundCreditHoles(r(9)), 9);
  assert.equal(S.roundCreditHoles(r(17)), 9);
  assert.equal(S.roundCreditHoles(r(18)), 18);
});
