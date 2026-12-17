const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeBackupState, backupDaysBetween, backupAddDays, backupReminder, backupReminderText } = require('../js/backup-guard.js');

test('sanitizeBackupState behält nur gültige Felder', () => {
  assert.deepEqual(sanitizeBackupState(null), {});
  assert.deepEqual(sanitizeBackupState([1]), {});
  assert.deepEqual(sanitizeBackupState({ at: '2026-12-01', n: 7.8, snooze: 'x', asked: true, evil: '<b>' }), { at: '2026-12-01', n: 7, asked: true });
  assert.deepEqual(sanitizeBackupState({ at: '1.12.2026', n: -3 }), {});
});

test('Tage rechnen über Monats- und Jahresgrenzen', () => {
  assert.equal(backupDaysBetween('2026-12-25', '2027-01-08'), 14);
  assert.equal(backupAddDays('2026-12-25', 14), '2027-01-08');
  assert.equal(backupDaysBetween('2026-03-28', '2026-03-30'), 2); // Zeitumstellung
});

test('noch nie gesichert: erst ab 5 Einträgen', () => {
  assert.equal(backupReminder({}, 4, '2026-12-10'), null);
  assert.deepEqual(backupReminder({}, 5, '2026-12-10'), { kind: 'never', days: null, since: 5 });
});

test('nie früher als 14 Tage nach dem letzten Backup', () => {
  assert.equal(backupReminder({ at: '2026-12-01', n: 0 }, 40, '2026-12-14'), null);
  assert.equal(backupReminder({ at: '2026-12-01', n: 0 }, 40, '2026-12-15').kind, 'many');
});

test('viele neue Einträge oder altes Backup mit Neuem', () => {
  assert.equal(backupReminder({ at: '2026-11-01', n: 10 }, 24, '2026-11-20'), null); // 14 neu, 19 Tage
  assert.deepEqual(backupReminder({ at: '2026-11-01', n: 10 }, 25, '2026-11-20'), { kind: 'many', days: 19, since: 15 });
  assert.equal(backupReminder({ at: '2026-11-01', n: 10 }, 11, '2026-11-30'), null); // 29 Tage
  assert.deepEqual(backupReminder({ at: '2026-11-01', n: 10 }, 11, '2026-12-01'), { kind: 'old', days: 30, since: 1 });
  assert.equal(backupReminder({ at: '2026-01-01', n: 10 }, 10, '2026-12-01'), null); // nichts Neues
  assert.equal(backupReminder({ at: '2026-01-01', n: 10 }, 3, '2026-12-01'), null);  // Daten gelöscht
});

test('„Später“ pausiert die Erinnerung bis zum Datum', () => {
  const s = { at: '2026-01-01', n: 0, snooze: '2026-12-24' };
  assert.equal(backupReminder(s, 50, '2026-12-23'), null);
  assert.equal(backupReminder(s, 50, '2026-12-24').kind, 'many');
});

test('Texte für die Karte', () => {
  assert.match(backupReminderText({ kind: 'never', since: 5 }), /nur auf diesem Gerät/);
  assert.match(backupReminderText({ kind: 'many', since: 15 }), /15 neue Einträge/);
  assert.equal(backupReminderText({ kind: 'old', days: 31, since: 1 }), 'Dein letztes Backup ist 31 Tage alt, seither ist 1 neuer Eintrag dazugekommen.');
  assert.equal(backupReminderText(null), '');
});

test('Backup-Karte entfällt mit Konto oder neben dem Konto-Hinweis', () => {
  const { backupCardHidden } = require('../js/backup-guard.js');
  assert.equal(backupCardHidden({ signedIn: false, accountHint: false }), false);
  assert.equal(backupCardHidden({}), false);
  assert.equal(backupCardHidden(null), false);
  assert.equal(backupCardHidden({ signedIn: true }), true);
  assert.equal(backupCardHidden({ accountHint: true }), true);
});
