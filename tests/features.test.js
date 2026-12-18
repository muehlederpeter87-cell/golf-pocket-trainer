// „Was die App kann“ (v4.213.0): jeder Bereich hat Nutzen, Stichpunkte und ein Ziel, das es gibt
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { FEATURE_SECTIONS, FEATURE_MENU_TARGETS, featureByKey } = require('../js/features.js');

const app = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
const sectionKeys = [...app.match(/const sections = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): 'tab\w+'/g)].map(m => m[1]);

test('jeder Bereich ist vollständig und eindeutig', () => {
  const keys = new Set();
  for (const s of FEATURE_SECTIONS) {
    assert.ok(!keys.has(s.key), `doppelter Schlüssel ${s.key}`);
    keys.add(s.key);
    for (const f of ['icon', 'label', 'title', 'text', 'cta', 'go']) assert.ok(s[f], `${s.key}: ${f} fehlt`);
    assert.ok(s.points.length >= 2 && s.points.length <= 3, `${s.key}: zwei bis drei Stichpunkte`);
  }
  assert.equal(featureByKey('play').go, 'rounds');
  assert.equal(featureByKey('gibtsnicht'), null);
});

test('jeder Knopf führt zu einer Seite, die es gibt', () => {
  for (const s of FEATURE_SECTIONS) assert.ok(sectionKeys.includes(s.go), `${s.key}: Ziel ${s.go} gibt es nicht`);
  for (const t of FEATURE_MENU_TARGETS) assert.ok(sectionKeys.includes(t), `Menü-Ziel ${t} gibt es nicht`);
  assert.ok(sectionKeys.includes('features'));
});
