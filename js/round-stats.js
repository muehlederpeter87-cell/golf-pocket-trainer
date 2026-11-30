/* Golf Pocket Trainer – Rechenlogik der Runden (Score, GIR, Up & Down, Handicap, Stableford, Score-Leck).
   Reine Funktionen ohne DOM und ohne App-Zustand: Eingabe rein, Ergebnis raus.
   Im Browser ein klassisches Skript (vor js/app.js geladen, alles global),
   in Node per require() ladbar – getestet in tests/round-stats.test.js. */

// v4.55.0: Schlag ins Grün (Ergebnis) und Abstand zur Fahne beim ersten Putt (Stufen, Mitte in m)
const APPROACH_OPTS = [['green', 'Grün'], ['short', 'Kurz'], ['long', 'Lang'], ['left', 'Links'], ['right', 'Rechts']];
const APPROACH_KEYS = APPROACH_OPTS.map(o => o[0]);
const PUTT_DIST = [
  { label: '< 1', long: 'unter 1 m', mid: 0.7 },
  { label: '1–2', long: '1–2 m', mid: 1.5 },
  { label: '2–4', long: '2–4 m', mid: 3 },
  { label: '4–7', long: '4–7 m', mid: 5.5 },
  { label: '7–12', long: '7–12 m', mid: 9.5 },
  { label: '12+', long: 'über 12 m', mid: 15 }
];

// Course Handicap nach WHS: HCP-Index × Slope/113 + (Course Rating − Par). Nur für 18-Loch-Runden mit Wertung.
function roundCourseHcp(r) {
  if (!r.tee || r.holes !== 18 || typeof r.hi !== 'number') return null;
  const par = r.h.reduce((a, x) => a + x.par, 0);
  return Math.round(r.hi * (r.tee.slope / 113) + (r.tee.cr - par));
}

// Vorgabeschläge auf einem Loch (Plus-Handicaps geben auf den leichtesten Löchern Schläge zurück)
function strokesReceived(ch, si) {
  if (ch === null || !si) return 0;
  if (ch >= 0) return Math.floor(ch / 18) + (si <= ch % 18 ? 1 : 0);
  const plus = -ch;
  const back = Math.floor(plus / 18) + (si > 18 - (plus % 18) ? 1 : 0);
  return back ? -back : 0;
}

function holeStableford(x, rec) {
  return x.s === null ? 0 : Math.max(0, 2 + x.par + rec - x.s);
}

// Score-Differential (Schätzung): angepasstes Brutto mit Netto-Doppelbogey (ohne HCP: max. Par + 5)
function roundDifferential(r) {
  if (!r.tee || r.holes !== 18 || r.h.some(x => x.s === null)) return null;
  const ch = roundCourseHcp(r);
  const ags = r.h.reduce((a, x, i) => {
    const cap = ch !== null && r.si ? x.par + 2 + strokesReceived(ch, r.si[i]) : x.par + 5;
    return a + Math.min(x.s, cap);
  }, 0);
  return { ags, diff: Math.round(((113 / r.tee.slope) * (ags - r.tee.cr)) * 10) / 10 };
}

function formatToPar(n) {
  if (n === 0) return '±0';
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

function formatDec(n, digits = 1) {
  return n.toFixed(digits).replace('.', ',');
}

function scoreClass(s, par) {
  if (s === null) return '';
  const d = s - par;
  if (d <= -2) return 'eagle';
  if (d === -1) return 'birdie';
  if (d === 1) return 'bogey';
  if (d >= 2) return 'double';
  return '';
}

function scoreName(s, par) {
  const d = s - par;
  if (s === 1) return 'Hole in One!';
  if (d <= -3) return 'Albatros';
  if (d === -2) return 'Eagle';
  if (d === -1) return 'Birdie';
  if (d === 0) return 'Par';
  if (d === 1) return 'Bogey';
  if (d === 2) return 'Doppelbogey';
  return `+${d}`;
}

function holeHitGir(x) {
  return x.s !== null && x.p !== null && x.s - x.p <= x.par - 2;
}

function computeRoundStats(r) {
  const st = { played: 0, strokes: 0, par: 0, toPar: 0, putts: 0, puttHoles: 0, fwHoles: 0, fwHit: 0, fwLeft: 0, fwRight: 0, girHoles: 0, gir: 0, pen: 0, eagles: 0, birdies: 0, pars: 0, bogeys: 0, doubles: 0, scrambleTry: 0, scrambleOk: 0, udOk: 0, threePutts: 0,
    sandHoles: 0, sand: 0, sandTry: 0, sandOk: 0, apHoles: 0, ap: { green: 0, short: 0, long: 0, left: 0, right: 0 }, d1Holes: 0, d1Sum: 0, d1: PUTT_DIST.map(() => ({ n: 0, one: 0, three: 0 })) };
  r.h.forEach(x => {
    if (x.s === null) return;
    st.played++;
    st.strokes += x.s;
    st.par += x.par;
    st.pen += x.pen;
    const d = x.s - x.par;
    if (d <= -2) st.eagles++; else if (d === -1) st.birdies++; else if (d === 0) st.pars++; else if (d === 1) st.bogeys++; else st.doubles++;
    if (x.p !== null) {
      st.putts += x.p;
      st.puttHoles++;
      if (x.p >= 3) st.threePutts++;
      st.girHoles++;
      if (holeHitGir(x)) st.gir++;
      else {
        // Scrambling = Grün verfehlt, trotzdem Par oder besser; Up & Down = Grün verfehlt, danach höchstens 1 Putt
        st.scrambleTry++;
        if (d <= 0) st.scrambleOk++;
        if (x.p <= 1) st.udOk++;
      }
    }
    if (x.par >= 4 && x.fw) {
      st.fwHoles++;
      if (x.fw === 'hit') st.fwHit++; else if (x.fw === 'left') st.fwLeft++; else st.fwRight++;
    }
    // Sandschläge: Sand Save = nach mindestens einem Bunkerschlag noch Par oder besser
    if (typeof x.sand === 'number') {
      st.sandHoles++;
      st.sand += x.sand;
      if (x.sand > 0) { st.sandTry++; if (d <= 0) st.sandOk++; }
    }
    if (x.ap) { st.apHoles++; st.ap[x.ap]++; }
    // Erster Putt: nur mit eingetragenen Putts (mind. 1) aussagekräftig
    if (typeof x.d1 === 'number' && x.p !== null && x.p >= 1) {
      st.d1Holes++;
      st.d1Sum += PUTT_DIST[x.d1].mid;
      const b = st.d1[x.d1];
      b.n++;
      if (x.p === 1) b.one++;
      if (x.p >= 3) b.three++;
    }
  });
  st.toPar = st.strokes - st.par;
  // Importierte Runden: Rundensummen verwenden, wenn Werte pro Loch fehlen
  if (r.ext && st.played) {
    if (!st.puttHoles && r.ext.putts !== null) { st.putts = r.ext.putts; st.puttHoles = st.played; }
    if (!st.fwHoles && r.ext.fwPct !== null) {
      st.fwHoles = r.h.filter(x => x.s !== null && x.par >= 4).length;
      st.fwHit = Math.round((r.ext.fwPct / 100) * st.fwHoles);
    }
    if (!st.girHoles && r.ext.girPct !== null) { st.girHoles = st.played; st.gir = Math.round((r.ext.girPct / 100) * st.played); }
  }
  return st;
}

// Kennzahlen über die letzten Runden, hochgerechnet auf 18 Loch
function computeRoundsAggregate(rounds) {
  const sum = { rounds: rounds.length, played: 0, toPar: 0, putts: 0, puttHoles: 0, fwHoles: 0, fwHit: 0, girHoles: 0, gir: 0, pen: 0, doubles: 0, threePutts: 0, scrambleTry: 0, scrambleOk: 0, udOk: 0, sandHoles: 0, sand: 0, sandTry: 0, sandOk: 0, apHoles: 0, d1Holes: 0, d1Sum: 0 };
  const ap = { green: 0, short: 0, long: 0, left: 0, right: 0 };
  const d1 = PUTT_DIST.map(() => ({ n: 0, one: 0, three: 0 }));
  rounds.forEach(r => {
    const st = computeRoundStats(r);
    Object.keys(sum).forEach(k => { if (k !== 'rounds') sum[k] += st[k]; });
    APPROACH_KEYS.forEach(k => { ap[k] += st.ap[k]; });
    st.d1.forEach((b, i) => { d1[i].n += b.n; d1[i].one += b.one; d1[i].three += b.three; });
  });
  const per18 = (v, n) => (n ? (v / n) * 18 : null);
  return {
    rounds: sum.rounds,
    holes: sum.played,
    toPar18: per18(sum.toPar, sum.played),
    putts18: per18(sum.putts, sum.puttHoles),
    threePutts18: per18(sum.threePutts, sum.puttHoles),
    fwPct: sum.fwHoles ? (sum.fwHit / sum.fwHoles) * 100 : null,
    girPct: sum.girHoles ? (sum.gir / sum.girHoles) * 100 : null,
    pen18: per18(sum.pen, sum.played),
    doubles18: per18(sum.doubles, sum.played),
    scrambleTry: sum.scrambleTry,
    scrambleOk: sum.scrambleOk,
    udOk: sum.udOk,
    scramblePct: sum.scrambleTry ? (sum.scrambleOk / sum.scrambleTry) * 100 : null,
    udPct: sum.scrambleTry ? (sum.udOk / sum.scrambleTry) * 100 : null,
    sandHoles: sum.sandHoles,
    sand18: per18(sum.sand, sum.sandHoles),
    sandTry: sum.sandTry,
    sandOk: sum.sandOk,
    apHoles: sum.apHoles,
    ap,
    d1Holes: sum.d1Holes,
    d1Avg: sum.d1Holes ? sum.d1Sum / sum.d1Holes : null,
    d1
  };
}

// Häufigster Fehlschlag ins Grün (ab 4 verfehlten Grüns, mindestens 40 % der Fehlschläge)
function approachMissPattern(agg) {
  const misses = APPROACH_KEYS.filter(k => k !== 'green');
  const total = misses.reduce((a, k) => a + agg.ap[k], 0);
  if (total < 4) return null;
  const top = misses.reduce((a, k) => (agg.ap[k] > agg.ap[a] ? k : a));
  const pct = Math.round((agg.ap[top] / total) * 100);
  if (pct < 40) return null;
  return { key: top, label: APPROACH_OPTS.find(o => o[0] === top)[1], pct };
}

/* Größtes Score-Leck: grobe Schätzung, wie viele Schläge pro 18 Loch jeder Bereich
   gegenüber typischen Werten deines Score-Niveaus kostet. */
function findBiggestLeak(agg) {
  if (agg.holes < 9 || agg.toPar18 === null) return null;
  const X = Math.max(0, agg.toPar18);
  const leaks = [];
  if (agg.putts18 !== null) {
    const exp = 29.5 + 0.18 * X;
    leaks.push({ key: 'putting', cost: agg.putts18 - exp, icon: 'flag',
      text: `Ø ${formatDec(agg.putts18)} Putts pro 18 Loch – auf deinem Niveau sind etwa ${formatDec(exp)} typisch. Tempo-Kontrolle aus 6–10 m und kurze Putts bis 1,5 m sparen hier am meisten.` });
  }
  if (agg.girPct !== null) {
    const exp = Math.max(5, 67 - 1.5 * X);
    const miss = approachMissPattern(agg);
    leaks.push({ key: 'irons', cost: ((exp - agg.girPct) / 100) * 18 * 0.3, icon: 'golf_course',
      text: `Grüns in Regulation: ${Math.round(agg.girPct)} % (typisch ≈ ${Math.round(exp)} %). ${miss ? `Deine Schläge ins Grün gehen meist ${miss.label.toLowerCase()} daneben (${miss.pct} % der Fehlschläge)${miss.key === 'short' ? ' – im Zweifel einen Schläger mehr nehmen' : ''}. ` : ''}Saubere Eisen-Kontakte und die richtige Schlägerwahl bringen dich öfter aufs Grün.` });
  }
  if (agg.fwPct !== null) {
    const exp = Math.max(30, 62 - 0.6 * X);
    leaks.push({ key: 'driver', cost: ((exp - agg.fwPct) / 100) * 14 * 0.25, icon: 'sports_golf',
      text: `Fairways getroffen: ${Math.round(agg.fwPct)} % (typisch ≈ ${Math.round(exp)} %). Ein verlässlicher Abschlag – notfalls mit Holz 3 oder Hybrid – hält dich im Spiel.` });
  }
  if (agg.pen18 !== null) {
    const exp = 0.3 + 0.07 * X;
    leaks.push({ key: 'warmup', cost: agg.pen18 - exp, icon: 'warning',
      text: `Ø ${formatDec(agg.pen18)} Strafschläge pro 18 Loch (typisch ≈ ${formatDec(exp)}). Kluges Platzmanagement – sichere Ziele, Wasser und Aus meiden – spart sofort Schläge.` });
  }
  const top = leaks.sort((a, b) => b.cost - a.cost)[0];
  if (!top || top.cost < 0.4) {
    return { key: 'wedges', icon: 'thumb_up', title: 'Ausgeglichenes Spiel',
      text: 'Kein Bereich fällt deutlich ab. Der schnellste Weg zu besseren Scores ist jetzt das Kurzspiel: Wedges aus 30–80 m nah an die Fahne.' };
  }
  const titles = { putting: 'Putten', irons: 'Annäherung mit Eisen', driver: 'Abschlag', warmup: 'Strafschläge & Platzmanagement' };
  return { ...top, title: `${titles[top.key]} · geschätzt ca. ${formatDec(top.cost)} Schläge pro Runde` };
}

/* --- Runde als Training gutschreiben (Golf-Form, XP, Serie) --- */
function roundCreditHoles(r) {
  const played = r.h.filter(x => x.s !== null).length;
  if (played >= 18) return 18;
  if (played >= 9) return 9;
  return null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    APPROACH_OPTS,
    APPROACH_KEYS,
    PUTT_DIST,
    roundCourseHcp,
    strokesReceived,
    holeStableford,
    roundDifferential,
    formatToPar,
    formatDec,
    scoreClass,
    scoreName,
    holeHitGir,
    computeRoundStats,
    computeRoundsAggregate,
    approachMissPattern,
    findBiggestLeak,
    roundCreditHoles
  };
}
