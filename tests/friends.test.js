const test = require('node:test');
const assert = require('node:assert');

// friends.js nutzt Helfer aus app.js/hcp.js – für den Test genügen einfache Stellvertreter
global.isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
global.sanitizeHcp = (v) => (typeof v === 'number' && v >= -10 && v <= 54 ? v : null);
const { sanitizeFriends, friendDefaultCol } = require('../js/friends.js');

test('Golffreunde: Avatar und Farbe werden geprüft', () => {
  const out = sanitizeFriends([
    { id: 'fa1', n: 'Max', hi: 12.4, av: 'mustardcap', col: 3 },
    { id: 'fa2', n: 'Tom', hi: null, av: 'gibtsnicht', col: 99 },
    { id: 'fa3', n: 'Lea' }
  ]);
  assert.deepStrictEqual(out[0], { id: 'fa1', n: 'Max', hi: 12.4, av: 'mustardcap', col: 3 });
  assert.equal(out[1].av, '');
  assert.equal(out[1].col, friendDefaultCol('Tom'));
  assert.equal(out[2].av, '');
  assert.ok(out[2].col >= 0 && out[2].col < 6);
});

test('Golffreunde: Startfarbe hängt nur vom Namen ab', () => {
  assert.equal(friendDefaultCol('Anna'), friendDefaultCol('anna'));
  const cols = new Set(['Anna', 'Ben', 'Chris', 'Dora', 'Emil', 'Fritz', 'Gabi', 'Hans'].map(friendDefaultCol));
  assert.ok(cols.size >= 3);
});
