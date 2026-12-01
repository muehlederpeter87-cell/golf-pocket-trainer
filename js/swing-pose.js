/* ========================================================================
   AUTOMATISCHE SCHWUNGANALYSE (v4.69.0)
   Erkennt im geladenen Schwungvideo Bild für Bild die Körperhaltung (MediaPipe Pose Landmarker,
   läuft komplett im Browser) und leitet daraus ab: Schlüsselbilder (Setup, Top, Treffmoment, Finish),
   Tempo, Kopfbewegung, Haltung (Oberkörperwinkel) und den Weg der Hände.
   Das Video verlässt das Gerät nicht. Bibliothek und Modell werden beim ersten Mal geladen
   (ca. 25 MB) und danach vom Service Worker offline vorgehalten.
   ======================================================================== */

const POSE_LIB_VERSION = '1.2.3';
const POSE_LIB_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${POSE_LIB_VERSION}`;
const POSE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const POSE_FPS = 30;          // so viele Bilder pro Sekunde werden ausgewertet
const POSE_MAX_SECONDS = 10;  // längere Clips: 8 Sekunden ab der aktuellen Position

// Körperpunkte (BlazePose-Nummerierung)
const LM = { nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28 };
const POSE_BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

/* --- Reine Rechenfunktionen (getestet) --- */

function poseMid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 };
}

function poseDist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

// Winkel am Punkt b (in Grad) zwischen den Strecken b→a und b→c
function poseAngle(a, b, c) {
  const v1 = { x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) };
  const v2 = { x: c.x - b.x, y: c.y - b.y, z: (c.z || 0) - (b.z || 0) };
  const n = Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z);
  if (!n) return null;
  const cos = Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

// Neigung des Oberkörpers (Hüftmitte → Schultermitte) gegenüber der Senkrechten, in Grad
function spineTilt(lm) {
  const hip = poseMid(lm[LM.lHip], lm[LM.rHip]);
  const sh = poseMid(lm[LM.lShoulder], lm[LM.rShoulder]);
  const len = poseDist(hip, sh);
  if (!len) return null;
  return (Math.acos(Math.min(1, Math.abs(sh.y - hip.y) / len)) * 180) / Math.PI;
}

function median(arr) {
  const s = arr.filter(v => typeof v === 'number' && isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Lücken (Bilder ohne erkannte Person) linear auffüllen
function fillGaps(points) {
  const out = points.slice();
  const known = out.map((p, i) => (p ? i : -1)).filter(i => i >= 0);
  if (!known.length) return out;
  for (let i = 0; i < out.length; i++) {
    if (out[i]) continue;
    const prev = known.filter(k => k < i).pop();
    const next = known.find(k => k > i);
    if (prev === undefined) out[i] = { ...out[next] };
    else if (next === undefined) out[i] = { ...out[prev] };
    else {
      const f = (i - prev) / (next - prev);
      out[i] = { x: out[prev].x + (out[next].x - out[prev].x) * f, y: out[prev].y + (out[next].y - out[prev].y) * f };
    }
  }
  return out;
}

function smooth(points, radius = 1) {
  return points.map((_, i) => {
    let x = 0, y = 0, n = 0;
    for (let k = Math.max(0, i - radius); k <= Math.min(points.length - 1, i + radius); k++) { x += points[k].x; y += points[k].y; n++; }
    return { x: x / n, y: y / n };
  });
}

/*
  frames: [{ t: Sekunden, img: [33 × { x, y, visibility }] (0–1, relativ zum Bild) | null, world: [33 × { x, y, z }] (Meter) | null }]
  size:   { width, height } des Videos in Pixeln (für unverzerrte Abstände und Winkel im Bild)
*/
function analyzeSwingFrames(frames, size) {
  const W = (size && size.width) || 1;
  const H = (size && size.height) || 1;
  const n = frames.length;
  const fail = reason => ({ ok: false, reason });
  if (n < 10) return fail('short');
  const seen = frames.filter(f => f.img).length;
  if (seen < n * 0.6) return fail('noperson');

  const px = p => ({ x: p.x * W, y: p.y * H });
  const handsRaw = frames.map(f => (f.img ? px(poseMid(f.img[LM.lWrist], f.img[LM.rWrist])) : null));
  const shRaw = frames.map(f => (f.img ? px(poseMid(f.img[LM.lShoulder], f.img[LM.rShoulder])) : null));
  const hipRaw = frames.map(f => (f.img ? px(poseMid(f.img[LM.lHip], f.img[LM.rHip])) : null));
  const hands = smooth(fillGaps(handsRaw));
  const sh = fillGaps(shRaw);
  const hip = fillGaps(hipRaw);
  const torso = median(frames.map((f, i) => (f.img ? poseDist(sh[i], hip[i]) : null)));
  if (!torso) return fail('noperson');

  // Hände „oben“: über Schulterhöhe (mit etwas Spielraum)
  const high = hands.map((h, i) => h.y < sh[i].y + torso * 0.1);
  const segments = [];
  for (let i = 0; i < n; i++) {
    if (!high[i]) continue;
    const last = segments[segments.length - 1];
    if (last && last.end === i - 1) last.end = i;
    else segments.push({ start: i, end: i });
  }
  // Rückschwung: erste Hoch-Phase, vor der die Hände unten waren
  const topSeg = segments.find(s => s.start > 2);
  if (!topSeg) return fail('noswing');
  let top = topSeg.start;
  for (let i = topSeg.start; i <= topSeg.end; i++) if (hands[i].y < hands[top].y) top = i;

  // Ansprechen: tiefste Handposition vor dem Top; Setup = letztes Bild, bevor die Hände diesen Bereich verlassen
  let low = 0;
  for (let i = 0; i < topSeg.start; i++) if (hands[i].y > hands[low].y) low = i;
  const address = hands[low];
  let setup = low;
  for (let i = low; i < top; i++) {
    if (poseDist(hands[i], address) < torso * 0.08) setup = i;
    else break;
  }

  // Treffmoment: nach dem Top die Hände wieder am nächsten an der Ansprechposition, bevor sie wieder hochgehen
  const finishSeg = segments.find(s => s.start > topSeg.end);
  const impactEnd = finishSeg ? finishSeg.start : n - 1;
  if (impactEnd <= topSeg.end + 1) return fail('noswing');
  let impact = topSeg.end + 1;
  for (let i = topSeg.end + 1; i <= impactEnd; i++) if (poseDist(hands[i], address) < poseDist(hands[impact], address)) impact = i;
  if (poseDist(hands[impact], address) > torso * 0.6) return fail('noswing');

  // Finish: in der zweiten Hoch-Phase das erste Bild, ab dem die Hände zur Ruhe kommen
  let finish = null;
  if (finishSeg) {
    const dt = (frames[n - 1].t - frames[0].t) / (n - 1) || 1 / POSE_FPS;
    finish = finishSeg.end;
    for (let i = finishSeg.start; i < finishSeg.end - 2; i++) {
      const still = [0, 1, 2].every(k => poseDist(hands[i + k], hands[i + k + 1]) / torso / dt < 0.4);
      if (still) { finish = i; break; }
    }
  }

  const t = i => frames[i].t;
  const back = t(top) - t(setup);
  const down = t(impact) - t(top);
  const dtFrame = (t(n - 1) - t(0)) / (n - 1);

  // Maßstab: Zentimeter pro Bildpixel aus der Rumpflänge (3D-Schätzung des Modells, sonst ca. 50 cm)
  const worldTorso = frames[setup].world ? poseDist(poseMid(frames[setup].world[LM.lShoulder], frames[setup].world[LM.rShoulder]), poseMid(frames[setup].world[LM.lHip], frames[setup].world[LM.rHip])) : null;
  const torsoSetupPx = poseDist(sh[setup], hip[setup]) || torso;
  const cmPerPx = ((worldTorso && worldTorso > 0.25 && worldTorso < 0.8 ? worldTorso : 0.5) * 100) / torsoSetupPx;

  const nose = i => (frames[i].img ? px(frames[i].img[LM.nose]) : null);
  const headShift = i => {
    const a = nose(setup), b = nose(i);
    if (!a || !b) return null;
    return { dx: (b.x - a.x) * cmPerPx, dy: (b.y - a.y) * cmPerPx };
  };

  // Ansicht: Schultern breit im Bild = von vorne, sonst von hinten (in Schwungrichtung)
  const shoulderWidth = frames[setup].img ? Math.abs(px(frames[setup].img[LM.lShoulder]).x - px(frames[setup].img[LM.rShoulder]).x) : 0;
  const view = shoulderWidth > torsoSetupPx * 0.45 ? 'face' : 'dtl';

  const lmFor = i => frames[i].world || (frames[i].img ? frames[i].img.map(p => ({ x: p.x * W, y: p.y * H, z: 0 })) : null);
  const spineAt = i => (lmFor(i) ? spineTilt(lmFor(i)) : null);
  const armsAtTop = lmFor(top)
    ? [poseAngle(lmFor(top)[LM.lShoulder], lmFor(top)[LM.lElbow], lmFor(top)[LM.lWrist]), poseAngle(lmFor(top)[LM.rShoulder], lmFor(top)[LM.rElbow], lmFor(top)[LM.rWrist])]
    : [null, null];
  const leadArm = Math.max(...armsAtTop.filter(a => a !== null), -1);

  const pathEnd = finish !== null ? finish : n - 1;
  const handPath = [];
  for (let i = setup; i <= pathEnd; i++) {
    handPath.push({ x: hands[i].x / W, y: hands[i].y / H, phase: i <= top ? 'back' : i <= impact ? 'down' : 'through' });
  }

  return {
    ok: true,
    view,
    idx: { setup, top, impact, finish },
    times: { setup: t(setup), top: t(top), impact: t(impact), finish: finish !== null ? t(finish) : null },
    tempo: { back, down, ratio: down > 0 ? back / down : null, downFrames: dtFrame > 0 ? Math.round(down / dtFrame) : null },
    head: { top: headShift(top), impact: headShift(impact) },
    spine: { setup: spineAt(setup), impact: spineAt(impact) },
    leadArm: leadArm >= 0 ? leadArm : null,
    handPath
  };
}

function swingRating(v, good, ok) {
  return v <= good ? 'good' : v <= ok ? 'ok' : 'bad';
}

// Kennzahlen mit Ampel und kurzem Tipp für die Anzeige
function rateSwing(r) {
  if (!r || !r.ok) return [];
  const items = [];
  const fmt = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

  if (r.tempo.ratio) {
    const ratio = r.tempo.ratio;
    const rating = ratio >= 2.5 && ratio <= 3.5 ? 'good' : ratio >= 2 && ratio <= 4 ? 'ok' : 'bad';
    items.push({
      key: 'tempo', label: 'Tempo', value: `${fmt(ratio, 1)} : 1`, rating,
      detail: `Rückschwung ${fmt(r.tempo.back, 2)} s · Abschwung ${fmt(r.tempo.down, 2)} s`,
      tip: rating === 'good' ? 'Rückschwung etwa dreimal so lang wie der Abschwung – wie bei guten Spielern.'
        : ratio < 2.5 ? 'Der Rückschwung ist im Verhältnis kurz – oft ein Zeichen für Hektik. Nimm dir oben mehr Zeit.'
          : 'Der Rückschwung ist im Verhältnis lang – achte auf einen zügigen, entschlossenen Abschwung.',
      warn: r.tempo.downFrames !== null && r.tempo.downFrames < 6 ? 'Der Abschwung umfasst nur wenige Videobilder – das Tempo ist daher nur grob. Mit 60 Bildern/s wird es genauer.' : null
    });
  }

  const head = r.head.impact;
  if (head) {
    const total = Math.hypot(head.dx, head.dy);
    const rating = swingRating(total, 5, 10);
    const parts = [];
    if (Math.abs(head.dx) >= 2) parts.push(`${fmt(Math.abs(head.dx))} cm seitlich`);
    if (Math.abs(head.dy) >= 2) parts.push(`${fmt(Math.abs(head.dy))} cm ${head.dy < 0 ? 'nach oben' : 'nach unten'}`);
    items.push({
      key: 'head', label: 'Kopf bis zum Treffmoment', value: `ca. ${fmt(total)} cm`, rating,
      detail: parts.length ? parts.join(' · ') : 'kaum Bewegung',
      tip: rating === 'good' ? 'Der Kopf bleibt ruhig – gute Basis für einen sauberen Treffmoment.'
        : head.dy < -4 ? 'Der Kopf geht nach oben – du richtest dich im Abschwung auf. Bleib bis nach dem Treffmoment unten.'
          : 'Der Kopf wandert deutlich mit. Ein ruhiger Kopf macht den Tiefpunkt des Schwungs verlässlicher.'
    });
  }

  if (r.spine.setup !== null && r.spine.impact !== null) {
    const delta = r.spine.impact - r.spine.setup;
    const rating = swingRating(Math.abs(delta), 5, 10);
    items.push({
      key: 'spine', label: r.view === 'dtl' ? 'Vorbeuge gehalten' : 'Oberkörperwinkel gehalten',
      value: `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fmt(Math.abs(delta))}°`, rating,
      detail: `Ansprechen ${fmt(r.spine.setup)}° · Treffmoment ${fmt(r.spine.impact)}°`,
      tip: rating === 'good' ? 'Du hältst deinen Oberkörperwinkel bis zum Treffmoment – stark.'
        : delta < 0 ? 'Du richtest dich zum Treffmoment hin auf („Early Extension“). Gesäß zurück und Winkel halten.'
          : 'Du beugst dich zum Treffmoment hin stärker vor. Achte auf gleichbleibende Höhe.'
    });
  }

  if (r.leadArm !== null) {
    const a = r.leadArm;
    const rating = a >= 160 ? 'good' : a >= 145 ? 'ok' : 'bad';
    items.push({
      key: 'arm', label: 'Führender Arm im Top', value: `${fmt(a)}°`, rating,
      detail: '180° = ganz gestreckt',
      tip: rating === 'good' ? 'Der führende Arm bleibt weitgehend gestreckt – das gibt Weite im Schwung.'
        : 'Der führende Arm knickt im Top ein. Lieber etwas kürzer ausholen und den Arm lang lassen.'
    });
  }
  return items;
}

/* --- App-Teil (Browser) --- */

let swingPose = { status: 'idle', progress: 0, result: null, frames: null, size: null, error: null, showSkeleton: true, showPath: true, cancel: false };
let poseLandmarkerPromise = null;

function loadPoseLandmarker() {
  if (!poseLandmarkerPromise) {
    poseLandmarkerPromise = (async () => {
      const vision = await import(`${POSE_LIB_BASE}/vision_bundle.mjs`);
      const fileset = await vision.FilesetResolver.forVisionTasks(`${POSE_LIB_BASE}/wasm`);
      const opts = delegate => ({ baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { return await vision.PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
      catch (e) { return vision.PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
    })();
    poseLandmarkerPromise.catch(() => { poseLandmarkerPromise = null; });
  }
  return poseLandmarkerPromise;
}

function resetSwingPose() {
  swingPose = { ...swingPose, status: 'idle', progress: 0, result: null, frames: null, size: null, error: null, cancel: false };
  renderSwingAutoPanel();
}

function seekSwingVideo(video, t) {
  return new Promise(resolve => {
    const done = () => { video.removeEventListener('seeked', done); clearTimeout(timer); resolve(); };
    const timer = setTimeout(done, 3000);
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });
}

// Aufnahmen mit MediaRecorder melden oft keine Dauer (Infinity) – kurz ans Ende springen, dann ist sie bekannt.
async function finiteSwingDuration(video) {
  if (Number.isFinite(video.duration) && video.duration > 0) return video.duration;
  await seekSwingVideo(video, 1e7);
  const d = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : video.currentTime;
  await seekSwingVideo(video, 0);
  return d;
}

async function runSwingAutoAnalysis() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject || !video.currentSrc) { showToast('Lade zuerst ein Schwungvideo oder nimm eins auf.', 3000); return; }
  if (swingPose.status === 'loading' || swingPose.status === 'running') return;
  video.pause();
  swingPose = { ...swingPose, status: 'loading', progress: 0, result: null, frames: null, error: null, cancel: false };
  renderSwingAutoPanel();

  let landmarker;
  try {
    landmarker = await loadPoseLandmarker();
  } catch (e) {
    swingPose.status = 'error';
    swingPose.error = navigator.onLine === false
      ? 'Für die erste Analyse braucht die App einmal Internet (Bewegungserkennung laden, ca. 25 MB). Danach geht es auch offline.'
      : 'Die Bewegungserkennung konnte nicht geladen werden. Versuch es später noch einmal.';
    renderSwingAutoPanel();
    return;
  }

  const dur = await finiteSwingDuration(video);
  const start = dur <= POSE_MAX_SECONDS ? 0 : Math.max(0, Math.min(video.currentTime || 0, dur - 8));
  const end = dur <= POSE_MAX_SECONDS ? dur : start + 8;
  const times = [];
  for (let t = start; t <= end - 0.001; t += 1 / POSE_FPS) times.push(t);

  swingPose.status = 'running';
  swingPose.size = { width: video.videoWidth, height: video.videoHeight };
  renderSwingAutoPanel();
  const frames = [];
  let lastTs = 0;
  for (let i = 0; i < times.length; i++) {
    if (swingPose.cancel) { resetSwingPose(); return; }
    await seekSwingVideo(video, times[i]);
    const ts = Math.max(lastTs + 1, Math.round(times[i] * 1000));
    lastTs = ts;
    let res = null;
    try { res = landmarker.detectForVideo(video, ts); } catch (e) { res = null; }
    frames.push({
      t: times[i],
      img: res && res.landmarks && res.landmarks[0] ? res.landmarks[0].map(p => ({ x: p.x, y: p.y, visibility: p.visibility })) : null,
      world: res && res.worldLandmarks && res.worldLandmarks[0] ? res.worldLandmarks[0].map(p => ({ x: p.x, y: p.y, z: p.z })) : null
    });
    swingPose.progress = (i + 1) / times.length;
    if (i % 3 === 0) updateSwingAutoProgress();
  }

  swingPose.frames = frames;
  swingPose.result = analyzeSwingFrames(frames, swingPose.size);
  swingPose.status = 'done';
  if (swingPose.result.ok) {
    const tm = swingPose.result.times;
    swingKeyframes = { setup: tm.setup, top: tm.top, impact: tm.impact, finish: tm.finish };
    renderSwingKeyframesGrid();
    await seekSwingVideo(video, tm.top);
  }
  renderSwingAutoPanel();
  updateSwingScrubberUI();
}

function cancelSwingAutoAnalysis() {
  swingPose.cancel = true;
}

function toggleSwingPoseLayer(key) {
  swingPose[key] = !swingPose[key];
  renderSwingAutoPanel();
  drawSwingOverlayCanvas();
}

function updateSwingAutoProgress() {
  const bar = document.getElementById('swingAutoBar');
  const txt = document.getElementById('swingAutoPct');
  if (bar) bar.style.width = `${Math.round(swingPose.progress * 100)}%`;
  if (txt) txt.textContent = `${Math.round(swingPose.progress * 100)} %`;
}

const SWING_FAIL_TEXT = {
  short: 'Der Clip ist zu kurz für eine Analyse.',
  noperson: 'In zu vielen Bildern war keine Person zu erkennen. Achte darauf, dass du komplett im Bild bist und das Licht reicht.',
  noswing: 'Es wurde kein vollständiger Schwung erkannt (Ansprechen → Top → Treffmoment). Der Clip sollte kurz vor dem Rückschwung beginnen.'
};

function renderSwingAutoPanel() {
  const root = document.getElementById('swingAutoRoot');
  if (!root) return;
  const s = swingPose;
  const startBtn = label => `<button type="button" class="md-filled-btn" onclick="runSwingAutoAnalysis()"><span class="material-symbols-rounded" style="font-size: 18px;">auto_awesome</span><span>${label}</span></button>`;
  let body = '';
  if (s.status === 'idle') {
    body = `<p class="sc-hint" style="margin: 0;">Die App erkennt deinen Körper Bild für Bild und findet Setup, Top, Treffmoment und Finish automatisch. Dazu misst sie Tempo, Kopfbewegung, Oberkörperwinkel und den Weg deiner Hände.</p>
      <ul class="swing-auto-tips">
        <li>Handy auf Hüfthöhe, am besten auf einem Stativ</li>
        <li>Ganzer Körper im Bild, von vorne oder von hinten in Schwungrichtung</li>
        <li>Clip kurz vor dem Rückschwung starten; 60 Bilder/s, wenn dein Handy das kann</li>
      </ul>
      ${startBtn('Schwung automatisch analysieren')}
      <p class="sc-hint" style="margin: 0;">Läuft komplett auf deinem Handy, das Video verlässt das Gerät nicht. Beim ersten Mal lädt die App die Bewegungserkennung (ca. 25 MB).</p>`;
  } else if (s.status === 'loading' || s.status === 'running') {
    body = `<div class="swing-auto-progress"><i id="swingAutoBar" style="width: ${Math.round(s.progress * 100)}%;"></i></div>
      <div class="gps-row"><span class="sc-hint">${s.status === 'loading' ? 'Lade Bewegungserkennung …' : `Analysiere Bild für Bild … <span id="swingAutoPct">${Math.round(s.progress * 100)} %</span>`}</span>
      <button type="button" class="md-text-btn" onclick="cancelSwingAutoAnalysis()">Abbrechen</button></div>`;
  } else if (s.status === 'error') {
    body = `<p class="sc-hint" style="margin: 0;">${escRound(s.error)}</p>${startBtn('Erneut versuchen')}`;
  } else if (s.result && !s.result.ok) {
    body = `<p class="sc-hint" style="margin: 0;">${SWING_FAIL_TEXT[s.result.reason] || 'Keine Auswertung möglich.'}</p>${startBtn('Erneut analysieren')}`;
  } else if (s.result) {
    const r = s.result;
    const items = rateSwing(r);
    const chip = (key, label) => `<button type="button" class="md-filter-chip ${s[key] ? 'selected' : ''}" onclick="toggleSwingPoseLayer('${key}')"><span class="material-symbols-rounded" style="font-size: 16px;${s[key] ? '' : ' display: none;'}">check</span><span>${label}</span></button>`;
    body = `<div class="sc-hint" style="margin: 0;">Erkannte Ansicht: <strong>${r.view === 'dtl' ? 'von hinten (in Schwungrichtung)' : 'von vorne'}</strong> · Schlüsselbilder unten automatisch gesetzt</div>
      <div class="swing-metrics">${items.map(m => `<div class="swing-metric ${m.rating}">
        <div class="swing-metric-head"><span class="swing-dot" aria-hidden="true"></span><strong>${m.label}</strong><span class="swing-metric-val">${m.value}</span></div>
        <span class="sc-hint">${m.detail}</span>
        <span class="swing-metric-tip">${m.tip}</span>
        ${m.warn ? `<span class="sc-hint">${m.warn}</span>` : ''}
      </div>`).join('')}</div>
      <div class="md-chip-row">${chip('showSkeleton', 'Körperlinien')}${chip('showPath', 'Weg der Hände')}</div>
      <p class="sc-hint" style="margin: 0;">Die Werte sind Schätzungen aus einem 2D-Video: gut, um Veränderungen von Schwung zu Schwung zu sehen, aber kein Messgerät. Gleiche Kameraposition = vergleichbare Werte.</p>
      <div class="md-home-btns" style="justify-content: flex-start;"><button type="button" class="md-text-btn" style="flex: 0 0 auto;" onclick="runSwingAutoAnalysis()"><span class="material-symbols-rounded" style="font-size: 18px;">refresh</span><span>Neu analysieren</span></button></div>`;
  }
  root.innerHTML = body;
}

// Bereich, in dem das Video im Rahmen tatsächlich zu sehen ist (object-fit: contain)
function swingVideoRect(w, h, video) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return { x: 0, y: 0, w, h };
  const scale = Math.min(w / vw, h / vh);
  return { x: (w - vw * scale) / 2, y: (h - vh * scale) / 2, w: vw * scale, h: vh * scale };
}

function nearestSwingFrame(frames, t) {
  let best = null;
  for (const f of frames) if (f.img && (!best || Math.abs(f.t - t) < Math.abs(best.t - t))) best = f;
  return best && Math.abs(best.t - t) < 0.1 ? best : null;
}

// Wird am Ende von drawSwingOverlayCanvas() aufgerufen
function drawSwingPoseOverlay(ctx, w, h) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject || !swingPose.frames || swingPose.status !== 'done') return;
  const rc = swingVideoRect(w, h, video);
  const P = p => [rc.x + p.x * rc.w, rc.y + p.y * rc.h];
  const r = swingPose.result;

  if (swingPose.showPath && r && r.ok && r.handPath.length > 1) {
    const colors = { back: '#FACC15', down: '#38BDF8', through: 'rgba(134, 216, 157, 0.75)' };
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    for (let i = 1; i < r.handPath.length; i++) {
      ctx.strokeStyle = colors[r.handPath[i].phase];
      ctx.beginPath();
      ctx.moveTo(...P(r.handPath[i - 1]));
      ctx.lineTo(...P(r.handPath[i]));
      ctx.stroke();
    }
  }

  if (swingPose.showSkeleton) {
    const f = nearestSwingFrame(swingPose.frames, video.currentTime || 0);
    if (f) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([]);
      POSE_BONES.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(...P(f.img[a]));
        ctx.lineTo(...P(f.img[b]));
        ctx.stroke();
      });
      ctx.fillStyle = '#FF7A59';
      [LM.nose, ...POSE_BONES.flat()].forEach(i => {
        const [x, y] = P(f.img[i]);
        ctx.beginPath();
        ctx.arc(x, y, i === LM.nose ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LM, poseAngle, spineTilt, fillGaps, analyzeSwingFrames, rateSwing };
}
