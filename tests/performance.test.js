const test = require('node:test');
const assert = require('node:assert/strict');
const { perfAreaVerdict, coachPickChallenge, coachPlanDefaults, coachChallengeFits, coachPlanFits, coachOverviewHeadline, coachOverviewReason, coachTrainingLine } = require('../js/performance.js');

test('Bereich gegen das eigene Handicap', () => {
  assert.equal(perfAreaVerdict(15, 20.4), 'strong');
  assert.equal(perfAreaVerdict(22, 20.4), 'even');
  assert.equal(perfAreaVerdict(27, 20.4), 'weak');
  assert.equal(perfAreaVerdict(40, 20.4), 'focus');
  assert.equal(perfAreaVerdict(null, 20.4), null);
  assert.equal(perfAreaVerdict(20, null), null);
});

test('Coach-Vorschlag (v4.122.0): Challenge oder eigener Plan zum größten Hebel', () => {
  assert.equal(coachPickChallenge('putting', 'hcp18'), 'puttking');
  assert.equal(coachPickChallenge('tee', null), 'fairway');
  assert.equal(coachPickChallenge('course', null), 'mental');
  assert.equal(coachPickChallenge('basics', 'hcp36'), 'hcp36'); // ohne Themen-Challenge: die zum Handicap
  assert.equal(coachPickChallenge('basics', null), 'platzreife');
  const d = coachPlanDefaults('short');
  assert.deepEqual(d.f, ['shortgame']);
  assert.equal(d.weeks, 4);
  assert.deepEqual(d.slots.map(x => [x.wd, x.p]), [[1, 'green'], [5, 'green']]);
  assert.equal(coachPlanDefaults('tee').slots[0].p, 'range');
  assert.equal(coachChallengeFits('putting', 'puttking', ['putting']), true);
  assert.equal(coachChallengeFits('tee', 'hcp18', ['shortgame', 'putting', 'course']), false);
  assert.equal(coachChallengeFits('short', 'hcp18', ['shortgame', 'putting', 'course']), true);
  assert.equal(coachChallengeFits('approach', 'fit18', ['endurance', 'strength']), false);
  assert.equal(coachPlanFits('putting', ['putting', 'driver']), true);
  assert.equal(coachPlanFits('tee', ['mix']), true);
  assert.equal(coachPlanFits('tee', ['putting']), false);
});

test('Satz zur Lage', () => {
  assert.equal(coachOverviewHeadline({ rounds: 0 }), 'Lass uns loslegen.');
  assert.equal(coachOverviewHeadline({ rounds: 10, hcpDelta: -2.1, leakKey: 'putting' }), 'Du bist auf gutem Weg. Jetzt zählen die Putts.');
  assert.equal(coachOverviewHeadline({ rounds: 10, hcpDelta: 1, leakKey: 'penalty' }), 'Gerade läuft es zäh. Fang mit sicheren Zielen an.');
  assert.equal(coachOverviewHeadline({ rounds: 10, hcpDelta: 0.1, leakKey: 'tee' }), 'Dein Spiel ist stabil. Der nächste Schritt: die Abschläge.');
  assert.equal(coachOverviewHeadline({ rounds: 10, status: 'reached' }), 'Ziel erreicht. Zeit für ein neues.');
});

test('Begründung mit Handicap-Verlauf und Leck', () => {
  assert.equal(coachOverviewReason({ hcpDelta: -2.1, since: 'Juni', better: 'pen', leakText: 'Auf dem Grün …' }),
    'Dein Handicap ist seit Juni um 2,1 gefallen, vor allem weil du weniger Strafschläge machst. Auf dem Grün …');
  assert.equal(coachOverviewReason({ hcpDelta: 0.2, better: 'fw' }), 'Gut zu sehen: Du spielst besser, weil du mehr Fairways triffst.');
  assert.equal(coachOverviewReason({}), '');
});

test('Coach-Zeile zum Training', () => {
  assert.equal(coachTrainingLine(3, 3, 4), 'Wochenziel erreicht. Stark, so geht es voran!');
  assert.equal(coachTrainingLine(1, 3, 4), 'Diese Woche 1 Einheit. Noch 2 bis Sonntag, dann passt dein Ziel.');
  assert.equal(coachTrainingLine(0, 3, 2), 'Diese Woche noch kein Training. Das Wochenziel wird knapp, jede Einheit zählt.');
});
