/* ========================================================================
   GPS-ENTFERNUNG ZUM GRÜN (v4.67.0)
   Während der Loch-Eingabe zeigt die App die Entfernung vom aktuellen Standort zur Grünmitte.
   Die Grün-Positionen merkst du dir selbst: einmal auf dem Grün „Grün hier merken“ tippen –
   ab dann kennt die App das Loch auf diesem Platz. Der Standort verlässt das Gerät nie.
   ======================================================================== */
let courseGreens = {};   // { [Platz-Schlüssel]: { [Loch-Index]: { lat, lon, acc } } } – gespeichert, im Backup
const gpsUi = { watchId: null, pos: null, error: null, lastPaint: 0, paintTimer: null };
const GPS_COURSES_MAX = 60;
const GPS_GOOD_ACC = 15;     // ab hier gilt das Signal als gut (Meter)
const GPS_SAVE_MAX_ACC = 30; // ungenauer wird kein Grün gespeichert
const GPS_FAR = 700;         // weiter weg: vermutlich falsches Loch oder falscher Platz

/* --- Reine Rechenfunktionen (getestet) --- */

// Entfernung zweier Punkte auf der Erde in Metern (Haversine)
function gpsDistance(a, b) {
  const R = 6371008.8;
  const rad = d => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function isValidGeoPoint(p) {
  return p !== null && typeof p === 'object'
    && typeof p.lat === 'number' && isFinite(p.lat) && Math.abs(p.lat) <= 90
    && typeof p.lon === 'number' && isFinite(p.lon) && Math.abs(p.lon) <= 180;
}

// Schlüssel eines Platzes: hinterlegte Plätze über ihre ID, eigene über den Namen
function gpsCourseKey(presetId, courseName) {
  if (presetId) return `p:${presetId}`;
  const n = String(courseName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return n ? `own:${n}` : null;
}

// Welches echte Loch gespielt wird: Bei 9-Loch-Plätzen, die für 18 Loch zweimal gespielt werden, ist Loch 10 wieder Loch 1.
function gpsHoleIndex(cur, loop9) {
  return loop9 ? cur % 9 : cur;
}

function sanitizeCourseGreens(raw) {
  const out = {};
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.keys(raw).slice(0, GPS_COURSES_MAX).forEach(key => {
    if (typeof key !== 'string' || !/^(p|own):./.test(key) || key.length > 120) return;
    const holes = raw[key];
    if (holes === null || typeof holes !== 'object' || Array.isArray(holes)) return;
    const clean = {};
    Object.keys(holes).forEach(i => {
      const idx = Number(i);
      const g = holes[i];
      if (!Number.isInteger(idx) || idx < 0 || idx > 17 || !isValidGeoPoint(g)) return;
      clean[idx] = {
        lat: Math.round(g.lat * 1e6) / 1e6,
        lon: Math.round(g.lon * 1e6) / 1e6,
        acc: typeof g.acc === 'number' && isFinite(g.acc) && g.acc >= 0 ? Math.round(g.acc) : null
      };
    });
    if (Object.keys(clean).length) out[key] = clean;
  });
  return out;
}

// Entfernung für die Anzeige: auf ganze Meter, ab 1 km in km
function formatGpsDistance(m) {
  if (m >= 1000) return `${(m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`;
  return `${Math.round(m)} m`;
}

/* --- App-Teil (Browser) --- */

function gpsSupported() {
  return typeof navigator !== 'undefined' && !!navigator.geolocation;
}

function gpsWanted() {
  try { return localStorage.getItem('gpg_gps_on') === '1'; } catch (e) { return false; }
}

function setGpsWanted(on) {
  try { localStorage.setItem('gpg_gps_on', on ? '1' : '0'); } catch (e) {}
}

function gpsRoundTarget(r) {
  const preset = presetFor(r.course);
  return {
    key: gpsCourseKey(preset ? preset.id : null, cleanCourseName(r.course)),
    idx: gpsHoleIndex(r.cur, !!(preset && preset.loop9))
  };
}

function gpsGreenFor(r) {
  const t = gpsRoundTarget(r);
  return t.key && courseGreens[t.key] ? courseGreens[t.key][t.idx] || null : null;
}

function startGpsWatch() {
  if (!gpsSupported() || gpsUi.watchId !== null) return;
  gpsUi.error = null;
  gpsUi.watchId = navigator.geolocation.watchPosition(
    p => {
      gpsUi.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
      gpsUi.error = null;
      scheduleGpsPaint();
    },
    err => {
      gpsUi.error = err && err.code === 1 ? 'denied' : err && err.code === 3 ? 'timeout' : 'unavailable';
      if (gpsUi.error === 'denied') { stopGpsWatch(); setGpsWanted(false); }
      paintGpsBox();
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
  );
}

// Höchstens einmal pro Sekunde neu zeichnen – nur den GPS-Kasten, nicht die ganze Loch-Eingabe.
// Ein zu frühes Update wird nicht verworfen, sondern kurz danach nachgeholt.
function scheduleGpsPaint() {
  if (gpsUi.paintTimer) return;
  const wait = Math.max(0, 1000 - (Date.now() - gpsUi.lastPaint));
  gpsUi.paintTimer = setTimeout(() => { gpsUi.paintTimer = null; paintGpsBox(); }, wait);
}

function stopGpsWatch() {
  if (gpsUi.watchId !== null && gpsSupported()) navigator.geolocation.clearWatch(gpsUi.watchId);
  gpsUi.watchId = null;
}

function toggleGps(on) {
  setGpsWanted(on);
  if (on) startGpsWatch();
  else { stopGpsWatch(); gpsUi.pos = null; gpsUi.error = null; }
  paintGpsBox();
}

// Wird nach jedem Zeichnen der Rundenseite aufgerufen: GPS läuft nur, solange die Loch-Eingabe zu sehen ist.
function syncGpsWatch() {
  const visible = !!document.getElementById('gpsBox') && document.visibilityState !== 'hidden';
  if (visible && gpsWanted()) startGpsWatch();
  else stopGpsWatch();
}

function saveGreenHere() {
  const r = activeScoredRound();
  const pos = gpsUi.pos;
  if (!r || !pos) return;
  if (pos.acc > GPS_SAVE_MAX_ACC) {
    showToast(`GPS noch zu ungenau (±${Math.round(pos.acc)} m). Warte kurz, bis es unter ${GPS_SAVE_MAX_ACC} m liegt.`, 4000);
    return;
  }
  const t = gpsRoundTarget(r);
  if (!t.key) { showToast('Gib der Runde einen Platznamen, damit sich die App das Grün merken kann.', 4000); return; }
  const old = courseGreens[t.key] && courseGreens[t.key][t.idx];
  if (old && !window.confirm(`Für Loch ${t.idx + 1} ist schon ein Grün gespeichert (${formatGpsDistance(gpsDistance(pos, old))} von hier).\n\nDurch deinen jetzigen Standort ersetzen?`)) return;
  if (!courseGreens[t.key]) {
    if (Object.keys(courseGreens).length >= GPS_COURSES_MAX) { showToast('Zu viele Plätze mit Grüns gespeichert.', 3500); return; }
    courseGreens[t.key] = {};
  }
  courseGreens[t.key][t.idx] = { lat: Math.round(pos.lat * 1e6) / 1e6, lon: Math.round(pos.lon * 1e6) / 1e6, acc: Math.round(pos.acc) };
  savePersistedState();
  showToast(`Grün von Loch ${t.idx + 1} gespeichert – ab jetzt siehst du hier die Entfernung.`, 3500);
  paintGpsBox();
}

function forgetGreen() {
  const r = activeScoredRound();
  if (!r) return;
  const t = gpsRoundTarget(r);
  if (!t.key || !courseGreens[t.key] || !courseGreens[t.key][t.idx]) return;
  if (!window.confirm(`Gespeichertes Grün von Loch ${t.idx + 1} löschen?`)) return;
  delete courseGreens[t.key][t.idx];
  if (!Object.keys(courseGreens[t.key]).length) delete courseGreens[t.key];
  savePersistedState();
  paintGpsBox();
}

// Für die Platz-Karten: wie viele Grüns gespeichert sind, und alle wieder löschen
function gpsGreensCount(presetId, courseName) {
  const key = gpsCourseKey(presetId, courseName);
  return key && courseGreens[key] ? Object.keys(courseGreens[key]).length : 0;
}

function forgetCourseGreens(presetId, courseName) {
  const key = gpsCourseKey(presetId, courseName);
  if (!key || !courseGreens[key]) return;
  if (!window.confirm(`Alle gespeicherten Grün-Positionen von „${courseName}“ löschen?`)) return;
  delete courseGreens[key];
  savePersistedState();
  renderCoursesView();
}

function gpsCourseLineHtml(presetId, courseName, holes) {
  const n = gpsGreensCount(presetId, courseName);
  if (!n) return '';
  return `<div class="gps-course-line"><span class="material-symbols-rounded" aria-hidden="true">my_location</span><span>GPS: ${n} von ${holes} Grüns gespeichert</span>
    <button type="button" class="md-text-btn" onclick="forgetCourseGreens(${escRound(JSON.stringify(presetId))}, ${escRound(JSON.stringify(courseName))})">Löschen</button></div>`;
}

function gpsBoxInnerHtml(r) {
  const btn = (fn, icon, label, cls = 'md-tonal-btn') => `<button type="button" class="${cls}" onclick="${fn}"><span class="material-symbols-rounded" style="font-size: 18px;">${icon}</span><span>${label}</span></button>`;
  if (!gpsSupported()) return '<p class="sc-hint" style="margin: 0;">Dieses Gerät oder dieser Browser liefert keinen Standort.</p>';
  if (!gpsWanted()) {
    return `<div class="gps-row">
      <span class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">my_location</span>Entfernung zum Grün</span>
      ${btn('toggleGps(true)', 'location_on', 'GPS an')}
    </div>
    ${gpsUi.error === 'denied' ? '<p class="sc-hint" style="margin: 0;">Standort-Zugriff ist blockiert. Erlaube ihn in den Einstellungen deines Handys bzw. Browsers für diese App und tippe dann erneut auf „GPS an“.</p>' : ''}`;
  }
  const t = gpsRoundTarget(r);
  const green = gpsGreenFor(r);
  const pos = gpsUi.pos;
  const off = btn('toggleGps(false)', 'location_off', 'Aus', 'md-text-btn');
  if (!pos) {
    const msg = gpsUi.error === 'timeout' || gpsUi.error === 'unavailable'
      ? 'Noch kein GPS-Signal. Unter freiem Himmel klappt es meist nach ein paar Sekunden.'
      : 'Suche GPS-Signal …';
    return `<div class="gps-row"><span class="gps-label"><span class="material-symbols-rounded gps-pulse" aria-hidden="true">my_location</span>${msg}</span>${off}</div>`;
  }
  const acc = Math.round(pos.acc);
  const accCls = acc <= GPS_GOOD_ACC ? 'ok' : acc <= GPS_SAVE_MAX_ACC ? '' : 'bad';
  const accHtml = `<span class="gps-acc ${accCls}">GPS ±${acc} m</span>`;
  if (!green) {
    return `<div class="gps-row">
      <span class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">my_location</span>Loch ${t.idx + 1}: noch kein Grün gespeichert</span>
      ${accHtml}
    </div>
    <p class="sc-hint" style="margin: 0;">Stell dich beim Putten in die Mitte des Grüns und tippe auf „Grün hier merken“. Beim nächsten Mal siehst du hier die Entfernung.</p>
    <div class="gps-row">${btn('saveGreenHere()', 'flag', 'Grün hier merken')}${off}</div>`;
  }
  const d = gpsDistance(pos, green);
  return `<div class="gps-row">
      <div>
        <div class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">flag</span>Grünmitte</div>
        <div class="gps-dist" aria-live="off">${formatGpsDistance(d)}</div>
      </div>
      <div class="gps-side">${accHtml}${acc > GPS_SAVE_MAX_ACC ? '<span class="sc-hint">Signal ungenau</span>' : ''}</div>
    </div>
    ${d > GPS_FAR ? `<p class="sc-hint" style="margin: 0;">Ziemlich weit weg – bist du auf Loch ${r.cur + 1}?</p>` : ''}
    <div class="gps-row">
      ${d <= 40 ? btn('saveGreenHere()', 'edit_location_alt', 'Grün neu setzen', 'md-text-btn') : btn('forgetGreen()', 'delete', 'Grün löschen', 'md-text-btn')}
      ${off}
    </div>`;
}

function gpsBoxHtml(r) {
  return `<div id="gpsBox" class="gps-box">${gpsBoxInnerHtml(r)}</div>`;
}

function paintGpsBox() {
  const el = document.getElementById('gpsBox');
  const r = activeScoredRound();
  if (!el || !r) { syncGpsWatch(); return; }
  gpsUi.lastPaint = Date.now();
  el.innerHTML = gpsBoxInnerHtml(r);
}

if (typeof document !== 'undefined') {
  // Bildschirm aus oder App im Hintergrund: GPS pausieren (Akku), beim Zurückkommen wieder starten
  document.addEventListener('visibilitychange', () => { if (typeof activeScoredRound === 'function') syncGpsWatch(); });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { gpsDistance, isValidGeoPoint, gpsCourseKey, gpsHoleIndex, sanitizeCourseGreens, formatGpsDistance };
}
