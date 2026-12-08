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
const CAL_PLAN_PLACES = ['both', 'range', 'green', 'home'];
const CAL_PLAN_MINUTES = [15, 30, 45, 60, 90];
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
      plan: e.type === 'training' ? calSanitizePlan(e.plan) : null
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

/* Trainingsvorschlag aus der aktuellen Performance.
   areas: [{ key: 'tee'|'approach'|'short'|'putting', level: HCP-Niveau aus den Runden oder null,
             sg: Strokes Gained pro 18 Loch oder null, weeks: Trainingstage je Woche (älteste zuerst) }]
   hcp: eigener Handicap-Index oder null.
   Schwäche: Strokes Gained, sonst Abstand des Bereichs-Niveaus zum eigenen Handicap (4 HCP ≈ 1 Schlag).
   Dazu ein Aufschlag für Bereiche, die in den letzten 3 Wochen kaum trainiert wurden. */
function calSuggestTraining(areas, hcp) {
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
  const primary = scored[0] || null;
  const second = scored[1];
  const secondary = primary && second && second.priority > 0.25 && second.priority >= primary.priority * 0.4 ? second : null;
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
  module.exports = { calIsValidIso, calIsoAddDays, calWeekdayIdx, calShiftMonthKey, calMonthGrid, sanitizePlannedEvents, calSanitizePlan, calSuggestTraining, calExpandSeries, calIcsText, calIcsEscape, calIcsFold };
}

/* ---------- App-Teil ---------- */

let plannedEvents = [];   // { id, date, time, type, title, place, note, done, series }
let calendarUi = { month: '', sel: '', form: null };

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
  const shift = paused && isValidIsoDate(challengePausedOn) ? Math.max(0, daysBetweenKeys(challengePausedOn, today)) : 0;
  return getChallengeSessions().map(s => {
    const done = completedChallengeDays.has(s.day);
    const doneOn = done && customChallenge ? customChallenge.doneOn[s.day] : '';
    const date = isValidIsoDate(doneOn) ? doneOn : getChallengeIsoForDay(challengeStartDate, s.day + (done ? 0 : shift));
    let title;
    if (s.custom) title = `${challengePlaceOf(s.place).label} · ${s.focus}`;
    else title = (s.levels[challengeLevel] || s.levels.beginner).title;
    return { kind: 'challenge', date, day: s.day, num: s.sessionNum, total: getChallengeSessions().length, title, duration: s.duration, done, paused, overdue: !done && date < today };
  }).filter(x => x.date);
}

function roundStrokesInfo(r) {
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
    else if (r.status === 'done' && r.h.some(x => x.s !== null)) add(r.date, { kind: 'played', round: r });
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
  return scoredRounds.find(r => r.date === date && r.status === 'done' && r.h.some(x => x.s !== null)) || null;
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
  const drop = new Set([ev.id, ...(alsoLater ? later.map(e => e.id) : [])]);
  plannedEvents = plannedEvents.filter(e => !drop.has(e.id));
  if (calendarUi.form && drop.has(calendarUi.form.id)) calendarUi.form = null;
  savePersistedState();
  renderCalendarView();
  renderTodayPlanCard();
}

function toggleCalendarEventDone(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (!ev) return;
  ev.done = !ev.done;
  savePersistedState();
  renderCalendarView();
  renderTodayPlanCard();
  if (ev.done) showToast(`${ev.title} erledigt ✓`);
}

// Geplante Runde/Turnier: Scorekarte mit dem Platz des Termins öffnen
function startRoundFromEvent(id) {
  const ev = plannedEvents.find(e => e.id === id);
  if (activeScoredRound()) { openRoundsPage('play'); return; }
  openNewRoundForm();
  if (ev && ev.place && roundsUi.form) { roundsUi.form.course = ev.place; renderRoundsView(); }
}

function openCalendarChallenge(day) {
  switchMainTab('challenge');
  if (challengeStatus !== 'none' && !isChallengePaused()) selectChallengeDay(day);
}

function openCalendarRound(id) {
  setRoundsMode('detail', id);
}

/* ---------- Trainingsvorschlag aus der Performance (v4.82.0) ---------- */

// Bereiche wie unter Performance → Übersicht: Niveau aus den letzten Runden, Strokes Gained, Training je Woche
function calPerformanceAreas() {
  const recent = finishedRounds().slice(0, PERF_ROUNDS);
  const agg = computeRoundsAggregate(recent);
  const sgAgg = computeRoundsAggregate(finishedRounds().slice(0, SG_ROUNDS));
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
  return { areas, hcp, res: calSuggestTraining(areas, hcp), rounds: Math.min(PERF_ROUNDS, finishedRounds().length) };
}

// Begründung je vorgeschlagenem Bereich
function calSuggestionReason(entry, area, basis, hcp) {
  const parts = [];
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
    if (list.length === 1 && list[0] === 'fitness') f.plan.p = 'home';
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
  return `<div class="cal-sug">
    <span class="cal-sug-kicker"><span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span>Vorschlag aus deiner Performance</span>
    <strong class="cal-sug-title">${escRound(checkinFocusLabel(res.plan.f))}</strong>
    <ul class="cal-sug-why">
      ${picks.map(p => `<li><b>${escRound(byKey[p.key].label)}:</b> ${escRound(calSuggestionReason(p, byKey[p.key], res.basis, hcp))}</li>`).join('')}
    </ul>
    <span class="cal-sug-basis">Basis: ${basisTxt}.</span>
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
  switchMainTab('stats');
  const card = document.getElementById('dailyCheckinCard');
  if (card) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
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
      <span class="cal-item-text"><span class="cal-item-meta">${live ? `Laufende Runde · Loch ${r.cur + 1}` : 'Gespielt'}</span><strong>${escRound(r.course || 'Runde')}</strong><span class="cal-item-sub">${info.holes ? `${info.strokes} Schläge · ${formatToPar(info.toPar)} · ${info.holes} Loch` : `${r.holes} Loch`}</span></span>
      <span class="material-symbols-rounded cal-item-chev" aria-hidden="true">chevron_right</span>
    </button>`;
  }
  const ev = it.ev;
  const t = CAL_TYPES[ev.type];
  const done = calEventIsDone(ev);
  const played = (ev.type === 'round' || ev.type === 'tournament') && calPlayedRoundOn(ev.date);
  const canStart = (ev.type === 'round' || ev.type === 'tournament') && ev.date === today && !played;
  const meta = [t.label, ev.time ? `${ev.time} Uhr` : '', ev.series ? 'wöchentlich' : '', done ? (played && !ev.done ? 'gespielt ✓' : 'erledigt ✓') : ''].filter(Boolean).join(' · ');
  return `<div class="cal-item ${ev.type} ${done ? 'is-done' : ''}">
    <span class="cal-item-icon"><span class="material-symbols-rounded filled">${t.icon}</span></span>
    <span class="cal-item-text"><span class="cal-item-meta">${meta}</span><strong>${escRound(ev.title)}</strong>${ev.place ? `<span class="cal-item-sub"><span class="material-symbols-rounded" aria-hidden="true">location_on</span>${escRound(ev.place)}</span>` : ''}${ev.note ? `<span class="cal-item-note">${escRound(ev.note)}</span>` : ''}${ev.plan ? (() => { const dr = calPlanDrills(ev.plan); return `<span class="cal-item-plan"><span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span><span>${escRound(calPlanSummary(ev.plan))}${dr.length ? `<br><small>${dr.length} Übungen: ${escRound(dr.map(d => d.title).join(', '))}</small>` : ''}</span></span>`; })() : ''}
      <span class="cal-item-actions">
        ${canStart ? `<button type="button" class="cal-act primary" onclick="startRoundFromEvent('${ev.id}')"><span class="material-symbols-rounded">play_arrow</span>Runde starten</button>` : ''}
        ${ev.type === 'training' && ev.date === today && !ev.done ? `<button type="button" class="cal-act primary" onclick="startPlannedTraining('${ev.id}')"><span class="material-symbols-rounded">play_arrow</span>${ev.plan ? 'Plan starten' : 'Tagestraining'}</button>` : ''}
        ${!played && ev.date <= today ? `<button type="button" class="cal-act" aria-pressed="${ev.done}" onclick="toggleCalendarEventDone('${ev.id}')"><span class="material-symbols-rounded">${ev.done ? 'undo' : 'check'}</span>${ev.done ? 'Offen' : 'Erledigt'}</button>` : ''}
        <button type="button" class="cal-act" onclick="editCalendarEvent('${ev.id}')"><span class="material-symbols-rounded">edit</span>Ändern</button>
        ${ev.date >= today ? `<button type="button" class="cal-act" onclick="exportCalendarEvent('${ev.id}')" title="In den Handy-Kalender übernehmen"><span class="material-symbols-rounded">event_upcoming</span>Handy</button>` : ''}
        <button type="button" class="cal-act icon" aria-label="Termin löschen" onclick="deleteCalendarEvent('${ev.id}')"><span class="material-symbols-rounded">delete</span></button>
      </span>
    </span>
  </div>`;
}

function calPlaceSuggestions() {
  const names = new Set();
  COURSE_PRESETS.forEach(c => names.add(c.name));
  savedCourses.forEach(c => names.add(c.name));
  scoredRounds.forEach(r => { if (r.course) names.add(r.course); });
  plannedEvents.forEach(e => { if (e.place) names.add(e.place); });
  return [...names].sort((a, b) => a.localeCompare(b, 'de')).slice(0, 60);
}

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
    <label class="cal-field"><span>${f.type === 'training' ? 'Ort' : 'Platz'}</span><input class="sc-input" type="text" maxlength="60" list="calPlaceList" placeholder="${placeHint}" value="${escRound(f.place)}" oninput="setCalendarFormField('place', this.value)" /></label>
    <datalist id="calPlaceList">${calPlaceSuggestions().map(n => `<option value="${escRound(n)}"></option>`).join('')}</datalist>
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

  const sel = calendarUi.sel;
  const selItems = items.get(sel) || [];
  const selActive = active.has(sel) ? activityLog.filter(a => localDateKey(a.timestamp) === sel && a.category !== 'challenge' && a.category !== 'round') : [];

  const upcoming = [];
  for (let d = today; d <= upcomingEnd && upcoming.length < 6; d = calIsoAddDays(d, 1)) {
    (items.get(d) || []).forEach(it => {
      if (upcoming.length >= 6) return;
      if (it.kind === 'event' && !calEventIsDone(it.ev)) upcoming.push({ d, it });
      if (it.kind === 'challenge' && !it.done) upcoming.push({ d, it });
    });
  }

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
    <div class="cal-legend" aria-hidden="true">
      <span><i class="cal-dot chal"></i>Challenge</span>
      <span><i class="cal-dot training"></i>Training</span>
      <span><i class="cal-dot round"></i>Runde</span>
      <span><i class="cal-dot tournament"></i>Turnier</span>
      <span><i class="cal-dot played"></i>Gespielt</span>
      <span><i class="cal-act-mark"></i>Aktiv</span>
    </div>
  </article>

  ${calendarUi.form ? calFormHtml() : `
  <div class="cal-quick" role="group" aria-label="Termin planen">
    ${Object.entries(CAL_TYPES).map(([k, x]) => `<button type="button" class="cal-quick-btn ${k}" onclick="openCalendarForm('${k}', '${sel}')"><span class="material-symbols-rounded">${x.icon}</span><span>${x.label}<small>planen</small></span></button>`).join('')}
  </div>`}

  <div class="md-home-section">${calDayLong(sel)}${sel === today ? ' · Heute' : ''}</div>
  <div class="md-home-stack cal-agenda">
    ${selItems.map(it => calItemHtml(it, sel)).join('')}
    ${selActive.length ? `<button type="button" class="cal-item act" onclick="switchMainTab('activity')">
      <span class="cal-item-icon"><span class="material-symbols-rounded filled">bolt</span></span>
      <span class="cal-item-text"><span class="cal-item-meta">Aktiv · ${selActive.length} ${selActive.length === 1 ? 'Eintrag' : 'Einträge'} im Verlauf</span><strong>${escRound(selActive[0].title)}${selActive.length > 1 ? ` + ${selActive.length - 1} weitere` : ''}</strong></span>
      <span class="material-symbols-rounded cal-item-chev" aria-hidden="true">chevron_right</span></button>` : ''}
    ${!selItems.length && !selActive.length ? `<p class="sc-hint cal-empty">${sel < today ? 'An diesem Tag ist nichts eingetragen.' : 'Noch nichts geplant – tippe oben auf Training, Runde oder Turnier.'}</p>` : ''}
  </div>

  <div class="md-home-section">Demnächst</div>
  <article class="md-home-card cal-upcoming">
    ${upcoming.length ? upcoming.map(({ d, it }) => {
      const isEv = it.kind === 'event';
      const type = isEv ? it.ev.type : 'chal';
      const title = isEv ? it.ev.title : `${challengeDisplayName()} · Einheit ${it.num}`;
      const sub = isEv ? [it.ev.time ? `${it.ev.time} Uhr` : '', it.ev.place].filter(Boolean).join(' · ') : it.title;
      return `<button type="button" class="cal-up-row" onclick="calendarSelectDay('${d}')">
        <span class="cal-up-date ${d === today ? 'today' : ''}"><small>${CAL_WEEKDAYS[calWeekdayIdx(d)]}</small>${Number(d.slice(8))}.${Number(d.slice(5, 7))}.</span>
        <i class="cal-dot ${type}"></i>
        <span class="cal-up-text"><strong>${escRound(title)}</strong>${sub ? `<span>${escRound(sub)}</span>` : ''}</span>
        <span class="cal-up-rel">${calRelLabel(d)}</span>
      </button>`;
    }).join('') : '<p class="sc-hint" style="margin: 0;">In den nächsten Wochen steht nichts an. Plane ein Training, eine Runde oder ein Turnier – oder starte eine Challenge.</p>'}
    ${upcoming.length ? `<button type="button" class="md-text-btn cal-export" onclick="exportUpcomingCalendar()"><span class="material-symbols-rounded">ios_share</span>Alle kommenden in den Handy-Kalender</button>` : ''}
  </article>`;
}

/* ---------- Heute: nächster geplanter Termin ---------- */

function renderTodayPlanCard() {
  const card = document.getElementById('todayPlanCard');
  if (!card) return;
  const today = localDateKey();
  const limit = calIsoAddDays(today, 7);
  const next = plannedEvents.filter(e => e.date >= today && e.date <= limit && !calEventIsDone(e));
  if (!next.length) { card.classList.add('hidden'); card.innerHTML = ''; return; }
  const ev = next[0];
  const t = CAL_TYPES[ev.type];
  const more = next.length - 1;
  card.classList.remove('hidden');
  card.onclick = () => openCalendarAt(ev.date);
  card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCalendarAt(ev.date); } };
  card.innerHTML = `<div class="md-home-row">
      <span class="md-today-icon cal-today-icon ${ev.type}"><span class="material-symbols-rounded filled">${t.icon}</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${ev.date === today ? 'Heute geplant' : calRelLabel(ev.date)}${ev.time ? ` · ${ev.time} Uhr` : ''} · ${t.label}</span>
        <span class="md-today-title">${escRound(ev.title)}${ev.place ? ` · ${escRound(ev.place)}` : ''}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
    </div>
    ${more ? `<div class="md-home-meta">+ ${more} weitere${more === 1 ? 'r Termin' : ' Termine'} in den nächsten 7 Tagen</div>` : ''}`;
}
