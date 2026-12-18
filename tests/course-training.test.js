// Tests für den Trainingsplan auf der Trainingsrunde (js/course-training.js). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'data/course-drills.js'), 'utf8');
global.COURSE_DRILLS = vm.runInNewContext(`${code}\n;COURSE_DRILLS`);
const C = require('../js/course-training.js');

const H = (pars, scores, extra = {}) => pars.map((par, i) => ({ par, s: scores[i] ?? null, p: extra.p ? extra.p[i] ?? null : null, fw: extra.fw ? extra.fw[i] ?? null : null }));
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('Katalog: 12 Aufgaben, eindeutig, je Art mindestens 6', () => {
  const ids = COURSE_DRILLS.map(d => d.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(COURSE_DRILLS.filter(d => d.type === 'score').length >= 6);
  assert.ok(COURSE_DRILLS.filter(d => d.type === 'rule').length >= 6);
  COURSE_DRILLS.forEach(d => assert.ok(d.title && d.how && d.icon, d.id));
});

test('Blöcke zu 3 Löchern', () => {
  assert.equal(C.ctBlocks(18).length, 6);
  assert.deepEqual(C.ctBlocks(9)[2], { from: 6, to: 8 });
});

test('Plan wird geprüft', () => {
  assert.equal(C.sanitizeTrainingPlan(null, 18), null);
  assert.equal(C.sanitizeTrainingPlan([{ t: 'hcp' }], 18), null);
  const ok = C.sanitizeTrainingPlan([{ t: 'hcp', ok: true }, { t: 'irons', ok: false }, { t: 'par' }], 9);
  assert.deepEqual(ok, [{ t: 'hcp' }, { t: 'irons', ok: false }, { t: 'par' }]);
  assert.equal(C.sanitizeTrainingPlan([{ t: 'hcp' }, { t: 'quatsch' }, { t: 'par' }], 9), null);
});

test('Zufallsplan: abwechselnd, keine doppelt, Fairway nur mit Par 4/5', () => {
  const pars = [4, 4, 3, 5, 4, 3, 4, 5, 4, 3, 3, 3, 4, 4, 5, 3, 4, 4];
  for (let k = 0; k < 20; k++) {
    const plan = C.ctRandomPlan(pars, seq([Math.random(), Math.random(), Math.random()]));
    assert.equal(plan.length, 6);
    assert.equal(new Set(plan).size, 6);
    const types = plan.map(id => COURSE_DRILLS.find(d => d.id === id).type);
    for (let i = 1; i < 6; i++) assert.notEqual(types[i], types[i - 1]);
    assert.notEqual(plan[3], 'fairway'); // Loch 10–12 sind nur Par 3
  }
});

test('Gegen dein Handicap: 6 Punkte netto', () => {
  // Hcp 18 ohne Stroke-Index: 1 Schlag pro Loch
  assert.equal(C.ctEvalBlock({ t: 'hcp' }, H([4, 4, 4], [5, 5, 5]), { hcp: 18, n: 18 }).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'hcp' }, H([4, 4, 4], [5, 6, 5]), { hcp: 18, n: 18 }).state, 'miss');
  assert.equal(C.ctEvalBlock({ t: 'hcp' }, H([4, 4, 4], [5, 5]), { hcp: 18, n: 18 }).state, 'pending');
  // ohne Handicap: gegen Par
  assert.equal(C.ctEvalBlock({ t: 'hcp' }, H([4, 4, 4], [4, 4, 4]), { hcp: null }).state, 'ok');
  // mit Stroke-Index: Hcp 2 → Schläge auf SI 1 und 2
  assert.equal(C.ctEvalBlock({ t: 'hcp' }, H([4, 4, 4], [5, 5, 4]), { hcp: 2, si: [1, 2, 18] }).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'hcp' }, H([4, 4, 4], [5, 5, 4]), { hcp: 2, si: [1, 17, 18] }).state, 'miss');
});

test('Bogey-Bremse, Par-Jagd, Kein 3-Putt, Fairway, Grün', () => {
  assert.equal(C.ctEvalBlock({ t: 'nodouble' }, H([4, 4, 4], [6]), {}).state, 'miss');
  assert.equal(C.ctEvalBlock({ t: 'nodouble' }, H([4, 4, 4], [5, 5, 3]), {}).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'par' }, H([4, 4, 4], [4]), { hcp: 20 }).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'par' }, H([4, 4, 4], [4]), { hcp: 8 }).state, 'pending');
  assert.equal(C.ctEvalBlock({ t: 'par' }, H([4, 4, 4], [5, 5]), { hcp: 8 }).state, 'miss');
  assert.equal(C.ctEvalBlock({ t: 'no3putt' }, H([4, 4, 4], [5, 5, 5], { p: [2, 3, 2] }), {}).state, 'miss');
  assert.equal(C.ctEvalBlock({ t: 'no3putt' }, H([4, 4, 4], [5, 5, 5], { p: [2, 2, 1] }), {}).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'no3putt' }, H([4, 4, 4], [5, 5, 5], { p: [2, null, 1] }), {}).state, 'na');
  assert.equal(C.ctEvalBlock({ t: 'fairway' }, H([4, 3, 5], [5, 3, 6], { fw: ['hit', null, 'left'] }), {}).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'fairway' }, H([4, 4, 4], [5, 5, 5], { fw: ['left', 'hit', 'right'] }), {}).state, 'miss');
  assert.equal(C.ctEvalBlock({ t: 'fairway' }, H([3, 3, 3], [3, 3, 3]), {}).state, 'na');
  assert.equal(C.ctEvalBlock({ t: 'gir' }, H([4, 4, 4], [4], { p: [2] }), {}).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'gir' }, H([4, 4, 4], [5, 5, 5], { p: [1, 1, 2] }), {}).state, 'miss');
});

test('Regel-Aufgaben: erst bestätigen, dann gewertet', () => {
  assert.equal(C.ctEvalBlock({ t: 'irons' }, H([4, 4, 4], [5, 5]), {}).state, 'pending');
  assert.equal(C.ctEvalBlock({ t: 'irons' }, H([4, 4, 4], [5, 5, 5]), {}).state, 'confirm');
  assert.equal(C.ctEvalBlock({ t: 'irons', ok: true }, H([4, 4, 4], [5, 5, 5]), {}).state, 'ok');
  assert.equal(C.ctEvalBlock({ t: 'irons', ok: false }, H([4, 4, 4], [5, 5, 5]), {}).state, 'miss');
});

test('Ganzer Plan und Zusammenfassung', () => {
  const h = H([4, 4, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 4, 4, 4]);
  const blocks = C.ctEvalPlan([{ t: 'nodouble' }, { t: 'routine', ok: true }, { t: 'par' }], h, { hcp: 20 });
  assert.deepEqual(blocks.map(b => b.state), ['ok', 'ok', 'pending']);
  assert.deepEqual(C.ctSummary(blocks), { total: 3, ok: 2, finished: 2 });
});

test('Stufe 2: Coach-Baustellen führen zu passenden Aufgaben', () => {
  assert.deepEqual(C.ctLeakDrills(['putting', 'doubles']), ['no3putt', 'routine', 'nodouble', 'center']);
  assert.deepEqual(C.ctLeakDrills([]), []);
  Object.values(C.CT_LEAK_DRILLS).flat().forEach(id => assert.ok(COURSE_DRILLS.some(d => d.id === id), id));
});

test('Stufe 2: bevorzugte Aufgaben kommen zuerst, abwechselnd bleibt', () => {
  const pars = Array(18).fill(4);
  const plan = C.ctBuildPlan(pars, ['no3putt', 'routine', 'nodouble', 'irons'], () => 0.3);
  assert.equal(plan[0], 'no3putt');      // beginnt mit der Art der ersten bevorzugten
  assert.equal(plan[1], 'routine');
  assert.equal(plan[2], 'nodouble');
  assert.equal(plan[3], 'irons');
  assert.equal(new Set(plan).size, 6);
  // Fairway-Serie passt nicht auf reine Par-3-Blöcke, auch wenn bevorzugt
  const p3 = C.ctBuildPlan([3, 3, 3, 3, 3, 3, 3, 3, 3], ['fairway'], () => 0.1);
  assert.ok(!p3.includes('fairway'));
});

test('Stufe 2: Verlauf je Aufgabe zählt nur entschiedene Blöcke', () => {
  const h = C.ctAggregate([
    { date: '2026-12-01', t: 'no3putt', state: 'miss' },
    { date: '2026-12-10', t: 'no3putt', state: 'ok' },
    { date: '2026-12-05', t: 'no3putt', state: 'na' },
    { date: '2026-12-12', t: 'irons', state: 'confirm' },
    { date: '2026-12-12', t: 'irons', state: 'ok' }
  ]);
  assert.deepEqual(h.no3putt, { tries: 2, ok: 1, recent: [true, false] });
  assert.deepEqual(h.irons, { tries: 1, ok: 1, recent: [true] });
});
