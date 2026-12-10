/* Golf Pocket Trainer – Performance → Übersicht (v4.120.0, vorher v4.73.0).
   Der Coach führt durch die Seite:
   1. Coach-Karte: Lage in einem Satz, Begründung, Wochenplan zum Abhaken (aus dem größten Hebel).
   2. Handicap mit Verlauf, Ziel und Prognose.
   3. Bereiche als 2×2-Kacheln in Handicap-Sprache, verglichen mit dem eigenen Handicap.
   4. Was dein Coach sieht: die Trends der letzten Wochen mit Begründung.
   5. Training der letzten 4 Wochen und die letzte Runde, je mit einer Coach-Zeile.
   Klassisches Skript (global), geladen vor js/app.js. */
const PERF_DISCIPLINE_WEEKS = 4;
const PERF_ROUNDS = 10;

// Trainingstage der letzten 4 Wochen gegen das Wochenziel (3 Tage pro Woche)
function computePracticeDiscipline() {
  const today = localDateKey();
  const days = [...trainingDaySet()].filter(d => {
    const n = daysBetweenKeys(d, today);
    return n >= 0 && n < PERF_DISCIPLINE_WEEKS * 7;
  });
  const target = XP_RULES.weeklyGoalDays * PERF_DISCIPLINE_WEEKS;
  return { days: days.length, target, pct: Math.min(100, Math.round((days.length / target) * 100)) };
}

// Trainingstage je Woche, älteste zuerst (letzte 4 Wochen inkl. dieser)
function perfTrainingWeeks() {
  const thisWeek = weekKeyOf(localDateKey());
  const [y, m, d] = thisWeek.split('-').map(Number);
  const weeks = [];
  for (let i = PERF_DISCIPLINE_WEEKS - 1; i >= 0; i--) weeks.push(localDateKey(new Date(y, m - 1, d - 7 * i)));
  const count = new Map(weeks.map(w => [w, 0]));
  trainingDaySet().forEach(day => { const w = weekKeyOf(day); if (count.has(w)) count.set(w, count.get(w) + 1); });
  return weeks.map(w => count.get(w));
}

function perfAreaValue(area, agg) {
  return { fw: agg.fwPct, gir: agg.girPct, ud: agg.udPct, putts: agg.putts18 }[area.metric];
}

/* ---------- Pure Logik (getestet) ---------- */

// Niveau eines Bereichs gegen das eigene Handicap. gap > 0 = schwächer als das eigene HCP.
const PERF_VERDICTS = {
  strong: { label: 'Stärke', mark: '▲' },
  even: { label: 'Auf Niveau', mark: '●' },
  weak: { label: 'Etwas schwächer', mark: '▼' },
  focus: { label: 'Baustelle', mark: '▼' }
};

function perfAreaVerdict(level, hi) {
  if (typeof level !== 'number' || typeof hi !== 'number') return null;
  const gap = level - hi;
  if (gap <= -3) return 'strong';
  if (gap < 3) return 'even';
  if (gap < 8) return 'weak';
  return 'focus';
}

// Welcher Drill-Rubrik ein Hebel des Coaches entspricht
const COACH_PLAN_TOPIC = { putting: 'putting', tee: 'tee', approach: 'approach', short: 'short', penalty: 'course', doubles: 'course' };
const COACH_PLAN_TITLE = { putting: 'Putten', tee: 'Abschlag', approach: 'Annäherung', short: 'Kurzspiel', course: 'Platz & Kopf', basics: 'Grundlagen' };

// Zwei Drills der Rubrik: am längsten nicht geübte zuerst, bei Gleichstand je Woche rotiert.
// lastDone: { drillId: 'YYYY-MM-DD' } (fehlend = nie geübt)
function coachPlanPickDrills(drills, topic, lastDone, weekKey, n = 2) {
  const list = (drills || []).filter(d => d.topic === topic);
  if (!list.length) return [];
  const seed = Number(String(weekKey || '').replace(/\D/g, '')) || 0;
  const rot = list.map((d, i) => ({ d, k: (i + seed) % list.length, last: (lastDone && lastDone[d.id]) || '' }));
  rot.sort((a, b) => (a.last === b.last ? a.k - b.k : a.last < b.last ? -1 : 1));
  return rot.slice(0, n).map(x => x.d.id);
}

// Ein Satz zur Lage. ctx: { rounds, hcpDelta, since, perMonth, status, leakKey, better }
const COACH_LEAK_NAME = { putting: 'die Putts', tee: 'die Abschläge', approach: 'die Schläge ins Grün', short: 'die kurzen Schläge', penalty: 'sichere Ziele', doubles: 'die großen Fehler' };
const COACH_LEAK_START = { putting: 'Fang bei den Putts an.', tee: 'Fang beim Abschlag an.', approach: 'Fang bei den Schlägen ins Grün an.', short: 'Fang beim Kurzspiel an.', penalty: 'Fang mit sicheren Zielen an.', doubles: 'Fang damit an, große Fehler zu vermeiden.' };
const COACH_BETTER_REASON = {
  pen: 'weil du weniger Strafschläge machst',
  threePutts: 'weil du weniger 3-Putts hast',
  putts: 'weil du besser puttest',
  fw: 'weil du mehr Fairways triffst',
  gir: 'weil du mehr Grüns triffst',
  scramble: 'weil dein Kurzspiel mehr Pars rettet'
};

function coachOverviewHeadline(ctx) {
  const c = ctx || {};
  if (!c.rounds) return 'Lass uns loslegen.';
  const focus = c.leakKey && COACH_LEAK_NAME[c.leakKey] ? `Jetzt zählen ${COACH_LEAK_NAME[c.leakKey]}.` : 'Bleib dran.';
  if (c.status === 'reached') return 'Ziel erreicht. Zeit für ein neues.';
  if (typeof c.hcpDelta === 'number' && c.hcpDelta <= -0.5) return `Du bist auf gutem Weg. ${focus}`;
  if (c.status === 'rising' || (typeof c.hcpDelta === 'number' && c.hcpDelta >= 0.5)) return `Gerade läuft es zäh. ${COACH_LEAK_START[c.leakKey] || 'Wir drehen das.'}`;
  return `Dein Spiel ist stabil. ${c.leakKey ? `Der nächste Schritt: ${COACH_LEAK_NAME[c.leakKey]}.` : 'Zeit für den nächsten Schritt.'}`;
}

function coachOverviewReason(ctx) {
  const c = ctx || {};
  const parts = [];
  if (typeof c.hcpDelta === 'number' && Math.abs(c.hcpDelta) >= 0.5 && c.since) {
    const amount = Math.abs(c.hcpDelta).toFixed(1).replace('.', ',');
    const why = c.hcpDelta < 0 && c.better && COACH_BETTER_REASON[c.better] ? `, vor allem ${COACH_BETTER_REASON[c.better]}` : '';
    parts.push(`Dein Handicap ist seit ${c.since} um ${amount} ${c.hcpDelta < 0 ? 'gefallen' : 'gestiegen'}${why}.`);
  } else if (c.better && COACH_BETTER_REASON[c.better]) {
    parts.push(`Gut zu sehen: Du spielst besser, ${COACH_BETTER_REASON[c.better]}.`);
  }
  if (c.leakText) parts.push(c.leakText);
  return parts.join(' ');
}

// Text zum größten Hebel aus coachLeaks/coachProfile
function coachLeakSentence(leak, p) {
  if (!leak || !p) return '';
  const f = v => coachFmt(v);
  if (leak.key === 'putting') return `Auf dem Grün lässt du gerade die meisten Schläge liegen: im Schnitt ${f(p.threePutts18)} 3-Putts pro Runde.`;
  if (leak.key === 'penalty') return `Strafschläge kosten dich gerade am meisten: ${f(p.pen18)} pro Runde.`;
  if (leak.key === 'doubles') return `Doppel-Bogeys kosten dich gerade am meisten: ${f(p.doubles18)} pro Runde.`;
  if (leak.key === 'tee' && p.tee) return `Vom Tee gehen ${p.tee.pct} % deiner verfehlten Fairways ${COACH_SIDE[p.tee.side]}.`;
  if (leak.key === 'approach' && p.approach) return `${p.approach.pct} % deiner verfehlten Grüns liegen ${COACH_SIDE[p.approach.side]}.`;
  return '';
}

// Wie viele Schläge pro Runde es bringt, den Hebel zu halbieren (nur wo es sich ehrlich zählen lässt)
function coachLeakSaving(leak, p) {
  if (!leak || !p) return null;
  const v = leak.key === 'putting' ? p.threePutts18 : leak.key === 'penalty' ? p.pen18 : null;
  return typeof v === 'number' && v >= 1 ? Math.round(v / 2 * 2) / 2 : null;
}

// Coach-Zeile zum Training: diese Woche gegen das Wochenziel
function coachTrainingLine(thisWeek, goal, daysLeft) {
  const unit = n => (n === 1 ? 'Einheit' : 'Einheiten');
  if (thisWeek >= goal) return 'Wochenziel erreicht. Stark, so geht es voran!';
  const left = goal - thisWeek;
  const head = thisWeek ? `Diese Woche ${thisWeek} ${unit(thisWeek)}.` : 'Diese Woche noch kein Training.';
  if (left <= daysLeft) return `${head} Noch ${left} bis Sonntag, dann passt dein Ziel.`;
  return `${head} Das Wochenziel wird knapp, jede Einheit zählt.`;
}

/* ---------- Wochenplan ---------- */
function coachPlanTopicNow() {
  const p = coachProfile(coachHistory());
  const leak = coachLeaks(p)[0] || null;
  if (leak) return { topic: COACH_PLAN_TOPIC[leak.key] || 'basics', leak, p };
  // Ohne Leck: der schwächste Bereich gegen das eigene HCP
  const weakest = perfAreaRows().filter(a => a.gap !== null).sort((a, b) => b.gap - a.gap)[0];
  return { topic: weakest && weakest.gap > 0 ? weakest.area.key : 'basics', leak: null, p };
}

function coachWeekPlan() {
  const w = weekKeyOf(localDateKey());
  const now = coachPlanTopicNow();
  let wp = coachState.wp;
  const valid = wp && wp.w === w && Array.isArray(wp.ids) && wp.ids.every(id => TRAINING_DRILLS.some(d => d.id === id));
  if (!valid) {
    const lastDone = {};
    TRAINING_DRILLS.forEach(d => { const ds = repDates('drill', d.id); if (ds.length) lastDone[d.id] = ds.slice().sort().pop(); });
    const topic = TRAINING_DRILLS.some(d => d.topic === now.topic) ? now.topic : 'basics';
    const tip = now.leak ? now.leak.tip : (COACH_DRILL[topic] || {}).text || 'Feste Routine vor jedem Schlag.';
    wp = { w, topic, ids: coachPlanPickDrills(TRAINING_DRILLS, topic, lastDone, w), tip };
    coachState.wp = wp;
    saveCoachState();
  }
  const inWeek = day => weekKeyOf(day) === w;
  const items = wp.ids.map(id => {
    const d = TRAINING_DRILLS.find(x => x.id === id);
    return { kind: 'drill', id, title: d.title, sub: d.durationBalls || d.disciplineLabel || '', done: repDates('drill', id).some(inWeek) };
  });
  const roundDone = finishedRounds().some(r => inWeek(r.date));
  items.push({ kind: 'round', title: 'Auf der nächsten Runde', sub: wp.tip, done: roundDone });
  return { w, topic: wp.topic, title: COACH_PLAN_TITLE[wp.topic] || 'Training', items, done: items.filter(i => i.done).length };
}

// Haken = Drill heute als trainiert eintragen (wie in der Drill-Liste). Ein Haken von einem
// früheren Tag dieser Woche bleibt: zurücknehmen geht nur für heute.
function toggleCoachPlanItem(id) {
  const w = weekKeyOf(localDateKey());
  if (!hasRepOn('drill', id) && repDates('drill', id).some(d => weekKeyOf(d) === w)) {
    showToast('Diesen Drill hast du diese Woche schon trainiert.', 2600);
    return;
  }
  toggleDrillCompleted(id);
  renderPerformanceOverview();
}

function openCoachPlanDrill(id) {
  const d = TRAINING_DRILLS.find(x => x.id === id);
  if (!d) return;
  currentDrillPlace = 'any';
  switchMainTab('drills');
  setTrainingFilter(d.topic);
  setTimeout(() => {
    const el = document.getElementById(`drillcard-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('drill-flash');
    setTimeout(() => el.classList.remove('drill-flash'), 1600);
  }, 120);
}

/* ---------- Daten für die Seite ---------- */
function perfRefHcp() {
  if (typeof userHcp === 'number') return userHcp;
  const r = latestRoundHcp();
  if (r) return r.hi;
  const f = typeof hcpForecastNow === 'function' ? hcpForecastNow() : null;
  return f && typeof f.current === 'number' ? f.current : null;
}

function perfAreaRows() {
  const recent = statRounds().slice(0, PERF_ROUNDS);
  const agg = computeRoundsAggregate(recent);
  const hi = perfRefHcp();
  return PERF_AREAS.map(area => {
    const value = recent.length ? perfAreaValue(area, agg) : null;
    const level = value === null || value === undefined ? null : hcpLevelForMetric(area.metric, value);
    return { area, value, level, verdict: perfAreaVerdict(level, hi), gap: level !== null && hi !== null ? level - hi : null };
  });
}

const PERF_AREA_METRIC_TEXT = {
  tee: v => `${Math.round(v)} % Fairways`,
  approach: v => `${Math.round(v)} % Grüns getroffen`,
  short: v => `${Math.round(v)} % Up & Down`,
  putting: v => `${formatDec(v)} Putts pro Runde`
};

function perfLevelText(level) {
  return `≈ ${Math.round(level)}`;
}

/* ---------- Oberfläche ---------- */
function perfCoachLineHtml(html) {
  return `<div class="pc-line"><span class="pc-line-icon" aria-hidden="true"><span class="material-symbols-rounded">assignment</span></span><span>${html}</span></div>`;
}

function perfCoachHeroHtml(ctx, plan) {
  const items = plan.items.map(it => {
    const check = it.kind === 'drill'
      ? `<button type="button" class="pc-check-btn" onclick="toggleCoachPlanItem('${it.id}')" aria-pressed="${it.done}" aria-label="${escRound(it.title)}: ${it.done ? 'erledigt' : 'heute als trainiert eintragen'}"><span class="pc-check ${it.done ? 'on' : ''}"><span class="material-symbols-rounded" aria-hidden="true">check</span></span></button>`
      : `<span class="pc-check ${it.done ? 'on' : ''}" aria-hidden="true"><span class="material-symbols-rounded">check</span></span>`;
    const body = it.kind === 'drill'
      ? `<button type="button" class="pc-plan-text" onclick="openCoachPlanDrill('${it.id}')"><strong>${escRound(it.title)}</strong><span>${escRound(it.sub)}</span></button>`
      : `<div class="pc-plan-text"><strong>${escRound(it.title)}</strong><span>${escRound(it.sub)}</span></div>`;
    return `<li class="${it.done ? 'done' : ''}">${check}${body}</li>`;
  }).join('');
  const basis = ctx.rounds ? `aus ${ctx.rounds} ${ctx.rounds === 1 ? 'Runde' : 'Runden'} und deinem Training` : 'Dein Start';
  return `<article class="pc-hero">
    <div class="pc-hero-head">
      <span class="pc-avatar" aria-hidden="true"><span class="material-symbols-rounded">assignment</span></span>
      <div><div class="pc-kicker">Dein Coach</div><div class="pc-basis">${basis}</div></div>
    </div>
    <h2 class="pc-headline">${escRound(ctx.headline)}</h2>
    ${ctx.reason ? `<p class="pc-reason">${escRound(ctx.reason)}</p>` : ''}
    <div class="pc-kicker">Dein Plan für diese Woche · ${plan.title} · ${plan.done} von ${plan.items.length}</div>
    <ul class="pc-plan">${items}</ul>
    <div class="pc-btns">
      <button type="button" class="md-filled-btn" onclick="switchMainTab('calendar'); openCalendarForm('training')"><span class="material-symbols-rounded" style="font-size: 18px;">event</span><span>Training planen</span></button>
      <button type="button" class="md-outlined-btn" onclick="openDrillsForLeak('${plan.topic}')"><span class="material-symbols-rounded" style="font-size: 18px;">fitness_center</span><span>Passende Drills</span></button>
    </div>
  </article>`;
}

function perfHcpSparkSvg(index) {
  const pts = index.slice(-14);
  if (pts.length < 2) return '';
  const vals = pts.map(p => p.v);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = Math.max(1, hi - lo);
  const W = 104, H = 44;
  const xy = pts.map((p, i) => [4 + (i * (W - 12)) / (pts.length - 1), 4 + ((hi - p.v) / span) * (H - 8)]);
  // Tieferes Handicap = weiter unten, wie in der Prognose: fällt das Handicap, zeigt die Linie nach unten
  const path = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const last = xy[xy.length - 1];
  return `<svg class="pc-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Handicap-Verlauf von ${formatHcp(vals[0])} auf ${formatHcp(vals[vals.length - 1])}"><path d="${path}"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5"/></svg>`;
}

function perfHcpCardHtml(f, ctx) {
  const cur = typeof f.current === 'number' ? f.current : null;
  if (cur === null) {
    return `<article class="md-home-card pc-hcp">
      <div class="pc-hcp-label">Handicap-Index</div>
      <p class="sc-hint" style="margin: 0;">Trag deinen Handicap-Index ein oder spiel ein paar Runden über 18 Loch, dann siehst du hier Verlauf und Prognose.</p>
      ${hcpEditorOpen ? hcpEditorHtml() : hcpRowHtml()}
    </article>`;
  }
  const deltaChip = typeof ctx.hcpDelta === 'number' && Math.abs(ctx.hcpDelta) >= 0.1
    ? `<span class="pc-chip ${ctx.hcpDelta < 0 ? 'good' : 'bad'}">${ctx.hcpDelta < 0 ? '−' : '+'}${formatDec(Math.abs(ctx.hcpDelta))} seit ${ctx.since}</span>` : '';
  let goal = '';
  if (typeof f.goal === 'number') {
    const start = ctx.start !== null && ctx.start > f.goal ? ctx.start : cur;
    const pct = start > f.goal ? Math.max(0, Math.min(100, ((start - cur) / (start - f.goal)) * 100)) : 100;
    const when = f.status === 'eta' ? ` · etwa ${hcpfMonthLabel(f.eta)}` : f.status === 'reached' ? ' · erreicht' : '';
    const rest = Math.max(0, Math.round((cur - f.goal) * 10) / 10);
    goal = `<div class="pc-goal"><span><b>Ziel ${formatHcp(f.goal)}</b>${when}</span><span>${rest ? `noch ${formatDec(rest)}` : ''}</span></div>
      <div class="pc-bar"><i style="width: ${pct.toFixed(0)}%;"></i></div>`;
  }
  let line = '';
  if (typeof f.goal !== 'number') line = 'Trag im Profil ein Ziel-Handicap ein, dann rechne ich dir aus, wann du es erreichst.';
  else if (ctx.saving && f.status !== 'reached') line = `Halbierst du ${ctx.leakKey === 'putting' ? 'die 3-Putts' : 'die Strafschläge'}, sparst du rund ${formatDec(ctx.saving)} ${ctx.saving === 1 ? 'Schlag' : 'Schläge'} pro Runde.`;
  else if (f.status === 'eta') line = `Bei deinem Tempo (${f.perMonth < 0 ? '−' : '+'}${formatDec(Math.abs(f.perMonth))} pro Monat) klappt das.`;
  else if (f.status === 'flat' || f.status === 'rising') line = 'Mit dem jetzigen Tempo erreichst du das Ziel nicht. Der Wochenplan oben setzt beim größten Hebel an.';
  else if (f.status === 'need-data') line = hcpForecastText(f).text;
  return `<article class="md-home-card pc-hcp" role="button" tabindex="0" onclick="switchMainTab('roundstats')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();switchMainTab('roundstats');}" aria-label="Handicap ${formatHcp(cur)} – Prognose im Detail">
    <div class="pc-hcp-top">
      <div style="flex: 1; min-width: 0;">
        <div class="pc-hcp-label">Handicap-Index</div>
        <div class="pc-hcp-val"><b>${formatHcp(cur)}</b>${deltaChip}</div>
      </div>
      ${perfHcpSparkSvg(f.index)}
    </div>
    ${goal}
    ${line ? perfCoachLineHtml(escRound(line)) : ''}
  </article>`;
}

function perfAreasHtml(rows, planTopic, hi) {
  const tiles = rows.map(({ area, value, level, verdict }) => {
    const v = verdict ? PERF_VERDICTS[verdict] : null;
    const focus = area.key === planTopic;
    const action = value === null || value === undefined ? `openRoundsPage('auto')` : `openRoundMetric('${area.metric}')`;
    return `<button type="button" class="pc-tile ${verdict || 'none'} ${focus ? 'coachfocus' : ''}" onclick="${action}" aria-label="${area.label}: ${level === null ? 'noch keine Werte' : `Niveau ${perfLevelText(level)}${v ? `, ${v.label}` : ''}`}${focus ? ', Coach-Fokus' : ''}">
      <span class="pc-tile-name">${area.label}</span>
      <span class="pc-tile-lvl">${level === null ? '–' : perfLevelText(level)}</span>
      <span class="pc-tile-metric">${value === null || value === undefined ? 'Noch keine Werte' : PERF_AREA_METRIC_TEXT[area.key](value)}</span>
      ${v ? `<span class="pc-badge ${verdict}">${v.mark} ${v.label}</span>` : ''}
      ${focus ? '<span class="pc-focus"><span class="material-symbols-rounded" aria-hidden="true">assignment</span>Coach-Fokus</span>' : ''}
    </button>`;
  }).join('');
  return `<div class="pc-section"><span>Deine Bereiche</span><span>${hi !== null ? `vs. dein HCP ${formatHcp(hi)}` : 'Niveau als Handicap'}</span></div>
    <div class="pc-tiles">${tiles}</div>
    <p class="sc-hint" style="margin: 0 0.25rem;">Die Zahl ist das Niveau des Bereichs als Handicap, aus deinen letzten ${PERF_ROUNDS} Runden. Tippen zeigt den Verlauf.</p>`;
}

const COACH_SEES_FOLLOW = {
  pen: 'Die sicheren Ziele wirken, bleib dabei.',
  fw: 'Dein Abschlag trägt dich gerade.',
  threePutts: 'Das Putt-Training zahlt sich aus.',
  putts: 'Das Putt-Training zahlt sich aus.',
  gir: 'Deine Eisen werden verlässlicher.',
  scramble: 'Dein Kurzspiel rettet mehr Pars.'
};

function perfCoachSeesHtml(t, planTopic) {
  const items = t ? t.items.slice(0, 3) : [];
  const lines = items.length ? items.map(i => {
    const lowerBetter = (COACH_TREND_AREAS.find(a => a.key === i.key) || {}).lowerBetter;
    const arrow = lowerBetter ? (i.better ? 'south' : 'north') : (i.better ? 'north' : 'south');
    const follow = i.better ? (COACH_SEES_FOLLOW[i.key] || '') : (i.topic && i.topic === planTopic ? 'Deshalb steht es diese Woche in deinem Plan.' : 'Behalte das im Blick.');
    return `<div class="pc-trend"><span class="pc-trend-icon ${i.better ? 'good' : 'bad'}"><span class="material-symbols-rounded" aria-hidden="true">${arrow}</span></span><div><strong>${escRound(i.title)}</strong><p>${escRound(i.text)}${follow ? ` ${escRound(follow)}` : ''}</p></div></div>`;
  }).join('') : `<div class="pc-trend"><span class="pc-trend-icon"><span class="material-symbols-rounded" aria-hidden="true">trending_flat</span></span><div><strong>${t ? 'Stabil' : 'Noch zu früh'}</strong><p>${t ? 'Keine deutlichen Veränderungen. Du spielst konstant auf deinem Niveau.' : 'Trends zeige ich dir ab 5 Runden.'}</p></div></div>`;
  return `<article class="md-home-card pc-sees">
    <div class="pc-card-head"><strong>Was dein Coach sieht</strong><span>${t ? (t.byDate ? 'letzte 4 Wochen' : `letzte ${t.recentN} Runden`) : ''}</span></div>
    ${lines}
    <div class="pc-links"><button type="button" class="md-text-btn" onclick="openCoachMonthReport()">Monatsreport ›</button><button type="button" class="md-text-btn" onclick="openCoachYearReport()">Jahresreport ›</button></div>
  </article>`;
}

function perfTrainingHtml() {
  const dsc = computePracticeDiscipline();
  const weeks = perfTrainingWeeks();
  const goal = XP_RULES.weeklyGoalDays;
  const today = new Date();
  const daysLeft = 7 - ((today.getDay() + 6) % 7);
  return `<article class="md-home-card pc-train" role="button" tabindex="0" onclick="switchMainTab('activity')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();switchMainTab('activity');}" aria-label="Training: ${dsc.days} von ${dsc.target} Tagen in 4 Wochen – Verlauf ansehen">
    <div class="pc-card-head"><strong>Training</strong><span>${dsc.days} von ${dsc.target} Tagen · 4 Wochen</span></div>
    <div class="pc-weeks" aria-hidden="true">${weeks.map(n => `<i class="${n >= goal ? 'full' : n ? 'part' : ''}"></i>`).join('')}</div>
    ${perfCoachLineHtml(escRound(coachTrainingLine(weeks[weeks.length - 1], goal, daysLeft)))}
  </article>`;
}

function perfLastRoundHtml() {
  const active = activeScoredRound();
  if (active) {
    const st = computeRoundStats(active);
    return `<article class="md-home-card pc-last">
      <div class="pc-last-top"><div style="flex: 1; min-width: 0;"><div class="pc-hcp-label">Runde läuft · ${escRound(active.course)}</div><div>Loch ${active.cur + 1} von ${active.holes}${st.played ? ` · ${st.strokes} (${formatToPar(st.toPar)})` : ''}</div></div>
      <button type="button" class="md-filled-btn" onclick="openRoundsPage('play')">Weiter scoren</button></div>
    </article>`;
  }
  const last = finishedRounds()[0];
  const scoreBtn = `<button type="button" class="md-filled-btn" onclick="openRoundsPage('auto'); openNewRoundForm();"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Runde scoren</span></button>`;
  if (!last) {
    return `<article class="md-home-card pc-last"><div class="pc-last-top"><div style="flex: 1;">Noch keine Runde gescort.</div>${scoreBtn}</div></article>`;
  }
  const st = computeRoundStats(last);
  const base = coachProfile(coachHistory().filter(r => r.id !== last.id && r.date <= last.date));
  const d = coachDebrief(last, base);
  const first = d && d.lines.length ? d.lines[0] : null;
  const ago = daysBetweenKeys(last.date, localDateKey());
  const when = ago === 0 ? 'heute' : ago === 1 ? 'gestern' : `vor ${ago} Tagen`;
  return `<article class="md-home-card pc-last">
    <button type="button" class="pc-last-main" onclick="setRoundsMode('detail', '${last.id}')"><span class="pc-hcp-label">Letzte Runde · ${when}</span><span><b>${st.strokes}</b> (${formatToPar(st.toPar)}) · ${escRound(last.course)}</span></button>
    ${first ? `<button type="button" class="pc-line-btn" onclick="setRoundsMode('detail', '${last.id}')">${perfCoachLineHtml(`Fazit: ${escRound(first.title)}. ${escRound(first.text)} <b>Fazit lesen ›</b>`)}</button>` : ''}
    <div class="pc-btns">${scoreBtn}</div>
  </article>`;
}

function perfOverviewContext(f) {
  const hist = coachHistory();
  const recent = hist.slice(0, PERF_ROUNDS);
  const now = coachPlanTopicNow();
  const t = coachTrendsNow();
  const better = t ? (t.items.find(i => i.better && COACH_BETTER_REASON[i.key]) || {}).key : null;
  const today = localDateKey();
  const idx = (f.index || []).filter(p => daysBetweenKeys(p.date, today) <= 365);
  const start = idx.length ? idx[0].v : null;
  const cur = typeof f.current === 'number' ? f.current : null;
  const hcpDelta = start !== null && cur !== null && idx.length >= 3 ? Math.round((cur - start) * 10) / 10 : null;
  const since = idx.length ? hcpfMonthLabel(idx[0].date, idx[0].date.slice(0, 4) !== today.slice(0, 4)) : null;
  const ctx = {
    rounds: recent.length, hcpDelta, since, start, status: f.status, perMonth: f.perMonth,
    leakKey: now.leak ? now.leak.key : null, better,
    leakText: coachLeakSentence(now.leak, now.p),
    saving: coachLeakSaving(now.leak, now.p), trends: t
  };
  ctx.headline = coachOverviewHeadline(ctx);
  ctx.reason = recent.length ? coachOverviewReason(ctx) : 'Spiel und score deine erste Runde. Danach sage ich dir, wo du die meisten Schläge liegen lässt. Bis dahin: Grundlagen üben.';
  return ctx;
}

function renderPerformanceOverview() {
  const root = document.getElementById('perfOverview');
  if (!root) return;
  const f = typeof hcpForecastNow === 'function' ? hcpForecastNow() : { index: [], status: 'need-data' };
  const plan = coachWeekPlan();
  const ctx = perfOverviewContext(f);
  root.innerHTML = `
    ${perfCoachHeroHtml(ctx, plan)}
    ${perfHcpCardHtml(f, ctx)}
    ${perfAreasHtml(perfAreaRows(), plan.topic, perfRefHcp())}
    ${perfCoachSeesHtml(ctx.trends, plan.topic)}
    ${perfTrainingHtml()}
    ${perfLastRoundHtml()}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { perfAreaVerdict, coachPlanPickDrills, coachOverviewHeadline, coachOverviewReason, coachTrainingLine, COACH_PLAN_TOPIC };
}
