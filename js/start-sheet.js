/* Golf Pocket Trainer – Start-Fenster (v4.141.0).
   Ein gemeinsames Fenster zum Starten, gebaut wie „Spontanes Training“: Kopf mit Art und Titel,
   Karte „Dein Plan“ mit Dauer, Übungsliste und grünem Start-Knopf mit XP. Auf dem Handy von unten.
   Arten: Challenge-Einheit (startet die Einheit im Challenge-Tab) und Drill (Timer und Abschluss
   direkt im Fenster). Spontanes Training und Plan-Einheiten nutzen weiter das Check-in-Fenster.
   Oben reine Funktionen (getestet in tests/start-sheet.test.js), unten der App-Teil. */

// '45 Min.' → 45, 'ca. 90 Minuten' → 90; sonst fallback
function startSheetDurationMin(text, fallback = 45) {
  const m = /(\d+)/.exec(String(text || ''));
  return m ? Number(m[1]) : fallback;
}

// Timer-Bezug eines Drills: gleich wie der Eintrag im Verlauf, damit die gemessene Zeit dort landet
function startSheetDrillRef(drillId, dateKey) {
  return `drill-${drillId}@${dateKey}`;
}

function startSheetDrillIdFromRef(ref) {
  const m = /^drill-(.+)@\d{4}-\d{2}-\d{2}$/.exec(String(ref || ''));
  return m ? m[1] : null;
}

// Knopf im Fenster: starten, weitermachen oder (Drill heute schon erledigt) nochmal
function startSheetPrimaryLabel(kind, { running = false, started = false, doneToday = false } = {}) {
  if (running || started) return 'Weiter trainieren';
  if (kind === 'drill') return doneToday ? 'Nochmal trainieren' : 'Drill starten';
  return 'Einheit starten';
}

// Aufwärmen (v4.238.0): Timer-Bezug je Ablauf und Tag, z. B. „warmup-round15@2026-12-18“
function startSheetWarmupRef(key, dateKey) {
  return `warmup-${key}@${dateKey}`;
}

function startSheetWarmupKeyFromRef(ref) {
  const m = /^warmup-([a-z0-9]+)@\d{4}-\d{2}-\d{2}$/.exec(String(ref || ''));
  return m ? m[1] : null;
}

// Stand im Ablauf nach elapsedMs: aktuelle Phase, Sekunden bis zur nächsten, fertig?
function startSheetWarmupState(phases, totalMinutes, elapsedMs) {
  const sec = Math.max(0, Math.floor((Number(elapsedMs) || 0) / 1000));
  const done = sec >= totalMinutes * 60;
  let idx = 0;
  phases.forEach((p, i) => { if (sec >= p.startMin * 60) idx = i; });
  const end = phases[idx] ? phases[idx].endMin * 60 : totalMinutes * 60;
  return { idx: done ? phases.length : idx, untilNext: Math.max(0, end - sec), done };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { startSheetDurationMin, startSheetDrillRef, startSheetDrillIdFromRef, startSheetPrimaryLabel, startSheetWarmupRef, startSheetWarmupKeyFromRef, startSheetWarmupState };
}

/* ---------- App-Teil ---------- */

let startSheet = null; // { kind: 'challenge' | 'drill', id }

function escStart(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openStartSheet(kind, id) {
  startSheet = { kind, id };
  if (!renderStartSheet()) { startSheet = null; return; }
  document.getElementById('startSheetModal')?.classList.add('open');
}

function closeStartSheet() {
  document.getElementById('startSheetModal')?.classList.remove('open');
  startSheet = null;
}

function isStartSheetOpen() {
  return !!startSheet && !!document.getElementById('startSheetModal')?.classList.contains('open');
}

// Zeichnet das offene Fenster neu. false, wenn es nichts zu zeigen gibt.
function renderStartSheet() {
  if (!startSheet) return false;
  const view = startSheet.kind === 'drill' ? startSheetDrillView(startSheet.id)
    : startSheet.kind === 'warmup' ? startSheetWarmupView(startSheet.id)
      : startSheetChallengeView(startSheet.id);
  if (!view) return false;
  const kicker = document.getElementById('startSheetKicker');
  const title = document.getElementById('startSheetTitle');
  const body = document.getElementById('startSheetCard');
  if (kicker) kicker.textContent = view.kicker;
  if (title) title.textContent = view.title;
  if (body) body.innerHTML = view.html;
  return true;
}

const startSheetBtn = (onclick, icon, label, xp, cls = 'md-filled-btn') => `
  <button type="button" class="${cls} ck-prev-start" onclick="${onclick}">
    <span class="material-symbols-rounded" style="font-size: 20px;" aria-hidden="true">${icon}</span>
    <span>${label}</span>${xp ? `<small>+${xp} XP</small>` : ''}
  </button>`;

/* --- Challenge-Einheit --- */

function startSheetChallengeView(dayNum) {
  if (challengeStatus === 'none') return null;
  const sessions = getChallengeSessions();
  const s = sessions.find(x => x.day === Number(dayNum));
  if (!s) return null;
  const ref = challengeActivityRef(s.day);
  const steps = challengeSessionSteps(s);
  const isDone = completedChallengeDays.has(s.day);
  const running = isSessionTimerRunning('challenge', ref);
  const doneSteps = challengeStepsDone(ref);
  const withMin = steps.length && steps.every(st => typeof st.min === 'number');
  const minutes = withMin ? steps.reduce((a, st) => a + st.min, 0) : startSheetDurationMin(s.duration);
  const sub = s.custom
    ? `${challengePlaceOf(s.place).icon} ${challengePlaceOf(s.place).label} · Phase ${s.phaseLabel}`
    : s.focus;
  const list = `<ol class="ck-prev-list" aria-label="Übungen dieser Einheit">
      ${steps.map((st, n) => {
        const ok = isDone || doneSteps.has(n);
        return `<li class="${ok ? 'ss-done' : ''}"><span class="ck-prev-n" aria-hidden="true">${ok ? '✓' : n + 1}</span><span>${st.title}</span><small>${withMin ? `${st.min} Min.` : ''}</small></li>`;
      }).join('')}
    </ol>`;
  const started = doneSteps.size > 0;
  let actions;
  if (isDone) {
    actions = `<div class="ss-state"><span class="material-symbols-rounded filled" aria-hidden="true">task_alt</span>Einheit absolviert</div>
      ${startSheetBtn(`startSheetGoChallenge(${s.day})`, 'visibility', 'Einheit ansehen', 0, 'md-tonal-btn')}`;
  } else {
    actions = `${running ? sessionTimerRowHtml('challenge', ref, '', false) : ''}
      ${startSheetBtn(`startSheetStartChallenge(${s.day})`, 'play_arrow', startSheetPrimaryLabel('challenge', { running, started }), running || started ? 0 : XP_RULES.challenge)}
      ${running || started ? '' : `<button type="button" class="md-text-btn ss-secondary" onclick="startSheetMarkChallengeDone(${s.day})">Schon trainiert? Einheit abhaken</button>`}`;
  }
  return {
    kicker: `${challengeDisplayName()} · Einheit ${s.sessionNum} von ${sessions.length} · Tag ${s.day}`,
    title: challengeSessionTitle(s),
    html: `
      <div class="ck-prev-top">
        <h3 class="ck-prev-title font-display">Deine Einheit</h3>
        <span class="ck-prev-min">${minutes} Min.</span>
      </div>
      <div class="ck-prev-sub"><span>${sub}</span>${started && !isDone ? `<span class="ss-count">${doneSteps.size}/${steps.length}</span>` : ''}</div>
      ${list}
      ${actions}`
  };
}

function startSheetGoChallenge(dayNum) {
  closeStartSheet();
  if (currentMainTab !== 'challenge') switchMainTab('challenge');
  selectChallengeDay(dayNum);
  scrollToCurrentChallengeStep();
}

function startSheetStartChallenge(dayNum) {
  const running = isSessionTimerRunning('challenge', challengeActivityRef(dayNum));
  startSheetGoChallenge(dayNum);
  if (!running) startChallengeUnit(dayNum);
}

function startSheetMarkChallengeDone(dayNum) {
  closeStartSheet();
  toggleChallengeDayDone(dayNum);
  if (typeof renderStatsView === 'function' && currentMainTab === 'stats') renderStatsView();
}

/* --- Drill --- */

function startSheetDrillView(drillId) {
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  if (!d) return null;
  const today = localDateKey();
  const ref = startSheetDrillRef(d.id, today);
  const running = isSessionTimerRunning('drill', ref);
  const doneToday = hasRepOn('drill', d.id);
  const gain = doneToday ? 0 : drillGainIfLoggedToday(d.id);
  const m = drillMastery(d.id);
  const tier = m.tier ? `${m.tier.icon} ${m.tier.label}` : m.reps ? 'Im Aufbau' : 'Neu';
  let actions;
  if (running) {
    actions = `${sessionTimerRowHtml('drill', ref, '', false)}
      ${startSheetBtn(`startSheetFinishDrill('${d.id}')`, 'check', 'Erledigt – Drill abschließen', gain)}`;
  } else {
    actions = `${doneToday ? `<div class="ss-state"><span class="material-symbols-rounded filled" aria-hidden="true">task_alt</span>Heute trainiert</div>` : ''}
      ${startSheetBtn(`startSheetStartDrill('${d.id}')`, 'play_arrow', startSheetPrimaryLabel('drill', { doneToday }), gain)}
      ${doneToday
        ? `<button type="button" class="md-text-btn ss-secondary" onclick="startSheetUndoDrill('${d.id}')">Heutiges Training zurücknehmen</button>`
        : `<button type="button" class="md-text-btn ss-secondary" onclick="startSheetLogDrill('${d.id}')">Schon trainiert? Nur eintragen</button>`}`;
  }
  return {
    kicker: `Drill · ${d.disciplineLabel}`,
    title: d.title,
    html: `
      <div class="ck-prev-top">
        <h3 class="ck-prev-title font-display">Dein Drill</h3>
        <span class="ck-prev-min">${drillMinutes(d)} Min.</span>
      </div>
      <div class="ck-prev-sub">
        <span>${escStart(drillPlaceLabel(d))} · ${escStart(d.durationBalls)}</span>
        ${d.videoId ? `<button type="button" class="ck-prev-edit" onclick="openDrillVideo('${d.id}')"><span class="material-symbols-rounded" aria-hidden="true">smart_display</span>Video</button>` : ''}
      </div>
      <div class="ss-info"><strong>Aufbau:</strong> ${d.setupMaterial}</div>
      ${typeof drillMetronomeHtml === 'function' ? drillMetronomeHtml(d) : ''}
      <ol class="ck-prev-list ss-steps" aria-label="Ablauf">
        ${d.steps.map((st, n) => `<li><span class="ck-prev-n" aria-hidden="true">${n + 1}</span><span>${st}</span><small></small></li>`).join('')}
      </ol>
      <div class="md-pro-fix-box">
        <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;" aria-hidden="true">flag</span>
        <span><strong>Erfolgs-Ziel:</strong> ${d.successGoal}</span>
      </div>
      <div class="ss-mastery"><span class="md-rep-tier ${m.tier ? `tier-${m.tier.key}` : ''}">${tier}</span><span>${m.reps}× trainiert${m.next ? ` · noch ${m.toNext} bis ${m.next.icon} ${m.next.label}` : ''}</span></div>
      ${actions}`
  };
}

function startSheetStartDrill(drillId) {
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  if (!d) return;
  startSessionTimer({ kind: 'drill', ref: startSheetDrillRef(d.id, localDateKey()), label: d.title, plannedMin: drillMinutes(d) });
  renderStartSheet();
}

// Abschluss: Training eintragen (XP), dann Timer stoppen – die Zeit landet im Verlauf
function startSheetFinishDrill(drillId) {
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  if (!d) return;
  const ref = startSheetDrillRef(d.id, localDateKey());
  logDrillRepToday(d.id);
  savePersistedState();
  const min = isSessionTimerRunning('drill', ref) ? stopSessionTimer({ reason: 'done' }) : 0;
  closeStartSheet();
  startSheetRefreshViews();
  celebrate('Drill geschafft!', `${d.title}${min >= 1 ? ` · ${min} Min.` : ''}`, { icon: 'sports_golf' });
}

function startSheetLogDrill(drillId) {
  logDrillRepToday(drillId);
  savePersistedState();
  startSheetRefreshViews();
  renderStartSheet();
}

function startSheetUndoDrill(drillId) {
  if (!hasRepOn('drill', drillId)) return;
  toggleDrillCompleted(drillId);
  renderStartSheet();
}

function startSheetRefreshViews() {
  if (typeof renderDrillsView === 'function' && currentMainTab === 'drills') renderDrillsView();
  if (typeof renderStatsView === 'function' && currentMainTab === 'stats') renderStatsView();
}

/* --- Aufwärmen (v4.238.0) ---
   Verhält sich wie ein Training: Fenster mit Ablauf und Start-Knopf, der gemeinsame Trainings-Timer läuft
   unten mit (Pause, Stopp, Bildschirm bleibt an), Phasen haken sich mit der Zeit ab, Ton beim Wechsel.
   Abschluss über „Erledigt“ oder von selbst, wenn die Zeit um ist. */

let warmupSheetIdx = -1;     // zuletzt gesehene Phase des laufenden Aufwärmens
let warmupSheetWarned = -1;  // Phase, für die das „gleich vorbei“-Signal schon kam

function warmupRunningKey() {
  return typeof sessionTimer !== 'undefined' && sessionTimer && sessionTimer.kind === 'warmup'
    ? startSheetWarmupKeyFromRef(sessionTimer.ref) : null;
}

function warmupElapsedMs() {
  return sessionTimer ? sessionTimerResolve(sessionTimer, Date.now()).elapsedMs : 0;
}

function warmupPhasesDoneToday(key) {
  const r = WARMUP_ROUTINES[key];
  return r ? r.phases.filter(p => hasRepOn('warmup', `${key}-${p.id}`)).length : 0;
}

function warmupSheetGain(key) {
  const r = WARMUP_ROUTINES[key];
  return r ? (r.phases.length - warmupPhasesDoneToday(key)) * XP_RULES.warmupPhase : 0;
}

function openWarmupSheet(key) {
  const run = warmupRunningKey();
  openStartSheet('warmup', run || (WARMUP_ROUTINES[key] ? key : 'round15'));
}

function startSheetWarmupView(key) {
  const r = WARMUP_ROUTINES[key];
  if (!r) return null;
  const ref = startSheetWarmupRef(key, localDateKey());
  const running = isSessionTimerRunning('warmup', ref);
  const other = !running && warmupRunningKey();
  const st = running ? startSheetWarmupState(r.phases, r.totalMinutes, warmupElapsedMs()) : null;
  const doneCount = warmupPhasesDoneToday(key);
  const allDone = doneCount === r.phases.length;
  const gain = warmupSheetGain(key);
  const list = `<ol class="ck-prev-list wu-sheet-list" aria-label="Ablauf">
      ${r.phases.map((p, n) => {
        const ok = running ? n < st.idx : hasRepOn('warmup', `${key}-${p.id}`);
        const cur = running && n === st.idx;
        return `<li class="${ok ? 'ss-done' : ''} ${cur ? 'wu-cur' : ''}"><span class="ck-prev-n" aria-hidden="true">${ok ? '✓' : n + 1}</span>
          <span><b>${p.title}</b><em>${p.club}</em>${cur ? `<span class="wu-sheet-details">${p.details}</span>` : ''}</span>
          <small>${p.endMin - p.startMin} Min.</small></li>`;
      }).join('')}
    </ol>`;
  const next = running ? r.phases[st.idx + 1] : null;
  const nextLine = running ? `<div class="wu-sheet-next">${next ? `Als Nächstes in ${formatSecondsMMSS(st.untilNext)}: ${next.title}` : `Danach: ab zu Tee 1 (noch ${formatSecondsMMSS(st.untilNext)})`}</div>` : '';
  const picks = running ? '' : `<div class="md-segmented-group wu-sheet-pick" role="group" aria-label="Dauer wählen">
      ${Object.keys(WARMUP_ROUTINES).map(k => `<button type="button" class="md-segmented-btn ${k === key ? 'selected' : ''}" aria-pressed="${k === key}" onclick="openStartSheet('warmup', '${k}')">${WARMUP_ROUTINES[k].totalMinutes} Min.</button>`).join('')}
    </div>`;
  const signal = `<button type="button" class="ck-prev-edit" onclick="toggleWarmupSignal(); renderStartSheet()" aria-pressed="${warmupSignalOn}"><span class="material-symbols-rounded" aria-hidden="true">${warmupSignalOn ? 'notifications_active' : 'notifications_off'}</span>Ton ${warmupSignalOn ? 'an' : 'aus'}</button>`;
  let actions;
  if (running) {
    actions = `${sessionTimerRowHtml('warmup', ref, '', false)}
      ${nextLine}
      ${startSheetBtn(`startSheetFinishWarmup('${key}')`, 'check', 'Aufwärmen abschließen', gain)}`;
  } else {
    actions = `${allDone ? '<div class="ss-state"><span class="material-symbols-rounded filled" aria-hidden="true">task_alt</span>Heute aufgewärmt</div>' : ''}
      ${other ? '<p class="sc-hint" style="margin: 0; text-align: center;">Ein anderes Training läuft – Start beendet es und speichert seine Zeit.</p>' : ''}
      ${startSheetBtn(`startSheetStartWarmup('${key}')`, 'play_arrow', allDone ? 'Nochmal aufwärmen' : 'Aufwärmen starten', gain)}
      ${allDone ? '' : `<button type="button" class="md-text-btn ss-secondary" onclick="startSheetLogWarmup('${key}')">Schon aufgewärmt? Nur eintragen</button>`}`;
  }
  return {
    kicker: 'Aufwärmen · vor der Runde',
    title: r.activityLabel,
    html: `
      ${picks}
      <div class="ck-prev-top">
        <h3 class="ck-prev-title font-display">Dein Warm-up</h3>
        <span class="ck-prev-min">${r.totalMinutes} Min.</span>
      </div>
      <div class="ck-prev-sub"><span>${escStart(r.totalBallsLabel)}</span>${running ? `<span class="ss-count">${Math.min(st.idx, r.phases.length)}/${r.phases.length}</span>` : signal}</div>
      ${running ? '' : `<div class="ss-info">${r.mentalMotto}</div>`}
      ${list}
      ${typeof setupCheckHtml === 'function' ? setupCheckHtml(true) : ''}
      ${actions}`
  };
}

function startSheetStartWarmup(key) {
  const r = WARMUP_ROUTINES[key];
  if (!r) return;
  if (typeof unlockWarmupAudio === 'function') unlockWarmupAudio();
  warmupSheetIdx = 0;
  warmupSheetWarned = -1;
  startSessionTimer({ kind: 'warmup', ref: startSheetWarmupRef(key, localDateKey()), label: `Aufwärmen · ${r.totalMinutes} Min.`, plannedMin: r.totalMinutes });
  renderStartSheet();
}

// Phase abhaken (XP je Phase, einmal am Tag) – ohne eigenen Verlaufseintrag je Phase
function warmupMarkPhase(key, phase) {
  if (!phase || hasRepOn('warmup', `${key}-${phase.id}`)) return;
  addRep('warmup', `${key}-${phase.id}`);
}

// Ein Eintrag im Verlauf wie bei einem Drill; der Timer schreibt beim Stopp die gemessene Zeit hinein
function warmupLogAll(key) {
  const r = WARMUP_ROUTINES[key];
  if (!r) return;
  withXpFeedback(() => {
    r.phases.forEach(p => warmupMarkPhase(key, p));
    recordActivityEvent(startSheetWarmupRef(key, localDateKey()), 'warmup', r.activityLabel, `${r.phases.length} Phasen`, r.totalMinutes);
  });
  savePersistedState();
}

function startSheetFinishWarmup(key, auto) {
  const r = WARMUP_ROUTINES[key];
  if (!r) return;
  const ref = startSheetWarmupRef(key, localDateKey());
  warmupLogAll(key);
  const min = isSessionTimerRunning('warmup', ref) ? stopSessionTimer({ reason: 'done' }) : 0;
  warmupSheetIdx = -1;
  if (auto && typeof playWarmupSignal === 'function') playWarmupSignal('done');
  closeStartSheet();
  startSheetRefreshViews();
  if (typeof renderRoundsView === 'function' && typeof ROUND_TABS !== 'undefined' && ROUND_TABS.includes(currentMainTab)) renderRoundsView();
  celebrate('Warm-up geschafft!', `Du bist bereit für Tee 1.${min >= 1 ? ` · ${min} Min.` : ''}`, { icon: 'sports_golf', sound: !auto });
}

function startSheetLogWarmup(key) {
  warmupLogAll(key);
  startSheetRefreshViews();
  renderStartSheet();
}

// Vom Trainings-Timer jede Sekunde: Phasenwechsel abhaken und melden, am Ende abschließen
function warmupSheetTick(elapsedMs) {
  const key = warmupRunningKey();
  const r = key && WARMUP_ROUTINES[key];
  if (!r) return;
  const st = startSheetWarmupState(r.phases, r.totalMinutes, elapsedMs);
  if (st.done) { startSheetFinishWarmup(key, true); return; }
  if (warmupSheetIdx < 0) warmupSheetIdx = st.idx; // nach Neuladen: ohne Signal weiter
  if (st.idx > warmupSheetIdx) {
    for (let i = warmupSheetIdx; i < st.idx; i++) warmupMarkPhase(key, r.phases[i]);
    savePersistedState();
    warmupSheetIdx = st.idx;
    if (typeof playWarmupSignal === 'function') playWarmupSignal('phase');
    if (isStartSheetOpen()) renderStartSheet();
    return;
  }
  const p = r.phases[st.idx];
  if (p && st.untilNext <= 30 && warmupSheetWarned !== st.idx && p.endMin - p.startMin >= 2) {
    warmupSheetWarned = st.idx;
    if (typeof playWarmupSignal === 'function') playWarmupSignal('soon');
  }
  const nextEl = document.querySelector('#startSheetCard .wu-sheet-next');
  if (nextEl && startSheet && startSheet.kind === 'warmup') {
    const next = r.phases[st.idx + 1];
    nextEl.textContent = next ? `Als Nächstes in ${formatSecondsMMSS(st.untilNext)}: ${next.title}` : `Danach: ab zu Tee 1 (noch ${formatSecondsMMSS(st.untilNext)})`;
    nextEl.classList.toggle('soon', st.untilNext <= 30);
  }
}
