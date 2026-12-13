// Spielstrategie · 8 Prinzipien (v4.154.0): ids bleiben, jede Coach-Baustelle hat ein Prinzip. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const rules = read('js/rules.js');
const fn = name => rules.slice(rules.indexOf(`function ${name}(`)).split('\n}\n')[0] + '\n}\n';
const S = new Function(`${read('data/scratch.js')}; ${fn('strategyPrincipleForLeak')} ${fn('strategyPrincipleParts')}
  return { SCRATCH_PILLARS, strategyPrincipleForLeak, strategyPrincipleParts };`)();

test('Prinzipien behalten ihre ids (Fortschritt, XP und Challenge hängen daran)', () => {
  assert.deepEqual(S.SCRATCH_PILLARS.map(p => p.id), [
    'scratch-no-doubles', 'scratch-decade-targets', 'scratch-ott', 'scratch-wedge-matrix',
    'scratch-scrambling', 'scratch-putting', 'scratch-practice', 'scratch-mental'
  ]);
});

test('Titel deutsch und nummeriert, Fachbegriff getrennt', () => {
  S.SCRATCH_PILLARS.forEach((p, i) => {
    const t = S.strategyPrincipleParts(p);
    assert.equal(t.num, String(i + 1));
    assert.ok(t.text.length > 5 && p.term, p.id);
    assert.doesNotMatch(p.title, /DECADE|One-Way|Think Box|Blueprint/);
  });
});

test('Jede Coach-Baustelle führt zu einem Prinzip', () => {
  const want = { putting: 'scratch-putting', tee: 'scratch-ott', approach: 'scratch-decade-targets', penalty: 'scratch-no-doubles', doubles: 'scratch-no-doubles' };
  for (const [key, id] of Object.entries(want)) assert.equal(S.strategyPrincipleForLeak(key).id, id, key);
  assert.equal(S.strategyPrincipleForLeak('unbekannt'), null);
});
