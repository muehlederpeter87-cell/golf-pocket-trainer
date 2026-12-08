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
