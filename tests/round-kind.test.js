// Tests für Rundenart und Titel (js/round-kind.js). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../js/round-kind.js');

test('Art und Titel werden geprüft', () => {
  assert.equal(K.sanitizeRoundKind('training'), 'training');
  assert.equal(K.sanitizeRoundKind('test'), null);
  assert.equal(K.sanitizeRoundKind('__proto__'), null);
  assert.equal(K.sanitizeRoundKind(null), null);
  assert.equal(K.sanitizeRoundTitle('  Club  meisterschaft '), 'Club meisterschaft');
  assert.equal(K.sanitizeRoundTitle(42), '');
  assert.equal(K.sanitizeRoundTitle('x'.repeat(80)).length, K.ROUND_TITLE_MAX);
});

test('Automatische Art: Turnier vor Cup vor Freie Runde – nie Training', () => {
  assert.equal(K.roundKindAuto({}), 'free');
  assert.equal(K.roundKindAuto({ cup: true }), 'cup');
  assert.equal(K.roundKindAuto({ cup: true, tournament: true }), 'tournament');
  assert.equal(K.roundKindOf({ kind: 'fun' }, { tournament: true }), 'fun');
  assert.equal(K.roundKindOf({ kind: 'quatsch' }, { cup: true }), 'cup');
});

test('Nur eine gewählte Trainingsrunde fällt aus der Statistik', () => {
  assert.equal(K.roundCountsInStats({}), true);
  assert.equal(K.roundCountsInStats({ kind: 'fun' }), true);
  assert.equal(K.roundCountsInStats({ kind: 'tournament' }), true);
  assert.equal(K.roundCountsInStats({ kind: 'training' }), false);
  assert.ok(K.ROUND_KIND_ORDER.filter(k => K.ROUND_KINDS[k].noStats).length === 1);
});

test('Name: eigener Titel vor der Art', () => {
  assert.equal(K.roundKindLabel({ title: 'Mit Papa' }, {}), 'Mit Papa');
  assert.equal(K.roundKindLabel({}, { cup: true }), 'Cup-Runde');
  assert.equal(K.roundKindLabel({ kind: 'training', title: '  ' }, {}), 'Trainingsrunde');
});
