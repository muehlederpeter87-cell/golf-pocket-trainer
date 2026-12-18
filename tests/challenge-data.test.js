// Prüft die Challenge-Vorlagen gegen die vorhandenen Drills und das Material. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const D = new Function(`${read('data/drills.js')}; return { TRAINING_DRILLS, GOLF_GEAR };`)();
const W = new Function(`${read('data/warmups.js')}; return { GOLF_WARMUPS };`)();
const C = new Function(`${read('data/challenge.js')}; return { CHALLENGE_FOCUS, CHALLENGE_PROGRAMS, CHALLENGE_TESTS, CHALLENGE_CORE };`)();
const drillIds = new Set(D.TRAINING_DRILLS.map(d => d.id));
const focusKeys = new Set(C.CHALLENGE_FOCUS.map(f => f.key));

test('Fokusbereiche verweisen nur auf vorhandene Drills', () => {
  for (const f of C.CHALLENGE_FOCUS) {
    if (!f.drills) continue;
    for (const id of [...f.drills.home, ...f.drills.out]) assert.ok(drillIds.has(id), `${f.key}: ${id}`);
  }
  for (const [fk, byPlace] of Object.entries(C.CHALLENGE_CORE)) {
    assert.ok(focusKeys.has(fk), `CHALLENGE_CORE.${fk}`);
    for (const id of Object.values(byPlace).flat()) assert.ok(drillIds.has(id), `CHALLENGE_CORE.${fk}: ${id}`);
  }
});

test('Challenges: eindeutige Schlüssel, bekannte Bereiche, vorhandene Drills', () => {
  const keys = C.CHALLENGE_PROGRAMS.map(p => p.key);
  assert.equal(new Set(keys).size, keys.length, 'Schlüssel doppelt');
  for (const p of C.CHALLENGE_PROGRAMS) {
    assert.ok(p.title && p.pitch && p.goals.length, `${p.key}: Titel, Text, Ziele`);
    assert.equal(p.slots.length, p.perWeek, `${p.key}: ein Ort je Einheit`);
    for (const fk of p.focus) assert.ok(focusKeys.has(fk), `${p.key}: Bereich ${fk}`);
    for (const byPlace of Object.values(p.core || {})) {
      for (const id of Object.values(byPlace).flat()) assert.ok(drillIds.has(id), `${p.key}: ${id}`);
    }
  }
});

test('Jeder Bereich einer Challenge hat einen Eingangstest für ihren ersten Ort', () => {
  for (const p of C.CHALLENGE_PROGRAMS) {
    const variant = p.slots[0] === 'home' ? 'home' : 'out';
    const hasTest = p.focus.some(fk => (p.tests && p.tests[fk] && p.tests[fk][variant]) || (C.CHALLENGE_TESTS[fk] && C.CHALLENGE_TESTS[fk][variant]));
    assert.ok(hasTest, `${p.key}: kein Test für „${variant}“`);
  }
});

test('Tests nennen nur vorhandenes Material', () => {
  const all = [C.CHALLENGE_TESTS, ...C.CHALLENGE_PROGRAMS.map(p => p.tests || {})];
  for (const tests of all) {
    for (const [fk, byPlace] of Object.entries(tests)) {
      for (const t of Object.values(byPlace)) {
        assert.ok(t.title && t.how && t.max > 0, `${fk}: ${t.title}`);
        for (const g of t.gear || []) assert.ok(D.GOLF_GEAR[g], `${fk}: Material ${g}`);
      }
    }
  }
});

test('Aufwärmen: nur vorhandenes Material, Fitness ohne Schläger', () => {
  for (const [k, w] of Object.entries(W.GOLF_WARMUPS)) {
    assert.ok(w.title && w.steps.length, k);
    for (const g of w.gear) assert.ok(D.GOLF_GEAR[g], `${k}: Material ${g}`);
  }
  const clubs = ['putter', 'wedge', 'pw', 'sw', 'wedges', 'iron9', 'iron7', 'iron6', 'iron5', 'longiron', 'hybrid', 'wood3', 'driver', 'fullbag', 'anyclub'];
  assert.ok(W.GOLF_WARMUPS.homeFit, 'Fitness-Warm-up fehlt');
  assert.ok(!W.GOLF_WARMUPS.homeFit.gear.some(g => clubs.includes(g)), 'Fitness-Warm-up braucht keinen Schläger');
});

test('Fit für 18 Löcher (v4.121.0): Fitnessstudio zuerst, Tests für beide Bereiche, Laufband-Drills nur im Studio', () => {
  const p = C.CHALLENGE_PROGRAMS.find(x => x.key === 'fit18');
  assert.ok(p, 'Challenge fehlt');
  assert.equal(p.slots[0], 'gym');
  for (const fk of p.focus) assert.ok(p.tests[fk] && p.tests[fk].out, `Test für ${fk}`);
  const endurance = C.CHALLENGE_FOCUS.find(f => f.key === 'endurance');
  for (const id of endurance.drills.out) {
    const d = D.TRAINING_DRILLS.find(x => x.id === id);
    assert.deepEqual(d.places, ['gym'], id);
  }
  assert.ok(W.GOLF_WARMUPS.gym, 'Warm-up fürs Fitnessstudio fehlt');
});

test('Zweiter Test zuhause beim Putten: Putt-Rhythmus mit festem Metronom (v4.229.0)', () => {
  const x = C.CHALLENGE_TESTS.putting.homeExtra;
  assert.ok(x && /Putt-Rhythmus/.test(x.title), 'Putt-Rhythmus-Test fehlt');
  assert.deepEqual(x.metronome, { pattern: 'putt', bpm: 75, fixed: true });
  for (const g of x.gear) assert.ok(D.GOLF_GEAR[g], `Material ${g}`);
  assert.ok(x.max > 0);
});
