const test = require('node:test');
const assert = require('node:assert');

// friends.js nutzt Helfer aus app.js/hcp.js – für den Test genügen einfache Stellvertreter
global.isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
global.sanitizeHcp = (v) => (typeof v === 'number' && v >= -10 && v <= 54 ? v : null);
const { sanitizeFriends, friendDefaultCol } = require('../js/friends.js');

test('Golffreunde: Avatar und Farbe werden geprüft', () => {
  const out = sanitizeFriends([
    { id: 'fa1', n: 'Max', hi: 12.4, av: 'golfer6', col: 3 },
    { id: 'fa2', n: 'Tom', hi: null, av: 'gibtsnicht', col: 99 },
    { id: 'fa3', n: 'Lea' }
  ]);
  assert.deepStrictEqual(out[0], { id: 'fa1', n: 'Max', hi: 12.4, av: 'golfer6', col: 3 });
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

test('Zusammenführen: Golffreund behält Namen und Runden, bekommt die Verbindung', () => {
  const { friendMergeInto } = require('../js/friends.js');
  const uid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const friends = [
    { id: 'fa', n: 'Maxi', hi: 20, av: '', col: 1 },
    { id: 'fb', n: 'Max Huber', hi: 18.4, av: 'golfer-3', col: 4, uid, un: 'max.h' },
    { id: 'fc', n: 'Anna', hi: null, av: '', col: 2 }
  ];
  const rounds = [
    { id: 'r1', pl: [{ n: 'Maxi' }, { n: 'Anna' }] },
    { id: 'r2', pl: [{ n: 'max huber' }] },
    { id: 'r3', pl: [{ n: 'Max Huber' }, { n: 'Maxi' }] }
  ];
  const res = friendMergeInto(friends, rounds, 'fa', 'fb');
  assert.equal(res.friends.length, 2);
  assert.deepEqual(res.friends[0], { id: 'fa', n: 'Maxi', hi: 18.4, av: 'golfer-3', col: 4, uid, un: 'max.h' });
  assert.deepEqual(res.rounds[1].pl, [{ n: 'Maxi' }]);
  // Beide in derselben Runde: zwei Personen, nicht umbenennen
  assert.deepEqual(res.rounds[2].pl, rounds[2].pl);
  assert.equal(res.rounds[0], rounds[0]);
  assert.equal(res.renamed, 1);
  // Nur von verbunden nach unverbunden
  assert.equal(friendMergeInto(friends, rounds, 'fb', 'fa'), null);
  assert.equal(friendMergeInto(friends, rounds, 'fa', 'fc'), null);
  assert.equal(friendMergeInto(friends, rounds, 'fa', 'fa'), null);
});
