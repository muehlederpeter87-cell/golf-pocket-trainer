// Große Zeitangabe der Einheit („In 2 Tagen“ statt nur „(20.12.)“, v4.231.0). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'js/challenge.js'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'js/app.js'), 'utf8');
const grab = (text, name) => {
  const start = text.indexOf(`function ${name}(`);
  const end = text.indexOf('\n}\n', start);
  return text.slice(start, end + 3);
};
const W = new Function(`${grab(app, 'daysBetweenKeys')}${grab(src, 'getChallengeIsoForDay')}${grab(src, 'challengeWhenInfo')}; return challengeWhenInfo;`)();

test('Zukunft, heute, morgen und übermorgen', () => {
  // Start 11.12. → Tag 10 = 20.12.
  assert.equal(W('2026-12-11', 10, false, '2026-12-18').rel, 'Übermorgen');
  assert.equal(W('2026-12-11', 10, false, '2026-12-18').iso, '2026-12-20');
  assert.equal(W('2026-12-11', 10, false, '2026-12-19').rel, 'Morgen');
  assert.equal(W('2026-12-11', 10, false, '2026-12-20').rel, 'Heute');
  assert.equal(W('2026-12-11', 10, false, '2026-12-20').tone, 'today');
  assert.equal(W('2026-12-11', 13, false, '2026-12-18').rel, 'In 5 Tagen');
});

test('Vergangene Einheiten: offen oder erledigt', () => {
  assert.equal(W('2026-12-11', 4, false, '2026-12-18').rel, 'Seit 4 Tagen offen');
  assert.equal(W('2026-12-11', 4, false, '2026-12-18').tone, 'late');
  assert.equal(W('2026-12-11', 7, true, '2026-12-18').rel, 'Gestern erledigt');
  assert.equal(W('2026-12-11', 4, true, '2026-12-18').rel, 'Vor 4 Tagen erledigt');
  assert.equal(W('', 4, false, '2026-12-18'), null);
});
