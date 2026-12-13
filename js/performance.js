/* Golf Pocket Trainer – Performance → Übersicht (v4.120.0, vorher v4.73.0).
   Der Coach führt durch die Seite:
   1. Coach-Karte: Lage in einem Satz, Begründung und ein Vorschlag zum größten Hebel: eine Challenge
      oder ein eigener Plan (v4.122.0, vorher zwei Drills zum Abhaken). Läuft schon etwas, begleitet er das.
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

/* ---------- Vorschlag: Challenge oder eigener Plan (v4.122.0) ----------
   Der Coach schlägt keine einzelnen Drills vor, sondern eine Challenge oder einen eigenen Plan
   zum größten Hebel. Die Drills stecken in deren Einheiten. */
const COACH_TOPIC_CHALLENGE = { putting: 'puttking', tee: 'fairway', approach: 'irons', short: 'shortgame', course: 'mental' };
const COACH_TOPIC_FOCUS = { putting: 'putting', tee: 'driver', approach: 'irons', short: 'shortgame', course: 'course', basics: 'basics' };
// Bereiche einer Challenge, die zu einem Hebel passen
const COACH_TOPIC_CHAL_FOCUS = { putting: ['putting'], tee: ['driving', 'speed', 'longgame'], approach: ['irons', 'wedges', 'shaping', 'longgame'], short: ['shortgame', 'wedges', 'bunker'], course: ['course'], basics: ['basics'] };

// Challenge zum Hebel; ohne passende Themen-Challenge die zum Handicap (recommendedKey), sonst Platzreife
function coachPickChallenge(topic, recommendedKey) {
  return COACH_TOPIC_CHALLENGE[topic] || recommendedKey || 'platzreife';
}

// Eigener Plan zum Hebel: 4 Wochen, dienstags und samstags am passenden Ort
function coachPlanDefaults(topic) {
  const f = COACH_TOPIC_FOCUS[topic] || 'basics';
  const p = { putting: 'green', shortgame: 'green', course: 'both' }[f] || 'range';
  return { f: [f], weeks: 4, slots: [{ wd: 1, p, m: 60 }, { wd: 5, p, m: 60 }] };
}

// Trainiert eine laufende Challenge den Hebel? program: Vorlage, focus: Bereiche der Challenge
function coachChallengeFits(topic, program, focus) {
  if (program && program === COACH_TOPIC_CHALLENGE[topic]) return true;
  const want = COACH_TOPIC_CHAL_FOCUS[topic] || [];
  return (focus || []).some(k => want.includes(k));
}

// Trainiert ein eigener Plan den Hebel? f: Schwerpunkte des Plans
function coachPlanFits(topic, f) {
  return (f || []).includes('mix') || (f || []).includes(COACH_TOPIC_FOCUS[topic]);
}

function coachRecommendation() {
  const now = coachPlanTopicNow();
  const topic = now.topic;
  const chalKey = coachPickChallenge(topic, typeof recommendedProgramKey === 'function' ? recommendedProgramKey() : null);
  const today = localDateKey();
  let chal = null;
  if (challengeStatus !== 'none') {
    const items = calendarChallengeItems();
    const cfg = customChallenge ? customChallenge.config : null;
    chal = {
      name: challengeDisplayName(), done: items.filter(c => c.done).length, total: items.length,
      next: items.find(c => !c.done) || null, paused: isChallengePaused(),
      // Die klassische Challenge deckt alle Bereiche ab
      fits: cfg ? coachChallengeFits(topic, cfg.program, cfg.focus) : true
    };
  }
  let plan = null;
  if (calOwnActive()) {
    const list = calOwnSessions();
    plan = { name: calOwnName(ownPlan), done: list.filter(e => e.done).length, total: list.length, next: list.find(e => !e.done && e.date >= today) || null, fits: coachPlanFits(topic, ownPlan.f) };
  }
  return {
    topic, title: COACH_PLAN_TITLE[topic] || 'Training', chalKey, prog: challengeProgramOf(chalKey), chal, plan,
    tip: now.leak ? now.leak.tip : 'Feste Routine vor jedem Schlag, egal wie der letzte lief.'
  };
}

function openCoachChallenge(key) {
  if (typeof coachLogMarkPending === 'function') coachLogMarkPending('chal');
  switchMainTab('challenge');
  openChallengeSetup(key);
}

function openCoachPlan(topic) {
  const d = coachPlanDefaults(topic);
  if (typeof coachLogMarkPending === 'function') coachLogMarkPending('plan');
  openOwnPlanForm(Object.assign({}, d, { from: `Schwerpunkt ${COACH_PLAN_TITLE[topic] || 'Training'}, 4 Wochen, 2 Einheiten pro Woche.` }));
}

function openCoachOwnPlanCard() {
  switchMainTab('calendar');
  setTimeout(() => document.getElementById('calOwnCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
}

// Zwei Knöpfe für Fazit, Monats- und Jahresreport: Challenge zum Hebel oder eigener Plan
function coachRecoButtonsHtml(topic, inSheet) {
  if (!topic) return '';
  const close = inSheet ? 'closeCoachSheet(); ' : '';
  const key = coachPickChallenge(topic, typeof recommendedProgramKey === 'function' ? recommendedProgramKey() : null);
  const prog = challengeProgramOf(key);
  return `<button type="button" class="md-filled-btn" onclick="${close}openCoachChallenge('${key}')"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>${prog ? escRound(prog.title) : 'Challenge'}</span></button>
    <button type="button" class="md-tonal-btn" onclick="${close}openCoachPlan('${topic}')"><span class="material-symbols-rounded" style="font-size: 18px;">event_note</span><span>Eigener Plan</span></button>`;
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
// v4.144.0: Einschätzungen als Nachricht vom Coach (Sprechblase mit Bild), kicker z. B. „Aktuell“
function perfCoachLineHtml(html, kicker = '') {
  return coachSaysHtml(kicker, `<p>${html}</p>`, 'pc-coach-msg');
}

function perfCoachHeroHtml(ctx, reco) {
  const basis = ctx.rounds ? `aus ${ctx.rounds} ${ctx.rounds === 1 ? 'Runde' : 'Runden'} und deinem Training` : 'Dein Start';
  const prog = reco.prog;
  const row = (icon, kicker, title, sub, action, pct) => `<li><button type="button" class="pc-reco-row" onclick="${action}">
      <span class="pc-reco-icon" aria-hidden="true"><span class="material-symbols-rounded">${icon}</span></span>
      <span class="pc-plan-text"><span class="pc-reco-kicker">${kicker}</span><strong>${escRound(title)}</strong><span>${escRound(sub)}</span>${typeof pct === 'number' ? `<i class="pc-reco-bar"><b style="width: ${Math.round(pct * 100)}%;"></b></i>` : ''}</span>
      <span class="material-symbols-rounded pc-reco-go" aria-hidden="true">chevron_right</span>
    </button></li>`;
  const nextTxt = (next, done, total) => `${done} von ${total} geschafft${next ? ` · nächste Einheit: ${calRelLabel(next.date)}` : ''}`;
  const running = [];
  if (reco.chal) running.push(row('flag', reco.chal.paused ? 'Challenge · pausiert' : 'Deine Challenge', reco.chal.name, nextTxt(reco.chal.next, reco.chal.done, reco.chal.total), "switchMainTab('challenge')", reco.chal.done / Math.max(1, reco.chal.total)));
  if (reco.plan) running.push(row('event_note', 'Dein Plan', reco.plan.name, nextTxt(reco.plan.next, reco.plan.done, reco.plan.total), 'openCoachOwnPlanCard()', reco.plan.done / Math.max(1, reco.plan.total)));
  const fits = (reco.chal && reco.chal.fits) || (reco.plan && reco.plan.fits);
  let body;
  if (!running.length) {
    body = `<p class="pc-reason">Für ${escRound(reco.title)} hast du zwei Wege: eine fertige Challenge mit Eingangs- und Abschlusstest oder einen eigenen Plan mit festen Trainingstagen, den du anpasst.</p>
    <ul class="pc-plan pc-reco">
      ${prog ? row('flag', 'Challenge · 14 Tage · 3× pro Woche', prog.title, prog.pitch, `openCoachChallenge('${reco.chalKey}')`) : ''}
      ${row('event_note', 'Eigener Plan · 4 Wochen · 2× pro Woche', `Plan ${reco.title}`, 'Tage, Orte, Dauer und Schwerpunkt passt du an.', `openCoachPlan('${reco.topic}')`)}
    </ul>`;
  } else {
    const line = !ctx.rounds
      ? 'Sobald du Runden scorest, sage ich dir, ob dein Training zu deinem größten Hebel passt.'
      : fits
      ? `Passt: ${reco.chal && reco.chal.fits ? 'Deine Challenge' : 'Dein Plan'} trainiert genau deinen größten Hebel. Dranbleiben!`
      : `Dein größter Hebel ist gerade ${reco.title}. ${reco.chal ? `Nach der Challenge wäre „${prog ? prog.title : 'eine passende Challenge'}“ dran – oder du nimmst ${reco.title} in einen eigenen Plan.` : 'Passe deinen Plan an oder starte eine passende Challenge.'}`;
    const extra = [];
    if (!ctx.rounds) { /* ohne Runden kein Hebel: nichts Neues vorschlagen */ }
    else if (!reco.plan) extra.push(`<button type="button" class="md-outlined-btn" onclick="openCoachPlan('${reco.topic}')"><span class="material-symbols-rounded" style="font-size: 18px;">event_note</span><span>${reco.chal && reco.chal.fits ? 'Zusätzlich eigener Plan' : `Plan ${escRound(reco.title)}`}</span></button>`);
    else if (!reco.plan.fits) extra.push(`<button type="button" class="md-outlined-btn" onclick="openOwnPlanForm()"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Plan anpassen</span></button>`);
    if (ctx.rounds && !reco.chal && !fits && prog) extra.push(`<button type="button" class="md-outlined-btn" onclick="openCoachChallenge('${reco.chalKey}')"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>${escRound(prog.title)}</span></button>`);
    body = `<ul class="pc-plan pc-reco">${running.join('')}</ul>
    <p class="pc-reason">${escRound(line)}</p>
    ${extra.length ? `<div class="pc-btns">${extra.join('')}</div>` : ''}`;
  }
  return `<article class="pc-hero">
    <div class="pc-hero-head">
      <button type="button" class="pc-avatar${coachAvatarCls()}" onclick="openCoachSettings()" aria-label="Coach anpassen: Bild und Name">${coachAvatarInner()}</button>
      <div><div class="pc-kicker">${escRound(coachLabel())}</div><div class="pc-basis">${basis}</div></div>
    </div>
    <h2 class="pc-headline">${escRound(ctx.headline)}</h2>
    ${ctx.reason ? `<p class="pc-reason">${escRound(ctx.reason)}</p>` : ''}
    <div class="pc-kicker">${running.length ? 'Dein Training' : 'Mein Vorschlag'} · ${escRound(reco.title)}</div>
    ${body}
    <div class="pc-round-tip"><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span><strong>Auf der nächsten Runde:</strong> ${escRound(reco.tip)}</span></div>
    ${perfStrategyLinkHtml(ctx.leakKey)}
  </article>`;
}

// Verweis auf das passende Prinzip der Spielstrategie (v4.154.0)
function perfStrategyLinkHtml(leakKey) {
  const pillar = leakKey && typeof strategyPrincipleForLeak === 'function' ? strategyPrincipleForLeak(leakKey) : null;
  if (!pillar) return '';
  const t = strategyPrincipleParts(pillar);
  return `<button type="button" class="pc-strat-link" onclick="openStrategyPrinciple('${pillar.id}')">
      <span class="material-symbols-rounded" aria-hidden="true">menu_book</span>
      <span>Passendes Prinzip: <strong>${t.num}. ${escRound(t.text)}</strong></span>
      <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
    </button>`;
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
      ${perfCoachLineHtml('Trag deinen Handicap-Index ein oder spiel ein paar Runden über 18 Loch, dann zeige ich dir hier Verlauf und Prognose.', 'Handicap')}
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
  else if (f.status === 'flat' || f.status === 'rising') line = 'Mit dem jetzigen Tempo erreichst du das Ziel nicht. Der Vorschlag oben setzt beim größten Hebel an.';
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
    ${line ? perfCoachLineHtml(escRound(line), 'Handicap') : ''}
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
  // v4.145.0: die Trends erzählt der Coach selbst – als Sprechblase
  const span = t ? (t.byDate ? 'letzte 4 Wochen' : `letzte ${t.recentN} Runden`) : '';
  return `<article class="md-home-card pc-sees">
    ${coachSaysHtml(span ? `Was ich sehe · ${span}` : 'Was ich sehe', `<div class="pc-sees-list">${lines}</div>`, 'pc-coach-msg pc-sees-msg')}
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
    ${perfCoachLineHtml(escRound(coachTrainingLine(weeks[weeks.length - 1], goal, daysLeft)), 'Training')}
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
    ${first ? `<button type="button" class="pc-line-btn" onclick="setRoundsMode('detail', '${last.id}')">${perfCoachLineHtml(`${escRound(first.title)}. ${escRound(first.text)} <b>Fazit lesen ›</b>`, 'Fazit')}</button>` : ''}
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
  const plan = coachRecommendation();
  const ctx = perfOverviewContext(f);
  // Coach-Verlauf: neue Empfehlung festhalten
  if (typeof coachLogNoteRec === 'function') coachLogNoteRec(plan);
  root.innerHTML = `
    ${perfCoachHeroHtml(ctx, plan)}
    ${perfHcpCardHtml(f, ctx)}
    ${perfAreasHtml(perfAreaRows(), plan.topic, perfRefHcp())}
    ${perfCoachSeesHtml(ctx.trends, plan.topic)}
    ${perfTrainingHtml()}
    ${perfLastRoundHtml()}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { perfAreaVerdict, coachPickChallenge, coachPlanDefaults, coachChallengeFits, coachPlanFits, coachOverviewHeadline, coachOverviewReason, coachTrainingLine, COACH_PLAN_TOPIC };
}
