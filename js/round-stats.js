/* Golf Pocket Trainer – Rechenlogik der Runden (Score, GIR, Up & Down, Handicap, Stableford, Score-Leck).
   Reine Funktionen ohne DOM und ohne App-Zustand: Eingabe rein, Ergebnis raus.
   Im Browser ein klassisches Skript (vor js/app.js geladen, alles global),
   in Node per require() ladbar – getestet in tests/round-stats.test.js. */

// v4.55.0: Schlag ins Grün (Ergebnis) und Abstand zur Fahne beim ersten Putt (Stufen, Mitte in m)
const APPROACH_OPTS = [['green', 'Grün'], ['short', 'Kurz'], ['long', 'Lang'], ['left', 'Links'], ['right', 'Rechts']];
const APPROACH_KEYS = APPROACH_OPTS.map(o => o[0]);
// lo/hi: Bereich der Stufe in m (für Strokes Gained; „über 12 m“ bis 20 m angenommen)
const PUTT_DIST = [
  { label: '< 1', long: 'unter 1 m', mid: 0.7, lo: 0.3, hi: 1 },
  { label: '1–2', long: '1–2 m', mid: 1.5, lo: 1, hi: 2 },
  { label: '2–4', long: '2–4 m', mid: 3, lo: 2, hi: 4 },
  { label: '4–7', long: '4–7 m', mid: 5.5, lo: 4, hi: 7 },
  { label: '7–12', long: '7–12 m', mid: 9.5, lo: 7, hi: 12 },
  { label: '12+', long: 'über 12 m', mid: 15, lo: 12, hi: 20 }
];

/* Strokes Gained Putten (v4.61.0). Basis: erwartete Putts eines Tour-Profis je Entfernung
   (PGA-Tour-Baseline nach Mark Broadie, „Every Shot Counts“; Fuß in Meter umgerechnet):
   2 ft 1,01 · 3 ft 1,04 · 4 ft 1,13 · 5 ft 1,23 · 6 ft 1,34 · 7 ft 1,42 · 8 ft 1,50 · 10 ft 1,61 ·
   15 ft 1,78 · 20 ft 1,87 · 30 ft 1,98 · 40 ft 2,06 · 50 ft 2,14 · 60 ft 2,21 · 90 ft 2,40. */
const TOUR_PUTT_BASELINE = [[2, 1.01], [3, 1.04], [4, 1.13], [5, 1.23], [6, 1.34], [7, 1.42], [8, 1.5], [10, 1.61],
  [15, 1.78], [20, 1.87], [30, 1.98], [40, 2.06], [50, 2.14], [60, 2.21], [90, 2.4]].map(([ft, v]) => [ft * 0.3048, v]);

// Erwartete Putts eines Tour-Profis aus m Metern (linear zwischen den Stützstellen, außerhalb begrenzt)
function tourExpectedPutts(m) {
  const t = TOUR_PUTT_BASELINE;
  if (m <= t[0][0]) return t[0][1];
  if (m >= t[t.length - 1][0]) return t[t.length - 1][1];
  const i = t.findIndex(([d]) => d >= m);
  const [d0, v0] = t[i - 1], [d1, v1] = t[i];
  return v0 + ((v1 - v0) * (m - d0)) / (d1 - d0);
}

// Erwartete Putts für eine Abstandsstufe: Schnitt über die ganze Stufe (gleich verteilt)
const PUTT_DIST_EXPECTED = PUTT_DIST.map(b => {
  const steps = 40;
  let sum = 0;
  for (let k = 0; k < steps; k++) sum += tourExpectedPutts(b.lo + ((k + 0.5) * (b.hi - b.lo)) / steps);
  return Math.round((sum / steps) * 1000) / 1000;
});

/* Strokes Gained für alle Schläge (v4.75.0). Basis: erwartete Schläge eines Tour-Profis bis ins Loch
   je Lage und Entfernung (PGA-Tour-Baseline nach Mark Broadie, „Every Shot Counts“, gerundet; Yards).
   Lagen: tee (Abschlag), fw (Fairway), rough (Rough), sand (Bunker), rec (Problemlage: Bäume, Unterholz). */
const SHOT_LIES = ['tee', 'fw', 'rough', 'sand', 'rec'];
const SG_BASELINE_YD = {
  tee: [[100, 2.92], [120, 2.99], [140, 2.97], [160, 2.99], [180, 3.05], [200, 3.12], [220, 3.17], [240, 3.25], [260, 3.45], [280, 3.65], [300, 3.71], [320, 3.79], [340, 3.86], [360, 3.92], [380, 3.96], [400, 3.99], [420, 4.02], [440, 4.08], [460, 4.17], [480, 4.28], [500, 4.41], [520, 4.54], [540, 4.65], [560, 4.74], [580, 4.79], [600, 4.82]],
  fw: [[5, 2.1], [10, 2.18], [20, 2.4], [30, 2.52], [40, 2.6], [50, 2.66], [60, 2.7], [80, 2.75], [100, 2.8], [120, 2.85], [140, 2.91], [160, 2.98], [180, 3.08], [200, 3.19], [220, 3.32], [240, 3.45], [260, 3.58], [280, 3.69], [300, 3.78], [320, 3.84], [340, 3.88], [360, 3.95], [380, 4.03], [400, 4.11], [450, 4.25], [500, 4.53], [550, 4.82], [600, 5.04]],
  rough: [[5, 2.2], [10, 2.34], [20, 2.59], [30, 2.7], [40, 2.78], [60, 2.91], [80, 2.96], [100, 3.02], [120, 3.08], [140, 3.15], [160, 3.23], [180, 3.31], [200, 3.42], [220, 3.53], [240, 3.64], [260, 3.74], [280, 3.83], [300, 3.9], [350, 4.06], [400, 4.3], [500, 4.75], [600, 5.2]],
  sand: [[5, 2.3], [10, 2.43], [20, 2.53], [30, 2.66], [40, 2.82], [60, 3.15], [80, 3.24], [100, 3.23], [120, 3.21], [140, 3.22], [160, 3.28], [180, 3.4], [200, 3.55], [220, 3.7], [240, 3.84], [260, 3.93], [280, 4.0], [300, 4.04], [400, 4.4], [600, 5.2]],
  rec: [[20, 3.2], [50, 3.45], [100, 3.8], [120, 3.78], [140, 3.8], [160, 3.81], [180, 3.82], [200, 3.87], [220, 3.92], [240, 3.97], [260, 4.03], [280, 4.1], [300, 4.2], [400, 4.6], [600, 5.4]]
};
const YD_PER_M = 1 / 0.9144;
const SG_AROUND_GREEN_M = 27.4; // bis 30 Yards vom Loch gilt ein Schlag als Kurzspiel (Broadie)
const TRACKED_SHOTS_MAX = 15;

function interpolateTable(t, x) {
  if (x <= t[0][0]) return t[0][1];
  if (x >= t[t.length - 1][0]) return t[t.length - 1][1];
  const i = t.findIndex(([d]) => d >= x);
  const [d0, v0] = t[i - 1], [d1, v1] = t[i];
  return v0 + ((v1 - v0) * (x - d0)) / (d1 - d0);
}

// Erwartete Schläge eines Tour-Profis bis ins Loch aus m Metern und einer Lage ('green' = Putts)
function expectedStrokes(lie, m) {
  if (lie === 'green') return tourExpectedPutts(m);
  const t = SG_BASELINE_YD[lie] || SG_BASELINE_YD.fw;
  return interpolateTable(t, m * YD_PER_M);
}

// Entfernung zweier Punkte in Metern (wie gpsDistance in js/gps.js; hier ohne Abhängigkeit)
function geoDistance(a, b) {
  const R = 6371008.8;
  const rad = d => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function isGeoPoint(p) {
  return p !== null && typeof p === 'object' && typeof p.lat === 'number' && isFinite(p.lat) && Math.abs(p.lat) <= 90
    && typeof p.lon === 'number' && isFinite(p.lon) && Math.abs(p.lon) <= 180;
}

function cleanPoint(p) {
  return { lat: Math.round(p.lat * 1e6) / 1e6, lon: Math.round(p.lon * 1e6) / 1e6, acc: typeof p.acc === 'number' && isFinite(p.acc) && p.acc >= 0 ? Math.round(p.acc) : null };
}

// Getrackte Schläge eines Lochs prüfen: sh = Startpunkte der Schläge, ge = Ball auf dem Grün, gp = Grünmitte
function sanitizeTrackedHole(x) {
  const out = {};
  if (Array.isArray(x.sh)) {
    const sh = x.sh.filter(z => isGeoPoint(z) && SHOT_LIES.includes(z.lie)).slice(0, TRACKED_SHOTS_MAX)
      .map(z => ({ ...cleanPoint(z), lie: z.lie, cl: typeof z.cl === 'string' && z.cl.trim() ? z.cl.trim().slice(0, 30) : null }));
    if (sh.length) out.sh = sh;
  }
  if (isGeoPoint(x.ge)) out.ge = cleanPoint(x.ge);
  if (isGeoPoint(x.gp)) out.gp = { lat: Math.round(x.gp.lat * 1e6) / 1e6, lon: Math.round(x.gp.lon * 1e6) / 1e6 };
  return out;
}

// Wo ein getrackter Schlag endet: Start des nächsten Schlags, Ball auf dem Grün oder (ohne Putts) im Loch
function trackedShotEnd(x, i) {
  if (i < x.sh.length - 1) return x.sh[i + 1];
  if (x.ge) return x.ge;
  if (x.p === 0 && x.gp) return x.gp;
  return null;
}

// Strokes Gained eines Lochs aus den getrackten Schlägen. null, wenn etwas fehlt oder
// Schläge + Putts + Strafschläge nicht den Score ergeben. Strafschläge zählen beim Abschlag
// (Par 4/5) bzw. bei der Annäherung (Par 3) – dort entstehen sie meistens.
function holeStrokesGained(x) {
  if (!x || !Array.isArray(x.sh) || !x.sh.length || !x.gp || x.s === null || x.p === null) return null;
  const n = x.sh.length;
  if (n + x.p + (x.pen || 0) !== x.s) return null;
  let firstPutt = null;
  if (x.p > 0) {
    if (typeof x.d1 === 'number' && PUTT_DIST[x.d1]) firstPutt = PUTT_DIST[x.d1].mid;
    else if (x.ge) firstPutt = geoDistance(x.ge, x.gp);
    else return null;
  }
  const endGreen = x.p === 0 ? 0 : expectedStrokes('green', firstPutt);
  const out = { ott: 0, app: 0, arg: 0, putt: x.p === 0 ? 0 : endGreen - x.p, total: 0, shots: [] };
  for (let i = 0; i < n; i++) {
    const z = x.sh[i];
    const lie = i === 0 ? 'tee' : z.lie;
    const dh = geoDistance(z, x.gp);
    const start = expectedStrokes(lie, dh);
    const next = i < n - 1 ? expectedStrokes(x.sh[i + 1].lie, geoDistance(x.sh[i + 1], x.gp)) : endGreen;
    const sg = start - next - 1;
    const cat = i === 0 && x.par >= 4 ? 'ott' : dh > SG_AROUND_GREEN_M ? 'app' : 'arg';
    out[cat] += sg;
    out.shots.push({ cat, sg, dh, lie });
  }
  if (x.pen) out[x.par >= 4 ? 'ott' : 'app'] -= x.pen;
  out.total = out.ott + out.app + out.arg + out.putt;
  return out;
}

// Streuung: Endpunkt jedes getrackten Schlags relativ zur Linie Start → Grünmitte.
// along = Meter Richtung Grün, side = Meter quer dazu (rechts positiv), m = ganze Weite.
function shotDispersion(rounds) {
  const out = [];
  rounds.forEach(r => r.h.forEach(x => {
    if (!Array.isArray(x.sh) || !x.gp) return;
    x.sh.forEach((z, i) => {
      const end = trackedShotEnd(x, i);
      if (!end || !z.cl) return;
      const k = Math.cos((z.lat * Math.PI) / 180) * 111320;
      const tx = (x.gp.lon - z.lon) * k, ty = (x.gp.lat - z.lat) * 110574;
      const ex = (end.lon - z.lon) * k, ey = (end.lat - z.lat) * 110574;
      const tl = Math.hypot(tx, ty);
      if (tl < 1) return;
      out.push({ club: z.cl, lie: i === 0 ? 'tee' : z.lie, along: (ex * tx + ey * ty) / tl, side: (ex * ty - ey * tx) / tl, m: Math.hypot(ex, ey), toGreen: tl, date: r.date });
    });
  }));
  return out;
}

// Zusammenfassung der Streuung eines Schlägers (ab 2 Schlägen)
function dispersionSummary(pts) {
  if (pts.length < 2) return null;
  const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
  const side = avg(pts.map(p => p.side));
  const within = pts.filter(p => Math.abs(p.side) <= 10).length;
  return { n: pts.length, avgM: avg(pts.map(p => p.m)), side, within10: (within / pts.length) * 100 };
}

// Course Handicap nach WHS: HCP-Index × Slope/113 + (Course Rating − Par). Nur für 18-Loch-Runden mit Wertung.
function roundCourseHcp(r) {
  return playerCourseHcp(r, r.hi);
}

/* Spielvorgabe für einen Handicap-Index. tee (v4.196.0): eigener Abschlag eines Mitspielers
   { label, cr, slope, par? } – sonst der Abschlag der Runde. par = Par dieses Abschlags, falls es von den
   Pars der Runde abweicht (z. B. Damen-Par). Nach WHS: Index × Slope/113 + (Course Rating − Par). */
function playerCourseHcp(r, hi, tee) {
  const t = tee || r.tee;
  if (!t || r.holes !== 18 || typeof hi !== 'number') return null;
  const par = typeof t.par === 'number' ? t.par : r.h.reduce((a, x) => a + x.par, 0);
  return Math.round(hi * (t.slope / 113) + (t.cr - par));
}

// Abschlag mit Wertung prüfen: { label, cr, slope, par? } oder null
function sanitizeTee(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
  const cr = Number(t.cr), slope = Number(t.slope);
  if (!(Number.isFinite(cr) && cr >= 50 && cr <= 85 && Number.isInteger(slope) && slope >= 55 && slope <= 155)) return null;
  const label = typeof t.label === 'string' ? t.label.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  const par = Number.isInteger(t.par) && t.par >= 27 && t.par <= 80 ? t.par : null;
  return { label, cr: Math.round(cr * 10) / 10, slope, ...(par ? { par } : {}) };
}

/* Mitspieler auf der Scorekarte (v4.76.0): bis zu 3, je Name, Handicap-Index (optional) und Schläge pro Loch */
const PARTNERS_MAX = 3;

function sanitizePartners(raw, holes) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(p => {
    if (out.length >= PARTNERS_MAX || !p || typeof p !== 'object' || Array.isArray(p)) return;
    const n = typeof p.n === 'string' ? p.n.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
    if (!n) return;
    const hi = typeof p.hi === 'number' && Number.isFinite(p.hi) && p.hi >= -10 && p.hi <= 54 ? Math.round(p.hi * 10) / 10 : null;
    const s = [];
    for (let i = 0; i < holes; i++) {
      const v = Array.isArray(p.s) ? p.s[i] : null;
      s.push(Number.isInteger(v) && v >= 1 && v <= 20 ? v : null);
    }
    // v4.196.0: eigener Abschlag (sonst gilt der Abschlag der Runde)
    const tee = sanitizeTee(p.tee);
    out.push({ n, hi, s, ...(tee ? { tee } : {}) });
  });
  return out;
}

// Brutto, Netto-Stableford und Spielvorgabe eines Spielers. scores = Schläge pro Loch (null = offen)
function playerRoundResult(r, scores, hi, tee) {
  const ch = playerCourseHcp(r, hi, tee);
  const withStb = ch !== null && Array.isArray(r.si);
  let strokes = 0, par = 0, played = 0, stb = 0;
  r.h.forEach((x, i) => {
    const s = scores[i];
    if (s === null || s === undefined) return;
    played++;
    strokes += s;
    par += x.par;
    if (withStb) stb += holeStableford({ s, par: x.par }, strokesReceived(ch, r.si[i]));
  });
  return { ch, played, strokes, toPar: strokes - par, stb: withStb ? stb : null };
}

// Wertung aller Spieler der Runde: ich + Mitspieler, sortiert nach Stableford (falls für alle vorhanden), sonst nach Brutto zu Par
function roundLeaderboard(r) {
  const me = { name: 'Ich', me: true, ...playerRoundResult(r, r.h.map(x => x.s), r.hi) };
  const rows = [me, ...(r.pl || []).map((p, i) => ({ name: p.n, idx: i, ...playerRoundResult(r, p.s, p.hi, p.tee) }))];
  const byStb = rows.every(x => x.stb !== null);
  const key = (x) => byStb ? -x.stb : x.played ? x.toPar : 1e9;
  const sorted = rows.slice().sort((a, b) => key(a) - key(b) || (a.me ? -1 : b.me ? 1 : 0));
  let rank = 0, prev = null;
  sorted.forEach((x, i) => { const k = key(x); if (k !== prev) { rank = i + 1; prev = k; } x.rank = x.played ? rank : null; });
  return { byStb, rows: sorted };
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

// Spielformen mit einem Ball pro Team (v4.84.0). Auf ihren Löchern gibt es nur den Team-Score
// (r.games[].ts) – kein Einzel-Scoring. Für deine Statistik zählen nur Löcher mit eigenem Score.
const TEAM_BALL_MODES = ['foursome', 'greensome', 'scramble'];

// Gespielte Löcher: mit eigenem Score oder mit Team-Score eines Team-Ball-Spiels
function roundPlayedHoles(r) {
  const games = Array.isArray(r.games) ? r.games : [];
  return r.h.filter((x, i) => x.s !== null || games.some(g => Array.isArray(g.ts) && g.ts.some(row => Array.isArray(row) && row[i] !== null && row[i] !== undefined))).length;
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

/* Score-Vorschlag aus „Für Coach & Statistik“ (v4.126.0): bis einschließlich Schlag ins Grün
   werden Par − 2 Schläge angenommen. Grün verfehlt: mindestens ein Schlag mehr bis aufs Grün
   (bei mehreren Sandschlägen so viele). Dazu Putts und Strafschläge. Ohne Putts oder ohne
   Ergebnis des Schlags ins Grün gibt es keinen Vorschlag. */
function suggestHoleScore(x) {
  if (!x || x.p === null || x.p === undefined || !x.ap) return null;
  const onGreen = x.ap === 'green' ? 0 : Math.max(1, typeof x.sand === 'number' ? x.sand : 0);
  return Math.max(1, x.par - 2 + onGreen + x.p + (x.pen || 0));
}

function holeHitGir(x) {
  return x.s !== null && x.p !== null && x.s - x.p <= x.par - 2;
}

// Kurzspiel-Ergebnis eines Lochs: true/false, null = kein Versuch bzw. noch nicht auswertbar
function holeShortGame(x) {
  const out = { ud: null, scr: null, sand: null };
  if (x.s === null) return out;
  const d = x.s - x.par;
  if (x.p !== null && !holeHitGir(x)) { out.ud = x.p <= 1; out.scr = d <= 0; }
  if (typeof x.sand === 'number' && x.sand > 0) out.sand = d <= 0;
  return out;
}

function computeRoundStats(r) {
  const st = { played: 0, strokes: 0, par: 0, toPar: 0, putts: 0, puttHoles: 0, fwHoles: 0, fwHit: 0, fwLeft: 0, fwRight: 0, girHoles: 0, gir: 0, pen: 0, eagles: 0, birdies: 0, pars: 0, bogeys: 0, doubles: 0, scrambleTry: 0, scrambleOk: 0, udOk: 0, threePutts: 0,
    sandHoles: 0, sand: 0, sandTry: 0, sandOk: 0, apHoles: 0, ap: { green: 0, short: 0, long: 0, left: 0, right: 0 }, d1Holes: 0, d1Sum: 0, sgPutt: 0, d1: PUTT_DIST.map(() => ({ n: 0, one: 0, three: 0, putts: 0 })),
    sgHoles: 0, sgOtt: 0, sgApp: 0, sgArg: 0, sgPuttT: 0, sgTot: 0, trackedHoles: 0 };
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
      st.sgPutt += PUTT_DIST_EXPECTED[x.d1] - x.p;
      const b = st.d1[x.d1];
      b.n++;
      b.putts += x.p;
      if (x.p === 1) b.one++;
      if (x.p >= 3) b.three++;
    }
    // v4.75.0: Strokes Gained aus getrackten Schlägen
    if (Array.isArray(x.sh) && x.sh.length) {
      st.trackedHoles++;
      const sg = holeStrokesGained(x);
      if (sg) {
        st.sgHoles++;
        st.sgOtt += sg.ott; st.sgApp += sg.app; st.sgArg += sg.arg; st.sgPuttT += sg.putt; st.sgTot += sg.total;
      }
    }
  });
  st.toPar = st.strokes - st.par;
  // Importierte Runden: Rundensummen verwenden, wenn Werte pro Loch fehlen
  if (r.ext && st.played) {
    if (!st.puttHoles && r.ext.putts != null) { st.putts = r.ext.putts; st.puttHoles = st.played; }
    if (!st.fwHoles && r.ext.fwPct != null) {
      st.fwHoles = r.h.filter(x => x.s !== null && x.par >= 4).length;
      st.fwHit = Math.round((r.ext.fwPct / 100) * st.fwHoles);
    }
    if (!st.girHoles && r.ext.girPct != null) { st.girHoles = st.played; st.gir = Math.round((r.ext.girPct / 100) * st.played); }
  }
  return st;
}

// Kennzahlen über die letzten Runden, hochgerechnet auf 18 Loch
function computeRoundsAggregate(rounds) {
  const sum = { rounds: rounds.length, played: 0, toPar: 0, putts: 0, puttHoles: 0, fwHoles: 0, fwHit: 0, fwLeft: 0, fwRight: 0, eagles: 0, birdies: 0, pars: 0, bogeys: 0, girHoles: 0, gir: 0, pen: 0, doubles: 0, threePutts: 0, scrambleTry: 0, scrambleOk: 0, udOk: 0, sandHoles: 0, sand: 0, sandTry: 0, sandOk: 0, apHoles: 0, d1Holes: 0, d1Sum: 0, sgPutt: 0, sgHoles: 0, sgOtt: 0, sgApp: 0, sgArg: 0, sgPuttT: 0, sgTot: 0, trackedHoles: 0 };
  const ap = { green: 0, short: 0, long: 0, left: 0, right: 0 };
  const d1 = PUTT_DIST.map(() => ({ n: 0, one: 0, three: 0, putts: 0 }));
  rounds.forEach(r => {
    const st = computeRoundStats(r);
    Object.keys(sum).forEach(k => { if (k !== 'rounds') sum[k] += st[k]; });
    APPROACH_KEYS.forEach(k => { ap[k] += st.ap[k]; });
    st.d1.forEach((b, i) => { d1[i].n += b.n; d1[i].one += b.one; d1[i].three += b.three; d1[i].putts += b.putts; });
  });
  const per18 = (v, n) => (n ? (v / n) * 18 : null);
  return {
    rounds: sum.rounds,
    holes: sum.played,
    toPar18: per18(sum.toPar, sum.played),
    putts18: per18(sum.putts, sum.puttHoles),
    puttHoles: sum.puttHoles,
    fwHoles: sum.fwHoles,
    girHoles: sum.girHoles,
    threePutts18: per18(sum.threePutts, sum.puttHoles),
    fwPct: sum.fwHoles ? (sum.fwHit / sum.fwHoles) * 100 : null,
    fwLeft: sum.fwLeft,
    fwRight: sum.fwRight,
    // Ergebnisse pro Loch (v4.120.0), für die Verteilung in der Statistik
    scoreMix: { birdie: sum.eagles + sum.birdies, par: sum.pars, bogey: sum.bogeys, double: sum.doubles },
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
    // SG Putten pro 18 Loch erst ab 9 erfassten Grüns (sonst zu zufällig)
    sgPutt18: sum.d1Holes >= 9 ? (sum.sgPutt / sum.d1Holes) * 18 : null,
    // v4.75.0: Strokes Gained aus getrackten Löchern, pro 18 Loch (ab 9 vollständig getrackten Löchern)
    sgHoles: sum.sgHoles,
    trackedHoles: sum.trackedHoles,
    sg18: sum.sgHoles >= 9 ? { ott: (sum.sgOtt / sum.sgHoles) * 18, app: (sum.sgApp / sum.sgHoles) * 18, arg: (sum.sgArg / sum.sgHoles) * 18, putt: (sum.sgPuttT / sum.sgHoles) * 18, total: (sum.sgTot / sum.sgHoles) * 18 } : null,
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
  // Vergleichswerte aus der Referenztabelle (v4.60.0) – für den Index, der zu diesem Score-Niveau passt
  const ref = hcpReferenceAt((Math.max(2.5, agg.toPar18) - 2.5) / 1.13);
  const leaks = [];
  if (agg.putts18 !== null) {
    const exp = ref.putts;
    leaks.push({ key: 'putting', cost: agg.putts18 - exp, icon: 'flag',
      text: `Ø ${formatDec(agg.putts18)} Putts pro 18 Loch – auf deinem Niveau sind etwa ${formatDec(exp)} typisch. Tempo-Kontrolle aus 6–10 m und kurze Putts bis 1,5 m sparen hier am meisten.` });
  }
  if (agg.girPct !== null) {
    const exp = ref.gir;
    const miss = approachMissPattern(agg);
    leaks.push({ key: 'irons', cost: ((exp - agg.girPct) / 100) * 18 * 0.3, icon: 'golf_course',
      text: `Grüns in Regulation: ${Math.round(agg.girPct)} % (typisch ≈ ${Math.round(exp)} %). ${miss ? `Deine Schläge ins Grün gehen meist ${miss.label.toLowerCase()} daneben (${miss.pct} % der Fehlschläge)${miss.key === 'short' ? ' – im Zweifel einen Schläger mehr nehmen' : ''}. ` : ''}Saubere Eisen-Kontakte und die richtige Schlägerwahl bringen dich öfter aufs Grün.` });
  }
  if (agg.fwPct !== null) {
    const exp = ref.fw;
    leaks.push({ key: 'driver', cost: ((exp - agg.fwPct) / 100) * 14 * 0.25, icon: 'sports_golf',
      text: `Fairways getroffen: ${Math.round(agg.fwPct)} % (typisch ≈ ${Math.round(exp)} %). Ein verlässlicher Abschlag – notfalls mit Holz 3 oder Hybrid – hält dich im Spiel.` });
  }
  if (agg.pen18 !== null) {
    const exp = ref.pen;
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
  const played = roundPlayedHoles(r);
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
  ap: { label: 'Schlag ins Grün', long: 'Erster voller Schlag aufs Grün (ab ca. 40 m, bei Par 3 der Abschlag): Grün getroffen', unit: 'pct', better: 'high', minDen: 1, pick: st => [st.ap.green, st.apHoles, 100] },
  sgPutt: { label: 'SG Putten', long: 'Strokes Gained Putten pro 18 Loch – gegenüber einem Tour-Profi aus denselben Entfernungen (0 = Tour-Niveau)', unit: 'sg', better: 'high', minDen: 9, pick: st => [st.sgPutt, st.d1Holes, 18] },
  sgOtt: { label: 'SG Abschlag', long: 'Strokes Gained Abschlag (Par 4 und 5) pro 18 Loch, aus getrackten Schlägen – gegenüber einem Tour-Profi (0 = Tour-Niveau)', unit: 'sg', better: 'high', minDen: 6, pick: st => [st.sgOtt, st.sgHoles, 18] },
  sgApp: { label: 'SG Annäherung', long: 'Strokes Gained Annäherung (Schläge ab 30 Yards, Abschläge auf Par 3) pro 18 Loch, aus getrackten Schlägen', unit: 'sg', better: 'high', minDen: 6, pick: st => [st.sgApp, st.sgHoles, 18] },
  sgArg: { label: 'SG Kurzspiel', long: 'Strokes Gained rund ums Grün (bis 30 Yards, ohne Putts) pro 18 Loch, aus getrackten Schlägen', unit: 'sg', better: 'high', minDen: 6, pick: st => [st.sgArg, st.sgHoles, 18] },
  sgTot: { label: 'SG gesamt', long: 'Strokes Gained gesamt pro 18 Loch über die getrackten Löcher – gegenüber einem Tour-Profi', unit: 'sg', better: 'high', minDen: 6, pick: st => [st.sgTot, st.sgHoles, 18] },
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

// Mit Vorzeichen und einer Nachkommastelle: +0,4 · −2,1 · ±0,0
function formatSigned(v, digits = 1) {
  // Betrag runden, damit −1,25 und +1,25 gleich behandelt werden (Math.round rundet −x,5 zur Null hin)
  const r = Math.sign(v) * Math.round(Math.abs(v) * 10 ** digits) / 10 ** digits;
  if (r === 0) return `±${formatDec(0, digits)}`;
  return `${r > 0 ? '+' : '−'}${formatDec(Math.abs(r), digits)}`;
}

function formatMetric(key, v) {
  if (v === null || v === undefined) return '–';
  const unit = ROUND_METRICS[key].unit;
  if (unit === 'toPar') return formatToPar(Math.round(v * 10) / 10 === Math.round(v) ? Math.round(v) : Math.round(v * 10) / 10).replace('.', ',');
  if (unit === 'pct') return `${Math.round(v)} %`;
  if (unit === 'm') return `${formatDec(v)} m`;
  if (unit === 'sg') return formatSigned(v);
  // ganze Werte ohne „,0“ (z. B. 31 Putts in einer 18-Loch-Runde)
  return Number.isInteger(Math.round(v * 10) / 10) ? String(Math.round(v)) : formatDec(v);
}

// Veränderung als Betrag mit Einheit, ohne Vorzeichen (die Richtung steht im Text)
function formatMetricDelta(key, delta) {
  const unit = ROUND_METRICS[key].unit, abs = Math.abs(delta);
  if (unit === 'pct') return `${Math.round(abs)} Prozentpunkte`;
  if (unit === 'm') return `${formatDec(abs)} m`;
  if (unit === 'sg') return `${formatDec(abs)} ${Math.round(abs * 10) === 10 ? 'Schlag' : 'Schläge'}`;
  if (unit === 'toPar' || key === 'putts' || key === 'pen') return `${formatDec(abs)} ${Math.round(abs * 10) === 10 ? 'Schlag' : 'Schläge'}`;
  return formatDec(abs);
}

/* Referenzwerte nach Handicap (v4.60.0). Gerundete Richtwerte für Amateurrunden, abgeleitet aus
   veröffentlichten Shot-Scope- und Arccos-Auswertungen (z. B. GIR: Scratch ≈ 52–55 %, HCP 10 ≈ 32–35 %,
   HCP 20 ≈ 19 %; Birdies Scratch ≈ 2,2 pro Runde). Zwischen den Stützstellen wird linear interpoliert.
   Werte pro 18 Loch bzw. in Prozent, so wie ROUND_METRICS sie rechnet. */
const HCP_REF_ANCHORS = [
  { hi: 0, putts: 30.5, fw: 56, gir: 55, ud: 52, scr: 50, sand: 38, pen: 0.5, birdies: 2.2 },
  { hi: 5, putts: 31.5, fw: 52, gir: 43, ud: 44, scr: 40, sand: 28, pen: 0.8, birdies: 1.4 },
  { hi: 10, putts: 32.5, fw: 49, gir: 33, ud: 37, scr: 30, sand: 20, pen: 1.1, birdies: 0.9 },
  { hi: 15, putts: 33.3, fw: 46, gir: 25, ud: 31, scr: 22, sand: 14, pen: 1.5, birdies: 0.55 },
  { hi: 20, putts: 34.0, fw: 43, gir: 19, ud: 27, scr: 16, sand: 10, pen: 1.9, birdies: 0.35 },
  { hi: 25, putts: 34.8, fw: 41, gir: 14, ud: 24, scr: 12, sand: 7, pen: 2.3, birdies: 0.22 },
  { hi: 30, putts: 35.5, fw: 38, gir: 10, ud: 21, scr: 9, sand: 5, pen: 2.7, birdies: 0.14 },
  { hi: 36, putts: 36.5, fw: 35, gir: 7, ud: 19, scr: 6, sand: 4, pen: 3.2, birdies: 0.08 },
  { hi: 54, putts: 39, fw: 28, gir: 3, ud: 15, scr: 3, sand: 2, pen: 4.5, birdies: 0.02 }
];
const HCP_REF_KEYS = ['toPar', 'putts', 'pen', 'birdies', 'fw', 'gir', 'ud', 'scr', 'sand'];

// Erwartete Werte für einen Handicap-Index. Über Par: der Index beruht auf den besten 8 von 20 Runden,
// der Schnitt aller Runden liegt rund 2,5 Schläge darüber (Slope ≈ 128 → Faktor 1,13).
function hcpReferenceAt(hi) {
  const h = Math.min(54, Math.max(0, hi));
  const i = Math.max(0, HCP_REF_ANCHORS.findIndex(a => a.hi >= h) - 1);
  const a = HCP_REF_ANCHORS[i], b = HCP_REF_ANCHORS[Math.min(i + 1, HCP_REF_ANCHORS.length - 1)];
  const t = b.hi === a.hi ? 0 : (h - a.hi) / (b.hi - a.hi);
  const ref = { toPar: Math.round((1.13 * hi + 2.5) * 10) / 10 };
  HCP_REF_KEYS.slice(1).forEach(k => { ref[k] = a[k] + (b[k] - a[k]) * t; });
  return ref;
}

/* Performance-Übersicht (v4.73.0): Bereiche mit Wert 0–100 %.
   Der eigene Schnitt wird auf der Referenzkurve einem Handicap-Niveau zugeordnet:
   100 % = Scratch (HCP 0), 0 % = HCP 54. Die Schlüssel entsprechen den Drill-Rubriken (TRAINING_DRILLS[].topic). */
const PERF_AREAS = [
  { key: 'tee', label: 'Abschlag', metric: 'fw', disciplines: ['driver'] },
  { key: 'approach', label: 'Annäherung', metric: 'gir', disciplines: ['irons', 'shaping'] },
  { key: 'short', label: 'Kurzspiel', metric: 'ud', disciplines: ['wedges'] },
  { key: 'putting', label: 'Putten', metric: 'putts', disciplines: ['putting'] }
];

// Handicap-Niveau (0–54, auf 0,5 gerundet), dessen Referenzwert dem eigenen Wert am nächsten liegt
function hcpLevelForMetric(key, value) {
  if (!HCP_REF_KEYS.includes(key) || key === 'toPar' || typeof value !== 'number' || !Number.isFinite(value)) return null;
  let best = 0, bestGap = Infinity;
  for (let hi = 0; hi <= 54; hi += 0.5) {
    const gap = Math.abs(hcpReferenceAt(hi)[key] - value);
    if (gap < bestGap - 1e-9) { best = hi; bestGap = gap; }
  }
  return best;
}

// Bereichs-Wert in Prozent: 100 = Scratch-Niveau, 0 = HCP 54
function perfAreaScore(key, value) {
  const lvl = hcpLevelForMetric(key, value);
  return lvl === null ? null : Math.round(((54 - lvl) / 54) * 100);
}

// Handicap-Klassen wie die früheren EGA-Vorgabenklassen; rep = typischer Index der Klasse (Mitte)
const HCP_CLASSES = [
  { n: 1, range: 'bis 4,4', max: 4.4, rep: 2.2 },
  { n: 2, range: '4,5–11,4', max: 11.4, rep: 8 },
  { n: 3, range: '11,5–18,4', max: 18.4, rep: 15 },
  { n: 4, range: '18,5–26,4', max: 26.4, rep: 22.5 },
  { n: 5, range: '26,5–36', max: 36, rep: 31 },
  { n: 6, range: '37–54', max: 54, rep: 45.5 }
];

function hcpClassOf(hi) {
  if (typeof hi !== 'number' || !Number.isFinite(hi)) return null;
  return HCP_CLASSES.find(c => hi <= c.max) || HCP_CLASSES[HCP_CLASSES.length - 1];
}

// Referenzwert einer Kennzahl für eine Klasse (null, wenn es dafür keinen verlässlichen Wert gibt)
function hcpClassReference(cls, key) {
  if (!cls || !HCP_REF_KEYS.includes(key)) return null;
  const v = hcpReferenceAt(cls.rep)[key];
  return key === 'toPar' ? Math.round(v) : ROUND_METRICS[key].unit === 'pct' ? Math.round(v) : Math.round(v * 10) / 10;
}

// Eigener Wert im Vergleich zur Referenz: 'better' | 'worse' | 'same'
function compareToReference(key, value, ref) {
  if (value === null || value === undefined || ref === null || ref === undefined) return null;
  const tol = ROUND_METRICS[key].unit === 'pct' ? 2 : key === 'toPar' ? 0.5 : 0.15;
  if (Math.abs(value - ref) < tol) return 'same';
  return isBetterMetric(key, value, ref) ? 'better' : 'worse';
}

/* Runden-Form (v4.66.0): Wie gut waren die letzten Runden – gemessen am eigenen Handicap?
   Erwartet wird ein durchschnittlicher Score für den Index (siehe hcpReferenceAt: über Par ≈ 1,13 × HCP + 2,5,
   Differential ≈ HCP + 2,2). 50 = genau wie für dein HCP zu erwarten, 70 = eine typische Streuung besser,
   100 = eine Ausnahmerunde. Die Streuung wächst mit dem Handicap: Bei HCP 30 sind 4 Schläge besser normal,
   bei HCP 2 eine starke Runde. */
const ROUND_FORM_RULES = {
  windowDays: 42,    // Runden der letzten 6 Wochen
  halfLifeDays: 14,  // nach 2 Wochen zählt eine Runde nur noch halb
  maxShare: 0.4,     // höchstens 40 % der Golf-Form kommen aus den Runden
  fullEvidence: 2,   // ab ≈ 2 frischen 18-Loch-Runden zählen die Runden voll
  diffOffset: 2.2,   // Ø Differential liegt so viel über dem Index
  sdBase: 2.5,       // Streuung (Schläge pro 18 Loch) bei Scratch …
  sdPerHcp: 0.08     // … plus so viel je HCP-Punkt
};

// Leistung einer Runde gegenüber dem Handicap. hi: Index zum Zeitpunkt der Runde (r.hi) oder ersatzweise der eigene.
function roundFormPerformance(r, fallbackHcp = null) {
  const played = r.h.filter(x => x.s !== null).length;
  if (played < 9) return null;
  const hi = typeof r.hi === 'number' ? r.hi : typeof fallbackHcp === 'number' ? fallbackHcp : null;
  if (hi === null) return null;
  const R = ROUND_FORM_RULES;
  let perf;
  const d = roundDifferential(r);
  if (d) perf = (hi + R.diffOffset - d.diff) * (r.tee.slope / 113);
  else {
    const st = computeRoundStats(r);
    perf = 1.13 * hi + 2.5 - (st.toPar / played) * 18;
  }
  // 9 Loch auf 18 hochgerechnet streuen stärker
  const sd = (R.sdBase + R.sdPerHcp * Math.max(0, hi)) * Math.sqrt(18 / Math.min(18, played));
  const score = Math.max(0, Math.min(100, 50 + (20 * perf) / sd));
  return { date: r.date, hi, perf: Math.round(perf * 10) / 10, score: Math.round(score), w: Math.min(18, played) / 18 };
}

// Alle auswertbaren Runden als Punkte für roundFormAt (einmal berechnen, dann für jeden Tag nutzbar)
function roundFormPoints(rounds, fallbackHcp = null) {
  return rounds.map(r => roundFormPerformance(r, fallbackHcp)).filter(Boolean);
}

function dayKeyToUtc(day) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

// Runden-Form an einem Tag: gewichteter Schnitt der Runden der letzten 6 Wochen (neuere zählen mehr)
function roundFormAt(points, refDay) {
  const R = ROUND_FORM_RULES;
  const ref = dayKeyToUtc(refDay);
  let wSum = 0, sSum = 0, pSum = 0, n = 0;
  points.forEach(p => {
    if (!p.date || p.date > refDay) return;
    const age = Math.round((ref - dayKeyToUtc(p.date)) / 86400000);
    if (age >= R.windowDays) return;
    const w = p.w * Math.pow(0.5, age / R.halfLifeDays);
    wSum += w; sSum += w * p.score; pSum += w * p.perf; n++;
  });
  if (!n) return null;
  return { value: Math.round(sSum / wSum), perf: Math.round((pSum / wSum) * 10) / 10, weight: wSum, n };
}

// Golf-Form = Trainingsform, ergänzt um die Runden-Form (Anteil wächst mit der Zahl frischer Runden)
function combineGolfForm(trainingValue, roundForm) {
  if (!roundForm) return { value: trainingValue, roundShare: 0 };
  const share = ROUND_FORM_RULES.maxShare * Math.min(1, roundForm.weight / ROUND_FORM_RULES.fullEvidence);
  return { value: Math.round(trainingValue * (1 - share) + roundForm.value * share), roundShare: share };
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
    suggestHoleScore,
    holeShortGame,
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
    formatMetricDelta,
    formatSigned,
    playerCourseHcp,
    sanitizeTee,
    PARTNERS_MAX,
    sanitizePartners,
    playerRoundResult,
    roundLeaderboard,
    TEAM_BALL_MODES,
    roundPlayedHoles,
    TOUR_PUTT_BASELINE,
    SHOT_LIES,
    SG_BASELINE_YD,
    expectedStrokes,
    geoDistance,
    sanitizeTrackedHole,
    trackedShotEnd,
    holeStrokesGained,
    shotDispersion,
    dispersionSummary,
    tourExpectedPutts,
    PUTT_DIST_EXPECTED,
    HCP_REF_ANCHORS,
    HCP_CLASSES,
    PERF_AREAS,
    hcpLevelForMetric,
    perfAreaScore,
    hcpReferenceAt,
    hcpClassOf,
    hcpClassReference,
    compareToReference,
    ROUND_FORM_RULES,
    roundFormPerformance,
    roundFormPoints,
    roundFormAt,
    combineGolfForm
  };
}
