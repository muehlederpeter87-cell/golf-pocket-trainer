/* ========================================================================
   FLUGKURVE ZUM ANTIPPEN (v4.70.0)
   Du tippst den Ball an drei Stellen im Video an – Abflug, höchster Punkt, Landung (bzw. letzter
   sichtbarer Punkt) – jeweils in dem Videobild, in dem der Ball dort ist. Die App legt eine Kurve
   durch die drei Punkte und lässt sie beim Abspielen zeitgleich mit dem Ball mitwachsen.
   Mit „Clip mit Flugkurve speichern“ entsteht ein Video zum Teilen.
   ======================================================================== */

const TRACER_STEPS = [
  { label: 'Abflug', hint: 'Spul zum Treffmoment und tippe auf den Ball.' },
  { label: 'Höchster Punkt', hint: 'Spul weiter, bis der Ball am höchsten ist, und tippe auf ihn.' },
  { label: 'Landung', hint: 'Spul zur Landung oder zum letzten Bild, in dem du den Ball siehst, und tippe dorthin.' }
];
const TRACER_DEFAULT_FLIGHT = 2.5; // Sekunden, wenn alle Punkte im selben Videobild gesetzt wurden

/* --- Reine Rechenfunktionen (getestet) --- */

// Wo auf der Kurve (0–1) der höchste Punkt liegt, geschätzt aus den Abständen
function tracerApexParam(s, a, e) {
  const d1 = Math.hypot(a.x - s.x, a.y - s.y);
  const d2 = Math.hypot(e.x - a.x, e.y - a.y);
  if (d1 + d2 === 0) return 0.5;
  return Math.max(0.15, Math.min(0.85, d1 / (d1 + d2)));
}

// Kontrollpunkt einer quadratischen Kurve, die bei Parameter k genau durch a läuft
function tracerControl(s, a, e, k) {
  const m = 2 * k * (1 - k);
  return {
    x: (a.x - (1 - k) ** 2 * s.x - k ** 2 * e.x) / m,
    y: (a.y - (1 - k) ** 2 * s.y - k ** 2 * e.y) / m
  };
}

function tracerPointAt(s, c, e, u) {
  const v = 1 - u;
  return { x: v * v * s.x + 2 * v * u * c.x + u * u * e.x, y: v * v * s.y + 2 * v * u * c.y + u * u * e.y };
}

// Wie weit die Kurve zur Videozeit t gezeichnet ist (0–1), oder null vor dem Abflug.
// Mit unterschiedlichen Zeiten der drei Punkte läuft sie zeitgleich mit dem Ball, sonst gleichmäßig in 2,5 s.
function tracerProgress(pts, t) {
  if (!pts || pts.length < 3) return null;
  const [s, a, e] = pts;
  if (t < s.t - 0.001) return null;
  const k = tracerApexParam(s, a, e);
  const synced = a.t - s.t >= 0.15 && e.t - a.t >= 0.15;
  if (!synced) return Math.min(1, (t - s.t) / TRACER_DEFAULT_FLIGHT);
  if (t <= a.t) return k * ((t - s.t) / (a.t - s.t));
  if (t <= e.t) return k + (1 - k) * ((t - a.t) / (e.t - a.t));
  return 1;
}

// Punkte der Kurve von 0 bis u, in Bildkoordinaten (0–1)
function tracerPath(pts, u, steps = 60) {
  if (!pts || pts.length < 3 || u === null) return [];
  const [s, a, e] = pts;
  const c = tracerControl(s, a, e, tracerApexParam(s, a, e));
  const n = Math.max(1, Math.round(steps * u));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(tracerPointAt(s, c, e, (u * i) / n));
  return out;
}

/* --- App-Teil (Browser) --- */

let swingTracer = { pts: [], picking: null, show: true, exporting: false, exportProgress: 0 };
let tracerRaf = null;

function resetSwingTracer() {
  swingTracer = { pts: [], picking: null, show: true, exporting: false, exportProgress: 0 };
  setTracerCanvasPicking(false);
  renderSwingTracerPanel();
}

function swingVideoReady() {
  const v = document.getElementById('swingVideoPlayer');
  return v && !v.srcObject && v.currentSrc ? v : null;
}

function setTracerCanvasPicking(on) {
  const canvas = document.getElementById('swingOverlayCanvas');
  const viewport = document.getElementById('swingViewport');
  if (!canvas) return;
  canvas.style.pointerEvents = on ? 'auto' : '';
  canvas.style.cursor = on ? 'crosshair' : '';
  canvas.onpointerdown = on ? onTracerTap : null;
  if (viewport) viewport.classList.toggle('tracer-picking', on);
}

function startTracerPick(step) {
  const video = swingVideoReady();
  if (!video) { showToast('Lade zuerst ein Schwungvideo oder nimm eins auf.', 3000); return; }
  video.pause();
  if (step === 0) swingTracer.pts = [];
  swingTracer.picking = step;
  swingTracer.show = true;
  // Beim Abflug zum Treffmoment springen, wenn die automatische Analyse ihn kennt
  if (step === 0 && typeof swingKeyframes !== 'undefined' && swingKeyframes.impact !== null && swingKeyframes.impact !== undefined) {
    video.currentTime = swingKeyframes.impact;
  }
  setTracerCanvasPicking(true);
  renderSwingTracerPanel();
  drawSwingOverlayCanvas();
}

function cancelTracerPick() {
  swingTracer.picking = null;
  setTracerCanvasPicking(false);
  renderSwingTracerPanel();
  drawSwingOverlayCanvas();
}

function onTracerTap(ev) {
  const video = swingVideoReady();
  const canvas = document.getElementById('swingOverlayCanvas');
  if (!video || !canvas || swingTracer.picking === null) return;
  ev.preventDefault();
  const box = canvas.getBoundingClientRect();
  const rc = swingVideoRect(box.width, box.height, video);
  const x = (ev.clientX - box.left - rc.x) / rc.w;
  const y = (ev.clientY - box.top - rc.y) / rc.h;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const step = swingTracer.picking;
  const t = video.currentTime || 0;
  if (step > 0 && t < swingTracer.pts[step - 1].t - 0.001) {
    showToast('Dieser Punkt muss im Video später liegen als der vorige – spul weiter.', 3500);
    return;
  }
  swingTracer.pts[step] = { x, y, t };
  swingTracer.pts.length = step + 1;
  if (step < 2) {
    swingTracer.picking = step + 1;
  } else {
    swingTracer.picking = null;
    setTracerCanvasPicking(false);
    video.currentTime = swingTracer.pts[0].t;
    showToast('Flugkurve fertig – tippe auf „Abspielen“.', 3000);
  }
  renderSwingTracerPanel();
  drawSwingOverlayCanvas();
}

function toggleSwingTracer() {
  swingTracer.show = !swingTracer.show;
  renderSwingTracerPanel();
  drawSwingOverlayCanvas();
}

// Flüssig mitzeichnen, solange das Video läuft (timeupdate kommt nur ein paar Mal pro Sekunde)
function tracerTick() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.paused || video.ended) { tracerRaf = null; drawSwingOverlayCanvas(); return; }
  drawSwingOverlayCanvas();
  tracerRaf = requestAnimationFrame(tracerTick);
}

function startTracerLoop() {
  if (tracerRaf === null && swingTracer.pts.length === 3 && swingTracer.show) tracerRaf = requestAnimationFrame(tracerTick);
}

// Zeichnet Kurve bzw. gesetzte Punkte. rc = Videobereich im Canvas, t = Videozeit
function paintTracer(ctx, rc, t, opts = {}) {
  const P = p => ({ x: rc.x + p.x * rc.w, y: rc.y + p.y * rc.h });
  const pts = swingTracer.pts;
  const scale = opts.scale || 1;
  if (pts.length === 3 && swingTracer.show) {
    const u = opts.full ? 1 : tracerProgress(pts, t);
    const path = tracerPath(pts, u, 80).map(P);
    if (path.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([]);
      // nach hinten schmaler (Perspektive), mit Leuchten wie im Fernsehen
      for (let i = 1; i < path.length; i++) {
        const f = i / 80;
        const width = (7 - 4.5 * f) * scale;
        ctx.shadowColor = 'rgba(255, 60, 40, 0.9)';
        ctx.shadowBlur = 10 * scale;
        ctx.strokeStyle = '#FF3B2F';
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(path[i - 1].x, path[i - 1].y);
        ctx.lineTo(path[i].x, path[i].y);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 1; i < path.length; i++) {
        ctx.lineWidth = Math.max(1, (2.6 - 1.8 * (i / 80)) * scale);
        ctx.beginPath();
        ctx.moveTo(path[i - 1].x, path[i - 1].y);
        ctx.lineTo(path[i].x, path[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (swingTracer.picking !== null && !opts.full) {
    ctx.save();
    pts.forEach((p, i) => {
      const q = P(p);
      ctx.fillStyle = '#FF3B2F';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(String(i + 1), q.x + 10, q.y - 8);
    });
    ctx.restore();
  }
}

// Wird am Ende von drawSwingOverlayCanvas() aufgerufen
function drawSwingTracerOverlay(ctx, w, h) {
  const video = swingVideoReady();
  if (!video) return;
  paintTracer(ctx, swingVideoRect(w, h, video), video.currentTime || 0);
}

/* --- Clip mit Flugkurve speichern: Video + Kurve in ein Canvas zeichnen und aufnehmen --- */

function tracerExportMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find(m => MediaRecorder.isTypeSupported(m)) || '';
}

async function exportTracerClip() {
  const video = swingVideoReady();
  if (!video || swingTracer.pts.length < 3 || swingTracer.exporting) return;
  const mime = tracerExportMime();
  const canvas = document.createElement('canvas');
  if (mime === null || typeof canvas.captureStream !== 'function') {
    showToast('Dein Browser kann keine Videos aufnehmen – mach stattdessen eine Bildschirmaufnahme.', 4500);
    return;
  }
  const vw = video.videoWidth, vh = video.videoHeight;
  const scale = Math.min(1, 1280 / Math.max(vw, vh));
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  const ctx = canvas.getContext('2d');
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : undefined);
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };

  const dur = await finiteSwingDuration(video);
  // Ab 1 s vor dem Abflug bis 1,5 s nach der Landung (bzw. Ende des Flugs)
  const pts = swingTracer.pts;
  const flightEnd = pts[2].t - pts[0].t >= 0.3 ? pts[2].t : pts[0].t + TRACER_DEFAULT_FLIGHT;
  const from = Math.max(0, pts[0].t - 1);
  const to = Math.min(dur, flightEnd + 1.5);
  const endHold = flightEnd + 1.5 > dur; // Video endet vorher: letztes Bild mit fertiger Kurve stehen lassen

  swingTracer.exporting = true;
  swingTracer.exportProgress = 0;
  renderSwingTracerPanel();
  const rate = video.playbackRate;
  const muted = video.muted;
  video.playbackRate = 1;
  video.muted = true;
  await seekSwingVideo(video, from);

  const draw = (forceFull) => {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    paintTracer(ctx, { x: 0, y: 0, w: canvas.width, h: canvas.height }, video.currentTime, { full: forceFull, scale: canvas.width / 700 });
  };
  const done = new Promise(resolve => { rec.onstop = resolve; });
  rec.start(250);
  draw(false);
  await video.play().catch(() => {});
  await new Promise(resolve => {
    const step = () => {
      draw(false);
      swingTracer.exportProgress = Math.min(1, (video.currentTime - from) / Math.max(0.1, to - from));
      const bar = document.getElementById('tracerExportBar');
      if (bar) bar.style.width = `${Math.round(swingTracer.exportProgress * 100)}%`;
      if (video.currentTime >= to - 0.02 || video.ended || video.paused) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  video.pause();
  if (endHold) {
    draw(true);
    await new Promise(r => setTimeout(r, 1200));
    draw(true);
  }
  rec.stop();
  await done;
  video.playbackRate = rate;
  video.muted = muted;
  swingTracer.exporting = false;
  renderSwingTracerPanel();

  const type = rec.mimeType || mime || 'video/webm';
  const blob = new Blob(chunks, { type });
  const ext = /mp4/i.test(type) ? 'mp4' : 'webm';
  const d = new Date();
  const name = `golf-flugkurve-${localDateKey(d)}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.${ext}`;
  const file = typeof File === 'function' ? new File([blob], name, { type }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mein Schlag' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showToast('Clip mit Flugkurve gespeichert.');
}

function renderSwingTracerPanel() {
  const root = document.getElementById('swingTracerRoot');
  if (!root) return;
  const s = swingTracer;
  const btn = (fn, icon, label, cls = 'md-tonal-btn') => `<button type="button" class="${cls}" onclick="${fn}"><span class="material-symbols-rounded" style="font-size: 18px;">${icon}</span><span>${label}</span></button>`;
  const steps = `<ol class="tracer-steps">${TRACER_STEPS.map((st, i) => `<li class="${s.pts[i] ? 'done' : ''} ${s.picking === i ? 'cur' : ''}"><span class="tracer-num">${s.pts[i] ? '✓' : i + 1}</span><span>${st.label}${s.pts[i] ? ` <span class="sc-hint">${s.pts[i].t.toFixed(2).replace('.', ',')} s</span>` : ''}</span></li>`).join('')}</ol>`;
  let body;
  if (s.exporting) {
    body = `<div class="swing-auto-progress"><i id="tracerExportBar" style="width: ${Math.round(s.exportProgress * 100)}%;"></i></div>
      <p class="sc-hint" style="margin: 0;">Clip wird aufgenommen – das Video läuft dafür einmal in Echtzeit ab.</p>`;
  } else if (s.picking !== null) {
    body = `${steps}
      <div class="tracer-cue"><span class="material-symbols-rounded" aria-hidden="true">touch_app</span><span>${TRACER_STEPS[s.picking].hint} Mit dem Regler und ±0,05 s findest du das passende Bild.</span></div>
      <div class="md-home-btns" style="justify-content: flex-start;">${btn('cancelTracerPick()', 'close', 'Abbrechen', 'md-text-btn')}</div>`;
  } else if (s.pts.length === 3) {
    body = `${steps}
      <div class="md-home-btns" style="justify-content: flex-start; flex-wrap: wrap;">
        ${btn('exportTracerClip()', 'movie', 'Clip mit Flugkurve speichern', 'md-filled-btn')}
        ${btn('toggleSwingTracer()', s.show ? 'visibility_off' : 'visibility', s.show ? 'Ausblenden' : 'Einblenden', 'md-text-btn')}
        ${btn('startTracerPick(0)', 'restart_alt', 'Neu setzen', 'md-text-btn')}
      </div>
      <p class="sc-hint" style="margin: 0;">Tippe auf „Abspielen“ – die Kurve wächst mit dem Ball mit. Im Clip läuft sie ab 1 s vor dem Treffmoment.</p>`;
  } else {
    body = `<p class="sc-hint" style="margin: 0;">Zeichne die Flugbahn deines Balls ins Video – wie im Fernsehen. Du tippst den Ball an drei Stellen an, die App legt die Kurve hindurch.</p>
      ${steps}
      <div class="md-home-btns" style="justify-content: flex-start;">${btn('startTracerPick(0)', 'gesture', 'Flugkurve setzen', 'md-filled-btn')}</div>
      <p class="sc-hint" style="margin: 0;">Am besten filmst du von hinten in Schwungrichtung mit viel Himmel im Bild.</p>`;
  }
  root.innerHTML = body;
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const v = document.getElementById('swingVideoPlayer');
    if (v) v.addEventListener('play', startTracerLoop);
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { tracerApexParam, tracerControl, tracerPointAt, tracerProgress, tracerPath };
}
