/* Golf Pocket Trainer – Tour beim ersten Start (v4.148.0).
   Erklärt in wenigen Schritten, wofür die App da ist, fragt kurz nach Ziel, Spielstärke und Name
   und schlägt danach genau einen ersten Schritt vor. Die Antworten liegen im Profil (why, lvl, tour).
   Klassisches Skript (global), geladen vor js/app.js. Die reinen Funktionen oben sind getestet. */

const TOUR_GOALS = [
  { key: 'train', icon: 'fitness_center', label: 'Gezielt trainieren', sub: 'Ein Plan für Range, Übungsgrün oder Zuhause' },
  { key: 'play', icon: 'golf_course', label: 'Runden mitschreiben', sub: 'Loch für Loch scoren, mit GPS-Entfernungen' },
  { key: 'tech', icon: 'videocam', label: 'Technik verbessern', sub: 'Drills, Schlagtechnik und Schwung-Video' },
  { key: 'hcp', icon: 'trending_down', label: 'Handicap senken', sub: 'Sehen, wo du Schläge verlierst' },
  { key: 'pr', icon: 'school', label: 'Platzreife schaffen', sub: 'Schritt für Schritt aufs Spiel vorbereitet' }
];

const TOUR_LEVELS = [
  { key: 'new', icon: 'eco', label: 'Ich fange gerade an', sub: 'Noch keine Platzreife' },
  { key: 'pr', icon: 'flag', label: 'Platzreife, noch kein Handicap', sub: 'Ich spiele schon auf dem Platz' },
  { key: 'hcp', icon: 'leaderboard', label: 'Ich habe ein Handicap', sub: 'Trag es ein, dann passen die Vorschläge' }
];

/* ---------- Reine Funktionen (ohne DOM, getestet) ---------- */

function tourCleanGoals(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(k => TOUR_GOALS.some(g => g.key === k)))];
}

function tourCleanLevel(raw) {
  return TOUR_LEVELS.some(l => l.key === raw) ? raw : '';
}

// Tour nur für wirklich neue Nutzer: noch nie gemacht und noch nichts in der App
function tourShouldShow(s) {
  if (!s || s.tourDone) return false;
  return !s.hasName && !s.rounds && !s.activity && !s.checkins;
}

/* Genau ein erster Schritt. Anfänger und „Platzreife“ gehen auf die Challenge, sonst entscheidet
   das zuerst gewählte Ziel. „Handicap senken“ braucht zuerst eine Runde, sonst gibt es nichts auszuwerten. */
function tourFirstStep(goals, level) {
  const g = tourCleanGoals(goals);
  if (level === 'new' || g.includes('pr')) {
    return { key: 'platzreife', icon: 'school', title: 'Challenge „Weg zur Platzreife“', text: '14 Tage, 3 Einheiten pro Woche: Griff, Setup, Putten und Chippen – mit Test am Anfang und am Ende.', btn: 'Challenge ansehen' };
  }
  const first = g[0] || 'train';
  if (first === 'play' || first === 'hcp') {
    return { key: 'round', icon: 'golf_course', title: 'Deine erste Runde scoren', text: 'Platz wählen und Loch für Loch eintragen. Danach zeigt dir die Auswertung, wo du die meisten Schläge liegen lässt.', btn: 'Runde starten' };
  }
  if (first === 'tech') {
    return { key: 'drills', icon: 'sports_golf', title: 'Drills für deine Technik', text: 'Übungen mit Video, Material und klarem Ziel – sortiert nach Abschlag, Annäherung, Kurzspiel und Putten.', btn: 'Drills ansehen' };
  }
  return { key: 'train', icon: 'bolt', title: 'Dein erstes Training', text: 'Fokus, Ort und Dauer wählen – der Plan steht sofort, mit Timer und Übung für Übung.', btn: 'Training zusammenstellen' };
}

// Welche Bereiche der Leiste unten zu den Zielen passen
const TOUR_AREAS = [
  { key: 'plans', icon: 'event_note', label: 'Plans', text: 'Heute, Kalender und Challenges – was als Nächstes dran ist.', goals: ['train', 'pr'] },
  { key: 'drills', icon: 'fitness_center', label: 'Drills', text: 'Übungen, Schlagtechnik und Schwung-Video.', goals: ['tech', 'train', 'pr'] },
  { key: 'activity', icon: 'history', label: 'Activity', text: 'Alles, was du trainiert und gespielt hast.', goals: [] },
  { key: 'performance', icon: 'insights', label: 'Performance', text: 'Statistik, Trends und Handicap – sobald du Runden hast.', goals: ['hcp'] },
  { key: 'play', icon: 'golf_course', label: 'Play', text: 'Runde scoren, Warm-up und Plätze.', goals: ['play', 'hcp'] }
];

function tourAreasFor(goals) {
  const g = tourCleanGoals(goals);
  return TOUR_AREAS.map(a => ({ ...a, mine: a.goals.some(k => g.includes(k)) }));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TOUR_GOALS, TOUR_LEVELS, tourCleanGoals, tourCleanLevel, tourShouldShow, tourFirstStep, tourAreasFor };
}

/* ---------- App-Teil ---------- */

const TOUR_STEPS = 5;
const tourUi = { step: 0, goals: [], level: '', hcp: '', name: '' };

function maybeStartTour() {
  const show = tourShouldShow({
    tourDone: !!userProfile.tour,
    hasName: hasProfile(),
    rounds: scoredRounds.length,
    activity: activityLog.length,
    checkins: Object.keys(dailyCheckins).length
  });
  if (show) openTour();
  return show;
}

// Auch aus dem Menü: mit den bisherigen Antworten
function openTour() {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  tourUi.step = 0;
  tourUi.goals = tourCleanGoals(userProfile.why);
  tourUi.level = tourCleanLevel(userProfile.lvl) || (userHcp === 'none' ? 'pr' : typeof userHcp === 'number' ? 'hcp' : '');
  tourUi.hcp = typeof userHcp === 'number' ? formatHcp(userHcp) : '';
  tourUi.name = userProfile.n || '';
  renderTour();
  document.getElementById('tourModal')?.classList.add('open');
}

function tourEsc(v) {
  return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function tourToggleGoal(key) {
  tourUi.goals = tourUi.goals.includes(key) ? tourUi.goals.filter(k => k !== key) : [...tourUi.goals, key];
  renderTour();
}

function tourSetLevel(key) {
  tourUi.level = key;
  renderTour();
  if (key === 'hcp') requestAnimationFrame(() => document.getElementById('tourHcpInput')?.focus());
}

// Eingaben übernehmen, ohne neu zu zeichnen (Fokus bleibt)
function tourInput(field, value) { tourUi[field] = value; }

function tourCanGoOn() {
  if (tourUi.step === 1) return tourUi.goals.length > 0;
  if (tourUi.step === 2) {
    if (!tourUi.level) return false;
    if (tourUi.level === 'hcp') return tourUi.hcp.trim() === '' || parseHcpInput(tourUi.hcp) !== null;
  }
  return true;
}

function tourNext() {
  if (!tourCanGoOn()) {
    if (tourUi.step === 2 && tourUi.level === 'hcp') showToast('Bitte ein Handicap zwischen +10 und 54 eingeben – oder leer lassen.', 2800);
    return;
  }
  if (tourUi.step === 3) tourSave();
  tourUi.step = Math.min(TOUR_STEPS - 1, tourUi.step + 1);
  renderTour();
  document.querySelector('#tourModal .md-dialog-body')?.scrollTo(0, 0);
}

function tourBack() {
  tourUi.step = Math.max(0, tourUi.step - 1);
  renderTour();
}

// Antworten ins Profil (und Handicap) schreiben
function tourSave() {
  userProfile.why = tourCleanGoals(tourUi.goals);
  userProfile.lvl = tourCleanLevel(tourUi.level);
  userProfile.tour = localDateKey();
  const name = profileCleanText(tourUi.name, 24);
  if (name) userProfile.n = name;
  if (tourUi.level === 'new' || tourUi.level === 'pr') userHcp = 'none';
  else if (tourUi.level === 'hcp') {
    const h = parseHcpInput(tourUi.hcp);
    if (h !== null) userHcp = h;
    else if (userHcp === 'none') userHcp = null;
  }
  if (typeof challengePromoOffset !== 'undefined') challengePromoOffset = 0;
  // Ohne Namen nicht gleich wieder mit der Profil-Karte kommen
  if (!userProfile.n) { userProfile.skip = true; userProfile.snz = setupSnoozeUntil(localDateKey()); }
  saveProfile();
  if (typeof refreshHcpViews === 'function') refreshHcpViews();
}

// Überspringen: nicht wieder fragen, Tour bleibt im Menü
function skipTour() {
  if (!userProfile.tour) {
    userProfile.tour = localDateKey();
    savePersistedState();
  }
  closeTour();
  showToast('Die Tour findest du jederzeit im Menü ⋮ unter „App-Tour“.', 3200);
}

function closeTour() {
  document.getElementById('tourModal')?.classList.remove('open');
  if (typeof renderStatsView === 'function' && currentMainTab === 'stats') renderStatsView();
}

function tourStartFirstStep() {
  const step = tourFirstStep(tourUi.goals, tourUi.level);
  closeTour();
  if (step.key === 'platzreife') startPromoChallenge('platzreife');
  else if (step.key === 'round') switchMainTab('rounds');
  else if (step.key === 'drills') switchMainTab('drills');
  else openSpontanSheet();
}

function tourOptionHtml(sel, onclick, icon, label, sub, multi) {
  return `<button type="button" class="tour-opt ${sel ? 'selected' : ''}" onclick="${onclick}" ${multi ? `role="checkbox" aria-checked="${sel}"` : `role="radio" aria-checked="${sel}"`}>
      <span class="tour-opt-icon material-symbols-rounded ${sel ? 'filled' : ''}" aria-hidden="true">${icon}</span>
      <span class="tour-opt-text"><strong>${label}</strong><small>${sub}</small></span>
      <span class="tour-opt-check material-symbols-rounded ${sel ? 'filled' : ''}" aria-hidden="true">${sel ? (multi ? 'check_box' : 'radio_button_checked') : (multi ? 'check_box_outline_blank' : 'radio_button_unchecked')}</span>
    </button>`;
}

function renderTour() {
  const body = document.getElementById('tourBody');
  const actions = document.getElementById('tourActions');
  const dots = document.getElementById('tourDots');
  if (!body || !actions) return;
  const s = tourUi.step;
  if (dots) dots.innerHTML = Array.from({ length: TOUR_STEPS }, (_, i) => `<span class="${i === s ? 'cur' : i < s ? 'done' : ''}"></span>`).join('');
  const kicker = document.getElementById('tourKicker');
  if (kicker) kicker.textContent = s === 0 ? 'Willkommen' : s <= 3 ? `Frage ${s} von 3` : 'Los geht’s';

  if (s === 0) {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Dein Golf-Trainer für die Hosentasche</h2>
      <p class="tour-lead">Der Golf Pocket Trainer hilft dir, gezielter zu üben und besser zu spielen – mit Plan statt wahllos Bälle zu schlagen.</p>
      <ul class="tour-points">
        <li><span class="material-symbols-rounded" aria-hidden="true">fitness_center</span><span><strong>Trainieren</strong> – Trainingsplan in Sekunden, Drills mit Video und Challenges über mehrere Wochen.</span></li>
        <li><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span><strong>Spielen</strong> – Runden Loch für Loch scoren, mit GPS-Entfernungen und Mitspielern.</span></li>
        <li><span class="material-symbols-rounded" aria-hidden="true">insights</span><span><strong>Auswerten</strong> – Statistik und Handicap zeigen, wo du die meisten Schläge verlierst.</span></li>
        <li><span class="material-symbols-rounded" aria-hidden="true">sports</span><span><strong>Dein Coach</strong> – sagt dir, was als Nächstes am meisten bringt.</span></li>
      </ul>
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">lock</span>Alles bleibt auf deinem Handy. Kein Konto, keine Anmeldung.</p>
      <p class="tour-lead">Drei kurze Fragen, dann zeige ich dir, wo du anfangen kannst.</p>`;
  } else if (s === 1) {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Was willst du mit der App machen?</h2>
      <p class="tour-lead">Wähle alles, was passt. Das, was dir am wichtigsten ist, zuerst.</p>
      <div class="tour-opts" role="group" aria-labelledby="tourTitle">${TOUR_GOALS.map(g => tourOptionHtml(tourUi.goals.includes(g.key), `tourToggleGoal('${g.key}')`, g.icon, g.label, g.sub, true)).join('')}</div>`;
  } else if (s === 2) {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Wo stehst du gerade?</h2>
      <p class="tour-lead">Damit Trainingspläne, Challenges und Coach zu dir passen.</p>
      <div class="tour-opts" role="radiogroup" aria-labelledby="tourTitle">${TOUR_LEVELS.map(l => tourOptionHtml(tourUi.level === l.key, `tourSetLevel('${l.key}')`, l.icon, l.label, l.sub, false)).join('')}</div>
      ${tourUi.level === 'hcp' ? `<label class="cal-field tour-field"><span>Handicap-Index (freiwillig)</span><input id="tourHcpInput" class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 24,3" value="${tourEsc(tourUi.hcp)}" oninput="tourInput('hcp', this.value)" /></label>` : ''}`;
  } else if (s === 3) {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Wie dürfen wir dich nennen?</h2>
      <p class="tour-lead">Für die Begrüßung und wenn du Ergebnisse teilst. Kannst du auch leer lassen.</p>
      <label class="cal-field tour-field"><span>Vorname</span><input id="tourNameInput" class="sc-input" type="text" maxlength="24" autocomplete="given-name" placeholder="z. B. Anna" value="${tourEsc(tourUi.name)}" oninput="tourInput('name', this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();tourNext();}" /></label>
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">tune</span>Heimatplatz, Abschlag und mehr kannst du später unter „Mein Profil“ ergänzen.</p>`;
  } else {
    const first = tourFirstStep(tourUi.goals, tourUi.level);
    const name = profileFirstName(tourUi.name);
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">${name ? `Alles klar, ${tourEsc(name)}!` : 'Alles klar!'}</h2>
      <div class="tour-first">
        <span class="tour-first-kicker">Dein erster Schritt</span>
        <div class="tour-first-head"><span class="material-symbols-rounded filled" aria-hidden="true">${first.icon}</span><strong class="font-display">${first.title}</strong></div>
        <p>${first.text}</p>
      </div>
      <h3 class="tour-sub">So findest du dich zurecht</h3>
      <p class="tour-lead">Die Leiste unten hat fünf Bereiche. Für dich wichtig sind die markierten – den Rest kannst du entdecken, wenn du so weit bist.</p>
      <ul class="tour-areas">${tourAreasFor(tourUi.goals).map(a => `
        <li class="${a.mine ? 'mine' : ''}"><span class="material-symbols-rounded" aria-hidden="true">${a.icon}</span><span><strong>${a.label}</strong>${a.mine ? '<em>Für dich</em>' : ''}<small>${a.text}</small></span></li>`).join('')}
      </ul>
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">more_vert</span>Regeln, dein Bag, Golffreunde und diese Tour findest du im Menü oben rechts.</p>`;
  }

  if (s === 0) {
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="skipTour()">Überspringen</button>
      <button type="button" class="md-filled-btn" onclick="tourNext()"><span>Los geht’s</span><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_forward</span></button>`;
  } else if (s < TOUR_STEPS - 1) {
    const ok = tourCanGoOn();
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="tourBack()"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_back</span><span>Zurück</span></button>
      <button type="button" class="md-filled-btn" onclick="tourNext()" ${ok ? '' : 'disabled aria-disabled="true"'}><span>Weiter</span><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_forward</span></button>`;
  } else {
    const first = tourFirstStep(tourUi.goals, tourUi.level);
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="closeTour()">Erst umschauen</button>
      <button type="button" class="md-filled-btn" onclick="tourStartFirstStep()"><span>${first.btn}</span><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_forward</span></button>`;
  }
}
