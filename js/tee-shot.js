/* Golf Pocket Trainer – Abschlag aufs Logo (v4.233.0)
   Ein Tippen auf das Logo oben links schlägt den Ball vom Tee: Er fliegt in einem Bogen
   davon, dazu eine zufällige Drive-Weite und der eigene Rekord.
   Easter Egg: 5× schnell hintereinander tippen ergibt ein Hole in One mit Konfetti. */

const TEE_BEST_KEY = 'gpg_tee_best';
const TEE_COMBO_TAPS = 5;
const TEE_COMBO_WINDOW_MS = 2500;

/* ---------- Reine Funktionen (getestet) ---------- */

// Drive-Weite aus zwei Zufallszahlen 0..1. Meist 180–300 m, selten ein Fehlschlag.
function teeShotResult(r1, r2) {
  if (r1 < 0.06) return { meters: Math.round(15 + r2 * 35), kind: 'top' };      // getoppt
  if (r1 < 0.14) return { meters: Math.round(120 + r2 * 60), kind: 'slice' };   // Slice
  if (r1 > 0.97) return { meters: Math.round(300 + r2 * 40), kind: 'monster' }; // Monster-Drive
  const t = (r1 - 0.14) / (0.97 - 0.14);          // 0..1
  const bell = (t + r2) / 2;                        // eher in der Mitte
  return { meters: Math.round(180 + bell * 120), kind: 'good' };
}

function teeShotText(result, isRecord) {
  const m = `${result.meters} m`;
  if (isRecord) return `🏆 Neuer Rekord: ${m}!`;
  if (result.kind === 'top') return `😬 Getoppt … ${m}`;
  if (result.kind === 'slice') return `↪️ Slice – ${m}, ab ins Rough`;
  if (result.kind === 'monster') return `🚀 Monster-Drive: ${m}!`;
  return `🏌️ ${m} – schöner Drive!`;
}

// Tipp-Zeitpunkte (ms) → sind die letzten 5 schnell genug hintereinander?
function teeShotIsCombo(taps, now) {
  const recent = taps.filter(t => now - t <= TEE_COMBO_WINDOW_MS);
  return recent.length >= TEE_COMBO_TAPS;
}

/* ---------- App-Teil ---------- */

let teeShotTaps = [];

function teeShotBest() {
  try { return parseInt(localStorage.getItem(TEE_BEST_KEY), 10) || 0; } catch (e) { return 0; }
}

function teeShotTap() {
  const btn = document.getElementById('teeShotBtn');
  const now = Date.now();
  teeShotTaps = teeShotTaps.filter(t => now - t <= TEE_COMBO_WINDOW_MS);
  teeShotTaps.push(now);

  teeShotFly(btn);
  teeShotSound();

  if (teeShotIsCombo(teeShotTaps, now)) {
    teeShotTaps = [];
    teeShotHoleInOne();
    return;
  }

  const result = teeShotResult(Math.random(), Math.random());
  const best = teeShotBest();
  const isRecord = result.meters > best;
  if (isRecord) {
    try { localStorage.setItem(TEE_BEST_KEY, String(result.meters)); } catch (e) { /* ignorieren */ }
    if (typeof accountNoteChange === 'function') accountNoteChange();
  }
  const text = teeShotText(result, isRecord && best > 0);
  const bestNow = Math.max(best, result.meters);
  if (typeof showToast === 'function') showToast(isRecord && best > 0 ? text : `${text}  ·  Rekord ${bestNow} m`, 2200);
}

function teeShotReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

// Ball fliegt in einem Bogen vom Logo nach rechts oben aus dem Bild, das Tee wackelt
function teeShotFly(btn) {
  if (!btn) return;
  btn.classList.remove('tee-hit');
  void btn.offsetWidth;
  btn.classList.add('tee-hit');
  if (teeShotReducedMotion()) return;
  const r = btn.getBoundingClientRect();
  const ball = document.createElement('span');
  ball.className = 'tee-ball';
  ball.style.left = `${r.left + r.width / 2 - 5}px`;
  ball.style.top = `${r.top + r.height / 2 - 5}px`;
  document.body.appendChild(ball);
  // Das Logo sitzt ganz oben: Der Ball fliegt (von oben gesehen) nach rechts unten über die Seite,
  // die Flughöhe zeigt sich an der Größe – am höchsten Punkt am größten.
  const dx = Math.min(window.innerWidth - r.left - 40, 520) * (0.75 + Math.random() * 0.25);
  const dy = Math.min(window.innerHeight * 0.45, 320) * (0.7 + Math.random() * 0.3);
  const frames = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const height = 4 * t * (1 - t);
    const scale = (1 + 1.6 * height) * (1 - 0.45 * t);
    frames.push({ transform: `translate(${dx * t}px, ${dy * t * t}px) scale(${scale})`, opacity: t > 0.85 ? (1 - t) / 0.15 : 1 });
  }
  const anim = ball.animate ? ball.animate(frames, { duration: 900, easing: 'linear' }) : null;
  if (anim) anim.onfinish = () => ball.remove();
  else setTimeout(() => ball.remove(), 900);
}

// Kurzes „Tock“ und ein Ruck am Handy – nur wenn der Erfolgston an ist
function teeShotSound() {
  if (typeof celebrateSoundOn !== 'undefined' && !celebrateSoundOn) return;
  try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) { /* ignorieren */ }
  const ctx = typeof celebrationAudioCtx === 'function' ? celebrationAudioCtx() : null;
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t0);
    osc.frequency.exponentialRampToValueAtTime(500, t0 + 0.05);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.09);
  } catch (e) { /* ignorieren */ }
}

function teeShotHoleInOne() {
  if (typeof celebrate === 'function') celebrate('HOLE IN ONE! ⛳', 'Fünfmal getroffen – du hast das Easter Egg gefunden.', { icon: 'golf_course', big: true });
  if (teeShotReducedMotion()) return;
  const colors = ['#F2C94C', '#6FCF97', '#56CCF2', '#EB5757', '#FFFFFF', '#BB6BD9'];
  const layer = document.createElement('div');
  layer.className = 'tee-confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.6}s`;
    p.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    p.style.setProperty('--tee-drift', `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty('--tee-spin', `${(Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540)}deg`);
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3800);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { teeShotResult, teeShotText, teeShotIsCombo, TEE_COMBO_WINDOW_MS };
}
