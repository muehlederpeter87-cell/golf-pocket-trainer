// Tests für den Tagestipp vom Coach. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/day-tip.js');

const base = { month: 6, daysSince: 2, trainedToday: false, recent: {}, lastFocusDays: {}, leak: null, event: null, challengeTomorrow: false, wx: null, place: '' };
const sunny = { code: 1, tmax: 22, tmin: 12, rain: 0, wind: 10 };
const rainy = { code: 63, tmax: 9, tmin: 5, rain: 8, wind: 20 };

test('Jahreszeit', () => {
  assert.equal(T.dayTipSeason(12), 'winter');
  assert.equal(T.dayTipSeason(4), 'spring');
  assert.equal(T.dayTipSeason(7), 'summer');
  assert.equal(T.dayTipSeason(10), 'autumn');
});

test('Wetter vereinfachen', () => {
  assert.equal(T.dayTipWeather(null), null);
  const s = T.dayTipWeather(sunny);
  assert.equal(s.outdoor, true);
  assert.equal(s.nice, true);
  assert.equal(s.label, '22 °C · heiter');
  const r = T.dayTipWeather(rainy);
  assert.equal(r.outdoor, false);
  assert.equal(r.wet, true);
  assert.equal(T.dayTipWeather({ code: 0, tmax: 2, rain: 0, wind: 5 }).cold, true);
  assert.equal(T.dayTipWeather({ code: 2, tmax: 15, rain: 0, wind: 55 }).storm, true);
  assert.equal(T.dayTipWeather({ code: 73, tmax: -1, rain: 0, wind: 5 }).sky, 'Schnee');
});

test('Schwäche aus den Runden bestimmt den Bereich, Wetter den Ort', () => {
  const t = T.dayTipSuggest({ ...base, leak: 'putting', wx: sunny, place: 'Oberneukirchen' });
  assert.equal(t.focus, 'putting');
  assert.equal(t.placeKey, 'green');
  assert.match(t.text, /3-Putts/);
  assert.match(t.text, /Oberneukirchen/);
  const r = T.dayTipSuggest({ ...base, leak: 'putting', wx: rainy });
  assert.equal(r.placeKey, 'home');
});

test('Ohne Schwäche: der am längsten vernachlässigte Bereich', () => {
  const t = T.dayTipSuggest({ ...base, recent: { driver: 2, irons: 1, putting: 3, shortgame: 1 }, lastFocusDays: { driver: 1, irons: 9, putting: 2, shortgame: 4 } });
  assert.equal(t.focus, 'irons');
  assert.match(t.text, /seit 9 Tagen/);
  // Schwäche schon oft trainiert → trotzdem der vernachlässigte Bereich
  const u = T.dayTipSuggest({ ...base, leak: 'putting', recent: { putting: 4, driver: 1, irons: 1, shortgame: 0 } });
  assert.equal(u.focus, 'shortgame');
});

test('Winter ohne Wetter: drinnen, Technik vor dem Spiegel', () => {
  const t = T.dayTipSuggest({ ...base, month: 12, recent: { putting: 2, shortgame: 2, irons: 2 }, lastFocusDays: { driver: 20 } });
  assert.equal(t.focus, 'driver');
  assert.equal(t.placeKey, 'home');
  assert.match(t.text, /Spiegel/);
  assert.ok(t.chips.some(c => c.label === 'Winter'));
});

test('Termine und Pausen haben Vorrang', () => {
  const ev = T.dayTipSuggest({ ...base, leak: 'tee', event: { type: 'tournament', inDays: 2, title: 'Clubmeisterschaft' }, wx: sunny });
  assert.equal(ev.focus, 'shortgame');
  assert.match(ev.text, /Clubmeisterschaft ist in 2 Tagen/);
  assert.equal(T.dayTipSuggest({ ...base, event: { type: 'round', inDays: 1 } }).focus, 'putting');
  const ch = T.dayTipSuggest({ ...base, challengeTomorrow: true, month: 1 });
  assert.equal(ch.minutes, 15);
  assert.equal(ch.focus, 'fitness');
  assert.equal(ch.placeKey, 'gym');
  assert.equal(T.dayTipSuggest({ ...base, trainedToday: true, daysSince: 0 }).minutes, 15);
  const pause = T.dayTipSuggest({ ...base, daysSince: 12 });
  assert.equal(pause.focus, 'mix');
  assert.match(pause.title, /wieder einsteigen/);
  assert.equal(T.dayTipSuggest({ ...base, daysSince: null }).focus, 'mix');
});

test('Dauer passt zu den wählbaren Minuten', () => {
  const allowed = [15, 30, 45, 60, 90];
  [base, { ...base, daysSince: 4 }, { ...base, event: { type: 'round', inDays: 1 } }, { ...base, event: { type: 'round', inDays: 3 } }, { ...base, daysSince: 9 }]
    .forEach(c => assert.ok(allowed.includes(T.dayTipSuggest(c).minutes)));
});
