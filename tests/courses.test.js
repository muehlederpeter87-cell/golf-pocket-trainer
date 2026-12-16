// Prüft die hinterlegten Plätze (data/courses.js). Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const { COURSE_PRESETS } = new Function(`${read('data/courses.js')}; return { COURSE_PRESETS };`)();

// presetFor und cleanCourseName so, wie sie in der App stehen (js/rounds.js)
const roundsSrc = read('js/rounds.js');
const fnSrc = name => roundsSrc.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`))[0];
const presetFor = new Function('COURSE_PRESETS', `${fnSrc('cleanCourseName')}${fnSrc('presetFor')}; return presetFor;`)(COURSE_PRESETS);

// Gesamtlänge je Abschlag laut Vorgabenrechner auf golf.at (Stand 15.12.2026), bei 9-Loch-Plätzen für 18 Loch
const OFFICIAL_LEN = {
  // Bad Griesbach: Gesamtlängen laut Scorekarte des Resorts (quellness-golf.com)
  'bg-beckenbauer': { weiss: 6500, gelb: 6078, blau: 5508, rot: 5174 },
  'bg-porsche': { weiss: 6037, gelb: 5690, blau: 5216, rot: 4920 },
  'bg-brunnwies': { weiss: 6114, gelb: 5689, blau: 5344, rot: 4976 },
  'bg-lederbach': { weiss: 5955, gelb: 5699, blau: 5278, rot: 5091 },
  'bg-uttlau': { weiss: 6061, gelb: 5818, blau: 5440, rot: 5074 },
  'sterngartl': { weiss: 5725, gelb: 5405, blau: 5076, rot: 4767 },
  'donau-championship': { weiss: 6095, gelb: 5864, blau: 5400, rot: 5064 },
  'donau-academy': { gelb: 3276, rot: 2918 },
  'linz-st-florian': { weiss: 6096, gelb: 5864, blau: 5386, rot: 5187 },
  'luftenberg': { weiss: 6038, gelb: 5827, blau: 5304, rot: 5070 },
  'drachenwand': { gelb: 5340, rot: 4766 },
  'sonnberg': { gelb: 5262, rot: 4644 },
  'passau': { gelb: 4016, rot: 3552 },
  'metzenhof': { gelb: 5515, rot: 4711 },
  'regau': { weiss: 6392, gelb: 6150, blau: 5908, rot: 5348 },
  'traunsee-almtal': { gelb: 5327, rot: 4670 },
  'salzkammergut': { weiss: 5707, gelb: 5406, blau: 5003, rot: 4707 },
  'herzog-tassilo': { weiss: 5775, gelb: 5628, blau: 5199, rot: 4989 },
  'st-oswald': { weiss: 6075, gelb: 5766, blau: 5442, rot: 4945, orange: 4725 },
  'kremstal': { weiss: 6239, gelb: 5903, blau: 5543, rot: 5121 },
  'pischelsdorf': { weiss: 6109, gelb: 5885, blau: 5559, rot: 5311 },
  'weyregg': { gelb: 4788, blau: 4504, rot: 4330, orange: 3916 },
  'scherndlgut': { gelb: 5136, rot: 4528 },
  'am-attersee': { weiss: 5960, gelb: 5598, blau: 5029, rot: 4747 },
  'perg-karlingberg': { gelb: 2778 },
  'dilly': { weiss: 5972, gelb: 5799, blau: 5563, rot: 5080 },
  'boehmerwald': { weiss: 6098, gelb: 5834, blau: 5504, rot: 5336 },
  'am-mondsee': { weiss: 6241, gelb: 5952, blau: 5452, rot: 5115 },
  'maria-theresia': { gelb: 5952, blau: 5592, rot: 5158 },
  'schaerding': { weiss: 6406, gelb: 6034, blau: 5582, rot: 5310 },
  'pichling': { gelb: 5306, blau: 5098, rot: 4814, orange: 4664 }
};
// Erlaubte Abweichung in Metern: Die Scorekarte von GC Dilly weicht leicht von golf.at ab
// (Weiß +2, Gelb −3, Rot −10 m), Course Rating und Slope sind gleich.
// Brunnwies: Die Lochlängen von Weiß und Gelb ergeben auf der Scorekarte selbst 5 bzw. 14 m mehr
// als die aufgedruckte Summe der vorderen Neun (übernommen wie gedruckt).
// Am Mondsee: Weiß ergibt auf der Scorekarte 6248 m, golf.at nennt 6241 m (Gelb, Blau, Rot genau gleich).
const LEN_TOLERANCE = { 'dilly': 10, 'bg-brunnwies': 14, 'am-mondsee': 7 };

const range = n => Array.from({ length: n }, (_, i) => i + 1);
const sorted = a => [...a].sort((x, y) => x - y);

test('jeder Platz hat eine eindeutige id und ist geprüft', () => {
  const ids = COURSE_PRESETS.map(c => c.id);
  assert.equal(new Set(ids).size, ids.length, 'doppelte id');
  for (const id of ids) assert.ok(OFFICIAL_LEN[id], `${id}: keine offizielle Länge im Test hinterlegt`);
});

test('Par und Hcp-Reihenfolge', () => {
  for (const c of COURSE_PRESETS) {
    const n = c.loop9 ? 9 : 18;
    assert.equal(c.pars.length, n, `${c.id}: Anzahl Pars`);
    assert.ok(c.pars.every(p => p >= 3 && p <= 5), `${c.id}: Par außerhalb 3–5`);
    assert.deepEqual(sorted(c.si), range(n), `${c.id}: Hcp ist keine Reihenfolge 1–${n}`);
    if (c.loop9) {
      assert.deepEqual(sorted(c.si18), range(18), `${c.id}: si18 ist keine Reihenfolge 1–18`);
      // si (9 Loch) ist die Reihenfolge der ersten Runde aus si18
      const order = range(9).map(i => i - 1).sort((a, b) => c.si18[a] - c.si18[b]);
      assert.deepEqual(range(9).map(i => order.indexOf(i - 1) + 1), c.si, `${c.id}: si passt nicht zu si18`);
    }
  }
});

test('Abschläge: Längen ergeben die Länge auf golf.at, Wertung plausibel', () => {
  for (const c of COURSE_PRESETS) {
    const keys = c.tees.map(t => t.key);
    assert.equal(new Set(keys).size, keys.length, `${c.id}: doppelter Abschlag`);
    assert.deepEqual(keys.sort(), Object.keys(OFFICIAL_LEN[c.id]).sort(), `${c.id}: andere Abschläge als im Test`);
    for (const t of c.tees) {
      assert.equal(t.len.length, c.pars.length, `${c.id}/${t.key}: Anzahl Längen`);
      const total = t.len.reduce((a, b) => a + b, 0) * (c.loop9 ? 2 : 1);
      assert.ok(Math.abs(total - OFFICIAL_LEN[c.id][t.key]) <= (LEN_TOLERANCE[c.id] || 0), `${c.id}/${t.key}: Summe der Längen ${total} ≠ ${OFFICIAL_LEN[c.id][t.key]}`);
      assert.ok(t.m || t.w, `${c.id}/${t.key}: keine Wertung`);
      assert.ok(t.m || c.tees.some(o => o.m), `${c.id}: kein Abschlag mit Herrenwertung`);
      if (t.pars) {
        assert.equal(t.pars.length, c.pars.length, `${c.id}/${t.key}: Anzahl Pars`);
        assert.ok(t.pars.every(p => p >= 3 && p <= 5), `${c.id}/${t.key}: Par außerhalb 3–5`);
        assert.ok(t.pars.some((p, i) => p !== c.pars[i]), `${c.id}/${t.key}: eigenes Par ohne Unterschied`);
      }
      for (const r of [t.m, t.w].filter(Boolean)) {
        assert.ok(r.cr >= 50 && r.cr <= 80, `${c.id}/${t.key}: CR ${r.cr}`);
        assert.ok(Number.isInteger(r.slope) && r.slope >= 55 && r.slope <= 155, `${c.id}/${t.key}: Slope ${r.slope}`);
      }
    }
  }
});

test('Suchnamen sind eindeutig und werden gefunden', () => {
  const owner = new Map();
  for (const c of COURSE_PRESETS) {
    assert.equal(presetFor(c.name), c, `${c.id}: Name wird nicht gefunden`);
    for (const a of c.aliases) {
      assert.ok(!owner.has(a), `Suchname „${a}“ bei ${owner.get(a)} und ${c.id}`);
      owner.set(a, c.id);
      assert.equal(presetFor(a), c, `${c.id}: Suchname „${a}“ wird nicht gefunden`);
    }
    if (c.loc) assert.ok(c.loc.lat > 46 && c.loc.lat < 49.1 && c.loc.lon > 9.5 && c.loc.lon < 17.2, `${c.id}: Ort nicht in Österreich oder Grenznähe`);
  }
});
