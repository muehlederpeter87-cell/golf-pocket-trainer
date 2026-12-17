/* Golf Pocket Trainer – Tour beim ersten Start (v4.148.0).
   Erklärt in wenigen Schritten, wofür die App da ist, fragt kurz nach Ziel, Spielstärke und Name
   und schlägt danach genau einen ersten Schritt vor. Die Antworten liegen im Profil (why, lvl, tour).
   Klassisches Skript (global), geladen vor js/app.js. Die reinen Funktionen oben sind getestet. */

const TOUR_GOALS = [
  { key: 'train', icon: 'fitness_center', label: 'Gezielt trainieren', sub: 'Ein Plan für Range, Übungsgrün oder Zuhause' },
  { key: 'play', icon: 'golf_course', label: 'Runden mitschreiben', sub: 'Loch für Loch scoren, mit GPS-Entfernungen' },
  { key: 'tech', icon: 'videocam', label: 'Technik verbessern', sub: 'Drills, Schwung-Video und Schlagtechnik' },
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
  { key: 'plans', icon: 'event_note', label: 'Plan', text: 'Heute und Kalender – was als Nächstes dran ist, auch deine Challenge.', goals: ['train', 'pr'] },
  { key: 'drills', icon: 'fitness_center', label: 'Training', text: 'Drills mit Video und deine eigene Schwung-Analyse.', goals: ['tech', 'train', 'pr'] },
  { key: 'activity', icon: 'history', label: 'Verlauf', text: 'Alles, was du trainiert und gespielt hast.', goals: [] },
  { key: 'performance', icon: 'insights', label: 'Statistik', text: 'Deine Zahlen, Trends und Handicap – sobald du Runden hast.', goals: ['hcp'] },
  { key: 'play', icon: 'golf_course', label: 'Spielen', text: 'Runde scoren – mit Warm-up vor dem Abschlag.', goals: ['play', 'hcp'] }
];

function tourAreasFor(goals) {
  const g = tourCleanGoals(goals);
  return TOUR_AREAS.map(a => ({ ...a, mine: a.goals.some(k => g.includes(k)) }));
}

// Ablauf (v4.148.0): Willkommen, die Idee (v4.149.0), fünf Fragen, erster Schritt
const TOUR_STEP_KEYS = ['welcome', 'idea', 'goals', 'level', 'hcp', 'you', 'coach', 'done'];
const TOUR_QUESTIONS = TOUR_STEP_KEYS.filter(k => !['welcome', 'idea', 'done'].includes(k));

// Der Kreislauf der App, im Uhrzeigersinn
const TOUR_LOOP = [
  { icon: 'golf_course', label: 'Spielen', text: 'Du spielst eine Runde und schreibst sie Loch für Loch mit.' },
  { icon: 'insights', label: 'Auswerten', text: 'Die App zeigt dir, wo du die meisten Schläge verlierst.' },
  { icon: 'sports', label: 'Coach plant', text: 'Dein Coach stellt genau dafür ein Training zusammen.' },
  { icon: 'fitness_center', label: 'Trainieren', text: 'Du übst gezielt – und siehst bei der nächsten Runde, ob es gewirkt hat.' }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TOUR_GOALS, TOUR_LEVELS, TOUR_LOOP, TOUR_STEP_KEYS, TOUR_QUESTIONS, tourCleanGoals, tourCleanLevel, tourShouldShow, tourFirstStep, tourAreasFor };
}


/* ---------- App-Teil ---------- */

const tourUi = { step: 0, goals: [], level: '', hcp: '', goal: '', name: '', home: '', av: '', coachName: '', coachAv: '', coachAuto: true };

function tourKey() { return TOUR_STEP_KEYS[tourUi.step]; }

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

// Auch aus dem Menü: mit den bisherigen Antworten und Einstellungen
function openTour() {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  Object.assign(tourUi, {
    step: 0,
    acct: null,
    goals: tourCleanGoals(userProfile.why),
    level: tourCleanLevel(userProfile.lvl) || (userHcp === 'none' ? 'pr' : typeof userHcp === 'number' ? 'hcp' : ''),
    hcp: typeof userHcp === 'number' ? formatHcp(userHcp) : '',
    goal: typeof userProfile.goal === 'number' ? formatHcp(userProfile.goal) : '',
    name: userProfile.n || '',
    home: userProfile.home || '',
    av: userProfile.av || '',
    coachName: typeof coachState !== 'undefined' ? coachState.name : '',
    coachAv: typeof coachState !== 'undefined' ? coachState.av : '',
    coachAuto: typeof coachState === 'undefined' || coachState.auto !== false
  });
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

function tourSetLevel(key) { tourUi.level = key; renderTour(); }
function tourSet(field, value) { tourUi[field] = value; renderTour(); }
// Eingaben übernehmen, ohne neu zu zeichnen (Fokus bleibt)
function tourInput(field, value) { tourUi[field] = value; }

// Leer ist erlaubt, sonst ein gültiges Handicap
function tourHcpOk(v) { return String(v || '').trim() === '' || parseHcpInput(v) !== null; }

function tourCanGoOn() {
  const k = tourKey();
  if (k === 'goals') return tourUi.goals.length > 0;
  if (k === 'level') return !!tourUi.level;
  return true;
}

function tourNext() {
  if (!tourCanGoOn()) return;
  if (tourKey() === 'hcp' && (!tourHcpOk(tourUi.goal) || (tourUi.level === 'hcp' && !tourHcpOk(tourUi.hcp)))) {
    showToast('Bitte ein Handicap zwischen +10 und 54 eingeben – oder leer lassen.', 2800);
    return;
  }
  if (tourKey() === 'coach') tourSave();
  tourUi.step = Math.min(TOUR_STEP_KEYS.length - 1, tourUi.step + 1);
  renderTour();
  document.querySelector('#tourModal .md-dialog-body')?.scrollTo(0, 0);
}

/* ---------- Konto in der Tour: anmelden (anderes Gerät) oder am Ende anlegen ---------- */

function tourAccountOffered() {
  return typeof accountConfigured === 'function' && accountConfigured() && !accountSignedIn();
}

function tourOpenAccount(mode) {
  if (typeof accountSetMode !== 'function') return;
  tourUi.acct = mode === 'signup' ? 'signup' : 'signin';
  accountUi.mode = tourUi.acct;
  accountUi.error = '';
  renderTour();
  document.querySelector('#tourModal .md-dialog-body')?.scrollTo(0, 0);
  setTimeout(() => { if (!document.activeElement?.closest?.('.tour-acc-form')) document.getElementById('tourAccEmail')?.focus(); }, 50);
}

function tourCloseAccount() {
  tourUi.acct = null;
  if (typeof accountUi !== 'undefined') accountUi.error = '';
  renderTour();
}

// Aus accountRerender: Formular in der Tour neu zeichnen, Eingaben behalten
function tourAccountRerender() {
  if (!tourUi.acct || !document.getElementById('tourModal')?.classList.contains('open')) return;
  const keep = ['tourAccEmail', 'tourAccPassword', 'tourAccPassword2'].map(id => [id, document.getElementById(id)?.value || '']);
  const focus = document.activeElement && document.activeElement.id;
  renderTour();
  keep.forEach(([id, v]) => { const el = document.getElementById(id); if (el && v) el.value = v; });
  if (focus) document.getElementById(focus)?.focus();
}

// Nach erfolgreicher Anmeldung aus der Tour. Lag schon ein Stand im Konto, lädt die App ohnehin neu.
function tourAfterAccount(signup) {
  if (!tourUi.acct || !accountSignedIn()) return;
  if (typeof accountReloading !== 'undefined' && accountReloading) return;
  const fromDone = tourKey() === 'done';
  tourUi.acct = null;
  if (fromDone) {
    renderTour();
    showToast('Konto erstellt – deine Daten sind jetzt auf allen Geräten gleich.', 3600);
    return;
  }
  // Konto ohne gespeicherten Stand: einfach mit der Einrichtung weitermachen
  if (tourKey() === 'welcome') tourUi.step = 1;
  renderTour();
  showToast(signup ? 'Konto erstellt. Jetzt stellen wir die App auf dich ein.' : 'Angemeldet. In deinem Konto ist noch nichts gespeichert – richte die App jetzt ein.', 4200);
}

function tourAccountHtml() {
  const signup = tourUi.acct === 'signup';
  return `
      <h2 id="tourTitle" class="tour-title font-display">${signup ? 'Konto erstellen' : 'Mit deinem Konto anmelden'}</h2>
      <p class="tour-lead">${signup
        ? 'Dann siehst du auf Handy, Tablet und Computer denselben Stand – und kannst Golffreunde finden, Runden teilen und zu Cups einladen.'
        : 'Du nutzt die App schon auf einem anderen Gerät? Melde dich an, dann holt die App deinen Stand – Runden, Trainings, Profil und Einstellungen.'}</p>
      <div class="tour-acc-form">${accountFormHtml('tourAcc')}</div>`;
}

function tourBack() {
  tourUi.step = Math.max(0, tourUi.step - 1);
  renderTour();
}

// Antworten in Profil, Handicap und Coach schreiben
function tourSave() {
  userProfile.why = tourCleanGoals(tourUi.goals);
  userProfile.lvl = tourCleanLevel(tourUi.level);
  userProfile.tour = localDateKey();
  const name = profileCleanText(tourUi.name, 24);
  if (name) userProfile.n = name;
  const home = profileCleanText(tourUi.home, 60);
  if (home) userProfile.home = home;
  userProfile.av = typeof GOLFER_AVATAR_KEYS !== 'undefined' && GOLFER_AVATAR_KEYS.includes(tourUi.av) ? tourUi.av : '';
  userProfile.goal = String(tourUi.goal || '').trim() ? parseHcpInput(tourUi.goal) : null;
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
  if (typeof coachState !== 'undefined') {
    coachState.name = coachCleanName(tourUi.coachName);
    coachState.av = typeof GOLFER_AVATAR_KEYS !== 'undefined' && GOLFER_AVATAR_KEYS.includes(tourUi.coachAv) ? tourUi.coachAv : '';
    coachState.auto = tourUi.coachAuto !== false;
    // Auch ohne Name und Bild: eingerichtet ist eingerichtet, nicht gleich wieder fragen
    if (!coachConfigured()) coachState.snz = setupSnoozeUntil(localDateKey());
    saveCoachState();
    if (typeof coachRefreshViews === 'function') coachRefreshViews();
  }
}

// Überspringen: nicht wieder fragen, Tour bleibt im Menü
function skipTour() {
  if (!userProfile.tour) {
    userProfile.tour = localDateKey();
    savePersistedState();
  }
  closeTour();
  showToast('Die Tour findest du jederzeit unter Menü ⋮ → Einstellungen → „App-Tour“.', 3200);
}

function closeTour() {
  if (typeof closeCombo === 'function') closeCombo();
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

// Heimatplatz: dieselbe Platzliste wie im Profil
if (typeof COMBO_SOURCES !== 'undefined') COMBO_SOURCES.tourHomeInput = {
  options: () => courseComboOptions(),
  pick: (name) => { tourUi.home = name; }
};

function tourOptionHtml(sel, onclick, icon, label, sub, multi) {
  return `<button type="button" class="tour-opt ${sel ? 'selected' : ''}" onclick="${onclick}" ${multi ? `role="checkbox" aria-checked="${sel}"` : `role="radio" aria-checked="${sel}"`}>
      <span class="tour-opt-icon material-symbols-rounded ${sel ? 'filled' : ''}" aria-hidden="true">${icon}</span>
      <span class="tour-opt-text"><strong>${label}</strong><small>${sub}</small></span>
      <span class="tour-opt-check material-symbols-rounded ${sel ? 'filled' : ''}" aria-hidden="true">${sel ? (multi ? 'check_box' : 'radio_button_checked') : (multi ? 'check_box_outline_blank' : 'radio_button_unchecked')}</span>
    </button>`;
}

// Bildauswahl für Profil und Coach; none = Inhalt für „kein Bild“
function tourAvatarPicks(field, none, noneLabel) {
  const cur = tourUi[field];
  const pick = (key, inner, label) => `<button type="button" role="radio" class="pf-avatar-pick ${cur === key ? 'on' : ''}" aria-checked="${cur === key}" aria-label="${tourEsc(label)}" title="${tourEsc(label)}" onclick="tourSet('${field}', '${key}')">${inner}</button>`;
  return `<div class="pf-avatars tour-avatars" role="radiogroup">
      ${pick('', none, noneLabel)}
      ${GOLFER_AVATARS.map(a => pick(a.key, `<span class="pf-avatar has-img">${golferAvatarHtml(a.key)}</span>`, a.label)).join('')}
    </div>`;
}

function tourHcpField(id, field, label, placeholder) {
  return `<label class="cal-field tour-field"><span>${label}</span><input id="${id}" class="sc-input" type="text" inputmode="decimal" placeholder="${placeholder}" value="${tourEsc(tourUi[field])}" oninput="tourInput('${field}', this.value)" /></label>`;
}

function renderTour() {
  const body = document.getElementById('tourBody');
  const actions = document.getElementById('tourActions');
  const dots = document.getElementById('tourDots');
  if (!body || !actions) return;
  const s = tourUi.step;
  const k = tourKey();
  if (dots) dots.innerHTML = TOUR_STEP_KEYS.map((_, i) => `<span class="${i === s ? 'cur' : i < s ? 'done' : ''}"></span>`).join('');
  const kicker = document.getElementById('tourKicker');
  const q = TOUR_QUESTIONS.indexOf(k);
  if (kicker) kicker.textContent = k === 'welcome' ? 'Willkommen' : k === 'idea' ? 'Die Idee' : k === 'done' ? 'Los geht’s' : `Frage ${q + 1} von ${TOUR_QUESTIONS.length}`;

  // Auch kurz nach der Anmeldung (Abgleich läuft) das Formular zeigen; tourAfterAccount schaltet weiter
  if (tourUi.acct && typeof accountConfigured === 'function' && accountConfigured()) {
    if (kicker) kicker.textContent = tourUi.acct === 'signup' ? 'Konto' : 'Anmelden';
    body.innerHTML = tourAccountHtml();
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="tourCloseAccount()"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_back</span><span>Zurück</span></button>
      <span></span>`;
    return;
  }
  tourUi.acct = null;

  if (k === 'welcome') {
    const acc = tourAccountOffered();
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Dein Golf-Trainer für die Hosentasche</h2>
      <p class="tour-lead">Der Golf Pocket Trainer hilft dir, gezielter zu üben und besser zu spielen – mit Plan statt wahllos Bälle zu schlagen.</p>
      ${acc ? `<div class="tour-acc-offer">
        <span class="material-symbols-rounded" aria-hidden="true">cloud_sync</span>
        <span class="tour-acc-offer-text"><strong>Schon ein Konto?</strong><small>Du nutzt die App auf einem anderen Gerät – dann hol dir deinen Stand.</small></span>
        <button type="button" class="md-tonal-btn" onclick="tourOpenAccount('signin')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">login</span><span>Anmelden</span></button>
      </div>` : ''}
      <ul class="tour-points">
        <li><span class="material-symbols-rounded" aria-hidden="true">fitness_center</span><span><strong>Trainieren</strong> – Trainingsplan in Sekunden, Drills mit Video und Challenges über mehrere Wochen.</span></li>
        <li><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span><strong>Spielen</strong> – Runden Loch für Loch scoren, mit GPS-Entfernungen und Mitspielern.</span></li>
        <li><span class="material-symbols-rounded" aria-hidden="true">insights</span><span><strong>Auswerten</strong> – Statistik und Handicap zeigen, wo du die meisten Schläge verlierst.</span></li>
        <li><span class="material-symbols-rounded" aria-hidden="true">sports</span><span><strong>Dein Coach</strong> – sagt dir, was als Nächstes am meisten bringt.</span></li>
      </ul>
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">lock</span>${acc
        ? 'Ohne Konto bleibt alles auf deinem Handy und die App funktioniert genauso. Ein Konto ist freiwillig – für mehrere Geräte und Golffreunde.'
        : 'Alles bleibt auf deinem Handy – außer du machst freiwillig bei einem gemeinsamen Cup mit. Kein Konto, keine Anmeldung.'}</p>
      <p class="tour-lead">${acc ? 'Neu hier? ' : ''}Gleich zeige ich dir die Idee dahinter, dann stellen ein paar kurze Fragen die App auf dich ein.</p>`;
  } else if (k === 'idea') {
    const node = (i, pos) => `<div class="tour-loop-node ${pos}"><span class="material-symbols-rounded" aria-hidden="true">${TOUR_LOOP[i].icon}</span><strong>${TOUR_LOOP[i].label}</strong></div>`;
    const arrow = (dir) => `<span class="tour-loop-arrow material-symbols-rounded" aria-hidden="true">${dir}</span>`;
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">So wirst du besser</h2>
      <p class="tour-lead">Die App ist kein Sammelsurium aus Werkzeugen, sondern ein Kreislauf: Jede Runde zeigt dir, was du als Nächstes üben solltest.</p>
      <div class="tour-loop" aria-hidden="true">
        ${node(0, 'tl')}${arrow('arrow_forward')}${node(1, 'tr')}
        ${arrow('arrow_upward')}<span class="tour-loop-center material-symbols-rounded">autorenew</span>${arrow('arrow_downward')}
        ${node(3, 'bl')}${arrow('arrow_back')}${node(2, 'br')}
      </div>
      <ol class="tour-loop-list">${TOUR_LOOP.map(x => `<li><strong>${x.label}:</strong> ${x.text}</li>`).join('')}</ol>
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">lightbulb</span>Noch keine Runde gespielt? Kein Problem – dann startest du beim Training, und der Kreislauf beginnt mit deiner ersten Runde.</p>`;
  } else if (k === 'goals') {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Was willst du mit der App machen?</h2>
      <p class="tour-lead">Wähle alles, was passt. Das, was dir am wichtigsten ist, zuerst.</p>
      <div class="tour-opts" role="group" aria-labelledby="tourTitle">${TOUR_GOALS.map(g => tourOptionHtml(tourUi.goals.includes(g.key), `tourToggleGoal('${g.key}')`, g.icon, g.label, g.sub, true)).join('')}</div>`;
  } else if (k === 'level') {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Wo stehst du gerade?</h2>
      <p class="tour-lead">Damit Trainingspläne, Challenges und Coach zu dir passen.</p>
      <div class="tour-opts" role="radiogroup" aria-labelledby="tourTitle">${TOUR_LEVELS.map(l => tourOptionHtml(tourUi.level === l.key, `tourSetLevel('${l.key}')`, l.icon, l.label, l.sub, false)).join('')}</div>`;
  } else if (k === 'hcp') {
    const has = tourUi.level === 'hcp';
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">${has ? 'Dein Handicap' : 'Dein Ziel'}</h2>
      <p class="tour-lead">${has
        ? 'Mit deinem Handicap-Index passen Spielvorgabe, Challenge-Vorschläge und Coach. Das Ziel zeigt dir, wie weit du noch hast.'
        : 'Noch kein Handicap – kein Problem. Wenn du schon ein Ziel hast, trag es ein: Fortschritt und Vorschläge richten sich danach.'}</p>
      ${has ? tourHcpField('tourHcpInput', 'hcp', 'Aktueller Handicap-Index', 'z. B. 24,3') : ''}
      ${tourHcpField('tourGoalInput', 'goal', 'Ziel-Handicap (freiwillig)', has ? 'z. B. 18' : 'z. B. 54')}
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>Plus-Handicap mit „+“, z. B. +1,2. Später kannst du beides im Profil ändern; nach Runden mit Handicap schlägt die App den neuen Wert vor.</p>`;
  } else if (k === 'you') {
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Über dich</h2>
      <p class="tour-lead">Alles freiwillig – für die Begrüßung, neue Runden und wenn du Ergebnisse teilst.</p>
      <label class="cal-field tour-field"><span>Vorname</span><input id="tourNameInput" class="sc-input" type="text" maxlength="24" autocomplete="given-name" placeholder="z. B. Anna" value="${tourEsc(tourUi.name)}" oninput="tourInput('name', this.value)" /></label>
      <div class="cal-field tour-field"><label for="tourHomeInput">Heimatplatz</label>${comboFieldHtml('tourHomeInput', { value: tourUi.home, placeholder: 'Wird bei neuen Runden vorgeschlagen', label: 'Platzliste', oninput: "tourInput('home', this.value)" })}</div>
      <div class="cal-field tour-field"><span>Profilbild</span>${tourAvatarPicks('av', `<span class="pf-avatar">${tourEsc(profileInitials(tourUi.name)) || '<span class="material-symbols-rounded">person</span>'}</span>`, 'Kein Bild – Initialen')}</div>`;
  } else if (k === 'coach') {
    const coachInner = tourUi.coachAv ? golferAvatarHtml(tourUi.coachAv) : COACH_ICON;
    body.innerHTML = `
      <h2 id="tourTitle" class="tour-title font-display">Dein Coach</h2>
      <div class="tour-coach">
        <span class="coach-avatar${tourUi.coachAv ? ' has-img' : ''}" aria-hidden="true">${coachInner}</span>
        <p><strong id="tourCoachPreview">${tourEsc(coachCleanName(tourUi.coachName) || 'Dein Coach')}</strong> begleitet dich: Tipp für heute, Briefing vor der Runde, Hinweise Loch für Loch, Pausen im Training und Auswertung danach.</p>
      </div>
      <label class="cal-field tour-field"><span>Name</span><input id="tourCoachName" class="sc-input" type="text" maxlength="20" placeholder="z. B. Coach Max" value="${tourEsc(tourUi.coachName)}" oninput="tourInput('coachName', this.value); document.getElementById('tourCoachPreview').textContent = coachCleanName(this.value) || 'Dein Coach'" /></label>
      <div class="cal-field tour-field"><span>Bild</span>${tourAvatarPicks('coachAv', `<span class="coach-avatar coach-avatar-pick">${COACH_ICON}</span>`, 'Klemmbrett (Standard)')}</div>
      <label class="cal-prep-pause coach-auto">
        <input type="checkbox" ${tourUi.coachAuto ? 'checked' : ''} onchange="tourInput('coachAuto', this.checked)" />
        <span><strong>Hinweise von selbst</strong><small>Briefing, Loch-Tipps, Reset und Tipps im Training. Abschalten geht jederzeit unter Menü ⋮ → Einstellungen.</small></span>
      </label>`;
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
      ${tourAccountOffered() ? `<div class="tour-acc-offer">
        <span class="material-symbols-rounded" aria-hidden="true">devices</span>
        <span class="tour-acc-offer-text"><strong>Mehrere Geräte oder Golffreunde?</strong><small>Mit einem Konto ist dein Stand überall gleich. Geht auch später in deinem Profil unter „Konto“.</small></span>
        <button type="button" class="md-tonal-btn" onclick="tourOpenAccount('signup')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">person_add</span><span>Konto</span></button>
      </div>` : typeof accountSignedIn === 'function' && accountSignedIn() ? `<p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">cloud_done</span>Du bist angemeldet – deine Daten werden auf deinen Geräten abgeglichen.</p>` : ''}
      <p class="tour-note"><span class="material-symbols-rounded" aria-hidden="true">more_vert</span>Dein Profil öffnest du über dein Bild oben rechts. Im Menü ⋮ daneben: Profil (mit Bag und Golffreunden), Plätze, Wissen (Schlagtechnik, Regeln, Strategie) und Einstellungen (Design, Coach, Daten &amp; Backup, diese Tour).</p>`;
  }

  if (k === 'welcome') {
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="skipTour()">Überspringen</button>
      <button type="button" class="md-filled-btn" onclick="tourNext()"><span>Los geht’s</span><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_forward</span></button>`;
  } else if (k !== 'done') {
    const ok = tourCanGoOn();
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="tourBack()"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_back</span><span>Zurück</span></button>
      <button type="button" class="md-filled-btn" onclick="tourNext()" ${ok ? '' : 'disabled aria-disabled="true"'}><span>${k === 'coach' ? 'Fertig' : 'Weiter'}</span><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_forward</span></button>`;
  } else {
    const first = tourFirstStep(tourUi.goals, tourUi.level);
    actions.innerHTML = `
      <button type="button" class="md-text-btn" onclick="closeTour()">Erst umschauen</button>
      <button type="button" class="md-filled-btn" onclick="tourStartFirstStep()"><span>${first.btn}</span><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">arrow_forward</span></button>`;
  }
}
