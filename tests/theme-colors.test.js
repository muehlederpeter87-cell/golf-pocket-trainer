// Tests für Farbe & Design (Hauptfarbe der App). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../js/theme-colors.js');

const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'app.css'), 'utf8');

test('Farbe bereinigen: Unbekanntes wird Fairway-Grün', () => {
  assert.equal(T.ACCENT_DEFAULT, 'green');
  assert.equal(T.sanitizeAccent('ocean'), 'ocean');
  assert.equal(T.sanitizeAccent('pink'), 'green');
  assert.equal(T.sanitizeAccent(null), 'green');
  assert.equal(T.sanitizeAccent(3), 'green');
  assert.equal(T.accentOption('kaputt').key, 'green');
});

test('jede Farbe hat Name, eindeutigen Schlüssel und gültige Musterfarben', () => {
  assert.equal(new Set(T.ACCENT_KEYS).size, T.ACCENT_KEYS.length);
  for (const a of T.ACCENT_OPTIONS) {
    assert.ok(a.label && a.hint, a.key);
    for (const c of [a.swatch, a.swatchDark, a.hero, a.heroDark]) assert.match(c, /^#[0-9A-F]{6}$/i, `${a.key}: ${c}`);
  }
});

test('jede Farbe außer dem Standard hat Werte für Hell und Dunkel in app.css', () => {
  for (const k of T.ACCENT_KEYS.filter(k => k !== T.ACCENT_DEFAULT)) {
    assert.ok(css.includes(`:root[data-accent="${k}"]:not([data-theme="dark"]) {`), `${k} hell fehlt`);
    assert.ok(css.includes(`:root[data-theme="dark"][data-accent="${k}"] {`), `${k} dunkel fehlt`);
  }
});
