// Jede Datei, die index.html lädt, muss im Offline-Cache des Service Workers stehen – und umgekehrt.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

const shellFiles = [...sw.match(/const SHELL_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
const localRefs = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g)]
  .map(m => m[1])
  .filter(u => !/^(https?:)?\/\//.test(u));

test('index.html lädt nur Dateien aus dem Offline-Cache', () => {
  for (const ref of localRefs) assert.ok(shellFiles.includes(ref), `${ref} fehlt in SHELL_FILES (sw.js)`);
});

test('alle Dateien im Offline-Cache existieren', () => {
  for (const f of shellFiles) assert.ok(fs.existsSync(path.join(root, f)), `${f} aus SHELL_FILES gibt es nicht`);
});

test('alle Skripte aus js/ und data/ werden geladen', () => {
  for (const dir of ['js', 'data']) {
    for (const f of fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.js'))) {
      assert.ok(localRefs.includes(`${dir}/${f}`), `${dir}/${f} wird in index.html nicht geladen`);
    }
  }
});

test('Versionsnummer überall gleich', () => {
  const appVersion = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').match(/const APP_VERSION = '([^']+)'/)[1];
  assert.equal(sw.match(/const VERSION = '([^']+)'/)[1], appVersion, 'sw.js VERSION');
  assert.match(fs.readFileSync(path.join(root, 'data/changelog.js'), 'utf8'), new RegExp(`version: '${appVersion.replace(/\./g, '\\.')}',\\s*date: 'Aktuell'`), 'Changelog-Eintrag');
  assert.ok(html.includes(`<title>Golf Pocket Trainer (${appVersion})</title>`), 'Titel in index.html');
});
