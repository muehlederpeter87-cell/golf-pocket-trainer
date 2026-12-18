const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../js/account-sync.js');
const {
  ACCOUNT_EXTRA_KEYS, accountStripCupStore, accountHash, accountContentHash, accountValidEmail, accountCleanEmail,
  accountCredentialProblem, accountErrorText, accountDeviceLabel, accountSnapshotHasData, accountSyncDecision, accountSanitizeMeta
} = require('../js/account-sync.js');

test('Hash ist stabil und unterscheidet Inhalte', () => {
  assert.equal(accountHash('abc'), accountHash('abc'));
  assert.notEqual(accountHash('abc'), accountHash('abd'));
  assert.match(accountHash(''), /^[0-9a-f]{8}$/);
});

test('Inhalts-Hash ignoriert Zeitstempel und App-Version', () => {
  const a = { data: { rounds: [1] }, theme: 'dark', accent: 'green', extra: {}, exportedAt: '2026-12-01', appVersion: 'v1' };
  const b = { ...a, exportedAt: '2026-12-17', appVersion: 'v2' };
  assert.equal(accountContentHash(a), accountContentHash(b));
  assert.notEqual(accountContentHash(a), accountContentHash({ ...a, theme: 'light' }));
  assert.notEqual(accountContentHash(a), accountContentHash({ ...a, extra: { gpg_coach: '{}' } }));
});

test('E-Mail und Passwort prüfen', () => {
  assert.equal(accountCleanEmail('  Max@Example.AT '), 'max@example.at');
  assert.ok(accountValidEmail('max@example.at'));
  assert.ok(!accountValidEmail('max@example'));
  assert.ok(!accountValidEmail('max example.at'));
  assert.match(accountCredentialProblem('x', 'geheim123', false), /E-Mail/);
  assert.match(accountCredentialProblem('max@example.at', '', false), /Passwort/);
  assert.equal(accountCredentialProblem('max@example.at', 'kurz', false), '', 'beim Anmelden keine Längenprüfung');
  assert.match(accountCredentialProblem('max@example.at', 'kurz', true), /mindestens 8/);
  assert.equal(accountCredentialProblem('max@example.at', 'langes-passwort', true), '');
});

test('Fehler von Supabase werden verständlich', () => {
  assert.match(accountErrorText({ code: 'invalid_credentials', status: 400 }), /stimmt nicht/);
  assert.match(accountErrorText({ code: 'user_already_exists', status: 422 }), /schon ein Konto/);
  assert.match(accountErrorText({ message: 'Email not confirmed' }), /Confirm email/);
  assert.match(accountErrorText({ status: 429 }), /Zu viele/);
  assert.match(accountErrorText({ code: 'PGRST202', message: 'Could not find the function public.state_info' }), /account\.sql/);
  assert.match(accountErrorText({ offline: true }), /Keine Verbindung/);
  assert.match(accountErrorText(null), /nicht geklappt/);
});

test('Gerätename aus dem User-Agent', () => {
  assert.equal(accountDeviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'iPhone');
  assert.equal(accountDeviceLabel('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), 'iPad');
  assert.equal(accountDeviceLabel('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari'), 'Android-Handy');
  assert.equal(accountDeviceLabel('Mozilla/5.0 (Linux; Android 14; SM-X710) Safari'), 'Android-Tablet');
  assert.equal(accountDeviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Windows-PC');
  assert.equal(accountDeviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'Mac');
  assert.equal(accountDeviceLabel(''), 'Gerät');
});

test('Hat das Gerät eigene Daten?', () => {
  const empty = { rounds: [], activityLog: [], friends: [], shots: [], plans: [], courses: [], repLog: {}, challengeDays: [], dailyCheckins: {}, hcp: null, bagDefault: true, profile: { n: '' } };
  assert.equal(accountSnapshotHasData(empty), false);
  assert.equal(accountSnapshotHasData(null), false);
  assert.equal(accountSnapshotHasData({ ...empty, rounds: [{}] }), true);
  assert.equal(accountSnapshotHasData({ ...empty, hcp: 18.4 }), true);
  assert.equal(accountSnapshotHasData({ ...empty, bagDefault: false }), true);
  assert.equal(accountSnapshotHasData({ ...empty, profile: { n: 'Peter' } }), true);
  assert.equal(accountSnapshotHasData({ ...empty, repLog: { 'drill:x': ['2026-12-01'] } }), true);
});

test('Entscheidung beim Abgleich', () => {
  const at = '2026-12-17T07:00:00.123456+00:00';
  const later = '2026-12-17T08:00:00.654321+00:00';
  // Noch kein Stand in der Cloud → hochladen
  assert.equal(accountSyncDecision({ at: null, dirty: false }, null, true), 'push');
  assert.equal(accountSyncDecision({ at, dirty: false }, { at: null }, false), 'push');
  // Cloud unverändert
  assert.equal(accountSyncDecision({ at, dirty: false }, { at }, true), 'idle');
  assert.equal(accountSyncDecision({ at, dirty: true }, { at }, true), 'push');
  // Cloud neuer
  assert.equal(accountSyncDecision({ at, dirty: false }, { at: later }, true), 'pull');
  assert.equal(accountSyncDecision({ at, dirty: true }, { at: later }, true), 'ask');
  // Erste Anmeldung auf diesem Gerät
  assert.equal(accountSyncDecision({ at: null, dirty: false }, { at: later }, false), 'pull');
  assert.equal(accountSyncDecision({ at: null, dirty: true }, { at: later }, true), 'ask');
});

test('Gespeicherte Konto-Daten werden bereinigt', () => {
  assert.deepEqual(accountSanitizeMeta(null), { uid: '', email: '', access: '', refresh: '', exp: 0, at: null, hash: '', dirty: false, conflict: false, syncedAt: '', device: '', hintSnz: '', hintNo: 0 });
  const m = accountSanitizeMeta({ uid: 'u1', dirty: 'ja', conflict: true, exp: '17', at: 5, evil: '<b>' });
  assert.equal(m.uid, 'u1');
  assert.equal(m.dirty, false);
  assert.equal(m.conflict, true);
  assert.equal(m.exp, 17);
  assert.equal(m.at, null);
  assert.ok(!('evil' in m));
});

test('Cup-Zwischenspeicher wandert nicht mit', () => {
  const raw = JSON.stringify({ device: 'd1', active: 'ABCDEFGH', cups: [{ code: 'ABCDEFGH', me: 'Peter', sent: { r1: 'k' }, entries: [{ key: 'x' }], syncedAt: '2026-12-17T07:00:00Z' }], picks: { r1: ['ABCDEFGH'] } });
  const out = JSON.parse(accountStripCupStore(raw));
  assert.equal(out.device, 'd1');
  assert.deepEqual(out.picks, { r1: ['ABCDEFGH'] });
  assert.deepEqual(out.cups[0].sent, { r1: 'k' });
  assert.equal(out.cups[0].me, 'Peter');
  assert.deepEqual(out.cups[0].entries, []);
  assert.equal(out.cups[0].syncedAt, null);
  assert.equal(accountStripCupStore('kaputt'), 'kaputt');
});

test('Gerätebezogene Einstellungen werden nicht abgeglichen', () => {
  for (const k of ['gpg_backup', 'gpg_account', 'gpg_gps_on', 'gpg_session_timer', 'gpg_wx']) assert.ok(!ACCOUNT_EXTRA_KEYS.includes(k), k);
  assert.ok(ACCOUNT_EXTRA_KEYS.includes('gpg_cup'));
  assert.ok(ACCOUNT_EXTRA_KEYS.includes('gpg_entry_quick'));
});

test('Konto-Hinweis: nur ohne Konto, mit Daten, nach der Eingewöhnung', () => {
  const base = { configured: true, signedIn: false, hasData: true, since: '2026-12-01' };
  assert.equal(A.accountHintDue({}, '2026-12-17', base), true);
  assert.equal(A.accountHintDue({}, '2026-12-17', { ...base, configured: false }), false);
  assert.equal(A.accountHintDue({}, '2026-12-17', { ...base, signedIn: true }), false);
  assert.equal(A.accountHintDue({}, '2026-12-17', { ...base, hasData: false }), false);
  // Schon einmal angemeldet gewesen (abgemeldet): keine Werbung
  assert.equal(A.accountHintDue({ uid: 'x' }, '2026-12-17', base), false);
  // Die ersten Tage noch nicht
  assert.equal(A.accountHintDue({}, '2026-12-03', base), false);
  assert.equal(A.accountHintDue({}, '2026-12-04', base), true);
  assert.equal(A.accountHintDue({}, '2026-12-17', { ...base, since: '' }), true);
  // Weggetippt: bis zum Tag X nicht
  assert.equal(A.accountHintDue({ hintSnz: '2026-12-31' }, '2026-12-17', base), false);
  assert.equal(A.accountHintDue({ hintSnz: '2026-12-31' }, '2026-12-31', base), true);
});

test('Konto-Hinweis: Pause wird länger, Vorteile wechseln', () => {
  assert.equal(A.accountHintSnooze(0, '2026-12-17'), '2026-12-31');
  assert.equal(A.accountHintSnooze(1, '2026-12-17'), '2027-01-16');
  assert.equal(A.accountHintSnooze(2, '2026-12-17'), '2027-02-15');
  assert.equal(A.accountHintSnooze(9, '2026-12-17'), '2027-02-15');
  const titles = [0, 1, 2, 3].map(n => A.accountHintPick(n).title);
  assert.equal(new Set(titles).size, 4);
  assert.equal(A.accountHintPick(4).title, titles[0]);
  const m = A.accountSanitizeMeta({ hintSnz: '2027-01-16', hintNo: 2 });
  assert.equal(m.hintSnz, '2027-01-16');
  assert.equal(m.hintNo, 2);
  assert.deepEqual([A.accountSanitizeMeta({ hintSnz: 'bad', hintNo: -1 }).hintSnz, A.accountSanitizeMeta({ hintNo: 1.5 }).hintNo], ['', 0]);
});

test('Hinweis auf die anderen Geräte nur mit Konto', () => {
  assert.equal(A.accountAllDevicesNote(false), '');
  assert.equal(A.accountAllDevicesNote(true), `\n\n${A.ACCOUNT_ALL_DEVICES_NOTE}`);
  assert.match(A.ACCOUNT_ALL_DEVICES_NOTE, /anderen Geräten/);
});

test('Runden-Eingang: Runden aus allen Einträgen sammeln, alle Einträge erledigen', () => {
  const round = id => ({ id, date: '2026-06-14', h: [] });
  const rows = [
    { id: 'a', payload: { app: 'golf-pocket-trainer', rounds: [round('r1')] } },
    { id: 'b', payload: { app: 'golf-pocket-trainer', rounds: [round('r2'), null] } },
    { id: 'c', payload: { app: 'etwas-anderes', rounds: [round('r3')] } },
    { id: 'd', payload: 'kaputt' },
    { payload: { app: 'golf-pocket-trainer', rounds: [round('r4')] } },
    null
  ];
  const { payload, ids } = A.accountInboxPayload(rows);
  assert.deepEqual(ids, ['a', 'b', 'c', 'd']);
  assert.equal(payload.app, 'golf-pocket-trainer');
  assert.deepEqual(payload.rounds.map(r => r.id), ['r1', 'r2']);
  assert.deepEqual(A.accountInboxPayload([{ id: 'x', payload: { app: 'golf-pocket-trainer', rounds: [] } }]), { payload: null, ids: ['x'] });
  assert.deepEqual(A.accountInboxPayload(null), { payload: null, ids: [] });
});
