/* Golf Pocket Trainer – Backup-Erinnerung und dauerhafter Speicher (v4.118.0).
   Alle Daten liegen nur im Browser dieses Geräts. Wird die App gelöscht (auf dem iPhone fast
   immer samt Daten) oder der Browser-Speicher geleert, sind sie weg. Deshalb:
   1. Auf „Heute“ erinnert eine Karte ans Sichern, wenn das letzte Backup alt ist oder seither
      viel dazugekommen ist.
   2. Die App bittet den Browser, ihren Speicher als dauerhaft zu behandeln, damit er ihn bei
      knappem Platz nicht von selbst leert. Gegen das Löschen der App hilft das nicht.
   Der Stand liegt unter gpg_backup und gehört bewusst nicht ins Backup: er beschreibt dieses Gerät. */

// Bewusst sparsam, damit die Karte nicht nervt:
const BACKUP_REMIND_DAYS = 30;   // Backup älter als 30 Tage und seither etwas Neues
const BACKUP_REMIND_ITEMS = 15;  // oder 15 neue Runden/Trainingstage seit dem Backup …
const BACKUP_MIN_GAP_DAYS = 14;  // … aber nie früher als 14 Tage nach dem letzten Backup
const BACKUP_FIRST_ITEMS = 5;    // noch nie gesichert: ab 5 Einträgen erinnern
const BACKUP_SNOOZE_DAYS = 14;   // „Später“ = zwei Wochen Ruhe

const BACKUP_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeBackupState(raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  if (typeof o.at === 'string' && BACKUP_ISO_RE.test(o.at)) out.at = o.at;
  if (Number.isFinite(o.n) && o.n >= 0) out.n = Math.min(Math.floor(o.n), 1e6);
  if (typeof o.snooze === 'string' && BACKUP_ISO_RE.test(o.snooze)) out.snooze = o.snooze;
  if (o.asked === true) out.asked = true;
  return out;
}

function backupDaysBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function backupAddDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Pur: Soll heute an ein Backup erinnert werden? count = Runden + Trainingstage auf dem Gerät.
// Ergebnis: null oder { kind: 'never' | 'many' | 'old', days, since }
function backupReminder(state, count, today) {
  const s = sanitizeBackupState(state);
  if (s.snooze && today < s.snooze) return null;
  if (!s.at) return count >= BACKUP_FIRST_ITEMS ? { kind: 'never', days: null, since: count } : null;
  const days = Math.max(0, backupDaysBetween(s.at, today));
  const since = Math.max(0, count - (s.n || 0));
  if (days < BACKUP_MIN_GAP_DAYS) return null;
  if (since >= BACKUP_REMIND_ITEMS) return { kind: 'many', days, since };
  if (days >= BACKUP_REMIND_DAYS && since >= 1) return { kind: 'old', days, since };
  return null;
}

function backupReminderText(rem) {
  if (!rem) return '';
  const items = n => `${n} ${n === 1 ? 'neuer Eintrag' : 'neue Einträge'}`;
  if (rem.kind === 'never') return 'Deine Runden und dein Training liegen nur auf diesem Gerät. Löschst du die App, können sie weg sein. Sichere sie als Datei, z. B. in iCloud oder Google Drive.';
  if (rem.kind === 'many') return `Seit deinem letzten Backup sind ${items(rem.since)} dazugekommen. Sichere sie, damit nichts verloren geht.`;
  return `Dein letztes Backup ist ${rem.days} Tage alt, seither ${rem.since === 1 ? 'ist 1 neuer Eintrag' : `sind ${rem.since} neue Einträge`} dazugekommen.`;
}

// Pur (v4.185.0): Die Karte entfällt, wenn ein Konto die Daten schon sichert oder „Heute“ gerade den
// Konto-Hinweis zeigt – der löst dasselbe Problem, zwei Karten dazu wären zu viel.
function backupCardHidden(ctx) {
  const c = ctx || {};
  return !!(c.signedIn || c.accountHint);
}

/* ---------- App-Anbindung ---------- */
let backupState = {};
let backupPersisted = null; // true/false, sobald der Browser geantwortet hat; null = unbekannt

function loadBackupState() {
  try { backupState = sanitizeBackupState(JSON.parse(localStorage.getItem('gpg_backup') || '{}')); }
  catch (e) { backupState = {}; }
}

function saveBackupState() {
  try { localStorage.setItem('gpg_backup', JSON.stringify(backupState)); } catch (e) { /* Speicher voll */ }
}

function backupItemCount() {
  const rounds = typeof scoredRounds !== 'undefined' && Array.isArray(scoredRounds) ? scoredRounds.length : 0;
  const days = typeof dailyCheckins !== 'undefined' && dailyCheckins ? Object.keys(dailyCheckins).length : 0;
  return rounds + days;
}

// Nach Export oder Import: ab jetzt zählt dieser Stand als gesichert
function backupMarkDone() {
  backupState = { ...backupState, at: localDateKey(), n: backupItemCount() };
  delete backupState.snooze;
  saveBackupState();
  renderBackupCard();
}

function snoozeBackupCard() {
  backupState.snooze = backupAddDays(localDateKey(), BACKUP_SNOOZE_DAYS);
  saveBackupState();
  renderBackupCard();
  showToast('Ich erinnere dich frühestens in zwei Wochen wieder. Sichern geht jederzeit über das Menü.', 3500);
}

function renderBackupCard() {
  const el = document.getElementById('todayBackupReminder');
  if (!el) return;
  const hidden = backupCardHidden({
    signedIn: typeof accountSignedIn === 'function' && accountSignedIn(),
    accountHint: typeof todaySetupPrompt === 'function' && todaySetupPrompt() === 'account'
  });
  const rem = hidden ? null : backupReminder(backupState, backupItemCount(), localDateKey());
  if (!rem) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = `<article class="md-home-card backup-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">cloud_upload</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${rem.kind === 'never' ? 'Noch kein Backup' : 'Backup'}</span>
        <span class="md-today-title">Sichere deine Daten</span>
      </span>
    </div>
    <p class="sc-hint" style="margin: 0;">${backupReminderText(rem)}</p>
    <div class="backup-card-btns">
      <button type="button" class="md-filled-btn" onclick="exportBackup()">
        <span class="material-symbols-rounded" style="font-size: 18px;">download</span><span>Jetzt sichern</span>
      </button>
      <button type="button" class="md-text-btn" onclick="snoozeBackupCard()">Später</button>
    </div>
  </article>`;
}

// Text für „Daten & Backup“: wann zuletzt gesichert, ob der Speicher dauerhaft ist
function backupStatusHtml() {
  const s = backupState;
  let last = 'Noch nie gesichert.';
  if (s.at) {
    const days = Math.max(0, backupDaysBetween(s.at, localDateKey()));
    const since = Math.max(0, backupItemCount() - (s.n || 0));
    const when = days === 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`;
    last = `Letztes Backup ${when}${since ? `, seither ${since} ${since === 1 ? 'neuer Eintrag' : 'neue Einträge'}` : ', seither nichts Neues'}.`;
  }
  const persist = backupPersisted === true
    ? 'Der Browser behandelt den Speicher als dauerhaft und leert ihn nicht von selbst.'
    : backupPersisted === false
      ? 'Der Browser kann den Speicher bei Platzmangel leeren. Ein Backup ist deshalb besonders wichtig.'
      : '';
  if (typeof accountSignedIn === 'function' && accountSignedIn()) {
    return `<p class="sc-hint backup-status" style="margin: 0;"><strong>Dein Stand ist in deinem Konto gesichert</strong> und kommt auf jedem Gerät zurück, auf dem du dich anmeldest. Das Backup ist eine zusätzliche Kopie für alle Fälle.${s.at ? ` ${last}` : ''}</p>`;
  }
  return `<p class="sc-hint backup-status" style="margin: 0;"><strong>${last}</strong>${persist ? ` ${persist}` : ''} Beim Löschen der App können die Daten trotzdem verloren gehen.</p>`;
}

// Den Browser um dauerhaften Speicher bitten. Erst wenn es Daten gibt (Firefox fragt dabei
// nach), und nur einmal aktiv – danach wird nur noch der Stand abgefragt.
async function requestPersistentStorage() {
  const st = typeof navigator !== 'undefined' ? navigator.storage : null;
  if (!st || typeof st.persisted !== 'function') return;
  try {
    backupPersisted = await st.persisted();
    if (!backupPersisted && typeof st.persist === 'function' && !backupState.asked && backupItemCount() > 0) {
      backupState.asked = true;
      saveBackupState();
      backupPersisted = await st.persist();
    }
  } catch (e) { backupPersisted = null; }
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'data' && typeof renderDataManageView === 'function') renderDataManageView();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BACKUP_REMIND_DAYS, BACKUP_REMIND_ITEMS, BACKUP_MIN_GAP_DAYS, BACKUP_FIRST_ITEMS, BACKUP_SNOOZE_DAYS, sanitizeBackupState, backupDaysBetween, backupAddDays, backupReminder, backupReminderText, backupCardHidden };
}
