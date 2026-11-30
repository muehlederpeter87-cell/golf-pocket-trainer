const APP_VERSION = 'v4.58.1';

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
let currentTrainingFilter = 'driver';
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
  challengeArchivedSessions = Number.isFinite(Number(data.challengeArchived)) ? Math.max(0, Math.round(Number(data.challengeArchived))) : 0;
  scoredRounds = sanitizeScoredRounds(data.rounds);
  savedCourses = sanitizeSavedCourses(data.courses);
  myBag = sanitizeBag(data.bag);
  bagIsDefault = data.bagDefault === true || (data.bagDefault !== false && !myBag.length);
  if (bagIsDefault && !myBag.length) myBag = defaultBagClubs();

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
    challengePlan: CHALLENGE_PLAN_VERSION,
    rounds: scoredRounds,
    courses: savedCourses,
    bag: myBag,
    bagDefault: bagIsDefault,
    activityLog: activityLog.slice(0, 300),
    dailyCheckins
  };
}

function loadPersistedState() {
  const storedSchema = readStoredSchemaVersion();
  runStorageMigrations(storedSchema);

  const savedTheme = readStoredString('gpg_theme', v => v === 'dark' || v === 'light');
  if (savedTheme) applyTheme(savedTheme, false);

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
    challengePlan: readStoredString('gpg_chal_plan'),
    rounds: readStoredJSON('gpg_rounds', [], Array.isArray),
    courses: readStoredJSON('gpg_courses', [], Array.isArray),
    bag: readStoredJSON('gpg_bag', [], Array.isArray),
    bagDefault: (v => (v === null ? undefined : v === '1'))(readStoredString('gpg_bag_default', x => x === '1' || x === '0')),
    activityLog: readStoredJSON('gpg_activity_log', [], Array.isArray),
    dailyCheckins: readStoredJSON('gpg_daily_checkins', {}, isPlainObject)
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
    if (snap.hcp === null) localStorage.removeItem('gpg_hcp');
    else localStorage.setItem('gpg_hcp', String(snap.hcp));
    localStorage.setItem('gpg_rounds', JSON.stringify(snap.rounds));
    localStorage.setItem('gpg_courses', JSON.stringify(snap.courses));
    localStorage.setItem('gpg_bag', JSON.stringify(snap.bag));
    localStorage.setItem('gpg_bag_default', snap.bagDefault ? '1' : '0');
    localStorage.setItem('gpg_activity_log', JSON.stringify(snap.activityLog));
    localStorage.setItem('gpg_daily_checkins', JSON.stringify(snap.dailyCheckins));
    // Ein Schema aus einer neueren App-Version wird nie herabgestuft.
    if (readStoredSchemaVersion() <= STORAGE_SCHEMA_VERSION) {
      localStorage.setItem('gpg_schema', String(STORAGE_SCHEMA_VERSION));
    }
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
      `Backup vom ${when} wiederherstellen?\n\nDeine aktuellen Daten auf diesem Gerät werden dabei ersetzt.`
    );
    if (!ok) return;

    applyStateSnapshot(payload.data);
    if (payload.theme === 'dark' || payload.theme === 'light') applyTheme(payload.theme, true);
    if (!savePersistedState()) {
      showToast('Wiederherstellen fehlgeschlagen: Speicher nicht verfügbar.', 6000);
      return;
    }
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

// Range-Checkliste gilt pro Trainingstag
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
        title: p ? p.title : 'Scratch-Säule gemeistert',
        detail: p ? p.categoryLabel : 'Road to HCP 0',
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

/* ========================================================================
   GAMIFICATION LEVELS & ACHIEVEMENTS ENGINE
   ======================================================================== */
const GAMIFICATION_LEVELS = [
  {
    level: 1,
    name: 'Range-Rookie',
    minXp: 0,
    icon: 'sports_golf',
    desc: 'Dein Startpunkt: Baue Setup, Griff und erste saubere Ballkontakte auf.'
  },
  {
    level: 2,
    name: 'Platzreife-Anwärter',
    minXp: 300,
    icon: 'flag',
    desc: 'Erste Routinen sitzen! Du trainierst strukturiert an Eisen, Kurzspiel und Putten.'
  },
  {
    level: 3,
    name: 'Club-Golfer',
    minXp: 900,
    icon: 'golf_course',
    desc: 'Solide Konstanz auf der Range und ein klarer Plan für Tee 1.'
  },
  {
    level: 4,
    name: 'Single-Handicaper',
    minXp: 2000,
    icon: 'military_tech',
    desc: 'Starkes Kursmanagement, kalibrierte Wedges und kaum noch 3-Putts.'
  },
  {
    level: 5,
    name: 'Tour-Aspirant',
    minXp: 4000,
    icon: 'workspace_premium',
    desc: 'Herausragende Disziplin: Du wiederholst deine Drills Woche für Woche und sammelst Gold-Stufen.'
  },
  {
    level: 6,
    name: 'Scratch-Legende (HCP 0)',
    minXp: 7000,
    icon: 'emoji_events',
    desc: 'Maximale Meisterschaft: Du beherrschst Technik, Strategie und mentales Spiel.'
  }
];

/* --- XP-Regeln (v4.33.0): Wiederholung wird belohnt, nicht nur das erste Mal --- */
const XP_RULES = {
  drillRep: 20,            // je Drill und Trainingstag
  drillConsistency: 10,    // Konstanz-Bonus: gleicher Drill innerhalb von 7 Tagen wiederholt
  consistencyWindowDays: 7,
  warmupPhase: 10,         // je Warm-up-Phase und Tag
  checklistDay: 25,        // Range-Checkliste an einem Tag komplett
  checkin: 25,             // Trainings-Check-in je Tag
  weeklyGoal: 50,          // Wochenziel erreicht
  weeklyGoalDays: 3,       // … an 3 Tagen pro Woche trainiert
  challenge: 50,           // Challenge-Einheit (einmaliger Programm-Meilenstein)
  round9: 25,              // Golfrunde über 9 Loch (je Tag)
  round18: 40,             // Golfrunde über 18 Loch (je Tag)
  scratch: 60              // Scratch-Säule (einmaliger Meilenstein)
};

// Stufen je Drill, gezählt in verschiedenen Trainingstagen
const DRILL_MASTERY_TIERS = [
  { key: 'bronze', label: 'Bronze', icon: '🥉', days: 3, xp: 30 },
  { key: 'silver', label: 'Silber', icon: '🥈', days: 8, xp: 60 },
  { key: 'gold', label: 'Gold', icon: '🥇', days: 15, xp: 120 }
];

function drillMastery(drillId) {
  const dates = repDates('drill', drillId);
  const reps = dates.length;
  let tier = null;
  DRILL_MASTERY_TIERS.forEach(t => { if (reps >= t.days) tier = t; });
  const next = DRILL_MASTERY_TIERS.find(t => reps < t.days) || null;
  const prevDays = tier ? tier.days : 0;
  const pct = next ? Math.round(((reps - prevDays) / (next.days - prevDays)) * 100) : 100;
  const today = localDateKey();
  const lastBeforeToday = [...dates].reverse().find(d => d < today) || null;
  return { reps, tier, next, toNext: next ? next.days - reps : 0, pct, last: dates[dates.length - 1] || null, lastBeforeToday };
}

// XP, die ein heute neu eingetragener Drill bringt (ohne Wochen-/Level-Effekte)
function drillGainIfLoggedToday(drillId) {
  const m = drillMastery(drillId);
  let xp = XP_RULES.drillRep;
  if (m.lastBeforeToday && daysBetweenKeys(m.lastBeforeToday, localDateKey()) <= XP_RULES.consistencyWindowDays) xp += XP_RULES.drillConsistency;
  const reached = DRILL_MASTERY_TIERS.find(t => t.days === m.reps + 1);
  if (reached) xp += reached.xp;
  return xp;
}

// Montag der Kalenderwoche als Schlüssel
function weekKeyOf(day) {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return localDateKey(dt);
}

// Trainingstage = Tage mit eingetragenem Drill, Warm-up, Checkliste, Check-in, Challenge oder Scratch-Säule
function trainingDaySet() {
  const days = new Set();
  Object.values(repLog).forEach(list => list.forEach(d => days.add(d)));
  Object.keys(dailyCheckins).forEach(d => { if (isValidIsoDate(d)) days.add(d); });
  activityLog.forEach(item => {
    if (item.category === 'challenge' || item.category === 'scratch') {
      const d = localDateKey(item.timestamp);
      if (d) days.add(d);
    }
  });
  return days;
}

function computeWeeklyGoalState() {
  const perWeek = new Map();
  trainingDaySet().forEach(d => {
    const wk = weekKeyOf(d);
    perWeek.set(wk, (perWeek.get(wk) || 0) + 1);
  });
  let reached = 0;
  perWeek.forEach(n => { if (n >= XP_RULES.weeklyGoalDays) reached++; });
  const currentWeekDays = perWeek.get(weekKeyOf(localDateKey())) || 0;
  return { reached, currentWeekDays, target: XP_RULES.weeklyGoalDays };
}

function computeXpBreakdown() {
  const drillIds = new Set(TRAINING_DRILLS.map(d => d.id));
  let drills = 0, consistency = 0, mastery = 0, drillReps = 0;
  drillIds.forEach(id => {
    const dates = repDates('drill', id);
    dates.forEach((day, i) => {
      drillReps++;
      drills += XP_RULES.drillRep;
      if (i > 0 && daysBetweenKeys(dates[i - 1], day) <= XP_RULES.consistencyWindowDays) consistency += XP_RULES.drillConsistency;
    });
    DRILL_MASTERY_TIERS.forEach(t => { if (dates.length >= t.days) mastery += t.xp; });
  });

  let warmupReps = 0;
  Object.keys(repLog).forEach(key => {
    if (key.startsWith('warmup:') && parseWarmupPhaseKey(key.slice(7))) warmupReps += repLog[key].length;
  });

  const checklistDayCount = new Map();
  CHECKLIST_ITEMS.forEach(item => repDates('chk', item.id).forEach(d => checklistDayCount.set(d, (checklistDayCount.get(d) || 0) + 1)));
  let checklistDays = 0;
  checklistDayCount.forEach(n => { if (n >= CHECKLIST_ITEMS.length) checklistDays++; });

  const weekly = computeWeeklyGoalState();
  const parts = {
    drills,
    consistency,
    mastery,
    warmup: warmupReps * XP_RULES.warmupPhase,
    checklist: checklistDays * XP_RULES.checklistDay,
    checkin: Object.keys(dailyCheckins).length * XP_RULES.checkin,
    weekly: weekly.reached * XP_RULES.weeklyGoal,
    challenge: (completedChallengeDays.size + challengeArchivedSessions) * XP_RULES.challenge,
    scratch: masteredScratchPillars.size * XP_RULES.scratch,
    round: repDates('round', '9').length * XP_RULES.round9 + repDates('round', '18').length * XP_RULES.round18
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return Object.assign({ total, drillReps, warmupReps, checklistDays, weeklyGoalsReached: weekly.reached, weeklyState: weekly }, parts);
}

function computeGamificationState() {
  const breakdown = computeXpBreakdown();
  const totalXp = breakdown.total;

  let currentIdx = 0;
  for (let i = 0; i < GAMIFICATION_LEVELS.length; i++) {
    if (totalXp >= GAMIFICATION_LEVELS[i].minXp) {
      currentIdx = i;
    }
  }

  const currentLvl = GAMIFICATION_LEVELS[currentIdx];
  const nextLvl = GAMIFICATION_LEVELS[currentIdx + 1] || null;
  let progressPct = 100;
  let xpRemaining = 0;

  if (nextLvl) {
    const span = nextLvl.minXp - currentLvl.minXp;
    const gainedInLevel = totalXp - currentLvl.minXp;
    progressPct = Math.min(100, Math.max(0, Math.round((gainedInLevel / span) * 100)));
    xpRemaining = Math.max(0, nextLvl.minXp - totalXp);
  }

  return { totalXp, currentLvl, nextLvl, progressPct, xpRemaining, breakdown };
}

function getGamificationAchievements() {
  const { activeDays, streak } = computeActivityStreakAndDays();
  const indoorDrillsCount = TRAINING_DRILLS.filter(d => d.discipline === 'indoor' && completedDrills.has(d.id)).length;
  const puttingDrills = TRAINING_DRILLS.filter(d => d.discipline === 'putting');
  const puttingBronze = puttingDrills.filter(d => drillMastery(d.id).tier).length;
  const tierCount = key => {
    const min = DRILL_MASTERY_TIERS.find(t => t.key === key).days;
    return TRAINING_DRILLS.filter(d => repDates('drill', d.id).length >= min).length;
  };
  const dailyCheckinCount = Object.keys(dailyCheckins).length;
  const xp = computeXpBreakdown();

  return [
    {
      id: 'ach-first-step',
      icon: 'rocket_launch',
      title: 'Erster Abschlag',
      desc: 'Ersten Meilenstein in der App abgeschlossen.',
      earned: activityLog.length >= 1
    },
    {
      id: 'ach-daily-checkin',
      icon: 'today',
      title: 'Tages-Routine',
      desc: 'Mindestens 5 Trainings-Check-ins abgeschlossen.',
      earned: dailyCheckinCount >= 5
    },
    {
      id: 'ach-range-pro',
      icon: 'fact_check',
      title: 'Range-Stratege',
      desc: `An 5 Tagen alle ${CHECKLIST_ITEMS.length} Punkte der Range-Checkliste abgehakt (${Math.min(5, xp.checklistDays)}/5).`,
      earned: xp.checklistDays >= 5
    },
    {
      id: 'ach-drill-master',
      icon: 'fitness_center',
      title: 'Drill-Entdecker',
      desc: `Mindestens 6 verschiedene Drills trainiert (${Math.min(6, completedDrills.size)}/6).`,
      earned: completedDrills.size >= 6
    },
    {
      id: 'ach-drill-bronze',
      icon: 'repeat',
      title: 'Erste Routine',
      desc: 'Einen Drill an 3 verschiedenen Tagen trainiert (🥉 Bronze).',
      earned: tierCount('bronze') >= 1
    },
    {
      id: 'ach-drill-silver',
      icon: 'workspace_premium',
      title: 'Muskelgedächtnis',
      desc: `3 Drills auf 🥈 Silber gebracht – je 8 Trainingstage (${Math.min(3, tierCount('silver'))}/3).`,
      earned: tierCount('silver') >= 3
    },
    {
      id: 'ach-drill-gold',
      icon: 'emoji_events',
      title: 'Gold-Standard',
      desc: 'Einen Drill an 15 verschiedenen Tagen trainiert (🥇 Gold).',
      earned: tierCount('gold') >= 1
    },
    {
      id: 'ach-weekly-rhythm',
      icon: 'event_repeat',
      title: 'Wochen-Rhythmus',
      desc: `Das Wochenziel (${XP_RULES.weeklyGoalDays} Trainingstage) in 4 Wochen erreicht (${Math.min(4, xp.weeklyGoalsReached)}/4).`,
      earned: xp.weeklyGoalsReached >= 4
    },
    {
      id: 'ach-putt-wizard',
      icon: 'adjust',
      title: 'Grün-Flüsterer',
      desc: `Alle ${puttingDrills.length} Putting-Drills auf 🥉 Bronze gebracht (${puttingBronze}/${puttingDrills.length}).`,
      earned: puttingDrills.length > 0 && puttingBronze >= puttingDrills.length
    },
    {
      id: 'ach-winter-warrior',
      icon: 'ac_unit',
      title: 'Winter-Krieger',
      desc: 'Mindestens 2 Winter- & Indoor-Drills absolviert.',
      earned: indoorDrillsCount >= 2
    },
    {
      id: 'ach-chal-half',
      icon: 'calendar_month',
      title: 'Challenge-Halbzeit',
      desc: `Mindestens die Hälfte der Einheiten deiner Challenge geschafft (${completedChallengeDays.size}/${Math.ceil(challengeTotal() / 2)}).`,
      earned: completedChallengeDays.size >= Math.ceil(challengeTotal() / 2) || challengeHistory.some(h => h.done >= Math.ceil(h.total / 2))
    },
    {
      id: 'ach-chal-finisher',
      icon: 'verified',
      title: 'Challenge-Finisher',
      desc: `Alle ${challengeTotal()} Einheiten einer Challenge abgeschlossen.`,
      earned: completedChallengeDays.size >= challengeTotal() || challengeHistory.some(h => h.done >= h.total)
    },
    {
      id: 'ach-scratch-mind',
      icon: 'psychology',
      title: 'Scratch-Denkweise',
      desc: 'Mindestens 4 Scratch-Blueprint-Säulen gemeistert.',
      earned: masteredScratchPillars.size >= 4
    },
    {
      id: 'ach-streak-3',
      icon: 'local_fire_department',
      title: 'Trainings-Serie',
      desc: 'An mindestens 3 verschiedenen Tagen aktiv trainiert.',
      earned: activeDays >= 3 || streak >= 3
    }
  ];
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
  }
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
const NAV_GROUPS = {
  today: [['stats', 'Heute']],
  rounds: [['rounds', 'Runden']],
  training: [['drills', 'Drills'], ['warmup', 'Warm-up'], ['challenge', 'Challenge']],
  technique: [['technique', 'Schlagtechnik'], ['comparator', 'Vergleich'], ['video', 'Video']],
  rules: [['rules', 'Regeln']]
};
// Seiten, die nur über das Menü ⋮ erreichbar sind (mit Zurück-Knopf)
const MENU_PAGES = {
  progress: 'Level & Abzeichen',
  bag: 'Mein Bag',
  courses: 'Plätze',
  scratch: 'Weg zu Scratch · 8 Säulen'
};
// Letzter Bereich aus der Tab-Leiste, zu dem „Zurück“ führt
let lastNavSection = 'stats';
const SECTION_GROUP = {};
Object.entries(NAV_GROUPS).forEach(([g, items]) => items.forEach(([key]) => { SECTION_GROUP[key] = g; }));
// Merkt sich pro Bereich den zuletzt offenen Teil
const lastSectionInGroup = {};

function openNavGroup(group) {
  const items = NAV_GROUPS[group];
  if (!items) return;
  // Runden: beim Wechsel in den Bereich laufende Runde bzw. Übersicht zeigen
  if (group === 'rounds' && currentMainTab !== 'rounds') roundsUi = { mode: 'auto', id: null, form: null };
  switchMainTab(lastSectionInGroup[group] || items[0][0]);
}

function renderSubNav(tabKey) {
  const el = document.getElementById('subNav');
  if (!el) return;
  const group = SECTION_GROUP[tabKey];
  const items = NAV_GROUPS[group] || [];
  if (!group && MENU_PAGES[tabKey]) {
    const backGroup = SECTION_GROUP[lastNavSection];
    const backLabel = (NAV_GROUPS[backGroup] || []).find(([k]) => k === lastNavSection)?.[1] || 'Heute';
    el.classList.remove('hidden');
    el.classList.add('md-subnav-back');
    el.removeAttribute('role');
    el.innerHTML = `
    <button type="button" class="md-subnav-backbtn" onclick="switchMainTab('${lastNavSection}')">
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

/* ========================================================================
   GOLF-FORM (v4.36.0): aktuelle Trainingsform aus den letzten 14 Tagen.
   Das Level (XP) kann nur steigen – die Form sinkt ohne Training.
   ======================================================================== */
const FORM_RULES = {
  windowDays: 14,   // betrachteter Zeitraum
  decay: 0.85,      // jeder Tag Abstand zählt 15 % weniger
  dayCap: 50,       // mehr als 50 Punkte pro Tag zählen nicht
  target: 100,      // ≈ 3 gute Trainings pro Woche = Form 100
  points: { challenge: 40, round18: 40, round9: 25, checkinActive: 30, checkinPlan: 10, drill: 12, drillMax: 30, warmup: 10, checklist: 5, scratch: 20 }
};

// Trainingspunkte je Tag (YYYY-MM-DD -> Punkte)
function dailyTrainingLoad() {
  const P = FORM_RULES.points;
  const load = new Map();
  const add = (day, pts) => { if (isValidIsoDate(day)) load.set(day, (load.get(day) || 0) + pts); };
  const drillsPerDay = new Map();
  const onceFlags = new Set();
  Object.keys(repLog).forEach(key => {
    (repLog[key] || []).forEach(day => {
      if (key.startsWith('drill:')) drillsPerDay.set(day, (drillsPerDay.get(day) || 0) + 1);
      else if (key.startsWith('warmup:')) { if (!onceFlags.has('w' + day)) { onceFlags.add('w' + day); add(day, P.warmup); } }
      else if (key.startsWith('chk:')) { if (!onceFlags.has('c' + day)) { onceFlags.add('c' + day); add(day, P.checklist); } }
      else if (key === 'round:18') add(day, P.round18);
      else if (key === 'round:9') add(day, P.round9);
    });
  });
  drillsPerDay.forEach((n, day) => add(day, Math.min(P.drillMax, n * P.drill)));
  Object.keys(dailyCheckins).forEach(day => {
    const e = dailyCheckins[day];
    if (!e || !Array.isArray(e.focusKeys)) return;
    add(day, Array.isArray(e.done) && e.done.length ? P.checkinActive : P.checkinPlan);
  });
  activityLog.forEach(item => {
    if (item.category !== 'challenge' && item.category !== 'scratch') return;
    add(localDateKey(item.timestamp), item.category === 'challenge' ? P.challenge : P.scratch);
  });
  load.forEach((v, k) => load.set(k, Math.min(FORM_RULES.dayCap, v)));
  return load;
}

function shiftDayKey(day, delta) {
  const [y, m, d] = day.split('-').map(Number);
  return localDateKey(new Date(y, m - 1, d + delta));
}

function computeGolfForm(refDay = localDateKey(), load = dailyTrainingLoad()) {
  let sum = 0;
  for (let i = 0; i < FORM_RULES.windowDays; i++) sum += (load.get(shiftDayKey(refDay, -i)) || 0) * Math.pow(FORM_RULES.decay, i);
  const value = Math.min(100, Math.round((sum / FORM_RULES.target) * 100));
  const lastDay = [...load.keys()].filter(d => d <= refDay && load.get(d) > 0).sort().pop() || null;
  return { value, lastDay, daysSince: lastDay ? daysBetweenKeys(lastDay, refDay) : null };
}

function golfFormStatus(value, hasHistory) {
  if (value >= 80) return 'Top in Form';
  if (value >= 55) return 'In Form';
  if (value >= 30) return 'Im Aufbau';
  if (value > 0) return 'Eingerostet';
  return hasHistory ? 'Pause' : 'Bereit zum Start';
}

/* --- Golfrunden eintragen (zählen als Training) --- */
function roundLoggedToday() {
  if (hasRepOn('round', '18')) return 18;
  if (hasRepOn('round', '9')) return 9;
  return null;
}

function warmupDoneToday() {
  const today = localDateKey();
  return Object.keys(repLog).some(k => k.startsWith('warmup:') && repLog[k].includes(today));
}

function logRound(holes) {
  const today = localDateKey();
  const current = roundLoggedToday();
  if (scoredRounds.some(r => r.status === 'done' && r.date === today && roundCreditHoles(r))) {
    showToast('Deine heutige Runde ist mit der Scorekarte erfasst – ändern kannst du sie unter „Meine Runden“.', 4200);
    return;
  }
  [9, 18].forEach(h => { removeRep('round', String(h), today); removeActivityEvent(`round-${h}@${today}`); });
  if (current === holes) {
    savePersistedState();
    showToast('Runde wieder ausgetragen.', 2400);
  } else {
    withXpFeedback(() => {
      addRep('round', String(holes), today);
      recordActivityEvent(`round-${holes}@${today}`, 'round', `Golfrunde gespielt: ${holes} Loch`, 'Zählt als Training für deine Golf-Form', holes === 18 ? 240 : 120);
    }, () => `${holes} Loch eingetragen ⛳`);
    savePersistedState();
  }
  renderTodayShortcuts();
  if (currentMainTab === 'warmup') renderWarmupRoundPrompt();
}

function roundButtonsHtml(current) {
  return [9, 18].map(h => `<button type="button" class="${current === h ? 'md-filled-btn' : 'md-tonal-btn'}" onclick="event.stopPropagation(); logRound(${h})">
    ${current === h ? '<span class="material-symbols-rounded" style="font-size: 18px;">check</span>' : ''}<span>${h} Loch</span></button>`).join('');
}

function renderWarmupRoundPrompt() {
  const el = document.getElementById('warmupRoundPrompt');
  if (!el) return;
  const current = roundLoggedToday();
  if (!warmupDoneToday() && !current) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="md-home-card" style="margin-top: 0.2rem;">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">golf_course</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Nach der Runde</span>
        <span class="md-today-title">${current ? `${current} Loch eingetragen – zählt für deine Golf-Form` : 'Runde gespielt? Trag sie ein – sie zählt als Training.'}</span>
      </span>
    </div>
    <div class="md-home-btns">${roundButtonsHtml(current)}</div>
  </div>`;
}

function startWarmupFromHome(key) {
  switchMainTab('warmup');
  selectWarmupRoutine(key);
  startWarmupTimer();
}

function renderTodayFormHero() {
  const el = document.getElementById('todayFormHero');
  if (!el) return;
  const load = dailyTrainingLoad();
  const today = localDateKey();
  const form = computeGolfForm(today, load);
  const before = computeGolfForm(shiftDayKey(today, -7), load).value;
  const trend = form.value - before;
  const { currentLvl, nextLvl, xpRemaining, progressPct, totalXp, breakdown } = computeGamificationState();
  const { streak } = computeActivityStreakAndDays();
  const w = breakdown.weeklyState;
  const done = completedChallengeDays.size;
  const total = challengeTotal();

  let msg;
  if (form.daysSince === null) msg = 'Starte dein erstes Training – jede Einheit und jede Runde hebt deine Form.';
  else if (form.daysSince === 0) msg = 'Heute schon trainiert – stark!';
  else if (form.daysSince <= 2) msg = `Zuletzt trainiert vor ${form.daysSince === 1 ? '1 Tag' : `${form.daysSince} Tagen`}.`;
  else if ([11, 12, 1, 2].includes(new Date().getMonth() + 1)) msg = `${form.daysSince} Tage Pause – Winterzeit: Drills für zuhause halten dich in Schwung.`;
  else msg = `${form.daysSince} Tage ohne Training – eine kurze Einheit reicht, um die Form zu halten.`;
  const trendHtml = form.daysSince !== null && trend !== 0
    ? ` <span class="md-form-trend ${trend < 0 ? 'down' : ''}">${trend > 0 ? '▲ +' : '▼ '}${trend} zur Vorwoche</span>` : '';
  const rec = personalBestsWithRecords().isNew;
  const recordHtml = rec.form || rec.week || rec.streak ? ' <span class="md-form-record">🏆 Neuer Rekord diese Woche</span>' : '';

  const r = 72, c = 2 * Math.PI * r;
  el.setAttribute('aria-label', `Golf-Form ${form.value} von 100, ${golfFormStatus(form.value, form.lastDay !== null)}. Level ${currentLvl.level}: ${currentLvl.name}. Zum Fortschritt.`);
  el.innerHTML = `
    <div class="md-form-ring">
      <svg width="168" height="168" viewBox="0 0 168 168" aria-hidden="true">
        <circle class="track" cx="84" cy="84" r="${r}" stroke-width="14" fill="none"/>
        <circle class="value" cx="84" cy="84" r="${r}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - form.value / 100)).toFixed(1)}"/>
      </svg>
      <div class="md-form-ring-center">
        <span class="md-form-ring-label">Golf-Form</span>
        <span class="md-form-ring-num">${form.value}</span>
        <span class="md-form-ring-status">${golfFormStatus(form.value, form.lastDay !== null)}</span>
      </div>
    </div>
    <div class="md-form-msg">${msg}${trendHtml}${recordHtml}</div>
    <div class="md-level-pill">
      <span class="material-symbols-rounded filled" aria-hidden="true">${currentLvl.icon || 'military_tech'}</span>
      <span class="md-level-pill-text">
        <span class="md-level-pill-title">Level ${currentLvl.level} · ${currentLvl.name}</span>
        <span class="md-mini-bar"><i style="width: ${progressPct}%;"></i></span>
        <span class="md-level-pill-sub">${nextLvl ? `${totalXp} XP · noch ${xpRemaining} XP bis Level ${nextLvl.level}` : `${totalXp} XP · höchstes Level erreicht`}</span>
      </span>
      <span class="material-symbols-rounded" style="color: var(--md-sys-color-on-surface-variant);" aria-hidden="true">chevron_right</span>
    </div>
    <div class="md-form-kpis">
      <div class="md-form-kpi"><strong>${streak > 0 ? '🔥 ' : ''}${streak}</strong><span>Tage Serie</span></div>
      <div class="md-form-kpi"><strong>${Math.min(w.currentWeekDays, w.target)}/${w.target}</strong><span>Wochenziel</span></div>
      <div class="md-form-kpi"><strong>${challengeStatus === 'none' ? '–' : `${done}/${total}`}</strong><span>${isChallengePaused() ? 'Challenge ⏸' : 'Challenge'}</span></div>
    </div>
    <button type="button" class="md-tonal-btn md-form-share" onclick="shareWeek(event)" onkeydown="event.stopPropagation()">
      <span class="material-symbols-rounded" style="font-size: 18px;">ios_share</span><span>Woche teilen</span>
    </button>
    <div class="md-form-help">Golf-Form = deine Trainings & Runden der letzten 14 Tage. Ohne Training sinkt sie – dein Level bleibt.</div>`;
}

/* ========================================================================
   PERSÖNLICHE BESTWERTE & WOCHENKARTE ZUM TEILEN (v4.38.0) – ohne Server
   ======================================================================== */
function formValueAt(load, day) {
  let sum = 0;
  for (let i = 0; i < FORM_RULES.windowDays; i++) sum += (load.get(shiftDayKey(day, -i)) || 0) * Math.pow(FORM_RULES.decay, i);
  return Math.min(100, Math.round((sum / FORM_RULES.target) * 100));
}

// Alle Tage mit Training (Drills, Warm-up, Check-in, Challenge, Runden …)
function allTrainingDays() {
  const days = trainingDaySet();
  activityLog.forEach(item => { const d = localDateKey(item.timestamp); if (d) days.add(d); });
  return days;
}

// Bestwerte bis einschließlich 'until'
function computePersonalBests(until = localDateKey(), load = dailyTrainingLoad(), daySet = allTrainingDays()) {
  const bests = { form: { value: 0, day: null }, streak: { value: 0, day: null }, week: { value: 0, day: null } };
  const loadDays = [...load.keys()].filter(d => d <= until && load.get(d) > 0).sort();
  if (loadDays.length) {
    // Form: jeden Tag ab dem ersten Training (höchstens 2 Jahre) durchrechnen
    let d = loadDays[0];
    const earliest = shiftDayKey(until, -730);
    if (d < earliest) d = earliest;
    while (d <= until) {
      const v = formValueAt(load, d);
      if (v > bests.form.value) bests.form = { value: v, day: d };
      d = shiftDayKey(d, 1);
    }
  }
  const days = [...daySet].filter(d => isValidIsoDate(d) && d <= until).sort();
  let run = 0, prev = null;
  const perWeek = new Map();
  days.forEach(d => {
    run = prev && shiftDayKey(prev, 1) === d ? run + 1 : 1;
    if (run > bests.streak.value) bests.streak = { value: run, day: d };
    prev = d;
    const wk = weekKeyOf(d);
    perWeek.set(wk, (perWeek.get(wk) || 0) + 1);
  });
  perWeek.forEach((n, wk) => { if (n > bests.week.value) bests.week = { value: n, day: wk }; });
  return bests;
}

// Bestwerte jetzt + welche davon diese Woche neu aufgestellt wurden
function personalBestsWithRecords() {
  const load = dailyTrainingLoad();
  const daySet = allTrainingDays();
  const today = localDateKey();
  const monday = weekKeyOf(today);
  const now = computePersonalBests(today, load, daySet);
  const before = computePersonalBests(shiftDayKey(monday, -1), load, daySet);
  const isNew = k => now[k].value > 0 && now[k].value > before[k].value && now[k].day >= monday;
  return { bests: now, isNew: { form: isNew('form'), streak: isNew('streak'), week: isNew('week') } };
}

function formatDayShort(day) {
  if (!day) return '';
  const [y, m, d] = day.split('-');
  return `${d}.${m}.${String(y).slice(2)}`;
}

function weekShareSummary() {
  const today = localDateKey();
  const monday = weekKeyOf(today);
  const sunday = shiftDayKey(monday, 6);
  const load = dailyTrainingLoad();
  const daysThisWeek = [...allTrainingDays()].filter(d => d >= monday && d <= today).length;
  const inWeek = list => list.filter(d => d >= monday && d <= today).length;
  const r9 = inWeek(repDates('round', '9')), r18 = inWeek(repDates('round', '18'));
  const form = formValueAt(load, today);
  const { currentLvl } = computeGamificationState();
  const { streak } = computeActivityStreakAndDays();
  const { bests, isNew } = personalBestsWithRecords();
  const records = [];
  if (isNew.form) records.push(`Golf-Form ${bests.form.value}`);
  if (isNew.week) records.push(`${bests.week.value} Trainingstage in einer Woche`);
  if (isNew.streak) records.push(`${bests.streak.value} Tage Serie`);
  const [, m1, d1] = monday.split('-');
  const [, m2, d2] = sunday.split('-');
  return {
    range: `${d1}.${m1}. – ${d2}.${m2}.`,
    form, status: golfFormStatus(form, allTrainingDays().size > 0),
    days: daysThisWeek, target: XP_RULES.weeklyGoalDays,
    rounds: r9 + r18, holes: r9 * 9 + r18 * 18,
    streak, level: currentLvl,
    challenge: challengeStatus === 'none' ? '' : `${completedChallengeDays.size}/${challengeTotal()}`,
    records
  };
}

function weekShareText(w = weekShareSummary()) {
  const lines = [
    `⛳ Meine Golf-Woche (${w.range})`,
    `Golf-Form ${w.form} · ${w.status}`,
    `${w.days} Trainingstage${w.rounds ? ` · ${w.rounds} ${w.rounds === 1 ? 'Runde' : 'Runden'} (${w.holes} Loch)` : ''}${w.streak > 1 ? ` · ${w.streak} Tage Serie` : ''}`,
    `Level ${w.level.level} · ${w.level.name}`
  ];
  if (w.records.length) lines.push(`🏆 Neuer Rekord: ${w.records.join(', ')}`);
  lines.push('– Golf Pocket Trainer');
  return lines.join('\n');
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function renderWeekShareImage(w = weekShareSummary()) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const F = 'Roboto, "Helvetica Neue", Arial, sans-serif';
  try { await Promise.all(['400', '700', '800'].map(wt => document.fonts.load(`${wt} 40px Roboto`))); } catch (e) { /* Systemschrift */ }

  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, '#0E8A4C');
  bg.addColorStop(1, '#065A31');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath(); ctx.arc(W - 80, 140, 260, 0, Math.PI * 2); ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#CDEBD5';
  ctx.font = `700 34px ${F}`;
  ctx.fillText('MEINE GOLF-WOCHE', W / 2, 110);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `400 34px ${F}`;
  ctx.fillText(w.range, W / 2, 160);

  // Ring
  const cx = W / 2, cy = 445, r = 210;
  ctx.lineWidth = 42; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  if (w.form > 0) {
    ctx.strokeStyle = '#B8F27C';
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (w.form / 100)); ctx.stroke();
  }
  ctx.fillStyle = '#CDEBD5'; ctx.font = `700 32px ${F}`;
  ctx.fillText('GOLF-FORM', cx, cy - 90);
  ctx.fillStyle = '#FFFFFF'; ctx.font = `800 170px ${F}`;
  ctx.fillText(String(w.form), cx, cy + 58);
  ctx.font = `700 38px ${F}`;
  ctx.fillText(w.status, cx, cy + 118);

  // Kacheln
  const tiles = [
    [`${w.days}/${w.target}`, 'Trainingstage'],
    [String(w.rounds), w.rounds ? `Runden · ${w.holes} Loch` : 'Runden'],
    [String(w.streak), 'Tage Serie']
  ];
  const tw = 300, th = 190, gap = 30, ty = 735, tx0 = (W - (tw * 3 + gap * 2)) / 2;
  tiles.forEach(([val, lab], i) => {
    const x = tx0 + i * (tw + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRectPath(ctx, x, ty, tw, th, 36); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `800 80px ${F}`;
    ctx.fillText(val, x + tw / 2, ty + 105);
    ctx.fillStyle = '#CDEBD5'; ctx.font = `400 30px ${F}`;
    ctx.fillText(lab, x + tw / 2, ty + 155);
  });

  // Level
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRectPath(ctx, tx0, 960, tw * 3 + gap * 2, 110, 36); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 42px ${F}`;
  ctx.fillText(`Level ${w.level.level} · ${w.level.name}`, W / 2, 1030);

  // Rekord
  let y = 1150;
  if (w.records.length) {
    ctx.fillStyle = '#FFD877'; ctx.font = `800 40px ${F}`;
    ctx.fillText('🏆 Neuer Rekord', W / 2, y);
    ctx.fillStyle = '#FFFFFF'; ctx.font = `400 34px ${F}`;
    ctx.fillText(w.records.join(' · '), W / 2, y + 50, W - 120);
  } else {
    ctx.fillStyle = '#CDEBD5'; ctx.font = `400 34px ${F}`;
    ctx.fillText(w.challenge ? `Challenge: ${w.challenge} Einheiten` : 'Training, das zählt.', W / 2, y + 20);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = `700 30px ${F}`;
  ctx.fillText('⛳ Golf Pocket Trainer', W / 2, H - 60);

  return new Promise(resolve => cv.toBlob(b => resolve(b), 'image/png'));
}

let shareWeekState = { url: '', text: '' };

async function shareWeek(ev) {
  if (ev) ev.stopPropagation();
  const w = weekShareSummary();
  const text = weekShareText(w);
  let blob = null;
  try { blob = await renderWeekShareImage(w); } catch (e) { blob = null; }
  if (blob && typeof File === 'function' && navigator.canShare) {
    const file = new File([blob], 'golf-woche.png', { type: 'image/png' });
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  openShareWeekModal(blob, text);
}

function openShareWeekModal(blob, text) {
  if (shareWeekState.url) URL.revokeObjectURL(shareWeekState.url);
  shareWeekState = { url: blob ? URL.createObjectURL(blob) : '', text };
  const img = document.getElementById('shareWeekPreview');
  const dl = document.getElementById('shareWeekDownload');
  if (img) { img.src = shareWeekState.url; img.classList.toggle('hidden', !blob); }
  if (dl) { dl.href = shareWeekState.url || '#'; dl.classList.toggle('hidden', !blob); }
  const t = document.getElementById('shareWeekText');
  if (t) t.textContent = text;
  document.getElementById('shareWeekTextBtn')?.classList.toggle('hidden', !navigator.share);
  const lbl = document.getElementById('shareWeekCopyLabel');
  if (lbl) lbl.textContent = 'Text kopieren';
  document.getElementById('shareWeekModal')?.classList.add('open');
}

function closeShareWeekModal() {
  document.getElementById('shareWeekModal')?.classList.remove('open');
}

async function shareWeekTextOnly() {
  try { await navigator.share({ text: shareWeekState.text }); } catch (e) { /* abgebrochen */ }
}

async function copyWeekShareText() {
  const lbl = document.getElementById('shareWeekCopyLabel');
  let ok = false;
  try { await navigator.clipboard.writeText(shareWeekState.text); ok = true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = shareWeekState.text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    document.body.removeChild(ta);
  }
  if (lbl) { lbl.textContent = ok ? 'Kopiert!' : 'Kopieren nicht möglich'; setTimeout(() => { lbl.textContent = 'Text kopieren'; }, 2000); }
}

function renderPersonalBestsCard() {
  const el = document.getElementById('personalBestsCard');
  if (!el) return;
  const { bests, isNew } = personalBestsWithRecords();
  const tile = (key, value, label, when) => `
    <div class="md-best">
      ${isNew[key] ? '<span class="md-best-new">Neu</span>' : ''}
      <strong>${value}</strong>
      <span class="md-best-label">${label}</span>
      <span class="md-best-when">${when}</span>
    </div>`;
  el.innerHTML = `
    <div class="md-bests-head">
      <div style="display: flex; align-items: center; gap: 0.5rem;">
        <span class="material-symbols-rounded filled" style="color: var(--md-sys-color-primary);" aria-hidden="true">trophy</span>
        <h3 class="font-display" style="font-size: 1.02rem; font-weight: 800;">Deine Bestwerte</h3>
      </div>
      <button type="button" class="md-tonal-btn md-form-share" onclick="shareWeek(event)">
        <span class="material-symbols-rounded" style="font-size: 18px;">ios_share</span><span>Woche teilen</span>
      </button>
    </div>
    <div class="md-bests-grid">
      ${tile('form', bests.form.value, 'Höchste Golf-Form', bests.form.day ? `am ${formatDayShort(bests.form.day)}` : 'noch offen')}
      ${tile('streak', bests.streak.value, `Längste Serie (${bests.streak.value === 1 ? 'Tag' : 'Tage'})`, bests.streak.day ? `bis ${formatDayShort(bests.streak.day)}` : 'noch offen')}
      ${tile('week', bests.week.value, 'Trainingstage in einer Woche', bests.week.day ? `Woche ab ${formatDayShort(bests.week.day)}` : 'noch offen')}
    </div>`;
}

/* Werbung für eine neue Challenge, wenn keine aktiv ist (v4.42.0) */
let challengePromoOffset = 0;

function promoProgramKey() {
  const rec = recommendedProgramKey();
  if (rec && challengePromoOffset === 0 && activeProgramKey() !== rec) return rec;
  // Sonst wöchentlich wechselnd; die zuletzt beendete Challenge wird übersprungen
  const lastName = isChallengePaused() ? challengeDisplayName() : challengeHistory[0] ? challengeHistory[0].name : '';
  // Ohne Handicap-Angabe nur Themen-Challenges (passen zu jedem Handicap)
  const pool = CHALLENGE_PROGRAMS.filter(p => p.title !== lastName && p.key !== rec && (rec || p.kind === 'theme'));
  const week = Math.floor(daysBetweenKeys('2026-01-05', localDateKey()) / 7);
  return pool[((week + challengePromoOffset) % pool.length + pool.length) % pool.length].key;
}

function renderChallengePromo() {
  const prog = challengeProgramOf(promoProgramKey());
  const isRec = prog.key === recommendedProgramKey();
  const units = challengeScheduleDays(3, CHALLENGE_PROGRAM_DAYS).length;
  const focus = prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ');
  return `
    ${challengeArtBox(prog.key)}
    <div class="md-promo-top">
      <span class="md-promo-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">auto_awesome</span>Neue ${CHALLENGE_PROGRAM_DAYS}-Tage-Challenge</span>
      <span class="md-assist-badge md-promo-badge">${isRec ? (typeof userHcp === 'number' ? `Passt zu HCP ${formatHcp(userHcp)}` : 'Passt zu dir') : 'Vorschlag der Woche'}</span>
    </div>
    <div class="md-promo-head">
      <span class="md-promo-icon" aria-hidden="true">${prog.icon}</span>
      <div style="min-width: 0;">
        <div class="md-promo-title font-display">${prog.title}</div>
        <div class="md-promo-range">${prog.range} · ${CHALLENGE_PROGRAM_DAYS} Tage · ${units} Einheiten · 3× pro Woche · ${prog.minutes} Min.</div>
      </div>
    </div>
    <p class="md-promo-pitch">${prog.pitch}</p>
    <ul class="md-promo-goals">${prog.goals.map(g => `<li><span class="material-symbols-rounded" aria-hidden="true">check_circle</span>${g}</li>`).join('')}</ul>
    <div class="md-promo-focus">${focus}</div>
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" onclick="event.stopPropagation(); startPromoChallenge('${prog.key}')">
        <span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>Jetzt starten</span>
      </button>
      <button type="button" class="md-tonal-btn" onclick="event.stopPropagation(); nextChallengePromo()">
        <span class="material-symbols-rounded" style="font-size: 18px;">autorenew</span><span>Anderer Vorschlag</span>
      </button>
    </div>
    <div class="md-home-meta">${isChallengePaused() ? `Startest du sie, endet deine pausierte Challenge – absolvierte Einheiten bleiben als XP erhalten. ` : ''}${userHcp === null && !latestRoundHcp() ? 'Tipp: Gib in der Auswahl dein Handicap an – dann schlagen wir dir den passenden Weg vor. ' : ''}Tippe auf die Karte für alle Challenges.</div>`;
}

// Vorschlag-Karte bei pausierter Challenge (bei keiner Challenge übernimmt die Challenge-Karte den Vorschlag)
function renderTodayPromoCard() {
  const card = document.getElementById('todayPromoCard');
  if (!card) return;
  const show = isChallengePaused();
  card.classList.toggle('hidden', !show);
  card.innerHTML = show ? renderChallengePromo() : '';
}

function openChallengeLibraryFromToday() {
  switchMainTab('challenge');
  openChallengeLibrary();
}

function startPromoChallenge(key) {
  switchMainTab('challenge');
  openChallengeSetup(key);
}

function nextChallengePromo() {
  challengePromoOffset++;
  if (isChallengePaused()) { renderTodayPromoCard(); return; }
  const card = document.getElementById('todayChallengeCard');
  if (card) card.innerHTML = renderChallengePromo();
}

function renderTodayChallengeCard() {
  const card = document.getElementById('todayChallengeCard');
  if (!card) return false;
  card.classList.toggle('md-chal-promo', challengeStatus === 'none');
  card.classList.toggle('md-promo-compact', challengeStatus === 'none');
  if (challengeStatus === 'none') {
    card.innerHTML = renderChallengePromo();
    return false; // Vorschlag steht unter dem Tagestraining
  }
  if (isChallengePaused()) {
    const doneP = completedChallengeDays.size;
    const totalP = challengeTotal();
    card.innerHTML = `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">pause</span></span>
      <span class="md-today-text"><span class="md-today-label">${challengeDisplayName()} · pausiert</span><span class="md-today-title">Öffnen und fortsetzen</span></span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span></div>
      <div class="md-mini-bar"><i style="width: ${Math.round((doneP / Math.max(1, totalP)) * 100)}%;"></i></div>
      <div class="md-home-meta">${doneP} von ${totalP} Einheiten geschafft · pausiert seit ${challengePausedOn.split('-').reverse().join('.')}</div>`;
    return false;
  }
  const sessions = getChallengeSessions();
  const total = sessions.length;
  const done = completedChallengeDays.size;
  const next = sessions.find(s => !completedChallengeDays.has(s.day));
  const pct = Math.round((done / Math.max(1, total)) * 100);
  if (!next) {
    card.innerHTML = `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">emoji_events</span></span>
      <span class="md-today-text"><span class="md-today-label">${challengeDisplayName()}</span><span class="md-today-title">Alle ${total} Einheiten geschafft 🎉</span></span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span></div>`;
    return false;
  }
  const today = localDateKey();
  const iso = getChallengeIsoForDay(challengeStartDate, next.day);
  const due = iso && iso <= today;
  const when = !iso ? '' : iso === today ? 'heute fällig' : iso < today ? 'bereit zum Nachholen'
    : (() => { const n = daysBetweenKeys(today, iso); return n === 1 ? 'morgen' : `in ${n} Tagen`; })();
  let title, gearCount;
  if (next.custom) {
    title = `Tag ${next.day} · ${challengePlaceOf(next.place).icon} ${challengePlaceOf(next.place).label} · ${next.focus}`;
    gearCount = mergeGear(next.gear || []).length;
  } else {
    const lvl = next.levels[challengeLevel] ? challengeLevel : 'beginner';
    title = next.levels[lvl].title;
    gearCount = mergeGear((CLASSIC_PLAN_EXTRAS[`${next.origDay}-${lvl}`] || {}).gear || []).length;
  }
  card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">calendar_month</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${challengeDisplayName()}${when ? ` · ${when}` : ''}</span>
        <span class="md-today-title">${title}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
    </div>
    <div class="md-mini-bar"><i style="width: ${pct}%;"></i></div>
    <div class="md-home-meta">Einheit ${next.sessionNum} von ${total} · ${next.duration}${gearCount ? ` · 🎒 ${gearCount} Dinge bereitlegen` : ''}</div>`;
  return due;
}

// Neuester Handicap-Index aus den Runden (z. B. aus Hole19 übernommen)
function latestRoundHcp() {
  const r = finishedRounds().find(x => typeof x.hi === 'number');
  return r ? { hi: r.hi, date: r.date } : null;
}

function adoptRoundHcp(event) {
  if (event) event.stopPropagation();
  const h = latestRoundHcp();
  if (!h) return;
  userHcp = h.hi;
  challengePromoOffset = 0;
  savePersistedState();
  showToast(`Handicap ${formatHcp(h.hi)} übernommen – Vorschläge und Spielvorgabe passen sich an.`, 3500);
  renderTodayShortcuts();
}

/* Score-Verlauf (v4.52.0): gemeinsame Datenbasis für Startseite und Rundenliste.
   Nur Runden ab 9 gespielten Löchern, über Par auf 18 Loch hochgerechnet – älteste zuerst. */
function scoreTrendSeries(rounds, limit = 10) {
  return rounds.map(r => {
    const st = computeRoundStats(r);
    return st.played >= 9 ? { v: (st.toPar / st.played) * 18, date: r.date, est: st.played < 18 } : null;
  }).filter(Boolean).slice(0, limit).reverse();
}

// Saubere Achsenteilung (1/2/5er-Schritte), mindestens 2 Schläge Spannweite
function scoreTrendScale(vals, maxTicks = 4) {
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 2) { const m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
  const raw = (hi - lo) / (maxTicks - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map(f => f * mag).find(x => x >= raw - 1e-9);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
  return { lo, hi, ticks };
}

function trendDayLabel(day) {
  const [, m, d] = day.split('-');
  return `${d}.${m}.`;
}

function gameSparkline(rounds) {
  const pts = scoreTrendSeries(rounds);
  if (pts.length < 3) return '';
  const vals = pts.map(p => p.v);
  const best = Math.min(...vals), worst = Math.max(...vals);
  const W = 132, H = 44, padL = 26, padR = 4, padY = 6;
  const span = Math.max(1, worst - best);
  const y = v => padY + ((v - best) / span) * (H - 2 * padY);
  const xy = pts.map((p, i) => [padL + (i * (W - padL - padR)) / (pts.length - 1), y(p.v)]);
  const d = xy.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${yy.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  const lbl = (v, yy) => `<text x="${padL - 4}" y="${yy.toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="9" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">${formatToPar(Math.round(v))}</text>`;
  const grid = (yy) => `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="var(--md-sys-color-outline-variant)" stroke-width="1" stroke-dasharray="2 3"/>`;
  return `<div class="md-game-spark-wrap">
    <svg class="md-game-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score-Verlauf der letzten ${pts.length} Runden, über Par auf 18 Loch: beste ${formatToPar(Math.round(best))}, schlechteste ${formatToPar(Math.round(worst))}, zuletzt ${formatToPar(Math.round(pts[pts.length - 1].v))}. Oben ist besser.">
      ${grid(padY)}${grid(H - padY)}${lbl(best, padY)}${lbl(worst, H - padY)}
      <path d="${d}" fill="none" stroke="var(--md-sys-color-primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3" fill="var(--md-sys-color-primary)"/>
    </svg>
    <span class="md-game-spark-cap">über Par · ${pts.length} Runden</span>
  </div>`;
}

function renderTodayRoundCard() {
  const card = document.getElementById('todayRoundCard');
  if (!card) return;
  const current = roundLoggedToday();
  const active = activeScoredRound();
  if (active) {
    const st = computeRoundStats(active);
    card.onclick = () => openRoundsPage('play');
    card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">sports_golf</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Runde läuft · ${escRound(active.course)}</span>
        <span class="md-today-title">Loch ${active.cur + 1} von ${active.holes}${st.played ? ` · ${st.strokes} Schläge (${formatToPar(st.toPar)})` : ''}</span>
      </span>
    </div>
    <div class="md-home-btns"><button type="button" class="md-filled-btn" onclick="event.stopPropagation(); openRoundsPage('play')"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Weiter scoren</span></button></div>`;
    return;
  }
  const done = finishedRounds();
  const quickLog = `<div class="md-game-quick"><span>Ohne Scorekarte eintragen:</span>${[9, 18].map(h => `<button type="button" class="md-text-btn ${current === h ? 'on' : ''}" onclick="event.stopPropagation(); logRound(${h})">${current === h ? '✓ ' : ''}${h} Loch</button>`).join('')}</div>`;
  const scoreBtn = `<button type="button" class="md-filled-btn" onclick="event.stopPropagation(); openRoundsPage('auto'); openNewRoundForm();"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Runde scoren</span></button>`;
  if (!done.length) {
    card.onclick = null;
    card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">scoreboard</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Runden & Scorekarte</span>
        <span class="md-today-title">Score deine erste Runde – die App zeigt dir danach Schnitt, Trend und dein größtes Score-Leck.</span>
      </span>
    </div>
    <div class="md-home-btns">${scoreBtn}</div>
    ${hcpEditorOpen ? hcpEditorHtml() : hcpRowHtml()}
    ${quickLog}`;
    return;
  }
  card.onclick = () => openRoundsPage('list');
  const last = done[0];
  const ls = computeRoundStats(last);
  const recent = done.slice(0, 10);
  const agg = computeRoundsAggregate(recent);
  const year = localDateKey().slice(0, 4);
  const full18 = (rs) => rs.filter(r => r.holes === 18 && r.h.every(x => x.s !== null)).map(r => computeRoundStats(r).strokes);
  const yearBest = full18(done.filter(r => r.date.startsWith(year)));
  const best = yearBest.length ? { v: Math.min(...yearBest), l: `Beste ${year}` } : (full18(done).length ? { v: Math.min(...full18(done)), l: 'Beste Runde' } : null);
  const hcpRound = latestRoundHcp();
  const hcpVal = typeof userHcp === 'number' ? formatHcp(userHcp) : hcpRound ? formatHcp(hcpRound.hi) : '–';
  const leak = findBiggestLeak(agg);
  const leakName = leak ? leak.title.split(' · ')[0] : '';
  const daysAgo = daysBetweenKeys(last.date, localDateKey());
  const when = daysAgo === 0 ? 'heute' : daysAgo === 1 ? 'gestern' : daysAgo < 60 ? `vor ${daysAgo} Tagen` : formatRoundDate(last.date);
  card.innerHTML = `
    <div class="md-game-head">
      <div class="md-game-last">
        <span class="md-today-label">Letzte Runde · ${when}</span>
        <span class="md-game-score">${ls.strokes}<small>${formatToPar(ls.toPar)}${ls.played < last.holes ? ` · ${ls.played} Loch` : ''}</small></span>
        <span class="md-home-meta md-game-course">${escRound(last.course)}</span>
      </div>
      ${gameSparkline(done)}
    </div>
    <div class="md-game-kpis">
      <div><b>${agg.toPar18 === null ? '–' : formatToPar(Math.round(agg.toPar18))}</b><span>Ø letzte ${recent.length}</span></div>
      <div><b>${best ? best.v : '–'}</b><span>${best ? best.l : 'Beste Runde'}</span></div>
      <button type="button" class="md-game-kpi-btn" onclick="openHcpEditor(event)" aria-label="Handicap-Index ${hcpVal === '–' ? 'eintragen' : `${hcpVal} ändern`}"><b>${hcpVal}</b><span>HCP-Index <span class="material-symbols-rounded" aria-hidden="true">edit</span></span></button>
    </div>
    ${hcpEditorOpen ? hcpEditorHtml() : ''}
    ${userHcp === null && hcpRound ? `<button type="button" class="md-game-hint" onclick="adoptRoundHcp(event)"><span class="material-symbols-rounded" aria-hidden="true">add_task</span><span>HCP ${formatHcp(hcpRound.hi)} aus deinen Runden als dein Handicap übernehmen</span></button>` : ''}
    ${leak && leak.key ? `<button type="button" class="md-game-hint" onclick="event.stopPropagation(); openDrillsForLeak('${leak.key}')"><span class="material-symbols-rounded" aria-hidden="true">${leak.icon}</span><span>Größtes Score-Leck: <strong>${escRound(leakName)}</strong> – passende Drills</span><span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></button>` : ''}
    <div class="md-home-btns">
      ${scoreBtn}
      <button type="button" class="md-tonal-btn" onclick="event.stopPropagation(); openRoundsPage('list')"><span class="material-symbols-rounded" style="font-size: 18px;">bar_chart</span><span>Alle ${done.length} Runden</span></button>
    </div>
    ${quickLog}`;
}

/* ========================================================================
   RUNDEN & SCORE-KARTE (v4.45.0)
   Eigenes Scoring direkt in der App – unabhängig von Drittanbietern (z. B. Hole19).
   Alle Daten bleiben lokal auf dem Gerät und sind im Backup enthalten.
   ======================================================================== */
let scoredRounds = [];   // { id, date, course, holes, status: 'active'|'done', cur, h: [{ par, s, p, fw, pen }] }
let savedCourses = [];   // { name, holes, pars: [] } – Pars werden für die nächste Runde übernommen
let roundsUi = { mode: 'auto', id: null, form: null };
const ROUNDS_MAX = 1000;
const COURSES_MAX = 30;
const DEFAULT_PARS_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];
// v4.55.0: Schlag ins Grün (Ergebnis) und Abstand zur Fahne beim ersten Putt (Stufen, Mitte in m)
const APPROACH_OPTS = [['green', 'Grün'], ['short', 'Kurz'], ['long', 'Lang'], ['left', 'Links'], ['right', 'Rechts']];
const APPROACH_KEYS = APPROACH_OPTS.map(o => o[0]);
const PUTT_DIST = [
  { label: '< 1', long: 'unter 1 m', mid: 0.7 },
  { label: '1–2', long: '1–2 m', mid: 1.5 },
  { label: '2–4', long: '2–4 m', mid: 3 },
  { label: '4–7', long: '4–7 m', mid: 5.5 },
  { label: '7–12', long: '7–12 m', mid: 9.5 },
  { label: '12+', long: 'über 12 m', mid: 15 }
];

function presetFor(name) {
  const n = cleanCourseName(name).toLowerCase().replace(/[.\-_]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  return COURSE_PRESETS.find(c => c.name.toLowerCase() === n || c.aliases.includes(n)) || null;
}

// Course Handicap nach WHS: HCP-Index × Slope/113 + (Course Rating − Par). Nur für 18-Loch-Runden mit Wertung.
function roundCourseHcp(r) {
  if (!r.tee || r.holes !== 18 || typeof r.hi !== 'number') return null;
  const par = r.h.reduce((a, x) => a + x.par, 0);
  return Math.round(r.hi * (r.tee.slope / 113) + (r.tee.cr - par));
}

// Vorgabeschläge auf einem Loch (Plus-Handicaps geben auf den leichtesten Löchern Schläge zurück)
function strokesReceived(ch, si) {
  if (ch === null || !si) return 0;
  if (ch >= 0) return Math.floor(ch / 18) + (si <= ch % 18 ? 1 : 0);
  const plus = -ch;
  return -(Math.floor(plus / 18) + (si > 18 - (plus % 18) ? 1 : 0));
}

function holeStableford(x, rec) {
  return x.s === null ? 0 : Math.max(0, 2 + x.par + rec - x.s);
}

// Score-Differential (Schätzung): angepasstes Brutto mit Netto-Doppelbogey (ohne HCP: max. Par + 5)
function roundDifferential(r) {
  if (!r.tee || r.holes !== 18 || r.h.some(x => x.s === null)) return null;
  const ch = roundCourseHcp(r);
  const ags = r.h.reduce((a, x, i) => {
    const cap = ch !== null && r.si ? x.par + 2 + strokesReceived(ch, r.si[i]) : x.par + 5;
    return a + Math.min(x.s, cap);
  }, 0);
  return { ags, diff: Math.round(((113 / r.tee.slope) * (ags - r.tee.cr)) * 10) / 10 };
}

function parseHcpInput(v) {
  const raw = String(v ?? '').trim().replace(',', '.');
  if (!raw) return null;
  const n = raw.startsWith('+') ? -Number(raw.slice(1)) : Number(raw);
  return sanitizeHcp(n) === 'none' ? null : sanitizeHcp(n);
}

function escRound(v) {
  return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function cleanCourseName(v) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
}

function sanitizeRoundInt(v, min, max) {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

function sanitizeScoredRounds(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const ids = new Set();
  raw.forEach(r => {
    if (!isPlainObject(r) || typeof r.id !== 'string' || !/^r[a-z0-9]{1,24}$/.test(r.id) || ids.has(r.id)) return;
    if (!isValidIsoDate(r.date) || (r.holes !== 9 && r.holes !== 18) || !Array.isArray(r.h)) return;
    const h = [];
    for (let i = 0; i < r.holes; i++) {
      const x = isPlainObject(r.h[i]) ? r.h[i] : {};
      const s = sanitizeRoundInt(x.s, 1, 20);
      const p = sanitizeRoundInt(x.p, 0, 10);
      h.push({
        par: sanitizeRoundInt(x.par, 3, 6) || DEFAULT_PARS_18[i],
        s,
        p: p !== null && s !== null && p > s ? s : p,
        fw: ['hit', 'left', 'right'].includes(x.fw) ? x.fw : null,
        pen: sanitizeRoundInt(x.pen, 0, 10) || 0,
        sand: sanitizeRoundInt(x.sand, 0, 10),
        ap: APPROACH_KEYS.includes(x.ap) ? x.ap : null,
        d1: sanitizeRoundInt(x.d1, 0, PUTT_DIST.length - 1),
        cl: typeof x.cl === 'string' ? (cleanCourseName(x.cl).slice(0, 30) || null) : null
      });
    }
    ids.add(r.id);
    out.push({
      id: r.id,
      date: r.date,
      course: cleanCourseName(r.course),
      holes: r.holes,
      status: r.status === 'active' ? 'active' : 'done',
      cur: sanitizeRoundInt(r.cur, 0, r.holes - 1) || 0,
      h,
      ...sanitizeRoundCourseInfo(r)
    });
  });
  // Höchstens eine laufende Runde (die zuletzt angelegte bleibt offen)
  let activeSeen = false;
  out.forEach(r => { if (r.status === 'active') { if (activeSeen) r.status = 'done'; activeSeen = true; } });
  return out.slice(0, ROUNDS_MAX);
}

function sanitizeRoundCourseInfo(r) {
  const out = { tee: null, si: null, len: null, hi: null };
  const arr = (a, min, max) => Array.isArray(a) && a.length === r.holes && a.every(v => sanitizeRoundInt(v, min, max) !== null) ? a.map(Number) : null;
  out.si = arr(r.si, 1, 18);
  out.len = arr(r.len, 30, 800);
  if (isPlainObject(r.tee)) {
    const cr = Number(r.tee.cr), slope = Number(r.tee.slope);
    if (Number.isFinite(cr) && cr >= 50 && cr <= 85 && Number.isInteger(slope) && slope >= 55 && slope <= 155) {
      out.tee = { label: cleanCourseName(r.tee.label).slice(0, 24), cr: Math.round(cr * 10) / 10, slope };
    }
  }
  const hi = typeof r.hi === 'number' ? sanitizeHcp(r.hi) : null;
  out.hi = typeof hi === 'number' ? hi : null;
  // Importierte Runden (v4.49.0): Herkunft und Rundensummen, falls Werte pro Loch fehlen
  out.src = r.src === 'hole19' ? 'hole19' : null;
  if (isPlainObject(r.ext)) {
    const ext = {
      putts: sanitizeRoundInt(r.ext.putts, 0, 200),
      fwPct: sanitizeRoundInt(r.ext.fwPct, 0, 100),
      girPct: sanitizeRoundInt(r.ext.girPct, 0, 100)
    };
    if (ext.putts !== null || ext.fwPct !== null || ext.girPct !== null) out.ext = ext;
  }
  return out;
}

function sanitizeSavedCourses(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(c => {
    if (!isPlainObject(c)) return;
    const name = cleanCourseName(c.name);
    if (!name || (c.holes !== 9 && c.holes !== 18) || !Array.isArray(c.pars) || c.pars.length !== c.holes) return;
    if (out.some(x => x.name.toLowerCase() === name.toLowerCase() && x.holes === c.holes)) return;
    out.push({ name, holes: c.holes, pars: c.pars.map((p, i) => sanitizeRoundInt(p, 3, 6) || DEFAULT_PARS_18[i]) });
  });
  return out.slice(0, COURSES_MAX);
}

function activeScoredRound() {
  return scoredRounds.find(r => r.status === 'active') || null;
}

function finishedRounds() {
  return scoredRounds.filter(r => r.status === 'done' && r.h.some(x => x.s !== null))
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

function formatToPar(n) {
  if (n === 0) return '±0';
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

function formatDec(n, digits = 1) {
  return n.toFixed(digits).replace('.', ',');
}

function formatRoundDate(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
}

function scoreClass(s, par) {
  if (s === null) return '';
  const d = s - par;
  if (d <= -2) return 'eagle';
  if (d === -1) return 'birdie';
  if (d === 1) return 'bogey';
  if (d >= 2) return 'double';
  return '';
}

function scoreName(s, par) {
  const d = s - par;
  if (s === 1) return 'Hole in One!';
  if (d <= -3) return 'Albatros';
  if (d === -2) return 'Eagle';
  if (d === -1) return 'Birdie';
  if (d === 0) return 'Par';
  if (d === 1) return 'Bogey';
  if (d === 2) return 'Doppelbogey';
  return `+${d}`;
}

function holeHitGir(x) {
  return x.s !== null && x.p !== null && x.s - x.p <= x.par - 2;
}

function computeRoundStats(r) {
  const st = { played: 0, strokes: 0, par: 0, toPar: 0, putts: 0, puttHoles: 0, fwHoles: 0, fwHit: 0, fwLeft: 0, fwRight: 0, girHoles: 0, gir: 0, pen: 0, eagles: 0, birdies: 0, pars: 0, bogeys: 0, doubles: 0, scrambleTry: 0, scrambleOk: 0, udOk: 0, threePutts: 0,
    sandHoles: 0, sand: 0, sandTry: 0, sandOk: 0, apHoles: 0, ap: { green: 0, short: 0, long: 0, left: 0, right: 0 }, d1Holes: 0, d1Sum: 0, d1: PUTT_DIST.map(() => ({ n: 0, one: 0, three: 0 })) };
  r.h.forEach(x => {
    if (x.s === null) return;
    st.played++;
    st.strokes += x.s;
    st.par += x.par;
    st.pen += x.pen;
    const d = x.s - x.par;
    if (d <= -2) st.eagles++; else if (d === -1) st.birdies++; else if (d === 0) st.pars++; else if (d === 1) st.bogeys++; else st.doubles++;
    if (x.p !== null) {
      st.putts += x.p;
      st.puttHoles++;
      if (x.p >= 3) st.threePutts++;
      st.girHoles++;
      if (holeHitGir(x)) st.gir++;
      else {
        // Scrambling = Grün verfehlt, trotzdem Par oder besser; Up & Down = Grün verfehlt, danach höchstens 1 Putt
        st.scrambleTry++;
        if (d <= 0) st.scrambleOk++;
        if (x.p <= 1) st.udOk++;
      }
    }
    if (x.par >= 4 && x.fw) {
      st.fwHoles++;
      if (x.fw === 'hit') st.fwHit++; else if (x.fw === 'left') st.fwLeft++; else st.fwRight++;
    }
    // Sandschläge: Sand Save = nach mindestens einem Bunkerschlag noch Par oder besser
    if (typeof x.sand === 'number') {
      st.sandHoles++;
      st.sand += x.sand;
      if (x.sand > 0) { st.sandTry++; if (d <= 0) st.sandOk++; }
    }
    if (x.ap) { st.apHoles++; st.ap[x.ap]++; }
    // Erster Putt: nur mit eingetragenen Putts (mind. 1) aussagekräftig
    if (typeof x.d1 === 'number' && x.p !== null && x.p >= 1) {
      st.d1Holes++;
      st.d1Sum += PUTT_DIST[x.d1].mid;
      const b = st.d1[x.d1];
      b.n++;
      if (x.p === 1) b.one++;
      if (x.p >= 3) b.three++;
    }
  });
  st.toPar = st.strokes - st.par;
  // Importierte Runden: Rundensummen verwenden, wenn Werte pro Loch fehlen
  if (r.ext && st.played) {
    if (!st.puttHoles && r.ext.putts !== null) { st.putts = r.ext.putts; st.puttHoles = st.played; }
    if (!st.fwHoles && r.ext.fwPct !== null) {
      st.fwHoles = r.h.filter(x => x.s !== null && x.par >= 4).length;
      st.fwHit = Math.round((r.ext.fwPct / 100) * st.fwHoles);
    }
    if (!st.girHoles && r.ext.girPct !== null) { st.girHoles = st.played; st.gir = Math.round((r.ext.girPct / 100) * st.played); }
  }
  return st;
}

// Kennzahlen über die letzten Runden, hochgerechnet auf 18 Loch
function computeRoundsAggregate(rounds) {
  const sum = { rounds: rounds.length, played: 0, toPar: 0, putts: 0, puttHoles: 0, fwHoles: 0, fwHit: 0, girHoles: 0, gir: 0, pen: 0, doubles: 0, threePutts: 0, scrambleTry: 0, scrambleOk: 0, udOk: 0, sandHoles: 0, sand: 0, sandTry: 0, sandOk: 0, apHoles: 0, d1Holes: 0, d1Sum: 0 };
  const ap = { green: 0, short: 0, long: 0, left: 0, right: 0 };
  const d1 = PUTT_DIST.map(() => ({ n: 0, one: 0, three: 0 }));
  rounds.forEach(r => {
    const st = computeRoundStats(r);
    Object.keys(sum).forEach(k => { if (k !== 'rounds') sum[k] += st[k]; });
    APPROACH_KEYS.forEach(k => { ap[k] += st.ap[k]; });
    st.d1.forEach((b, i) => { d1[i].n += b.n; d1[i].one += b.one; d1[i].three += b.three; });
  });
  const per18 = (v, n) => (n ? (v / n) * 18 : null);
  return {
    rounds: sum.rounds,
    holes: sum.played,
    toPar18: per18(sum.toPar, sum.played),
    putts18: per18(sum.putts, sum.puttHoles),
    threePutts18: per18(sum.threePutts, sum.puttHoles),
    fwPct: sum.fwHoles ? (sum.fwHit / sum.fwHoles) * 100 : null,
    girPct: sum.girHoles ? (sum.gir / sum.girHoles) * 100 : null,
    pen18: per18(sum.pen, sum.played),
    doubles18: per18(sum.doubles, sum.played),
    scrambleTry: sum.scrambleTry,
    scrambleOk: sum.scrambleOk,
    udOk: sum.udOk,
    scramblePct: sum.scrambleTry ? (sum.scrambleOk / sum.scrambleTry) * 100 : null,
    udPct: sum.scrambleTry ? (sum.udOk / sum.scrambleTry) * 100 : null,
    sandHoles: sum.sandHoles,
    sand18: per18(sum.sand, sum.sandHoles),
    sandTry: sum.sandTry,
    sandOk: sum.sandOk,
    apHoles: sum.apHoles,
    ap,
    d1Holes: sum.d1Holes,
    d1Avg: sum.d1Holes ? sum.d1Sum / sum.d1Holes : null,
    d1
  };
}

/* Schläger für den Schlag ins Grün (v4.56.0): aus „Mein Bag“ (ohne Putter), sonst Standard-Satz.
   Gespeichert wird der Name, damit die Auswertung auch nach Änderungen am Bag stimmt. */
const APPROACH_DEFAULT_CLUBS = ['w3', 'w5', 'h4', 'i5', 'i6', 'i7', 'i8', 'i9', 'pw', 'gw', 'sw', 'lw'];
const CLUB_SHORT = { driver: 'Dr', w3: 'H3', w5: 'H5', w7: 'H7', h2: 'Hy2', h3: 'Hy3', h4: 'Hy4', h5: 'Hy5', i2: 'E2', i3: 'E3', i4: 'E4', i5: 'E5', i6: 'E6', i7: 'E7', i8: 'E8', i9: 'E9', pw: 'PW', gw: 'GW', sw: 'SW', lw: 'LW' };

function approachClubOptions(current) {
  const names = myBag.length
    ? sortedBag().filter(c => c.key !== 'putter').map(c => c.name)
    : APPROACH_DEFAULT_CLUBS.map(k => bagCatalogOf(k).name);
  if (current && !names.includes(current)) names.push(current);
  return names;
}

function clubShort(name) {
  const cat = BAG_CATALOG.find(c => c.name === name);
  if (cat && CLUB_SHORT[cat.key]) return CLUB_SHORT[cat.key];
  return name.length > 7 ? `${name.slice(0, 6)}…` : name;
}

function clubOrder(name) {
  const i = BAG_CATALOG.findIndex(c => c.name === name);
  if (i >= 0) return i;
  const own = myBag.find(c => c.name === name);
  const ref = own ? (own.max ?? own.min) : null;
  if (ref === null || ref === undefined) return BAG_CATALOG.length;
  const j = BAG_CATALOG.findIndex(x => x.max !== null && x.max < ref);
  return (j < 0 ? BAG_CATALOG.length - 1 : j) - 0.5;
}

// Genauigkeit je Schläger: Grün getroffen, Abstand zur Fahne (erster Putt nach getroffenem Grün), Fehlschläge
function clubApproachStats(rounds) {
  const map = new Map();
  rounds.forEach(r => r.h.forEach(x => {
    if (!x.cl || x.s === null) return;
    const e = map.get(x.cl) || { name: x.cl, n: 0, withResult: 0, green: 0, prox: [], miss: { short: 0, long: 0, left: 0, right: 0 } };
    e.n++;
    const onGreen = x.ap ? x.ap === 'green' : (x.p !== null ? holeHitGir(x) : null);
    if (onGreen !== null) { e.withResult++; if (onGreen) e.green++; }
    if (x.ap && x.ap !== 'green') e.miss[x.ap]++;
    if (onGreen && typeof x.d1 === 'number' && x.p !== null && x.p >= 1) e.prox.push(PUTT_DIST[x.d1].mid);
    map.set(x.cl, e);
  }));
  return [...map.values()].sort((a, b) => clubOrder(a.name) - clubOrder(b.name));
}

function clubApproachHtml(rounds, scopeLabel) {
  const list = clubApproachStats(rounds);
  if (!list.length) return '';
  const missLabel = { short: 'kurz', long: 'lang', left: 'links', right: 'rechts' };
  const rows = list.map(e => {
    const pct = e.withResult ? Math.round((e.green / e.withResult) * 100) : null;
    const prox = e.prox.length ? e.prox.reduce((a, b) => a + b, 0) / e.prox.length : null;
    const missTotal = Object.values(e.miss).reduce((a, b) => a + b, 0);
    const maxMiss = Math.max(...Object.values(e.miss));
    const topMisses = missTotal ? Object.keys(e.miss).filter(k => e.miss[k] === maxMiss) : [];
    return `<div class="sc-club-row">
      <span class="sc-club-name"><strong>${escRound(e.name)}</strong><span>${e.n} ${e.n === 1 ? 'Schlag' : 'Schläge'}${topMisses.length ? ` · meist ${topMisses.map(k => missLabel[k]).join('/')} (${maxMiss}×)` : ''}</span></span>
      <span class="sc-club-val"><b>${pct === null ? '–' : `${pct} %`}</b><span>Grün</span></span>
      <span class="sc-club-val"><b>${prox === null ? '–' : `${formatDec(prox)} m`}</b><span>Ø zur Fahne</span></span>
    </div>
    ${pct !== null ? `<div class="sc-club-bar" aria-hidden="true"><i style="width: ${pct}%;"></i></div>` : ''}`;
  }).join('');
  return `<div class="sc-sg">
    <div class="sc-sg-head"><strong>Schläger ins Grün</strong><span>${scopeLabel}</span></div>
    ${rows}
    <span class="sc-hint">Ø zur Fahne = Abstand beim ersten Putt, wenn der Schlag das Grün getroffen hat (Mitte der gewählten Stufe). Aussagekräftig ab etwa 5 Schlägen pro Schläger.</span>
  </div>`;
}

// Häufigster Fehlschlag ins Grün (ab 4 verfehlten Grüns, mindestens 40 % der Fehlschläge)
function approachMissPattern(agg) {
  const misses = APPROACH_KEYS.filter(k => k !== 'green');
  const total = misses.reduce((a, k) => a + agg.ap[k], 0);
  if (total < 4) return null;
  const top = misses.reduce((a, k) => (agg.ap[k] > agg.ap[a] ? k : a));
  const pct = Math.round((agg.ap[top] / total) * 100);
  if (pct < 40) return null;
  return { key: top, label: APPROACH_OPTS.find(o => o[0] === top)[1], pct };
}

// Auswertung Sand, Schlag ins Grün und erster Putt (Rundenliste)
function shortGameStatsHtml(agg, allRounds) {
  const parts = [];
  const clubs = allRounds ? clubApproachHtml(allRounds, `alle ${allRounds.length} Runden`) : '';
  if (clubs) parts.push(clubs);
  if (agg.apHoles) {
    const total = agg.apHoles;
    const pct = k => Math.round((agg.ap[k] / total) * 100);
    const miss = approachMissPattern(agg);
    parts.push(`<div class="sc-sg">
      <div class="sc-sg-head"><strong>Schlag ins Grün</strong><span>${agg.ap.green} von ${total} getroffen · ${pct('green')} %</span></div>
      <div class="sc-ap-bar" role="img" aria-label="${APPROACH_OPTS.map(([k, l]) => `${l} ${pct(k)} %`).join(', ')}">
        ${APPROACH_OPTS.filter(([k]) => agg.ap[k]).map(([k]) => `<i class="ap-${k}" style="width: ${(agg.ap[k] / total) * 100}%;"></i>`).join('')}
      </div>
      <div class="sc-ap-legend">${APPROACH_OPTS.map(([k, l]) => `<span><i class="ap-${k}"></i>${l} ${agg.ap[k]}×</span>`).join('')}</div>
      ${miss ? `<span class="sc-hint">Meist verfehlt: <strong>${miss.label.toLowerCase()}</strong> (${miss.pct} % der Fehlschläge)</span>` : ''}
    </div>`);
  }
  if (agg.sandHoles) {
    parts.push(`<div class="sc-sg">
      <div class="sc-sg-head"><strong>Bunker</strong><span>${agg.sandHoles} Loch erfasst</span></div>
      <div class="sc-kpis">
        <div class="sc-kpi"><b>${formatDec(agg.sand18)}</b><span>Sandschläge / 18 Loch</span></div>
        <div class="sc-kpi"><b>${agg.sandTry ? `${Math.round((agg.sandOk / agg.sandTry) * 100)} %` : '–'}</b><span>Sand Save${agg.sandTry ? ` (${agg.sandOk}/${agg.sandTry})` : ''}</span></div>
      </div>
      <span class="sc-hint">Sand Save = nach einem Bunkerschlag trotzdem Par oder besser.</span>
    </div>`);
  }
  if (agg.d1Holes) {
    const rows = PUTT_DIST.map((b, i) => ({ b, x: agg.d1[i] })).filter(({ x }) => x.n);
    parts.push(`<div class="sc-sg">
      <div class="sc-sg-head"><strong>Abstand zur Fahne · erster Putt</strong><span>Ø ca. ${formatDec(agg.d1Avg)} m · ${agg.d1Holes} Grüns</span></div>
      <div class="sc-table-wrap"><table class="sc-table sc-d1-table">
        <tr><th>Abstand</th><th>Grüns</th><th>1-Putt</th><th>3-Putt</th></tr>
        ${rows.map(({ b, x }) => `<tr><td>${b.long}</td><td>${x.n}</td><td>${Math.round((x.one / x.n) * 100)} %</td><td>${Math.round((x.three / x.n) * 100)} %</td></tr>`).join('')}
      </table></div>
    </div>`);
  }
  if (!parts.length) return '';
  return `<div class="md-today-label" style="margin-top: 0.2rem;">Annäherung, Bunker & Putten</div>${parts.join('')}`;
}

/* Größtes Score-Leck: grobe Schätzung, wie viele Schläge pro 18 Loch jeder Bereich
   gegenüber typischen Werten deines Score-Niveaus kostet. */
function findBiggestLeak(agg) {
  if (agg.holes < 9 || agg.toPar18 === null) return null;
  const X = Math.max(0, agg.toPar18);
  const leaks = [];
  if (agg.putts18 !== null) {
    const exp = 29.5 + 0.18 * X;
    leaks.push({ key: 'putting', cost: agg.putts18 - exp, icon: 'flag',
      text: `Ø ${formatDec(agg.putts18)} Putts pro 18 Loch – auf deinem Niveau sind etwa ${formatDec(exp)} typisch. Tempo-Kontrolle aus 6–10 m und kurze Putts bis 1,5 m sparen hier am meisten.` });
  }
  if (agg.girPct !== null) {
    const exp = Math.max(5, 67 - 1.5 * X);
    const miss = approachMissPattern(agg);
    leaks.push({ key: 'irons', cost: ((exp - agg.girPct) / 100) * 18 * 0.3, icon: 'golf_course',
      text: `Grüns in Regulation: ${Math.round(agg.girPct)} % (typisch ≈ ${Math.round(exp)} %). ${miss ? `Deine Schläge ins Grün gehen meist ${miss.label.toLowerCase()} daneben (${miss.pct} % der Fehlschläge)${miss.key === 'short' ? ' – im Zweifel einen Schläger mehr nehmen' : ''}. ` : ''}Saubere Eisen-Kontakte und die richtige Schlägerwahl bringen dich öfter aufs Grün.` });
  }
  if (agg.fwPct !== null) {
    const exp = Math.max(30, 62 - 0.6 * X);
    leaks.push({ key: 'driver', cost: ((exp - agg.fwPct) / 100) * 14 * 0.25, icon: 'sports_golf',
      text: `Fairways getroffen: ${Math.round(agg.fwPct)} % (typisch ≈ ${Math.round(exp)} %). Ein verlässlicher Abschlag – notfalls mit Holz 3 oder Hybrid – hält dich im Spiel.` });
  }
  if (agg.pen18 !== null) {
    const exp = 0.3 + 0.07 * X;
    leaks.push({ key: 'warmup', cost: agg.pen18 - exp, icon: 'warning',
      text: `Ø ${formatDec(agg.pen18)} Strafschläge pro 18 Loch (typisch ≈ ${formatDec(exp)}). Kluges Platzmanagement – sichere Ziele, Wasser und Aus meiden – spart sofort Schläge.` });
  }
  const top = leaks.sort((a, b) => b.cost - a.cost)[0];
  if (!top || top.cost < 0.4) {
    return { key: 'wedges', icon: 'thumb_up', title: 'Ausgeglichenes Spiel',
      text: 'Kein Bereich fällt deutlich ab. Der schnellste Weg zu besseren Scores ist jetzt das Kurzspiel: Wedges aus 30–80 m nah an die Fahne.' };
  }
  const titles = { putting: 'Putten', irons: 'Annäherung mit Eisen', driver: 'Abschlag', warmup: 'Strafschläge & Platzmanagement' };
  return { ...top, title: `${titles[top.key]} · geschätzt ca. ${formatDec(top.cost)} Schläge pro Runde` };
}

/* --- Runde als Training gutschreiben (Golf-Form, XP, Serie) --- */
function roundCreditHoles(r) {
  const played = r.h.filter(x => x.s !== null).length;
  if (played >= 18) return 18;
  if (played >= 9) return 9;
  return null;
}

function syncRoundCreditForDay(day, keepManual) {
  const fromScores = scoredRounds
    .filter(r => r.status === 'done' && r.date === day)
    .reduce((best, r) => Math.max(best, roundCreditHoles(r) || 0), 0);
  const manual = hasRepOn('round', '18', day) ? 18 : hasRepOn('round', '9', day) ? 9 : 0;
  const credit = keepManual ? Math.max(fromScores, manual) : fromScores;
  if (credit === manual) return;
  [9, 18].forEach(h => { removeRep('round', String(h), day); removeActivityEvent(`round-${h}@${day}`); });
  if (!credit) return;
  addRep('round', String(credit), day);
  recordActivityEvent(`round-${credit}@${day}`, 'round', `Golfrunde gespielt: ${credit} Loch`, 'Mit Scorekarte erfasst', credit === 18 ? 240 : 120);
  if (day !== localDateKey()) {
    const [y, m, d] = day.split('-').map(Number);
    const entry = activityLog.find(a => a.refId === `round-${credit}@${day}`);
    if (entry) entry.timestamp = new Date(y, m - 1, d, 12, 0, 0).toISOString();
  }
}

/* --- Aktionen --- */
function openRoundsPage(mode) {
  roundsUi = { mode: mode || 'auto', id: null, form: null };
  switchMainTab('rounds');
}

function setRoundsMode(mode, id) {
  roundsUi.mode = mode;
  roundsUi.id = id || null;
  renderRoundsView();
  window.scrollTo(0, 0);
}

function openNewRoundForm() {
  if (activeScoredRound()) { setRoundsMode('play'); return; }
  const last = finishedRounds()[0];
  roundsUi.form = { date: localDateKey(), course: last ? last.course : '', holes: last ? last.holes : 18, tee: 'gelb', gender: 'm', hi: typeof userHcp === 'number' ? formatHcp(userHcp) : '' };
  setRoundsMode('new');
}

function updateNewRoundForm(field, value) {
  if (!roundsUi.form) return;
  if (field === 'holes') { roundsUi.form.holes = value === 9 ? 9 : 18; renderRoundsView(); return; }
  const hadPreset = !!presetFor(roundsUi.form.course);
  roundsUi.form[field] = value;
  if (field === 'tee' || field === 'gender' || field === 'pickPreset') {
    if (field === 'pickPreset') roundsUi.form.course = value;
    renderRoundsView();
    return;
  }
  if (field === 'course') {
    if (hadPreset !== !!presetFor(value)) {
      // Abschlag-Auswahl ein-/ausblenden, Fokus im Feld behalten
      renderRoundsView();
      const inp = document.getElementById('scCourseInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      return;
    }
    const hint = document.getElementById('scCourseHint');
    if (hint) hint.innerHTML = newRoundCourseHint();
  }
  if (field === 'hi') {
    const hint = document.getElementById('scCourseHint');
    if (hint) hint.innerHTML = newRoundCourseHint();
  }
}

function courseFor(name, holes) {
  const n = cleanCourseName(name).toLowerCase();
  return n ? savedCourses.find(c => c.name.toLowerCase() === n && c.holes === holes) || null : null;
}

// Pars, Hcp-Reihenfolge und Längen eines hinterlegten Platzes für 9 oder 18 Loch
function presetLayout(preset, holes, tee) {
  if (preset.loop9) {
    const two = holes === 18;
    return {
      pars: two ? [...preset.pars, ...preset.pars] : preset.pars.slice(),
      si: two ? preset.si18.slice() : preset.si.slice(),
      len: tee ? (two ? [...tee.len, ...tee.len] : tee.len.slice()) : null
    };
  }
  return { pars: preset.pars.slice(0, holes), si: preset.si.slice(0, holes), len: tee ? tee.len.slice(0, holes) : null };
}

function presetTeeOf(preset, f) {
  const tee = preset.tees.find(t => t.key === f.tee) || preset.tees.find(t => t.key === 'gelb') || preset.tees[0];
  const rating = f.gender === 'w' && tee.w ? tee.w : tee.m;
  return { tee, rating, women: f.gender === 'w' && !!tee.w };
}

function newRoundCourseHint() {
  const f = roundsUi.form;
  const preset = presetFor(f.course);
  if (preset) {
    const { tee, rating } = presetTeeOf(preset, f);
    const lay = presetLayout(preset, f.holes, tee);
    const par = lay.pars.reduce((a, b) => a + b, 0);
    if (f.holes !== 18) return `<span class="material-symbols-rounded" style="font-size: 16px; vertical-align: -3px;">verified</span> ${preset.name}: ${preset.loop9 ? '9 Loch' : 'Loch 1–9'}, Par ${par}, mit Hcp und Längen je Loch. ${preset.loop9 ? 'Für Spielvorgabe und Stableford wähle 18 Loch (2 Runden).' : 'Course Handicap und Stableford gibt es bei 18 Loch.'}`;
    const hi = parseHcpInput(f.hi);
    const total = lay.len.reduce((a, b) => a + b, 0);
    const ch = typeof hi === 'number' ? Math.round(hi * (rating.slope / 113) + (rating.cr - par)) : null;
    return `<span class="material-symbols-rounded" style="font-size: 16px; vertical-align: -3px;">verified</span> ${preset.name} · ${tee.label}${preset.loop9 ? ' · 2 Runden' : ''}: Par ${par}, ${total.toLocaleString('de-DE')} m, CR ${formatDec(rating.cr)} / Slope ${rating.slope}.`
      + (ch !== null ? ` <strong>Deine Spielvorgabe: ${ch < 0 ? `+${-ch}` : ch} Schläge</strong> – die App rechnet Stableford-Punkte mit.` : ' Mit deinem Handicap-Index rechnet die App Spielvorgabe und Stableford-Punkte aus.');
  }
  const c = courseFor(f.course, f.holes);
  const pars = c ? c.pars : DEFAULT_PARS_18.slice(0, f.holes);
  const total = pars.reduce((a, b) => a + b, 0);
  return c
    ? `<span class="material-symbols-rounded" style="font-size: 16px; vertical-align: -3px;">check_circle</span> Bekannter Platz – Pars vom letzten Mal (Par ${total}).`
    : `Standard-Pars (Par ${total}). Du kannst das Par an jedem Loch mit einem Tipp ändern – beim nächsten Mal merkt sich die App den Platz.`;
}

function startScoredRound() {
  const f = roundsUi.form;
  if (!f) return;
  const date = isValidIsoDate(f.date) && f.date <= localDateKey() ? f.date : localDateKey();
  const preset = presetFor(f.course);
  const course = preset ? preset.name : cleanCourseName(f.course);
  const c = courseFor(course, f.holes);
  const presetTee = preset ? presetTeeOf(preset, f) : null;
  const lay = preset ? presetLayout(preset, f.holes, presetTee.tee) : null;
  const pars = lay ? lay.pars : c ? c.pars.slice() : DEFAULT_PARS_18.slice(0, f.holes);
  let info = { tee: null, si: null, len: null, hi: null };
  if (preset) {
    const { tee, rating, women } = presetTee;
    info = {
      tee: f.holes === 18 ? { label: `${tee.label}${women ? ' (Damen)' : ''}`, cr: rating.cr, slope: rating.slope } : null,
      si: lay.si,
      len: lay.len,
      hi: parseHcpInput(f.hi)
    };
    if (f.holes !== 18) info.tee = null;
  }
  scoredRounds.unshift({
    ...info,
    id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    date,
    course: course || 'Golfrunde',
    holes: f.holes,
    status: 'active',
    cur: 0,
    h: pars.map(par => ({ par, s: null, p: null, fw: null, pen: 0, sand: null, ap: null, d1: null, cl: null }))
  });
  scoredRounds = scoredRounds.slice(0, ROUNDS_MAX);
  savePersistedState();
  roundsUi.form = null;
  setRoundsMode('play');
  updateMenuBadges();
  renderTodayRoundCard();
}

function editHole(field, value) {
  const r = activeScoredRound();
  if (!r) return;
  const x = r.h[r.cur];
  if (field === 'par') {
    x.par = value;
  } else if (field === 's') {
    x.s = Math.max(1, Math.min(20, value));
    if (x.p !== null && x.p > x.s) x.p = x.s;
  } else if (field === 'sStep') {
    x.s = x.s === null ? (value > 0 ? x.par : x.par - 1) : Math.max(1, Math.min(20, x.s + value));
    if (x.p !== null && x.p > x.s) x.p = x.s;
  } else if (field === 'pStep') {
    x.p = x.p === null ? (value > 0 ? 2 : 1) : Math.max(0, Math.min(10, x.p + value));
    if (x.s !== null && x.p > x.s) x.p = x.s;
  } else if (field === 'fw') {
    x.fw = x.fw === value ? null : value;
  } else if (field === 'pen') {
    x.pen = Math.max(0, Math.min(10, x.pen + value));
  } else if (field === 'sand') {
    x.sand = x.sand === null || x.sand === undefined ? (value > 0 ? 1 : 0) : Math.max(0, Math.min(10, x.sand + value));
  } else if (field === 'ap') {
    x.ap = x.ap === value ? null : value;
  } else if (field === 'd1') {
    x.d1 = x.d1 === value ? null : value;
  } else if (field === 'clIdx') {
    const name = approachClubOptions(x.cl)[value];
    if (name) x.cl = x.cl === name ? null : name;
  }
  savePersistedState();
  renderRoundsView();
}

function goToHole(i) {
  const r = activeScoredRound();
  if (!r) return;
  r.cur = Math.max(0, Math.min(r.holes - 1, i));
  savePersistedState();
  renderRoundsView();
}

function finishScoredRound() {
  const r = activeScoredRound();
  if (!r) return;
  const played = r.h.filter(x => x.s !== null).length;
  if (!played) { showToast('Trag zuerst die Schläge für mindestens ein Loch ein.'); return; }
  if (played < r.holes && !window.confirm(`Erst ${played} von ${r.holes} Löchern eingetragen.\n\nRunde trotzdem beenden? Gewertet werden nur die gespielten Löcher.`)) return;
  withXpFeedback(() => {
    r.status = 'done';
    // Platz mit seinen Pars merken
    const name = cleanCourseName(r.course);
    if (name && name !== 'Golfrunde') {
      savedCourses = [{ name, holes: r.holes, pars: r.h.map(x => x.par) }, ...savedCourses.filter(c => !(c.name.toLowerCase() === name.toLowerCase() && c.holes === r.holes))].slice(0, COURSES_MAX);
    }
    syncRoundCreditForDay(r.date, true);
    savePersistedState();
  }, () => {
    const st = computeRoundStats(r);
    return `Runde gespeichert: ${st.strokes} Schläge (${formatToPar(st.toPar)}) ⛳`;
  });
  updateMenuBadges();
  renderTodayShortcuts();
  setRoundsMode('detail', r.id);
}

function discardActiveRound() {
  const r = activeScoredRound();
  if (!r) return;
  if (!window.confirm('Laufende Runde verwerfen? Alle eingetragenen Löcher gehen verloren.')) return;
  scoredRounds = scoredRounds.filter(x => x !== r);
  savePersistedState();
  showToast('Runde verworfen.');
  updateMenuBadges();
  renderTodayRoundCard();
  setRoundsMode('list');
}

function reopenScoredRound(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  if (activeScoredRound()) { showToast('Beende zuerst die laufende Runde.'); return; }
  r.status = 'active';
  r.cur = Math.max(0, r.h.findIndex(x => x.s === null));
  if (r.h.every(x => x.s !== null)) r.cur = 0;
  syncRoundCreditForDay(r.date, false);
  savePersistedState();
  renderTodayShortcuts();
  setRoundsMode('play');
}

function deleteScoredRound(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  if (!window.confirm(`Runde „${r.course}“ vom ${formatRoundDate(r.date)} löschen?\n\nDas kann nicht rückgängig gemacht werden.`)) return;
  scoredRounds = scoredRounds.filter(x => x !== r);
  syncRoundCreditForDay(r.date, false);
  savePersistedState();
  showToast('Runde gelöscht.');
  updateMenuBadges();
  renderTodayShortcuts();
  setRoundsMode('list');
}

function roundShareText(r) {
  const st = computeRoundStats(r);
  const lines = [
    `⛳ ${r.course} · ${formatRoundDate(r.date)}`,
    `${st.strokes} Schläge (${formatToPar(st.toPar)}) über ${st.played} Loch`,
    st.puttHoles ? `Putts: ${st.putts}` : '',
    st.fwHoles ? `Fairways: ${st.fwHit}/${st.fwHoles}` : '',
    st.girHoles ? `Grüns in Regulation: ${st.gir}/${st.girHoles}` : '',
    st.scrambleTry ? `Up & Down: ${st.udOk}/${st.scrambleTry} · Scrambling: ${st.scrambleOk}/${st.scrambleTry}` : '',
    st.sandTry ? `Sand Saves: ${st.sandOk}/${st.sandTry}` : '',
    st.birdies + st.eagles ? `Birdies oder besser: ${st.birdies + st.eagles}` : '',
    '— Golf Pocket Trainer'
  ];
  return lines.filter(Boolean).join('\n');
}

async function shareScoredRound(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  const text = roundShareText(r);
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast('Ergebnis kopiert – einfach einfügen.');
  } catch (e) {
    showToast('Teilen ist auf diesem Gerät nicht möglich.');
  }
}

/* --- Darstellung --- */
function scorecardTableHtml(r, highlight) {
  const block = (from, to, label, withTotal) => {
    const idx = [];
    for (let i = from; i < to; i++) idx.push(i);
    const sum = (f) => idx.reduce((a, i) => a + (f(r.h[i]) || 0), 0);
    const anyS = idx.some(i => r.h[i].s !== null);
    const anyP = idx.some(i => r.h[i].p !== null);
    const head = idx.map(i => `<th${i === highlight ? ' style="color: var(--md-sys-color-primary);"' : ''}>${i + 1}</th>`).join('');
    const pars = idx.map(i => `<td>${r.h[i].par}</td>`).join('');
    const scores = idx.map(i => { const x = r.h[i]; return `<td>${x.s === null ? '·' : `<span class="sc-score ${scoreClass(x.s, x.par)}">${x.s}</span>`}</td>`; }).join('');
    const putts = idx.map(i => `<td>${r.h[i].p === null ? '·' : r.h[i].p}</td>`).join('');
    const anyCl = r.h.some(x => x.cl);
    const clRow = anyCl ? `<tr><td>Grün mit</td>${idx.map(i => `<td style="font-size: 0.68rem;">${r.h[i].cl ? escRound(clubShort(r.h[i].cl)) : '·'}</td>`).join('')}<td class="sum"></td>${withTotal ? '<td class="sum"></td>' : ''}</tr>` : '';
    const anySand = r.h.some(x => typeof x.sand === 'number' && x.sand > 0);
    const sandRow = anySand ? `<tr><td>Sand</td>${idx.map(i => `<td>${typeof r.h[i].sand === 'number' ? r.h[i].sand : '·'}</td>`).join('')}<td class="sum">${sum(x => x.sand)}</td>${withTotal ? `<td class="sum">${r.h.reduce((a, x) => a + (x.sand || 0), 0)}</td>` : ''}</tr>` : '';
    const hcpRow = r.si ? `<tr><td>Hcp</td>${idx.map(i => `<td style="color: var(--md-sys-color-on-surface-variant);">${r.si[i]}</td>`).join('')}<td class="sum"></td>${withTotal ? '<td class="sum"></td>' : ''}</tr>` : '';
    const total = withTotal ? computeRoundStats(r) : null;
    return `<div class="sc-table-wrap"><table class="sc-table">
      <tr><th>Loch</th>${head}<th class="sum">${label}</th>${total ? '<th class="sum">Ges.</th>' : ''}</tr>
      ${hcpRow}
      <tr><td>Par</td>${pars}<td class="sum">${sum(x => x.par)}</td>${total ? `<td class="sum">${r.h.reduce((a, x) => a + x.par, 0)}</td>` : ''}</tr>
      <tr><td>Score</td>${scores}<td class="sum">${anyS ? sum(x => x.s) : '·'}</td>${total ? `<td class="sum">${total.played ? total.strokes : '·'}</td>` : ''}</tr>
      <tr><td>Putts</td>${putts}<td class="sum">${anyP ? sum(x => x.p) : '·'}</td>${total ? `<td class="sum">${total.puttHoles ? total.putts : '·'}</td>` : ''}</tr>
      ${sandRow}
      ${clRow}
    </table></div>`;
  };
  if (r.holes === 9) return block(0, 9, 'Ges.', false);
  return block(0, 9, 'Out', false) + block(9, 18, 'In', true);
}

/* ========================================================================
   PLÄTZE – COURSE-DATENBANK (v4.54.0)
   Hinterlegte Plätze (Par, Hcp-Reihenfolge, Längen, CR/Slope) und eigene Plätze.
   Eigene Plätze sind die gemerkten Pars (savedCourses) – anlegen, bearbeiten, löschen.
   ======================================================================== */
let coursesUi = { open: null, query: '', edit: null };

function courseRoundsOf(match) {
  return finishedRounds().filter(r => match(r));
}

function courseStatsHtml(rounds) {
  if (!rounds.length) return '<span class="sc-hint">Noch keine Runde hier gespielt.</span>';
  const full = rounds.filter(r => r.h.every(x => x.s !== null)).map(r => computeRoundStats(r));
  const best = full.length ? full.reduce((a, b) => (b.strokes < a.strokes ? b : a)) : null;
  const avg = full.length ? full.reduce((a, b) => a + b.strokes, 0) / full.length : null;
  return `<span class="md-home-meta">${rounds.length} ${rounds.length === 1 ? 'Runde' : 'Runden'} gespielt${best ? ` · beste ${best.strokes} (${formatToPar(best.toPar)})` : ''}${avg !== null && full.length > 1 ? ` · Ø ${formatDec(avg)}` : ''} · zuletzt ${formatRoundDate(rounds[0].date)}</span>`;
}

function courseHoleTableHtml(pars, si, tees) {
  const block = (from, to, label) => {
    const idx = [];
    for (let i = from; i < to; i++) idx.push(i);
    const sum = arr => idx.reduce((a, i) => a + arr[i], 0);
    return `<div class="sc-table-wrap"><table class="sc-table">
      <tr><th>Loch</th>${idx.map(i => `<th>${i + 1}</th>`).join('')}<th class="sum">${label}</th></tr>
      <tr><td>Par</td>${idx.map(i => `<td>${pars[i]}</td>`).join('')}<td class="sum">${sum(pars)}</td></tr>
      ${si ? `<tr><td>Hcp</td>${idx.map(i => `<td style="color: var(--md-sys-color-on-surface-variant);">${si[i]}</td>`).join('')}<td class="sum"></td></tr>` : ''}
      ${(tees || []).map(t => `<tr><td><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</td>${idx.map(i => `<td>${t.len[i]}</td>`).join('')}<td class="sum">${sum(t.len)}</td></tr>`).join('')}
    </table></div>`;
  };
  const n = pars.length;
  return n === 9 ? block(0, 9, 'Ges.') : block(0, 9, 'Out') + block(9, 18, 'In');
}

function presetCardHtml(c) {
  const isOpen = coursesUi.open === c.id;
  const par = c.pars.reduce((a, b) => a + b, 0);
  const rounds = courseRoundsOf(r => presetFor(r.course) === c);
  const teeChips = c.tees.map(t => `<span class="crs-tee"><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</span>`).join('');
  const ratingRows = c.tees.map(t => {
    const len = t.len.reduce((a, b) => a + b, 0) * (c.loop9 ? 2 : 1);
    return `<tr><td><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</td><td>${len}</td><td>${formatDec(t.m.cr)} / ${t.m.slope}</td><td>${t.w ? `${formatDec(t.w.cr)} / ${t.w.slope}` : '–'}</td></tr>`;
  }).join('');
  return `<article class="md-home-card">
    <button type="button" class="crs-head" aria-expanded="${isOpen}" onclick="toggleCourseCard('${c.id}')">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">golf_course</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${c.loop9 ? '9 Loch · für 18 Loch zweimal gespielt' : '18 Loch'} · Par ${par}${c.loop9 ? ` (18 Loch: Par ${par * 2})` : ''}</span>
        <span class="md-today-title">${escRound(c.name)}</span>
        <span class="crs-tees">${teeChips}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">${isOpen ? 'expand_less' : 'expand_more'}</span>
    </button>
    ${courseStatsHtml(rounds)}
    ${isOpen ? `
    <div class="md-today-label">Wertung${c.loop9 ? ' (für 18 Loch)' : ''} · Course Rating / Slope</div>
    <div class="sc-table-wrap"><table class="sc-table crs-rating">
      <tr><th>Abschlag</th><th>Länge (m)</th><th>Herren</th><th>Damen</th></tr>
      ${ratingRows}
    </table></div>
    <div class="md-today-label">Löcher · Längen in Metern</div>
    ${courseHoleTableHtml(c.pars, c.si, c.tees)}
    ${c.source ? `<p class="sc-hint">Quelle: ${escRound(c.source)}</p>` : ''}` : ''}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" onclick="startRoundOnCourse(${escRound(JSON.stringify(c.name))})"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde hier starten</span></button>
    </div>
  </article>`;
}

function customCourseCardHtml(c, i) {
  const isOpen = coursesUi.open === `own-${i}`;
  const par = c.pars.reduce((a, b) => a + b, 0);
  const key = c.name.toLowerCase();
  const rounds = courseRoundsOf(r => cleanCourseName(r.course).toLowerCase() === key && r.holes === c.holes);
  return `<article class="md-home-card">
    <button type="button" class="crs-head" aria-expanded="${isOpen}" onclick="toggleCourseCard('own-${i}')">
      <span class="md-today-icon"><span class="material-symbols-rounded">flag</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${c.holes} Loch · Par ${par} · eigener Platz</span>
        <span class="md-today-title">${escRound(c.name)}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">${isOpen ? 'expand_less' : 'expand_more'}</span>
    </button>
    ${courseStatsHtml(rounds)}
    ${isOpen ? courseHoleTableHtml(c.pars, null, null) : ''}
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-filled-btn" onclick="startRoundOnCourse(${escRound(JSON.stringify(c.name))}, ${c.holes})"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde starten</span></button>
      <button type="button" class="md-tonal-btn" onclick="openCourseEditor(${i})"><span class="material-symbols-rounded" style="font-size: 18px;">edit</span><span>Bearbeiten</span></button>
    </div>
  </article>`;
}

function courseEditorHtml() {
  const e = coursesUi.edit;
  const parBtns = (i) => [3, 4, 5].map(p => `<button type="button" class="sc-chip ${e.pars[i] === p ? 'on' : ''}" aria-pressed="${e.pars[i] === p}" onclick="setCourseEditPar(${i}, ${p})">${p}</button>`).join('');
  return `<article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">${e.index === null ? 'add_location_alt' : 'edit_location_alt'}</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${e.index === null ? 'Neuer Platz' : 'Platz bearbeiten'}</span>
        <span class="md-today-title">Name, Löcher und Par je Loch</span>
      </span>
    </div>
    <label class="sc-field">Name des Platzes
      <input id="crsNameInput" class="sc-input" type="text" maxlength="60" placeholder="z. B. GC Musterdorf" value="${escRound(e.name)}" oninput="coursesUi.edit.name = this.value" />
    </label>
    <div class="sc-field">Löcher
      <div class="sc-chips" role="group" aria-label="Anzahl Löcher">
        ${[9, 18].map(n => `<button type="button" class="sc-chip ${e.holes === n ? 'on' : ''}" aria-pressed="${e.holes === n}" onclick="setCourseEditHoles(${n})" style="min-height: 44px;">${n} Loch</button>`).join('')}
      </div>
    </div>
    <div class="md-today-label">Par je Loch · gesamt Par ${e.pars.reduce((a, b) => a + b, 0)}</div>
    <div class="crs-par-grid">
      ${e.pars.map((_, i) => `<div class="crs-par-row"><span>Loch ${i + 1}</span><div class="sc-chips" role="group" aria-label="Par Loch ${i + 1}">${parBtns(i)}</div></div>`).join('')}
    </div>
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-text-btn" onclick="closeCourseEditor()">Abbrechen</button>
      ${e.index !== null ? `<button type="button" class="md-text-btn" style="color: var(--md-sys-color-error);" onclick="deleteCustomCourse(${e.index})"><span class="material-symbols-rounded" style="font-size: 18px;">delete</span><span>Löschen</span></button>` : ''}
      <button type="button" class="md-filled-btn" onclick="saveCourseEditor()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Speichern</span></button>
    </div>
    <p class="sc-hint">Gespeicherte Pars werden beim Start einer Runde auf diesem Platz automatisch übernommen. Bereits gespielte Runden bleiben unverändert.</p>
  </article>`;
}

function renderCoursesView() {
  const root = document.getElementById('coursesRoot');
  if (!root) return;
  if (coursesUi.edit) { root.innerHTML = courseEditorHtml(); return; }
  const q = coursesUi.query.trim().toLowerCase();
  const hit = (name, extra = []) => !q || name.toLowerCase().includes(q) || extra.some(a => a.includes(q));
  const presets = COURSE_PRESETS.filter(c => hit(c.name, c.aliases));
  const own = savedCourses.map((c, i) => ({ c, i })).filter(({ c }) => !presetFor(c.name) && hit(c.name));
  const ownTotal = savedCourses.filter(c => !presetFor(c.name)).length;
  root.innerHTML = `
    <article class="md-home-card">
      <div class="md-home-row">
        <span class="md-today-icon"><span class="material-symbols-rounded filled">map</span></span>
        <span class="md-today-text">
          <span class="md-today-label">Course-Datenbank · ${COURSE_PRESETS.length + ownTotal} Plätze</span>
          <span class="md-today-title">Plätze mit Par, Hcp, Längen und Wertung</span>
        </span>
      </div>
      <label class="sc-field">Platz suchen
        <input id="crsSearchInput" class="sc-input" type="search" placeholder="z. B. Donau" value="${escRound(coursesUi.query)}" oninput="setCourseQuery(this.value)" />
      </label>
    </article>

    <div class="md-home-section">Hinterlegte Plätze (${presets.length})</div>
    <div class="md-home-stack">
      ${presets.map(presetCardHtml).join('') || '<p class="sc-hint">Kein hinterlegter Platz passt zur Suche.</p>'}
    </div>

    <div class="md-home-section">Eigene Plätze (${own.length})</div>
    <div class="md-home-stack">
      ${own.map(({ c, i }) => customCourseCardHtml(c, i)).join('') || `<p class="sc-hint">${ownTotal ? 'Kein eigener Platz passt zur Suche.' : 'Noch keine eigenen Plätze. Sie entstehen automatisch, wenn du eine Runde beendest – oder du legst sie hier an.'}</p>`}
      <button type="button" class="md-outlined-btn" onclick="openCourseEditor(null)"><span class="material-symbols-rounded" style="font-size: 18px;">add_location_alt</span><span>Eigenen Platz anlegen</span></button>
    </div>
    <p class="sc-hint"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">lock</span> Eigene Plätze werden nur auf diesem Gerät gespeichert und sind im Backup enthalten. Hinterlegte Plätze stammen von den Club-Websites; Course Rating und Slope können sich ändern – maßgeblich ist die Scorekarte des Clubs.</p>`;
}

function setCourseQuery(v) {
  coursesUi.query = v;
  renderCoursesView();
  const inp = document.getElementById('crsSearchInput');
  if (inp) { inp.focus(); inp.setSelectionRange(v.length, v.length); }
}

function toggleCourseCard(id) {
  coursesUi.open = coursesUi.open === id ? null : id;
  renderCoursesView();
}

function startRoundOnCourse(name, holes) {
  if (activeScoredRound()) { showToast('Es läuft schon eine Runde – beende sie zuerst.', 3000); openRoundsPage('play'); return; }
  openRoundsPage('auto');
  openNewRoundForm();
  if (!roundsUi.form) return;
  roundsUi.form.course = name;
  if (holes === 9 || holes === 18) roundsUi.form.holes = holes;
  else if (presetFor(name)?.loop9) roundsUi.form.holes = 9;
  else roundsUi.form.holes = 18;
  renderRoundsView();
}

function openCourseEditor(index) {
  const c = index === null ? null : savedCourses[index];
  coursesUi.edit = c
    ? { index, name: c.name, holes: c.holes, pars: c.pars.slice() }
    : { index: null, name: '', holes: 18, pars: DEFAULT_PARS_18.slice() };
  renderCoursesView();
  window.scrollTo(0, 0);
}

function closeCourseEditor() {
  coursesUi.edit = null;
  renderCoursesView();
}

function setCourseEditHoles(n) {
  const e = coursesUi.edit;
  if (!e || e.holes === n) return;
  e.holes = n;
  e.pars = n === 9 ? e.pars.slice(0, 9) : [...e.pars, ...DEFAULT_PARS_18.slice(e.pars.length, 18)];
  renderCoursesView();
}

function setCourseEditPar(i, p) {
  if (!coursesUi.edit) return;
  coursesUi.edit.pars[i] = p;
  renderCoursesView();
}

function saveCourseEditor() {
  const e = coursesUi.edit;
  if (!e) return;
  const name = cleanCourseName(e.name);
  if (!name) { showToast('Bitte einen Namen für den Platz eingeben.', 2600); return; }
  if (presetFor(name)) { showToast(`„${name}“ ist bereits hinterlegt – bitte einen anderen Namen wählen.`, 3200); return; }
  const clash = savedCourses.findIndex((c, i) => i !== e.index && c.name.toLowerCase() === name.toLowerCase() && c.holes === e.holes);
  if (clash !== -1) { showToast(`„${name}“ mit ${e.holes} Loch gibt es schon.`, 3000); return; }
  const entry = { name, holes: e.holes, pars: e.pars.slice(0, e.holes) };
  if (e.index === null) savedCourses = [entry, ...savedCourses].slice(0, COURSES_MAX);
  else savedCourses[e.index] = entry;
  coursesUi.edit = null;
  savePersistedState();
  updateMenuBadges();
  renderCoursesView();
  showToast(`${name} gespeichert.`, 2200);
}

function deleteCustomCourse(index) {
  const c = savedCourses[index];
  if (!c || !window.confirm(`„${c.name}“ (${c.holes} Loch) aus deinen Plätzen löschen?\n\nGespielte Runden bleiben erhalten.`)) return;
  savedCourses.splice(index, 1);
  coursesUi = { ...coursesUi, edit: null, open: null };
  savePersistedState();
  updateMenuBadges();
  renderCoursesView();
}

function renderRoundsView() {
  const root = document.getElementById('roundsRoot');
  if (!root) return;
  const active = activeScoredRound();
  let mode = roundsUi.mode;
  if (mode === 'auto') mode = active ? 'play' : 'list';
  if (mode === 'play' && !active) mode = 'list';
  if (mode === 'new' && (active || !roundsUi.form)) mode = active ? 'play' : 'list';
  const detail = mode === 'detail' ? scoredRounds.find(r => r.id === roundsUi.id && r.status === 'done') : null;
  if (mode === 'detail' && !detail) mode = 'list';
  roundsUi.mode = mode;
  if (mode === 'play') root.innerHTML = renderRoundPlayHtml(active);
  else if (mode === 'new') root.innerHTML = renderNewRoundHtml();
  else if (mode === 'detail') root.innerHTML = renderRoundDetailHtml(detail);
  else root.innerHTML = renderRoundsListHtml(active);
}

function newRoundPresetFieldsHtml() {
  const f = roundsUi.form;
  const preset = presetFor(f.course);
  if (!preset) {
    return `<div class="sc-chips" style="justify-content: flex-start;">${COURSE_PRESETS.map(c => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="updateNewRoundForm('pickPreset', '${c.name}')"><span class="material-symbols-rounded">verified</span>${c.name}</button>`).join('')}</div>`;
  }
  const { tee } = presetTeeOf(preset, f);
  return `
    <div class="sc-field">Abschlag
      <div class="sc-chips" role="group" aria-label="Abschlag wählen">
        ${preset.tees.map(t => `<button type="button" class="sc-chip ${t.key === tee.key ? 'on' : ''}" aria-pressed="${t.key === tee.key}" onclick="updateNewRoundForm('tee', '${t.key}')"><span class="sc-tee-dot" style="background: ${t.color};"></span>${t.label}</button>`).join('')}
      </div>
    </div>
    ${f.holes === 18 ? `<div class="sc-row2">
      <div class="sc-field">Wertung
        <div class="sc-chips" role="group" aria-label="Herren- oder Damenwertung">
          <button type="button" class="sc-chip ${f.gender !== 'w' || !tee.w ? 'on' : ''}" onclick="updateNewRoundForm('gender', 'm')">Herren</button>
          <button type="button" class="sc-chip ${f.gender === 'w' && tee.w ? 'on' : ''}" ${tee.w ? '' : 'disabled style="opacity: 0.45;"'} onclick="updateNewRoundForm('gender', 'w')">Damen</button>
        </div>
      </div>
      <label class="sc-field">Handicap-Index
        <input class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 28,4" value="${escRound(f.hi)}" oninput="updateNewRoundForm('hi', this.value)" />
      </label>
    </div>` : ''}`;
}

function renderNewRoundHtml() {
  const f = roundsUi.form;
  const names = [...new Set(savedCourses.map(c => c.name))];
  return `
  <article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">scoreboard</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Neue Runde</span>
        <span class="md-today-title">Scorekarte anlegen</span>
      </span>
    </div>
    <label class="sc-field">Golfplatz
      <input id="scCourseInput" class="sc-input" type="text" maxlength="60" list="scCourseList" autocomplete="off" placeholder="z. B. GC Musterdorf" value="${escRound(f.course)}" oninput="updateNewRoundForm('course', this.value)" />
      <datalist id="scCourseList">${names.map(n => `<option value="${escRound(n)}"></option>`).join('')}</datalist>
    </label>
    <div class="sc-row2">
      <label class="sc-field">Datum
        <input class="sc-input" type="date" max="${localDateKey()}" value="${f.date}" onchange="updateNewRoundForm('date', this.value)" />
      </label>
      <div class="sc-field">Löcher
        <div class="sc-chips" role="group" aria-label="Anzahl Löcher">
          ${[9, 18].map(n => `<button type="button" class="sc-chip ${f.holes === n ? 'on' : ''}" aria-pressed="${f.holes === n}" onclick="updateNewRoundForm('holes', ${n})" style="min-height: 44px;">${n} Loch</button>`).join('')}
        </div>
      </div>
    </div>
    ${newRoundPresetFieldsHtml()}
    <p id="scCourseHint" class="sc-hint">${newRoundCourseHint()}</p>
    <div class="md-home-btns">
      <button type="button" class="md-text-btn" onclick="setRoundsMode('list')">Abbrechen</button>
      <button type="button" class="md-filled-btn" onclick="startScoredRound()"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde starten</span></button>
    </div>
  </article>
  <p class="sc-hint">Pro Loch trägst du Schläge, Putts, Fairway und Strafschläge ein – mit wenigen Tipps. Die App rechnet Score, Grüns in Regulation und dein größtes Score-Leck selbst aus. Alles bleibt auf deinem Gerät.</p>`;
}

function renderRoundPlayHtml(r) {
  const x = r.h[r.cur];
  const st = computeRoundStats(r);
  const isLast = r.cur === r.holes - 1;
  const quick = [[-1, 'Birdie'], [0, 'Par'], [1, 'Bogey'], [2, 'Doppel']];
  const fwOpts = [['left', 'arrow_back', 'Links'], ['hit', 'check', 'Fairway'], ['right', 'arrow_forward', 'Rechts']];
  const gir = holeHitGir(x);
  const ch = roundCourseHcp(r);
  const rec = r.si ? strokesReceived(ch, r.si[r.cur]) : 0;
  const stb = ch !== null ? r.h.reduce((a, h, i) => a + holeStableford(h, strokesReceived(ch, r.si[i])), 0) : null;
  const holeInfo = [
    r.si ? `Hcp ${r.si[r.cur]}` : '',
    r.len ? `${r.len[r.cur]} m` : '',
    ch !== null && rec ? `${rec > 0 ? `${rec} Vorgabeschlag${rec > 1 ? 'e' : ''}` : `${-rec} Schlag zurück`}` : ''
  ].filter(Boolean).join(' · ');
  return `
  <article class="md-home-card" aria-live="polite">
    <div class="sc-hole-head">
      <div>
        <div class="md-today-label">${escRound(r.course)} · ${formatRoundDate(r.date)}</div>
        <div class="sc-hole-num">Loch ${r.cur + 1}<span style="font-size: 1rem; font-weight: 600; color: var(--md-sys-color-on-surface-variant);"> / ${r.holes}</span></div>
        ${holeInfo ? `<div class="md-today-label" style="margin-top: 0.25rem;">${holeInfo}</div>` : ''}
      </div>
      <div class="sc-total">${st.played ? `<strong>${formatToPar(st.toPar)}</strong>${st.strokes} Schläge · ${st.played} Loch${stb !== null ? `<br>${stb} Stableford-Punkte` : ''}` : '<strong>–</strong>noch kein Loch'}</div>
    </div>

    <div class="sc-line">
      <div class="sc-line-label"><span>Par</span></div>
      <div class="sc-chips" role="group" aria-label="Par dieses Lochs">
        ${[3, 4, 5, 6].map(p => `<button type="button" class="sc-chip ${x.par === p ? 'on' : ''}" aria-pressed="${x.par === p}" onclick="editHole('par', ${p})">Par ${p}</button>`).join('')}
      </div>
    </div>

    <div class="sc-line">
      <div class="sc-line-label"><span>Schläge</span>${x.s !== null ? `<span style="text-transform: none; letter-spacing: 0;">${scoreName(x.s, x.par)}${ch !== null ? ` · ${holeStableford(x, rec)} ${holeStableford(x, rec) === 1 ? 'Punkt' : 'Punkte'}` : ''}</span>` : ''}</div>
      <div class="sc-stepper">
        <button type="button" class="sc-step-btn" aria-label="Ein Schlag weniger" onclick="editHole('sStep', -1)"><span class="material-symbols-rounded">remove</span></button>
        <div class="sc-step-val" aria-label="Schläge">${x.s === null ? '–' : x.s}</div>
        <button type="button" class="sc-step-btn" aria-label="Ein Schlag mehr" onclick="editHole('sStep', 1)"><span class="material-symbols-rounded">add</span></button>
      </div>
      <div class="sc-chips">
        ${quick.map(([d, label]) => `<button type="button" class="sc-chip ${x.s === x.par + d ? 'on' : ''}" onclick="editHole('s', ${x.par + d})">${label}</button>`).join('')}
      </div>
    </div>

    <div class="sc-line">
      <div class="sc-line-label"><span>Putts</span>${x.p !== 0 ? '<span style="text-transform: none; letter-spacing: 0;">Abstand 1. Putt, in Metern</span>' : ''}</div>
      <div class="sc-stepper">
        <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Putt weniger" onclick="editHole('pStep', -1)"><span class="material-symbols-rounded">remove</span></button>
        <div class="sc-step-val" style="font-size: 1.6rem;">${x.p === null ? '–' : x.p}</div>
        <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Putt mehr" onclick="editHole('pStep', 1)"><span class="material-symbols-rounded">add</span></button>
      </div>
      ${x.p !== 0 ? `<div class="sc-chips sc-chips-6" role="group" aria-label="Abstand zur Fahne beim ersten Putt in Metern">${PUTT_DIST.map((b, i) => `<button type="button" class="sc-chip ${x.d1 === i ? 'on' : ''}" aria-pressed="${x.d1 === i}" aria-label="${b.long}" onclick="editHole('d1', ${i})">${b.label}</button>`).join('')}</div>` : '<p class="sc-hint" style="margin: 0;">Eingelocht ohne Putt – kein Puttabstand nötig.</p>'}
    </div>

    <div class="sc-line">
      <div class="sc-line-label"><span>Abschlag</span>${x.s !== null && x.p !== null ? `<span style="text-transform: none; letter-spacing: 0; color: ${gir ? 'var(--sc-good)' : 'inherit'};">${gir ? 'Grün in Regulation ✓' : 'Grün nicht in Regulation'}</span>` : ''}</div>
      ${x.par >= 4
        ? `<div class="sc-chips" role="group" aria-label="Fairway getroffen?">${fwOpts.map(([k, icon, label]) => `<button type="button" class="sc-chip ${x.fw === k ? 'on' : ''}" aria-pressed="${x.fw === k}" onclick="editHole('fw', '${k}')"><span class="material-symbols-rounded">${icon}</span>${label}</button>`).join('')}</div>`
        : '<p class="sc-hint">Par 3 – hier zählt kein Fairway. Grün in Regulation rechnet die App aus Schlägen und Putts.</p>'}
    </div>

    <div class="sc-line">
      <div class="sc-line-label"><span>${x.par === 3 ? 'Abschlag ins Grün' : 'Schlag ins Grün'}</span><span style="text-transform: none; letter-spacing: 0;">${x.cl ? escRound(x.cl) : 'Schläger wählen'}</span></div>
      <div class="sc-club-chips" role="group" aria-label="Schläger für den Schlag ins Grün">${approachClubOptions(x.cl).map((n, i) => `<button type="button" class="sc-chip ${x.cl === n ? 'on' : ''}" aria-pressed="${x.cl === n}" aria-label="${escRound(n)}" title="${escRound(n)}" onclick="editHole('clIdx', ${i})">${escRound(clubShort(n))}</button>`).join('')}</div>
      ${!myBag.length || bagIsDefault ? '<p class="sc-hint" style="margin: 0;">Standard-Bag – unter „Mein Bag“ (Menü ⋮) passt du es an deine Schläger an.</p>' : ''}
      <div class="sc-chips sc-chips-5" role="group" aria-label="Schlag ins Grün">${APPROACH_OPTS.map(([k, label]) => `<button type="button" class="sc-chip ${x.ap === k ? 'on' : ''}" aria-pressed="${x.ap === k}" onclick="editHole('ap', '${k}')">${k === 'green' ? '<span class="material-symbols-rounded">check</span>' : ''}${label}</button>`).join('')}</div>
    </div>

    <div class="sc-row2">
      <div class="sc-line">
        <div class="sc-line-label"><span>Strafschläge</span></div>
        <div class="sc-stepper">
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Strafschlag weniger" onclick="editHole('pen', -1)"><span class="material-symbols-rounded">remove</span></button>
          <div class="sc-step-val" style="font-size: 1.6rem;">${x.pen}</div>
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Strafschlag mehr" onclick="editHole('pen', 1)"><span class="material-symbols-rounded">add</span></button>
        </div>
      </div>
      <div class="sc-line">
        <div class="sc-line-label"><span>Sandschläge</span></div>
        <div class="sc-stepper">
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Sandschlag weniger" onclick="editHole('sand', -1)"><span class="material-symbols-rounded">remove</span></button>
          <div class="sc-step-val" style="font-size: 1.6rem;">${typeof x.sand === 'number' ? x.sand : '–'}</div>
          <button type="button" class="sc-step-btn" style="width: 2.5rem; height: 2.5rem;" aria-label="Ein Sandschlag mehr" onclick="editHole('sand', 1)"><span class="material-symbols-rounded">add</span></button>
        </div>
      </div>
    </div>

    <div class="sc-nav">
      <button type="button" class="md-tonal-btn" ${r.cur === 0 ? 'disabled style="opacity: 0.45;"' : ''} onclick="goToHole(${r.cur - 1})"><span class="material-symbols-rounded" style="font-size: 18px;">chevron_left</span><span>Loch ${Math.max(1, r.cur)}</span></button>
      ${isLast
        ? '<button type="button" class="md-filled-btn" onclick="finishScoredRound()"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>Runde beenden</span></button>'
        : `<button type="button" class="md-filled-btn" onclick="goToHole(${r.cur + 1})"><span>Loch ${r.cur + 2}</span><span class="material-symbols-rounded" style="font-size: 18px;">chevron_right</span></button>`}
    </div>

    <div class="sc-dots" aria-label="Loch wählen">
      ${r.h.map((h, i) => `<button type="button" class="sc-dot ${h.s !== null ? 'done' : ''} ${i === r.cur ? 'cur' : ''}" aria-label="Loch ${i + 1}${h.s !== null ? `, ${h.s} Schläge` : ''}" onclick="goToHole(${i})">${h.s !== null ? h.s : i + 1}</button>`).join('')}
    </div>
  </article>

  <div class="md-home-section">Scorekarte</div>
  ${scorecardTableHtml(r, r.cur)}

  <div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-outlined-btn" onclick="setRoundsMode('list')"><span class="material-symbols-rounded" style="font-size: 18px;">list</span><span>Übersicht</span></button>
    ${!isLast ? '<button type="button" class="md-outlined-btn" onclick="finishScoredRound()"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>Beenden</span></button>' : ''}
    <button type="button" class="md-text-btn" style="color: var(--md-sys-color-error);" onclick="discardActiveRound()">Verwerfen</button>
  </div>
  <p class="sc-hint">Wird automatisch gespeichert – du kannst die App jederzeit schließen und später weiter scoren.</p>`;
}

function roundKpisHtml(st) {
  const kpi = (value, label) => `<div class="sc-kpi"><b>${value}</b><span>${label}</span></div>`;
  return `<div class="sc-kpis">
    ${kpi(st.puttHoles ? st.putts : '–', st.puttHoles && st.puttHoles < st.played ? `Putts (${st.puttHoles} Loch)` : 'Putts')}
    ${kpi(st.fwHoles ? `${st.fwHit}/${st.fwHoles}` : '–', 'Fairways')}
    ${kpi(st.girHoles ? `${st.gir}/${st.girHoles}` : '–', 'Grüns in Reg.')}
    ${kpi(st.eagles + st.birdies, 'Birdies+')}
    ${kpi(st.pars, 'Pars')}
    ${kpi(st.pen, 'Strafschläge')}
  </div>
  ${st.apHoles || st.sandHoles || st.d1Holes ? `<div class="sc-kpis">
    ${kpi(st.apHoles ? `${st.ap.green}/${st.apHoles}` : '–', 'Schläge ins Grün')}
    ${kpi(st.sandHoles ? st.sand : '–', st.sandTry ? `Sandschläge · Save ${st.sandOk}/${st.sandTry}` : 'Sandschläge')}
    ${kpi(st.d1Holes ? `${formatDec(st.d1Sum / st.d1Holes)} m` : '–', 'Ø Abstand 1. Putt')}
  </div>` : ''}`;
}

function roundHcpSummaryHtml(r) {
  if (!r.tee) return '';
  const ch = roundCourseHcp(r);
  const stb = ch !== null ? r.h.reduce((a, h, i) => a + holeStableford(h, strokesReceived(ch, r.si[i])), 0) : null;
  const d = roundDifferential(r);
  const kpi = (value, label) => `<div class="sc-kpi"><b>${value}</b><span>${label}</span></div>`;
  return `<div class="md-today-label">Abschlag ${escRound(r.tee.label)} · CR ${formatDec(r.tee.cr)} / Slope ${r.tee.slope}${typeof r.hi === 'number' ? ` · HCP-Index ${formatHcp(r.hi)}` : ''}</div>
    <div class="sc-kpis">
      ${kpi(ch === null ? '–' : (ch < 0 ? `+${-ch}` : ch), 'Spielvorgabe')}
      ${kpi(stb === null ? '–' : stb, 'Stableford netto')}
      ${kpi(d ? formatDec(d.diff) : '–', 'Score-Differential')}
    </div>
    <p class="sc-hint">${d ? `Score-Differential = 113 / Slope × (angepasstes Brutto ${d.ags} − CR). ` : 'Das Score-Differential gibt es, sobald alle 18 Löcher eingetragen sind. '}${ch === null ? 'Trag beim Start deinen Handicap-Index ein, dann rechnet die App Spielvorgabe und Stableford. ' : ''}Schätzung nach WHS – offiziell zählt nur die Wertung über deinen Club.</p>`;
}

function renderRoundDetailHtml(r) {
  const st = computeRoundStats(r);
  const credit = roundCreditHoles(r);
  return `
  <article class="md-home-card">
    <div class="sc-hole-head">
      <div style="min-width: 0;">
        <div class="md-today-label">${formatRoundDate(r.date)} · ${st.played} von ${r.holes} Loch</div>
        <div class="font-display" style="font-size: 1.25rem; font-weight: 800; overflow-wrap: anywhere;">${escRound(r.course)}</div>
      </div>
      <div class="sc-total"><strong style="font-size: 1.9rem;">${st.strokes}</strong>${formatToPar(st.toPar)} · Par ${st.par}</div>
    </div>
    ${roundKpisHtml(st)}
    <div class="md-home-meta">${[
      st.bogeys ? `${st.bogeys}× Bogey` : '',
      st.doubles ? `${st.doubles}× Doppelbogey oder schlechter` : '',
      st.threePutts ? `${st.threePutts}× 3-Putt` : '',
      st.scrambleTry ? `Up & Down: ${st.udOk}/${st.scrambleTry}` : '',
      st.scrambleTry ? `Scrambling: ${st.scrambleOk}/${st.scrambleTry}` : ''
    ].filter(Boolean).join(' · ') || 'Saubere Runde!'}</div>
    ${roundHcpSummaryHtml(r)}
    ${r.src === 'hole19' ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">download_done</span> Aus Hole19 übernommen${r.ext && !r.h.some(x => x.p !== null) ? ' – Putts, Fairways und Grüns sind Rundensummen.' : '.'}</div>` : ''}
    ${credit && (hasRepOn('round', '18', r.date) || hasRepOn('round', '9', r.date)) ? `<div class="md-home-meta"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">check_circle</span> Zählt als ${credit}-Loch-Runde für Golf-Form, Serie und XP.</div>` : ''}
  </article>
  ${scorecardTableHtml(r, -1)}
  <div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-tonal-btn" onclick="setRoundsMode('list')"><span class="material-symbols-rounded" style="font-size: 18px;">arrow_back</span><span>Alle Runden</span></button>
    <button type="button" class="md-tonal-btn" onclick="shareScoredRound('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Teilen</span></button>
  </div>
  <div class="md-home-btns" style="flex-wrap: wrap;">
    <button type="button" class="md-outlined-btn" onclick="reopenScoredRound('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">edit</span><span>Bearbeiten</span></button>
    <button type="button" class="md-text-btn" style="color: var(--md-sys-color-error);" onclick="deleteScoredRound('${r.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">delete</span><span>Löschen</span></button>
  </div>`;
}

function roundsTrendSvg(rounds) {
  const pts = scoreTrendSeries(rounds);
  if (pts.length < 2) return '';
  const vals = pts.map(p => p.v);
  const { lo, hi, ticks } = scoreTrendScale(vals);
  const W = 320, H = 168, padL = 34, padR = 12, padT = 12, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  // Weniger über Par = besser = oben
  const y = v => padT + ((v - lo) / (hi - lo)) * plotH;
  const x = i => padL + (pts.length === 1 ? plotW / 2 : (i * plotW) / (pts.length - 1));
  const xy = pts.map((p, i) => [x(i), y(p.v)]);
  const path = xy.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const n = pts.length, step = n <= 5 ? 1 : 2;
  const showX = i => i === n - 1 || (i % step === 0 && n - 1 - i >= step);
  const anyEst = pts.some(p => p.est);
  const last = xy[n - 1];
  const fmt = v => formatToPar(Math.round(v));
  return `<div>
    <div class="md-home-meta" style="margin-bottom: 0.25rem;">Verlauf der letzten ${n} Runden · Schläge über Par, auf 18 Loch gerechnet · oben = besser</div>
    <svg class="sc-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score-Verlauf: ${pts.map(p => `${trendDayLabel(p.date)} ${fmt(p.v)}`).join(', ')}. Durchschnitt ${fmt(avg)}.">
      ${ticks.map(t => `<line x1="${padL}" y1="${y(t).toFixed(1)}" x2="${W - padR}" y2="${y(t).toFixed(1)}" stroke="var(--md-sys-color-outline-variant)" stroke-width="1" />
      <text x="${padL - 6}" y="${y(t).toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="10" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">${formatToPar(t)}</text>`).join('')}
      <line x1="${padL}" y1="${y(avg).toFixed(1)}" x2="${W - padR}" y2="${y(avg).toFixed(1)}" stroke="var(--md-sys-color-tertiary)" stroke-width="1.2" stroke-dasharray="4 3" />
      <path d="${path}" fill="none" stroke="var(--md-sys-color-primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      ${xy.map(([px, py], i) => pts[i].est
        ? `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="var(--md-sys-color-surface-container)" stroke="var(--md-sys-color-primary)" stroke-width="2" />`
        : `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="var(--md-sys-color-primary)" />`).join('')}
      <text x="${last[0].toFixed(1)}" y="${(last[1] - 8).toFixed(1)}" text-anchor="${n > 1 ? 'end' : 'middle'}" font-size="10.5" font-weight="800" fill="var(--md-sys-color-primary)">${fmt(pts[n - 1].v)}</text>
      ${pts.map((p, i) => showX(i) ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="var(--md-sys-color-on-surface-variant)">${trendDayLabel(p.date)}</text>` : '').join('')}
    </svg>
    <div class="md-home-meta"><span style="color: var(--md-sys-color-tertiary); font-weight: 700;">- - Ø ${fmt(avg)}</span> über Par${anyEst ? ' · ○ = 9-Loch-Runde, auf 18 Loch hochgerechnet' : ''}</div>
  </div>`;
}

function roundListItemHtml(r) {
  const st = computeRoundStats(r);
  return `<button type="button" class="sc-round-item" onclick="setRoundsMode('detail', '${r.id}')">
    <span class="sc-round-score">${st.strokes}<small>${formatToPar(st.toPar)}</small></span>
    <span class="sc-round-main">
      <strong>${escRound(r.course)}</strong>
      <span>${formatRoundDate(r.date)} · ${st.played === r.holes ? `${r.holes} Loch` : `${st.played}/${r.holes} Loch`}${st.puttHoles ? ` · ${st.putts} Putts` : ''}</span>
    </span>
    <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
  </button>`;
}

// Runden nach Jahr gruppiert: das neueste Jahr offen, ältere Jahre aufklappbar
function roundsByYearHtml(done) {
  const years = [...new Set(done.map(r => r.date.slice(0, 4)))];
  if (years.length < 2) return done.map(roundListItemHtml).join('');
  return years.map((y, idx) => {
    const rs = done.filter(r => r.date.startsWith(y));
    const full = rs.filter(r => r.holes === 18 && r.h.every(x => x.s !== null)).map(r => computeRoundStats(r).strokes);
    const best = full.length ? Math.min(...full) : null;
    return `<details class="sc-year" ${idx === 0 ? 'open' : ''}>
      <summary><span>${y}</span><span class="sc-year-meta">${rs.length} ${rs.length === 1 ? 'Runde' : 'Runden'}${best !== null ? ` · beste 18 Loch: ${best}` : ''}</span><span class="material-symbols-rounded" aria-hidden="true">expand_more</span></summary>
      <div class="md-home-stack" style="gap: 0.5rem;">${rs.map(roundListItemHtml).join('')}</div>
    </details>`;
  }).join('');
}

function renderRoundsListHtml(active) {
  const done = finishedRounds();
  const recent = done.slice(0, 10);
  const agg = computeRoundsAggregate(recent);
  const leak = findBiggestLeak(agg);
  const best = (holes) => done.filter(r => r.holes === holes && r.h.every(x => x.s !== null))
    .map(r => computeRoundStats(r)).sort((a, b) => a.toPar - b.toPar)[0];
  const best18 = best(18), best9 = best(9);
  const kpi = (value, label) => `<div class="sc-kpi"><b>${value}</b><span>${label}</span></div>`;

  const top = active
    ? `<article class="md-home-card md-chal-promo" role="button" tabindex="0" onclick="setRoundsMode('play')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setRoundsMode('play');}">
        <div class="md-home-row">
          <span class="md-today-icon"><span class="material-symbols-rounded filled">sports_golf</span></span>
          <span class="md-today-text">
            <span class="md-today-label">Runde läuft · ${escRound(active.course)}</span>
            <span class="md-today-title">Weiter mit Loch ${active.cur + 1} von ${active.holes}</span>
          </span>
          <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
        </div>
      </article>`
    : `<article class="md-home-card">
        <div class="md-home-row">
          <span class="md-today-icon"><span class="material-symbols-rounded filled">scoreboard</span></span>
          <span class="md-today-text">
            <span class="md-today-label">Eigene Scorekarte · ohne Konto</span>
            <span class="md-today-title">Score deine Runde Loch für Loch</span>
          </span>
        </div>
        <button type="button" class="md-filled-btn" style="width: 100%; height: 3rem;" onclick="openNewRoundForm()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Neue Runde starten</span></button>
        ${hcpEditorOpen ? hcpEditorHtml() : hcpRowHtml()}
      </article>`;

  const stats = done.length ? `
    <div class="md-home-section">Deine Statistik · letzte ${recent.length === 1 ? 'Runde' : `${recent.length} Runden`}</div>
    <article class="md-home-card">
      <div class="sc-kpis">
        ${kpi(agg.toPar18 === null ? '–' : formatToPar(Math.round(agg.toPar18)), 'Ø über Par / 18 Loch')}
        ${kpi(agg.putts18 === null ? '–' : formatDec(agg.putts18), 'Ø Putts / 18 Loch')}
        ${kpi(agg.pen18 === null ? '–' : formatDec(agg.pen18), 'Ø Strafschläge / 18')}
        ${kpi(agg.fwPct === null ? '–' : `${Math.round(agg.fwPct)} %`, 'Fairways')}
        ${kpi(agg.girPct === null ? '–' : `${Math.round(agg.girPct)} %`, 'Grüns in Reg.')}
        ${kpi(best18 ? best18.strokes : best9 ? best9.strokes : '–', best18 ? 'Beste 18-Loch-Runde' : best9 ? 'Beste 9-Loch-Runde' : 'Beste Runde')}
      </div>
      <div class="sc-kpis">
        ${kpi(agg.udPct === null ? '–' : `${Math.round(agg.udPct)} %`, `Up & Down${agg.scrambleTry ? ` (${agg.udOk}/${agg.scrambleTry})` : ''}`)}
        ${kpi(agg.scramblePct === null ? '–' : `${Math.round(agg.scramblePct)} %`, `Scrambling${agg.scrambleTry ? ` (${agg.scrambleOk}/${agg.scrambleTry})` : ''}`)}
        ${kpi(agg.sandTry ? `${Math.round((agg.sandOk / agg.sandTry) * 100)} %` : '–', `Sand Save${agg.sandTry ? ` (${agg.sandOk}/${agg.sandTry})` : ''}`)}
      </div>
      ${agg.scrambleTry ? '<p class="sc-hint">Bei verfehltem Grün in Regulation: Up & Down = danach mit höchstens 1 Putt eingelocht, Scrambling = trotzdem Par oder besser.</p>' : ''}
      ${roundsTrendSvg(done)}
      ${shortGameStatsHtml(agg, done)}
      ${leak ? `<div class="sc-leak">
        <span class="material-symbols-rounded filled" aria-hidden="true">${leak.icon}</span>
        <div style="display: flex; flex-direction: column; gap: 0.45rem; min-width: 0;">
          <strong>Größtes Score-Leck: ${leak.title}</strong>
          <span>${leak.text}</span>
          <button type="button" class="md-filled-btn" style="align-self: flex-start;" onclick="openDrillsForLeak('${leak.key}')"><span class="material-symbols-rounded" style="font-size: 18px;">fitness_center</span><span>Passende Drills</span></button>
        </div>
      </div>` : '<p class="sc-hint">Ab 9 gespielten Löchern zeigt dir die App hier dein größtes Score-Leck und passende Drills.</p>'}
    </article>` : '';

  const list = done.length ? `
    <div class="md-home-section">Gespielte Runden (${done.length})</div>
    <div class="md-home-stack">
      ${roundsByYearHtml(done)}
    </div>` : '';

  return `${top}${stats}${list}
    <div><button type="button" class="md-outlined-btn" onclick="triggerRoundsImport()"><span class="material-symbols-rounded" style="font-size: 18px;">upload_file</span><span>Runden importieren</span></button></div>
    <p class="sc-hint"><span class="material-symbols-rounded" style="font-size: 15px; vertical-align: -3px;">lock</span> Deine Runden werden nur auf diesem Gerät gespeichert – keine Drittanbieter-App und kein Konto nötig. Sie sind in deinem Backup (Menü ⋮ → Daten sichern) enthalten. Über „Runden importieren“ kannst du eine Runden-Datei (z. B. aus Hole19 übertragene Scorekarten) hinzufügen – vorhandene Runden bleiben erhalten.</p>`;
}

/* --- Runden importieren (v4.49.0): fügt Runden hinzu, ersetzt nichts --- */
function triggerRoundsImport() {
  const input = document.getElementById('roundsImportInput');
  if (!input) return;
  input.value = '';
  input.click();
}

function roundSignature(r) {
  return `${r.date}|${cleanCourseName(r.course).toLowerCase()}|${r.h.map(x => x.s ?? '-').join(',')}`;
}

function importScoredRounds(payload) {
  const raw = isPlainObject(payload) && Array.isArray(payload.rounds) ? payload.rounds
    : isPlainObject(payload) && isPlainObject(payload.data) && Array.isArray(payload.data.rounds) ? payload.data.rounds : null;
  if (!raw || !isPlainObject(payload) || !BACKUP_APP_IDS.includes(payload.app)) return { error: 'Das ist keine Runden-Datei des Golf Pocket Trainers.' };
  const incoming = sanitizeScoredRounds(raw.map(r => (isPlainObject(r) ? { ...r, status: 'done' } : r)))
    .filter(r => r.h.some(x => x.s !== null));
  const ids = new Set(scoredRounds.map(r => r.id));
  const sigs = new Set(scoredRounds.map(roundSignature));
  const added = incoming.filter(r => !ids.has(r.id) && !sigs.has(roundSignature(r)));
  if (!added.length) return { added: 0, skipped: incoming.length };
  withXpFeedback(() => {
    scoredRounds = [...scoredRounds, ...added].slice(0, ROUNDS_MAX);
    // Als Training (Golf-Form, Serie, XP) zählen nur Runden aus dem laufenden Jahr – ältere Runden sind Historie
    const yearStart = `${localDateKey().slice(0, 4)}-01-01`;
    [...new Set(added.map(r => r.date))].filter(day => day >= yearStart).forEach(day => syncRoundCreditForDay(day, true));
    // Verlauf nach Datum ordnen, damit alte Runden keine neueren Einträge verdrängen
    activityLog.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    savePersistedState();
  }, () => `${added.length} ${added.length === 1 ? 'Runde' : 'Runden'} importiert ⛳`);
  return { added: added.length, skipped: incoming.length - added.length };
}

function handleRoundsImportFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('Datei ist zu groß.'); return; }
  const reader = new FileReader();
  reader.onerror = () => showToast('Datei konnte nicht gelesen werden.');
  reader.onload = () => {
    let payload;
    try { payload = JSON.parse(String(reader.result)); } catch (e) { showToast('Keine gültige Runden-Datei (JSON nicht lesbar).'); return; }
    const res = importScoredRounds(payload);
    if (res.error) { showToast(res.error, 5000); return; }
    if (!res.added) showToast(res.skipped ? 'Alle Runden aus der Datei sind schon vorhanden.' : 'Keine Runden in der Datei gefunden.', 4000);
    else if (res.skipped) setTimeout(() => showToast(`${res.skipped} Runden waren schon vorhanden und wurden übersprungen.`, 4000), 4300);
    updateMenuBadges();
    renderTodayShortcuts();
    setRoundsMode('list');
  };
  reader.readAsText(file);
}

function openDrillsForLeak(key) {
  switchMainTab('drills');
  if (DRILL_FILTERS.some(f => f.key === key)) setTrainingFilter(key);
}

const BAG_STARTER = ['driver', 'w3', 'h4', 'i5', 'i6', 'i7', 'i8', 'i9', 'pw', 'gw', 'sw', 'putter'];
const BAG_MAX_CLUBS = 14;   // Regel 4.1b
let myBag = [];             // { id, key, name, min, max }
let bagIsDefault = true;    // v4.57.0: Standard-Bag, bis du etwas änderst

// Standard-Bag: 12 typische Schläger mit Richtwerten für Durchschnitts-Amateure
function defaultBagClubs() {
  const stamp = Date.now().toString(36);
  return BAG_STARTER.map(k => { const c = bagCatalogOf(k); return { id: `${k}-${stamp}`, key: k, name: c.name, min: c.min, max: c.max }; });
}

// Jede Änderung macht aus dem Standard-Bag dein eigenes
function markBagCustomized() {
  bagIsDefault = false;
}

function bagCatalogOf(key) {
  return BAG_CATALOG.find(c => c.key === key) || null;
}

function sanitizeBag(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(c => {
    if (!isPlainObject(c) || typeof c.id !== 'string' || !/^[a-z0-9-]{1,30}$/.test(c.id) || out.some(x => x.id === c.id)) return;
    const cat = bagCatalogOf(c.key);
    const name = cleanCourseName(c.name).slice(0, 30) || (cat ? cat.name : '');
    if (!name) return;
    let min = sanitizeRoundInt(c.min, 0, 400);
    let max = sanitizeRoundInt(c.max, 0, 400);
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    out.push({ id: c.id, key: cat ? cat.key : 'custom', name, min, max });
  });
  return out.slice(0, 30);
}

// Sortierung: Katalog-Reihenfolge, eigene Schläger nach Weite einsortiert
function sortedBag() {
  const order = (c) => {
    const i = BAG_CATALOG.findIndex(x => x.key === c.key);
    if (i >= 0) return i;
    // eigener Schläger: vor dem ersten Katalog-Schläger mit kleinerer Weite
    const ref = c.max ?? c.min;
    if (ref === null) return BAG_CATALOG.length - 1.5;
    const j = BAG_CATALOG.findIndex(x => x.max !== null && x.max < ref);
    return (j < 0 ? BAG_CATALOG.length - 1 : j) - 0.5;
  };
  return [...myBag].sort((a, b) => order(a) - order(b));
}

function addBagClub(key) {
  const cat = bagCatalogOf(key);
  if (!cat || myBag.some(c => c.key === key)) return;
  myBag.push({ id: `${key}-${Date.now().toString(36)}`, key, name: cat.name, min: cat.min, max: cat.max });
  markBagCustomized();
  savePersistedState();
  if (myBag.length === BAG_MAX_CLUBS + 1) showToast('Achtung: Mehr als 14 Schläger sind im Turnier nicht erlaubt (Regel 4.1b).', 4500);
  renderBagView();
  updateMenuBadges();
}

function addCustomBagClub() {
  const input = document.getElementById('bagCustomName');
  const name = cleanCourseName(input ? input.value : '').slice(0, 30);
  if (!name) { showToast('Gib einen Namen für den Schläger ein, z. B. „Driving Iron“.'); return; }
  myBag.push({ id: `custom-${Date.now().toString(36)}`, key: 'custom', name, min: null, max: null });
  markBagCustomized();
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast(`${name} hinzugefügt – trag jetzt die Weite ein.`);
}

function removeBagClub(id) {
  const c = myBag.find(x => x.id === id);
  if (!c) return;
  myBag = myBag.filter(x => x !== c);
  markBagCustomized();
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast(`${c.name} aus dem Bag entfernt.`);
}

function fillStarterBag() {
  if (myBag.length) return;
  myBag = defaultBagClubs();
  bagIsDefault = true;
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast('Standard-Bag angelegt – passe Schläger und Weiten an dein Bag an.', 4000);
}

function resetBagToDefault() {
  if (!bagIsDefault && !window.confirm('Dein Bag auf das Standard-Bag (12 Schläger mit Richtwerten) zurücksetzen?\n\nDeine eingetragenen Schläger und Weiten gehen dabei verloren. Gespielte Runden bleiben unverändert.')) return;
  myBag = defaultBagClubs();
  bagIsDefault = true;
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast('Standard-Bag wiederhergestellt.', 2400);
}

function acceptDefaultBag() {
  markBagCustomized();
  savePersistedState();
  renderBagView();
  showToast('Bag übernommen – du kannst es jederzeit weiter anpassen.', 3000);
}

function clearBag() {
  if (!myBag.length || !window.confirm('Alle Schläger aus deinem Bag entfernen?')) return;
  myBag = [];
  markBagCustomized();
  savePersistedState();
  renderBagView();
  updateMenuBadges();
}

function updateBagDistance(id, field, value) {
  const c = myBag.find(x => x.id === id);
  if (!c) return;
  const n = value === '' ? null : Math.round(Number(value));
  c[field] = Number.isFinite(n) && n >= 0 && n <= 400 ? n : null;
  markBagCustomized();
  if (c.min !== null && c.max !== null && c.min > c.max) {
    if (field === 'min') c.max = c.min; else c.min = c.max;
    const other = document.getElementById(`bag-${field === 'min' ? 'max' : 'min'}-${id}`);
    if (other) other.value = field === 'min' ? c.max : c.min;
  }
  savePersistedState();
  renderBagChart();
  renderBagFinder();
}

function bagGapsAndOverlaps(list) {
  const withDist = list.filter(c => c.min !== null && c.max !== null && c.max > 0).sort((a, b) => b.max - a.max);
  const notes = [];
  for (let i = 0; i < withDist.length - 1; i++) {
    const a = withDist[i], b = withDist[i + 1];
    const gap = a.min - b.max;
    if (gap >= 15) notes.push({ type: 'gap', text: `Lücke von ${gap} m zwischen ${a.name} (ab ${a.min} m) und ${b.name} (bis ${b.max} m).` });
  }
  for (let i = 0; i < withDist.length - 1; i++) {
    const a = withDist[i], b = withDist[i + 1];
    if (a.max - b.max <= 3 && Math.abs(a.min - b.min) <= 3) notes.push({ type: 'overlap', text: `${a.name} und ${b.name} gehen fast gleich weit – einer davon ist eventuell überflüssig.` });
  }
  return notes;
}

function renderBagChart() {
  const el = document.getElementById('bagChart');
  if (!el) return;
  const list = sortedBag().filter(c => c.min !== null || c.max !== null);
  if (!list.length) { el.innerHTML = '<p class="sc-hint">Trag bei deinen Schlägern die Weiten ein – dann siehst du hier deine Distanz-Abstufung.</p>'; return; }
  const top = Math.max(50, ...list.map(c => c.max ?? c.min ?? 0));
  const scale = Math.ceil(top / 50) * 50;
  const notes = bagGapsAndOverlaps(list);
  el.innerHTML = `
    <div class="bag-chart" role="img" aria-label="Weiten deiner Schläger">
      ${list.map(c => {
        const lo = c.min ?? c.max, hi = c.max ?? c.min;
        const left = (lo / scale) * 100, width = Math.max(1.5, ((hi - lo) / scale) * 100);
        return `<div class="bag-bar-row">
          <span class="bag-bar-name">${escRound(c.name)}</span>
          <span class="bag-bar-track"><i style="left: ${left}%; width: ${width}%;"></i></span>
          <span class="bag-bar-val">${lo === hi ? lo : `${lo}–${hi}`} m</span>
        </div>`;
      }).join('')}
      <div class="bag-bar-row bag-axis"><span></span><span class="bag-bar-track bag-axis-track">${[0, 0.5, 1].map(f => `<b style="left: ${f * 100}%;">${Math.round(scale * f)} m</b>`).join('')}</span><span></span></div>
    </div>
    ${notes.map(n => `<div class="md-chal-note"><span class="material-symbols-rounded">${n.type === 'gap' ? 'straighten' : 'compare_arrows'}</span><span>${escRound(n.text)}</span></div>`).join('')}`;
}

function renderBagFinder() {
  const out = document.getElementById('bagFinderResult');
  const input = document.getElementById('bagFinderInput');
  if (!out || !input) return;
  const d = Math.round(Number(input.value));
  if (!input.value || !Number.isFinite(d) || d <= 0) { out.innerHTML = ''; return; }
  const list = sortedBag().filter(c => c.min !== null && c.max !== null && c.max > 0);
  if (!list.length) { out.innerHTML = '<span class="sc-hint">Trag zuerst die Weiten deiner Schläger ein.</span>'; return; }
  const fits = list.filter(c => d >= c.min && d <= c.max);
  let text;
  if (fits.length) {
    text = fits.length === 1 ? `<strong>${escRound(fits[0].name)}</strong> passt für ${d} m.` : `Für ${d} m passen: <strong>${fits.map(c => escRound(c.name)).join(' oder ')}</strong> – bei Gegenwind oder bergauf den längeren nehmen.`;
  } else {
    const nearest = [...list].sort((a, b) => Math.min(Math.abs(d - a.min), Math.abs(d - a.max)) - Math.min(Math.abs(d - b.min), Math.abs(d - b.max)))[0];
    const longest = list.reduce((a, b) => (b.max > a.max ? b : a));
    text = d > longest.max
      ? `${d} m ist weiter als dein längster Schläger (${escRound(longest.name)}, bis ${longest.max} m) – lieber vorlegen.`
      : `Kein Schläger deckt genau ${d} m ab. Am nächsten liegt <strong>${escRound(nearest.name)}</strong> (${nearest.min}–${nearest.max} m) – mit kürzerem oder vollerem Schwung.`;
  }
  out.innerHTML = `<div class="md-chal-note"><span class="material-symbols-rounded">sports_golf</span><span>${text}</span></div>`;
}

function renderBagView() {
  const root = document.getElementById('bagRoot');
  if (!root) return;
  const list = sortedBag();
  const count = list.length;
  const available = BAG_CATALOG.filter(c => !myBag.some(b => b.key === c.key));
  const groups = [...new Set(available.map(c => c.group))];
  const over = count > BAG_MAX_CLUBS;

  root.innerHTML = `
  <article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">backpack</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${bagIsDefault ? 'Standard-Bag' : 'Mein Bag'} · ${count} von ${BAG_MAX_CLUBS} Schlägern</span>
        <span class="md-today-title">${count ? (over ? `${count - BAG_MAX_CLUBS} Schläger zu viel für ein Turnier` : 'Deine Schläger und wie weit du sie schlägst') : 'Stell dein Bag zusammen'}</span>
      </span>
    </div>
    <div class="md-mini-bar"><i style="width: ${Math.min(100, (count / BAG_MAX_CLUBS) * 100)}%;${over ? ' background-color: var(--md-sys-color-error);' : ''}"></i></div>
    ${over ? '<div class="md-chal-note" style="color: var(--md-sys-color-error);"><span class="material-symbols-rounded" style="color: inherit;">warning</span><span>Regel 4.1b: Höchstens 14 Schläger. Jeder weitere kostet 2 Strafschläge pro Loch (max. 4 pro Runde).</span></div>' : ''}
    ${bagIsDefault && count ? `<div class="bag-default-note">
      <span class="material-symbols-rounded" aria-hidden="true">tune</span>
      <div>
        <strong>Das ist ein Standard-Bag</strong>
        <span>12 typische Schläger mit Richtwerten für Durchschnitts-Amateure. Mach es zu deinem: unten Schläger entfernen oder hinzufügen und deine echten Weiten eintragen – jede Änderung wird sofort gespeichert.</span>
        <button type="button" class="md-tonal-btn" onclick="acceptDefaultBag()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Passt so – übernehmen</span></button>
      </div>
    </div>` : ''}
    ${count ? '' : `<button type="button" class="md-filled-btn" style="width: 100%; height: 3rem;" onclick="fillStarterBag()"><span class="material-symbols-rounded" style="font-size: 18px;">auto_awesome</span><span>Standard-Set vorschlagen (12 Schläger)</span></button>
      <p class="sc-hint">Oder wähle unten einzeln die Schläger aus, die in deinem Bag sind.</p>`}
  </article>

  ${count ? `
  <div class="md-home-section">Schläger &amp; Weiten (Carry in Metern, von – bis)</div>
  <div class="md-home-stack" style="gap: 0.4rem;">
    ${list.map(c => {
      const isPutter = c.key === 'putter';
      const input = (field) => `<span class="bag-input-wrap"><input id="bag-${field}-${c.id}" class="sc-input" type="number" inputmode="numeric" min="0" max="400" placeholder="–" aria-label="${escRound(c.name)}: Weite ${field === 'min' ? 'von' : 'bis'} in Metern" value="${c[field] ?? ''}" onchange="updateBagDistance('${c.id}', '${field}', this.value)" /><span>m</span></span>`;
      return `<div class="bag-club">
        <strong class="bag-club-name">${escRound(c.name)}</strong>
        ${isPutter ? '<span class="sc-hint bag-club-putter">keine Weite nötig</span>' : `<span class="bag-range">${input('min')}<span class="bag-range-dash" aria-hidden="true">–</span>${input('max')}</span>`}
        <button type="button" class="md-icon-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(c.name)} entfernen" onclick="removeBagClub('${c.id}')"><span class="material-symbols-rounded" style="font-size: 20px;">delete</span></button>
      </div>`;
    }).join('')}
  </div>

  <div class="md-home-section">Deine Distanz-Abstufung</div>
  <article class="md-home-card">
    <div id="bagChart"></div>
  </article>

  ${(() => { const done = finishedRounds(); const html = clubApproachHtml(done, `aus ${done.length} ${done.length === 1 ? 'Runde' : 'Runden'}`); return html ? `<div class="md-home-section">Genauigkeit ins Grün</div><article class="md-home-card">${html}</article>` : ''; })()}

  <div class="md-home-section">Welcher Schläger?</div>
  <article class="md-home-card">
    <label class="sc-field">Entfernung zum Ziel
      <span class="bag-input-wrap"><input id="bagFinderInput" class="sc-input" type="number" inputmode="numeric" min="1" max="400" placeholder="z. B. 135" oninput="renderBagFinder()" /><span>m</span></span>
    </label>
    <div id="bagFinderResult"></div>
  </article>` : ''}

  <div class="md-home-section">Schläger hinzufügen</div>
  <article class="md-home-card">
    ${groups.map(g => `<div style="display: flex; flex-direction: column; gap: 0.35rem;">
      <span class="md-today-label">${g}</span>
      <div class="sc-chips" style="justify-content: flex-start;">
        ${available.filter(c => c.group === g).map(c => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="addBagClub('${c.key}')"><span class="material-symbols-rounded">add</span>${c.name}</button>`).join('')}
      </div>
    </div>`).join('')}
    <div style="display: flex; flex-direction: column; gap: 0.35rem;">
      <span class="md-today-label">Eigener Schläger</span>
      <div style="display: flex; gap: 0.45rem;">
        <input id="bagCustomName" class="sc-input" type="text" maxlength="30" placeholder="z. B. Driving Iron, 46° Wedge" onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomBagClub();}" />
        <button type="button" class="md-tonal-btn" style="height: 44px; flex-shrink: 0;" onclick="addCustomBagClub()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Hinzufügen</span></button>
      </div>
    </div>
  </article>

  <p class="sc-hint">Die vorgeschlagenen Weiten sind Richtwerte für Durchschnitts-Amateure (Carry, ohne Ausrollen). Am besten misst du deine echten Weiten auf der Range oder dem Platz und trägst sie hier ein.</p>
  <div class="md-home-btns" style="flex-wrap: wrap; justify-content: flex-start;">
    ${bagIsDefault ? '' : '<button type="button" class="md-text-btn" style="flex: 0 0 auto;" onclick="resetBagToDefault()"><span class="material-symbols-rounded" style="font-size: 18px;">restart_alt</span><span>Auf Standard-Bag zurücksetzen</span></button>'}
    ${count ? '<button type="button" class="md-text-btn" style="flex: 0 0 auto; color: var(--md-sys-color-error);" onclick="clearBag()"><span class="material-symbols-rounded" style="font-size: 18px;">delete_sweep</span><span>Bag leeren</span></button>' : ''}
  </div>`;
  renderBagChart();
}

function renderTodayShortcuts() {
  renderTodayFormHero();
  const due = renderTodayChallengeCard();
  renderTodayPromoCard();
  renderTodayRoundCard();
  // Fällige Challenge-Einheit steht vor dem Tagestraining
  const stack = document.getElementById('todayTrainStack');
  const ch = document.getElementById('todayChallengeCard');
  const ck = document.getElementById('dailyCheckinCard');
  if (stack && ch && ck) {
    if (due && stack.firstElementChild !== ch) stack.insertBefore(ch, ck);
    if (!due && stack.firstElementChild !== ck) stack.insertBefore(ck, ch);
  }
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
  const bb = document.getElementById('dropdownBagBadge');
  if (bb) bb.textContent = `${myBag.length}/${BAG_MAX_CLUBS}`;
  const sc = document.getElementById('dropdownScratchBadge');
  if (sc) sc.textContent = `${masteredScratchPillars.size}/${SCRATCH_PILLARS.length}`;
}

function openTodayChallenge() {
  switchMainTab('challenge');
  jumpToNextChallengeSession();
}

function switchMainTab(tabKey) {
  if (currentMainTab === 'video' && tabKey !== 'video') {
    stopSwingCamera(false);
  }
  if (tabKey !== 'technique' && typeof proVideoPause === 'function') proVideoPause();
  const tabChanged = currentMainTab !== tabKey;
  currentMainTab = tabKey;
  const group = SECTION_GROUP[tabKey];
  if (group) { lastSectionInGroup[group] = tabKey; lastNavSection = tabKey; }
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
    stats: 'tabStats',
    progress: 'tabProgress',
    rounds: 'tabRounds',
    bag: 'tabBag',
    courses: 'tabCourses'
  };

  Object.entries(sections).forEach(([key, elId]) => {
    const el = document.getElementById(elId);
    if (el) el.classList.toggle('hidden', key !== tabKey);
  });

  if (tabKey === 'technique') renderClubView();
  if (tabKey === 'warmup') renderWarmupView();
  if (tabKey === 'drills') { showDrillsGuideOnFirstVisit(); renderDrillsView(); }
  if (tabKey === 'comparator') setComparator(parseInt(document.getElementById('compSlider')?.value || '2', 10));
  if (tabKey === 'rules') renderRulesView();
  if (tabKey === 'scratch') renderScratchView();
  if (tabKey === 'video') renderVideoSwingTool();
  if (tabKey === 'challenge') renderChallenge40View();
  if (tabKey === 'stats' || tabKey === 'progress') renderStatsView();
  if (tabKey === 'stats') renderTodayShortcuts();
  if (tabKey === 'rounds') renderRoundsView();
  if (tabKey === 'courses') renderCoursesView();
  if (tabKey === 'bag') renderBagView();
}

/* ========================================================================
   MENTAL TEE-BOX (Spruch wechselt per Tipp)
   ======================================================================== */
function restartMentalProgressBar() {
  const bar = document.getElementById('mentalProgressBar');
  if (!bar) return;
  bar.classList.remove('running');
  void bar.offsetWidth;
  if (isMentalAutoPlaying) {
    bar.classList.add('running');
  }
}

function renderMentalQuote(withFade = true) {
  const q = MENTAL_QUOTES[mentalQuoteIdx % MENTAL_QUOTES.length];
  const contentEl = document.getElementById('mentalQuoteContent');
  const textEl = document.getElementById('mentalInlineText');
  const authorEl = document.getElementById('mentalInlineAuthor');
  if (!textEl || !authorEl) return;

  if (withFade && contentEl) {
    contentEl.classList.add('fading');
    setTimeout(() => {
      textEl.textContent = q.text;
      authorEl.textContent = `— ${q.author}`;
      contentEl.classList.remove('fading');
      restartMentalProgressBar();
    }, 200);
  } else {
    textEl.textContent = q.text;
    authorEl.textContent = `— ${q.author}`;
    restartMentalProgressBar();
  }
}

function startMentalAutoTimer() {
  if (mentalAutoInterval) clearInterval(mentalAutoInterval);
  if (!isMentalAutoPlaying) return;
  mentalAutoInterval = setInterval(() => {
    mentalQuoteIdx = (mentalQuoteIdx + 1) % MENTAL_QUOTES.length;
    renderMentalQuote(true);
  }, 10000);
}

function nextMentalQuote() {
  mentalQuoteIdx = (mentalQuoteIdx + 1) % MENTAL_QUOTES.length;
  renderMentalQuote(true);
  if (isMentalAutoPlaying) startMentalAutoTimer();
}

function toggleMentalAutoPlay() {
  isMentalAutoPlaying = !isMentalAutoPlaying;
  const iconEl = document.getElementById('mentalPlayPauseIcon');
  if (iconEl) iconEl.textContent = isMentalAutoPlaying ? 'pause' : 'play_arrow';
  if (isMentalAutoPlaying) {
    restartMentalProgressBar();
    startMentalAutoTimer();
  } else {
    if (mentalAutoInterval) clearInterval(mentalAutoInterval);
    const bar = document.getElementById('mentalProgressBar');
    if (bar) bar.classList.remove('running');
  }
}

/* ========================================================================
   TAB 1: SCHLAGTECHNIK & 2-COLUMN VISUAL STAGE
   ======================================================================== */
function selectClubDiscipline(clubId) {
  currentClubId = clubId;
  currentVariantIdx = 0;
  renderClubView();
}

function selectSubVariant(idx) {
  currentVariantIdx = idx;
  renderClubView();
}

function switchRightStageView(viewType) {
  currentRightStageView = viewType;
  document.getElementById('btnViewTop')?.classList.toggle('selected', viewType === 'top');
  document.getElementById('btnViewSide')?.classList.toggle('selected', viewType === 'side');
  document.getElementById('svgTopContainer')?.classList.toggle('hidden', viewType !== 'top');
  document.getElementById('svgSideContainer')?.classList.toggle('hidden', viewType !== 'side');

  const disc = GOLF_DISCIPLINES.find(d => d.id === currentClubId) || GOLF_DISCIPLINES[0];
  const variant = disc.variants[currentVariantIdx] || disc.variants[0];
  const noteEl = document.getElementById('rightStageNote');
  if (noteEl && variant) {
    noteEl.textContent = viewType === 'top' ? variant.topNote : variant.sideNote;
  }
}

function replayRightStagePulse() {
  const disc = GOLF_DISCIPLINES.find(d => d.id === currentClubId) || GOLF_DISCIPLINES[0];
  const variant = disc.variants[currentVariantIdx] || disc.variants[0];
  if (!variant) return;
  renderTopViewSVG(variant.svgConfig);
  renderSideViewSVG(variant.svgConfig);
}

function jumpToDrillsForCurrentClub() {
  currentTrainingFilter = currentClubId;
  switchMainTab('drills');
}

function renderClubView() {
  const disc = GOLF_DISCIPLINES.find(d => d.id === currentClubId) || GOLF_DISCIPLINES[0];
  const variant = disc.variants[currentVariantIdx] || disc.variants[0];

  const bar = document.getElementById('clubSelectorBar');
  if (bar) {
    bar.innerHTML = GOLF_DISCIPLINES.map(d => {
      const active = d.id === currentClubId;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="selectClubDiscipline('${d.id}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${d.chipLabel}</span>
        </button>
      `;
    }).join('');
  }

  document.getElementById('discBadge').textContent = disc.badge;
  document.getElementById('discFocus').textContent = disc.focus;
  document.getElementById('discTitle').textContent = disc.title;
  document.getElementById('discSubtitle').textContent = disc.subtitle;

  const subCtrl = document.getElementById('subModeControl');
  if (subCtrl) {
    subCtrl.innerHTML = disc.variants.map((v, idx) => `
      <button type="button" class="md-segmented-btn ${idx === currentVariantIdx ? 'selected' : ''}" onclick="selectSubVariant(${idx})">
        ${v.label}
      </button>
    `).join('');
  }

  renderGolferPostureCanvas(variant.svgConfig, variant.label);
  renderTopViewSVG(variant.svgConfig);
  renderSideViewSVG(variant.svgConfig);

  document.getElementById('golferNote').textContent = variant.golferNote;
  switchRightStageView(currentRightStageView);

  document.getElementById('kpiGrid').innerHTML = variant.kpis.map(k => `
    <div class="md-kpi-card">
      <div class="md-kpi-icon-circle"><span class="material-symbols-rounded">${k.icon}</span></div>
      <div>
        <div class="md-kpi-label">${k.label}</div>
        <div class="md-kpi-value">${k.value}</div>
      </div>
    </div>
  `).join('');

  document.getElementById('discQuoteText').textContent = disc.quote;
  document.getElementById('discQuoteAuthor').textContent = disc.quoteAuthor;
  document.getElementById('btnJumpDrillsText').textContent = `${disc.chipLabel}-Drills ansehen`;

  document.getElementById('listSetup').innerHTML = variant.setup.map(s => `
    <li class="md-tip-item">
      <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
      <span>${s}</span>
    </li>
  `).join('');

  document.getElementById('listPosture').innerHTML = variant.posture.map(s => `
    <li class="md-tip-item">
      <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-tertiary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
      <span>${s}</span>
    </li>
  `).join('');

  document.getElementById('listSwing').innerHTML = variant.swing.map(s => `
    <li class="md-tip-item">
      <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-secondary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
      <span>${s}</span>
    </li>
  `).join('');

  document.getElementById('mistakesGrid').innerHTML = variant.mistakes.map(m => `
    <div class="md-mistake-item">
      <div>
        <div style="font-weight: 700; font-size: 0.94rem; color: var(--md-sys-color-error);">${m.title}</div>
        <div style="font-size: 0.83rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.25rem;"><strong>Ursache:</strong> ${m.cause}</div>
      </div>
      <div class="md-pro-fix-box">
        <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">build</span>
        <span><strong>Sofort-Korrektur:</strong> ${m.fix}</span>
      </div>
    </div>
  `).join('');
}

/* ========================================================================
   PRO-SCHWUNG IM VIDEO (YouTube-Zeitlupe je Schläger)
   Eingebettet über die YouTube-IFrame-API: Zeitlupe, Einzelbild-Schritte
   und eigene Phasen-Marker (lokal gespeichert).
   ======================================================================== */
const PRO_SWING_VIDEOS = {
  driver:  { id: 'foVZXKXmxsc', player: 'Rory McIlroy', club: 'Driver', view: 'Frontal', channel: "Mike's 3D Life" },
  irons:   { id: 'ro7RZErg7ng', player: 'Rory McIlroy', club: 'Eisen', view: 'Frontal', channel: "Mike's 3D Life" },
  wedges:  { id: 'hKZJYpkG-eg', player: 'Jordan Spieth', club: 'Chip & Pitch', view: 'Zeitlupe, 240 fps', channel: "Mike's 3D Life" },
  bunker:  { id: 'xgc_DtbczoQ', player: 'Rory McIlroy', club: 'Bunkerschlag', view: 'Von hinten & frontal, Super-Zeitlupe', channel: 'Fore Right' },
  putting: { id: 'a762Plp6VeU', player: 'Rory McIlroy', club: 'Putter', view: '300 fps', channel: 'QuinticConsultancy' },
  basics:  { id: '8eXEvgmWB5M', player: 'Lehrvideo', club: 'Neutraler Golfgriff', view: 'Schritt für Schritt erklärt', channel: 'Golfreich', lesson: true },
  align:   { id: 'uHvsrpJpmVU', player: 'Lehrvideo', club: 'Richtig ausrichten', view: 'In vier Schritten erklärt', channel: 'GOLFSTUN.DE', lesson: true },
  shaping: { id: 'JDRiYDebEtw', player: 'Draw vs. Fade', club: 'Schwungvergleich', view: 'Zeitlupe (Englisch)', channel: 'WorldClassGolf – Craig Hanson & Dr. Rob Neal' }
};

const PRO_SWING_PHASES = {
  full: ['Ansprechen', 'Rückschwung', 'Top', 'Übergang', 'Abschwung', 'Treffmoment', 'Durchschwung', 'Finish'],
  chip: ['Ansprechen', 'Rückschwung', 'Treffmoment', 'Finish'],
  putt: ['Ansprechen', 'Rückschwung', 'Treffmoment', 'Durchschwung'],
  bunker: ['Ansprechen', 'Rückschwung', 'Sandkontakt', 'Finish'],
  lesson: []
};

const PRO_SWING_TIPS = {
  full: [
    'Aus der Hüfte nach vorne geneigt, Knie leicht gebeugt, Arme hängen locker unter den Schultern.',
    'Schultern, Arme und Schläger starten gemeinsam. Bei 9 Uhr ist der linke Arm waagrecht und der Schaft zeigt nach oben.',
    'Schultern ca. 90° gedreht, Hüfte ca. 45°. Linker Arm gestreckt, rechter Ellbogen zeigt zum Boden.',
    'Der Abschwung startet unten: Gewicht nach links, während Arme und Schläger noch oben sind.',
    'Schaft parallel zum Boden, Winkel in den Handgelenken (Lag) halten, Hüfte öffnet sich.',
    'Hände vor dem Ball, Hüfte geöffnet, Kopf hinter dem Ball, ca. 80 % Gewicht links.',
    'Beide Arme strecken sich zum Ziel, der Körper dreht weiter, die rechte Ferse löst sich.',
    'Körper zeigt zum Ziel, Gewicht komplett links, rechter Fuß auf der Spitze – Balance halten.'
  ],
  chip: [
    'Schmaler Stand, Gewicht ca. 60–70 % links, Hände vor dem Ball.',
    'Kurzer Rückschwung aus den Schultern, Handgelenke bleiben ruhig.',
    'Hände führen vor dem Schlägerkopf – erst Ball, dann Boden.',
    'Kurzes, tiefes Finish mit flachem linken Handgelenk.'
  ],
  bunker: [
    'Offener Stand und offene Schlagfläche, Ball etwas links der Mitte, Füße leicht in den Sand eingraben.',
    'Voller, lockerer Rückschwung – die Handgelenke winkeln früh ab.',
    'Der Schläger trifft den Sand ca. 3–5 cm vor dem Ball – der Ball fliegt auf einem Sandkissen heraus.',
    'Volles Finish durchschwingen, nicht im Sand abbremsen.'
  ],
  putt: [
    'Augen über dem Ball, Arme hängen locker, Schultern und Arme bilden ein Fünfeck.',
    'Die Schultern schaukeln wie ein Pendel – Hände bleiben passiv.',
    'Der Putter trifft den Ball leicht aufwärts, der Kopf bleibt ruhig.',
    'Durchschwung etwa so lang wie der Rückschwung, erst danach aufschauen.'
  ]
};

const ProVideo = { key: '', player: null, ready: false, speed: 1, editMarkers: false, apiPromise: null, video: null, type: 'full' };

function proVideoLoadApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ProVideo.apiPromise) return ProVideo.apiPromise;
  ProVideo.apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); resolve(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { ProVideo.apiPromise = null; reject(new Error('api')); };
    document.head.appendChild(s);
    setTimeout(() => reject(new Error('timeout')), 12000);
  });
  return ProVideo.apiPromise;
}

function proVideoMarkers() {
  try { return JSON.parse(localStorage.getItem('gpg_video_markers') || '{}'); } catch (e) { return {}; }
}

function proVideoSaveMarkers(all) {
  try { localStorage.setItem('gpg_video_markers', JSON.stringify(all)); } catch (e) {}
}

function proVideoFmt(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function proVideoStart() {
  const v = ProVideo.video;
  const frame = document.getElementById('pvFrame');
  if (!v || !frame) return;
  frame.innerHTML = '<div id="pvPlayer"></div><div class="pv-loading">Video wird geladen …</div>';
  proVideoLoadApi().then(() => {
    if (!document.getElementById('pvPlayer')) return;
    ProVideo.player = new YT.Player('pvPlayer', {
      videoId: v.id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { rel: 0, playsinline: 1, modestbranding: 1, autoplay: 1, controls: 1 },
      events: {
        onReady: e => {
          ProVideo.ready = true;
          frame.querySelector('.pv-loading')?.remove();
          try { e.target.setPlaybackRate(ProVideo.speed); e.target.playVideo(); } catch (err) {}
          proVideoSyncControls();
        },
        onStateChange: () => proVideoSyncControls(),
        onError: () => proVideoFallback()
      }
    });
  }).catch(() => proVideoFallback());
}

function proVideoFallback() {
  const v = ProVideo.video;
  const frame = document.getElementById('pvFrame');
  if (!frame || !v) return;
  ProVideo.player = null;
  ProVideo.ready = false;
  frame.innerHTML = `<div class="pv-offline">
      <span class="material-symbols-rounded" style="font-size: 32px;">wifi_off</span>
      <div>Das Video braucht eine Internetverbindung.</div>
      <a class="md-tonal-btn" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener noreferrer" style="text-decoration: none;">Auf YouTube öffnen</a>
    </div>`;
  proVideoSyncControls();
}

function proVideoToggle() {
  const p = ProVideo.player;
  if (!p || !ProVideo.ready) { proVideoStart(); return; }
  const st = p.getPlayerState();
  if (st === 1 || st === 3) p.pauseVideo(); else p.playVideo();
}

function proVideoStep(dir) {
  const p = ProVideo.player;
  if (!p || !ProVideo.ready) return;
  p.pauseVideo();
  const t = Math.max(0, (p.getCurrentTime() || 0) + dir / 30);
  p.seekTo(t, true);
  setTimeout(proVideoSyncControls, 120);
}

function proVideoSpeed(s) {
  ProVideo.speed = s;
  if (ProVideo.player && ProVideo.ready) { try { ProVideo.player.setPlaybackRate(s); } catch (e) {} }
  proVideoSyncControls();
}

function proVideoToggleEdit() {
  ProVideo.editMarkers = !ProVideo.editMarkers;
  proVideoSyncControls();
}

function proVideoPhase(i) {
  const v = ProVideo.video;
  if (!v) return;
  const all = proVideoMarkers();
  const mine = all[v.id] || {};
  const p = ProVideo.player;
  if (ProVideo.editMarkers) {
    if (!p || !ProVideo.ready) { proVideoToast('Starte zuerst das Video und pausiere an der passenden Stelle.'); return; }
    p.pauseVideo();
    mine[i] = Math.round((p.getCurrentTime() || 0) * 100) / 100;
    all[v.id] = mine;
    proVideoSaveMarkers(all);
    proVideoToast(`Marker „${PRO_SWING_PHASES[ProVideo.type][i]}“ bei ${proVideoFmt(mine[i])} gesetzt.`);
  } else if (mine[i] != null) {
    if (!p || !ProVideo.ready) { proVideoStart(); setTimeout(() => proVideoPhase(i), 1800); return; }
    p.pauseVideo();
    p.seekTo(mine[i], true);
  }
  proVideoShowTip(i);
  proVideoSyncControls();
}

function proVideoShowTip(i) {
  const box = document.getElementById('pvTip');
  if (!box) return;
  const name = PRO_SWING_PHASES[ProVideo.type][i];
  box.innerHTML = `<span class="pv-tip-num">${i + 1}</span><div><strong>${name}</strong><div>${PRO_SWING_TIPS[ProVideo.type][i]}</div></div>`;
  box.dataset.idx = String(i);
}

function proVideoToast(msg) {
  if (typeof showToast === 'function') { showToast(msg); return; }
  const box = document.getElementById('pvHint');
  if (box) box.textContent = msg;
}

function proVideoSyncControls() {
  const root = document.getElementById('proVideoRoot');
  if (!root || !ProVideo.video) return;
  const p = ProVideo.player;
  let playing = false;
  try { playing = !!(p && ProVideo.ready && [1, 3].includes(p.getPlayerState())); } catch (e) {}
  const icon = root.querySelector('.pv-play-icon');
  if (icon) icon.textContent = playing ? 'pause' : 'play_arrow';
  root.querySelectorAll('.pv-speed').forEach(b => b.classList.toggle('selected', +b.dataset.speed === ProVideo.speed));
  const mine = proVideoMarkers()[ProVideo.video.id] || {};
  const tipIdx = +(document.getElementById('pvTip')?.dataset.idx ?? -1);
  root.querySelectorAll('.pv-phase').forEach((b, i) => {
    const has = mine[i] != null;
    b.classList.toggle('has-marker', has);
    b.classList.toggle('selected', i === tipIdx);
    const t = b.querySelector('.pv-phase-time');
    if (t) t.textContent = has ? proVideoFmt(mine[i]) : '';
  });
  const edit = root.querySelector('.pv-edit');
  if (edit) {
    edit.classList.toggle('selected', ProVideo.editMarkers);
    edit.querySelector('.pv-edit-label').textContent = ProVideo.editMarkers ? 'Fertig' : 'Marker setzen';
  }
  const hint = document.getElementById('pvHint');
  if (hint) {
    const count = Object.keys(mine).length;
    hint.textContent = ProVideo.editMarkers
      ? 'Video an der Stelle pausieren (Einzelbild-Tasten helfen) und dann die Phase antippen.'
      : count ? 'Phase antippen: springt zu deinem Marker und zeigt den Tipp.' : 'Tipp: Mit „Marker setzen“ legst du einmalig fest, wo jede Phase im Video ist.';
  }
}

function proVideoPause() {
  try { if (ProVideo.player && ProVideo.ready) ProVideo.player.pauseVideo(); } catch (e) {}
}

function renderGolferPostureCanvas(cfg, subLabel) {
  const container = document.getElementById('svgGolferContainer');
  if (!container) return;
  const clubId = typeof currentClubId !== 'undefined' ? currentClubId : 'driver';
  const l = (subLabel || '').toLowerCase();
  const vKey = clubId === 'wedges' && l.includes('bunker') ? 'bunker'
    : clubId === 'basics' && l.includes('ausrichtung') ? 'align'
    : clubId;
  const v = PRO_SWING_VIDEOS[vKey] || PRO_SWING_VIDEOS.irons;
  const type = v.lesson ? 'lesson' : vKey === 'bunker' ? 'bunker' : cfg.clubType === 'putter' ? 'putt' : l.includes('chip') ? 'chip' : 'full';
  const key = v.id + '|' + type;
  if (key === ProVideo.key && document.getElementById('proVideoRoot')) return;
  if (ProVideo.player) { try { ProVideo.player.destroy(); } catch (e) {} }
  ProVideo.player = null;
  ProVideo.ready = false;
  ProVideo.editMarkers = false;
  ProVideo.key = key;
  ProVideo.video = v;
  ProVideo.type = type;
  const phases = PRO_SWING_PHASES[type];
  container.innerHTML = `
    <div id="proVideoRoot" class="pv-root">
      <div id="pvFrame" class="pv-frame">
        <button type="button" class="pv-poster" onclick="proVideoStart()" aria-label="Video abspielen">
          <img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="${v.player} – ${v.club}" loading="lazy" onerror="this.style.display='none'">
          <span class="pv-poster-play"><span class="material-symbols-rounded filled">play_arrow</span></span>
        </button>
      </div>
      <div class="pv-meta">
        <strong>${v.player} · ${v.club}</strong>
        <span>${v.view} · Video: ${v.channel} (YouTube)</span>
      </div>
      <div class="pv-controls">
        <button type="button" class="md-icon-btn" onclick="proVideoStep(-1)" aria-label="Ein Bild zurück" title="Ein Bild zurück"><span class="material-symbols-rounded">skip_previous</span></button>
        <button type="button" class="md-filled-btn pv-play" onclick="proVideoToggle()" aria-label="Abspielen / Pause"><span class="material-symbols-rounded pv-play-icon">play_arrow</span></button>
        <button type="button" class="md-icon-btn" onclick="proVideoStep(1)" aria-label="Ein Bild vor" title="Ein Bild vor"><span class="material-symbols-rounded">skip_next</span></button>
        <div class="md-segmented-group pv-speeds" role="group" aria-label="Geschwindigkeit">
          ${[1, 0.5, 0.25].map(s => `<button type="button" class="md-segmented-btn pv-speed" data-speed="${s}" onclick="proVideoSpeed(${s})">${s === 1 ? '1×' : s === 0.5 ? '½×' : '¼×'}</button>`).join('')}
        </div>
      </div>
      ${type === 'lesson' ? `<div class="pv-hint">Lehrvideo: Nutze Zeitlupe und Einzelbild, um die Hand- bzw. Fußposition genau anzuschauen. Die Checkpunkte findest du unten auf der Seite.</div>` : `
      <div class="pv-phase-head">
        <span>Schwungphasen</span>
        <button type="button" class="md-filter-chip pv-edit" onclick="proVideoToggleEdit()"><span class="material-symbols-rounded" style="font-size: 16px;">bookmark_add</span><span class="pv-edit-label">Marker setzen</span></button>
      </div>
      <div class="pv-phases">
        ${phases.map((n, i) => `<button type="button" class="pv-phase" onclick="proVideoPhase(${i})"><span class="pv-phase-num">${i + 1}</span><span class="pv-phase-name">${n}</span><span class="pv-phase-time"></span></button>`).join('')}
      </div>
      <div id="pvHint" class="pv-hint"></div>
      <div id="pvTip" class="pv-tip" data-idx="-1"></div>`}
    </div>`;
  if (type !== 'lesson') {
    proVideoShowTip(0);
    document.getElementById('pvTip').dataset.idx = '-1';
  }
  proVideoSyncControls();
}

/* ========================================================================
   RIGHT STAGE SVGs: TOP VIEW (STANCE) & SIDE VIEW (SWING PATH)
   ======================================================================== */
function renderTopViewSVG(cfg) {
  const el = document.getElementById('svgTopContainer');
  if (!el) return;
  const cx = 240;
  const half = (cfg.stanceWidth || 132) * 0.55;
  const leftX = cx - half;
  const rightX = cx + half;
  const ballX = cx + (cfg.ballOffset || 0) * 0.9;
  const alignOff = cfg.alignmentOffset || 0;

  el.innerHTML = `
    <svg viewBox="0 0 480 280" role="img" aria-label="Draufsicht Stand und Ausrichtung">
      <text x="16" y="24" fill="var(--svg-text-main)" font-size="12" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">DRAUFSICHT (Stand &amp; Ziel-Linie)</text>
      <text x="16" y="40" fill="var(--svg-text-sub)" font-size="10.5" font-family="Roboto, sans-serif">Zielrichtung: Links ← | Eisenbahnschienen-Ausrichtung</text>

      <line x1="28" y1="86" x2="452" y2="${86 + alignOff * 0.35}" stroke="var(--svg-turf-stroke)" stroke-width="2.2" stroke-dasharray="7 5" class="animate-swing" />
      <polygon points="28,86 38,81 38,91" fill="var(--svg-turf-stroke)" />
      <text x="44" y="76" fill="var(--svg-turf-stroke)" font-size="10" font-weight="700">ZIEL-LINIE</text>

      <line x1="48" y1="${178 - alignOff * 0.35}" x2="432" y2="${178 + alignOff * 0.35}" stroke="var(--svg-overlay-spine)" stroke-width="2" stroke-dasharray="5 5" />
      <text x="48" y="168" fill="var(--svg-overlay-spine)" font-size="10" font-weight="700">KÖRPERLINIE (Füße / Schultern)</text>

      <line x1="${leftX}" y1="242" x2="${rightX}" y2="242" stroke="var(--svg-line-muted)" stroke-width="1.5" />
      <line x1="${leftX}" y1="236" x2="${leftX}" y2="248" stroke="var(--svg-line-muted)" stroke-width="1.5" />
      <line x1="${rightX}" y1="236" x2="${rightX}" y2="248" stroke="var(--svg-line-muted)" stroke-width="1.5" />
      <text x="${cx}" y="258" text-anchor="middle" fill="var(--svg-text-sub)" font-size="10" font-weight="700">Standbreite (${Math.round((cfg.stanceWidth || 132) * 0.42)} cm)</text>

      <g transform="translate(${leftX}, 205) rotate(${cfg.leftFootAngle || -15})">
        <rect x="-11" y="-22" width="22" height="44" rx="10" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.8" />
        <text x="0" y="34" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Links</text>
      </g>

      <g transform="translate(${rightX}, 205) rotate(${cfg.rightFootAngle || 0})">
        <rect x="-11" y="-22" width="22" height="44" rx="10" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.8" />
        <text x="0" y="34" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Rechts</text>
      </g>

      <line x1="${ballX}" y1="86" x2="${ballX}" y2="210" stroke="var(--svg-overlay-shaft)" stroke-width="1.6" stroke-dasharray="3 3" />
      <circle cx="${ballX}" cy="86" r="8" fill="var(--svg-ball-fill)" stroke="var(--svg-ball-stroke)" stroke-width="2" />
      <text x="${ballX}" y="66" text-anchor="middle" fill="var(--svg-text-main)" font-size="10" font-weight="800">BALL</text>
    </svg>
  `;
}

function renderSideViewSVG(cfg) {
  const el = document.getElementById('svgSideContainer');
  if (!el) return;
  const groundY = 212;
  const ballX = 240 + (cfg.ballOffset || 0) * 0.65;
  const lowX = ballX + (cfg.lowPointOffset || -20);
  const ballY = groundY - 7 - (cfg.teeHeight || 0) * 0.65;
  const trajRad = ((cfg.ballTrajectoryAngle || -16) * Math.PI) / 180;
  const endX = 48;
  const endY = Math.max(46, ballY + Math.tan(trajRad) * (ballX - endX));

  el.innerHTML = `
    <svg viewBox="0 0 480 280" role="img" aria-label="Seitenansicht Schwungbahn und Tiefpunkt">
      <text x="16" y="24" fill="var(--svg-text-main)" font-size="12" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">SCHWUNGBAHN &amp; TIEFPUNKT (Low Point)</text>
      <text x="16" y="40" fill="var(--svg-text-sub)" font-size="10.5" font-family="Roboto, sans-serif">Zielrichtung: Links ← | Eintreffwinkel: ${cfg.attackAngle > 0 ? '+' : ''}${cfg.attackAngle}°</text>

      <rect x="24" y="${groundY}" width="432" height="36" rx="10" fill="var(--svg-turf-fill)" />
      <line x1="24" y1="${groundY}" x2="456" y2="${groundY}" stroke="var(--svg-turf-stroke)" stroke-width="2.5" />

      ${cfg.showDivot ? `
        <path d="M ${ballX - 4} ${groundY} Q ${(ballX + lowX) / 2} ${groundY + 14} ${lowX - 18} ${groundY}" fill="#78350F" opacity="0.85" />
        <text x="${(ballX + lowX) / 2 - 9}" y="${groundY + 46}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Divot nach dem Ball</text>
      ` : ''}

      <path d="M ${lowX + 125} 98 Q ${lowX} ${groundY + 16} ${lowX - 125} 102" fill="none" stroke="var(--svg-overlay-spine)" stroke-width="2.6" stroke-dasharray="7 5" class="animate-swing" />
      <circle r="7" fill="var(--svg-text-main)" opacity="0.85">
        <animateMotion dur="1.6s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.55 0 0.35 1" path="M ${lowX + 125} 98 Q ${lowX} ${groundY + 16} ${lowX - 125} 102" />
      </circle>

      <circle cx="${lowX}" cy="${groundY + 3}" r="5.5" fill="var(--svg-overlay-spine)" />
      <text x="${lowX}" y="${groundY + 26}" text-anchor="middle" fill="var(--svg-overlay-spine)" font-size="10" font-weight="800">Tiefpunkt</text>

      <line x1="${ballX}" y1="${ballY}" x2="${endX}" y2="${endY}" stroke="var(--svg-turf-stroke)" stroke-width="2.5" stroke-dasharray="5 4" />
      <polygon points="${endX},${endY} ${endX + 10},${endY - 4} ${endX + 8},${endY + 6}" fill="var(--svg-turf-stroke)" />

      ${cfg.teeHeight > 0 ? `<line x1="${ballX}" y1="${groundY}" x2="${ballX}" y2="${ballY + 6}" stroke="#D97706" stroke-width="3" />` : ''}
      <circle cx="${ballX}" cy="${ballY}" r="7" fill="var(--svg-ball-fill)" stroke="var(--svg-ball-stroke)" stroke-width="2" />
    </svg>
  `;
}

/* ========================================================================
   TAB 2: WARM-UP ROUTINES & LIVE COUNTDOWN TIMER
   ======================================================================== */
function formatSecondsMMSS(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Timer rechnet seit v4.32.0 mit der echten Uhrzeit (Endzeitpunkt), damit er auch bei
// gesperrtem Bildschirm bzw. gedrosseltem Hintergrund-Tab korrekt bleibt.
let warmupEndAt = 0;
let warmupPhaseIdx = -1;
let warmupWarnedIdx = -1;
let warmupWakeLock = null;
let warmupAudioCtx = null;
let warmupSignalOn = true;
try { warmupSignalOn = localStorage.getItem('gpt-warmup-signal') !== 'off'; } catch (e) { /* ohne Storage: Standard an */ }

function getActiveWarmupRoutine() {
  return WARMUP_ROUTINES[activeWarmupKey] || WARMUP_ROUTINES.round15;
}

function warmupPhaseIndexAt(routine, elapsedSec) {
  const idx = routine.phases.findIndex(p => elapsedSec >= p.startMin * 60 && elapsedSec < p.endMin * 60);
  return idx >= 0 ? idx : routine.phases.length - 1;
}

function syncWarmupRemaining() {
  if (isTimerRunning && warmupEndAt) {
    remainingSeconds = Math.max(0, Math.ceil((warmupEndAt - Date.now()) / 1000));
  }
}

function setWarmupStatus(text) {
  const statusBadge = document.getElementById('timerStatusBadge');
  if (statusBadge) statusBadge.textContent = text;
}

function updateWarmupSignalBtn() {
  const btn = document.getElementById('warmupSignalBtn');
  if (!btn) return;
  btn.setAttribute('aria-pressed', warmupSignalOn ? 'true' : 'false');
  btn.title = warmupSignalOn ? 'Ton & Vibration beim Phasenwechsel: an' : 'Ton & Vibration beim Phasenwechsel: aus';
  const icon = btn.querySelector('.material-symbols-rounded');
  if (icon) icon.textContent = warmupSignalOn ? 'notifications_active' : 'notifications_off';
}

function toggleWarmupSignal() {
  warmupSignalOn = !warmupSignalOn;
  try { localStorage.setItem('gpt-warmup-signal', warmupSignalOn ? 'on' : 'off'); } catch (e) { /* ignorieren */ }
  updateWarmupSignalBtn();
  if (warmupSignalOn) { unlockWarmupAudio(); playWarmupSignal('soon'); }
}

function unlockWarmupAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!warmupAudioCtx) warmupAudioCtx = new Ctx();
    if (warmupAudioCtx.state === 'suspended') warmupAudioCtx.resume();
  } catch (e) { warmupAudioCtx = null; }
}

// type: 'soon' (30 s vor Phasenende), 'phase' (neue Phase), 'done' (Warm-up fertig)
function playWarmupSignal(type) {
  if (!warmupSignalOn) return;
  const pattern = type === 'done' ? [300, 120, 300, 120, 500] : type === 'phase' ? [220, 100, 220] : [120];
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignorieren */ }
  if (!warmupAudioCtx) return;
  try {
    const tones = type === 'done' ? [660, 880, 1046] : type === 'phase' ? [660, 880] : [880];
    const t0 = warmupAudioCtx.currentTime;
    tones.forEach((freq, i) => {
      const osc = warmupAudioCtx.createOscillator();
      const gain = warmupAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t0 + i * 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain).connect(warmupAudioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch (e) { /* ignorieren */ }
}

async function requestWarmupWakeLock() {
  try {
    if (!('wakeLock' in navigator) || warmupWakeLock || document.visibilityState !== 'visible') return;
    warmupWakeLock = await navigator.wakeLock.request('screen');
    warmupWakeLock.addEventListener('release', () => { warmupWakeLock = null; });
  } catch (e) { warmupWakeLock = null; }
}

function releaseWarmupWakeLock() {
  try { if (warmupWakeLock) warmupWakeLock.release(); } catch (e) { /* ignorieren */ }
  warmupWakeLock = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && isTimerRunning) {
    requestWarmupWakeLock();
    warmupTick();
  }
});

function selectWarmupRoutine(key) {
  pauseWarmupTimer();
  activeWarmupKey = WARMUP_ROUTINES[key] ? key : 'round15';
  const routine = getActiveWarmupRoutine();
  totalSeconds = routine.totalMinutes * 60;
  remainingSeconds = totalSeconds;
  warmupPhaseIdx = -1;
  warmupWarnedIdx = -1;
  document.querySelectorAll('[data-warmup-key]').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.warmupKey === activeWarmupKey);
  });
  document.getElementById('tee1ReadyBanner')?.classList.add('hidden');
  setWarmupStatus('Bereit');
  renderWarmupView();
}

function renderWarmupCurrentPhase(routine, idx, flash) {
  const card = document.getElementById('warmupCurrentPhaseCard');
  const p = routine.phases[idx];
  if (!card || !p) return;
  card.innerHTML = `
    <span class="md-assist-badge font-mono" style="align-self: flex-start;">${p.startMin}–${p.endMin} Min. &bull; ${p.club}</span>
    <div class="md-warmup-current-title">${p.title}</div>
    <div class="md-warmup-current-details">${p.details}</div>
  `;
  if (flash) {
    card.classList.remove('flash');
    void card.offsetWidth;
    card.classList.add('flash');
  }
}

function updateWarmupTimerUI() {
  const routine = getActiveWarmupRoutine();
  const readout = document.getElementById('timerReadout');
  if (readout) readout.textContent = formatSecondsMMSS(remainingSeconds);

  const circle = document.getElementById('timerProgressCircle');
  if (circle && totalSeconds > 0) {
    const circumference = 402.1;
    const progress = remainingSeconds / totalSeconds;
    circle.style.strokeDashoffset = String(circumference * (1 - progress));
  }

  const elapsedSec = totalSeconds - remainingSeconds;
  const idx = warmupPhaseIndexAt(routine, elapsedSec);
  const phaseChanged = idx !== warmupPhaseIdx;
  if (phaseChanged) {
    renderWarmupCurrentPhase(routine, idx, isTimerRunning && warmupPhaseIdx >= 0);
    document.querySelectorAll('#warmupPhasesGrid .md-phase-card').forEach((el, i) => {
      el.classList.toggle('active-phase', i === idx);
    });
  }

  const nextEl = document.getElementById('warmupNextPhaseText');
  if (nextEl) {
    const next = routine.phases[idx + 1];
    if (remainingSeconds <= 0) {
      nextEl.textContent = '';
      nextEl.classList.remove('soon');
    } else if (next) {
      const untilNext = Math.max(0, next.startMin * 60 - elapsedSec);
      nextEl.textContent = `Als Nächstes in ${formatSecondsMMSS(untilNext)}: ${next.title}`;
      nextEl.classList.toggle('soon', isTimerRunning && untilNext <= 30);
    } else {
      nextEl.textContent = `Danach: ab zu Tee 1 (noch ${formatSecondsMMSS(remainingSeconds)})`;
      nextEl.classList.toggle('soon', isTimerRunning && remainingSeconds <= 30);
    }
  }
  return { idx, phaseChanged };
}

function warmupTick() {
  if (!isTimerRunning) return;
  syncWarmupRemaining();
  const routine = getActiveWarmupRoutine();
  const prevIdx = warmupPhaseIdx;
  const { idx, phaseChanged } = updateWarmupTimerUI();

  if (remainingSeconds <= 0) {
    // Alle bis zum Ende durchlaufenen Phasen abhaken
    for (let i = Math.max(0, prevIdx); i < routine.phases.length; i++) markWarmupPhaseDone(activeWarmupKey, routine.phases[i]);
    warmupPhaseIdx = idx;
    pauseWarmupTimer();
    setWarmupStatus('Fertig');
    document.getElementById('tee1ReadyBanner')?.classList.remove('hidden');
    playWarmupSignal('done');
    renderWarmupView();
    return;
  }

  if (phaseChanged) {
    if (prevIdx >= 0 && idx > prevIdx) {
      for (let i = prevIdx; i < idx; i++) markWarmupPhaseDone(activeWarmupKey, routine.phases[i]);
      playWarmupSignal('phase');
      renderWarmupPhasesGrid(routine, idx);
    }
    warmupPhaseIdx = idx;
  }

  const phase = routine.phases[idx];
  const untilEnd = phase ? phase.endMin * 60 - (totalSeconds - remainingSeconds) : 0;
  if (phase && untilEnd <= 30 && untilEnd > 0 && warmupWarnedIdx !== idx && (phase.endMin - phase.startMin) >= 2) {
    warmupWarnedIdx = idx;
    playWarmupSignal('soon');
  }
}

function startWarmupTimer() {
  if (isTimerRunning) return;
  if (remainingSeconds <= 0) {
    remainingSeconds = totalSeconds;
    warmupPhaseIdx = -1;
  }
  unlockWarmupAudio();
  isTimerRunning = true;
  warmupEndAt = Date.now() + remainingSeconds * 1000;
  if (warmupPhaseIdx < 0) {
    warmupPhaseIdx = warmupPhaseIndexAt(getActiveWarmupRoutine(), totalSeconds - remainingSeconds);
  }
  document.getElementById('tee1ReadyBanner')?.classList.add('hidden');
  setWarmupStatus('Läuft');
  requestWarmupWakeLock();
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(warmupTick, 250);
  updateWarmupTimerUI();
}

function pauseWarmupTimer() {
  syncWarmupRemaining();
  isTimerRunning = false;
  warmupEndAt = 0;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  releaseWarmupWakeLock();
  if (remainingSeconds > 0 && remainingSeconds < totalSeconds) {
    setWarmupStatus('Pausiert');
  }
  updateWarmupTimerUI();
}

function resetWarmupTimer() {
  pauseWarmupTimer();
  remainingSeconds = totalSeconds;
  warmupPhaseIdx = -1;
  warmupWarnedIdx = -1;
  document.getElementById('tee1ReadyBanner')?.classList.add('hidden');
  setWarmupStatus('Bereit');
  updateWarmupTimerUI();
}

function jumpToWarmupPhase(startMin) {
  const routine = getActiveWarmupRoutine();
  remainingSeconds = Math.max(0, (routine.totalMinutes - startMin) * 60);
  if (isTimerRunning) warmupEndAt = Date.now() + remainingSeconds * 1000;
  // Sprung zählt nicht als absolvierte Phase und löst kein Signal aus
  warmupPhaseIdx = isTimerRunning ? warmupPhaseIndexAt(routine, totalSeconds - remainingSeconds) : -1;
  warmupWarnedIdx = -1;
  document.getElementById('tee1ReadyBanner')?.classList.add('hidden');
  if (!isTimerRunning) setWarmupStatus(remainingSeconds < totalSeconds ? 'Pausiert' : 'Bereit');
  renderWarmupCurrentPhase(routine, warmupPhaseIndexAt(routine, totalSeconds - remainingSeconds), false);
  updateWarmupTimerUI();
  renderWarmupPhasesGrid(routine, warmupPhaseIndexAt(routine, totalSeconds - remainingSeconds));
}

function recordWarmupPhaseEvent(phaseKey, routine, phase) {
  recordActivityEvent(
    `warmup-${phaseKey}@${localDateKey()}`,
    'warmup',
    phase.title,
    routine.activityLabel,
    Math.max(1, phase.endMin - phase.startMin)
  );
}

// Vom Timer: Phase abhaken, falls noch offen (nie wieder aufheben).
function markWarmupPhaseDone(routineKey, phase) {
  if (!phase) return;
  const phaseKey = `${routineKey}-${phase.id}`;
  if (hasRepOn('warmup', phaseKey)) return;
  addRep('warmup', phaseKey);
  recordWarmupPhaseEvent(phaseKey, WARMUP_ROUTINES[routineKey], phase);
  savePersistedState();
}

// Häkchen gelten für heute – jedes Warm-up vor einer Runde zählt neu.
function toggleWarmupPhaseDone(phaseKey) {
  const parsed = parseWarmupPhaseKey(phaseKey);
  if (!parsed) return;
  const today = localDateKey();
  if (hasRepOn('warmup', phaseKey, today)) {
    removeRep('warmup', phaseKey, today);
    removeActivityEvent(`warmup-${phaseKey}@${today}`);
  } else {
    withXpFeedback(() => {
      addRep('warmup', phaseKey, today);
      recordWarmupPhaseEvent(phaseKey, parsed.routine, parsed.phase);
    });
  }
  savePersistedState();
  renderWarmupView();
}

function jumpToDrillsFromWarmup() {
  currentTrainingFilter = 'warmup';
  switchMainTab('drills');
  renderDrillsView();
}

function renderWarmupPhasesGrid(routine, activeIdx) {
  const grid = document.getElementById('warmupPhasesGrid');
  if (!grid) return;
  grid.innerHTML = routine.phases.map((p, idx) => {
    const phaseKey = `${activeWarmupKey}-${p.id}`;
    const done = hasRepOn('warmup', phaseKey);
    return `
      <div class="md-phase-card ${done ? 'done-phase' : ''} ${idx === activeIdx ? 'active-phase' : ''}" role="button" tabindex="0" aria-pressed="${done}" onclick="toggleWarmupPhaseDone('${phaseKey}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleWarmupPhaseDone('${phaseKey}');}">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.4rem;">
          <span class="md-assist-badge font-mono">${p.startMin}–${p.endMin} Min. &bull; ${p.club}</span>
          <span class="material-symbols-rounded ${done ? 'filled' : ''}" style="color: var(--md-sys-color-primary);">
            ${done ? 'check_circle' : 'radio_button_unchecked'}
          </span>
        </div>
        <h3 class="font-display" style="font-size: 0.98rem; font-weight: 700;">${p.title}</h3>
        <p style="font-size: 0.83rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.3rem; line-height: 1.48;">${p.details}</p>
      </div>
    `;
  }).join('');
}

function renderWarmupView() {
  const routine = getActiveWarmupRoutine();
  document.getElementById('warmupBallsBadge').textContent = routine.totalBallsLabel;
  document.getElementById('warmupHeading').textContent = routine.heading;
  document.getElementById('warmupMottoText').textContent = routine.mentalMotto;
  document.querySelectorAll('[data-warmup-key]').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.warmupKey === activeWarmupKey);
  });
  updateWarmupSignalBtn();
  syncWarmupRemaining();
  const activeIdx = warmupPhaseIndexAt(routine, totalSeconds - remainingSeconds);
  renderWarmupCurrentPhase(routine, activeIdx, false);
  updateWarmupTimerUI();
  renderWarmupRoundPrompt();

  const timelineEl = document.getElementById('warmupTimelineSvg');
  if (timelineEl) {
    const totalM = routine.totalMinutes;
    const bars = routine.phases.map(p => {
      const x = 16 + (p.startMin / totalM) * 448;
      const w = Math.max(18, ((p.endMin - p.startMin) / totalM) * 448 - 4);
      const h = Math.round((p.intensity / 100) * 95);
      const y = 128 - h;
      const narrow = w < 44;
      const timeLabel = narrow ? `${p.startMin}` : `${p.startMin}–${p.endMin}m`;
      return `
        <g style="cursor: pointer;" onclick="jumpToWarmupPhase(${p.startMin})">
          <title>${p.title} (${p.startMin}–${p.endMin} Min.)</title>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${p.color}" opacity="0.88" />
          <text x="${x + w / 2}" y="${y - 6}" text-anchor="middle" fill="var(--svg-text-main)" font-size="${narrow ? 8.5 : 10}" font-weight="700">${p.intensity}%</text>
          <text x="${x + w / 2}" y="146" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="600">${timeLabel}</text>
        </g>
      `;
    }).join('');

    timelineEl.innerHTML = `
      <svg viewBox="0 0 480 162" role="img" aria-label="Warm-up Zeitstrahl: Intensität je Phase">
        <line x1="16" y1="128" x2="464" y2="128" stroke="var(--svg-line-muted)" stroke-width="1.5" />
        ${bars}
      </svg>
    `;
  }

  renderWarmupPhasesGrid(routine, activeIdx);
}

/* ========================================================================
   TAB 3: TRAINING & DRILLS (RANGE + WARM-UP + WINTER INDOOR)
   ======================================================================== */
const DRILL_FILTERS = [
  { key: 'driver', label: 'Driver', badge: 'Range-Training · Driver', heading: 'Driver: Range-Drills' },
  { key: 'irons', label: 'Eisenschläge', badge: 'Range-Training · Eisen', heading: 'Eisenschläge: Range-Drills' },
  { key: 'wedges', label: 'Wedges', badge: 'Range-Training · Kurzspiel', heading: 'Wedges: Distanz- & Bounce-Drills' },
  { key: 'putting', label: 'Putten', badge: 'Übungsgrün · Putting', heading: 'Putten: Startlinie & Tempo-Drills' },
  { key: 'basics', label: 'Setup & Griff', badge: 'Fundament · Setup & Griff', heading: 'Setup & Griff: Basis-Drills' },
  { key: 'shaping', label: 'Draw & Fade', badge: 'Shot-Shaping · Flugkurven', heading: 'Draw & Fade: Flugkurven-Drills' },
  { key: 'warmup', label: 'Warm-up & Platz', badge: 'Platz-Simulation · Drucktraining', heading: 'Warm-up & Platz-Simulation' },
  { key: 'indoor', label: 'Winter & Indoor', badge: 'Winter- & Wohnzimmer-Training', heading: 'Winter & Indoor: Wohnzimmer-Drills' },
  { key: 'all', label: `Alle Drills (${TRAINING_DRILLS.length})`, badge: `Gesamtübersicht · ${TRAINING_DRILLS.length} Übungen`, heading: 'Alle Trainings- & Indoor-Drills' }
];

function setTrainingFilter(filterKey) {
  currentTrainingFilter = filterKey;
  renderDrillsView();
}

// Die Anleitung klappt nur beim allerersten Besuch des Drills-Tabs automatisch auf
function showDrillsGuideOnFirstVisit() {
  try {
    if (localStorage.getItem('gpg_drills_guide_seen') === '1') return;
    localStorage.setItem('gpg_drills_guide_seen', '1');
  } catch (e) { return; }
  const box = document.getElementById('drillsHowToGuideBox');
  const lbl = document.getElementById('btnDrillsGuideLabel');
  if (box) box.classList.remove('hidden');
  if (lbl) lbl.textContent = 'Anleitung ausblenden';
}

function toggleDrillsGuideBox() {
  const box = document.getElementById('drillsHowToGuideBox');
  const lbl = document.getElementById('btnDrillsGuideLabel');
  if (!box) return;
  const hidden = box.classList.toggle('hidden');
  if (lbl) lbl.textContent = hidden ? 'So trainierst du effektiv' : 'Anleitung ausblenden';
}

function openDrillVideo(drillId) {
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  if (d && d.videoId) openVideoModal(d.videoId, d.videoTitle, d.disciplineLabel, d.videoChannel);
}

function openChallengeVideo(sessionNum) {
  const sess = getChallengeSessions().find(x => x.sessionNum === sessionNum);
  if (!sess) return;
  const meta = TRAINING_DRILLS.find(d => d.videoId === sess.videoId);
  openVideoModal(sess.videoId, meta ? meta.videoTitle : sess.focus, `${challengeDisplayName()} · Tag ${sess.day}`, meta ? meta.videoChannel : 'YouTube');
}

// Trägt das heutige Training eines Drills ein (eine Wiederholung pro Tag zählt).
function logDrillRepToday(drillId) {
  const today = localDateKey();
  if (hasRepOn('drill', drillId, today)) return 0;
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  return withXpFeedback(() => {
    addRep('drill', drillId, today);
    const reps = repDates('drill', drillId).length;
    recordActivityEvent(
      `drill-${drillId}@${today}`,
      'drill',
      d ? d.title : 'Trainings-Drill',
      d ? `${d.disciplineLabel} · ${reps}. Trainingstag` : `${reps}. Trainingstag`,
      12
    );
  }, () => {
    const m = drillMastery(drillId);
    const tierNow = DRILL_MASTERY_TIERS.find(t => t.days === m.reps);
    if (tierNow) return `${tierNow.icon} ${tierNow.label} erreicht!`;
    return m.next ? `${m.reps}. Trainingstag · noch ${m.toNext} bis ${m.next.icon} ${m.next.label}` : `${m.reps}. Trainingstag`;
  });
}

function toggleDrillCompleted(drillId) {
  const today = localDateKey();
  if (hasRepOn('drill', drillId, today)) {
    removeRep('drill', drillId, today);
    removeActivityEvent(`drill-${drillId}@${today}`);
    showToast('Heutiges Training zurückgenommen.', 2500);
  } else {
    logDrillRepToday(drillId);
  }
  savePersistedState();
  renderDrillsView();
}

// Bestätigung vor dem Löschen von Fortschritt
function confirmReset(what) {
  return window.confirm(`${what} wirklich zurücksetzen?\n\nDas kann nicht rückgängig gemacht werden. Tipp: Sichere vorher deine Daten im Menü ⋮ unter „Daten sichern“.`);
}

function resetCompletedDrills() {
  if (!confirmReset('Die Trainingshistorie der angezeigten Drills (inkl. Stufen und XP)')) return;
  const visible = currentTrainingFilter === 'all'
    ? TRAINING_DRILLS
    : TRAINING_DRILLS.filter(d => d.discipline === currentTrainingFilter);
  visible.forEach(d => {
    clearReps('drill', d.id);
    removeActivityEventsFor(`drill-${d.id}`);
  });
  savePersistedState();
  renderDrillsView();
}

function renderDrillsView() {
  const meta = DRILL_FILTERS.find(f => f.key === currentTrainingFilter) || DRILL_FILTERS[0];
  const badgeEl = document.getElementById('drillsHeaderBadge');
  const titleEl = document.getElementById('drillsHeaderTitle');
  if (badgeEl) badgeEl.textContent = meta.badge;
  if (titleEl) titleEl.textContent = meta.heading;

  const pillsEl = document.getElementById('trainingFilterPills');
  if (pillsEl) {
    pillsEl.innerHTML = DRILL_FILTERS.map(f => {
      const active = f.key === currentTrainingFilter;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="setTrainingFilter('${f.key}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${f.label}</span>
        </button>
      `;
    }).join('');
  }

  const filtered = currentTrainingFilter === 'all'
    ? TRAINING_DRILLS
    : TRAINING_DRILLS.filter(d => d.discipline === currentTrainingFilter);

  const todayCount = filtered.filter(d => hasRepOn('drill', d.id)).length;
  const progEl = document.getElementById('trainingSessionProgress');
  if (progEl) progEl.textContent = `Heute ${todayCount} / ${filtered.length} Drills trainiert`;

  const grid = document.getElementById('drillsGrid');
  if (!grid) return;

  grid.innerHTML = filtered.map(d => {
    const isDone = hasRepOn('drill', d.id);
    const m = drillMastery(d.id);
    const gain = isDone ? 0 : drillGainIfLoggedToday(d.id);
    const due = !isDone && m.last && daysBetweenKeys(m.last, localDateKey()) >= XP_RULES.consistencyWindowDays;
    const tierPill = m.tier
      ? `<span class="md-rep-tier tier-${m.tier.key}">${m.tier.icon} ${m.tier.label}</span>`
      : `<span class="md-rep-tier">${m.reps ? 'Im Aufbau' : 'Neu'}</span>`;
    const lastLabel = m.last ? `zuletzt ${relativeDayLabel(m.last)}` : 'noch nicht trainiert';
    const nextLabel = m.next
      ? `Noch ${m.toNext} ${m.toNext === 1 ? 'Trainingstag' : 'Trainingstage'} bis ${m.next.icon} ${m.next.label}`
      : 'Gold erreicht – halte das Niveau mit regelmäßigen Wiederholungen';
    return `
      <article class="md-drill-card ${isDone ? 'completed' : ''}">
        <div style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem;">
          <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem;">
            <div>
              <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;">
                <span class="md-assist-badge">${d.disciplineLabel}</span>
                <span class="font-mono" style="font-size: 0.74rem; color: var(--md-sys-color-on-surface-variant);">${d.durationBalls}</span>
              </div>
              <h2 class="font-display" style="font-size: 1.05rem; font-weight: 800; margin-top: 0.35rem;">${d.title}</h2>
            </div>

            <div class="md-drill-thumb" onclick="openDrillVideo('${d.id}')" title="Video-Tutorial abspielen">
              <img src="https://i.ytimg.com/vi/${d.videoId}/mqdefault.jpg" alt="${d.videoTitle}" loading="lazy" onerror="this.onerror=null;this.src=THUMB_FALLBACK" />
              <div class="md-drill-play-overlay">
                <span class="material-symbols-rounded filled" style="color: #FFFFFF; font-size: 28px;">play_circle</span>
              </div>
            </div>
          </div>

          <div style="font-size: 0.8rem; color: var(--md-sys-color-on-surface-variant);">
            <strong>Aufbau:</strong> ${d.setupMaterial}
          </div>

          <ol style="padding-left: 1.15rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.83rem; color: var(--md-sys-color-on-surface-variant); line-height: 1.45;">
            ${d.steps.map(st => `<li>${st}</li>`).join('')}
          </ol>

          <div class="md-pro-fix-box">
            <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">flag</span>
            <span><strong>Erfolgs-Ziel:</strong> ${d.successGoal}</span>
          </div>

          <div class="md-rep-box">
            <div class="md-rep-head">
              ${tierPill}
              <span class="font-mono">${m.reps}× trainiert · ${lastLabel}</span>
              ${due ? '<span class="md-rep-due">Wieder fällig</span>' : ''}
            </div>
            <div class="md-rep-track"><div class="md-rep-fill" style="width: ${m.pct}%;"></div></div>
            <div class="md-rep-next">${nextLabel}</div>
          </div>
        </div>

        <div style="padding: 0.85rem 1.25rem; border-top: 1px solid var(--md-sys-color-outline-variant); display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; background-color: var(--md-sys-color-surface-container-low);">
          <button type="button" onclick="openDrillVideo('${d.id}')" class="md-text-btn" title="${d.videoTitle.replace(/"/g, '&quot;')}">
            <span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span>
            <span>Video · ${d.videoChannel}</span>
          </button>

          <button type="button" onclick="toggleDrillCompleted('${d.id}')" class="${isDone ? 'md-filled-btn' : 'md-outlined-btn'}" style="height: 2.15rem;" title="${isDone ? 'Tippen, um das heutige Training zurückzunehmen' : 'Jeder neue Trainingstag zählt als Wiederholung'}">
            <span class="material-symbols-rounded" style="font-size: 17px;">${isDone ? 'check_circle' : 'add_circle'}</span>
            <span>${isDone ? 'Heute trainiert' : `Training eintragen · +${gain} XP`}</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

/* ========================================================================
   TAB 4: INTERACTIVE BALL POSITION & ATTACK ANGLE COMPARATOR
   ======================================================================== */
const compSliderEl = document.getElementById('compSlider');
if (compSliderEl) {
  compSliderEl.addEventListener('input', (e) => {
    setComparator(parseInt(e.target.value, 10));
  });
}

function setComparatorGhost(idx) {
  compGhostIdx = idx;
  document.querySelectorAll('#compGhostPills .md-filter-chip').forEach(btn => {
    btn.classList.toggle('selected', parseInt(btn.dataset.ghost, 10) === idx);
  });
  const currentIdx = parseInt(document.getElementById('compSlider')?.value || '2', 10);
  setComparator(currentIdx);
}

function triggerComparatorSwing() {
  const idx = parseInt(document.getElementById('compSlider')?.value || '2', 10);
  setComparator(idx, true);
}

function setComparator(idx, playAnimation = false) {
  const c = COMPARATOR_CLUBS[idx] || COMPARATOR_CLUBS[2];
  const slider = document.getElementById('compSlider');
  if (slider) slider.value = String(idx);

  document.querySelectorAll('.md-comp-tick').forEach(t => {
    t.classList.toggle('active', parseInt(t.dataset.idx, 10) === idx);
  });

  document.getElementById('compClubName').textContent = c.name;
  document.getElementById('compBallPos').textContent = c.ballPos;
  document.getElementById('compAttack').textContent = c.attack;
  document.getElementById('compAngles').textContent = c.angles;
  document.getElementById('compTip').textContent = c.tip;
  document.getElementById('compLaunchAngle').textContent = c.launch;
  document.getElementById('compSpinRate').textContent = c.spin;
  document.getElementById('compCarryDist').textContent = c.carry;

  const svgEl = document.getElementById('compSvgContainer');
  if (!svgEl) return;

  const groundY = 198;
  const centerX = 250;
  const leftFoot = centerX - c.stanceHalf;
  const rightFoot = centerX + c.stanceHalf;
  const ballY = groundY - 7 - c.teeH;
  const ghost = compGhostIdx >= 0 && compGhostIdx !== idx ? COMPARATOR_CLUBS[compGhostIdx] : null;

  svgEl.innerHTML = `
    <svg viewBox="0 0 500 250" role="img" aria-label="Ballpositions- und Eintreffwinkel-Vergleich">
      <text x="16" y="22" fill="var(--svg-text-main)" font-size="11.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">VERGLEICH: ${c.name.toUpperCase()} ${ghost ? `vs. ${ghost.shortName.toUpperCase()}` : ''}</text>
      <text x="16" y="37" fill="var(--svg-text-sub)" font-size="10">Zielrichtung: Links ← | Standbreite, Ballposition &amp; Tiefpunkt im Direktvergleich</text>

      <rect x="20" y="${groundY}" width="460" height="32" rx="10" fill="var(--svg-turf-fill)" />
      <line x1="20" y1="${groundY}" x2="480" y2="${groundY}" stroke="var(--svg-turf-stroke)" stroke-width="2.2" />

      <line x1="${centerX}" y1="62" x2="${centerX}" y2="${groundY}" stroke="var(--svg-line-dashed)" stroke-width="1.5" stroke-dasharray="4 4" />
      <text x="${centerX}" y="55" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Standmitte</text>

      <rect x="${leftFoot - 12}" y="${groundY - 12}" width="24" height="12" rx="5" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.5" />
      <text x="${leftFoot}" y="${groundY + 18}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Linke Ferse</text>

      <rect x="${rightFoot - 12}" y="${groundY - 12}" width="24" height="12" rx="5" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.5" />
      <text x="${rightFoot}" y="${groundY + 18}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Rechte Ferse</text>

      ${ghost ? `
        <path d="M ${ghost.lowPointX + 135} 82 Q ${ghost.lowPointX} ${groundY + 14} ${ghost.lowPointX - 135} 82" fill="none" stroke="var(--svg-overlay-tertiary, #3A6470)" stroke-width="2" stroke-dasharray="4 4" opacity="0.55" />
        <circle cx="${ghost.ballX}" cy="${groundY - 7 - ghost.teeH}" r="6.5" fill="none" stroke="var(--svg-tertiary, #3A6470)" stroke-width="2" stroke-dasharray="2 2" opacity="0.8" />
        <text x="${ghost.ballX}" y="${groundY - 22 - ghost.teeH}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9" font-weight="700" opacity="0.85">${ghost.shortName}</text>
      ` : ''}

      ${c.divot ? `<path d="M ${c.ballX - 3} ${groundY} Q ${(c.ballX + c.lowPointX) / 2} ${groundY + 12} ${c.lowPointX - 16} ${groundY}" fill="#78350F" opacity="0.85" />` : ''}

      <path d="M ${c.lowPointX + 140} 78 Q ${c.lowPointX} ${groundY + 15} ${c.lowPointX - 140} 78" fill="none" stroke="var(--svg-overlay-spine)" stroke-width="2.8" stroke-dasharray="7 5" class="comp-animated-path" />

      <circle cx="${c.lowPointX}" cy="${groundY + 3}" r="5.5" fill="var(--svg-overlay-spine)" />
      <text x="${c.lowPointX}" y="${groundY + 28}" text-anchor="middle" fill="var(--svg-overlay-spine)" font-size="9.5" font-weight="800">Tiefpunkt</text>

      <line x1="${c.ballX}" y1="${ballY}" x2="${c.ballX + c.launchDx}" y2="${ballY + c.launchDy}" stroke="var(--svg-turf-stroke)" stroke-width="2.2" stroke-dasharray="5 4" />

      ${c.teeH > 0 ? `<line x1="${c.ballX}" y1="${groundY}" x2="${c.ballX}" y2="${ballY + 6}" stroke="#D97706" stroke-width="3" />` : ''}
      <circle cx="${c.ballX}" cy="${ballY}" r="7.5" fill="var(--svg-ball-fill)" stroke="var(--svg-ball-stroke)" stroke-width="2" />

      ${playAnimation ? `
        <circle cx="${c.ballX}" cy="${ballY}" r="7" fill="var(--svg-turf-stroke)" style="--launch-dx: ${c.launchDx}px; --launch-dy: ${c.launchDy}px;" class="comp-ball-flying" />
      ` : ''}
    </svg>
  `;
}

/* ========================================================================
   TAB 5: OFFICIAL EUROPEAN GOLF RULES (2023–2027) & TACTICAL SKETCHES
   ======================================================================== */
function setRulesFilter(catKey) {
  currentRulesFilter = catKey;
  renderRulesView();
}

function clearRulesSearch() {
  const inp = document.getElementById('rulesSearchInput');
  if (inp) inp.value = '';
  renderRulesView();
}

/* ========================================================================
   REGEL-SKIZZEN (Draufsicht, Fahne links, gespielt wird von rechts)
   Erleichterungsbereiche geometrisch korrekt: nicht näher zur Fahne
   (Maske mit Kreis um das Loch), nicht in der Penalty Area / auf dem Weg.
   ======================================================================== */
function getRuleSketchSVG(ruleId) {
  const W = 360, H = 190;
  const green = 'var(--svg-turf-stroke)';
  const reliefFill = 'rgba(46, 160, 90, 0.28)';
  const red = '#C62828', yellowFill = '#FDE68A', yellowLine = '#CA8A04';
  const T = (x, y, txt, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" fill="${o.c || 'var(--svg-text-main)'}" font-size="${o.s || 10.5}" font-weight="${o.w || 700}">${txt}</text>`;
  const flag = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#1f2937"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 30}" stroke="#374151" stroke-width="1.6"/><path d="M${x} ${y - 30} l14 4.5 l-14 4.5 Z" fill="${red}"/>${T(x, y + 15, 'Fahne', { s: 9.5, c: 'var(--svg-text-sub)' })}`;
  const ball = (x, y, c = '#181D18') => `<circle cx="${x}" cy="${y}" r="4.6" fill="#fff" stroke="${c}" stroke-width="1.6"/>`;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const along = (a, b, len) => { const d = dist(a, b) || 1; return [a[0] + (b[0] - a[0]) / d * len, a[1] + (b[1] - a[1]) / d * len]; };
  const f = v => v.toFixed(1);
  const legend = rows => rows.map((r, i) => `<circle cx="14" cy="${H - 34 + i * 15}" r="4" fill="${r[0]}"/>${T(24, H - 30 + i * 15, r[1], { a: 'start', s: 9.8, w: 600 })}`).join('');
  // Bereich um einen Punkt, der nicht näher zur Fahne liegt und optional Flächen ausspart
  const reliefCircle = (id, c, r, hole, cutouts = '') => `
    <mask id="${id}"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/><circle cx="${hole[0]}" cy="${hole[1]}" r="${f(dist(hole, c))}" fill="#000"/>${cutouts}</mask>
    <circle cx="${f(c[0])}" cy="${f(c[1])}" r="${r}" fill="${reliefFill}" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 3" mask="url(#${id})"/>`;
  // Schnittpunkt Flugbahn -> Ellipse (Ball von außen nach innen)
  const ellipseHit = (from, to, cx, cy, rx, ry) => {
    let lo = 0, hi = 1;
    const inside = t => { const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t; return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1; };
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (inside(m)) hi = m; else lo = m; }
    return [from[0] + (to[0] - from[0]) * hi, from[1] + (to[1] - from[1]) * hi];
  };
  const wrap = (label, body) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${body}</svg>`;
  const grass = `<rect x="0" y="0" width="${W}" height="${H - 44}" rx="10" fill="var(--svg-turf-fill)"/>`;

  const penaltyArea = isRed => {
    const hole = [30, 92], last = [338, 34], water = [168, 96];
    const cx = 168, cy = 90, rx = 52, ry = 36;
    const X = ellipseHit(last, water, cx, cy, rx, ry);
    const far = along(hole, X, 330);
    const D = along(hole, X, dist(hole, X) + 62);
    const col = isRed ? red : yellowLine;
    let body = grass + `
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${isRed ? '#FECACA' : yellowFill}" stroke="${col}" stroke-width="2.4" stroke-dasharray="7 4"/>
      ${T(cx, cy - 12, isRed ? 'Rote Penalty Area' : 'Gelbe Penalty Area', { c: isRed ? '#991B1B' : '#854D0E', s: 10 })}
      ${flag(hole[0], hole[1])}
      <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(far[0])}" y2="${f(far[1])}" stroke="${green}" stroke-width="1.4" stroke-dasharray="5 4"/>
      <path d="M${last[0]} ${last[1]} Q ${(last[0] + water[0]) / 2 + 20} ${Math.min(last[1], water[1]) - 22} ${water[0]} ${water[1]}" fill="none" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="2 3"/>
      ${ball(water[0], water[1], '#6b7280')}
      ${ball(last[0], last[1])}${T(last[0] - 4, last[1] - 10, 'letzter Schlag', { s: 9.5, a: 'end' })}
      <circle cx="${f(X[0])}" cy="${f(X[1])}" r="4" fill="${col}"/>${T(X[0] + 4, X[1] - 9, 'X', { a: 'start', c: col, s: 11, w: 800 })}
      <circle cx="${f(D[0])}" cy="${f(D[1])}" r="11" fill="${reliefFill}" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 3"/>
      ${T(D[0] + 6, D[1] - 16, '② auf der Linie', { s: 9.5, c: green })}`;
    if (isRed) {
      body += reliefCircle(`m-red-lat`, X, 24, hole, `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000"/>`);
      body += T(X[0] + 8, X[1] + 40, '③ 2 SL seitlich', { a: 'start', s: 9.5, c: green });
    } else {
      body += T(cx, cy + ry + 14, 'keine seitliche Erleichterung', { s: 9.5, c: '#854D0E' });
    }
    body += legend([
      ['#6b7280', '① Zurück zum letzten Schlag · ② beliebig weit zurück auf Linie Fahne–X'],
      [green, isRed ? '③ Nur bei Rot: 2 SL ab X, nicht näher zur Fahne · je +1 Strafschlag' : 'Jeweils 1 Strafschlag · X = wo der Ball die Grenze zuletzt kreuzte']
    ]);
    return wrap(isRed ? 'Skizze rote Penalty Area' : 'Skizze gelbe Penalty Area', body);
  };

  const sketches = {
    'rule-search': () => {
      const hole = [30, 118], tee = [336, 118];
      const A = [182, 30];
      const rA = dist(hole, A);
      const fairY = 92;
      const B = [hole[0] + Math.sqrt(rA * rA - (hole[1] - fairY) ** 2), fairY];
      const dB = [(B[0] - hole[0]) / rA, (B[1] - hole[1]) / rA];
      const nB = [-dB[1], dB[0]];
      const B2 = [B[0] + nB[0] * 22, B[1] + nB[1] * 22];
      const dA = [(A[0] - hole[0]) / rA, (A[1] - hole[1]) / rA];
      const Af = [A[0] + dA[0] * 160, A[1] + dA[1] * 160];
      const Bf = [B2[0] + dB[0] * 160, B2[1] + dB[1] * 160];
      return wrap('Skizze Aus, verlorener Ball und Platzregel E-5', `
        <rect x="0" y="0" width="${W}" height="30" fill="#FFDAD6" opacity="0.8"/>${T(14, 20, 'AUS', { a: 'start', c: '#991B1B', w: 800 })}
        <rect x="0" y="30" width="${W}" height="${H - 74}" fill="var(--svg-turf-fill)"/>
        <rect x="8" y="${fairY}" width="${W - 16}" height="52" rx="22" fill="rgba(46,160,90,0.18)"/>${T(W - 18, fairY + 46, 'Fairway', { a: 'end', s: 9.5, c: 'var(--svg-text-sub)' })}
        <line x1="0" y1="30" x2="${W}" y2="30" stroke="#fff" stroke-width="3"/>
        ${[20, 80, 140, 200, 260, 320].map(x => `<circle cx="${x}" cy="30" r="3.6" fill="#fff" stroke="#181D18" stroke-width="1.2"/>`).join('')}
        <mask id="m-e5"><rect x="0" y="30" width="${W}" height="${H - 74}" fill="#fff"/><circle cx="${hole[0]}" cy="${hole[1]}" r="${f(rA)}" fill="#000"/></mask>
        <path d="M${f(A[0])} ${f(A[1])} L${f(Af[0])} ${f(Af[1])} L${f(Bf[0])} ${f(Bf[1])} L${f(B2[0])} ${f(B2[1])} Z" fill="rgba(2,132,199,0.22)" stroke="#0284c7" stroke-width="1.3" stroke-dasharray="4 3" mask="url(#m-e5)"/>
        <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(A[0])}" y2="${f(A[1])}" stroke="#0284c7" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(B[0])}" y2="${f(B[1])}" stroke="#0284c7" stroke-width="1" stroke-dasharray="3 3"/>
        ${flag(hole[0], hole[1])}
        <path d="M${tee[0]} ${tee[1]} Q 260 30 ${A[0]} ${A[1]} L ${A[0] - 12} 14" fill="none" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="2 3"/>
        ${ball(A[0] - 12, 14, '#991B1B')}
        ${ball(tee[0], tee[1])}${T(tee[0] - 9, tee[1] + 4, 'letzter Schlag', { s: 9.5, a: 'end' })}
        <circle cx="${f(A[0])}" cy="${f(A[1])}" r="3.5" fill="#0284c7"/>${T(A[0] - 6, A[1] + 14, 'A', { c: '#0284c7', w: 800 })}
        <circle cx="${f(B[0])}" cy="${f(B[1])}" r="3.5" fill="#0284c7"/>${T(B[0] - 8, B[1] - 6, 'B', { c: '#0284c7', w: 800 })}
        ${T(250, 76, 'E-5-Bereich', { s: 9.5, c: '#0369a1' })}
        ${legend([
          ['#6b7280', 'Regel 18.2: +1, neu vom letzten Schlagpunkt (provisorisch)'],
          ['#0284c7', 'Platzregel E-5: +2, zwischen Linien Fahne–A und Fahne–B']
        ])}`);
    },
    'rule-penalty-yellow': () => penaltyArea(false),
    'rule-penalty-red': () => penaltyArea(true),
    'rule-unplayable': () => {
      const hole = [30, 96], P = [214, 82], last = [336, 128];
      const far = along(hole, P, 330), D = along(hole, P, dist(hole, P) + 78);
      return wrap('Skizze unspielbarer Ball', grass + `
        ${flag(hole[0], hole[1])}
        <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(far[0])}" y2="${f(far[1])}" stroke="${green}" stroke-width="1.4" stroke-dasharray="5 4"/>
        ${reliefCircle('m-unpl', P, 30, hole)}
        <circle cx="${P[0] - 6}" cy="${P[1] - 8}" r="15" fill="#2f5e3a"/><circle cx="${P[0] + 9}" cy="${P[1] - 4}" r="13" fill="#3b7148"/><circle cx="${P[0] + 1}" cy="${P[1] - 18}" r="12" fill="#24502f"/>
        ${ball(P[0], P[1] + 6)}
        <circle cx="${f(D[0])}" cy="${f(D[1])}" r="11" fill="${reliefFill}" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 3"/>
        ${T(D[0] + 4, D[1] - 16, '② Linie zurück', { s: 9.5, c: green })}
        ${T(P[0] + 2, P[1] + 46, '③ 2 SL, nicht näher', { s: 9.5, c: green })}
        <path d="M${last[0]} ${last[1]} Q 290 140 ${P[0]} ${P[1] + 6}" fill="none" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="2 3"/>
        ${ball(last[0], last[1])}${T(last[0] - 2, last[1] - 10, '① letzter Schlag', { s: 9.5, a: 'end' })}
        ${legend([
          ['#6b7280', '① Zurück zum letzten Schlag · ② Linie Fahne–Ball (1 SL)'],
          [green, '③ 2 SL ab Ball, nicht näher zur Fahne · je 1 Strafschlag']
        ])}`);
    },
    'rule-free-relief': () => {
      const hole = [30, 92], B = [205, 92], N = [240, 92];
      return wrap('Skizze straflose Erleichterung vom Cartweg', grass + `
        <rect x="188" y="0" width="34" height="${H - 44}" fill="#cbd5e1"/>${T(205, 16, 'Weg', { s: 9.5, c: '#475569' })}
        ${flag(hole[0], hole[1])}
        ${reliefCircle('m-free', N, 13, hole, `<rect x="188" y="0" width="34" height="${H}" fill="#000"/>`)}
        ${ball(B[0], B[1], '#991B1B')}${T(B[0], B[1] + 18, 'Ball', { s: 9.5, c: '#991B1B' })}
        <circle cx="${N[0]}" cy="${N[1]}" r="3.4" fill="${green}"/>
        <line x1="${N[0] + 5}" y1="${N[1] - 5}" x2="${N[0] + 30}" y2="${N[1] - 32}" stroke="${green}" stroke-width="1"/>
        ${T(W - 8, N[1] - 50, 'Nächstgelegener Punkt', { a: 'end', s: 9.5, c: green })}
        ${T(W - 8, N[1] - 38, 'vollst. Erleichterung', { a: 'end', s: 9.5, c: green })}
        <rect x="${N[0] + 2}" y="${N[1] + 16}" width="7" height="13" rx="3" fill="#475569"/><rect x="${N[0] + 22}" y="${N[1] + 16}" width="7" height="13" rx="3" fill="#475569"/>
        ${T(W - 8, N[1] + 27, 'Stand frei', { a: 'end', s: 9.5, c: 'var(--svg-text-sub)' })}
        ${legend([
          [green, 'Straflos: Drop innerhalb 1 SL ab diesem Punkt, nicht näher zur Fahne'],
          ['#475569', 'Ball, Stand und Schwung dürfen danach nicht mehr behindert sein']
        ])}`);
    },
    'rule-loose-impediments': () => wrap('Skizze lose Naturstoffe und bewegliche Hemmnisse', `
      <rect x="4" y="4" width="172" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <rect x="184" y="4" width="172" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      ${T(90, 24, 'Lose Naturstoffe', { w: 800 })}${T(270, 24, 'Bewegliche Hemmnisse', { w: 800 })}
      <path d="M40 66 q14 -26 34 -8 q-14 22 -34 8 Z" fill="#65a30d"/><line x1="40" y1="66" x2="70" y2="58" stroke="#3f6212" stroke-width="1.2"/>
      <ellipse cx="102" cy="60" rx="14" ry="9" fill="#9ca3af" stroke="#6b7280"/>
      <line x1="122" y1="70" x2="152" y2="48" stroke="#78350f" stroke-width="3" stroke-linecap="round"/><line x1="138" y1="58" x2="146" y2="66" stroke="#78350f" stroke-width="2"/>
      ${T(90, 92, 'Blätter · Steine · Zweige', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}
      <line x1="206" y1="74" x2="246" y2="44" stroke="#6b7280" stroke-width="3" stroke-linecap="round"/><line x1="200" y1="66" x2="214" y2="82" stroke="#374151" stroke-width="4" stroke-linecap="round"/>
      <rect x="262" y="44" width="14" height="30" rx="4" fill="#93c5fd" stroke="#2563eb"/><rect x="266" y="38" width="6" height="7" fill="#2563eb"/>
      <rect x="300" y="38" width="6" height="38" fill="${red}"/><rect x="316" y="38" width="6" height="38" fill="${yellowLine}"/>
      ${T(270, 92, 'Rechen · Flasche · Pfähle', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}
      ${T(90, 116, '✓ überall entfernen', { c: green })}${T(270, 116, '✓ überall entfernen', { c: green })}
      ${T(90, 136, 'Ball bewegt sich?', { s: 9.8, w: 600 })}${T(270, 136, 'Ball bewegt sich?', { s: 9.8, w: 600 })}
      ${T(90, 152, '+1 und zurücklegen', { c: red })}${T(270, 152, 'straflos zurücklegen', { c: green })}
      ${T(90, 168, '(auf dem Grün straflos)', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}`),
    'rule-bunker': () => wrap('Skizze Bunker-Regeln', `
      <path d="M0 70 Q 40 64 70 92 L 290 92 Q 320 64 360 70 L 360 ${H - 50} L 0 ${H - 50} Z" fill="var(--svg-turf-fill)"/>
      <path d="M70 92 Q 180 104 290 92 L 290 ${H - 50} L 70 ${H - 50} Z" fill="#f3e2b3"/>
      <path d="M70 92 Q 180 104 290 92" fill="none" stroke="#c9a24a" stroke-width="1.6"/>
      ${ball(176, 93)}
      <line x1="236" y1="20" x2="186" y2="82" stroke="#6b7280" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M186 82 l-14 4 l2 5 l14 -4 Z" fill="#374151"/>
      <line x1="168" y1="96" x2="168" y2="84" stroke="${green}" stroke-width="1" stroke-dasharray="2 2"/>
      ${T(250, 42, '✓ Schläger schwebt', { a: 'start', c: green })}${T(250, 55, 'über dem Sand', { a: 'start', c: green, s: 9.8, w: 600 })}
      <text x="140" y="116" font-size="15" font-weight="800" fill="${red}">✕</text><text x="200" y="116" font-size="15" font-weight="800" fill="${red}">✕</text>
      ${T(178, 132, 'kein Sandkontakt vor/hinter dem Ball', { c: red, s: 9.8 })}
      ${legend([
        [green, 'Erlaubt: lose Blätter & Steine entfernen, auf den Schläger stützen'],
        [red, 'Verboten (+2): Sand beim Ansprechen, Probe- oder Rückschwung berühren']
      ])}`),
    'rule-green': () => wrap('Skizze Regeln auf dem Grün', `
      <ellipse cx="180" cy="74" rx="168" ry="66" fill="rgba(46,160,90,0.22)" stroke="${green}" stroke-width="1.4"/>
      <ellipse cx="262" cy="72" rx="5" ry="3" fill="#1f2937"/><line x1="262" y1="72" x2="262" y2="22" stroke="#374151" stroke-width="1.8"/><path d="M262 22 l16 5 l-16 5 Z" fill="${red}"/>
      ${T(262, 92, 'Fahne darf', { s: 9.5, c: green })}${T(262, 104, 'stecken bleiben ✓', { s: 9.5, c: green })}
      ${ball(120, 80)}<circle cx="111" cy="80" r="3.6" fill="#f59e0b" stroke="#92400e"/>
      <line x1="120" y1="80" x2="255" y2="73" stroke="var(--svg-text-sub)" stroke-width="1" stroke-dasharray="3 3"/>
      ${T(100, 104, 'Marker hinter den Ball,', { s: 9.5 })}${T(100, 116, 'dann aufheben ✓', { s: 9.5, c: green })}
      <path d="M184 62 a6 4 0 1 0 12 0" fill="none" stroke="#6b5b3a" stroke-width="2"/><line x1="200" y1="46" x2="192" y2="58" stroke="#374151" stroke-width="2"/>
      ${T(190, 40, 'Pitchmarke ausbessern ✓', { s: 9.5, c: green })}
      <rect x="36" y="30" width="4" height="34" fill="#4b5563"/><rect x="28" y="62" width="20" height="6" rx="2" fill="#4b5563"/>
      <text x="25" y="56" font-size="22" font-weight="800" fill="${red}">✕</text>
      ${T(38, 84, 'Putter als', { s: 9, c: red })}${T(38, 95, 'Zielhilfe', { s: 9, c: red })}
      ${legend([
        [green, 'Straflos: mit Fahne putten, Pitchmarken & Spikespuren ausbessern'],
        [red, 'Nicht erlaubt: Ball ohne Markieren aufheben (+1), Putter als Zielhilfe']
      ])}`),
    'rule-accidental-move': () => {
      const col = (x, title1, title2, icon, res1, res2, c) => `
        <rect x="${x}" y="4" width="114" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
        ${T(x + 57, 24, title1, { w: 800, s: 10 })}${T(x + 57, 37, title2, { w: 600, s: 9.5, c: 'var(--svg-text-sub)' })}
        ${icon}
        ${T(x + 57, 132, res1, { c, s: 10.5 })}${T(x + 57, 147, res2, { c, s: 9.5, w: 600 })}`;
      return wrap('Skizze Ball bewegt', `
        ${col(4, 'Bei der Suche', 'Regel 7.4', `<path d="M40 92 q6 -26 22 -26 q12 0 14 16 q2 12 -10 18 l-20 4 Z" fill="#475569"/>${ball(84, 96)}`, 'straflos', 'zurücklegen', green)}
        ${col(123, 'Selbst bewegt', 'z. B. Probeschwung', `<line x1="200" y1="52" x2="178" y2="92" stroke="#6b7280" stroke-width="2.6"/><path d="M178 92 l-12 3 l2 5 l12 -3 Z" fill="#374151"/>${ball(160, 100)}<path d="M150 108 q-8 -2 -14 4" fill="none" stroke="${red}" stroke-width="1.6"/>`, '+1 Strafschlag', 'zurücklegen', red)}
        ${col(242, 'Wind / Hang', 'Regel 9.3', `<path d="M262 64 q16 -8 30 0 q14 8 30 0 M262 76 q16 -8 30 0 q14 8 30 0" fill="none" stroke="#60a5fa" stroke-width="2"/>${ball(300, 100)}<path d="M290 100 h-14" stroke="#6b7280" stroke-width="1.4" stroke-dasharray="2 2"/>`, 'spielen, wie er liegt', 'Grün, schon zurückgelegt:', 'var(--svg-text-main)')}
        ${T(299, 162, 'zurücklegen', { c: green, s: 9.5 })}`);
    },
    'rule-wrong-ball': () => wrap('Skizze falscher Ball', grass + `
      ${[...Array(18)].map((_, i) => `<path d="M${14 + i * 19} ${112} q3 -10 6 0 q3 -8 6 0" fill="none" stroke="#3b7148" stroke-width="1.4"/>`).join('')}
      <circle cx="110" cy="80" r="22" fill="#fff" stroke="#181D18" stroke-width="1.6"/>${T(110, 84, '3', { s: 13, w: 800 })}<circle cx="102" cy="92" r="2.2" fill="${red}"/><circle cx="118" cy="92" r="2.2" fill="${red}"/>
      ${T(110, 132, 'dein Ball ✓', { c: green })}
      <circle cx="244" cy="80" r="22" fill="#fff" stroke="#181D18" stroke-width="1.6"/>${T(244, 84, '3', { s: 13, w: 800 })}
      ${T(244, 132, 'gleiche Nummer, fremd ✕', { c: red })}
      <circle cx="168" cy="52" r="14" fill="none" stroke="#374151" stroke-width="2.4"/><line x1="178" y1="62" x2="190" y2="74" stroke="#374151" stroke-width="3.4" stroke-linecap="round"/>
      ${legend([
        [red, 'Falscher Ball gespielt: +2 – Fehler korrigieren und eigenen Ball spielen'],
        [green, 'Prüfen: Lage markieren, aufheben, nur so weit nötig reinigen']
      ])}`),
    'rule-ready-golf': () => wrap('Skizze Spieltempo', `
      <rect x="4" y="4" width="112" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <rect x="124" y="4" width="112" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <rect x="244" y="4" width="112" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <circle cx="60" cy="74" r="30" fill="#fff" stroke="#374151" stroke-width="2.4"/><rect x="55" y="38" width="10" height="7" fill="#374151"/>
      <path d="M60 74 L60 50 A24 24 0 0 1 82 66 Z" fill="rgba(46,160,90,0.45)"/>
      ${T(60, 80, '40 s', { w: 800, s: 12 })}
      ${T(60, 126, 'pro Schlag', { s: 10 })}${T(60, 140, 'empfohlen', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}
      <rect x="164" y="48" width="32" height="56" rx="8" fill="#1E563A"/>${[0, 1, 2, 3].map(i => `<line x1="${170 + i * 7}" y1="48" x2="${168 + i * 8}" y2="28" stroke="#6b7280" stroke-width="2"/>`).join('')}
      ${T(180, 126, 'max. 14 Schläger', { s: 10 })}${T(180, 140, 'sonst +2 pro Loch', { s: 9.5, c: red, w: 600 })}${T(180, 153, '(max. 4 je Runde)', { s: 9, c: 'var(--svg-text-sub)', w: 600 })}
      ${[0, 1, 2].map(i => `<circle cx="${272 + i * 28}" cy="${62}" r="9" fill="${i === 1 ? green : '#9ca3af'}"/><rect x="${265 + i * 28}" y="72" width="14" height="24" rx="6" fill="${i === 1 ? green : '#9ca3af'}"/>`).join('')}
      ${T(300, 126, 'Wer bereit ist,', { s: 10 })}${T(300, 140, 'spielt zuerst', { s: 10, c: green })}${T(300, 153, '(Zählspiel)', { s: 9, c: 'var(--svg-text-sub)', w: 600 })}`),
    'rule-handicap-whs': () => {
      const vals = [18.2, 14.1, 20.5, 12.8, 16.9, 13.4, 22.0, 15.2, 11.9, 17.8, 19.4, 13.0, 15.9, 21.3, 12.4, 16.1, 14.6, 18.9, 13.8, 20.1];
      const best = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(x => x[1]);
      const avg = best.reduce((s, i) => s + vals[i], 0) / 8;
      const bars = vals.map((v, i) => {
        const h = v * 4.2;
        return `<rect x="${14 + i * 16.5}" y="${108 - h}" width="11" height="${h}" rx="2" fill="${best.includes(i) ? green : '#cbd5e1'}"/>`;
      }).join('');
      return wrap('Skizze World Handicap System', `
        ${T(14, 16, 'Letzte 20 Runden (Score-Differentials)', { a: 'start', s: 10, w: 800 })}
        ${bars}
        <line x1="10" y1="108" x2="${W - 10}" y2="108" stroke="var(--svg-line-muted)"/>
        ${T(14, 124, `Grün = die besten 8 → Ø ${avg.toFixed(1).replace('.', ',')} = Handicap-Index`, { a: 'start', s: 9.8, c: green })}
        <rect x="10" y="134" width="${W - 20}" height="48" rx="10" fill="var(--svg-turf-fill)"/>
        ${T(W / 2, 152, 'Netto-Doppelbogey (max. Score je Loch):', { s: 10, w: 800 })}
        ${T(W / 2, 170, 'Par + 2 + deine Vorgabeschläge an diesem Loch', { s: 10, c: 'var(--svg-text-sub)' })}`);
    }
  };
  const s = sketches[ruleId];
  return s ? s() : '';
}

function renderRulesView() {
  const searchInp = document.getElementById('rulesSearchInput');
  const clearBtn = document.getElementById('rulesSearchClearBtn');
  const query = (searchInp?.value || '').trim().toLowerCase();
  if (clearBtn) clearBtn.classList.toggle('hidden', query.length === 0);

  const pillsEl = document.getElementById('rulesFilterPills');
  if (pillsEl) {
    pillsEl.innerHTML = GOLF_RULES_CATEGORIES.map(c => {
      const active = c.key === currentRulesFilter;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="setRulesFilter('${c.key}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${c.label}</span>
        </button>
      `;
    }).join('');
  }

  const dropEl = document.getElementById('rulesDropDiagram');
  if (dropEl) {
    dropEl.innerHTML = `
      <div class="rd-head">
        <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-primary);">info</span>
        <span><strong>So droppst du richtig</strong> (Regel 14.3) – gilt für fast jede Erleichterung</span>
      </div>
      <div class="rd-steps">
        <div class="rd-step"><span class="rd-num">1</span><div><strong>Bezugspunkt</strong><span>Je nach Regel, z. B. nächstgelegener Punkt der Erleichterung – nie näher zur Fahne</span></div></div>
        <div class="rd-step"><span class="rd-num">2</span><div><strong>Bereich abmessen</strong><span>1 oder 2 Schlägerlängen mit dem längsten Schläger außer dem Putter</span></div></div>
        <div class="rd-step"><span class="rd-num">3</span><div><strong>Aus Kniehöhe droppen</strong><span>Senkrecht fallen lassen – der Ball muss im Bereich liegen bleiben. Sonst nochmal droppen, danach dort hinlegen, wo er beim 2. Drop aufkam</span></div></div>
      </div>`;
  }

  const filtered = GOLF_RULES_DATA.filter(r => {
    const matchesCat = currentRulesFilter === 'all' || r.category === currentRulesFilter;
    if (!matchesCat) return false;
    if (!query) return true;
    const hay = `${r.ruleNumber} ${r.title} ${r.summary} ${r.steps.join(' ')} ${r.proTip}`.toLowerCase();
    return hay.includes(query);
  });

  const countBadge = document.getElementById('rulesCountBadge');
  if (countBadge) countBadge.textContent = `${filtered.length} ${filtered.length === 1 ? 'Regel' : 'Regeln'}`;

  const gridEl = document.getElementById('rulesGrid');
  if (!gridEl) return;

  if (filtered.length === 0) {
    gridEl.innerHTML = `
      <div class="md-card-filled md-card-pad" style="grid-column: 1 / -1; text-align: center;">
        <p style="font-weight: 700;">Keine passende Regel gefunden.</p>
        <button type="button" onclick="clearRulesSearch()" class="md-outlined-btn" style="margin-top: 0.6rem;">Filter &amp; Suche zurücksetzen</button>
      </div>
    `;
    return;
  }

  gridEl.innerHTML = filtered.map(r => {
    const sketch = getRuleSketchSVG(r.id);
    return `
      <article class="md-rule-card">
        <div style="display: flex; flex-direction: column; gap: 0.65rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
            <span class="md-assist-badge font-mono">${r.ruleNumber}</span>
            <span class="md-penalty-badge ${r.penaltyType}">${r.penaltyText}</span>
          </div>
          <h2 class="font-display" style="font-size: 1.05rem; font-weight: 800;">${r.title}</h2>
          <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant);">${r.summary}</p>
          ${sketch ? `<div class="md-rule-sketch-box">${sketch}</div>` : ''}
          <ul class="md-tip-list" style="margin-top: 0.25rem;">
            ${r.steps.map(st => `
              <li class="md-tip-item">
                <span class="material-symbols-rounded filled" style="font-size: 17px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">arrow_right</span>
                <span>${st}</span>
              </li>
            `).join('')}
          </ul>
        </div>
        <div class="md-pro-fix-box">
          <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">verified</span>
          <span><strong>Praxis-Tipp:</strong> ${r.proTip}</span>
        </div>
      </article>
    `;
  }).join('');
}

/* ========================================================================
   TAB 6: SCRATCH HANDICAP BLUEPRINT (HCP 0.0)
   ======================================================================== */
function setScratchFilter(catKey) {
  currentScratchFilter = catKey;
  renderScratchView();
}

function toggleScratchGuideBox() {
  const box = document.getElementById('scratchHowToGuideBox');
  const lbl = document.getElementById('btnScratchGuideLabel');
  if (!box) return;
  const hidden = box.classList.toggle('hidden');
  if (lbl) lbl.textContent = hidden ? 'So nutzt du die 8 Säulen' : 'Anleitung ausblenden';
}

function setScratchPwMax(pwMeters) {
  currentScratchPwMax = pwMeters;
  document.querySelectorAll('.pw-preset-btn').forEach(btn => {
    btn.classList.toggle('selected', parseInt(btn.dataset.pw, 10) === pwMeters);
  });
  renderScratchWedgeMatrix();
}

function renderScratchWedgeMatrix() {
  const el = document.getElementById('scratchWedgeMatrixContainer');
  if (!el) return;
  const pw = currentScratchPwMax;
  const wedges = [
    { name: 'Pitching Wedge (46°)', full: pw },
    { name: 'Gap Wedge (52°)', full: pw - 13 },
    { name: 'Sand Wedge (56°)', full: pw - 25 },
    { name: 'Lob Wedge (60°)', full: pw - 37 }
  ];

  el.innerHTML = `
    <table class="md-wedge-matrix-table">
      <thead>
        <tr>
          <th>Schläger</th>
          <th>8 Uhr (Hüfte ~62%)</th>
          <th>9 Uhr (Brust ~78%)</th>
          <th>10 Uhr (Schulter ~90%)</th>
          <th>Vollschwung (100%)</th>
        </tr>
      </thead>
      <tbody>
        ${wedges.map(w => `
          <tr>
            <td><strong>${w.name}</strong></td>
            <td class="font-mono">${Math.round(w.full * 0.62)} m</td>
            <td class="font-mono">${Math.round(w.full * 0.78)} m</td>
            <td class="font-mono">${Math.round(w.full * 0.90)} m</td>
            <td class="font-mono" style="font-weight: 700; color: var(--md-sys-color-primary);">${w.full} m</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function toggleScratchPillarMastered(pillarId) {
  if (masteredScratchPillars.has(pillarId)) {
    masteredScratchPillars.delete(pillarId);
    removeActivityEvent(`scratch-${pillarId}`);
  } else {
    masteredScratchPillars.add(pillarId);
    const p = SCRATCH_PILLARS.find(x => x.id === pillarId);
    recordActivityEvent(
      `scratch-${pillarId}`,
      'scratch',
      p ? p.title : 'Scratch-Säule gemeistert',
      p ? `${p.categoryLabel} · ${p.impactTag}` : 'Road to HCP 0',
      20
    );
  }
  savePersistedState();
  renderScratchView();
}

function resetScratchMastered() {
  if (!confirmReset('Deinen Scratch-Fortschritt')) return;
  masteredScratchPillars.forEach(id => removeActivityEvent(`scratch-${id}`));
  masteredScratchPillars.clear();
  savePersistedState();
  renderScratchView();
}

function renderScratchView() {
  const progBadge = document.getElementById('scratchProgressBadge');
  if (progBadge) progBadge.textContent = `${masteredScratchPillars.size} / ${SCRATCH_PILLARS.length} Säulen gemeistert`;

  const pillsEl = document.getElementById('scratchFilterPills');
  if (pillsEl) {
    pillsEl.innerHTML = SCRATCH_CATEGORIES.map(c => {
      const active = c.key === currentScratchFilter;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="setScratchFilter('${c.key}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${c.label}</span>
        </button>
      `;
    }).join('');
  }

  const dispEl = document.getElementById('scratchDispersionDiagram');
  if (dispEl) {
    dispEl.innerHTML = `
      <svg viewBox="0 0 460 220" role="img" aria-label="DECADE Shot Dispersion Vergleich">
        <ellipse cx="230" cy="116" rx="138" ry="74" fill="var(--svg-turf-fill)" stroke="var(--svg-turf-stroke)" stroke-width="2.2" />
        <text x="150" y="32" text-anchor="middle" fill="var(--svg-turf-stroke)" font-size="10.5" font-weight="800">GRÜN (30 m Breite)</text>

        <ellipse cx="384" cy="126" rx="34" ry="52" fill="#FDE68A" stroke="#D97706" stroke-width="1.8" />
        <text x="384" y="130" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">BUNKER</text>

        <line x1="316" y1="116" x2="316" y2="78" stroke="#BA1A1A" stroke-width="2.2" />
        <polygon points="316,78 334,84 316,90" fill="#BA1A1A" />
        <circle cx="316" cy="116" r="4" fill="#181D18" />
        <text x="316" y="134" text-anchor="middle" fill="#BA1A1A" font-size="9" font-weight="800">Randfahne</text>

        <circle cx="316" cy="116" r="56" fill="rgba(186, 26, 26, 0.12)" stroke="#BA1A1A" stroke-width="1.8" stroke-dasharray="4 3" />
        <text x="355" y="54" text-anchor="middle" fill="#BA1A1A" font-size="9" font-weight="700">Direkt auf Fahne: 40% Bunker</text>

        <circle cx="236" cy="116" r="56" fill="rgba(20, 108, 56, 0.14)" stroke="#146C38" stroke-width="2.2" />
        <circle cx="236" cy="116" r="4.5" fill="#146C38" />
        <text x="155" y="178" text-anchor="middle" fill="#146C38" font-size="9.5" font-weight="800">DECADE-Ziel (Grünmitte): 92% GIR</text>
      </svg>
    `;
  }

  renderScratchWedgeMatrix();

  const filtered = currentScratchFilter === 'all'
    ? SCRATCH_PILLARS
    : SCRATCH_PILLARS.filter(p => p.category === currentScratchFilter);

  const grid = document.getElementById('scratchPillarsGrid');
  if (!grid) return;

  grid.innerHTML = filtered.map(p => {
    const isMastered = masteredScratchPillars.has(p.id);
    return `
      <article class="md-scratch-card ${isMastered ? 'mastered' : ''}">
        <div style="display: flex; flex-direction: column; gap: 0.7rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
            <span class="md-assist-badge">${p.categoryLabel}</span>
            <span class="font-mono" style="font-size: 0.74rem; font-weight: 700; color: var(--md-sys-color-primary);">${p.impactTag}</span>
          </div>
          <h2 class="font-display" style="font-size: 1.05rem; font-weight: 800;">${p.title}</h2>
          <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant);">${p.summary}</p>
          <ul class="md-tip-list" style="margin-top: 0.2rem;">
            ${p.actionSteps.map(st => `
              <li class="md-tip-item">
                <span class="material-symbols-rounded filled" style="font-size: 17px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
                <span>${st}</span>
              </li>
            `).join('')}
          </ul>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.65rem;">
          <div class="md-pro-fix-box">
            <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">emoji_events</span>
            <span><strong>Scratch-Benchmark:</strong> ${p.benchmark}</span>
          </div>
          <button type="button" onclick="toggleScratchPillarMastered('${p.id}')" class="${isMastered ? 'md-filled-btn' : 'md-outlined-btn'}" style="width: 100%;">
            <span class="material-symbols-rounded" style="font-size: 18px;">${isMastered ? 'verified' : 'radio_button_unchecked'}</span>
            <span>${isMastered ? 'Säule gemeistert' : 'Als Fokus-Ziel abhaken'}</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

/* ========================================================================
   TAB 7: TOOL – VIDEO-SCHWUNGANALYSE (UPLOAD, KAMERA, ZEITLUPE & LINIEN)
   ======================================================================== */
function renderVideoSwingTool() {
  renderSwingKeyframesGrid();
  drawSwingOverlayCanvas();
}

function handleSwingVideoUpload(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  stopSwingCamera(false);

  if (swingObjectUrl) {
    URL.revokeObjectURL(swingObjectUrl);
  }
  swingObjectUrl = URL.createObjectURL(file);
  swingRecordedBlob = null;
  setSwingSaveButtonVisible(false);
  const video = document.getElementById('swingVideoPlayer');
  const placeholder = document.getElementById('swingViewportPlaceholder');
  const statusText = document.getElementById('swingCameraStatusText');

  if (video) {
    video.srcObject = null;
    video.src = swingObjectUrl;
    video.load();
  }
  if (placeholder) placeholder.classList.add('hidden');
  if (statusText) statusText.textContent = `Clip geladen: ${file.name}`;
  swingKeyframes = { setup: null, top: null, impact: null, finish: null };
  renderSwingKeyframesGrid();
}

function onSwingVideoLoaded() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video) return;
  const dur = Number.isFinite(video.duration) ? video.duration : 0;
  document.getElementById('swingDurationReadout').textContent = `${dur.toFixed(2).replace('.', ',')} s`;
  fitSwingViewportToVideo();
  updateSwingScrubberUI();
  drawSwingOverlayCanvas();
}

// Passt das Videofeld dem Seitenverhältnis an (Hochformat-Clips füllen so das Bild statt eines schmalen Streifens).
// Die Höhe wird auf ca. 62 % der Bildschirmhöhe begrenzt, damit die Bedienelemente erreichbar bleiben.
function fitSwingViewportToVideo() {
  const viewport = document.getElementById('swingViewport');
  const video = document.getElementById('swingVideoPlayer');
  if (!viewport || !video) return;
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) { resetSwingViewportFit(); return; }
  const ratio = Math.min(2.4, Math.max(0.4, w / h));
  viewport.style.aspectRatio = `${w} / ${h}`;
  viewport.style.width = `min(100%, ${(62 * ratio).toFixed(2)}vh)`;
}

function resetSwingViewportFit() {
  const viewport = document.getElementById('swingViewport');
  if (!viewport) return;
  viewport.style.aspectRatio = '';
  viewport.style.width = '';
}

function setSwingSaveButtonVisible(visible) {
  document.getElementById('btnSaveSwingClip')?.classList.toggle('hidden', !visible);
}

function saveSwingClip() {
  if (!swingRecordedBlob) return;
  const ext = /mp4/i.test(swingRecordedMime) ? 'mp4' : 'webm';
  const d = new Date();
  const stamp = `${localDateKey(d)}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const url = URL.createObjectURL(swingRecordedBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `golf-schwung-${stamp}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showToast('Clip gespeichert.');
}

function updateSwingScrubberUI() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video) return;
  const cur = video.currentTime || 0;
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
  document.getElementById('swingCurrentTimeReadout').textContent = `${cur.toFixed(2).replace('.', ',')} s`;
  const scrubber = document.getElementById('swingScrubber');
  if (scrubber && !video.srcObject) {
    scrubber.value = String(Math.min(1000, Math.max(0, Math.round((cur / dur) * 1000))));
  }
  const icon = document.getElementById('swingPlayPauseIcon');
  const lbl = document.getElementById('swingPlayPauseLabel');
  if (icon && lbl) {
    if (video.paused) {
      icon.textContent = 'play_arrow';
      lbl.textContent = 'Abspielen';
    } else {
      icon.textContent = 'pause';
      lbl.textContent = 'Pause';
    }
  }
  drawSwingOverlayCanvas();
}

function scrubSwingVideo(sliderVal) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject || !Number.isFinite(video.duration) || video.duration <= 0) return;
  const ratio = parseInt(sliderVal, 10) / 1000;
  video.currentTime = ratio * video.duration;
  updateSwingScrubberUI();
}

function stepSwingTime(deltaSec) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject || !Number.isFinite(video.duration)) return;
  video.pause();
  video.currentTime = Math.min(video.duration, Math.max(0, (video.currentTime || 0) + deltaSec));
  updateSwingScrubberUI();
}

function toggleSwingPlayPause() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || !video.src) return;
  if (video.paused) {
    video.play().catch(() => {});
  } else {
    video.pause();
  }
  updateSwingScrubberUI();
}

function setSwingPlaybackRate(rate) {
  const video = document.getElementById('swingVideoPlayer');
  if (video) video.playbackRate = rate;
  document.querySelectorAll('.swing-speed-btn').forEach(btn => {
    btn.classList.toggle('selected', parseFloat(btn.dataset.rate) === rate);
  });
}

async function toggleSwingCamera() {
  if (swingCameraStream) {
    stopSwingCamera(true);
    return;
  }

  const statusText = document.getElementById('swingCameraStatusText');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (statusText) statusText.textContent = 'Kamera wird von diesem Browser nicht unterstützt.';
    return;
  }

  try {
    swingCameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    const video = document.getElementById('swingVideoPlayer');
    const placeholder = document.getElementById('swingViewportPlaceholder');
    const recBtn = document.getElementById('btnRecordSwing');
    const camLabel = document.getElementById('btnCameraLabel');

    if (video) {
      video.src = '';
      video.srcObject = swingCameraStream;
      video.muted = true;
      await video.play();
    }
    if (placeholder) placeholder.classList.add('hidden');
    if (recBtn) recBtn.classList.remove('hidden');
    if (camLabel) camLabel.textContent = 'Kamera stoppen';
    if (statusText) statusText.textContent = 'Live-Kamera aktiv (Bereit für Aufnahme)';
    drawSwingOverlayCanvas();
  } catch (err) {
    if (statusText) statusText.textContent = 'Kamerazugriff verweigert oder nicht verfügbar.';
  }
}

function stopSwingCamera(showPlaceholder = true) {
  if (isSwingRecording && swingMediaRecorder) {
    try { swingMediaRecorder.stop(); } catch (e) {}
    isSwingRecording = false;
  }
  if (swingCameraStream) {
    swingCameraStream.getTracks().forEach(t => t.stop());
    swingCameraStream = null;
  }
  const video = document.getElementById('swingVideoPlayer');
  if (video && video.srcObject) {
    video.srcObject = null;
  }
  const recBtn = document.getElementById('btnRecordSwing');
  const camLabel = document.getElementById('btnCameraLabel');
  const statusText = document.getElementById('swingCameraStatusText');
  if (recBtn) recBtn.classList.add('hidden');
  const recLabel = document.getElementById('btnRecordLabel');
  if (recLabel) recLabel.textContent = 'Aufnahme starten';
  if (camLabel) camLabel.textContent = 'Kamera starten';
  if (showPlaceholder) {
    resetSwingViewportFit();
    document.getElementById('swingViewportPlaceholder')?.classList.remove('hidden');
    if (statusText) statusText.textContent = 'Kamera beendet';
  }
  drawSwingOverlayCanvas();
}

function toggleSwingRecording() {
  if (!swingCameraStream) return;
  const statusText = document.getElementById('swingCameraStatusText');
  const recLabel = document.getElementById('btnRecordLabel');

  if (!isSwingRecording) {
    if (typeof MediaRecorder === 'undefined') {
      if (statusText) statusText.textContent = 'MediaRecorder wird in diesem Browser nicht unterstützt.';
      return;
    }
    swingRecordedChunks = [];
    swingRecordedBlob = null;
    setSwingSaveButtonVisible(false);
    try {
      swingMediaRecorder = new MediaRecorder(swingCameraStream);
      swingMediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) swingRecordedChunks.push(e.data);
      };
      swingMediaRecorder.onstop = () => {
        swingRecordedMime = swingMediaRecorder.mimeType || 'video/webm';
        const blob = new Blob(swingRecordedChunks, { type: swingRecordedMime });
        swingRecordedBlob = blob;
        if (swingObjectUrl) URL.revokeObjectURL(swingObjectUrl);
        swingObjectUrl = URL.createObjectURL(blob);
        stopSwingCamera(false);
        const video = document.getElementById('swingVideoPlayer');
        if (video) {
          video.muted = false;
          video.src = swingObjectUrl;
          video.load();
        }
        setSwingSaveButtonVisible(true);
        if (statusText) statusText.textContent = 'Aufnahme bereit für Zeitlupe & Analyse – mit „Clip speichern“ sicherst du sie.';
      };
      swingMediaRecorder.start();
      isSwingRecording = true;
      if (recLabel) recLabel.textContent = 'Aufnahme stoppen';
      if (statusText) statusText.textContent = 'Aufnahme läuft… Schwung ausführen!';
    } catch (err) {
      if (statusText) statusText.textContent = 'Aufnahme konnte nicht gestartet werden.';
    }
  } else {
    try { swingMediaRecorder.stop(); } catch (e) {}
    isSwingRecording = false;
    if (recLabel) recLabel.textContent = 'Aufnahme starten';
  }
}

function toggleSwingOverlayLine(lineKey) {
  swingOverlayLines[lineKey] = !swingOverlayLines[lineKey];
  const btnId = lineKey === 'spine' ? 'btnLineSpine' : lineKey === 'plane' ? 'btnLinePlane' : 'btnLineHip';
  const btn = document.getElementById(btnId);
  if (btn) {
    btn.classList.toggle('selected', swingOverlayLines[lineKey]);
    const icon = btn.querySelector('.material-symbols-rounded');
    if (icon) icon.style.display = swingOverlayLines[lineKey] ? 'inline-flex' : 'none';
  }
  drawSwingOverlayCanvas();
}

function updateSwingOverlayParams() {
  const xVal = document.getElementById('spineXSlider')?.value || '52';
  const tVal = document.getElementById('spineTiltSlider')?.value || '-18';
  document.getElementById('spineXVal').textContent = `${xVal}%`;
  document.getElementById('spineTiltSliderVal').textContent = `${parseInt(tVal, 10) > 0 ? '+' : ''}${tVal}°`;
  drawSwingOverlayCanvas();
}

function resetSwingOverlayLines() {
  swingOverlayLines = { spine: true, plane: true, hip: true };
  document.getElementById('spineXSlider').value = '52';
  document.getElementById('spineTiltSlider').value = '-18';
  updateSwingOverlayParams();
  ['spine', 'plane', 'hip'].forEach(k => {
    const btnId = k === 'spine' ? 'btnLineSpine' : k === 'plane' ? 'btnLinePlane' : 'btnLineHip';
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.classList.add('selected');
      const icon = btn.querySelector('.material-symbols-rounded');
      if (icon) icon.style.display = 'inline-flex';
    }
  });
  drawSwingOverlayCanvas();
}

function drawSwingOverlayCanvas() {
  const viewport = document.getElementById('swingViewport');
  const canvas = document.getElementById('swingOverlayCanvas');
  if (!viewport || !canvas) return;

  const rect = viewport.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const spineXPct = (parseInt(document.getElementById('spineXSlider')?.value || '52', 10)) / 100;
  const spineTiltDeg = parseInt(document.getElementById('spineTiltSlider')?.value || '-18', 10);

  if (swingOverlayLines.hip) {
    ctx.strokeStyle = 'rgba(134, 216, 157, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    const hipY = h * 0.56;
    const ballY = h * 0.82;
    ctx.beginPath();
    ctx.moveTo(w * 0.15, hipY);
    ctx.lineTo(w * 0.85, hipY);
    ctx.moveTo(w * 0.15, ballY);
    ctx.lineTo(w * 0.85, ballY);
    ctx.stroke();
  }

  if (swingOverlayLines.spine) {
    const hipX = w * spineXPct;
    const hipY = h * 0.56;
    const len = h * 0.34;
    const rad = (spineTiltDeg * Math.PI) / 180;
    const topX = hipX + Math.sin(rad) * len;
    const topY = hipY - Math.cos(rad) * len;

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(topX, topY);
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(hipX, hipY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (swingOverlayLines.plane) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.82);
    ctx.lineTo(w * 0.78, h * 0.24);
    ctx.stroke();
  }

  ctx.restore();
}

function setSwingKeyframe(key) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject) return;
  swingKeyframes[key] = video.currentTime || 0;
  renderSwingKeyframesGrid();
}

function jumpToSwingKeyframe(key) {
  const timeSec = swingKeyframes[key];
  const video = document.getElementById('swingVideoPlayer');
  if (timeSec === null || timeSec === undefined || !video || video.srcObject) return;
  video.pause();
  video.currentTime = timeSec;
  updateSwingScrubberUI();
}

function renderSwingKeyframesGrid() {
  const grid = document.getElementById('swingKeyframesGrid');
  if (!grid) return;

  const phases = [
    { key: 'setup', label: '1. Setup' },
    { key: 'top', label: '2. Top (Umkehr)' },
    { key: 'impact', label: '3. Impact' },
    { key: 'finish', label: '4. Finish' }
  ];

  grid.innerHTML = phases.map(p => {
    const val = swingKeyframes[p.key];
    const hasVal = val !== null && val !== undefined;
    return `
      <div class="md-keyframe-tile">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.35rem;">
          <strong style="font-size: 0.82rem;">${p.label}</strong>
          <span class="font-mono" style="font-size: 0.75rem; font-weight: 700; color: var(--md-sys-color-primary); white-space: nowrap;">
            ${hasVal ? `${val.toFixed(2).replace('.', ',')} s` : '--:--'}
          </span>
        </div>
        <div style="display: flex; gap: 0.35rem; margin-top: 0.15rem;">
          <button type="button" onclick="setSwingKeyframe('${p.key}')" class="md-outlined-btn" style="flex: 1; min-width: 0; height: 2.5rem; padding: 0 0.35rem; font-size: 0.72rem;">Markieren</button>
          <button type="button" onclick="jumpToSwingKeyframe('${p.key}')" class="md-tonal-btn" style="flex: 1; min-width: 0; height: 2.5rem; padding: 0 0.35rem; font-size: 0.72rem;${hasVal ? '' : ' opacity: 0.45; cursor: not-allowed;'}" ${hasVal ? '' : 'disabled'}>Springen</button>
        </div>
      </div>
    `;
  }).join('');
}

/* ========================================================================
   TAB 8: TOOL – 40-TAGE GOLF-CHALLENGE (ALLE 3 TAGE + KALENDER)
   ======================================================================== */
function formatChallengeDateLabel(startIso, dayNumber) {
  if (!startIso) return `Tag ${dayNumber}`;
  const parts = startIso.split('-').map(Number);
  if (parts.length !== 3) return `Tag ${dayNumber}`;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + (dayNumber - 1));
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.`;
}

function getChallengeIsoForDay(startIso, dayNumber) {
  const parts = (startIso || '').split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + (dayNumber - 1));
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const CHALLENGE_MAX_FOCUS = 3;

/* ========================================================================
   TITELBILDER DER CHALLENGES (v4.43.0): eigene SVG-Illustrationen,
   offline verfügbar und ohne Bildrechte. viewBox 320 × 120.
   ======================================================================== */
let challengeArtSeq = 0;
const CHALLENGE_ART_PALETTES = {
  platzreife: { sky: ['#E6F7E4', '#BFE8C3'], hill: '#9BD49A', ground: '#5DB66B', green: '#86DB91' },
  hcp36: { sky: ['#E4F0FF', '#BCD8F8'], hill: '#9CCFA8', ground: '#56AE69', green: '#7FD28E' },
  hcp18: { sky: ['#FFF4DB', '#F9D99B'], hill: '#A9D08C', ground: '#5BAA5E', green: '#86D48A', sun: '#FFC14D' },
  hcp9: { sky: ['#E9E4FF', '#C9BFF5'], hill: '#93C9A0', ground: '#4FA463', green: '#7ACB88' },
  scratch: { sky: ['#123A27', '#06190F'], hill: '#1E5A3A', ground: '#13432A', green: '#2C7A4E', dark: true },
  longhitter: { sky: ['#FFE6D2', '#FFB98C'], hill: '#E0A77E', ground: '#5DA75E', green: '#7CCB7F', sun: '#FF8A3D' },
  shortgame: { sky: ['#DDF6F1', '#ABE5DA'], hill: '#8FCCA4', ground: '#53A86A', green: '#7DD495' },
  puttking: { sky: ['#FFF8D6', '#F8E29A'], hill: '#AFD38C', ground: '#5BAA5E', green: '#7FD48C' },
  bunker: { sky: ['#FFF1DE', '#F6D9AE'], hill: '#A6CF8F', ground: '#5AA862', green: '#80D18A' },
  mental: { sky: ['#ECE7FA', '#CFC5F0'], hill: '#A9BFD8', ground: '#6EA88A', green: '#8ACCA2' },
  winter: { sky: ['#E8F3FC', '#C3DDF3'], hill: '#F4F9FD', ground: '#E3EEF7', green: '#D4E6F2' },
  custom: { sky: ['#E8F6EC', '#C6E9D0'], hill: '#9DD2A8', ground: '#56AE69', green: '#7FD28E' },
  classic: { sky: ['#EEF5E8', '#D3E8C2'], hill: '#A3D193', ground: '#5DAE63', green: '#82D38B' }
};

function challengeArt(key, extraClass) {
  const p = CHALLENGE_ART_PALETTES[key] || CHALLENGE_ART_PALETTES.custom;
  const id = `cart${++challengeArtSeq}`;
  const ball = (x, y, r = 4.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" stroke="rgba(0,0,0,0.18)" stroke-width="0.8"/>`;
  const flag = (x, y, c = '#E5484D') => `<ellipse cx="${x}" cy="${y}" rx="5" ry="1.8" fill="rgba(0,0,0,0.45)"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 36}" stroke="#F5F5F5" stroke-width="1.6"/><path d="M${x} ${y - 36} L${x + 16} ${y - 31} L${x} ${y - 26} Z" fill="${c}"/>`;
  const dash = (d, c = '#FFFFFF', o = 0.9) => `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="2" stroke-dasharray="4 5" stroke-linecap="round"/>`;
  const spark = (x, y, s = 5, c = '#FFFFFF') => `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z" fill="${c}"/>`;
  const greenPad = (cx, cy, rx = 46, ry = 8) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${p.green}"/>`;
  const tee = (x, y) => `<path d="M${x - 3} ${y} L${x + 3} ${y} L${x + 0.8} ${y + 7} L${x - 0.8} ${y + 7} Z" fill="#F4E6C8"/>`;

  const motifs = {
    platzreife: () => `${greenPad(248, 93)}${flag(252, 93)}
      <path d="M112 96 Q114 80 113 66" stroke="#3E8E4A" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M113 74 Q96 70 92 56 Q108 56 113 72 Z" fill="#4FB35F"/><path d="M113 68 Q128 60 136 48 Q118 48 113 66 Z" fill="#6CCB78"/>
      ${tee(160, 94)}${ball(160, 89.5)}`,
    hcp36: () => `<ellipse cx="200" cy="92" rx="70" ry="13" fill="${p.green}"/><ellipse cx="200" cy="92" rx="48" ry="9" fill="#FFFFFF" fill-opacity="0.55"/>
      <ellipse cx="200" cy="92" rx="28" ry="5.4" fill="${p.green}"/><ellipse cx="200" cy="92" rx="11" ry="2.4" fill="#FFFFFF" fill-opacity="0.7"/>
      ${flag(200, 92)}${ball(226, 93)}${dash('M70 100 Q140 26 222 90')}`,
    hcp18: () => `<circle cx="70" cy="44" r="16" fill="${p.sun}" fill-opacity="0.85"/>${greenPad(222, 92, 54, 10)}${flag(232, 92)}
      ${dash('M60 102 Q140 22 220 90')}${ball(221, 91)}`,
    hcp9: () => `<path d="M0 116 C90 104 130 90 200 90 C240 90 280 86 320 84 L320 96 C270 98 230 101 200 102 C130 104 90 120 0 124 Z" fill="#FFFFFF" fill-opacity="0.28"/>
      <circle cx="44" cy="72" r="9" fill="#3F8F54"/><circle cx="58" cy="70" r="7" fill="#4A9C5E"/><circle cx="292" cy="66" r="8" fill="#3F8F54"/>
      ${greenPad(258, 87, 34, 6)}${flag(262, 87)}${ball(120, 104)}`,
    scratch: () => {
      const stars = [[30, 18], [62, 34], [96, 14], [140, 26], [282, 20], [304, 40], [250, 12], [190, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#FFFFFF" fill-opacity="0.8"/>`).join('');
      const steps = [0, 1, 2, 3].map(i => `<rect x="${132 + i * 24}" y="${96 - i * 10}" width="24" height="${24 + i * 10}" fill="#2E8A57" fill-opacity="${0.55 + i * 0.12}"/>`).join('');
      return `${stars}${steps}<g transform="translate(216 72)">
        <path d="M-13 -30 H13 Q13 -9 0 -5 Q-13 -9 -13 -30 Z" fill="#F3C03E"/>
        <path d="M-13 -26 Q-22 -26 -20 -18 Q-18 -12 -10 -12" fill="none" stroke="#F3C03E" stroke-width="2.6"/>
        <path d="M13 -26 Q22 -26 20 -18 Q18 -12 10 -12" fill="none" stroke="#F3C03E" stroke-width="2.6"/>
        <rect x="-2.5" y="-6" width="5" height="7" fill="#E0A928"/><rect x="-9" y="0" width="18" height="4" rx="1" fill="#E0A928"/></g>
        ${spark(244, 30, 4, '#F3C03E')}${spark(186, 38, 3, '#F3C03E')}`;
    },
    longhitter: () => `<circle cx="272" cy="58" r="20" fill="${p.sun}" fill-opacity="0.85"/>
      ${dash('M42 96 Q168 -6 300 88')}${tee(40, 101)}${ball(40, 96.5)}${ball(300, 88, 3.4)}
      <line x1="20" y1="88" x2="32" y2="88" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <line x1="16" y1="95" x2="30" y2="95" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <line x1="20" y1="102" x2="31" y2="102" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>`,
    shortgame: () => `${greenPad(232, 94, 58, 10)}${flag(244, 94)}${dash('M110 102 Q168 40 236 92')}${ball(237, 93)}
      ${ball(110, 103)}${spark(168, 36, 5)}${spark(196, 28, 3.5)}${spark(140, 44, 3)}`,
    puttking: () => `<ellipse cx="170" cy="104" rx="170" ry="20" fill="${p.green}"/>
      <ellipse cx="236" cy="100" rx="7" ry="2.6" fill="rgba(0,0,0,0.5)"/>${dash('M76 108 Q160 96 230 100')}${ball(76, 107)}
      <g transform="translate(236 70)"><path d="M-16 8 L-16 -8 L-8 0 L0 -12 L8 0 L16 -8 L16 8 Z" fill="#F3C03E"/>
      <circle cx="-16" cy="-9" r="2" fill="#F3C03E"/><circle cx="0" cy="-13" r="2" fill="#F3C03E"/><circle cx="16" cy="-9" r="2" fill="#F3C03E"/></g>`,
    bunker: () => `${greenPad(262, 86, 38, 7)}${flag(266, 86)}
      <ellipse cx="160" cy="102" rx="78" ry="15" fill="#E7C98B"/><ellipse cx="160" cy="100" rx="72" ry="12" fill="#F4DDA8"/>
      ${[[-22, -6], [-14, -13], [-4, -17], [8, -14], [18, -8], [-28, -1], [26, -2]].map(([dx, dy]) => `<circle cx="${160 + dx}" cy="${92 + dy}" r="2.2" fill="#E9CF95"/>`).join('')}
      ${dash('M160 92 Q206 28 260 84')}${ball(160, 92)}`,
    mental: () => `<circle cx="200" cy="62" r="40" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2"/>
      <circle cx="200" cy="62" r="27" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="2"/>
      <circle cx="200" cy="62" r="14" fill="#FFFFFF" fill-opacity="0.6"/>
      <ellipse cx="90" cy="100" rx="56" ry="7" fill="#B9D7EE" fill-opacity="0.8"/>${tee(200, 98)}${ball(200, 93.5)}`,
    winter: () => {
      const flake = (x, y, s) => `<g stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"><line x1="${x - s}" y1="${y}" x2="${x + s}" y2="${y}"/><line x1="${x - s / 2}" y1="${y - s * 0.87}" x2="${x + s / 2}" y2="${y + s * 0.87}"/><line x1="${x - s / 2}" y1="${y + s * 0.87}" x2="${x + s / 2}" y2="${y - s * 0.87}"/></g>`;
      return `${flake(40, 26, 5)}${flake(88, 48, 4)}${flake(140, 20, 6)}${flake(270, 30, 5)}${flake(300, 56, 3.5)}${flake(110, 78, 3)}
        <g transform="translate(212 98)"><rect x="-30" y="-30" width="60" height="30" fill="#8FA9C4"/><path d="M-36 -28 L0 -54 L36 -28 Z" fill="#6E89A6"/>
        <path d="M-38 -27 L0 -56 L38 -27" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/>
        <rect x="-20" y="-22" width="14" height="12" fill="#FFD66B"/><rect x="6" y="-22" width="14" height="12" fill="#FFD66B"/><rect x="-5" y="-16" width="10" height="16" fill="#55708C"/></g>
        ${ball(150, 104)}`;
    },
    custom: () => {
      const slider = (y, pos) => `<line x1="150" y1="${y}" x2="270" y2="${y}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-opacity="0.75"/><circle cx="${150 + pos * 120}" cy="${y}" r="7" fill="#1F8A4C" stroke="#FFFFFF" stroke-width="2.5"/>`;
      return `${slider(34, 0.25)}${slider(54, 0.7)}${slider(74, 0.45)}${ball(90, 100)}${flag(110, 100)}`;
    },
    classic: () => {
      const cells = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        const done = r * 5 + c < 6;
        cells.push(`<rect x="${172 + c * 13}" y="${44 + r * 13}" width="10" height="10" rx="2" fill="${done ? '#1F8A4C' : '#FFFFFF'}" fill-opacity="${done ? 0.9 : 0.75}"/>`);
      }
      return `<rect x="164" y="24" width="80" height="66" rx="8" fill="#FFFFFF" fill-opacity="0.55"/><rect x="164" y="24" width="80" height="14" rx="7" fill="#E5484D"/>
        ${cells.join('')}${ball(110, 102)}${flag(286, 98)}`;
    }
  };

  return `<svg class="md-chal-art ${extraClass || ''}" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" focusable="false">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient></defs>
    <rect width="320" height="120" fill="url(#${id})"/>
    <path d="M0 80 Q60 60 130 74 T260 68 T320 72 V120 H0 Z" fill="${p.hill}"/>
    <path d="M0 96 Q90 84 170 94 T320 90 V120 H0 Z" fill="${p.ground}"/>
    ${(motifs[key] || motifs.custom)()}
  </svg>`;
}

function challengeArtBox(key, cls) {
  return `<div class="md-chal-art-box ${cls || ''}">${challengeArt(key)}</div>`;
}

function challengeProgramOf(key) {
  return CHALLENGE_PROGRAMS.find(p => p.key === key) || null;
}

// Handicap ist freiwillig: null = nicht angegeben, 'none' = noch kein Handicap, Zahl = Handicap-Index (Plus-HCP negativ)
let userHcp = null;

function sanitizeHcp(v) {
  if (v === 'none') return 'none';
  const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
  return Number.isFinite(n) && n >= -10 && n <= 54 ? Math.round(n * 10) / 10 : null;
}

function formatHcp(h) {
  if (h === 'none') return 'noch keins';
  if (typeof h !== 'number') return '';
  const abs = Math.abs(h).toFixed(1).replace('.', ',');
  return h < 0 ? `+${abs}` : abs;
}

function recommendedProgramKey() {
  if (userHcp === null) return null;
  if (userHcp === 'none') return 'platzreife';
  if (userHcp > 36) return 'hcp36';
  if (userHcp > 18) return 'hcp18';
  if (userHcp > 9) return 'hcp9';
  return 'scratch';
}
const CHALLENGE_MINUTES = [15, 30, 45, 60];
// Trainingstage innerhalb einer Woche (0 = erster Tag der Woche)
const CHALLENGE_WEEK_PATTERN = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5] };
const CHALLENGE_PHASES = [
  { key: 'base', label: 'Fundament', hint: 'Wenige Drills, oft wiederholt – so festigst du die Bewegung.' },
  { key: 'vary', label: 'Variation', hint: 'Neue Drills aus deinem Fokus kommen dazu.' },
  { key: 'press', label: 'Druck & Test', hint: 'Trainieren unter Wettkampfbedingungen.' }
];
// Drills, die in der Druck-Phase bevorzugt werden
const CHALLENGE_NO_REPEAT = ['drill-driver-speedsets', 'drill-indoor-speed'];
const CHALLENGE_PRESSURE_DRILLS = ['drill-putt-pressure', 'drill-chip-updown', 'drill-warmup-par4', 'drill-warmup-1ball', 'drill-warmup-random', 'drill-indoor-putt-gate', 'drill-indoor-chip-basket'];

function drillGear(id) {
  return DRILL_GEAR[id] || [];
}

// Welches Warm-up passt? 'both' = Range & Kurzspiel: Range, außer es geht nur um Kurzspiel/Putten.
function golfWarmupKey(placeKey, focusKeys) {
  if (placeKey === 'home') return (focusKeys || []).length && focusKeys.every(k => k === 'putting') ? 'homePutt' : 'home';
  if (placeKey === 'green' || placeKey === 'range') return placeKey;
  const shortOnly = (focusKeys || []).length && focusKeys.every(k => ['putting', 'shortgame'].includes(k));
  return shortOnly ? 'green' : 'range';
}

function golfWarmup(placeKey, focusKeys) {
  const key = golfWarmupKey(placeKey, focusKeys);
  const w = GOLF_WARMUPS[key];
  const withPutt = key === 'home' && (focusKeys || []).includes('putting');
  if (key === 'green' && (focusKeys || []).length && focusKeys.every(k => k === 'putting')) {
    return { key, title: 'Grün-Warm-up: Tempo & Startlinie', meta: 'ca. 15 Putts', steps: w.steps.slice(1).concat('3 Putts bergauf und 3 bergab aus 5 m – merke dir, wie unterschiedlich das Grün läuft.'), gear: ['putter', 'balls'] };
  }
  return {
    key,
    title: w.title,
    meta: w.meta,
    steps: withPutt ? [...w.steps, w.puttStep] : [...w.steps],
    gear: withPutt ? [...w.gear, 'putter', 'balls'] : [...w.gear]
  };
}

function openGolfWarmupVideo(key, ev) {
  if (ev) ev.stopPropagation();
  const w = GOLF_WARMUPS[key];
  if (w) openVideoModal(w.videoId, w.videoTitle, 'Aufwärmen', w.videoChannel);
}

/* Abhak-Liste „Das brauchst du heute“ (pro Gerät gemerkt) */
let challengeGearChecked = {};
try {
  const raw = JSON.parse(localStorage.getItem('gpg_chal_gear') || '{}');
  if (isPlainObject(raw)) challengeGearChecked = raw;
} catch (e) { challengeGearChecked = {}; }

function gearListKey(day) {
  return `${customChallenge ? customChallenge.id : 'classic-' + challengeLevel}|${day}`;
}

function toggleChallengeGear(day, gearKey) {
  const k = gearListKey(day);
  const list = Array.isArray(challengeGearChecked[k]) ? challengeGearChecked[k] : [];
  challengeGearChecked[k] = list.includes(gearKey) ? list.filter(x => x !== gearKey) : [...list, gearKey];
  try { localStorage.setItem('gpg_chal_gear', JSON.stringify(challengeGearChecked)); } catch (e) { /* nur Komfort */ }
  renderChallenge40View();
}

// Fasst Material zusammen: doppelte raus, „Wedge“ entfällt, wenn ein konkreter Wedge dabei ist usw.
function mergeGear(keys) {
  const set = new Set(keys.filter(k => GOLF_GEAR[k]));
  if (set.has('rangeballs')) set.add('range');
  if (set.has('wedges')) ['wedge', 'pw', 'sw'].forEach(k => set.delete(k));
  if (set.has('wedge') && (set.has('pw') || set.has('sw'))) set.delete('wedge');
  if (set.has('fullbag')) ['anyclub'].forEach(k => set.delete(k));
  if (set.has('anyclub') && [...set].some(k => GOLF_GEAR[k].group === 'club' && k !== 'anyclub')) set.delete('anyclub');
  if (set.has('longiron') && set.has('iron5')) set.delete('iron5');
  const order = Object.keys(GOLF_GEAR);
  return [...set].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

function renderGearChecklist(day, keys) {
  const gear = mergeGear(keys);
  if (!gear.length) return '';
  const checked = new Set(challengeGearChecked[gearListKey(day)] || []);
  const doneCount = gear.filter(k => checked.has(k)).length;
  const groups = GOLF_GEAR_GROUPS.map(g => {
    const items = gear.filter(k => GOLF_GEAR[k].group === g.key);
    if (!items.length) return '';
    return `<div class="md-gear-group">
      <div class="md-gear-group-label"><span class="material-symbols-rounded" aria-hidden="true">${g.icon}</span>${g.label}</div>
      <div class="md-gear-items">${items.map(k => `
        <button type="button" class="md-gear-item ${checked.has(k) ? 'checked' : ''}" onclick="toggleChallengeGear(${day}, '${k}')" aria-pressed="${checked.has(k)}">
          <span class="material-symbols-rounded ${checked.has(k) ? 'filled' : ''}" aria-hidden="true">${checked.has(k) ? 'check_box' : 'check_box_outline_blank'}</span>
          <span>${GOLF_GEAR[k].label}</span>
        </button>`).join('')}</div>
    </div>`;
  }).join('');
  return `<details class="md-gear-card" ${doneCount === gear.length ? '' : 'open'}>
    <summary>
      <span class="material-symbols-rounded" aria-hidden="true">backpack</span>
      <strong>Das brauchst du heute</strong>
      <span class="md-gear-count font-mono">${doneCount}/${gear.length} gepackt</span>
    </summary>
    <p class="md-chal-block-text">Leg alles vorab bereit – dann kannst du ohne Unterbrechung trainieren. Tippe an, was du eingepackt hast.</p>
    ${groups}
  </details>`;
}

// Aktive eigene Challenge oder null (= klassische Challenge)
let customChallenge = null;
// Absolvierte Einheiten aus früheren Challenges (bleiben als XP erhalten)
let challengeArchivedSessions = 0;
// Beendete Challenges mit Fortschritt: { name, done, total, ended }
let challengeHistory = [];

function sanitizeChallengeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isPlainObject).map(h => ({
    name: typeof h.name === 'string' ? h.name.slice(0, 80) : 'Challenge',
    done: Number.isFinite(Number(h.done)) ? Math.max(0, Math.round(Number(h.done))) : 0,
    total: Number.isFinite(Number(h.total)) ? Math.max(1, Math.round(Number(h.total))) : 1,
    ended: isValidIsoDate(h.ended) ? h.ended : ''
  })).slice(0, 30);
}
let challengeSetupUi = null;
let customChallengeCache = { key: '', sessions: [] };

function challengePlaceOf(key) {
  return CHECKIN_PLACES.find(p => p.key === key) || CHECKIN_PLACES[0];
}

function normalizeChallengeConfig(raw) {
  const c = isPlainObject(raw) ? raw : {};
  const prog = challengeProgramOf(c.program);
  const focus = prog ? [...prog.focus] : cleanIdList(c.focus).filter(k => CHALLENGE_FOCUS.some(f => f.key === k)).slice(0, CHALLENGE_MAX_FOCUS);
  const perWeek = prog ? 3 : [2, 3, 4].includes(c.perWeek) ? c.perWeek : 3;
  const slots = Array.from({ length: perWeek }, (_, i) => {
    const v = Array.isArray(c.slots) ? c.slots[i] : null;
    return CHECKIN_PLACES.some(p => p.key === v) ? v : 'both';
  });
  return {
    focus: focus.length ? focus : ['longgame', 'putting'],
    perWeek,
    slots,
    minutes: CHALLENGE_MINUTES.includes(c.minutes) ? c.minutes : 30,
    level: prog ? prog.level : CHALLENGE_LEVELS.includes(c.level) ? c.level : 'beginner',
    seed: typeof c.seed === 'string' && c.seed ? c.seed : 'gpg',
    program: prog ? prog.key : null
  };
}

// Dauer (v4.44.0): vordefinierte Challenges 14 Tage mit 3 Einheiten pro Woche, eigene Challenge 30 Tage
const CHALLENGE_PROGRAM_DAYS = 14;
const CHALLENGE_CUSTOM_DAYS = 30;

function challengeScheduleDays(perWeek, lengthDays = CHALLENGE_CUSTOM_DAYS) {
  const days = [];
  for (let w = 0; w * 7 < lengthDays; w++) {
    (CHALLENGE_WEEK_PATTERN[perWeek] || CHALLENGE_WEEK_PATTERN[3]).forEach(o => {
      const d = 1 + w * 7 + o;
      if (d <= lengthDays) days.push(d);
    });
  }
  return days;
}

// Dauer der aktiven bzw. einer konfigurierten Challenge in Tagen
function challengeLengthDays(cfg) {
  const c = cfg === undefined ? (customChallenge ? customChallenge.config : null) : cfg;
  return c && !c.program ? CHALLENGE_CUSTOM_DAYS : CHALLENGE_PROGRAM_DAYS;
}

// Drills eines Fokus, die an einem Ort möglich sind
function challengePool(focusKey, placeKey) {
  const f = CHALLENGE_FOCUS.find(x => x.key === focusKey);
  if (!f) return [];
  if (f.drills) {
    const ids = f.drills[placeKey === 'home' ? 'home' : 'out'] || [];
    const places = challengePlaceOf(placeKey).places;
    return ids.map(id => TRAINING_DRILLS.find(d => d.id === id)).filter(d => d && drillPlaces(d).some(p => places.includes(p)));
  }
  if (placeKey === 'home') {
    return TRAINING_DRILLS.filter(d => d.discipline === 'indoor' && (INDOOR_FOCUS[d.id] || []).some(k => f.checkin.includes(k)));
  }
  const disciplines = new Set();
  f.checkin.forEach(ck => (CHECKIN_FOCUS.find(x => x.key === ck)?.disciplines || []).forEach(dd => disciplines.add(dd)));
  const places = challengePlaceOf(placeKey).places;
  return TRAINING_DRILLS.filter(d => disciplines.has(d.discipline) && d.discipline !== 'indoor' && drillPlaces(d).some(p => places.includes(p)));
}

function seededShuffle(list, rand) {
  return list.map(x => ({ x, s: rand() })).sort((a, b) => a.s - b.s).map(o => o.x);
}

// Erzeugt die Einheiten. Gleiche Konfiguration = gleicher Plan (fester Zufalls-Startwert).
function buildCustomChallengeSessions(rawConfig) {
  const cfg = normalizeChallengeConfig(rawConfig);
  const rand = checkinSeedRandom(`chal|${cfg.seed}|${cfg.focus.join(',')}|${cfg.slots.join(',')}|${cfg.minutes}|${cfg.level}`);
  const days = challengeScheduleDays(cfg.perWeek, challengeLengthDays(cfg));
  const total = days.length;
  const coreSize = cfg.level === 'advanced' ? 3 : 2;
  const progCfg = challengeProgramOf(cfg.program);

  // Pro Ort und Fokus: gemischte Drill-Liste, Druck-Drills nach hinten sortiert für Phase 1
  const pools = {};
  [...new Set(cfg.slots)].forEach(pk => {
    pools[pk] = {};
    cfg.focus.forEach(fk => {
      const pool = challengePool(fk, pk);
      // Kern-Drills (echte Golfübungen mit Schläger und Ball) stehen vorne, der Rest gemischt dahinter
      const coreSrc = Object.assign({}, CHALLENGE_CORE[fk] || {}, (progCfg && progCfg.core && progCfg.core[fk]) || {});
      const coreIds = coreSrc[pk === 'home' ? 'home' : 'out'] || [];
      const core = coreIds.map(id => pool.find(d => d.id === id)).filter(Boolean);
      const shuffled = seededShuffle(pool.filter(d => !core.includes(d)), rand);
      pools[pk][fk] = [
        ...core,
        ...shuffled.filter(d => !CHALLENGE_PRESSURE_DRILLS.includes(d.id)),
        ...shuffled.filter(d => CHALLENGE_PRESSURE_DRILLS.includes(d.id))
      ];
    });
  });

  return days.map((day, i) => {
    // Die letzte Einheit findet am Ort der ersten statt, damit Eingangs- und Abschlusstest vergleichbar sind.
    const placeKey = i === total - 1 ? cfg.slots[0] : cfg.slots[i % cfg.perWeek];
    const place = challengePlaceOf(placeKey);
    const phaseIdx = i < total / 3 ? 0 : i < (2 * total) / 3 ? 1 : 2;
    const phase = CHALLENGE_PHASES[phaseIdx];
    const isFirst = i === 0;
    const isLast = i === total - 1;
    const blocks = [];
    const notes = [];
    let remaining = cfg.minutes;

    const warmMin = cfg.minutes <= 15 ? 3 : 5;
    const warm = golfWarmup(placeKey, cfg.focus);
    blocks.push(Object.assign({ type: 'warmup', min: warmMin }, warm));
    remaining -= warmMin;

    if (isFirst || isLast) {
      cfg.focus.forEach(fk => {
        const variant = placeKey === 'home' ? 'home' : 'out';
        const t = progCfg?.tests?.[fk]?.[variant] || CHALLENGE_TESTS[fk]?.[variant];
        if (!t) return;
        const min = 5;
        blocks.push({ type: 'test', min, focus: fk, testKey: `${fk}-${variant}`, title: (isFirst ? 'Eingangstest · ' : 'Abschlusstest · ') + t.title, text: t.how, max: t.max, unit: t.unit || '', gear: t.gear || [] });
        remaining -= min;
      });
    }

    // Aktive Drills je Fokus für diese Phase
    const active = {};
    cfg.focus.forEach(fk => {
      const pool = pools[placeKey][fk] || [];
      let set;
      if (phaseIdx === 0) set = pool.slice(0, coreSize);
      else if (phaseIdx === 1) set = pool.slice(0, coreSize + 2);
      else {
        const pressure = pool.filter(d => CHALLENGE_PRESSURE_DRILLS.includes(d.id));
        set = [...pressure, ...pool.slice(0, coreSize + 2).filter(d => !pressure.includes(d))];
      }
      active[fk] = set;
      if (!pool.length) notes.push(`${CHALLENGE_FOCUS.find(f => f.key === fk).label} lässt sich am Ort „${place.label}“ nicht trainieren – die Einheit konzentriert sich auf deine anderen Bereiche.`);
    });
    let focusOrder = cfg.focus.filter(fk => active[fk].length);
    if (!focusOrder.length) {
      // Fallback: allgemeine Drills für diesen Ort
      const fallback = placeKey === 'home'
        ? TRAINING_DRILLS.filter(d => d.discipline === 'indoor')
        : TRAINING_DRILLS.filter(d => d.discipline !== 'indoor' && d.discipline !== 'warmup' && drillPlaces(d).some(p => place.places.includes(p)));
      active.fallback = fallback.slice(0, 4);
      focusOrder = ['fallback'];
    }

    const used = new Set();
    let turn = i; // pro Einheit anders beginnen, damit sich die Drills abwechseln
    let misses = 0;
    while (remaining >= 5 && misses < focusOrder.length) {
      const fk = focusOrder[turn % focusOrder.length];
      const set = active[fk];
      const candidates = set.map((_, j) => set[(i + j) % set.length]).filter(d => !used.has(d.id) && drillMinutes(d) <= remaining + 2);
      turn++;
      if (!candidates.length) { misses++; continue; }
      const d = candidates[0];
      used.add(d.id);
      blocks.push({ type: 'drill', id: d.id, min: drillMinutes(d), focus: fk });
      remaining -= drillMinutes(d);
      misses = 0;
    }

    // Restzeit füllen: in Phase Fundament lieber wiederholen; sonst (oder wenn noch gar kein Drill passt)
    // zuerst weitere passende Drills aus deinem Fokus …
    if (phaseIdx > 0 || !blocks.some(b => b.type === 'drill')) cfg.focus.forEach(fk => {
      (pools[placeKey][fk] || []).forEach(d => {
        if (remaining >= 5 && !used.has(d.id) && drillMinutes(d) <= remaining + 2) {
          used.add(d.id);
          blocks.push({ type: 'drill', id: d.id, min: drillMinutes(d), focus: fk });
          remaining -= drillMinutes(d);
        }
      });
    });

    // … dann die Drills des Tages ein zweites Mal – mit dem Ziel, das Ergebnis zu verbessern
    // Maximal-Tempo-Drills nie doppelt in einer Einheit (Belastung)
    const firstRound = blocks.filter(b => b.type === 'drill' && !CHALLENGE_NO_REPEAT.includes(b.id));
    for (let r = 0; r < firstRound.length && remaining >= 5; r++) {
      const b = firstRound[r];
      const min = Math.min(b.min, remaining);
      blocks.push({ type: 'drill', id: b.id, min, focus: b.focus, repeat: true });
      remaining -= min;
    }

    const labels = cfg.focus.map(fk => CHALLENGE_FOCUS.find(f => f.key === fk).label);
    const focusLabel = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}` : labels[0];
    const firstDrill = blocks.find(b => b.type === 'drill');
    const drillMeta = firstDrill ? TRAINING_DRILLS.find(d => d.id === firstDrill.id) : null;
    const prog = challengeProgramOf(cfg.program);
    return {
      custom: true,
      program: cfg.program,
      pillars: prog && prog.pillars
        ? SCRATCH_PILLARS.slice(Math.floor((i * SCRATCH_PILLARS.length) / total), Math.floor(((i + 1) * SCRATCH_PILLARS.length) / total)).map(x => x.id)
        : [],
      day,
      sessionNum: i + 1,
      place: placeKey,
      phase: phase.key,
      phaseLabel: phase.label,
      phaseHint: phase.hint,
      isFirst,
      isLast,
      focus: `${isFirst ? 'Eingangstest' : isLast ? 'Abschlusstest' : phase.label} · ${focusLabel}`,
      duration: `${cfg.minutes} Min.`,
      videoId: drillMeta ? drillMeta.videoId : '',
      gear: blocks.flatMap(b => b.type === 'drill' ? drillGear(b.id) : (b.gear || [])).map(k => placeKey === 'green' && k === 'rangeballs' ? 'balls' : k),
      blocks,
      notes
    };
  });
}

// Klassische Challenge (v4.44.0): 6 Kerneinheiten aus dem früheren 40-Tage-Plan, verteilt auf 14 Tage.
// Alter Tag -> neuer Tag (Fundament, Putten, Eisen, Kurzspiel, Driver, Abschluss)
const CLASSIC_DAY_MAP = { 1: 1, 4: 3, 7: 5, 10: 8, 13: 10, 40: 12 };
const CLASSIC_SESSIONS = CHALLENGE_40_SESSIONS
  .filter(s => CLASSIC_DAY_MAP[s.day])
  .map((s, i) => {
    const day = CLASSIC_DAY_MAP[s.day];
    const levels = {};
    Object.keys(s.levels).forEach(k => {
      levels[k] = Object.assign({}, s.levels[k], { title: s.levels[k].title.replace(/^Tag \d+:/, `Tag ${day}:`) });
    });
    return Object.assign({}, s, {
      origDay: s.day,
      day,
      sessionNum: i + 1,
      focus: s.focus.replace('40-Tage-Abschluss-Challenge', 'Abschluss-Challenge'),
      levels
    });
  });

// Einheiten der aktiven Challenge (eigene oder klassische)
function getChallengeSessions() {
  if (!customChallenge) return CLASSIC_SESSIONS;
  const key = JSON.stringify(customChallenge.config);
  if (customChallengeCache.key !== key) {
    customChallengeCache = { key, sessions: buildCustomChallengeSessions(customChallenge.config) };
  }
  return customChallengeCache.sessions;
}

function challengeTotal() {
  return getChallengeSessions().length;
}

function challengeActivityRef(dayNum) {
  return customChallenge ? `chal-${customChallenge.id}-${dayNum}` : `chal-${dayNum}`;
}

function sanitizeCustomChallenge(raw) {
  if (!isPlainObject(raw) || !isPlainObject(raw.config)) return null;
  const tests = {};
  if (isPlainObject(raw.tests)) {
    Object.keys(raw.tests).forEach(k => {
      const n = Number(raw.tests[k]);
      if (/^\d+:[a-z]+-(home|out)$/.test(k) && Number.isFinite(n) && n >= 0 && n <= 400) tests[k] = Math.round(n);
    });
  }
  const doneOn = {};
  if (isPlainObject(raw.doneOn)) {
    Object.keys(raw.doneOn).forEach(k => { if (/^\d+$/.test(k) && isValidIsoDate(raw.doneOn[k])) doneOn[k] = raw.doneOn[k]; });
  }
  return {
    id: typeof raw.id === 'string' && /^[a-z0-9]+$/.test(raw.id) ? raw.id : 'c1',
    config: normalizeChallengeConfig(raw.config),
    tests,
    doneOn
  };
}

/* --- Einrichtung der eigenen Challenge --- */
// programKey: Vorlage aus der Bibliothek, 'custom' = freie eigene Challenge, leer = aktive Challenge anpassen
function openChallengeSetup(programKey) {
  const customDefault = { focus: ['longgame', 'putting'], perWeek: 3, slots: ['home', 'home', 'both'], minutes: 30, level: challengeLevel };
  const prog = challengeProgramOf(programKey);
  let base;
  if (prog) {
    base = customChallenge && customChallenge.config.program === prog.key
      ? customChallenge.config
      : { program: prog.key, perWeek: prog.perWeek, slots: prog.slots, minutes: prog.minutes };
  } else if (programKey === 'custom') {
    base = customChallenge && !customChallenge.config.program ? customChallenge.config : customDefault;
  } else {
    base = customChallenge ? customChallenge.config : customDefault;
  }
  challengeSetupUi = Object.assign({}, normalizeChallengeConfig(base), { start: localDateKey() });
  challengeSetupFromLibrary = !!programKey;
  challengeLibraryOpen = false;
  renderChallenge40View();
  document.getElementById('challengeSetupCard')?.scrollIntoView({ block: 'start' });
}

/* --- Challenge-Bibliothek --- */
let challengeLibraryOpen = false;
let challengeSetupFromLibrary = false;

function openChallengeLibrary() {
  challengeSetupUi = null;
  challengeLibraryOpen = true;
  renderChallenge40View();
  document.getElementById('challengeLibraryCard')?.scrollIntoView({ block: 'start' });
}

function closeChallengeLibrary() {
  challengeLibraryOpen = false;
  renderChallenge40View();
}

/* --- Status: aktiv, pausiert oder keine Challenge (v4.41.0) --- */
let challengeStatus = 'none';
let challengePausedOn = '';

function isChallengePaused() {
  return challengeStatus === 'paused';
}

function pauseChallenge() {
  if (challengeStatus !== 'active') return;
  challengeStatus = 'paused';
  challengePausedOn = localDateKey();
  savePersistedState();
  renderChallenge40View();
  showToast('Challenge pausiert. Beim Fortsetzen verschieben sich die offenen Einheiten um die Pausentage.', 3800);
}

// silent: ohne Hinweis (z. B. wenn während der Pause eine Einheit abgehakt wird)
function resumeChallenge(silent) {
  if (challengeStatus !== 'paused') return;
  const today = localDateKey();
  const days = isValidIsoDate(challengePausedOn) ? Math.max(0, daysBetweenKeys(challengePausedOn, today)) : 0;
  if (days > 0) challengeStartDate = getChallengeIsoForDay(challengeStartDate, days + 1);
  challengeStatus = 'active';
  challengePausedOn = '';
  savePersistedState();
  renderChallenge40View();
  if (!silent) showToast(days > 0 ? `Weiter geht's! Deine offenen Einheiten sind um ${days} ${days === 1 ? 'Tag' : 'Tage'} verschoben.` : "Weiter geht's!", 3500);
}

function toggleChallengePause() {
  if (isChallengePaused()) resumeChallenge(); else pauseChallenge();
}

function stopChallenge() {
  if (challengeStatus === 'none') return;
  const done = completedChallengeDays.size;
  const msg = `${challengeDisplayName()} beenden?\n\n` + (done
    ? `Deine ${done} absolvierten ${done === 1 ? 'Einheit bleibt' : 'Einheiten bleiben'} als XP und im Verlauf erhalten. `
    : '') + 'Danach kannst du eine neue Challenge wählen.';
  if (!window.confirm(msg)) return;
  archiveCurrentChallenge();
  customChallenge = null;
  challengeStatus = 'none';
  challengePausedOn = '';
  challengeSetupUi = null;
  challengeLibraryOpen = true;
  challengeStartDate = localDateKey();
  selectedChallengeDay = 1;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
  showToast('Challenge beendet. Wähle eine neue, wann immer du willst.', 3200);
}

function activeProgramKey() {
  if (challengeStatus === 'none') return null;
  if (!customChallenge) return 'classic';
  return customChallenge.config.program || 'custom';
}

function challengeDisplayName() {
  const k = activeProgramKey();
  if (k === 'classic') return 'Klassische Challenge';
  if (k === 'custom') return 'Eigene 30-Tage-Challenge';
  return challengeProgramOf(k).title;
}

function setUserHcp(value) {
  const raw = String(value || '').trim().replace(',', '.');
  if (raw === '') { userHcp = null; }
  else {
    // „+2,3“ = Plus-Handicap
    const n = raw.startsWith('+') ? -Number(raw.slice(1)) : Number(raw);
    const h = sanitizeHcp(n);
    if (h === null) { showToast('Bitte ein Handicap zwischen +10 und 54 eingeben.', 2800); renderChallenge40View(); return false; }
    userHcp = h;
  }
  challengePromoOffset = 0;
  savePersistedState();
  refreshHcpViews();
  return true;
}

function setUserHcpNone() {
  userHcp = userHcp === 'none' ? null : 'none';
  challengePromoOffset = 0;
  savePersistedState();
  refreshHcpViews();
}

/* Handicap direkt bei „Dein Spiel“ und auf der Runden-Seite eintragen (v4.53.0) */
let hcpEditorOpen = false;

function refreshHcpViews() {
  if (currentMainTab === 'challenge') renderChallenge40View();
  renderTodayShortcuts();
  if (currentMainTab === 'rounds') renderRoundsView();
}

function hcpRowHtml() {
  const val = typeof userHcp === 'number' ? formatHcp(userHcp) : userHcp === 'none' ? 'noch keins' : null;
  return `<button type="button" class="md-hcp-row" onclick="openHcpEditor(event)">
    <span class="material-symbols-rounded" aria-hidden="true">tune</span>
    <span>Handicap-Index: <strong>${val ?? 'nicht angegeben'}</strong></span>
    <span class="md-hcp-row-action">${val ? 'Ändern' : 'Eintragen'}</span>
  </button>`;
}

function hcpEditorHtml() {
  const val = typeof userHcp === 'number' ? formatHcp(userHcp) : '';
  return `<div class="md-hcp-edit" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()">
    <label class="sc-field">Dein Handicap-Index
      <input id="hcpQuickInput" class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 28,4 · Plus-HCP: +1,2" value="${val}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveHcpEditor();} else if(event.key==='Escape'){closeHcpEditor();}" />
    </label>
    <div class="md-hcp-edit-btns">
      <button type="button" class="md-filled-btn" onclick="saveHcpEditor()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Speichern</span></button>
      <button type="button" class="md-filter-chip ${userHcp === 'none' ? 'selected' : ''}" onclick="hcpEditorOpen = false; setUserHcpNone()">Noch kein Handicap</button>
      <button type="button" class="md-text-btn" onclick="closeHcpEditor()">Abbrechen</button>
    </div>
    <p class="sc-hint">Gilt für Challenge-Vorschläge und wird beim Start einer Runde für Spielvorgabe und Stableford vorgeschlagen. Leer lassen = nicht angeben.</p>
  </div>`;
}

function openHcpEditor(ev) {
  if (ev) ev.stopPropagation();
  hcpEditorOpen = true;
  refreshHcpViews();
  const inputs = [...document.querySelectorAll('#hcpQuickInput')].filter(el => el.offsetParent !== null);
  if (inputs[0]) { inputs[0].focus(); inputs[0].select(); }
}

function closeHcpEditor() {
  hcpEditorOpen = false;
  refreshHcpViews();
}

function saveHcpEditor() {
  const inputs = [...document.querySelectorAll('#hcpQuickInput')].filter(el => el.offsetParent !== null);
  const value = inputs[0] ? inputs[0].value : '';
  hcpEditorOpen = false;
  if (!setUserHcp(value)) { hcpEditorOpen = true; refreshHcpViews(); return; }
  showToast(typeof userHcp === 'number' ? `Handicap ${formatHcp(userHcp)} gespeichert.` : 'Handicap entfernt.', 2400);
}

function startProgramFromScratchPage() {
  switchMainTab('challenge');
  openChallengeSetup('scratch');
}

function renderChallengeProgramCard(prog, activeKey, recKey) {
  const isActive = activeKey === prog.key;
  const isRec = recKey === prog.key;
  const activeLabel = isChallengePaused() ? 'Pausiert' : 'Aktiv';
  const focusLabels = prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ');
  return `<article class="md-lib-card ${isActive ? 'active' : ''} ${isRec ? 'recommended' : ''}">
    ${challengeArtBox(prog.key)}
    <div class="md-lib-card-head">
      <span class="md-lib-icon" aria-hidden="true">${prog.icon}</span>
      <div style="flex: 1; min-width: 0;">
        <div class="md-lib-range">${prog.range}</div>
        <h3 class="md-lib-title">${prog.title}</h3>
      </div>
      ${isActive ? `<span class="md-assist-badge">${activeLabel}</span>` : isRec ? '<span class="md-assist-badge md-lib-rec">Passt zu dir</span>' : ''}
    </div>
    <p class="md-lib-pitch">${prog.pitch}</p>
    <ul class="md-lib-goals">${prog.goals.map(g => `<li>${g}</li>`).join('')}</ul>
    <div class="md-lib-focus">${focusLabels}</div>
    <div class="md-lib-range">${CHALLENGE_PROGRAM_DAYS} Tage · ${challengeScheduleDays(3, CHALLENGE_PROGRAM_DAYS).length} Einheiten · 3× pro Woche</div>
    <div class="md-lib-actions">
      ${prog.pillars ? `<button type="button" class="md-text-btn" onclick="openMenuPage('scratch')">8 Säulen ansehen</button>` : ''}
      <button type="button" class="${isActive ? 'md-outlined-btn' : 'md-filled-btn'}" onclick="openChallengeSetup('${prog.key}')">${isActive ? 'Anpassen' : 'Auswählen'}</button>
    </div>
  </article>`;
}

function renderChallengeLibrary() {
  const activeKey = activeProgramKey();
  const recKey = recommendedProgramKey();
  const hcpVal = typeof userHcp === 'number' ? formatHcp(userHcp) : '';
  const hcpProgs = CHALLENGE_PROGRAMS.filter(p => p.kind === 'hcp');
  const themeProgs = CHALLENGE_PROGRAMS.filter(p => p.kind === 'theme');
  const hasProgress = completedChallengeDays.size > 0;
  return `
    <article id="challengeLibraryCard" class="md-card-elevated md-card-pad md-lib">
      <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.6rem;">
        <div>
          <span class="md-assist-badge">Challenge-Bibliothek</span>
          <h2 class="font-display" style="font-size: 1.2rem; font-weight: 800; margin-top: 0.35rem;">Wähle deine Challenge</h2>
          <p class="md-chal-block-text" style="margin-top: 0.2rem;">${activeKey
            ? `Es läuft immer nur eine Challenge. ${isChallengePaused() ? 'Pausiert' : 'Aktiv'}: <strong>${challengeDisplayName()}</strong>.`
            : 'Gerade läuft keine Challenge. Wähle eine aus – es läuft immer nur eine.'}</p>
        </div>
        ${activeKey ? `<button type="button" class="md-icon-btn" onclick="closeChallengeLibrary()" aria-label="Bibliothek schließen" title="Schließen"><span class="material-symbols-rounded">close</span></button>` : ''}
      </div>

      <div class="md-lib-hcp">
        <div class="md-chal-q-title">Dein Handicap <span>(freiwillig)</span></div>
        <p class="md-chal-block-text">Damit schlägt dir die App den passenden Weg vor. Die Angabe bleibt nur auf diesem Gerät.</p>
        <div class="md-lib-hcp-row">
          <input id="challengeHcpInput" type="text" inputmode="decimal" class="md-date-input md-lib-hcp-input" placeholder="z. B. 28,4" value="${hcpVal}" onchange="setUserHcp(this.value)" aria-label="Handicap-Index" ${userHcp === 'none' ? 'disabled' : ''} />
          <button type="button" class="md-filter-chip ${userHcp === 'none' ? 'selected' : ''}" onclick="setUserHcpNone()">Noch kein Handicap</button>
          ${userHcp !== null ? `<button type="button" class="md-text-btn md-text-btn-quiet" onclick="setUserHcp('')">Nicht angeben</button>` : ''}
        </div>
      </div>

      <div class="md-home-section">Handicap-Wege</div>
      <div class="md-lib-grid">${hcpProgs.map(p => renderChallengeProgramCard(p, activeKey, recKey)).join('')}</div>

      <div class="md-home-section">Themen-Challenges</div>
      <div class="md-lib-grid">
        ${themeProgs.map(p => renderChallengeProgramCard(p, activeKey, recKey)).join('')}
        <article class="md-lib-card ${activeKey === 'custom' ? 'active' : ''}">
          ${challengeArtBox('custom')}
          <div class="md-lib-card-head">
            <span class="md-lib-icon" aria-hidden="true">🛠️</span>
            <div style="flex: 1; min-width: 0;"><div class="md-lib-range">${CHALLENGE_CUSTOM_DAYS} Tage · frei kombinierbar</div><h3 class="md-lib-title">Eigene Challenge</h3></div>
            ${activeKey === 'custom' ? `<span class="md-assist-badge">${isChallengePaused() ? 'Pausiert' : 'Aktiv'}</span>` : ''}
          </div>
          <p class="md-lib-pitch">Bis zu 3 Bereiche, deine Orte, deine Häufigkeit und Dauer.</p>
          <div class="md-lib-actions"><button type="button" class="${activeKey === 'custom' ? 'md-outlined-btn' : 'md-filled-btn'}" onclick="openChallengeSetup('custom')">${activeKey === 'custom' ? 'Anpassen' : 'Zusammenstellen'}</button></div>
        </article>
        <article class="md-lib-card ${activeKey === 'classic' ? 'active' : ''}">
          ${challengeArtBox('classic')}
          <div class="md-lib-card-head">
            <span class="md-lib-icon" aria-hidden="true">📅</span>
            <div style="flex: 1; min-width: 0;"><div class="md-lib-range">${CHALLENGE_PROGRAM_DAYS} Tage · ${CLASSIC_SESSIONS.length} Einheiten · 3× pro Woche</div><h3 class="md-lib-title">Klassische Allround-Challenge</h3></div>
            ${activeKey === 'classic' ? `<span class="md-assist-badge">${isChallengePaused() ? 'Pausiert' : 'Aktiv'}</span>` : ''}
          </div>
          <p class="md-lib-pitch">Fester Plan für Range und Übungsgrün in drei Stufen.</p>
          ${activeKey === 'classic' ? '' : `<div class="md-lib-actions"><button type="button" class="md-filled-btn" onclick="switchToClassicChallenge()">Auswählen</button></div>`}
        </article>
      </div>
      ${challengeHistory.length ? `<div class="md-lib-hcp">
        <div class="md-chal-q-title">Frühere Challenges</div>
        ${challengeHistory.slice(0, 5).map(h => `<div class="md-chal-block-text">${h.name} · ${h.done}/${h.total} Einheiten${h.ended ? ` · beendet am ${h.ended.split('-').reverse().join('.')}` : ''}</div>`).join('')}
      </div>` : ''}
      ${hasProgress ? `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>Beim Wechsel bleiben deine ${completedChallengeDays.size} absolvierten Einheiten als XP erhalten. Der Kalender beginnt neu.</p>` : ''}
    </article>`;
}

function closeChallengeSetup() {
  challengeSetupUi = null;
  renderChallenge40View();
}

function toggleSetupFocus(key) {
  const f = challengeSetupUi.focus;
  if (f.includes(key)) { if (f.length > 1) challengeSetupUi.focus = f.filter(k => k !== key); }
  else if (f.length < CHALLENGE_MAX_FOCUS) challengeSetupUi.focus = [...f, key];
  else showToast(`Höchstens ${CHALLENGE_MAX_FOCUS} Bereiche – nimm zuerst einen heraus.`, 2600);
  renderChallenge40View();
}

function setSetupPerWeek(n) {
  const slots = challengeSetupUi.slots;
  challengeSetupUi.perWeek = n;
  challengeSetupUi.slots = Array.from({ length: n }, (_, i) => slots[i] || slots[slots.length - 1] || 'both');
  renderChallenge40View();
}

function setSetupSlot(idx, placeKey) {
  challengeSetupUi.slots[idx] = placeKey;
  renderChallenge40View();
}

function setSetupValue(field, value) {
  challengeSetupUi[field] = value;
  renderChallenge40View();
}

// Löscht die Packliste der aktiven Challenge (alle Tage)
function clearChallengeGear() {
  const prefix = customChallenge ? `${customChallenge.id}|` : 'classic-';
  Object.keys(challengeGearChecked).forEach(k => { if (k.startsWith(prefix)) delete challengeGearChecked[k]; });
  try { localStorage.setItem('gpg_chal_gear', JSON.stringify(challengeGearChecked)); } catch (e) { /* nur Komfort */ }
}

// Beendet die aktive Challenge: Einheiten bleiben als XP und im Verlauf erhalten,
// alles andere (Kalender, Tests, Packliste) startet bei der nächsten Challenge neu.
function archiveCurrentChallenge() {
  const done = challengeStatus === 'none' ? 0 : completedChallengeDays.size;
  if (done > 0) {
    challengeHistory.unshift({ name: challengeDisplayName(), done, total: challengeTotal(), ended: localDateKey() });
    challengeHistory = challengeHistory.slice(0, 30);
    challengeArchivedSessions += done;
    // Verlaufseinträge eindeutig umbenennen, damit eine spätere Runde derselben Challenge sie nicht überschreibt
    const tag = `arch${Date.now().toString(36)}`;
    completedChallengeDays.forEach(d => {
      const ref = challengeActivityRef(d);
      activityLog.forEach(a => { if (a.refId === ref) a.refId = `chal-${tag}-${d}`; });
    });
  }
  clearChallengeGear();
  completedChallengeDays = new Set();
}

function startCustomChallenge() {
  const cfg = normalizeChallengeConfig(Object.assign({}, challengeSetupUi, { seed: Date.now().toString(36) }));
  archiveCurrentChallenge();
  customChallenge = { id: Date.now().toString(36), config: cfg, tests: {}, doneOn: {} };
  if (isValidIsoDate(challengeSetupUi.start)) challengeStartDate = challengeSetupUi.start;
  challengeStatus = 'active';
  challengePausedOn = '';
  challengeLevel = cfg.level;
  challengeSetupUi = null;
  selectedChallengeDay = getChallengeSessions()[0].day;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
  showToast(`${challengeDisplayName()} ist bereit: ${challengeTotal()} Einheiten in ${challengeLengthDays()} Tagen.`, 3500);
}

function switchToClassicChallenge() {
  archiveCurrentChallenge();
  customChallenge = null;
  challengeStartDate = localDateKey();
  challengeStatus = 'active';
  challengePausedOn = '';
  challengeSetupUi = null;
  challengeLibraryOpen = false;
  selectedChallengeDay = 1;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
}

function setChallengeTestResult(dayNum, testKey, value) {
  if (!customChallenge) return;
  const key = `${dayNum}:${testKey}`;
  const n = parseInt(value, 10);
  if (value === '' || !Number.isFinite(n)) delete customChallenge.tests[key];
  else customChallenge.tests[key] = Math.max(0, Math.min(400, n));
  savePersistedState();
  renderChallenge40View();
}

function challengeTestResult(dayNum, testKey) {
  const v = customChallenge?.tests[`${dayNum}:${testKey}`];
  return Number.isFinite(v) ? v : null;
}

function renderChallengeSetup() {
  const ui = challengeSetupUi;
  const chip = (selected, onclick, label) => `<button type="button" class="md-filter-chip ${selected ? 'selected' : ''}" onclick="${onclick}">${label}</button>`;
  const preview = buildCustomChallengeSessions(ui);
  const placeCount = {};
  preview.forEach(s => { placeCount[s.place] = (placeCount[s.place] || 0) + 1; });
  const drillIds = new Set();
  preview.forEach(s => s.blocks.forEach(b => { if (b.type === 'drill') drillIds.add(b.id); }));
  const notes = [...new Set(preview.flatMap(s => s.notes))];
  const sample = [0, Math.floor(preview.length / 2), preview.length - 1].map(i => preview[i]);
  const hasProgress = completedChallengeDays.size > 0;
  const prog = challengeProgramOf(ui.program);
  let qn = 0;
  const q = () => `${++qn}.`;

  return `
    <article id="challengeSetupCard" class="md-card-elevated md-card-pad md-chal-setup">
      ${challengeArtBox(prog ? prog.key : 'custom', 'md-art-tall')}
      <div>
        <span class="md-assist-badge">${prog ? `${prog.icon} ${prog.kind === 'hcp' ? 'Handicap-Weg' : 'Themen-Challenge'}` : 'Eigene Challenge'}</span>
        <h2 class="font-display" style="font-size: 1.2rem; font-weight: 800; margin-top: 0.35rem;">${prog ? `${prog.title}: Plane deine ${CHALLENGE_PROGRAM_DAYS} Tage` : `Stell dir deine ${CHALLENGE_CUSTOM_DAYS} Tage zusammen`}</h2>
      </div>

      ${prog ? `
      <div class="md-chal-preview">
        <p>${prog.pitch}</p>
        <p><strong>Inhalte:</strong> ${prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ')} · Niveau ${({ beginner: 'Einsteiger', intermediate: 'Fortgeschritten', advanced: 'Ambitioniert' })[prog.level]}</p>
        ${prog.note ? `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">health_and_safety</span>${prog.note}</p>` : ''}
        <p class="md-chal-block-text">${CHALLENGE_PROGRAM_DAYS} Tage mit 3 Einheiten pro Woche. Inhalte und Niveau sind fest – wo und wie lange du trainierst, stellst du hier ein.</p>
      </div>` : `
      <div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Worauf legst du den Fokus? <span>(bis zu ${CHALLENGE_MAX_FOCUS})</span></div>
        <div class="md-chal-chips">${CHALLENGE_FOCUS.map(f => chip(ui.focus.includes(f.key), `toggleSetupFocus('${f.key}')`, `${f.icon} ${f.label}`)).join('')}</div>
      </div>`}

      <div class="md-chal-q ${prog ? 'hidden' : ''}">
        <div class="md-chal-q-title">${prog ? '' : q()} Wie oft pro Woche?</div>
        <div class="md-segmented-group">${[2, 3, 4].map(n => `<button type="button" class="md-segmented-btn ${ui.perWeek === n ? 'selected' : ''}" onclick="setSetupPerWeek(${n})">${n}× pro Woche</button>`).join('')}</div>
      </div>

      <div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Wo trainierst du jeweils?</div>
        ${ui.slots.map((sk, idx) => `
          <div class="md-chal-slot">
            <span class="md-chal-slot-label">${idx + 1}. Einheit der Woche</span>
            <div class="md-chal-chips">${CHECKIN_PLACES.map(p => chip(sk === p.key, `setSetupSlot(${idx}, '${p.key}')`, `${p.icon} ${p.label}`)).join('')}</div>
          </div>`).join('')}
      </div>

      <div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Wie lange dauert eine Einheit?</div>
        <div class="md-chal-chips">${CHALLENGE_MINUTES.map(m => chip(ui.minutes === m, `setSetupValue('minutes', ${m})`, `${m} Min.`)).join('')}</div>
      </div>

      ${prog ? '' : `<div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Dein Niveau</div>
        <div class="md-segmented-group">${[['beginner', 'Einsteiger'], ['intermediate', 'Fortgeschritten'], ['advanced', 'Ambitioniert']].map(([k, l]) => `<button type="button" class="md-segmented-btn ${ui.level === k ? 'selected' : ''}" onclick="setSetupValue('level', '${k}')">${l}</button>`).join('')}</div>
      </div>`}

      <label class="md-chal-q" style="display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap;">
        <span class="md-chal-q-title">${q()} Starttag</span>
        <input id="challengeSetupStart" type="date" class="md-date-input" value="${ui.start}" onchange="setSetupValue('start', this.value)" />
      </label>

      <div class="md-chal-preview">
        <div class="md-chal-q-title">Vorschau</div>
        <p><strong>${preview.length} Einheiten</strong> in ${challengeLengthDays(ui)} Tagen · ${Object.entries(placeCount).map(([k, n]) => `${n}× ${challengePlaceOf(k).icon} ${challengePlaceOf(k).label}`).join(' · ')} · ${drillIds.size} verschiedene Drills</p>
        <p>Phasen: Fundament → Variation → Druck & Test. Am ersten und letzten Tag misst ein kurzer Test deinen Fortschritt.</p>
        ${notes.map(n => `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>${n}</p>`).join('')}
        <div class="md-chal-sample">
          ${sample.map(s => `
            <div class="md-chal-sample-item">
              <div class="md-chal-sample-head">Tag ${s.day} · ${challengePlaceOf(s.place).icon} ${challengePlaceOf(s.place).label}</div>
              <div class="md-chal-sample-title">${s.focus}</div>
              <div class="md-chal-sample-drills">${s.blocks.filter(b => b.type !== 'warmup' && !b.repeat).map(b => b.type === 'test' ? b.title : (TRAINING_DRILLS.find(d => d.id === b.id)?.title || '')).join(' · ')}</div>
            </div>`).join('')}
        </div>
      </div>

      ${hasProgress ? `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>Deine ${completedChallengeDays.size} bisher absolvierten Einheiten bleiben als XP erhalten. Der Kalender beginnt neu.</p>` : ''}

      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
        <button type="button" class="md-text-btn" onclick="${customChallenge && !challengeSetupFromLibrary ? 'closeChallengeSetup()' : 'openChallengeLibrary()'}">${customChallenge && !challengeSetupFromLibrary ? 'Abbrechen' : 'Zurück zur Auswahl'}</button>
        <button type="button" class="md-filled-btn" onclick="startCustomChallenge()">
          <span class="material-symbols-rounded" style="font-size: 18px;">flag</span>
          <span>Challenge starten</span>
        </button>
      </div>
    </article>`;
}

function renderCustomSessionDetail(s) {
  const sessions = getChallengeSessions();
  const isDone = completedChallengeDays.has(s.day);
  const dateLabel = formatChallengeDateLabel(challengeStartDate, s.day);
  const next = sessions.find(x => x.day > s.day);
  const place = challengePlaceOf(s.place);
  const firstSession = sessions[0];
  const blocksHtml = s.blocks.map(b => {
    if (b.type === 'warmup') {
      const w = GOLF_WARMUPS[b.key];
      return `<li class="md-chal-block"><span class="md-chal-block-min font-mono">${b.min}′</span><div style="flex: 1; min-width: 0;">
        <details class="md-chal-drill">
          <summary><strong>${b.title || 'Aufwärmen'}</strong><span class="md-chal-block-text">${b.meta || 'Aufwärmen'} · Schritt für Schritt</span></summary>
          ${b.gear && b.gear.length ? `<div class="md-chal-block-text"><strong>Material:</strong> ${mergeGear(b.gear).map(k => GOLF_GEAR[k].label).join(', ')}</div>` : ''}
          <ol class="md-chal-steps">${(b.steps || [b.text]).map(st => `<li>${st}</li>`).join('')}</ol>
          ${w && w.videoId ? `<button type="button" class="md-text-btn" onclick="openGolfWarmupVideo('${b.key}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video (${w.videoChannel})</span></button>` : ''}
        </details>
      </div></li>`;
    }
    if (b.type === 'test') {
      const val = challengeTestResult(s.day, b.testKey);
      const before = s.isLast ? challengeTestResult(firstSession.day, b.testKey) : null;
      const delta = s.isLast && before !== null && val !== null ? val - before : null;
      return `<li class="md-chal-block md-chal-test"><span class="md-chal-block-min font-mono">${b.min}′</span><div style="flex: 1; min-width: 0;">
        <strong>${b.title}</strong>
        <div class="md-chal-block-text">${b.text}</div>
        ${b.gear && b.gear.length ? `<div class="md-chal-block-text"><strong>Material:</strong> ${mergeGear(b.gear).map(k => GOLF_GEAR[k].label).join(', ')}</div>` : ''}
        <label class="md-chal-test-input">
          <span>Ergebnis</span>
          <input type="number" inputmode="numeric" min="0" max="${b.max}" value="${val === null ? '' : val}" onchange="setChallengeTestResult(${s.day}, '${b.testKey}', this.value)" aria-label="Ergebnis ${b.title}" />
          <span>${b.unit || `von ${b.max}`}</span>
        </label>
        ${s.isLast ? `<div class="md-chal-test-compare">Eingangstest: ${before === null ? '–' : b.unit ? `${before} ${b.unit}` : `${before} von ${b.max}`}${delta !== null ? ` · <strong>${delta > 0 ? '+' : ''}${delta}${b.unit ? ' m' : ''}</strong>` : ''}</div>` : ''}
      </div></li>`;
    }
    const d = TRAINING_DRILLS.find(x => x.id === b.id);
    if (!d) return '';
    const m = drillMastery(d.id);
    if (b.repeat) {
      return `<li class="md-chal-block"><span class="md-chal-block-min font-mono">${b.min}′</span><div style="flex: 1; min-width: 0;">
        <strong>2. Durchgang: ${d.title}</strong>
        <span class="md-chal-block-text">Gleicher Aufbau wie oben – versuche, dein Ergebnis aus dem 1. Durchgang zu übertreffen. Ziel: ${d.successGoal}</span>
      </div></li>`;
    }
    return `<li class="md-chal-block"><span class="md-chal-block-min font-mono">${b.min}′</span><div style="flex: 1; min-width: 0;">
      <details class="md-chal-drill">
        <summary><strong>${d.title}</strong><span class="md-chal-block-text">${d.disciplineLabel}${m.tier ? ` · ${m.tier.icon} ${m.tier.label}` : ''} · ${m.reps}× trainiert · Schritt für Schritt</span></summary>
        <div class="md-chal-block-text"><strong>Material:</strong> ${d.setupMaterial}</div>
        <ol class="md-chal-steps">${d.steps.map(st => `<li>${st}</li>`).join('')}</ol>
        <div class="md-chal-block-text"><strong>Ziel:</strong> ${d.successGoal}</div>
        ${d.videoId ? `<button type="button" class="md-text-btn" onclick="openCheckinDrillVideo('${d.id}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video (${d.videoChannel})</span></button>` : ''}
      </details>
    </div></li>`;
  }).join('');

  return `
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
      <span class="md-assist-badge font-mono">Einheit ${s.sessionNum}/${sessions.length} &bull; Tag ${s.day} (${dateLabel})</span>
      <span class="font-mono" style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-primary);">${s.duration}</span>
    </div>
    <div>
      <div style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-tertiary);">${place.icon} ${place.label} · Phase ${s.phaseLabel}</div>
      <h2 class="font-display" style="font-size: 1.15rem; font-weight: 800; margin-top: 0.2rem;">${s.focus}</h2>
      <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.25rem;">${s.isFirst ? 'Der Eingangstest zeigt, wo du heute stehst. Am letzten Tag wiederholst du ihn.' : s.isLast ? 'Wiederhole die Tests vom ersten Tag und sieh, was die 40 Tage gebracht haben.' : s.phaseHint}</p>
    </div>
    ${s.notes.map(n => `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>${n}</p>`).join('')}
    ${renderPillarOfSession(s)}
    ${renderGearChecklist(s.day, s.gear || [])}
    <ul class="md-chal-blocks">${blocksHtml}</ul>
    <div style="background-color: var(--md-sys-color-surface-container); border-radius: 0.95rem; padding: 0.7rem 0.9rem; font-size: 0.8rem; display: flex; align-items: center; gap: 0.5rem;">
      <span class="material-symbols-rounded" style="font-size: 18px; color: var(--md-sys-color-secondary);">schedule</span>
      <span>${next ? `Nächstes Training: <strong>Tag ${next.day} (${formatChallengeDateLabel(challengeStartDate, next.day)})</strong> · ${challengePlaceOf(next.place).icon} ${challengePlaceOf(next.place).label}` : 'Das ist deine letzte Einheit – Challenge-Abschluss!'}</span>
    </div>
    <div style="display: flex; justify-content: flex-end; padding-top: 0.35rem; border-top: 1px solid var(--md-sys-color-outline-variant);">
      <button type="button" onclick="toggleChallengeDayDone(${s.day})" class="${isDone ? 'md-filled-btn' : 'md-outlined-btn'}" style="height: 2.25rem;">
        <span class="material-symbols-rounded" style="font-size: 18px;">${isDone ? 'check_circle' : 'radio_button_unchecked'}</span>
        <span>${isDone ? 'Einheit absolviert' : 'Einheit abschließen'}</span>
      </button>
    </div>`;
}

// Weg zu Scratch: Säule dieser Einheit
function renderPillarOfSession(s) {
  return (s.pillars || []).map(id => renderOnePillar(SCRATCH_PILLARS.find(x => x.id === id))).join('');
}

function renderOnePillar(p) {
  if (!p) return '';
  const done = masteredScratchPillars.has(p.id);
  return `<div class="md-lib-pillar">
    <div class="md-lib-range"><span class="material-symbols-rounded filled" style="font-size: 16px; vertical-align: -3px;">emoji_events</span> Scratch-Säule dieser Einheit · ${p.impactTag}</div>
    <strong>${p.title}</strong>
    <div class="md-chal-block-text">${p.actionSteps[0]}</div>
    <div class="md-chal-block-text"><strong>Benchmark:</strong> ${p.benchmark}</div>
    <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
      <button type="button" class="md-text-btn" onclick="openMenuPage('scratch')">Alle Schritte ansehen</button>
      <button type="button" class="${done ? 'md-filled-btn' : 'md-outlined-btn'}" style="height: 2rem;" onclick="toggleScratchPillarMastered('${p.id}'); renderChallenge40View();">${done ? 'Säule gemeistert ✓' : 'Säule als gemeistert markieren'}</button>
    </div>
  </div>`;
}

function setChallengeLevel(lvl) {
  challengeLevel = lvl;
  savePersistedState();
  renderChallenge40View();
}

function setChallengeStartDate(isoDate) {
  if (!isoDate) return;
  challengeStartDate = isoDate;
  savePersistedState();
  renderChallenge40View();
}

function selectChallengeDay(dayNum) {
  selectedChallengeDay = dayNum;
  renderChallenge40View();
}

function toggleChallengeDayDone(dayNum) {
  if (challengeStatus === 'none') return;
  if (isChallengePaused()) resumeChallenge(true);
  const sessions = getChallengeSessions();
  const session = sessions.find(s => s.day === dayNum);
  const today = localDateKey();
  const drillIds = session && session.custom ? [...new Set(session.blocks.filter(b => b.type === 'drill').map(b => b.id))] : [];
  if (completedChallengeDays.has(dayNum)) {
    completedChallengeDays.delete(dayNum);
    removeActivityEvent(challengeActivityRef(dayNum));
    // Drills, die mit dieser Einheit heute eingetragen wurden, wieder herausnehmen
    if (customChallenge && customChallenge.doneOn[dayNum] === today) {
      drillIds.forEach(id => { removeRep('drill', id, today); removeActivityEvent(`drill-${id}@${today}`); });
    }
    if (customChallenge) delete customChallenge.doneOn[dayNum];
  } else {
    withXpFeedback(() => {
      completedChallengeDays.add(dayNum);
      if (customChallenge) customChallenge.doneOn[dayNum] = today;
      recordActivityEvent(
        challengeActivityRef(dayNum),
        'challenge',
        `${challengeDisplayName()} · Tag ${dayNum}`,
        session ? `${session.focus} (${session.duration})` : 'Trainingseinheit absolviert',
        35
      );
      // Jeder Drill der Einheit zählt als Wiederholung
      drillIds.forEach(id => {
        if (addRep('drill', id, today)) {
          const d = TRAINING_DRILLS.find(x => x.id === id);
          recordActivityEvent(`drill-${id}@${today}`, 'drill', d ? d.title : 'Trainings-Drill', `${d ? d.disciplineLabel : 'Drill'} · ${repDates('drill', id).length}. Trainingstag`, 12);
        }
      });
    }, () => `Einheit ${session ? session.sessionNum : ''} geschafft ✓`);
    const nextUnfinished = sessions.find(s => s.day > dayNum && !completedChallengeDays.has(s.day));
    if (nextUnfinished) selectedChallengeDay = nextUnfinished.day;
  }
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
}

function jumpToNextChallengeSession() {
  const sessions = getChallengeSessions();
  const nextSession = sessions.find(s => !completedChallengeDays.has(s.day)) || sessions[0];
  if (nextSession) {
    selectedChallengeDay = nextSession.day;
    renderChallenge40View();
  }
}

function resetChallenge40Progress() {
  if (!confirmReset('Deinen Challenge-Fortschritt (Einheiten, Testergebnisse und Packliste – der Kalender startet heute neu)')) return;
  const sessions = getChallengeSessions();
  completedChallengeDays.forEach(d => {
    removeActivityEvent(challengeActivityRef(d));
    // Wie beim Abwählen einer Einheit: die mit ihr eingetragenen Drill-Wiederholungen wieder herausnehmen
    const doneDay = customChallenge ? customChallenge.doneOn[d] : null;
    const s = sessions.find(x => x.day === d);
    if (doneDay && s && s.custom) {
      [...new Set(s.blocks.filter(b => b.type === 'drill').map(b => b.id))].forEach(id => {
        removeRep('drill', id, doneDay);
        removeActivityEvent(`drill-${id}@${doneDay}`);
      });
    }
  });
  completedChallengeDays.clear();
  if (customChallenge) { customChallenge.tests = {}; customChallenge.doneOn = {}; }
  clearChallengeGear();
  challengeStartDate = localDateKey();
  selectedChallengeDay = getChallengeSessions()[0].day;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
}

function updateChallengeMenuBadge() {
  const str = `${completedChallengeDays.size}/${challengeTotal()}`;
  const dropBadge = document.getElementById('dropdownChallengeBadge');
  const headerBadge = document.getElementById('challengeProgressBadge');
  if (dropBadge) dropBadge.textContent = str;
  if (headerBadge) headerBadge.textContent = `${completedChallengeDays.size} / ${challengeTotal()} Einheiten`;
}

function renderChallenge40View() {
  updateChallengeMenuBadge();
  const sessions = getChallengeSessions();
  const total = sessions.length;
  const cfg = customChallenge ? customChallenge.config : null;

  const prog = cfg ? challengeProgramOf(cfg.program) : null;
  const modeBadge = document.getElementById('challengeModeBadge');
  if (modeBadge) modeBadge.textContent = cfg
    ? `${prog ? (prog.kind === 'hcp' ? 'Handicap-Weg' : 'Themen-Challenge') : 'Eigene Challenge'} · ${total} Einheiten · ${cfg.perWeek}× pro Woche`
    : `Klassisch · ${total} Einheiten · 3× pro Woche`;
  const headerArt = document.getElementById('challengeHeaderArt');
  const artKey = activeProgramKey();
  if (headerArt && artKey && headerArt.dataset.key !== artKey) {
    headerArt.innerHTML = challengeArtBox(artKey, 'md-art-tall');
    headerArt.dataset.key = artKey;
  }
  const titleEl = document.getElementById('challengeTitle');
  if (titleEl) titleEl.textContent = prog ? `${prog.icon} ${prog.title}` : cfg ? 'Eigene 30-Tage-Challenge' : 'Klassische Allround-Challenge';
  const modeInfo = document.getElementById('challengeModeInfo');
  if (modeInfo) modeInfo.textContent = cfg
    ? `${cfg.focus.map(k => CHALLENGE_FOCUS.find(f => f.key === k).label).join(', ')} · ${[...new Set(cfg.slots)].map(k => challengePlaceOf(k).icon + ' ' + challengePlaceOf(k).label).join(', ')} · ${cfg.minutes} Min.`
    : 'Allround-Programm für Range und Übungsgrün.';
  document.getElementById('challengeLevelGroup')?.classList.toggle('hidden', !!cfg);
  document.getElementById('challengeAdjustBtn')?.classList.toggle('hidden', !cfg);
  const calHint = document.getElementById('challengeCalendarHint');
  if (calHint) calHint.textContent = `${cfg ? cfg.perWeek : 3} Trainingstage pro Woche`;
  const calTitle = document.getElementById('challengeCalendarTitle');
  if (calTitle) calTitle.textContent = `${challengeLengthDays()}-Tage-Trainingskalender`;

  if (challengeStatus === 'none' && !challengeSetupUi) challengeLibraryOpen = true;
  const paused = isChallengePaused();
  const pauseLabel = document.getElementById('challengePauseLabel');
  if (pauseLabel) pauseLabel.textContent = paused ? 'Fortsetzen' : 'Pausieren';
  const pauseIcon = document.getElementById('challengePauseIcon');
  if (pauseIcon) pauseIcon.textContent = paused ? 'play_circle' : 'pause_circle';
  const nextBtn = document.getElementById('challengeNextBtn');
  if (nextBtn) nextBtn.textContent = paused ? 'Fortsetzen' : 'Zur nächsten Einheit';
  document.getElementById('challengeMainLayout')?.classList.toggle('md-chal-paused', paused);

  const libraryHost = document.getElementById('challengeLibraryHost');
  if (libraryHost) libraryHost.innerHTML = challengeLibraryOpen && !challengeSetupUi ? renderChallengeLibrary() : '';
  const setupHost = document.getElementById('challengeSetupHost');
  if (setupHost) setupHost.innerHTML = challengeSetupUi ? renderChallengeSetup() : '';
  const overlay = !!challengeSetupUi || challengeLibraryOpen;
  document.getElementById('challengeMainLayout')?.classList.toggle('hidden', overlay);
  document.getElementById('challengeHeaderCard')?.classList.toggle('hidden', overlay);
  if (overlay) return;

  document.querySelectorAll('.challenge-lvl-btn').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.lvl === challengeLevel);
  });

  const dateInput = document.getElementById('challengeStartDateInput');
  if (dateInput) dateInput.value = challengeStartDate;

  const todayIso = localDateKey();
  const nextSession = sessions.find(s => !completedChallengeDays.has(s.day));
  const nextBannerText = document.getElementById('challengeNextWorkoutText');
  if (nextBannerText) {
    if (paused) {
      nextBannerText.innerHTML = `<strong>Pausiert seit ${challengePausedOn.split('-').reverse().join('.')}</strong> – beim Fortsetzen verschieben sich die offenen Einheiten um die Pausentage.`;
    } else if (!nextSession) {
      nextBannerText.innerHTML = `<strong>Glückwunsch!</strong> Du hast alle ${total} Einheiten deiner Challenge abgeschlossen!`;
    } else {
      const nextDateStr = formatChallengeDateLabel(challengeStartDate, nextSession.day);
      const nextIso = getChallengeIsoForDay(challengeStartDate, nextSession.day);
      let timingHint = '';
      if (nextIso === todayIso) {
        timingHint = ', heute fällig';
      } else if (nextIso > todayIso) {
        const diffDays = Math.round((new Date(nextIso) - new Date(todayIso)) / 86400000);
        timingHint = diffDays === 1 ? ', morgen fällig' : `, in ${diffDays} Tagen`;
      } else {
        timingHint = ', bereit zum Nachholen';
      }
      nextBannerText.innerHTML = `Nächste Einheit: <strong>Tag ${nextSession.day} (${nextDateStr})</strong>${timingHint} – ${nextSession.focus}`;
    }
  }

  const calGrid = document.getElementById('challengeCalendarGrid');
  if (calGrid) {
    const sessionByDay = new Map(sessions.map(s => [s.day, s]));
    let html = '';
    for (let d = 1; d <= challengeLengthDays(); d++) {
      const session = sessionByDay.get(d);
      const dateLabel = formatChallengeDateLabel(challengeStartDate, d);
      const dayIso = getChallengeIsoForDay(challengeStartDate, d);
      const isToday = dayIso === todayIso;

      if (session) {
        const isDone = completedChallengeDays.has(d);
        const isSelected = selectedChallengeDay === d;
        html += `
          <button type="button" onclick="selectChallengeDay(${d})" class="md-cal-day training-day ${isDone ? 'done-day' : ''} ${isSelected ? 'selected-day' : ''} ${isToday ? 'today-ring' : ''}" title="Tag ${d} (${dateLabel}): ${session.focus}">
            <span class="font-mono" style="font-size: 0.72rem; font-weight: 800;">Tag ${d}</span>
            <span class="font-mono" style="font-size: 0.65rem; opacity: 0.8;">${dateLabel}</span>
            ${session.custom && !isDone
              ? `<span style="font-size: 15px; line-height: 1;" aria-label="${challengePlaceOf(session.place).label}">${challengePlaceOf(session.place).icon}</span>`
              : `<span class="material-symbols-rounded ${isDone ? 'filled' : ''}" style="font-size: 16px; color: var(--md-sys-color-primary);">${isDone ? 'check_circle' : 'sports_golf'}</span>`}
          </button>
        `;
      } else {
        html += `
          <div class="md-cal-day rest-day ${isToday ? 'today-ring' : ''}" title="Tag ${d} (${dateLabel}): Regeneration / Pause">
            <span class="font-mono" style="font-size: 0.7rem; font-weight: 700;">Tag ${d}</span>
            <span class="font-mono" style="font-size: 0.63rem; opacity: 0.75;">${dateLabel}</span>
            <span style="font-size: 0.62rem; font-weight: 600;">Pause</span>
          </div>
        `;
      }
    }
    calGrid.innerHTML = html;
  }

  const detailCard = document.getElementById('challengeSessionDetailCard');
  if (detailCard) {
    const activeSession = sessions.find(s => s.day === selectedChallengeDay) || sessions[0];
    if (activeSession.custom) { detailCard.innerHTML = renderCustomSessionDetail(activeSession); return; }
    const plan = activeSession.levels[challengeLevel] || activeSession.levels.beginner;
    const extras = CLASSIC_PLAN_EXTRAS[`${activeSession.origDay}-${activeSession.levels[challengeLevel] ? challengeLevel : 'beginner'}`] || {};
    const isDone = completedChallengeDays.has(activeSession.day);
    const dateLabel = formatChallengeDateLabel(challengeStartDate, activeSession.day);
    const nextClassic = sessions.find(x => x.day > activeSession.day);
    const nextDayNum = nextClassic ? nextClassic.day : null;
    const nextDayLabel = nextDayNum ? `Tag ${nextDayNum} (${formatChallengeDateLabel(challengeStartDate, nextDayNum)})` : 'Challenge-Abschluss!';

    detailCard.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
        <span class="md-assist-badge font-mono">Einheit ${activeSession.sessionNum}/${total} &bull; Tag ${activeSession.day} (${dateLabel})</span>
        <span class="font-mono" style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-primary);">${activeSession.duration}</span>
      </div>

      <div>
        <div style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-tertiary);">${activeSession.focus}</div>
        <h2 class="font-display" style="font-size: 1.15rem; font-weight: 800; margin-top: 0.2rem;">${plan.title}</h2>
        <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.25rem;">
          <strong>Trainingsziel:</strong> ${plan.goal}
        </p>
      </div>

      ${renderGearChecklist(activeSession.day, extras.gear || [])}

      <ul class="md-tip-list" style="margin-top: 0.1rem;">
        ${plan.exercises.map((ex, i) => {
          const d = extras.drills && extras.drills[i] ? TRAINING_DRILLS.find(x => x.id === extras.drills[i]) : null;
          return `
          <li class="md-tip-item">
            <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">sports_golf</span>
            ${d ? `<details class="md-chal-drill" style="flex: 1; min-width: 0;">
              <summary><span>${ex}</span><span class="md-chal-block-text" style="color: var(--md-sys-color-primary); font-weight: 700;">Schritt für Schritt: ${d.title}</span></summary>
              <div class="md-chal-block-text"><strong>Material:</strong> ${d.setupMaterial}</div>
              <ol class="md-chal-steps">${d.steps.map(st => `<li>${st}</li>`).join('')}</ol>
              <div class="md-chal-block-text"><strong>Ziel im Drill:</strong> ${d.successGoal}</div>
              ${d.videoId ? `<button type="button" class="md-text-btn" onclick="openCheckinDrillVideo('${d.id}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video (${d.videoChannel})</span></button>` : ''}
            </details>` : `<span>${ex}</span>`}
          </li>`;
        }).join('')}
      </ul>

      <div style="background-color: var(--md-sys-color-surface-container); border-radius: 0.95rem; padding: 0.7rem 0.9rem; font-size: 0.8rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="material-symbols-rounded" style="font-size: 18px; color: var(--md-sys-color-secondary);">schedule</span>
        <span>Danach 2 Tage Regeneration &rarr; Nächstes Training: <strong>${nextDayLabel}</strong></span>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; padding-top: 0.35rem; border-top: 1px solid var(--md-sys-color-outline-variant);">
        <button type="button" onclick="openChallengeVideo(${activeSession.sessionNum})" class="md-text-btn">
          <span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span>
          <span>Übungs-Video</span>
        </button>

        <button type="button" onclick="toggleChallengeDayDone(${activeSession.day})" class="${isDone ? 'md-filled-btn' : 'md-outlined-btn'}" style="height: 2.25rem;">
          <span class="material-symbols-rounded" style="font-size: 18px;">${isDone ? 'check_circle' : 'radio_button_unchecked'}</span>
          <span>${isDone ? 'Einheit absolviert' : 'Tag ' + activeSession.day + ' abschließen'}</span>
        </button>
      </div>
    `;
  }
}

/* ========================================================================
   CHECKLIST DRAWER, VIDEO MODAL & CHANGELOG DIALOG
   ======================================================================== */
function updateChecklistBadges() {
  const count = checklistIdsOn().size;
  const total = CHECKLIST_ITEMS.length;
  const str = `${count}/${total}`;
  const topCounter = document.getElementById('toolsChecklistCounter');
  const dropBadge = document.getElementById('dropdownCheckBadge');
  const drawerTxt = document.getElementById('drawerProgressText');
  const drawerBar = document.getElementById('drawerProgressBar');
  if (topCounter) topCounter.textContent = str;
  if (dropBadge) dropBadge.textContent = str;
  if (drawerTxt) drawerTxt.textContent = `${count} von ${total} Punkten heute erledigt${count === total ? ' · +25 XP' : ''}`;
  if (drawerBar) drawerBar.style.width = `${Math.round((count / total) * 100)}%`;
}

function renderChecklistItems() {
  const container = document.getElementById('checklistItems');
  if (!container) return;
  const todayChecked = checklistIdsOn();
  container.innerHTML = CHECKLIST_ITEMS.map(item => {
    const checked = todayChecked.has(item.id);
    return `
      <div class="md-check-tile ${checked ? 'checked' : ''}" onclick="toggleChecklistItem('${item.id}')">
        <div class="md-checkbox-box">
          ${checked ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
        </div>
        <div>
          <div style="font-size: 0.72rem; font-weight: 700; color: var(--md-sys-color-primary);">${item.cat}</div>
          <div class="md-check-label" style="font-size: 0.85rem; margin-top: 0.1rem;">${item.text}</div>
        </div>
      </div>
    `;
  }).join('');
  updateChecklistBadges();
}

// Die Range-Checkliste gilt pro Trainingstag: jeden Tag frisch abarbeiten.
function toggleChecklistItem(id) {
  const today = localDateKey();
  if (hasRepOn('chk', id, today)) {
    removeRep('chk', id, today);
    removeActivityEvent(`chk-${id}@${today}`);
  } else {
    const c = CHECKLIST_ITEMS.find(x => x.id === id);
    withXpFeedback(() => {
      addRep('chk', id, today);
      recordActivityEvent(
        `chk-${id}@${today}`,
        'checklist',
        c ? `Checkliste: ${c.cat}` : 'Range-Checkliste',
        c ? c.text : 'Punkt abgehakt',
        5
      );
    }, (before, after) => after.breakdown.checklistDays > before.breakdown.checklistDays ? 'Checkliste komplett ✓' : '');
  }
  savePersistedState();
  renderChecklistItems();
}

function resetChecklist() {
  if (!confirmReset('Die heutige Checkliste')) return;
  const today = localDateKey();
  checklistIdsOn(today).forEach(id => {
    removeRep('chk', id, today);
    removeActivityEvent(`chk-${id}@${today}`);
  });
  savePersistedState();
  renderChecklistItems();
}

/* ========================================================================
   TAB 9: PERSONAL STATISTICS & CHRONOLOGICAL TIMELINE
   ======================================================================== */
function setStatsTimelineFilter(rangeKey) {
  currentStatsRange = rangeKey;
  document.querySelectorAll('.stats-range-btn').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.range === rangeKey);
  });
  renderStatsView();
}

function formatTimelineTimestamp(isoStr) {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'Kürzlich';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} · ${hh}:${min} Uhr`;
  } catch (e) {
    return 'Kürzlich';
  }
}

/* Gesamtfortschritt (v4.52.0): Summen aus denselben Quellen wie die Modul-Balken –
   vorher waren Challenge (14) und Warm-up-Phasen (10) fest eingetragen. */
function computeOverallModules() {
  const challengeTot = challengeStatus === 'none' ? 0 : challengeTotal();
  const challengeDone = challengeStatus === 'none' ? 0 : Math.min(completedChallengeDays.size, challengeTot);
  const totalModules = challengeTot + TRAINING_DRILLS.length + SCRATCH_PILLARS.length + WARMUP_PHASE_TOTAL + CHECKLIST_ITEMS.length;
  const doneModules = challengeDone + completedDrills.size + masteredScratchPillars.size + Math.min(completedPhases.size, WARMUP_PHASE_TOTAL) + checklistIdsOn().size;
  return { totalModules, doneModules };
}

// Aktive Tage & Serie aus denselben Trainingstagen wie Bestwerte und Wochenziel
function computeActivityStreakAndDays() {
  const daySet = new Set([...allTrainingDays()].filter(d => isValidIsoDate(d)));

  let streak = 0;
  const cursor = new Date();
  const todayKey = localDateKey(cursor);
  if (!daySet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (daySet.has(localDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { activeDays: daySet.size, streak };
}

function clearActivityLogHistory() {
  if (!confirmReset('Den gesamten Aktivitätsverlauf (XP, Drill-Stufen und Wiederholungen bleiben erhalten)')) return;
  activityLog = [];
  savePersistedState();
  updateStatsMenuBadge();
  renderStatsView();
}

function exportStatsSummaryText() {
  const { totalModules, doneModules } = computeOverallModules();
  const pct = totalModules ? Math.min(100, Math.round((doneModules / totalModules) * 100)) : 0;
  const { activeDays, streak } = computeActivityStreakAndDays();
  const estMins = activityLog.reduce((acc, item) => acc + (item.minutes || 10), 0);
  const { totalXp, currentLvl, breakdown } = computeGamificationState();
  const bronzePlus = TRAINING_DRILLS.filter(d => drillMastery(d.id).tier).length;

  const summary = [
    `Golf Pocket Trainer (${APP_VERSION}) – Persönliche Statistik`,
    `• Aktuelles Level: Level ${currentLvl.level} – ${currentLvl.name} (${totalXp} XP)`,
    `• Gesamt-Fortschritt: ${pct}% (${doneModules}/${totalModules} Meilensteine)`,
    `• Tägliche Check-ins: ${Object.keys(dailyCheckins).length} Tage eingecheckt`,
    `• Challenge: ${completedChallengeDays.size}/${challengeTotal()} Einheiten`,
    `• Trainings-Drills: ${completedDrills.size}/${TRAINING_DRILLS.length} trainiert · ${breakdown.drillReps} Wiederholungen · ${bronzePlus} auf Bronze oder höher`,
    `• Wochenziel (${XP_RULES.weeklyGoalDays} Trainingstage): ${breakdown.weeklyGoalsReached}× erreicht · diese Woche ${breakdown.weeklyState.currentWeekDays}/${XP_RULES.weeklyGoalDays}`,
    `• Scratch (HCP 0) Säulen: ${masteredScratchPillars.size}/${SCRATCH_PILLARS.length} gemeistert`,
    `• Warm-up Phasen: ${breakdown.warmupReps}× absolviert | Range-Checkliste: an ${breakdown.checklistDays} Tagen komplett`,
    `• Aktive Trainingstage: ${activeDays} (Aktuelle Serie: ${streak} Tage) · ~${estMins} Min. Trainingszeit`
  ].join('\n');

  const ta = document.createElement('textarea');
  ta.value = summary;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    const lbl = document.getElementById('btnCopyStatsLabel');
    if (lbl) {
      lbl.textContent = 'Kopiert!';
      setTimeout(() => { lbl.textContent = 'Bericht kopieren'; }, 2000);
    }
  } catch (e) {}
  document.body.removeChild(ta);
}

/* ========================================================================
   TÄGLICHER TRAININGS-CHECK-IN: FOKUS + ORT + DAUER -> TRAININGSPLAN
   ======================================================================== */
const CHECKIN_FOCUS = [
  { key: 'driver', icon: '🏌️', label: 'Driver', disciplines: ['driver'] },
  { key: 'irons', icon: '🎯', label: 'Eisen', disciplines: ['irons'] },
  { key: 'shortgame', icon: '⛳', label: 'Kurzspiel', disciplines: ['wedges'] },
  { key: 'putting', icon: '🟢', label: 'Putten', disciplines: ['putting'] },
  { key: 'basics', icon: '🧱', label: 'Setup & Griff', disciplines: ['basics'] },
  { key: 'shaping', icon: '↪️', label: 'Draw & Fade', disciplines: ['shaping'] },
  { key: 'course', icon: '🧠', label: 'Platz & Kopf', disciplines: ['warmup'] },
  { key: 'mix', icon: '🔄', label: 'Allround', disciplines: ['driver', 'irons', 'wedges', 'putting'] }
];

const CHECKIN_PLACES = [
  { key: 'both', icon: '🏞️', label: 'Range & Kurzspiel', places: ['range', 'green'] },
  { key: 'range', icon: '🏌️', label: 'Nur Range', places: ['range'] },
  { key: 'green', icon: '🟢', label: 'Übungsgrün', places: ['green'] },
  { key: 'home', icon: '🏠', label: 'Zuhause', places: ['home'] }
];

const CHECKIN_MINUTES = [15, 30, 45, 60, 90];

/* Indoor-Drills passend zum Fokus (für "Zuhause") */
const INDOOR_FOCUS = {
  'drill-indoor-ruler': ['putting', 'mix'],
  'drill-indoor-cushion': ['shortgame', 'mix'],
  'drill-indoor-mirror': ['basics', 'irons', 'driver', 'course'],
  'drill-indoor-wallhip': ['basics', 'mix'],
  'drill-indoor-towelarms': ['irons', 'driver', 'basics', 'shortgame', 'mix'],
  'drill-indoor-slowmo': ['driver', 'irons', 'shaping', 'basics', 'course', 'mix'],
  'drill-indoor-putt-gate': ['putting', 'mix'],
  'drill-indoor-putt-ladder': ['putting', 'mix'],
  'drill-indoor-putt-rhythm': ['putting'],
  'drill-indoor-putt-onehand': ['putting'],
  'drill-indoor-pump': ['driver', 'irons', 'mix'],
  'drill-indoor-metronome': ['driver', 'irons', 'basics', 'course'],
  'drill-indoor-speed': ['driver'],
  'drill-indoor-release': ['driver', 'irons'],
  'drill-indoor-rotation': ['driver', 'irons', 'basics'],
  'drill-indoor-bunker-setup': ['shortgame'],
  'drill-indoor-impact': ['irons', 'shortgame', 'basics', 'shaping', 'mix'],
  'drill-indoor-chip-basket': ['shortgame', 'mix'],
  'drill-indoor-chip-towels': ['shortgame'],
  'drill-indoor-visualize': ['course', 'mix'],
  'drill-indoor-grip': ['basics', 'irons', 'driver', 'mix'],
  'drill-indoor-halfswing': ['irons', 'driver', 'basics', 'mix'],
  'drill-indoor-lowpoint': ['irons', 'shortgame', 'basics', 'mix'],
  'drill-indoor-alignment': ['basics', 'driver', 'irons', 'shaping', 'course']
};

/* Verwandte Bereiche, falls der Fokus allein die Zeit nicht füllt */
const CHECKIN_RELATED = {
  driver: ['irons', 'basics', 'shaping'],
  irons: ['basics', 'wedges', 'shaping'],
  shortgame: ['putting', 'basics'],
  putting: ['wedges'],
  basics: ['irons', 'driver', 'warmup'],
  shaping: ['irons', 'driver', 'basics'],
  course: ['driver', 'irons', 'wedges', 'putting'],
  mix: ['basics', 'shaping', 'warmup']
};

const checkinUi = { focus: ['mix'], place: 'both', minutes: 45, editing: false, open: -1 };

function drillMinutes(d) {
  const m = /(\d+)\s*Min/.exec(d.durationBalls || '');
  return m ? parseInt(m[1], 10) : 10;
}

function drillBalls(d) {
  const m = /(\d+)\+?\s*(Bälle|Putts|Schaumstoffbälle)/.exec(d.durationBalls || '');
  return m ? parseInt(m[1], 10) : 0;
}

function drillPlaces(d) {
  if (Array.isArray(d.places)) return d.places;
  if (d.discipline === 'putting') return ['green'];
  if (d.discipline === 'indoor') return ['home'];
  if (d.discipline === 'wedges') return ['range', 'green'];
  return ['range'];
}

function checkinSeedRandom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function warmupBlockFor(place, minutes, focusKeys) {
  const min = minutes <= 15 ? 3 : minutes <= 30 ? 5 : minutes <= 45 ? 7 : minutes <= 60 ? 8 : 10;
  const w = golfWarmup(place, focusKeys || []);
  return { type: 'warmup', min, title: w.title, meta: w.meta, key: w.key, steps: w.steps, gear: w.gear };
}

function buildTrainingPlan(focusKeys, placeKey, minutes, reshuffle) {
  const place = CHECKIN_PLACES.find(p => p.key === placeKey) || CHECKIN_PLACES[0];
  const rand = checkinSeedRandom(`${localDateKey()}|${focusKeys.join(',')}|${placeKey}|${minutes}|${reshuffle || 0}`);
  const notes = [];
  const blocks = [];

  const warm = warmupBlockFor(placeKey, minutes, focusKeys);
  blocks.push(warm);

  const fits = d => drillPlaces(d).some(p => place.places.includes(p));
  // Kürzlich (gestern/vorgestern) trainierte Drills etwas nach hinten – heutige Einträge ändern den Plan nicht.
  const recentlyTrained = d => { const last = drillMastery(d.id).lastBeforeToday; return !!last && daysBetweenKeys(last, localDateKey()) <= 2; };
  const score = d => rand() + (recentlyTrained(d) ? 0.35 : 0);
  const byScore = list => list.map(d => ({ d, s: score(d) })).sort((a, b) => a.s - b.s).map(x => x.d);

  // Pools je Fokus
  let pools = focusKeys.map(fk => {
    const f = CHECKIN_FOCUS.find(x => x.key === fk);
    let list;
    if (placeKey === 'home') {
      list = TRAINING_DRILLS.filter(d => d.discipline === 'indoor' && (INDOOR_FOCUS[d.id] || []).includes(fk));
    } else {
      list = TRAINING_DRILLS.filter(d => f.disciplines.includes(d.discipline) && fits(d));
    }
    if (!list.length) notes.push(`Für „${f.label}“ gibt es am Ort „${place.label}“ keine passenden Übungen – ich ergänze passende Alternativen.`);
    return byScore(list);
  }).filter(p => p.length);

  if (!pools.length) {
    const fallback = placeKey === 'home'
      ? TRAINING_DRILLS.filter(d => d.discipline === 'indoor')
      : TRAINING_DRILLS.filter(d => fits(d) && d.discipline !== 'warmup' && d.discipline !== 'indoor');
    pools = [byScore(fallback)];
  }

  // Abschluss-Drucktest (ab 45 Min.)
  let finisher = null;
  if (minutes >= 45 && placeKey !== 'home' && !focusKeys.includes('course')) {
    const shortOnly = focusKeys.every(k => k === 'shortgame' || k === 'putting');
    const candidates = (placeKey === 'green' || (shortOnly && placeKey === 'both'))
      ? TRAINING_DRILLS.filter(d => d.id === 'drill-putt-pressure')
      : byScore(TRAINING_DRILLS.filter(d => d.discipline === 'warmup' && drillMinutes(d) <= (minutes >= 60 ? 12 : 9)));
    if (candidates.length) finisher = candidates[0];
  }

  let remaining = minutes - warm.min - (finisher ? drillMinutes(finisher) : 0);
  const used = new Set(finisher ? [finisher.id] : []);
  const main = [];
  const take = (d, extra) => {
    used.add(d.id);
    main.push(Object.assign({ type: 'drill', id: d.id, min: drillMinutes(d) }, extra || {}));
    remaining -= drillMinutes(d);
  };
  const nextFrom = list => list.find(d => !used.has(d.id) && drillMinutes(d) <= remaining + 2);

  // 1) Fokus-Übungen im Wechsel
  let p = 0, misses = 0;
  while (remaining >= 5 && misses < pools.length) {
    const d = nextFrom(pools[p % pools.length]);
    p++;
    if (d) { take(d); misses = 0; } else misses++;
  }

  // 2) Ergänzung aus verwandten Bereichen
  if (remaining >= 5) {
    const related = new Set();
    focusKeys.forEach(fk => (CHECKIN_RELATED[fk] || []).forEach(x => related.add(x)));
    const extra = placeKey === 'home'
      ? byScore(TRAINING_DRILLS.filter(d => d.discipline === 'indoor'))
      : byScore(TRAINING_DRILLS.filter(d => related.has(d.discipline) && fits(d)));
    let d;
    while (remaining >= 5 && (d = nextFrom(extra))) take(d, { extra: true });
  }

  // 3) Zweite Runde der Fokus-Übungen (im Wechsel)
  const firstRound = main.filter(b => !b.extra);
  let r = 0;
  while (remaining >= 5 && firstRound.length && r < 12) {
    const src = firstRound[r % firstRound.length];
    const repMin = Math.min(remaining, src.min);
    main.push({ type: 'drill', id: src.id, min: repMin, repeat: true });
    remaining -= repMin;
    r++;
  }

  blocks.push(...main);
  if (finisher) blocks.push({ type: 'drill', id: finisher.id, min: drillMinutes(finisher), finisher: true });
  return { blocks, notes };
}

function checkinFocusLabel(keys) {
  return (keys || []).map(k => (CHECKIN_FOCUS.find(f => f.key === k) || {}).label).filter(Boolean).join(' + ');
}

function toggleCheckinFocus(key) {
  let f = checkinUi.focus.slice();
  if (key === 'mix') f = ['mix'];
  else {
    f = f.filter(k => k !== 'mix');
    if (f.includes(key)) f = f.filter(k => k !== key);
    else { f.push(key); if (f.length > 2) f.shift(); }
    if (!f.length) f = ['mix'];
  }
  checkinUi.focus = f;
  renderDailyCheckinCard();
}

function setCheckinPlace(key) { checkinUi.place = key; renderDailyCheckinCard(); }
function setCheckinMinutes(m) { checkinUi.minutes = m; renderDailyCheckinCard(); }
function editDailyCheckin() { checkinUi.editing = true; renderDailyCheckinCard(); }
function cancelEditDailyCheckin() { checkinUi.editing = false; renderDailyCheckinCard(); }

function submitDailyCheckin() {
  const todayKey = localDateKey();
  const prev = dailyCheckins[todayKey];
  const focusLabel = checkinFocusLabel(checkinUi.focus);
  const place = CHECKIN_PLACES.find(p => p.key === checkinUi.place) || CHECKIN_PLACES[0];
  const sameSetup = prev && prev.minutes === checkinUi.minutes && prev.place === checkinUi.place && (prev.focusKeys || []).join() === checkinUi.focus.join();
  dailyCheckins[todayKey] = {
    date: todayKey,
    mood: focusLabel,
    focus: `${focusLabel} · ${checkinUi.minutes} Min. · ${place.label}`,
    focusKeys: checkinUi.focus.slice(),
    place: checkinUi.place,
    minutes: checkinUi.minutes,
    reshuffle: sameSetup ? (prev.reshuffle || 0) : 0,
    done: sameSetup ? (prev.done || []) : [],
    timestamp: (prev && prev.timestamp) || new Date().toISOString()
  };
  checkinUi.editing = false;
  checkinUi.open = -1;
  recordActivityEvent(
    `checkin-${todayKey}`,
    'checkin',
    `Trainings-Check-in: ${focusLabel}`,
    `${checkinUi.minutes} Min. · ${place.label}`,
    5
  );
  savePersistedState();
  renderStatsView();
}

function reshuffleTodayPlan() {
  const entry = dailyCheckins[localDateKey()];
  if (!entry) return;
  entry.reshuffle = (entry.reshuffle || 0) + 1;
  entry.done = [];
  checkinUi.open = -1;
  savePersistedState();
  renderDailyCheckinCard();
}

function toggleCheckinStep(i) {
  checkinUi.open = checkinUi.open === i ? -1 : i;
  renderDailyCheckinCard();
}

function toggleCheckinBlockDone(i, ev) {
  if (ev) ev.stopPropagation();
  const entry = dailyCheckins[localDateKey()];
  if (!entry) return;
  const done = new Set(entry.done || []);
  if (done.has(i)) done.delete(i);
  else {
    done.add(i);
    const plan = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle);
    const b = plan.blocks[i];
    if (b && b.type === 'drill' && !hasRepOn('drill', b.id)) {
      logDrillRepToday(b.id);
    }
  }
  entry.done = [...done];
  savePersistedState();
  renderStatsView();
}

function openCheckinDrillVideo(id, ev) {
  if (ev) ev.stopPropagation();
  const d = TRAINING_DRILLS.find(x => x.id === id);
  if (d && d.videoId) openVideoModal(d.videoId, d.videoTitle, d.disciplineLabel, d.videoChannel);
}

function selectDailyCheckinMood() { /* ersetzt durch Fokus-Auswahl (v4.25.0) */ }

function renderDailyCheckinCard() {
  const card = document.getElementById('dailyCheckinCard');
  if (!card) return;
  const todayKey = localDateKey();
  const entry = dailyCheckins[todayKey];
  const hasPlan = entry && Array.isArray(entry.focusKeys);

  if (!checkinUi.editing && !hasPlan) {
    // Vorauswahl: letzte Einstellungen übernehmen
    const last = Object.values(dailyCheckins).filter(e => Array.isArray(e.focusKeys)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (last && !checkinUi.touched) {
      checkinUi.place = last.place || checkinUi.place;
      checkinUi.minutes = last.minutes || checkinUi.minutes;
      if (Array.isArray(last.focusKeys) && last.focusKeys.length) checkinUi.focus = last.focusKeys.slice();
    }
  }
  card.classList.toggle('checked-today', !!entry);

  // Kompakt: letzte Auswahl + „Training starten“, Formular erst über „Ändern“
  if (!hasPlan && !checkinUi.editing) {
    const place = CHECKIN_PLACES.find(p => p.key === checkinUi.place) || CHECKIN_PLACES[0];
    const focusChips = checkinUi.focus.map(k => CHECKIN_FOCUS.find(f => f.key === k)).filter(Boolean)
      .map(f => `<span class="md-home-chip">${f.icon} ${f.label}</span>`).join('');
    card.innerHTML = `
      <div class="md-home-row">
        <span class="md-today-icon"><span class="material-symbols-rounded filled">auto_awesome</span></span>
        <span class="md-today-text">
          <span class="md-today-label">Dein Tagestraining · +${XP_RULES.checkin} XP</span>
          <span class="md-today-title">Individuell für dich zusammengestellt</span>
        </span>
      </div>
      <div class="md-home-chips">
        ${focusChips}
        <span class="md-home-chip">${place.icon} ${place.label}</span>
        <span class="md-home-chip">${checkinUi.minutes} Min.</span>
        <button type="button" class="md-text-btn" style="height: 2rem;" onclick="editDailyCheckin()"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Ändern</span></button>
      </div>
      <button type="button" class="md-filled-btn" style="justify-content: center;" onclick="submitDailyCheckin()">
        <span class="material-symbols-rounded" style="font-size: 20px;">play_arrow</span>
        <span>Training starten</span>
      </button>`;
    return;
  }

  const header = `
    <div class="ck-head">
      <div style="display: flex; align-items: center; gap: 0.55rem;">
        <span class="material-symbols-rounded filled" style="color: var(--md-sys-color-primary); font-size: 22px;">today</span>
        <div>
          <h3 class="font-display" style="font-size: 1.02rem; font-weight: 800;">Trainings-Check-in</h3>
          <p style="font-size: 0.78rem; color: var(--md-sys-color-on-surface-variant);">${hasPlan && !checkinUi.editing ? 'Dein Trainingsplan für heute' : 'Fokus und Zeit wählen – dein Training wird zusammengestellt'}</p>
        </div>
      </div>
      <span class="md-assist-badge font-mono">${entry ? 'Heute erledigt · +25 XP' : 'Heute offen · +25 XP'}</span>
    </div>`;

  if (!hasPlan || checkinUi.editing) {
    if (hasPlan && checkinUi.editing && !checkinUi.loadedFromEntry) {
      checkinUi.focus = entry.focusKeys.slice();
      checkinUi.place = entry.place;
      checkinUi.minutes = entry.minutes;
      checkinUi.loadedFromEntry = true;
    }
    const chip = (sel, onclick, html) => `<button type="button" class="md-checkin-mood-btn ${sel ? 'selected' : ''}" onclick="${onclick}">${html}</button>`;
    card.innerHTML = header + `
      <div class="ck-q">
        <span class="ck-label">1. Worauf legst du heute den Fokus? <em>(bis zu 2)</em></span>
        <div class="ck-chips">${CHECKIN_FOCUS.map(f => chip(checkinUi.focus.includes(f.key), `checkinUi.touched=true;toggleCheckinFocus('${f.key}')`, `<span>${f.icon} ${f.label}</span>`)).join('')}</div>
      </div>
      <div class="ck-q">
        <span class="ck-label">2. Wo trainierst du?</span>
        <div class="ck-chips">${CHECKIN_PLACES.map(p => chip(checkinUi.place === p.key, `checkinUi.touched=true;setCheckinPlace('${p.key}')`, `<span>${p.icon} ${p.label}</span>`)).join('')}</div>
      </div>
      <div class="ck-q">
        <span class="ck-label">3. Wie lange willst du trainieren?</span>
        <div class="ck-chips">${CHECKIN_MINUTES.map(m => chip(checkinUi.minutes === m, `checkinUi.touched=true;setCheckinMinutes(${m})`, `<span>${m} Min.</span>`)).join('')}</div>
      </div>
      <div class="ck-actions">
        <button type="button" class="md-text-btn" onclick="checkinUi.loadedFromEntry=false;cancelEditDailyCheckin()">Abbrechen</button>
        <button type="button" class="md-filled-btn" onclick="checkinUi.loadedFromEntry=false;submitDailyCheckin()">
          <span class="material-symbols-rounded" style="font-size: 18px;">auto_awesome</span>
          <span>${hasPlan ? 'Plan neu erstellen' : 'Training zusammenstellen (+25 XP)'}</span>
        </button>
      </div>`;
    return;
  }

  if (!hasPlan) return;
  const plan = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle);
  const done = new Set(entry.done || []);
  const place = CHECKIN_PLACES.find(p => p.key === entry.place) || CHECKIN_PLACES[0];
  let t = 0;
  let balls = 0;
  const rows = plan.blocks.map((b, i) => {
    const start = t;
    t += b.min;
    const isOpen = checkinUi.open === i;
    const isDone = done.has(i);
    if (b.type === 'warmup') {
      return `
        <div class="ck-step ${isDone ? 'done' : ''} ${isOpen ? 'open' : ''}" onclick="toggleCheckinStep(${i})">
          <div class="ck-time">${start}–${t}′</div>
          <div class="ck-body">
            <div class="ck-title">${b.title}</div>
            <div class="ck-meta">${b.meta || 'Aufwärmen'} · ${b.min} Min.</div>
            ${isOpen ? `<ol class="ck-detail">${b.steps.map(s => `<li>${s}</li>`).join('')}</ol>
            ${b.gear && b.gear.length ? `<div class="ck-info"><strong>Material:</strong> ${mergeGear(b.gear).map(k => GOLF_GEAR[k].label).join(', ')}</div>` : ''}
            ${b.key ? `<button type="button" class="md-tonal-btn ck-video" onclick="openGolfWarmupVideo('${b.key}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` : ''}
          </div>
          <button type="button" class="ck-check" onclick="toggleCheckinBlockDone(${i}, event)" aria-label="Erledigt"><span class="material-symbols-rounded ${isDone ? 'filled' : ''}">${isDone ? 'check_circle' : 'radio_button_unchecked'}</span></button>
        </div>`;
    }
    const d = TRAINING_DRILLS.find(x => x.id === b.id);
    if (!d) return '';
    if (!b.repeat) balls += drillBalls(d);
    const tag = b.finisher ? '<span class="ck-tag">Abschluss-Test</span>' : b.repeat ? '<span class="ck-tag">2. Runde</span>' : b.extra ? '<span class="ck-tag">Ergänzung</span>' : '';
    return `
      <div class="ck-step ${isDone ? 'done' : ''} ${isOpen ? 'open' : ''}" onclick="toggleCheckinStep(${i})">
        <div class="ck-time">${start}–${t}′</div>
        <div class="ck-body">
          <div class="ck-title">${d.title} ${tag}</div>
          <div class="ck-meta">${d.disciplineLabel} · ${b.repeat ? `${b.min} Min.` : d.durationBalls}</div>
          ${isOpen ? `
            <ol class="ck-detail">${d.steps.map(s => `<li>${s}</li>`).join('')}</ol>
            <div class="ck-info"><strong>Material:</strong> ${d.setupMaterial}</div>
            <div class="ck-info"><strong>Ziel:</strong> ${d.successGoal}</div>
            ${d.videoId ? `<button type="button" class="md-tonal-btn ck-video" onclick="openCheckinDrillVideo('${d.id}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` : ''}
        </div>
        <button type="button" class="ck-check" onclick="toggleCheckinBlockDone(${i}, event)" aria-label="Erledigt"><span class="material-symbols-rounded ${isDone ? 'filled' : ''}">${isDone ? 'check_circle' : 'radio_button_unchecked'}</span></button>
      </div>`;
  }).join('');
  const doneCount = plan.blocks.filter((_, i) => done.has(i)).length;
  const pct = Math.round((doneCount / Math.max(1, plan.blocks.length)) * 100);

  card.innerHTML = header + `
    <div class="ck-summary">
      <div><strong>${checkinFocusLabel(entry.focusKeys)}</strong> · ${t} Min. · ${place.label}${balls ? ` · ca. ${balls} Bälle` : ''}</div>
      <div class="ck-progress"><div class="ck-progress-fill" style="width: ${pct}%;"></div></div>
      <div class="ck-progress-label">${doneCount} von ${plan.blocks.length} Blöcken erledigt${doneCount === plan.blocks.length ? ' – starkes Training! 💪' : ''}</div>
    </div>
    ${plan.notes.map(n => `<div class="ck-note">${n}</div>`).join('')}
    <div class="ck-steps">${rows}</div>
    <div class="ck-actions">
      <button type="button" class="md-text-btn" onclick="editDailyCheckin()"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Anpassen</span></button>
      <button type="button" class="md-tonal-btn" onclick="reshuffleTodayPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">shuffle</span><span>Neu mischen</span></button>
    </div>`;
}

function renderStatsView() {
  updateStatsMenuBadge();
  renderDailyCheckinCard();
  renderTodayShortcuts();
  renderPersonalBestsCard();

  // Render Gamification Level Hero & Steps
  const { totalXp, currentLvl, nextLvl, progressPct, xpRemaining } = computeGamificationState();
  const lvlIcon = document.getElementById('gamificationLevelIcon');
  const lvlBadge = document.getElementById('gamificationLevelBadge');
  const lvlXp = document.getElementById('gamificationTotalXp');
  const lvlTitle = document.getElementById('gamificationLevelTitle');
  const lvlDesc = document.getElementById('gamificationLevelDesc');
  const nextLbl = document.getElementById('gamificationNextLevelLabel');
  const xpToNext = document.getElementById('gamificationXpToNext');
  const xpBarFill = document.getElementById('gamificationXpBarFill');
  const stepsEl = document.getElementById('gamificationLevelSteps');

  if (lvlIcon) lvlIcon.textContent = currentLvl.icon;
  if (lvlBadge) lvlBadge.textContent = `Level ${currentLvl.level} / ${GAMIFICATION_LEVELS.length}`;
  if (lvlXp) lvlXp.textContent = `${totalXp} XP`;
  if (lvlTitle) lvlTitle.textContent = currentLvl.name;
  if (lvlDesc) lvlDesc.textContent = currentLvl.desc;
  if (xpBarFill) xpBarFill.style.width = `${progressPct}%`;

  const { breakdown } = computeGamificationState();
  const weeklyEl = document.getElementById('gamificationWeeklyGoal');
  if (weeklyEl) {
    const w = breakdown.weeklyState;
    const dots = Array.from({ length: w.target }, (_, i) => `<span class="md-weekly-dot ${i < w.currentWeekDays ? 'on' : ''}"></span>`).join('');
    weeklyEl.innerHTML = `
      <span class="material-symbols-rounded filled" style="font-size: 18px;">event_repeat</span>
      <span>Wochenziel: ${Math.min(w.currentWeekDays, w.target)}/${w.target} Trainingstage</span>
      <span class="md-weekly-dots">${dots}</span>
      <span style="opacity: 0.85;">${w.currentWeekDays >= w.target ? 'erreicht ✓' : `+${XP_RULES.weeklyGoal} XP`}</span>`;
  }
  const rulesEl = document.getElementById('statsXpRules');
  if (rulesEl) {
    const tiers = DRILL_MASTERY_TIERS.map(t => `${t.icon} ${t.days}`).join(' · ');
    const rows = [
      [`Drill trainiert (je Drill & Tag) +${XP_RULES.drillRep}`, breakdown.drills],
      [`Konstanz-Bonus (gleicher Drill innerhalb ${XP_RULES.consistencyWindowDays} Tagen) +${XP_RULES.drillConsistency}`, breakdown.consistency],
      [`Stufen-Bonus (${tiers} Tage) +${DRILL_MASTERY_TIERS.map(t => t.xp).join('/+')}`, breakdown.mastery],
      [`Wochenziel (${XP_RULES.weeklyGoalDays} Trainingstage) +${XP_RULES.weeklyGoal}`, breakdown.weekly],
      [`Trainings-Check-in (je Tag) +${XP_RULES.checkin}`, breakdown.checkin],
      [`Warm-up-Phase (je Tag) +${XP_RULES.warmupPhase}`, breakdown.warmup],
      [`Range-Checkliste komplett (je Tag) +${XP_RULES.checklistDay}`, breakdown.checklist],
      [`Challenge-Einheit (einmalig) +${XP_RULES.challenge}`, breakdown.challenge],
      [`Scratch-Säule (einmalig) +${XP_RULES.scratch}`, breakdown.scratch],
      [`Golfrunde gespielt (9 / 18 Loch) +${XP_RULES.round9}/+${XP_RULES.round18}`, breakdown.round]
    ];
    rulesEl.innerHTML = rows.map(([label, xp]) => `<div><span>${label}</span><strong class="font-mono">${xp} XP</strong></div>`).join('');
  }

  if (nextLbl && xpToNext) {
    if (nextLvl) {
      nextLbl.textContent = `Nächstes Level: ${nextLvl.name}`;
      xpToNext.textContent = `Noch ${xpRemaining} XP bis Level ${nextLvl.level}`;
    } else {
      nextLbl.textContent = 'Maximales Level erreicht!';
      xpToNext.textContent = 'Scratch-Legende (100%)';
    }
  }

  if (stepsEl) {
    stepsEl.innerHTML = GAMIFICATION_LEVELS.map(lvl => {
      const isUnlocked = totalXp >= lvl.minXp;
      const isCurrent = lvl.level === currentLvl.level;
      return `
        <div class="md-level-step-chip ${isUnlocked ? 'unlocked' : ''} ${isCurrent ? 'current' : ''}">
          <div style="display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; column-gap: 0.4rem;">
            <span class="font-mono" style="font-weight: 800; color: var(--md-sys-color-primary);">Lvl ${lvl.level}</span>
            <span class="font-mono" style="font-size: 0.65rem; opacity: 0.8;">${lvl.minXp} XP</span>
          </div>
          <div style="overflow-wrap: anywhere; line-height: 1.25;">${lvl.name}</div>
        </div>
      `;
    }).join('');
  }

  // Render Unlockable Achievements
  const achievements = getGamificationAchievements();
  const earnedCount = achievements.filter(a => a.earned).length;
  const achBadge = document.getElementById('statsBadgesCountBadge');
  const achGrid = document.getElementById('statsAchievementsGrid');
  if (achBadge) achBadge.textContent = `${earnedCount} / ${achievements.length} Abzeichen`;
  if (achGrid) {
    achGrid.innerHTML = achievements.map(a => `
      <div class="md-achievement-tile ${a.earned ? 'earned' : ''}">
        <div class="md-kpi-icon-circle" style="${a.earned ? '' : 'background-color: var(--md-sys-color-surface-container-highest); color: var(--md-sys-color-on-surface-variant);'}">
          <span class="material-symbols-rounded ${a.earned ? 'filled' : ''}">${a.earned ? a.icon : 'lock'}</span>
        </div>
        <div>
          <div style="font-weight: 800; font-size: 0.83rem;">${a.title}</div>
          <div style="font-size: 0.74rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.1rem; line-height: 1.35;">${a.desc}</div>
        </div>
      </div>
    `).join('');
  }

  const { totalModules, doneModules } = computeOverallModules();
  const overallPct = totalModules ? Math.min(100, Math.round((doneModules / totalModules) * 100)) : 0;
  const { activeDays, streak } = computeActivityStreakAndDays();
  const estMinutes = activityLog.reduce((sum, item) => sum + (item.minutes || 10), 0);

  document.getElementById('statTotalActions').textContent = `${activityLog.length} Meilensteine`;
  document.getElementById('statActiveDays').textContent = `${activeDays} Tage (${streak} Serie)`;
  document.getElementById('statOverallPct').textContent = `${overallPct} % (${doneModules}/${totalModules})`;
  document.getElementById('statEstMinutes').textContent = estMinutes >= 60
    ? `${Math.floor(estMinutes / 60)} Std. ${estMinutes % 60} Min.`
    : `${estMinutes} Min.`;

  // „Bericht kopieren“ erst anbieten, wenn es etwas zu berichten gibt
  document.getElementById('statsReportActions')?.classList.toggle('hidden', activityLog.length === 0);
  const firstBadge = document.getElementById('statsFirstActiveBadge');
  if (firstBadge) {
    if (activityLog.length > 0) {
      const oldest = activityLog[activityLog.length - 1];
      firstBadge.textContent = `Erste Aktivität: ${formatTimelineTimestamp(oldest.timestamp).split(' · ')[0]}`;
    } else {
      firstBadge.textContent = 'Noch keine Aktivitäten erfasst';
    }
  }

  // 1. 14-Day Bar Chart
  const days14 = [];
  const countByDay = new Map();
  activityLog.forEach(item => {
    const key = localDateKey(item.timestamp);
    if (key) countByDay.set(key, (countByDay.get(key) || 0) + 1);
  });

  let sum14 = 0;
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = localDateKey(d);
    const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    const count = countByDay.get(iso) || 0;
    sum14 += count;
    days14.push({ iso, label, count });
  }

  const badge14 = document.getElementById('stats14DaySumBadge');
  if (badge14) badge14.textContent = `${sum14} in 14 Tagen`;

  const chartEl = document.getElementById('stats14DayChartSvg');
  if (chartEl) {
    const maxVal = Math.max(3, ...days14.map(x => x.count));
    const bars = days14.map((d, idx) => {
      const x = 18 + idx * 32;
      const barH = d.count > 0 ? Math.max(3, Math.round((d.count / maxVal) * 96)) : 2;
      const y = 122 - barH;
      const fill = d.count > 0 ? 'var(--svg-turf-stroke)' : 'var(--svg-line-dashed)';
      return `
        <g>
          <rect x="${x}" y="${y}" width="20" height="${barH}" rx="5" fill="${fill}" opacity="${d.count > 0 ? '0.92' : '0.45'}" />
          ${d.count > 0 ? `<text x="${x + 10}" y="${y - 5}" text-anchor="middle" fill="var(--svg-text-main)" font-size="9.5" font-weight="800">${d.count}</text>` : ''}
          <text x="${x + 10}" y="138" text-anchor="middle" fill="var(--svg-text-sub)" font-size="8.2" font-weight="600">${idx % 2 === 0 || idx === 13 ? d.label : ''}</text>
        </g>
      `;
    }).join('');

    chartEl.innerHTML = `
      <svg viewBox="0 0 480 152" role="img" aria-label="14-Tage Aktivitätsverlauf">
        <line x1="14" y1="122" x2="466" y2="122" stroke="var(--svg-line-muted)" stroke-width="1.3" />
        ${bars}
      </svg>
    `;
  }

  // 2. Module Progress Breakdown
  const moduleRows = [
    { label: challengeStatus === 'none' ? 'Challenge (keine aktiv)' : challengeDisplayName(), done: completedChallengeDays.size, total: challengeTotal(), color: '#0B7A43', tab: 'challenge' },
    { label: 'Trainings-Drills (mind. 1× trainiert)', done: completedDrills.size, total: TRAINING_DRILLS.length, color: '#2F6FED', tab: 'drills' },
    { label: 'Drills auf 🥉 Bronze oder höher', done: TRAINING_DRILLS.filter(d => drillMastery(d.id).tier).length, total: TRAINING_DRILLS.length, color: '#B7791F', tab: 'drills' },
    { label: 'Scratch (HCP 0) Säulen', done: masteredScratchPillars.size, total: SCRATCH_PILLARS.length, color: '#E08A00', tab: 'scratch' },
    { label: 'Warm-up Routinen (Phasen)', done: completedPhases.size, total: WARMUP_PHASE_TOTAL, color: '#138A8A', tab: 'warmup' },
    { label: 'Driving-Range Checkliste (heute)', done: checklistIdsOn().size, total: CHECKLIST_ITEMS.length, color: '#56615A', tab: null }
  ];

  const modEl = document.getElementById('statsModuleBreakdown');
  if (modEl) {
    modEl.innerHTML = moduleRows.map(m => {
      const pct = Math.min(100, Math.round((m.done / m.total) * 100));
      return `
        <div style="display: flex; flex-direction: column; gap: 0.3rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.82rem;">
            <span style="font-weight: 700;">${m.label}</span>
            <span class="font-mono" style="font-weight: 700; color: var(--md-sys-color-primary);">${m.done} / ${m.total} (${pct}%)</span>
          </div>
          <div class="md-progress-track">
            <div class="md-progress-fill" style="width: ${pct}%; background-color: ${m.color};"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // 3. Discipline Focus Breakdown
  const discGroups = [
    { key: 'driver', label: 'Driver & Abschlag' },
    { key: 'irons', label: 'Eisenschläge' },
    { key: 'wedges', label: 'Wedges & Kurzspiel' },
    { key: 'putting', label: 'Putten & Grün' },
    { key: 'basics', label: 'Setup & Griff' },
    { key: 'shaping', label: 'Draw & Fade' },
    { key: 'indoor', label: 'Winter & Indoor' }
  ];

  const discEl = document.getElementById('statsDisciplineBreakdown');
  if (discEl) {
    discEl.innerHTML = discGroups.map(g => {
      const allInCat = TRAINING_DRILLS.filter(d => d.discipline === g.key);
      const doneInCat = allInCat.filter(d => completedDrills.has(d.id)).length;
      const repsInCat = allInCat.reduce((sum, d) => sum + repDates('drill', d.id).length, 0);
      const pct = allInCat.length > 0 ? Math.round((doneInCat / allInCat.length) * 100) : 0;
      return `
        <div style="display: flex; flex-direction: column; gap: 0.25rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.8rem;">
            <span style="font-weight: 600;">${g.label}</span>
            <span class="font-mono" style="font-size: 0.75rem; color: var(--md-sys-color-on-surface-variant);">${doneInCat} / ${allInCat.length} Drills · ${repsInCat}× trainiert</span>
          </div>
          <div class="md-progress-track" style="height: 0.42rem;">
            <div class="md-progress-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // 4. Chronological Activity Timeline
  const nowMs = Date.now();
  const filteredLog = activityLog.filter(item => {
    if (currentStatsRange === 'all') return true;
    const daysLimit = parseInt(currentStatsRange, 10);
    const itemMs = new Date(item.timestamp).getTime();
    if (Number.isNaN(itemMs)) return true;
    return (nowMs - itemMs) <= daysLimit * 86400000;
  });

  const listEl = document.getElementById('statsTimelineList');
  if (listEl) {
    if (filteredLog.length === 0) {
      listEl.innerHTML = `
        <div style="background-color: var(--md-sys-color-surface-container); border-radius: 1rem; padding: 1.25rem; text-align: center; font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant);">
          <strong>Noch keine Einträge in diesem Zeitraum.</strong><br/>
          Hake einen Drill, eine Challenge-Einheit, eine Scratch-Säule oder einen Checklisten-Punkt ab – dein Zeitverlauf füllt sich dann automatisch!
        </div>
      `;
    } else {
      const catMeta = {
        challenge: { icon: 'calendar_month', label: 'Challenge' },
        drill: { icon: 'play_circle', label: 'Trainings-Drill' },
        scratch: { icon: 'emoji_events', label: 'Scratch (HCP 0)' },
        warmup: { icon: 'timer', label: 'Warm-up' },
        checklist: { icon: 'fact_check', label: 'Checkliste' },
        checkin: { icon: 'today', label: 'Tages-Check-in' },
        round: { icon: 'golf_course', label: 'Golfrunde' }
      };

      listEl.innerHTML = filteredLog.map(item => {
        const meta = catMeta[item.category] || { icon: 'check_circle', label: 'Aktivität' };
        return `
          <div class="md-timeline-item cat-${item.category}">
            <span class="material-symbols-rounded filled" style="font-size: 20px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">${meta.icon}</span>
            <div style="flex: 1; min-width: 0;">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; flex-wrap: wrap;">
                <span style="font-size: 0.7rem; font-weight: 700; color: var(--md-sys-color-primary);">${meta.label}</span>
                <span class="font-mono" style="font-size: 0.7rem; color: var(--md-sys-color-on-surface-variant);">${formatTimelineTimestamp(item.timestamp)}</span>
              </div>
              <div style="font-weight: 700; font-size: 0.86rem; margin-top: 0.1rem;">${item.title}</div>
              <div style="font-size: 0.78rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.1rem;">${item.detail}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

function openChecklistDrawer() {
  closeToolsDropdown();
  renderChecklistItems();
  document.getElementById('checklistDrawer')?.classList.add('open');
}

function closeChecklistDrawer() {
  document.getElementById('checklistDrawer')?.classList.remove('open');
}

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

// „v4.27.1“ -> „v4.27“: kleine Korrektur-Updates lösen den Dialog nicht aus
function getMinorVersion(v) {
  return String(v || '').split('.').slice(0, 2).join('.');
}

// Der Dialog erscheint einmal pro größerem Update (z. B. v4.27, v4.28), nicht beim allerersten Start
// und nicht für kleine Korrekturen. Wer früher „Nicht mehr anzeigen“ gewählt hat, sieht ihn nicht mehr.
function openChallengePromoModal() {
  try {
    if (localStorage.getItem('gpg_hide_whatsnew_v415') === '1') return;
    const seen = localStorage.getItem('gpg_whatsnew_seen');
    if (!seen) {
      // Neue Nutzer brauchen keine Liste von Änderungen
      localStorage.setItem('gpg_whatsnew_seen', APP_VERSION);
      return;
    }
    if (getMinorVersion(seen) === getMinorVersion(APP_VERSION)) return;
  } catch (e) {}
  const versionLabel = document.getElementById('promoVersionLabel');
  if (versionLabel) versionLabel.textContent = APP_VERSION;
  const badgeCount = document.getElementById('promoBadgeCount');
  if (badgeCount) badgeCount.textContent = String(getGamificationAchievements().length);
  document.getElementById('challengePromoModal')?.classList.add('open');
}

function closeChallengePromoModal() {
  try { localStorage.setItem('gpg_whatsnew_seen', APP_VERSION); } catch (e) {}
  document.getElementById('challengePromoModal')?.classList.remove('open');
}

function startChallengeFromPromo() {
  closeChallengePromoModal();
  switchMainTab('stats');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeToolsDropdown();
    closeChecklistDrawer();
    closeVideoModal();
    closeChangelogModal();
    closeChallengePromoModal();
  }
});

window.addEventListener('resize', () => {
  if (currentMainTab === 'video') { fitSwingViewportToVideo(); drawSwingOverlayCanvas(); }
});

/* ========================================================================
   INITIALIZE APP ON LOAD
   ======================================================================== */
window.addEventListener('DOMContentLoaded', () => {
  loadPersistedState();
  updateChecklistBadges();
  updateChallengeMenuBadge();
  updateStatsMenuBadge();
  mentalQuoteIdx = Math.floor(Math.random() * MENTAL_QUOTES.length);
  renderMentalQuote(false);
  renderClubView();
  setComparator(2);
  switchMainTab('stats');
  setTimeout(openChallengePromoModal, 350);
  window.addEventListener('load', registerServiceWorker);
});
