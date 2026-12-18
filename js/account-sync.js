/* Konto & Geräte-Abgleich (v4.176.0): Anmelden mit E-Mail und Passwort (Supabase Auth), danach sehen alle
   Geräte mit demselben Konto denselben Stand. Freiwillig – ohne Konto bleibt alles auf dem Gerät.
   Nutzt dasselbe Supabase-Projekt wie der gemeinsame Cup (CUP_CONFIG aus data/cup-config.js);
   die Datenbank-Seite steht in supabase/account.sql.

   Abgeglichen wird der Inhalt der Backup-Datei (buildStateSnapshot, Hell/Dunkel, Hauptfarbe) plus ein paar
   weitere Einträge (ACCOUNT_EXTRA_KEYS, z. B. Coach und Cups). Nicht abgeglichen werden Fotos, Videos und
   Einstellungen, die zu einem Gerät gehören (GPS, Backup-Erinnerung, Timer).

   Ablauf: Jede Speicherung markiert den Stand als geändert („dirty“) und lädt ihn kurz danach hoch.
   Beim Start und beim Zurückkehren in die App wird verglichen:
   - Cloud unverändert seit dem letzten Abgleich → eigene Änderungen hochladen (falls es welche gibt).
   - Cloud neuer, hier nichts geändert → Cloud-Stand übernehmen und die App neu laden.
   - Beide geändert (oder erste Anmeldung auf einem Gerät mit Daten) → nachfragen, welcher Stand bleibt.
   Der Server überschreibt nie einen Stand, den das Gerät nicht kannte (state_save mit p_base). */

const ACCOUNT_STORE_KEY = 'gpg_account';
const ACCOUNT_EXTRA_KEYS = [
  'gpg_coach', 'gpg_cup', 'gpg_chal_gear', 'gpg_chal_steps', 'gpg_setup_check',
  'gpg_session_minutes', 'gpg_whatsnew_seen', 'gpt-success-sound', 'gpt-warmup-signal',
  'gpg_fo',   // Freunde (v4.177.0): gesehene Anfragen, geschickte und übernommene Runden
  'gpg_entry_quick',   // Loch-Eingabe: „Für Coach & Statistik“ offen/zu (v4.188.0, v4.194.0)
  'gpg_tee_best'   // Abschlag aufs Logo: weitester Drive (v4.233.0)
];
const ACCOUNT_PUSH_DELAY_MS = 3000;
const ACCOUNT_PULL_GAP_MS = 60 * 1000;
const ACCOUNT_MAX_BYTES = 4.5 * 1024 * 1024;
const ACCOUNT_MIN_PASSWORD = 8;

/* ---------- Reine Funktionen (getestet) ---------- */

// 32-bit FNV-1a als Hex – erkennt, ob sich der Inhalt seit dem letzten Abgleich wirklich geändert hat
function accountHash(str) {
  let h = 0x811c9dc5;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// Der Teil des Stands, der zählt (ohne Zeitstempel und App-Version)
function accountContentHash(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  return accountHash(JSON.stringify([p.data || null, p.theme || '', p.accent || '', p.extra || {}]));
}

/* Cups: Mitgliedschaften, Namen und gesendete Runden wandern mit, die zwischengespeicherte Tabelle nicht –
   die lädt jedes Gerät selbst. Sonst würde jedes „Aktualisieren“ im Cup einen neuen Stand erzeugen. */
function accountStripCupStore(raw) {
  let s;
  try { s = JSON.parse(raw); } catch (e) { return raw; }
  if (!s || typeof s !== 'object' || !Array.isArray(s.cups)) return raw;
  return JSON.stringify({ ...s, cups: s.cups.map(c => (c && typeof c === 'object' ? { ...c, entries: [], syncedAt: null } : c)) });
}

function accountCleanEmail(v) {
  return String(v || '').trim().toLowerCase().slice(0, 200);
}

function accountValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(accountCleanEmail(v));
}

// Gibt den Grund zurück oder '' wenn alles passt
function accountCredentialProblem(email, password, isSignup) {
  if (!accountValidEmail(email)) return 'Bitte eine gültige E-Mail-Adresse eingeben.';
  const pw = String(password || '');
  if (!pw) return 'Bitte das Passwort eingeben.';
  if (isSignup && pw.length < ACCOUNT_MIN_PASSWORD) return `Das Passwort braucht mindestens ${ACCOUNT_MIN_PASSWORD} Zeichen.`;
  return '';
}

// Fehlermeldung von Supabase Auth bzw. der Datenbank → verständlicher Satz
function accountErrorText(err) {
  const code = String((err && (err.code || err.error_code)) || '');
  const msg = String((err && (err.message || err.msg || err.error_description)) || '').toLowerCase();
  const status = Number(err && err.status) || 0;
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'E-Mail oder Passwort stimmt nicht.';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered')) return 'Für diese E-Mail gibt es schon ein Konto – bitte anmelden.';
  if (code === 'weak_password' || msg.includes('password should')) return `Das Passwort ist zu schwach. Nimm mindestens ${ACCOUNT_MIN_PASSWORD} Zeichen.`;
  if (code === 'email_address_invalid' || msg.includes('email address') && msg.includes('invalid')) return 'Diese E-Mail-Adresse wird nicht angenommen.';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'Die E-Mail ist noch nicht bestätigt. In Supabase muss „Confirm email“ ausgeschaltet sein (siehe supabase/SETUP.md).';
  if (code === 'signup_disabled' || msg.includes('signups not allowed')) return 'Neue Konten sind im Supabase-Projekt gerade abgeschaltet.';
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || status === 429) return 'Zu viele Versuche. Bitte in ein paar Minuten nochmal.';
  if (code === 'same_password') return 'Das neue Passwort ist dasselbe wie das alte.';
  if (msg.includes('too large')) return 'Deine Daten sind zu groß für den Abgleich.';
  if (msg.includes('could not find the function') || code === 'PGRST202') return 'Der Abgleich ist im Supabase-Projekt noch nicht eingerichtet (supabase/account.sql ausführen).';
  if (err && err.offline) return 'Keine Verbindung. Wird nachgeholt, sobald du online bist.';
  return 'Das hat nicht geklappt. Bitte später nochmal versuchen.';
}

/* Runden-Eingang (v4.215.0): Das Garmin-Skript legt Runden im Konto ab (supabase/import.sql), die App übernimmt
   sie beim Abgleich wie eine Runden-Datei. → { payload: Runden-Datei | null, ids: alle erledigten Einträge } */
function accountInboxPayload(rows) {
  const ids = [];
  const rounds = [];
  (Array.isArray(rows) ? rows : []).forEach(row => {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string') return;
    ids.push(row.id);
    const p = row.payload;
    if (!p || typeof p !== 'object' || p.app !== 'golf-pocket-trainer' || !Array.isArray(p.rounds)) return;
    p.rounds.forEach(r => { if (r && typeof r === 'object') rounds.push(r); });
  });
  return { payload: rounds.length ? { app: 'golf-pocket-trainer', kind: 'rounds', rounds } : null, ids };
}

// Grobe Gerätebezeichnung für „zuletzt gespeichert auf …“
function accountDeviceLabel(ua) {
  const s = String(ua || '');
  if (/iPad/.test(s)) return 'iPad';
  if (/iPhone|iPod/.test(s)) return 'iPhone';
  if (/Android/.test(s)) return /Mobile/.test(s) ? 'Android-Handy' : 'Android-Tablet';
  if (/Macintosh|Mac OS X/.test(s)) return navigatorTouch(s) ? 'iPad' : 'Mac';
  if (/Windows/.test(s)) return 'Windows-PC';
  if (/Linux/.test(s)) return 'Linux-PC';
  return 'Gerät';
}
// iPadOS meldet sich als Mac; nur im Browser über die Touch-Punkte erkennbar
function navigatorTouch() {
  return typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
}

// Hat dieses Gerät eigene Daten, die bei einer ersten Anmeldung nicht einfach überschrieben werden dürfen?
function accountSnapshotHasData(snap) {
  const d = snap && typeof snap === 'object' ? snap : {};
  const len = v => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 0);
  return len(d.rounds) > 0 || len(d.activityLog) > 0 || len(d.friends) > 0 || len(d.shots) > 0
    || len(d.plans) > 0 || len(d.courses) > 0 || len(d.repLog) > 0 || len(d.challengeDays) > 0
    || len(d.dailyCheckins) > 0 || (d.hcp !== null && d.hcp !== undefined) || d.bagDefault === false
    || !!(d.profile && typeof d.profile === 'object' && String(d.profile.n || '').trim());
}

/* Was tun nach dem Vergleich mit der Cloud?
   meta: { at: Cloud-Zeitpunkt des letzten Abgleichs | null, dirty: hier geändert }
   info: { at } vom Server oder null (noch kein Cloud-Stand)
   → 'idle' | 'push' | 'pull' | 'ask' */
function accountSyncDecision(meta, info, hasLocalData) {
  const m = meta || {};
  if (!info || !info.at) return 'push';
  if (m.at && info.at === m.at) return m.dirty ? 'push' : 'idle';
  if (m.at) return m.dirty ? 'ask' : 'pull';
  // Erste Anmeldung auf diesem Gerät, in der Cloud liegt schon ein Stand
  return hasLocalData ? 'ask' : 'pull';
}

function accountSanitizeMeta(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  return {
    uid: str(s.uid, 64),
    email: str(s.email, 200),
    access: str(s.access, 4000),
    refresh: str(s.refresh, 400),
    exp: Number.isFinite(Number(s.exp)) ? Number(s.exp) : 0,
    at: str(s.at, 64) || null,
    hash: str(s.hash, 16),
    dirty: s.dirty === true,
    conflict: s.conflict === true,
    syncedAt: str(s.syncedAt, 40),
    device: str(s.device, 40),
    hintSnz: /^\d{4}-\d{2}-\d{2}$/.test(s.hintSnz) ? s.hintSnz : '',
    hintNo: Number.isInteger(s.hintNo) && s.hintNo > 0 ? Math.min(s.hintNo, 99) : 0
  };
}

/* Hinweis auf „Heute“ für alle ohne Konto: gelegentlich, mit wechselnden Vorteilen.
   Nach „Nicht jetzt“ erst nach 14, dann 30, dann 60 Tagen wieder. */
const ACCOUNT_HINTS = [
  { icon: 'devices', title: 'Dein Stand auf allen Geräten', sub: 'Mit einem Konto siehst du Runden, Trainings und Statistik auf Handy, Tablet und Computer – immer gleich.' },
  { icon: 'shield', title: 'Nichts geht verloren', sub: 'Handy weg oder neu? Mit einem Konto meldest du dich an und alles ist wieder da – ganz ohne Backup-Datei.' },
  { icon: 'group', title: 'Golffreunde finden', sub: 'Mit einem Konto findest du Freunde über ihren Spielernamen – Handicap und Profilbild kommen automatisch.' },
  { icon: 'sports_golf', title: 'Runden mit Freunden teilen', sub: 'Gemeinsam gespielt? Mit einem Konto landet die Runde auch bei deinen Mitspielern – und zum Cup lädst du mit einem Tipp ein.' }
];
const ACCOUNT_HINT_SNOOZE_DAYS = [14, 30, 60];
const ACCOUNT_HINT_GRACE_DAYS = 3;

function accountAddDays(day, n) {
  const [y, m, d] = String(day).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// ctx: { configured, signedIn, hasData, since: erster Tag mit der App ('YYYY-MM-DD' | '') }
function accountHintDue(meta, today, ctx) {
  const m = meta || {};
  const c = ctx || {};
  if (!c.configured || c.signedIn || !c.hasData) return false;
  // Wer hier schon ein Konto hatte (abgemeldet), bekommt keine Werbung dafür
  if (m.uid) return false;
  if (c.since && String(today) < accountAddDays(c.since, ACCOUNT_HINT_GRACE_DAYS)) return false;
  return !m.hintSnz || String(today) >= m.hintSnz;
}

function accountHintSnooze(no, today) {
  const n = Math.max(0, Number(no) || 0);
  return accountAddDays(today, ACCOUNT_HINT_SNOOZE_DAYS[Math.min(n, ACCOUNT_HINT_SNOOZE_DAYS.length - 1)]);
}

// Jedes Mal ein anderer Vorteil
function accountHintPick(no) {
  const n = Math.max(0, Number(no) || 0);
  return ACCOUNT_HINTS[n % ACCOUNT_HINTS.length];
}

// Zusatz für Nachfragen vor dem Löschen oder Ersetzen (v4.185.0): Mit Konto geht die Änderung kurz
// danach auf alle Geräte – das soll vorher dastehen.
const ACCOUNT_ALL_DEVICES_NOTE = 'Du bist mit deinem Konto angemeldet: Das gilt dann auch auf deinen anderen Geräten.';

function accountAllDevicesNote(signedIn) {
  return signedIn ? `\n\n${ACCOUNT_ALL_DEVICES_NOTE}` : '';
}

/* ---------- App-Teil (Browser) ---------- */

let accountMeta = null;
const accountUi = { mode: 'signin', busy: false, error: '', info: '', pwForm: false, remote: null, offline: false, expired: false };
let accountPushTimer = null;
let accountApplying = false;
let accountReloading = false;
let accountRunning = null;
let accountLastPull = 0;

function accountConfigured() {
  return typeof cupConfigured === 'function' && cupConfigured();
}

function loadAccountMeta() {
  if (accountMeta) return accountMeta;
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(ACCOUNT_STORE_KEY) || 'null'); } catch (e) { raw = null; }
  accountMeta = accountSanitizeMeta(raw);
  if (!accountMeta.device) accountMeta.device = accountDeviceLabel(typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return accountMeta;
}

function saveAccountMeta() {
  try { localStorage.setItem(ACCOUNT_STORE_KEY, JSON.stringify(loadAccountMeta())); } catch (e) { /* voll */ }
}

function accountSignedIn() {
  const m = loadAccountMeta();
  return !!(m.uid && m.refresh);
}

function accountBase() {
  return String(CUP_CONFIG.url).replace(/\/+$/, '');
}

async function accountRequest(path, { method = 'POST', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json', apikey: CUP_CONFIG.key };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${accountBase()}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) {
    const err = new Error('offline');
    err.offline = true;
    throw err;
  }
  let json = null;
  try { json = await res.json(); } catch (e) { json = null; }
  if (!res.ok) {
    const err = new Error((json && (json.msg || json.message || json.error_description)) || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = json && (json.error_code || json.code || json.error) || '';
    throw err;
  }
  return json;
}

// Antwort von Supabase Auth (Anmeldung, Registrierung, Erneuerung) übernehmen
function accountTakeSession(s) {
  if (!s || !s.access_token || !s.refresh_token || !s.user) return false;
  const m = loadAccountMeta();
  if (m.uid && m.uid !== s.user.id) {
    // Anderes Konto als zuletzt auf diesem Gerät: Abgleich beginnt neu
    m.at = null; m.hash = ''; m.conflict = false; m.syncedAt = '';
  }
  m.uid = s.user.id;
  m.email = accountCleanEmail(s.user.email || m.email);
  m.access = s.access_token;
  m.refresh = s.refresh_token;
  m.exp = Number(s.expires_at) || Math.floor(Date.now() / 1000) + (Number(s.expires_in) || 3600);
  accountUi.expired = false;
  saveAccountMeta();
  return true;
}

async function accountToken() {
  const m = loadAccountMeta();
  if (!m.refresh) throw Object.assign(new Error('signed out'), { status: 401 });
  if (m.access && m.exp - 60 > Date.now() / 1000) return m.access;
  try {
    const s = await accountRequest('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: m.refresh } });
    accountTakeSession(s);
  } catch (e) {
    if (!e.offline && (e.status === 400 || e.status === 401 || e.status === 403)) accountSessionLost();
    throw e;
  }
  return loadAccountMeta().access;
}

// Anmeldung abgelaufen (z. B. Passwort auf einem anderen Gerät geändert): Daten bleiben, neu anmelden
function accountSessionLost() {
  const m = loadAccountMeta();
  m.access = ''; m.refresh = ''; m.exp = 0;
  saveAccountMeta();
  accountUi.expired = true;
  accountUpdateMenu();
  accountRerender();
}

async function accountRpc(fn, args) {
  let token = await accountToken();
  try {
    return await accountRequest(`/rest/v1/rpc/${fn}`, { body: args || {}, token });
  } catch (e) {
    if (e.status !== 401) throw e;
    // Token kurz vor Ablauf ungültig geworden: einmal erneuern und wiederholen
    loadAccountMeta().exp = 0;
    token = await accountToken();
    return accountRequest(`/rest/v1/rpc/${fn}`, { body: args || {}, token });
  }
}

function accountReadExtras() {
  const out = {};
  ACCOUNT_EXTRA_KEYS.forEach(k => {
    try {
      const v = localStorage.getItem(k);
      if (v !== null) out[k] = k === 'gpg_cup' ? accountStripCupStore(v) : v;
    } catch (e) { /* ignorieren */ }
  });
  return out;
}

function accountBuildPayload() {
  return {
    app: 'golf-pocket-trainer',
    schema: STORAGE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
    accent: typeof currentThemeKey === 'function' ? currentThemeKey() : 'fairway',
    data: buildStateSnapshot(),
    extra: accountReadExtras()
  };
}

// Wird von savePersistedState (und Hell/Dunkel, Hauptfarbe) nach jeder Speicherung aufgerufen
function accountNoteChange() {
  if (accountApplying || !accountConfigured() || !accountSignedIn()) return;
  const m = loadAccountMeta();
  if (!m.dirty) { m.dirty = true; saveAccountMeta(); }
  clearTimeout(accountPushTimer);
  accountPushTimer = setTimeout(() => accountSync({ quiet: true }), ACCOUNT_PUSH_DELAY_MS);
}

async function accountPush(base, force) {
  const m = loadAccountMeta();
  const payload = accountBuildPayload();
  const hash = accountContentHash(payload);
  // Nichts Neues seit dem letzten Abgleich (z. B. nur neu gespeichert, ohne Änderung)
  if (!force && base && base === m.at && hash === m.hash) {
    m.dirty = false;
    saveAccountMeta();
    return 'same';
  }
  const text = JSON.stringify(payload);
  if (text.length > ACCOUNT_MAX_BYTES) throw new Error('too large');
  const res = await accountRpc('state_save', { p_data: payload, p_base: base || null, p_device: m.device, p_force: !!force });
  if (res && res.conflict) return 'conflict';
  m.at = res.at;
  m.hash = hash;
  m.dirty = false;
  m.conflict = false;
  m.syncedAt = new Date().toISOString();
  saveAccountMeta();
  return 'saved';
}

// Cloud-Stand übernehmen und die App neu laden (wie beim Wiederherstellen eines Backups)
async function accountPull() {
  const row = await accountRpc('state_get', {});
  if (!row || !row.data) return false;
  const payload = row.data;
  const problem = validateBackupPayload(payload);
  if (problem) throw new Error(problem);
  accountApplying = true;
  try {
    applyStateSnapshot(payload.data);
    if (payload.theme === 'dark' || payload.theme === 'light') applyTheme(payload.theme, true);
    if (typeof payload.accent === 'string' && typeof applyColorTheme === 'function') applyColorTheme(payload.accent, true);
    if (payload.extra && typeof payload.extra === 'object') {
      ACCOUNT_EXTRA_KEYS.forEach(k => {
        try {
          if (typeof payload.extra[k] === 'string') localStorage.setItem(k, payload.extra[k]);
          else localStorage.removeItem(k);
        } catch (e) { /* ignorieren */ }
      });
    }
    if (!savePersistedState()) throw new Error('Speicher nicht verfügbar.');
  } finally {
    accountApplying = false;
  }
  const m = loadAccountMeta();
  m.at = row.at;
  m.hash = accountContentHash(payload);
  m.dirty = false;
  m.conflict = false;
  m.syncedAt = new Date().toISOString();
  saveAccountMeta();
  clearTimeout(accountPushTimer);
  accountReloading = true;
  showToast(`Stand vom ${row.device || 'anderen Gerät'} geladen. App lädt neu …`);
  setTimeout(() => location.reload(), 900);
  return true;
}

/* Abgleich. opts.quiet: keine Meldung bei Erfolg; opts.force: 'cloud' | 'device' beim Auflösen eines Konflikts */
function accountSync(opts) {
  if (!accountConfigured() || !accountSignedIn()) return Promise.resolve();
  if (accountRunning) return accountRunning;
  accountRunning = accountSyncRun(opts || {}).finally(() => { accountRunning = null; accountRerender(); });
  return accountRunning;
}

async function accountSyncRun(opts) {
  const m = loadAccountMeta();
  accountUi.busy = true;
  accountUi.error = '';
  accountRerender();
  try {
    if (opts.force === 'cloud') { await accountPull(); return; }
    if (opts.force === 'device') {
      await accountPush(null, true);
      if (!opts.quiet) showToast('Stand dieses Geräts gespeichert – die anderen Geräte übernehmen ihn.');
      return;
    }
    // Ein offener Konflikt wartet auf die Entscheidung – bis dahin nichts hochladen
    if (m.conflict) return;
    for (let attempt = 0; attempt < 2; attempt++) {
      const info = await accountRpc('state_info', {});
      accountUi.remote = info;
      accountLastPull = Date.now();
      // Auch Änderungen, die nicht über savePersistedState liefen (oder während du abgemeldet warst), zählen
      if (!m.dirty && m.hash && accountContentHash(accountBuildPayload()) !== m.hash) { m.dirty = true; saveAccountMeta(); }
      const decision = accountSyncDecision(m, info, accountSnapshotHasData(buildStateSnapshot()));
      if (decision === 'idle') break;
      if (decision === 'pull') { await accountPull(); return; }
      if (decision === 'ask') {
        const choice = accountAskConflict(info);
        if (choice === 'cloud') await accountPull();
        else if (choice === 'device') { await accountPush(null, true); showToast('Stand dieses Geräts gespeichert – die anderen Geräte übernehmen ihn.'); }
        return;
      }
      const res = await accountPush(info && info.at ? m.at : null, false);
      if (res !== 'conflict') break;
      // In der Zwischenzeit hat ein anderes Gerät gespeichert: neu vergleichen
    }
    accountUi.offline = false;
    if (!opts.quiet) showToast('Alles abgeglichen.');
    if (typeof foAfterSync === 'function') foAfterSync();
    accountImportInbox();
  } catch (e) {
    accountUi.offline = !!e.offline;
    if (!e.offline && accountSignedIn()) {
      accountUi.error = accountErrorText(e);
      if (!opts.quiet) showToast(accountUi.error, 5000);
    } else if (!opts.quiet && e.offline) {
      showToast(accountErrorText(e), 4000);
    }
  } finally {
    accountUi.busy = false;
  }
}

// Nach einem Abgleich: wartende Runden aus dem Eingang übernehmen und dort löschen
let accountInboxRunning = false;
async function accountImportInbox() {
  if (accountInboxRunning || accountReloading || typeof importScoredRounds !== 'function') return;
  accountInboxRunning = true;
  try {
    const { payload, ids } = accountInboxPayload(await accountRpc('import_inbox', {}));
    if (!ids.length) return;
    if (payload) {
      const res = importScoredRounds(payload);
      if (!res.error && (res.added || res.enriched)) {
        if (typeof updateMenuBadges === 'function') updateMenuBadges();
        if (typeof renderTodayShortcuts === 'function') renderTodayShortcuts();
        if (typeof ROUND_TABS !== 'undefined' && ROUND_TABS.includes(currentMainTab) && roundsUi.mode === 'list') renderRoundsView();
      }
    }
    await accountRpc('import_done', { p_ids: ids });
  } catch (e) {
    // import.sql noch nicht ausgeführt oder offline: beim nächsten Abgleich wieder versuchen
  } finally {
    accountInboxRunning = false;
  }
}

function accountWhen(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Beide Seiten geändert: einmal nachfragen; wer abbricht, entscheidet später unter „Daten & Backup“.
// → 'cloud' | 'device' | null
function accountAskConflict(info) {
  const m = loadAccountMeta();
  m.conflict = true;
  saveAccountMeta();
  accountUi.remote = info;
  accountUpdateMenu();
  const from = `${info && info.device ? info.device : 'einem anderen Gerät'}${info && info.at ? `, ${accountWhen(info.at)}` : ''}`;
  const first = !m.at;
  const loadCloud = window.confirm(first
    ? `In deinem Konto ist schon ein Stand gespeichert (von ${from}).\n\nDiesen Stand auf dieses Gerät laden?\nDie Daten, die jetzt auf diesem Gerät sind, werden dabei ersetzt.`
    : `Auf ${from} wurde auch etwas geändert.\n\nDen Stand aus deinem Konto laden?\nDie Änderungen auf diesem Gerät seit dem letzten Abgleich gehen dabei verloren.`);
  if (loadCloud) { m.conflict = false; saveAccountMeta(); return 'cloud'; }
  const keepDevice = window.confirm('Stattdessen den Stand dieses Geräts behalten?\n\nEr wird in deinem Konto gespeichert und ersetzt dort den anderen Stand – auch auf deinen anderen Geräten.\n\nAbbrechen = später entscheiden (Menü ⋮ → Einstellungen → Daten & Backup).');
  if (keepDevice) { m.conflict = false; saveAccountMeta(); return 'device'; }
  showToast('Abgleich pausiert, bis du entschieden hast (Menü ⋮ → Einstellungen → Daten & Backup).', 5000);
  return null;
}

function accountResolve(which) {
  const m = loadAccountMeta();
  const ok = which === 'cloud'
    ? window.confirm('Stand aus deinem Konto auf dieses Gerät laden? Die Daten auf diesem Gerät werden ersetzt.')
    : window.confirm('Stand dieses Geräts in deinem Konto speichern? Er ersetzt dort den anderen Stand – auch auf deinen anderen Geräten.');
  if (!ok) return;
  m.conflict = false;
  saveAccountMeta();
  accountSync({ force: which === 'cloud' ? 'cloud' : 'device' });
}

/* ---------- Anmelden, Registrieren, Abmelden ---------- */

function accountFormVal(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function accountSetMode(mode) {
  accountUi.mode = mode === 'signup' ? 'signup' : 'signin';
  accountUi.error = '';
  accountUi.info = '';
  accountRerender();
}

async function accountSubmit(event) {
  if (event) event.preventDefault();
  if (accountUi.busy) return;
  const signup = accountUi.mode === 'signup';
  // Das Formular gibt es in „Daten & Backup“ und in der Start-Tour: Werte aus dem abgeschickten lesen
  const fields = event && event.target && event.target.elements;
  const val = (name) => (fields && fields[name] ? fields[name].value : accountFormVal('acc' + name[0].toUpperCase() + name.slice(1)));
  const email = accountCleanEmail(val('email'));
  const password = val('password');
  const problem = accountCredentialProblem(email, password, signup);
  if (signup && !problem && password !== val('password2')) {
    accountUi.error = 'Die beiden Passwörter sind nicht gleich.';
    accountRerender();
    return;
  }
  if (problem) { accountUi.error = problem; accountRerender(); return; }
  accountUi.busy = true;
  accountUi.error = '';
  accountRerender();
  try {
    const res = signup
      ? await accountRequest('/auth/v1/signup', { body: { email, password } })
      : await accountRequest('/auth/v1/token?grant_type=password', { body: { email, password } });
    if (!accountTakeSession(res)) {
      // Konto angelegt, aber ohne Sitzung: In Supabase ist die E-Mail-Bestätigung noch an
      throw Object.assign(new Error('email not confirmed'), { code: 'email_not_confirmed' });
    }
    accountUi.busy = false;
    accountUi.mode = 'signin';
    accountUpdateMenu();
    if (typeof renderTodayProfileCard === 'function') renderTodayProfileCard();
    showToast(signup ? 'Konto erstellt. Deine Daten werden abgeglichen …' : 'Angemeldet. Deine Daten werden abgeglichen …');
    await accountSync({ quiet: true });
    if (typeof tourAfterAccount === 'function') tourAfterAccount(signup);
  } catch (e) {
    accountUi.error = accountErrorText(e);
  } finally {
    accountUi.busy = false;
    accountRerender();
  }
}

async function accountSignOut() {
  const m = loadAccountMeta();
  if (m.dirty && !window.confirm('Es gibt Änderungen, die noch nicht in deinem Konto sind.\n\nTrotzdem abmelden? Die Daten bleiben auf diesem Gerät.')) return;
  if (!m.dirty && !window.confirm('Abmelden? Deine Daten bleiben auf diesem Gerät, werden aber nicht mehr abgeglichen.')) return;
  clearTimeout(accountPushTimer);
  const token = m.access;
  m.access = ''; m.refresh = ''; m.exp = 0;
  // uid, at und hash bleiben: Meldest du dich wieder mit demselben Konto an, geht der Abgleich nahtlos weiter
  saveAccountMeta();
  if (token) accountRequest('/auth/v1/logout', { token }).catch(() => {});
  accountUi.expired = false;
  accountUi.error = '';
  if (typeof foReset === 'function') foReset();
  accountUpdateMenu();
  accountRerender();
  showToast('Abgemeldet.');
}

function accountTogglePwForm(open) {
  accountUi.pwForm = !!open;
  accountUi.error = '';
  accountRerender();
}

async function accountChangePassword(event) {
  if (event) event.preventDefault();
  const pw = accountFormVal('accNewPassword');
  if (pw.length < ACCOUNT_MIN_PASSWORD) { accountUi.error = `Das Passwort braucht mindestens ${ACCOUNT_MIN_PASSWORD} Zeichen.`; accountRerender(); return; }
  if (pw !== accountFormVal('accNewPassword2')) { accountUi.error = 'Die beiden Passwörter sind nicht gleich.'; accountRerender(); return; }
  accountUi.busy = true;
  accountRerender();
  try {
    const token = await accountToken();
    await accountRequest('/auth/v1/user', { method: 'PUT', body: { password: pw }, token });
    accountUi.pwForm = false;
    accountUi.error = '';
    showToast('Passwort geändert. Auf anderen Geräten meldest du dich mit dem neuen Passwort an.');
  } catch (e) {
    accountUi.error = accountErrorText(e);
  } finally {
    accountUi.busy = false;
    accountRerender();
  }
}

async function accountDelete() {
  if (!window.confirm('Konto löschen?\n\nDein Konto und der Stand darin werden gelöscht. Die Daten auf diesem Gerät bleiben, auf anderen Geräten ebenfalls – sie werden nur nicht mehr abgeglichen.')) return;
  if (!window.confirm('Wirklich endgültig löschen? Das lässt sich nicht rückgängig machen.')) return;
  accountUi.busy = true;
  accountRerender();
  try {
    await accountRpc('account_delete', {});
    clearTimeout(accountPushTimer);
    accountMeta = accountSanitizeMeta({ device: loadAccountMeta().device });
    saveAccountMeta();
    accountUi.remote = null;
    if (typeof foReset === 'function') foReset();
    accountUpdateMenu();
    showToast('Konto gelöscht. Deine Daten sind weiter auf diesem Gerät.');
  } catch (e) {
    accountUi.error = accountErrorText(e);
  } finally {
    accountUi.busy = false;
    accountRerender();
  }
}

/* ---------- Anzeige ---------- */

function accountRerender() {
  if (typeof tourAccountRerender === 'function') tourAccountRerender();
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'profile' && typeof renderProfileAccount === 'function') renderProfileAccount();
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'data' && typeof renderDataManageView === 'function') {
    // Eingaben im Formular nicht verlieren
    const keep = ['accEmail', 'accPassword', 'accPassword2', 'accNewPassword', 'accNewPassword2'].map(id => [id, accountFormVal(id)]);
    const focus = document.activeElement && document.activeElement.id;
    renderDataManageView();
    keep.forEach(([id, v]) => { const el = document.getElementById(id); if (el && v) el.value = v; });
    if (focus) document.getElementById(focus)?.focus();
  }
}

function accountUpdateMenu() {
  const badge = document.getElementById('accountMenuBadge');
  if (!badge) return;
  const item = badge.closest('.md-menu-item');
  if (item) item.classList.toggle('hidden', !accountConfigured());
  const m = loadAccountMeta();
  badge.textContent = !accountSignedIn() ? (accountUi.expired ? 'Anmelden' : 'Aus') : m.conflict ? 'Entscheiden' : 'An';
}

function accountStatusLine() {
  const m = loadAccountMeta();
  if (m.conflict) return '';
  if (accountUi.busy) return 'Gleicht ab …';
  if (accountUi.offline) return 'Offline – Änderungen werden nachgeholt, sobald du online bist.';
  if (m.dirty) return 'Änderungen werden gleich hochgeladen …';
  if (m.syncedAt) return `Abgeglichen · ${accountWhen(m.syncedAt)}`;
  return 'Noch nicht abgeglichen.';
}

// Anmelde-/Registrier-Formular; prefix trennt die IDs von „Daten & Backup“ und Start-Tour
function accountFormHtml(prefix) {
  const esc = typeof escRound === 'function' ? escRound : String;
  const m = loadAccountMeta();
  const signup = accountUi.mode === 'signup';
  const busy = accountUi.busy ? ' disabled' : '';
  const err = accountUi.error ? `<p class="sc-hint acc-error" role="alert" style="margin: 0;">${esc(accountUi.error)}</p>` : '';
  return `<form class="acc-form" onsubmit="accountSubmit(event)" novalidate>
      <label class="acc-label" for="${prefix}Email">E-Mail</label>
      <input id="${prefix}Email" name="email" class="sc-input" type="email" autocomplete="${signup ? 'email' : 'username'}" inputmode="email" autocapitalize="off" spellcheck="false" value="${esc(accountUi.expired ? m.email : '')}" required>
      <label class="acc-label" for="${prefix}Password">Passwort${signup ? ` (mindestens ${ACCOUNT_MIN_PASSWORD} Zeichen)` : ''}</label>
      <input id="${prefix}Password" name="password" class="sc-input" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required>
      ${signup ? `<label class="acc-label" for="${prefix}Password2">Passwort wiederholen</label>
      <input id="${prefix}Password2" name="password2" class="sc-input" type="password" autocomplete="new-password" required>` : ''}
      ${err}
      <button type="submit" class="md-filled-btn" style="justify-content: center;"${busy}>
        <span class="material-symbols-rounded" style="font-size: 18px;">${signup ? 'person_add' : 'login'}</span><span>${accountUi.busy ? 'Moment …' : signup ? 'Konto erstellen' : 'Anmelden'}</span>
      </button>
    </form>
    <p class="sc-hint" style="margin: 0;">${signup
      ? 'Schon ein Konto? <button type="button" class="cup-link" onclick="accountSetMode(\'signin\')">Anmelden</button>'
      : 'Noch kein Konto? <button type="button" class="cup-link" onclick="accountSetMode(\'signup\')">Konto erstellen</button>'}</p>
    <p class="sc-hint" style="margin: 0;">Merk dir dein Passwort gut: Es gibt keine E-Mail zum Zurücksetzen. Wer die App betreut, kann es im Supabase-Projekt neu setzen.</p>
`;
}

function accountCardHtml() {
  if (!accountConfigured()) return '';
  const esc = typeof escRound === 'function' ? escRound : String;
  const m = loadAccountMeta();
  const busy = accountUi.busy ? ' disabled' : '';
  const err = accountUi.error ? `<p class="sc-hint acc-error" role="alert" style="margin: 0;">${esc(accountUi.error)}</p>` : '';
  const head = `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">cloud_sync</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Konto &amp; Geräte</span>
        <span class="md-today-title">${accountSignedIn() ? 'Auf allen Geräten derselbe Stand' : 'Auf mehreren Geräten nutzen'}</span>
      </span>
    </div>`;

  if (!accountSignedIn()) {
    const signup = accountUi.mode === 'signup';
    return `<article class="md-home-card acc-card">
    ${head}
    ${accountUi.expired ? `<p class="sc-hint" style="margin: 0;"><strong>Bitte melde dich neu an</strong> (${esc(m.email)}) – zum Beispiel, weil das Passwort auf einem anderen Gerät geändert wurde. Deine Daten auf diesem Gerät bleiben.</p>`
      : `<p class="sc-hint" style="margin: 0;">Mit einem Konto siehst du auf Handy, Tablet und Computer dieselben Runden, Trainings und Einstellungen. Ohne Konto bleibt alles nur auf diesem Gerät. Gespeichert wird dasselbe wie im Backup, keine Fotos oder Videos.</p>`}
    ${accountFormHtml('acc')}
  </article>`;
  }

  if (m.conflict) {
    const r = accountUi.remote || {};
    return `<article class="md-home-card acc-card acc-conflict">
    ${head}
    <p class="cup-text" style="margin: 0;"><strong>Welcher Stand soll bleiben?</strong> In deinem Konto liegt ein anderer Stand${r.device ? ` (von ${esc(r.device)}${r.at ? `, ${esc(accountWhen(r.at))}` : ''})` : ''} als auf diesem Gerät. Bis du entscheidest, wird nichts abgeglichen.</p>
    ${err}
    <div class="dm-backup-btns">
      <button type="button" class="md-filled-btn" style="justify-content: center;" onclick="accountResolve('cloud')"${busy}>
        <span class="material-symbols-rounded" style="font-size: 18px;">cloud_download</span><span>Konto laden</span>
      </button>
      <button type="button" class="md-outlined-btn" style="justify-content: center;" onclick="accountResolve('device')"${busy}>
        <span class="material-symbols-rounded" style="font-size: 18px;">smartphone</span><span>Dieses Gerät</span>
      </button>
    </div>
    <p class="sc-hint" style="margin: 0;">Unsicher? Sichere vorher unten ein Backup dieses Geräts.</p>
  </article>`;
  }

  return `<article class="md-home-card acc-card">
    ${head}
    <div class="md-today-label">Angemeldet als <b>${esc(m.email)}</b> · dieses Gerät: ${esc(m.device)}</div>
    <p class="sc-hint" style="margin: 0;">${esc(accountStatusLine())}</p>
    ${accountUi.pwForm ? `<form class="acc-form" onsubmit="accountChangePassword(event)" novalidate>
      <input type="email" autocomplete="username" value="${esc(m.email)}" hidden>
      <label class="acc-label" for="accNewPassword">Neues Passwort (mindestens ${ACCOUNT_MIN_PASSWORD} Zeichen)</label>
      <input id="accNewPassword" class="sc-input" type="password" autocomplete="new-password">
      <label class="acc-label" for="accNewPassword2">Neues Passwort wiederholen</label>
      <input id="accNewPassword2" class="sc-input" type="password" autocomplete="new-password">
      ${err}
      <div class="dm-backup-btns">
        <button type="submit" class="md-filled-btn" style="justify-content: center;"${busy}><span>Speichern</span></button>
        <button type="button" class="md-outlined-btn" style="justify-content: center;" onclick="accountTogglePwForm(false)"><span>Abbrechen</span></button>
      </div>
    </form>` : `${err}
    <div class="dm-backup-btns">
      <button type="button" class="md-filled-btn" style="justify-content: center;" onclick="accountSync()"${busy}>
        <span class="material-symbols-rounded" style="font-size: 18px;">sync</span><span>${accountUi.busy ? 'Gleicht ab …' : 'Jetzt abgleichen'}</span>
      </button>
      <button type="button" class="md-outlined-btn" style="justify-content: center;" onclick="accountSignOut()"${busy}>
        <span class="material-symbols-rounded" style="font-size: 18px;">logout</span><span>Abmelden</span>
      </button>
    </div>
    <p class="sc-hint" style="margin: 0;"><button type="button" class="cup-link" onclick="accountTogglePwForm(true)">Passwort ändern</button> · <button type="button" class="cup-link" onclick="accountDelete()">Konto löschen</button></p>`}
  </article>`;
}

/* ---------- Hinweis auf „Heute“ ---------- */

function accountTodayHintDue() {
  if (typeof accountConfigured !== 'function' || !accountConfigured()) return false;
  const since = typeof userProfile !== 'undefined' ? (userProfile.tour || userProfile.since || '') : '';
  return accountHintDue(loadAccountMeta(), localDateKey(), {
    configured: true,
    signedIn: accountSignedIn(),
    hasData: typeof buildStateSnapshot === 'function' && accountSnapshotHasData(buildStateSnapshot()),
    since: /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : ''
  });
}

// Für window.confirm: '' ohne Konto, sonst ein Absatz mit dem Hinweis auf die anderen Geräte
function accountSyncNote() {
  return accountAllDevicesNote(typeof accountSignedIn === 'function' && accountSignedIn());
}

function accountTodayHint() {
  return accountHintPick(loadAccountMeta().hintNo);
}

function accountHintDismiss(event) {
  if (event) event.stopPropagation();
  const m = loadAccountMeta();
  m.hintSnz = accountHintSnooze(m.hintNo, localDateKey());
  m.hintNo += 1;
  saveAccountMeta();
  if (typeof renderTodayProfileCard === 'function') renderTodayProfileCard();
  showToast('Okay. Ein Konto kannst du jederzeit in deinem Profil unter „Konto“ anlegen.', 3600);
}

// Mode 'signin' z. B. vom leeren Rundenverlauf auf einem neuen Gerät (v4.186.0)
function accountOpenFromHint(mode) {
  accountUi.mode = mode === 'signin' ? 'signin' : 'signup';
  accountUi.error = '';
  if (typeof openMenuPage === 'function') openMenuPage('data');
  setTimeout(() => {
    const card = document.querySelector('.acc-card');
    if (card) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
    document.getElementById('accEmail')?.focus({ preventScroll: true });
  }, 120);
}

function accountMaybePull() {
  if (!accountSignedIn() || Date.now() - accountLastPull < ACCOUNT_PULL_GAP_MS) return;
  accountSync({ quiet: true });
}

// Beim Start (aus js/app.js): Menü anpassen, abgleichen und auf Rückkehr in die App reagieren
function accountInit() {
  accountUpdateMenu();
  if (!accountConfigured()) return;
  document.addEventListener('visibilitychange', () => {
    if (!accountSignedIn()) return;
    if (document.visibilityState === 'visible') accountMaybePull();
    // Beim Verlassen der App offene Änderungen sofort hochladen
    else if (loadAccountMeta().dirty && !loadAccountMeta().conflict) { clearTimeout(accountPushTimer); accountSync({ quiet: true }); }
  });
  window.addEventListener('online', () => { if (accountSignedIn()) accountSync({ quiet: true }); });
  if (accountSignedIn()) accountSync({ quiet: true });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { accountInboxPayload, ACCOUNT_ALL_DEVICES_NOTE, accountAllDevicesNote, ACCOUNT_HINTS, ACCOUNT_HINT_SNOOZE_DAYS, accountAddDays, accountHintDue, accountHintSnooze, accountHintPick, ACCOUNT_EXTRA_KEYS, ACCOUNT_MIN_PASSWORD, accountStripCupStore, accountHash, accountContentHash, accountCleanEmail, accountValidEmail, accountCredentialProblem, accountErrorText, accountDeviceLabel, accountSnapshotHasData, accountSyncDecision, accountSanitizeMeta };
}
