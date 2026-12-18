/* Golf Pocket Trainer – „Was die App kann“ (v4.213.0).
   Menü ⋮ → Einstellungen → Hilfe. Eine Vorstellungsseite für alle, die neu in der App sind:
   der Kreislauf, dann je Bereich der Nutzen in einem Satz und ein Knopf, der direkt dorthin führt. */

const FEATURE_SECTIONS = [
  {
    key: 'play', icon: 'golf_course', label: 'Spielen',
    title: 'Jede Runde zählt',
    text: 'Schreib deine Runde Loch für Loch mit – schnell genug für den Platz.',
    points: ['Scorekarte mit Putts, Fairway und Grün', 'Aufwärmen in 5, 15 oder 45 Minuten', 'Runden von Garmin und Hole19 übernehmen'],
    cta: 'Runde starten', go: 'rounds'
  },
  {
    key: 'stats', icon: 'insights', label: 'Auswerten',
    title: 'Sieh, wo deine Schläge liegen',
    text: 'Nach jeder Runde zeigt dir die App, was gut lief und wo die Baustelle ist.',
    points: ['Stärken und Baustellen auf einen Blick', 'Handicap-Verlauf', 'Monats- und Jahresreport'],
    cta: 'Statistik ansehen', go: 'performance'
  },
  {
    key: 'coach', icon: 'sports', label: 'Coach & Kalender',
    title: 'Ein Plan, der zu dir passt',
    text: 'Dein Coach baut aus deinen Runden ein Training – und plant es mit dir in den Kalender.',
    points: ['Trainingsvorschläge aus deinen Zahlen', 'Trainings, Runden und Turniere im Kalender', 'Vorbereitung auf dein Turnier'],
    cta: 'Zum Kalender', go: 'calendar'
  },
  {
    key: 'train', icon: 'fitness_center', label: 'Trainieren',
    title: 'Gezielt üben statt Bälle dreschen',
    text: 'Drills mit klarem Ziel, für die Range, das Grün oder zu Hause.',
    points: ['Drills nach Bereich, mit Wiederholungen', '40-Tage-Challenge', 'Level, XP und Erfolge'],
    cta: 'Drills ansehen', go: 'drills'
  },
  {
    key: 'video', icon: 'slow_motion_video', label: 'Video',
    title: 'Deinen Schwung sehen',
    text: 'Film deinen Schwung und schau ihn dir in Ruhe an.',
    points: ['Zeitlupe bis 0,1× und Bild für Bild', 'Linien für Wirbelsäule und Schwungebene', 'Die 4 wichtigsten Positionen markieren'],
    cta: 'Video öffnen', go: 'video'
  },
  {
    key: 'friends', icon: 'emoji_events', label: 'Freunde & Cups',
    title: 'Zusammen macht’s mehr Spaß',
    text: 'Spiel mit Freunden um Punkte – über die ganze Saison.',
    points: ['Cups mit Jahreswertung', 'Golffreunde und Rangliste', 'Mit Konto auf allen Geräten'],
    cta: 'Zu den Cups', go: 'standings'
  },
  {
    key: 'know', icon: 'menu_book', label: 'Wissen',
    title: 'Alles, was du auf dem Platz brauchst',
    text: 'Nachschlagen statt raten – auch ohne Netz.',
    points: ['Golfregeln und Spielstrategie', 'Schlagtechnik je Schläger', 'Mein Bag und Schläger-Vergleich'],
    cta: 'Wissen öffnen', go: 'knowledge'
  }
];

// Wohin ein Knopf führt: Menü-Seiten öffnen mit Zurück zu dieser Seite, alles andere über die Leiste unten
const FEATURE_MENU_TARGETS = ['knowledge', 'courses', 'friends', 'profile'];

function featureByKey(key) {
  return FEATURE_SECTIONS.find(s => s.key === key) || null;
}

function featuresGo(target) {
  if (FEATURE_MENU_TARGETS.includes(target) && typeof openMenuPage === 'function') openMenuPage(target);
  else if (typeof switchMainTab === 'function') switchMainTab(target);
}

function featuresLoopHtml() {
  if (typeof TOUR_LOOP === 'undefined') return '';
  const node = (i, pos) => `<div class="tour-loop-node ${pos}"><span class="material-symbols-rounded" aria-hidden="true">${TOUR_LOOP[i].icon}</span><strong>${TOUR_LOOP[i].label}</strong></div>`;
  const arrow = (dir) => `<span class="tour-loop-arrow material-symbols-rounded" aria-hidden="true">${dir}</span>`;
  return `<div class="tour-loop" role="img" aria-label="Spielen, Auswerten, Coach plant, Trainieren – und wieder von vorn">
      ${node(0, 'tl')}${arrow('arrow_forward')}${node(1, 'tr')}
      ${arrow('arrow_upward')}<span class="tour-loop-center material-symbols-rounded">autorenew</span>${arrow('arrow_downward')}
      ${node(3, 'bl')}${arrow('arrow_back')}${node(2, 'br')}
    </div>`;
}

function featureCardHtml(s) {
  return `<article class="md-home-card ft-card">
    <div class="ft-head">
      <span class="ft-icon"><span class="material-symbols-rounded filled" aria-hidden="true">${s.icon}</span></span>
      <span class="ft-head-text"><span class="ft-label">${s.label}</span><strong class="ft-title">${s.title}</strong></span>
    </div>
    <p class="ft-text">${s.text}</p>
    <ul class="ft-points">${s.points.map(p => `<li><span class="material-symbols-rounded" aria-hidden="true">check</span>${p}</li>`).join('')}</ul>
    <button type="button" class="md-tonal-btn ft-cta" onclick="featuresGo('${s.go}')"><span>${s.cta}</span><span class="material-symbols-rounded" aria-hidden="true">arrow_forward</span></button>
  </article>`;
}

function renderFeaturesView() {
  const root = document.getElementById('featuresRoot');
  if (!root) return;
  const acc = typeof accountConfigured === 'function' && accountConfigured();
  root.innerHTML = `
  <section class="ft-hero">
    <span class="ft-kicker">Golf Pocket Trainer</span>
    <h2 class="ft-hero-title font-display">Besser golfen, Runde für Runde</h2>
    <p class="ft-hero-lead">Dein Trainer für die Hosentasche: Jede Runde zeigt dir, was du als Nächstes üben solltest – und beim nächsten Mal siehst du, ob es gewirkt hat.</p>
    ${featuresLoopHtml()}
    <button type="button" class="md-filled-btn ft-hero-btn" onclick="featuresGo('rounds')"><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span>Erste Runde starten</span></button>
  </section>

  <div class="md-home-section">Was du damit machen kannst</div>
  ${FEATURE_SECTIONS.map(featureCardHtml).join('')}

  <article class="md-home-card ft-trust">
    <span class="material-symbols-rounded" aria-hidden="true">lock</span>
    <span><strong>Deine Daten bleiben bei dir.</strong> ${acc
      ? 'Ohne Konto bleibt alles auf deinem Handy. Ein Konto ist freiwillig – für mehrere Geräte und Golffreunde.'
      : 'Alles bleibt auf deinem Handy – außer du machst freiwillig bei einem gemeinsamen Cup mit.'} Funktioniert auch ohne Netz.</span>
  </article>
  <div class="md-home-card hub-list">
    <button type="button" class="hub-row" onclick="openTour()">
      <span class="material-symbols-rounded hub-row-icon" aria-hidden="true">tour</span>
      <span class="hub-row-text">App-Tour noch einmal ansehen</span>
      <span class="material-symbols-rounded hub-go" aria-hidden="true">chevron_right</span>
    </button>
  </div>`;
}

function openFeatures() {
  if (typeof openMenuPage === 'function') openMenuPage('features');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FEATURE_SECTIONS, FEATURE_MENU_TARGETS, featureByKey };
}
