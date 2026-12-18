/* Eingebautes Metronom für Rhythmus-Drills (v4.227.0) und den Rhythmus-Test der Challenge (v4.228.0, festes Tempo).
   Ein Drill mit `metronome: { pattern, bpm }` bekommt in der Übung einen Start-Knopf.
   Muster:
   - swing31: 3:1-Schwung – Klick 1 (Rückschwung startet), 2, 3 (Top), hoher Ton auf 4 (Treffmoment),
     danach 4 stille Schläge, um das Finish zu halten.
   - putt: Klick 1 (Rückschwung), hoher Ton auf 2 (Treffmoment), fortlaufend.
   Der Ton wird mit Web Audio vorausgeplant, damit er auch bei kurzer Last im Takt bleibt.
   Das Metronom stoppt von selbst, wenn seine Anzeige nicht mehr sichtbar ist. */

const METRONOME_PATTERNS = {
  swing31: { beats: ['start', 'tick', 'top', 'hit', 'rest', 'rest', 'rest', 'rest'], labels: ['1', '2', '3', 'Treffen'] },
  putt: { beats: ['start', 'hit'], labels: ['Zurück', 'Treffen'] }
};
const METRONOME_MIN_BPM = 40;
const METRONOME_MAX_BPM = 160;
const METRONOME_KEY = 'gpg_metronome_bpm';

// Ton je Schlagart (Hz und Lautstärke); 'rest' ist still
function metronomeTone(kind) {
  if (kind === 'start') return { freq: 1000, gain: 0.5 };
  if (kind === 'hit') return { freq: 1500, gain: 0.6 };
  if (kind === 'tick' || kind === 'top') return { freq: 800, gain: 0.3 };
  return null;
}

function clampMetronomeBpm(bpm) {
  const n = Math.round(Number(bpm));
  if (!Number.isFinite(n)) return null;
  return Math.max(METRONOME_MIN_BPM, Math.min(METRONOME_MAX_BPM, n));
}

// Gemerktes Tempo je Drill, sonst das Tempo aus dem Drill
function readMetronomeBpm(drillId, fallback) {
  try {
    const map = JSON.parse(localStorage.getItem(METRONOME_KEY) || '{}');
    const v = map && typeof map === 'object' ? clampMetronomeBpm(map[drillId]) : null;
    if (v) return v;
  } catch (e) { /* ignorieren */ }
  return clampMetronomeBpm(fallback) || 76;
}

function writeMetronomeBpm(drillId, bpm) {
  try {
    const map = JSON.parse(localStorage.getItem(METRONOME_KEY) || '{}');
    const out = map && typeof map === 'object' && !Array.isArray(map) ? map : {};
    out[drillId] = bpm;
    localStorage.setItem(METRONOME_KEY, JSON.stringify(out));
  } catch (e) { /* nur Komfort */ }
}

// Metronom-Quellen außer Drills (z. B. Challenge-Tests), gemerkt beim Zeichnen der Anzeige
const metronomeSources = {};

const metronomeState = { drillId: '', bpm: 0, pattern: '', step: 0, nextTime: 0, timer: null, ctx: null };

function isMetronomeRunning(drillId) {
  return !!metronomeState.timer && (!drillId || metronomeState.drillId === drillId);
}

function drillMetronomeOf(drillId) {
  const own = metronomeSources[drillId];
  if (own && METRONOME_PATTERNS[own.pattern]) return own;
  const d = typeof TRAINING_DRILLS !== 'undefined' ? TRAINING_DRILLS.find(x => x.id === drillId) : null;
  return d && d.metronome && METRONOME_PATTERNS[d.metronome.pattern] ? d.metronome : null;
}

// Tempo: fest (Tests, damit Eingangs- und Abschlusstest vergleichbar sind) oder je Drill gemerkt
function metronomeBpmFor(drillId, m) {
  return m.fixed ? clampMetronomeBpm(m.bpm) || 76 : readMetronomeBpm(drillId, m.bpm);
}

// Anzeige mit Start/Stopp und Tempo; '' ohne Metronom. d: Drill oder { id, metronome }
function drillMetronomeHtml(d) {
  if (!d || !d.metronome || !METRONOME_PATTERNS[d.metronome.pattern]) return '';
  if (typeof TRAINING_DRILLS === 'undefined' || !TRAINING_DRILLS.some(x => x.id === d.id)) metronomeSources[d.id] = d.metronome;
  const fixed = !!d.metronome.fixed;
  const p = METRONOME_PATTERNS[d.metronome.pattern];
  const running = isMetronomeRunning(d.id);
  const bpm = running ? metronomeState.bpm : metronomeBpmFor(d.id, d.metronome);
  return `<div class="metro" data-metro="${d.id}" onclick="event.stopPropagation()">
    <div class="metro-head">
      <span class="material-symbols-rounded" aria-hidden="true">music_note</span>
      <strong>Metronom</strong>
      <span class="metro-dots" aria-hidden="true">${p.labels.map((l, i) => `<span class="metro-dot" data-metro-dot="${i}">${l}</span>`).join('')}</span>
    </div>
    <div class="metro-row">
      ${fixed ? '' : `<button type="button" class="metro-step" onclick="changeMetronomeBpm('${d.id}', -2)" aria-label="Langsamer">−</button>`}
      <span class="metro-bpm ${fixed ? 'fixed' : ''}"><span class="font-mono" data-metro-bpm>${bpm}</span><small>${fixed ? 'Schläge/Min. · fest' : 'Schläge/Min.'}</small></span>
      ${fixed ? '' : `<button type="button" class="metro-step" onclick="changeMetronomeBpm('${d.id}', 2)" aria-label="Schneller">+</button>`}
      <button type="button" class="md-filled-btn metro-toggle ${running ? 'on' : ''}" onclick="toggleMetronome('${d.id}')" aria-pressed="${running}">
        <span class="material-symbols-rounded filled" aria-hidden="true">${running ? 'stop' : 'play_arrow'}</span><span>${running ? 'Stopp' : 'Start'}</span>
      </button>
    </div>
  </div>`;
}

function toggleMetronome(drillId) {
  if (isMetronomeRunning(drillId)) stopMetronome();
  else startMetronome(drillId);
}

function startMetronome(drillId) {
  const m = drillMetronomeOf(drillId);
  if (!m) return;
  stopMetronome();
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { if (typeof showToast === 'function') showToast('Dein Browser kann hier keinen Ton abspielen.'); return; }
    if (!metronomeState.ctx) metronomeState.ctx = new Ctx();
    if (metronomeState.ctx.state === 'suspended') metronomeState.ctx.resume();
  } catch (e) { return; }
  metronomeState.drillId = drillId;
  metronomeState.pattern = m.pattern;
  metronomeState.bpm = metronomeBpmFor(drillId, m);
  metronomeState.step = 0;
  metronomeState.nextTime = metronomeState.ctx.currentTime + 0.1;
  metronomeState.timer = setInterval(metronomeSchedule, 25);
  metronomeSchedule();
  refreshMetronomeWidgets();
}

function stopMetronome() {
  if (metronomeState.timer) clearInterval(metronomeState.timer);
  metronomeState.timer = null;
  const id = metronomeState.drillId;
  metronomeState.drillId = '';
  document.querySelectorAll('[data-metro-dot].on').forEach(x => x.classList.remove('on'));
  if (id) refreshMetronomeWidgets();
}

function changeMetronomeBpm(drillId, delta) {
  const m = drillMetronomeOf(drillId);
  if (!m || m.fixed) return;
  const cur = isMetronomeRunning(drillId) ? metronomeState.bpm : readMetronomeBpm(drillId, m.bpm);
  const bpm = clampMetronomeBpm(cur + delta);
  writeMetronomeBpm(drillId, bpm);
  if (isMetronomeRunning(drillId)) metronomeState.bpm = bpm;
  document.querySelectorAll(`[data-metro="${drillId}"] [data-metro-bpm]`).forEach(x => { x.textContent = bpm; });
}

// Knopf und Tempo in allen sichtbaren Anzeigen auf den Stand bringen (ohne die Seite neu zu zeichnen)
function refreshMetronomeWidgets() {
  document.querySelectorAll('[data-metro]').forEach(el => {
    const id = el.dataset.metro;
    const m = drillMetronomeOf(id);
    if (!m) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = drillMetronomeHtml({ id, metronome: m });
    if (tmp.firstElementChild) el.replaceWith(tmp.firstElementChild);
  });
}

function metronomeSchedule() {
  const s = metronomeState;
  if (!s.timer || !s.ctx) return;
  // Steht die Anzeige nicht mehr auf der Seite (Übung erledigt, Fenster zu), hört das Metronom auf
  const shown = [...document.querySelectorAll(`[data-metro="${s.drillId}"]`)].some(el => el.getClientRects().length > 0);
  if (!shown) { stopMetronome(); return; }
  const beats = METRONOME_PATTERNS[s.pattern].beats;
  const spb = 60 / s.bpm;
  while (s.nextTime < s.ctx.currentTime + 0.12) {
    const idx = s.step % beats.length;
    playMetronomeClick(beats[idx], s.nextTime);
    flashMetronomeDot(beats[idx] === 'rest' ? -1 : idx, s.nextTime);
    s.nextTime += spb;
    s.step++;
  }
}

function playMetronomeClick(kind, when) {
  const tone = metronomeTone(kind);
  if (!tone) return;
  const ctx = metronomeState.ctx;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = tone.freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(tone.gain, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.08);
  } catch (e) { /* ignorieren */ }
}

function flashMetronomeDot(idx, when) {
  const delay = Math.max(0, (when - metronomeState.ctx.currentTime) * 1000);
  setTimeout(() => {
    if (!metronomeState.timer) return;
    document.querySelectorAll('[data-metro-dot]').forEach(x => x.classList.toggle('on', Number(x.dataset.metroDot) === idx));
  }, delay);
}

if (typeof module !== 'undefined') module.exports = { METRONOME_PATTERNS, metronomeTone, clampMetronomeBpm, readMetronomeBpm, metronomeBpmFor };
