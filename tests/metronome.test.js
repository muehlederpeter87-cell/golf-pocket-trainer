// Tests für das eingebaute Metronom (reine Funktionen). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/metronome.js');

test('3:1-Schwung: 3 Klicks Rückschwung, Treffmoment auf 4, dann 4 stille Schläge', () => {
  const b = M.METRONOME_PATTERNS.swing31.beats;
  assert.deepEqual(b.slice(0, 4), ['start', 'tick', 'top', 'hit']);
  assert.equal(b.filter(x => x === 'rest').length, 4);
  assert.ok(M.metronomeTone('hit').freq > M.metronomeTone('start').freq, 'Treffmoment klingt höher');
  assert.equal(M.metronomeTone('rest'), null);
});

test('Putt-Rhythmus: zurück und treffen im Wechsel', () => {
  assert.deepEqual(M.METRONOME_PATTERNS.putt.beats, ['start', 'hit']);
});

test('Tempo bleibt zwischen 40 und 160', () => {
  assert.equal(M.clampMetronomeBpm(10), 40);
  assert.equal(M.clampMetronomeBpm(300), 160);
  assert.equal(M.clampMetronomeBpm('76'), 76);
  assert.equal(M.clampMetronomeBpm('abc'), null);
});

test('Drills mit Metronom haben ein gültiges Muster', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'data', 'drills.js'), 'utf8');
  const found = [...src.matchAll(/metronome: \{ pattern: '([a-z0-9]+)', bpm: (\d+) \}/g)];
  assert.ok(found.length >= 2);
  for (const [, pattern, bpm] of found) {
    assert.ok(M.METRONOME_PATTERNS[pattern], `Muster ${pattern}`);
    assert.equal(M.clampMetronomeBpm(bpm), Number(bpm));
  }
});

test('Festes Tempo (Rhythmus-Test) ignoriert gemerkte Werte', () => {
  assert.equal(M.metronomeBpmFor('test-driving-home', { pattern: 'swing31', bpm: 76, fixed: true }), 76);
});

test('Rhythmus-Test der Challenge hat ein festes 3:1-Metronom', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'data', 'challenge.js'), 'utf8');
  assert.match(src, /Rhythmus-Test[^\n]*metronome: \{ pattern: 'swing31', bpm: 76, fixed: true \}/);
});
