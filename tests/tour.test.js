// Tests für die Tour beim ersten Start. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/tour.js');
const P = require('../js/profile.js');

test('Tour nur für neue Nutzer', () => {
  const fresh = { tourDone: false, hasName: false, rounds: 0, activity: 0, checkins: 0 };
  assert.equal(T.tourShouldShow(fresh), true);
  assert.equal(T.tourShouldShow({ ...fresh, tourDone: true }), false);
  assert.equal(T.tourShouldShow({ ...fresh, hasName: true }), false);
  assert.equal(T.tourShouldShow({ ...fresh, rounds: 3 }), false);
  assert.equal(T.tourShouldShow({ ...fresh, activity: 1 }), false);
  assert.equal(T.tourShouldShow({ ...fresh, checkins: 1 }), false);
  assert.equal(T.tourShouldShow(null), false);
});

test('Antworten bereinigen', () => {
  assert.deepEqual(T.tourCleanGoals(['play', 'x', 'play', 'tech']), ['play', 'tech']);
  assert.deepEqual(T.tourCleanGoals('play'), []);
  assert.equal(T.tourCleanLevel('hcp'), 'hcp');
  assert.equal(T.tourCleanLevel('pro'), '');
});

test('Genau ein erster Schritt', () => {
  assert.equal(T.tourFirstStep(['play'], 'new').key, 'platzreife');   // Anfänger zuerst zur Platzreife
  assert.equal(T.tourFirstStep(['train', 'pr'], 'pr').key, 'platzreife');
  assert.equal(T.tourFirstStep(['play', 'train'], 'hcp').key, 'round'); // das zuerst gewählte Ziel zählt
  assert.equal(T.tourFirstStep(['train', 'play'], 'hcp').key, 'train');
  assert.equal(T.tourFirstStep(['hcp'], 'hcp').key, 'round');          // Handicap senken: erst eine Runde
  assert.equal(T.tourFirstStep(['tech'], 'pr').key, 'drills');
  assert.equal(T.tourFirstStep([], '').key, 'train');
  for (const s of [T.tourFirstStep(['play'], 'hcp'), T.tourFirstStep([], '')]) assert.ok(s.title && s.text && s.btn);
});

test('Bereiche passend zu den Zielen', () => {
  const a = T.tourAreasFor(['play']);
  assert.equal(a.length, 5);
  assert.deepEqual(a.filter(x => x.mine).map(x => x.key), ['play']);
  assert.deepEqual(T.tourAreasFor(['hcp']).filter(x => x.mine).map(x => x.key), ['performance', 'play']);
  assert.equal(T.tourAreasFor([]).some(x => x.mine), false);
});

test('Tour-Antworten im Profil', () => {
  const p = P.sanitizeProfile({ tour: '2026-12-13', why: ['play', 'play', 'tech', 'BÖSE', 5], lvl: 'pr' });
  assert.equal(p.tour, '2026-12-13');
  assert.deepEqual(p.why, ['play', 'tech']);
  assert.equal(p.lvl, 'pr');
  const bad = P.sanitizeProfile({ tour: 'heute', why: 'play', lvl: 'pro' });
  assert.equal(bad.tour, '');
  assert.deepEqual(bad.why, []);
  assert.equal(bad.lvl, '');
});

test('Ablauf: Willkommen, Idee, fünf Fragen, erster Schritt', () => {
  assert.equal(T.TOUR_STEP_KEYS[1], 'idea');
  assert.equal(T.TOUR_LOOP.length, 4);
  assert.equal(T.TOUR_STEP_KEYS[0], 'welcome');
  assert.equal(T.TOUR_STEP_KEYS[T.TOUR_STEP_KEYS.length - 1], 'done');
  assert.deepEqual(T.TOUR_QUESTIONS, ['goals', 'level', 'hcp', 'you', 'coach']);
});
