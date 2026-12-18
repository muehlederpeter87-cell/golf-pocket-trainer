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

test('Fitnessstudio (v4.121.0): Laufband-Drills mit Material, nicht im Plan für zu Hause', () => {
  const gym = TRAINING_DRILLS.filter(d => (d.places || []).includes('gym'));
  assert.ok(gym.length >= 5);
  const gearCode = `${code}\n;({ DRILL_GEAR, GOLF_GEAR })`;
  const { DRILL_GEAR, GOLF_GEAR } = vm.runInNewContext(gearCode);
  for (const d of gym) {
    assert.equal(d.topic, 'fitness', `${d.id}: Rubrik`);
    assert.ok(d.videoId, `${d.id}: Video`);
    assert.ok((DRILL_GEAR[d.id] || []).length, `${d.id}: Material`);
    for (const g of DRILL_GEAR[d.id]) assert.ok(GOLF_GEAR[g], `${d.id}: Material ${g}`);
  }
  const checkin = fs.readFileSync(path.join(root, 'js/checkin.js'), 'utf8');
  assert.match(checkin, /d\.topic === 'fitness' && \(placeKey === 'gym' \|\| drillPlaces\(d\)\.some\(p => p !== 'gym'\)\)/);
});

test('v4.230.0: 12 neue Drills für dünne Bereiche – eindeutig, mit Video und Material', () => {
  const { DRILL_GEAR, GOLF_GEAR } = vm.runInNewContext(`${code}\n;({ DRILL_GEAR, GOLF_GEAR })`);
  const ids = ['drill-indoor-breath', 'drill-indoor-gameplan', 'drill-mental-callout', 'drill-hybrid-sweep', 'drill-wood-teeladder', 'drill-iron-slopes',
    'drill-wedge-rough', 'drill-putt-break', 'drill-putt-downhill', 'drill-wedge-lob', 'drill-bunker-long', 'drill-indoor-driver-setup'];
  const all = TRAINING_DRILLS.map(d => d.id);
  assert.equal(new Set(all).size, all.length, 'Drill-IDs doppelt');
  for (const id of ids) {
    const d = TRAINING_DRILLS.find(x => x.id === id);
    assert.ok(d, `${id} fehlt`);
    assert.ok(d.videoId && d.videoTitle && d.videoChannel, `${id}: Video`);
    assert.equal(d.steps.length, 3, `${id}: Schritte`);
    assert.match(d.durationBalls, /\d+\s*Min/, `${id}: Dauer`);
    assert.ok((DRILL_GEAR[id] || []).length, `${id}: Material`);
    for (const g of DRILL_GEAR[id]) assert.ok(GOLF_GEAR[g], `${id}: Material ${g}`);
  }
  // Platz & Kopf hat jetzt Drills zuhause und auf dem Übungsgrün
  const courseHome = TRAINING_DRILLS.filter(d => d.topic === 'course' && d.discipline === 'indoor');
  assert.ok(courseHome.length >= 3);
  assert.ok(TRAINING_DRILLS.some(d => d.topic === 'course' && (d.places || []).includes('green')));
});

test('Abschluss-Drucktest im Tagestraining passt zum Ort', () => {
  const checkin = fs.readFileSync(path.join(root, 'js/checkin.js'), 'utf8');
  assert.match(checkin, /d\.discipline === 'warmup' && fits\(d\)/);
});
