'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/form-share.js');

const agg = { rounds: 8, toPar18: 12.345, putts18: 31.66, fwPct: 52.4, girPct: 33.3, udPct: null, pen18: 1.25 };

test('Zusammenfassung fürs Profil: Form, Trend und Hauptwerte gerundet', () => {
  const p = F.fsBuildPayload({ value: 72.4, weekAgo: 66.8, status: 'In Form' }, agg, '2026-12-17');
  assert.deepEqual(p, { v: 1, at: '2026-12-17', f: 72, fd: 5, fs: 'In Form', n: 8, st: { toPar: 12.3, putts: 31.7, fw: 52, gir: 33, pen: 1.3 } });
  // ohne Runden: nur die Form
  assert.deepEqual(F.fsBuildPayload({ value: 40, weekAgo: null, status: 'Im Aufbau' }, null, '2026-12-17'), { v: 1, at: '2026-12-17', f: 40, fs: 'Im Aufbau' });
});

test('Daten eines Freundes prüfen', () => {
  assert.equal(F.fsSanitize(null), null);
  assert.equal(F.fsSanitize({ at: '2026-12-17' }), null);
  const s = F.fsSanitize({ at: '2026-12-17', f: 72, fd: -3, fs: 'In Form', n: 10, st: { toPar: 8.4, putts: 999, fw: 50, evil: 1 } });
  assert.deepEqual(s, { at: '2026-12-17', f: 72, fd: -3, fs: 'In Form', n: 10, st: { toPar: 8.4, fw: 50 } });
  assert.equal(F.fsSanitize({ f: 'x', st: 'y' }), null);
});

test('Vergleich: besser je Richtung, Golf-Form oben', () => {
  const me = { f: 60, st: { toPar: 10.2, putts: 32, fw: 55, gir: 30 } };
  const him = { f: 72, st: { toPar: 8.4, putts: 33.5, fw: 55, pen: 1 } };
  const rows = F.fsCompareRows(me, him);
  assert.deepEqual(rows.map(r => [r.k, r.better]), [['form', 'him'], ['toPar', 'him'], ['putts', 'me'], ['fw', null], ['gir', null], ['pen', null]]);
  assert.equal(rows[1].me, '+10,2');
  assert.equal(rows[3].him, '55 %');
  assert.equal(rows[4].him, '–');
});

test('Kurze Zeile mit Trend', () => {
  assert.equal(F.fsFormLine({ f: 72, fs: 'In Form', fd: 5 }), 'Golf-Form 72 · In Form · ↑ 5');
  assert.equal(F.fsFormLine({ f: 30, fd: -4 }), 'Golf-Form 30 · ↓ 4');
  assert.equal(F.fsFormLine({ f: 50, fd: 0 }), 'Golf-Form 50');
  assert.equal(F.fsFormLine(null), '');
  assert.equal(F.fsFormat('par', 0), '±0');
  assert.equal(F.fsFormat('par', -1.5), '−1,5');
});
