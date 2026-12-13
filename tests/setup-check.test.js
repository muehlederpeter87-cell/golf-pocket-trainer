// Tests für den Setup-Check vor dem ersten Ball. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/setup-check.js');

const IDS = ['setup-grip', 'setup-align', 'setup-ball', 'setup-routine'];

test('Gilt nur für heute', () => {
  assert.deepEqual(S.setupCheckIdsFor({ d: '2026-12-13', ids: ['setup-grip', 'x', 'setup-grip'] }, '2026-12-13', IDS), ['setup-grip']);
  assert.deepEqual(S.setupCheckIdsFor({ d: '2026-12-12', ids: ['setup-grip'] }, '2026-12-13', IDS), []);
  assert.deepEqual(S.setupCheckIdsFor(null, '2026-12-13', IDS), []);
  assert.deepEqual(S.setupCheckIdsFor({ d: '2026-12-13', ids: 'setup-grip' }, '2026-12-13', IDS), []);
});

test('Rechts- und Linkshänder', () => {
  assert.equal(S.setupCheckText('an der Innenseite der {lead}en Ferse', 'r'), 'an der Innenseite der linken Ferse');
  assert.equal(S.setupCheckText('an der Innenseite der {lead}en Ferse', 'l'), 'an der Innenseite der rechten Ferse');
  assert.equal(S.setupCheckText('eine Ballbreite {lead}s der Mitte', 'r'), 'eine Ballbreite links der Mitte');
});

test('Nur auf der Range', () => {
  assert.equal(S.setupCheckFitsPlace('range'), true);
  assert.equal(S.setupCheckFitsPlace('both'), true);
  assert.equal(S.setupCheckFitsPlace('home'), false);
  assert.equal(S.setupCheckFitsPlace('green'), false);
  assert.equal(S.setupCheckFitsPlace('gym'), false);
});
