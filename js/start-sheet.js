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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { startSheetDurationMin, startSheetDrillRef, startSheetDrillIdFromRef, startSheetPrimaryLabel };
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
  const view = startSheet.kind === 'drill' ? startSheetDrillView(startSheet.id) : startSheetChallengeView(startSheet.id);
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
