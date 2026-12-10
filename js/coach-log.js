/* =========================================================================
   COACH-VERLAUF (v4.122.0)
   Was der Coach vorgeschlagen und getan hat – und ob es geholfen hat.
   Gespeichert werden nur Dinge, die sich später nicht mehr herleiten lassen:
   Empfehlungen, angenommene Vorschläge, beendete Pläne und Runden-Zusammenfassungen.
   Fazits, beendete Challenges, Monats- und Jahresreports entstehen beim Anzeigen aus den Daten.
   ========================================================================= */

const COACH_LOG_MAX = 300;
const COACH_LOG_KINDS = ['rec', 'take', 'end', 'course'];
const COACH_LOG_TOPICS = ['putting', 'tee', 'approach', 'short', 'course', 'basics'];
// Kennzahl, an der sich ein Hebel messen lässt (Schlüssel aus COACH_TREND_AREAS)
const COACH_LOG_METRIC = { putting: 'threePutts', tee: 'fw', approach: 'gir', short: 'scramble', course: 'pen', basics: 'toPar' };
const COACH_LOG_TOPIC_TITLE = { putting: 'Putten', tee: 'Abschlag', approach: 'Annäherung', short: 'Kurzspiel', course: 'Platz & Kopf', basics: 'Grundlagen' };
const COACH_LOG_BEFORE = 8;
const COACH_LOG_AFTER_MIN = 3;

let coachLog = [];
// Vorschlag, der gerade aus dem Coach heraus geöffnet wurde: { kind, at }
let coachLogPending = null;

function coachLogStr(v, max) {
  return typeof v === 'string' ? v.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max) : '';
}

function coachLogInt(v) {
  return Number.isInteger(v) && v >= 0 && v < 10000 ? v : 0;
}

// Ein Eintrag aus Speicher oder Backup; ungültige Einträge werden zu null
function coachLogSanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!COACH_LOG_KINDS.includes(raw.k) || !/^\d{4}-\d{2}-\d{2}$/.test(raw.d || '')) return null;
  const e = { k: raw.k, d: raw.d };
  const topic = COACH_LOG_TOPICS.includes(raw.topic) ? raw.topic : '';
  if (raw.k === 'rec') {
    if (!topic) return null;
    e.topic = topic;
    e.chal = coachLogStr(raw.chal, 30);
  } else if (raw.k === 'take' || raw.k === 'end') {
    if (raw.kind !== 'chal' && raw.kind !== 'plan') return null;
    e.kind = raw.kind;
    e.name = coachLogStr(raw.name, 60);
    if (!e.name) return null;
    if (topic) e.topic = topic;
    if (raw.k === 'take' && raw.from === 1) e.from = 1;
    if (raw.k === 'end') { e.done = coachLogInt(raw.done); e.total = coachLogInt(raw.total); }
  } else {
    e.rid = coachLogStr(raw.rid, 40);
    if (!e.rid) return null;
    e.course = coachLogStr(raw.course, 60);
    e.b = raw.b ? 1 : 0;
    e.t = raw.t ? 1 : 0;
    e.tips = coachLogInt(raw.tips);
    e.resets = coachLogInt(raw.resets);
  }
  return e;
}

function coachLogSanitize(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(coachLogSanitizeEntry).filter(Boolean).slice(0, COACH_LOG_MAX);
}

// Neuer Eintrag vorne; gibt die neue Liste zurück
function coachLogAdd(log, entry) {
  const e = coachLogSanitizeEntry(entry);
  if (!e) return log;
  return [e, ...log].slice(0, COACH_LOG_MAX);
}

// Empfehlung nur aufnehmen, wenn sie sich gegenüber der letzten geändert hat
function coachLogAddRec(log, topic, chal, today) {
  const last = log.find(e => e.k === 'rec');
  if (last && last.topic === topic && last.chal === (chal || '')) return log;
  return coachLogAdd(log, { k: 'rec', d: today, topic, chal: chal || '' });
}

// Zusammenfassung einer Runde: bestehenden Eintrag derselben Runde ersetzen
function coachLogUpsertCourse(log, entry) {
  const e = coachLogSanitizeEntry(Object.assign({ k: 'course' }, entry));
  if (!e) return log;
  const i = log.findIndex(x => x.k === 'course' && x.rid === e.rid);
  if (i < 0) return [e, ...log].slice(0, COACH_LOG_MAX);
  const old = log[i];
  if (old.b === e.b && old.t === e.t && old.tips === e.tips && old.resets === e.resets) return log;
  const next = log.slice();
  next[i] = Object.assign({}, e, { d: old.d });
  return next;
}

/* Hat es geholfen? Kennzahl des Hebels vor dem Start gegen die Runden danach.
   rounds: abgeschlossene Runden (beliebige Reihenfolge), metrics: coachTrendMetrics, areas: COACH_TREND_AREAS.
   Gibt { state: 'none' | 'wait' | 'better' | 'same' | 'worse', after, need, before?, now?, label?, unit? } */
function coachLogEffect(rounds, topic, since, metrics, areas) {
  const key = COACH_LOG_METRIC[topic];
  const area = (areas || []).find(a => a.key === key);
  if (!area || typeof metrics !== 'function') return { state: 'none' };
  const full = (rounds || []).filter(r => r && Array.isArray(r.h) && r.h.filter(x => x && typeof x.s === 'number').length >= 9);
  const before = full.filter(r => r.date < since).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, COACH_LOG_BEFORE);
  const after = full.filter(r => r.date >= since);
  if (before.length < COACH_LOG_AFTER_MIN) return { state: 'none' };
  if (after.length < COACH_LOG_AFTER_MIN) return { state: 'wait', after: after.length, need: COACH_LOG_AFTER_MIN };
  const was = metrics(before)[key];
  const now = metrics(after)[key];
  if (was === null || now === null) return { state: 'none' };
  const delta = now - was;
  const better = area.lowerBetter ? delta < 0 : delta > 0;
  const state = Math.abs(delta) < area.step ? 'same' : better ? 'better' : 'worse';
  return { state, after: after.length, before: area.fmt(was), now: area.fmt(now), label: area.label, unit: area.unit };
}

/* ---------- Mitschreiben aus der App ---------- */
function saveCoachLog() {
  if (typeof savePersistedState === 'function') savePersistedState();
}

function coachLogToday() {
  return typeof localDateKey === 'function' ? localDateKey() : new Date().toISOString().slice(0, 10);
}

// Aus der Übersicht: aktuelle Empfehlung festhalten (nur wenn sich etwas geändert hat)
function coachLogNoteRec(reco) {
  if (!reco || !COACH_LOG_TOPICS.includes(reco.topic)) return;
  const next = coachLogAddRec(coachLog, reco.topic, reco.chalKey, coachLogToday());
  if (next !== coachLog) { coachLog = next; saveCoachLog(); }
}

// Coach öffnet Challenge-Setup oder Plan-Formular: der nächste Start zählt als „aus Vorschlag“
function coachLogMarkPending(kind) {
  coachLogPending = { kind, at: Date.now() };
}

function coachLogLastRec() {
  return coachLog.find(e => e.k === 'rec') || null;
}

// Challenge gestartet oder Plan erstellt (das Speichern übernimmt der Aufrufer)
function coachLogNoteTake(kind, name) {
  const p = coachLogPending;
  coachLogPending = null;
  const fromCoach = !!(p && p.kind === kind && Date.now() - p.at < 60 * 60 * 1000);
  const rec = coachLogLastRec();
  coachLog = coachLogAdd(coachLog, { k: 'take', d: coachLogToday(), kind, name, topic: fromCoach && rec ? rec.topic : '', from: fromCoach ? 1 : 0 });
}

// Plan beendet oder ersetzt (das Speichern übernimmt der Aufrufer)
function coachLogNoteEnd(kind, name, done, total) {
  coachLog = coachLogAdd(coachLog, { k: 'end', d: coachLogToday(), kind, name, done, total });
}

// Auf der Runde: Briefing, Hinweise und Resets aus dem Coach-Zustand übernehmen
function coachLogSyncCourse(rs) {
  if (!rs || typeof scoredRounds === 'undefined') return;
  let next = coachLog;
  Object.keys(rs).forEach(id => {
    const st = rs[id];
    const round = scoredRounds.find(r => r.id === id);
    if (!st || !round) return;
    const seen = Array.isArray(st.seen) ? st.seen : [];
    const tips = seen.filter(t => /^(tip|streak)\d/.test(t)).length;
    const resets = seen.filter(t => /^reset\d/.test(t)).length;
    if (!st.b && !tips && !resets) return;
    next = coachLogUpsertCourse(next, { d: round.date, rid: id, course: round.course || '', b: st.b, t: st.t, tips, resets });
  });
  if (next !== coachLog) { coachLog = next; saveCoachLog(); }
}

/* ---------- Ansicht ---------- */
let coachLogFilter = 'all';
const COACH_LOG_FILTERS = [
  { key: 'all', label: 'Alle' },
  { key: 'rec', label: 'Empfehlungen' },
  { key: 'round', label: 'Runden' },
  { key: 'report', label: 'Reports' }
];

function coachLogMonthName(ym) {
  const m = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][Number(ym.slice(5, 7)) - 1];
  return `${m} ${ym.slice(0, 4)}`;
}

function coachLogDay(iso) {
  return `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.`;
}

function coachLogRounds() {
  return typeof coachHistory === 'function' ? coachHistory() : [];
}

// Alle Einträge, gespeichert und hergeleitet, neueste zuerst. Jeder mit group: rec | round | report
function coachLogEntries() {
  const today = coachLogToday();
  const rounds = coachLogRounds();
  const out = [];
  const trend = typeof coachTrendMetrics === 'function' && typeof COACH_TREND_AREAS !== 'undefined';
  coachLog.forEach((e, i) => {
    if (e.k === 'rec') {
      const prog = e.chal && typeof challengeProgramOf === 'function' ? challengeProgramOf(e.chal) : null;
      out.push({ d: e.d, o: i, group: 'rec', icon: 'lightbulb', title: `Empfehlung: ${COACH_LOG_TOPIC_TITLE[e.topic]}`,
        text: prog ? `Vorschlag: Challenge „${prog.title}“ oder ein eigener Plan.` : 'Vorschlag: Challenge oder eigener Plan.',
        act: "closeCoachSheet(); switchMainTab('performance')" });
    } else if (e.k === 'take') {
      const eff = e.from && e.topic && trend ? coachLogEffect(rounds, e.topic, e.d, coachTrendMetrics, COACH_TREND_AREAS) : null;
      out.push({ d: e.d, o: i, group: 'rec', icon: e.kind === 'chal' ? 'flag' : 'event_note', tone: 'take',
        title: `${e.kind === 'chal' ? 'Challenge gestartet' : 'Plan erstellt'}: ${e.name}`,
        text: e.from ? `Aus dem Vorschlag${e.topic ? ` zu ${COACH_LOG_TOPIC_TITLE[e.topic]}` : ''}.` : 'Selbst gewählt.',
        eff, take: !!e.from,
        act: e.kind === 'chal' ? "closeCoachSheet(); switchMainTab('challenge')" : 'closeCoachSheet(); openCoachOwnPlanCard()' });
    } else if (e.k === 'end') {
      out.push({ d: e.d, o: i, group: 'rec', icon: 'check_circle', title: `Plan beendet: ${e.name}`,
        text: e.total ? `${e.done} von ${e.total} Einheiten erledigt.` : 'Beendet.', act: "closeCoachSheet(); switchMainTab('calendar')" });
    } else if (e.k === 'course') {
      const bits = [];
      if (e.b) bits.push('Briefing');
      if (e.tips) bits.push(`${e.tips} ${e.tips === 1 ? 'Hinweis' : 'Hinweise'}`);
      if (e.resets) bits.push(`${e.resets} ${e.resets === 1 ? 'Reset' : 'Resets'}`);
      out.push({ d: e.d, o: i, group: 'round', icon: 'sports_golf', title: `Auf der Runde${e.course ? ` · ${e.course}` : ''}`,
        text: `${bits.join(' · ')}${e.t ? ' · Turnier-Modus' : ''}.`, act: `closeCoachSheet(); setRoundsMode('detail', '${escRound(e.rid)}')` });
    }
  });
  // Fazit nach der Runde (die letzten 40 Runden)
  if (typeof coachDebrief === 'function' && typeof coachProfileFor === 'function') {
    rounds.slice(0, 40).forEach(r => {
      let deb = null;
      try { deb = coachDebrief(r, coachProfileFor(r)); } catch (err) { deb = null; }
      if (!deb) return;
      const first = deb.lines[0];
      out.push({ d: r.date, o: 1000, group: 'round', icon: 'rate_review', title: `Fazit: ${r.course || 'Runde'}`,
        text: `${first ? `${first.title}. ` : ''}Hebel: ${COACH_LOG_TOPIC_TITLE[deb.drill.topic] || 'Kurzspiel'}.`,
        act: `closeCoachSheet(); setRoundsMode('detail', '${escRound(r.id)}')` });
    });
  }
  // Beendete Challenges
  if (typeof challengeHistory !== 'undefined') {
    challengeHistory.forEach(c => {
      if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(c.ended || '')) return;
      out.push({ d: c.ended, o: 500, group: 'rec', icon: 'check_circle', title: `Challenge beendet: ${c.name}`,
        text: `${c.done} von ${c.total} Einheiten erledigt.`, act: "closeCoachSheet(); switchMainTab('challenge')" });
    });
  }
  // Monatsreports für abgeschlossene Monate
  if (typeof coachMonthsWithData === 'function' && typeof coachShiftMonth === 'function') {
    const cur = today.slice(0, 7);
    coachMonthsWithData().filter(ym => ym < cur).slice(0, 24).forEach(ym => {
      out.push({ d: `${coachShiftMonth(ym, 1)}-01`, o: 2000, group: 'report', icon: 'calendar_month', title: `Monatsreport ${coachLogMonthName(ym)}`,
        text: 'Runden, Training und was sich verändert hat.', act: `openCoachMonthReport('${ym}')` });
    });
  }
  // Jahresreports: gespeicherte und abgeschlossene Jahre
  if (typeof coachYearsWithRounds === 'function') {
    const year = Number(today.slice(0, 4));
    coachYearsWithRounds().forEach(y => {
      const saved = typeof yearReports !== 'undefined' && yearReports[y] ? yearReports[y] : null;
      if (!saved && y >= year) return;
      out.push({ d: saved ? saved.savedAt : `${y + 1}-01-01`, o: 2001, group: 'report', icon: 'auto_awesome', title: `Jahresreport ${y}`,
        text: saved ? 'Gespeicherte Fassung deines Golfjahres.' : 'Dein Golfjahr im Rückblick.', act: `openCoachYearReport(${y})` });
    });
  }
  return out.sort((a, b) => (a.d === b.d ? a.o - b.o : a.d < b.d ? 1 : -1));
}

function coachLogEffectHtml(eff) {
  if (!eff || eff.state === 'none') return '';
  if (eff.state === 'wait') return `<span class="clog-eff wait">Wirkung: nach ${eff.need} Runden sichtbar (${eff.after} gespielt)</span>`;
  const word = { better: 'Spürbar besser', same: 'Noch kein Unterschied', worse: 'Noch nicht besser' }[eff.state];
  return `<span class="clog-eff ${eff.state}">${word}: ${escRound(eff.now)} statt ${escRound(eff.before)} ${escRound(eff.unit)}</span>`;
}

function coachLogSummary(entries) {
  const recs = coachLog.filter(e => e.k === 'rec').length;
  const takes = entries.filter(e => e.take);
  const helped = takes.filter(e => e.eff && e.eff.state === 'better').length;
  const parts = [`${recs} ${recs === 1 ? 'Empfehlung' : 'Empfehlungen'}`, `${takes.length} angenommen`];
  if (takes.length) parts.push(`${helped} mit spürbarer Wirkung`);
  return parts.join(' · ');
}

function coachLogHtml() {
  const all = coachLogEntries();
  const list = coachLogFilter === 'all' ? all : all.filter(e => e.group === coachLogFilter);
  const byMonth = [];
  list.forEach(e => {
    const ym = e.d.slice(0, 7);
    if (!byMonth.length || byMonth[byMonth.length - 1].ym !== ym) byMonth.push({ ym, items: [] });
    byMonth[byMonth.length - 1].items.push(e);
  });
  const chips = COACH_LOG_FILTERS.map(f => `<button type="button" class="coach-chip ${coachLogFilter === f.key ? 'on-plain' : ''}" aria-pressed="${coachLogFilter === f.key}" onclick="setCoachLogFilter('${f.key}')">${f.label}</button>`).join('');
  const empty = all.length
    ? '<p class="clog-empty">Keine Einträge für diesen Filter.</p>'
    : '<p class="clog-empty">Noch nichts da. Sobald der Coach etwas vorschlägt, du eine Runde spielst oder ein Report kommt, steht es hier.</p>';
  return `<div class="coach-head">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Verlauf</div>
      <h2 id="coachTitle" class="font-display coach-title">Was wir zusammen gemacht haben</h2>
    </div>
  </div>
  <p class="clog-summary">${coachLogSummary(all)}</p>
  <div class="coach-years clog-filters" role="group" aria-label="Einträge filtern">${chips}</div>
  ${byMonth.length ? byMonth.map(g => `<div class="clog-month">${coachLogMonthName(g.ym)}</div>
  <div class="clog-list">${g.items.map(e => `<button type="button" class="clog-item${e.tone ? ` ${e.tone}` : ''}" onclick="${e.act}">
      <span class="material-symbols-rounded clog-icon" aria-hidden="true">${e.icon}</span>
      <span class="clog-text"><strong>${escRound(e.title)}</strong><span>${escRound(e.text)}</span>${coachLogEffectHtml(e.eff)}</span>
      <span class="clog-date">${coachLogDay(e.d)}</span>
    </button>`).join('')}</div>`).join('') : empty}`;
}

function openCoachLog() {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  coachSheetOpen(coachLogHtml());
}

function setCoachLogFilter(key) {
  coachLogFilter = COACH_LOG_FILTERS.some(f => f.key === key) ? key : 'all';
  coachSheetOpen(coachLogHtml());
}

// Für „Daten verwalten“
function clearCoachLog() {
  if (typeof confirmReset === 'function' && !confirmReset('Den Coach-Verlauf (Empfehlungen, angenommene Vorschläge und Runden-Zusammenfassungen)')) return;
  coachLog = [];
  savePersistedState();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { coachLogSanitize, coachLogSanitizeEntry, coachLogAdd, coachLogAddRec, coachLogUpsertCourse, coachLogEffect, COACH_LOG_METRIC, COACH_LOG_MAX };
}
