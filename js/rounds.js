/* ========================================================================
   RUNDEN & SCORE-KARTE (v4.45.0)
   Eigenes Scoring direkt in der App – unabhängig von Drittanbietern (z. B. Hole19).
   Alle Daten liegen auf dem Gerät und im Backup, mit Konto auch im Konto (v4.176.0).
   ======================================================================== */

// Herkunft importierter Runden (Garmin seit v4.163.0) und Anleitung für den Garmin-Import
const ROUND_SOURCES = ['hole19', 'garmin'];
// v4.217.0: Apps, deren Runden „Fremddaten einbinden“ (Daten & Backup) übernimmt – neue App hier eintragen
const ROUND_IMPORT_APPS = ['Garmin', 'Hole19'];

// „Garmin und Hole19“ bzw. „A, B und C“
function roundImportAppsText(apps = ROUND_IMPORT_APPS) {
  return apps.length < 2 ? apps.join('') : `${apps.slice(0, -1).join(', ')} und ${apps[apps.length - 1]}`;
}
const GARMIN_GUIDE_URL = 'https://github.com/muehlederpeter87-cell/golf-pocket-trainer/blob/main/tools/garmin/ANLEITUNG.md';
let scoredRounds = [];   // { id, date, course, holes, status: 'active'|'done', cur, h: [{ par, s, p, fw, pen }] }
let savedCourses = [];   // { name, holes, pars: [] } – Pars werden für die nächste Runde übernommen
let roundsUi = { mode: 'auto', id: null, form: null, metricRange: 20, metricHl: null };
const ROUNDS_MAX = 1000;
const COURSES_MAX = 30;
const DEFAULT_PARS_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

function presetFor(name) {
  const n = cleanCourseName(name).toLowerCase().replace(/[.\-_]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  return COURSE_PRESETS.find(c => c.name.toLowerCase() === n || c.aliases.includes(n)) || null;
}

function parseHcpInput(v) {
  const raw = String(v ?? '').trim().replace(',', '.');
  if (!raw) return null;
  const n = raw.startsWith('+') ? -Number(raw.slice(1)) : Number(raw);
  return sanitizeHcp(n) === 'none' ? null : sanitizeHcp(n);
}

function escRound(v) {
  return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function cleanCourseName(v) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
}

function sanitizeRoundInt(v, min, max) {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

function sanitizeScoredRounds(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const ids = new Set();
  raw.forEach(r => {
    if (!isPlainObject(r) || typeof r.id !== 'string' || !/^r[a-z0-9]{1,24}$/.test(r.id) || ids.has(r.id)) return;
    if (!isValidIsoDate(r.date) || (r.holes !== 9 && r.holes !== 18) || !Array.isArray(r.h)) return;
    const h = [];
    for (let i = 0; i < r.holes; i++) {
      const x = isPlainObject(r.h[i]) ? r.h[i] : {};
      const s = sanitizeRoundInt(x.s, 1, 20);
      const p = sanitizeRoundInt(x.p, 0, 10);
      h.push({
        par: sanitizeRoundInt(x.par, 3, 6) || DEFAULT_PARS_18[i],
        s,
        p: p !== null && s !== null && p > s ? s : p,
        fw: ['hit', 'left', 'right'].includes(x.fw) ? x.fw : null,
        pen: sanitizeRoundInt(x.pen, 0, 10) || 0,
        sand: sanitizeRoundInt(x.sand, 0, 10),
        ap: APPROACH_KEYS.includes(x.ap) ? x.ap : null,
        d1: sanitizeRoundInt(x.d1, 0, PUTT_DIST.length - 1),
        cl: typeof x.cl === 'string' ? (cleanCourseName(x.cl).slice(0, 30) || null) : null,
        ...sanitizeTrackedHole(x)
      });
    }
    ids.add(r.id);
    const pl = sanitizePartners(r.pl, r.holes);
    const games = sanitizeRoundGames(r, 1 + pl.length, r.holes);
    // Alte Team-Ball-Runden (r.fmt): der Team-Score stand in den Einzelzeilen – er liegt jetzt im Spiel
    if (!Array.isArray(r.games) && r.fmt && TEAM_BALL_MODES.includes(r.fmt.k) && games.length) {
      h.forEach(x => { x.s = null; x.p = null; });
      pl.forEach(q => { q.s = q.s.map(() => null); });
    }
    out.push({
      id: r.id,
      date: r.date,
      course: cleanCourseName(r.course),
      holes: r.holes,
      status: r.status === 'active' ? 'active' : 'done',
      cur: sanitizeRoundInt(r.cur, 0, r.holes - 1) || 0,
      h,
      ...sanitizeRoundCourseInfo(r),
      pl,
      ...(games.length ? { games } : {}),
      // v4.219.0: eigene Rundenart und Titel (js/round-kind.js) – ohne eigene Wahl bestimmt die App die Art selbst
      ...(typeof sanitizeRoundKind === 'function' && sanitizeRoundKind(r.kind) ? { kind: r.kind } : {}),
      ...(typeof sanitizeRoundTitle === 'function' && sanitizeRoundTitle(r.title) ? { title: sanitizeRoundTitle(r.title) } : {}),
      // v4.220.0: Trainingsplan (js/course-training.js)
      ...(typeof sanitizeTrainingPlan === 'function' && sanitizeTrainingPlan(r.plan, r.holes) ? { plan: sanitizeTrainingPlan(r.plan, r.holes) } : {}),
      // v4.240.0: Live-Scoring (js/live-round.js) – ich zähle, verbundene Golffreunde schauen mit
      ...(typeof sanitizeLiveInfo === 'function' && sanitizeLiveInfo(r.live) ? { live: sanitizeLiveInfo(r.live) } : {}),
      // v4.127.0: fertige Runde, die gerade nachbearbeitet wird
      ...(r.status === 'active' && r.edit === true ? { edit: true } : {})
    });
  });
  // Höchstens eine laufende Runde (die zuletzt angelegte bleibt offen)
  let activeSeen = false;
  out.forEach(r => { if (r.status === 'active') { if (activeSeen) r.status = 'done'; activeSeen = true; } });
  return out.slice(0, ROUNDS_MAX);
}

// Rundenwerte aus Hole19 (v4.49.0: Summen; v4.92.0: Abschlag, Länge, Longest Drive, 1-Putts)
function sanitizeRoundExt(e) {
  if (!isPlainObject(e)) return null;
  const teeName = typeof e.teeName === 'string' ? cleanCourseName(e.teeName).slice(0, 24) : '';
  const ext = {
    putts: sanitizeRoundInt(e.putts, 0, 200),
    fwPct: sanitizeRoundInt(e.fwPct, 0, 100),
    girPct: sanitizeRoundInt(e.girPct, 0, 100),
    ld: sanitizeRoundInt(e.ld, 50, 450),
    teeName: teeName || null,
    lenM: sanitizeRoundInt(e.lenM, 500, 8000),
    one: sanitizeRoundInt(e.one, 0, 18)
  };
  Object.keys(ext).forEach(k => { if (ext[k] === null) delete ext[k]; });
  return Object.keys(ext).length ? ext : null;
}

function sanitizeRoundCourseInfo(r) {
  const out = { tee: null, si: null, len: null, hi: null };
  const arr = (a, min, max) => Array.isArray(a) && a.length === r.holes && a.every(v => sanitizeRoundInt(v, min, max) !== null) ? a.map(Number) : null;
  out.si = arr(r.si, 1, 18);
  out.len = arr(r.len, 30, 800);
  // v4.196.0: über sanitizeTee – behält auch ein abweichendes Par des Abschlags (übernommene Runden)
  const tee = sanitizeTee(r.tee);
  if (tee) out.tee = { ...tee, label: cleanCourseName(tee.label).slice(0, 24) };
  const hi = typeof r.hi === 'number' ? sanitizeHcp(r.hi) : null;
  out.hi = typeof hi === 'number' ? hi : null;
  // Importierte Runden (v4.49.0, Garmin seit v4.163.0): Herkunft und Rundensummen, falls Werte pro Loch fehlen
  out.src = ROUND_SOURCES.includes(r.src) ? r.src : null;
  if (isPlainObject(r.ext)) {
    const ext = sanitizeRoundExt(r.ext);
    if (ext) out.ext = ext;
  }
  return out;
}

function sanitizeSavedCourses(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(c => {
    if (!isPlainObject(c)) return;
    const name = cleanCourseName(c.name);
    if (!name || (c.holes !== 9 && c.holes !== 18) || !Array.isArray(c.pars) || c.pars.length !== c.holes) return;
    if (out.some(x => x.name.toLowerCase() === name.toLowerCase() && x.holes === c.holes)) return;
    out.push({ name, holes: c.holes, pars: c.pars.map((p, i) => sanitizeRoundInt(p, 3, 6) || DEFAULT_PARS_18[i]) });
  });
  return out.slice(0, COURSES_MAX);
}

function activeScoredRound() {
  return scoredRounds.find(r => r.status === 'active') || null;
}

function finishedRounds() {
  return scoredRounds.filter(r => r.status === 'done' && r.h.some(x => x.s !== null))
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

// Runden für die persönliche Statistik: alle mit eigenem Score. Löcher eines Vierers, Greensomes oder
// Scrambles haben keinen Einzel-Score und zählen deshalb nicht mit.
// v4.219.0: bewusst gewählte Trainingsrunden zählen nicht (Statistik, Coach, Handicap-Prognose, Kalender-Vorschläge)
function statRounds() {
  return finishedRounds().filter(r => typeof roundCountsInStats !== 'function' || roundCountsInStats(r));
}

// Alle abgeschlossenen Runden – auch reine Team-Ball-Runden ohne eigenen Score (Liste, Jahreswertung)
function playedRounds() {
  return scoredRounds.filter(r => r.status === 'done' && roundPlayedHoles(r) > 0)
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

// Gibt es überhaupt Einzel-Scores (von mir oder Mitspielern)?
function roundHasSingles(r) {
  return r.h.some(x => x.s !== null) || (r.pl || []).some(p => p.s.some(v => v !== null));
}

// Team-Score (Team A) aller Team-Ball-Spiele: Schläge, Par und Löcher
function teamBallSummary(r) {
  let strokes = 0, par = 0, played = 0;
  r.h.forEach((x, i) => {
    const g = teamBallGameAt(r, i);
    const v = g && Array.isArray(g.ts) && g.ts[0] ? g.ts[0][i] : null;
    if (v === null || v === undefined) return;
    strokes += v; par += x.par; played++;
  });
  return { strokes, par, played, toPar: strokes - par };
}

function formatRoundDate(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/* Was „Schlag ins Grün“ bedeutet (v4.61.1): nur der erste volle Schlag aufs Grün.
   Chips und Pitches rund ums Grün zählen hier nicht – die stecken in Up & Down und Scrambling. */
const APPROACH_DEFINITION = 'Nur der erste volle Schlag aufs Grün (ab ca. 40 m, bei Par 3 der Abschlag) – keine Chips.';

function approachEntryHint(par) {
  return par === 3
    ? 'Dein Abschlag: Grün getroffen oder wohin daneben.'
    : 'Erster voller Schlag aufs Grün, keine Chips.';
}

/* Schläger für den Schlag ins Grün (v4.56.0): aus „Mein Bag“ (ohne Putter), sonst Standard-Satz.
   Gespeichert wird der Name, damit die Auswertung auch nach Änderungen am Bag stimmt. */
const APPROACH_DEFAULT_CLUBS = ['w3', 'w5', 'h4', 'i5', 'i6', 'i7', 'i8', 'i9', 'pw', 'gw', 'sw', 'lw'];
const CLUB_SHORT = { driver: 'Dr', w3: 'H3', w5: 'H5', w7: 'H7', h2: 'Hy2', h3: 'Hy3', h4: 'Hy4', h5: 'Hy5', i2: 'E2', i3: 'E3', i4: 'E4', i5: 'E5', i6: 'E6', i7: 'E7', i8: 'E8', i9: 'E9', pw: 'PW', gw: 'GW', sw: 'SW', lw: 'LW' };

function approachClubOptions(current) {
  const names = myBag.length
    ? sortedBag().filter(c => c.key !== 'putter').map(c => c.name)
    : APPROACH_DEFAULT_CLUBS.map(k => bagCatalogOf(k).name);
  if (current && !names.includes(current)) names.push(current);
  return names;
}

function clubShort(name) {
  const cat = BAG_CATALOG.find(c => c.name === name);
  if (cat && CLUB_SHORT[cat.key]) return CLUB_SHORT[cat.key];
  return name.length > 7 ? `${name.slice(0, 6)}…` : name;
}

function clubOrder(name) {
  const i = BAG_CATALOG.findIndex(c => c.name === name);
  if (i >= 0) return i;
  const own = myBag.find(c => c.name === name);
  const ref = own ? (own.max ?? own.min) : null;
  if (ref === null || ref === undefined) return BAG_CATALOG.length;
  const j = BAG_CATALOG.findIndex(x => x.max !== null && x.max < ref);
  return (j < 0 ? BAG_CATALOG.length - 1 : j) - 0.5;
}

// Genauigkeit je Schläger: Grün getroffen, Abstand zur Fahne (erster Putt nach getroffenem Grün), Fehlschläge
function clubApproachStats(rounds) {
  const map = new Map();
  rounds.forEach(r => r.h.forEach(x => {
    if (!x.cl || x.s === null) return;
    const e = map.get(x.cl) || { name: x.cl, n: 0, withResult: 0, green: 0, prox: [], miss: { short: 0, long: 0, left: 0, right: 0 } };
    e.n++;
    const onGreen = x.ap ? x.ap === 'green' : (x.p !== null ? holeHitGir(x) : null);
    if (onGreen !== null) { e.withResult++; if (onGreen) e.green++; }
    if (x.ap && x.ap !== 'green') e.miss[x.ap]++;
    if (onGreen && typeof x.d1 === 'number' && x.p !== null && x.p >= 1) e.prox.push(PUTT_DIST[x.d1].mid);
    map.set(x.cl, e);
  }));
  return [...map.values()].sort((a, b) => clubOrder(a.name) - clubOrder(b.name));
}

function clubApproachHtml(rounds, scopeLabel) {
  const list = clubApproachStats(rounds);
  if (!list.length) return '';
  const missLabel = { short: 'kurz', long: 'lang', left: 'links', right: 'rechts' };
  const rows = list.map(e => {
    const pct = e.withResult ? Math.round((e.green / e.withResult) * 100) : null;
    const prox = e.prox.length ? e.prox.reduce((a, b) => a + b, 0) / e.prox.length : null;
    const missTotal = Object.values(e.miss).reduce((a, b) => a + b, 0);
    const maxMiss = Math.max(...Object.values(e.miss));
    const topMisses = missTotal ? Object.keys(e.miss).filter(k => e.miss[k] === maxMiss) : [];
    return `<div class="sc-club-row">
      <span class="sc-club-name"><strong>${escRound(e.name)}</strong><span>${e.n} ${e.n === 1 ? 'Schlag' : 'Schläge'}${topMisses.length ? ` · meist ${topMisses.map(k => missLabel[k]).join('/')} (${maxMiss}×)` : ''}</span></span>
      <span class="sc-club-val"><b>${pct === null ? '–' : `${pct} %`}</b><span>Grün</span></span>
      <span class="sc-club-val"><b>${prox === null ? '–' : `${formatDec(prox)} m`}</b><span>Ø zur Fahne</span></span>
    </div>
    ${pct !== null ? `<div class="sc-club-bar" aria-hidden="true"><i style="width: ${pct}%;"></i></div>` : ''}`;
  }).join('');
  return `<div class="sc-sg">
    <div class="sc-sg-head"><strong>Schläger ins Grün</strong><span>${scopeLabel}</span></div>
    ${rows}
    <span class="sc-hint">Volle Schläge aufs Grün. Ø zur Fahne = Abstand beim ersten Putt. Aussagekräftig ab ca. 5 Schlägen.</span>
  </div>`;
}

// Auswertung Sand, Schlag ins Grün und erster Putt (Rundenliste)
// v4.120.0: Blöcke einzeln, damit die Statistik sie den Bereichen zuordnen kann
function approachBlockHtml(agg, allRounds) {
  const parts = [];
  const clubs = allRounds ? clubApproachHtml(allRounds, `${allRounds.length} ${allRounds.length === 1 ? 'Runde' : 'Runden'}`) : '';
  if (clubs) parts.push(clubs);
  if (agg.apHoles) {
    const total = agg.apHoles;
    const pct = k => Math.round((agg.ap[k] / total) * 100);
    parts.push(`<div class="sc-sg">
      <div class="sc-sg-head"><strong>Schlag ins Grün</strong><span>${agg.ap.green} von ${total} getroffen · ${pct('green')} %</span>${metricLink('ap')}</div>
      <div class="sc-ap-bar" role="img" aria-label="${APPROACH_OPTS.map(([k, l]) => `${l} ${pct(k)} %`).join(', ')}">
        ${APPROACH_OPTS.filter(([k]) => agg.ap[k]).map(([k]) => `<i class="ap-${k}" style="width: ${(agg.ap[k] / total) * 100}%;"></i>`).join('')}
      </div>
      <div class="sc-ap-legend">${APPROACH_OPTS.map(([k, l]) => `<span><i class="ap-${k}"></i>${l} ${agg.ap[k]}×</span>`).join('')}</div>
      <span class="sc-hint">${APPROACH_DEFINITION}</span>
    </div>`);
  }
  return parts.join('');
}

function sandBlockHtml(agg) {
  if (!agg.sandHoles) return '';
  return `<div class="sc-sg">
      <div class="sc-sg-head"><strong>Bunker</strong><span>${agg.sandHoles} Loch erfasst</span>${metricLink('sand')}</div>
      <div class="sc-kpis">
        <div class="sc-kpi"><b>${formatDec(agg.sand18)}</b><span>Sandschläge / 18 Loch</span></div>
        <div class="sc-kpi"><b>${agg.sandTry ? `${Math.round((agg.sandOk / agg.sandTry) * 100)} %` : '–'}</b><span>Sand Save${agg.sandTry ? ` (${agg.sandOk}/${agg.sandTry})` : ''}</span></div>
      </div>
      <span class="sc-hint">Sand Save = nach einem Bunkerschlag trotzdem Par oder besser.</span>
    </div>`;
}

function puttDistBlockHtml(agg) {
  if (!agg.d1Holes) return '';
  const rows = PUTT_DIST.map((b, i) => ({ b, x: agg.d1[i] })).filter(({ x }) => x.n);
  return `<div class="sc-sg">
      <div class="sc-sg-head"><strong>Abstand zur Fahne · erster Putt</strong><span>Ø ca. ${formatDec(agg.d1Avg)} m · ${agg.d1Holes} Grüns</span>${metricLink('d1')}</div>
      <div class="sc-sg-row">
        ${metricKpi('sgPutt', agg.sgPutt18 === null ? '–' : formatSigned(agg.sgPutt18), agg.sgPutt18 === null ? 'SG Putten / 18 (ab 9 Grüns)' : 'SG Putten / 18 Loch')}
        <span class="sc-hint" style="margin: 0;"><strong>Strokes Gained Putten:</strong> 0 = Tour-Niveau, −2 = 2 Putts mehr pro Runde.</span>
      </div>
      <div class="sc-table-wrap"><table class="sc-table sc-d1-table">
        <tr><th>Abstand</th><th>Grüns</th><th>1-Putt</th><th>3-Putt</th><th title="Strokes Gained je Grün gegenüber Tour-Profi">SG/Grün</th></tr>
        ${rows.map(({ b, x }) => `<tr><td>${b.long}</td><td>${x.n}</td><td>${Math.round((x.one / x.n) * 100)} %</td><td>${Math.round((x.three / x.n) * 100)} %</td><td>${formatSigned(PUTT_DIST_EXPECTED[PUTT_DIST.indexOf(b)] - x.putts / x.n, 2)}</td></tr>`).join('')}
      </table></div>
    </div>`;
}

function syncRoundCreditForDay(day, keepManual) {
  const fromScores = scoredRounds
    .filter(r => r.status === 'done' && r.date === day)
    .reduce((best, r) => Math.max(best, roundCreditHoles(r) || 0), 0);
  const manual = hasRepOn('round', '18', day) ? 18 : hasRepOn('round', '9', day) ? 9 : 0;
  const credit = keepManual ? Math.max(fromScores, manual) : fromScores;
  if (credit === manual) return;
  [9, 18].forEach(h => { removeRep('round', String(h), day); removeActivityEvent(`round-${h}@${day}`); });
  if (!credit) return;
  addRep('round', String(credit), day);
  recordActivityEvent(`round-${credit}@${day}`, 'round', `Golfrunde gespielt: ${credit} Loch`, 'Mit Scorekarte erfasst', credit === 18 ? 240 : 120);
  if (day !== localDateKey()) {
    const [y, m, d] = day.split('-').map(Number);
    const entry = activityLog.find(a => a.refId === `round-${credit}@${day}`);
    if (entry) entry.timestamp = new Date(y, m - 1, d, 12, 0, 0).toISOString();
  }
}

/* --- Aktionen --- */
// v4.73.0: Die Runden-Seite gehört zu mehreren Bereichen – Play → Runde (rounds), Activity → Runden (roundlog)
// Spielen → Cups (standings, seit v4.159.0), Performance → Unterseite eines Bereichs (roundstats, v4.158.0).
// Welcher Bereich zu einem Modus passt; null = im aktuellen Bereich bleiben.
function roundsTabForMode(mode) {
  if (mode === 'play' || mode === 'new' || mode === 'live') return 'rounds';
  if (mode === 'metric' || mode === 'detail') {
    // Aus der Performance heraus bleibt man in deren Unterseite, „Zurück“ führt wieder dorthin
    if (currentMainTab === 'performance') return 'roundstats';
    return ['roundlog', 'roundstats', 'standings'].includes(currentMainTab) ? currentMainTab : 'roundlog';
  }
  return ROUND_TABS.includes(currentMainTab) ? null : 'rounds';
}

function openRoundsPage(mode) {
  if (mode === 'list') { switchMainTab('roundlog'); return; }
  if (currentMainTab !== 'rounds') switchMainTab('rounds');
  if (mode && mode !== 'auto') setRoundsMode(mode);
}

function setRoundsMode(mode, id) {
  // Woher eine Runde oder ein Verlauf geöffnet wurde – dorthin führt „Zurück“ (v4.158.0)
  if (mode === 'detail' || mode === 'metric') {
    const inRounds = ROUND_TABS.includes(currentMainTab);
    const from = inRounds && (roundsUi.mode === 'detail' || roundsUi.mode === 'metric') ? { mode: roundsUi.mode, id: roundsUi.id }
      : { mode: currentMainTab === 'performance' ? 'perf' : 'list', id: null };
    roundsUi.backStack = inRounds && from.mode !== 'list' ? (roundsUi.backStack || []).concat([from]) : [from];
  } else roundsUi.backStack = [];
  const tab = roundsTabForMode(mode);
  const form = roundsUi.form;
  if (tab && tab !== currentMainTab) switchMainTab(tab);
  roundsUi.form = form;
  roundsUi.plAdd = false;
  roundsUi.setOpen = null;
  roundsUi.titleOpen = null;
  roundsUi.gameEdit = null;
  roundsUi.gameNew = null;
  roundsUi.mode = mode;
  roundsUi.id = id || null;
  renderRoundsView();
  window.scrollTo(0, 0);
}

function openNewRoundForm() {
  if (activeScoredRound()) { setRoundsMode('play'); return; }
  const last = finishedRounds()[0];
  gameModesShowAll = false;
  roundsUi.form = { date: localDateKey(), course: last ? last.course : userProfile.home, holes: last ? last.holes : 18, tee: userProfile.tee, gender: userProfile.g, hi: typeof userHcp === 'number' ? formatHcp(userHcp) : '', pl: [], k: 'stroke', t: null, gross: false };
  setRoundsMode('new');
}

function updateNewRoundForm(field, value) {
  if (!roundsUi.form) return;
  if (field === 'holes') { roundsUi.form.holes = value === 9 ? 9 : 18; renderRoundsView(); return; }
  if (field === 'teeChoice') {
    const [tee, g] = String(value).split('|');
    roundsUi.form.tee = tee;
    roundsUi.form.gender = g === 'w' ? 'w' : 'm';
    renderRoundsView();
    return;
  }
  const hadPreset = !!presetFor(roundsUi.form.course);
  roundsUi.form[field] = value;
  if (field === 'tee' || field === 'gender' || field === 'pickPreset') {
    if (field === 'pickPreset') roundsUi.form.course = value;
    renderRoundsView();
    return;
  }
  if (field === 'course') {
    if (hadPreset !== !!presetFor(value)) {
      // Abschlag-Auswahl ein-/ausblenden, Fokus im Feld behalten
      renderRoundsView();
      const inp = document.getElementById('scCourseInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      restoreCombo();
      return;
    }
    const hint = document.getElementById('scCourseHint');
    if (hint) hint.innerHTML = newRoundCourseHint();
  }
  if (field === 'hi') {
    const hint = document.getElementById('scCourseHint');
    if (hint) hint.innerHTML = newRoundCourseHint();
  }
}

/* Auswahlliste für Platz-Felder (v4.137.0): Neue Runde, Heimatplatz im Profil, Ort im Kalender.
   Vorher eine <datalist>: Chrome auf Android zeigt dort nur Vorschläge, die zum eingegebenen Text
   passen – mit ausgefülltem Feld blieb die Liste leer. Jetzt eine eigene Liste: ▼ zeigt alle
   Einträge, Tippen filtert. COMBO_SOURCES[id] liefert die Einträge und übernimmt die Wahl. */
const COMBO_SOURCES = {};
const comboUi = { id: null, all: false, items: [] };

function comboFieldHtml(id, { value = '', placeholder = '', maxlength = 60, oninput = '', onchange = '', label = 'Liste' } = {}) {
  return `<div class="sc-combo" id="${id}-combo">
      <input id="${id}" class="sc-input" type="text" maxlength="${maxlength}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="${id}-list" aria-expanded="false" placeholder="${placeholder}" value="${escRound(value)}" oninput="${oninput}; openCombo('${id}', false)" ${onchange ? `onchange="${onchange}"` : ''} onkeydown="if (event.key === 'Escape') closeCombo()" />
      <button type="button" class="sc-combo-btn" aria-label="${label} öffnen" aria-controls="${id}-list" onpointerdown="event.preventDefault()" onclick="toggleCombo('${id}')"><span class="material-symbols-rounded" aria-hidden="true">expand_more</span></button>
      <div class="sc-combo-list" id="${id}-list" role="listbox" aria-label="${label}" onpointerdown="event.preventDefault()" hidden></div>
    </div>`;
}

function renderComboList(id, all) {
  const src = COMBO_SOURCES[id];
  const list = document.getElementById(`${id}-list`);
  const inp = document.getElementById(id);
  if (!src || !list || !inp) return;
  const q = all ? '' : inp.value.trim().toLowerCase();
  const cur = inp.value.trim().toLowerCase();
  comboUi.items = src.options().filter(o => !q || o.name.toLowerCase().includes(q) || (o.aliases || []).some(a => a.includes(q)));
  if (!comboUi.items.length) { closeCombo(); return; }
  list.innerHTML = comboUi.items.map((o, i) => `<button type="button" class="sc-combo-opt ${o.name.toLowerCase() === cur ? 'on' : ''}" role="option" aria-selected="${o.name.toLowerCase() === cur}" onclick="pickCombo('${id}', ${i})"><span class="material-symbols-rounded" aria-hidden="true">${o.preset ? 'verified' : o.icon || 'golf_course'}</span><span>${escRound(o.name)}</span>${o.preset ? '<small>hinterlegt</small>' : ''}</button>`).join('');
  list.hidden = false;
  inp.setAttribute('aria-expanded', 'true');
  document.getElementById(`${id}-combo`)?.classList.add('open');
}

function openCombo(id, all) {
  if (comboUi.id && comboUi.id !== id) closeCombo();
  comboUi.id = id;
  comboUi.all = !!all;
  renderComboList(id, all);
  // Liste ganz zeigen, nicht unter der unteren Leiste (scroll-margin im CSS)
  if (all) document.getElementById(`${id}-list`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function closeCombo() {
  document.querySelectorAll('.sc-combo.open').forEach(c => {
    c.classList.remove('open');
    c.querySelector('.sc-combo-list').hidden = true;
    c.querySelector('input').setAttribute('aria-expanded', 'false');
  });
  comboUi.id = null;
}

function toggleCombo(id) {
  const list = document.getElementById(`${id}-list`);
  if (list && !list.hidden) closeCombo();
  else openCombo(id, true);
}

function pickCombo(id, i) {
  const o = comboUi.items[i];
  if (!o) return;
  const inp = document.getElementById(id);
  if (inp) inp.value = o.name;
  closeCombo();
  COMBO_SOURCES[id].pick(o.name);
}

// Nach einem Neuzeichnen die offene Liste wiederherstellen
function restoreCombo() {
  if (comboUi.id && document.getElementById(comboUi.id)) renderComboList(comboUi.id, comboUi.all);
}

// Tippen außerhalb schließt die Liste
document.addEventListener('pointerdown', (e) => {
  const open = document.querySelector('.sc-combo.open');
  if (open && !open.contains(e.target)) closeCombo();
});

// Plätze: hinterlegte zuerst, dann Heimatplatz und eigene; `more` hängt weitere Namen an
function courseComboOptions(more = []) {
  const seen = new Set();
  const out = [];
  const add = (name, preset) => {
    const k = String(name || '').trim().toLowerCase();
    if (!k || seen.has(k) || (!preset && presetFor(name))) return;
    seen.add(k);
    out.push({ name: String(name).trim(), preset: !!preset, aliases: preset ? preset.aliases : [] });
  };
  COURSE_PRESETS.forEach(c => add(c.name, c));
  if (typeof userProfile !== 'undefined') add(userProfile.home, null);
  savedCourses.forEach(c => add(c.name, null));
  more.forEach(n => add(n, null));
  return out;
}

COMBO_SOURCES.scCourseInput = {
  options: () => courseComboOptions(),
  pick: (name) => updateNewRoundForm('pickPreset', name)
};

function courseFor(name, holes) {
  const n = cleanCourseName(name).toLowerCase();
  return n ? savedCourses.find(c => c.name.toLowerCase() === n && c.holes === holes) || null : null;
}

// Pars, Hcp-Reihenfolge und Längen eines hinterlegten Platzes für 9 oder 18 Loch
// tee.pars (v4.169.0): eigenes Par je Abschlag, z. B. Brunnwies Loch 13 von Gelb/Rot Par 4 statt 5
function presetLayout(preset, holes, tee) {
  const pars = (tee && tee.pars) || preset.pars;
  if (preset.loop9) {
    const two = holes === 18;
    return {
      pars: two ? [...pars, ...pars] : pars.slice(),
      si: two ? preset.si18.slice() : preset.si.slice(),
      len: tee ? (two ? [...tee.len, ...tee.len] : tee.len.slice()) : null
    };
  }
  return { pars: pars.slice(0, holes), si: preset.si.slice(0, holes), len: tee ? tee.len.slice(0, holes) : null };
}

function presetTeeOf(preset, f) {
  const tee = preset.tees.find(t => t.key === f.tee) || preset.tees.find(t => t.key === 'gelb') || preset.tees[0];
  // v4.169.0: Abschläge nur mit Damenwertung (m = null, z. B. Blau/Rot in Bad Griesbach) zählen immer als Damen
  const women = !!tee.w && (f.gender === 'w' || !tee.m);
  return { tee, rating: women ? tee.w : tee.m, women };
}

function newRoundCourseHint() {
  const f = roundsUi.form;
  const preset = presetFor(f.course);
  if (preset) {
    const { tee, rating } = presetTeeOf(preset, f);
    const lay = presetLayout(preset, f.holes, tee);
    const par = lay.pars.reduce((a, b) => a + b, 0);
    // v4.220.0: nur die Kennzahlen – Platz und Abschlag stehen schon in den Feldern darüber
    if (f.holes !== 18) return `<span class="nr-facts">${preset.loop9 ? '9 Loch' : 'Loch 1–9'} · Par ${par} · Hcp und Längen je Loch</span><span class="nr-sub">Stableford und Spielvorgabe gibt es bei 18 Loch.</span>`;
    const hi = parseHcpInput(f.hi);
    const total = lay.len.reduce((a, b) => a + b, 0);
    const ch = typeof hi === 'number' ? Math.round(hi * (rating.slope / 113) + (rating.cr - par)) : null;
    return `<span class="nr-facts">${preset.loop9 ? '2 Runden · ' : ''}Par ${par} · ${total.toLocaleString('de-DE')} m · CR ${formatDec(rating.cr)} · Slope ${rating.slope}</span>`
      + (ch !== null ? `<span class="nr-ch">Spielvorgabe <b>${ch < 0 ? `+${-ch}` : ch}</b></span>` : '');
  }
  const c = courseFor(f.course, f.holes);
  const pars = c ? c.pars : DEFAULT_PARS_18.slice(0, f.holes);
  const total = pars.reduce((a, b) => a + b, 0);
  return c
    ? `<span class="nr-facts">Bekannter Platz · Par ${total}</span><span class="nr-sub">Pars vom letzten Mal.</span>`
    : `<span class="nr-facts">Standard-Pars · Par ${total}</span><span class="nr-sub">Das Par änderst du an jedem Loch mit einem Tipp – beim nächsten Mal merkt sich die App den Platz.</span>`;
}

function startScoredRound() {
  const f = roundsUi.form;
  if (!f) return;
  const plNames = (f.pl || []).filter(p => p.n.trim());
  const gameIssue = gameSetupIssue(f.k || 'stroke', formTeams(f), 1 + plNames.length);
  if (gameIssue) { showToast(gameIssue, 3200); return; }
  const date = isValidIsoDate(f.date) && f.date <= localDateKey() ? f.date : localDateKey();
  const preset = presetFor(f.course);
  const course = preset ? preset.name : cleanCourseName(f.course);
  const c = courseFor(course, f.holes);
  const presetTee = preset ? presetTeeOf(preset, f) : null;
  const lay = preset ? presetLayout(preset, f.holes, presetTee.tee) : null;
  const pars = lay ? lay.pars : c ? c.pars.slice() : DEFAULT_PARS_18.slice(0, f.holes);
  let info = { tee: null, si: null, len: null, hi: null };
  if (preset) {
    const { tee, rating, women } = presetTee;
    info = {
      tee: f.holes === 18 ? { label: `${tee.label}${women ? ' (Damen)' : ''}`, cr: rating.cr, slope: rating.slope } : null,
      si: lay.si,
      len: lay.len,
      hi: parseHcpInput(f.hi)
    };
    if (f.holes !== 18) info.tee = null;
  }
  // v4.196.0: eigener Abschlag je Mitspieler – nur gespeichert, wenn er von meinem abweicht
  const roundPar = pars.reduce((a, b) => a + b, 0);
  const partnerTeeFor = (p) => {
    if (!preset || f.holes !== 18 || !info.tee) return {};
    const t = presetTeeInfo(preset, formPartnerTeeSel(f, p), roundPar);
    const same = t.cr === info.tee.cr && t.slope === info.tee.slope && !t.par;
    return same ? {} : { tee: t };
  };
  scoredRounds.unshift({
    ...info,
    id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    date,
    course: course || 'Golfrunde',
    holes: f.holes,
    status: 'active',
    cur: 0,
    pl: sanitizePartners((f.pl || []).map(p => ({ n: p.n, hi: parseHcpInput(p.hi), s: [], ...partnerTeeFor(p) })), f.holes),
    ...(f.k && f.k !== 'stroke' ? { games: sanitizeRoundGames({ games: [{ id: 'g1', k: f.k, t: formTeams(f), gross: !!f.gross, nc: !!f.nc, from: 0, end: null, ts: isTeamBallMode(f.k) ? [[], []] : undefined }] }, 1 + plNames.length, f.holes) } : {}),
    h: pars.map(par => ({ par, s: null, p: null, fw: null, pen: 0, sand: null, ap: null, d1: null, cl: null })),
    ...(typeof sanitizeRoundKind === 'function' && sanitizeRoundKind(f.kind) ? { kind: f.kind } : {}),
    ...(typeof sanitizeRoundTitle === 'function' && sanitizeRoundTitle(f.title) ? { title: sanitizeRoundTitle(f.title) } : {}),
    ...(typeof ctPlanForStart === 'function' && ctPlanForStart(f, f.holes) ? { plan: ctPlanForStart(f, f.holes) } : {})
  });
  scoredRounds = scoredRounds.slice(0, ROUNDS_MAX);
  const newFriends = rememberPartnersAsFriends(scoredRounds[0].pl);
  // v4.240.0: Live-Scoring, wenn verbundene Golffreunde mitspielen (js/live-round.js)
  const liveInfo = typeof lvLiveForStart === 'function' ? lvLiveForStart(f, scoredRounds[0]) : null;
  if (liveInfo) scoredRounds[0].live = liveInfo;
  savePersistedState();
  if (newFriends.length) showToast(`${newFriends.join(', ')} als Golffreund${newFriends.length > 1 ? 'e' : ''} gespeichert.`, 3000);
  roundsUi.form = null;
  setRoundsMode('play');
  updateMenuBadges();
  renderTodayRoundCard();
  // v4.111.0: Coach-Briefing vor dem ersten Abschlag
  if (typeof coachOnRoundStart === 'function') coachOnRoundStart(scoredRounds[0]);
  if (liveInfo && typeof lvTick === 'function') lvTick();
}

/* Aufklappbare Bereiche unter der Loch-Eingabe (v4.135.0 Scorekarte, v4.136.0 Spiel und Wertung).
   Standardmäßig zu; ob offen oder zu, wird je Bereich auf dem Gerät gemerkt. */
const PLAY_FOLD_KEYS = { card: 'gpg_play_card_open', game: 'gpg_play_game_open', lb: 'gpg_play_lb_open', live: 'gpg_play_live_open' };

function playFoldOpen(k) {
  try { return localStorage.getItem(PLAY_FOLD_KEYS[k]) === '1'; } catch (e) { return false; }
}

function setPlayFoldOpen(k, on) {
  try { localStorage.setItem(PLAY_FOLD_KEYS[k], on ? '1' : '0'); } catch (e) {}
}

function playFoldHtml(k, title, sum, body, forceOpen) {
  return `<details class="sc-extra sc-card-fold" ${forceOpen || playFoldOpen(k) ? 'open' : ''} ontoggle="setPlayFoldOpen('${k}', this.open)">
    <summary><span class="material-symbols-rounded" aria-hidden="true">expand_more</span><span>${title}</span>${sum ? `<span class="sc-extra-sum">${sum}</span>` : ''}</summary>
    <div class="sc-card-fold-body">${body}</div>
  </details>`;
}

// Kopfzeile der eingeklappten Wertung: wer führt
function leaderboardFoldSum(r) {
  const lb = roundLeaderboard(r);
  const top = lb.rows[0];
  if (!top || !top.played) return 'noch kein Loch';
  return `${escRound(top.me ? 'Du führst' : `${top.name} führt`)} · ${lb.byStb ? `${top.stb} Pkt.` : formatToPar(top.toPar)}`;
}

/* Loch-Eingabe (v4.194.0): oben nur Schläge und Putts. Abschlag, Schlag ins Grün, erster Putt,
   Strafe und Bunker stehen aufklappbar unter „Für Coach & Statistik“ – optional, für Statistik und Coach.
   Offen oder zu wird auf dem Gerät gemerkt (gpg_entry_quick: '0' = offen, wie früher „Detail“;
   so bleibt der Bereich für alle offen, die bisher Detail gewählt hatten). Hat das Loch schon Details,
   ist er immer offen. */
function holeMoreWanted() {
  try {
    const stored = localStorage.getItem('gpg_entry_quick');
    return !entryQuickDefault(stored, scoredRounds.some(r => r.status === 'done'));
  } catch (e) { return false; }
}

function setHoleMoreOpen(open) {
  if (open === holeMoreWanted()) return;
  try { localStorage.setItem('gpg_entry_quick', open ? '0' : '1'); } catch (e) {}
  if (typeof accountNoteChange === 'function') accountNoteChange();
}

// Kopfzeile von „Für Coach & Statistik“: was auf diesem Loch schon erfasst ist ('' = nichts)
function holeMoreSummary(x) {
  const fw = { hit: 'Fairway', left: 'links', right: 'rechts' };
  const ap = Object.fromEntries(APPROACH_OPTS);
  return [
    x.par >= 4 && x.fw ? (x.fw === 'hit' ? 'Fairway' : `Abschlag ${fw[x.fw]}`) : '',
    x.ap ? (x.ap === 'green' ? 'Grün getroffen' : `Grün ${ap[x.ap].toLowerCase()}`) : x.cl ? clubShort(x.cl) : '',
    typeof x.d1 === 'number' && x.p ? `1. Putt ${PUTT_DIST[x.d1].label} m` : '',
    x.pen > 0 ? `${x.pen} Strafe` : '',
    typeof x.sand === 'number' ? `${x.sand} Sand` : ''
  ].filter(Boolean).join(' · ');
}

// Hinterlegte Plätze (COURSE_PRESETS) haben feste Pars – die lassen sich beim Scoren nicht ändern.
function roundParsLocked(r) {
  return Array.isArray(r.si) || !!presetFor(r.course);
}

function editHole(field, value) {
  const r = activeScoredRound();
  if (!r) return;
  const x = r.h[r.cur];
  const ctBefore = typeof ctStatesOf === 'function' ? ctStatesOf(r) : null;
  if (field === 'par') {
    if (roundParsLocked(r)) return;
    x.par = value;
  } else if (field === 's') {
    x.s = Math.max(1, Math.min(20, value));
    if (x.p !== null && x.p > x.s) x.p = x.s;
  } else if (field === 'sStep') {
    x.s = x.s === null ? (value > 0 ? x.par : x.par - 1) : Math.max(1, Math.min(20, x.s + value));
    if (x.p !== null && x.p > x.s) x.p = x.s;
  } else if (field === 'p') {
    // v4.125.0: Putts per Tipp; nochmal tippen hebt die Auswahl auf („4+“ steht für 4 und mehr)
    x.p = x.p === value || (value === 4 && x.p !== null && x.p >= 4) ? null : value;
    if (x.p !== null && x.s !== null && x.p > x.s) x.p = x.s;
    if (x.p === 0) x.d1 = null;
  } else if (field === 'pStep') {
    x.p = x.p === null ? (value > 0 ? 2 : 1) : Math.max(0, Math.min(10, x.p + value));
    if (x.s !== null && x.p > x.s) x.p = x.s;
  } else if (field === 'fw') {
    x.fw = x.fw === value ? null : value;
  } else if (field === 'pen') {
    x.pen = Math.max(0, Math.min(10, x.pen + value));
  } else if (field === 'sand') {
    x.sand = x.sand === null || x.sand === undefined ? (value > 0 ? 1 : 0) : Math.max(0, Math.min(10, x.sand + value));
  } else if (field === 'ap') {
    x.ap = x.ap === value ? null : value;
  } else if (field === 'd1') {
    x.d1 = x.d1 === value ? null : value;
  } else if (field === 'clIdx') {
    const name = approachClubOptions(x.cl)[value];
    if (name) x.cl = x.cl === name ? null : name;
  }
  // v4.74.0: Standort beim Eintragen merken – geht man weiter, wechselt das Loch automatisch
  if ((field === 's' || field === 'sStep') && typeof gpsNoteScored === 'function') gpsNoteScored(r);
  savePersistedState();
  renderRoundsView();
  if (typeof ctAfterEdit === 'function') ctAfterEdit(r, ctBefore);
}

function goToHole(i) {
  const r = activeScoredRound();
  if (!r) return;
  const prev = r.cur;
  r.cur = Math.max(0, Math.min(r.holes - 1, i));
  savePersistedState();
  renderRoundsView();
  // v4.89.3: Beim Lochwechsel zurück nach oben – dort beginnt das neue Loch
  if (r.cur !== prev) window.scrollTo({ top: 0, behavior: 'instant' });
  // v4.111.0: Coach reagiert auf das gerade gespielte Loch (Reset nach Doppel-Bogey, Lob für eine Serie)
  if (r.cur > prev && !r.edit && typeof coachOnHoleLeft === 'function') {
    coachOnHoleLeft(r, prev);
    renderRoundsView();
  }
}

function finishScoredRound() {
  const r = activeScoredRound();
  if (!r) return;
  const played = roundPlayedHoles(r);
  if (!played) { showToast('Trag zuerst die Schläge für mindestens ein Loch ein.'); return; }
  if (played < r.holes && !window.confirm(`Erst ${played} von ${r.holes} Löchern eingetragen.\n\nRunde trotzdem beenden? Gewertet werden nur die gespielten Löcher.`)) return;
  // v4.175.0: laufende Spielformen enden mit der Runde (nach dem letzten gewerteten Loch)
  const endedGames = endRunningGames(r);
  if (endedGames) saveGames(r);
  if (r.edit) {
    delete r.edit;
    r.status = 'done';
    syncRoundCreditForDay(r.date, true);
    savePersistedState();
    updateMenuBadges();
    renderTodayShortcuts();
    setRoundsMode('detail', r.id);
    showToast('Änderungen gespeichert.');
    if (typeof cupAfterRoundChange === 'function') cupAfterRoundChange();
    return;
  }
  // v4.75.0: Grünmitte für getrackte Löcher festhalten (Strokes Gained, Streuung)
  if (typeof gpsSnapshotAllGreens === 'function') gpsSnapshotAllGreens(r);
  withXpFeedback(() => {
    r.status = 'done';
    // Platz mit seinen Pars merken
    const name = cleanCourseName(r.course);
    if (name && name !== 'Golfrunde') {
      savedCourses = [{ name, holes: r.holes, pars: r.h.map(x => x.par) }, ...savedCourses.filter(c => !(c.name.toLowerCase() === name.toLowerCase() && c.holes === r.holes))].slice(0, COURSES_MAX);
    }
    syncRoundCreditForDay(r.date, true);
    savePersistedState();
  }, () => {
    const st = computeRoundStats(r);
    const tb = teamBallSummary(r);
    return st.played ? `Runde gespeichert: ${st.strokes} Schläge (${formatToPar(st.toPar)}) ⛳` : `Runde gespeichert: Team-Score ${tb.strokes} (${formatToPar(tb.toPar)}) ⛳`;
  });
  updateMenuBadges();
  renderTodayShortcuts();
  setRoundsMode('detail', r.id);
  const fin = computeRoundStats(r);
  const tbFin = teamBallSummary(r);
  if (typeof lvAfterFinish === 'function') lvAfterFinish(r);
  celebrate('Runde abgeschlossen!', `${cleanCourseName(r.course) || 'Golfrunde'} · ${fin.played ? `${fin.strokes} Schläge (${formatToPar(fin.toPar)})` : `Team-Score ${tbFin.strokes} (${formatToPar(tbFin.toPar)})`}`, { icon: 'flag' });
  if (typeof cupAfterRoundChange === 'function') cupAfterRoundChange();
}

function discardActiveRound() {
  const r = activeScoredRound();
  if (!r) return;
  if (!window.confirm('Laufende Runde verwerfen? Alle eingetragenen Löcher gehen verloren.')) return;
  scoredRounds = scoredRounds.filter(x => x !== r);
  savePersistedState();
  if (typeof lvAfterDiscard === 'function') lvAfterDiscard(r);
  showToast('Runde verworfen.');
  updateMenuBadges();
  renderTodayShortcuts();
  setRoundsMode('list');
}

function reopenScoredRound(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  if (activeScoredRound()) { showToast('Beende zuerst die laufende Runde.'); return; }
  r.status = 'active';
  // v4.127.0: Nachbearbeiten – immer ab Loch 1, ohne GPS, Coach und Feier beim Speichern
  r.edit = true;
  r.cur = 0;
  syncRoundCreditForDay(r.date, false);
  savePersistedState();
  renderTodayShortcuts();
  setRoundsMode('play');
}

function deleteScoredRound(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  // v4.192.0: sagen, wo die Runde überall verschwindet – Cups und (mit Konto) alle Geräte
  const cups = typeof cupRoundCups === 'function' && typeof cupConfigured === 'function' && cupConfigured() ? cupRoundCups(r).filter(x => x.on).map(x => `„${x.cup.name}“`) : [];
  const cupNote = cups.length ? `\n\nSie wird auch aus ${cups.length === 1 ? `dem Cup ${cups[0]}` : `den Cups ${cups.join(', ')}`} genommen. Hat ein Mitspieler sie auch eingetragen, zählt dort seine.` : '';
  const syncNote = typeof accountSyncNote === 'function' ? accountSyncNote() : '';
  if (!window.confirm(`Runde „${r.course}“ vom ${formatRoundDate(r.date)} löschen?\n\nDas kann nicht rückgängig gemacht werden.${cupNote}${syncNote}`)) return;
  scoredRounds = scoredRounds.filter(x => x !== r);
  syncRoundCreditForDay(r.date, false);
  savePersistedState();
  showToast('Runde gelöscht.');
  if (typeof cupAfterRoundChange === 'function') cupAfterRoundChange();
  updateMenuBadges();
  renderTodayShortcuts();
  setRoundsMode('list');
}

function roundShareText(r) {
  const st = computeRoundStats(r);
  const lines = [
    `⛳ ${r.course} · ${formatRoundDate(r.date)}`,
    st.played ? `${st.strokes} Schläge (${formatToPar(st.toPar)}) über ${st.played} Loch` : '',
    (() => { const tb = teamBallSummary(r); return tb.played ? `Team-Score: ${tb.strokes} (${formatToPar(tb.toPar)}) über ${tb.played} Loch` : ''; })(),
    st.puttHoles ? `Putts: ${st.putts}` : '',
    st.fwHoles ? `Fairways: ${st.fwHit}/${st.fwHoles}` : '',
    st.girHoles ? `Grüns in Regulation: ${st.gir}/${st.girHoles}` : '',
    st.scrambleTry ? `Up & Down: ${st.udOk}/${st.scrambleTry} · Scrambling: ${st.scrambleOk}/${st.scrambleTry}` : '',
    st.sandTry ? `Sand Saves: ${st.sandOk}/${st.sandTry}` : '',
    st.birdies + st.eagles ? `Birdies oder besser: ${st.birdies + st.eagles}` : '',
    ...partnerShareLines(r),
    '— Golf Pocket Trainer'
  ];
  return lines.filter(Boolean).join('\n');
}

function partnerShareLines(r) {
  if (!r.pl || !r.pl.length) return [];
  const gameLines = roundGameResults(r, true).filter(g => !g.issue).map(g => `${g.label}${g.net ? ' · netto' : ''}${g.from > 0 || g.ended ? `, ${gameRangeLabel(g, r.holes)}` : ''}: ${g.headline}`);
  if (gameLines.length) gameLines.unshift('');
  const lb = roundLeaderboard(r);
  return [...gameLines, '', 'Wertung:', ...lb.rows.map(x => `${x.rank ?? '–'}. ${x.me ? myShareName() : x.name}: ${x.played ? `${x.strokes} (${formatToPar(x.toPar)})` : '–'}${x.stb !== null ? ` · ${x.stb} Stableford` : ''}`)];
}

async function shareScoredRound(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  const text = roundShareText(r);
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast('Ergebnis kopiert – einfach einfügen.');
  } catch (e) {
    showToast('Teilen ist auf diesem Gerät nicht möglich.');
  }
}

/* --- Darstellung --- */
/* Scorekarte (v4.195.0 aufgeräumt): je Spieler die Schläge und eine Zeile Stableford-Punkte (netto,
   ohne Vorgabe brutto). Darunter deine Putts. Fairway, GIR, Sand und Schläger ins Grün nur in der
   Rundenansicht (highlight < 0) – beim Scoren bleibt die Karte schlank. Das aktuelle Loch ist hinterlegt. */
function scorecardTableHtml(r, highlight) {
  const full = highlight < 0;
  const myCh = roundCourseHcp(r);
  const netOk = (ch) => ch !== null && Array.isArray(r.si);
  // Punkte-Zeile: netto, wenn alle eine Vorgabe haben, sonst für alle brutto – so bleibt sie vergleichbar
  const allNet = netOk(myCh) && (r.pl || []).every(p => netOk(playerCourseHcp(r, p.hi, p.tee)));
  const block = (from, to, label, withTotal) => {
    const idx = [];
    for (let i = from; i < to; i++) idx.push(i);
    const all = r.h.map((_, i) => i);
    const cur = (i) => (i === highlight ? ' class="cur"' : '');
    const cell = (i, html, extra = '') => `<td${i === highlight ? ' class="cur"' : ''}${extra}>${html}</td>`;
    const sumCells = (f, opt = {}) => {
      const tot = (list) => { const v = list.map(f).filter(x => x !== null && x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) : '·'; };
      return `<td class="sum">${opt.noSum ? '' : tot(idx)}</td>${withTotal ? `<td class="sum">${opt.noSum ? '' : tot(all)}</td>` : ''}`;
    };
    const row = (lbl, cls, cellFn, sumF, opt) => `<tr${cls ? ` class="${cls}"` : ''}><td>${lbl}</td>${idx.map(i => cellFn(i)).join('')}${sumCells(sumF || (() => null), opt)}</tr>`;
    const scoreCell = (v, i) => cell(i, v === null || v === undefined ? '·' : `<span class="sc-score ${scoreClass(v, r.h[i].par)}">${v}</span>`);
    const ptsRow = (scores, ch) => {
      const rec = allNet ? (i) => strokesReceived(ch, r.si[i]) : () => 0;
      const pts = (i) => (scores[i] === null || scores[i] === undefined ? null : holeStableford({ s: scores[i], par: r.h[i].par }, rec(i)));
      return row('Pkt.', 'sc-card-stb', i => { const v = pts(i); return cell(i, v === null ? '·' : v); }, pts);
    };
    const player = (name, title, scores, ch) => `<tr class="sc-card-player"><td${title ? ` title="${escRound(title)}"` : ''}>${name}</td>${idx.map(i => scoreCell(scores[i], i)).join('')}${sumCells(i => scores[i])}</tr>${ptsRow(scores, ch)}`;
    const players = [
      player(r.spec ? escRound(r.spec.length > 9 ? `${r.spec.slice(0, 8)}…` : r.spec) : r.pl && r.pl.length ? 'Ich' : 'Score', r.spec || '', r.h.map(x => x.s), myCh),
      ...(r.pl || []).map(p => player(escRound(p.n.length > 9 ? `${p.n.slice(0, 8)}…` : p.n), p.n, p.s, playerCourseHcp(r, p.hi, p.tee)))
    ].join('');
    const anyP = r.h.some(x => x.p !== null);
    const puttRow = anyP ? row('Putts', 'sc-card-sec', i => cell(i, r.h[i].p === null ? '·' : r.h[i].p), i => r.h[i].p) : '';
    const fwSym = { hit: '✓', left: '←', right: '→' };
    const fwRow = full && r.h.some(x => x.fw) ? row('Fairway', '', i => { const x = r.h[i]; return cell(i, x.par === 3 ? '' : x.fw ? fwSym[x.fw] : '·', `${x.fw === 'hit' ? ' style="color: var(--gpt-good); font-weight: 700;"' : ''} aria-label="${x.par === 3 ? 'Par 3' : x.fw === 'hit' ? 'Fairway getroffen' : x.fw === 'left' ? 'links verfehlt' : x.fw === 'right' ? 'rechts verfehlt' : 'kein Eintrag'}"`); }, i => (r.h[i].fw ? (r.h[i].fw === 'hit' ? 1 : 0) : null)) : '';
    const girKnown = (x) => x.s !== null && x.p !== null;
    const girRow = full && anyP ? row('GIR', '', i => { const x = r.h[i]; const hit = girKnown(x) && holeHitGir(x); return cell(i, !girKnown(x) ? '·' : hit ? '✓' : '–', `${hit ? ' style="color: var(--gpt-good); font-weight: 700;"' : ''} aria-label="${!girKnown(x) ? 'kein Eintrag' : hit ? 'Grün in Regulation' : 'Grün nicht in Regulation'}"`); }, i => (girKnown(r.h[i]) ? (holeHitGir(r.h[i]) ? 1 : 0) : null)) : '';
    const sandRow = full && r.h.some(x => typeof x.sand === 'number' && x.sand > 0) ? row('Sand', '', i => cell(i, typeof r.h[i].sand === 'number' ? r.h[i].sand : '·'), i => (typeof r.h[i].sand === 'number' ? r.h[i].sand : null)) : '';
    const clRow = full && r.h.some(x => x.cl) ? row('Grün mit', 'sc-card-club', i => cell(i, r.h[i].cl ? escRound(clubShort(r.h[i].cl)) : '·'), null, { noSum: true }) : '';
    const hcpRow = r.si ? row('Hcp', 'sc-card-hcp', i => cell(i, r.si[i]), null, { noSum: true }) : '';
    return `<div class="sc-table-wrap"><table class="sc-table sc-card">
      <tr><th>Loch</th>${idx.map(i => `<th${cur(i)}>${i + 1}</th>`).join('')}<th class="sum">${label}</th>${withTotal ? '<th class="sum">Ges.</th>' : ''}</tr>
      ${hcpRow}
      ${row('Par', 'sc-card-par', i => cell(i, r.h[i].par), i => r.h[i].par)}
      ${players}
      ${puttRow}
      ${fwRow}
      ${girRow}
      ${sandRow}
      ${clRow}
    </table></div>`;
  };
  const mine = r.pl && r.pl.length && r.h.some(x => x.p !== null) ? ` Putts${full ? ', Fairway, GIR und Sand' : ''}: deine Werte.` : '';
  const note = `<p class="sc-hint sc-card-note">Pkt. = Stableford ${allNet ? 'netto (mit Vorgabe)' : 'brutto'}${!allNet && r.pl && r.pl.length && netOk(myCh) ? ' – netto erst, wenn alle einen HCP-Index haben' : ''}.${mine}</p>`;
  if (r.holes === 9) return block(0, 9, 'Ges.', false) + note;
  return block(0, 9, 'Out', false) + block(9, 18, 'In', true) + note;
}

function renderRoundsView() {
  const root = document.getElementById('roundsRoot');
  if (!root) return;
  const active = activeScoredRound();
  const tab = ROUND_TABS.includes(currentMainTab) ? currentMainTab : 'rounds';
  let mode = roundsUi.mode;
  if (mode === 'auto') mode = active && tab === 'rounds' ? 'play' : 'list';
  if (mode === 'play' && !active) mode = 'list';
  if (mode === 'new' && (active || !roundsUi.form)) mode = active ? 'play' : 'list';
  const detail = mode === 'detail' ? scoredRounds.find(r => r.id === roundsUi.id && r.status === 'done') : null;
  if (mode === 'detail' && !detail) mode = 'list';
  if (mode === 'metric' && !ROUND_METRICS[roundsUi.id]) mode = 'list';
  if (mode === 'live' && typeof lvViewHtml !== 'function') mode = 'list';
  roundsUi.mode = mode;
  // Platz-Modus: schmale Kopfzeile, keine Reiter, große Schlagzahl (v4.93.0)
  document.body.classList.toggle('on-course', mode === 'play');
  if (mode === 'play') { root.innerHTML = renderRoundPlayHtml(active); initHoleSwipe(); }
  else if (mode === 'new') root.innerHTML = renderNewRoundHtml();
  else if (mode === 'detail') root.innerHTML = renderRoundDetailHtml(detail);
  else if (mode === 'metric') root.innerHTML = renderRoundMetricHtml(roundsUi.id);
  else if (mode === 'live') root.innerHTML = lvViewHtml(roundsUi.id);
  else if (tab === 'roundlog') root.innerHTML = renderRoundLogHtml();
  else if (tab === 'roundstats') root.innerHTML = renderRoundStatsHtml();
  else if (tab === 'standings') root.innerHTML = renderStandingsPageHtml();
  else root.innerHTML = renderRoundsStartHtml(active);
  // Titel der Unterseite (Bereich, „Runde“ oder „Verlauf“) mitziehen
  if (tab === 'roundstats' && typeof renderSubNav === 'function') renderSubNav('roundstats');
  syncGpsWatch();
}

// Schnellwahl beim Anlegen: Heimatplatz, dann zuletzt gespielte hinterlegte Plätze (höchstens 3).
// Alle Plätze stehen in der Liste des Feldes „Golfplatz“.
function quickPresets() {
  const names = [typeof userProfile !== 'undefined' ? userProfile.home : '', ...scoredRounds.map(r => r.course)];
  const out = [];
  for (const n of names) {
    const p = n && presetFor(n);
    if (p && !out.includes(p)) out.push(p);
    if (out.length === 3) break;
  }
  return out;
}

function newRoundPresetFieldsHtml() {
  const f = roundsUi.form;
  const preset = presetFor(f.course);
  if (!preset) {
    const quick = quickPresets();
    if (!quick.length) return '';
    return `<div class="sc-chips" style="justify-content: flex-start;">${quick.map(c => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="updateNewRoundForm('pickPreset', ${escRound(JSON.stringify(c.name))})"><span class="material-symbols-rounded">verified</span>${escRound(c.name)}</button>`).join('')}</div>`;
  }
  // v4.196.0: Abschlag und Herren/Damen in einer Auswahlliste, daneben der Handicap-Index
  return `<div class="${f.holes === 18 ? 'sc-row2' : ''}">
      <label class="sc-field">Abschlag
        ${teeSelectHtml(preset, f.holes, f, "updateNewRoundForm('teeChoice', this.value)")}
      </label>
      ${f.holes === 18 ? `<label class="sc-field">Handicap-Index
        <input class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 28,4" value="${escRound(f.hi)}" oninput="updateNewRoundForm('hi', this.value)" />
      </label>` : ''}
    </div>`;
}

/* Abschlag-Auswahl (v4.196.0): je Abschlag und Wertung ein Eintrag, z. B. „🟡 Gelb · Herren“.
   Bei 9 Loch gibt es keine Spielvorgabe – dann nur die Abschläge. sel = { tee, gender } wie im Formular. */
const TEE_DOTS = { weiss: '⚪', gelb: '🟡', blau: '🔵', rot: '🔴', orange: '🟠' };

function teeChoices(preset, holes) {
  const out = [];
  preset.tees.forEach(t => {
    const dot = TEE_DOTS[t.key] || '●';
    if (holes !== 18) { out.push({ v: `${t.key}|${t.m ? 'm' : 'w'}`, key: t.key, label: `${dot} ${t.label}` }); return; }
    if (t.m) out.push({ v: `${t.key}|m`, key: t.key, g: 'm', label: `${dot} ${t.label} · Herren` });
    if (t.w) out.push({ v: `${t.key}|w`, key: t.key, g: 'w', label: `${dot} ${t.label} · Damen` });
  });
  return out;
}

function teeChoiceValue(preset, holes, sel) {
  const { tee, women } = presetTeeOf(preset, sel);
  return holes === 18 ? `${tee.key}|${women ? 'w' : 'm'}` : teeChoices(preset, holes).find(c => c.key === tee.key).v;
}

function teeSelectHtml(preset, holes, sel, onchange, aria) {
  const cur = teeChoiceValue(preset, holes, sel);
  return `<select class="sc-input"${aria ? ` aria-label="${escRound(aria)}"` : ''} onchange="${onchange}">${teeChoices(preset, holes).map(c => `<option value="${c.v}"${c.v === cur ? ' selected' : ''}>${escRound(c.label)}</option>`).join('')}</select>`;
}

// Wertung eines Abschlags für die Runde: { label, cr, slope, par? } (par nur, wenn es von den Pars der Runde abweicht)
function presetTeeInfo(preset, sel, roundPar) {
  const { tee, rating, women } = presetTeeOf(preset, sel);
  const par = presetLayout(preset, 18, tee).pars.reduce((a, b) => a + b, 0);
  return { label: `${tee.label}${women ? ' (Damen)' : ''}`, cr: rating.cr, slope: rating.slope, ...(par !== roundPar ? { par } : {}) };
}

// Abschlag eines Mitspielers im Formular: eigener oder (noch nicht gewählt) derselbe wie meiner
function formPartnerTeeSel(f, p) {
  return { tee: p.tee || f.tee, gender: p.g || f.gender };
}

/* ========================================================================
   MITSPIELER (v4.76.0): bis zu 3 Mitspieler mit Schlägen pro Loch, Spielvorgabe und Stableford
   ======================================================================== */
// Namen aus früheren Runden (neueste zuerst) mit dem zuletzt eingetragenen Handicap-Index
function recentPartners() {
  const seen = new Map();
  scoredRounds.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).forEach(r => {
    (r.pl || []).forEach(p => { const k = p.n.toLowerCase(); if (!seen.has(k)) seen.set(k, { n: p.n, hi: p.hi }); });
  });
  return [...seen.values()].slice(0, 8);
}

function addFormPartner(name, hi) {
  const f = roundsUi.form;
  if (!f || f.pl.length >= PARTNERS_MAX) return;
  f.pl.push({ n: name || '', hi: typeof hi === 'number' ? formatHcp(hi) : '', fix: !!name });
  f.t = null;
  renderRoundsView();
  if (!name) {
    const inputs = document.querySelectorAll('.sc-pl-name');
    if (inputs.length) inputs[inputs.length - 1].focus();
  }
}

function addRecentPartner(i) {
  const p = recentPartners()[i];
  if (p) addFormPartner(p.n, p.hi);
}

// Golffreund in die Runde nehmen oder wieder herausnehmen
function toggleFormFriend(id) {
  const f = roundsUi.form;
  const fr = golfFriends.find(x => x.id === id);
  if (!f || !fr) return;
  const i = f.pl.findIndex(p => p.n.trim().toLowerCase() === fr.n.toLowerCase());
  if (i >= 0) { f.pl.splice(i, 1); f.t = null; renderRoundsView(); return; }
  if (f.pl.length >= PARTNERS_MAX) { showToast(`Höchstens ${PARTNERS_MAX} Mitspieler.`); return; }
  addFormPartner(fr.n, fr.hi);
}

// Neue Namen beim Rundenstart als Golffreund merken
function rememberPartnersAsFriends(pl) {
  const added = [];
  pl.forEach(p => {
    if (golfFriends.length >= FRIENDS_MAX || friendByName(p.n)) return;
    golfFriends.push(newFriend(p.n, p.hi));
    added.push(p.n);
  });
  return added;
}

function updateFormPartner(i, field, value) {
  const f = roundsUi.form;
  if (f && f.pl[i] && field === 'teeChoice') {
    const [tee, g] = String(value).split('|');
    f.pl[i].tee = tee;
    f.pl[i].g = g === 'w' ? 'w' : 'm';
    renderRoundsView();
    return;
  }
  if (f && f.pl[i]) f.pl[i][field] = value;
  if (field === 'hi') {
    const el = document.getElementById(`scPlCh${i}`);
    if (el) el.textContent = formPartnerChText(f, f.pl[i]);
  }
  // v4.161.0: Spielformen passen sich beim Tippen an – nur dieser Abschnitt, damit das Eingabefeld den Fokus behält
  if (field === 'n') {
    const box = document.getElementById('newRoundGame');
    if (box) box.innerHTML = newRoundGameHtml();
  }
}

function removeFormPartner(i) {
  const f = roundsUi.form;
  if (!f) return;
  f.pl.splice(i, 1);
  f.t = null;
  renderRoundsView();
}

function partnerHcpPlaceholder() {
  return roundsUi.form && roundsUi.form.holes === 18 ? 'HCP-Index' : 'HCP (optional)';
}

// Spielvorgabe eines Mitspielers im Formular (nach seinem Abschlag), z. B. „Vorgabe 21“
function formPartnerChText(f, p) {
  const preset = presetFor(f.course);
  const hi = parseHcpInput(p.hi);
  if (!preset || f.holes !== 18 || typeof hi !== 'number') return '';
  const lay = presetLayout(preset, 18, presetTeeOf(preset, f).tee);
  const info = presetTeeInfo(preset, formPartnerTeeSel(f, p), lay.pars.reduce((a, b) => a + b, 0));
  const ch = playerCourseHcp({ holes: 18, tee: info, h: lay.pars.map(par => ({ par })) }, hi);
  return ch === null ? '' : `Vorgabe ${ch < 0 ? `+${-ch}` : ch}`;
}

/* Mitspieler im Startformular (v4.232.0 aufgeräumt): gewählte Golffreunde und frühere Mitspieler stehen als
   kompakte Zeile (Bild, Name, HCP, Abschlag, Vorgabe) – kein zweites Mal als Chip und keine Eingabefelder.
   Antippen des Namens öffnet die Felder; „Jemand anderes“ startet direkt mit Feldern. */
function newRoundPartnerRowHtml(f, p, i, preset) {
  const label = escRound(p.n.trim() || `Mitspieler ${i + 1}`);
  const tee = preset ? teeSelectHtml(preset, f.holes, formPartnerTeeSel(f, p), `updateFormPartner(${i}, 'teeChoice', this.value)`, `Abschlag ${p.n.trim() || `Mitspieler ${i + 1}`}`) : '';
  const ch = f.holes === 18 ? `<span class="sc-pl-ch" id="scPlCh${i}">${formPartnerChText(f, p)}</span>` : '';
  const del = `<button type="button" class="sc-pl-del" aria-label="${label} entfernen" onclick="removeFormPartner(${i})"><span class="material-symbols-rounded">close</span></button>`;
  const hi = parseHcpInput(p.hi);
  if (p.fix && p.n.trim() && (typeof hi === 'number' || f.holes !== 18)) {
    return `<div class="nr-pl">
      ${partnerAvatarHtml(p.n)}
      <button type="button" class="nr-pl-who" aria-label="${label}: Name und HCP ändern" onclick="editFormPartner(${i})"><b>${label}</b><span>${typeof hi === 'number' ? `HCP ${formatHcp(hi)}` : 'ohne HCP'}</span></button>
      ${del}
      ${tee ? `<div class="nr-pl-tee">${tee}${ch}</div>` : ''}
    </div>`;
  }
  return `<div class="sc-pl-form">
      <div class="sc-pl-row">
        <input class="sc-input sc-pl-name" type="text" maxlength="24" autocomplete="off" placeholder="Name" aria-label="Name Mitspieler ${i + 1}" value="${escRound(p.n)}" oninput="updateFormPartner(${i}, 'n', this.value)" />
        <input class="sc-input sc-pl-hi" type="text" inputmode="decimal" placeholder="${partnerHcpPlaceholder()}" aria-label="Handicap-Index Mitspieler ${i + 1}" value="${escRound(p.hi)}" oninput="updateFormPartner(${i}, 'hi', this.value)" />
        ${del}
      </div>
      ${tee ? `<div class="sc-pl-tee">${tee}${ch}</div>` : ''}
    </div>`;
}

function editFormPartner(i) {
  const f = roundsUi.form;
  if (!f || !f.pl[i]) return;
  f.pl[i].fix = false;
  renderRoundsView();
  const inputs = document.querySelectorAll('.sc-pl-name');
  const inp = [...inputs].find(x => x.getAttribute('aria-label') === `Name Mitspieler ${i + 1}`);
  if (inp) inp.focus();
}

function newRoundPartnersHtml() {
  const f = roundsUi.form;
  const preset = presetFor(f.course);
  const taken = new Set(f.pl.map(p => p.n.trim().toLowerCase()));
  const friends = sortedFriends();
  const room = f.pl.length < PARTNERS_MAX;
  const freeFriends = friends.filter(fr => !taken.has(fr.n.toLowerCase()));
  const recent = recentPartners().map((p, i) => ({ ...p, i })).filter(p => !taken.has(p.n.toLowerCase()) && !friendByName(p.n));
  const chip = (inner, onclick) => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="${onclick}">${inner}</button>`;
  const picks = room ? [
    ...freeFriends.map(fr => chip(`${friendAvatarHtml(fr, 'xs')}${escRound(fr.n)}${typeof fr.hi === 'number' ? ` · ${formatHcp(fr.hi)}` : ''}`, `toggleFormFriend('${fr.id}')`)),
    ...recent.slice(0, Math.max(0, 5 - freeFriends.length)).map(p => chip(`${escRound(p.n)}${typeof p.hi === 'number' ? ` · ${formatHcp(p.hi)}` : ''}`, `addRecentPartner(${p.i})`)),
    chip(`<span class="material-symbols-rounded">person_add</span>${freeFriends.length || recent.length ? 'Jemand anderes' : 'Mitspieler'}`, "addFormPartner('', null)")
  ].join('') : '';
  return `<div class="sc-field"><span class="nr-head"><span>Mitspieler</span><span class="nr-opt">${f.pl.length ? `${f.pl.length} von ${PARTNERS_MAX}` : `optional · bis zu ${PARTNERS_MAX}`}</span></span>
      ${f.pl.map((p, i) => newRoundPartnerRowHtml(f, p, i, preset)).join('')}
      ${picks ? `<div class="sc-chips" role="group" aria-label="Mitspieler dazunehmen" style="justify-content: flex-start; flex-wrap: wrap;">${picks}</div>` : ''}
      ${f.pl.length && f.holes !== 18 ? '<p class="sc-hint" style="margin: 0;">Bei 9 Loch zählt brutto.</p>' : ''}
      ${typeof lvFormHtml === 'function' ? lvFormHtml(f) : ''}
    </div>`;
}

function editPartner(i, mode, value) {
  const r = activeScoredRound();
  if (!r || !r.pl || !r.pl[i]) return;
  const x = r.h[r.cur];
  const p = r.pl[i];
  const cur = p.s[r.cur];
  if (mode === 'set') p.s[r.cur] = cur === value ? null : value;
  else if (mode === 'step') p.s[r.cur] = cur === null ? (value > 0 ? x.par : x.par - 1) : Math.max(1, Math.min(20, cur + value));
  savePersistedState();
  renderRoundsView();
}

function openAddPartner() {
  roundsUi.plAdd = true;
  renderRoundsView();
  const inp = document.getElementById('plAddName');
  if (inp) inp.focus();
}

function addPartnerToRound() {
  const r = activeScoredRound();
  if (!r) return;
  const name = (document.getElementById('plAddName') || {}).value || '';
  const hiRaw = (document.getElementById('plAddHi') || {}).value || '';
  const hi = parseHcpInput(hiRaw);
  if (!name.trim()) { showToast('Bitte einen Namen eingeben.'); return; }
  if (hiRaw.trim() && hi === null) { showToast('Handicap zwischen +10 und 54 eingeben – oder leer lassen.', 2800); return; }
  if ((r.pl || []).some(p => p.n.toLowerCase() === name.trim().toLowerCase())) { showToast('Dieser Name ist schon auf der Scorekarte.'); return; }
  r.pl = sanitizePartners([...(r.pl || []), { n: name, hi, s: [] }], r.holes);
  roundGameList(r).forEach(g => g.t.push(1));
  rememberPartnersAsFriends(r.pl.slice(-1));
  roundsUi.plAdd = false;
  savePersistedState();
  renderRoundsView();
}

function addFriendToRound(id) {
  const r = activeScoredRound();
  const fr = golfFriends.find(x => x.id === id);
  if (!r || !fr) return;
  r.pl = sanitizePartners([...(r.pl || []), { n: fr.n, hi: fr.hi, s: [] }], r.holes);
  roundGameList(r).forEach(g => g.t.push(1));
  roundsUi.plAdd = false;
  savePersistedState();
  renderRoundsView();
}

function removePartnerFromRound(i) {
  const r = activeScoredRound();
  if (!r || !r.pl || !r.pl[i]) return;
  if (!window.confirm(`${r.pl[i].n} von der Scorekarte entfernen? Die eingetragenen Schläge gehen verloren.`)) return;
  r.pl.splice(i, 1);
  roundGameList(r).forEach(g => g.t.splice(i + 1, 1));
  savePersistedState();
  renderRoundsView();
}

function partnersPlayHtml(r) {
  const x = r.h[r.cur];
  const pl = r.pl || [];
  const rows = pl.map((p, i) => {
    const s = p.s[r.cur];
    const ch = playerCourseHcp(r, p.hi, p.tee);
    const rec = ch !== null && r.si ? strokesReceived(ch, r.si[r.cur]) : null;
    const pts = rec !== null && s !== null ? holeStableford({ s, par: x.par }, rec) : null;
    const info = [
      rec ? (rec > 0 ? `+${rec} Vorgabe` : `${-rec} zurück`) : '',
      s !== null ? scoreName(s, x.par) : '',
      pts !== null ? `${pts} Pkt` : ''
    ].filter(Boolean).join(' · ');
    return `<div class="sc-pl-play">
      ${partnerAvatarHtml(p.n)}<div class="sc-pl-who"><b>${escRound(p.n)}</b><span>${info || (s === null ? 'noch offen' : '')}</span></div>
      <div class="sc-pl-ctrl">
        <button type="button" class="sc-step-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(p.n)}: ein Schlag weniger" onclick="editPartner(${i}, 'step', -1)"><span class="material-symbols-rounded">remove</span></button>
        <div class="sc-step-val" style="font-size: 1.45rem; min-width: 2.2rem;" aria-label="Schläge ${escRound(p.n)}">${s === null ? '–' : `<span class="sc-score ${scoreClass(s, x.par)}">${s}</span>`}</div>
        <button type="button" class="sc-step-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(p.n)}: ein Schlag mehr" onclick="editPartner(${i}, 'step', 1)"><span class="material-symbols-rounded">add</span></button>
        <button type="button" class="sc-chip ${s === x.par ? 'on' : ''}" style="flex: 0 0 auto; min-height: 2.4rem; padding: 0 0.6rem;" onclick="editPartner(${i}, 'set', ${x.par})">Par</button>
      </div>
    </div>`;
  }).join('');
  const inRound = new Set(pl.map(p => p.n.toLowerCase()));
  const freeFriends = sortedFriends().filter(f => !inRound.has(f.n.toLowerCase()));
  const add = roundsUi.plAdd
    ? `${freeFriends.length ? `<div class="sc-chips" style="justify-content: flex-start; flex-wrap: wrap; margin-top: 0.4rem;">${freeFriends.map(f => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="addFriendToRound('${f.id}')">${friendAvatarHtml(f, 'xs')}${escRound(f.n)}${typeof f.hi === 'number' ? ` · ${formatHcp(f.hi)}` : ''}</button>`).join('')}</div>` : ''}<div class="sc-pl-row" onkeydown="if(event.key==='Enter'){event.preventDefault();addPartnerToRound();}">
        <input id="plAddName" class="sc-input sc-pl-name" type="text" maxlength="24" autocomplete="off" placeholder="Name" aria-label="Name" />
        <input id="plAddHi" class="sc-input sc-pl-hi" type="text" inputmode="decimal" placeholder="HCP-Index" aria-label="Handicap-Index" />
        <button type="button" class="sc-pl-del" aria-label="Hinzufügen" onclick="addPartnerToRound()"><span class="material-symbols-rounded">check</span></button>
      </div>`
    : pl.length < PARTNERS_MAX && roundGameList(r).every(g => g.k === 'skins') ? `<button type="button" class="md-text-btn" style="align-self: flex-start;" onclick="openAddPartner()"><span class="material-symbols-rounded" style="font-size: 18px;">person_add</span><span>Mitspieler hinzufügen</span></button>` : '';
  return `<div class="sc-line">
      <div class="sc-line-label"><span>Mitspieler</span>${pl.length ? '<span style="text-transform: none; letter-spacing: 0;">Schläge auf diesem Loch</span>' : ''}</div>
      ${rows}
      ${add}
    </div>`;
}

// Wertung aller Spieler (in der Loch-Eingabe und im Rundendetail)
function leaderboardHtml(r, removable) {
  if (!r.pl || !r.pl.length) return '';
  const lb = roundLeaderboard(r);
  const anyStb = lb.rows.some(x => x.stb !== null);
  return `<div class="sc-table-wrap"><table class="sc-table sc-lb">
    <tr><th>#</th><th style="text-align: left;">Spieler</th><th>Loch</th><th>Brutto</th>${anyStb ? '<th>Vorg.</th><th>Stbl.</th>' : ''}${removable ? '<th></th>' : ''}</tr>
    ${lb.rows.map(x => `<tr${x.me ? ' class="me"' : ''}>
      <td>${x.rank ?? '–'}</td>
      <td style="text-align: left; overflow-wrap: anywhere;">${x.me ? (r.spec ? `<b>${escRound(r.spec)}</b>` : '<b>Ich</b>') : escRound(x.name)}</td>
      <td>${x.played}</td>
      <td>${x.played ? `${x.strokes} <span style="color: var(--md-sys-color-on-surface-variant);">(${formatToPar(x.toPar)})</span>` : '–'}</td>
      ${anyStb ? `<td>${x.ch === null ? '–' : x.ch < 0 ? `+${-x.ch}` : x.ch}</td><td><b>${x.stb ?? '–'}</b></td>` : ''}
      ${removable ? `<td>${x.me ? '' : `<button type="button" class="sc-pl-del sm" aria-label="${escRound(x.name)} entfernen" onclick="removePartnerFromRound(${x.idx})"><span class="material-symbols-rounded">close</span></button>`}</td>` : ''}
    </tr>`).join('')}
  </table></div>
  <p class="sc-hint" style="margin: 0.35rem 0 0;">${lb.byStb ? 'Nach Stableford (netto).' : anyStb ? 'Nach Brutto – ohne HCP-Index kein Stableford.' : 'Nach Brutto zu Par.'}</p>`;
}

/* --- Spielformen (v4.84.0): Matchplay, Vierball, Bestball-Aggregat, Vierer, Greensome, Scramble, Skins --- */
function formTeams(f) {
  const n = 1 + (f.pl || []).filter(p => p.n.trim()).length;
  return defaultGameTeams(n).map((d, i) => (i > 0 && f.t && (f.t[i] === 0 || f.t[i] === 1) ? f.t[i] : d));
}

function setFormGame(k) {
  const f = roundsUi.form;
  if (!f) return;
  const t = keptTeams(k, formTeams(f));
  f.k = k;
  f.t = t;
  renderRoundsView();
}

function toggleFormTeam(i) {
  const f = roundsUi.form;
  if (!f || i < 1) return;
  const t = formTeams(f);
  t[i] = t[i] ? 0 : 1;
  f.t = t;
  renderRoundsView();
}

function setFormCup(counts) {
  const f = roundsUi.form;
  if (!f) return;
  f.nc = !counts;
  renderRoundsView();
}

function setFormGross(v) {
  const f = roundsUi.form;
  if (!f) return;
  f.gross = !!v;
  renderRoundsView();
}

// Auswahl von Spielform, Teams und Netto/Brutto – für das Formular und für eine laufende oder fertige Runde.
// act liefert die onclick-Aufrufe: act.game(k), act.team(i), act.gross(v)
function gameEditorHtml({ k, t, gross, nc, names, canNet, act, noStroke }) {
  const n = names.length;
  const issue = gameSetupIssue(k, t, n);
  const info = gameModeInfo(k);
  const teams = GAME_TEAM_MODES.includes(k) && n >= 3
    ? `<div class="sc-game-teams">${[0, 1].map(team => `<div class="sc-game-team t${team}"><b>${GAME_TEAM_NAMES[team]}</b><span>${names.filter((_, i) => t[i] === team).map(escRound).join(' & ') || '–'}</span></div>`).join('')}</div>
      <div class="sc-chips" role="group" aria-label="Teams einteilen" style="justify-content: flex-start; flex-wrap: wrap;">
        ${names.slice(1).map((nm, j) => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="${act.team(j + 1)}"><span class="material-symbols-rounded">swap_horiz</span>${escRound(nm)} → ${t[j + 1] ? 'Team A' : 'Team B'}</button>`).join('')}
      </div>`
    : '';
  // v4.161.0: nur die passenden Spielformen, der Rest hinter „Weitere Spielformen“
  const vis = visibleGameModes(n, k, gameModesShowAll, noStroke);
  return `<div class="sc-field">Spielform
      <div class="sc-chips sc-game-chips" role="group" aria-label="Spielform wählen">
        ${vis.keys.map(gameModeInfo).map(m => `<button type="button" class="sc-chip ${k === m.k ? 'on' : ''} ${gameSetupIssue(m.k, defaultGameTeams(n), n) ? 'dim' : ''}" aria-pressed="${k === m.k}" onclick="${act.game(m.k)}"><span class="material-symbols-rounded">${m.icon}</span>${m.k === 'stroke' ? 'Nur Einzel' : m.short}</button>`).join('')}
        ${vis.more ? `<button type="button" class="sc-chip sc-game-more" onclick="showAllGameModes()"><span class="material-symbols-rounded">expand_more</span>Weitere Spielformen (${vis.more})</button>` : ''}
      </div>
      ${k !== 'stroke' ? `<p class="sc-hint" style="margin: 0;">${info.desc}</p>` : ''}
      ${issue ? `<p class="sc-hint sc-game-issue" style="margin: 0;"><span class="material-symbols-rounded" style="font-size: 16px; vertical-align: -3px;">info</span> ${issue}</p>` : ''}
      ${teams}
      ${k !== 'stroke' ? `<div class="nr-opts">
        <div class="nr-seg" role="group" aria-label="Mit oder ohne Vorgabe">
          <button type="button" class="${!gross ? 'on' : ''}" aria-pressed="${!gross}" onclick="${act.gross(false)}">Netto</button>
          <button type="button" class="${gross ? 'on' : ''}" aria-pressed="${!!gross}" onclick="${act.gross(true)}">Brutto</button>
        </div>
        ${act.cup ? `<button type="button" class="sc-chip nr-cup ${!nc ? 'on' : ''}" aria-pressed="${!nc}" title="${nc ? 'Zählt weder in deinen Cups noch in der Jahreswertung.' : 'Zählt in deinen Cups und in der Jahreswertung.'}" onclick="${act.cup(!!nc)}"><span class="material-symbols-rounded">${nc ? 'emoji_events' : 'check'}</span>Zählt im Cup</button>` : ''}
      </div>
      ${!gross && !canNet ? '<p class="sc-hint" style="margin: 0;">Netto nur auf hinterlegtem Platz mit 18 Loch.</p>' : ''}` : ''}
    </div>`;
}

// Ausgeklappt bleibt die Auswahl, bis ein neues Formular oder ein neues Spiel geöffnet wird
let gameModesShowAll = false;

function showAllGameModes() {
  gameModesShowAll = true;
  renderRoundsView();
}

function newRoundGameHtml() {
  const f = roundsUi.form;
  // v4.161.0: ohne Mitspieler gibt es nur das Einzel – dann keine Spielform-Auswahl
  if (!f.pl.some(p => p.n.trim()) && (f.k || 'stroke') === 'stroke') return '';
  return `${gameEditorHtml({
    k: f.k || 'stroke',
    t: formTeams(f),
    gross: !!f.gross,
    nc: !!f.nc,
    names: ['Ich', ...f.pl.filter(p => p.n.trim()).map(p => p.n.trim())],
    canNet: f.holes === 18 && !!presetFor(f.course),
    act: { game: (k) => `setFormGame('${k}')`, team: (i) => `toggleFormTeam(${i})`, gross: (v) => `setFormGross(${v})`, cup: (v) => `setFormCup(${v})` }
  })}`;
}

/* Spielformen als zusätzliche Spiele (v4.87.0): Das Einzel-Scoring läuft immer. Dazu kommen beliebig
   viele Spiele nacheinander – jedes mit Startloch, beendbar (z. B. bei zu großem Rückstand),
   danach lässt sich auf derselben Runde ein weiteres Spiel starten. */
function gameNames(r, forShare) {
  // v4.243.0: r.spec = Name des Spielers, wenn ich nur zuschaue (Live-Runde eines Golffreundes, js/live-round.js)
  return [r.spec || (forShare ? myShareName() : 'Ich'), ...(r.pl || []).map(p => p.n)];
}

function roundGameList(r) {
  return r && Array.isArray(r.games) ? r.games : [];
}

// Ergebnisse aller Spiele der Runde (in Startreihenfolge)
function roundGameResults(r, forShare) {
  const names = gameNames(r, forShare);
  return roundGameList(r).map(g => gameResult(r, names, g)).filter(Boolean);
}

// Das laufende Spiel: nicht beendet und noch nicht entschieden (oder mit Problem, das gelöst werden muss)
function currentGame(r) {
  const res = roundGameResults(r);
  for (let i = res.length - 1; i >= 0; i--) if (res[i].issue || isGameRunning(res[i])) return res[i];
  return null;
}

function gameRangeLabel(g, holes) {
  const end = g.ended ? g.last : holes - 1;
  return g.from === 0 && end === holes - 1 ? `${holes} Loch` : `Loch ${g.from + 1}–${end + 1}`;
}

function findGame(rid, gid) {
  const r = scoredRounds.find(x => x.id === rid);
  const g = r ? roundGameList(r).find(x => x.id === gid) : null;
  return { r, g };
}

function saveGames(r) {
  r.games = sanitizeRoundGames({ games: roundGameList(r) }, 1 + (r.pl || []).length, r.holes);
  if (!r.games.length) delete r.games;
  savePersistedState();
  renderRoundsView();
}

// Beim Wechsel zwischen Team-Formen bleibt die Teamaufteilung, solange sie für die neue Form passt
function keptTeams(k, t) {
  return GAME_TEAM_MODES.includes(k) && !gameSetupIssue(k, t, t.length) ? t.slice() : defaultGameTeams(t.length);
}

/* --- Neues Spiel starten --- */
function openNewGame(rid) {
  const r = scoredRounds.find(x => x.id === rid);
  if (!r) return;
  const n = 1 + (r.pl || []).length;
  const last = roundGameList(r).slice(-1)[0];
  const k = last && !gameSetupIssue(last.k, last.t, n) ? last.k : suggestedGameMode(n);
  gameModesShowAll = false;
  roundsUi.gameNew = { rid, k, t: last ? keptTeams(k, last.t) : defaultGameTeams(n), gross: last ? last.gross : false, nc: last ? !!last.nc : false, from: r.status === 'active' ? r.cur : 0 };
  roundsUi.gameEdit = null;
  renderRoundsView();
  const el = document.getElementById('roundGameEdit');
  if (el) el.scrollIntoView({ block: 'start' });
}

function changeNewGame(change) {
  const ng = roundsUi.gameNew;
  if (!ng) return;
  Object.assign(ng, change(ng));
  renderRoundsView();
}

function startNewGame() {
  const ng = roundsUi.gameNew;
  const r = ng ? scoredRounds.find(x => x.id === ng.rid) : null;
  if (!r) return;
  const n = 1 + (r.pl || []).length;
  const issue = gameSetupIssue(ng.k, ng.t, n);
  if (issue) { showToast(issue, 3200); return; }
  if (!confirmGameHoles(r, ng.k, ng.from, null, null)) return;
  const g = { id: `g${Date.now().toString(36)}`, k: ng.k, t: ng.t.slice(), gross: !!ng.gross, nc: !!ng.nc, from: ng.from, end: null };
  if (isTeamBallMode(ng.k)) g.ts = [[], []];
  r.games = [...roundGameList(r), g];
  roundsUi.gameNew = null;
  saveGames(r);
  showToast(`${gameModeInfo(ng.k).label} ab Loch ${ng.from + 1} gestartet.`, 2400);
}

/* --- Laufendes oder fertiges Spiel ändern, beenden, fortsetzen, löschen --- */
function openGameEdit(rid, gid) {
  roundsUi.gameEdit = { rid, gid };
  roundsUi.gameNew = null;
  renderRoundsView();
  const el = document.getElementById('roundGameEdit');
  if (el) el.scrollIntoView({ block: 'start' });
}

function closeGameEdit() {
  roundsUi.gameEdit = null;
  roundsUi.gameNew = null;
  renderRoundsView();
}

function changeGame(rid, gid, change) {
  const { r, g } = findGame(rid, gid);
  if (!r || !g) return;
  const next = change(g);
  // Wechsel zwischen Team-Ball (nur Team-Score) und Einzel-Spielform: die Scores passen nicht mehr
  if (next.k && next.k !== g.k && isTeamBallMode(next.k) !== isTeamBallMode(g.k)) {
    if (!confirmGameHoles(r, next.k, g.from || 0, Number.isInteger(g.end) ? g.end : null, g)) return;
  }
  Object.assign(g, next);
  if (!isTeamBallMode(g.k)) delete g.ts;
  else if (!Array.isArray(g.ts)) g.ts = [[], []];
  saveGames(r);
}

/* Passen die eingetragenen Scores zur Spielform auf diesen Löchern? (v4.193.0)
   Team-Ball (Vierer, Greensome, Scramble) hat nur den Team-Score: Einzel-Scores dort würden unsichtbar
   weiter in Statistik, Einzelwertung und Cup zählen – sie werden nach Rückfrage entfernt. Eine Einzel-
   Spielform auf Löchern mit Team-Scores eines anderen Spiels geht nicht; beim Umstellen eines Team-Ball-
   Spiels auf eine Einzel-Form gehen seine Team-Scores nach Rückfrage verloren. Liefert true = weiter. */
function confirmGameHoles(r, k, from, end, game) {
  const label = gameModeInfo(k).label;
  if (isTeamBallMode(k)) {
    const singles = singleScoreHoles(r, from, end);
    if (singles.length && !window.confirm(`Auf ${holeListText(singles)} stehen schon Einzel-Scores.\n\nBei ${label} gibt es dort nur den Team-Score – die Einzel-Scores dieser Löcher werden gelöscht.`)) return false;
    singles.forEach(i => {
      r.h[i].s = null;
      r.h[i].p = null;
      (r.pl || []).forEach(p => { if (Array.isArray(p.s)) p.s[i] = null; });
    });
    return true;
  }
  const teams = teamScoreHoles(r, from, end, game ? game.id : null);
  if (teams.length) {
    showToast(`Auf ${holeListText(teams)} stehen Team-Scores eines anderen Spiels – starte ${label} erst danach.`, 3600);
    return false;
  }
  const own = game && Array.isArray(game.ts) ? game.ts.flatMap((row, j) => (Array.isArray(row) ? row.map((v, i) => (v !== null && v !== undefined ? i : -1)) : [])).filter(i => i >= 0) : [];
  if (own.length && !window.confirm(`${gameModeInfo(game.k).label} hat Team-Scores auf ${holeListText([...new Set(own)].sort((a, b) => a - b))}.\n\nBei ${label} zählen Einzel-Scores – die Team-Scores gehen verloren, Einzel-Scores gibt es auf diesen Löchern nicht.`)) return false;
  return true;
}

function endGame(rid, gid) {
  const { r, g } = findGame(rid, gid);
  if (!r || !g) return;
  const res = gameResult(r, gameNames(r), g);
  const played = res && res.holes ? res.holes.map((h, i) => (h ? i : -1)).filter(i => i >= 0) : [];
  if (!played.length) {
    if (!window.confirm(`${gameModeInfo(g.k).label}: noch kein Loch gewertet. Spiel entfernen?`)) return;
    r.games = roundGameList(r).filter(x => x.id !== gid);
    saveGames(r);
    return;
  }
  const last = Math.max(...played);
  const preview = gameResult(r, gameNames(r), { ...g, end: last });
  if (!window.confirm(`${gameModeInfo(g.k).label} nach Loch ${last + 1} beenden?\n\nEs zählt der Stand: ${preview.headline}\n\nDas Einzel-Scoring läuft weiter, du kannst danach ein neues Spiel starten.`)) return;
  g.end = last;
  saveGames(r);
  showToast('Spielform beendet – du kannst eine weitere starten.', 2600);
}

function resumeGame(rid, gid) {
  const { r } = findGame(rid, gid);
  if (!r || !canResumeGame(r, gid)) { showToast('Fortsetzen geht nur beim zuletzt gestarteten Spiel.', 2800); return; }
  changeGame(rid, gid, () => ({ end: null }));
}

function deleteGame(rid, gid) {
  const { r, g } = findGame(rid, gid);
  if (!r || !g) return;
  const teamHoles = Array.isArray(g.ts) ? [...new Set(g.ts.flatMap(row => (Array.isArray(row) ? row.map((v, i) => (v !== null && v !== undefined ? i : -1)) : [])).filter(i => i >= 0))].sort((a, b) => a - b) : [];
  const keep = teamHoles.length
    ? `Die Team-Scores auf ${holeListText(teamHoles)} gehen verloren – Einzel-Scores gibt es auf diesen Löchern nicht.`
    : 'Das Einzel-Scoring bleibt erhalten.';
  if (!window.confirm(`${gameModeInfo(g.k).label} aus der Runde löschen? ${keep}`)) return;
  r.games = roundGameList(r).filter(x => x.id !== gid);
  if (roundsUi.gameEdit && roundsUi.gameEdit.gid === gid) roundsUi.gameEdit = null;
  saveGames(r);
}

// Team-Score eines Team-Ball-Spiels auf dem aktuellen Loch
function editTeamScore(gid, side, mode, value) {
  const r = activeScoredRound();
  const g = r ? roundGameList(r).find(x => x.id === gid) : null;
  if (!g || !Array.isArray(g.ts)) return;
  const row = g.ts[side] || (g.ts[side] = []);
  const par = r.h[r.cur].par;
  const cur = row[r.cur] ?? null;
  if (mode === 'set') row[r.cur] = cur === value ? null : value;
  else row[r.cur] = cur === null ? (value > 0 ? par : par - 1) : Math.max(1, Math.min(20, cur + value));
  saveGames(r);
}

function roundGameEditorHtml(r) {
  const n = 1 + (r.pl || []).length;
  const names = ['Ich', ...(r.pl || []).map(p => p.n)];
  const canNet = r.holes === 18 && !!r.tee && Array.isArray(r.si);
  const ng = roundsUi.gameNew && roundsUi.gameNew.rid === r.id ? roundsUi.gameNew : null;
  if (ng) {
    const stepFrom = (d) => `changeNewGame(ng => ({ from: Math.max(0, Math.min(${r.holes - 1}, ng.from + (${d}))) }))`;
    return `<div class="md-home-section" id="roundGameEdit">${roundGameList(r).length ? 'Weiteres Spiel starten' : 'Spielform starten'}</div>
    <article class="md-home-card">
      ${gameEditorHtml({
        k: ng.k, t: ng.t, gross: ng.gross, nc: ng.nc, names, canNet, noStroke: true,
        act: {
          game: (m) => `changeNewGame(ng => ({ k: '${m}', t: keptTeams('${m}', ng.t) }))`,
          team: (i) => `changeNewGame(ng => { const t = ng.t.slice(); t[${i}] = t[${i}] ? 0 : 1; return { t }; })`,
          gross: (v) => `changeNewGame(() => ({ gross: ${v} }))`,
          cup: (v) => `changeNewGame(() => ({ nc: ${!v} }))`
        }
      })}
      <div class="sc-field">Ab Loch
        <div class="sc-stepper" style="justify-content: flex-start;">
          <button type="button" class="sc-step-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="Ein Loch früher" onclick="${stepFrom(-1)}"><span class="material-symbols-rounded">remove</span></button>
          <div class="sc-step-val" style="font-size: 1.45rem; min-width: 2.6rem;">${ng.from + 1}</div>
          <button type="button" class="sc-step-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="Ein Loch später" onclick="${stepFrom(1)}"><span class="material-symbols-rounded">add</span></button>
          <span class="sc-hint" style="margin: 0 0 0 0.4rem;">bis Loch ${r.holes} · ${r.holes - ng.from} ${r.holes - ng.from === 1 ? 'Loch' : 'Löcher'}</span>
        </div>
      </div>
      <p class="sc-hint" style="margin: 0;">${isTeamBallMode(ng.k) ? 'Auf diesen Löchern gibt es nur den Team-Score.' : 'Das Einzel-Scoring läuft weiter.'}</p>
      <div class="md-home-btns">
        <button type="button" class="md-text-btn" onclick="closeGameEdit()">Abbrechen</button>
        <button type="button" class="md-filled-btn" onclick="startNewGame()"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Spiel starten</span></button>
      </div>
    </article>`;
  }
  const ed = roundsUi.gameEdit && roundsUi.gameEdit.rid === r.id ? roundGameList(r).find(x => x.id === roundsUi.gameEdit.gid) : null;
  if (!ed) return '';
  const rid = r.id, gid = ed.id;
  return `<div class="md-home-section" id="roundGameEdit">Spiel ändern · ab Loch ${ed.from + 1}</div>
  <article class="md-home-card">
    ${gameEditorHtml({
      k: ed.k, t: ed.t, gross: ed.gross, nc: ed.nc, names, canNet, noStroke: true,
      act: {
        cup: (v) => `changeGame('${rid}', '${gid}', () => ({ nc: ${!v} }))`,
        game: (m) => `changeGame('${rid}', '${gid}', g => ({ k: '${m}', t: g.k === '${m}' ? g.t : keptTeams('${m}', g.t) }))`,
        team: (i) => `changeGame('${rid}', '${gid}', g => { const t = g.t.slice(); t[${i}] = t[${i}] ? 0 : 1; return { t }; })`,
        gross: (v) => `changeGame('${rid}', '${gid}', () => ({ gross: ${v} }))`
      }
    })}
    <p class="sc-hint" style="margin: 0;">Eingetragene Schläge bleiben, der Spielstand rechnet sich neu.</p>
    <div class="md-home-btns"><button type="button" class="md-filled-btn" onclick="closeGameEdit()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Fertig</span></button></div>
  </article>`;
}

// Spielstand-Zeile im Kopf der Loch-Eingabe: das laufende Spiel (sonst das zuletzt gespielte)
function gameLineHtml(r) {
  const all = roundGameResults(r).filter(g => !g.issue && r.cur >= g.from);
  const g = all.filter(isGameRunning).slice(-1)[0] || all.slice(-1)[0];
  if (!g) return '';
  const strokes = g.holeStrokes(r.cur);
  const done = !isGameRunning(g) && (g.ended || r.cur > g.last || (g.status && g.status.closedEarly && r.cur > g.status.closedAt));
  const more = done
    ? `<small>Spiel ${g.ended ? 'beendet' : 'entschieden'} – das Einzel-Scoring läuft bis Loch ${r.holes} weiter. Unten kannst du ein weiteres Spiel starten.</small>`
    : strokes.length && g.holes[r.cur] !== undefined ? `<small>Vorgabe hier: ${strokes.map(x => `${escRound(x.name)} ${x.rec > 0 ? `+${x.rec}` : x.rec}`).join(' · ')}</small>` : '';
  const board = gameBoardData(g);
  return `<div class="sc-game-line" role="status">
    ${board.rows.map(x => `<div class="sc-gl-row${x.lead ? ' lead' : ''}"><span class="sc-gl-name">${escRound(x.name)}</span>${x.val ? `<span class="sc-gl-val">${escRound(x.val)}</span>` : ''}</div>`).join('')}
    <div class="sc-gl-meta"><span class="material-symbols-rounded" aria-hidden="true">${g.icon}</span><span>${escRound(board.meta)}</span></div>
    ${more}
  </div>`;
}

// Team-Score-Eingabe für laufende Team-Ball-Spiele auf dem aktuellen Loch
function teamScoresPlayHtml(r) {
  const par = r.h[r.cur].par;
  const cover = teamBallGameAt(r, r.cur);
  return roundGameResults(r).filter(g => !g.issue && cover && g.id === cover.id).map(g => {
    const game = roundGameList(r).find(x => x.id === g.id);
    const rows = g.sides.map((sd, j) => {
      const s = game.ts && game.ts[j] ? game.ts[j][r.cur] ?? null : null;
      return `<div class="sc-pl-play">
        <div class="sc-pl-who"><b>${escRound(sd.team || sd.name)}</b><span>${escRound(sd.name)}${s !== null ? ` · ${scoreName(s, par)}` : ''}</span></div>
        <div class="sc-pl-ctrl">
          <button type="button" class="sc-step-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(sd.name)}: ein Schlag weniger" onclick="editTeamScore('${g.id}', ${j}, 'step', -1)"><span class="material-symbols-rounded">remove</span></button>
          <div class="sc-step-val" style="font-size: 1.45rem; min-width: 2.2rem;">${s === null ? '–' : `<span class="sc-score ${scoreClass(s, par)}">${s}</span>`}</div>
          <button type="button" class="sc-step-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(sd.name)}: ein Schlag mehr" onclick="editTeamScore('${g.id}', ${j}, 'step', 1)"><span class="material-symbols-rounded">add</span></button>
          <button type="button" class="sc-chip ${s === par ? 'on' : ''}" style="flex: 0 0 auto; min-height: 2.4rem; padding: 0 0.6rem;" onclick="editTeamScore('${g.id}', ${j}, 'set', ${par})">Par</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="sc-line sc-team-line">
      <div class="sc-line-label"><span>Team-Score · ${escRound(g.label)}</span><span style="text-transform: none; letter-spacing: 0;">Schläge auf diesem Loch</span></div>
      ${rows}
    </div>`;
  }).join('');
}

function gameCardHtml(r, g, live) {
  const ended = g.ended;
  const range = gameRangeLabel(g, r.holes);
  const running = isGameRunning(g);
  const btn = (icon, label, fn, cls = 'md-text-btn') => `<button type="button" class="${cls}" onclick="${fn}"><span class="material-symbols-rounded" style="font-size: 18px;">${icon}</span><span>${label}</span></button>`;
  const actions = `<div class="md-home-btns" style="margin-top: 0; flex-wrap: wrap;">
      ${btn('edit', 'Ändern', `openGameEdit('${r.id}', '${g.id}')`)}
      ${running ? btn('flag', 'Spielform beenden', `endGame('${r.id}', '${g.id}')`) : ''}
      ${ended && canResumeGame(r, g.id) ? btn('replay', 'Fortsetzen', `resumeGame('${r.id}', '${g.id}')`) : ''}
      ${!running ? btn('delete', 'Löschen', `deleteGame('${r.id}', '${g.id}')`) : ''}
    </div>`;
  if (g.issue) {
    return `<article class="md-home-card sc-game"><div class="sc-game-head"><strong>${escRound(g.label)}</strong><span class="sc-game-range">ab Loch ${g.from + 1}</span></div>
      <p class="sc-hint" style="margin: 0;"><span class="material-symbols-rounded" style="font-size: 16px; vertical-align: -3px;">info</span> ${escRound(g.issue)}${live ? ' Lösen unter „Einstellungen“.' : ''}</p>${live ? '' : actions}</article>`;
  }
  const cls = (h) => (!h || g.kind === 'team' ? '' : g.kind === 'skins' || g.kind === 'tally' ? (h.win === 0 ? 'a' : '') : h.win === 0 ? 'a' : h.win === 1 ? 'b' : 'h');
  const idx = g.holes.map((_, i) => i).filter(i => i >= g.from && i <= (ended ? g.last : r.holes - 1));
  const strip = `<div class="sc-game-strip ${g.kind}" aria-label="Ergebnis je Loch">${idx.map(i => { const h = g.holes[i]; return `<span class="sc-game-hole ${cls(h)} ${h && h.after ? 'after' : ''} ${live && i === r.cur ? 'cur' : ''}" title="Loch ${i + 1}${h && h.who ? `: ${escRound(h.who)}` : ''}"><small>${i + 1}</small>${h ? escRound(h.txt) : '·'}</span>`; }).join('')}</div>`;
  const vs = g.sides.length > 1 && !g.table;
  const sides = vs ? `<div class="sc-game-teams">${g.sides.map((s, j) => `<div class="sc-game-team t${j} ${g.winner === j ? 'won' : ''}"><b>${s.team ? `${s.team}${g.winner === j ? ' 🏆' : ''}` : g.winner === j ? 'Sieger 🏆' : g.winner === -1 ? 'Geteilt' : g.winner === null ? 'Spieler' : 'Zweiter'}</b><span>${escRound(s.name)}</span>${g.kind === 'points' ? `<strong>${formatHalf(g.points[j]) || '0'}</strong>` : ''}</div>`).join('')}</div>` : '';
  const table = g.table ? `<div class="sc-game-teams">${g.table.map((x, j) => `<div class="sc-game-team ${j === 0 && x.value && g.winner !== -1 && g.winner !== null ? 'won' : ''}"><b>${escRound(x.name)}</b><strong>${x.value}</strong></div>`).join('')}</div>${g.kind === 'skins' && g.open && g.played && running ? `<p class="sc-hint" style="margin: 0;">${g.open} Skin${g.open > 1 ? 's' : ''} im Topf – geht ans nächste allein gewonnene Loch.</p>` : ''}` : '';
  const legend = g.kind === 'match' ? 'A/B = Lochgewinn, ½ = geteilt' : g.kind === 'points' ? 'Punkte je Loch (Team A : Team B) mit Birdie-/Eagle-Bonus' : g.kind === 'skins' ? 'Zahl = gewonnene Skins, → = übertragen' : g.kind === 'tally' ? `Punkte je Loch: ${g.sides.map(sd => escRound(sd.name)).join(' · ')}` : g.net && g.k === 'fourball' ? 'Bester Stableford-Wert je Loch' : g.net ? 'Netto-Score je Loch' : 'Score je Loch';
  const raw = roundGameList(r).find(x => x.id === g.id);
  const state = `${ended ? `beendet nach Loch ${g.last + 1}` : running ? 'läuft' : 'entschieden'}${raw && raw.nc ? ' · nur zum Spaß' : ''}`;
  return `<article class="md-home-card sc-game">
    <div class="sc-game-head"><span class="material-symbols-rounded filled" aria-hidden="true">${g.icon}</span><span class="sc-game-title"><small>${escRound(g.label)} · ${range} · ${state}</small><strong>${escRound(g.headline)}</strong></span></div>
    ${sides}${table}
    ${strip}
    <p class="sc-hint" style="margin: 0;">${escRound(g.note)} · ${legend}${g.kind === 'match' && g.status.closedEarly ? ` · Nach Loch ${g.status.closedAt + 1} entschieden – die restlichen Löcher (blass) zählen nicht fürs Match.` : ''}</p>
    ${live ? '' : actions}
  </article>`;
}

/* Einstellungen während der Runde (v4.175.0): zugeklappt, damit die Loch-Eingabe ruhig bleibt.
   Spielformen ändern, beenden, fortsetzen, löschen, ein weiteres Spiel starten und die Cup-Wahl.
   v4.219.0: immer da (auch ohne Mitspieler) – mit Art und Titel der Runde. */
function roundSettingsHtml(r) {
  const withPl = !!(r.pl && r.pl.length);
  const res = withPl ? roundGameResults(r) : [];
  const editing = roundsUi.gameEdit && roundsUi.gameEdit.rid === r.id;
  const newOpen = roundsUi.gameNew && roundsUi.gameNew.rid === r.id;
  const btn = (icon, label, fn, cls = '') => `<button type="button" class="md-text-btn rs-act ${cls}" onclick="${fn}"><span class="material-symbols-rounded" aria-hidden="true">${icon}</span><span>${label}</span></button>`;
  /* v4.221.0: ein ruhiges Feld mit drei Abschnitten statt Überschriften und Karten in der Klappe.
     Jede Spielform als Zeile: Name, Löcher und Stand links, Aktionen darunter. */
  const rows = res.map(g => {
    const raw = roundGameList(r).find(x => x.id === g.id);
    const running = g.issue || isGameRunning(g);
    const state = g.issue ? 'Problem' : g.ended ? `beendet nach Loch ${g.last + 1}` : running ? 'läuft' : 'entschieden';
    const info = gameModeInfo(raw ? raw.k : g.k);
    return `<div class="rs-game">
      <div class="rs-game-head">
        <span class="material-symbols-rounded rs-game-icon" aria-hidden="true">${info && info.icon ? info.icon : 'sports_score'}</span>
        <span class="rs-game-text"><b>${escRound(g.label)}</b><span>${[gameRangeLabel(g, r.holes), running && !g.issue ? '' : state, raw && raw.nc ? 'nur zum Spaß' : ''].filter(Boolean).join(' · ')}</span></span>
        ${running && !g.issue ? '<span class="rs-live">läuft</span>' : ''}
      </div>
      <div class="rs-game-acts">
        ${btn('edit', 'Ändern', `openGameEdit('${r.id}', '${g.id}')`)}
        ${running && !g.issue ? btn('flag', 'Beenden', `endGame('${r.id}', '${g.id}')`) : ''}
        ${g.ended && canResumeGame(r, g.id) ? btn('replay', 'Fortsetzen', `resumeGame('${r.id}', '${g.id}')`) : ''}
        ${!running || g.issue ? btn('delete', 'Löschen', `deleteGame('${r.id}', '${g.id}')`, 'rs-danger') : ''}
      </div>
    </div>`;
  }).join('');
  const anyRunning = res.some(g => g.issue || isGameRunning(g));
  const editor = editing || newOpen ? roundGameEditorHtml(r) : '';
  const start = withPl && !newOpen && !anyRunning
    ? btn('add', res.length ? 'Weiteres Spiel starten' : 'Spielform dazuwählen', `openNewGame('${r.id}')`)
    : '';
  const cup = withPl && typeof cupRoundPickHtml === 'function' ? cupRoundPickHtml(r, true) : '';
  const kind = typeof roundKindSectionHtml === 'function' ? roundKindSectionHtml(r, true) : '';
  const sec = (title, body, aside = '') => `<section class="rs-sec"><div class="rs-sec-head"><span>${title}</span>${aside}</div>${body}</section>`;
  const games = withPl && (rows || start)
    ? sec(res.length > 1 ? `Spielformen (${res.length})` : 'Spielform', `${rows}${start ? `<div>${start}</div>` : ''}`)
    : '';
  const panel = `<div class="rs-panel">${kind ? sec('Art der Runde', kind) : ''}${games}${cup ? sec('Zählt im Cup', cup) : ''}</div>`;
  const body = `${panel}${editor}`;
  const sum = [typeof roundKindOf === 'function' ? ROUND_KINDS[roundKindOf(r)].label : '', res.length ? `${res.length} ${res.length === 1 ? 'Spielform' : 'Spielformen'}` : '', cup ? 'Cup' : ''].filter(Boolean).join(' · ');
  // nicht dauerhaft gemerkt: beim nächsten Öffnen der Runde wieder zu
  // offen bleibt sie, solange die Runde angezeigt wird – sonst klappte jeder Tipp darin sie wieder zu
  const open = editing || newOpen || roundsUi.titleOpen === r.id || roundsUi.setOpen === r.id;
  return `<details class="sc-extra sc-card-fold rs-fold" ${open ? 'open' : ''} ontoggle="roundsUi.setOpen = this.open ? '${r.id}' : null">
    <summary><span class="material-symbols-rounded" aria-hidden="true">expand_more</span><span>Einstellungen</span>${sum ? `<span class="sc-extra-sum">${sum}</span>` : ''}</summary>
    <div class="sc-card-fold-body"><div class="sc-fold-stack">${body}</div></div>
  </details>`;
}

// Spiele-Bereich einer Runde: alle Spiele, Editor und „Spielform starten“
function gameSectionHtml(r, live) {
  if (!r.pl || !r.pl.length) return '';
  const res = roundGameResults(r);
  const editingId = roundsUi.gameEdit && roundsUi.gameEdit.rid === r.id ? roundsUi.gameEdit.gid : null;
  const cards = res.map(g => (g.id === editingId ? roundGameEditorHtml(r) : gameCardHtml(r, g, live))).join('');
  const newOpen = roundsUi.gameNew && roundsUi.gameNew.rid === r.id;
  const running = res.some(g => g.issue || isGameRunning(g));
  const startBtn = newOpen ? roundGameEditorHtml(r)
    : !running ? `<div class="md-home-btns"><button type="button" class="md-outlined-btn" onclick="openNewGame('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>${res.length ? 'Weiteres Spiel starten' : 'Spielform dazuwählen'}</span></button></div>`
      : '';
  const title = res.length > 1 ? `Spiele (${res.length})` : 'Spielform';
  // In der Loch-Eingabe aufklappbar (v4.136.0); offen, solange ein Spiel bearbeitet oder angelegt wird
  // v4.175.0: in der Loch-Eingabe nur der Stand – Ändern, Beenden, neues Spiel unter „Einstellungen“
  if (live) {
    if (!res.length) return '';
    const lead = res.find(g => !g.issue && isGameRunning(g)) || res[res.length - 1];
    const sum = !lead ? '' : lead.issue ? escRound(lead.label) : escRound(lead.headline);
    return playFoldHtml('game', title, sum, `<div class="sc-fold-stack">${res.map(g => gameCardHtml(r, g, true)).join('')}</div>`);
  }
  return `<div class="md-home-section">${title}</div>
    ${cards}
    ${startBtn}`;
}

function renderNewRoundHtml() {
  const f = roundsUi.form;
  return `
  <article class="md-home-card nr-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">scoreboard</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Neue Runde</span>
        <span class="md-today-title">Scorekarte anlegen</span>
      </span>
    </div>
    <div class="sc-field">
      <label for="scCourseInput">Golfplatz</label>
      ${comboFieldHtml('scCourseInput', { value: f.course, placeholder: 'z. B. GC Musterdorf', label: 'Platzliste', oninput: "updateNewRoundForm('course', this.value)" })}
    </div>
    <div class="sc-row2">
      <label class="sc-field">Datum
        <input class="sc-input" type="date" max="${localDateKey()}" value="${f.date}" onchange="updateNewRoundForm('date', this.value)" />
      </label>
      <label class="sc-field">Löcher
        <select class="sc-input" onchange="updateNewRoundForm('holes', Number(this.value))">
          ${[18, 9].map(n => `<option value="${n}"${f.holes === n ? ' selected' : ''}>${n} Loch</option>`).join('')}
        </select>
      </label>
    </div>
    ${newRoundPresetFieldsHtml()}
    <div id="scCourseHint" class="nr-info">${newRoundCourseHint()}</div>
    <div class="nr-sep" role="presentation"></div>
    ${newRoundPartnersHtml()}
    <div id="newRoundGame" style="display: contents;">${newRoundGameHtml()}</div>
    ${typeof newRoundKindHtml === 'function' ? newRoundKindHtml() : ''}
    <div class="md-home-btns nr-actions">
      <button type="button" class="md-text-btn" onclick="setRoundsMode('list')">Abbrechen</button>
      <button type="button" class="md-filled-btn" onclick="startScoredRound()"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde starten</span></button>
    </div>
  </article>`;
}

// Kompakte Quoten-Leiste (Zeile 1 langes Spiel, Zeile 2 Kurzspiel). In der Loch-Eingabe mit dem aktuellen
// Loch (x) farbig markiert, in der Rundenübersicht ohne Loch (x = null)
function roundShortGameStripHtml(st, x) {
  if (!st.played) return '';
  const cur = x ? holeShortGame(x) : { ud: null, scr: null, sand: null };
  cur.fw = x && x.s !== null && x.par >= 4 && x.fw ? x.fw === 'hit' : null;
  cur.gir = x && x.s !== null && x.p !== null ? holeHitGir(x) : null;
  const pill = ([k, label, ok, n]) => {
    const c = cur[k];
    const state = c === null ? '' : c ? 'ok' : 'miss';
    const title = `${label}: ${n ? `${ok} von ${n}` : x ? 'noch kein Versuch' : 'kein Versuch'}${c === null ? '' : ` – dieses Loch ${c ? 'geschafft' : 'nicht geschafft'}`}`;
    return `<span class="sc-sg-pill ${state}" title="${title}" aria-label="${title}">${c === null ? '' : `<span class="material-symbols-rounded" aria-hidden="true">${c ? 'check' : 'close'}</span>`}${label} <b>${n ? `${ok}/${n}` : '–'}</b></span>`;
  };
  const long = [['fw', 'Fairway', st.fwHit, st.fwHoles], ['gir', 'GIR', st.gir, st.girHoles]];
  const short = [
    ['ud', 'Up & Down', st.udOk, st.scrambleTry],
    ['scr', 'Scrambling', st.scrambleOk, st.scrambleTry],
    ['sand', 'Sand Save', st.sandOk, st.sandTry]
  ].filter(([k, , , n]) => k !== 'sand' || n || cur.sand !== null);
  return `<div class="sc-sg-strip" aria-label="Quoten dieser Runde">
      <div class="sc-sg-strip-row" aria-label="Langes Spiel">${long.map(pill).join('')}</div>
      <div class="sc-sg-strip-row" aria-label="Kurzspiel">${short.map(pill).join('')}</div>
    </div>`;
}

// Zwischenstand im Kopf der Loch-Eingabe (v4.100.0): zum Par, Stableford brutto und netto
function roundBoardStats(r, st, tb, ch) {
  if (!st.played && tb.played) return [{ v: formatToPar(tb.toPar), l: `Team · nach ${tb.played} Loch` }, { v: tb.strokes, l: 'Team-Score' }];
  const gross = r.h.reduce((a, h) => a + holeStableford(h, 0), 0);
  const net = ch !== null && r.si ? r.h.reduce((a, h, i) => a + holeStableford(h, strokesReceived(ch, r.si[i])), 0) : null;
  const dash = (v) => (st.played ? v : '–');
  return [
    { v: dash(formatToPar(st.toPar)), l: st.played ? `nach ${st.played} Loch` : 'noch kein Loch' },
    { v: dash(gross), l: 'Stableford brutto' },
    ...(net !== null ? [{ v: dash(net), l: 'Stableford netto' }] : [])
  ];
}

function renderRoundPlayHtml(r) {
  const x = r.h[r.cur];
  const st = computeRoundStats(r);
  const isLast = r.cur === r.holes - 1;
  const editing = !!r.edit;
  const moreOpen = holeMoreWanted() || !!holeMoreSummary(x);
  const sug = x.s === null ? suggestHoleScore(x) : null;
  const quick = [[-1, 'Birdie'], [0, 'Par'], [1, 'Bogey'], [2, 'Doppel']];
  const fwOpts = [['left', 'arrow_back', 'Links'], ['hit', 'check', 'Fairway'], ['right', 'arrow_forward', 'Rechts']];
  const gir = holeHitGir(x);
  const parsLocked = roundParsLocked(r);
  const ch = roundCourseHcp(r);
  const rec = r.si ? strokesReceived(ch, r.si[r.cur]) : 0;
  // Loch eines Vierers, Greensomes oder Scrambles: nur Team-Score, kein Einzel-Scoring
  const teamHole = teamBallGameAt(r, r.cur);
  const tb = teamBallSummary(r);
  const holeInfo = [
    r.si ? `Hcp ${r.si[r.cur]}` : '',
    r.len ? `${r.len[r.cur]} m` : '',
    ch !== null && rec && !teamHole ? `${rec > 0 ? `${rec} Vorgabeschlag${rec > 1 ? 'e' : ''}` : `${-rec} Schlag zurück`}` : ''
  ].filter(Boolean).join(' · ');
  return `
  <article class="md-home-card" aria-live="polite">
    <div class="sc-board">
      <div class="sc-board-label">${escRound(r.course)} · ${formatRoundDate(r.date)}</div>
      <div class="sc-board-head">
        <div class="sc-hole-num">Loch ${r.cur + 1}<span class="sc-board-of"> / ${r.holes}</span></div>
        <span class="sc-board-par">Par ${x.par}</span>
      </div>
      ${holeInfo ? `<div class="sc-board-label">${holeInfo}</div>` : ''}
      <div class="sc-board-stats">${roundBoardStats(r, st, tb, ch).map(c => `<div><b>${c.v}</b><span>${c.l}</span></div>`).join('')}</div>
    </div>
    ${editing ? '<div class="sc-edit-note"><span class="material-symbols-rounded" aria-hidden="true">edit_note</span><span><b>Runde nachbearbeiten</b>Änderungen werden sofort gespeichert. GPS und Coach sind dabei aus.</span></div>' : ''}
    ${typeof lvHostNoteHtml === 'function' ? lvHostNoteHtml(r) : ''}
    ${!editing && typeof coachBubbleHtml === 'function' ? coachBubbleHtml(r) : ''}
    ${!editing && typeof ctPlayCardHtml === 'function' ? ctPlayCardHtml(r) : ''}
    ${gameLineHtml(r)}
    ${editing ? '' : gpsBoxHtml(r)}
    ${parsLocked ? '' : `
    <div class="sc-line">
      <div class="sc-line-label"><span>Par</span></div>
      <div class="sc-chips" role="group" aria-label="Par dieses Lochs">
        ${[3, 4, 5, 6].map(p => `<button type="button" class="sc-chip ${x.par === p ? 'on' : ''}" aria-pressed="${x.par === p}" onclick="editHole('par', ${p})">Par ${p}</button>`).join('')}
      </div>
    </div>`}

    ${teamHole ? `${teamScoresPlayHtml(r)}
    <p class="sc-hint" style="margin: 0;"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">groups</span> ${escRound(gameModeInfo(teamHole.k).label)}: nur Team-Score auf diesem Loch.</p>
` : `
    <div class="sc-line">
      <div class="sc-line-label"><span>Schläge</span>${x.s !== null ? `<span style="text-transform: none; letter-spacing: 0;">${scoreName(x.s, x.par)}${ch !== null ? ` · ${holeStableford(x, rec)} ${holeStableford(x, rec) === 1 ? 'Punkt' : 'Punkte'}` : ''}</span>` : ''}</div>
      <div class="sc-stepper">
        <button type="button" class="sc-step-btn" aria-label="Ein Schlag weniger" onclick="editHole('sStep', -1)"><span class="material-symbols-rounded">remove</span></button>
        <div class="sc-step-val sc-step-main" aria-label="Schläge">${x.s === null ? '–' : x.s}</div>
        <button type="button" class="sc-step-btn" aria-label="Ein Schlag mehr" onclick="editHole('sStep', 1)"><span class="material-symbols-rounded">add</span></button>
      </div>
      ${sug !== null ? `<button type="button" class="sc-suggest" onclick="editHole('s', ${sug})"><span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span><span>Vorschlag: <b>${sug}</b> · ${scoreName(sug, x.par)}</span><span class="sc-suggest-go">Übernehmen</span></button>
      <p class="sc-hint" style="margin: -0.15rem 0 0;">Geschätzt aus ${['Schlag ins Grün', 'Putts', x.pen ? 'Strafschlägen' : '', typeof x.sand === 'number' && x.ap !== 'green' ? 'Bunker' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' und $1')}.</p>` : ''}
      <div class="sc-chips">
        ${quick.map(([d, label]) => `<button type="button" class="sc-chip ${x.s === x.par + d ? 'on' : ''}" onclick="editHole('s', ${x.par + d})">${label}</button>`).join('')}
      </div>
    </div>

    <div class="sc-line">
      <div class="sc-line-label"><span>Putts</span><span style="text-transform: none; letter-spacing: 0;">Anzahl auf dem Grün</span></div>
      <div class="sc-chips sc-chips-putts" role="group" aria-label="Anzahl Putts">
        ${[0, 1, 2, 3, 4].map(n => { const on = n === 4 ? x.p !== null && x.p >= 4 : x.p === n; return `<button type="button" class="sc-chip ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${n === 4 ? '4 oder mehr Putts' : `${n} ${n === 1 ? 'Putt' : 'Putts'}`}" onclick="editHole('p', ${n})">${n === 4 ? '4+' : n}</button>`; }).join('')}
      </div>
      ${x.p !== null && x.p >= 4 ? `<div class="sc-stepper">
        <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Putt weniger" onclick="editHole('pStep', -1)"><span class="material-symbols-rounded">remove</span></button>
        <div class="sc-step-val" style="font-size: 1.6rem;" aria-label="Anzahl Putts">${x.p}<small>Putts</small></div>
        <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Putt mehr" onclick="editHole('pStep', 1)"><span class="material-symbols-rounded">add</span></button>
      </div>` : ''}
    </div>

    ${(r.pl && r.pl.length) || roundsUi.plAdd ? partnersPlayHtml(r) : ''}

    <details class="sc-extra sc-hole-more" ${moreOpen ? 'open' : ''} ontoggle="setHoleMoreOpen(this.open)">
      <summary><span class="material-symbols-rounded" aria-hidden="true">sports</span><span>Für Coach &amp; Statistik</span><span class="sc-extra-sum">${holeMoreSummary(x) || 'optional'}</span></summary>
      <div class="sc-fold-stack">
      <p class="sc-hint" style="margin: 0;">Alles optional. Je mehr du hier erfasst, desto genauer werden deine Statistik und die Tipps vom Coach.</p>
    ${x.par >= 4 ? `<div class="sc-line">
      <div class="sc-line-label"><span>Abschlag</span></div>
      <div class="sc-chips" role="group" aria-label="Fairway getroffen?">${fwOpts.map(([k, icon, label]) => `<button type="button" class="sc-chip ${x.fw === k ? 'on' : ''}" aria-pressed="${x.fw === k}" onclick="editHole('fw', '${k}')"><span class="material-symbols-rounded">${icon}</span>${label}</button>`).join('')}</div>
    </div>` : ''}

    <div class="sc-line">
      <div class="sc-line-label"><span>${x.par === 3 ? 'Abschlag ins Grün · Par 3' : 'Schlag ins Grün'}</span>${x.s !== null && x.p !== null ? `<span style="text-transform: none; letter-spacing: 0; color: ${gir ? 'var(--gpt-good)' : 'inherit'};">${gir ? 'Grün in Regulation ✓' : 'Grün nicht in Regulation'}</span>` : ''}</div>
      <div class="sc-sub">${x.cl ? `Schläger: <b>${escRound(x.cl)}</b>` : 'Mit welchem Schläger?'}</div>
      <div class="sc-club-chips sc-club-chips-dense" role="group" aria-label="Schläger für den Schlag ins Grün">${approachClubOptions(x.cl).map((n, i) => `<button type="button" class="sc-chip ${x.cl === n ? 'on' : ''}" aria-pressed="${x.cl === n}" aria-label="${escRound(n)}" title="${escRound(n)}" onclick="editHole('clIdx', ${i})">${escRound(clubShort(n))}</button>`).join('')}</div>
      ${!myBag.length || bagIsDefault ? '<p class="sc-hint" style="margin: 0;">Standard-Bag – anpassen unter Mein Bag (Menü ⋮ → Profil).</p>' : ''}
      ${x.cl || x.ap ? `<div class="sc-sub">Wo ging der Ball hin?</div>
      <div class="sc-chips sc-chips-5" role="group" aria-label="Wo ging der Ball hin?">${APPROACH_OPTS.map(([k, label]) => `<button type="button" class="sc-chip ${x.ap === k ? 'on' : ''}" aria-pressed="${x.ap === k}" onclick="editHole('ap', '${k}')">${k === 'green' ? '<span class="material-symbols-rounded">check</span>' : ''}${label}</button>`).join('')}</div>` : ''}
      ${x.ap ? '' : `<p class="sc-hint" style="margin: 0;">${x.cl ? approachEntryHint(x.par) : 'Zuerst den Schläger wählen – dann fragt die App, wo der Ball hinging.'}</p>`}
    </div>

      ${x.p !== null && x.p > 0 ? `<div class="sc-line">
      <div class="sc-line-label"><span>Erster Putt</span><span style="text-transform: none; letter-spacing: 0;">Abstand zur Fahne (m)</span></div>
      <div class="sc-chips sc-chips-6" role="group" aria-label="Abstand zur Fahne beim ersten Putt in Metern">${PUTT_DIST.map((b, i) => `<button type="button" class="sc-chip ${x.d1 === i ? 'on' : ''}" aria-pressed="${x.d1 === i}" aria-label="${b.long}" onclick="editHole('d1', ${i})">${b.label}</button>`).join('')}</div>
    </div>` : ''}

      <div class="sc-row2">
      <div class="sc-line">
        <div class="sc-line-label"><span>Strafschläge</span></div>
        <div class="sc-stepper">
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Strafschlag weniger" onclick="editHole('pen', -1)"><span class="material-symbols-rounded">remove</span></button>
          <div class="sc-step-val" style="font-size: 1.6rem;">${x.pen}</div>
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Strafschlag mehr" onclick="editHole('pen', 1)"><span class="material-symbols-rounded">add</span></button>
        </div>
      </div>
      <div class="sc-line">
        <div class="sc-line-label"><span>Sandschläge</span></div>
        <div class="sc-stepper">
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Sandschlag weniger" onclick="editHole('sand', -1)"><span class="material-symbols-rounded">remove</span></button>
          <div class="sc-step-val" style="font-size: 1.6rem;">${typeof x.sand === 'number' ? x.sand : '–'}</div>
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Sandschlag mehr" onclick="editHole('sand', 1)"><span class="material-symbols-rounded">add</span></button>
        </div>
      </div>
      </div>
      ${roundShortGameStripHtml(st, x)}
      </div>
    </details>

`}

    <div class="sc-dots" aria-label="Loch wählen">
      ${r.h.map((h, i) => { const tg = teamBallGameAt(r, i); const v = h.s !== null ? h.s : tg && tg.ts && tg.ts[0] && tg.ts[0][i] != null ? tg.ts[0][i] : null; const name = v !== null && h.par ? scoreName(v, h.par) : ''; return `<button type="button" class="sc-dot ${v !== null ? 'done' : 'open'} ${tg ? 'team' : ''} ${i === r.cur ? 'cur' : ''}" aria-label="Loch ${i + 1}${v !== null ? `, ${v} Schläge${name ? `, ${name}` : ''}${tg ? ' (Team)' : ''}` : ', noch offen'}" onclick="goToHole(${i})">${v !== null ? `<span class="sc-dot-no">${i + 1}</span><span class="sc-score ${h.par ? scoreClass(v, h.par) : ''}">${v}</span>` : i + 1}</button>`; }).join('')}
    </div>
  </article>

  ${gameSectionHtml(r, true)}
  ${!editing && typeof lvPlayFoldHtml === 'function' ? lvPlayFoldHtml(r) : ''}
  ${r.pl && r.pl.length && roundHasSingles(r) ? playFoldHtml('lb', 'Wertung · Einzel', leaderboardFoldSum(r), leaderboardHtml(r, true)) : ''}
  ${playFoldHtml('card', 'Scorekarte', st.played ? `${st.strokes} Schläge · ${formatToPar(st.toPar)} · ${st.played} Loch` : 'noch kein Loch', scorecardTableHtml(r, r.cur))}
  ${roundSettingsHtml(r)}

  ${editing ? `<div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-filled-btn" onclick="finishScoredRound()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Fertig</span></button>
  </div>` : `<div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-outlined-btn" onclick="setRoundsMode('list')"><span class="material-symbols-rounded" style="font-size: 18px;">list</span><span>Übersicht</span></button>
    ${!teamHole && !(r.pl && r.pl.length) && !roundsUi.plAdd && roundGameList(r).every(g => g.k === 'skins') ? '<button type="button" class="md-outlined-btn" onclick="openAddPartner()"><span class="material-symbols-rounded" style="font-size: 18px;">person_add</span><span>Mitspieler</span></button>' : ''}
    ${!isLast ? '<button type="button" class="md-outlined-btn" onclick="finishScoredRound()"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>Runde beenden</span></button>' : ''}
    <button type="button" class="md-text-btn" style="color: var(--md-sys-color-error);" onclick="discardActiveRound()">Verwerfen</button>
  </div>`}
  <p class="sc-hint">Wird automatisch gespeichert.</p>
  ${holeBarHtml(r)}`;
}

/* Feste Leiste unten in der Loch-Eingabe (v4.125.0): vor/zurück, dazwischen der Coach.
   Ersetzt während der Runde die Tab-Leiste – auf dem Platz braucht man nur den Lochwechsel. */
function holeBarHtml(r) {
  const x = r.h[r.cur];
  const isLast = r.cur === r.holes - 1;
  const now = x.s !== null ? `${x.s} · ${scoreName(x.s, x.par)}` : 'noch offen';
  return `<nav class="sc-holebar" aria-label="Lochwechsel">
    <button type="button" class="md-tonal-btn" ${r.cur === 0 ? 'disabled' : ''} aria-label="Zurück zu Loch ${r.cur}" onclick="goToHole(${r.cur - 1})"><span class="material-symbols-rounded" style="font-size: 20px;">chevron_left</span><span>${r.cur === 0 ? 'Loch 1' : `Loch ${r.cur}`}</span></button>
    <div class="sc-holebar-mid">
      ${!r.edit && typeof coachFabHtml === 'function' ? coachFabHtml(r) : ''}
      <span class="sc-holebar-now"><b>Loch ${r.cur + 1}</b><span>${now}</span></span>
    </div>
    ${isLast
      ? `<button type="button" class="md-filled-btn" onclick="finishScoredRound()"><span class="material-symbols-rounded" style="font-size: 20px;">${r.edit ? 'check' : 'flag'}</span><span>${r.edit ? 'Fertig' : 'Runde beenden'}</span></button>`
      : `<button type="button" class="md-filled-btn" aria-label="Weiter zu Loch ${r.cur + 2}" onclick="goToHole(${r.cur + 1})"><span>Loch ${r.cur + 2}</span><span class="material-symbols-rounded" style="font-size: 20px;">chevron_right</span></button>`}
  </nav>`;
}

/* Wischen zum Lochwechsel (v4.125.0): nach links = nächstes Loch, nach rechts = voriges.
   Nur klar waagrechte Gesten; Scorekarte, Eingabefelder und Dialoge bleiben außen vor. */
let holeSwipe = null;
function initHoleSwipe() {
  const root = document.getElementById('roundsRoot');
  if (!root || root.dataset.swipe) return;
  root.dataset.swipe = '1';
  root.addEventListener('touchstart', (e) => {
    holeSwipe = null;
    if (roundsUi.mode !== 'play' || e.touches.length !== 1) return;
    if (e.target.closest('.sc-table-wrap, input, textarea, select, .sc-holebar, .gps-box')) return;
    holeSwipe = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  root.addEventListener('touchend', (e) => {
    const sw = holeSwipe;
    holeSwipe = null;
    if (!sw || roundsUi.mode !== 'play') return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sw.x, dy = t.clientY - sw.y;
    if (Date.now() - sw.t > 600 || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
    const r = activeScoredRound();
    if (!r) return;
    const next = r.cur + (dx < 0 ? 1 : -1);
    if (next < 0 || next >= r.holes) return;
    goToHole(next);
  }, { passive: true });
}

/* Rundenübersicht (v4.182.0): oben nur das Wichtigste – drei Kennzahlen (Putts, Fairways, Grüns) und die
   Verteilung der Scores. Alles Weitere steht zugeklappt unter „Weitere Zahlen“ als ruhige Liste. */
function roundKpisHtml(st, r) {
  const kpi = (key, value, label) => metricKpi(key, value, label, r.id);
  return `<div class="sc-kpis">
    ${kpi('putts', st.puttHoles ? st.putts : '–', st.puttHoles && st.puttHoles < st.played ? `Putts · ${st.puttHoles} Loch` : 'Putts')}
    ${kpi('fw', st.fwHoles ? `${st.fwHit}/${st.fwHoles}` : '–', 'Fairways')}
    ${kpi('gir', st.girHoles ? `${st.gir}/${st.girHoles}` : '–', 'Grüns in Reg.')}
  </div>`;
}

// Score-Verteilung in einer Zeile: Birdies+, Pars, Bogeys, Doppelbogeys+
function roundScoreMixHtml(st) {
  const items = [
    ['birdie', st.eagles + st.birdies, st.eagles + st.birdies === 1 ? 'Birdie+' : 'Birdies+'],
    ['par', st.pars, st.pars === 1 ? 'Par' : 'Pars'],
    ['bogey', st.bogeys, st.bogeys === 1 ? 'Bogey' : 'Bogeys'],
    ['double', st.doubles, 'Doppel+']
  ];
  return `<div class="sc-mix" aria-label="Verteilung der Scores">${items.map(([k, n, label]) => `<div class="sc-mix-item ${k}${n ? '' : ' zero'}"><b>${n}</b><span>${label}</span></div>`).join('')}</div>`;
}

// Spielvorgabe, Stableford netto und Differential einer Runde (null ohne Abschlag)
function roundHcpData(r) {
  if (!r.tee) return null;
  const ch = roundCourseHcp(r);
  const stb = ch !== null ? r.h.reduce((a, h, i) => a + holeStableford(h, strokesReceived(ch, r.si[i])), 0) : null;
  return { ch, stb, d: roundDifferential(r) };
}

// „Weitere Zahlen“: zugeklappte Liste, Werte mit Verlauf antippbar
function roundMoreStatsHtml(st, r) {
  const row = (label, value, key) => key
    ? `<button type="button" class="sc-more-row" onclick="openRoundMetric('${key}', '${escRound(r.id)}')"><span>${label}</span><b>${value}</b><span class="material-symbols-rounded" aria-hidden="true">show_chart</span></button>`
    : `<div class="sc-more-row"><span>${label}</span><b>${value}</b><span></span></div>`;
  const q = (ok, n) => (n ? `${ok}/${n}` : '–');
  const hcp = roundHcpData(r);
  const rows = [
    row('Up & Down', q(st.udOk, st.scrambleTry)),
    row('Scrambling', q(st.scrambleOk, st.scrambleTry)),
    st.apHoles ? row('Schläge ins Grün', q(st.ap.green, st.apHoles), 'ap') : '',
    st.sandHoles || st.sandTry ? row(st.sandTry ? `Sandschläge · Save ${st.sandOk}/${st.sandTry}` : 'Sandschläge', st.sandHoles ? st.sand : '–', 'sand') : '',
    st.d1Holes ? row('Ø Abstand 1. Putt', `${formatDec(st.d1Sum / st.d1Holes)} m`, 'd1') : '',
    st.d1Holes ? row(`SG Putten · ${st.d1Holes} ${st.d1Holes === 1 ? 'Grün' : 'Grüns'}`, formatSigned(st.sgPutt), 'sgPutt') : '',
    row('3-Putts', st.threePutts),
    row('Strafschläge', st.pen, 'pen'),
    hcp ? row('Spielvorgabe', hcp.ch === null ? '–' : (hcp.ch < 0 ? `+${-hcp.ch}` : hcp.ch)) : '',
    hcp ? row('Score-Differential', hcp.d ? formatDec(hcp.d.diff) : '–', hcp.d ? 'diff' : '') : ''
  ].filter(Boolean).join('');
  const tee = r.tee ? `<p class="sc-hint" style="margin: 0;">Abschlag ${escRound(r.tee.label)} · CR ${formatDec(r.tee.cr)} / Slope ${r.tee.slope}${typeof r.hi === 'number' ? ` · HCP-Index ${formatHcp(r.hi)}` : ''}. ${hcp.d ? `Differential = 113 / Slope × (Brutto ${hcp.d.ags} − CR). ` : 'Differential erst nach 18 Löchern. '}${hcp.ch === null ? 'Ohne HCP-Index keine Spielvorgabe. ' : ''}Schätzung nach WHS.</p>` : '';
  return `<details class="sc-more">
    <summary><span class="material-symbols-rounded" aria-hidden="true">expand_more</span><span>Weitere Zahlen</span></summary>
    <div class="sc-more-list">${rows}</div>
    ${tee}
  </details>`;
}

function renderRoundDetailHtml(r) {
  const st = computeRoundStats(r);
  const hcpHead = roundHcpData(r);
  const credit = roundCreditHoles(r);
  const tb = teamBallSummary(r);
  const teamOnly = !st.played;
  const teamMeta = tb.played ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">groups</span> ${tb.played} Team-${tb.played === 1 ? 'Loch' : 'Löcher'} : Team-Score ${tb.strokes} (${formatToPar(tb.toPar)}), zählt nicht für deine Statistik.</div>` : '';
  if (teamOnly) {
    return `
  <article class="md-home-card">
    <div class="sc-hole-head">
      <div style="min-width: 0;">
        <div class="md-today-label">${formatRoundDate(r.date)} · ${tb.played} von ${r.holes} Loch · Team-Ball</div>
        <div class="font-display" style="font-size: 1.25rem; font-weight: 800; overflow-wrap: anywhere;">${escRound(r.course)}</div>
        ${typeof roundKindBadgeHtml === 'function' ? `<div class="rk-head">${roundKindBadgeHtml(r)}${r.title ? `<span>${escRound(r.title)}</span>` : ''}</div>` : ''}
      </div>
      <div class="sc-total"><strong style="font-size: 1.9rem;">${tb.strokes}</strong>Team ${formatToPar(tb.toPar)} · Par ${tb.par}</div>
    </div>
    ${teamMeta}
    ${credit && (hasRepOn('round', '18', r.date) || hasRepOn('round', '9', r.date)) ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">check_circle</span> Zählt als ${credit}-Loch-Runde für Serie und XP.</div>` : ''}
  </article>
  ${typeof roundKindSectionHtml === 'function' ? roundKindSectionHtml(r) : ''}
  ${gameSectionHtml(r, false)}
  ${typeof cupRoundPickHtml === 'function' ? cupRoundPickHtml(r) : ''}
  ${roundDetailButtonsHtml(r)}`;
  }
  return `
  <article class="md-home-card">
    <div class="sc-hole-head">
      <div style="min-width: 0;">
        <div class="md-today-label">${formatRoundDate(r.date)} · ${st.played} von ${r.holes} Loch</div>
        <div class="font-display" style="font-size: 1.25rem; font-weight: 800; overflow-wrap: anywhere;">${escRound(r.course)}</div>
        ${typeof roundKindBadgeHtml === 'function' ? `<div class="rk-head">${roundKindBadgeHtml(r)}${r.title ? `<span>${escRound(r.title)}</span>` : ''}</div>` : ''}
      </div>
      <div class="sc-total"><strong style="font-size: 1.9rem;">${st.strokes}</strong>${formatToPar(st.toPar)} · Par ${st.par}${hcpHead && hcpHead.stb !== null ? `<br>${hcpHead.stb} Stableford netto` : ''}</div>
    </div>
    ${teamMeta}
    ${roundKpisHtml(st, r)}
    ${roundScoreMixHtml(st)}
    ${roundMoreStatsHtml(st, r)}
    ${st.sgHoles ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">timeline</span> Strokes Gained aus ${st.sgHoles} getrackten ${st.sgHoles === 1 ? 'Loch' : 'Löchern'}: Abschlag ${formatSigned(st.sgOtt)} · Annäherung ${formatSigned(st.sgApp)} · Kurzspiel ${formatSigned(st.sgArg)} · Putten ${formatSigned(st.sgPuttT)} · gesamt <strong>${formatSigned(st.sgTot)}</strong></div>` : st.trackedHoles ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">timeline</span> ${st.trackedHoles} ${st.trackedHoles === 1 ? 'Loch' : 'Löcher'} getrackt – für Strokes Gained müssen Schläge + Putts + Strafschläge den Score ergeben und die Grünmitte gespeichert sein.</div>` : ''}
    ${roundExtMetaHtml(r, st)}
    ${r.src === 'hole19' ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">download_done</span> Aus Hole19 übernommen${r.ext && !r.h.some(x => x.p !== null) ? ' – Putts, Fairways und Grüns sind Rundensummen.' : '.'}</div>` : ''}
    ${r.src === 'garmin' ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">download_done</span> Aus Garmin übernommen.</div>` : ''}
    ${credit && (hasRepOn('round', '18', r.date) || hasRepOn('round', '9', r.date)) ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">check_circle</span> Zählt als ${credit}-Loch-Runde für Golf-Form, Serie und XP.</div>` : ''}
  </article>
  ${typeof roundKindSectionHtml === 'function' ? roundKindSectionHtml(r) : ''}
  ${gameSectionHtml(r, false)}
  ${typeof cupRoundPickHtml === 'function' ? cupRoundPickHtml(r) : ''}
  ${r.pl && r.pl.length && roundHasSingles(r) ? `<div class="md-home-section">Wertung · Einzel</div>${leaderboardHtml(r, false)}` : ''}
  ${typeof coachDebriefHtml === 'function' ? coachDebriefHtml(r) : ''}
  ${scorecardTableHtml(r, -1)}
  ${typeof kdRoundHtml === 'function' ? kdRoundHtml(r) : ''}
  ${roundDetailButtonsHtml(r)}`;
}

const TEE_COLOR_DE = { WHITE: 'Weiß', YELLOW: 'Gelb', RED: 'Rot', BLUE: 'Blau', BLACK: 'Schwarz', GOLD: 'Gold', GREEN: 'Grün', ORANGE: 'Orange' };

function teeNameDe(name) {
  return String(name).replace(/[A-Z]+/g, w => TEE_COLOR_DE[w] || w);
}

// Zusätzliche Rundenwerte aus Hole19: Abschlag, Platzlänge, Longest Drive, 1-Putts
function roundExtMetaHtml(r, st) {
  const e = r.ext || {};
  const hasOnePerHole = r.h.some(x => x.s !== null && x.p !== null);
  const parts = [
    e.teeName ? `Abschlag ${escRound(teeNameDe(e.teeName))}` : '',
    e.lenM ? `${e.lenM.toLocaleString('de-DE')} m` : '',
    e.ld ? `Longest Drive <strong>${e.ld} m</strong>` : '',
    e.one != null && !hasOnePerHole && st.played ? `1-Putts <strong>${e.one}</strong> von ${st.played} Löchern` : ''
  ].filter(Boolean);
  if (!parts.length) return '';
  return `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">flag</span> ${parts.join(' · ')}</div>`;
}

// Gespielte Löcher ohne Schlag ins Grün oder ohne Putts (z. B. ohne „Für Coach & Statistik“ eingetragen)
function roundMissesDetails(r) {
  return r.src !== 'hole19' && r.h.some(x => x.s !== null && (x.p === null || !x.ap));
}

// „Zurück“ aus einer Runde oder einem Verlauf (v4.158.0): dorthin, woher man kam
function roundsBackTarget() {
  const st = roundsUi.backStack || [];
  return st[st.length - 1] || { mode: 'list', id: null };
}

function roundsBackLabel() {
  const b = roundsBackTarget();
  if (b.mode === 'perf') return 'Statistik';
  if (b.mode === 'detail') return 'Runde';
  if (b.mode === 'metric') return 'Verlauf';
  if (currentMainTab === 'roundstats') return typeof PERF_DETAIL_TITLES !== 'undefined' ? PERF_DETAIL_TITLES[perfDetailKey] || 'Statistik' : 'Statistik';
  return currentMainTab === 'standings' ? 'Cups' : 'Alle Runden';
}

function roundsGoBack() {
  const b = roundsBackTarget();
  roundsUi.backStack = (roundsUi.backStack || []).slice(0, -1);
  if (b.mode === 'perf') { roundsUi.mode = 'list'; roundsUi.id = null; switchMainTab('performance'); window.scrollTo(0, 0); return; }
  roundsUi.mode = b.mode === 'detail' || b.mode === 'metric' ? b.mode : 'list';
  roundsUi.id = b.id || null;
  renderRoundsView();
  window.scrollTo(0, 0);
}

function roundsBackBtnHtml(cls) {
  return `<button type="button" class="${cls}" onclick="roundsGoBack()"><span class="material-symbols-rounded" style="font-size: 18px;">arrow_back</span><span>${roundsBackLabel()}</span></button>`;
}

function roundDetailButtonsHtml(r) {
  return `  <div class="md-home-btns" style="flex-wrap: wrap;">
    ${roundsBackBtnHtml('md-tonal-btn')}
  </div>
  <div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-filled-btn" style="flex: 2 1 auto;" onclick="shareRoundImage('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">image</span><span>Als Bild teilen</span></button>
    <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="shareScoredRound('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Als Text</span></button>
  </div>
  <div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-outlined-btn" onclick="reopenScoredRound('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">edit</span><span>${roundMissesDetails(r) ? 'Details ergänzen' : 'Bearbeiten'}</span></button>
    <button type="button" class="md-text-btn" style="color: var(--md-sys-color-error);" onclick="deleteScoredRound('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">delete</span><span>Löschen</span></button>
  </div>`;
}

/* ========================================================================
   VERLAUF JE KENNZAHL (v4.59.0): Tipp auf eine Kachel → Kurve über alle Runden
   ======================================================================== */
function openRoundMetric(key, hl) {
  if (!ROUND_METRICS[key]) return;
  roundsUi.metricHl = hl || null;
  setRoundsMode('metric', key);
}

function setRoundMetricRange(n) {
  roundsUi.metricRange = n;
  renderRoundsView();
}

// Handicap-Klasse für die Referenzwerte (v4.60.0): eigener HCP-Index, sonst der neueste aus den Runden
function refContext() {
  const round = latestRoundHcp();
  const hi = typeof userHcp === 'number' ? userHcp : round ? round.hi : null;
  const cls = hcpClassOf(hi);
  return cls ? { hi, cls, fromRounds: typeof userHcp !== 'number' } : null;
}

// Kennzahl-Kachel als Knopf: öffnet den Verlauf (hl = Runde, die hervorgehoben wird).
// own = eigener Wert als Zahl → darunter der Referenzwert der Handicap-Klasse.
function metricKpi(key, value, label, hl, own) {
  const ctx = own === undefined ? null : refContext();
  const ref = ctx ? hcpClassReference(ctx.cls, key) : null;
  const cmp = ref !== null ? compareToReference(key, own, ref) : null;
  const refText = ref !== null ? `Kl. ${ctx.cls.n}: ${formatMetric(key, ref)}` : '';
  const cmpWord = { better: 'besser als', worse: 'schlechter als', same: 'etwa wie' }[cmp];
  return `<button type="button" class="sc-kpi sc-kpi-btn" onclick="openRoundMetric('${key}'${hl ? `, '${escRound(hl)}'` : ''})" aria-label="${escRound(`${label}: ${value}${ref !== null ? ` – ${cmpWord || 'Referenz'} Handicap-Klasse ${ctx.cls.n} (${formatMetric(key, ref)})` : ''}`)} – Verlauf anzeigen">
    <b>${value}</b><span>${label}</span>${refText ? `<em class="sc-kpi-ref ${cmp || ''}" aria-hidden="true">${refText}</em>` : ''}<span class="material-symbols-rounded sc-kpi-icon" aria-hidden="true">show_chart</span>
  </button>`;
}

function metricLink(key) {
  return `<button type="button" class="sc-trend-link" onclick="openRoundMetric('${key}')"><span class="material-symbols-rounded" aria-hidden="true">show_chart</span>Verlauf</button>`;
}

function metricTickLabel(key, t) {
  const unit = ROUND_METRICS[key].unit;
  if (unit === 'toPar') return formatToPar(t);
  if (unit === 'pct') return `${t} %`;
  if (unit === 'sg') return formatSigned(t, Number.isInteger(t) ? 0 : 1);
  return formatDec(t, Number.isInteger(t) ? 0 : 1);
}

function metricTrendSvg(pts, key, hl, ref, refShort, refLong) {
  const m = ROUND_METRICS[key];
  const vals = pts.map(p => p.v).concat(pts.map(p => p.avg), ref !== null && ref !== undefined ? [ref] : []);
  let { lo, hi, ticks } = scoreTrendScale(vals, 4, m.unit === 'pct' ? 20 : m.unit === 'm' || m.unit === 'sg' ? 2 : 4);
  if (m.unit === 'pct' || m.unit === 'm' || ['putts', 'pen', 'birdies'].includes(key)) lo = Math.max(0, lo);
  if (m.unit === 'pct') hi = Math.min(100, hi);
  ticks = ticks.filter(t => t >= lo - 1e-9 && t <= hi + 1e-9);
  const W = 320, H = 176, padL = 38, padR = 12, padT = 14, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  // v4.120.0: natürliche Achse wie in allen Diagrammen (größere Zahl oben); die Legende sagt, wo „besser“ ist
  const y = v => padT + ((hi - v) / (hi - lo)) * plotH;
  const n = pts.length;
  const x = i => padL + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const line = key2 => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key2]).toFixed(1)}`).join(' ');
  const avg = metricWeightedAvg(pts);
  const step = Math.max(1, Math.ceil(n / 5));
  const showX = i => i === n - 1 || (i % step === 0 && n - 1 - i >= step * 0.6);
  const r = n > 30 ? 2.2 : 3.2;
  const hlIdx = pts.findIndex(p => p.id === hl);
  const last = pts[n - 1];
  // Beschriftung der Referenzlinie nach links, wenn sie rechts mit dem Wert der letzten Runde kollidieren würde
  const refLabelLeft = ref !== null && ref !== undefined && Math.abs((y(ref) + 12) - (y(last.v) - 9)) < 14;
  return `<svg class="sc-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escRound(`Verlauf ${m.label}: ${pts.map(p => `${trendDayLabel(p.date)} ${formatMetric(key, p.v)}`).join(', ')}. Durchschnitt ${formatMetric(key, avg)}.`)}">
    ${ticks.map(t => `<line x1="${padL}" y1="${y(t).toFixed(1)}" x2="${W - padR}" y2="${y(t).toFixed(1)}" stroke="var(--md-sys-color-outline-variant)" stroke-width="1" />
    <text x="${padL - 6}" y="${y(t).toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="10" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">${metricTickLabel(key, t)}</text>`).join('')}
    <line x1="${padL}" y1="${y(avg).toFixed(1)}" x2="${W - padR}" y2="${y(avg).toFixed(1)}" stroke="var(--md-sys-color-tertiary)" stroke-width="1.2" stroke-dasharray="4 3" />
    ${ref !== null && ref !== undefined ? `<line x1="${padL}" y1="${y(ref).toFixed(1)}" x2="${W - padR}" y2="${y(ref).toFixed(1)}" stroke="var(--md-sys-color-secondary)" stroke-width="1.8" stroke-dasharray="1.5 3" stroke-linecap="round" />
    <text x="${refLabelLeft ? padL + 4 : W - padR - 2}" y="${(y(ref) + 12).toFixed(1)}" text-anchor="${refLabelLeft ? 'start' : 'end'}" font-size="9.5" font-weight="800" fill="var(--md-sys-color-secondary)" stroke="var(--md-sys-color-surface-container)" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${refShort}</text>` : ''}
    <path d="${line('v')}" fill="none" stroke="var(--md-sys-color-primary)" stroke-opacity="0.35" stroke-width="1.5" stroke-linejoin="round" />
    ${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${r}" fill="var(--md-sys-color-primary)" fill-opacity="0.55" />`).join('')}
    ${n > 2 ? `<path d="${line('avg')}" fill="none" stroke="var(--md-sys-color-primary)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />` : ''}
    ${hlIdx >= 0 ? `<circle cx="${x(hlIdx).toFixed(1)}" cy="${y(pts[hlIdx].v).toFixed(1)}" r="6.5" fill="none" stroke="var(--md-sys-color-secondary)" stroke-width="2.5" />` : ''}
    <text x="${x(n - 1).toFixed(1)}" y="${(y(last.v) - 9).toFixed(1)}" text-anchor="end" font-size="10.5" font-weight="800" fill="var(--md-sys-color-primary)">${formatMetric(key, last.v)}</text>
    ${pts.map((p, i) => showX(i) ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="var(--md-sys-color-on-surface-variant)">${trendDayLabel(p.date)}</text>` : '').join('')}
  </svg>
  <div class="sc-metric-legend">
    <span><i class="dot"></i>einzelne Runde</span>
    ${n > 2 ? '<span><i class="bar"></i>Ø der letzten 5 Runden</span>' : ''}
    <span><i class="dash"></i>Ø ${formatMetric(key, avg)}</span>
    ${ref !== null && ref !== undefined ? `<span><i class="ref"></i>${refLong}</span>` : ''}
    ${hlIdx >= 0 ? '<span><i class="ring"></i>diese Runde</span>' : ''}
    <span>· besser ${m.better === 'low' ? '↓' : '↑'}</span>
  </div>`;
}

// Was eine Runde zu dieser Kennzahl beiträgt (z. B. „7 von 14“)
function metricPointDetail(key, p) {
  const m = ROUND_METRICS[key];
  if (m.unit === 'pct') return `${p.num} von ${p.den}`;
  if (key === 'd1' || key === 'sgPutt') return `${p.den} ${p.den === 1 ? 'Grün' : 'Grüns'}`;
  if (m.unit === 'toPar' || key === 'putts' || key === 'pen' || key === 'birdies') {
    const raw = key === 'toPar' ? formatToPar(p.num) : p.num;
    return p.den === 18 ? `${raw} auf 18 Loch` : `${raw} auf ${p.den} Loch, hochgerechnet`;
  }
  return '';
}

function renderRoundMetricHtml(key) {
  const m = ROUND_METRICS[key];
  const all = roundMetricSeries(statRounds(), key);
  const range = all.length > 10 && roundsUi.metricRange < all.length ? roundsUi.metricRange : 0;
  const pts = range ? all.slice(-range) : all;
  const sum = roundMetricSummary(pts, key);
  const trend = all.length ? roundMetricSummary(all, key).trend : null;
  const hl = roundsUi.metricHl;
  const kpi = (value, label) => `<div class="sc-kpi"><b>${value}</b><span>${label}</span></div>`;
  const ctx = refContext();
  const ref = ctx ? hcpClassReference(ctx.cls, key) : null;
  const next = ctx && ctx.cls.n > 1 ? HCP_CLASSES[ctx.cls.n - 2] : null;
  const nextRef = next ? hcpClassReference(next, key) : null;
  const isSg = m.unit === 'sg';
  let refHtml = '';
  if (isSg) {
    if (sum) {
      const cmp = compareToReference(key, sum.avg, 0);
      refHtml = `<div class="sc-ref-box ${cmp}"><span class="material-symbols-rounded" aria-hidden="true">sports_golf</span><span>
        Referenz <strong>Tour-Profi = 0</strong>: so viele Putts, wie ein Tour-Profi aus denselben Entfernungen bräuchte.
        ${cmp === 'same' ? 'Dein Schnitt liegt etwa auf Tour-Niveau.' : `Dein Schnitt (${formatMetric(key, sum.avg)}): du brauchst pro 18 Loch <strong>ca. ${formatMetricDelta(key, sum.avg)} ${cmp === 'better' ? 'weniger' : 'mehr'}</strong> als ein Tour-Profi.`}
      </span></div>`;
    }
  } else if (!ctx) refHtml = '<p class="sc-hint" style="margin: 0;">Mit Handicap-Index siehst du den Referenzwert deiner Klasse.</p>';
  else if (ref === null) refHtml = '<p class="sc-hint" style="margin: 0;">Für diesen Wert gibt es keinen verlässlichen Referenzwert nach Handicap-Klasse.</p>';
  else if (sum) {
    const cmp = compareToReference(key, sum.avg, ref);
    const verdict = cmp === 'same' ? 'liegt etwa auf diesem Niveau'
      : `ist <strong>${formatMetricDelta(key, sum.avg - ref)} ${cmp === 'better' ? 'besser' : 'schlechter'}</strong>`;
    refHtml = `<div class="sc-ref-box ${cmp}"><span class="material-symbols-rounded" aria-hidden="true">groups</span><span>
      Referenz <strong>Handicap-Klasse ${ctx.cls.n}</strong> (HCP ${ctx.cls.range}): ≈ <strong>${formatMetric(key, ref)}</strong>.
      Dein Schnitt (${formatMetric(key, sum.avg)}) ${verdict}.${nextRef !== null ? ` Ziel Klasse ${next.n} (HCP ${next.range}): ≈ ${formatMetric(key, nextRef)}.` : ''}
    </span></div>`;
  }
  const chips = all.length > 10 ? `<div class="md-chip-row" role="group" aria-label="Zeitraum">
      ${[[10, 'Letzte 10'], [20, 'Letzte 20'], [0, `Alle ${all.length}`]].filter(([n]) => !n || n < all.length).map(([n, l]) => `<button type="button" class="md-filter-chip ${range === n ? 'selected' : ''}" aria-pressed="${range === n}" onclick="setRoundMetricRange(${n})">${l}</button>`).join('')}
    </div>` : '';
  const trendIcon = t => (t.dir === 'same' ? 'trending_flat' : t.delta < 0 ? 'trending_down' : 'trending_up');
  const trendHtml = trend
    ? `<div class="sc-metric-trend ${trend.dir}"><span class="material-symbols-rounded" aria-hidden="true">${trendIcon(trend)}</span><span>Letzte ${trend.n} Runden: Ø <strong>${formatMetric(key, trend.now)}</strong> – ${trend.dir === 'same'
      ? `etwa gleich wie die ${trend.nPrev} Runden davor (${formatMetric(key, trend.prev)}).`
      : `<strong>${formatMetricDelta(key, trend.delta)} ${trend.dir === 'better' ? 'besser' : 'schlechter'}</strong> als die ${trend.nPrev} Runden davor (${formatMetric(key, trend.prev)}).`}</span></div>`
    : (all.length ? '<p class="sc-hint" style="margin: 0;">Ab 8 Runden vergleicht die App hier deine letzten 5 Runden mit den 5 davor.</p>' : '');
  const per18 = m.minDen === 9;
  const note = (key === 'ap' ? `${APPROACH_DEFINITION} ` : '') + (isSg
    ? 'Zählt in Runden mit mindestens 9 Grüns, auf denen du den Abstand beim ersten Putt eingetragen hast – hochgerechnet auf 18 Loch. Weil der Abstand in Stufen erfasst wird, ist SG eine gute Schätzung pro Runde, aber nicht für einzelne Putts. Tour-Werte: PGA-Tour-Baseline nach Mark Broadie („Every Shot Counts“).'
    : key === 'diff'
    ? 'Nur vollständige 18-Loch-Runden mit Abschlag (Course Rating und Slope) haben ein Score-Differential.'
    : per18 ? 'Zählt ab 9 gespielten Löchern – 9-Loch-Runden werden auf 18 Loch hochgerechnet.'
      : 'Nur Runden, in denen du diesen Wert eingetragen hast. Der Schnitt gewichtet nach Versuchen: eine Runde mit 14 Versuchen zählt mehr als eine mit 2.');
  const list = pts.slice().reverse().map(p => `<button type="button" class="sc-round-item ${p.id === hl ? 'sc-hl' : ''}" onclick="setRoundsMode('detail', '${escRound(p.id)}')">
      <span class="sc-round-score">${formatMetric(key, p.v)}</span>
      <span class="sc-round-main">
        <strong>${escRound(p.course)}</strong>
        <span>${formatRoundDate(p.date)}${metricPointDetail(key, p) ? ` · ${metricPointDetail(key, p)}` : ''}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
    </button>`).join('');
  return `
  <div>${roundsBackBtnHtml('md-text-btn')}</div>
  <article class="md-home-card">
    <div>
      <div class="md-today-label">Verlauf</div>
      <div class="font-display" style="font-size: 1.3rem; font-weight: 800;">${m.label}</div>
      <div class="md-home-meta">${m.long}</div>
    </div>
    ${chips}
    ${sum ? `<div class="sc-kpis">
      ${kpi(formatMetric(key, sum.avg), pts.length === all.length ? `Ø ${pts.length === 1 ? '1 Runde' : `alle ${pts.length} Runden`}` : `Ø letzte ${pts.length} Runden`)}
      ${kpi(formatMetric(key, sum.last.v), `Letzte Runde · ${trendDayLabel(sum.last.date)}`)}
      ${kpi(formatMetric(key, sum.best.v), `Beste · ${trendDayLabel(sum.best.date)}`)}
    </div>
    ${trendHtml}
    ${refHtml}
    ${pts.length >= 2 ? (isSg ? metricTrendSvg(pts, key, hl, 0, 'Tour', 'Tour-Profi (0)') : metricTrendSvg(pts, key, hl, ref, ctx && `Kl. ${ctx.cls.n}`, ctx && `Referenz Klasse ${ctx.cls.n}`)) : '<p class="sc-hint" style="margin: 0;">Ab 2 Runden siehst du hier die Kurve.</p>'}`
    : '<p class="sc-hint" style="margin: 0;">Noch keine Runde mit diesem Wert.</p>'}
    <p class="sc-hint" style="margin: 0;">${note}${ref !== null ? ' Referenzwerte: Richtwerte nach Shot Scope und Arccos.' : ''}</p>
  </article>
  ${pts.length ? `<div class="md-home-section">Runden (${pts.length})</div>
  <div class="md-home-stack">${list}</div>` : ''}`;
}

function roundsTrendSvg(rounds) {
  const pts = scoreTrendSeries(rounds);
  if (pts.length < 2) return '';
  const vals = pts.map(p => p.v);
  const { lo, hi, ticks } = scoreTrendScale(vals);
  const W = 320, H = 168, padL = 34, padR = 12, padT = 12, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  // v4.120.0: natürliche Achse (weniger über Par = weiter unten), wie Handicap-Prognose und Kennzahl-Verläufe
  const y = v => padT + ((hi - v) / (hi - lo)) * plotH;
  const x = i => padL + (pts.length === 1 ? plotW / 2 : (i * plotW) / (pts.length - 1));
  const xy = pts.map((p, i) => [x(i), y(p.v)]);
  const path = xy.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const n = pts.length, step = n <= 5 ? 1 : 2;
  const showX = i => i === n - 1 || (i % step === 0 && n - 1 - i >= step);
  const anyEst = pts.some(p => p.est);
  const last = xy[n - 1];
  const fmt = v => formatToPar(Math.round(v));
  return `<div>
    <div class="md-home-meta" style="margin-bottom: 0.25rem; display: flex; justify-content: space-between;"><span>Letzte ${n} Runden · über Par je 18 Loch</span><span>besser ↓</span></div>
    <svg class="sc-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score-Verlauf: ${pts.map(p => `${trendDayLabel(p.date)} ${fmt(p.v)}`).join(', ')}. Durchschnitt ${fmt(avg)}.">
      ${ticks.map(t => `<line x1="${padL}" y1="${y(t).toFixed(1)}" x2="${W - padR}" y2="${y(t).toFixed(1)}" stroke="var(--md-sys-color-outline-variant)" stroke-width="1" />
      <text x="${padL - 6}" y="${y(t).toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="10" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">${formatToPar(t)}</text>`).join('')}
      <line x1="${padL}" y1="${y(avg).toFixed(1)}" x2="${W - padR}" y2="${y(avg).toFixed(1)}" stroke="var(--md-sys-color-tertiary)" stroke-width="1.2" stroke-dasharray="4 3" />
      <path d="${path}" fill="none" stroke="var(--md-sys-color-primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      ${xy.map(([px, py], i) => pts[i].est
        ? `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="var(--md-sys-color-surface-container)" stroke="var(--md-sys-color-primary)" stroke-width="2" />`
        : `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="var(--md-sys-color-primary)" />`).join('')}
      <text x="${last[0].toFixed(1)}" y="${(last[1] - 8).toFixed(1)}" text-anchor="${n > 1 ? 'end' : 'middle'}" font-size="10.5" font-weight="800" fill="var(--md-sys-color-primary)">${fmt(pts[n - 1].v)}</text>
      ${pts.map((p, i) => showX(i) ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="var(--md-sys-color-on-surface-variant)">${trendDayLabel(p.date)}</text>` : '').join('')}
    </svg>
    <div class="md-home-meta"><span style="color: var(--md-sys-color-tertiary); font-weight: 700;">- - Ø ${fmt(avg)}</span> über Par${anyEst ? ' · ○ = 9-Loch-Runde, auf 18 Loch hochgerechnet' : ''}</div>
  </div>`;
}

function roundListItemHtml(r) {
  const st = computeRoundStats(r);
  const tb = st.played ? null : teamBallSummary(r);
  return `<button type="button" class="sc-round-item" onclick="setRoundsMode('detail', '${r.id}')">
    <span class="sc-round-score">${tb ? tb.strokes : st.strokes}<small>${tb ? `Team ${formatToPar(tb.toPar)}` : formatToPar(st.toPar)}</small></span>
    <span class="sc-round-main">
      <strong>${escRound(r.course)}</strong>
      ${typeof roundKindBadgeHtml === 'function' ? `<span class="rk-line">${roundKindBadgeHtml(r)}${r.title ? `<span class="rk-title">${escRound(r.title)}</span>` : ''}</span>` : ''}
      <span>${formatRoundDate(r.date)} · ${tb ? `${tb.played}/${r.holes} Loch` : st.played === r.holes ? `${r.holes} Loch` : `${st.played}/${r.holes} Loch`}${roundGameList(r).length ? ` · ${roundGameList(r).map(g => gameModeInfo(g.k).short).join(' + ')}` : st.puttHoles ? ` · ${st.putts} Putts` : ''}${typeof kdListBadge === 'function' ? kdListBadge(r) : ''}</span>
    </span>
    <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
  </button>`;
}

// Runden nach Jahr gruppiert: das neueste Jahr offen, ältere Jahre aufklappbar
function roundsByYearHtml(done, friendLists) {
  // Runden der Freunde (v4.199.0, js/round-share.js) nach Datum dazwischen; Zahlen im Jahreskopf bleiben deine
  const lists = friendLists && friendLists.length && typeof rsFeedMerge === 'function' ? friendLists : null;
  const allYears = done.map(r => r.date.slice(0, 4)).concat(lists ? lists.flatMap(l => l.rounds.map(x => String(x.date || '').slice(0, 4))).filter(y => /^\d{4}$/.test(y)) : []);
  const years = [...new Set(allYears)].sort().reverse();
  const forYear = (y) => (lists ? lists.map(l => ({ f: l.f, rounds: l.rounds.filter(x => String(x.date || '').startsWith(y)) })) : null);
  if (years.length < 2) return lists ? rsFeedMerge(done, lists).map(it => (it.me ? roundListItemHtml(it.r) : rsFeedItemHtml(it.f, it.x))).join('') : done.map(roundListItemHtml).join('');
  return years.map((y, idx) => {
    const rs = done.filter(r => r.date.startsWith(y));
    const full = rs.filter(r => r.holes === 18 && r.h.every(x => x.s !== null)).map(r => computeRoundStats(r).strokes);
    const best = full.length ? Math.min(...full) : null;
    const fl = forYear(y);
    const body = fl ? rsFeedMerge(rs, fl).map(it => (it.me ? roundListItemHtml(it.r) : rsFeedItemHtml(it.f, it.x))).join('') : rs.map(roundListItemHtml).join('');
    return `<details class="sc-year" ${idx === 0 ? 'open' : ''}>
      <summary><span>${y}</span><span class="sc-year-meta">${rs.length} ${rs.length === 1 ? 'Runde' : 'Runden'}${best !== null ? ` · beste 18 Loch: ${best}` : ''}</span><span class="material-symbols-rounded" aria-hidden="true">expand_more</span></summary>
      <div class="md-home-stack" style="gap: 0.5rem;">${body}</div>
    </details>`;
  }).join('');
}

// Play → Runde: neue Runde starten bzw. laufende fortsetzen
function renderRoundsStartHtml(active) {
  const top = active
    ? `<article class="md-home-card md-chal-promo" role="button" tabindex="0" onclick="setRoundsMode('play')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setRoundsMode('play');}">
        <div class="md-home-row">
          <span class="md-today-icon"><span class="material-symbols-rounded filled">sports_golf</span></span>
          <span class="md-today-text">
            <span class="md-today-label">Runde läuft · ${escRound(active.course)}</span>
            <span class="md-today-title">Weiter mit Loch ${active.cur + 1} von ${active.holes}</span>
          </span>
          <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
        </div>
      </article>`
    : `<article class="md-home-card rs-start">
        <button type="button" class="md-filled-btn" style="width: 100%; height: 3rem;" onclick="openNewRoundForm()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Neue Runde starten</span></button>
        <div class="rs-warm" role="group" aria-label="Warm-up vor der Runde">
          <span class="rs-warm-label"><span class="material-symbols-rounded" aria-hidden="true">timer</span>Aufwärmen</span>
          <button type="button" class="md-tonal-btn" onclick="startWarmupFromHome('quick5')">5 Min.</button>
          <button type="button" class="md-tonal-btn" onclick="startWarmupFromHome('round15')">15 Min.</button>
          <button type="button" class="md-tonal-btn" onclick="startWarmupFromHome('tournament45')">45 Min.</button>
        </div>
        ${hcpEditorOpen ? hcpEditorHtml() : hcpRowHtml()}
      </article>`;
  const last = finishedRounds()[0];
  const lastHtml = last ? `
    <div class="md-home-section">Zuletzt gespielt</div>
    <div class="md-home-stack">${roundListItemHtml(last)}</div>` : '';
  // v4.238.0: ein laufendes Aufwärmen zeigt die Trainings-Leiste unten – keine eigene Karte mehr
  // v4.240.0: Live-Runden von Golffreunden, bei denen ich mitspiele
  const liveHtml = typeof lvCardsHtml === 'function' ? lvCardsHtml() : '';
  return `${liveHtml}${top}${lastHtml}`;
}

/* Performance → Unterseite eines Bereichs (v4.158.0; vorher Reiter „Statistik“ seit v4.120.0).
   Zeitraum oben wählbar; jede Kennzahl mit Vergleich zur HCP-Klasse in Worten. */
let perfStatsRange = 'r10';

function perfStatsRanges() {
  const y = localDateKey().slice(0, 4);
  return [['r5', 'Letzte 5'], ['r10', 'Letzte 10'], ['year', y], ['all', 'Alle']];
}

function setPerfStatsRange(key) {
  perfStatsRange = perfStatsRanges().some(r => r[0] === key) ? key : 'r10';
  renderRoundsView();
}

function perfStatsRounds(done) {
  const y = localDateKey().slice(0, 4);
  if (perfStatsRange === 'r5') return { rounds: done.slice(0, 5), label: `Letzte ${Math.min(5, done.length)} ${done.length === 1 ? 'Runde' : 'Runden'}` };
  if (perfStatsRange === 'year') { const rs = done.filter(r => r.date.startsWith(y)); return { rounds: rs, label: `${rs.length} ${rs.length === 1 ? 'Runde' : 'Runden'} ${y}` }; }
  if (perfStatsRange === 'all') return { rounds: done, label: `Alle ${done.length} ${done.length === 1 ? 'Runde' : 'Runden'}` };
  return { rounds: done.slice(0, 10), label: `Letzte ${Math.min(10, done.length)} ${done.length === 1 ? 'Runde' : 'Runden'}` };
}

// Eine Kennzahl als Zeile: Wert, Klassen-Wert, Urteil in Worten. Öffnet den Verlauf.
function perfStatRowHtml(key, label, v, ctx, fmtOverride) {
  if (v === null || v === undefined) return '';
  const fmt = fmtOverride || (x => (ROUND_METRICS[key] && ROUND_METRICS[key].unit === 'pct' ? `${Math.round(x)} %` : formatDec(x)));
  const ref = ctx && ROUND_METRICS[key] ? hcpClassReference(ctx.cls, key) : null;
  const cmp = ref !== null ? compareToReference(key, v, ref) : null;
  const word = { better: 'besser', same: 'gleich', worse: 'schwächer' }[cmp];
  const sub = ref !== null ? `Klasse ${ctx.cls.n}: ${fmt(ref)}` : '';
  const inner = `<span class="ps-row-text"><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</span><b>${fmt(v)}</b>${word ? `<span class="pc-badge ${cmp === 'better' ? 'strong' : cmp === 'same' ? 'even' : 'weak'}">${word}</span>` : ''}`;
  return ROUND_METRICS[key]
    ? `<button type="button" class="ps-row" onclick="openRoundMetric('${key}')" aria-label="${escRound(`${label}: ${fmt(v)}${word ? `, ${word} als Handicap-Klasse ${ctx.cls.n}` : ''}`)} – Verlauf anzeigen">${inner}</button>`
    : `<div class="ps-row">${inner}</div>`;
}

// Zeilen und Zusatzblöcke eines Bereichs für dessen Unterseite (v4.157.0, seit v4.158.0 nur noch dort)
function perfAreaDetail(areaKey, agg, ctx, rounds) {
  if (areaKey === 'tee') {
    const fwMiss = agg.fwLeft + agg.fwRight;
    return {
      rows: [perfStatRowHtml('fw', 'Fairways', agg.fwPct, ctx), perfStatRowHtml('pen', 'Strafschläge pro Runde', agg.pen18, ctx)].join(''),
      extra: fwMiss >= 4 ? `<p class="ps-extra">Verfehlte Fairways: ${Math.round((agg.fwRight / fwMiss) * 100)} % rechts, ${Math.round((agg.fwLeft / fwMiss) * 100)} % links</p>` : ''
    };
  }
  if (areaKey === 'approach') {
    const miss = approachMissPattern(agg);
    return {
      rows: perfStatRowHtml('gir', 'Grüns getroffen', agg.girPct, ctx),
      extra: `${miss ? `<p class="ps-extra">Verfehlt meist ${miss.label.toLowerCase()} (${miss.pct} % der Fehlschläge)</p>` : ''}${approachBlockHtml(agg, rounds)}`
    };
  }
  if (areaKey === 'short') {
    return {
      rows: [perfStatRowHtml('ud', 'Up & Down', agg.udPct, ctx), perfStatRowHtml('scr', 'Scrambling', agg.scramblePct, ctx), agg.sandTry ? perfStatRowHtml('sand', 'Sand Save', (agg.sandOk / agg.sandTry) * 100, ctx) : ''].join(''),
      extra: sandBlockHtml(agg)
    };
  }
  return {
    rows: [perfStatRowHtml('putts', 'Putts pro Runde', agg.putts18, ctx), agg.threePutts18 !== null ? perfStatRowHtml('threePutts', '3-Putts pro Runde', agg.threePutts18, null) : ''].join(''),
    extra: puttDistBlockHtml(agg)
  };
}

function perfScoreCoachText(agg, t) {
  const item = t ? t.items.find(i => i.key === 'toPar') : null;
  if (item && item.better) return `Der Trend stimmt: ${item.now} statt ${item.before} zu Par pro Runde.`;
  if (item) return `Zuletzt ${item.now} statt ${item.before} zu Par pro Runde.`;
  if (agg.doubles18 !== null && agg.doubles18 >= 3) return `${coachFmt(agg.doubles18)} Doppel-Bogeys pro Runde. Nach einem Fehler lieber sicher zurück ins Spiel.`;
  // v4.144.0: der Coach sagt immer, wo du gerade stehst
  if (agg.toPar18 !== null && agg.toPar18 !== undefined) {
    const n = Math.round(agg.toPar18);
    return `Im Schnitt spielst du gerade ${n > 0 ? `${n} über Par` : n < 0 ? `${-n} unter Par` : 'Par'} pro Runde.`;
  }
  return '';
}

function perfScoreMixHtml(agg) {
  const m = agg.scoreMix;
  const total = m.birdie + m.par + m.bogey + m.double;
  if (!total) return '';
  const per = n => formatDec((n / total) * 18);
  const parts = [['birdie', 'Birdie+', m.birdie], ['par', 'Par', m.par], ['bogey', 'Bogey', m.bogey], ['double', 'Doppel+', m.double]];
  return `<div class="ps-mix">
    <div class="ps-mix-bar" role="img" aria-label="Pro Runde: ${parts.map(([, l, n]) => `${l} ${per(n)}`).join(', ')}">${parts.filter(x => x[2]).map(([k, , n]) => `<i class="mix-${k}" style="width: ${(n / total) * 100}%;"></i>`).join('')}</div>
    <div class="ps-mix-legend">${parts.map(([k, l, n]) => `<span><i class="mix-${k}"></i>${l} ${per(n)}</span>`).join('')}</div>
    <span class="sc-hint" style="margin: 0;">Löcher pro 18-Loch-Runde</span>
  </div>`;
}

// Hauptwert eines Bereichs für Diagramm und Kopf (v4.158.0)
const PERF_AREA_CHART = { score: 'toPar', tee: 'fw', approach: 'gir', short: 'ud', putting: 'putts' };

function perfDetailChartHtml(key, rounds) {
  const metric = PERF_AREA_CHART[key];
  // Diagramm von alt nach neu; Zeitraum wie oben gewählt
  const pts = roundMetricSeries(rounds.slice().reverse(), metric);
  if (!pts.length) return '<p class="sc-hint" style="margin: 0;">Für diesen Bereich hast du in diesem Zeitraum noch nichts eingetragen.</p>';
  const ctx = refContext();
  const ref = ctx ? hcpClassReference(ctx.cls, metric) : null;
  return metricTrendSvg(pts, metric, null, ref, ctx ? `Kl. ${ctx.cls.n}` : '', ctx ? `HCP-Klasse ${ctx.cls.n}` : '');
}

// Handicap-Seite: Prognose zum Ziel, Verlauf, Ziel ändern
function renderPerfHcpHtml() {
  const f = hcpForecastNow();
  if (typeof f.current !== 'number') {
    return `<article class="md-home-card">
      <div class="md-today-label">Handicap-Index</div>
      <p class="sc-hint" style="margin: 0;">Trag deinen Handicap-Index ein oder spiel ein paar Runden über 18 Loch, dann siehst du hier Verlauf und Prognose.</p>
      ${hcpEditorOpen ? hcpEditorHtml() : hcpRowHtml()}
    </article>`;
  }
  const txt = hcpForecastText(f);
  const ctx = typeof perfOverviewContext === 'function' ? perfOverviewContext(f) : {};
  const saving = ctx.saving && typeof f.goal === 'number' && f.status !== 'reached'
    ? `Halbierst du ${ctx.leakKey === 'putting' ? 'die 3-Putts' : 'die Strafschläge'}, sparst du rund ${formatDec(ctx.saving)} ${ctx.saving === 1 ? 'Schlag' : 'Schläge'} pro Runde.` : '';
  const chart = f.status !== 'need-data' ? hcpForecastChartSvg(f) : '';
  const basis = f.status === 'need-data' ? '' : `<p class="sc-hint" style="margin: 0;">Schätzung aus ${f.n} ${f.source === 'hi' ? 'Runden mit Handicap-Index' : 'Score-Differentials'} im letzten Jahr${f.currentFrom === 'user' ? ', ausgehend von deinem eingetragenen Index' : ''}. Je tiefer das Handicap, desto langsamer geht es meist.</p>`;
  const deltaChip = typeof ctx.hcpDelta === 'number' && Math.abs(ctx.hcpDelta) >= 0.1
    ? `<span class="pc-chip ${ctx.hcpDelta < 0 ? 'good' : 'bad'}">${ctx.hcpDelta < 0 ? '−' : '+'}${formatDec(Math.abs(ctx.hcpDelta))} seit ${ctx.since}</span>` : '';
  return `<article class="md-home-card pc-detail-head">
      <div class="md-today-label">Handicap-Index</div>
      <div class="pc-detail-val"><b>${formatHcp(f.current)}</b>${deltaChip}</div>
      ${typeof f.goal === 'number' ? `<div class="md-home-meta">Ziel ${formatHcp(f.goal)}${f.status === 'reached' ? ' · erreicht' : ''}</div>` : ''}
    </article>
    <article class="md-home-card ps-card">
      ${chart}
      <p class="pc-hcp-text"><strong>${escRound(txt.title)}.</strong> ${escRound(txt.text)}</p>
      ${saving ? `<p class="pc-hcp-text pc-hcp-saving"><span class="material-symbols-rounded" aria-hidden="true">savings</span><span>${escRound(saving)}</span></p>` : ''}
      ${basis}
    </article>
    <button type="button" class="md-tonal-btn pc-wide-btn" onclick="openProfile()"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>${typeof f.goal === 'number' ? 'Ziel-Handicap ändern' : 'Ziel-Handicap eintragen'}</span></button>
    ${typeof fsFlightCardHtml === 'function' ? fsFlightCardHtml('hcp') : ''}`;
}

/* Unterseite eines Bereichs (v4.158.0, vorher „Statistik“ mit allem untereinander): Kopf mit Niveau,
   Zeitraum, Verlauf des Hauptwerts, die Zahlen im Vergleich zur HCP-Klasse und darunter der Coach. */
function renderRoundStatsHtml() {
  const key = typeof perfDetailKey !== 'undefined' ? perfDetailKey : 'score';
  if (key === 'hcp') return renderPerfHcpHtml();
  const done = statRounds();
  if (!done.length) {
    return `<article class="md-home-card">
      <p class="sc-hint" style="margin: 0;">Noch keine Runden gespielt – nach deiner ersten Runde siehst du hier deine Zahlen.</p>
      <button type="button" class="md-filled-btn" style="width: 100%; height: 3rem;" onclick="openRoundsPage('auto')"><span class="material-symbols-rounded" style="font-size: 18px;">golf_course</span><span>Runde starten</span></button>
    </article>`;
  }
  const { rounds, label } = perfStatsRounds(done);
  const ctx = refContext();
  const chips = `<div class="ps-chips" role="group" aria-label="Zeitraum">${perfStatsRanges().map(([k, l]) => `<button type="button" class="md-filter-chip ${perfStatsRange === k ? 'selected' : ''}" aria-pressed="${perfStatsRange === k}" onclick="setPerfStatsRange('${k}')">${l}</button>`).join('')}</div>`;
  if (!rounds.length) {
    return `${chips}<article class="md-home-card"><p class="sc-hint" style="margin: 0;">In diesem Zeitraum gibt es noch keine Runden.</p></article>`;
  }
  const agg = computeRoundsAggregate(rounds);
  const t = coachTrendsNow();
  const area = PERF_AREAS.find(a => a.key === key);
  const coachP = typeof coachPlanTopicNow === 'function' ? coachPlanTopicNow() : null;
  const reco = typeof coachRecommendation === 'function' ? coachRecommendation() : null;
  const basis = `${label} · ${ctx ? `Vergleich mit HCP-Klasse ${ctx.cls.n} (${ctx.cls.range})` : 'Mit Handicap-Index siehst du den Vergleich zu deiner Klasse.'}`;
  let head, rows, extra = '', coachHtml = '';
  if (!area) {
    const best = rounds.filter(r => r.holes === 18 && r.h.every(x => x.s !== null)).map(r => computeRoundStats(r).strokes).sort((a, b) => a - b)[0];
    const v = agg.toPar18;
    head = `<div class="pc-detail-val"><b>${v === null || v === undefined ? '–' : formatToPar(Math.round(v))}</b><span>über Par pro Runde</span></div>`;
    rows = [perfStatRowHtml('toPar', 'Ø über Par', v, ctx, x => formatToPar(Math.round(x))),
      agg.doubles18 !== null && agg.doubles18 !== undefined ? perfStatRowHtml('doubles', 'Doppel-Bogeys pro Runde', agg.doubles18, null) : '',
      best !== undefined ? `<div class="ps-row"><span class="ps-row-text"><span>Beste Runde</span></span><b>${best}</b></div>` : ''].join('');
    extra = perfScoreMixHtml(agg);
    const txt = perfScoreCoachText(agg, t);
    coachHtml = txt ? perfCoachLineHtml(escRound(txt), 'Aktuell') : '';
  } else {
    const value = { fw: agg.fwPct, gir: agg.girPct, ud: agg.udPct, putts: agg.putts18 }[area.metric];
    const level = value === null || value === undefined ? null : hcpLevelForMetric(area.metric, value);
    const hi = typeof perfRefHcp === 'function' ? perfRefHcp() : null;
    const verdict = level !== null && hi !== null ? perfAreaVerdict(level, hi) : null;
    const v = verdict ? PERF_VERDICTS[verdict] : null;
    head = `<div class="pc-detail-val"><b>${value === null || value === undefined ? '–' : PERF_AREA_METRIC_TEXT[key](value)}</b>${v ? `<span class="pc-badge ${verdict}">${v.mark} ${v.label}</span>` : ''}</div>
      ${level !== null ? `<div class="md-home-meta">Niveau ≈ HCP ${Math.round(level)}</div>` : ''}`;
    const d = perfAreaDetail(key, agg, ctx, rounds);
    rows = d.rows;
    extra = d.extra || '';
    const isFocus = !!(coachP && coachP.topic === key);
    const said = typeof perfAreaCoachText === 'function' ? perfAreaCoachText(key, verdict, isFocus, coachProfile(rounds)) : '';
    const trend = t ? t.items.filter(i => i.topic === key || i.key === key) : [];
    const trendTxt = trend.length ? trend.map(i => `${i.title}: ${i.text}`).join(' ') : '';
    const leakKey = isFocus && coachP && coachP.leak ? coachP.leak.key : key;
    const btn = isFocus && reco && reco.prog && !reco.chal
      ? `<button type="button" class="md-filled-btn" style="width: 100%;" onclick="openCoachChallenge('${reco.chalKey}')"><span>${escRound(reco.prog.title)} starten</span></button>` : '';
    coachHtml = (said || trendTxt) ? `${perfCoachLineHtml(`${escRound(said)}${trendTxt ? `${said ? ' ' : ''}${escRound(trendTxt)}` : ''}`, isFocus ? 'Fokus' : area.label)}${btn}${typeof perfStrategyLinkHtml === 'function' ? perfStrategyLinkHtml(leakKey) : ''}` : '';
  }
  const tracked = agg.trackedHoles > 0;
  const sg = (key === 'tee' || key === 'approach') && tracked ? sgCardHtml(done) : '';
  const disp = key === 'tee' || key === 'approach' ? dispersionCardHtml(done) : '';
  return `
    <article class="md-home-card pc-detail-head">${head}</article>
    ${chips}
    <article class="md-home-card ps-card">
      ${perfDetailChartHtml(key, rounds)}
    </article>
    <article class="md-home-card ps-card">
      ${rows ? `<div class="ps-rows">${rows}</div>` : ''}
      ${extra}
      <p class="sc-hint" style="margin: 0;">${basis}</p>
    </article>
    ${typeof fsFlightCardHtml === 'function' ? fsFlightCardHtml(area ? key : 'score') : ''}
    ${coachHtml ? `<article class="md-home-card ps-card">${coachHtml}</article>` : ''}
    ${sg}${disp}`;
}

// Jahreswertung (v4.84.0): alle Runden mit Mitspielern eines Jahres – Sieg 1 Punkt, geteilt ½
function setStandingsYear(y) {
  roundsUi.year = y;
  renderRoundsView();
}

// Jahreswertung als Text (v4.88.0), z. B. für die WhatsApp-Gruppe
function yearStandingsText(y) {
  const medal = ['🥇', '🥈', '🥉'];
  const me = typeof myShareName === 'function' ? myShareName() : 'Ich';
  const lines = [`🏆 ${standingsTitle(y)}${y.span ? ` (${y.span})` : ''} · ${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'}`, ''];
  y.rows.forEach(x => {
    const pts = formatHalf(x.pts) || '0';
    lines.push(`${x.rank <= 3 && x.pts ? medal[x.rank - 1] : `${x.rank}.`} ${x.me ? me : x.name} – ${pts} ${pts === '1' ? 'Punkt' : 'Punkte'} (${x.rounds} ${x.rounds === 1 ? 'Spiel' : 'Spiele'}, ${x.w}–${x.h}–${x.l})`);
  });
  if (y.duels.length) {
    lines.push('', `${me === 'Ich' ? 'Meine Duelle' : `Duelle von ${me}`} (S–U–N): ${y.duels.map(d => `${d.name} ${d.w}–${d.h}–${d.l}`).join(' · ')}`);
  }
  lines.push('', 'Sieg = 1 Punkt, geteilt = ½, zu dritt Zweiter ½ · Golf Pocket Trainer');
  return lines.join('\n');
}

async function shareYearText(year) {
  const y = standingsFor(playedRounds(), year);
  if (!y.rounds) { showToast('Dafür gibt es noch keine Wertung.'); return; }
  const text = yearStandingsText(y);
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast('Wertung kopiert – einfach einfügen.');
  } catch (e) {
    showToast('Teilen ist auf diesem Gerät nicht möglich.');
  }
}

// Wertung für ein Jahr oder 'all' = Gesamtwertung über alle Jahre (v4.89.0)
function standingsFor(done, year) {
  if (year !== 'all') return yearStandings(done, String(year));
  const y = yearStandings(done, '');
  const years = standingsYears(done);
  y.span = years.length > 1 ? `${years[years.length - 1]}–${years[0]}` : (years[0] || '');
  return y;
}

function standingsTitle(y) {
  return y.year ? `Jahreswertung ${y.year}` : 'Jahreswertung gesamt';
}

const YEAR_FOLD_KEY = 'gpg_year_open';

function yearFoldOpen() {
  let v = null;
  try { v = localStorage.getItem(YEAR_FOLD_KEY); } catch (e) { v = null; }
  if (v === '1' || v === '0') return v === '1';
  // v4.215.0: zu Beginn zu – oben stehen schon Platz und Podest bzw. der gemeinsame Cup
  return false;
}

function setYearFoldOpen(on) {
  try { localStorage.setItem(YEAR_FOLD_KEY, on ? '1' : '0'); } catch (e) {}
}

// Jahreswertung auf der Seite Spielen → Cups; withAll: Auswahl „Gesamt“ (alle Jahre) anbieten
function yearStandingsHtml(done, withAll) {
  const years = standingsYears(done);
  if (!years.length) return '';
  const opts = withAll && years.length > 1 ? [...years, 'all'] : years;
  const year = opts.includes(roundsUi.year) ? roundsUi.year : years[0];
  const y = standingsFor(done, year);
  const rec = (d) => `${d.w}–${d.h}–${d.l}`;
  const medal = ['🥇', '🥈', '🥉'];
  // v4.183.0: aufklappbar; zu, wenn du in einem gemeinsamen Cup bist (bis du es selbst öffnest oder schließt)
  const me = y.rows.find(x => x.me);
  // v4.215.0: Platz nur im gemeinsamen Cup – sonst steht er schon groß darüber
  const sum = me && typeof inSharedCup === 'function' && inSharedCup() ? `Platz ${me.rank} · ${formatHalf(me.pts) || '0'} ${me.pts === 1 ? 'Punkt' : 'Punkte'}` : `${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'} · teilen`;
  return `<details class="md-home-card sc-year-fold" ${yearFoldOpen() ? 'open' : ''} ontoggle="setYearFoldOpen(this.open)">
      <summary><span class="sc-year-fold-title">Tabelle${year === 'all' ? ' gesamt' : ` ${year}`}</span><span class="sc-year-fold-sum">${sum}</span><span class="material-symbols-rounded" aria-hidden="true">expand_more</span></summary>
      ${opts.length > 1 ? `<div class="sc-chips" role="group" aria-label="Jahr wählen" style="justify-content: flex-start; flex-wrap: wrap;">${opts.map(v => `<button type="button" class="sc-chip ${v === year ? 'on' : ''}" aria-pressed="${v === year}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="setStandingsYear('${v}')">${v === 'all' ? 'Gesamt' : v}</button>`).join('')}</div>` : ''}
      <div class="md-today-label">${year === 'all' ? `Gesamt ${y.span}` : year} · ${y.rounds} ${y.rounds === 1 ? 'gewertetes Spiel' : 'gewertete Spiele'}</div>
      <div class="sc-table-wrap"><table class="sc-table sc-lb">
        <tr><th>#</th><th style="text-align: left;">Spieler</th><th>Spiele</th><th title="Siege – geteilt – Niederlagen">S–U–N</th><th>Punkte</th></tr>
        ${y.rows.map(x => `<tr${x.me ? ' class="me"' : ''}>
          <td>${x.rank <= 3 && x.pts ? medal[x.rank - 1] : x.rank}</td>
          <td style="text-align: left; overflow-wrap: anywhere;">${x.me ? '<b>Ich</b>' : escRound(x.name)}</td>
          <td>${x.rounds}</td>
          <td>${rec(x)}</td>
          <td><b>${formatHalf(x.pts) || '0'}</b></td>
        </tr>`).join('')}
      </table></div>
      <p class="sc-hint" style="margin: 0;">Sieg 1 Punkt · geteilt ½ · zu dritt Zweiter ½. Runden ohne Spielform zählen nach Stableford bzw. Brutto.</p>
      <div class="md-home-btns" style="flex-wrap: wrap;">
        <button type="button" class="md-filled-btn" style="flex: 2 1 auto;" onclick="shareYearImage('${year}')"><span class="material-symbols-rounded" style="font-size: 18px;">image</span><span>Als Bild teilen</span></button>
        <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="shareYearText('${year}')"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Als Text</span></button>
      </div>
    </details>`;
}

/* Spielen → Cups (v4.174.0; v4.159.0 „Saison-Cup“, davor „Rangliste“ seit v4.89.0): oben der Stand der laufenden Saison mit
   Podest und deinem Abstand, darunter die Tabelle je Jahr oder gesamt, die Cup-Sieger der Vorjahre und
   die Bilanz mit den Golffreunden. Gewertet wird jedes Spiel mit Mitspielern: Sieg 1 Punkt, geteilt ½, zu dritt Zweiter ½. */
function seasonCupHeroHtml(done) {
  const thisYear = localDateKey().slice(0, 4);
  const years = standingsYears(done);
  const year = years.includes(thisYear) ? thisYear : null;
  if (!year) {
    return `<article class="md-home-card cup-hero">
      <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">emoji_events</span>Jahreswertung ${thisYear}</div>
      <div class="cup-title">Die Saison ist noch offen</div>
      <p class="cup-text">Dein erstes Spiel mit Mitspielern in diesem Jahr eröffnet die Jahreswertung.</p>
      <button type="button" class="md-filled-btn" onclick="openRoundsPage('auto')"><span class="material-symbols-rounded" style="font-size: 18px;">golf_course</span><span>Runde starten</span></button>
    </article>`;
  }
  const y = standingsFor(done, year);
  const st = seasonCupStatus(y);
  const name = x => (x.me ? 'Ich' : escRound(x.name));
  const pts = p => `${formatHalf(p) || '0'} ${p === 1 ? 'Punkt' : 'Punkte'}`;
  const podium = y.rows.filter(x => x.rank <= 3 && x.pts > 0).slice(0, 3);
  const line = !st ? 'Du bist in dieser Saison noch nicht gewertet.'
    : st.leading ? (st.lead ? `Du führst mit ${pts(st.lead)} Vorsprung.` : 'Du führst – punktgleich nur nach Schnitt.')
    : st.shared ? 'Du teilst dir Platz 1.'
    // v4.215.0: punktgleich, aber hinten – vorher stand hier „Noch 0 Punkte bis Platz 1“
    : st.gap <= 0 ? 'Punktgleich mit Platz 1 – nur der Schnitt trennt euch.'
    : `Noch ${pts(st.gap)} bis Platz 1.`;
  return `<article class="md-home-card cup-hero">
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">emoji_events</span>Jahreswertung ${year}</div>
    ${st ? `<div class="cup-me"><b>Platz ${st.rank}</b><span>von ${st.of} · ${pts(st.pts)} · ${st.games} ${st.games === 1 ? 'Spiel' : 'Spiele'}</span></div>` : ''}
    <p class="cup-text">${line}</p>
    ${podium.length ? `<ol class="cup-podium">${podium.map(x => `<li class="${x.me ? 'me' : ''}"><span class="cup-medal">${['🥇', '🥈', '🥉'][x.rank - 1]}</span><span class="cup-name">${name(x)}</span><span class="cup-pts">${formatHalf(x.pts)}</span></li>`).join('')}</ol>` : ''}
  </article>`;
}

function seasonCupChampionsHtml(done) {
  const champs = seasonCupChampions(done, localDateKey().slice(0, 4));
  if (!champs.length) return '';
  return `<div class="md-home-section">Jahressieger</div>
    <article class="md-home-card cup-champs">
      ${champs.map(c => `<div class="cup-champ${c.me ? ' me' : ''}"><span class="cup-champ-year">${c.year}</span><span class="cup-champ-name">🏆 ${c.names.map(escRound).join(' & ')}</span><span class="cup-champ-pts">${formatHalf(c.pts)} P.</span></div>`).join('')}
    </article>`;
}

// Bist du in einem gemeinsamen Cup? Dann steht der Cup oben, die Jahreswertung nur als Tabelle darunter (v4.180.0)
function inSharedCup() {
  return typeof cupConfigured === 'function' && cupConfigured() && typeof loadCupStore === 'function' && loadCupStore().cups.length > 0;
}

function renderStandingsPageHtml() {
  const done = playedRounds();
  const table = yearStandingsHtml(done, true);
  const shared = inSharedCup();
  if (!table) {
    const cup = typeof cupCardHtml === 'function' ? cupCardHtml() : '';
    if (cup) cupMaybeAutoSync();
    if (shared) return cup;
    return `<article class="md-home-card cup-hero">
      <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">emoji_events</span>Cups</div>
      <div class="cup-title">Wer holt den Cup?</div>
      <p class="cup-text">Spiel eine Runde mit Mitspielern – jedes Spiel bringt Punkte: Sieg 1, geteilt ½, zu dritt Zweiter ½. Am Jahresende steht der Jahressieger fest.</p>
      <button type="button" class="md-filled-btn" onclick="openRoundsPage('auto')"><span class="material-symbols-rounded" style="font-size: 18px;">golf_course</span><span>Runde starten</span></button>
    </article>${cup}`;
  }
  const friends = typeof sortedFriends === 'function' ? sortedFriends() : [];
  const recs = friends.map(f => ({ f, fr: friendRecord(done, f.n) })).filter(x => x.fr.games.length);
  const rec = (x) => `${x.w}–${x.h}–${x.l}`;
  const sum = (x) => x.w + x.h + x.l;
  const friendsHtml = recs.length ? `<div class="md-home-section">Bilanz mit deinen Golffreunden</div>
    <article class="md-home-card">
      <div class="sc-table-wrap"><table class="sc-table sc-lb">
        <tr><th style="text-align: left;">Golffreund</th><th title="Du gegen ihn bzw. sie, alle Jahre: Siege – geteilt – Niederlagen">Duell</th><th title="Im selben Team, alle Jahre">Im Team</th></tr>
        ${recs.map(({ f, fr }) => `<tr onclick="openFriendRecord('${f.id}')" style="cursor: pointer;">
          <td style="text-align: left; overflow-wrap: anywhere;"><b>${escRound(f.n)}</b></td>
          <td class="${fr.total.vs.w > fr.total.vs.l ? 'sc-good' : fr.total.vs.l > fr.total.vs.w ? 'sc-bad' : ''}">${sum(fr.total.vs) ? rec(fr.total.vs) : '–'}</td>
          <td>${sum(fr.total.with) ? rec(fr.total.with) : '–'}</td>
        </tr>`).join('')}
      </table></div>
      <p class="sc-hint" style="margin: 0;">Alle Jahre, aus deiner Sicht.</p>
    </article>` : '';
  const cup = typeof cupCardHtml === 'function' ? cupCardHtml() : '';
  if (cup) cupMaybeAutoSync();
  // Im gemeinsamen Cup: kein großer Jahreswertungs-Kasten oben – die Tabelle unter dem Cup zeigt dasselbe
  if (shared) return `${cup}${table}${seasonCupChampionsHtml(done)}${friendsHtml}`;
  // v4.215.0: die Einladung zum gemeinsamen Cup steht unten, die eigene Saison bleibt zusammen
  return `${seasonCupHeroHtml(done)}${table}${seasonCupChampionsHtml(done)}${friendsHtml}${cup}`;
}

function openFriendRecord(id) {
  if (typeof friendOpenId !== 'undefined') friendOpenId = id;
  switchMainTab('friends');
}

// Activity → Runden: alle gespielten Runden nach Jahr, Import
function renderRoundLogHtml() {
  const done = playedRounds();
  const hasStandings = done.length && standingsYears(done).length;
  const list = done.length ? `${hasStandings ? `<button type="button" class="md-home-card md-standings-link" onclick="switchMainTab('standings')">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">emoji_events</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Spielen</span>
        <span class="md-today-title">Zu den Cups</span>
      </span>
      <span class="material-symbols-rounded" style="color: var(--md-sys-color-on-surface-variant);">chevron_right</span>
    </button>` : ''}
    <div class="md-home-section">Gespielte Runden (${done.length})</div>
    ${typeof rsFeedSwitchHtml === 'function' ? rsFeedSwitchHtml() : ''}
    <div class="md-home-stack">
      ${roundsByYearHtml(done, typeof rsFeedLists === 'function' ? rsFeedLists() : null)}
    </div>` : '';
  // Leerer Verlauf auf einem neuen Gerät (v4.186.0): Anmelden ist dann der naheliegende Weg zu den Runden
  const emptySignin = !done.length && typeof accountConfigured === 'function' && accountConfigured() && !accountSignedIn();
  const empty = done.length ? '' : `<article class="md-home-card">
      <div class="md-home-row">
        <span class="md-today-icon"><span class="material-symbols-rounded filled">history</span></span>
        <span class="md-today-text">
          <span class="md-today-label">Runden</span>
          <span class="md-today-title">Noch keine Runden gespeichert. Starte eine Runde unter Spielen.</span>
        </span>
      </div>
      ${emptySignin ? '<p class="sc-hint" style="margin: 0;">Neues Gerät? Melde dich an – dann kommen deine Runden aus deinem Konto.</p>' : ''}
      <button type="button" class="rl-import-link" onclick="triggerRoundsImport()"><span class="material-symbols-rounded" aria-hidden="true">upload_file</span><span>Runden aus ${roundImportAppsText().replace(' und ', ' oder ')}? Einbinden</span></button>
      <button type="button" class="md-filled-btn" style="width: 100%; height: 3rem;" onclick="openRoundsPage('auto')"><span class="material-symbols-rounded" style="font-size: 18px;">golf_course</span><span>Runde starten</span></button>
      ${emptySignin ? '<button type="button" class="md-outlined-btn" style="width: 100%; justify-content: center;" onclick="accountOpenFromHint(\'signin\')"><span class="material-symbols-rounded" style="font-size: 18px;">login</span><span>Anmelden</span></button>' : ''}
    </article>`;
  return `${empty}${list}
    <p class="sc-hint rl-foot">${typeof accountSignedIn === 'function' && accountSignedIn() ? 'In deinem Konto und im Backup enthalten.' : 'Nur auf diesem Gerät, im Backup enthalten.'}</p>`;
}

/* --- Runden importieren (v4.49.0): fügt Runden hinzu, ersetzt nichts --- */
function triggerRoundsImport() {
  const input = document.getElementById('roundsImportInput');
  if (!input) return;
  input.value = '';
  input.click();
}

function roundSignature(r) {
  return `${r.date}|${cleanCourseName(r.course).toLowerCase()}|${r.h.map(x => x.s ?? '-').join(',')}`;
}

function roundPlayedTotals(r) {
  const played = r.h.filter(x => x.s !== null);
  return { n: played.length, total: played.reduce((a, x) => a + x.s, 0) };
}

// Gleiche Runde: gleiches Datum, gleich viele gespielte Löcher, gleiche Schlagzahl
function findRoundToEnrich(rounds, date, n, total) {
  const hits = rounds.filter(r => r.date === date && r.status === 'done' && (() => {
    const t = roundPlayedTotals(r);
    return t.n === n && t.total === total;
  })());
  return hits.find(r => r.src === 'hole19') || hits[0] || null;
}

// Ergänzt nur leere Felder – eigene Einträge bleiben unverändert. Gibt true zurück, wenn sich etwas geändert hat.
function enrichScoredRound(target, src) {
  let changed = false;
  const sameHoles = src.h && src.h.length === target.h.length && target.h.every((x, i) => x.s === src.h[i].s);
  if (sameHoles) {
    const hadHoleStats = target.h.some(x => x.p !== null || x.fw !== null || x.sand !== null);
    target.h.forEach((x, i) => {
      const y = src.h[i];
      if (x.s === null) return;
      if (target.src === 'hole19' && !hadHoleStats && y.par && x.par !== y.par) { x.par = y.par; changed = true; }
      if (x.p === null && y.p !== null) { x.p = y.p; changed = true; }
      if (x.fw === null && y.fw !== null) { x.fw = y.fw; changed = true; }
      if (x.sand === null && y.sand !== null) { x.sand = y.sand; changed = true; }
      if (!hadHoleStats && !x.pen && y.pen) { x.pen = y.pen; changed = true; }
    });
    if (!target.si && src.si) { target.si = src.si; changed = true; }
    if (!target.len && src.len) { target.len = src.len; changed = true; }
  }
  if (src.ext) {
    const ext = { ...(target.ext || {}) };
    Object.keys(src.ext).forEach(k => { if (ext[k] == null) { ext[k] = src.ext[k]; changed = true; } });
    if (changed) target.ext = ext;
  }
  return changed;
}

// Nur Rundenwerte ergänzen (z. B. 1-Putt-Quote aus neueren Hole19-Mails): { date, holes, total, ext }
function sanitizeRoundEnrichments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isPlainObject).map(e => ({
    date: isValidIsoDate(e.date) ? e.date : null,
    n: sanitizeRoundInt(e.holes, 1, 18),
    total: sanitizeRoundInt(e.total, 1, 300),
    ext: sanitizeRoundExt(e.ext)
  })).filter(e => e.date && e.n && e.total && e.ext);
}

function importScoredRounds(payload) {
  const raw = isPlainObject(payload) && Array.isArray(payload.rounds) ? payload.rounds
    : isPlainObject(payload) && isPlainObject(payload.data) && Array.isArray(payload.data.rounds) ? payload.data.rounds : null;
  if (!raw || !isPlainObject(payload) || !BACKUP_APP_IDS.includes(payload.app)) return { error: 'Das ist keine Runden-Datei des Golf Pocket Trainers.' };
  const incoming = sanitizeScoredRounds(raw.map(r => (isPlainObject(r) ? { ...r, status: 'done' } : r)))
    .filter(r => r.h.some(x => x.s !== null));
  const enrichments = sanitizeRoundEnrichments(payload.enrich);
  const ids = new Set(scoredRounds.map(r => r.id));
  const sigs = new Set(scoredRounds.map(roundSignature));
  const added = [];
  const enriched = new Set();
  let skipped = 0;
  incoming.forEach(r => {
    const t = roundPlayedTotals(r);
    const match = findRoundToEnrich(scoredRounds, r.date, t.n, t.total);
    if (match) {
      if (enrichScoredRound(match, r)) enriched.add(match.id); else skipped++;
    } else if (ids.has(r.id) || sigs.has(roundSignature(r))) skipped++;
    else added.push(r);
  });
  enrichments.forEach(e => {
    const match = findRoundToEnrich([...scoredRounds, ...added], e.date, e.n, e.total);
    if (match && enrichScoredRound(match, { ext: e.ext })) enriched.add(match.id);
  });
  if (!added.length && !enriched.size) return { added: 0, enriched: 0, skipped };
  withXpFeedback(() => {
    scoredRounds = [...scoredRounds, ...added].slice(0, ROUNDS_MAX);
    // Als Training (Golf-Form, Serie, XP) zählen nur Runden aus dem laufenden Jahr – ältere Runden sind Historie
    const yearStart = `${localDateKey().slice(0, 4)}-01-01`;
    [...new Set(added.map(r => r.date))].filter(day => day >= yearStart).forEach(day => syncRoundCreditForDay(day, true));
    // Verlauf nach Datum ordnen, damit alte Runden keine neueren Einträge verdrängen
    activityLog.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    savePersistedState();
  }, () => [
    added.length ? `${added.length} ${added.length === 1 ? 'Runde' : 'Runden'} importiert ⛳` : '',
    enriched.size ? `${enriched.size} ${enriched.size === 1 ? 'Runde' : 'Runden'} ergänzt` : ''
  ].filter(Boolean).join(' · '));
  return { added: added.length, enriched: enriched.size, skipped };
}

function handleRoundsImportFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('Datei ist zu groß.'); return; }
  const reader = new FileReader();
  reader.onerror = () => showToast('Datei konnte nicht gelesen werden.');
  reader.onload = () => {
    let payload;
    try { payload = JSON.parse(String(reader.result)); } catch (e) { showToast('Keine gültige Runden-Datei (JSON nicht lesbar).'); return; }
    const res = importScoredRounds(payload);
    if (res.error) { showToast(res.error, 5000); return; }
    if (!res.added && !res.enriched) showToast(res.skipped ? 'Alle Runden aus der Datei sind schon vorhanden.' : 'Keine Runden in der Datei gefunden.', 4000);
    else if (res.skipped) setTimeout(() => showToast(`${res.skipped} Runden waren schon vorhanden und wurden übersprungen.`, 4000), 4300);
    updateMenuBadges();
    renderTodayShortcuts();
    // v4.212.0: Import liegt unter „Daten & Backup“ – ohne neue Runden bleibt man dort
    if (currentMainTab === 'data' && !res.added && !res.enriched) renderDataManageView();
    else setRoundsMode('list');
  };
  reader.readAsText(file);
}

function openDrillsForLeak(key) {
  currentDrillPlace = 'any';
  switchMainTab('drills');
  setTrainingFilter(key);
}
