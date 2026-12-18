const APP_VERSION = 'v4.238.0';

const WARMUP_ROUTINE_KEYS = Object.keys(WARMUP_ROUTINES);
const WARMUP_PHASE_TOTAL = WARMUP_ROUTINE_KEYS.reduce((sum, k) => sum + WARMUP_ROUTINES[k].phases.length, 0);

// Phasen-Schlüssel: "<routine>-<phasen-id>" (seit v4.32.0; ältere Index-Schlüssel werden verworfen).
function parseWarmupPhaseKey(phaseKey) {
  const str = String(phaseKey || '');
  const sep = str.indexOf('-');
  if (sep < 0) return null;
  const routineKey = str.slice(0, sep);
  const routine = WARMUP_ROUTINES[routineKey];
  const phase = routine?.phases.find(p => p.id === str.slice(sep + 1));
  return phase ? { routineKey, routine, phase } : null;
}

/* ========================================================================
   APP STATE & LOCALSTORAGE PERSISTENCE
   ======================================================================== */
let currentMainTab = 'stats';
let currentClubId = 'driver';
let currentVariantIdx = 0;
let currentRightStageView = 'top';
let currentTrainingFilter = 'all';
let currentRulesFilter = 'all';
let currentScratchFilter = 'all';
let currentScratchPwMax = 115;
let compGhostIdx = -1;

let activeWarmupKey = 'round15';
let totalSeconds = 900;
let remainingSeconds = 900;
let isTimerRunning = false;
let timerInterval = null;

let mentalQuoteIdx = 0;
let isMentalAutoPlaying = false; // seit v4.29.0 kein automatischer Wechsel mehr
let mentalAutoInterval = null;

// Wiederholungs-Protokoll (v4.33.0): je Übung die Kalendertage, an denen trainiert wurde.
// Schlüssel 'drill:<id>' | 'warmup:<phaseKey>' | 'chk:<id>' → sortierte, eindeutige 'YYYY-MM-DD'.
let repLog = {};
// Abgeleitet aus repLog (refreshDerivedRepSets): mindestens einmal trainiert.
let completedDrills = new Set();
let completedPhases = new Set();
let masteredScratchPillars = new Set();

// 40-Day Golf Challenge State (every 3 days: Day 1, 4, 7, 10, ..., 40 => 14 sessions)
let challengeLevel = 'beginner';
let challengeStartDate = localDateKey();
let selectedChallengeDay = 1;
let completedChallengeDays = new Set();

// Personal Activity Log & Timeline State
let activityLog = [];
let currentStatsRange = 'all';
let dailyCheckins = {};
let selectedDailyMood = 'Fokussiert & locker';

// Video Swing Analysis Tool State
let swingCameraStream = null;
let swingMediaRecorder = null;
let swingRecordedChunks = [];
let isSwingRecording = false;
let swingObjectUrl = null;
let swingRecordedBlob = null;
let swingRecordedMime = 'video/webm';
let swingOverlayLines = { spine: true, plane: true, hip: true };
let swingKeyframes = { setup: null, top: null, impact: null, finish: null };

/* ========================================================================
   PERSISTED STATE, THEME & NAVIGATION
   ======================================================================== */
/* --- Speicher-Schema & robuste Helfer (v4.18.0) --- */
// Schema 2 (v4.33.0): einmalige Häkchen (gpg_drills/gpg_phases/gpg_checks) → Wiederholungs-Protokoll gpg_rep_log.
const STORAGE_SCHEMA_VERSION = 2;
/* --- Lokale Kalendertage (v4.20.0) ---
   toISOString() liefert UTC: in Wien wechselte der „Tag" dadurch erst um 1 bzw. 2 Uhr nachts. */
function localDateKey(input) {
  const d = input instanceof Date ? input : (input === undefined ? new Date() : new Date(input));
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Alte Backups (vor der Umbenennung) tragen die ID 'golf-pocket-guide' und bleiben importierbar.
const BACKUP_APP_IDS = ['golf-pocket-trainer', 'golf-pocket-guide'];
const CHALLENGE_LEVELS = ['beginner', 'intermediate', 'advanced'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
let storageWarningShown = false;
let toastTimer = null;

function readStoredJSON(key, fallback, isValid) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return !isValid || isValid(parsed) ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

function readStoredString(key, isValid) {
  try {
    const value = localStorage.getItem(key);
    if (value === null) return null;
    return !isValid || isValid(value) ? value : null;
  } catch (e) {
    return null;
  }
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isValidIsoDate(v) {
  return typeof v === 'string' && ISO_DATE_RE.test(v) && !isNaN(new Date(v).getTime());
}

function cleanIdList(v) {
  return Array.isArray(v)
    ? v.filter(x => typeof x === 'string' || (typeof x === 'number' && isFinite(x)))
    : [];
}

// Künftige Formatänderungen hier ergänzen, z. B. `if (fromVersion < 2) { ... }`.
// Schema 0 = Daten vor v4.18.0 (ohne gpg_schema): identisches Format, nichts zu migrieren.
function runStorageMigrations(fromVersion) {
  return fromVersion;
}

function readStoredSchemaVersion() {
  const raw = readStoredString('gpg_schema');
  const n = raw === null ? 0 : parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

// Prüft und übernimmt einen Datensatz (aus localStorage oder Backup-Datei) in den App-State.
function applyStateSnapshot(snap) {
  const data = isPlainObject(snap) ? snap : {};

  masteredScratchPillars = new Set(cleanIdList(data.scratch));
  completedChallengeDays = new Set(cleanIdList(data.challengeDays));

  challengeLevel = CHALLENGE_LEVELS.includes(data.challengeLevel) ? data.challengeLevel : 'beginner';
  if (isValidIsoDate(data.challengeStart)) challengeStartDate = data.challengeStart;
  customChallenge = sanitizeCustomChallenge(data.customChallenge);
  userHcp = sanitizeHcp(data.hcp);
  challengeHistory = sanitizeChallengeHistory(data.challengeHistory);
  // Ältere Daten ohne Status: Eine Challenge mit Fortschritt oder eine eigene Challenge gilt als aktiv
  challengeStatus = ['active', 'paused', 'none'].includes(data.challengeStatus)
    ? data.challengeStatus
    : (customChallenge || completedChallengeDays.size ? 'active' : 'none');
  if (challengeStatus === 'none') customChallenge = null;
  challengePausedOn = challengeStatus === 'paused' ? (isValidIsoDate(data.challengePausedOn) ? data.challengePausedOn : localDateKey()) : '';
  challengePauseUntil = challengeStatus === 'paused' && isValidIsoDate(data.challengePauseUntil) ? data.challengePauseUntil : '';
  challengePauseFor = challengePauseUntil && typeof data.challengePauseFor === 'string' && /^e[a-z0-9]{1,30}$/.test(data.challengePauseFor) ? data.challengePauseFor : '';
  challengeArchivedSessions = Number.isFinite(Number(data.challengeArchived)) ? Math.max(0, Math.round(Number(data.challengeArchived))) : 0;
  scoredRounds = sanitizeScoredRounds(data.rounds);
  savedCourses = sanitizeSavedCourses(data.courses);
  courseGreens = sanitizeCourseGreens(data.greens);
  courseMarks = sanitizeCourseMarks(data.marks);
  shotLog = sanitizeShotLog(data.shots);
  myBag = sanitizeBag(data.bag);
  bagIsDefault = data.bagDefault === true || (data.bagDefault !== false && !myBag.length);
  if (bagIsDefault && !myBag.length) myBag = defaultBagClubs();
  golfFriends = sanitizeFriends(data.friends);
  plannedEvents = sanitizePlannedEvents(data.plans);
  ownPlan = calSanitizeOwnPlan(data.ownPlan);
  coachLog = typeof coachLogSanitize === 'function' ? coachLogSanitize(data.coachLog) : [];
  userProfile = sanitizeProfile(data.profile);

  activityLog = Array.isArray(data.activityLog)
    ? data.activityLog
        .filter(item => isPlainObject(item) && typeof item.refId === 'string')
        .slice(0, 300)
    : [];

  const checkins = {};
  if (isPlainObject(data.dailyCheckins)) {
    Object.keys(data.dailyCheckins).forEach(key => {
      if (isPlainObject(data.dailyCheckins[key])) checkins[key] = data.dailyCheckins[key];
    });
  }
  dailyCheckins = checkins;
  // v4.116.0: gespeicherte Jahresreports des Coaches
  yearReports = typeof sanitizeYearReports === 'function' ? sanitizeYearReports(data.yearReports) : {};

  repLog = isPlainObject(data.repLog)
    ? sanitizeRepLog(data.repLog)
    : migrateLegacyChecksToRepLog(data);
  refreshDerivedRepSets();

  // Daten aus der Zeit der 40-Tage-Pläne einmalig auf die kürzeren Pläne umstellen
  if (Number(data.challengePlan) !== CHALLENGE_PLAN_VERSION) migrateChallengePlanToShort();
}

/* Plan-Version 2 (v4.44.0): Vorlagen 14 Tage, eigene Challenge 30 Tage, klassische Challenge 6 Einheiten.
   Erledigte Einheiten, die es im neuen Plan noch gibt, bleiben erhalten (klassisch: über CLASSIC_DAY_MAP).
   Alle anderen bleiben als XP erhalten und landen im Verlauf. */
const CHALLENGE_PLAN_VERSION = 2;

function migrateChallengePlanToShort() {
  if (challengeStatus === 'none' || !completedChallengeDays.size) return;
  const validDays = new Set(getChallengeSessions().map(x => x.day));
  const kept = new Set();
  const renames = new Map();
  let dropped = 0;
  completedChallengeDays.forEach(d => {
    const oldRef = customChallenge ? `chal-${customChallenge.id}-${d}` : `chal-${d}`;
    const newDay = customChallenge ? d : CLASSIC_DAY_MAP[d];
    if (newDay && validDays.has(newDay)) {
      kept.add(newDay);
      renames.set(oldRef, customChallenge ? oldRef : `chal-${newDay}`);
    } else {
      dropped++;
      renames.set(oldRef, `chal-archplan-${d}`);
    }
  });
  // Erst alle Ziel-Referenzen bestimmen, dann umbenennen (alte und neue Tagesnummern überschneiden sich)
  const targets = activityLog.map(a => renames.get(a.refId));
  activityLog.forEach((a, i) => { if (targets[i]) a.refId = targets[i]; });
  completedChallengeDays = kept;
  challengeArchivedSessions += dropped;
  if (customChallenge) {
    Object.keys(customChallenge.doneOn).forEach(k => { if (!kept.has(Number(k))) delete customChallenge.doneOn[k]; });
    Object.keys(customChallenge.tests).forEach(k => { if (!validDays.has(Number(k.split(':')[0]))) delete customChallenge.tests[k]; });
  }
}

function sanitizeRepLog(raw) {
  const out = {};
  Object.keys(raw).forEach(key => {
    if (!/^(drill|warmup|chk|round):./.test(key) || !Array.isArray(raw[key])) return;
    const days = [...new Set(raw[key].filter(isValidIsoDate))].sort();
    if (days.length) out[key] = days;
  });
  return out;
}

// Altformat (Schema ≤ 1): ein Häkchen = eine Wiederholung am Tag des Verlaufseintrags.
// Die Verlaufseinträge erhalten dabei die neue, tagesgenaue Referenz (z. B. 'drill-<id>@2026-11-20').
function migrateLegacyChecksToRepLog(data) {
  const out = {};
  const migrate = (ids, type, refPrefix) => {
    cleanIdList(ids).forEach(id => {
      const ref = `${refPrefix}-${id}`;
      const entry = activityLog.find(a => a.refId === ref);
      const day = (entry && localDateKey(entry.timestamp)) || localDateKey();
      if (entry) entry.refId = `${ref}@${day}`;
      const key = `${type}:${id}`;
      out[key] = [...new Set([...(out[key] || []), day])].sort();
    });
  };
  migrate(data.drills, 'drill', 'drill');
  migrate(cleanIdList(data.phases).filter(k => parseWarmupPhaseKey(k)), 'warmup', 'warmup');
  migrate(data.checks, 'chk', 'chk');
  return out;
}

function buildStateSnapshot() {
  return {
    repLog,
    scratch: [...masteredScratchPillars],
    challengeDays: [...completedChallengeDays],
    challengeLevel,
    challengeStart: challengeStartDate,
    customChallenge,
    challengeArchived: challengeArchivedSessions,
    hcp: userHcp,
    challengeHistory,
    challengeStatus,
    challengePausedOn,
    challengePauseUntil,
    challengePauseFor,
    challengePlan: CHALLENGE_PLAN_VERSION,
    rounds: scoredRounds,
    courses: savedCourses,
    greens: courseGreens,
    marks: courseMarks,
    shots: shotLog,
    bag: myBag,
    bagDefault: bagIsDefault,
    friends: golfFriends,
    plans: plannedEvents,
    ownPlan,
    coachLog,
    profile: userProfile,
    activityLog: activityLog.slice(0, 300),
    dailyCheckins,
    yearReports
  };
}

function loadPersistedState() {
  const storedSchema = readStoredSchemaVersion();
  runStorageMigrations(storedSchema);

  const savedTheme = readStoredString('gpg_theme', v => v === 'dark' || v === 'light');
  if (savedTheme) applyTheme(savedTheme, false);
  // Farb-Theme (gpg_accent; frühere Hauptfarben werden beim Lesen auf ein Theme umgestellt)
  const savedColorTheme = readStoredString('gpg_accent');
  if (typeof applyColorTheme === 'function') {
    applyColorTheme(savedColorTheme, false);
    if (savedColorTheme !== null && typeof currentThemeKey === 'function' && savedColorTheme !== currentThemeKey()) {
      try { localStorage.setItem('gpg_accent', currentThemeKey()); } catch (e) {}
    }
  }

  // Jeder Key wird einzeln gelesen: ein beschädigter Eintrag blockiert die anderen nicht mehr.
  applyStateSnapshot({
    repLog: readStoredJSON('gpg_rep_log', null, isPlainObject),
    // Altdaten nur für die einmalige Migration (Schema ≤ 1)
    checks: readStoredJSON('gpg_checks', [], Array.isArray),
    drills: readStoredJSON('gpg_drills', [], Array.isArray),
    phases: readStoredJSON('gpg_phases', [], Array.isArray),
    scratch: readStoredJSON('gpg_scratch', [], Array.isArray),
    challengeDays: readStoredJSON('gpg_chal_days', [], Array.isArray),
    challengeLevel: readStoredString('gpg_chal_lvl'),
    challengeStart: readStoredString('gpg_chal_start'),
    customChallenge: readStoredJSON('gpg_custom_challenge', null, isPlainObject),
    challengeArchived: readStoredString('gpg_chal_archived'),
    hcp: readStoredString('gpg_hcp'),
    challengeHistory: readStoredJSON('gpg_chal_history', [], Array.isArray),
    challengeStatus: readStoredString('gpg_chal_status'),
    challengePausedOn: readStoredString('gpg_chal_paused'),
    challengePauseUntil: readStoredString('gpg_chal_pause_until'),
    challengePauseFor: readStoredString('gpg_chal_pause_for'),
    challengePlan: readStoredString('gpg_chal_plan'),
    rounds: readStoredJSON('gpg_rounds', [], Array.isArray),
    courses: readStoredJSON('gpg_courses', [], Array.isArray),
    greens: readStoredJSON('gpg_greens', {}, isPlainObject),
    marks: readStoredJSON('gpg_marks', {}, isPlainObject),
    shots: readStoredJSON('gpg_shots', [], Array.isArray),
    bag: readStoredJSON('gpg_bag', [], Array.isArray),
    bagDefault: (v => (v === null ? undefined : v === '1'))(readStoredString('gpg_bag_default', x => x === '1' || x === '0')),
    friends: readStoredJSON('gpg_friends', [], Array.isArray),
    plans: readStoredJSON('gpg_plans', [], Array.isArray),
    ownPlan: readStoredJSON('gpg_own_plan', null, isPlainObject),
    coachLog: readStoredJSON('gpg_coach_log', [], Array.isArray),
    profile: readStoredJSON('gpg_profile', null, isPlainObject),
    activityLog: readStoredJSON('gpg_activity_log', [], Array.isArray),
    dailyCheckins: readStoredJSON('gpg_daily_checkins', {}, isPlainObject),
    yearReports: readStoredJSON('gpg_year_reports', {}, isPlainObject)
  });

  try { syncLegacyItemsIntoActivityLog(); } catch (e) {}
  // Migration auf Schema 2 sofort festschreiben, damit sie nur einmal läuft.
  if (storedSchema < 2 && readStoredString('gpg_rep_log') === null) savePersistedState();
  // Umstellung auf die kürzeren Challenge-Pläne nur einmal ausführen
  if (readStoredString('gpg_chal_plan') !== String(CHALLENGE_PLAN_VERSION)) savePersistedState();
}

// Gibt true zurück, wenn alles gespeichert werden konnte.
function savePersistedState() {
  const snap = buildStateSnapshot();
  try {
    localStorage.setItem('gpg_rep_log', JSON.stringify(snap.repLog));
    ['gpg_checks', 'gpg_drills', 'gpg_phases'].forEach(k => localStorage.removeItem(k));
    localStorage.setItem('gpg_scratch', JSON.stringify(snap.scratch));
    localStorage.setItem('gpg_chal_days', JSON.stringify(snap.challengeDays));
    localStorage.setItem('gpg_chal_lvl', snap.challengeLevel);
    localStorage.setItem('gpg_chal_start', snap.challengeStart);
    if (snap.customChallenge) localStorage.setItem('gpg_custom_challenge', JSON.stringify(snap.customChallenge));
    else localStorage.removeItem('gpg_custom_challenge');
    localStorage.setItem('gpg_chal_archived', String(snap.challengeArchived));
    localStorage.setItem('gpg_chal_history', JSON.stringify(snap.challengeHistory));
    localStorage.setItem('gpg_chal_status', snap.challengeStatus);
    localStorage.setItem('gpg_chal_plan', String(snap.challengePlan));
    if (snap.challengePausedOn) localStorage.setItem('gpg_chal_paused', snap.challengePausedOn);
    else localStorage.removeItem('gpg_chal_paused');
    if (snap.challengePauseUntil) localStorage.setItem('gpg_chal_pause_until', snap.challengePauseUntil);
    else localStorage.removeItem('gpg_chal_pause_until');
    if (snap.challengePauseFor) localStorage.setItem('gpg_chal_pause_for', snap.challengePauseFor);
    else localStorage.removeItem('gpg_chal_pause_for');
    if (snap.hcp === null) localStorage.removeItem('gpg_hcp');
    else localStorage.setItem('gpg_hcp', String(snap.hcp));
    localStorage.setItem('gpg_rounds', JSON.stringify(snap.rounds));
    localStorage.setItem('gpg_courses', JSON.stringify(snap.courses));
    localStorage.setItem('gpg_greens', JSON.stringify(snap.greens));
    localStorage.setItem('gpg_marks', JSON.stringify(snap.marks));
    localStorage.setItem('gpg_shots', JSON.stringify(snap.shots));
    localStorage.setItem('gpg_bag', JSON.stringify(snap.bag));
    localStorage.setItem('gpg_bag_default', snap.bagDefault ? '1' : '0');
    localStorage.setItem('gpg_friends', JSON.stringify(snap.friends));
    localStorage.setItem('gpg_plans', JSON.stringify(snap.plans));
    if (snap.ownPlan) localStorage.setItem('gpg_own_plan', JSON.stringify(snap.ownPlan));
    else localStorage.removeItem('gpg_own_plan');
    localStorage.setItem('gpg_coach_log', JSON.stringify(snap.coachLog));
    localStorage.setItem('gpg_profile', JSON.stringify(snap.profile));
    localStorage.setItem('gpg_activity_log', JSON.stringify(snap.activityLog));
    localStorage.setItem('gpg_daily_checkins', JSON.stringify(snap.dailyCheckins));
    localStorage.setItem('gpg_year_reports', JSON.stringify(snap.yearReports));
    // Ein Schema aus einer neueren App-Version wird nie herabgestuft.
    if (readStoredSchemaVersion() <= STORAGE_SCHEMA_VERSION) {
      localStorage.setItem('gpg_schema', String(STORAGE_SCHEMA_VERSION));
    }
    // Konto angemeldet: Stand kurz danach auf die anderen Geräte bringen (v4.176.0)
    if (typeof accountNoteChange === 'function') accountNoteChange();
    return true;
  } catch (e) {
    if (!storageWarningShown) {
      storageWarningShown = true;
      showToast('Speichern nicht möglich (Speicher voll oder gesperrt). Bitte Backup exportieren.', 6000);
    }
    return false;
  }
}

/* --- Offline / PWA (v4.20.0) --- */
const THUMB_FALLBACK = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="135" viewBox="0 0 240 135">' +
  '<rect width="240" height="135" fill="#146C38"/>' +
  '<circle cx="104" cy="67" r="22" fill="#fff"/>' +
  '<path d="M146 36v62" stroke="#fff" stroke-width="3"/>' +
  '<path d="M147 36l30 11-30 11z" fill="#A1F5B7"/></svg>'
);

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const incoming = reg.installing;
      if (!incoming) return;
      incoming.addEventListener('statechange', () => {
        if (incoming.state === 'installed' && navigator.serviceWorker.controller) {
          showToast('Update geladen – beim nächsten Start der App aktiv.', 6000);
        }
      });
    });
  }).catch(() => {});
}

window.addEventListener('offline', () => {
  showToast('Offline – gespeicherte Inhalte bleiben nutzbar. YouTube-Videos benötigen Internet.', 5000);
});
window.addEventListener('online', () => {
  showToast('Wieder online.', 2000);
});

/* --- Toast-Hinweis --- */
function showToast(message, duration = 3500) {
  const el = document.getElementById('appToast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

/* --- Backup: Export & Import --- */
function exportBackup() {
  closeToolsDropdown();
  try {
    const payload = {
      app: 'golf-pocket-trainer',
      schema: STORAGE_SCHEMA_VERSION,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
      accent: typeof currentThemeKey === 'function' ? currentThemeKey() : 'fairway',
      data: buildStateSnapshot()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `golf-pocket-trainer-backup-${payload.exportedAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    if (typeof backupMarkDone === 'function') backupMarkDone();
    showToast('Backup exportiert. Bewahre die Datei sicher auf.');
  } catch (e) {
    showToast('Export fehlgeschlagen.');
  }
}

function triggerImportBackup() {
  closeToolsDropdown();
  const input = document.getElementById('backupFileInput');
  if (!input) return;
  input.value = '';
  input.click();
}

function validateBackupPayload(payload) {
  if (!isPlainObject(payload) || !BACKUP_APP_IDS.includes(payload.app)) {
    return 'Das ist keine Golf-Pocket-Trainer-Backup-Datei.';
  }
  if (typeof payload.schema !== 'number' || payload.schema < 1) {
    return 'Backup-Datei beschädigt (Schema fehlt).';
  }
  if (payload.schema > STORAGE_SCHEMA_VERSION) {
    return 'Dieses Backup stammt aus einer neueren App-Version. Bitte App aktualisieren.';
  }
  if (!isPlainObject(payload.data)) {
    return 'Backup-Datei beschädigt (Daten fehlen).';
  }
  return null;
}

function handleBackupFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast('Datei ist zu groß für ein Backup.');
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => showToast('Datei konnte nicht gelesen werden.');
  reader.onload = () => {
    let payload;
    try {
      payload = JSON.parse(String(reader.result));
    } catch (e) {
      showToast('Keine gültige Backup-Datei (JSON nicht lesbar).');
      return;
    }
    const problem = validateBackupPayload(payload);
    if (problem) {
      showToast(problem, 5000);
      return;
    }
    const when = typeof payload.exportedAt === 'string' ? payload.exportedAt.slice(0, 10) : 'unbekanntem Datum';
    const ok = window.confirm(
      `Backup vom ${when} wiederherstellen?\n\nDeine aktuellen Daten auf diesem Gerät werden dabei ersetzt.${typeof accountSyncNote === 'function' ? accountSyncNote() : ''}`
    );
    if (!ok) return;

    applyStateSnapshot(payload.data);
    if (payload.theme === 'dark' || payload.theme === 'light') applyTheme(payload.theme, true);
    if (typeof payload.accent === 'string' && typeof applyColorTheme === 'function') applyColorTheme(payload.accent, true);
    if (!savePersistedState()) {
      showToast('Wiederherstellen fehlgeschlagen: Speicher nicht verfügbar.', 6000);
      return;
    }
    if (typeof backupMarkDone === 'function') backupMarkDone();
    showToast('Backup wiederhergestellt. App lädt neu …');
    setTimeout(() => location.reload(), 900);
  };
  reader.readAsText(file);
}

function recordActivityEvent(refId, category, title, detail, minutes = 10) {
  const nowIso = new Date().toISOString();
  activityLog = activityLog.filter(item => item.refId !== refId);
  activityLog.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    refId,
    category,
    title,
    detail,
    minutes,
    timestamp: nowIso
  });
  savePersistedState();
  updateStatsMenuBadge();
}

function removeActivityEvent(refId) {
  activityLog = activityLog.filter(item => item.refId !== refId);
  savePersistedState();
  updateStatsMenuBadge();
}

// Entfernt alle Tages-Einträge einer Übung (alte Referenz 'x' und neue 'x@YYYY-MM-DD').
function removeActivityEventsFor(refBase) {
  activityLog = activityLog.filter(item => item.refId !== refBase && !item.refId.startsWith(`${refBase}@`));
  savePersistedState();
  updateStatsMenuBadge();
}

/* --- Wiederholungs-Protokoll (v4.33.0) --- */
function repDates(type, id) {
  return repLog[`${type}:${id}`] || [];
}

function hasRepOn(type, id, day = localDateKey()) {
  return repDates(type, id).includes(day);
}

function addRep(type, id, day = localDateKey()) {
  const key = `${type}:${id}`;
  const list = repDates(type, id);
  if (list.includes(day)) return false;
  repLog[key] = [...list, day].sort();
  refreshDerivedRepSets();
  return true;
}

function removeRep(type, id, day = localDateKey()) {
  const key = `${type}:${id}`;
  const list = repDates(type, id).filter(d => d !== day);
  if (list.length) repLog[key] = list; else delete repLog[key];
  refreshDerivedRepSets();
}

function clearReps(type, id) {
  delete repLog[`${type}:${id}`];
  refreshDerivedRepSets();
}

function refreshDerivedRepSets() {
  completedDrills = new Set();
  completedPhases = new Set();
  Object.keys(repLog).forEach(key => {
    if (!repLog[key].length) return;
    if (key.startsWith('drill:')) completedDrills.add(key.slice(6));
    else if (key.startsWith('warmup:') && parseWarmupPhaseKey(key.slice(7))) completedPhases.add(key.slice(7));
  });
}

// Range-Checkliste (bis v4.149.0) galt pro Trainingstag; nur noch für alte Einträge
function checklistIdsOn(day = localDateKey()) {
  return new Set(CHECKLIST_ITEMS.filter(item => hasRepOn('chk', item.id, day)).map(item => item.id));
}

function daysBetweenKeys(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function relativeDayLabel(day) {
  const diff = daysBetweenKeys(day, localDateKey());
  if (diff <= 0) return 'heute';
  if (diff === 1) return 'gestern';
  return `vor ${diff} Tagen`;
}

// Führt eine Aktion aus und meldet die gewonnenen XP (inkl. Stufen-, Wochen- und Level-Boni).
function withXpFeedback(action, describe) {
  const before = computeGamificationState();
  action();
  const after = computeGamificationState();
  const gain = after.totalXp - before.totalXp;
  const parts = [];
  if (gain > 0) parts.push(`+${gain} XP`);
  const text = describe ? describe(before, after) : '';
  if (text) parts.push(text);
  if (after.breakdown.weeklyGoalsReached > before.breakdown.weeklyGoalsReached) parts.push('Wochenziel erreicht! 🎯');
  if (after.currentLvl.level > before.currentLvl.level) parts.push(`Level ${after.currentLvl.level}: ${after.currentLvl.name}! 🏆`);
  if (parts.length) showToast(parts.join(' · '), 4200);
  return gain;
}

function syncLegacyItemsIntoActivityLog() {
  const existingRefs = new Set(activityLog.map(a => a.refId));
  const fallbackTs = new Date().toISOString();

  completedChallengeDays.forEach(dayNum => {
    const ref = challengeActivityRef(dayNum);
    if (!existingRefs.has(ref)) {
      const s = getChallengeSessions().find(x => x.day === dayNum);
      activityLog.push({
        id: `sync-${ref}`,
        refId: ref,
        category: 'challenge',
        title: `${challengeDisplayName()} · Tag ${dayNum}`,
        detail: s ? s.focus : 'Trainingseinheit abgeschlossen',
        minutes: 35,
        timestamp: fallbackTs
      });
    }
  });

  masteredScratchPillars.forEach(pillarId => {
    const ref = `scratch-${pillarId}`;
    if (!existingRefs.has(ref)) {
      const p = SCRATCH_PILLARS.find(x => x.id === pillarId);
      activityLog.push({
        id: `sync-${ref}`,
        refId: ref,
        category: 'scratch',
        title: p ? `Kann ich: ${p.title}` : 'Strategie-Prinzip: kann ich',
        detail: p ? `Spielstrategie · ${p.categoryLabel}` : 'Spielstrategie',
        minutes: 20,
        timestamp: fallbackTs
      });
    }
  });

  // Wiederholungen ohne Verlaufseintrag (z. B. aus einem Backup) nachtragen – solange der Verlauf Platz hat.
  Object.keys(repLog).forEach(key => {
    const sep = key.indexOf(':');
    const type = key.slice(0, sep);
    const id = key.slice(sep + 1);
    repLog[key].forEach(day => {
      const ref = `${type}-${id}@${day}`;
      if (existingRefs.has(ref) || activityLog.length >= 300) return;
      let category = type, title = 'Training', detail = '', minutes = 5;
      if (type === 'drill') {
        const d = TRAINING_DRILLS.find(x => x.id === id);
        category = 'drill';
        title = d ? d.title : 'Trainings-Drill';
        detail = d ? `${d.disciplineLabel} · ${d.durationBalls}` : 'Drill trainiert';
        minutes = 12;
      } else if (type === 'warmup') {
        const p = parseWarmupPhaseKey(id);
        title = p?.phase.title || 'Warm-up Phase absolviert';
        detail = p?.routine.activityLabel || 'Warm-up';
      } else {
        const c = CHECKLIST_ITEMS.find(x => x.id === id);
        category = 'checklist';
        title = c ? `Checkliste: ${c.cat}` : 'Range-Checkliste';
        detail = c ? c.text : 'Punkt abgehakt';
      }
      activityLog.push({ id: `sync-${ref}`, refId: ref, category, title, detail, minutes, timestamp: new Date(`${day}T12:00:00`).toISOString() });
      existingRefs.add(ref);
    });
  });
}

function updateStatsMenuBadge() {
  const badge = document.getElementById('dropdownStatsBadge');
  if (badge) {
    const { currentLvl, totalXp } = computeGamificationState();
    badge.textContent = `Lvl ${currentLvl.level} · ${totalXp} XP`;
  }
}

function applyTheme(theme, persist = true) {
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeSymbolIcon');
  const label = document.getElementById('themeMenuLabel');
  const badge = document.getElementById('themeStateBadge');
  if (icon) icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
  if (label) label.textContent = theme === 'dark' ? 'Light Mode aktivieren' : 'Dark Mode aktivieren';
  if (badge) badge.textContent = theme === 'dark' ? 'Dunkel' : 'Hell';
  if (persist) {
    try { localStorage.setItem('gpg_theme', theme); } catch (e) {}
    if (typeof accountNoteChange === 'function') accountNoteChange();
  }
  if (typeof syncThemeColorMeta === 'function') syncThemeColorMeta();
  if (typeof renderClubView === 'function') renderClubView();
  if (currentMainTab === 'video') drawSwingOverlayCanvas();
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark', true);
}

function toggleToolsDropdown(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('toolsDropdown');
  const btn = document.getElementById('toolsMenuBtn');
  if (!menu) return;
  const isHidden = menu.classList.toggle('hidden');
  if (btn) btn.setAttribute('aria-expanded', String(!isHidden));
  if (!isHidden) updateMenuBadges();
}

function closeToolsDropdown() {
  const menu = document.getElementById('toolsDropdown');
  const btn = document.getElementById('toolsMenuBtn');
  if (menu) menu.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

document.addEventListener('click', (e) => {
  const menu = document.getElementById('toolsDropdown');
  const btn = document.getElementById('toolsMenuBtn');
  if (menu && !menu.classList.contains('hidden') && !menu.contains(e.target) && btn && !btn.contains(e.target)) {
    closeToolsDropdown();
  }
});

function openVideoSwingTool() {
  closeToolsDropdown();
  switchMainTab('video');
}

function openChallenge40Tool() {
  closeToolsDropdown();
  switchMainTab('challenge');
}

function openStatsTool() {
  closeToolsDropdown();
  switchMainTab('stats');
}

// Bereiche der Tab-Leiste und ihre Teile (Unter-Navigation)
// v4.73.0: Plans · Drills · Activity · Performance · Play – seit v4.161.0 auf Deutsch: Plan · Training · Verlauf · Statistik · Spielen
const NAV_GROUPS = {
  // v4.152.0: Challenges sind eine Unterseite (Einstieg im Kalender, auf Heute und beim Coach)
  plans: [['stats', 'Heute'], ['calendar', 'Kalender']],
  // v4.153.0: Schlagtechnik ist Nachschlagewissen und steht im Menü unter „Wissen“
  drills: [['drills', 'Drills'], ['video', 'Video']],
  activity: [['activity', 'Aktivitäten'], ['roundlog', 'Runden']],
  // v4.158.0: Performance ist eine Seite ohne Reiter, Details öffnen als Unterseite (roundstats)
  performance: [['performance', 'Statistik']],
  // v4.151.0: Warm-up ist eine Unterseite der Runde, Plätze stehen im Menü
  // v4.159.0: Saison-Cup (vorher „Rangliste“ unter Performance bzw. Activity) – gespielt wird auf dem Platz
  // v4.175.0: „Cups“ statt „Saison-Cup“ – es gibt mehrere Cups, die eigene Tabelle heißt Jahreswertung
  play: [['rounds', 'Runde'], ['standings', 'Cups']]
};
// Diese drei Teile teilen sich die Runden-Seite (tabRounds), zeigen aber je etwas anderes
const ROUND_TABS = ['rounds', 'roundlog', 'roundstats', 'standings'];
// Seiten, die über das Menü ⋮ (Profil, Plätze, Wissen, Einstellungen) erreichbar sind (mit Zurück-Knopf)
const MENU_PAGES = {
  technique: 'Schlagtechnik',
  profile: 'Mein Profil',
  rules: 'Golfregeln',
  scratch: 'Spielstrategie',
  comparator: 'Schläger-Vergleich',
  bag: 'Mein Bag',
  friends: 'Golffreunde',
  courses: 'Plätze',
  // v4.91.0: Level gehört zum Profil (vorher Performance → Level)
  progress: 'Level & Erfolge',
  data: 'Daten & Backup',
  // v4.200.0: Menü mit vier Einträgen – Wissen und Einstellungen sind Übersichtsseiten
  knowledge: 'Wissen',
  settings: 'Einstellungen',
  // v4.204.0: Einstellungen → Hilfe → Feedback senden
  feedback: 'Feedback senden',
  // v4.213.0: Einstellungen → Hilfe → Was die App kann
  features: 'Was die App kann'
};
// Menü-Seite, von der aus eine andere Menü-Seite geöffnet wurde (z. B. Profil → Level): Zurück führt dorthin
const menuParent = {};
// Letzter Bereich aus der Tab-Leiste, zu dem „Zurück“ führt
let lastNavSection = 'stats';
const SECTION_GROUP = {};
Object.entries(NAV_GROUPS).forEach(([g, items]) => items.forEach(([key]) => { SECTION_GROUP[key] = g; }));
// Unterseiten ohne eigenen Reiter (v4.151.0): gehören zum Bereich der Elternseite. „Zurück“ führt dorthin,
// woher man kam (v4.152.0), sonst zur Elternseite.
const CHILD_PAGES = {
  warmup: { parent: 'rounds', title: 'Warm-up' },
  challenge: { parent: 'calendar', title: 'Challenge' },
  // v4.158.0: Handicap, Score oder ein Bereich der Performance; der Titel hängt davon ab
  roundstats: { parent: 'performance', title: () => perfDetailTitle() }
};
Object.entries(CHILD_PAGES).forEach(([key, c]) => { SECTION_GROUP[key] = SECTION_GROUP[c.parent]; });
// Merkt sich pro Bereich den zuletzt offenen Teil
const lastSectionInGroup = {};

function openNavGroup(group) {
  const items = NAV_GROUPS[group];
  if (!items) return;
  // Läuft eine Runde, führt Play immer zur Scorekarte (v4.159.0)
  if (group === 'play' && typeof activeScoredRound === 'function' && activeScoredRound()) { switchMainTab('rounds'); return; }
  switchMainTab(lastSectionInGroup[group] || items[0][0]);
}

function renderSubNav(tabKey) {
  const el = document.getElementById('subNav');
  if (!el) return;
  const group = SECTION_GROUP[tabKey];
  const items = NAV_GROUPS[group] || [];
  const child = CHILD_PAGES[tabKey];
  if (child) {
    const backTo = SECTION_GROUP[lastNavSection] && !CHILD_PAGES[lastNavSection] ? lastNavSection : child.parent;
    const backLabel = (NAV_GROUPS[SECTION_GROUP[backTo]] || []).find(([k]) => k === backTo)?.[1] || 'Zurück';
    el.classList.remove('hidden');
    el.classList.add('md-subnav-back');
    el.removeAttribute('role');
    el.innerHTML = `
    <button type="button" class="md-subnav-backbtn" onclick="switchMainTab('${backTo}')">
      <span class="material-symbols-rounded" aria-hidden="true">arrow_back</span>
      <span>Zurück zu ${backLabel}</span>
    </button>
    <span class="md-subnav-title">${typeof child.title === 'function' ? child.title() : child.title}</span>`;
    return;
  }
  if (!group && MENU_PAGES[tabKey]) {
    const parent = menuParent[tabKey];
    const backTo = parent || lastNavSection;
    const backGroup = SECTION_GROUP[lastNavSection];
    const backLabel = parent ? MENU_PAGES[parent] : (NAV_GROUPS[backGroup] || []).find(([k]) => k === lastNavSection)?.[1] || 'Heute';
    el.classList.remove('hidden');
    el.classList.add('md-subnav-back');
    el.removeAttribute('role');
    el.innerHTML = `
    <button type="button" class="md-subnav-backbtn" onclick="switchMainTab('${backTo}')">
      <span class="material-symbols-rounded" aria-hidden="true">arrow_back</span>
      <span>Zurück zu ${backLabel}</span>
    </button>
    <span class="md-subnav-title">${MENU_PAGES[tabKey]}</span>`;
    return;
  }
  el.classList.remove('md-subnav-back');
  el.setAttribute('role', 'tablist');
  if (items.length < 2) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = items.map(([key, label]) => `
    <button type="button" role="tab" class="md-subnav-btn ${key === tabKey ? 'selected' : ''}" aria-selected="${key === tabKey}" onclick="switchMainTab('${key}')">${label}</button>`).join('');
}

function openMenuPage(tabKey) {
  closeToolsDropdown();
  switchMainTab(tabKey);
}

function updateMenuBadges() {
  updateStatsMenuBadge();
  const rb = document.getElementById('dropdownRoundsBadge');
  if (rb) { const a = activeScoredRound(); rb.textContent = a ? `Loch ${a.cur + 1}` : String(finishedRounds().length); }
  const cb = document.getElementById('dropdownCoursesBadge');
  if (cb) cb.textContent = String(COURSE_PRESETS.length + savedCourses.filter(c => !presetFor(c.name)).length);
  const fb = document.getElementById('dropdownFriendsBadge');
  if (fb) {
    // Offene Freundschaftsanfragen und Cup-Einladungen (v4.177.0) zeigen sich am Menüpunkt
    const n = typeof foIncomingCount === 'function' ? foIncomingCount() : 0;
    fb.textContent = n ? `${golfFriends.length} · ${n} neu` : String(golfFriends.length);
  }
  const bb = document.getElementById('dropdownBagBadge');
  if (bb) bb.textContent = `${myBag.length}/${BAG_MAX_CLUBS}`;
  // v4.200.0: Golffreunde stehen im Profil – neue Anfragen zeigen sich am Menüpunkt Profil
  const pb = document.getElementById('dropdownProfileBadge');
  if (pb) {
    const n = typeof foIncomingCount === 'function' ? foIncomingCount() : 0;
    pb.textContent = n ? `${n} neu` : '';
    pb.classList.toggle('hidden', !n);
  }
}

// v4.141.0: nächste Einheit im Start-Fenster (wie beim spontanen Training); ohne aktive Challenge zur Übersicht
function openTodayChallenge() {
  const sessions = challengeStatus !== 'none' && !isChallengePaused() ? getChallengeSessions() : [];
  const running = typeof sessionTimer !== 'undefined' && sessionTimer && sessionTimer.kind === 'challenge'
    ? sessions.find(s => challengeActivityRef(s.day) === sessionTimer.ref) : null;
  const next = running || sessions.find(s => !completedChallengeDays.has(s.day));
  if (next && typeof openStartSheet === 'function') { openStartSheet('challenge', next.day); return; }
  switchMainTab('challenge');
  jumpToNextChallengeSession();
}

function switchMainTab(tabKey) {
  // v4.238.0: Aufwärmen ist keine eigene Seite mehr, sondern ein Training im Start-Fenster
  if (tabKey === 'warmup' && typeof openWarmupSheet === 'function') { openWarmupSheet(activeWarmupKey); return; }
  if (currentMainTab === 'video' && tabKey !== 'video') {
    stopSwingCamera(false);
  }
  if (tabKey !== 'technique' && typeof proVideoPause === 'function') proVideoPause();
  const tabChanged = currentMainTab !== tabKey;
  if (tabChanged && MENU_PAGES[tabKey]) {
    if (MENU_PAGES[currentMainTab]) menuParent[tabKey] = currentMainTab;
    else delete menuParent[tabKey];
  }
  // Runden: beim Wechsel in einen Runden-Teil laufende Runde bzw. Übersicht zeigen
  if (tabChanged && ROUND_TABS.includes(tabKey)) roundsUi = { ...roundsUi, mode: 'auto', id: null, form: null };
  currentMainTab = tabKey;
  if (!ROUND_TABS.includes(tabKey)) document.body.classList.remove('on-course');
  const group = SECTION_GROUP[tabKey];
  if (group && !CHILD_PAGES[tabKey]) { lastSectionInGroup[group] = tabKey; lastNavSection = tabKey; }
  document.querySelectorAll('.md-nav-destination').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.group === group);
    btn.setAttribute('aria-selected', btn.dataset.group === group ? 'true' : 'false');
  });
  renderSubNav(tabKey);
  if (tabChanged) window.scrollTo(0, 0);

  const sections = {
    technique: 'tabTechnique',
    warmup: 'tabWarmup',
    drills: 'tabDrills',
    comparator: 'tabComparator',
    rules: 'tabRules',
    scratch: 'tabScratch',
    video: 'tabVideo',
    challenge: 'tabChallenge',
    calendar: 'tabCalendar',
    stats: 'tabStats',
    progress: 'tabProgress',
    performance: 'tabPerformance',
    activity: 'tabActivity',
    rounds: 'tabRounds',
    roundlog: 'tabRounds',
    roundstats: 'tabRounds',
    standings: 'tabRounds',
    bag: 'tabBag',
    friends: 'tabFriends',
    profile: 'tabProfile',
    courses: 'tabCourses',
    data: 'tabData',
    knowledge: 'tabKnowledge',
    settings: 'tabSettings',
    feedback: 'tabFeedback',
    features: 'tabFeatures'
  };

  const shownId = sections[tabKey];
  new Set(Object.values(sections)).forEach(elId => {
    const el = document.getElementById(elId);
    if (el) el.classList.toggle('hidden', elId !== shownId);
  });

  if (tabKey === 'technique') renderClubView();
  if (tabKey === 'warmup') renderWarmupView();
  if (tabKey === 'drills') renderDrillsView();
  if (tabKey === 'comparator') setComparator(parseInt(document.getElementById('compSlider')?.value || '2', 10));
  if (tabKey === 'rules') renderRulesView();
  if (tabKey === 'scratch') renderScratchView();
  if (tabKey === 'video') renderVideoSwingTool();
  if (tabKey === 'challenge') {
    // v4.140.0: beim Öffnen immer die Einheit zeigen, um die es geht (laufende oder nächste offene)
    if (tabChanged && typeof challengeAutoSelectNext === 'function') challengeAutoSelectNext();
    renderChallenge40View();
  }
  if (tabKey === 'calendar') renderCalendarView();
  if (['stats', 'progress', 'performance', 'activity'].includes(tabKey)) renderStatsView();
  if (tabKey === 'performance') renderPerformanceOverview();
  if (ROUND_TABS.includes(tabKey)) renderRoundsView();
  if (tabKey === 'courses') renderCoursesView();
  if (tabKey === 'bag') renderBagView();
  if (tabKey === 'friends') renderFriendsView();
  if (tabKey === 'profile') renderProfileView();
  if (tabKey === 'data') renderDataManageView();
  if (tabKey === 'feedback') renderFeedbackView();
  if (tabKey === 'features') renderFeaturesView();
}

/* ========================================================================
   VIDEO MODAL & CHANGELOG DIALOG
   ======================================================================== */
function openVideoModal(videoId, title, discLabel, channel) {
  const modal = document.getElementById('videoPlayerModal');
  const iframe = document.getElementById('youtubeEmbedIframe');
  const extLink = document.getElementById('videoModalExternalLink');
  document.getElementById('videoModalTitle').textContent = title;
  document.getElementById('videoModalDiscBadge').textContent = discLabel;
  document.getElementById('videoModalChannel').textContent = channel;
  if (iframe) iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
  if (extLink) extLink.href = `https://www.youtube.com/watch?v=${videoId}`;
  if (modal) modal.classList.add('open');
}

function closeVideoModal() {
  const modal = document.getElementById('videoPlayerModal');
  const iframe = document.getElementById('youtubeEmbedIframe');
  if (iframe) iframe.src = '';
  if (modal) modal.classList.remove('open');
}

function openChangelogModal() {
  closeToolsDropdown();
  const body = document.getElementById('changelogBody');
  if (body) {
    body.innerHTML = CHANGELOG_ENTRIES.map(entry => `
      <div style="background-color: var(--md-sys-color-surface-container); border-radius: 1rem; padding: 1rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
          <span class="md-assist-badge font-mono">${entry.version}</span>
          <span style="font-size: 0.75rem; font-weight: 600; color: var(--md-sys-color-on-surface-variant);">${entry.date}</span>
        </div>
        <h3 class="font-display" style="font-size: 0.96rem; font-weight: 800; margin-top: 0.4rem;">${entry.title}</h3>
        <ul class="md-tip-list" style="margin-top: 0.45rem;">
          ${entry.notes.map(n => `<li class="md-tip-item"><span>• ${n}</span></li>`).join('')}
        </ul>
      </div>
    `).join('');
  }
  document.getElementById('changelogModal')?.classList.add('open');
}

function closeChangelogModal() {
  document.getElementById('changelogModal')?.classList.remove('open');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    // Video aus dem Start-Fenster: erst nur das Video schließen
    const videoOpen = document.getElementById('videoPlayerModal')?.classList.contains('open');
    if (!videoOpen && typeof closeStartSheet === 'function') closeStartSheet();
    closeToolsDropdown();
    closeVideoModal();
    closeChangelogModal();
    closeChallengePromoModal();
    closeSpontanSheet();
    if (document.getElementById('tourModal')?.classList.contains('open')) skipTour();
    if (typeof closeCoachSheet === 'function') closeCoachSheet();
  }
});

/* ========================================================================
   INITIALIZE APP ON LOAD
   ======================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  loadPersistedState();
  if (typeof loadBackupState === 'function') { loadBackupState(); requestPersistentStorage(); }
  if (typeof loadCoachState === 'function') { loadCoachState(); updateCoachMenu(); coachAutoSaveYearReports(); }
  challengeAutoResume();
  initSessionTimer();
  updateSuccessSoundMenu();
  updateGpsFeatureMenu();
  updateChallengeMenuBadge();
  updateStatsMenuBadge();
  renderProfileHeader();
  mentalQuoteIdx = Math.floor(Math.random() * MENTAL_QUOTES.length);
  renderMentalQuote(false);
  renderClubView();
  setComparator(2);
  switchMainTab('stats');
  // Neue Nutzer bekommen die Tour (v4.148.0), alle anderen ggf. „Was ist neu?“
  setTimeout(() => { openChallengePromoModal(); maybeStartTour(); }, 350);
  window.addEventListener('load', registerServiceWorker);
  if (typeof accountInit === 'function') accountInit();
});
