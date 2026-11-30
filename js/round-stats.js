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

/* Verlauf je Kennzahl (v4.59.0). Jede Kennzahl liefert pro Runde Zähler, Nenner und Faktor –
   so werden Durchschnitte über mehrere Runden richtig gewichtet
   (3/4 und 1/10 Fairways ergeben 4/14 = 29 %, nicht den Mittelwert von 75 % und 10 %).
   better: 'low' = weniger ist besser. minDen: so viele Löcher/Versuche braucht eine Runde mindestens. */
const ROUND_METRICS = {
  toPar: { label: 'Über Par', long: 'Schläge über Par, auf 18 Loch gerechnet', unit: 'toPar', better: 'low', minDen: 9, pick: st => [st.toPar, st.played, 18] },
  putts: { label: 'Putts', long: 'Putts pro 18 Loch', unit: 'dec', better: 'low', minDen: 9, pick: st => [st.putts, st.puttHoles, 18] },
  pen: { label: 'Strafschläge', long: 'Strafschläge pro 18 Loch', unit: 'dec', better: 'low', minDen: 9, pick: st => [st.pen, st.played, 18] },
  birdies: { label: 'Birdies oder besser', long: 'Birdies oder besser pro 18 Loch', unit: 'dec', better: 'high', minDen: 9, pick: st => [st.eagles + st.birdies, st.played, 18] },
  fw: { label: 'Fairways', long: 'Fairways getroffen (Par 4 und 5)', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.fwHit, st.fwHoles, 100] },
  gir: { label: 'Grüns in Regulation', long: 'Grün in Regulation erreicht', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.gir, st.girHoles, 100] },
  ud: { label: 'Up & Down', long: 'Grün verfehlt, danach mit höchstens 1 Putt eingelocht', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.udOk, st.scrambleTry, 100] },
  scr: { label: 'Scrambling', long: 'Grün verfehlt, trotzdem Par oder besser', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.scrambleOk, st.scrambleTry, 100] },
  sand: { label: 'Sand Save', long: 'Nach einem Bunkerschlag trotzdem Par oder besser', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.sandOk, st.sandTry, 100] },
  ap: { label: 'Schlag ins Grün', long: 'Schläge ins Grün, die das Grün getroffen haben', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.ap.green, st.apHoles, 100] },
  d1: { label: 'Abstand 1. Putt', long: 'Ø Abstand zur Fahne beim ersten Putt', unit: 'm', better: 'low', minDen: 1, pick: st => [st.d1Sum, st.d1Holes, 1] },
  diff: { label: 'Score-Differential', long: 'Score-Differential nach WHS (18-Loch-Runden mit Abschlag)', unit: 'dec', better: 'low', minDen: 1,
    pick: (st, r) => { const d = roundDifferential(r); return d ? [d.diff, 1, 1] : [0, 0, 1]; } }
};

// Werte je Runde, älteste zuerst; avg = gleitender, gewichteter Schnitt der letzten `window` Runden
function roundMetricSeries(rounds, key, window = 5) {
  const m = ROUND_METRICS[key];
  if (!m) return [];
  const sorted = rounds.map((r, i) => ({ r, i })).sort((a, b) => (a.r.date === b.r.date ? b.i - a.i : a.r.date < b.r.date ? -1 : 1));
  const pts = [];
  sorted.forEach(({ r }) => {
    const [num, den, scale] = m.pick(computeRoundStats(r), r);
    if (!den || den < m.minDen) return;
    pts.push({ id: r.id, date: r.date, course: r.course, num, den, scale, v: (num / den) * scale });
  });
  pts.forEach((p, i) => { p.avg = metricWeightedAvg(pts.slice(Math.max(0, i - window + 1), i + 1)); });
  return pts;
}

function metricWeightedAvg(pts) {
  const den = pts.reduce((a, p) => a + p.den, 0);
  return den ? (pts.reduce((a, p) => a + p.num, 0) / den) * pts[0].scale : null;
}

function isBetterMetric(key, a, b) {
  return ROUND_METRICS[key].better === 'low' ? a < b : a > b;
}

// Kennzahlen für die Detailseite: Schnitt, letzte, beste Runde und Trend (letzte 5 gegen die 5 davor)
function roundMetricSummary(series, key) {
  if (!series.length) return null;
  const best = series.reduce((a, p) => (isBetterMetric(key, p.v, a.v) ? p : a));
  const recent = series.slice(-5);
  const before = series.slice(-10, -5);
  let trend = null;
  if (before.length >= 3) {
    const now = metricWeightedAvg(recent), prev = metricWeightedAvg(before);
    const delta = now - prev;
    const tol = ROUND_METRICS[key].unit === 'pct' ? 2 : 0.2;
    trend = { now, prev, delta, n: recent.length, nPrev: before.length,
      dir: Math.abs(delta) < tol ? 'same' : isBetterMetric(key, now, prev) ? 'better' : 'worse' };
  }
  return { avg: metricWeightedAvg(series), last: series[series.length - 1], best, trend };
}

function formatMetric(key, v) {
  if (v === null || v === undefined) return '–';
  const unit = ROUND_METRICS[key].unit;
  if (unit === 'toPar') return formatToPar(Math.round(v * 10) / 10 === Math.round(v) ? Math.round(v) : Math.round(v * 10) / 10).replace('.', ',');
  if (unit === 'pct') return `${Math.round(v)} %`;
  if (unit === 'm') return `${formatDec(v)} m`;
  // ganze Werte ohne „,0“ (z. B. 31 Putts in einer 18-Loch-Runde)
  return Number.isInteger(Math.round(v * 10) / 10) ? String(Math.round(v)) : formatDec(v);
}

// Veränderung als Betrag mit Einheit, ohne Vorzeichen (die Richtung steht im Text)
function formatMetricDelta(key, delta) {
  const unit = ROUND_METRICS[key].unit, abs = Math.abs(delta);
  if (unit === 'pct') return `${Math.round(abs)} Prozentpunkte`;
  if (unit === 'm') return `${formatDec(abs)} m`;
  if (unit === 'toPar' || key === 'putts' || key === 'pen') return `${formatDec(abs)} ${Math.round(abs * 10) === 10 ? 'Schlag' : 'Schläge'}`;
  return formatDec(abs);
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
    roundCreditHoles,
    ROUND_METRICS,
    roundMetricSeries,
    metricWeightedAvg,
    roundMetricSummary,
    formatMetric,
    formatMetricDelta
  };
}
