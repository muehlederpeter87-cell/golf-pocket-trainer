// Tests für den Einstieg für Neue (v4.160.0). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const N = require('../js/newcomer.js');

const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'data/drills.js'), 'utf8');
const { TRAINING_DRILLS } = vm.runInNewContext(`${code}\n;({ TRAINING_DRILLS })`);
const placesOf = d => d.places || [];

test('Schnell-Eingabe: Neue starten mit Schnell, gespeicherte Wahl gilt', () => {
  assert.equal(N.entryQuickDefault(null, false), true);
  assert.equal(N.entryQuickDefault(null, true), false);
  assert.equal(N.entryQuickDefault('1', true), true);
  assert.equal(N.entryQuickDefault('0', false), false);
});

test('Winter heißt Dezember bis Februar', () => {
  assert.deepEqual([12, 1, 2, 3, 11, 7].map(N.drillPickIsWinter), [true, true, true, false, false, false]);
});

test('Anfänger bekommen Grundlagen, Putten und Kurzspiel', () => {
  const picks = N.drillPicksForYou(TRAINING_DRILLS, { level: 'new', month: 6, placesOf });
  assert.deepEqual(picks.map(d => d.topic), ['basics', 'putting', 'short']);
});

test('Der größte Hebel aus den Runden kommt zuerst, mit zwei Drills', () => {
  const picks = N.drillPicksForYou(TRAINING_DRILLS, { tipKey: 'approach', level: 'hcp', month: 6, placesOf });
  assert.equal(picks.length, 3);
  assert.deepEqual(picks.slice(0, 2).map(d => d.topic), ['approach', 'approach']);
  assert.notEqual(picks[0].id, picks[1].id);
});

test('Technik ohne Rundendaten beginnt beim Abschlag', () => {
  const picks = N.drillPicksForYou(TRAINING_DRILLS, { goals: ['tech'], month: 6, placesOf });
  assert.equal(picks[0].topic, 'tee');
});

test('Im Winter bevorzugt Drills für zuhause, wo es sie gibt', () => {
  const picks = N.drillPicksForYou(TRAINING_DRILLS, { month: 12, placesOf });
  for (const d of picks) {
    const homeExists = TRAINING_DRILLS.some(x => x.topic === d.topic && placesOf(x).includes('home'));
    if (homeExists) assert.ok(placesOf(d).includes('home'), `${d.id} geht nicht zuhause`);
  }
});

test('Schon oft trainierte Drills rücken nach hinten, die Auswahl wechselt', () => {
  const first = N.drillPicksForYou(TRAINING_DRILLS, { level: 'new', month: 6, placesOf });
  const reps = Object.fromEntries(first.map(d => [d.id, 3]));
  const next = N.drillPicksForYou(TRAINING_DRILLS, { level: 'new', month: 6, placesOf, reps });
  for (const d of next) assert.ok(!first.includes(d), `${d.id} kommt wieder dran`);
});

test('Nie mehr als drei und keine doppelten Drills', () => {
  for (const ctx of [{}, { tipKey: 'putting' }, { level: 'new', tipKey: 'basics' }, { goals: ['pr', 'tech'], month: 1 }]) {
    const picks = N.drillPicksForYou(TRAINING_DRILLS, { ...ctx, placesOf });
    assert.ok(picks.length <= 3 && picks.length > 0);
    assert.equal(new Set(picks.map(d => d.id)).size, picks.length);
  }
  assert.deepEqual(N.drillPicksForYou([], {}), []);
});
