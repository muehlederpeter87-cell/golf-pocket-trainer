const test = require('node:test');
const assert = require('node:assert/strict');
const { hcpWhsIndex, hcpfSlopes, hcpForecastSeries, hcpForecast, hcpForecastText, hcpfMonthLabel } = require('../js/hcp-forecast.js');

// Runden alle 14 Tage rückwärts ab einem Datum, Differential sinkt um step pro Runde
function diffRounds(n, _unused, first, step, end = '2026-12-01') {
  const out = [];
  const t = Date.UTC(...end.split('-').map((v, i) => (i === 1 ? v - 1 : +v)));
  for (let i = 0; i < n; i++) {
    const date = new Date(t - (n - 1 - i) * 14 * 86400000).toISOString().slice(0, 10);
    out.push({ date, hi: null, diff: Math.round((first + step * i) * 10) / 10 });
  }
  return out;
}

test('WHS-Index aus Differentials', () => {
  assert.equal(hcpWhsIndex([20, 22]), null);
  assert.equal(hcpWhsIndex([20, 22, 24]), 18);           // bester −2
  assert.equal(hcpWhsIndex([20, 21, 22, 23, 24, 25]), 19.5); // Schnitt der 2 besten −1
  const twenty = Array.from({ length: 25 }, (_, i) => i); // nur die neuesten 20 zählen: 0..19
  assert.equal(hcpWhsIndex(twenty), 3.5);                // Schnitt 0..7
});

test('Theil-Sen ist robust gegen einen Ausreißer', () => {
  const pts = [0, 1, 2, 3, 4, 5, 6].map(d => ({ d: d * 10, v: 30 - d }));
  pts[3].v = 60;
  assert.equal(hcpfSlopes(pts).med, -0.1);
});

test('Quelle: Handicap-Index der Runden, wenn genug da ist, sonst Differentials', () => {
  const hi = Array.from({ length: 6 }, (_, i) => ({ date: `2026-0${i + 1}-10`, hi: 20 - i, diff: null }));
  assert.equal(hcpForecastSeries(hi).source, 'hi');
  const s = hcpForecastSeries(diffRounds(8, null, 30, -0.5));
  assert.equal(s.source, 'diff');
  assert.equal(s.raw.length, 8);
  assert.equal(s.index.length, 6); // ab der 3. Runde gibt es einen Index
});

test('zu wenig Daten', () => {
  const f = hcpForecast(diffRounds(5, null, 30, -0.5), { goal: 18, today: '2026-12-10' });
  assert.equal(f.status, 'need-data');
  assert.match(hcpForecastText(f).text, /Bisher: 5 von 6/);
});

test('Prognose mit Datum und Spanne', () => {
  // 0,5 Schläge besser alle 14 Tage ≈ −1,1 pro Monat
  const rounds = diffRounds(12, null, 30, -0.5);
  const f = hcpForecast(rounds, { current: 24, goal: 20.5, today: '2026-12-10' });
  assert.equal(f.status, 'eta');
  assert.equal(f.perMonth, -1.1);
  assert.equal(f.months, 3.2);
  assert.equal(f.eta.slice(0, 7), '2027-03');
  const t = hcpForecastText(f);
  assert.equal(t.title, 'Ziel 20,5 etwa im März 2027');
  assert.match(t.text, /−1,1 pro Monat/);
});

test('ohne eigenen Index zählt die WHS-Schätzung', () => {
  const f = hcpForecast(diffRounds(12, null, 30, -0.5), { goal: null, today: '2026-12-10' });
  assert.equal(f.currentFrom, 'diff');
  assert.equal(f.status, 'no-goal');
  assert.ok(f.in6 < f.in3 && f.in3 < f.current);
});

test('Ziel erreicht, Stillstand, Anstieg, weit weg', () => {
  const down = diffRounds(12, null, 30, -0.5);
  assert.equal(hcpForecast(down, { current: 17, goal: 18, today: '2026-12-10' }).status, 'reached');
  assert.equal(hcpForecast(diffRounds(12, null, 25, 0), { current: 22, goal: 18, today: '2026-12-10' }).status, 'flat');
  assert.equal(hcpForecast(diffRounds(12, null, 20, 0.5), { current: 22, goal: 18, today: '2026-12-10' }).status, 'rising');
  assert.equal(hcpForecast(diffRounds(12, null, 30, -0.05), { current: 30, goal: 5, today: '2026-12-10' }).status, 'far');
});

test('alte Runden außerhalb eines Jahres zählen nicht fürs Tempo', () => {
  const old = diffRounds(12, null, 30, -0.5, '2025-06-01');
  assert.equal(hcpForecast(old, { current: 24, goal: 20, today: '2026-12-10' }).status, 'need-data');
});

test('Monatsnamen', () => {
  assert.equal(hcpfMonthLabel('2027-05-14'), 'Mai 2027');
  assert.equal(hcpfMonthLabel('2027-05-14', false), 'Mai');
});
