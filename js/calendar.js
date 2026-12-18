/* Golf Pocket Trainer – Kalender (v4.80.0).
   Plans → Kalender: Monatsansicht mit den Einheiten der laufenden Challenge, gespielten Runden
   und selbst geplanten Terminen (Training, Runde, Turnier). Termine lassen sich wöchentlich
   wiederholen und als .ics in den Handy-Kalender übernehmen.
   Klassisches Skript (global), geladen vor js/app.js. Die reinen Funktionen oben sind getestet. */

const CAL_TYPES = {
  training: { label: 'Training', icon: 'fitness_center', defTitle: 'Training', minutes: 90 },
  round: { label: 'Runde', icon: 'golf_course', defTitle: 'Golfrunde', minutes: 270 },
  tournament: { label: 'Turnier', icon: 'emoji_events', defTitle: 'Turnier', minutes: 330 }
};
const CAL_MAX_EVENTS = 400;
const CAL_REPEAT_WEEKS = [0, 4, 8, 12];
const CAL_WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const CAL_WEEKDAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const CAL_MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const CAL_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const CAL_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
// Trainingsplan eines Termins (v4.82.0): dieselben Schlüssel wie der Check-in (js/checkin.js)
const CAL_PLAN_FOCUS = ['driver', 'irons', 'shortgame', 'putting', 'basics', 'shaping', 'course', 'fitness', 'mix'];
const CAL_PLAN_PLACES = ['both', 'range', 'green', 'home', 'gym'];
const CAL_PLAN_MINUTES = [15, 30, 45, 60, 90];
// Vorbereitung auf Runde/Turnier (v4.108.0): Zeitraum in Tagen und Einheiten pro Woche
const CAL_PREP_DAYS = [7, 14, 21];
const CAL_PREP_PER_WEEK = [2, 3, 4];
const CAL_PREP_PHASES = {
  tech: { label: 'Technik & Schwächen', short: 'Technik', desc: 'An deinen größten Hebeln arbeiten, solange noch Zeit ist' },
  short: { label: 'Kurzspiel & Putten', short: 'Kurzspiel', desc: 'Die letzte Woche gehört den Schlägen rund ums Grün' },
  final: { label: 'Locker bleiben', short: 'Locker', desc: 'Kurz, leicht, mit Platzstrategie – Kraft sparen für morgen' }
};
// Eigener Trainingsplan (v4.121.0): feste Wochentage über mehrere Wochen, ohne Termin, auch neben einer Challenge
const CAL_OWN_WEEKS = [2, 4, 6, 8];
const CAL_OWN_MAX_SLOTS = 4;
// Performance-Bereich → Fokus im Trainingsplan
const CAL_AREA_FOCUS = { tee: 'driver', approach: 'irons', short: 'shortgame', putting: 'putting' };

/* ---------- Reine Funktionen (ohne DOM, getestet) ---------- */

function calIsValidIso(v) {
  if (typeof v !== 'string' || !CAL_ISO_RE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function calIsoOf(dt) {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function calIsoAddDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return calIsoOf(new Date(y, m - 1, d + n));
}

// Montag = 0 … Sonntag = 6
function calWeekdayIdx(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}

// 'YYYY-MM' um delta Monate verschieben
function calShiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

// Alle Tage der Monatsansicht in ganzen Wochen (Montag bis Sonntag)
function calMonthGrid(monthKey) {
  const first = `${monthKey}-01`;
  const start = calIsoAddDays(first, -calWeekdayIdx(first));
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const last = `${monthKey}-${String(daysInMonth).padStart(2, '0')}`;
  const end = calIsoAddDays(last, 6 - calWeekdayIdx(last));
  const cells = [];
  for (let iso = start; iso <= end; iso = calIsoAddDays(iso, 1)) {
    cells.push({ iso, day: Number(iso.slice(8)), inMonth: iso.slice(0, 7) === monthKey });
  }
  return cells;
}

function calCleanText(v, max) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function sanitizePlannedEvents(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const ids = new Set();
  raw.forEach(e => {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return;
    if (typeof e.id !== 'string' || !/^e[a-z0-9]{1,30}$/.test(e.id) || ids.has(e.id)) return;
    if (!calIsValidIso(e.date) || !CAL_TYPES[e.type]) return;
    ids.add(e.id);
    out.push({
      id: e.id,
      date: e.date,
      time: typeof e.time === 'string' && CAL_TIME_RE.test(e.time) ? e.time : '',
      type: e.type,
      title: calCleanText(e.title, 60) || CAL_TYPES[e.type].defTitle,
      place: calCleanText(e.place, 60),
      note: calCleanText(e.note, 200),
      done: e.done === true,
      series: typeof e.series === 'string' && /^s[a-z0-9]{1,30}$/.test(e.series) ? e.series : '',
      plan: e.type === 'training' ? calSanitizePlan(e.plan) : null,
      prep: e.type === 'training' && typeof e.prep === 'string' && /^e[a-z0-9]{1,30}$/.test(e.prep) ? e.prep : '',
      own: e.type === 'training' && typeof e.own === 'string' && /^p[a-z0-9]{1,30}$/.test(e.own) ? e.own : ''
    });
  });
  return calSortEvents(out).slice(-CAL_MAX_EVENTS);
}

function calSanitizePlan(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const f = [...new Set(Array.isArray(raw.f) ? raw.f.filter(k => CAL_PLAN_FOCUS.includes(k)) : [])].slice(0, 2);
  if (!f.length) return null;
  return {
    f: f.includes('mix') ? ['mix'] : f,
    p: CAL_PLAN_PLACES.includes(raw.p) ? raw.p : 'both',
    m: CAL_PLAN_MINUTES.includes(raw.m) ? raw.m : 60
  };
}

/* Eigener Trainingsplan (v4.121.0): { id, name, f, weeks, slots: [{ wd, p, m }], start, free } oder null.
   wd: Wochentag (Montag = 0), je Wochentag höchstens eine Einheit. free: Challenge-Tage freihalten. */
function calSanitizeOwnPlan(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.id !== 'string' || !/^p[a-z0-9]{1,30}$/.test(raw.id) || !calIsValidIso(raw.start)) return null;
  const plan = calSanitizePlan({ f: raw.f, p: 'both', m: 60 });
  if (!plan) return null;
  const seen = new Set();
  const slots = (Array.isArray(raw.slots) ? raw.slots : []).filter(x => x && typeof x === 'object').map(x => ({
    wd: Number(x.wd),
    p: CAL_PLAN_PLACES.includes(x.p) ? x.p : 'both',
    m: CAL_PLAN_MINUTES.includes(x.m) ? x.m : 60
  })).filter(x => Number.isInteger(x.wd) && x.wd >= 0 && x.wd <= 6 && !seen.has(x.wd) && seen.add(x.wd)).slice(0, CAL_OWN_MAX_SLOTS);
  if (!slots.length) return null;
  return {
    id: raw.id,
    name: calCleanText(raw.name, 40),
    f: plan.f,
    weeks: CAL_OWN_WEEKS.includes(raw.weeks) ? raw.weeks : 4,
    slots: slots.sort((a, b) => a.wd - b.wd),
    start: raw.start,
    free: raw.free !== false
  };
}

/* Termine eines eigenen Plans: ab start (inklusive) für weeks Wochen an den Wochentagen der slots.
   blocked: Tage, die frei bleiben sollen (Challenge-Einheiten). Eine Einheit auf so einem Tag rutscht
   auf den nächsten freien Tag (höchstens 2 Tage später, innerhalb des Plans); geht das nicht, bleibt sie
   und ist als clash markiert. Ergebnis: [{ date, slot, week, clash }], ältestes zuerst. */
function calBuildOwnPlan(start, weeks, slots, blocked) {
  const block = new Set(blocked || []);
  const end = calIsoAddDays(start, weeks * 7);
  const used = new Set();
  const out = [];
  for (let d = start, i = 0; d < end; d = calIsoAddDays(d, 1), i++) {
    const slot = slots.findIndex(x => x.wd === calWeekdayIdx(d));
    if (slot < 0) continue;
    let date = d;
    let clash = false;
    if (block.has(d)) {
      const alt = [1, 2].map(n => calIsoAddDays(d, n)).find(x => x < end && !block.has(x) && !used.has(x) && !slots.some(s => s.wd === calWeekdayIdx(x)));
      if (alt) date = alt; else clash = true;
    }
    used.add(date);
    out.push({ date, slot, week: Math.floor(i / 7) + 1, clash });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/* Trainingsvorschlag aus der aktuellen Performance.
   areas: [{ key: 'tee'|'approach'|'short'|'putting', level: HCP-Niveau aus den Runden oder null,
             sg: Strokes Gained pro 18 Loch oder null, weeks: Trainingstage je Woche (älteste zuerst) }]
   hcp: eigener Handicap-Index oder null.
   Schwäche: Strokes Gained, sonst Abstand des Bereichs-Niveaus zum eigenen Handicap (4 HCP ≈ 1 Schlag).
   Dazu ein Aufschlag für Bereiche, die in den letzten 3 Wochen kaum trainiert wurden. */
/* lead (v4.203.0): Bereich, den der Coach gerade als größten Hebel sieht (coachPlanTopicNow) – steht dann
   vorne, damit Kalender und Coach-Fokus dasselbe sagen. Der zweite Bereich kommt wie bisher aus der Rangfolge. */
function calSuggestTraining(areas, hcp, lead) {
  const withLevel = areas.filter(a => typeof a.level === 'number');
  const allSg = areas.length > 0 && areas.every(a => typeof a.sg === 'number');
  const ref = typeof hcp === 'number' ? hcp
    : withLevel.length ? withLevel.reduce((x, a) => x + a.level, 0) / withLevel.length : null;
  const basis = allSg ? 'sg' : withLevel.length ? 'rounds' : 'training';
  const scored = areas.map((a, i) => {
    const recent = (a.weeks || []).slice(-3).reduce((x, n) => x + n, 0);
    const neglect = recent === 0 ? 0.6 : recent === 1 ? 0.3 : 0;
    let weak = 0;
    if (basis === 'sg') weak = -a.sg;
    else if (basis === 'rounds' && typeof a.level === 'number') weak = (a.level - ref) / 4;
    const total = (a.weeks || []).reduce((x, n) => x + n, 0);
    // Gleichstand: weniger trainierter Bereich zuerst, dann feste Reihenfolge
    return { key: a.key, weak: Math.round(weak * 100) / 100, neglect, recent, total, priority: weak + neglect, i };
  }).sort((a, b) => b.priority - a.priority || a.total - b.total || a.i - b.i);
  const led = lead ? scored.find(x => x.key === lead) : null;
  if (led) led.lead = true;
  const order = led ? [led].concat(scored.filter(x => x !== led)) : scored;
  const primary = order[0] || null;
  const second = order[1];
  const secondary = primary && second && second.priority > 0.25 && (led || second.priority >= primary.priority * 0.4) ? second : null;
  const keys = [primary, secondary].filter(Boolean).map(x => x.key);
  const focus = keys.map(k => CAL_AREA_FOCUS[k]).filter(Boolean);
  const greenOnly = keys.length && keys.every(k => k === 'short' || k === 'putting');
  const rangeOnly = keys.length && keys.every(k => k === 'tee' || k === 'approach');
  return {
    basis,
    ranked: scored,
    primary,
    secondary,
    plan: focus.length ? { f: focus, p: greenOnly ? 'green' : rangeOnly ? 'range' : 'both', m: 60 } : { f: ['mix'], p: 'both', m: 60 }
  };
}

/* Vorbereitung auf eine Runde oder ein Turnier (v4.108.0), rückwärts vom Termin geplant.
   eventDate: Tag des Termins, today: heute, days: Zeitraum (7/14/21), perWeek: Einheiten je Woche,
   weak: Trainingsplan für die Schwächen ({ f, p }), z. B. aus calSuggestTraining.
   Phasen nach Abstand zum Termin: mehr als 7 Tage Technik & Schwächen, ab 7 Tagen Kurzspiel & Putten,
   am Tag davor locker bleiben. Ergebnis: [{ date, phase, plan: { f, p, m } }], ältestes zuerst. */
function calBuildPrepPlan(eventDate, today, days, perWeek, weak) {
  const first = calIsoAddDays(eventDate, -Math.max(1, days));
  const start = first > today ? first : today;
  const dayBefore = calIsoAddDays(eventDate, -1);
  if (start > dayBefore) return [];
  let windowLen = 0;
  for (let d = start; d <= dayBefore; d = calIsoAddDays(d, 1)) windowLen++;
  const total = Math.min(windowLen, Math.max(1, Math.round(perWeek * windowLen / 7)));
  // Tag davor ist immer dabei, die übrigen Einheiten gleichmäßig davor verteilt
  const dates = [dayBefore];
  const span = windowLen - 1;
  const rest = Math.min(total - 1, span);
  for (let i = 0; i < rest; i++) dates.push(calIsoAddDays(start, Math.floor((i + 0.5) * span / rest)));
  dates.sort();
  const weakPlan = weak && Array.isArray(weak.f) && weak.f.length ? weak : { f: ['mix'], p: 'both' };
  let shortN = 0;
  return dates.map(date => {
    let before = 0;
    for (let d = date; d < eventDate; d = calIsoAddDays(d, 1)) before++;
    if (before <= 1) return { date, phase: 'final', plan: { f: ['course', 'putting'], p: 'green', m: 30 } };
    if (before <= 7) {
      const f = [['shortgame'], ['putting'], ['shortgame', 'putting']][shortN++ % 3];
      return { date, phase: 'short', plan: { f, p: 'green', m: 45 } };
    }
    return { date, phase: 'tech', plan: { f: weakPlan.f.slice(0, 2), p: weakPlan.p || 'both', m: 60 } };
  });
}

/* Rückblick nach einer Runde mit Vorbereitung (v4.110.0).
   round / base: { toPar18, fw, gir, ud, putts } – diese Runde und der Schnitt der Runden davor (base null: keine).
   focus: Bereiche, die in der Vorbereitung trainiert wurden ('tee' | 'approach' | 'short' | 'putting').
   done / total: geschaffte und geplante Einheiten.
   Spürbar: ab 1 Schlag (Score, Putts) bzw. 5 Prozentpunkten (Fairways, Grüns, Up & Down). */
const CAL_REVIEW_AREAS = [
  { key: 'tee', label: 'Abschlag', metric: 'fw', better: 'high', min: 5 },
  { key: 'approach', label: 'Annäherung', metric: 'gir', better: 'high', min: 5 },
  { key: 'short', label: 'Kurzspiel', metric: 'ud', better: 'high', min: 5 },
  { key: 'putting', label: 'Putten', metric: 'putts', better: 'low', min: 1 }
];

function calPrepReview(round, base, focus, done, total) {
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const dec = v => (Math.round(Math.abs(v) * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
  const areas = CAL_REVIEW_AREAS.map(a => {
    const after = round ? round[a.metric] : null;
    const before = base ? base[a.metric] : null;
    const delta = num(after) && num(before) ? after - before : null;
    const gain = delta === null ? null : a.better === 'high' ? delta : -delta;
    return { key: a.key, label: a.label, metric: a.metric, before: num(before) ? before : null, after: num(after) ? after : null, delta, trend: gain === null ? null : gain >= a.min ? 'up' : gain <= -a.min ? 'down' : 'same', focus: (focus || []).includes(a.key) };
  });
  const scoreDelta = round && base && num(round.toPar18) && num(base.toPar18) ? round.toPar18 - base.toPar18 : null;
  const focusUp = areas.filter(a => a.focus && a.trend === 'up');
  const focusDown = areas.filter(a => a.focus && a.trend === 'down');
  const list = xs => { const l = xs.map(a => a.label); return l.length > 1 ? `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}` : l[0]; };
  const verb = (xs, one, many) => (xs.length > 1 ? many : one);
  let tone, verdict;
  if (scoreDelta === null) {
    tone = 'neutral';
    verdict = 'Dein erstes Ergebnis mit Vorbereitung – ab der nächsten Runde kannst du vergleichen.';
  } else if (scoreDelta <= -1) {
    tone = 'good';
    verdict = `${dec(scoreDelta)} ${Math.round(Math.abs(scoreDelta) * 10) === 10 ? 'Schlag' : 'Schläge'} besser als dein Schnitt – die Vorbereitung hat sich gelohnt.`;
    if (focusUp.length) verdict += ` Besonders ${list(focusUp)} ${verb(focusUp, 'war', 'waren')} stärker als sonst.`;
  } else if (scoreDelta >= 1) {
    tone = 'bad';
    verdict = `${dec(scoreDelta)} ${Math.round(Math.abs(scoreDelta) * 10) === 10 ? 'Schlag' : 'Schläge'} über deinem Schnitt – nicht dein Tag.`;
    verdict += focusUp.length ? ` Aber ${list(focusUp)} ${verb(focusUp, 'war', 'waren')} besser als sonst – darauf kannst du aufbauen.` : focusDown.length ? ` Auch ${list(focusDown)} ${verb(focusDown, 'lief', 'liefen')} schlechter – schau dir die Runde in Ruhe an.` : '';
  } else {
    tone = 'neutral';
    verdict = 'Genau auf deinem Schnitt.';
    if (focusUp.length) verdict += ` ${list(focusUp)} ${verb(focusUp, 'war', 'waren')} aber besser als sonst.`;
  }
  if (total > 0 && done / total < 0.5) verdict += ` Du hast ${done} von ${total} Einheiten geschafft – plane nächstes Mal mehr Zeit ein.`;
  else if (total > 0 && done === total) verdict += ' Alle Einheiten geschafft – stark!';
  return { tone, verdict, scoreDelta, areas };
}

function calSortEvents(list) {
  return [...list].sort((a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99')));
}

// Termin plus wöchentliche Wiederholungen (weeks = Anzahl Wochen insgesamt, 0 = einmalig)
function calExpandSeries(base, weeks, makeId) {
  const n = Math.max(1, weeks || 1);
  const series = n > 1 ? `s${makeId()}` : '';
  return Array.from({ length: n }, (_, i) => ({ ...base, id: `e${makeId()}${i.toString(36)}`, date: calIsoAddDays(base.date, i * 7), series }));
}

function calIcsEscape(v) {
  return String(v).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
}

// Lange Zeilen nach RFC 5545 bei 73 Zeichen umbrechen
function calIcsFold(line) {
  const parts = [];
  let rest = line;
  while (rest.length > 73) { parts.push(rest.slice(0, 73)); rest = ` ${rest.slice(73)}`; }
  parts.push(rest);
  return parts.join('\r\n');
}

// items: { uid, date, time, minutes, title, place, note }; stamp: 'YYYYMMDDTHHMMSSZ'
function calIcsText(items, stamp) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Golf Pocket Trainer//Kalender//DE', 'CALSCALE:GREGORIAN'];
  items.forEach(it => {
    const d = it.date.replace(/-/g, '');
    lines.push('BEGIN:VEVENT', `UID:${it.uid}@golf-pocket-trainer`, `DTSTAMP:${stamp}`);
    if (it.time) {
      const [h, mi] = it.time.split(':').map(Number);
      const startMin = h * 60 + mi;
      const endMin = startMin + (it.minutes || 60);
      const endIso = calIsoAddDays(it.date, Math.floor(endMin / 1440));
      const hhmm = x => `${String(Math.floor((x % 1440) / 60)).padStart(2, '0')}${String(x % 60).padStart(2, '0')}00`;
      lines.push(`DTSTART:${d}T${hhmm(startMin)}`, `DTEND:${endIso.replace(/-/g, '')}T${hhmm(endMin)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${calIsoAddDays(it.date, 1).replace(/-/g, '')}`);
    }
    lines.push(`SUMMARY:${calIcsEscape(it.title)}`);
    if (it.place) lines.push(`LOCATION:${calIcsEscape(it.place)}`);
    if (it.note) lines.push(`DESCRIPTION:${calIcsEscape(it.note)}`);
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(calIcsFold).join('\r\n') + '\r\n';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calSanitizeOwnPlan, calBuildOwnPlan, calPrepReview, calBuildPrepPlan, calIsValidIso, calIsoAddDays, calWeekdayIdx, calShiftMonthKey, calMonthGrid, sanitizePlannedEvents, calSanitizePlan, calSuggestTraining, calExpandSeries, calIcsText, calIcsEscape, calIcsFold };
}

/* ---------- App-Teil ---------- */

let plannedEvents = [];   // { id, date, time, type, title, place, note, done, series }
let ownPlan = null;       // eigener Trainingsplan (calSanitizeOwnPlan)
let calendarUi = { month: '', sel: '', form: null, prep: null, own: null, more: '' };

function calNewId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function calDayLong(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${CAL_WEEKDAYS_LONG[dt.getDay()]}, ${d}. ${CAL_MONTHS[m - 1]}${y !== new Date().getFullYear() ? ` ${y}` : ''}`;
}

function calDayShort(iso) {
  return `${CAL_WEEKDAYS[calWeekdayIdx(iso)]} ${iso.slice(8)}.${iso.slice(5, 7)}.`;
}

function calRelLabel(iso) {
  const n = daysBetweenKeys(localDateKey(), iso);
  if (n === 0) return 'Heute';
  if (n === 1) return 'Morgen';
  if (n === -1) return 'Gestern';
  if (n > 1 && n < 7) return `in ${n} Tagen`;
  return calDayShort(iso);
}

// Einheiten der laufenden Challenge mit Datum. Pausiert: offene Einheiten so, als ginge es heute weiter.
function calendarChallengeItems() {
  if (challengeStatus === 'none') return [];
  const today = localDateKey();
  const paused = isChallengePaused();
  // Pause mit festem Ende (Turniervorbereitung): offene Einheiten ab dem Tag nach dem Termin
  const planned = paused && isValidIsoDate(challengePauseUntil) ? calIsoAddDays(challengePauseUntil, 1) : '';
  const resumeOn = planned && planned > today ? planned : today;
  const shift = paused && isValidIsoDate(challengePausedOn) ? Math.max(0, daysBetweenKeys(challengePausedOn, resumeOn)) : 0;
  return getChallengeSessions().map(s => {
    const done = completedChallengeDays.has(s.day);
    const doneOn = done && customChallenge ? customChallenge.doneOn[s.day] : '';
    const date = isValidIsoDate(doneOn) ? doneOn : getChallengeIsoForDay(challengeStartDate, s.day + (done ? 0 : shift));
    let title;
    if (s.custom) title = `${challengePlaceOf(s.place).label} · ${s.focus}`;
    else title = (s.levels[challengeLevel] || s.levels.beginner).title;
    return { kind: 'challenge', date, day: s.day, num: s.sessionNum, total: getChallengeSessions().length, title, duration: s.duration, done, paused: paused && !planned, overdue: !done && date < today };
  }).filter(x => x.date);
}

function roundStrokesInfo(r) {
  // Nur Team-Score: Schläge des Teams (v4.203.0)
  if (!r.h.some(x => x.s !== null) && typeof teamBallSummary === 'function') {
    const tb = teamBallSummary(r);
    if (tb && tb.played) return { strokes: tb.strokes, toPar: tb.toPar, holes: tb.played, team: true };
  }
  const played = r.h.filter(x => x.s !== null);
  const strokes = played.reduce((a, x) => a + x.s, 0);
  const par = played.reduce((a, x) => a + x.par, 0);
  return { strokes, toPar: strokes - par, holes: played.length };
}

// Alles im Zeitraum, nach Tag gruppiert
function calendarItemsInRange(from, to) {
  const map = new Map();
  const add = (date, item) => {
    if (!date || date < from || date > to) return;
    if (!map.has(date)) map.set(date, []);
    map.get(date).push(item);
  };
  calendarChallengeItems().forEach(c => add(c.date, c));
  plannedEvents.forEach(e => add(e.date, { kind: 'event', ev: e }));
  scoredRounds.forEach(r => {
    if (r.status === 'active') add(r.date, { kind: 'live', round: r });
    // v4.203.0: auch Runden nur mit Team-Score (Vierer, Greensome, Scramble) – wie im Verlauf
    else if (r.status === 'done' && roundPlayedHoles(r) > 0) add(r.date, { kind: 'played', round: r });
  });
  map.forEach(list => list.sort((a, b) => calItemSortKey(a).localeCompare(calItemSortKey(b))));
  return map;
}

function calItemSortKey(it) {
  if (it.kind === 'event') return `1${it.ev.time || '99:99'}`;
  if (it.kind === 'challenge') return '0';
  return '2';
}

// Tage mit Einträgen im Verlauf (Training, Drills, Check-in …)
function calendarActiveDays() {
  const set = new Set();
  activityLog.forEach(a => { const d = localDateKey(a.timestamp); if (d) set.add(d); });
  return set;
}

// Gespielte Runde am Tag eines geplanten Runden-/Turniertermins
function calPlayedRoundOn(date) {
  return scoredRounds.find(r => r.date === date && r.status === 'done' && roundPlayedHoles(r) > 0) || null;
}

function calEventIsDone(ev) {
  return ev.done || ((ev.type === 'round' || ev.type === 'tournament') && !!calPlayedRoundOn(ev.date));
}

function calDotClass(it) {
  if (it.kind === 'challenge') return `chal${it.done ? ' done' : ''}`;
  if (it.kind === 'event') return `${it.ev.type}${calEventIsDone(it.ev) ? ' done' : ''}`;
  return 'played';
}

/* ---------- Navigation ---------- */

// v4.214.0: Ändern, Handy-Kalender und Löschen stehen hinter „Mehr“ am Termin
function calendarToggleMore(id) {
  calendarUi.more = calendarUi.more === id ? '' : id;
  renderCalendarView();
}

function openCalendarAt(date) {
  const d = isValidIsoDate(date) ? date : localDateKey();
  calendarUi.sel = d;
  calendarUi.month = d.slice(0, 7);
  calendarUi.form = null;
  switchMainTab('calendar');
}

function calendarShiftMonth(delta) {
  calendarUi.month = calShiftMonthKey(calendarUi.month || localDateKey().slice(0, 7), delta);
  renderCalendarView();
}

function calendarGoToday() {
  const t = localDateKey();
  calendarUi.month = t.slice(0, 7);
  calendarUi.sel = t;
  renderCalendarView();
}

function calendarSelectDay(iso) {
  if (!isValidIsoDate(iso)) return;
  calendarUi.sel = iso;
  if (iso.slice(0, 7) !== calendarUi.month) calendarUi.month = iso.slice(0, 7);
  if (calendarUi.form && !calendarUi.form.id) calendarUi.form.date = iso;
  renderCalendarView();
}

/* ---------- Termin anlegen / bearbeiten ---------- */

function openCalendarForm(type, date) {
  const t = CAL_TYPES[type] ? type : 'training';
  const d = isValidIsoDate(date) ? date : (calendarUi.sel || localDateKey());
  calendarUi.prep = null;
  calendarUi.own = null;
  calendarUi.form = { id: null, type: t, date: d, time: '', title: '', place: '', note: '', repeat: 0, plan: null, planOff: false };
  if (t === 'training') calendarUi.form.plan = calTrainingSuggestion().res.plan;
  calendarUi.sel = d;
  calendarUi.month = d.slice(0, 7);
  renderCalendarView();
  calFocusForm();
}

function editCalendarEvent(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (!ev) return;
  calendarUi.form = { id: ev.id, type: ev.type, date: ev.date, time: ev.time, title: ev.title === CAL_TYPES[ev.type].defTitle ? '' : ev.title, place: ev.place, note: ev.note, repeat: 0, plan: ev.plan ? { ...ev.plan, f: ev.plan.f.slice() } : null, planOff: ev.type === 'training' && !ev.plan };
  renderCalendarView();
  calFocusForm();
}

function calFocusForm() {
  const card = document.getElementById('calFormCard');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeCalendarForm() {
  calendarUi.form = null;
  renderCalendarView();
}

function setCalendarFormField(field, value) {
  const f = calendarUi.form;
  if (!f) return;
  if (field === 'type') {
    f.type = CAL_TYPES[value] ? value : 'training';
    if (f.type === 'training' && !f.plan && !f.planOff) f.plan = calTrainingSuggestion().res.plan;
    renderCalendarView();
    return;
  }
  if (field === 'repeat') { f.repeat = CAL_REPEAT_WEEKS.includes(Number(value)) ? Number(value) : 0; renderCalendarView(); return; }
  if (field === 'place' || field === 'title' || field === 'note' || field === 'time' || field === 'date') f[field] = String(value || '');
}

function saveCalendarForm() {
  const f = calendarUi.form;
  if (!f) return;
  if (!isValidIsoDate(f.date)) { showToast('Bitte ein Datum wählen.'); return; }
  if (f.time && !CAL_TIME_RE.test(f.time)) { showToast('Uhrzeit bitte als HH:MM.'); return; }
  const base = {
    date: f.date,
    time: f.time || '',
    type: f.type,
    title: calCleanText(f.title, 60) || CAL_TYPES[f.type].defTitle,
    place: calCleanText(f.place, 60),
    note: calCleanText(f.note, 200),
    done: false,
    plan: null
  };
  if (f.type === 'training' && f.plan && !f.planOff) {
    base.plan = calSanitizePlan(f.plan);
    if (base.plan) {
      if (!calCleanText(f.title, 60)) base.title = `Training: ${checkinFocusLabel(base.plan.f)}`.slice(0, 60);
      if (!base.place) base.place = (CHECKIN_PLACES.find(x => x.key === base.plan.p) || CHECKIN_PLACES[0]).label;
    }
  }
  if (f.id) {
    const ev = plannedEvents.find(e => e.id === f.id);
    if (!ev) { closeCalendarForm(); return; }
    Object.assign(ev, base, { done: ev.done && ev.date === base.date });
    // Challenge ist für diesen Termin pausiert: Ende mitverschieben
    if (isChallengePaused() && challengePauseFor === ev.id) challengePauseUntil = ev.date;
    showToast('Termin gespeichert.');
  } else {
    const created = calExpandSeries(base, f.repeat, calNewId);
    if (plannedEvents.length + created.length > CAL_MAX_EVENTS) { showToast(`Höchstens ${CAL_MAX_EVENTS} Termine – lösche zuerst alte.`, 3200); return; }
    plannedEvents.push(...created);
    showToast(created.length > 1 ? `${created.length} Termine geplant – jede Woche bis ${calDayShort(created[created.length - 1].date)}` : `${CAL_TYPES[f.type].label} am ${calDayShort(f.date)} geplant.`, 3200);
  }
  plannedEvents = calSortEvents(plannedEvents);
  calendarUi.sel = f.date;
  calendarUi.month = f.date.slice(0, 7);
  calendarUi.form = null;
  savePersistedState();
  renderCalendarView();
}

function deleteCalendarEvent(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (!ev) return;
  if (!window.confirm(`„${ev.title}“ am ${calDayShort(ev.date)} löschen?`)) return;
  const later = ev.series ? plannedEvents.filter(e => e.series === ev.series && e.id !== ev.id && e.date > ev.date) : [];
  const alsoLater = later.length && window.confirm(`Auch die ${later.length} weiteren Termine dieser Serie löschen?`);
  const prepOpen = calPrepSessions(ev.id).filter(e => !e.done);
  const alsoPrep = prepOpen.length && window.confirm(`Auch die ${prepOpen.length} offenen Vorbereitungs-Einheiten löschen?`);
  const drop = new Set([ev.id, ...(alsoLater ? later.map(e => e.id) : []), ...(alsoPrep ? prepOpen.map(e => e.id) : [])]);
  plannedEvents = plannedEvents.filter(e => !drop.has(e.id));
  if (calendarUi.form && drop.has(calendarUi.form.id)) calendarUi.form = null;
  savePersistedState();
  calEndChallengePauseFor(ev.id);
  renderCalendarView();
  renderTodayShortcuts();
}

function toggleCalendarEventDone(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (!ev) return;
  ev.done = !ev.done;
  savePersistedState();
  renderCalendarView();
  renderTodayShortcuts();
  if (ev.done) showToast(`${ev.title} erledigt ✓`);
}

// Geplante Runde/Turnier: Scorekarte mit dem Platz des Termins öffnen
// Löcher für einen Platz aus dem Termin (v4.203.0): 9-Loch-Platz 9, eigener Platz wie gespeichert, sonst 18
function calHolesForPlace(place) {
  const pre = typeof presetFor === 'function' ? presetFor(place) : null;
  if (pre) return pre.loop9 ? 9 : 18;
  const own = (typeof savedCourses !== 'undefined' ? savedCourses : []).find(c => c.name.toLowerCase() === String(place).trim().toLowerCase());
  return own ? own.holes : null;
}

function startRoundFromEvent(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (activeScoredRound()) { openRoundsPage('play'); return; }
  openNewRoundForm();
  if (ev && ev.place && roundsUi.form) {
    roundsUi.form.course = ev.place;
    const holes = calHolesForPlace(ev.place);
    if (holes) roundsUi.form.holes = holes;
    renderRoundsView();
  }
}

function openCalendarChallenge(day) {
  switchMainTab('challenge');
  if (challengeStatus !== 'none' && !isChallengePaused()) selectChallengeDay(day);
}

function openCalendarRound(id) {
  setRoundsMode('detail', id);
}

/* ---------- Vorbereitung auf Runde/Turnier (v4.108.0) ---------- */

// Trainingseinheiten, die zur Vorbereitung eines Termins gehören, ältestes zuerst
function calPrepSessions(eventId) {
  return plannedEvents.filter(e => e.type === 'training' && e.prep === eventId).sort((a, b) => a.date.localeCompare(b.date));
}

// Kommende Runden und Turniere (ab morgen, 10 Wochen), für die man sich vorbereiten kann
function calPrepCandidates() {
  const today = localDateKey();
  const limit = calIsoAddDays(today, 70);
  return plannedEvents.filter(e => (e.type === 'round' || e.type === 'tournament') && e.date > today && e.date <= limit && !calEventIsDone(e));
}

function calDaysUntil(iso) {
  return daysBetweenKeys(localDateKey(), iso);
}

function openPrepForm(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (!ev) return;
  const left = calDaysUntil(ev.date);
  calendarUi.form = null;
  calendarUi.own = null;
  calendarUi.prep = { id, days: left > 14 ? 21 : left > 7 ? 14 : 7, perWeek: 3, pauseChal: calPrepCanPauseChallenge(), skipOwn: true };
  if (currentMainTab !== 'calendar') switchMainTab('calendar');
  else renderCalendarView();
  const card = document.getElementById('calPrepForm');
  if (card) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
}

// Challenge für die Vorbereitung pausierbar: läuft oder ist schon für einen Termin pausiert (nicht von Hand)
function calPrepCanPauseChallenge() {
  return challengeStatus === 'active' || (isChallengePaused() && !!challengePauseUntil);
}

function togglePrepSkipOwn() {
  if (!calendarUi.prep) return;
  calendarUi.prep.skipOwn = !calendarUi.prep.skipOwn;
  renderCalendarView();
}

function togglePrepPauseChallenge() {
  if (!calendarUi.prep) return;
  calendarUi.prep.pauseChal = !calendarUi.prep.pauseChal;
  renderCalendarView();
}

// Termin weg oder Plan gelöscht: eine Pause für diesen Termin endet sofort
function calEndChallengePauseFor(eventId) {
  if (!isChallengePaused() || !challengePauseFor || challengePauseFor !== eventId) return;
  resumeChallenge(true);
  showToast(`${challengeDisplayName()} läuft wieder.`, 3000);
}

function closePrepForm() {
  calendarUi.prep = null;
  renderCalendarView();
}

function setPrepField(field, value) {
  const f = calendarUi.prep;
  if (!f) return;
  const n = Number(value);
  if (field === 'days' && CAL_PREP_DAYS.includes(n)) f.days = n;
  if (field === 'perWeek' && CAL_PREP_PER_WEEK.includes(n)) f.perWeek = n;
  renderCalendarView();
}

function calPrepPreview() {
  const f = calendarUi.prep;
  const ev = f && plannedEvents.find(e => e.id === f.id);
  if (!ev) return null;
  const sug = calTrainingSuggestion();
  return { ev, sug, list: calBuildPrepPlan(ev.date, localDateKey(), f.days, f.perWeek, sug.res.plan) };
}

function savePrepPlan() {
  const pv = calPrepPreview();
  if (!pv || !pv.list.length) { closePrepForm(); return; }
  const { ev, list } = pv;
  const old = calPrepSessions(ev.id).filter(e => !e.done);
  if (plannedEvents.length - old.length + list.length > CAL_MAX_EVENTS) { showToast(`Höchstens ${CAL_MAX_EVENTS} Termine – lösche zuerst alte.`, 3200); return; }
  const ownSkip = calendarUi.prep.skipOwn ? calOwnSessionsBetween(list[0].date, ev.date) : [];
  const drop = new Set([...old, ...ownSkip].map(e => e.id));
  plannedEvents = plannedEvents.filter(e => !drop.has(e.id));
  const kind = CAL_TYPES[ev.type].label;
  list.forEach((x, i) => {
    const plan = calSanitizePlan(x.plan);
    plannedEvents.push({
      id: `e${calNewId()}${i.toString(36)}`,
      date: x.date,
      time: '',
      type: 'training',
      title: `${CAL_PREP_PHASES[x.phase].label}`.slice(0, 60),
      place: (CHECKIN_PLACES.find(p => p.key === plan.p) || CHECKIN_PLACES[0]).label,
      note: `Vorbereitung auf ${ev.title} (${kind}) am ${calDayShort(ev.date)}`.slice(0, 200),
      done: false,
      series: '',
      plan,
      prep: ev.id
    });
  });
  plannedEvents = calSortEvents(plannedEvents);
  const pauseChal = calendarUi.prep.pauseChal && calPrepCanPauseChallenge();
  if (pauseChal) {
    const until = isChallengePaused() && challengePauseUntil > ev.date ? challengePauseUntil : ev.date;
    pauseChallengeUntil(until, until === ev.date ? ev.id : challengePauseFor);
    updateChallengeMenuBadge();
  }
  calendarUi.prep = null;
  calendarUi.sel = list[0].date;
  calendarUi.month = list[0].date.slice(0, 7);
  savePersistedState();
  renderCalendarView();
  renderTodayShortcuts();
  showToast(`${list.length} Einheiten bis ${ev.title} geplant${pauseChal ? ' – Challenge pausiert bis danach' : ''}${ownSkip.length ? ` – ${ownSkip.length} ${ownSkip.length === 1 ? 'Einheit deines Plans entfällt' : 'Einheiten deines Plans entfallen'}` : ''} 💪`, 3600);
  const card = document.getElementById('calPrepCard-' + ev.id);
  if (card) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30);
}

// Offene Einheiten eines Vorbereitungsplans löschen (erledigte bleiben im Kalender)
function deletePrepPlan(eventId) {
  const open = calPrepSessions(eventId).filter(e => !e.done);
  if (!open.length) return;
  if (!window.confirm(`Vorbereitungsplan löschen? Die ${open.length} offenen Einheiten werden aus dem Kalender entfernt.`)) return;
  const drop = new Set(open.map(e => e.id));
  plannedEvents = plannedEvents.filter(e => !drop.has(e.id));
  savePersistedState();
  calEndChallengePauseFor(eventId);
  renderCalendarView();
  renderTodayShortcuts();
}

/* ---------- Rückblick nach der Runde (v4.110.0) ---------- */
const CAL_FOCUS_AREA = { driver: 'tee', irons: 'approach', shaping: 'approach', shortgame: 'short', putting: 'putting' };
const CAL_REVIEW_DAYS = 30;   // so lange steht der Rückblick im Kalender
const CAL_REVIEW_TODAY_DAYS = 3; // so lange erinnert „Heute“ daran

function calReviewMetrics(agg) {
  return { toPar18: agg.toPar18, fw: agg.fwPct, gir: agg.girPct, ud: agg.udPct, putts: agg.putts18 };
}

// Gespielte oder vergangene Runden/Turniere mit Vorbereitungsplan (neueste zuerst)
function calReviewEvents(days = CAL_REVIEW_DAYS) {
  const today = localDateKey();
  const from = calIsoAddDays(today, -days);
  return plannedEvents.filter(e => (e.type === 'round' || e.type === 'tournament') && e.date >= from && e.date <= today && calPrepSessions(e.id).length)
    .filter(e => e.date < today || calPlayedRoundOn(e.date))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function calReviewData(ev) {
  const round = calPlayedRoundOn(ev.date);
  const sessions = calPrepSessions(ev.id);
  const done = sessions.filter(e => e.done);
  const minutes = done.reduce((a, e) => a + (e.plan ? e.plan.m : 0), 0);
  const focus = [...new Set(sessions.flatMap(e => (e.plan ? e.plan.f : [])).map(k => CAL_FOCUS_AREA[k]).filter(Boolean))];
  if (!round) return { ev, round: null, done: done.length, total: sessions.length, minutes, focus };
  const baseRounds = statRounds().filter(r => r.date < ev.date).slice(0, 5);
  const now = calReviewMetrics(computeRoundsAggregate([round]));
  const base = baseRounds.length ? calReviewMetrics(computeRoundsAggregate(baseRounds)) : null;
  const st = computeRoundStats(round);
  return { ev, round, st, now, base, baseN: baseRounds.length, done: done.length, total: sessions.length, minutes, focus, review: calPrepReview(now, base, focus, done.length, sessions.length) };
}

// Runde für einen vergangenen Termin nachtragen: Scorekarte mit Datum und Platz des Termins
function calEnterRoundForEvent(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (activeScoredRound()) { openRoundsPage('play'); return; }
  openNewRoundForm();
  if (ev && roundsUi.form) {
    roundsUi.form.date = ev.date;
    if (ev.place) {
      roundsUi.form.course = ev.place;
      const holes = calHolesForPlace(ev.place);
      if (holes) roundsUi.form.holes = holes;
    }
    renderRoundsView();
  }
}

function openPrepReview(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (!ev) return;
  calendarUi.prep = null;
  calendarUi.form = null;
  if (currentMainTab !== 'calendar') switchMainTab('calendar'); else renderCalendarView();
  const card = document.getElementById('calReview-' + id);
  if (card) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
}

function calReviewCardHtml(ev) {
  const d = calReviewData(ev);
  const t = CAL_TYPES[ev.type];
  const prepLine = `${d.done} von ${d.total} ${d.total === 1 ? 'Einheit' : 'Einheiten'} geschafft${d.minutes ? ` · ${d.minutes} Min. Training` : ''}`;
  const head = `<div class="cal-prep-target">
      <span class="md-today-icon cal-today-icon ${ev.type}" aria-hidden="true"><span class="material-symbols-rounded filled">${t.icon}</span></span>
      <span class="cal-up-text"><strong>Rückblick: ${escRound(ev.title)}</strong><span>${t.label} · ${calDayShort(ev.date)}</span></span>
    </div>`;
  if (!d.round) {
    return `<article id="calReview-${ev.id}" class="md-home-card cal-review">
      ${head}
      <p class="cal-review-verdict">Wie lief's? Trag deine Runde ein – dann siehst du, ob sich die Vorbereitung gelohnt hat.</p>
      <span class="cal-review-prep"><span class="material-symbols-rounded" aria-hidden="true">model_training</span>${prepLine}</span>
      <div class="cal-prep-actions"><button type="button" class="md-filled-btn" onclick="calEnterRoundForEvent('${ev.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Runde eintragen</span></button></div>
    </article>`;
  }
  const { st, review, base, baseN } = d;
  const fmt = (a, v) => (v === null ? '–' : formatMetric(a.metric, v));
  const arrow = { up: ['north_east', 'besser'], down: ['south_east', 'schlechter'], same: ['east', 'gleich'] };
  return `<article id="calReview-${ev.id}" class="md-home-card cal-review ${review.tone}">
    ${head}
    <div class="cal-review-score">
      <div><b>${formatToPar(st.toPar)}</b><span>Diese Runde · ${st.strokes} Schläge${st.played < d.round.holes ? `, ${st.played} Loch` : ''}</span></div>
      <div><b>${base ? formatMetric('toPar', base.toPar18) : '–'}</b><span>${base ? `Ø vorher · ${baseN} ${baseN === 1 ? 'Runde' : 'Runden'}` : 'noch kein Vergleich'}</span></div>
      ${review.scoreDelta !== null ? `<div class="cal-review-delta ${review.tone}"><b>${formatSigned(review.scoreDelta)}</b><span>Unterschied auf 18 Loch</span></div>` : ''}
    </div>
    <p class="cal-review-verdict">${escRound(review.verdict)}</p>
    <div class="cal-review-areas" role="table" aria-label="Bereiche: vorher und bei dieser Runde">
      <div class="cal-review-row head" role="row"><span role="columnheader">Bereich</span><span role="columnheader">Vorher</span><span role="columnheader">Jetzt</span><span role="columnheader"><span class="sr-only">Veränderung</span></span></div>
      ${review.areas.map(a => `<div class="cal-review-row ${a.trend || ''}" role="row">
        <span role="cell">${a.label}${a.focus ? ' <em>trainiert</em>' : ''}</span>
        <span role="cell">${fmt(a, a.before)}</span>
        <span role="cell"><strong>${fmt(a, a.after)}</strong></span>
        <span role="cell">${a.trend ? `<span class="material-symbols-rounded" aria-label="${arrow[a.trend][1]}">${arrow[a.trend][0]}</span>` : ''}</span>
      </div>`).join('')}
    </div>
    <span class="cal-review-prep"><span class="material-symbols-rounded" aria-hidden="true">model_training</span>${prepLine}</span>
    <div class="cal-prep-actions">
      <button type="button" class="md-text-btn" onclick="openCalendarRound('${d.round.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Runde ansehen</span></button>
    </div>
  </article>`;
}

// Info für eine Einheit: zu welchem Termin, Nummer im Plan
function calPrepInfo(ev) {
  if (!ev || !ev.prep) return null;
  const target = plannedEvents.find(e => e.id === ev.prep);
  if (!target) return null;
  const list = calPrepSessions(ev.prep);
  return { target, num: list.findIndex(e => e.id === ev.id) + 1, total: list.length };
}

function calPrepFormHtml() {
  const pv = calPrepPreview();
  if (!pv) return '';
  const { ev, sug, list } = pv;
  const f = calendarUi.prep;
  const left = calDaysUntil(ev.date);
  const t = CAL_TYPES[ev.type];
  const weakTxt = checkinFocusLabel(sug.res.plan.f);
  const basis = sug.res.basis === 'sg' ? 'den Strokes Gained deiner getrackten Schläge' : sug.res.basis === 'rounds' ? (sug.rounds === 1 ? 'deiner letzten Runde' : `deinen letzten ${sug.rounds} Runden`) : 'deinem Training der letzten Wochen';
  const old = calPrepSessions(ev.id).filter(e => !e.done).length;
  return `<article id="calPrepForm" class="md-home-card cal-form cal-prep-form">
    <div class="cal-form-head">
      <strong>Vorbereitung planen</strong>
      <button type="button" class="md-icon-btn" aria-label="Schließen" onclick="closePrepForm()"><span class="material-symbols-rounded">close</span></button>
    </div>
    <div class="cal-prep-target">
      <span class="md-today-icon cal-today-icon ${ev.type}" aria-hidden="true"><span class="material-symbols-rounded filled">${t.icon}</span></span>
      <span class="cal-up-text"><strong>${escRound(ev.title)}</strong><span>${t.label} · ${calDayLong(ev.date)} · in ${left} ${left === 1 ? 'Tag' : 'Tagen'}</span></span>
    </div>
    <div class="cal-field"><span>Zeitraum</span>
      <div class="sc-chips" role="radiogroup" aria-label="Zeitraum">${CAL_PREP_DAYS.map(d => `<button type="button" role="radio" class="sc-chip ${f.days === d ? 'on' : ''}" aria-checked="${f.days === d}" onclick="setPrepField('days', ${d})">${d} Tage</button>`).join('')}</div>
      ${f.days > left ? `<span class="sc-hint">Bis zum Termin sind es nur noch ${left} ${left === 1 ? 'Tag' : 'Tage'} – geplant wird ab heute.</span>` : ''}
    </div>
    <div class="cal-field"><span>Einheiten pro Woche</span>
      <div class="sc-chips" role="radiogroup" aria-label="Einheiten pro Woche">${CAL_PREP_PER_WEEK.map(n => `<button type="button" role="radio" class="sc-chip ${f.perWeek === n ? 'on' : ''}" aria-checked="${f.perWeek === n}" onclick="setPrepField('perWeek', ${n})">${n}×</button>`).join('')}</div>
    </div>
    ${coachSaysHtml('Schwerpunkt', `<p>In der ersten Phase liegt der Schwerpunkt auf <strong>${escRound(weakTxt)}</strong>. Das sehe ich an ${basis}.</p>`, 'cal-coach-msg')}
    ${list.length ? `<ol class="cal-prep-list">${list.map(x => `<li class="${x.phase}">
        <span class="cal-up-date"><small>${CAL_WEEKDAYS[calWeekdayIdx(x.date)]}</small>${Number(x.date.slice(8))}.${Number(x.date.slice(5, 7))}.</span>
        <span class="cal-up-text"><strong>${CAL_PREP_PHASES[x.phase].label}</strong><span>${escRound(checkinFocusLabel(x.plan.f))} · ${x.plan.m} Min.</span></span>
      </li>`).join('')}
      <li class="event"><span class="cal-up-date"><small>${CAL_WEEKDAYS[calWeekdayIdx(ev.date)]}</small>${Number(ev.date.slice(8))}.${Number(ev.date.slice(5, 7))}.</span>
        <span class="cal-up-text"><strong>${escRound(ev.title)}</strong><span>Warm-up vorher · Setup-Check</span></span></li>
    </ol>` : '<p class="sc-hint" style="margin: 0;">Bis zum Termin bleibt keine Zeit mehr für eine Vorbereitung.</p>'}
    ${calPrepCanPauseChallenge() && list.length ? `<label class="cal-prep-pause">
      <input type="checkbox" ${f.pauseChal ? 'checked' : ''} onchange="togglePrepPauseChallenge()" />
      <span><strong>${escRound(challengeDisplayName())} pausieren</strong><small>Bis nach dem ${CAL_TYPES[ev.type].label.toLowerCase() === 'turnier' ? 'Turnier' : 'Termin'} – danach geht es automatisch weiter, die offenen Einheiten verschieben sich um die Pausentage.</small></span>
    </label>` : ''}
    ${(() => { const own = list.length ? calOwnSessionsBetween(list[0].date, ev.date) : []; return own.length ? `<label class="cal-prep-pause">
      <input type="checkbox" ${f.skipOwn ? 'checked' : ''} onchange="togglePrepSkipOwn()" />
      <span><strong>${escRound(calOwnName(ownPlan))} aussetzen</strong><small>Die ${own.length} ${own.length === 1 ? 'Einheit' : 'Einheiten'} deines Plans bis zum Termin ${own.length === 1 ? 'entfällt' : 'entfallen'}, danach geht er normal weiter.</small></span>
    </label>` : ''; })()}
    ${old ? `<p class="sc-hint" style="margin: 0;">Ersetzt die ${old} offenen Einheiten des bisherigen Plans.</p>` : ''}
    <div class="cal-form-actions">
      <button type="button" class="md-text-btn" onclick="closePrepForm()">Abbrechen</button>
      ${list.length ? `<button type="button" class="md-filled-btn" onclick="savePrepPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">event_available</span><span>${list.length} ${list.length === 1 ? 'Einheit' : 'Einheiten'} planen</span></button>` : ''}
    </div>
  </article>`;
}

// Karte „Vorbereitung“: aktive Pläne mit Fortschritt (Termine ohne Plan zeigt „Demnächst“)
function calPrepSectionHtml() {
  const today = localDateKey();
  const withPlan = plannedEvents.filter(e => (e.type === 'round' || e.type === 'tournament') && e.date >= today && !calEventIsDone(e) && calPrepSessions(e.id).length);
  // v4.214.0: Termine ohne Vorbereitung stehen unter „Demnächst“ (mit Hinweis) statt doppelt hier
  if (!withPlan.length) {
    return '';
  }
  const plans = withPlan.map(ev => {
    const list = calPrepSessions(ev.id);
    const done = list.filter(e => e.done).length;
    const left = calDaysUntil(ev.date);
    const t = CAL_TYPES[ev.type];
    const nextOpen = list.find(e => !e.done && e.date >= today);
    return `<article id="calPrepCard-${ev.id}" class="md-home-card cal-prep-card">
      <div class="cal-prep-target">
        <span class="md-today-icon cal-today-icon ${ev.type}" aria-hidden="true"><span class="material-symbols-rounded filled">${t.icon}</span></span>
        <span class="cal-up-text"><strong>${escRound(ev.title)}</strong><span>${t.label} · ${calDayShort(ev.date)} · ${left === 0 ? 'heute' : left === 1 ? 'morgen' : `in ${left} Tagen`}</span></span>
        <span class="cal-prep-count">${done}/${list.length}</span>
      </div>
      <div class="td-focus-bar cal-prep-bar" aria-hidden="true"><i style="width: ${Math.round(done / Math.max(1, list.length) * 100)}%;"></i></div>
      <ol class="cal-prep-list">${list.map(e => {
        const phase = Object.keys(CAL_PREP_PHASES).find(k => CAL_PREP_PHASES[k].label === e.title);
        const missed = !e.done && e.date < today;
        return `<li class="${phase || 'tech'} ${e.done ? 'is-done' : ''} ${e === nextOpen ? 'next' : ''}"><button type="button" onclick="calendarSelectDay('${e.date}')">
          <span class="cal-up-date ${e.date === today ? 'today' : ''}"><small>${CAL_WEEKDAYS[calWeekdayIdx(e.date)]}</small>${Number(e.date.slice(8))}.${Number(e.date.slice(5, 7))}.</span>
          <span class="cal-up-text"><strong>${escRound(e.title)}</strong><span>${e.plan ? escRound(`${checkinFocusLabel(e.plan.f)} · ${e.plan.m} Min.`) : ''}${missed ? ' · verpasst' : ''}</span></span>
          <span class="material-symbols-rounded cal-prep-mark" aria-label="${e.done ? 'erledigt' : 'offen'}">${e.done ? 'check_circle' : e.date === today ? 'play_circle' : 'radio_button_unchecked'}</span>
        </button></li>`;
      }).join('')}</ol>
      ${isChallengePaused() && challengePauseFor === ev.id ? `<div class="cal-prep-why"><span class="material-symbols-rounded" aria-hidden="true">pause_circle</span><span>${escRound(challengeDisplayName())} pausiert bis nach dem Termin und läuft am ${calDayShort(calIsoAddDays(ev.date, 1))} weiter.</span></div>` : ''}
      <div class="cal-prep-actions">
        <button type="button" class="md-text-btn" onclick="openPrepForm('${ev.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Neu planen</span></button>
        ${list.some(e => !e.done) ? `<button type="button" class="md-text-btn md-text-btn-quiet" onclick="deletePrepPlan('${ev.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">delete</span><span>Plan löschen</span></button>` : ''}
      </div>
    </article>`;
  }).join('');
  return plans;
}

/* ---------- Eigener Trainingsplan (v4.121.0) ---------- */

// Passender Ort, wenn der Coach einen Plan vorschlägt oder ein Schwerpunkt gewählt wird
const CAL_FOCUS_PLACE = { putting: 'green', shortgame: 'green', driver: 'range', irons: 'range', shaping: 'range', basics: 'range', course: 'both', fitness: 'home', mix: 'both' };

function calOwnName(plan) {
  if (!plan) return 'Eigener Plan';
  return plan.name || `Plan ${checkinFocusLabel(plan.f)}`;
}

function calOwnSessions(planId) {
  const id = planId || (ownPlan && ownPlan.id);
  if (!id) return [];
  return plannedEvents.filter(e => e.type === 'training' && e.own === id).sort((a, b) => a.date.localeCompare(b.date));
}

// Offene Einheiten des eigenen Plans zwischen zwei Tagen (inklusive), ab heute
function calOwnSessionsBetween(from, to) {
  const today = localDateKey();
  return calOwnSessions().filter(e => !e.done && e.date >= today && e.date >= from && e.date <= to);
}

// Läuft der Plan noch? (offene Einheiten ab heute)
function calOwnActive() {
  const today = localDateKey();
  return !!ownPlan && calOwnSessions().some(e => !e.done && e.date >= today);
}

function calOwnInfo(ev) {
  if (!ev || !ev.own || !ownPlan || ev.own !== ownPlan.id) return null;
  const list = calOwnSessions();
  return { plan: ownPlan, num: list.findIndex(e => e.id === ev.id) + 1, total: list.length, done: list.filter(e => e.done).length };
}

// Tage mit offenen Challenge-Einheiten (sollen frei bleiben)
function calOwnBlockedDays() {
  if (challengeStatus === 'none') return [];
  return calendarChallengeItems().filter(c => !c.done).map(c => c.date);
}

// Formular öffnen: ohne prefill den laufenden Plan anpassen (oder neuen anlegen), mit prefill (Coach) neu
function openOwnPlanForm(prefill) {
  const pre = prefill && typeof prefill === 'object' ? prefill : null;
  const base = !pre && ownPlan ? ownPlan : null;
  const f = pre && Array.isArray(pre.f) ? pre.f : base ? base.f : calTrainingSuggestion().res.plan.f.slice(0, 2);
  const place = CAL_FOCUS_PLACE[f[0]] || 'both';
  calendarUi.form = null;
  calendarUi.prep = null;
  calendarUi.own = {
    edit: !!base,
    name: base ? base.name : (pre && pre.name) || '',
    f: f.slice(0, 2),
    weeks: base ? base.weeks : (pre && pre.weeks) || 4,
    slots: base ? base.slots.map(x => ({ ...x })) : (pre && pre.slots) || [{ wd: 1, p: place, m: 60 }, { wd: 5, p: place, m: 60 }],
    free: base ? base.free : true,
    from: pre && pre.from ? pre.from : ''
  };
  if (currentMainTab !== 'calendar') switchMainTab('calendar');
  else renderCalendarView();
  setTimeout(() => document.getElementById('calOwnForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
}

function closeOwnPlanForm() {
  calendarUi.own = null;
  renderCalendarView();
}

function toggleOwnPlanFocus(key) {
  const o = calendarUi.own;
  if (!o || !CAL_PLAN_FOCUS.includes(key)) return;
  if (key === 'mix') o.f = ['mix'];
  else {
    let list = o.f.filter(k => k !== 'mix');
    if (list.includes(key)) list = list.filter(k => k !== key);
    else { list.push(key); if (list.length > 2) list.shift(); }
    o.f = list.length ? list : ['mix'];
  }
  renderCalendarView();
}

function setOwnPlanField(field, value) {
  const o = calendarUi.own;
  if (!o) return;
  if (field === 'name') { o.name = String(value || '').slice(0, 40); return; }
  if (field === 'weeks' && CAL_OWN_WEEKS.includes(Number(value))) o.weeks = Number(value);
  if (field === 'free') o.free = !o.free;
  renderCalendarView();
}

function setOwnPlanSlot(idx, field, value) {
  const o = calendarUi.own;
  const slot = o && o.slots[idx];
  if (!slot) return;
  const n = Number(value);
  if (field === 'wd' && Number.isInteger(n) && n >= 0 && n <= 6) {
    const other = o.slots.find((x, i) => i !== idx && x.wd === n);
    if (other) other.wd = slot.wd; // Tage tauschen statt doppelt belegen
    slot.wd = n;
  }
  if (field === 'p' && CAL_PLAN_PLACES.includes(value)) slot.p = value;
  if (field === 'm' && CAL_PLAN_MINUTES.includes(n)) slot.m = n;
  renderCalendarView();
}

function addOwnPlanSlot() {
  const o = calendarUi.own;
  if (!o || o.slots.length >= CAL_OWN_MAX_SLOTS) return;
  const used = new Set(o.slots.map(x => x.wd));
  const wd = [3, 6, 0, 2, 4, 1, 5].find(d => !used.has(d));
  const last = o.slots[o.slots.length - 1] || { p: 'both', m: 60 };
  o.slots.push({ wd, p: last.p, m: last.m });
  renderCalendarView();
}

function removeOwnPlanSlot(idx) {
  const o = calendarUi.own;
  if (!o || o.slots.length <= 1) return;
  o.slots.splice(idx, 1);
  renderCalendarView();
}

// Vorschau: Plan aus dem Formular und die Termine, die ab heute neu entstehen
function calOwnPreview() {
  const o = calendarUi.own;
  if (!o) return null;
  const today = localDateKey();
  const start = o.edit && ownPlan ? ownPlan.start : today;
  const plan = calSanitizeOwnPlan({ id: o.edit && ownPlan ? ownPlan.id : 'pnew', name: o.name, f: o.f, weeks: o.weeks, slots: o.slots, start, free: o.free });
  if (!plan) return null;
  const blocked = plan.free ? calOwnBlockedDays() : [];
  const list = calBuildOwnPlan(plan.start, plan.weeks, plan.slots, blocked).filter(x => x.date >= today);
  return { plan, list, end: calIsoAddDays(plan.start, plan.weeks * 7 - 1) };
}

function saveOwnPlan() {
  const pv = calOwnPreview();
  if (!pv || !pv.list.length) { showToast('In diesem Zeitraum liegt keine Einheit mehr – wähle mehr Wochen.', 3000); return; }
  const o = calendarUi.own;
  const today = localDateKey();
  // Offene Einheiten ab heute fallen weg (beim Anpassen werden sie neu erzeugt, ein neuer Plan ersetzt den alten)
  const old = ownPlan ? calOwnSessions().filter(e => !e.done && e.date >= today) : [];
  if (!o.edit && ownPlan && calOwnActive() && !window.confirm(`„${calOwnName(ownPlan)}“ ersetzen? Die ${old.length} offenen Einheiten werden aus dem Kalender entfernt.`)) return;
  if (plannedEvents.length - old.length + pv.list.length > CAL_MAX_EVENTS) { showToast(`Höchstens ${CAL_MAX_EVENTS} Termine – lösche zuerst alte.`, 3200); return; }
  const drop = new Set(old.map(e => e.id));
  // Erledigte Tage beim Anpassen nicht doppelt belegen
  const doneDates = o.edit ? new Set(calOwnSessions().filter(e => e.done).map(e => e.date)) : new Set();
  plannedEvents = plannedEvents.filter(e => !drop.has(e.id));
  // Coach-Verlauf: ersetzter Plan endet, neuer Plan beginnt (Anpassen zählt nicht)
  if (!o.edit && typeof coachLogNoteTake === 'function') {
    if (ownPlan && calOwnActive()) { const s = calOwnSessions(); coachLogNoteEnd('plan', calOwnName(ownPlan), s.filter(e => e.done).length, s.length); }
    coachLogNoteTake('plan', calOwnName(pv.plan));
  }
  const plan = Object.assign({}, pv.plan, { id: o.edit && ownPlan ? ownPlan.id : `p${calNewId()}` });
  const title = calOwnName(plan).slice(0, 60);
  pv.list.filter(x => !doneDates.has(x.date)).forEach((x, i) => {
    const slot = plan.slots[x.slot];
    const p = calSanitizePlan({ f: plan.f, p: slot.p, m: slot.m });
    plannedEvents.push({
      id: `e${calNewId()}${i.toString(36)}`,
      date: x.date,
      time: '',
      type: 'training',
      title,
      place: (CHECKIN_PLACES.find(c => c.key === p.p) || CHECKIN_PLACES[0]).label,
      note: `Woche ${x.week} von ${plan.weeks}${x.clash ? ' · am selben Tag wie die Challenge' : ''}`,
      done: false,
      series: '',
      plan: p,
      prep: '',
      own: plan.id
    });
  });
  ownPlan = plan;
  plannedEvents = calSortEvents(plannedEvents);
  calendarUi.own = null;
  calendarUi.sel = pv.list[0].date;
  calendarUi.month = pv.list[0].date.slice(0, 7);
  savePersistedState();
  renderCalendarView();
  renderTodayShortcuts();
  showToast(`${o.edit ? 'Plan angepasst' : 'Plan erstellt'}: ${pv.list.length} Einheiten bis ${calDayShort(pv.end)} 💪`, 3400);
  setTimeout(() => document.getElementById('calOwnCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30);
}

// Plan beenden: offene Einheiten ab heute raus, erledigte bleiben im Kalender
function deleteOwnPlan() {
  if (!ownPlan) return;
  const today = localDateKey();
  const open = calOwnSessions().filter(e => !e.done && e.date >= today);
  if (open.length && !window.confirm(`„${calOwnName(ownPlan)}“ beenden? Die ${open.length} offenen Einheiten werden aus dem Kalender entfernt.`)) return;
  if (typeof coachLogNoteEnd === 'function') { const s = calOwnSessions(); coachLogNoteEnd('plan', calOwnName(ownPlan), s.filter(e => e.done).length, s.length); }
  const drop = new Set(open.map(e => e.id));
  plannedEvents = plannedEvents.filter(e => !drop.has(e.id));
  ownPlan = null;
  savePersistedState();
  renderCalendarView();
  renderTodayShortcuts();
}

function calOwnFormHtml() {
  const o = calendarUi.own;
  const pv = calOwnPreview();
  const chip = (on, onclick, label, extra = '') => `<button type="button" role="radio" class="sc-chip ${on ? 'on' : ''}" aria-checked="${on}" onclick="${onclick}"${extra}>${label}</button>`;
  const replaces = !o.edit && calOwnActive();
  const clashes = pv ? pv.list.filter(x => x.clash).length : 0;
  const moved = pv && o.free && challengeStatus !== 'none';
  const slotRows = o.slots.map((x, i) => `<div class="cal-own-slot">
      <div class="cal-own-slot-head"><strong>Einheit ${i + 1}</strong>${o.slots.length > 1 ? `<button type="button" class="md-icon-btn" aria-label="Einheit ${i + 1} entfernen" onclick="removeOwnPlanSlot(${i})"><span class="material-symbols-rounded">close</span></button>` : ''}</div>
      <div class="sc-chips" role="radiogroup" aria-label="Wochentag der Einheit ${i + 1}">${CAL_WEEKDAYS.map((w, d) => chip(x.wd === d, `setOwnPlanSlot(${i}, 'wd', ${d})`, w)).join('')}</div>
      <div class="sc-chips cal-sug-chips" role="radiogroup" aria-label="Ort der Einheit ${i + 1}">${CHECKIN_PLACES.map(c => chip(x.p === c.key, `setOwnPlanSlot(${i}, 'p', '${c.key}')`, `${c.icon} ${escRound(c.label)}`)).join('')}</div>
      <div class="sc-chips" role="radiogroup" aria-label="Dauer der Einheit ${i + 1}">${CAL_PLAN_MINUTES.map(m => chip(x.m === m, `setOwnPlanSlot(${i}, 'm', ${m})`, `${m} Min.`)).join('')}</div>
    </div>`).join('');
  return `<article id="calOwnForm" class="md-home-card cal-form cal-prep-form">
    <div class="cal-form-head">
      <strong>${o.edit ? 'Plan anpassen' : 'Eigenen Plan erstellen'}</strong>
      <button type="button" class="md-icon-btn" aria-label="Schließen" onclick="closeOwnPlanForm()"><span class="material-symbols-rounded">close</span></button>
    </div>
    ${o.from ? coachSaysHtml('Mein Vorschlag', `<p>${escRound(o.from)} Passe Tage, Orte und Dauer an, wie es für dich passt.</p>`, 'cal-coach-msg') : ''}
    <label class="cal-field"><span>Name (optional)</span><input class="sc-input" type="text" maxlength="40" placeholder="${escRound(calOwnName({ f: o.f, name: '' }))}" value="${escRound(o.name)}" oninput="setOwnPlanField('name', this.value)" /></label>
    <div class="cal-field"><span>Schwerpunkt (bis zu 2)</span>
      <div class="sc-chips cal-sug-chips" role="group" aria-label="Schwerpunkt">${CHECKIN_FOCUS_VISIBLE.map(x => `<button type="button" class="sc-chip ${o.f.includes(x.key) ? 'on' : ''}" aria-pressed="${o.f.includes(x.key)}" onclick="toggleOwnPlanFocus('${x.key}')">${x.icon} ${escRound(x.label)}</button>`).join('')}</div>
    </div>
    <div class="cal-field"><span>Dauer</span>
      <div class="sc-chips" role="radiogroup" aria-label="Dauer">${CAL_OWN_WEEKS.map(w => chip(o.weeks === w, `setOwnPlanField('weeks', ${w})`, `${w} Wochen`)).join('')}</div>
    </div>
    <div class="cal-field"><span>Feste Trainingstage</span>${slotRows}
      ${o.slots.length < CAL_OWN_MAX_SLOTS ? `<button type="button" class="md-text-btn" onclick="addOwnPlanSlot()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Weitere Einheit pro Woche</span></button>` : ''}
    </div>
    ${challengeStatus !== 'none' ? `<label class="cal-prep-pause">
      <input type="checkbox" ${o.free ? 'checked' : ''} onchange="setOwnPlanField('free')" />
      <span><strong>Challenge-Tage freihalten</strong><small>Fällt eine Einheit auf einen Tag mit Challenge-Einheit, rutscht sie auf einen der nächsten freien Tage.</small></span>
    </label>` : ''}
    ${pv ? `<div class="cal-prep-why"><span class="material-symbols-rounded" aria-hidden="true">event_repeat</span><span><strong>${pv.list.length} Einheiten</strong> bis ${calDayShort(pv.end)}, jede mit einem eigenen Trainingsplan zu ${escRound(checkinFocusLabel(pv.plan.f))}. Die Übungen wechseln von Einheit zu Einheit.${moved && pv.list.some(x => x.date && calWeekdayIdx(x.date) !== pv.plan.slots[x.slot].wd) ? ' Einzelne Einheiten sind wegen der Challenge verschoben.' : ''}${clashes ? ` ${clashes} ${clashes === 1 ? 'liegt' : 'liegen'} trotzdem auf einem Challenge-Tag.` : ''}</span></div>` : ''}
    ${o.edit ? '<p class="sc-hint" style="margin: 0;">Erledigte Einheiten bleiben, die offenen werden neu verteilt.</p>' : replaces ? `<p class="sc-hint" style="margin: 0;">Ersetzt deinen Plan „${escRound(calOwnName(ownPlan))}“.</p>` : ''}
    <div class="cal-form-actions">
      <button type="button" class="md-text-btn" onclick="closeOwnPlanForm()">Abbrechen</button>
      <button type="button" class="md-filled-btn" onclick="saveOwnPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">event_available</span><span>${o.edit ? 'Speichern' : 'Plan erstellen'}</span></button>
    </div>
  </article>`;
}

// Karte „Eigener Plan“: Fortschritt, die nächsten Einheiten, Anpassen und Beenden
function calOwnSectionHtml() {
  const today = localDateKey();
  const list = calOwnSessions();
  if (!ownPlan || !list.length) {
    return '';
  }
  const done = list.filter(e => e.done).length;
  const open = list.filter(e => !e.done && e.date >= today);
  const end = calIsoAddDays(ownPlan.start, ownPlan.weeks * 7 - 1);
  const week = Math.min(ownPlan.weeks, Math.max(1, Math.floor(daysBetweenKeys(ownPlan.start, today) / 7) + 1));
  const finished = !open.length;
  const show = finished ? [] : open.slice(0, 4);
  return `<article id="calOwnCard" class="md-home-card cal-prep-card">
    <div class="cal-prep-target">
      <span class="md-today-icon cal-today-icon training" aria-hidden="true"><span class="material-symbols-rounded filled">event_note</span></span>
      <span class="cal-up-text"><strong>${escRound(calOwnName(ownPlan))}</strong><span>${escRound(checkinFocusLabel(ownPlan.f))} · ${finished ? `beendet am ${calDayShort(end)}` : `Woche ${week} von ${ownPlan.weeks}`}</span></span>
      <span class="cal-prep-count">${done}/${list.length}</span>
    </div>
    <div class="td-focus-bar cal-prep-bar" aria-hidden="true"><i style="width: ${Math.round(done / Math.max(1, list.length) * 100)}%;"></i></div>
    ${show.length ? `<ol class="cal-prep-list">${show.map((e, i) => `<li class="tech ${i === 0 ? 'next' : ''}"><button type="button" onclick="calendarSelectDay('${e.date}')">
        <span class="cal-up-date ${e.date === today ? 'today' : ''}"><small>${CAL_WEEKDAYS[calWeekdayIdx(e.date)]}</small>${Number(e.date.slice(8))}.${Number(e.date.slice(5, 7))}.</span>
        <span class="cal-up-text"><strong>${escRound(e.plan ? calPlanSummary(e.plan) : e.title)}</strong><span>${escRound(e.note)}</span></span>
        <span class="material-symbols-rounded cal-prep-mark" aria-hidden="true">${e.date === today ? 'play_circle' : 'radio_button_unchecked'}</span>
      </button></li>`).join('')}</ol>
      ${open.length > show.length ? `<p class="sc-hint" style="margin: 0;">Und ${open.length - show.length} weitere bis ${calDayShort(end)}</p>` : ''}`
    : `<p class="sc-hint" style="margin: 0;">Plan abgeschlossen: ${done} von ${list.length} Einheiten geschafft.</p>`}
    <div class="cal-prep-actions">
      ${finished
        ? `<button type="button" class="md-text-btn" onclick="deleteOwnPlan(); openOwnPlanForm()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Neuen Plan erstellen</span></button>`
        : `<button type="button" class="md-text-btn" onclick="openOwnPlanForm()"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Anpassen</span></button>
        <button type="button" class="md-text-btn md-text-btn-quiet" onclick="deleteOwnPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">delete</span><span>Plan beenden</span></button>`}
    </div>
  </article>`;
}

/* ---------- Trainingsvorschlag aus der Performance (v4.82.0) ---------- */

// Trainingstage je Woche mit Drills eines Bereichs, älteste zuerst (8 Wochen inkl. dieser).
// v4.122.0: war bis v4.119.0 in js/performance.js und fehlte seit dem Umbau der Übersicht.
const CAL_AREA_WEEKS = 8;
function areaTrainingWeeks(area) {
  const ids = new Set(TRAINING_DRILLS.filter(d => d.topic === area.key).map(d => d.id));
  const thisWeek = weekKeyOf(localDateKey());
  const [y, m, d] = thisWeek.split('-').map(Number);
  const weeks = [];
  for (let i = CAL_AREA_WEEKS - 1; i >= 0; i--) weeks.push(localDateKey(new Date(y, m - 1, d - 7 * i)));
  const perWeek = new Map(weeks.map(w => [w, new Set()]));
  Object.keys(repLog).forEach(key => {
    if (!key.startsWith('drill:') || !ids.has(key.slice(6))) return;
    repLog[key].forEach(day => { const w = perWeek.get(weekKeyOf(day)); if (w) w.add(day); });
  });
  return weeks.map(w => perWeek.get(w).size);
}

// Bereiche wie unter Performance: Niveau aus den letzten Runden, Strokes Gained, Training je Woche
function calPerformanceAreas() {
  const recent = statRounds().slice(0, PERF_ROUNDS);
  const agg = computeRoundsAggregate(recent);
  const sgAgg = computeRoundsAggregate(statRounds().slice(0, SG_ROUNDS));
  const sgKey = { tee: 'ott', approach: 'app', short: 'arg', putting: 'putt' };
  return PERF_AREAS.map(a => {
    const value = recent.length ? perfAreaValue(a, agg) : null;
    const level = typeof value === 'number' && Number.isFinite(value) ? hcpLevelForMetric(a.metric, value) : null;
    return {
      key: a.key,
      label: a.label,
      level,
      valueTxt: level === null ? '' : `${formatMetric(a.metric, value)} ${ROUND_METRICS[a.metric].label}`,
      sg: sgAgg.sg18 ? sgAgg.sg18[sgKey[a.key]] : null,
      weeks: areaTrainingWeeks(a)
    };
  });
}

function calTrainingSuggestion() {
  const areas = calPerformanceAreas();
  const hcp = typeof userHcp === 'number' ? userHcp : null;
  // v4.203.0: der Coach-Fokus (Statistik, Heute) steht vorne
  const coach = typeof coachPlanTopicNow === 'function' && statRounds().length ? coachPlanTopicNow() : null;
  const lead = coach && CAL_AREA_FOCUS[coach.topic] ? coach.topic : null;
  return { areas, hcp, res: calSuggestTraining(areas, hcp, lead), rounds: Math.min(PERF_ROUNDS, statRounds().length) };
}

// Begründung je vorgeschlagenem Bereich
function calSuggestionReason(entry, area, basis, hcp) {
  const parts = [];
  if (entry.lead) parts.push('dein Coach-Fokus – hier liegt am meisten drin');
  if (basis === 'sg' && typeof area.sg === 'number') {
    parts.push(area.sg < 0 ? `du verlierst hier ${formatDec(-area.sg, 1)} Schläge pro Runde (Strokes Gained)` : `Strokes Gained ${formatSigned(area.sg)} pro Runde`);
  } else if (basis === 'rounds' && area.level !== null) {
    const ref = hcp !== null ? `dein HCP ${formatHcp(hcp)}` : 'dein Schnitt über alle Bereiche';
    parts.push(`${area.valueTxt} ≈ Niveau HCP ${formatHcp(area.level)}${entry.weak > 0.2 ? ` – schwächer als ${ref}` : ''}`);
  }
  if (entry.recent === 0) parts.push(entry.total ? 'seit 3 Wochen nicht trainiert' : 'in den letzten 8 Wochen nicht trainiert');
  else if (entry.recent === 1) parts.push('in 3 Wochen nur 1× trainiert');
  if (!parts.length) parts.push(basis === 'training' ? 'kam zuletzt am wenigsten dran' : 'dein nächster Hebel');
  return parts.join(' · ');
}

function setCalendarPlan(field, value) {
  const f = calendarUi.form;
  if (!f || f.type !== 'training') return;
  if (field === 'off') { f.planOff = true; renderCalendarView(); return; }
  if (field === 'suggest') { f.planOff = false; f.plan = calTrainingSuggestion().res.plan; renderCalendarView(); return; }
  if (!f.plan) f.plan = { f: ['mix'], p: 'both', m: 60 };
  if (field === 'focus') {
    let list = f.plan.f.slice();
    if (value === 'mix') list = ['mix'];
    else {
      list = list.filter(k => k !== 'mix');
      if (list.includes(value)) list = list.filter(k => k !== value);
      else { list.push(value); if (list.length > 2) list.shift(); }
      if (!list.length) list = ['mix'];
    }
    f.plan.f = list;
    if (list.length === 1 && list[0] === 'fitness' && f.plan.p !== 'gym') f.plan.p = 'home';
  } else if (field === 'place' && CAL_PLAN_PLACES.includes(value)) f.plan.p = value;
  else if (field === 'minutes' && CAL_PLAN_MINUTES.includes(Number(value))) f.plan.m = Number(value);
  renderCalendarView();
}

// Übungen des Plans (ohne Warm-up und Wiederholungen) für Vorschau und Terminkarte
function calPlanDrills(plan) {
  const built = buildTrainingPlan(plan.f, plan.p, plan.m, 0);
  return built.blocks.filter(b => b.type === 'drill' && !b.repeat)
    .map(b => { const d = TRAINING_DRILLS.find(x => x.id === b.id); return d ? { title: d.title, min: b.min } : null; })
    .filter(Boolean);
}

function calPlanSummary(plan) {
  const place = CHECKIN_PLACES.find(x => x.key === plan.p) || CHECKIN_PLACES[0];
  return `${checkinFocusLabel(plan.f)} · ${place.label} · ${plan.m} Min.`;
}

function calSuggestionHtml(f) {
  const { areas, hcp, res, rounds } = calTrainingSuggestion();
  const byKey = Object.fromEntries(areas.map(a => [a.key, a]));
  const basisTxt = res.basis === 'sg' ? `die Strokes Gained deiner getrackten Schläge und dein Training der letzten Wochen`
    : res.basis === 'rounds' ? `${rounds === 1 ? 'deine letzte Runde' : `deine letzten ${rounds} Runden`} und dein Training der letzten Wochen`
    : 'dein Training der letzten Wochen (noch keine Rundenwerte)';
  const picks = [res.primary, res.secondary].filter(Boolean);
  const sugFocus = new Set(res.plan.f);
  if (f.planOff) {
    return `<div class="cal-sug off">
      <span class="cal-sug-kicker"><span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span>Vorschlag: ${escRound(checkinFocusLabel(res.plan.f))}</span>
      <button type="button" class="md-text-btn" onclick="setCalendarPlan('suggest')">Trainingsplan wieder anhängen</button>
    </div>`;
  }
  const plan = f.plan || res.plan;
  const drills = calPlanDrills(plan);
  const isSuggested = plan.f.join() === res.plan.f.join();
  // v4.143.0: Begründung als Nachricht vom Coach, darunter die Einstellungen
  return `<div class="cal-sug">
    ${coachSaysHtml('Mein Vorschlag', `
      <strong class="cal-sug-title">${escRound(checkinFocusLabel(res.plan.f))}</strong>
      <ul class="cal-sug-why">
        ${picks.map(p => `<li><b>${escRound(byKey[p.key].label)}:</b> ${escRound(calSuggestionReason(p, byKey[p.key], res.basis, hcp))}</li>`).join('')}
      </ul>
      <span class="cal-sug-basis">Basis: ${basisTxt}.</span>`, 'cal-coach-msg')}
    <div class="cal-field"><span>Fokus${isSuggested ? '' : ' · angepasst'}</span>
      <div class="sc-chips cal-sug-chips">${CHECKIN_FOCUS_VISIBLE.map(x => `<button type="button" class="sc-chip ${plan.f.includes(x.key) ? 'on' : ''}" aria-pressed="${plan.f.includes(x.key)}" onclick="setCalendarPlan('focus', '${x.key}')">${x.icon} ${x.label}${sugFocus.has(x.key) ? ' ★' : ''}</button>`).join('')}</div>
    </div>
    <div class="cal-field"><span>Wo trainierst du?</span>
      <div class="sc-chips cal-sug-chips">${CHECKIN_PLACES.map(x => `<button type="button" class="sc-chip ${plan.p === x.key ? 'on' : ''}" aria-pressed="${plan.p === x.key}" onclick="setCalendarPlan('place', '${x.key}')">${x.icon} ${x.label}</button>`).join('')}</div>
    </div>
    <div class="cal-field"><span>Dauer</span>
      <div class="sc-chips">${CAL_PLAN_MINUTES.map(m => `<button type="button" class="sc-chip ${plan.m === m ? 'on' : ''}" aria-pressed="${plan.m === m}" onclick="setCalendarPlan('minutes', ${m})">${m} Min.</button>`).join('')}</div>
    </div>
    ${drills.length ? `<div class="cal-sug-plan"><span>Dein Plan (plus Warm-up):</span><ol>${drills.map(d => `<li>${escRound(d.title)} <small>${d.min} Min.</small></li>`).join('')}</ol></div>` : ''}
    <div class="cal-sug-foot">
      <span class="sc-hint">Am Trainingstag startest du den Plan mit einem Tipp.</span>
      <button type="button" class="md-text-btn md-text-btn-quiet" onclick="setCalendarPlan('off')">Ohne Plan</button>
    </div>
  </div>`;
}

// Passt der heutige Check-in zum Plan eines Trainingstermins? (ohne Plan: jedes Training)
function calTrainingMatchesCheckin(ev, entry) {
  if (!entry || !Array.isArray(entry.focusKeys)) return false;
  if (!ev.plan) return true;
  return entry.focusKeys.join() === ev.plan.f.join() && entry.place === ev.plan.p && entry.minutes === ev.plan.m;
}

// Check-in komplett: passende Trainingstermine von heute als erledigt markieren (v4.108.0)
function calMarkTrainingDoneFromCheckin(entry) {
  const today = localDateKey();
  const open = plannedEvents.filter(e => e.type === 'training' && e.date === today && !e.done);
  const match = open.filter(e => e.plan && calTrainingMatchesCheckin(e, entry));
  const marked = match.length ? match : open.filter(e => !e.plan);
  marked.forEach(e => { e.done = true; });
  return marked;
}

// Geplantes Training heute: Tagestraining mit Fokus, Ort und Dauer des Termins öffnen
function startPlannedTraining(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (ev && ev.plan) {
    checkinUi.focus = ev.plan.f.slice();
    checkinUi.place = ev.plan.p;
    checkinUi.minutes = ev.plan.m;
    checkinUi.touched = true;
    const entry = dailyCheckins[localDateKey()];
    const same = entry && Array.isArray(entry.focusKeys) && entry.focusKeys.join() === ev.plan.f.join() && entry.place === ev.plan.p && entry.minutes === ev.plan.m;
    checkinUi.editing = !!(entry && Array.isArray(entry.focusKeys) && !same);
  }
  openSpontanSheet(ev ? calPlannedSheetHead(ev) : undefined);
}

// Kopf des Trainings-Fensters für eine geplante Einheit (v4.141.0)
function calPlannedSheetHead(ev) {
  const prep = calPrepInfo(ev);
  const own = prep ? null : calOwnInfo(ev);
  const sub = prep ? `Vorbereitung auf ${prep.target.title} · Einheit ${prep.num} von ${prep.total}`
    : own ? `${calOwnName(own.plan)} · Einheit ${own.num} von ${own.total}`
    : 'Geplantes Training – Fokus, Ort und Dauer sind schon eingestellt.';
  return { title: ev.title || 'Geplantes Training', sub };
}

/* ---------- Export in den Handy-Kalender (.ics) ---------- */

function calIcsStamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function calEventIcsItem(ev) {
  const planNote = ev.plan ? `Plan: ${calPlanSummary(ev.plan)}\n${calPlanDrills(ev.plan).map((d, i) => `${i + 1}. ${d.title} (${d.min} Min.)`).join('\n')}` : '';
  return { uid: ev.id, date: ev.date, time: ev.time, minutes: ev.plan ? ev.plan.m : CAL_TYPES[ev.type].minutes, title: `⛳ ${ev.title}`, place: ev.place, note: [ev.note, planNote].filter(Boolean).join('\n\n') };
}

function downloadIcs(items, fileName) {
  try {
    const blob = new Blob([calIcsText(items, calIcsStamp())], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Kalenderdatei erstellt – öffnen, um die Termine in deinen Kalender zu übernehmen.', 4200);
  } catch (e) {
    showToast('Export nicht möglich.');
  }
}

function exportCalendarEvent(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (ev) downloadIcs([calEventIcsItem(ev)], `golf-${ev.date}.ics`);
}

function exportUpcomingCalendar() {
  const today = localDateKey();
  const items = plannedEvents.filter(e => e.date >= today && !calEventIsDone(e)).map(calEventIcsItem);
  calendarChallengeItems().filter(c => !c.done && c.date >= today && !c.paused).forEach(c => {
    items.push({ uid: `chal-${activeProgramKey()}-${c.day}-${challengeStartDate}`, date: c.date, time: '', title: `⛳ ${challengeDisplayName()} · Einheit ${c.num}`, place: '', note: `${c.title} (${c.duration})` });
  });
  if (!items.length) { showToast('Keine kommenden Termine zum Exportieren.'); return; }
  downloadIcs(items, `golf-termine-${today}.ics`);
}

/* ---------- Darstellung ---------- */

function calItemHtml(it, date) {
  const today = localDateKey();
  if (it.kind === 'challenge') {
    const status = it.done ? '✓ geschafft' : it.paused ? 'pausiert' : date === today ? 'heute fällig' : it.overdue ? 'nachholen' : `Einheit ${it.num} von ${it.total}`;
    return `<button type="button" class="cal-item chal ${it.done ? 'is-done' : ''}" onclick="openCalendarChallenge(${it.day})">
      <span class="cal-item-icon"><span class="material-symbols-rounded filled">${it.done ? 'task_alt' : 'flag'}</span></span>
      <span class="cal-item-text"><span class="cal-item-meta">${escRound(challengeDisplayName())} · ${status}</span><strong>${escRound(it.title)}</strong><span class="cal-item-sub">${escRound(it.duration || '')}</span></span>
      <span class="material-symbols-rounded cal-item-chev" aria-hidden="true">chevron_right</span>
    </button>`;
  }
  if (it.kind === 'played' || it.kind === 'live') {
    const r = it.round;
    const info = roundStrokesInfo(r);
    const live = it.kind === 'live';
    return `<button type="button" class="cal-item played" onclick="${live ? "openRoundsPage('play')" : `openCalendarRound('${r.id}')`}">
      <span class="cal-item-icon"><span class="material-symbols-rounded filled">${live ? 'play_circle' : 'sports_golf'}</span></span>
      <span class="cal-item-text"><span class="cal-item-meta">${live ? `Laufende Runde · Loch ${r.cur + 1}` : 'Gespielt'}</span><strong>${escRound(r.course || 'Runde')}</strong><span class="cal-item-sub">${info.holes ? `${info.team ? 'Team: ' : ''}${info.strokes} Schläge · ${formatToPar(info.toPar)} · ${info.holes} Loch` : `${r.holes} Loch`}</span></span>
      <span class="material-symbols-rounded cal-item-chev" aria-hidden="true">chevron_right</span>
    </button>`;
  }
  const ev = it.ev;
  const t = CAL_TYPES[ev.type];
  const done = calEventIsDone(ev);
  const played = (ev.type === 'round' || ev.type === 'tournament') && calPlayedRoundOn(ev.date);
  const canStart = (ev.type === 'round' || ev.type === 'tournament') && ev.date === today && !played;
  const prepInfo = calPrepInfo(ev);
  const meta = [prepInfo ? `Vorbereitung ${prepInfo.num}/${prepInfo.total}` : t.label, ev.time ? `${ev.time} Uhr` : '', ev.series ? 'wöchentlich' : '', done ? (played && !ev.done ? 'gespielt ✓' : 'erledigt ✓') : ''].filter(Boolean).join(' · ');
  return `<div class="cal-item ${ev.type} ${done ? 'is-done' : ''}">
    <span class="cal-item-icon"><span class="material-symbols-rounded filled">${t.icon}</span></span>
    <span class="cal-item-text"><span class="cal-item-meta">${meta}</span><strong>${escRound(ev.title)}</strong>${ev.place ? `<span class="cal-item-sub"><span class="material-symbols-rounded" aria-hidden="true">location_on</span>${escRound(ev.place)}</span>` : ''}${ev.note ? `<span class="cal-item-note">${escRound(ev.note)}</span>` : ''}${ev.plan ? (() => { const dr = calPlanDrills(ev.plan); return `<span class="cal-item-plan"><span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span><span>${escRound(calPlanSummary(ev.plan))}${dr.length ? `<br><small>${dr.length} Übungen: ${escRound(dr.map(d => d.title).join(', '))}</small>` : ''}</span></span>`; })() : ''}
      <span class="cal-item-actions">
        ${canStart ? `<button type="button" class="cal-act primary" onclick="startRoundFromEvent('${ev.id}')"><span class="material-symbols-rounded">play_arrow</span>Runde starten</button>` : ''}
        ${(ev.type === 'round' || ev.type === 'tournament') && ev.date > today && !done ? `<button type="button" class="cal-act ${calPrepSessions(ev.id).length ? '' : 'primary'}" onclick="openPrepForm('${ev.id}')"><span class="material-symbols-rounded">model_training</span>${calPrepSessions(ev.id).length ? `Vorbereitung ${calPrepSessions(ev.id).filter(e => e.done).length}/${calPrepSessions(ev.id).length}` : 'Vorbereiten'}</button>` : ''}
        ${ev.type === 'training' && ev.date === today && !ev.done ? `<button type="button" class="cal-act primary" onclick="startPlannedTraining('${ev.id}')"><span class="material-symbols-rounded">play_arrow</span>${ev.plan ? 'Plan starten' : 'Tagestraining'}</button>` : ''}
        ${!played && ev.date <= today ? `<button type="button" class="cal-act" aria-pressed="${ev.done}" onclick="toggleCalendarEventDone('${ev.id}')"><span class="material-symbols-rounded">${ev.done ? 'undo' : 'check'}</span>${ev.done ? 'Offen' : 'Erledigt'}</button>` : ''}
        <button type="button" class="cal-act icon" aria-label="Mehr Aktionen" aria-expanded="${calendarUi.more === ev.id}" onclick="calendarToggleMore('${ev.id}')"><span class="material-symbols-rounded">${calendarUi.more === ev.id ? 'expand_less' : 'more_horiz'}</span></button>
      </span>
      ${calendarUi.more === ev.id ? `<span class="cal-item-actions cal-item-more">
        <button type="button" class="cal-act" onclick="editCalendarEvent('${ev.id}')"><span class="material-symbols-rounded">edit</span>Ändern</button>
        ${ev.date >= today ? `<button type="button" class="cal-act" onclick="exportCalendarEvent('${ev.id}')" title="In den Handy-Kalender übernehmen"><span class="material-symbols-rounded">event_upcoming</span>In Handy-Kalender</button>` : ''}
        <button type="button" class="cal-act danger" onclick="deleteCalendarEvent('${ev.id}')"><span class="material-symbols-rounded">delete</span>Löschen</button>
      </span>` : ''}
    </span>
  </div>`;
}

// Vorschläge fürs Feld „Ort/Platz“ (v4.137.0 als eigene Liste): Plätze, dann frühere Orte
function calPlaceSuggestions() {
  const names = new Set();
  scoredRounds.forEach(r => { if (r.course) names.add(r.course); });
  plannedEvents.forEach(e => { if (e.place) names.add(e.place); });
  return courseComboOptions([...names].sort((a, b) => a.localeCompare(b, 'de'))).slice(0, 60);
}

if (typeof COMBO_SOURCES !== 'undefined') COMBO_SOURCES.calPlaceInput = {
  options: calPlaceSuggestions,
  pick: (name) => setCalendarFormField('place', name)
};

function calFormHtml() {
  const f = calendarUi.form;
  const t = CAL_TYPES[f.type];
  const placeHint = f.type === 'training' ? 'Ort (z. B. Range, Indoor, Übungsgrün)' : 'Golfplatz';
  return `<article id="calFormCard" class="md-home-card cal-form">
    <div class="cal-form-head">
      <strong>${f.id ? 'Termin ändern' : 'Neuer Termin'}</strong>
      <button type="button" class="md-icon-btn" aria-label="Schließen" onclick="closeCalendarForm()"><span class="material-symbols-rounded">close</span></button>
    </div>
    <div class="sc-chips" role="radiogroup" aria-label="Art">
      ${Object.entries(CAL_TYPES).map(([k, x]) => `<button type="button" role="radio" class="sc-chip ${k === f.type ? 'on' : ''}" aria-checked="${k === f.type}" onclick="setCalendarFormField('type', '${k}')"><span class="material-symbols-rounded">${x.icon}</span>${x.label}</button>`).join('')}
    </div>
    ${f.type === 'training' ? calSuggestionHtml(f) : ''}
    <div class="cal-form-row">
      <label class="cal-field"><span>Datum</span><input class="sc-input" type="date" value="${f.date}" onchange="setCalendarFormField('date', this.value)" /></label>
      <label class="cal-field"><span>Uhrzeit (optional)</span><input class="sc-input" type="time" value="${f.time}" onchange="setCalendarFormField('time', this.value)" /></label>
    </div>
    <label class="cal-field"><span>Titel</span><input class="sc-input" type="text" maxlength="60" placeholder="${f.type === 'training' && f.plan && !f.planOff ? escRound(`Training: ${checkinFocusLabel(f.plan.f)}`) : t.defTitle}${f.type === 'training' && f.plan && !f.planOff ? '' : f.type === 'tournament' ? ' (z. B. Clubmeisterschaft)' : f.type === 'training' ? ' (z. B. Kurzspiel, Pro-Stunde)' : ''}" value="${escRound(f.title)}" oninput="setCalendarFormField('title', this.value)" /></label>
    <div class="cal-field"><label for="calPlaceInput">${f.type === 'training' ? 'Ort' : 'Platz'}</label>${comboFieldHtml('calPlaceInput', { value: f.place, placeholder: placeHint, label: 'Ortsliste', oninput: "setCalendarFormField('place', this.value)" })}</div>
    <label class="cal-field"><span>Notiz</span><input class="sc-input" type="text" maxlength="200" placeholder="${f.type === 'tournament' ? 'z. B. Startzeit, Flight, Meldeschluss' : f.type === 'round' ? 'z. B. mit wem, Abschlagzeit' : 'z. B. Fokus der Einheit'}" value="${escRound(f.note)}" oninput="setCalendarFormField('note', this.value)" /></label>
    ${f.id ? '' : `<div class="cal-field"><span>Wiederholen</span>
      <div class="sc-chips" role="radiogroup" aria-label="Wiederholen">
        ${CAL_REPEAT_WEEKS.map(w => `<button type="button" role="radio" class="sc-chip ${w === f.repeat ? 'on' : ''}" aria-checked="${w === f.repeat}" onclick="setCalendarFormField('repeat', ${w})">${w ? `${w} Wochen` : 'Einmal'}</button>`).join('')}
      </div></div>`}
    <div class="cal-form-actions">
      <button type="button" class="md-text-btn" onclick="closeCalendarForm()">Abbrechen</button>
      <button type="button" class="md-filled-btn" onclick="saveCalendarForm()"><span class="material-symbols-rounded">check</span>Speichern</button>
    </div>
  </article>`;
}

function renderCalendarView() {
  const root = document.getElementById('calendarRoot');
  if (!root) return;
  renderTodayChallengeCard();
  renderTodayPromoCard();
  const today = localDateKey();
  if (!calendarUi.month) calendarUi.month = today.slice(0, 7);
  if (!calendarUi.sel) calendarUi.sel = today;
  const cells = calMonthGrid(calendarUi.month);
  const upcomingEnd = calIsoAddDays(today, 120);
  const from = cells[0].iso < today ? cells[0].iso : today;
  const to = cells[cells.length - 1].iso > upcomingEnd ? cells[cells.length - 1].iso : upcomingEnd;
  const items = calendarItemsInRange(from < calendarUi.sel ? from : calendarUi.sel, to > calendarUi.sel ? to : calendarUi.sel);
  const active = calendarActiveDays();
  const [y, m] = calendarUi.month.split('-').map(Number);

  const grid = cells.map(c => {
    const list = items.get(c.iso) || [];
    const dots = list.slice(0, 4).map(it => `<i class="cal-dot ${calDotClass(it)}"></i>`).join('');
    const cls = ['cal-day', c.inMonth ? '' : 'out', c.iso === today ? 'today' : '', c.iso === calendarUi.sel ? 'sel' : '', c.iso < today ? 'past' : '', active.has(c.iso) ? 'act' : ''].filter(Boolean).join(' ');
    const label = `${calDayLong(c.iso)}${list.length ? `, ${list.length} ${list.length === 1 ? 'Eintrag' : 'Einträge'}` : ''}`;
    return `<button type="button" class="${cls}" aria-label="${label}" aria-pressed="${c.iso === calendarUi.sel}" onclick="calendarSelectDay('${c.iso}')"><span class="cal-num">${c.day}</span><span class="cal-dots">${dots}</span></button>`;
  }).join('');

  // v4.214.0: Legende nur mit den Arten, die in diesem Monat vorkommen
  const monthCells = cells.filter(c => c.inMonth);
  const present = new Set();
  monthCells.forEach(c => (items.get(c.iso) || []).forEach(it => present.add(calDotClass(it).split(' ')[0])));
  const legendHtml = [['chal', 'Challenge'], ['training', 'Training'], ['round', 'Runde'], ['tournament', 'Turnier'], ['played', 'Gespielt']]
    .filter(([k]) => present.has(k)).map(([k, l]) => `<span><i class="cal-dot ${k}"></i>${l}</span>`).join('')
    + (monthCells.some(c => active.has(c.iso)) ? '<span><i class="cal-act-mark"></i>Aktiv</span>' : '');

  const sel = calendarUi.sel;
  const selItems = items.get(sel) || [];
  const selActive = active.has(sel) ? activityLog.filter(a => localDateKey(a.timestamp) === sel && a.category !== 'challenge' && a.category !== 'round') : [];

  const upcoming = [];
  for (let d = today; d <= upcomingEnd && upcoming.length < 6; d = calIsoAddDays(d, 1)) {
    if (d === calendarUi.sel) continue; // steht schon oben beim gewählten Tag
    (items.get(d) || []).forEach(it => {
      if (upcoming.length >= 6) return;
      if (it.kind === 'event' && !calEventIsDone(it.ev)) upcoming.push({ d, it });
      if (it.kind === 'challenge' && !it.done) upcoming.push({ d, it });
    });
  }

  // v4.205.0: „Plan“ steht oben bei Training, Runde und Turnier; der Abschnitt „Pläne“ erscheint nur,
  // wenn ein Plan läuft oder ein Termin auf seine Vorbereitung wartet
  const ownPlanRunning = !!(ownPlan && calOwnSessions().some(e => !e.done && e.date >= today));
  const plansHtml = calOwnSectionHtml() + calPrepSectionHtml();
  const prepIds = new Set(calPrepCandidates().filter(e => !calPrepSessions(e.id).length).map(e => e.id));

  root.innerHTML = `
  <article class="md-home-card cal-card">
    <div class="cal-head">
      <button type="button" class="md-icon-btn" aria-label="Vorheriger Monat" onclick="calendarShiftMonth(-1)"><span class="material-symbols-rounded">chevron_left</span></button>
      <div class="cal-title"><strong>${CAL_MONTHS[m - 1]} ${y}</strong>${calendarUi.month !== today.slice(0, 7) || sel !== today ? `<button type="button" class="cal-today-btn" onclick="calendarGoToday()">Heute</button>` : ''}</div>
      <button type="button" class="md-icon-btn" aria-label="Nächster Monat" onclick="calendarShiftMonth(1)"><span class="material-symbols-rounded">chevron_right</span></button>
    </div>
    <div class="cal-grid" role="group" aria-label="${CAL_MONTHS[m - 1]} ${y}">
      ${CAL_WEEKDAYS.map(w => `<span class="cal-wd" aria-hidden="true">${w}</span>`).join('')}
      ${grid}
    </div>
    ${legendHtml ? `<div class="cal-legend" aria-hidden="true">${legendHtml}</div>` : ''}
  </article>

  ${calendarUi.own ? calOwnFormHtml() : calendarUi.prep ? calPrepFormHtml() : calendarUi.form ? calFormHtml() : `
  <div class="cal-quick" role="group" aria-label="Termin planen">
    ${Object.entries(CAL_TYPES).map(([k, x]) => `<button type="button" class="cal-quick-btn ${k}" onclick="openCalendarForm('${k}', '${sel}')"><span class="material-symbols-rounded">${x.icon}</span><span>${x.label}<small>planen</small></span></button>`).join('')}
    <button type="button" class="cal-quick-btn plan" onclick="openOwnPlanForm()"><span class="material-symbols-rounded">event_note</span><span>Plan<small>${ownPlanRunning ? 'anpassen' : 'erstellen'}</small></span></button>
  </div>`}

  <div class="md-home-section">${calDayLong(sel)}${sel === today ? ' · Heute' : ''}</div>
  <div class="md-home-stack cal-agenda">
    ${selItems.map(it => calItemHtml(it, sel)).join('')}
    ${selActive.length ? `<button type="button" class="cal-item act" onclick="switchMainTab('activity')">
      <span class="cal-item-icon"><span class="material-symbols-rounded filled">bolt</span></span>
      <span class="cal-item-text"><span class="cal-item-meta">Aktiv · ${selActive.length} ${selActive.length === 1 ? 'Eintrag' : 'Einträge'} im Verlauf</span><strong>${escRound((typeof timelineItemNow === 'function' ? timelineItemNow(selActive[0]) : selActive[0]).title)}${selActive.length > 1 ? ` + ${selActive.length - 1} weitere` : ''}</strong></span>
      <span class="material-symbols-rounded cal-item-chev" aria-hidden="true">chevron_right</span></button>` : ''}
    ${!selItems.length && !selActive.length ? `<p class="sc-hint cal-empty">${sel < today ? 'An diesem Tag ist nichts eingetragen.' : 'Noch nichts geplant – tippe oben auf Training, Runde oder Turnier.'}</p>` : ''}
  </div>

  ${calReviewEvents().length ? `<div class="md-home-section">Rückblick</div>
  ${calReviewEvents().map(calReviewCardHtml).join('')}` : ''}

  ${plansHtml ? `<div class="md-home-section">Pläne</div>
  ${plansHtml}` : ''}

  ${upcoming.length ? `<div class="md-home-section">Demnächst</div>
  <article class="md-home-card cal-upcoming">
    ${upcoming.map(({ d, it }) => {
      const isEv = it.kind === 'event';
      const type = isEv ? it.ev.type : 'chal';
      const title = isEv ? it.ev.title : `${challengeDisplayName()} · Einheit ${it.num}`;
      const sub = isEv ? [it.ev.time ? `${it.ev.time} Uhr` : '', it.ev.place].filter(Boolean).join(' · ') : it.title;
      const needsPrep = isEv && prepIds.has(it.ev.id);
      return `<button type="button" class="cal-up-row" onclick="calendarSelectDay('${d}')">
        <span class="cal-up-date ${d === today ? 'today' : ''}"><small>${CAL_WEEKDAYS[calWeekdayIdx(d)]}</small>${Number(d.slice(8))}.${Number(d.slice(5, 7))}.</span>
        <i class="cal-dot ${type}"></i>
        <span class="cal-up-text"><strong>${escRound(title)}</strong>${sub ? `<span>${escRound(sub)}</span>` : ''}${needsPrep ? '<span class="cal-up-prep"><span class="material-symbols-rounded" aria-hidden="true">model_training</span>Noch nicht vorbereitet</span>' : ''}</span>
        <span class="cal-up-rel">${calRelLabel(d)}</span>
      </button>`;
    }).join('')}
    <button type="button" class="md-text-btn cal-export" onclick="exportUpcomingCalendar()"><span class="material-symbols-rounded">ios_share</span>Alle kommenden in den Handy-Kalender</button>
  </article>` : ''}`;
}
