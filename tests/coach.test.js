// Tests für die regelbasierte Coach-Logik (Briefing, Loch-Tipps, Reset, Fazit). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/coach.js');

const PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

// Runde aus kompakten Lochangaben: [Schläge über Par, Putts, Fairway, Strafe, Annäherung]
function round(id, date, holes, course = 'Testplatz') {
  return {
    id, date, course, holes: holes.length, status: 'done',
    h: holes.map((x, i) => {
      if (!x) return { par: PARS[i], s: null, p: null, fw: null, pen: 0, ap: null };
      const [d, p = 2, fw = null, pen = 0, ap = null] = x;
      return { par: PARS[i], s: PARS[i] + d, p, fw: PARS[i] >= 4 ? fw : null, pen, ap };
    })
  };
}

function evenRound(id, date, overrides = {}) {
  const h = PARS.map(() => [0, 2, 'hit']);
  Object.entries(overrides).forEach(([i, v]) => { h[i] = v; });
  return round(id, date, h);
}

test('Zahlen und Listen auf Deutsch', () => {
  assert.equal(C.coachFmt(2.14), '2,1');
  assert.equal(C.coachFmt(3), '3');
  assert.equal(C.coachList(['4']), '4');
  assert.equal(C.coachList(['4', '9']), '4 und 9');
  assert.equal(C.coachList(['4', '9', '13']), '4, 9 und 13');
});

test('Profil erkennt 3-Putts und Abschlag-Muster', () => {
  const rounds = [];
  for (let k = 0; k < 4; k++) {
    rounds.push(evenRound(`r${k}`, `2026-11-0${k + 1}`, { 0: [1, 3, 'right'], 1: [1, 3, 'right'], 4: [0, 2, 'right'], 5: [0, 2, 'left'] }));
  }
  const p = C.coachProfile(rounds);
  assert.equal(p.n, 4);
  assert.equal(Math.round(p.threePutts18 * 10) / 10, 2);
  assert.equal(p.tee.side, 'right');
  assert.equal(p.tee.pct, 75);
  assert.equal(p.leaks[0].key, 'putting');
  assert.ok(p.leaks.some(l => l.key === 'tee'));
  assert.match(p.leaks[0].why, /letzten 4 Runden/);
});

test('Profil bleibt leer ohne genug Daten', () => {
  const p = C.coachProfile([round('r1', '2026-11-01', [[0, 2], [0, 2]])]);
  assert.equal(p.threePutts18, null);
  assert.equal(p.tee, null);
  assert.deepEqual(p.leaks, []);
  const b = C.coachBriefing(p, 'Unsinn');
  assert.equal(b.fresh, true);
  assert.equal(b.items.length, 0);
  assert.equal(b.cue, 'Rhythmus');
});

test('Briefing nimmt höchstens zwei Punkte und passt das Aufwärmen an', () => {
  const rounds = [1, 2, 3].map(k => evenRound(`r${k}`, `2026-11-0${k}`, { 0: [2, 2, 'right', 1], 1: [1, 2, 'right'], 4: [1, 2, 'right', 1], 5: [0, 3, 'left'], 6: [2, 3] }));
  const b = C.coachBriefing(C.coachProfile(rounds), 'Tempo');
  assert.equal(b.fresh, false);
  assert.ok(b.items.length >= 1 && b.items.length <= 2);
  assert.equal(b.cue, 'Tempo');
  assert.equal(b.warmup.length, 3);
});

test('Loch-Tipp aus früheren Runden auf demselben Platz', () => {
  const hist = [1, 2, 3].map(k => evenRound(`r${k}`, `2026-11-0${k}`, { 3: [2, 2, 'right'] }));
  const cur = { ...round('rnow', '2026-12-10', PARS.map(() => null)), status: 'active', cur: 3 };
  const tip = C.coachHoleTip(cur, 3, hist, null);
  assert.equal(tip.kind, 'hole');
  assert.match(tip.text, /rechts/);
  assert.match(tip.why, /3 von 3/);
  // Anderer Platz: kein Wissen über dieses Loch
  const other = { ...cur, course: 'Anderer Platz' };
  assert.equal(C.coachHoleTip(other, 3, hist, null), null);
});

test('Teures Loch und Schlussphase', () => {
  const hist = [1, 2, 3].map(k => evenRound(`r${k}`, `2026-11-0${k}`, { 2: [2, 2] }));
  const cur = { ...round('rnow', '2026-12-10', PARS.map(() => null)), status: 'active' };
  const tip = C.coachHoleTip(cur, 2, hist, null);
  assert.match(tip.text, /\+2/);
  assert.match(tip.text, /Par 4/);
  const closing = C.coachHoleTip(cur, 15, [], null);
  assert.equal(closing.kind, 'closing');
  assert.equal(C.coachHoleTip(cur, 10, [], null), null);
});

test('Reaktion: Reset nach Doppel-Bogey, Lob genau beim dritten guten Loch', () => {
  const r = round('r1', '2026-12-10', [[2], [0], [-1], [0], [0], null]);
  assert.deepEqual(C.coachReaction(r, 0), { kind: 'reset', hole: 0 });
  assert.equal(C.coachReaction(r, 1), null);
  assert.equal(C.coachReaction(r, 2), null);
  assert.equal(C.coachReaction(r, 3).kind, 'streak');
  assert.equal(C.coachReaction(r, 4), null);
  assert.equal(C.coachReaction(r, 5), null);
});

test('Fazit: weniger 3-Putts, teuerster Bereich und Reset', () => {
  const base = C.coachProfile([1, 2, 3].map(k => evenRound(`r${k}`, `2026-11-0${k}`, { 0: [1, 3], 1: [1, 3] })));
  const r = evenRound('rnow', '2026-12-10', { 3: [2, 2, 'right'], 4: [0, 2, 'hit'], 8: [1, 2, 'right'], 12: [1, 2, 'right'] });
  const d = C.coachDebrief(r, base);
  assert.equal(d.lines.length, 3);
  assert.equal(d.lines[0].tone, 'good');
  assert.match(d.lines[0].title, /3-Putt/);
  assert.equal(d.lines[0].text, 'Kein 3-Putt statt 2 im Schnitt.');
  assert.match(d.lines[1].title, /Kostete am meisten: Abschläge rechts/);
  assert.match(d.lines[1].text, /Loch 4, 9 und 13/);
  assert.equal(d.lines[2].title, 'Reset hat funktioniert');
  assert.match(d.lines[2].text, /Loch 4 folgte ein Par/);
  assert.equal(d.drill.topic, 'tee');
});

test('Fazit braucht mindestens sechs gespielte Löcher', () => {
  const r = round('r1', '2026-12-10', [[0], [0], [0], [0], [0], null, null, null, null]);
  assert.equal(C.coachDebrief(r, null), null);
});

test('Training: Pause nach 45 Minuten hat Vorrang', () => {
  const base = { elapsedMin: 47, running: true, total: 6, doneCount: 3, justDone: 2, next: { idx: 3, discipline: 'putting', title: 'Lag-Leiter' }, prep: null, profile: null, seen: [] };
  const t = C.coachTrainingTip(base);
  assert.equal(t.tag, 'pause');
  assert.match(t.text, /47 Minuten/);
  // Ohne laufenden Timer oder wenn alles erledigt ist: keine Pause
  assert.notEqual(C.coachTrainingTip({ ...base, running: false }).tag, 'pause');
  assert.equal(C.coachTrainingTip({ ...base, doneCount: 6, justDone: null, next: null }), null);
  // Weggeklickt: als Nächstes kommt das Lob
  assert.equal(C.coachTrainingTip({ ...base, seen: ['pause'] }).tag, 'done2');
});

test('Training: Lob passt zum Fortschritt', () => {
  const ctx = { elapsedMin: 10, running: true, total: 6, next: { idx: 5, discipline: 'putting', title: 'Test', finisher: true }, seen: [] };
  assert.match(C.coachTrainingTip({ ...ctx, doneCount: 1, justDone: 0 }).text, /Guter Start/);
  assert.match(C.coachTrainingTip({ ...ctx, doneCount: 3, justDone: 2 }).text, /Halbzeit: 3 von 6/);
  assert.match(C.coachTrainingTip({ ...ctx, doneCount: 4, justDone: 3 }).text, /4 von 6 Blöcken erledigt. Noch 2/);
  assert.match(C.coachTrainingTip({ ...ctx, doneCount: 5, justDone: 4 }).text, /Abschluss-Test/);
});

test('Training: Vorbereitung und Drill-Hinweis aus der Statistik', () => {
  const ctx = { elapsedMin: 5, running: true, total: 5, doneCount: 0, justDone: null, seen: [], next: { idx: 1, discipline: 'putting', title: 'Lag-Leiter' } };
  const prep = C.coachTrainingTip({ ...ctx, prep: { days: 1, title: 'Clubmeisterschaft', num: 5, total: 6 } });
  assert.equal(prep.title, 'Vorbereitung 5 von 6');
  assert.match(prep.text, /Clubmeisterschaft ist morgen/);
  const general = C.coachTrainingTip(ctx);
  assert.equal(general.tag, 'drill1');
  assert.match(general.text, /Tempo vor Linie/);
  const rounds = [1, 2, 3].map(k => evenRound(`r${k}`, `2026-11-0${k}`, { 0: [1, 3], 1: [1, 3] }));
  const fromStats = C.coachTrainingTip({ ...ctx, profile: C.coachProfile(rounds) });
  assert.match(fromStats.text, /2-mal pro Runde einen 3-Putt/);
  assert.match(fromStats.why, /letzten 3 Runden/);
  assert.equal(C.coachTrainingTip({ ...ctx, seen: ['drill1'] }), null);
});

test('Trends: letzte 4 Wochen gegen die Runden davor', () => {
  const old = [1, 2, 3, 4].map(k => evenRound(`ro${k}`, `2026-10-0${k}`, { 0: [1, 3, 'left'], 1: [1, 3, 'right'], 4: [0, 2, 'left'], 5: [0, 2, 'left'] }));
  const fresh = [1, 2].map(k => evenRound(`rn${k}`, `2026-12-0${k}`, { 0: [0, 2, 'left'], 1: [0, 2, 'left'], 4: [0, 2, 'left'], 5: [0, 2, 'left'], 7: [0, 2, 'left'], 9: [0, 2, 'right'] }));
  const t = C.coachTrends([...fresh, ...old], '2026-12-10');
  assert.equal(t.byDate, true);
  assert.equal(t.recentN, 2);
  assert.equal(t.baseN, 4);
  const putts = t.items.find(i => i.key === 'putts');
  assert.equal(putts.better, true);
  assert.equal(putts.text, '36 statt 38 Putts pro Runde.');
  assert.equal(t.items.find(i => i.key === 'threePutts').title, 'Weniger 3-Putts');
  assert.equal(t.items.find(i => i.key === 'toPar').text, '±0 statt +2 zu Par pro Runde.');
  const fw = t.items.find(i => i.key === 'fw');
  assert.equal(fw.better, false);
  assert.equal(fw.title, 'Abschlag lässt nach');
  const brief = C.coachTrendBriefingItem(t);
  assert.equal(brief.better, true);
  assert.match(brief.title, /^Trend: /);
  // Putten ist schon Baustelle im Briefing: dann kommt der nächste Trend (hier die Warnung zum Abschlag)
  const other = C.coachTrendBriefingItem(t, ['putting']);
  assert.equal(other.title, 'Trend: Abschlag lässt nach');
  assert.match(other.text, /auf Sicherheit/);
});

test('Trends: Rückfall auf die letzten 3 Runden und zu wenig Daten', () => {
  const rounds = [1, 2, 3, 4, 5, 6].map(k => evenRound(`r${k}`, `2026-0${k}-01`));
  const t = C.coachTrends(rounds, '2026-12-10');
  assert.equal(t.byDate, false);
  assert.equal(t.recentN, 3);
  assert.deepEqual(t.items, []);
  assert.equal(C.coachTrendBriefingItem(t), null);
  assert.equal(C.coachTrends(rounds.slice(0, 4), '2026-12-10'), null);
  assert.equal(C.coachIsoAddDays('2026-12-10', -28), '2026-11-12');
});

test('Jahresreport: Jahr gegen Vorjahr und Monate', () => {
  const y25 = [['2025-05-10', 3], ['2025-06-12', 2], ['2025-06-20', 2]].map(([d, extra], k) => evenRound(`ra${k}`, d, Object.fromEntries([...Array(extra * 3).keys()].map(i => [i, [1, 3, 'left']]))));
  const y26 = [['2026-05-03', 1], ['2026-06-08', 1], ['2026-07-15', 0], ['2026-07-30', 0]].map(([d, extra], k) => evenRound(`rb${k}`, d, Object.fromEntries([...Array(extra * 3).keys()].map(i => [i, [1, 2, 'hit']]))));
  const rep = C.coachYearReport([...y26, ...y25], 2026);
  assert.equal(rep.rounds, 4);
  assert.equal(rep.prevRounds, 3);
  assert.equal(rep.best.toPar, 0);
  assert.equal(rep.months[6].rounds, 2);
  assert.equal(rep.months[5].prevRounds, 2);
  assert.equal(rep.months[4].toPar, 3);
  assert.equal(rep.months[4].prevToPar, 9);
  assert.equal(rep.bestMonth.name, 'Juli');
  assert.equal(rep.busiest.name, 'Juli');
  assert.equal(rep.lines[0].title, 'Besser als im Vorjahr');
  assert.ok(rep.compare.find(c => c.key === 'putts').better);
  assert.match(rep.goal.text, /^Ziel für 2027/);
  assert.equal(C.coachYearReport(y26, 2024), null);
  const solo = C.coachYearReport(y26, 2026);
  assert.equal(solo.was, null);
  assert.deepEqual(solo.compare, []);
});

test('Jahresreport ist im Dezember und Januar fällig', () => {
  assert.equal(C.coachYearReportDue('2026-12-10'), 2026);
  assert.equal(C.coachYearReportDue('2027-01-20'), 2026);
  assert.equal(C.coachYearReportDue('2026-11-30'), null);
});

test('Jahresreport speichern: abgeschlossene Jahre, nichts doppelt', () => {
  const rounds = [
    evenRound('ra', '2025-06-01', { 0: [1, 3] }),
    evenRound('rb', '2026-05-01'),
    evenRound('rc', '2026-07-01', { 2: [-1, 1] })
  ];
  // Im Dezember: nur 2025 ist abgeschlossen
  let res = C.coachSnapshotYearReports(rounds, '2026-12-10', {});
  assert.deepEqual(res.added, [2025]);
  assert.equal(res.reports[2025].savedAt, '2026-12-10');
  // Am 1. Januar: 2026 kommt dazu, 2025 bleibt wie gespeichert
  const before = res.reports;
  res = C.coachSnapshotYearReports(rounds, '2027-01-01', before);
  assert.deepEqual(res.added, [2026]);
  assert.equal(res.reports[2025], before[2025]);
  const r26 = res.reports[2026].report;
  assert.equal(r26.rounds, 2);
  assert.equal(r26.prevRounds, 1);
  assert.equal(r26.birdies, 1);
  assert.equal(r26.months[6].rounds, 1);
  // Zweiter Start am selben Tag: nichts Neues
  assert.deepEqual(C.coachSnapshotYearReports(rounds, '2027-01-01', res.reports).added, []);
  // Nachträglich eingetragene Runde: gespeicherte Fassung weicht ab
  const fresh = C.coachYearReport([...rounds, evenRound('rd', '2026-12-20')], 2026);
  assert.equal(C.coachYearReportChanged(r26, fresh), true);
  assert.equal(C.coachYearReportChanged(r26, C.coachYearReport(rounds, 2026)), false);
});

test('Gespeicherte Jahresreports werden beim Laden bereinigt', () => {
  const { reports } = C.coachSnapshotYearReports([evenRound('ra', '2025-06-01')], '2026-01-02', {});
  const roundTrip = C.sanitizeYearReports(JSON.parse(JSON.stringify(reports)));
  assert.deepEqual(roundTrip, JSON.parse(JSON.stringify(reports)));
  const bad = C.sanitizeYearReports({
    abc: { savedAt: '2026-01-01', report: reports[2025].report },
    1999: { savedAt: 'gestern', report: reports[2025].report },
    2024: { savedAt: '2025-01-01', report: { months: [] } },
    2025: { savedAt: '2026-01-01', report: { ...reports[2025].report, lines: [{ tone: '<b>', title: 'x'.repeat(500), text: 1 }], goal: { topic: "x');alert(1)//", text: 'Ziel' } } }
  });
  assert.deepEqual(Object.keys(bad), ['2025']);
  assert.equal(bad[2025].report.lines[0].tone, 'mind');
  assert.equal(bad[2025].report.lines[0].title.length, 80);
  assert.equal(bad[2025].report.lines[0].text, '');
  assert.equal(bad[2025].report.goal.topic, null);
  assert.deepEqual(C.sanitizeYearReports(null), {});
  assert.equal(C.coachDateDe('2027-01-01'), '1.1.2027');
});

test('Monatsreport: Monat gegen Vormonat und die 6 Monate davor', () => {
  assert.equal(C.coachShiftMonth('2026-01', -1), '2025-12');
  assert.equal(C.coachShiftMonth('2026-11', 2), '2027-01');
  assert.equal(C.coachShiftMonth('2026-07', -6), '2026-01');
  assert.equal(C.coachMonthName('2026-11'), 'November 2026');
  const rounds = [
    evenRound('r1', '2026-11-08', { 0: [-1, 1] }), evenRound('r2', '2026-11-22'),
    evenRound('r3', '2026-10-05', { 0: [1, 3], 1: [1, 3], 2: [1, 2] }), evenRound('r4', '2026-09-12', { 0: [1, 3], 1: [1, 3], 2: [1, 2] }),
    evenRound('r0', '2026-03-01', { 0: [5, 3] })
  ];
  const trainings = [{ date: '2026-11-02', minutes: 45, focus: ['putting'] }, { date: '2026-11-15', minutes: 30, focus: ['putting', 'driver'] }, { date: '2026-10-01', minutes: 60, focus: ['driver'] }];
  const rep = C.coachMonthReport(rounds, trainings, '2026-11');
  assert.equal(rep.rounds, 2);
  assert.equal(rep.prevRounds, 1);
  assert.equal(rep.baseRounds, 2);
  assert.equal(rep.birdies, 1);
  assert.equal(rep.best.toPar, -1);
  assert.deepEqual(rep.training, { days: 2, minutes: 75, prevDays: 1, topFocus: 'putting' });
  assert.equal(rep.lines[0].title, 'Besser als zuletzt');
  assert.ok(rep.lines.some(l => l.title === '2 Trainingstage' && /1 mehr als im Vormonat/.test(l.text)));
  assert.ok(rep.compare.find(c => c.key === 'putts').better);
  assert.match(rep.goal.text, /Dezember/);
});

test('Monatsreport: nur Training, nichts los und Fälligkeit', () => {
  const only = C.coachMonthReport([], [{ date: '2026-11-02', minutes: 30, focus: ['putting'] }], '2026-11');
  assert.equal(only.rounds, 0);
  assert.equal(only.now, null);
  assert.deepEqual(only.compare, []);
  assert.match(only.goal.text, /Dezember mindestens eine Runde/);
  assert.equal(C.coachMonthReport([], [], '2026-11'), null);
  assert.equal(C.coachMonthReportDue('2026-12-03'), '2026-11');
  assert.equal(C.coachMonthReportDue('2027-01-07'), '2026-12');
  assert.equal(C.coachMonthReportDue('2026-12-10'), null);
});

test('Name des Coaches (v4.122.0) wird bereinigt', () => {
  const { coachCleanName } = require('../js/coach.js');
  assert.equal(coachCleanName('  Coach   Max  '), 'Coach Max');
  assert.equal(coachCleanName('<b>Max</b>'), 'bMax/b');
  assert.equal(coachCleanName(null), '');
  assert.equal(coachCleanName('A'.repeat(30)).length, 20);
});
