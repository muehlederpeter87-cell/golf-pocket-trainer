// Tests für die automatische Schwunganalyse. Ausführen: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/swing-pose.js');
const { LM } = S;

const FPS = 30;
const lerp = (a, b, f) => a + (b - a) * f;

// Künstlicher Schwung: 0,5 s Ansprechen, 0,9 s Rückschwung, 0,3 s Abschwung, 0,4 s Durchschwung, 0,6 s Finish.
// opts.headDrop: Kopf geht bis zum Treffmoment so viel nach oben (Bildanteil, negativ = hoch)
// opts.standUp: Oberkörper richtet sich bis zum Treffmoment um so viele Grad auf
function makeSwing(opts = {}) {
  const phases = [[0.5, 'addr'], [0.9, 'back'], [0.3, 'down'], [0.4, 'thru'], [0.6, 'fin']];
  const total = phases.reduce((a, p) => a + p[0], 0);
  const handAt = t => {
    let acc = 0;
    for (const [d, name] of phases) {
      if (t <= acc + d) {
        const f = (t - acc) / d;
        if (name === 'addr') return { x: 0.5, y: 0.68 };
        if (name === 'back') return { x: lerp(0.5, 0.35, f), y: lerp(0.68, 0.2, f) };
        if (name === 'down') return { x: lerp(0.35, 0.5, f), y: lerp(0.2, 0.68, f) };
        if (name === 'thru') return { x: lerp(0.5, 0.65, f), y: lerp(0.68, 0.22, f) };
        return { x: 0.65, y: 0.22 };
      }
      acc += d;
    }
    return { x: 0.65, y: 0.22 };
  };
  const frames = [];
  for (let i = 0; i <= Math.round(total * FPS); i++) {
    const t = i / FPS;
    const toImpact = Math.max(0, Math.min(1, (t - 0.5) / 1.2)); // vom Setup (0,5 s) bis zum Treffmoment (1,7 s)
    const img = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
    img[LM.nose] = { x: 0.5, y: 0.25 + (opts.headDrop || 0) * toImpact, visibility: 1 };
    img[LM.lShoulder] = { x: 0.42, y: 0.35, visibility: 1 };
    img[LM.rShoulder] = { x: 0.58, y: 0.35, visibility: 1 };
    img[LM.lHip] = { x: 0.45, y: 0.55, visibility: 1 };
    img[LM.rHip] = { x: 0.55, y: 0.55, visibility: 1 };
    const h = handAt(t);
    img[LM.lWrist] = { ...h, visibility: 1 };
    img[LM.rWrist] = { ...h, visibility: 1 };
    img[LM.lElbow] = { x: (0.42 + h.x) / 2, y: (0.35 + h.y) / 2, visibility: 1 };
    img[LM.rElbow] = { x: (0.58 + h.x) / 2, y: (0.35 + h.y) / 2 + 0.05, visibility: 1 };
    // 3D: Rumpf 0,5 m, Vorbeuge 35° (minus Aufrichten bis zum Treffmoment)
    const bend = ((35 - (opts.standUp || 0) * toImpact) * Math.PI) / 180;
    const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
    world[LM.lHip] = { x: -0.1, y: 0, z: 0 };
    world[LM.rHip] = { x: 0.1, y: 0, z: 0 };
    const sy = -0.5 * Math.cos(bend), sz = -0.5 * Math.sin(bend);
    world[LM.lShoulder] = { x: -0.18, y: sy, z: sz };
    world[LM.rShoulder] = { x: 0.18, y: sy, z: sz };
    // führender Arm im Top gestreckt (Schulter, Ellbogen, Handgelenk auf einer Linie), hinterer gebeugt
    world[LM.lElbow] = { x: -0.18, y: sy + 0.28, z: sz };
    world[LM.lWrist] = { x: -0.18, y: sy + 0.56, z: sz };
    world[LM.rElbow] = { x: 0.18, y: sy + 0.28, z: sz };
    world[LM.rWrist] = { x: 0.18 + 0.28, y: sy + 0.28, z: sz };
    frames.push({ t, img, world });
  }
  return frames;
}

const SIZE = { width: 1000, height: 1000 };

test('Winkel und Oberkörperneigung', () => {
  assert.equal(Math.round(S.poseAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })), 180);
  assert.equal(Math.round(S.poseAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 90);
  const lm = [];
  lm[LM.lHip] = { x: 0, y: 0, z: 0 }; lm[LM.rHip] = { x: 0, y: 0, z: 0 };
  lm[LM.lShoulder] = { x: 0, y: -1, z: -1 }; lm[LM.rShoulder] = { x: 0, y: -1, z: -1 };
  assert.equal(Math.round(S.spineTilt(lm)), 45);
});

test('Lücken werden aufgefüllt', () => {
  assert.deepEqual(S.fillGaps([{ x: 0, y: 0 }, null, { x: 2, y: 4 }]), [{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 2, y: 4 }]);
  assert.deepEqual(S.fillGaps([null, { x: 1, y: 1 }]), [{ x: 1, y: 1 }, { x: 1, y: 1 }]);
});

test('Schlüsselbilder und Tempo eines sauberen Schwungs', () => {
  const r = S.analyzeSwingFrames(makeSwing(), SIZE);
  assert.equal(r.ok, true);
  assert.ok(Math.abs(r.times.setup - 0.5) <= 0.1, `Setup ${r.times.setup}`);
  assert.ok(Math.abs(r.times.top - 1.4) <= 0.07, `Top ${r.times.top}`);
  assert.ok(Math.abs(r.times.impact - 1.7) <= 0.07, `Impact ${r.times.impact}`);
  assert.ok(r.times.finish > 1.9 && r.times.finish <= 2.2, `Finish ${r.times.finish}`);
  assert.ok(r.tempo.ratio > 2.4 && r.tempo.ratio < 3.6, `Tempo ${r.tempo.ratio}`);
  assert.equal(r.view, 'face');
  assert.ok(Math.hypot(r.head.impact.dx, r.head.impact.dy) < 1);
  assert.ok(Math.abs(r.spine.impact - r.spine.setup) < 1);
  assert.ok(r.leadArm > 170);
  const rated = Object.fromEntries(S.rateSwing(r).map(m => [m.key, m.rating]));
  assert.deepEqual(rated, { tempo: 'good', head: 'good', spine: 'good', arm: 'good' });
  // Weg der Hände: beginnt beim Setup, enthält alle drei Phasen
  assert.deepEqual([...new Set(r.handPath.map(p => p.phase))], ['back', 'down', 'through']);
});

test('Kopf geht hoch und Oberkörper richtet sich auf', () => {
  // Rumpf im Bild 200 px ≙ 50 cm → 0,048 Bildhöhe = 48 px = 12 cm
  const r = S.analyzeSwingFrames(makeSwing({ headDrop: -0.048, standUp: 12 }), SIZE);
  assert.equal(r.ok, true);
  assert.ok(r.head.impact.dy < -11 && r.head.impact.dy > -13, `Kopf ${r.head.impact.dy}`);
  assert.ok(r.spine.impact - r.spine.setup < -9, `Winkel ${r.spine.impact - r.spine.setup}`);
  const rated = Object.fromEntries(S.rateSwing(r).map(m => [m.key, m]));
  assert.equal(rated.head.rating, 'bad');
  assert.match(rated.head.tip, /nach oben|aufrichtest/);
  assert.equal(rated.spine.rating, 'bad');
  assert.match(rated.spine.tip, /aufrichtest|Early Extension/);
});

test('Kein Schwung, keine Person', () => {
  const still = makeSwing().slice(0, 14).map(f => ({ ...f }));
  assert.equal(S.analyzeSwingFrames(still, SIZE).reason, 'noswing');
  const empty = makeSwing().map(f => ({ ...f, img: null, world: null }));
  assert.equal(S.analyzeSwingFrames(empty, SIZE).reason, 'noperson');
  assert.equal(S.analyzeSwingFrames([], SIZE).reason, 'short');
  assert.deepEqual(S.rateSwing({ ok: false }), []);
});
