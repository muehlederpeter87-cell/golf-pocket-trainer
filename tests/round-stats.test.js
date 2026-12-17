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
  assert.deepEqual(st.d1[3], { n: 2, one: 0, three: 1, putts: 5 });
  assert.deepEqual(st.d1[0], { n: 1, one: 1, three: 0, putts: 1 });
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
  // Bei +18 (passt zu HCP ≈ 13,7) sind laut Referenztabelle 33,1 Putts typisch → 38 Putts kosten ~4,9 Schläge
  const putting = S.findBiggestLeak({ ...base, putts18: 38, pen18: 1.5 });
  assert.equal(putting.key, 'putting');
  assert.match(putting.text, /etwa 33,1 typisch/);
  assert.match(putting.title, /^Putten · geschätzt ca\. 4,9 Schläge/);
  assert.equal(S.findBiggestLeak({ ...base, putts18: 32, pen18: 6 }).key, 'warmup');
});

test('Runde als Training gutschreiben', () => {
  const r = n => round(PARS_18.map((par, i) => hole(par, i < n ? par : null, null)));
  assert.equal(S.roundCreditHoles(r(8)), null);
  assert.equal(S.roundCreditHoles(r(9)), 9);
  assert.equal(S.roundCreditHoles(r(17)), 9);
  assert.equal(S.roundCreditHoles(r(18)), 18);
});

// Runde mit Datum und Id für die Verlaufs-Tests
const dated = (id, date, h, extra = {}) => ({ id, date, course: 'Test', ...round(h, extra) });
const NINE = [4, 4, 3, 5, 4, 4, 3, 4, 5];

test('Verlauf: Reihenfolge, Mindestumfang und Werte je Runde', () => {
  const rounds = [
    dated('b', '2026-05-02', NINE.map(par => hole(par, par + 1, 2))),           // +9 auf 9 Loch → +18 / 18
    dated('a', '2026-05-01', PARS_18.map(par => hole(par, par, 2))),            // ±0
    dated('c', '2026-05-03', NINE.slice(0, 8).map(par => hole(par, par, 2)))    // nur 8 Loch → zählt nicht
  ];
  const s = S.roundMetricSeries(rounds, 'toPar');
  assert.deepEqual(s.map(p => p.id), ['a', 'b']); // älteste zuerst, 8-Loch-Runde fehlt
  assert.deepEqual(s.map(p => p.v), [0, 18]);
  assert.equal(S.roundMetricSeries(rounds, 'gibtsnicht').length, 0);
  // Prozentwerte schon ab einem Versuch
  assert.equal(S.roundMetricSeries(rounds, 'gir').length, 3);
});

test('Verlauf: Prozentwerte werden nach Versuchen gewichtet', () => {
  const fw = (id, date, hits, of) => dated(id, date, Array.from({ length: of }, (_, i) => hole(4, 4, 2, { fw: i < hits ? 'hit' : 'left' })));
  const s = S.roundMetricSeries([fw('a', '2026-01-01', 3, 4), fw('b', '2026-01-02', 1, 10)], 'fw');
  assert.deepEqual(s.map(p => p.v), [75, 10]);
  assert.equal(Math.round(s[1].avg * 10) / 10, 28.6); // 4 von 14, nicht (75 + 10) / 2
});

test('Verlauf: gleitender Schnitt über die letzten 5 Runden', () => {
  const rounds = [0, 1, 2, 3, 4, 5, 6].map(i => dated(`r${i}`, `2026-03-0${i + 1}`, PARS_18.map(par => hole(par, par, i % 2 ? 2 : 1))));
  const s = S.roundMetricSeries(rounds, 'putts');
  // Putts/18 abwechselnd 18 und 36
  assert.deepEqual(s.map(p => p.v), [18, 36, 18, 36, 18, 36, 18]);
  assert.equal(s[0].avg, 18);
  assert.equal(s[1].avg, 27);
  assert.equal(s[6].avg, (18 + 36 + 18 + 36 + 18) / 5); // Runden 2–6
});

test('Verlauf: Zusammenfassung mit Bestwert und Trend', () => {
  const r = (i, over) => dated(`r${i}`, `2026-04-${String(i + 10)}`, PARS_18.map((par, h) => hole(par, par + (h < over ? 1 : 0), 2)));
  const overs = [18, 17, 18, 16, 16, 12, 11, 13, 10, 12]; // ältere 5: Ø 17, neuere 5: Ø 11,6 (max. +18 je Runde)
  const s = S.roundMetricSeries(overs.map((o, i) => r(i, o)), 'toPar');
  const sum = S.roundMetricSummary(s, 'toPar');
  assert.equal(sum.best.v, 10);
  assert.equal(sum.last.v, 12);
  assert.equal(Math.round(sum.avg * 10) / 10, 14.3);
  assert.equal(sum.trend.dir, 'better');
  assert.equal(Math.round(sum.trend.delta * 10) / 10, -5.4);
  // Prozent: höher ist besser; kleine Änderungen gelten als gleich
  const pct = (id, i, hits) => dated(id, `2026-02-${10 + i}`, Array.from({ length: 10 }, (_, k) => hole(4, 4, 2, { fw: k < hits ? 'hit' : 'left' })));
  const fw = S.roundMetricSeries([5, 5, 5, 5, 5, 5, 5, 5].map((h, i) => pct(`f${i}`, i, h)), 'fw');
  assert.equal(S.roundMetricSummary(fw, 'fw').trend.dir, 'same');
  // zu wenige Runden für einen Trend
  assert.equal(S.roundMetricSummary(s.slice(0, 7), 'toPar').trend, null);
  assert.equal(S.roundMetricSummary([], 'toPar'), null);
});

test('Verlauf: Score-Differential nur für passende Runden', () => {
  const tee = { cr: 72, slope: 113 };
  const s = S.roundMetricSeries([
    dated('a', '2026-06-01', PARS_18.map(par => hole(par, par + 1, 2)), { tee }),
    dated('b', '2026-06-02', PARS_18.map(par => hole(par, par + 1, 2))),          // ohne Abschlag
    dated('c', '2026-06-03', NINE.map(par => hole(par, par, 2)), { tee })         // 9 Loch
  ], 'diff');
  assert.deepEqual(s.map(p => [p.id, p.v]), [['a', 18]]);
});

test('Verlauf: Formatierung', () => {
  assert.equal(S.formatMetric('toPar', 12), '+12');
  assert.equal(S.formatMetric('toPar', 11.64), '+11,6');
  assert.equal(S.formatMetric('toPar', -1), '−1');
  assert.equal(S.formatMetric('putts', 31.25), '31,3');
  assert.equal(S.formatMetric('putts', 31), '31');
  assert.equal(S.formatMetric('pen', 0.02), '0');
  assert.equal(S.formatMetric('gir', 33.4), '33 %');
  assert.equal(S.formatMetric('d1', 4.25), '4,3 m');
  assert.equal(S.formatMetric('gir', null), '–');
  assert.equal(S.formatMetricDelta('toPar', -6.4), '6,4 Schläge');
  assert.equal(S.formatMetricDelta('putts', 1.04), '1,0 Schlag');
  assert.equal(S.formatMetricDelta('gir', 7.6), '8 Prozentpunkte');
  assert.equal(S.formatMetricDelta('d1', -0.5), '0,5 m');
});

test('Referenzwerte: Handicap-Klassen', () => {
  const n = hi => S.hcpClassOf(hi).n;
  assert.equal(S.hcpClassOf(null), null);
  assert.equal(S.hcpClassOf('none'), null);
  assert.deepEqual([-3, 0, 4.4, 4.5, 11.4, 11.5, 18.4, 18.5, 26.4, 26.5, 36, 36.1, 54].map(n), [1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
});

test('Referenzwerte: Stützstellen, Interpolation und Richtung', () => {
  assert.equal(S.hcpReferenceAt(10).gir, 33);
  assert.equal(S.hcpReferenceAt(12.5).gir, 29);          // Mitte zwischen 33 (HCP 10) und 25 (HCP 15)
  assert.equal(S.hcpReferenceAt(-3).putts, 30.5);        // Plus-Handicap: wie Scratch
  assert.equal(S.hcpReferenceAt(60).putts, 39);          // über 54 begrenzt
  assert.equal(S.hcpReferenceAt(10).toPar, 13.8);        // 1,13 × 10 + 2,5
  // je höher das Handicap, desto schlechter jeder Richtwert
  for (const key of ['toPar', 'putts', 'pen', 'birdies', 'fw', 'gir', 'ud', 'scr', 'sand']) {
    for (let hi = 0; hi < 54; hi += 1) {
      const a = S.hcpReferenceAt(hi)[key], b = S.hcpReferenceAt(hi + 1)[key];
      assert.ok(S.ROUND_METRICS[key].better === 'low' ? b >= a : b <= a, `${key} bei HCP ${hi}`);
    }
  }
  // Prozentwerte im gültigen Bereich
  S.HCP_REF_ANCHORS.forEach(a => ['fw', 'gir', 'ud', 'scr', 'sand'].forEach(k => assert.ok(a[k] > 0 && a[k] <= 100)));
});

test('Referenzwerte: Klasse und Vergleich', () => {
  const k3 = S.HCP_CLASSES[2];
  assert.equal(S.hcpClassReference(k3, 'gir'), 25);
  assert.equal(S.hcpClassReference(k3, 'putts'), 33.3);
  assert.equal(S.hcpClassReference(k3, 'toPar'), 20);
  assert.equal(S.hcpClassReference(k3, 'd1'), null);    // kein verlässlicher Richtwert
  assert.equal(S.hcpClassReference(null, 'gir'), null);
  assert.equal(S.compareToReference('gir', 30, 25), 'better');
  assert.equal(S.compareToReference('gir', 24, 25), 'same');
  assert.equal(S.compareToReference('putts', 34, 33.3), 'worse');
  assert.equal(S.compareToReference('putts', 33.2, 33.3), 'same');
  assert.equal(S.compareToReference('toPar', 15, 20), 'better');
  assert.equal(S.compareToReference('gir', null, 25), null);
});

test('Strokes Gained Putten: Tour-Baseline', () => {
  assert.equal(S.tourExpectedPutts(3 * 0.3048), 1.04);       // 3 ft
  assert.equal(S.tourExpectedPutts(10 * 0.3048), 1.61);      // 10 ft
  assert.equal(S.tourExpectedPutts(0.1), 1.01);              // unter 2 ft begrenzt
  assert.equal(S.tourExpectedPutts(40), 2.4);                // über 90 ft begrenzt
  // je weiter, desto mehr erwartete Putts – auch je Abstandsstufe
  for (let m = 0.5; m < 30; m += 0.25) assert.ok(S.tourExpectedPutts(m + 0.25) >= S.tourExpectedPutts(m));
  S.PUTT_DIST_EXPECTED.forEach((v, i, a) => { if (i) assert.ok(v > a[i - 1]); });
  assert.ok(S.PUTT_DIST_EXPECTED[0] > 1 && S.PUTT_DIST_EXPECTED[0] < 1.05);  // unter 1 m: fast immer 1 Putt
  assert.ok(S.PUTT_DIST_EXPECTED[3] > 1.75 && S.PUTT_DIST_EXPECTED[3] < 1.9); // 4–7 m
});

test('Strokes Gained Putten: je Runde und hochgerechnet', () => {
  const E = S.PUTT_DIST_EXPECTED;
  const st = S.computeRoundStats(round([
    hole(4, 4, 2, { d1: 3 }),   // 4–7 m, 2 Putts
    hole(4, 4, 1, { d1: 4 }),   // 7–12 m gelocht
    hole(4, 5, 3, { d1: 2 }),   // 2–4 m, 3 Putts
    hole(4, 4, 2),              // ohne Abstand → zählt nicht
    hole(4, 3, 0, { d1: 1 })    // Chip-in → zählt nicht
  ]));
  assert.equal(st.d1Holes, 3);
  assert.equal(Math.round(st.sgPutt * 1000), Math.round((E[3] - 2 + E[4] - 1 + E[2] - 3) * 1000));
  // pro 18 Loch erst ab 9 Grüns
  assert.equal(S.computeRoundsAggregate([round([hole(4, 4, 2, { d1: 3 })])]).sgPutt18, null);
  const nine = round(Array.from({ length: 9 }, () => hole(4, 4, 2, { d1: 3 })));
  assert.equal(Math.round(S.computeRoundsAggregate([nine]).sgPutt18 * 100) / 100, Math.round((E[3] - 2) * 18 * 100) / 100);
  // Kennzahl im Verlauf: höher ist besser, ab 9 Grüns
  const series = S.roundMetricSeries([{ id: 'a', date: '2026-07-01', course: 'X', ...nine }], 'sgPutt');
  assert.equal(series.length, 1);
  assert.equal(S.ROUND_METRICS.sgPutt.better, 'high');
});

test('Strokes Gained Putten: Formatierung', () => {
  assert.equal(S.formatSigned(0.44), '+0,4');
  assert.equal(S.formatSigned(-2.06), '−2,1');
  assert.equal(S.formatSigned(0.04), '±0,0');
  assert.equal(S.formatMetric('sgPutt', -1.25), '−1,3');
  assert.equal(S.formatMetricDelta('sgPutt', -0.96), '1,0 Schlag');
  assert.equal(S.hcpClassReference(S.HCP_CLASSES[2], 'sgPutt'), null); // kein Klassenwert, Referenz ist die Tour
});

test('Kurzspiel pro Loch für die Loch-Eingabe', () => {
  assert.deepEqual(S.holeShortGame(hole(4, null, null)), { ud: null, scr: null, sand: null });
  assert.deepEqual(S.holeShortGame(hole(4, 4, 2)), { ud: null, scr: null, sand: null }); // GIR
  assert.deepEqual(S.holeShortGame(hole(4, 4, 1)), { ud: true, scr: true, sand: null });
  assert.deepEqual(S.holeShortGame(hole(4, 5, 1)), { ud: true, scr: false, sand: null });
  assert.deepEqual(S.holeShortGame(hole(4, 6, 2, { sand: 2 })), { ud: false, scr: false, sand: false });
  assert.deepEqual(S.holeShortGame(hole(4, 4, 1, { sand: 1 })), { ud: true, scr: true, sand: true });
  assert.deepEqual(S.holeShortGame(hole(3, 3, 2, { sand: 0 })), { ud: null, scr: null, sand: null });
});

// v4.66.0: Runden-Form – Ergebnisse im Verhältnis zum Handicap
test('Runden-Form: Leistung gegenüber dem Handicap', () => {
  // 18 Loch, je ein Schlag über Par = +18; erwartet bei HCP 18: 1,13 × 18 + 2,5 = 22,8 → 4,8 Schläge besser
  const r18 = (hi, over = 1, extra = {}) => round(PARS_18.map(par => hole(par, par + over, 2)), { date: '2026-11-20', hi, ...extra });
  const p = S.roundFormPerformance(r18(18));
  assert.equal(p.perf, 4.8);
  assert.ok(p.score > 50 && p.score < 100);
  assert.equal(p.w, 1);
  // Gleiche Runde, aber HCP 4: deutlich schlechter als erwartet
  assert.ok(S.roundFormPerformance(r18(4)).score < 50);
  // Genau auf HCP-Niveau → 50
  assert.equal(S.roundFormPerformance(round(PARS_18.map(par => hole(par, par, 2)), { date: '2026-11-20', hi: -2.5 / 1.13 })).score, 50);
  // Ohne HCP an der Runde: eigener HCP als Ersatz; ganz ohne HCP keine Wertung
  assert.equal(S.roundFormPerformance(r18(undefined), 18).perf, 4.8);
  assert.equal(S.roundFormPerformance(r18(undefined)), null);
  // Weniger als 9 Loch: keine Wertung
  assert.equal(S.roundFormPerformance(round(PARS_18.map((par, i) => hole(par, i < 6 ? par : null, null)), { date: '2026-11-20', hi: 18 })), null);
  // Mit Abschlag (CR/Slope): über das Score-Differential
  const withTee = r18(18, 1, { tee: { cr: 72, slope: 113 } });
  assert.equal(S.roundFormPerformance(withTee).perf, Math.round((18 + 2.2 - 18) * 10) / 10);
});

test('Runden-Form: gleich viele Schläge wiegen bei hohem HCP weniger', () => {
  const mk = (hi, toPar) => {
    const h = PARS_18.map(par => hole(par, par, 2));
    for (let i = 0; i < toPar; i++) h[i % 18].s++;
    return round(h, { date: '2026-11-20', hi });
  };
  // jeweils 4 Schläge besser als erwartet
  const low = S.roundFormPerformance(mk(2, Math.round(1.13 * 2 + 2.5 - 4)));
  const high = S.roundFormPerformance(mk(30, Math.round(1.13 * 30 + 2.5 - 4)));
  assert.ok(low.score > high.score);
});

test('Runden-Form: Zeitfenster, Gewichtung und Kombination mit dem Training', () => {
  const pts = [
    { date: '2026-11-28', score: 80, perf: 3, w: 1 },
    { date: '2026-11-01', score: 30, perf: -3, w: 1 },
    { date: '2026-09-01', score: 0, perf: -10, w: 1 } // älter als 6 Wochen
  ];
  const f = S.roundFormAt(pts, '2026-11-30');
  assert.equal(f.n, 2);
  assert.ok(f.value > 55 && f.value < 80); // neuere Runde zählt mehr
  assert.equal(S.roundFormAt(pts, '2026-08-01'), null);
  // Runden nach dem Stichtag zählen nicht
  assert.equal(S.roundFormAt(pts, '2026-11-27').n, 1);
  // Ohne Runden: reine Trainingsform
  assert.deepEqual(S.combineGolfForm(70, null), { value: 70, roundShare: 0 });
  // Volle Runden-Evidenz: 40 % Rundenanteil
  assert.equal(S.combineGolfForm(50, { value: 100, weight: 2 }).value, 70);
  // Wenig Evidenz: kleinerer Anteil
  assert.equal(S.combineGolfForm(50, { value: 100, weight: 1 }).value, 60);
});

test('Performance-Bereiche: Wert auf der Handicap-Kurve (v4.73.0)', () => {
  assert.equal(S.hcpLevelForMetric('gir', 55), 0);
  assert.equal(S.hcpLevelForMetric('gir', 80), 0, 'besser als Scratch bleibt Scratch');
  assert.equal(S.hcpLevelForMetric('gir', 33), 10);
  assert.equal(S.hcpLevelForMetric('gir', 1), 54, 'schlechter als HCP 54 bleibt 54');
  assert.equal(S.hcpLevelForMetric('putts', 32.5), 10, 'weniger Putts ist besser');
  assert.equal(S.hcpLevelForMetric('toPar', 10), null);
  assert.equal(S.hcpLevelForMetric('gir', null), null);
  assert.equal(S.perfAreaScore('fw', 56), 100);
  assert.equal(S.perfAreaScore('fw', 28), 0);
  assert.equal(S.perfAreaScore('ud', 27), Math.round((34 / 54) * 100));
  assert.equal(S.perfAreaScore('putts', undefined), null);
  assert.deepEqual(S.PERF_AREAS.map(a => a.metric), ['fw', 'gir', 'ud', 'putts']);
});

/* --- v4.75.0: Strokes Gained aus getrackten Schlägen, Streuung --- */
const GP = { lat: 48.2, lon: 14.3 };
// Punkt m Meter südlich der Grünmitte, side Meter nach Osten (= rechts, wenn man nach Norden spielt)
const pt = (m, side = 0, extra = {}) => ({ lat: GP.lat - m / 110574, lon: GP.lon + side / (Math.cos(GP.lat * Math.PI / 180) * 111320), acc: 4, ...extra });

test('Erwartete Schläge (Tour-Baseline)', () => {
  assert.ok(Math.abs(S.expectedStrokes('tee', 400 * 0.9144) - 3.99) < 0.01);
  assert.ok(Math.abs(S.expectedStrokes('fw', 100 * 0.9144) - 2.8) < 0.01);
  assert.ok(S.expectedStrokes('rough', 100) > S.expectedStrokes('fw', 100), 'Rough ist schwerer als Fairway');
  assert.ok(S.expectedStrokes('rec', 100) > S.expectedStrokes('sand', 100));
  assert.equal(S.expectedStrokes('green', 0.5), 1.01);
});

test('Getrackte Schläge werden geprüft', () => {
  const out = S.sanitizeTrackedHole({ sh: [pt(350, 0, { lie: 'tee', cl: ' Driver ' }), pt(100, 0, { lie: 'lava' }), { lat: 'x', lon: 1, lie: 'fw' }], ge: pt(3), gp: { lat: 48.2, lon: 14.3, acc: 3 } });
  assert.equal(out.sh.length, 1);
  assert.equal(out.sh[0].cl, 'Driver');
  assert.equal(out.sh[0].lie, 'tee');
  assert.deepEqual(out.gp, { lat: 48.2, lon: 14.3 });
  assert.ok(out.ge);
  assert.deepEqual(S.sanitizeTrackedHole({}), {});
});

test('Strokes Gained eines Lochs', () => {
  // Par 4: Abschlag aus 366 m, zweiter Schlag aus 137 m vom Fairway, aufs Grün (erster Putt 1–2 m), 2 Putts = 4
  const x = { par: 4, s: 4, p: 2, pen: 0, d1: 1, gp: GP, sh: [pt(366, 0, { lie: 'tee', cl: 'Driver' }), pt(137, 0, { lie: 'fw', cl: 'Eisen 7' })] };
  const sg = S.holeStrokesGained(x);
  const e = (lie, m) => S.expectedStrokes(lie, m);
  assert.ok(Math.abs(sg.ott - (e('tee', 366) - e('fw', 137) - 1)) < 0.02);
  assert.ok(Math.abs(sg.putt - (e('green', 1.5) - 2)) < 0.001);
  assert.ok(Math.abs(sg.total - (e('tee', 366) - 4)) < 0.02, 'Summe = erwartete Schläge vom Abschlag − Score');
  assert.equal(sg.arg, 0);
  // Score passt nicht zu Schlägen + Putts + Strafe → nicht gewertet
  assert.equal(S.holeStrokesGained({ ...x, s: 5 }), null);
  // Strafschlag zählt auf Par 4 beim Abschlag
  const pen = S.holeStrokesGained({ ...x, s: 5, pen: 1 });
  assert.ok(Math.abs(pen.ott - (sg.ott - 1)) < 1e-9);
  // Chip-in ohne Putts: letzter Schlag endet im Loch; Schlag aus 15 m zählt als Kurzspiel
  const chip = S.holeStrokesGained({ par: 3, s: 2, p: 0, pen: 0, d1: null, gp: GP, sh: [pt(150, 0, { lie: 'tee' }), pt(15, 0, { lie: 'rough' })] });
  assert.ok(chip.app !== 0 && chip.arg > 0, 'Par-3-Abschlag = Annäherung, Chip-in = Kurzspiel gewonnen');
  assert.equal(chip.putt, 0);
  // Ohne Grünmitte oder ohne Abstand zum ersten Putt: nicht gewertet
  assert.equal(S.holeStrokesGained({ ...x, gp: null }), null);
  assert.equal(S.holeStrokesGained({ ...x, d1: null }), null);
  assert.ok(S.holeStrokesGained({ ...x, d1: null, ge: pt(4) }), 'Ball auf dem Grün ersetzt den Abstand');
});

test('Rundenwerte und Schnitt mit Strokes Gained', () => {
  const x = { par: 4, s: 4, p: 2, pen: 0, d1: 1, fw: null, sand: null, ap: null, cl: null, gp: GP, sh: [pt(366, 0, { lie: 'tee', cl: 'Driver' }), pt(137, 0, { lie: 'fw', cl: 'Eisen 7' })] };
  const r = round(Array.from({ length: 9 }, () => ({ ...x })));
  const st = S.computeRoundStats(r);
  assert.equal(st.sgHoles, 9);
  assert.equal(st.trackedHoles, 9);
  const agg = S.computeRoundsAggregate([r]);
  assert.ok(Math.abs(agg.sg18.total - (S.expectedStrokes('tee', 366) - 4) * 18) < 0.3);
  assert.equal(S.computeRoundsAggregate([round(Array.from({ length: 8 }, () => ({ ...x })))]).sg18, null, 'unter 9 Löchern kein Schnitt');
  assert.ok(S.ROUND_METRICS.sgOtt && S.ROUND_METRICS.sgTot);
});

test('Streuung relativ zur Linie zum Grün', () => {
  // Schlag aus 150 m, landet 140 m weiter und 12 m rechts
  const x = { par: 4, s: 3, p: 1, gp: GP, sh: [pt(150, 0, { lie: 'fw', cl: 'Eisen 7' })], ge: pt(10, 12) };
  const pts = S.shotDispersion([{ date: '2026-12-01', h: [x] }]);
  assert.equal(pts.length, 1);
  assert.ok(Math.abs(pts[0].along - 140) < 1);
  assert.ok(Math.abs(pts[0].side - 12) < 1, 'rechts ist positiv');
  assert.equal(pts[0].club, 'Eisen 7');
  const sum = S.dispersionSummary([pts[0], { ...pts[0], side: -4, m: 130 }]);
  assert.equal(sum.n, 2);
  assert.equal(sum.within10, 50);
  assert.equal(S.dispersionSummary([pts[0]]), null);
});

/* Mitspieler und Stableford (v4.76.0) */
function partnerRound() {
  const pars = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];
  return {
    holes: 18,
    tee: { label: 'Gelb', cr: 72, slope: 113 },
    si: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
    hi: 18,
    h: pars.map(par => ({ par, s: par + 1 })),
    pl: []
  };
}

test('sanitizePartners: Name Pflicht, max. 3, Schläge passend zur Lochzahl', () => {
  const out = S.sanitizePartners([
    { n: '  Anna   Maier ', hi: 12.34, s: [4, 25, 'x', 3] },
    { n: '', hi: 5, s: [] },
    { n: 'Ben', hi: 99, s: null },
    { n: 'Cara', hi: -2 },
    { n: 'Dora' }
  ], 9);
  assert.equal(out.length, 3);
  assert.deepEqual(out[0], { n: 'Anna Maier', hi: 12.3, s: [4, null, null, 3, null, null, null, null, null] });
  assert.equal(out[1].hi, null);
  assert.equal(out[2].hi, -2);
  assert.equal(out[2].s.length, 9);
  assert.deepEqual(S.sanitizePartners('kaputt', 18), []);
});

test('playerRoundResult: Spielvorgabe und Stableford für Mitspieler', () => {
  const r = partnerRound();
  // HCP 18, CR = Par, Slope 113 → Spielvorgabe 18, Bogey überall = 2 Punkte
  const me = S.playerRoundResult(r, r.h.map(x => x.s), 18);
  assert.equal(me.ch, 18);
  assert.equal(me.stb, 36);
  assert.equal(me.toPar, 18);
  // Scratch-Spieler mit Bogeys: 1 Punkt pro Loch
  const scratch = S.playerRoundResult(r, r.h.map(x => x.s), 0);
  assert.equal(scratch.stb, 18);
  // Ohne Handicap: nur Brutto
  const none = S.playerRoundResult(r, r.h.map(x => x.par), null);
  assert.equal(none.stb, null);
  assert.equal(none.toPar, 0);
  // Offene Löcher zählen nicht
  const part = S.playerRoundResult(r, [4, null, ...Array(16).fill(null)], 18);
  assert.equal(part.played, 1);
  assert.equal(part.stb, 3);
  // 9 Loch: keine Spielvorgabe
  assert.equal(S.playerCourseHcp({ ...r, holes: 9 }, 18), null);
});

test('roundLeaderboard: sortiert nach Stableford, bei fehlendem HCP nach Brutto', () => {
  const r = partnerRound();
  r.pl = [
    { n: 'Anna', hi: 0, s: r.h.map(x => x.par) },       // 36 Punkte, Brutto ±0
    { n: 'Ben', hi: 36, s: r.h.map(x => x.par + 2) }    // 36 Vorgabe, Doppelbogey = 2 Punkte → 36
  ];
  let lb = S.roundLeaderboard(r);
  assert.equal(lb.byStb, true);
  assert.deepEqual(lb.rows.map(x => [x.name, x.stb, x.rank]), [['Ich', 36, 1], ['Anna', 36, 1], ['Ben', 36, 1]]);
  r.pl[1].s[0] = 1; // Ben: Ass auf Loch 1 → mehr Punkte
  lb = S.roundLeaderboard(r);
  assert.equal(lb.rows[0].name, 'Ben');
  assert.equal(lb.rows[1].rank, 2);
  r.pl[0].hi = null;
  lb = S.roundLeaderboard(r);
  assert.equal(lb.byStb, false);
  assert.equal(lb.rows[0].name, 'Anna');
  assert.equal(lb.rows[0].stb, null);
});

test('Score-Vorschlag aus Schlag ins Grün, Putts und Strafen', () => {
  const h = (o) => Object.assign({ par: 4, s: null, p: null, ap: null, pen: 0, sand: null }, o);
  assert.equal(S.suggestHoleScore(h({ p: 2 })), null, 'ohne Schlag ins Grün kein Vorschlag');
  assert.equal(S.suggestHoleScore(h({ ap: 'green' })), null, 'ohne Putts kein Vorschlag');
  assert.equal(S.suggestHoleScore(h({ ap: 'green', p: 2 })), 4, 'Grün getroffen, 2 Putts = Par');
  assert.equal(S.suggestHoleScore(h({ ap: 'short', p: 1 })), 4, 'verfehlt, Chip und 1 Putt = Par');
  assert.equal(S.suggestHoleScore(h({ ap: 'left', p: 2, pen: 1 })), 6, 'verfehlt, 2 Putts, 1 Strafschlag');
  assert.equal(S.suggestHoleScore(h({ ap: 'right', p: 1, sand: 2 })), 5, 'zwei Bunkerschläge statt Chip');
  assert.equal(S.suggestHoleScore(h({ par: 3, ap: 'green', p: 0 })), 1, 'Hole in One');
  assert.equal(S.suggestHoleScore(h({ par: 5, ap: 'green', p: 1 })), 4, 'Par 5: Grün in Regulation, 1 Putt = Birdie');
});

test('Mitspieler mit eigenem Abschlag: Spielvorgabe nach seinem Rating (v4.196.0)', () => {
  const r = { holes: 18, tee: { label: 'Weiß', cr: 70.3, slope: 128 }, si: Array.from({ length: 18 }, (_, i) => i + 1), h: Array(18).fill(null).map(() => ({ par: 4, s: 5 })) };
  // Par 72: 18,4 × 128/113 + (70,3 − 72) = 19,1 → 19
  assert.equal(S.playerCourseHcp(r, 18.4), 19);
  const red = { label: 'Rot (Damen)', cr: 70.3, slope: 121 };
  assert.equal(S.playerCourseHcp(r, 30, red), 30); // 32,1 − 1,7 = 30,4
  // abweichendes Par des Abschlags
  assert.equal(S.playerCourseHcp(r, 30, { ...red, par: 73 }), 29);
  const [p] = S.sanitizePartners([{ n: 'Anna', hi: 30, s: [], tee: red }], 18);
  assert.deepEqual(p.tee, red);
  assert.equal(S.sanitizePartners([{ n: 'Max', hi: 10, s: [], tee: { cr: 'x' } }], 18)[0].tee, undefined);
  r.pl = [p];
  const lb = S.roundLeaderboard(r);
  assert.equal(lb.rows.find(x => x.name === 'Anna').ch, 30);
});
