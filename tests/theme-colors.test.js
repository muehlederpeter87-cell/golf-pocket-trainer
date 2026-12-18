// Tests für Farbe & Design (Farb-Themes der App). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../js/theme-colors.js');

const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'app.css'), 'utf8');

test('Theme bereinigen: Unbekanntes wird Fairway', () => {
  assert.equal(T.THEME_DEFAULT, 'fairway');
  assert.equal(T.sanitizeThemeKey('kueste'), 'kueste');
  assert.equal(T.sanitizeThemeKey('pink'), 'fairway');
  assert.equal(T.sanitizeThemeKey(null), 'fairway');
  assert.equal(T.sanitizeThemeKey(3), 'fairway');
  assert.equal(T.themeOption('kaputt').key, 'fairway');
});

test('frühere Hauptfarben werden auf ein Theme umgestellt', () => {
  assert.equal(T.sanitizeThemeKey('green'), 'fairway');
  assert.equal(T.sanitizeThemeKey('ocean'), 'kueste');
  assert.equal(T.sanitizeThemeKey('lagoon'), 'kueste');
  assert.equal(T.sanitizeThemeKey('graphite'), 'graphit');
  for (const k of ['sunset', 'violet', 'bordeaux']) assert.equal(T.sanitizeThemeKey(k), 'fairway');
  for (const v of Object.values(T.LEGACY_ACCENT_THEMES)) assert.ok(T.THEME_KEYS.includes(v), v);
});

test('jedes Theme hat Name, eindeutigen Schlüssel und gültige Musterfarben für Hell und Dunkel', () => {
  assert.equal(new Set(T.THEME_KEYS).size, T.THEME_KEYS.length);
  for (const t of T.THEME_OPTIONS) {
    assert.ok(t.label && t.hint, t.key);
    for (const mode of ['light', 'dark']) {
      for (const k of ['bg', 'hero', 'primary', 'accent']) assert.match(t[mode][k], /^#[0-9A-F]{6}$/i, `${t.key} ${mode} ${k}`);
    }
  }
});

test('jedes Theme außer dem Standard hat Werte für Hell und Dunkel in app.css', () => {
  for (const k of T.THEME_KEYS.filter(k => k !== T.THEME_DEFAULT)) {
    assert.ok(css.includes(`:root[data-palette="${k}"]:not([data-theme="dark"]) {`), `${k} hell fehlt`);
    assert.ok(css.includes(`:root[data-palette="${k}"][data-theme="dark"] {`), `${k} dunkel fehlt`);
  }
});

test('Musterfarben in theme-colors.js passen zu den Werten in app.css', () => {
  const block = (k, mode) => {
    const sel = mode === 'dark' ? `:root[data-palette="${k}"][data-theme="dark"] {` : `:root[data-palette="${k}"]:not([data-theme="dark"]) {`;
    const i = css.indexOf(sel);
    return css.slice(i, css.indexOf('}', i));
  };
  const val = (b, name) => (b.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1];
  for (const t of T.THEME_OPTIONS.filter(t => t.key !== T.THEME_DEFAULT)) {
    for (const mode of ['light', 'dark']) {
      const b = block(t.key, mode);
      assert.equal(val(b, '--md-sys-color-primary'), t[mode].primary, `${t.key} ${mode} primary`);
      assert.equal(val(b, '--gpt-hero'), t[mode].hero, `${t.key} ${mode} hero`);
      assert.equal(val(b, '--gpt-accent'), t[mode].accent, `${t.key} ${mode} accent`);
      assert.equal(val(b, '--md-sys-color-background'), t[mode].bg, `${t.key} ${mode} bg`);
    }
  }
});

test('alte Hauptfarb-Blöcke sind weg', () => {
  assert.ok(!css.includes('data-accent="'), 'data-accent noch in app.css');
});
