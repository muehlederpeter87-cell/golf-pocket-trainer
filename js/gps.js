/* ========================================================================
   GPS-ENTFERNUNG ZUM GRÜN (v4.67.0)
   Während der Loch-Eingabe zeigt die App die Entfernung vom aktuellen Standort zur Grünmitte.
   Die Grün-Positionen merkst du dir selbst: einmal auf dem Grün „Grün hier merken“ tippen –
   ab dann kennt die App das Loch auf diesem Platz. Der laufende Standort verlässt das Gerät nie; eingemessene Punkte und Schläge gehören zu deinen Daten (Backup, mit Konto auch abgeglichen).
   v4.68.0: Schlägervorschlag aus „Mein Bag“ und „Schlag messen“ (Weite per GPS, landet in „Mein Bag“).
   v4.74.0: Grünanfang/-ende und Hindernisse (Bunker, Wasser, Vorlage) selbst einmessen;
   automatischer Lochwechsel, sobald du nach dem Eintragen des Scores weitergehst.
   v4.75.0: Schläge tracken (Startpunkt, Lage, Schläger) → Strokes Gained und Streuung je Schläger.
   ======================================================================== */
let courseGreens = {};   // { [Platz-Schlüssel]: { [Loch-Index]: { lat, lon, acc } } } – gespeichert, im Backup
// v4.74.0: weitere Punkte je Loch { [Platz-Schlüssel]: { [Loch-Index]: { f?, b?, hz: [{ t, lat, lon, acc }] } } } – gespeichert, im Backup
let courseMarks = {};
let shotLog = [];        // gemessene Schläge { d: 'YYYY-MM-DD', c: Schlägername, m: Meter } – gespeichert, im Backup
const gpsUi = { watchId: null, pos: null, error: null, lastPaint: 0, paintTimer: null, shot: null, markOpen: false, markType: 'center', scored: null, trackLie: null, trackClub: null };
const LIE_LABELS = { tee: 'Abschlag', fw: 'Fairway', rough: 'Rough', sand: 'Bunker', rec: 'Problem' };
const SHOTS_MAX = 500;
const SHOT_MIN_M = 5;
const SHOT_MAX_M = 400;
const SHOT_MIN_FOR_BAG = 3;  // so viele Messungen braucht ein Schläger, bevor die App eine Weite vorschlägt
const GPS_COURSES_MAX = 60;
const GPS_GOOD_ACC = 15;     // ab hier gilt das Signal als gut (Meter)
const GPS_SAVE_MAX_ACC = 30; // ungenauer wird kein Grün gespeichert
const GPS_FAR = 700;         // weiter weg: vermutlich falsches Loch oder falscher Platz
// Punkte, die du je Loch einmessen kannst (Grünmitte steht weiter in courseGreens)
const MARK_TYPES = {
  center: { label: 'Grünmitte', short: 'Mitte', icon: 'flag' },
  front: { label: 'Grünanfang', short: 'Anfang', icon: 'vertical_align_bottom' },
  back: { label: 'Grünende', short: 'Ende', icon: 'vertical_align_top' },
  bunker: { label: 'Bunker', short: 'Bunker', icon: 'beach_access' },
  water: { label: 'Wasser', short: 'Wasser', icon: 'water' },
  layup: { label: 'Vorlage', short: 'Vorlage', icon: 'adjust' },
  other: { label: 'Hindernis', short: 'Hindernis', icon: 'warning' }
};
const HAZARD_TYPES = ['bunker', 'water', 'layup', 'other'];
const HAZARDS_PER_HOLE = 8;
const HAZARD_BEHIND_GREEN_M = 15; // Hindernisse, die so viel weiter als die Grünmitte liegen, sind hinter dem Grün
const AUTO_HOLE_LEAVE_M = 60;     // so weit weg vom Ort, an dem du den Score eingetragen hast → nächstes Loch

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

function cleanGeoPoint(g) {
  return {
    lat: Math.round(g.lat * 1e6) / 1e6,
    lon: Math.round(g.lon * 1e6) / 1e6,
    acc: typeof g.acc === 'number' && isFinite(g.acc) && g.acc >= 0 ? Math.round(g.acc) : null
  };
}

// v4.74.0: Grünanfang (f), Grünende (b) und Hindernisse (hz) je Loch
function sanitizeCourseMarks(raw) {
  const out = {};
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.keys(raw).slice(0, GPS_COURSES_MAX).forEach(key => {
    if (typeof key !== 'string' || !/^(p|own):./.test(key) || key.length > 120) return;
    const holes = raw[key];
    if (holes === null || typeof holes !== 'object' || Array.isArray(holes)) return;
    const clean = {};
    Object.keys(holes).forEach(i => {
      const idx = Number(i);
      const m = holes[i];
      if (!Number.isInteger(idx) || idx < 0 || idx > 17 || m === null || typeof m !== 'object' || Array.isArray(m)) return;
      const hole = { hz: [] };
      if (isValidGeoPoint(m.f)) hole.f = cleanGeoPoint(m.f);
      if (isValidGeoPoint(m.b)) hole.b = cleanGeoPoint(m.b);
      if (Array.isArray(m.hz)) {
        hole.hz = m.hz.filter(h => isValidGeoPoint(h) && HAZARD_TYPES.includes(h.t))
          .slice(0, HAZARDS_PER_HOLE)
          .map(h => ({ t: h.t, ...cleanGeoPoint(h) }));
      }
      if (hole.f || hole.b || hole.hz.length) clean[idx] = hole;
    });
    if (Object.keys(clean).length) out[key] = clean;
  });
  return out;
}

// Entfernungen eines Lochs vom Standort: Grünanfang/-mitte/-ende und Hindernisse (nächste zuerst).
// Mit Grünmitte werden Hindernisse weggelassen, die hinter dem Grün liegen oder an denen du schon vorbei bist
// (weiter vom Grün entfernt als du selbst). i = Index in marks.hz (zum Löschen).
function holeDistances(pos, center, marks) {
  const d = p => (p ? gpsDistance(pos, p) : null);
  const out = { center: d(center), front: d(marks && marks.f), back: d(marks && marks.b), hazards: [] };
  const hz = (marks && marks.hz) || [];
  out.hazards = hz.map((h, i) => ({ t: h.t, i, d: gpsDistance(pos, h) }))
    .filter(h => out.center === null || (h.d <= out.center + HAZARD_BEHIND_GREEN_M
      && gpsDistance(hz[h.i], center) <= out.center + HAZARD_BEHIND_GREEN_M))
    .sort((a, b) => a.d - b.d);
  return out;
}

// Automatischer Lochwechsel: Score ist eingetragen (anchor = Standort dabei) und du bist seither weit genug gegangen
function shouldAutoAdvance(anchor, pos, maxAcc = GPS_SAVE_MAX_ACC) {
  if (!anchor || !pos || !isValidGeoPoint(anchor) || !isValidGeoPoint(pos)) return false;
  if (!(pos.acc <= maxAcc) || !(anchor.acc <= maxAcc)) return false;
  return gpsDistance(anchor, pos) > AUTO_HOLE_LEAVE_M;
}

function sanitizeShotLog(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(x => x !== null && typeof x === 'object'
      && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d)
      && typeof x.c === 'string' && x.c.trim() && x.c.length <= 30
      && typeof x.m === 'number' && isFinite(x.m) && x.m >= SHOT_MIN_M && x.m <= SHOT_MAX_M)
    .map(x => ({ d: x.d, c: x.c.trim(), m: Math.round(x.m) }))
    .slice(0, SHOTS_MAX);
}

// Schläger für eine Entfernung. list: Schläger mit min/max (Carry), lang → kurz oder beliebig sortiert.
// type: 'fit' (passt genau), 'near' (keiner passt genau, nächster), 'far' (weiter als der längste), 'short' (kürzer als der kürzeste), 'none'
function clubForDistance(list, d) {
  const clubs = (list || []).filter(c => typeof c.min === 'number' && typeof c.max === 'number' && c.max > 0);
  if (!clubs.length || !(d > 0)) return { type: 'none', clubs: [] };
  const fits = clubs.filter(c => d >= c.min && d <= c.max).sort((a, b) => a.max - b.max);
  if (fits.length) return { type: 'fit', clubs: fits.slice(0, 2) };
  const longest = clubs.reduce((a, b) => (b.max > a.max ? b : a));
  if (d > longest.max) return { type: 'far', clubs: [longest] };
  const shortest = clubs.reduce((a, b) => (b.min < a.min ? b : a));
  if (d < shortest.min) return { type: 'short', clubs: [shortest] };
  const gapTo = c => Math.min(Math.abs(d - c.min), Math.abs(d - c.max));
  return { type: 'near', clubs: [[...clubs].sort((a, b) => gapTo(a) - gapTo(b))[0]] };
}

// Auswertung der gemessenen Schläge eines Schlägers: Anzahl, Schnitt und typischer Bereich (mittlere Hälfte, mindestens ±5 m)
function shotStatsFor(shots, club) {
  const m = shots.filter(x => x.c === club).map(x => x.m).sort((a, b) => a - b);
  if (!m.length) return null;
  const q = f => {
    const pos = (m.length - 1) * f;
    const lo = Math.floor(pos);
    return m[lo] + (m[Math.min(m.length - 1, lo + 1)] - m[lo]) * (pos - lo);
  };
  const avg = Math.round(m.reduce((a, b) => a + b, 0) / m.length);
  // Nie enger als ±5 m um den Schnitt – so genau misst GPS nicht
  return { n: m.length, avg, lo: Math.min(Math.round(q(0.25)), avg - 5), hi: Math.max(Math.round(q(0.75)), avg + 5), best: m[m.length - 1] };
}

/* Schlägerwahl (v4.78.0): eigene gemessene Weiten haben Vorrang vor den Weiten aus „Mein Bag“ */
const HAZARD_SAFETY_M = 10;   // Sicherheitsabstand beim Überspielen bzw. Davorbleiben

// Schläger mit der Weite, mit der die App rechnet: ab minN Messungen der gemessene Bereich, sonst der aus dem Bag
function effectiveClubs(bag, shots, minN = SHOT_MIN_FOR_BAG) {
  const out = [];
  (bag || []).forEach(c => {
    if (!c || c.key === 'putter') return;
    const st = shotStatsFor(shots || [], c.name);
    if (st && st.n >= minN) { out.push({ name: c.name, min: st.lo, max: st.hi, avg: st.avg, n: st.n, src: 'measured' }); return; }
    if (typeof c.min === 'number' && typeof c.max === 'number' && c.max > 0) {
      out.push({ name: c.name, min: c.min, max: c.max, avg: Math.round((c.min + c.max) / 2), n: st ? st.n : 0, src: 'bag' });
    }
  });
  return out;
}

// Hindernisse vor dir: welcher Schläger trägt sicher drüber (auch der kürzeste typische Schlag),
// welcher bleibt sicher davor (auch der längste typische Schlag). Vorlage-Punkte: Schläger für genau diese Weite.
function hazardAdvice(clubs, hazards, center) {
  const list = (clubs || []).filter(c => typeof c.min === 'number' && typeof c.max === 'number');
  if (!list.length) return [];
  const reach = Math.max(...list.map(c => c.max));
  return (hazards || [])
    // nur Hindernisse vor dem Grün, die du von hier überhaupt erreichen kannst
    .filter(h => h.d >= 30 && h.d - HAZARD_SAFETY_M <= reach && (center === null || center === undefined || h.d < center - HAZARD_SAFETY_M))
    .slice(0, 3)
    .map(h => {
      if (h.t === 'layup') {
        const s = clubForDistance(list, h.d);
        return { t: h.t, d: h.d, fit: s.type === 'fit' || s.type === 'near' ? s.clubs[0] : null };
      }
      const carryNeed = h.d + HAZARD_SAFETY_M;
      const layMax = h.d - HAZARD_SAFETY_M;
      const carry = list.filter(c => c.min >= carryNeed).sort((a, b) => a.min - b.min)[0] || null;
      const lay = list.filter(c => c.max <= layMax).sort((a, b) => b.max - a.max)[0] || null;
      return { t: h.t, d: h.d, carry, lay };
    });
}

// Entfernung für die Anzeige: auf ganze Meter, ab 1 km in km
function formatGpsDistance(m) {
  if (m >= 1000) return `${(m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`;
  return `${Math.round(m)} m`;
}

/* --- App-Teil (Browser) --- */

function gpsBagClubs() {
  return typeof sortedBag === 'function' ? sortedBag().filter(c => c.key !== 'putter') : [];
}

// Schläger mit den Weiten, mit denen die App rechnet (gemessen vor Bag)
function playClubs() {
  return effectiveClubs(gpsBagClubs(), typeof allMeasuredShots === 'function' ? allMeasuredShots() : shotLog);
}

function clubWidthLabel(c) {
  return c.src === 'measured' ? `Ø ${c.avg} m, ${c.n}× gemessen` : `${c.min}–${c.max} m laut Bag`;
}

function clubSuggestionHtml(d, hd) {
  const clubs = playClubs();
  const s = clubForDistance(clubs, d);
  const name = c => `<strong>${escRound(c.name)}</strong>`;
  let text = '';
  if (s.type === 'fit') {
    const c = s.clubs[0];
    text = `${name(c)} <span class="gps-club-sub">${clubWidthLabel(c)}${hd && hd.front !== null && hd.back !== null && c.min >= hd.front && c.max <= hd.back ? ', landet zwischen Grünanfang und -ende' : ''}</span>`;
    if (s.clubs[1]) text += ` · oder ${name(s.clubs[1])}`;
  } else if (s.type === 'near') text = `am ehesten ${name(s.clubs[0])} <span class="gps-club-sub">${clubWidthLabel(s.clubs[0])}</span>`;
  else if (s.type === 'far') {
    const c = s.clubs[0];
    text = `${name(c)} <span class="gps-club-sub">${clubWidthLabel(c)}</span> – danach bleiben etwa <strong>${Math.max(0, Math.round(d - c.avg))} m</strong>`;
  } else if (s.type === 'short') text = `kürzer als dein ${escRound(s.clubs[0].name)} – Chip oder Pitch`;
  else return '';
  const advice = hd ? hazardAdvice(clubs, hd.hazards, hd.center) : [];
  const adv = advice.map(a => {
    const label = `${MARK_TYPES[a.t].short} ${formatGpsDistance(a.d)}`;
    let t;
    if (a.t === 'layup') t = a.fit ? `${escRound(a.fit.name)} bringt dich hin` : 'kein passender Schläger';
    else {
      const parts = [];
      if (a.carry) parts.push(`drüber ab <strong>${escRound(a.carry.name)}</strong>`);
      if (a.lay) parts.push(`davor bleiben mit <strong>${escRound(a.lay.name)}</strong>`);
      t = parts.length ? parts.join(' · ') : 'mit deinen Weiten weder sicher drüber noch davor';
    }
    return `<div class="gps-club gps-club-hz"><span class="material-symbols-rounded" aria-hidden="true">${MARK_TYPES[a.t].icon}</span><span>${label}: ${t}</span></div>`;
  }).join('');
  return `<div class="gps-club"><span class="material-symbols-rounded" aria-hidden="true">sports_golf</span><span>${text}</span></div>${adv}`;
}

/* --- Schlag messen: Startpunkt merken, zum Ball gehen, speichern --- */

function readShotStart() {
  try {
    const v = JSON.parse(localStorage.getItem('gpg_shot_start') || 'null');
    return v && isValidGeoPoint(v) ? v : null;
  } catch (e) { return null; }
}

function writeShotStart(v) {
  try {
    if (v) localStorage.setItem('gpg_shot_start', JSON.stringify(v));
    else localStorage.removeItem('gpg_shot_start');
  } catch (e) {}
}

function startShotMeasure() {
  const pos = gpsUi.pos;
  if (!pos) return;
  if (pos.acc > GPS_SAVE_MAX_ACC) { showToast(`GPS noch zu ungenau (±${Math.round(pos.acc)} m) – warte kurz.`, 3500); return; }
  const r = activeScoredRound();
  const green = r ? gpsGreenFor(r) : null;
  // Vorauswahl: der vorgeschlagene Schläger für die Entfernung zum Grün
  const sug = green ? clubForDistance(playClubs(), gpsDistance(pos, green)) : null;
  gpsUi.shot = { lat: pos.lat, lon: pos.lon, acc: Math.round(pos.acc), club: sug && sug.clubs.length && sug.type !== 'short' ? sug.clubs[0].name : null };
  writeShotStart(gpsUi.shot);
  paintGpsBox();
}

function setShotClub(i) {
  const c = gpsBagClubs()[i];
  if (!gpsUi.shot || !c) return;
  gpsUi.shot.club = gpsUi.shot.club === c.name ? null : c.name;
  writeShotStart(gpsUi.shot);
  paintGpsBox();
}

function cancelShotMeasure() {
  gpsUi.shot = null;
  writeShotStart(null);
  paintGpsBox();
}

function saveShotMeasure() {
  const shot = gpsUi.shot;
  const pos = gpsUi.pos;
  if (!shot || !pos) return;
  if (!shot.club) { showToast('Wähle zuerst den Schläger.', 2500); return; }
  if (pos.acc > GPS_SAVE_MAX_ACC) { showToast(`GPS gerade zu ungenau (±${Math.round(pos.acc)} m) – warte kurz.`, 3500); return; }
  const m = Math.round(gpsDistance(shot, pos));
  if (m < SHOT_MIN_M || m > SHOT_MAX_M) { showToast(`${m} m – das sieht nicht nach einem Schlag aus. Nicht gespeichert.`, 3500); return; }
  shotLog.unshift({ d: localDateKey(), c: shot.club, m });
  shotLog = shotLog.slice(0, SHOTS_MAX);
  gpsUi.shot = null;
  writeShotStart(null);
  savePersistedState();
  const st = shotStatsFor(shotLog, shot.club);
  showToast(`${shot.club}: ${m} m gespeichert${st.n > 1 ? ` · Ø ${st.avg} m aus ${st.n} Schlägen` : ''}.`, 3500);
  paintGpsBox();
}

function shotBoxHtml(pos) {
  const shot = gpsUi.shot;
  if (!shot) return '';
  const m = Math.round(gpsDistance(shot, pos));
  const clubs = gpsBagClubs();
  return `<div class="gps-shot">
    <div class="gps-row">
      <div>
        <div class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">straighten</span>Schlag messen – geh zum Ball</div>
        <div class="gps-dist gps-dist-sm">${m} m</div>
      </div>
      <span class="sc-hint" style="text-align: right;">Start ±${shot.acc} m</span>
    </div>
    <div class="md-today-label">Schläger: ${shot.club ? escRound(shot.club) : 'bitte wählen'}</div>
    <div class="sc-club-chips" role="group" aria-label="Schläger für diesen Schlag">${clubs.map((c, i) => `<button type="button" class="sc-chip ${shot.club === c.name ? 'on' : ''}" aria-pressed="${shot.club === c.name}" aria-label="${escRound(c.name)}" title="${escRound(c.name)}" onclick="setShotClub(${i})">${escRound(clubShort(c.name))}</button>`).join('')}</div>
    <div class="gps-row">
      <button type="button" class="md-filled-btn" onclick="saveShotMeasure()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Am Ball – speichern</span></button>
      <button type="button" class="md-text-btn" onclick="cancelShotMeasure()">Abbrechen</button>
    </div>
  </div>`;
}

function gpsSupported() {
  return typeof navigator !== 'undefined' && !!navigator.geolocation;
}

// v4.217.0: GPS auf der Runde ist ein Schalter in den Einstellungen und anfangs aus –
// ohne hinterlegte Platzdaten (Grüns, Hindernisse) bringt er noch wenig. Eingemessene Punkte bleiben erhalten.
function gpsFeatureOn() {
  try { return localStorage.getItem('gpg_gps_feature') === '1'; } catch (e) { return false; }
}

function toggleGpsFeature() {
  const on = !gpsFeatureOn();
  try { localStorage.setItem('gpg_gps_feature', on ? '1' : '0'); } catch (e) {}
  if (!on) { stopGpsWatch(); gpsUi.pos = null; gpsUi.error = null; gpsUi.scored = null; }
  updateGpsFeatureMenu();
}

function updateGpsFeatureMenu() {
  if (typeof document === 'undefined') return;
  const on = gpsFeatureOn();
  const icon = document.getElementById('gpsFeatureIcon');
  const badge = document.getElementById('gpsFeatureBadge');
  if (icon) icon.textContent = on ? 'my_location' : 'location_disabled';
  if (badge) badge.textContent = on ? 'An' : 'Aus';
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
      if (checkAutoHole()) return;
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
  if (!gpsUi.shot) gpsUi.shot = readShotStart();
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
  r.h[r.cur].gp = { lat: courseGreens[t.key][t.idx].lat, lon: courseGreens[t.key][t.idx].lon };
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

/* --- v4.74.0: Grünanfang/-ende und Hindernisse einmessen --- */

function gpsMarksFor(r) {
  const t = gpsRoundTarget(r);
  return t.key && courseMarks[t.key] ? courseMarks[t.key][t.idx] || null : null;
}

function toggleMarkPanel() {
  gpsUi.markOpen = !gpsUi.markOpen;
  paintGpsBox();
}

function setMarkType(type) {
  if (!MARK_TYPES[type]) return;
  gpsUi.markType = type;
  paintGpsBox();
}

function saveMarkHere() {
  const type = gpsUi.markType;
  if (type === 'center') { saveGreenHere(); return; }
  const r = activeScoredRound();
  const pos = gpsUi.pos;
  if (!r || !pos || !MARK_TYPES[type]) return;
  if (pos.acc > GPS_SAVE_MAX_ACC) {
    showToast(`GPS noch zu ungenau (±${Math.round(pos.acc)} m). Warte kurz, bis es unter ${GPS_SAVE_MAX_ACC} m liegt.`, 4000);
    return;
  }
  const t = gpsRoundTarget(r);
  if (!t.key) { showToast('Gib der Runde einen Platznamen, damit sich die App den Punkt merken kann.', 4000); return; }
  if (!courseMarks[t.key]) {
    if (Object.keys(courseMarks).length >= GPS_COURSES_MAX) { showToast('Zu viele Plätze mit Markierungen gespeichert.', 3500); return; }
    courseMarks[t.key] = {};
  }
  const hole = courseMarks[t.key][t.idx] || { hz: [] };
  const pt = { lat: Math.round(pos.lat * 1e6) / 1e6, lon: Math.round(pos.lon * 1e6) / 1e6, acc: Math.round(pos.acc) };
  const label = MARK_TYPES[type].label;
  if (type === 'front' || type === 'back') {
    const k = type === 'front' ? 'f' : 'b';
    if (hole[k] && !window.confirm(`${label} von Loch ${t.idx + 1} ist schon gespeichert (${formatGpsDistance(gpsDistance(pos, hole[k]))} von hier).\n\nDurch deinen jetzigen Standort ersetzen?`)) return;
    hole[k] = pt;
  } else {
    if (hole.hz.length >= HAZARDS_PER_HOLE) { showToast(`Höchstens ${HAZARDS_PER_HOLE} Hindernisse pro Loch – lösch zuerst eines.`, 3500); return; }
    hole.hz.push({ t: type, ...pt });
  }
  courseMarks[t.key][t.idx] = hole;
  savePersistedState();
  showToast(`${label} von Loch ${t.idx + 1} gespeichert.`, 2500);
  paintGpsBox();
}

// kind: 'f' | 'b' | Index eines Hindernisses
function deleteMark(kind) {
  const r = activeScoredRound();
  if (!r) return;
  const t = gpsRoundTarget(r);
  const hole = t.key && courseMarks[t.key] ? courseMarks[t.key][t.idx] : null;
  if (!hole) return;
  const label = kind === 'f' ? MARK_TYPES.front.label : kind === 'b' ? MARK_TYPES.back.label : hole.hz[kind] ? MARK_TYPES[hole.hz[kind].t].label : null;
  if (!label || !window.confirm(`${label} von Loch ${t.idx + 1} löschen?`)) return;
  if (kind === 'f' || kind === 'b') delete hole[kind];
  else hole.hz.splice(kind, 1);
  if (!hole.f && !hole.b && !hole.hz.length) delete courseMarks[t.key][t.idx];
  if (!Object.keys(courseMarks[t.key]).length) delete courseMarks[t.key];
  savePersistedState();
  paintGpsBox();
}

function markPanelHtml(r, dist) {
  const btn = (fn, icon, label, cls = 'md-tonal-btn') => `<button type="button" class="${cls}" onclick="${fn}"><span class="material-symbols-rounded" style="font-size: 18px;">${icon}</span><span>${label}</span></button>`;
  const t = gpsRoundTarget(r);
  const marks = gpsMarksFor(r);
  const green = gpsGreenFor(r);
  const type = gpsUi.markType;
  const hint = {
    center: 'Stell dich in die Mitte des Grüns.',
    front: 'Stell dich an den vorderen Rand des Grüns – dort, wo du von der Spielbahn draufkommst.',
    back: 'Stell dich an den hinteren Rand des Grüns.',
    bunker: 'Stell dich an die vordere Kante des Bunkers – die Entfernung zeigt dann, wie weit du bis hinein schlägst.',
    water: 'Stell dich an den Rand des Wassers, an dem dein Ball hineinfallen würde.',
    layup: 'Stell dich dorthin, wo du gern vorlegen würdest.',
    other: 'Stell dich an das Hindernis (z. B. Aus, Bäume, Graben).'
  }[type];
  const rows = [];
  if (green) rows.push({ icon: 'flag', label: MARK_TYPES.center.label, d: dist(green), del: 'forgetGreen()' });
  if (marks && marks.f) rows.push({ icon: MARK_TYPES.front.icon, label: MARK_TYPES.front.label, d: dist(marks.f), del: "deleteMark('f')" });
  if (marks && marks.b) rows.push({ icon: MARK_TYPES.back.icon, label: MARK_TYPES.back.label, d: dist(marks.b), del: "deleteMark('b')" });
  ((marks && marks.hz) || []).forEach((h, i) => rows.push({ icon: MARK_TYPES[h.t].icon, label: MARK_TYPES[h.t].label, d: dist(h), del: `deleteMark(${i})` }));
  return `<div class="gps-mark">
    <div class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">add_location_alt</span>Loch ${t.idx + 1} einmessen</div>
    <div class="sc-club-chips" role="group" aria-label="Was möchtest du merken?">${Object.keys(MARK_TYPES).map(k => `<button type="button" class="sc-chip ${type === k ? 'on' : ''}" aria-pressed="${type === k}" onclick="setMarkType('${k}')">${MARK_TYPES[k].short}</button>`).join('')}</div>
    <p class="sc-hint" style="margin: 0;">${hint}</p>
    <div class="gps-row">${btn('saveMarkHere()', MARK_TYPES[type].icon, `${MARK_TYPES[type].label} hier merken`)}${btn('toggleMarkPanel()', 'check', 'Fertig', 'md-text-btn')}</div>
    ${rows.length ? `<div class="gps-mark-list">${rows.map(x => `<div class="gps-mark-item">
        <span class="material-symbols-rounded" aria-hidden="true">${x.icon}</span>
        <span>${x.label}</span>
        <span class="gps-mark-d">${x.d === null ? '' : formatGpsDistance(x.d)}</span>
        <button type="button" class="md-icon-btn gps-mark-del" onclick="${x.del}" aria-label="${x.label} löschen" title="Löschen"><span class="material-symbols-rounded">delete</span></button>
      </div>`).join('')}</div>` : ''}
  </div>`;
}

/* --- v4.75.0: Schläge tracken --- */

function trackWanted() {
  try { return localStorage.getItem('gpg_track') !== '0'; } catch (e) { return true; }
}

function toggleTracking() {
  try { localStorage.setItem('gpg_track', trackWanted() ? '0' : '1'); } catch (e) {}
  paintGpsBox();
}

// Grünmitte ins Loch übernehmen (für Strokes Gained und Streuung, auch wenn sie später neu gesetzt wird)
function gpsSnapshotGreen(r, i) {
  const x = r.h[i];
  if (!x || x.gp) return;
  const preset = presetFor(r.course);
  const key = gpsCourseKey(preset ? preset.id : null, cleanCourseName(r.course));
  const g = key && courseGreens[key] ? courseGreens[key][gpsHoleIndex(i, !!(preset && preset.loop9))] : null;
  if (g) x.gp = { lat: g.lat, lon: g.lon };
}

function gpsSnapshotAllGreens(r) {
  if (r) r.h.forEach((x, i) => { if (Array.isArray(x.sh) && x.sh.length) gpsSnapshotGreen(r, i); });
}

// Vorschlag für den nächsten Schlag: erster Schlag vom Abschlag, sonst Fairway; Schläger nach Entfernung
function trackDefaults(r) {
  const x = r.h[r.cur];
  const first = !(x.sh && x.sh.length);
  const lie = first ? 'tee' : 'fw';
  const green = gpsGreenFor(r);
  const clubs = gpsBagClubs();
  let club = null;
  if (first && x.par >= 4 && clubs.length) club = clubs.reduce((a, b) => ((b.max || 0) > (a.max || 0) ? b : a)).name;
  else if (green && gpsUi.pos) {
    const sug = clubForDistance(playClubs(), gpsDistance(gpsUi.pos, green));
    if (sug.clubs.length && sug.type !== 'short') club = sug.clubs[0].name;
  }
  return { lie, club };
}

function setTrackLie(lie) {
  if (!LIE_LABELS[lie] || lie === 'tee') return;
  gpsUi.trackLie = lie;
  paintGpsBox();
}

function setTrackClub(i) {
  const c = gpsBagClubs()[i];
  if (!c) return;
  const r = activeScoredRound();
  const cur = gpsUi.trackClub !== null ? gpsUi.trackClub : (r ? trackDefaults(r).club : null);
  gpsUi.trackClub = cur === c.name ? '' : c.name;
  paintGpsBox();
}

function trackGoodPos() {
  const pos = gpsUi.pos;
  if (!pos) return null;
  if (pos.acc > GPS_SAVE_MAX_ACC) { showToast(`GPS gerade zu ungenau (±${Math.round(pos.acc)} m) – warte kurz.`, 3500); return null; }
  return { lat: Math.round(pos.lat * 1e6) / 1e6, lon: Math.round(pos.lon * 1e6) / 1e6, acc: Math.round(pos.acc) };
}

function trackShotHere() {
  const r = activeScoredRound();
  if (!r) return;
  const x = r.h[r.cur];
  if (x.ge) { showToast('Der Ball liegt schon auf dem Grün – lösch „Ball auf dem Grün“, um weiterzutracken.', 3500); return; }
  if ((x.sh || []).length >= TRACKED_SHOTS_MAX) { showToast(`Höchstens ${TRACKED_SHOTS_MAX} Schläge pro Loch.`, 3000); return; }
  const p = trackGoodPos();
  if (!p) return;
  const def = trackDefaults(r);
  const first = !(x.sh && x.sh.length);
  const lie = first ? 'tee' : (gpsUi.trackLie || def.lie);
  const club = gpsUi.trackClub !== null ? (gpsUi.trackClub || null) : def.club;
  x.sh = [...(x.sh || []), { ...p, lie, cl: club }];
  gpsSnapshotGreen(r, r.cur);
  gpsUi.trackLie = null;
  gpsUi.trackClub = null;
  savePersistedState();
  showToast(`Schlag ${x.sh.length} von hier: ${LIE_LABELS[lie]}${club ? ` · ${club}` : ''}.`, 2500);
  paintGpsBox();
}

function trackOnGreen() {
  const r = activeScoredRound();
  if (!r) return;
  const x = r.h[r.cur];
  if (!(x.sh && x.sh.length)) { showToast('Tippe zuerst vor dem Abschlag auf „Schlag von hier“.', 3000); return; }
  const p = trackGoodPos();
  if (!p) return;
  x.ge = p;
  gpsSnapshotGreen(r, r.cur);
  savePersistedState();
  showToast('Ball auf dem Grün – jetzt die Putts eintragen.', 2500);
  paintGpsBox();
}

function trackUndo() {
  const r = activeScoredRound();
  if (!r) return;
  const x = r.h[r.cur];
  if (x.ge) delete x.ge;
  else if (x.sh && x.sh.length) { x.sh = x.sh.slice(0, -1); if (!x.sh.length) delete x.sh; }
  else return;
  savePersistedState();
  paintGpsBox();
}

function trackBoxHtml(r) {
  if (!trackWanted()) {
    return `<button type="button" class="gps-auto" onclick="toggleTracking()" aria-pressed="false"><span class="material-symbols-rounded" aria-hidden="true">timeline</span><span>Schläge tracken aus – tippen zum Einschalten</span></button>`;
  }
  const x = r.h[r.cur];
  const sh = x.sh || [];
  const green = gpsGreenFor(r) || x.gp;
  const pos = gpsUi.pos;
  const def = trackDefaults(r);
  const lie = sh.length ? (gpsUi.trackLie || def.lie) : 'tee';
  const club = gpsUi.trackClub !== null ? gpsUi.trackClub : def.club;
  const clubs = gpsBagClubs();
  const rows = sh.map((z, i) => {
    const end = i < sh.length - 1 ? sh[i + 1] : (x.ge || null);
    const len = end ? `${Math.round(gpsDistance(z, end))} m` : pos ? `bisher ${Math.round(gpsDistance(z, pos))} m` : '';
    return `<div class="trk-row"><span class="trk-n">${i + 1}</span><span>${i === 0 ? LIE_LABELS.tee : LIE_LABELS[z.lie]}${z.cl ? ` · ${escRound(clubShort(z.cl))}` : ''}</span><span class="trk-m">${len}</span></div>`;
  }).join('');
  const holed = x.ge ? `<div class="trk-row trk-green"><span class="trk-n"><span class="material-symbols-rounded" aria-hidden="true">flag</span></span><span>Ball auf dem Grün${green ? ` · ${Math.round(gpsDistance(x.ge, green))} m zur Mitte` : ''}</span><span></span></div>` : '';
  // Abgleich mit dem Score: Schläge + Putts + Strafschläge
  let check = '';
  if (sh.length && x.s !== null && x.p !== null) {
    const sum = sh.length + x.p + (x.pen || 0);
    check = sum === x.s
      ? `<p class="sc-hint trk-ok" style="margin: 0;"><span class="material-symbols-rounded" aria-hidden="true">check_circle</span> ${sh.length} Schläge + ${x.p} Putts${x.pen ? ` + ${x.pen} Strafe` : ''} = ${x.s} – zählt für Strokes Gained${green ? '' : ' (sobald die Grünmitte gespeichert ist)'}.</p>`
      : `<p class="sc-hint trk-bad" style="margin: 0;"><span class="material-symbols-rounded" aria-hidden="true">error</span> ${sh.length} getrackte Schläge + ${x.p} Putts${x.pen ? ` + ${x.pen} Strafe` : ''} = ${sum}, eingetragen sind ${x.s}. Dieses Loch zählt nicht für Strokes Gained.</p>`;
  }
  const controls = x.ge ? '' : `
    ${sh.length ? `<div class="sc-club-chips" role="group" aria-label="Lage des Balls">${['fw', 'rough', 'sand', 'rec'].map(k => `<button type="button" class="sc-chip ${lie === k ? 'on' : ''}" aria-pressed="${lie === k}" onclick="setTrackLie('${k}')">${LIE_LABELS[k]}</button>`).join('')}</div>` : ''}
    <div class="sc-club-chips" role="group" aria-label="Schläger für den nächsten Schlag">${clubs.map((c, i) => `<button type="button" class="sc-chip ${club === c.name ? 'on' : ''}" aria-pressed="${club === c.name}" aria-label="${escRound(c.name)}" title="${escRound(c.name)}" onclick="setTrackClub(${i})">${escRound(clubShort(c.name))}</button>`).join('')}</div>
    <div class="gps-row">
      <button type="button" class="md-filled-btn" onclick="trackShotHere()"><span class="material-symbols-rounded" style="font-size: 18px;">sports_golf</span><span>${sh.length ? `Schlag ${sh.length + 1} von hier` : 'Abschlag von hier'}</span></button>
      ${sh.length ? `<button type="button" class="md-tonal-btn" onclick="trackOnGreen()"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>Ball auf dem Grün</span></button>` : ''}
    </div>`;
  return `<div class="gps-track">
    <div class="gps-row">
      <span class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">timeline</span>Schläge tracken</span>
      <span>${sh.length || x.ge ? '<button type="button" class="md-text-btn" onclick="trackUndo()"><span class="material-symbols-rounded" style="font-size: 18px;">undo</span><span>Zurück</span></button>' : ''}<button type="button" class="md-text-btn" onclick="toggleTracking()" aria-label="Schläge tracken ausschalten">Aus</button></span>
    </div>
    ${sh.length ? `<div class="trk-list">${rows}${holed}</div>` : `<p class="sc-hint" style="margin: 0;">Vor jedem Schlag Lage und Schläger wählen, dann „von hier“. Am Grün „Ball auf dem Grün“.</p>`}
    ${controls}
    ${check}
  </div>`;
}

/* --- v4.74.0: automatischer Lochwechsel --- */

function autoHoleWanted() {
  try { return localStorage.getItem('gpg_gps_auto') !== '0'; } catch (e) { return true; }
}

function toggleAutoHole() {
  try { localStorage.setItem('gpg_gps_auto', autoHoleWanted() ? '0' : '1'); } catch (e) {}
  if (!autoHoleWanted()) gpsUi.scored = null;
  paintGpsBox();
}

// Aus editHole: Score für das aktuelle Loch eingetragen → Standort merken
function gpsNoteScored(r) {
  if (!r || !autoHoleWanted() || gpsUi.watchId === null) return;
  const pos = gpsUi.pos;
  if (r.h[r.cur].s === null || r.cur >= r.holes - 1) { gpsUi.scored = null; return; }
  if (gpsUi.scored && gpsUi.scored.id === r.id && gpsUi.scored.idx === r.cur) return;
  gpsUi.scored = pos && pos.acc <= GPS_SAVE_MAX_ACC ? { id: r.id, idx: r.cur, lat: pos.lat, lon: pos.lon, acc: pos.acc } : null;
}

// Bei jedem neuen Standort: weit genug weg vom Ort des Eintragens → nächstes Loch. true = Ansicht neu gezeichnet.
function checkAutoHole() {
  const a = gpsUi.scored;
  if (!a || !autoHoleWanted()) return false;
  const r = activeScoredRound();
  if (!r || r.id !== a.id || r.cur !== a.idx || r.h[r.cur].s === null || r.cur >= r.holes - 1) { gpsUi.scored = null; return false; }
  if (!shouldAutoAdvance(a, gpsUi.pos)) return false;
  gpsUi.scored = null;
  goToHole(r.cur + 1);
  showToast(`Weiter auf Loch ${r.cur + 1} – automatisch, weil du das Grün verlassen hast.`, 3500);
  return true;
}

function autoHoleLineHtml(r) {
  const on = autoHoleWanted();
  const armed = on && gpsUi.scored && gpsUi.scored.id === r.id && gpsUi.scored.idx === r.cur;
  const text = !on ? 'Automatischer Lochwechsel aus'
    : armed ? `Weiter zu Loch ${r.cur + 2}, sobald du ${AUTO_HOLE_LEAVE_M} m weitergehst`
    : r.cur >= r.holes - 1 ? 'Letztes Loch' : 'Automatischer Lochwechsel nach dem Eintragen';
  return `<button type="button" class="gps-auto ${on ? 'on' : ''}" onclick="toggleAutoHole()" aria-pressed="${on}" title="Automatischen Lochwechsel ${on ? 'ausschalten' : 'einschalten'}">
    <span class="material-symbols-rounded" aria-hidden="true">${armed ? 'directions_walk' : on ? 'autorenew' : 'sync_disabled'}</span><span>${text}</span>
  </button>`;
}

// Für die Platz-Karten: wie viele Grüns gespeichert sind, und alle wieder löschen
function gpsGreensCount(presetId, courseName) {
  const key = gpsCourseKey(presetId, courseName);
  return key && courseGreens[key] ? Object.keys(courseGreens[key]).length : 0;
}

function forgetCourseGreens(presetId, courseName) {
  const key = gpsCourseKey(presetId, courseName);
  if (!key || (!courseGreens[key] && !courseMarks[key])) return;
  if (!window.confirm(`Alle gespeicherten GPS-Punkte (Grüns und Hindernisse) von „${courseName}“ löschen?`)) return;
  delete courseGreens[key];
  delete courseMarks[key];
  savePersistedState();
  renderCoursesView();
}

function gpsMarksCount(presetId, courseName) {
  const key = gpsCourseKey(presetId, courseName);
  if (!key || !courseMarks[key]) return 0;
  return Object.values(courseMarks[key]).reduce((a, h) => a + (h.f ? 1 : 0) + (h.b ? 1 : 0) + h.hz.length, 0);
}

function gpsCourseLineHtml(presetId, courseName, holes) {
  if (!gpsFeatureOn()) return '';
  const n = gpsGreensCount(presetId, courseName);
  const m = gpsMarksCount(presetId, courseName);
  if (!n && !m) return '';
  return `<div class="gps-course-line"><span class="material-symbols-rounded" aria-hidden="true">my_location</span><span>GPS: ${n} von ${holes} Grüns${m ? ` · ${m} ${m === 1 ? 'weiterer Punkt' : 'weitere Punkte'}` : ''} gespeichert</span>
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
  const marks = gpsMarksFor(r);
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
  // Mit Schlag-Tracking misst die App die Weiten ohnehin – „Schlag messen“ nur ohne Tracking
  const shotBtn = gpsUi.shot || trackWanted() ? '' : btn('startShotMeasure()', 'straighten', 'Schlag messen', 'md-text-btn');
  const markBtn = gpsUi.markOpen ? '' : btn('toggleMarkPanel()', 'add_location_alt', 'Einmessen', 'md-text-btn');
  const dist = p => (p ? gpsDistance(pos, p) : null);
  const panel = gpsUi.markOpen ? markPanelHtml(r, dist) : '';
  const hd = holeDistances(pos, green, marks);
  const hazards = hd.hazards.length ? `<div class="gps-hazards" aria-label="Hindernisse">${hd.hazards.map(h => `<span class="gps-hz gps-hz-${h.t}"><span class="material-symbols-rounded" aria-hidden="true">${MARK_TYPES[h.t].icon}</span>${MARK_TYPES[h.t].short} <b>${formatGpsDistance(h.d)}</b></span>`).join('')}</div>` : '';
  if (!green) {
    return `<div class="gps-row">
      <span class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">my_location</span>Loch ${t.idx + 1}: noch kein Grün gespeichert</span>
      ${accHtml}
    </div>
    ${hazards}
    ${gpsUi.markOpen ? '' : `<p class="sc-hint" style="margin: 0;">In der Grünmitte „Grün hier merken“ – beim nächsten Mal siehst du die Entfernung.</p>
    <div class="gps-row">${btn('saveGreenHere()', 'flag', 'Grün hier merken')}${shotBtn}${markBtn}${off}</div>`}
    ${panel}
    ${trackBoxHtml(r)}
    ${autoHoleLineHtml(r)}
    ${shotBoxHtml(pos)}`;
  }
  const d = hd.center;
  const side = (k, v) => `<div class="gps-edge"><span>${MARK_TYPES[k].short}</span><b>${v === null ? '–' : formatGpsDistance(v)}</b></div>`;
  const hasEdges = hd.front !== null || hd.back !== null;
  return `<div class="gps-row">
      ${hasEdges ? `<div class="gps-trio">
        ${side('front', hd.front)}
        <div class="gps-mid">
          <div class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">flag</span>Mitte</div>
          <div class="gps-dist" aria-live="off">${formatGpsDistance(d)}</div>
        </div>
        ${side('back', hd.back)}
      </div>` : `<div>
        <div class="gps-label"><span class="material-symbols-rounded" aria-hidden="true">flag</span>Grünmitte</div>
        <div class="gps-dist" aria-live="off">${formatGpsDistance(d)}</div>
      </div>`}
      <div class="gps-side">${accHtml}${acc > GPS_SAVE_MAX_ACC ? '<span class="sc-hint">Signal ungenau</span>' : ''}</div>
    </div>
    ${hazards}
    ${d > GPS_FAR ? `<p class="sc-hint" style="margin: 0;">Ziemlich weit weg – bist du auf Loch ${r.cur + 1}?</p>` : d > 25 ? clubSuggestionHtml(d, hd) : ''}
    <div class="gps-row">
      ${shotBtn}
      ${markBtn}
      ${off}
    </div>
    ${panel}
    ${trackBoxHtml(r)}
    ${autoHoleLineHtml(r)}
    ${shotBoxHtml(pos)}`;
}

function gpsBoxHtml(r) {
  if (!gpsFeatureOn()) return '';
  return `<div id="gpsBox" class="gps-box">${gpsBoxInnerHtml(r)}</div>`;
}

function paintGpsBox() {
  const el = document.getElementById('gpsBox');
  const r = activeScoredRound();
  if (!el || !r) { syncGpsWatch(); return; }
  gpsUi.lastPaint = Date.now();
  el.innerHTML = gpsBoxInnerHtml(r);
}

/* --- Gemessene Weiten in „Mein Bag“ --- */

// Gemessene und getrackte Schläge zusammen (v4.75.0)
function allMeasuredShots() {
  return typeof trackedShotLog === 'function' ? shotLog.concat(trackedShotLog()) : shotLog;
}

function measuredShotsHtml() {
  const allShots = allMeasuredShots();
  if (!allShots.length) {
    return `<div class="md-home-section">Gemessen auf dem Platz</div>
    <article class="md-home-card"><p class="sc-hint" style="margin: 0;">Miss Schläge per GPS in der Loch-Eingabe („Schlag messen“). Ab ${SHOT_MIN_FOR_BAG} Messungen übernimmst du die Weite hier.</p></article>`;
  }
  const rows = sortedBag().filter(c => c.key !== 'putter').map(c => ({ c, st: shotStatsFor(allShots, c.name) })).filter(x => x.st);
  const known = new Set(myBag.map(c => c.name));
  const orphans = [...new Set(allShots.map(x => x.c))].filter(n => !known.has(n));
  return `<div class="md-home-section">Gemessen auf dem Platz</div>
  <article class="md-home-card">
    ${rows.map(({ c, st }) => {
      const same = c.min === st.lo && c.max === st.hi;
      return `<div class="gps-measured">
        <div>
          <strong>${escRound(c.name)}</strong>
          <span class="sc-hint">${st.n}× gemessen · Ø ${st.avg} m${st.n >= 2 ? ` · meist ${st.lo}–${st.hi} m` : ''} · weitester ${st.best} m</span>
        </div>
        ${st.n >= SHOT_MIN_FOR_BAG && !same ? `<button type="button" class="md-tonal-btn" onclick="adoptMeasuredRange('${c.id}')"><span>${st.lo}–${st.hi} m übernehmen</span></button>` : st.n < SHOT_MIN_FOR_BAG ? `<span class="sc-hint">noch ${SHOT_MIN_FOR_BAG - st.n}×</span>` : '<span class="sc-hint">übernommen ✓</span>'}
      </div>`;
    }).join('')}
    ${orphans.length ? `<p class="sc-hint" style="margin: 0;">Außerdem Messungen für Schläger, die nicht mehr im Bag sind: ${orphans.map(escRound).join(', ')}.</p>` : ''}
    <p class="sc-hint" style="margin: 0;">GPS misst mit Ausrollen (±5 m).</p>
    ${allShots.length > shotLog.length ? `<p class="sc-hint" style="margin: 0;">Enthält ${allShots.length - shotLog.length} getrackte Schläge aus deinen Runden (Abschlag, Fairway, Rough).</p>` : ''}
    ${shotLog.length ? `<div class="md-home-btns" style="justify-content: flex-start;"><button type="button" class="md-text-btn" style="flex: 0 0 auto; color: var(--md-sys-color-error);" onclick="clearShotLog()"><span class="material-symbols-rounded" style="font-size: 18px;">delete_sweep</span><span>Alle ${shotLog.length} Messungen löschen</span></button></div>` : ''}
  </article>`;
}

function adoptMeasuredRange(id) {
  const c = myBag.find(x => x.id === id);
  const st = c ? shotStatsFor(allMeasuredShots(), c.name) : null;
  if (!c || !st || st.n < SHOT_MIN_FOR_BAG) return;
  c.min = st.lo;
  c.max = st.hi;
  markBagCustomized();
  savePersistedState();
  showToast(`${c.name}: ${st.lo}–${st.hi} m übernommen.`, 2500);
  renderBagView();
}

function clearShotLog() {
  if (!shotLog.length || !window.confirm(`Alle ${shotLog.length} gemessenen Schläge löschen?`)) return;
  shotLog = [];
  savePersistedState();
  renderBagView();
}

if (typeof document !== 'undefined') {
  // Bildschirm aus oder App im Hintergrund: GPS pausieren (Akku), beim Zurückkommen wieder starten
  document.addEventListener('visibilitychange', () => { if (typeof activeScoredRound === 'function') syncGpsWatch(); });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { gpsDistance, isValidGeoPoint, gpsCourseKey, gpsHoleIndex, sanitizeCourseGreens, sanitizeCourseMarks, holeDistances, shouldAutoAdvance, AUTO_HOLE_LEAVE_M, formatGpsDistance, sanitizeShotLog, clubForDistance, shotStatsFor, effectiveClubs, hazardAdvice, HAZARD_SAFETY_M };
}
