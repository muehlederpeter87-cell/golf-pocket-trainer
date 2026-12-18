/* Golf Pocket Trainer – Warm-up mit Timer, Drills (Range, Platz, Indoor).
   Klassisches Skript (global), geladen vor js/app.js. */

/* ========================================================================
   AUFWÄRMEN: Ton und Vibration beim Phasenwechsel
   v4.239.0: Die eigene Warm-up-Seite mit Countdown ist weg – Aufwärmen läuft als Training im
   Start-Fenster (js/start-sheet.js) mit dem gemeinsamen Trainings-Timer. Hier bleiben nur die Signale.
   ======================================================================== */
function formatSecondsMMSS(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

let warmupAudioCtx = null;
let warmupSignalOn = true;
try { warmupSignalOn = localStorage.getItem('gpt-warmup-signal') !== 'off'; } catch (e) { /* ohne Storage: Standard an */ }

function toggleWarmupSignal() {
  warmupSignalOn = !warmupSignalOn;
  try { localStorage.setItem('gpt-warmup-signal', warmupSignalOn ? 'on' : 'off'); } catch (e) { /* ignorieren */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
  if (warmupSignalOn) { unlockWarmupAudio(); playWarmupSignal('soon'); }
}

function unlockWarmupAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!warmupAudioCtx) warmupAudioCtx = new Ctx();
    if (warmupAudioCtx.state === 'suspended') warmupAudioCtx.resume();
  } catch (e) { warmupAudioCtx = null; }
}

// type: 'soon' (30 s vor Phasenende), 'phase' (neue Phase), 'done' (Warm-up fertig)
function playWarmupSignal(type) {
  if (!warmupSignalOn) return;
  const pattern = type === 'done' ? [300, 120, 300, 120, 500] : type === 'phase' ? [220, 100, 220] : [120];
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignorieren */ }
  if (!warmupAudioCtx) return;
  try {
    const tones = type === 'done' ? [660, 880, 1046] : type === 'phase' ? [660, 880] : [880];
    const t0 = warmupAudioCtx.currentTime;
    tones.forEach((freq, i) => {
      const osc = warmupAudioCtx.createOscillator();
      const gain = warmupAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t0 + i * 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain).connect(warmupAudioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch (e) { /* ignorieren */ }
}

/* ========================================================================
   TAB 3: TRAINING & DRILLS (RANGE + WARM-UP + WINTER INDOOR)
   ======================================================================== */
// Rubriken der Drills-Seite (v4.83.0): „Alle“ zuerst, dann die Themen aus data/drills.js
const DRILL_FILTERS = [
  { key: 'all', label: 'Alle', heading: 'Alle Drills' },
  ...DRILL_TOPICS.map(t => ({ key: t.key, label: t.label, heading: t.heading }))
];
let currentDrillPlace = 'any';

// Alte Rubrik-Schlüssel (Schlagtechnik, Rundenstatistik, Warm-up) auf die neuen Themen abbilden
const DRILL_FILTER_ALIASES = { driver: 'tee', irons: 'approach', shaping: 'approach', wedges: 'short', warmup: 'course', indoor: 'all' };

function drillTopicOf(key) {
  return DRILL_TOPICS.find(t => t.key === key) || null;
}

function drillPlaceLabel(d) {
  const ps = drillPlaces(d);
  return DRILL_PLACES.filter(p => ps.includes(p.key)).map(p => p.label).join(' · ');
}

// Drills der aktuellen Rubrik und des gewählten Orts
function filteredDrills(topic = currentTrainingFilter, place = currentDrillPlace) {
  return TRAINING_DRILLS.filter(d => (topic === 'all' || d.topic === topic) && (place === 'any' || drillPlaces(d).includes(place)));
}

// Schwächster Bereich laut Performance (aus den Runden), sonst null
function drillPerformanceTip() {
  try {
    const { res, areas } = calTrainingSuggestion();
    if (res.basis === 'training' || !res.primary) return null;
    const area = areas.find(a => a.key === res.primary.key);
    return area ? { key: area.key, label: area.label, why: area.valueTxt } : null;
  } catch (e) { return null; }
}

// v4.142.0: der größte Hebel als Nachricht vom Coach (grüne Sprechblase wie beim Tagestipp)
function drillCoachTipHtml(tip) {
  return coachSaysHtml('Dein größter Hebel', `
      <p>Am meisten holst du gerade ${tip.key === 'approach' ? 'bei der' : 'beim'} <strong>${escRound(tip.label)}</strong>${tip.why ? ` (${escRound(tip.why)})` : ''}. Nimm dir heute einen Drill daraus vor.</p>
      <div class="coach-bubble-btns">
        <button type="button" class="md-filled-btn" onclick="setTrainingFilter('${tip.key}')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">filter_list</span><span>${escRound(tip.label)}-Drills zeigen</span></button>
      </div>`, 'drill-coach-tip');
}

function setTrainingFilter(filterKey) {
  const key = DRILL_FILTER_ALIASES[filterKey] || filterKey;
  currentTrainingFilter = DRILL_FILTERS.some(f => f.key === key) ? key : 'all';
  renderDrillsView();
}

function setDrillPlace(placeKey) {
  currentDrillPlace = DRILL_PLACES.some(p => p.key === placeKey) ? placeKey : 'any';
  renderDrillsView();
}

// Hilfe-Knopf (v4.102.0): nur ein ?-Symbol, Zustand über aria-expanded und Beschriftung
function setDrillsGuideButton(open) {
  const btn = document.getElementById('btnDrillsGuide');
  if (!btn) return;
  const label = open ? 'Anleitung ausblenden' : 'So trainierst du effektiv';
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.classList.toggle('on', open);
}

function toggleDrillsGuideBox() {
  const box = document.getElementById('drillsHowToGuideBox');
  if (!box) return;
  const hidden = box.classList.toggle('hidden');
  setDrillsGuideButton(!hidden);
}

function openDrillVideo(drillId) {
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  if (d && d.videoId) openVideoModal(d.videoId, d.videoTitle, d.disciplineLabel, d.videoChannel);
}

function openChallengeVideo(sessionNum) {
  const sess = getChallengeSessions().find(x => x.sessionNum === sessionNum);
  if (!sess) return;
  const meta = TRAINING_DRILLS.find(d => d.videoId === sess.videoId);
  openVideoModal(sess.videoId, meta ? meta.videoTitle : sess.focus, `${challengeDisplayName()} · Tag ${sess.day}`, meta ? meta.videoChannel : 'YouTube');
}

// Trägt das heutige Training eines Drills ein (eine Wiederholung pro Tag zählt).
function logDrillRepToday(drillId) {
  const today = localDateKey();
  if (hasRepOn('drill', drillId, today)) return 0;
  const d = TRAINING_DRILLS.find(x => x.id === drillId);
  return withXpFeedback(() => {
    addRep('drill', drillId, today);
    const reps = repDates('drill', drillId).length;
    recordActivityEvent(
      `drill-${drillId}@${today}`,
      'drill',
      d ? d.title : 'Trainings-Drill',
      d ? `${d.disciplineLabel} · ${reps}. Trainingstag` : `${reps}. Trainingstag`,
      12
    );
  }, () => {
    const m = drillMastery(drillId);
    const tierNow = DRILL_MASTERY_TIERS.find(t => t.days === m.reps);
    if (tierNow) return `${tierNow.icon} ${tierNow.label} erreicht!`;
    return m.next ? `${m.reps}. Trainingstag · noch ${m.toNext} bis ${m.next.icon} ${m.next.label}` : `${m.reps}. Trainingstag`;
  });
}

function toggleDrillCompleted(drillId) {
  const today = localDateKey();
  if (hasRepOn('drill', drillId, today)) {
    removeRep('drill', drillId, today);
    removeActivityEvent(`drill-${drillId}@${today}`);
    showToast('Heutiges Training zurückgenommen.', 2500);
  } else {
    logDrillRepToday(drillId);
  }
  savePersistedState();
  renderDrillsView();
}

// Bestätigung vor dem Löschen von Fortschritt
function confirmReset(what) {
  const note = typeof accountSyncNote === 'function' ? accountSyncNote() : '';
  return window.confirm(`${what} wirklich zurücksetzen?\n\nDas kann nicht rückgängig gemacht werden. Tipp: Sichere vorher deine Daten unter Menü ⋮ → Einstellungen → „Daten & Backup“.${note}`);
}

function resetCompletedDrills() {
  if (!confirmReset('Den Fortschritt aller Drills (Trainingstage, Stufen und XP)')) return;
  TRAINING_DRILLS.forEach(d => {
    clearReps('drill', d.id);
    removeActivityEventsFor(`drill-${d.id}`);
  });
  savePersistedState();
  renderDrillsView();
}

function renderDrillsView() {
  if (!DRILL_FILTERS.some(f => f.key === currentTrainingFilter)) currentTrainingFilter = DRILL_FILTER_ALIASES[currentTrainingFilter] || 'all';
  const meta = DRILL_FILTERS.find(f => f.key === currentTrainingFilter) || DRILL_FILTERS[0];
  const place = DRILL_PLACES.find(p => p.key === currentDrillPlace) || DRILL_PLACES[0];
  const filtered = filteredDrills();
  const badgeEl = document.getElementById('drillsHeaderBadge');
  const titleEl = document.getElementById('drillsHeaderTitle');
  const todayCount = filtered.filter(d => hasRepOn('drill', d.id)).length;
  // v4.207.0: „Heute trainiert“ als kurzer Zusatz statt Balken über alle Übungen
  if (badgeEl) badgeEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'Übung' : 'Übungen'}${currentDrillPlace === 'any' ? '' : ` · ${place.label}`}${todayCount ? ` · heute ${todayCount} trainiert` : ''}`;
  if (titleEl) titleEl.textContent = meta.heading;

  // Filter als zwei Auswahlfelder (v4.102.0): Thema und Ort, darunter heutiger Fortschritt und Performance-Tipp
  const pillsEl = document.getElementById('trainingFilterPills');
  if (pillsEl) {
    const field = (id, label, value, onchange, options) => `
      <label class="drill-select" for="${id}">
        <span class="drill-select-text"><small>${label}</small><b>${escRound(value)}</b></span>
        <span class="material-symbols-rounded" aria-hidden="true">expand_more</span>
        <select id="${id}" onchange="${onchange}">${options}</select>
      </label>`;
    const topicOpts = DRILL_FILTERS.map(f => `<option value="${f.key}"${f.key === currentTrainingFilter ? ' selected' : ''}>${escRound(f.label)} (${filteredDrills(f.key).length})</option>`).join('');
    const placeOpts = DRILL_PLACES.map(p => `<option value="${p.key}"${p.key === currentDrillPlace ? ' selected' : ''}>${escRound(p.label)} (${p.key === 'course' && typeof COURSE_DRILLS !== 'undefined' ? COURSE_DRILLS.length : filteredDrills(currentTrainingFilter, p.key).length})</option>`).join('');
    const tip = drillPerformanceTip();
    // Der Coach-Hinweis nur, wenn gefiltert ist – ungefiltert sagt „Für dich empfohlen“ oben dasselbe
    const filteredView = currentTrainingFilter !== 'all' || currentDrillPlace !== 'any';
    pillsEl.innerHTML = `
      <div class="drill-selects">
        ${field('drillTopicSelect', 'Thema', meta.label, 'setTrainingFilter(this.value)', topicOpts)}
        ${field('drillPlaceSelect', 'Ort', place.label, 'setDrillPlace(this.value)', placeOpts)}
      </div>
      ${tip && filteredView && tip.key !== currentTrainingFilter ? drillCoachTipHtml(tip) : ''}`;
  }

  const grid = document.getElementById('drillsGrid');
  if (!grid) return;

  // v4.223.0: Ort „Platz“ – die Platz-Drills für die Trainingsrunde (js/course-training.js)
  if (currentDrillPlace === 'course' && typeof ctDrillsPageHtml === 'function') {
    const n = typeof COURSE_DRILLS !== 'undefined' ? COURSE_DRILLS.length : 0;
    if (badgeEl) badgeEl.textContent = `${n} Aufgaben · Platz`;
    const forYou = document.getElementById('drillsForYou');
    if (forYou) { forYou.classList.add('hidden'); forYou.innerHTML = ''; }
    grid.innerHTML = ctDrillsPageHtml();
    return;
  }

  // Fitness (v4.79.0): Hinweis zu Aufbau und Sicherheit über den Übungen
  const fitnessNote = currentTrainingFilter === 'fitness' ? `
    <article class="md-home-card fit-note">
      <div class="md-chal-note"><span class="material-symbols-rounded">fitness_center</span><span><strong>2–3× pro Woche, ca. 30 Minuten:</strong> erst Beweglichkeit, dann Kraft, dann Stabilität. Die Videos dazu stammen vom Deutschen Golf Verband (Reihen „Golf&amp;Fitness“ und „Golf&amp;Gesundheit“) – schau sie dir vor der ersten Übung an.</span></div>
      <div class="md-chal-note"><span class="material-symbols-rounded">directions_run</span><span><strong>Ausdauer am Laufband:</strong> 1–2× pro Woche, unter Ort „Fitnessstudio“. Sie hält dich auf den letzten Löchern frisch und hilft, vor dem Schlag ruhig zu werden.</span></div>
      <div class="md-chal-note"><span class="material-symbols-rounded">health_and_safety</span><span>Langsam steigern und bei Schmerzen abbrechen. Hast du Beschwerden an Rücken, Schulter oder Gelenken, sprich vorher mit Arzt oder Physiotherapeut.</span></div>
    </article>` : '';

  const emptyNote = filtered.length ? '' : `
    <article class="md-home-card"><p class="sc-hint" style="margin: 0;">Für „${meta.label}“ gibt es am Ort „${place.label}“ keine Übungen. <button type="button" class="md-text-btn" onclick="setDrillPlace('any')">Alle Orte zeigen</button></p></article>`;

  // v4.160.0: ungefiltert oben drei Drills „Für dich empfohlen“ und nur die ersten Drills der Liste,
  // der Rest kommt mit „Alle zeigen“ – vorher war die Seite rund 24 Bildschirme lang
  const unfiltered = currentTrainingFilter === 'all' && currentDrillPlace === 'any';
  const picks = unfiltered ? drillPicksForYouNow() : [];
  const forYouEl = document.getElementById('drillsForYou');
  if (forYouEl) {
    forYouEl.classList.toggle('hidden', !picks.length);
    forYouEl.innerHTML = picks.length ? `
    <section class="drill-foryou" aria-labelledby="drillForYouTitle">
      <div class="drill-foryou-head">
        <span class="material-symbols-rounded filled" aria-hidden="true">recommend</span>
        <div><h3 id="drillForYouTitle" class="font-display">Für dich empfohlen</h3><p>${escRound(drillPicksReason())}</p></div>
      </div>
      ${picks.map(d => drillCardHtml(d, false)).join('')}
    </section>` : '';
  }
  const capped = unfiltered && !drillsShowAll && filtered.length > DRILLS_PREVIEW_COUNT;
  const shown = capped ? filtered.slice(0, DRILLS_PREVIEW_COUNT) : filtered;
  const moreBtn = capped ? `
    <button type="button" class="md-tonal-btn drill-show-all" onclick="showAllDrills()">
      <span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">expand_more</span>
      <span>Alle ${filtered.length} Drills zeigen</span>
    </button>
    <p class="drill-show-all-hint">Oder oben nach Thema und Ort filtern.</p>` : '';

  const courseTeaser = unfiltered && typeof ctDrillsTeaserHtml === 'function' ? ctDrillsTeaserHtml() : '';
  grid.innerHTML = courseTeaser + fitnessNote + emptyNote + shown.map(d => drillCardHtml(d)).join('') + moreBtn;
}

let drillsShowAll = false;

function showAllDrills() {
  drillsShowAll = true;
  renderDrillsView();
}

// Ziele und Spielstärke aus der Tour, größter Hebel aus den Runden
function drillPicksContext() {
  const prof = typeof userProfile === 'object' && userProfile ? userProfile : {};
  const tip = drillPerformanceTip();
  // Nur Tage vor heute zählen: so bleibt die Empfehlung den Tag über gleich, auch nach dem Training
  const today = localDateKey();
  const reps = {};
  TRAINING_DRILLS.forEach(d => { reps[d.id] = repDates('drill', d.id).filter(k => k < today).length; });
  return {
    tipKey: tip ? tip.key : '',
    tipLabel: tip ? tip.label : '',
    level: prof.lvl || '',
    goals: Array.isArray(prof.why) ? prof.why : [],
    month: new Date().getMonth() + 1,
    placesOf: drillPlaces,
    reps
  };
}

function drillPicksForYouNow() {
  return drillPicksForYou(TRAINING_DRILLS, drillPicksContext());
}

function drillPicksReason() {
  const c = drillPicksContext();
  if (c.tipKey) return `Dort holst du laut deinen Runden am meisten: ${c.tipLabel}.`;
  if (c.level === 'new' || c.goals.includes('pr')) return 'Für den Anfang: Grundlagen, Putten und Kurzspiel.';
  if (drillPickIsWinter(c.month)) return 'Passend zur Jahreszeit – möglichst für zuhause.';
  return 'Putten und Kurzspiel bringen am schnellsten Schläge.';
}

// Eine Drill-Karte (kompakt, v4.141.0); auch für „Für dich empfohlen“ (v4.160.0)
function drillCardHtml(d, withId = true) {
  const isDone = hasRepOn('drill', d.id);
  const m = drillMastery(d.id);
  const gain = isDone ? 0 : drillGainIfLoggedToday(d.id);
  const due = !isDone && m.last && daysBetweenKeys(m.last, localDateKey()) >= XP_RULES.consistencyWindowDays;
  const tierPill = m.tier
    ? `<span class="md-rep-tier tier-${m.tier.key}">${m.tier.icon} ${m.tier.label}</span>`
    : `<span class="md-rep-tier">${m.reps ? 'Im Aufbau' : 'Neu'}</span>`;
  const lastLabel = m.last ? `zuletzt ${relativeDayLabel(m.last)}` : 'noch nicht trainiert';
  const nextLabel = m.next
    ? `Noch ${m.toNext} ${m.toNext === 1 ? 'Trainingstag' : 'Trainingstage'} bis ${m.next.icon} ${m.next.label}`
    : 'Gold erreicht – halte das Niveau mit regelmäßigen Wiederholungen';
  // v4.141.0: kompakt – Details, Video und Start im Start-Fenster
  // v4.207.0: eine Zeile pro Drill, ganz antippbar; Fortschrittsbalken erst ab dem ersten Trainingstag
  const placeIcon = drillPlaces(d).includes('home') ? 'home' : drillPlaces(d).includes('gym') ? 'fitness_center' : drillPlaces(d).includes('green') && !drillPlaces(d).includes('range') ? 'flag' : 'sports_golf';
  const label = `${d.title.replace(/"/g, '&quot;')} öffnen${isDone ? ', heute trainiert' : `, +${gain} XP`}`;
  return `
    <article ${withId ? `id="drillcard-${d.id}" ` : ''}class="md-drill-card drill-compact ${isDone ? 'completed' : ''}">
      <button type="button" class="drill-c-main" onclick="openStartSheet('drill', '${d.id}')" aria-label="${label}">
        <span class="md-drill-thumb drill-c-thumb" aria-hidden="true">
          <img src="https://i.ytimg.com/vi/${d.videoId}/mqdefault.jpg" alt="" loading="lazy" onerror="this.onerror=null;this.src=THUMB_FALLBACK" />
        </span>
        <span class="drill-c-text">
          <span class="drill-c-meta"><span class="material-symbols-rounded" aria-hidden="true">${placeIcon}</span>${d.disciplineLabel} · ${escRound((String(d.durationBalls).match(/ca\.\s*\d+\s*Min\./) || [d.durationBalls])[0])}</span>
          <span class="drill-c-title font-display">${d.title}</span>
          <span class="drill-c-rep">${tierPill}<span>${m.reps ? `${m.reps}× · ${lastLabel}` : `+${gain} XP`}</span>${due ? '<span class="md-rep-due">Wieder fällig</span>' : ''}</span>
          ${m.reps ? `<span class="md-rep-track drill-c-track" title="${nextLabel}"><span class="md-rep-fill" style="width: ${m.pct}%;"></span></span>` : ''}
        </span>
        <span class="material-symbols-rounded drill-c-go${isDone ? ' done filled' : ''}" aria-hidden="true">${isDone ? 'check_circle' : 'play_circle'}</span>
      </button>
    </article>
  `;
}

