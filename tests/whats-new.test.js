// Tests für den Dialog „Was ist neu?“ (reine Funktionen). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../js/whats-new.js');

const E = [
  { version: 'v4.95.1', title: 'c', notes: [] },
  { version: 'v4.95.0', title: 'b', notes: [] },
  { version: 'v4.94.0', title: 'a', notes: [] },
  { version: 'v4.9.0', title: 'alt', notes: [] }
];

test('Versionen vergleichen', () => {
  assert.deepEqual(W.parseAppVersion('v4.95.1'), [4, 95, 1]);
  assert.deepEqual(W.parseAppVersion('4.95'), [4, 95, 0]);
  assert.equal(W.parseAppVersion('kaputt'), null);
  assert.ok(W.compareAppVersions('v4.95.0', 'v4.9.0') > 0); // numerisch, nicht als Text
  assert.ok(W.compareAppVersions('v4.94.9', 'v4.95.0') < 0);
  assert.equal(W.compareAppVersions('v4.95.1', 'v4.95.1'), 0);
});

test('Neue Einträge seit dem letzten Besuch, neueste zuerst', () => {
  assert.deepEqual(W.whatsNewEntries(E, 'v4.93.0', 'v4.95.1').map(e => e.title), ['c', 'b', 'a']);
  assert.deepEqual(W.whatsNewEntries(E, 'v4.95.0', 'v4.95.1').map(e => e.title), ['c']);
  assert.deepEqual(W.whatsNewEntries(E, 'v4.93.0', 'v4.95.0').map(e => e.title), ['b', 'a']);
});

test('Dialog nur bei neuer Minor-Version', () => {
  assert.equal(W.shouldShowWhatsNew(E, 'v4.94.0', 'v4.95.1'), true);
  assert.equal(W.shouldShowWhatsNew(E, 'v4.95.0', 'v4.95.1'), false); // nur Korrektur
  assert.equal(W.shouldShowWhatsNew(E, 'v4.95.1', 'v4.95.1'), false);
  assert.equal(W.shouldShowWhatsNew(E, '', 'v4.95.1'), false);
  assert.equal(W.shouldShowWhatsNew([], 'v4.80.0', 'v4.95.1'), false);
});

test('Der echte Versionsverlauf ist vollständig und sortiert', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const src = fs.readFileSync(path.join(__dirname, '../data/changelog.js'), 'utf8');
  const entries = new Function(`${src}; return CHANGELOG_ENTRIES;`)();
  const appVersion = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8').match(/const APP_VERSION = '([^']+)'/)[1];
  assert.equal(entries[0].version, appVersion, 'neuester Eintrag = APP_VERSION');
  for (let i = 1; i < entries.length; i++) {
    assert.ok(W.compareAppVersions(entries[i - 1].version, entries[i].version) > 0, `${entries[i - 1].version} vor ${entries[i].version}`);
  }
  for (const e of entries) assert.ok(e.title && Array.isArray(e.notes) && e.notes.length, `${e.version} hat Titel und Notizen`);
});
