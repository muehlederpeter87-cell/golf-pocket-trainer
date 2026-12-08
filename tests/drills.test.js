// Tests für die Einteilung der Drills in Rubriken (v4.83.0). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'data/drills.js'), 'utf8');
const { TRAINING_DRILLS, DRILL_TOPICS, DRILL_PLACES } = vm.runInNewContext(`${code}\n;({ TRAINING_DRILLS, DRILL_TOPICS, DRILL_PLACES })`);
const roundStats = require('../js/round-stats.js');

test('jeder Drill hat eine gültige Rubrik', () => {
  const keys = DRILL_TOPICS.map(t => t.key);
  for (const d of TRAINING_DRILLS) assert.ok(keys.includes(d.topic), `${d.id}: Rubrik „${d.topic}“ unbekannt`);
});

test('jede Rubrik hat Übungen, Performance-Bereiche heißen wie die Rubriken', () => {
  for (const t of DRILL_TOPICS) assert.ok(TRAINING_DRILLS.some(d => d.topic === t.key), `Rubrik ${t.key} ist leer`);
  for (const a of roundStats.PERF_AREAS) {
    const t = DRILL_TOPICS.find(x => x.key === a.key);
    assert.ok(t, `Performance-Bereich ${a.key} fehlt als Rubrik`);
    assert.equal(t.label, a.label);
  }
});

test('keine alten Rubrik-Namen mehr in den Drills', () => {
  for (const d of TRAINING_DRILLS) {
    assert.ok(!/Winter & Indoor|Warm-up & Platz|Eisenschläge|^Wedges$|Setup & Griff|^Driver$/.test(d.disciplineLabel), `${d.id}: ${d.disciplineLabel}`);
  }
});

test('Orte sind bekannt, Drills für zu Hause sind auf alle Themen verteilt', () => {
  const placeKeys = DRILL_PLACES.map(p => p.key);
  for (const d of TRAINING_DRILLS) for (const p of d.places || []) assert.ok(placeKeys.includes(p), `${d.id}: Ort ${p}`);
  const homeTopics = new Set(TRAINING_DRILLS.filter(d => d.discipline === 'indoor').map(d => d.topic));
  assert.ok(homeTopics.size >= 5);
});
