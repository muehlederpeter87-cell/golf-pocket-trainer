const test = require('node:test');
const assert = require('node:assert/strict');
const { kdKey, kdForRound, kdFresh, kdNamesText, kdToastText } = require('../js/kudos.js');

const MAX = '11111111-1111-1111-1111-111111111111';
const EVA = '22222222-2222-2222-2222-222222222222';
const list = [
  { from_uid: MAX, target: 'r1', at: '2026-12-19T10:00:00Z' },
  { from_uid: EVA, target: 'r1', at: '2026-12-19T09:00:00Z' },
  { from_uid: MAX, target: 'r2', at: '2026-12-18T09:00:00Z' }
];

test('Kudos je Runde', () => {
  assert.equal(kdForRound(list, 'r1').length, 2);
  assert.equal(kdForRound(list, 'r3').length, 0);
  assert.deepEqual(kdForRound(null, 'r1'), []);
});

test('Nur neue Kudos werden gemeldet', () => {
  assert.equal(kdFresh(list, [kdKey(MAX, 'r1'), kdKey(MAX, 'r2')]).length, 1);
  assert.equal(kdFresh(list, []).length, 3);
  assert.equal(kdFresh(list, list.map(k => kdKey(k.from_uid, k.target))).length, 0);
});

test('Namen lesbar aufzählen', () => {
  assert.equal(kdNamesText([]), '');
  assert.equal(kdNamesText(['Max']), 'Max');
  assert.equal(kdNamesText(['Max', 'Eva']), 'Max und Eva');
  assert.equal(kdNamesText(['Max', 'Eva', 'Tom']), 'Max, Eva und Tom');
  assert.equal(kdNamesText(['Max', 'Eva', 'Tom', 'Ana', 'Leo']), 'Max, Eva und 3 weitere');
});

test('Hinweistext für neue Kudos', () => {
  const course = t => (t === 'r1' ? 'Sterngartl' : '');
  assert.equal(kdToastText([], course), '');
  assert.equal(kdToastText([{ target: 'r1', name: 'Max' }], course), 'Max feiert deine Runde auf Sterngartl 👏');
  assert.equal(kdToastText([{ target: 'r1', name: 'Max' }, { target: 'r1', name: 'Eva' }], course), 'Max und Eva feiern deine Runde auf Sterngartl 👏');
  assert.equal(kdToastText([{ target: 'r9', name: 'Max' }], course), 'Max feiert deine Runde 👏');
  assert.equal(kdToastText([{ target: 'r1', name: 'Max' }, { target: 'r2', name: 'Max' }], course), '2 neue Kudos für deine Runden 👏');
});
