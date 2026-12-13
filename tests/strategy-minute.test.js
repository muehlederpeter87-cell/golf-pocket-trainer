// Strategie-Minute vom Coach (v4.155.0). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const src = read('js/strategy-minute.js');
const pure = src.slice(0, src.indexOf('/* ---------- App-Teil'));
const M = new Function(`${read('data/scratch.js')}; ${pure}
  return { SCRATCH_PILLARS, strategyMinutePick, strategyBriefingPick };`)();
const P = M.SCRATCH_PILLARS;
const ids = r => (r ? r.pillar.id : null);

test('Jedes Prinzip hat Kern und Satz fürs Briefing', () => {
  for (const p of P) assert.ok(p.core && p.cue, p.id);
});

test('Nicht am Tag der Tour und nicht ohne Tour', () => {
  assert.equal(M.strategyMinutePick(P, {}, '2026-12-13', [], '2026-12-13'), null);
  assert.equal(M.strategyMinutePick(P, {}, '2026-12-13', [], ''), null);
  assert.equal(ids(M.strategyMinutePick(P, {}, '2026-12-14', [], '2026-12-13')), 'scratch-no-doubles');
});

test('Zuerst das Prinzip zur größten Baustelle', () => {
  assert.equal(ids(M.strategyMinutePick(P, {}, '2026-12-20', ['putting', 'tee'], '2026-12-01')), 'scratch-putting');
});

test('Höchstens einmal pro Woche', () => {
  const seen = { 'scratch-putting': '2026-12-15' };
  assert.equal(M.strategyMinutePick(P, seen, '2026-12-20', [], '2026-12-01'), null);
  assert.ok(M.strategyMinutePick(P, seen, '2026-12-22', [], '2026-12-01'));
});

test('Baustelle wiederholt sich nach drei Wochen, sonst geht es der Reihe nach weiter', () => {
  const seen = { 'scratch-putting': '2026-12-01' };
  assert.equal(ids(M.strategyMinutePick(P, seen, '2026-12-10', ['putting'], '2026-11-01')), 'scratch-no-doubles');
  assert.equal(ids(M.strategyMinutePick(P, seen, '2026-12-22', ['putting'], '2026-11-01')), 'scratch-putting');
});

test('Alle gelesen: das am längsten her gelesene kommt nach 8 Wochen wieder', () => {
  const seen = Object.fromEntries(P.map((p, i) => [p.id, `2026-0${1 + Math.floor(i / 4)}-1${i % 4}`]));
  assert.equal(M.strategyMinutePick(P, seen, '2026-03-01', [], '2025-12-01'), null);
  assert.equal(ids(M.strategyMinutePick(P, seen, '2026-04-01', [], '2025-12-01')), 'scratch-no-doubles');
});

test('Briefing: Satz zur Baustelle, sonst wechselnd', () => {
  assert.equal(M.strategyBriefingPick(P, ['approach'], '2026-12-13').id, 'scratch-decade-targets');
  const a = M.strategyBriefingPick(P, [], '2026-12-13').id;
  const b = M.strategyBriefingPick(P, [], '2026-12-14').id;
  assert.notEqual(a, b);
});
