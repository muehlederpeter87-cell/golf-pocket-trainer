// Tests für das lokale Profil. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/profile.js');

test('Profil bereinigen', () => {
  assert.deepEqual(P.sanitizeProfile(null), P.emptyProfile());
  const p = P.sanitizeProfile({ n: '  Anna   Huber ', club: 'GC', home: 'GC Linz', tee: 'rot', g: 'w', hand: 'l', goal: 12.34, col: 3, since: '2026-12-08', skip: true });
  assert.equal(p.n, 'Anna Huber');
  assert.equal(p.tee, 'rot');
  assert.equal(p.g, 'w');
  assert.equal(p.hand, 'l');
  assert.equal(p.goal, 12.3);
  assert.equal(p.col, 3);
  assert.equal(p.since, '2026-12-08');
  assert.equal(p.skip, true);
  const bad = P.sanitizeProfile({ n: 5, tee: 'lila', g: 'x', hand: 'x', goal: 99, col: 42, since: 'gestern' });
  assert.equal(bad.n, '');
  assert.equal(bad.tee, 'gelb');
  assert.equal(bad.g, 'm');
  assert.equal(bad.hand, 'r');
  assert.equal(bad.goal, null);
  assert.equal(bad.col, 0);
  assert.equal(bad.since, '');
  assert.equal(P.sanitizeProfile({ goal: -2 }).goal, -2);   // Plus-Handicap
  assert.equal(P.sanitizeProfile({ goal: null }).goal, null);
  assert.equal(P.sanitizeProfile({ n: 'x'.repeat(40) }).n.length, 24);
});

test('Initialen, Vorname, Begrüßung', () => {
  assert.equal(P.profileInitials('Anna Maria Huber'), 'AH');
  assert.equal(P.profileInitials('peter'), 'PE');
  assert.equal(P.profileInitials('  '), '');
  assert.equal(P.profileFirstName('Anna Maria Huber'), 'Anna');
  assert.equal(P.profileFirstName(''), '');
  assert.equal(P.profileGreeting(7), 'Guten Morgen');
  assert.equal(P.profileGreeting(14), 'Hallo');
  assert.equal(P.profileGreeting(20), 'Guten Abend');
  assert.equal(P.profileGreeting(2), 'Gute Nacht');
});

test('Profilbild: nur bekannte Avatare', () => {
  const A = require('../js/avatars.js');
  assert.equal(P.emptyProfile().av, '');
  assert.equal(P.sanitizeProfile({ av: 'golfer3' }).av, 'golfer3');
  assert.equal(P.sanitizeProfile({ av: 'cap' }).av, '', 'alte gezeichnete Avatare fallen auf Initialen zurück');
  assert.equal(P.sanitizeProfile({ av: 'einhorn' }).av, '');
  assert.equal(P.sanitizeProfile({ av: 5 }).av, '');
  assert.equal(new Set(A.GOLFER_AVATAR_KEYS).size, A.GOLFER_AVATARS.length, 'Schlüssel eindeutig');
  for (const a of A.GOLFER_AVATARS) {
    assert.ok(require('fs').existsSync(require('path').join(__dirname, '..', a.src)), `${a.src} fehlt`);
    assert.match(A.golferAvatarHtml(a.key, a.label), /^<img class="pf-avatar-img" src="img\/avatars\/golfer-\d+\.webp"/, a.key);
    assert.ok(a.label, `${a.key} braucht eine Beschriftung`);
  }
  assert.equal(A.golferAvatarHtml('gibtsnicht'), '');
});

test('Avatar mit Markenlogo ist raus, gespeicherte bekommen Ersatz', () => {
  const A = require('../js/avatars.js');
  for (const old of ['golfer8']) {
    assert.ok(!A.GOLFER_AVATAR_KEYS.includes(old), `${old} steht noch in der Auswahl`);
    assert.ok(A.GOLFER_AVATAR_KEYS.includes(A.GOLFER_AVATAR_REPLACED[old]), `${old}: Ersatz fehlt`);
    assert.equal(P.sanitizeProfile({ av: old }).av, A.GOLFER_AVATAR_REPLACED[old]);
    assert.match(A.golferAvatarHtml(old), /golfer-(2|13)\.webp/);
  }
  assert.equal(A.GOLFER_AVATARS.length, 43);
  assert.ok(A.GOLFER_AVATAR_KEYS.includes('golfer12'), 'golfer12 ist ohne Logos zurück');
  assert.equal(A.golferAvatarKey('golfer44'), 'golfer44');
  assert.equal(A.golferAvatarKey('toString'), '');
});

test('Erinnerung an Profil und Coach kommt nach ein paar Tagen wieder', () => {
  assert.equal(P.SETUP_SNOOZE_DAYS, 3);
  assert.equal(P.setupSnoozeUntil('2026-12-12'), '2026-12-15');
  assert.equal(P.setupSnoozeUntil('2026-12-30'), '2027-01-02');
  assert.equal(P.setupSnoozeUntil('2028-02-27', 2), '2028-02-29');
  assert.equal(P.setupReminderDue('', '2026-12-12'), true);
  assert.equal(P.setupReminderDue('2026-12-15', '2026-12-14'), false);
  assert.equal(P.setupReminderDue('2026-12-15', '2026-12-15'), true);
  assert.equal(P.sanitizeProfile({ snz: '2026-12-15' }).snz, '2026-12-15');
  assert.equal(P.sanitizeProfile({ snz: 'morgen' }).snz, '');
});

test('Konto im Profil: aus, abgemeldet, angemeldet', () => {
  assert.equal(P.profileAccountSummary({ configured: false }), null);
  const out = P.profileAccountSummary({ configured: true, signedIn: false });
  assert.equal(out.on, false);
  assert.match(out.hint, /Bleibt auf diesem Gerät/);
  const inn = P.profileAccountSummary({ configured: true, signedIn: true, email: 'a@b.at', username: 'peter.golf', status: 'Abgeglichen · heute' });
  assert.equal(inn.on, true);
  assert.equal(inn.title, 'a@b.at');
  assert.deepEqual(inn.lines, ['Spielername @peter.golf', 'Abgeglichen · heute']);
  assert.doesNotMatch(inn.hint, /Bleibt auf diesem Gerät/);
  // Spielername noch nicht geladen: keine Zeile; keiner gewählt: Hinweis auf Golffreunde
  assert.equal(P.profileAccountSummary({ configured: true, signedIn: true, email: 'a@b.at' }).lines.length, 0);
  assert.match(P.profileAccountSummary({ configured: true, signedIn: true, email: 'a@b.at', username: '' }).lines[0], /Golffreunde/);
});
