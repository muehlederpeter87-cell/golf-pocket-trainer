/* Golf Pocket Trainer – Performance (v4.120.0, vorher v4.73.0; v4.158.0 eine Seite ohne Reiter).
   Von oben nach unten: Handicap (Tippen: Prognose und Verlauf), der Coach in einem Satz mit einem Knopf
   zur passenden Challenge, „Deine Zahlen“ (Score und vier Bereiche, je eine Zeile), letzte Runde, Reports.
   Jede Zeile öffnet genau eine Unterseite mit „Zurück“ – nichts klappt auf, keine zweite Ebene.
   Klassisches Skript (global), geladen vor js/app.js. */
const PERF_ROUNDS = 10;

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

// v4.158.0: Coach in einem Satz plus ein Knopf, der direkt die passende Challenge startet – ohne Fenster dazwischen
function perfCoachHeroHtml(ctx, reco) {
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
    body = `<div class="pc-btns pc-hero-btns">
      ${prog ? `<button type="button" class="md-filled-btn" onclick="openCoachChallenge('${reco.chalKey}')"><span>${escRound(prog.title)} starten</span></button>` : ''}
      <button type="button" class="pc-hero-link" onclick="openCoachPlan('${reco.topic}')">${prog ? 'oder eigener Plan' : `Plan ${escRound(reco.title)}`}</button>
    </div>`;
  } else {
    const line = !ctx.rounds ? ''
      : fits ? `Passt: ${reco.chal && reco.chal.fits ? 'deine Challenge' : 'dein Plan'} trainiert genau deinen größten Hebel.`
      : `Dein größter Hebel ist gerade ${reco.title}.`;
    const extra = [];
    if (ctx.rounds && !fits && !reco.plan) extra.push(`<button type="button" class="pc-hero-link" onclick="openCoachPlan('${reco.topic}')">Plan ${escRound(reco.title)}</button>`);
    if (ctx.rounds && reco.plan && !reco.plan.fits) extra.push(`<button type="button" class="pc-hero-link" onclick="openOwnPlanForm()">Plan anpassen</button>`);
    if (ctx.rounds && !reco.chal && !fits && prog) extra.push(`<button type="button" class="pc-hero-link" onclick="openCoachChallenge('${reco.chalKey}')">${escRound(prog.title)}</button>`);
    body = `<ul class="pc-plan pc-reco">${running.join('')}</ul>
    ${line ? `<p class="pc-reason">${escRound(line)}</p>` : ''}
    ${extra.length ? `<div class="pc-btns pc-hero-btns">${extra.join('')}</div>` : ''}`;
  }
  // v4.209.0: helle Karte unter „Deine Zahlen“ statt der großen dunklen Karte über allem
  return `<article class="md-home-card pc-coachbox">
    <div class="pc-coachbox-head">
      <button type="button" class="pc-avatar${coachAvatarCls()}" onclick="openCoachSettings()" aria-label="Coach anpassen: Bild und Name">${coachAvatarInner()}</button>
      <div class="pc-coachbox-text">
        <div class="pc-kicker">${escRound(coachLabel())}</div>
        <h2 class="pc-headline">${escRound(ctx.headline)}</h2>
      </div>
    </div>
    ${ctx.reason ? `<p class="pc-reason">${escRound(ctx.reason)}</p>` : ''}
    ${body}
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

// Handicap-Karte (v4.158.0): Tippen öffnet die Seite mit Prognose und Verlauf
function perfHcpCardHtml(f, ctx) {
  const cur = typeof f.current === 'number' ? f.current : null;
  if (cur === null) {
    return `<article class="md-home-card pc-hcp">
      <div class="pc-hcp-label">Handicap-Index</div>
      <p class="pc-hcp-text">Trag deinen Handicap-Index ein oder spiel ein paar Runden über 18 Loch, dann siehst du hier Verlauf und Prognose.</p>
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
    goal = `<span class="pc-goal"><span><b>Ziel ${formatHcp(f.goal)}</b>${when}</span><span>${rest ? `noch ${formatDec(rest)}` : ''}</span></span>
      <span class="pc-bar"><i style="width: ${pct.toFixed(0)}%;"></i></span>`;
  } else {
    goal = '<span class="pc-hcp-text">Ziel-Handicap eintragen und Prognose ansehen</span>';
  }
  return `<button type="button" class="md-home-card pc-hcp pc-hcp-btn" onclick="openPerfDetail('hcp')" aria-label="Handicap ${formatHcp(cur)} – Prognose und Verlauf">
    <span class="pc-hcp-top">
      <span style="flex: 1; min-width: 0;">
        <span class="pc-hcp-label">Handicap-Index</span>
        <span class="pc-hcp-val"><b>${formatHcp(cur)}</b>${deltaChip}</span>
      </span>
      ${perfHcpSparkSvg(f.index)}
      <span class="material-symbols-rounded pc-go" aria-hidden="true">chevron_right</span>
    </span>
    ${goal}
  </button>`;
}

// Einschätzung des Coaches zu einem Bereich (v4.157.0 aus Statistik hierher, ohne Verweis auf andere Seiten)
function perfAreaCoachText(areaKey, verdict, isFocus, p) {
  const leaks = typeof coachLeaks === 'function' ? coachLeaks(p) : [];
  const pattern = leaks.find(l => l.key === areaKey);
  const lead = { strong: 'Deine Stärke.', even: 'Auf deinem Niveau.', weak: 'Etwas schwächer als dein Handicap.', focus: 'Deutlich schwächer als dein Handicap.' }[verdict] || '';
  if (isFocus) return `${verdict === 'focus' || verdict === 'weak' ? 'Hier liegt am meisten drin.' : lead} ${pattern ? pattern.tip : ''} Genau hier setzt mein Vorschlag an.`.replace(/\s+/g, ' ').trim();
  if (pattern) return `${lead} ${pattern.tip}`.trim();
  if (verdict === 'strong') return `${lead} So weitermachen.`;
  return lead;
}

// „Deine Zahlen“ (v4.158.0): eine Zeile je Bereich, Tippen öffnet dessen Seite – nichts klappt auf
function perfScoreRow() {
  const recent = statRounds().slice(0, PERF_ROUNDS);
  const agg = computeRoundsAggregate(recent);
  const ctx = refContext();
  const v = agg.toPar18;
  const ref = ctx && v !== null && v !== undefined ? hcpClassReference(ctx.cls, 'toPar') : null;
  const cmp = ref !== null ? compareToReference('toPar', v, ref) : null;
  return { value: v, text: v === null || v === undefined ? 'Noch keine Werte' : `${formatToPar(Math.round(v))} über Par`, cmp };
}

const PERF_CMP_BADGE = { better: ['strong', '▲ besser'], same: ['even', 'gleich'], worse: ['weak', '▼ schwächer'] };

function perfNumbersHtml(rows, planTopic, hi) {
  if (!statRounds().length) return '';
  const score = perfScoreRow();
  // Vergleich mit Freunden (v4.199.0, js/form-share.js): Vergleich mit den Golffreunden statt mit der HCP-Klasse
  const flight = typeof fsOverviewData === 'function' ? fsOverviewData() : null;
  const mode = flight ? fsCmpMode() : 'hcp';
  const line = (key, label, text, badgeCls, badgeTxt, focus, none) => {
    const open = none ? "openRoundsPage('auto')" : `openPerfDetail('${key}')`;
    const head = `<strong>${label}${focus ? '<span class="pc-num-focus">● Coach-Fokus</span>' : ''}</strong>`;
    if (mode === 'flight') {
      const f = fsOverviewRow(flight, key);
      const metric = FS_METRICS.find(m => m.k === f.key);
      const own = f.value === null ? 'Zu wenig Daten' : key === 'score' ? `${fsFormat('par', f.value)} über Par` : PERF_AREA_METRIC_TEXT[key](f.value);
      const trend = f.trend ? `<span class="pc-trend ${f.trend.better ? 'good' : 'bad'}">${f.trend.text}</span>` : '';
      return `<div class="pc-num-wrap">
        <button type="button" class="pc-num-row" onclick="${open}">
          <span class="pc-num-text">${head}<span>${own}${trend}</span></span>
          <span class="pc-flight-avg"><small>Freunde Ø</small><b>${f.avg}</b></span>
          <span class="pc-rank-slot" aria-hidden="true"></span>
          <span class="material-symbols-rounded pc-go" aria-hidden="true">chevron_right</span>
        </button>
        <button type="button" class="pc-rank${f.first ? ' first' : ''}" onclick="fsOpenRanking('${f.key}')" aria-label="${f.rank ? `Platz ${f.rank} von ${f.count}` : 'Noch kein Platz'} bei ${metric.label} – Rangliste öffnen">${f.rank ? `${f.rank}/${f.count}` : '–'}</button>
      </div>`;
    }
    return `<div class="pc-num-wrap"><button type="button" class="pc-num-row" onclick="${open}">
      <span class="pc-num-text">${head}<span>${text}</span></span>
      ${badgeTxt ? `<span class="pc-badge ${badgeCls}">${badgeTxt}</span>` : ''}
      <span class="material-symbols-rounded pc-go" aria-hidden="true">chevron_right</span>
    </button></div>`;
  };
  const scoreBadge = score.cmp ? PERF_CMP_BADGE[score.cmp] : null;
  const areaLines = rows.map(({ area, value, verdict }) => {
    const none = value === null || value === undefined;
    const v = verdict ? PERF_VERDICTS[verdict] : null;
    return line(area.key, area.label, none ? 'Noch keine Werte' : PERF_AREA_METRIC_TEXT[area.key](value), verdict, v ? `${v.mark} ${v.label}` : '', area.key === planTopic, none);
  }).join('');
  const n = Math.min(PERF_ROUNDS, statRounds().length);
  const right = flight
    ? fsCmpToggleHtml(hi, mode)
    : `<span>${n ? `letzte ${n} ${n === 1 ? 'Runde' : 'Runden'}` : ''}${hi !== null ? ` · vs. HCP ${formatHcp(hi)}` : ''}</span>`;
  const basis = mode === 'flight' ? `<p class="sc-hint pc-flight-note">Letzte ${FS_ROUNDS} Runden · Trend zu den ${FS_ROUNDS} davor</p>` : '';
  return `<div class="pc-section"><span>Deine Zahlen</span>${right}</div>
    <div class="md-home-card pc-nums">
      ${line('score', 'Score', score.text, scoreBadge ? scoreBadge[0] : '', scoreBadge ? scoreBadge[1] : '', false, score.value === null || score.value === undefined)}
      ${areaLines}
      ${basis}
    </div>`;
}

/* ---------- Übersicht aufgeräumt (v4.209.0) ---------- */

// Kachel „Letzte Runde“ (oder die laufende Runde)
function perfLastTileHtml() {
  const active = activeScoredRound();
  if (active) {
    const st = computeRoundStats(active);
    return `<button type="button" class="md-home-card pc-tile2" onclick="openRoundsPage('play')">
      <span class="pc-hcp-label">Runde läuft</span>
      <b class="pc-tile2-val">Loch ${active.cur + 1}</b>
      <span class="pc-tile2-sub">${st.played ? `${st.strokes} (${formatToPar(st.toPar)}) · ` : ''}${escRound(active.course)}</span>
    </button>`;
  }
  const last = finishedRounds()[0];
  if (!last) return '';
  const st = computeRoundStats(last);
  const ago = daysBetweenKeys(last.date, localDateKey());
  const when = ago === 0 ? 'heute' : ago === 1 ? 'gestern' : `vor ${ago} Tagen`;
  return `<button type="button" class="md-home-card pc-tile2" onclick="setRoundsMode('detail', '${last.id}')" aria-label="Letzte Runde ${when}: ${st.strokes} Schläge, ${formatToPar(st.toPar)}, ${escRound(last.course)}">
    <span class="pc-hcp-label">Letzte Runde</span>
    <b class="pc-tile2-val">${st.strokes} <small>(${formatToPar(st.toPar)})</small></b>
    <span class="pc-tile2-sub">${when} · ${escRound(last.course)}</span>
  </button>`;
}

// Kopf: Handicap und letzte Runde nebeneinander. Ohne Handicap bleibt die Karte mit dem Eintragen.
function perfTopHtml(f, ctx) {
  const cur = typeof f.current === 'number' ? f.current : null;
  const lastTile = perfLastTileHtml();
  if (cur === null) return `${perfHcpCardHtml(f, ctx)}${lastTile ? `<div class="pc-top">${lastTile}</div>` : ''}`;
  let sub;
  if (typeof f.goal === 'number') {
    const rest = Math.max(0, Math.round((cur - f.goal) * 10) / 10);
    sub = f.status === 'reached' || !rest ? `Ziel ${formatHcp(f.goal)} erreicht` : `Ziel ${formatHcp(f.goal)} · noch ${formatDec(rest)}`;
  } else if (typeof ctx.hcpDelta === 'number' && Math.abs(ctx.hcpDelta) >= 0.1) {
    sub = `<span class="pc-tile2-delta ${ctx.hcpDelta < 0 ? 'good' : 'bad'}">${ctx.hcpDelta < 0 ? '−' : '+'}${formatDec(Math.abs(ctx.hcpDelta))}</span> seit ${ctx.since}`;
  } else {
    sub = 'Ziel & Prognose';
  }
  return `<div class="pc-top">
    <button type="button" class="md-home-card pc-tile2" onclick="openPerfDetail('hcp')" aria-label="Handicap ${formatHcp(cur)} – Prognose und Verlauf">
      <span class="pc-hcp-label">Handicap</span>
      <span class="pc-tile2-row"><b class="pc-tile2-val">${formatHcp(cur)}</b>${perfHcpSparkSvg(f.index)}</span>
      <span class="pc-tile2-sub">${sub}</span>
    </button>
    ${lastTile}
  </div>`;
}

// „Mehr“: alle Runden und die Reports als kurze Liste
function perfMoreHtml() {
  const row = (icon, label, action) => `<button type="button" class="hub-row" onclick="${action}">
      <span class="material-symbols-rounded hub-row-icon" aria-hidden="true">${icon}</span>
      <span class="hub-row-text">${label}</span>
      <span class="material-symbols-rounded hub-go" aria-hidden="true">chevron_right</span>
    </button>`;
  return `<div class="md-home-section">Mehr</div>
    <div class="md-home-card hub-list pc-more">
      ${row('format_list_bulleted', 'Alle Runden', "switchMainTab('roundlog')")}
      ${statRounds().length ? row('calendar_view_month', 'Monatsreport', 'openCoachMonthReport()') : ''}
      ${statRounds().length ? row('auto_awesome', 'Jahresreport', 'openCoachYearReport()') : ''}
    </div>`;
}

// Ohne Runde: eine Karte statt Handicap-Hinweis, Coach und „Erste Runde scoren“ untereinander
function perfEmptyHtml(f, reco) {
  const cur = typeof f.current === 'number' ? f.current : null;
  const links = [];
  if (cur !== null) links.push(`<button type="button" class="md-text-btn" onclick="openPerfDetail('hcp')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">trending_down</span><span>Handicap ${formatHcp(cur)}</span></button>`);
  else if (!hcpEditorOpen) links.push(`<button type="button" class="md-text-btn" onclick="openHcpEditor(event)"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">tune</span><span>Handicap eintragen</span></button>`);
  if (reco.chal) links.push(`<button type="button" class="md-text-btn" onclick="switchMainTab('challenge')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">flag</span><span>${escRound(reco.chal.name)}</span></button>`);
  else if (reco.prog) links.push(`<button type="button" class="md-text-btn" onclick="openCoachChallenge('${reco.chalKey}')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">flag</span><span>${escRound(reco.prog.title)}</span></button>`);
  return `<article class="md-home-card pc-empty">
    <span class="pc-empty-icon" aria-hidden="true"><span class="material-symbols-rounded filled">insights</span></span>
    <h2 class="font-display pc-empty-title">Noch keine Runde gescort</h2>
    <p class="pc-reason">Score deine erste Runde – dann siehst du hier dein Handicap, deine Zahlen je Bereich und wo du die meisten Schläge liegen lässt.</p>
    <button type="button" class="md-filled-btn" onclick="openRoundsPage('auto'); openNewRoundForm();"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">sports_golf</span><span>Erste Runde scoren</span></button>
    ${cur === null && hcpEditorOpen ? hcpEditorHtml() : ''}
    ${links.length ? `<div class="pc-empty-links">${links.join('')}</div>` : ''}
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
  if (!statRounds().length && !finishedRounds().length && !activeScoredRound()) {
    root.innerHTML = perfEmptyHtml(f, plan);
    return;
  }
  // v4.209.0: oben Handicap und letzte Runde, dann deine Zahlen, der Coach und „Mehr“
  root.innerHTML = `
    ${perfTopHtml(f, ctx)}
    ${perfNumbersHtml(perfAreaRows(), plan.topic, perfRefHcp())}
    ${perfCoachHeroHtml(ctx, plan)}
    ${perfMoreHtml()}`;
}

/* ---------- Seiten eines Bereichs (v4.158.0) ----------
   Performance hat keine Reiter mehr: Handicap und jede Zeile unter „Deine Zahlen“ öffnen eine Unterseite
   (Abschnitt roundstats, siehe renderPerfDetailHtml in js/rounds.js) mit „Zurück“ zur Performance. */
const PERF_DETAIL_TITLES = { hcp: 'Handicap', score: 'Score', tee: 'Abschlag', approach: 'Annäherung', short: 'Kurzspiel', putting: 'Putten' };
let perfDetailKey = 'score';

function openPerfDetail(key) {
  perfDetailKey = PERF_DETAIL_TITLES[key] ? key : 'score';
  switchMainTab('roundstats');
  window.scrollTo(0, 0);
}

function perfDetailTitle() {
  if (typeof roundsUi !== 'undefined' && roundsUi.mode === 'detail') return 'Runde';
  if (typeof roundsUi !== 'undefined' && roundsUi.mode === 'metric') return 'Verlauf';
  return PERF_DETAIL_TITLES[perfDetailKey] || 'Statistik';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { perfAreaVerdict, coachPickChallenge, coachPlanDefaults, coachChallengeFits, coachPlanFits, coachOverviewHeadline, coachOverviewReason, COACH_PLAN_TOPIC };
}
