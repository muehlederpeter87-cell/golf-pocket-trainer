/* Golf Pocket Trainer – Täglicher Trainings-Check-in (Fokus, Ort, Dauer → Trainingsplan).
   Klassisches Skript (global), geladen vor js/app.js. */

/* ========================================================================
   TÄGLICHER TRAININGS-CHECK-IN: FOKUS + ORT + DAUER -> TRAININGSPLAN
   ======================================================================== */
// Namen wie die Rubriken unter Drills (v4.83.0). „Draw & Fade“ gehört zur Annäherung und ist nur noch
// für ältere Pläne und Challenges da (hidden). Fitness: nur Fitness-Übungen, ohne Golf-Warm-up.
const CHECKIN_FOCUS = [
  { key: 'driver', icon: '🏌️', label: 'Abschlag', disciplines: ['driver'] },
  { key: 'irons', icon: '🎯', label: 'Annäherung', disciplines: ['irons', 'shaping'] },
  { key: 'shortgame', icon: '⛳', label: 'Kurzspiel', disciplines: ['wedges'] },
  { key: 'putting', icon: '🟢', label: 'Putten', disciplines: ['putting'] },
  { key: 'basics', icon: '🧱', label: 'Grundlagen', disciplines: ['basics'] },
  { key: 'shaping', icon: '↪️', label: 'Draw & Fade', disciplines: ['shaping'], hidden: true },
  { key: 'course', icon: '🧠', label: 'Platz & Kopf', disciplines: ['warmup'] },
  { key: 'fitness', icon: '💪', label: 'Fitness', disciplines: ['fitness'] },
  { key: 'mix', icon: '🔄', label: 'Allround', disciplines: ['driver', 'irons', 'wedges', 'putting'] }
];
const CHECKIN_FOCUS_VISIBLE = CHECKIN_FOCUS.filter(f => !f.hidden);

const CHECKIN_PLACES = [
  { key: 'both', icon: '🏞️', label: 'Range & Kurzspiel', places: ['range', 'green'] },
  { key: 'range', icon: '🏌️', label: 'Nur Range', places: ['range'] },
  { key: 'green', icon: '🟢', label: 'Übungsgrün', places: ['green'] },
  { key: 'home', icon: '🏠', label: 'Zuhause', places: ['home'] },
  { key: 'gym', icon: '🏋️', label: 'Fitnessstudio', places: ['gym'] }
];

const CHECKIN_MINUTES = [15, 30, 45, 60, 90];

/* Indoor-Drills passend zum Fokus (für "Zuhause") */
const INDOOR_FOCUS = {
  'drill-indoor-ruler': ['putting', 'mix'],
  'drill-indoor-cushion': ['shortgame', 'mix'],
  'drill-indoor-mirror': ['basics', 'irons', 'driver', 'course'],
  'drill-indoor-wallhip': ['basics', 'mix'],
  'drill-indoor-towelarms': ['irons', 'driver', 'basics', 'shortgame', 'mix'],
  'drill-indoor-slowmo': ['driver', 'irons', 'shaping', 'basics', 'course', 'mix'],
  'drill-indoor-putt-gate': ['putting', 'mix'],
  'drill-indoor-putt-ladder': ['putting', 'mix'],
  'drill-indoor-putt-rhythm': ['putting'],
  'drill-indoor-putt-onehand': ['putting'],
  'drill-indoor-pump': ['driver', 'irons', 'mix'],
  'drill-indoor-metronome': ['driver', 'irons', 'basics', 'course'],
  'drill-indoor-speed': ['driver'],
  'drill-indoor-release': ['driver', 'irons'],
  'drill-indoor-rotation': ['driver', 'irons', 'basics'],
  'drill-indoor-bunker-setup': ['shortgame'],
  'drill-indoor-impact': ['irons', 'shortgame', 'basics', 'shaping', 'mix'],
  'drill-indoor-chip-basket': ['shortgame', 'mix'],
  'drill-indoor-chip-towels': ['shortgame'],
  'drill-indoor-visualize': ['course', 'mix'],
  'drill-indoor-grip': ['basics', 'irons', 'driver', 'mix'],
  'drill-indoor-halfswing': ['irons', 'driver', 'basics', 'mix'],
  'drill-indoor-lowpoint': ['irons', 'shortgame', 'basics', 'mix'],
  'drill-indoor-alignment': ['basics', 'driver', 'irons', 'shaping', 'course'],
  // v4.230.0
  'drill-indoor-breath': ['course', 'mix'],
  'drill-indoor-gameplan': ['course'],
  'drill-indoor-driver-setup': ['driver', 'basics']
};

/* Verwandte Bereiche, falls der Fokus allein die Zeit nicht füllt */
const CHECKIN_RELATED = {
  driver: ['irons', 'basics', 'shaping'],
  irons: ['basics', 'wedges', 'shaping'],
  shortgame: ['putting', 'basics'],
  putting: ['wedges'],
  basics: ['irons', 'driver', 'warmup'],
  shaping: ['irons', 'driver', 'basics'],
  course: ['driver', 'irons', 'wedges', 'putting'],
  fitness: [],
  mix: ['basics', 'shaping', 'warmup']
};

const checkinUi = { focus: ['mix'], place: 'both', minutes: 45, editing: false, open: -1 };

function drillMinutes(d) {
  const m = /(\d+)\s*Min/.exec(d.durationBalls || '');
  return m ? parseInt(m[1], 10) : 10;
}

function drillBalls(d) {
  const m = /(\d+)\+?\s*(Bälle|Putts|Schaumstoffbälle)/.exec(d.durationBalls || '');
  return m ? parseInt(m[1], 10) : 0;
}

function drillPlaces(d) {
  if (Array.isArray(d.places)) return d.places;
  if (d.discipline === 'putting') return ['green'];
  if (d.discipline === 'indoor') return ['home'];
  if (d.discipline === 'wedges') return ['range', 'green'];
  return ['range'];
}

function checkinSeedRandom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function warmupBlockFor(place, minutes, focusKeys) {
  const min = minutes <= 15 ? 3 : minutes <= 30 ? 5 : minutes <= 45 ? 7 : minutes <= 60 ? 8 : 10;
  const w = golfWarmup(place, focusKeys || []);
  return { type: 'warmup', min, title: w.title, meta: w.meta, key: w.key, steps: w.steps, gear: w.gear };
}

function buildTrainingPlan(focusKeys, placeKey, minutes, reshuffle) {
  const place = CHECKIN_PLACES.find(p => p.key === placeKey) || CHECKIN_PLACES[0];
  const rand = checkinSeedRandom(`${localDateKey()}|${focusKeys.join(',')}|${placeKey}|${minutes}|${reshuffle || 0}`);
  const notes = [];
  const blocks = [];

  // Reines Fitness-Training: Die Übungen beginnen selbst mit Beweglichkeit, kein Golf-Warm-up
  const fitnessOnly = focusKeys.length && focusKeys.every(k => k === 'fitness');
  const warm = fitnessOnly ? { min: 0 } : warmupBlockFor(placeKey, minutes, focusKeys);
  if (!fitnessOnly) blocks.push(warm);

  const fits = d => drillPlaces(d).some(p => place.places.includes(p));
  // Kürzlich (gestern/vorgestern) trainierte Drills etwas nach hinten – heutige Einträge ändern den Plan nicht.
  const recentlyTrained = d => { const last = drillMastery(d.id).lastBeforeToday; return !!last && daysBetweenKeys(last, localDateKey()) <= 2; };
  const score = d => rand() + (recentlyTrained(d) ? 0.35 : 0);
  const byScore = list => list.map(d => ({ d, s: score(d) })).sort((a, b) => a.s - b.s).map(x => x.d);

  // Pools je Fokus
  let pools = focusKeys.map(fk => {
    const f = CHECKIN_FOCUS.find(x => x.key === fk);
    let list;
    if (fk === 'fitness') {
      // Fitness geht überall, wo Platz für eine Matte ist – unabhängig vom gewählten Ort.
      // Ausnahme (v4.121.0): Laufband-Drills gibt es nur im Fitnessstudio
      list = TRAINING_DRILLS.filter(d => d.topic === 'fitness' && (placeKey === 'gym' || drillPlaces(d).some(p => p !== 'gym')));
    } else if (placeKey === 'home') {
      list = TRAINING_DRILLS.filter(d => d.discipline === 'indoor' && (INDOOR_FOCUS[d.id] || []).includes(fk));
    } else {
      list = TRAINING_DRILLS.filter(d => f.disciplines.includes(d.discipline) && fits(d));
    }
    if (!list.length) notes.push(`Für „${f.label}“ gibt es am Ort „${place.label}“ keine passenden Übungen – ich ergänze passende Alternativen.`);
    return byScore(list);
  }).filter(p => p.length);

  if (!pools.length) {
    const fallback = placeKey === 'home'
      ? TRAINING_DRILLS.filter(d => d.discipline === 'indoor')
      : TRAINING_DRILLS.filter(d => fits(d) && d.discipline !== 'warmup' && d.discipline !== 'indoor');
    pools = [byScore(fallback)];
  }

  // Abschluss-Drucktest (ab 45 Min.)
  let finisher = null;
  if (minutes >= 45 && placeKey !== 'home' && placeKey !== 'gym' && !focusKeys.includes('course') && !fitnessOnly) {
    const shortOnly = focusKeys.every(k => k === 'shortgame' || k === 'putting');
    const candidates = (placeKey === 'green' || (shortOnly && placeKey === 'both'))
      ? TRAINING_DRILLS.filter(d => d.id === 'drill-putt-pressure')
      : byScore(TRAINING_DRILLS.filter(d => d.discipline === 'warmup' && fits(d) && drillMinutes(d) <= (minutes >= 60 ? 12 : 9)));
    if (candidates.length) finisher = candidates[0];
  }

  let remaining = minutes - warm.min - (finisher ? drillMinutes(finisher) : 0);
  const used = new Set(finisher ? [finisher.id] : []);
  const main = [];
  const take = (d, extra) => {
    used.add(d.id);
    main.push(Object.assign({ type: 'drill', id: d.id, min: drillMinutes(d) }, extra || {}));
    remaining -= drillMinutes(d);
  };
  const nextFrom = list => list.find(d => !used.has(d.id) && drillMinutes(d) <= remaining + 2);

  // 1) Fokus-Übungen im Wechsel
  let p = 0, misses = 0;
  while (remaining >= 5 && misses < pools.length) {
    const d = nextFrom(pools[p % pools.length]);
    p++;
    if (d) { take(d); misses = 0; } else misses++;
  }

  // 2) Ergänzung aus verwandten Bereichen
  if (remaining >= 5) {
    const related = new Set();
    focusKeys.forEach(fk => (CHECKIN_RELATED[fk] || []).forEach(x => related.add(x)));
    const extra = placeKey === 'home'
      ? byScore(TRAINING_DRILLS.filter(d => d.discipline === 'indoor'))
      : byScore(TRAINING_DRILLS.filter(d => related.has(d.discipline) && fits(d)));
    let d;
    while (remaining >= 5 && (d = nextFrom(extra))) take(d, { extra: true });
  }

  // 3) Zweite Runde der Fokus-Übungen (im Wechsel)
  const firstRound = main.filter(b => !b.extra);
  let r = 0;
  while (remaining >= 5 && firstRound.length && r < 12) {
    const src = firstRound[r % firstRound.length];
    const repMin = Math.min(remaining, src.min);
    main.push({ type: 'drill', id: src.id, min: repMin, repeat: true });
    remaining -= repMin;
    r++;
  }

  blocks.push(...main);
  if (finisher) blocks.push({ type: 'drill', id: finisher.id, min: drillMinutes(finisher), finisher: true });
  return { blocks, notes };
}

function checkinFocusLabel(keys) {
  return (keys || []).map(k => (CHECKIN_FOCUS.find(f => f.key === k) || {}).label).filter(Boolean).join(' + ');
}

function toggleCheckinFocus(key) {
  let f = checkinUi.focus.slice();
  if (key === 'mix') f = ['mix'];
  else {
    f = f.filter(k => k !== 'mix');
    if (f.includes(key)) f = f.filter(k => k !== key);
    else { f.push(key); if (f.length > 2) f.shift(); }
    if (!f.length) f = ['mix'];
  }
  checkinUi.focus = f;
  // Nur Fitness: Ort auf „Zuhause“ – geht aber auch anderswo
  if (f.length === 1 && f[0] === 'fitness' && checkinUi.place !== 'gym') checkinUi.place = 'home';
  renderDailyCheckinCard();
}

function setCheckinPlace(key) { checkinUi.place = key; renderDailyCheckinCard(); }
function setCheckinMinutes(m) { checkinUi.minutes = m; renderDailyCheckinCard(); }
function editDailyCheckin() { checkinUi.editing = true; renderDailyCheckinCard(); }
function cancelEditDailyCheckin() { checkinUi.editing = false; renderDailyCheckinCard(); }

function submitDailyCheckin() {
  const todayKey = localDateKey();
  const prev = dailyCheckins[todayKey];
  const focusLabel = checkinFocusLabel(checkinUi.focus);
  const place = CHECKIN_PLACES.find(p => p.key === checkinUi.place) || CHECKIN_PLACES[0];
  const sameSetup = prev && prev.minutes === checkinUi.minutes && prev.place === checkinUi.place && (prev.focusKeys || []).join() === checkinUi.focus.join();
  dailyCheckins[todayKey] = {
    date: todayKey,
    mood: focusLabel,
    focus: `${focusLabel} · ${checkinUi.minutes} Min. · ${place.label}`,
    focusKeys: checkinUi.focus.slice(),
    place: checkinUi.place,
    minutes: checkinUi.minutes,
    reshuffle: sameSetup ? (prev.reshuffle || 0) : 0,
    done: sameSetup ? (prev.done || []) : [],
    timestamp: (prev && prev.timestamp) || new Date().toISOString()
  };
  checkinUi.editing = false;
  checkinUi.open = -1;
  recordActivityEvent(
    `checkin-${todayKey}`,
    'checkin',
    `Trainings-Check-in: ${focusLabel}`,
    `${checkinUi.minutes} Min. · ${place.label}`,
    5
  );
  savePersistedState();
  startSessionTimer({ kind: 'checkin', ref: `checkin-${todayKey}`, label: `${focusLabel} · ${place.label}`, plannedMin: checkinUi.minutes });
  renderStatsView();
}

/* Training abbrechen (v4.147.0): der Plan von heute verschwindet wieder, der Timer läuft ohne Zeit aus,
   die 25 XP für den Check-in fallen weg. Schon abgehakte Übungen bleiben als einzelne Übungen im Verlauf. */
function cancelTodayCheckin() {
  const todayKey = localDateKey();
  const entry = dailyCheckins[todayKey];
  if (!entry) return;
  // Nur abgehakte Übungen stehen einzeln im Verlauf (das Aufwärmen nicht)
  const blocks = Array.isArray(entry.focusKeys) ? buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle).blocks : [];
  const doneCount = (entry.done || []).filter(i => blocks[i] && blocks[i].type === 'drill').length;
  const msg = doneCount
    ? `Training abbrechen?\n\nDer Plan von heute wird verworfen. ${doneCount === 1 ? 'Die erledigte Übung bleibt' : `Die ${doneCount} erledigten Übungen bleiben`} im Verlauf.`
    : 'Training abbrechen?\n\nDer Plan von heute wird verworfen.';
  if (!window.confirm(msg)) return;
  delete dailyCheckins[todayKey];
  removeActivityEvent(`checkin-${todayKey}`);
  if (typeof isSessionTimerRunning === 'function' && isSessionTimerRunning('checkin', `checkin-${todayKey}`)) stopSessionTimer({ reason: 'cancel' });
  checkinUi.editing = false;
  checkinUi.loadedFromEntry = false;
  checkinUi.open = -1;
  checkinUi.showDone = false;
  savePersistedState();
  renderStatsView();
  if (typeof closeSpontanSheet === 'function') closeSpontanSheet();
  showToast('Training abgebrochen.', 2600);
}

function reshuffleTodayPlan() {
  const entry = dailyCheckins[localDateKey()];
  if (!entry) return;
  entry.reshuffle = (entry.reshuffle || 0) + 1;
  entry.done = [];
  checkinUi.open = -1;
  savePersistedState();
  renderDailyCheckinCard();
}

function toggleCheckinStep(i) {
  checkinUi.open = checkinUi.open === i ? -1 : i;
  renderDailyCheckinCard();
}

function toggleCheckinBlockDone(i, ev) {
  if (ev) ev.stopPropagation();
  const entry = dailyCheckins[localDateKey()];
  if (!entry) return;
  const done = new Set(entry.done || []);
  if (done.has(i)) done.delete(i);
  else {
    done.add(i);
    const plan = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle);
    const b = plan.blocks[i];
    if (b && b.type === 'drill' && !hasRepOn('drill', b.id)) {
      logDrillRepToday(b.id);
    }
  }
  entry.done = [...done];
  checkinUi.open = -1;
  checkinUi.showDone = false;
  if (typeof coachOnTrainingBlock === 'function') coachOnTrainingBlock(i, done.has(i));
  savePersistedState();
  renderStatsView();
  // Die nächste Übung nach oben holen
  if (done.has(i)) requestAnimationFrame(() => document.querySelector('#spontanModal.open .ck-step.cur, .ck-step.cur')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  if (done.has(i)) {
    const total = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle).blocks.length;
    if (total && done.size >= total) {
      if (calMarkTrainingDoneFromCheckin(entry).length) { savePersistedState(); renderStatsView(); }
      const min = isSessionTimerRunning('checkin', `checkin-${entry.date}`) ? stopSessionTimer({ reason: 'done' }) : 0;
      celebrate('Training abgeschlossen!', `Alle ${total} Blöcke erledigt${min >= 1 ? ` in ${min} Min.` : ''} – starkes Training! 💪`, { icon: 'fitness_center' });
    }
  }
}

function openCheckinDrillVideo(id, ev) {
  if (ev) ev.stopPropagation();
  const d = TRAINING_DRILLS.find(x => x.id === id);
  if (d && d.videoId) openVideoModal(d.videoId, d.videoTitle, d.disciplineLabel, d.videoChannel);
}

function selectDailyCheckinMood() { /* ersetzt durch Fokus-Auswahl (v4.25.0) */ }

function escCheckin(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Kurzer Name eines Plan-Blocks für die Vorschau auf der Startseite (v4.105.0)
function checkinBlockName(b) {
  if (b.type === 'warmup') return 'Aufwärmen';
  const d = TRAINING_DRILLS.find(x => x.id === b.id);
  const name = d ? d.title.replace(/ %/g, '\u00a0%') : 'Übung';
  return b.repeat ? `${name} (Wiederholung)` : name;
}

/* Timer direkt im Plan (v4.128.0): die Leiste unten liegt hinter dem Trainings-Fenster.
   Läuft er, steht die Zeit mit Stopp-Knopf hier; sonst lässt er sich hier (neu) starten. */
function checkinTimerRowHtml(entry, allDone) {
  if (typeof sessionTimerRowHtml !== 'function') return '';
  return sessionTimerRowHtml('checkin', `checkin-${entry.date}`, 'startCheckinTimer()', !allDone);
}

function startCheckinTimer() {
  const entry = dailyCheckins[localDateKey()];
  if (!entry || !Array.isArray(entry.focusKeys)) return;
  const place = CHECKIN_PLACES.find(p => p.key === entry.place) || CHECKIN_PLACES[0];
  startSessionTimer({ kind: 'checkin', ref: `checkin-${entry.date}`, label: `${checkinFocusLabel(entry.focusKeys)} · ${place.label}`, plannedMin: entry.minutes });
  renderDailyCheckinCard();
}

function renderDailyCheckinCard() {
  const card = document.getElementById('dailyCheckinCard');
  if (!card) return;
  const todayKey = localDateKey();
  const entry = dailyCheckins[todayKey];
  const hasPlan = entry && Array.isArray(entry.focusKeys);

  if (!checkinUi.editing && !hasPlan) {
    // Vorauswahl: letzte Einstellungen übernehmen
    const last = Object.values(dailyCheckins).filter(e => Array.isArray(e.focusKeys)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (last && !checkinUi.touched) {
      checkinUi.place = last.place || checkinUi.place;
      checkinUi.minutes = last.minutes || checkinUi.minutes;
      if (Array.isArray(last.focusKeys) && last.focusKeys.length) checkinUi.focus = last.focusKeys.slice();
    }
  }
  card.classList.toggle('checked-today', !!entry);

  // Kompakt: letzte Auswahl + „Training starten“, Formular erst über „Ändern“
  if (!hasPlan && !checkinUi.editing) {
    const place = CHECKIN_PLACES.find(p => p.key === checkinUi.place) || CHECKIN_PLACES[0];
    const focus = checkinUi.focus.map(k => CHECKIN_FOCUS.find(f => f.key === k)).filter(Boolean);
    const summary = [...focus.map(f => f.label), place.label].map(escCheckin).join(' · ');
    const plan = buildTrainingPlan(checkinUi.focus, place.key, checkinUi.minutes);
    card.innerHTML = `
      <div class="ck-prev-top">
        <h3 class="ck-prev-title font-display">Dein Plan</h3>
        <span class="ck-prev-min">${checkinUi.minutes} Min.</span>
      </div>
      <div class="ck-prev-sub">
        <span>${summary}</span>
        <button type="button" class="ck-prev-edit" onclick="editDailyCheckin()"><span class="material-symbols-rounded" aria-hidden="true">tune</span>Ändern</button>
      </div>
      <ol class="ck-prev-list" aria-label="Übungen heute">
        ${plan.blocks.map((b, n) => `<li><span class="ck-prev-n" aria-hidden="true">${n + 1}</span><span>${escCheckin(checkinBlockName(b))}</span><small>${b.min} Min.</small></li>`).join('')}
      </ol>
      <button type="button" class="md-filled-btn ck-prev-start" onclick="submitDailyCheckin()">
        <span class="material-symbols-rounded" style="font-size: 20px;" aria-hidden="true">play_arrow</span>
        <span>Training starten</span><small>+${XP_RULES.checkin} XP</small>
      </button>`;
    return;
  }

  const header = `
    <div class="ck-head">
      <div style="display: flex; align-items: center; gap: 0.55rem;">
        <span class="material-symbols-rounded filled" style="color: var(--md-sys-color-primary); font-size: 22px;">today</span>
        <div>
          <h3 class="font-display" style="font-size: 1.02rem; font-weight: 800;">Trainings-Check-in</h3>
          <p style="font-size: 0.78rem; color: var(--md-sys-color-on-surface-variant);">${hasPlan && !checkinUi.editing ? 'Dein Trainingsplan für heute' : 'Fokus und Zeit wählen – dein Training wird zusammengestellt'}</p>
        </div>
      </div>
      <span class="md-assist-badge font-mono">${entry ? 'Heute erledigt · +25 XP' : 'Heute offen · +25 XP'}</span>
    </div>`;

  if (!hasPlan || checkinUi.editing) {
    if (hasPlan && checkinUi.editing && !checkinUi.loadedFromEntry) {
      checkinUi.focus = entry.focusKeys.slice();
      checkinUi.place = entry.place;
      checkinUi.minutes = entry.minutes;
      checkinUi.loadedFromEntry = true;
    }
    const chip = (sel, onclick, html) => `<button type="button" class="md-checkin-mood-btn ${sel ? 'selected' : ''}" onclick="${onclick}">${html}</button>`;
    card.innerHTML = header + `
      <div class="ck-q">
        <span class="ck-label">1. Worauf legst du heute den Fokus? <em>(bis zu 2)</em></span>
        <div class="ck-chips">${CHECKIN_FOCUS_VISIBLE.map(f => chip(checkinUi.focus.includes(f.key), `checkinUi.touched=true;toggleCheckinFocus('${f.key}')`, `<span>${f.icon} ${f.label}</span>`)).join('')}</div>
      </div>
      <div class="ck-q">
        <span class="ck-label">2. Wo trainierst du?</span>
        <div class="ck-chips">${CHECKIN_PLACES.map(p => chip(checkinUi.place === p.key, `checkinUi.touched=true;setCheckinPlace('${p.key}')`, `<span>${p.icon} ${p.label}</span>`)).join('')}</div>
      </div>
      <div class="ck-q">
        <span class="ck-label">3. Wie lange willst du trainieren?</span>
        <div class="ck-chips">${CHECKIN_MINUTES.map(m => chip(checkinUi.minutes === m, `checkinUi.touched=true;setCheckinMinutes(${m})`, `<span>${m} Min.</span>`)).join('')}</div>
      </div>
      <div class="ck-actions">
        <button type="button" class="md-text-btn" onclick="checkinUi.loadedFromEntry=false;cancelEditDailyCheckin()">Abbrechen</button>
        <button type="button" class="md-filled-btn" onclick="checkinUi.loadedFromEntry=false;submitDailyCheckin()">
          <span class="material-symbols-rounded" style="font-size: 18px;">auto_awesome</span>
          <span>${hasPlan ? 'Plan neu erstellen' : 'Training zusammenstellen (+25 XP)'}</span>
        </button>
      </div>`;
    return;
  }

  if (!hasPlan) return;
  const plan = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle);
  const done = new Set(entry.done || []);
  const place = CHECKIN_PLACES.find(p => p.key === entry.place) || CHECKIN_PLACES[0];
  let t = 0;
  let balls = 0;
  // v4.130.0: die erste offene Übung steht im Fokus – ausgeklappt, mit „Erledigt – weiter“
  const curIdx = plan.blocks.findIndex((_, i) => !done.has(i));
  const nextIdx = curIdx < 0 ? -1 : plan.blocks.findIndex((_, i) => i > curIdx && !done.has(i));
  const curHead = (i) => `<div class="ck-cur-head"><span class="ck-cur-kicker">Jetzt · Übung ${i + 1} von ${plan.blocks.length}</span></div>`;
  const curDone = (i) => `<button type="button" class="md-filled-btn ck-cur-done" onclick="toggleCheckinBlockDone(${i}, event)">
      <span class="material-symbols-rounded" style="font-size: 20px;" aria-hidden="true">check</span>
      <span>${nextIdx < 0 ? 'Erledigt – Training abschließen' : 'Erledigt – nächste Übung'}</span>
    </button>`;
  const rows = plan.blocks.map((b, i) => {
    const start = t;
    t += b.min;
    const isCur = i === curIdx;
    const isOpen = checkinUi.open === i || isCur;
    const isDone = done.has(i);
    if (b.type === 'warmup') {
      return `
        <div class="ck-step ${isDone ? 'done' : ''} ${isOpen ? 'open' : ''} ${isCur ? 'cur' : ''}" ${isCur ? '' : `onclick="toggleCheckinStep(${i})"`}>
          <div class="ck-time">${start}–${t}′</div>
          <div class="ck-body">
            ${isCur ? curHead(i) : ''}
            <div class="ck-title">${b.title}</div>
            <div class="ck-meta">${b.meta || 'Aufwärmen'} · ${b.min} Min.</div>
            ${isOpen ? `<ol class="ck-detail">${b.steps.map(s => `<li>${s}</li>`).join('')}</ol>
            ${typeof setupCheckHtml === 'function' && setupCheckFitsPlace(entry.place) ? setupCheckHtml(true) : ''}
            ${b.gear && b.gear.length ? `<div class="ck-info"><strong>Material:</strong> ${mergeGear(b.gear).map(k => GOLF_GEAR[k].label).join(', ')}</div>` : ''}
            ${b.key && GOLF_WARMUPS[b.key] && GOLF_WARMUPS[b.key].videoId ? `<button type="button" class="md-tonal-btn ck-video" onclick="openGolfWarmupVideo('${b.key}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` : ''}
          </div>
          <button type="button" class="ck-check" onclick="toggleCheckinBlockDone(${i}, event)" aria-label="Erledigt"><span class="material-symbols-rounded ${isDone ? 'filled' : ''}">${isDone ? 'check_circle' : 'radio_button_unchecked'}</span></button>
          ${isCur ? curDone(i) : ''}
        </div>`;
    }
    const d = TRAINING_DRILLS.find(x => x.id === b.id);
    if (!d) return '';
    if (!b.repeat) balls += drillBalls(d);
    const tag = b.finisher ? '<span class="ck-tag">Abschluss-Test</span>' : b.repeat ? '<span class="ck-tag">2. Runde</span>' : b.extra ? '<span class="ck-tag">Ergänzung</span>' : '';
    return `
      <div class="ck-step ${isDone ? 'done' : ''} ${isOpen ? 'open' : ''} ${isCur ? 'cur' : ''}" ${isCur ? '' : `onclick="toggleCheckinStep(${i})"`}>
        <div class="ck-time">${start}–${t}′</div>
        <div class="ck-body">
          ${isCur ? curHead(i) : ''}
          <div class="ck-title">${d.title} ${tag}</div>
          <div class="ck-meta">${d.disciplineLabel} · ${b.repeat ? `${b.min} Min.` : d.durationBalls}</div>
          ${isOpen ? `
            <ol class="ck-detail">${d.steps.map(s => `<li>${s}</li>`).join('')}</ol>
            <div class="ck-info"><strong>Material:</strong> ${d.setupMaterial}</div>
            <div class="ck-info"><strong>Ziel:</strong> ${d.successGoal}</div>
            ${typeof drillMetronomeHtml === 'function' ? drillMetronomeHtml(d) : ''}
            ${d.videoId ? `<button type="button" class="md-tonal-btn ck-video" onclick="openCheckinDrillVideo('${d.id}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` : ''}
        </div>
        <button type="button" class="ck-check" onclick="toggleCheckinBlockDone(${i}, event)" aria-label="Erledigt"><span class="material-symbols-rounded ${isDone ? 'filled' : ''}">${isDone ? 'check_circle' : 'radio_button_unchecked'}</span></button>
          ${isCur ? curDone(i) : ''}
      </div>`;
  });
  // Erledigte zusammengefasst (aufklappbar), dann die aktuelle Übung, dann „Danach“
  const doneIdx = plan.blocks.map((_, i) => i).filter(i => done.has(i));
  const upcoming = plan.blocks.map((_, i) => i).filter(i => !done.has(i) && i !== curIdx);
  const groupedRows = curIdx < 0 ? rows.join('') : `
    ${doneIdx.length ? `<button type="button" class="ck-done-toggle" onclick="checkinUi.showDone = !checkinUi.showDone; renderDailyCheckinCard()" aria-expanded="${!!checkinUi.showDone}">
      <span class="material-symbols-rounded filled" aria-hidden="true">check_circle</span>
      <span>${doneIdx.length} ${doneIdx.length === 1 ? 'Übung' : 'Übungen'} erledigt</span>
      <span class="material-symbols-rounded" aria-hidden="true">${checkinUi.showDone ? 'expand_less' : 'expand_more'}</span>
    </button>
    ${checkinUi.showDone ? doneIdx.map(i => rows[i]).join('') : ''}` : ''}
    ${rows[curIdx]}
    ${upcoming.length ? `<div class="ck-next-label">Danach</div>${upcoming.map(i => rows[i]).join('')}` : ''}`;
  const doneCount = plan.blocks.filter((_, i) => done.has(i)).length;
  const pct = Math.round((doneCount / Math.max(1, plan.blocks.length)) * 100);

  card.innerHTML = header + `
    <div class="ck-summary">
      <div><strong>${checkinFocusLabel(entry.focusKeys)}</strong> · ${t} Min. · ${place.label}${balls ? ` · ca. ${balls} Bälle` : ''}</div>
      <div class="ck-progress"><div class="ck-progress-fill" style="width: ${pct}%;"></div></div>
      <div class="ck-progress-label">${doneCount} von ${plan.blocks.length} Blöcken erledigt${doneCount === plan.blocks.length ? ' – starkes Training! 💪' : ''}</div>
      ${checkinTimerRowHtml(entry, doneCount === plan.blocks.length)}
    </div>
    ${typeof coachTrainingTipHtml === 'function' ? coachTrainingTipHtml(entry, plan) : ''}
    ${plan.notes.map(n => `<div class="ck-note">${n}</div>`).join('')}
    <div class="ck-steps">${groupedRows}</div>
    <div class="ck-actions">
      <button type="button" class="md-text-btn" onclick="editDailyCheckin()"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Anpassen</span></button>
      <button type="button" class="md-tonal-btn" onclick="reshuffleTodayPlan()"><span class="material-symbols-rounded" style="font-size: 18px;">shuffle</span><span>Neu mischen</span></button>
    </div>
    ${doneCount < plan.blocks.length ? `<button type="button" class="md-text-btn ck-cancel" onclick="cancelTodayCheckin()"><span class="material-symbols-rounded" style="font-size: 18px;">close</span><span>Training abbrechen</span></button>` : ''}
    ${typeof coachTrainingOffHtml === 'function' ? coachTrainingOffHtml() : ''}`;
}
