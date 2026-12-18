/* Golf Pocket Trainer – Trainings-Timer (v4.94.0).
   Läuft dezent mit, sobald ein Training (Check-in), eine Challenge-Einheit oder ein Drill gestartet ist,
   und hält währenddessen den Bildschirm an (Wake Lock).
   Gezählt wird über die Startzeit, nicht über einen Zähler: Sperrbildschirm oder Neuladen
   verfälschen die Zeit nicht. Endet, wenn alle Blöcke erledigt sind, die Einheit abgeschlossen
   wird, per Stopp-Knopf – oder von selbst nach der doppelten geplanten Zeit.
   Oben reine Funktionen (getestet in tests/session-timer.test.js), unten der App-Teil. */

const SESSION_TIMER_KINDS = ['checkin', 'challenge', 'drill', 'warmup']; // v4.141.0: auch einzelne Drills, v4.238.0: Aufwärmen
const SESSION_TIMER_MIN_LIMIT = 30;   // Minuten: frühestens dann stoppt der Timer von selbst
const SESSION_TIMER_MAX_LIMIT = 180;  // Minuten: spätestens dann
const SESSION_PAUSE_MAX_MIN = 120;    // v4.129.0: längere Pause beendet das Training (Zeit bis zur Pause zählt)

// 754000 → '12:34', 3725000 → '1:02:05'
function sessionTimerFormat(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = n => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Nach wie vielen Minuten der Timer von selbst stoppt: doppelte Planzeit, mindestens 30, höchstens 180
function sessionTimerLimitMin(plannedMin) {
  const p = Number(plannedMin) > 0 ? Number(plannedMin) : 45;
  return Math.min(SESSION_TIMER_MAX_LIMIT, Math.max(SESSION_TIMER_MIN_LIMIT, p * 2));
}

function sanitizeSessionTimer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!SESSION_TIMER_KINDS.includes(raw.kind)) return null;
  const startedAt = Number(raw.startedAt);
  if (!Number.isFinite(startedAt) || startedAt <= 0) return null;
  const ref = typeof raw.ref === 'string' ? raw.ref.slice(0, 120) : '';
  if (!ref) return null;
  return {
    kind: raw.kind,
    ref,
    day: Number.isInteger(raw.day) ? raw.day : null,
    label: typeof raw.label === 'string' ? raw.label.slice(0, 80) : '',
    plannedMin: Number(raw.plannedMin) > 0 ? Math.round(Number(raw.plannedMin)) : 45,
    startedAt,
    // v4.129.0: Pause – seit wann pausiert, und wie viel Pausenzeit schon abgezogen wird
    ...(Number.isFinite(Number(raw.pausedMs)) && Number(raw.pausedMs) > 0 ? { pausedMs: Math.round(Number(raw.pausedMs)) } : {}),
    ...(Number.isFinite(Number(raw.pausedAt)) && Number(raw.pausedAt) >= startedAt ? { pausedAt: Number(raw.pausedAt) } : {})
  };
}

// Stand eines Timers zu einem Zeitpunkt: aktive Trainingszeit (ohne Pausen), ob abgelaufen,
// und wie viele Minuten zählen. Abgelaufen (vergessen zu stoppen) zählt die geplante Zeit statt der Grenze.
// Eine Pause über SESSION_PAUSE_MAX_MIN beendet das Training ebenfalls – dann zählt die Zeit bis zur Pause.
function sessionTimerResolve(state, now) {
  const paused = typeof state.pausedAt === 'number';
  const end = paused ? state.pausedAt : now;
  const elapsedMs = Math.max(0, end - state.startedAt - (state.pausedMs || 0));
  const limitMs = sessionTimerLimitMin(state.plannedMin) * 60000;
  const pauseExpired = paused && now - state.pausedAt >= SESSION_PAUSE_MAX_MIN * 60000;
  const overLimit = elapsedMs >= limitMs;
  const expired = overLimit || pauseExpired;
  const countMin = overLimit ? state.plannedMin : Math.round(elapsedMs / 60000);
  return { elapsedMs: Math.min(elapsedMs, limitMs), expired, countMin, paused, pauseExpired };
}

// Pausieren und Weitermachen (reine Funktionen, geben den neuen Stand zurück)
function sessionTimerPause(state, now) {
  if (typeof state.pausedAt === 'number') return state;
  return { ...state, pausedAt: now };
}

function sessionTimerResume(state, now) {
  if (typeof state.pausedAt !== 'number') return state;
  const next = { ...state, pausedMs: (state.pausedMs || 0) + Math.max(0, now - state.pausedAt) };
  delete next.pausedAt;
  return next;
}

// „30 Min. · Range“ → „30 Min. · Range · 38 Min. trainiert“ (ein älterer Zusatz wird ersetzt)
function sessionTimerDetail(detail, min) {
  const base = String(detail || '').replace(/ · \d+ Min\. trainiert$/, '');
  return `${base} · ${min} Min. trainiert`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sessionTimerFormat, sessionTimerLimitMin, sanitizeSessionTimer, sessionTimerResolve, sessionTimerDetail, sessionTimerPause, sessionTimerResume, SESSION_PAUSE_MAX_MIN };
}

/* ---------- App-Teil ---------- */

const SESSION_TIMER_KEY = 'gpg_session_timer';
const SESSION_MINUTES_KEY = 'gpg_session_minutes';
let sessionTimer = null;
let sessionTimerInterval = null;
let sessionWakeLock = null;

function persistSessionTimer() {
  try {
    if (sessionTimer) localStorage.setItem(SESSION_TIMER_KEY, JSON.stringify(sessionTimer));
    else localStorage.removeItem(SESSION_TIMER_KEY);
  } catch (e) { /* ignorieren */ }
}

// Gemessene Minuten einer Challenge-Einheit, die gestoppt wurde, bevor sie abgeschlossen war
function readMeasuredMinutes() {
  try { const o = JSON.parse(localStorage.getItem(SESSION_MINUTES_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}
function writeMeasuredMinutes(map) {
  try {
    const keys = Object.keys(map).slice(-20);
    const out = {};
    keys.forEach(k => { out[k] = map[k]; });
    if (keys.length) localStorage.setItem(SESSION_MINUTES_KEY, JSON.stringify(out));
    else localStorage.removeItem(SESSION_MINUTES_KEY);
  } catch (e) { /* ignorieren */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
}

// Schreibt die gemessene Zeit in den Activity-Eintrag. true, wenn es den Eintrag gab.
function applyMinutesToActivity(refId, min) {
  const item = activityLog.find(x => x.refId === refId);
  if (!item) return false;
  item.minutes = min;
  item.detail = sessionTimerDetail(item.detail, min);
  savePersistedState();
  return true;
}

// Nach dem Abschluss einer Challenge-Einheit: laufenden Timer stoppen bzw. zuvor gestoppte Zeit übernehmen
function applyMeasuredChallengeMinutes(refId) {
  if (sessionTimer && sessionTimer.kind === 'challenge' && sessionTimer.ref === refId) {
    return stopSessionTimer({ reason: 'done' });
  }
  const map = readMeasuredMinutes();
  if (map[refId]) {
    const min = map[refId];
    delete map[refId];
    writeMeasuredMinutes(map);
    applyMinutesToActivity(refId, min);
    return min;
  }
  return 0;
}

async function requestSessionWakeLock() {
  try {
    if (!sessionTimer || typeof sessionTimer.pausedAt === 'number' || sessionWakeLock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    sessionWakeLock = await navigator.wakeLock.request('screen');
    sessionWakeLock.addEventListener('release', () => { sessionWakeLock = null; });
  } catch (e) { sessionWakeLock = null; }
}

function releaseSessionWakeLock() {
  try { if (sessionWakeLock) sessionWakeLock.release(); } catch (e) { /* ignorieren */ }
  sessionWakeLock = null;
}

function startSessionTimer(opts) {
  const next = sanitizeSessionTimer({ ...opts, startedAt: Date.now() });
  if (!next) return;
  if (sessionTimer && sessionTimer.kind === next.kind && sessionTimer.ref === next.ref) {
    // Gleiches Training (z. B. Plan neu gemischt): weiterlaufen lassen
    sessionTimer.label = next.label;
    sessionTimer.plannedMin = next.plannedMin;
    persistSessionTimer();
    renderSessionTimerBar();
    return;
  }
  if (sessionTimer) stopSessionTimer({ reason: 'replaced' });
  sessionTimer = next;
  persistSessionTimer();
  startSessionTimerTick();
  requestSessionWakeLock();
  renderSessionTimerBar();
  refreshSessionTimerViews();
  showToast('Timer läuft – der Bildschirm bleibt an.', 2600);
}

// Stoppt den Timer und speichert die Zeit. Gibt die gezählten Minuten zurück.
function stopSessionTimer({ reason = 'manual' } = {}) {
  if (!sessionTimer) return 0;
  const st = sessionTimer;
  const { countMin, expired, pauseExpired } = sessionTimerResolve(st, Date.now());
  sessionTimer = null;
  persistSessionTimer();
  clearInterval(sessionTimerInterval);
  sessionTimerInterval = null;
  releaseSessionWakeLock();
  renderSessionTimerBar();
  refreshSessionTimerViews();
  if (countMin >= 1 && !applyMinutesToActivity(st.ref, countMin) && st.kind === 'challenge') {
    const map = readMeasuredMinutes();
    map[st.ref] = countMin;
    writeMeasuredMinutes(map);
  }
  if (pauseExpired) {
    showToast(`Training nach über ${SESSION_PAUSE_MAX_MIN / 60} Std. Pause beendet – ${countMin} Min. gezählt.`, 5000);
  } else if (reason === 'expired' || expired) {
    showToast(`Timer nach ${sessionTimerLimitMin(st.plannedMin)} Min. gestoppt – gezählt werden die geplanten ${st.plannedMin} Min.`, 5000);
  } else if (reason === 'manual') {
    showToast(countMin >= 1 ? `Training beendet · ${countMin} Min.` : 'Timer gestoppt.', 3000);
  }
  if (typeof renderStatsView === 'function' && currentMainTab === 'stats') renderStatsView();
  return countMin;
}

function confirmStopSessionTimer(ev) {
  if (ev) ev.stopPropagation();
  if (!sessionTimer) return;
  const { countMin } = sessionTimerResolve(sessionTimer, Date.now());
  const msg = countMin >= 1 ? `Training beenden?\n\n${countMin} Min. werden gespeichert.` : 'Timer stoppen?';
  if (!window.confirm(msg)) return;
  stopSessionTimer({ reason: 'manual' });
}

function pauseSessionTimer(ev) {
  if (ev) ev.stopPropagation();
  if (!sessionTimer) return;
  sessionTimer = sessionTimerPause(sessionTimer, Date.now());
  persistSessionTimer();
  releaseSessionWakeLock();
  renderSessionTimerBar();
  refreshSessionTimerViews();
  showToast('Pause – die Zeit steht. Weiter mit ▶.', 2600);
}

function resumeSessionTimer(ev) {
  if (ev) ev.stopPropagation();
  if (!sessionTimer) return;
  sessionTimer = sessionTimerResume(sessionTimer, Date.now());
  persistSessionTimer();
  requestSessionWakeLock();
  renderSessionTimerBar();
  refreshSessionTimerViews();
}

function isSessionTimerPaused() {
  return !!sessionTimer && typeof sessionTimer.pausedAt === 'number';
}

// Pause-/Weiter-Knopf für Leiste und Plan
function sessionTimerPauseBtnHtml(cls) {
  const paused = isSessionTimerPaused();
  return `<button type="button" class="${cls}" onclick="${paused ? 'resumeSessionTimer' : 'pauseSessionTimer'}(event)" aria-label="${paused ? 'Weiter trainieren' : 'Pause'}" title="${paused ? 'Weiter' : 'Pause'}">
      <span class="material-symbols-rounded filled" aria-hidden="true">${paused ? 'play_arrow' : 'pause'}</span>
    </button>`;
}

// Ansichten mit eingebetteter Timer-Zeile neu zeichnen (Trainingsplan, Challenge-Einheit)
function refreshSessionTimerViews() {
  if (typeof renderDailyCheckinCard === 'function') renderDailyCheckinCard();
  if (typeof renderChallenge40View === 'function' && typeof currentMainTab !== 'undefined' && currentMainTab === 'challenge') renderChallenge40View();
  if (typeof isStartSheetOpen === 'function' && isStartSheetOpen()) renderStartSheet();
}

/* Timer-Zeile für Trainingsplan und Challenge-Einheit (v4.131.0): läuft der Timer für ref,
   Zeit mit Pause und Stopp; sonst (wenn showStart) „Timer starten“ mit startJs. */
function sessionTimerRowHtml(kind, ref, startJs, showStart) {
  if (isSessionTimerRunning(kind, ref)) {
    const r = sessionTimerResolve(sessionTimer, Date.now());
    return `<div class="ck-timer" role="timer">
      <span class="st-dot ${r.paused ? 'paused' : ''}" aria-hidden="true"></span>
      <span class="ck-timer-time" data-st-time>${sessionTimerFormat(r.elapsedMs)}</span>
      <span class="ck-timer-label">${r.paused ? 'Pause' : 'Training läuft'}</span>
      ${sessionTimerPauseBtnHtml('ck-timer-stop ck-timer-pause')}
      <button type="button" class="ck-timer-stop" onclick="confirmStopSessionTimer(event)" aria-label="Training beenden" title="Training beenden"><span class="material-symbols-rounded filled" aria-hidden="true">stop</span></button>
    </div>`;
  }
  if (!showStart) return '';
  return `<button type="button" class="md-filled-btn ck-timer-start" onclick="${startJs}">
      <span class="material-symbols-rounded" style="font-size: 20px;" aria-hidden="true">play_arrow</span><span>Timer starten</span>
    </button>`;
}

function openSessionTimerTarget() {
  if (!sessionTimer) return;
  if (sessionTimer.kind === 'challenge') {
    switchMainTab('challenge');
    if (sessionTimer.day) selectChallengeDay(sessionTimer.day);
    if (typeof scrollToCurrentChallengeStep === 'function') scrollToCurrentChallengeStep();
  } else if (sessionTimer.kind === 'drill') {
    const id = startSheetDrillIdFromRef(sessionTimer.ref);
    if (id) openStartSheet('drill', id);
  } else if (sessionTimer.kind === 'warmup') {
    const key = startSheetWarmupKeyFromRef(sessionTimer.ref);
    if (key) openStartSheet('warmup', key);
  } else {
    openSpontanSheet();
  }
}

function startSessionTimerTick() {
  clearInterval(sessionTimerInterval);
  sessionTimerInterval = setInterval(updateSessionTimerTime, 1000);
}

function updateSessionTimerTime() {
  if (!sessionTimer) return;
  const r = sessionTimerResolve(sessionTimer, Date.now());
  if (r.expired) { stopSessionTimer({ reason: 'expired' }); return; }
  if (r.paused) return;
  const el = document.getElementById('sessionTimerTime');
  if (el) el.textContent = sessionTimerFormat(r.elapsedMs);
  document.querySelectorAll('[data-st-time]').forEach(x => { x.textContent = sessionTimerFormat(r.elapsedMs); });
  if (sessionTimer.kind === 'warmup') { if (typeof warmupSheetTick === 'function') warmupSheetTick(r.elapsedMs); return; }
  // v4.112.0: Coach meldet nach 45 Minuten eine kurze Pause
  if (typeof coachTrainingMinute === 'function') coachTrainingMinute(Math.floor(r.elapsedMs / 60000));
}

function placeSessionTimerBar() {
  const bar = document.getElementById('sessionTimerBar');
  const nav = document.querySelector('.md-nav-section');
  if (!bar) return;
  const navAtBottom = nav && getComputedStyle(nav).position === 'fixed';
  bar.style.bottom = navAtBottom ? `calc(${nav.offsetHeight}px + 0.5rem)` : 'calc(1rem + env(safe-area-inset-bottom, 0px))';
}

function renderSessionTimerBar() {
  let bar = document.getElementById('sessionTimerBar');
  document.body.classList.toggle('has-session-timer', !!sessionTimer);
  if (!sessionTimer) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'sessionTimerBar';
    bar.className = 'st-bar';
    bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
  }
  const r = sessionTimerResolve(sessionTimer, Date.now());
  const label = sessionTimer.label ? escRound(sessionTimer.label) : 'Training';
  bar.classList.toggle('paused', r.paused);
  bar.innerHTML = `
    <button type="button" class="st-open" onclick="openSessionTimerTarget()" aria-label="Training ${r.paused ? 'pausiert bei' : 'läuft seit'} ${sessionTimerFormat(r.elapsedMs)}: ${label} öffnen">
      <span class="st-dot" aria-hidden="true"></span>
      <span id="sessionTimerTime" class="st-time">${sessionTimerFormat(r.elapsedMs)}</span>
      <span class="st-label">${r.paused ? 'Pause · ' : ''}${label}</span>
    </button>
    ${sessionTimerPauseBtnHtml('st-stop st-pause')}
    <button type="button" class="st-stop" onclick="confirmStopSessionTimer(event)" aria-label="Training beenden" title="Training beenden">
      <span class="material-symbols-rounded filled" aria-hidden="true">stop</span>
    </button>`;
  placeSessionTimerBar();
}

function isSessionTimerRunning(kind, ref) {
  return !!sessionTimer && sessionTimer.kind === kind && sessionTimer.ref === ref;
}

// Start einer Challenge-Einheit (Knopf „Einheit starten“)
function startChallengeSessionTimer(dayNum) {
  const s = getChallengeSessions().find(x => x.day === dayNum);
  if (!s) return;
  const m = /(\d+)/.exec(s.duration || '');
  startSessionTimer({
    kind: 'challenge',
    ref: challengeActivityRef(dayNum),
    day: dayNum,
    label: `${challengeDisplayName()} · Tag ${dayNum}`,
    plannedMin: m ? Number(m[1]) : 45
  });
  renderChallenge40View();
}

// Beim App-Start: laufenden Timer wieder aufnehmen oder, wenn abgelaufen, abschließen
function initSessionTimer() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(SESSION_TIMER_KEY) || 'null'); } catch (e) { raw = null; }
  sessionTimer = sanitizeSessionTimer(raw);
  if (!sessionTimer) { persistSessionTimer(); return; }
  if (sessionTimerResolve(sessionTimer, Date.now()).expired) { stopSessionTimer({ reason: 'expired' }); return; }
  startSessionTimerTick();
  requestSessionWakeLock();
  renderSessionTimerBar();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !sessionTimer) return;
    updateSessionTimerTime();
    requestSessionWakeLock();
  });
  window.addEventListener('resize', placeSessionTimerBar);
}
