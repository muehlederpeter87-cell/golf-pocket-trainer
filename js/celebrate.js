/* Golf Pocket Trainer – Erfolgsmeldung mit Ton (v4.72.0)
   Kurze Meldung oben im Bild plus kleine Fanfare, wenn ein Training, eine Runde
   oder eine Challenge-Einheit abgeschlossen ist. Ton lässt sich im Menü abschalten. */

let celebrateSoundOn = true;
try { celebrateSoundOn = localStorage.getItem('gpt-success-sound') !== 'off'; } catch (e) { /* ohne Storage: Standard an */ }
let celebrateAudioCtx = null;
let celebrateTimer = null;

function celebrationAudioCtx() {
  // Ein schon freigeschaltetes Warm-up-Audio nutzen (läuft auch ohne Tippen, z. B. am Timer-Ende)
  if (typeof warmupAudioCtx !== 'undefined' && warmupAudioCtx && warmupAudioCtx.state !== 'closed') return warmupAudioCtx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!celebrateAudioCtx) celebrateAudioCtx = new Ctx();
    if (celebrateAudioCtx.state === 'suspended') celebrateAudioCtx.resume();
    return celebrateAudioCtx;
  } catch (e) { return null; }
}

// big: true spielt eine längere Fanfare (z. B. ganze Challenge geschafft)
function playSuccessSound(big = false) {
  if (!celebrateSoundOn) return;
  const ctx = celebrationAudioCtx();
  if (!ctx) return;
  try {
    const notes = big ? [523, 659, 784, 1046, 784, 1046] : [523, 659, 784, 1046];
    const step = big ? 0.12 : 0.1;
    const t0 = ctx.currentTime + 0.02;
    notes.forEach((freq, i) => {
      const last = i === notes.length - 1;
      const start = t0 + i * step;
      const len = last ? 0.55 : 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + len + 0.02);
    });
  } catch (e) { /* ignorieren */ }
}

/* Zeigt die Erfolgsmeldung. opts: { icon, big, sound } */
function celebrate(title, subtitle = '', opts = {}) {
  const el = document.getElementById('successBanner');
  if (el) {
    el.querySelector('.md-success-icon').textContent = opts.icon || 'emoji_events';
    el.querySelector('.md-success-title').textContent = title;
    const sub = el.querySelector('.md-success-sub');
    sub.textContent = subtitle;
    sub.hidden = !subtitle;
    el.classList.toggle('big', !!opts.big);
    el.classList.remove('show');
    void el.offsetWidth; // Animation neu starten
    el.classList.add('show');
    clearTimeout(celebrateTimer);
    celebrateTimer = setTimeout(hideCelebration, opts.big ? 4800 : 3400);
  }
  if (opts.sound !== false) {
    playSuccessSound(!!opts.big);
    if (celebrateSoundOn) { try { if (navigator.vibrate) navigator.vibrate(opts.big ? [80, 60, 80, 60, 200] : [60, 50, 120]); } catch (e) { /* ignorieren */ } }
  }
}

function hideCelebration() {
  clearTimeout(celebrateTimer);
  document.getElementById('successBanner')?.classList.remove('show');
}

function toggleSuccessSound() {
  celebrateSoundOn = !celebrateSoundOn;
  try { localStorage.setItem('gpt-success-sound', celebrateSoundOn ? 'on' : 'off'); } catch (e) { /* ignorieren */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
  updateSuccessSoundMenu();
  if (celebrateSoundOn) playSuccessSound();
}

function updateSuccessSoundMenu() {
  const icon = document.getElementById('successSoundIcon');
  const badge = document.getElementById('successSoundBadge');
  if (icon) icon.textContent = celebrateSoundOn ? 'volume_up' : 'volume_off';
  if (badge) badge.textContent = celebrateSoundOn ? 'An' : 'Aus';
}
