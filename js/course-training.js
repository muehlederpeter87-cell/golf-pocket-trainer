/* Golf Pocket Trainer – Trainingsplan für die Trainingsrunde (v4.222.0).
   Eine Trainingsrunde kann einen Plan haben: Blöcke zu je 3 Löchern, jeder mit einer Aufgabe aus
   COURSE_DRILLS (data/course-drills.js). Score-Aufgaben wertet die App aus den normalen Eingaben aus,
   Regel-Aufgaben bestätigst du am Ende des Blocks. Gespeichert als r.plan = [{ t, ok? }] – ein Eintrag je Block.
   Der Plan wirkt nur, solange die Runde eine Trainingsrunde ist (js/round-kind.js).
   v4.223.0 (Stufe 2): Coach-Vorschlag aus deinen Baustellen, vorgemerkte Aufgaben, Verlauf je Aufgabe,
   XP für geschaffte Aufgaben und der Ort „Platz“ auf der Drills-Seite. */

const CT_BLOCK = 3;

/* --- Reine Funktionen (getestet) --- */

function ctDrills() {
  return typeof COURSE_DRILLS !== 'undefined' ? COURSE_DRILLS : [];
}

function ctDrill(id) {
  return ctDrills().find(d => d.id === id) || null;
}

// Lochbereiche der Blöcke: 18 Loch → 6 Blöcke, 9 Loch → 3
function ctBlocks(holes) {
  const out = [];
  for (let from = 0; from < holes; from += CT_BLOCK) out.push({ from, to: Math.min(holes, from + CT_BLOCK) - 1 });
  return out;
}

function sanitizeTrainingPlan(raw, holes) {
  if (!Array.isArray(raw)) return null;
  const n = ctBlocks(holes).length;
  if (raw.length !== n) return null;
  const out = raw.map(e => {
    const t = e && typeof e === 'object' && typeof e.t === 'string' && ctDrill(e.t) ? e.t : null;
    if (!t) return null;
    return typeof e.ok === 'boolean' && ctDrill(t).type === 'rule' ? { t, ok: e.ok } : { t };
  });
  return out.every(Boolean) ? out : null;
}

// Passt eine Aufgabe zu diesen Löchern? (Fairway-Serie braucht Par 4 oder 5)
function ctFits(d, pars) {
  return !d.minPar || pars.some(p => p >= d.minPar);
}

// Zufälliger Plan: abwechselnd Score- und Regel-Aufgabe, keine doppelt, passend zu den Pars
function ctRandomPlan(pars, rng) {
  return ctBuildPlan(pars, [], rng);
}

// Baustellen des Coachs (js/coach.js, coachLeaks) → passende Platz-Aufgaben, wichtigste zuerst
const CT_LEAK_DRILLS = {
  putting: ['no3putt', 'routine'],
  tee: ['fairway', 'safetee', 'irons'],
  approach: ['gir', 'center'],
  penalty: ['safetee', 'center', 'nodouble'],
  doubles: ['nodouble', 'routine', 'center']
};

function ctLeakDrills(leakKeys) {
  const out = [];
  (leakKeys || []).forEach(k => (CT_LEAK_DRILLS[k] || []).forEach(id => { if (!out.includes(id)) out.push(id); }));
  return out;
}

/* Plan bauen: abwechselnd Ziel und Regel. prefer: Aufgaben, die zuerst drankommen (vorgemerkt, Coach),
   jeweils in den Blöcken ihrer Art; der Rest wird zufällig gefüllt. Mit prefer beginnt der Plan mit der Art
   der ersten bevorzugten Aufgabe. */
function ctBuildPlan(pars, prefer, rng) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const blocks = ctBlocks(pars.length);
  const used = new Set();
  const pref = (prefer || []).map(ctDrill).filter(Boolean);
  const startRule = pref.length ? pref[0].type === 'rule' : rand() < 0.5;
  return blocks.map((b, i) => {
    const bp = pars.slice(b.from, b.to + 1);
    const want = (i % 2 === 0) === startRule ? 'rule' : 'score';
    const p = pref.find(d => d.type === want && !used.has(d.id) && ctFits(d, bp));
    if (p) { used.add(p.id); return p.id; }
    let pool = ctDrills().filter(d => d.type === want && !used.has(d.id) && ctFits(d, bp));
    if (!pool.length) pool = ctDrills().filter(d => !used.has(d.id) && ctFits(d, bp));
    if (!pool.length) pool = ctDrills().filter(d => ctFits(d, bp));
    const d = pool[Math.floor(rand() * pool.length) % pool.length];
    used.add(d.id);
    return d.id;
  });
}

// Vorgabeschläge auf einem Loch – mit Stroke-Index wie im Turnier, sonst gleichmäßig verteilt (Bruchteile)
function ctReceived(hcp, si, n) {
  if (typeof hcp !== 'number') return 0;
  if (si) {
    if (hcp >= 0) return Math.floor(hcp / 18) + (si <= hcp % 18 ? 1 : 0);
    const plus = -hcp;
    const back = Math.floor(plus / 18) + (si > 18 - (plus % 18) ? 1 : 0);
    return back ? -back : 0;
  }
  return hcp / 18 * (n === 9 ? 2 : 1);
}

// Par-Jagd: wie viele Pars in 3 Löchern sind ein gutes Ziel?
function ctParNeed(hcp, n) {
  const base = typeof hcp === 'number' && hcp <= 12 ? 2 : 1;
  return Math.min(base, n);
}

/* Ein Block auswerten. holes: die Löcher des Blocks ({ par, s, p, fw }), si: Stroke-Index je Loch oder null,
   hcp: Spielvorgabe für 18 Loch oder null, n: Löcher der Runde.
   state: 'pending' läuft, 'ok' geschafft, 'miss' nicht geschafft, 'confirm' Regel bestätigen, 'na' Eingaben fehlen */
function ctEvalBlock(entry, holes, opts) {
  const o = opts || {};
  const d = entry ? ctDrill(entry.t) : null;
  if (!d) return { state: 'na', text: '' };
  const played = holes.filter(x => x.s !== null);
  const done = played.length === holes.length;
  const toPar = played.reduce((a, x) => a + x.s - x.par, 0);
  const fmt = v => (v === 0 ? 'Par' : v > 0 ? `+${v}` : String(v));
  const scoreText = played.length ? `${fmt(toPar)} nach ${played.length} ${played.length === 1 ? 'Loch' : 'Löchern'}` : 'noch kein Loch';
  if (d.type === 'rule') {
    if (!done) return { state: 'pending', text: scoreText };
    if (entry.ok === true) return { state: 'ok', text: `Eingehalten · ${scoreText}` };
    if (entry.ok === false) return { state: 'miss', text: `Nicht eingehalten · ${scoreText}` };
    return { state: 'confirm', text: scoreText };
  }
  const hcp = typeof o.hcp === 'number' ? o.hcp : null;
  if (d.id === 'hcp') {
    const goal = 2 * holes.length;
    const pts = played.reduce((a, x) => {
      const i = holes.indexOf(x);
      const rec = ctReceived(hcp === null ? 0 : hcp, o.si ? o.si[i] : null, o.n);
      return a + Math.max(0, 2 + x.par + rec - x.s);
    }, 0);
    const p = Math.round(pts * 10) / 10;
    const ptsText = `${String(p).replace('.', ',')} von ${goal} Punkten${hcp === null ? ' (ohne Handicap: gegen Par)' : ''}`;
    if (!done) return { state: 'pending', text: ptsText, goal: `Ziel: ${goal} Stableford-Punkte netto` };
    return { state: pts >= goal ? 'ok' : 'miss', text: ptsText, goal: `Ziel: ${goal} Stableford-Punkte netto` };
  }
  if (d.id === 'nodouble') {
    const goal = 'Ziel: kein Doppelbogey';
    if (played.some(x => x.s - x.par >= 2)) return { state: 'miss', text: `Doppelbogey · ${scoreText}`, goal };
    return { state: done ? 'ok' : 'pending', text: scoreText, goal };
  }
  if (d.id === 'par') {
    const need = ctParNeed(hcp, holes.length);
    const got = played.filter(x => x.s <= x.par).length;
    const goal = `Ziel: ${need} ${need === 1 ? 'Par' : 'Pars'} oder besser`;
    const text = `${got} von ${need} ${need === 1 ? 'Par' : 'Pars'}`;
    if (got >= need) return { state: 'ok', text, goal };
    if (got + (holes.length - played.length) < need) return { state: 'miss', text, goal };
    return { state: 'pending', text, goal };
  }
  if (d.id === 'no3putt') {
    const goal = 'Ziel: höchstens 2 Putts pro Loch';
    const three = played.filter(x => x.p !== null && x.p >= 3).length;
    if (three) return { state: 'miss', text: `${three}× 3-Putt`, goal };
    const missing = played.filter(x => x.p === null).length;
    if (!done) return { state: 'pending', text: missing ? 'Trag die Putts ein, damit die App zählen kann' : `${played.length} ${played.length === 1 ? 'Loch' : 'Löcher'} ohne 3-Putt`, goal };
    return missing ? { state: 'na', text: 'Putts fehlen', goal } : { state: 'ok', text: 'Überall höchstens 2 Putts', goal };
  }
  if (d.id === 'fairway') {
    const long = holes.filter(x => x.par >= 4);
    if (!long.length) return { state: 'na', text: 'Kein Par 4 oder 5 in diesem Block' };
    const need = long.length >= 3 ? 2 : 1;
    const goal = `Ziel: ${need} von ${long.length} Fairways`;
    const hits = long.filter(x => x.s !== null && x.fw === 'hit').length;
    const open = long.filter(x => x.s === null).length;
    const text = `${hits} von ${need} Fairways`;
    if (hits >= need) return { state: 'ok', text, goal };
    if (hits + open < need) {
      const unknown = long.some(x => x.s !== null && !x.fw);
      return { state: unknown ? 'na' : 'miss', text: unknown ? 'Fairway nicht eingetragen' : text, goal };
    }
    return { state: 'pending', text, goal };
  }
  if (d.id === 'gir') {
    const goal = 'Ziel: mindestens 1 Grün in Regulation';
    const hit = played.some(x => x.p !== null && x.s - x.p <= x.par - 2);
    if (hit) return { state: 'ok', text: 'Grün getroffen', goal };
    if (!done) return { state: 'pending', text: played.some(x => x.p === null) ? 'Trag die Putts ein, damit die App zählen kann' : 'Noch kein Grün', goal };
    return played.some(x => x.p === null) ? { state: 'na', text: 'Putts fehlen', goal } : { state: 'miss', text: 'Kein Grün getroffen', goal };
  }
  return { state: 'na', text: '' };
}

// Alle Blöcke einer Runde
function ctEvalPlan(plan, h, opts) {
  if (!Array.isArray(plan)) return [];
  return ctBlocks(h.length).map((b, i) => {
    const holes = h.slice(b.from, b.to + 1);
    const si = opts && opts.si ? opts.si.slice(b.from, b.to + 1) : null;
    return { ...b, i, entry: plan[i], drill: ctDrill(plan[i] && plan[i].t), ...ctEvalBlock(plan[i], holes, { ...(opts || {}), si }) };
  });
}

/* Verlauf je Aufgabe aus { date, t, state } (neueste zuerst egal – wird sortiert).
   Zählt nur entschiedene Blöcke (geschafft oder nicht). */
function ctAggregate(entries) {
  const out = {};
  (entries || []).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).forEach(e => {
    if (e.state !== 'ok' && e.state !== 'miss') return;
    const h = out[e.t] || (out[e.t] = { tries: 0, ok: 0, recent: [] });
    h.tries++;
    if (e.state === 'ok') h.ok++;
    if (h.recent.length < 5) h.recent.push(e.state === 'ok');
  });
  return out;
}

function ctSummary(blocks) {
  return {
    total: blocks.length,
    ok: blocks.filter(b => b.state === 'ok').length,
    finished: blocks.filter(b => b.state === 'ok' || b.state === 'miss' || b.state === 'na').length
  };
}

/* --- Im Browser --- */

function ctHasPlan(r) {
  return !!(r && Array.isArray(r.plan) && typeof roundKindOf === 'function' && roundKindOf(r) === 'training');
}

// Spielvorgabe: aus Abschlag und Index der Runde, sonst der Index (gerundet)
function ctRoundHcp(r) {
  const ch = typeof roundCourseHcp === 'function' ? roundCourseHcp(r) : null;
  if (typeof ch === 'number') return ch;
  const hi = typeof r.hi === 'number' ? r.hi : typeof userHcp === 'number' ? userHcp : null;
  return typeof hi === 'number' ? Math.round(hi) : null;
}

function ctRoundBlocks(r) {
  return ctEvalPlan(r.plan, r.h, { hcp: ctRoundHcp(r), si: Array.isArray(r.si) ? r.si : null, n: r.holes });
}

const CT_STATE = {
  ok: { icon: 'check_circle', label: 'Geschafft' },
  miss: { icon: 'cancel', label: 'Nicht geschafft' },
  pending: { icon: 'pending', label: 'Läuft' },
  confirm: { icon: 'help', label: 'Bestätigen' },
  na: { icon: 'remove_circle_outline', label: 'Nicht auswertbar' }
};

function ctEsc(v) {
  return typeof escRound === 'function' ? escRound(v) : String(v);
}

function ctRangeLabel(b) {
  return b.from === b.to ? `Loch ${b.from + 1}` : `Loch ${b.from + 1}–${b.to + 1}`;
}

function ctConfirmHtml(r, b) {
  return `<div class="ct-ask"><span><small>${ctRangeLabel(b)}</small>${ctEsc(b.drill.title)} eingehalten?</span>
    <button type="button" class="md-tonal-btn" onclick="ctConfirm('${ctEsc(r.id)}', ${b.i}, true)"><span class="material-symbols-rounded" aria-hidden="true">check</span><span>Ja</span></button>
    <button type="button" class="md-text-btn" onclick="ctConfirm('${ctEsc(r.id)}', ${b.i}, false)">Nein</button>
  </div>`;
}

// Karte in der Loch-Eingabe: aktuelle Aufgabe, offene Bestätigungen, Ergebnis des letzten Blocks
function ctPlayCardHtml(r) {
  if (!ctHasPlan(r) || r.edit) return '';
  const blocks = ctRoundBlocks(r);
  const cur = blocks.find(b => r.cur >= b.from && r.cur <= b.to);
  if (!cur || !cur.drill) return '';
  const st = CT_STATE[cur.state];
  const open = blocks.filter(b => b.state === 'confirm' && b !== cur);
  const prev = blocks[cur.i - 1];
  const prevLine = prev && r.cur === cur.from && prev.state !== 'confirm' && prev.drill
    ? `<div class="ct-prev ct-${prev.state}"><span class="material-symbols-rounded" aria-hidden="true">${CT_STATE[prev.state].icon}</span>${ctRangeLabel(prev)} · ${ctEsc(prev.drill.title)}: ${CT_STATE[prev.state].label.toLowerCase()}</div>` : '';
  return `<div class="ct-card ct-${cur.state}" aria-live="polite">
    ${prevLine}
    ${open.map(b => ctConfirmHtml(r, b)).join('')}
    <div class="ct-head">
      <span class="ct-icon"><span class="material-symbols-rounded filled" aria-hidden="true">${cur.drill.icon}</span></span>
      <span class="ct-head-text"><small>Aufgabe ${cur.i + 1} von ${blocks.length} · ${ctRangeLabel(cur)}</small><strong>${ctEsc(cur.drill.title)}</strong></span>
      <span class="ct-state" title="${st.label}"><span class="material-symbols-rounded" aria-hidden="true">${st.icon}</span></span>
    </div>
    <p class="ct-how">${ctEsc(cur.drill.how)}</p>
    ${(() => { const h = ctHistory(r.id)[cur.drill.id]; return h && h.tries ? `<div class="ct-hist-line">Bisher ${h.ok} von ${h.tries} geschafft ${ctRecentHtml(h.recent)}</div>` : ''; })()}
    <div class="ct-status">${cur.goal ? `<span>${ctEsc(cur.goal)}</span>` : cur.drill.type === 'rule' ? '<span>Am Ende des Blocks fragt die App, ob du die Regel eingehalten hast.</span>' : ''}<b>${ctEsc(cur.text)}</b></div>
    ${cur.state === 'confirm' ? ctConfirmHtml(r, cur) : ''}
  </div>`;
}

// Plan-Auswahl: eine Zeile je Block (Startformular, Einstellungen, Rundendetail)
function ctPlanRowsHtml(plan, holes, blocks, act) {
  const histAll = ctHistory();
  return ctBlocks(holes).map((b, i) => {
    const res = blocks && blocks[i];
    const locked = res && (res.state === 'ok' || res.state === 'miss' || res.state === 'na' || res.state === 'confirm');
    const t = plan[i] && plan[i].t;
    const badge = res ? `<span class="ct-badge ct-${res.state}" title="${CT_STATE[res.state].label}"><span class="material-symbols-rounded" aria-hidden="true">${CT_STATE[res.state].icon}</span></span>` : '';
    const field = locked
      ? `<span class="ct-row-title">${ctEsc(ctDrill(t).title)}<small>${ctEsc(res.text)}</small></span>`
      : `<select class="sc-input ct-select" aria-label="Aufgabe für ${ctRangeLabel(b)}" onchange="${act(i)}">
          ${['score', 'rule'].map(type => `<optgroup label="${type === 'score' ? 'Ziel – die App wertet aus' : 'Regel – du bestätigst'}">${ctDrills().filter(d => d.type === type).map(d => `<option value="${d.id}"${d.id === t ? ' selected' : ''}>${ctEsc(d.title)}</option>`).join('')}</optgroup>`).join('')}
        </select>`;
    const h = !locked && t ? histAll[t] : null;
    const hist = h && h.tries ? `<span class="ct-hist" title="Bisher ${h.ok} von ${h.tries} geschafft">${h.ok}/${h.tries}</span>` : '';
    return `<div class="ct-row"><span class="ct-row-range">${ctRangeLabel(b)}</span>${field}${hist}${badge}</div>`;
  }).join('');
}

/* Startformular (aus newRoundKindHtml, nur bei Trainingsrunde) */
function ctFormPars(f) {
  const preset = typeof presetFor === 'function' ? presetFor(f.course) : null;
  if (preset && typeof presetLayout === 'function' && typeof presetTeeOf === 'function') {
    try { return presetLayout(preset, f.holes, presetTeeOf(preset, f).tee).pars; } catch (e) { /* weiter */ }
  }
  const c = typeof courseFor === 'function' ? courseFor(preset ? preset.name : cleanCourseName(f.course), f.holes) : null;
  return c ? c.pars.slice() : DEFAULT_PARS_18.slice(0, f.holes);
}

function ctFormPlan(f) {
  if (f.plan === null) return null;
  const ok = Array.isArray(f.plan) && f.plan.length === ctBlocks(f.holes).length;
  if (!ok) {
    const prefer = ctPreferIds();
    f.plan = ctBuildPlan(ctFormPars(f), prefer).map(t => ({ t }));
    f.planSrc = prefer.length ? 'coach' : 'random';
  }
  return f.plan;
}

function newRoundPlanHtml(f) {
  const plan = ctFormPlan(f);
  const on = !!plan;
  return `<div class="sc-field ct-field"><span>Trainingsplan</span>
    <div class="sc-chips" role="group" aria-label="Trainingsplan">
      <button type="button" class="sc-chip ${on ? 'on' : ''}" aria-pressed="${on}" onclick="setFormPlanOn(true)"><span class="material-symbols-rounded" aria-hidden="true">checklist</span>Mit Aufgaben</button>
      <button type="button" class="sc-chip ${on ? '' : 'on'}" aria-pressed="${!on}" onclick="setFormPlanOn(false)">Ohne Aufgaben</button>
    </div>
    ${on ? `<p class="sc-hint" style="margin: 0;">${f.planSrc === 'coach' ? ctPreferReason() : 'Je 3 Löcher eine Aufgabe. Ziele wertet die App aus deinen Eingaben aus, Regeln bestätigst du am Ende des Blocks.'}</p>
    <div class="ct-rows">${ctPlanRowsHtml(plan, f.holes, null, i => `setFormPlanTask(${i}, this.value)`)}</div>
    <div class="md-home-btns" style="margin-top: 0;">
      <button type="button" class="md-text-btn" onclick="shuffleFormPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">shuffle</span><span>Neu mischen</span></button>
      ${f.planSrc !== 'coach' && ctPreferIds().length ? `<button type="button" class="md-text-btn" onclick="coachFormPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">sports</span><span>Coach-Vorschlag</span></button>` : ''}
    </div>` : ''}
  </div>`;
}

function setFormPlanOn(on) {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f) return;
  f.plan = on ? undefined : null;
  renderRoundsView();
}

function setFormPlanTask(i, t) {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f || !Array.isArray(f.plan) || !f.plan[i] || !ctDrill(t)) return;
  f.plan[i] = { t };
}

function shuffleFormPlan() {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f) return;
  f.plan = ctRandomPlan(ctFormPars(f)).map(t => ({ t }));
  f.planSrc = 'random';
  renderRoundsView();
}

function coachFormPlan() {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f) return;
  f.plan = ctBuildPlan(ctFormPars(f), ctPreferIds()).map(t => ({ t }));
  f.planSrc = 'coach';
  renderRoundsView();
}

// Für startScoredRound: Plan der neuen Runde (nur Trainingsrunde mit Aufgaben)
function ctPlanForStart(f, holes) {
  if (!f || f.kind !== 'training' || f.plan === null) return null;
  if (Array.isArray(f.plan)) ctUnmark(f.plan.map(e => e.t));
  const plan = Array.isArray(f.plan) ? f.plan : ctBuildPlan(ctFormPars(f), ctPreferIds()).map(t => ({ t }));
  return sanitizeTrainingPlan(plan, holes);
}

/* Laufende und beendete Runde: Abschnitt „Trainingsplan“ */
function ctPlanSectionHtml(r) {
  if (!r || typeof roundKindOf !== 'function' || roundKindOf(r) !== 'training') return '';
  const id = ctEsc(r.id);
  if (!Array.isArray(r.plan)) {
    return `<div class="ct-field"><span class="ct-label">Trainingsplan</span>
      <p class="sc-hint" style="margin: 0;">Spiel die Runde mit Aufgaben: je 3 Löcher ein Ziel oder eine Regel.</p>
      <div class="md-home-btns" style="margin-top: 0;"><button type="button" class="md-tonal-btn" onclick="ctCreatePlan('${id}')"><span class="material-symbols-rounded" style="font-size: 18px;">checklist</span><span>Trainingsplan erstellen</span></button></div>
    </div>`;
  }
  const blocks = ctRoundBlocks(r);
  const sum = ctSummary(blocks);
  const head = r.status === 'done' || sum.finished === sum.total
    ? `${sum.ok} von ${sum.total} Aufgaben geschafft`
    : `${sum.ok} von ${sum.total} geschafft · ${sum.total - sum.finished} offen`;
  const confirms = blocks.filter(b => b.state === 'confirm').map(b => ctConfirmHtml(r, b)).join('');
  return `<div class="ct-field"><span class="ct-label">Trainingsplan<b>${head}</b></span>
    <div class="ct-rows">${ctPlanRowsHtml(r.plan, r.holes, blocks, i => `ctSetTask('${id}', ${i}, this.value)`)}</div>
    ${confirms}
    <div class="md-home-btns" style="margin-top: 0;">
      ${blocks.some(b => b.state === 'pending') ? `<button type="button" class="md-text-btn" onclick="ctShufflePlan('${id}')"><span class="material-symbols-rounded" style="font-size: 18px;">shuffle</span><span>Offene neu mischen</span></button>` : ''}
      <button type="button" class="md-text-btn" onclick="ctRemovePlan('${id}')">Ohne Aufgaben</button>
    </div>
  </div>`;
}

function ctRound(id) {
  return typeof scoredRounds !== 'undefined' ? scoredRounds.find(x => x.id === id) || null : null;
}

function ctChanged() {
  if (typeof savePersistedState === 'function') savePersistedState();
  if (typeof renderRoundsView === 'function') renderRoundsView();
}

function ctCreatePlan(id) {
  const r = ctRound(id);
  if (!r) return;
  r.plan = ctRandomPlan(r.h.map(x => x.par)).map(t => ({ t }));
  ctChanged();
}

function ctRemovePlan(id) {
  const r = ctRound(id);
  if (!r) return;
  const done = Array.isArray(r.plan) ? ctSummary(ctRoundBlocks(r)).finished : 0;
  if (done && typeof window !== 'undefined' && !window.confirm(`Trainingsplan entfernen?\n\nDie Ergebnisse von ${done} ${done === 1 ? 'Aufgabe' : 'Aufgaben'} gehen dabei verloren.`)) return;
  delete r.plan;
  ctChanged();
}

function ctSetTask(id, i, t) {
  const r = ctRound(id);
  if (!r || !Array.isArray(r.plan) || !r.plan[i] || !ctDrill(t)) return;
  r.plan[i] = { t };
  ctChanged();
}

// Nur Blöcke, die noch laufen, bekommen neue Aufgaben
function ctShufflePlan(id) {
  const r = ctRound(id);
  if (!r || !Array.isArray(r.plan)) return;
  const blocks = ctRoundBlocks(r);
  const fresh = ctRandomPlan(r.h.map(x => x.par));
  r.plan = r.plan.map((e, i) => (blocks[i] && blocks[i].state === 'pending' ? { t: fresh[i] } : e));
  ctChanged();
}

function ctConfirm(id, i, ok) {
  const r = ctRound(id);
  if (!r || !Array.isArray(r.plan) || !r.plan[i]) return;
  r.plan[i] = { t: r.plan[i].t, ok: !!ok };
  ctChanged();
  if (typeof showToast === 'function') showToast(ok ? `${ctDrill(r.plan[i].t).title}: geschafft!` : 'Notiert – beim nächsten Mal.', 2200);
}

// Aus editHole: Zustände vorher merken, danach melden, wenn ein Block gerade fertig geworden ist
function ctStatesOf(r) {
  return ctHasPlan(r) ? ctRoundBlocks(r).map(b => b.state) : null;
}

function ctAfterEdit(r, before) {
  if (!before || !ctHasPlan(r) || typeof showToast !== 'function') return;
  const after = ctRoundBlocks(r);
  const changed = after.find((b, i) => before[i] !== b.state && (b.state === 'ok' || b.state === 'miss'));
  if (!changed) return;
  showToast(changed.state === 'ok' ? `Aufgabe geschafft: ${changed.drill.title}` : `${changed.drill.title}: diesmal nicht geschafft`, 2600);
}

/* --- Stufe 2: Verlauf, Coach, Vormerken, XP --- */

// Alle Blöcke aller Trainingsrunden mit Plan; skipId: die laufende Runde nicht mitzählen (für „bisher“)
function ctAllEntries(skipId) {
  if (typeof scoredRounds === 'undefined') return [];
  const out = [];
  scoredRounds.forEach(r => {
    if (r.id === skipId || !ctHasPlan(r)) return;
    ctRoundBlocks(r).forEach(b => out.push({ date: r.date, t: b.entry.t, state: b.state, rid: r.id }));
  });
  return out;
}

function ctHistory(skipId) {
  return ctAggregate(ctAllEntries(skipId));
}

function ctRecentHtml(recent) {
  return `<span class="ct-recent" aria-label="Letzte Versuche">${recent.map(ok => `<span class="material-symbols-rounded ${ok ? 'ok' : 'miss'}" aria-hidden="true">${ok ? 'check' : 'close'}</span>`).join('')}</span>`;
}

// Geschaffte Aufgaben für die XP (js/progress.js)
function ctOkCount() {
  return ctAllEntries(null).filter(e => e.state === 'ok').length;
}

// Baustellen aus deinen Runden (ohne Trainingsrunden), wie beim Coach-Briefing
function ctCoachLeaks() {
  try {
    if (typeof coachProfile !== 'function' || typeof statRounds !== 'function') return [];
    const p = coachProfile(statRounds());
    const min = typeof COACH_MIN_ROUNDS === 'number' ? COACH_MIN_ROUNDS : 2;
    return p.n >= min ? p.leaks.slice(0, 2) : [];
  } catch (e) { return []; }
}

// Vorgemerkte Aufgaben (Drills-Seite → Ort „Platz“), nur auf diesem Gerät
const CT_NEXT_KEY = 'gpg_ct_next';

function ctMarked() {
  try {
    const v = JSON.parse(localStorage.getItem(CT_NEXT_KEY) || '[]');
    return Array.isArray(v) ? v.filter(id => ctDrill(id)).slice(0, 6) : [];
  } catch (e) { return []; }
}

function ctSaveMarked(list) {
  try { localStorage.setItem(CT_NEXT_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) { /* ignorieren */ }
}

function ctUnmark(ids) {
  const set = new Set(ids);
  ctSaveMarked(ctMarked().filter(id => !set.has(id)));
}

function ctToggleMark(id) {
  if (!ctDrill(id)) return;
  const list = ctMarked();
  ctSaveMarked(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  if (typeof showToast === 'function') showToast(list.includes(id) ? 'Nicht mehr vorgemerkt.' : 'Vorgemerkt für deine nächste Trainingsrunde.', 2200);
  if (typeof renderDrillsView === 'function') renderDrillsView();
}

// Reihenfolge für den Plan: erst vorgemerkt, dann die Aufgaben zu den Baustellen
function ctPreferIds() {
  const out = ctMarked();
  ctLeakDrills(ctCoachLeaks().map(l => l.key)).forEach(id => { if (!out.includes(id)) out.push(id); });
  return out;
}

function ctPreferReason() {
  const marked = ctMarked();
  const leaks = ctCoachLeaks();
  const parts = [];
  if (marked.length) parts.push(`${marked.length === 1 ? 'deine vorgemerkte Aufgabe' : `deine ${marked.length} vorgemerkten Aufgaben`}`);
  if (leaks.length) parts.push(`Aufgaben zu ${leaks.map(l => l.title.replace(/^Größtes Leck: |^Muster: /, '')).join(' und ')}`);
  return `Coach-Vorschlag: ${parts.join(', dazu ')}. Ziele wertet die App aus, Regeln bestätigst du am Ende des Blocks.`;
}

// Drills-Seite, Ort „Platz“: alle Platz-Aufgaben mit Verlauf und Vormerken
function ctStartTrainingRound() {
  if (typeof activeScoredRound === 'function' && activeScoredRound()) {
    if (typeof showToast === 'function') showToast('Es läuft schon eine Runde – beende sie zuerst.', 2600);
    if (typeof openRoundsPage === 'function') openRoundsPage('auto');
    return;
  }
  if (typeof openNewRoundForm !== 'function') return;
  openNewRoundForm();
  if (roundsUi.form) { roundsUi.form.kind = 'training'; roundsUi.form.plan = undefined; }
  renderRoundsView();
}

function ctDrillsPageHtml() {
  const hist = ctHistory(null);
  const marked = ctMarked();
  const leaks = ctLeakDrills(ctCoachLeaks().map(l => l.key));
  const card = d => {
    const h = hist[d.id];
    const on = marked.includes(d.id);
    const coach = leaks.includes(d.id);
    return `<article class="md-home-card ct-dcard">
      <div class="ct-head">
        <span class="ct-icon"><span class="material-symbols-rounded filled" aria-hidden="true">${d.icon}</span></span>
        <span class="ct-head-text"><small>${ctEsc(d.area)} · ${d.type === 'rule' ? 'Regel' : 'Ziel'}${coach ? ' · passt zu deiner Baustelle' : ''}</small><strong>${ctEsc(d.title)}</strong></span>
      </div>
      <p class="ct-how">${ctEsc(d.how)}</p>
      <div class="ct-dcard-foot">
        <span class="ct-hist-line">${h && h.tries ? `${h.ok} von ${h.tries} geschafft ${ctRecentHtml(h.recent)}` : 'Noch nicht gespielt'}</span>
        <button type="button" class="${on ? 'md-tonal-btn' : 'md-text-btn'}" aria-pressed="${on}" onclick="ctToggleMark('${d.id}')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">${on ? 'bookmark_added' : 'bookmark_add'}</span><span>${on ? 'Vorgemerkt' : 'Vormerken'}</span></button>
      </div>
    </article>`;
  };
  const okAll = Object.values(hist).reduce((a, h) => a + h.ok, 0);
  const triesAll = Object.values(hist).reduce((a, h) => a + h.tries, 0);
  const xp = typeof XP_RULES !== 'undefined' && XP_RULES.courseDrill ? ` Jede geschaffte Aufgabe bringt ${XP_RULES.courseDrill} XP.` : '';
  return `<article class="md-home-card ct-intro">
      <div class="ct-head">
        <span class="ct-icon"><span class="material-symbols-rounded filled" aria-hidden="true">golf_course</span></span>
        <span class="ct-head-text"><small>Platz-Drills</small><strong>Üben auf der Runde</strong></span>
      </div>
      <p class="ct-how">Spiel eine Trainingsrunde mit Aufgaben: je 3 Löcher ein Ziel oder eine Regel. Sie zählt nicht in deiner Statistik.${xp}${triesAll ? ` Bisher ${okAll} von ${triesAll} Aufgaben geschafft.` : ''}</p>
      ${marked.length ? `<p class="sc-hint" style="margin: 0;">${marked.length} vorgemerkt – sie kommen in deiner nächsten Trainingsrunde zuerst dran.</p>` : ''}
      <button type="button" class="md-filled-btn" onclick="ctStartTrainingRound()"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">play_arrow</span><span>Trainingsrunde starten</span></button>
    </article>
    <div class="md-home-section">Ziele – die App wertet aus</div>
    ${ctDrills().filter(d => d.type === 'score').map(card).join('')}
    <div class="md-home-section">Regeln – du bestätigst</div>
    ${ctDrills().filter(d => d.type === 'rule').map(card).join('')}`;
}

// Kleiner Hinweis in der ungefilterten Drills-Liste
function ctDrillsTeaserHtml() {
  return `<button type="button" class="md-home-card ct-teaser" onclick="setDrillPlace('course')">
    <span class="ct-icon"><span class="material-symbols-rounded filled" aria-hidden="true">golf_course</span></span>
    <span class="ct-head-text"><small>Neu · Platz-Drills</small><strong>Üben auf der Runde</strong><span>${ctDrills().length} Aufgaben für deine Trainingsrunde</span></span>
    <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
  </button>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CT_BLOCK, ctBlocks, sanitizeTrainingPlan, ctRandomPlan, ctBuildPlan, ctLeakDrills, CT_LEAK_DRILLS, ctReceived, ctParNeed, ctEvalBlock, ctEvalPlan, ctAggregate, ctSummary, ctFits };
}
