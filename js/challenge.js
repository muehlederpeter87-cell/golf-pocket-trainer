/* Golf Pocket Trainer – Challenges (40-Tage, Themen, eigene Challenge, Titelbilder, Ausrüstung).
   Klassisches Skript (global), geladen vor js/app.js. */

/* ========================================================================
   TAB 8: TOOL – 40-TAGE GOLF-CHALLENGE (ALLE 3 TAGE + KALENDER)
   ======================================================================== */
function formatChallengeDateLabel(startIso, dayNumber) {
  if (!startIso) return `Tag ${dayNumber}`;
  const parts = startIso.split('-').map(Number);
  if (parts.length !== 3) return `Tag ${dayNumber}`;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + (dayNumber - 1));
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.`;
}

function getChallengeIsoForDay(startIso, dayNumber) {
  const parts = (startIso || '').split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + (dayNumber - 1));
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Wann ist die Einheit? Groß und in Worten statt nur „(20.12.)“ (v4.231.0)
function challengeWhenInfo(startIso, dayNumber, done, todayKey) {
  const iso = getChallengeIsoForDay(startIso, dayNumber);
  if (!iso) return null;
  const today = todayKey || localDateKey();
  const n = daysBetweenKeys(today, iso);
  let rel;
  if (n === 0) rel = done ? 'Heute erledigt' : 'Heute';
  else if (n === 1) rel = 'Morgen';
  else if (n === 2) rel = 'Übermorgen';
  else if (n > 2) rel = `In ${n} Tagen`;
  else if (done) rel = n === -1 ? 'Gestern erledigt' : `Vor ${-n} Tagen erledigt`;
  else rel = n === -1 ? 'Seit gestern offen' : `Seit ${-n} Tagen offen`;
  const tone = done ? 'done' : n === 0 ? 'today' : n < 0 ? 'late' : 'future';
  return { iso, days: n, rel, tone };
}

function challengeWhenHtml(dayNumber, done) {
  const w = challengeWhenInfo(challengeStartDate, dayNumber, done);
  if (!w) return '';
  const icon = w.tone === 'done' ? 'check_circle' : w.tone === 'late' ? 'history' : w.tone === 'today' ? 'today' : 'event';
  const date = typeof calDayLong === 'function' ? calDayLong(w.iso) : formatChallengeDateLabel(challengeStartDate, dayNumber);
  return `<div class="chal-when chal-when-${w.tone}"><span class="material-symbols-rounded" aria-hidden="true">${icon}</span><span><strong>${w.rel}</strong><span>${date}</span></span></div>`;
}

const CHALLENGE_MAX_FOCUS = 3;

/* ========================================================================
   TITELBILDER DER CHALLENGES (v4.43.0): eigene SVG-Illustrationen,
   offline verfügbar und ohne Bildrechte. viewBox 320 × 120.
   ======================================================================== */
let challengeArtSeq = 0;
const CHALLENGE_ART_PALETTES = {
  platzreife: { sky: ['#E6F7E4', '#BFE8C3'], hill: '#9BD49A', ground: '#5DB66B', green: '#86DB91' },
  hcp36: { sky: ['#E4F0FF', '#BCD8F8'], hill: '#9CCFA8', ground: '#56AE69', green: '#7FD28E' },
  hcp18: { sky: ['#FFF4DB', '#F9D99B'], hill: '#A9D08C', ground: '#5BAA5E', green: '#86D48A', sun: '#FFC14D' },
  hcp9: { sky: ['#E9E4FF', '#C9BFF5'], hill: '#93C9A0', ground: '#4FA463', green: '#7ACB88' },
  scratch: { sky: ['#123A27', '#06190F'], hill: '#1E5A3A', ground: '#13432A', green: '#2C7A4E', dark: true },
  longhitter: { sky: ['#FFE6D2', '#FFB98C'], hill: '#E0A77E', ground: '#5DA75E', green: '#7CCB7F', sun: '#FF8A3D' },
  shortgame: { sky: ['#DDF6F1', '#ABE5DA'], hill: '#8FCCA4', ground: '#53A86A', green: '#7DD495' },
  puttking: { sky: ['#FFF8D6', '#F8E29A'], hill: '#AFD38C', ground: '#5BAA5E', green: '#7FD48C' },
  bunker: { sky: ['#FFF1DE', '#F6D9AE'], hill: '#A6CF8F', ground: '#5AA862', green: '#80D18A' },
  mental: { sky: ['#ECE7FA', '#CFC5F0'], hill: '#A9BFD8', ground: '#6EA88A', green: '#8ACCA2' },
  winter: { sky: ['#E8F3FC', '#C3DDF3'], hill: '#F4F9FD', ground: '#E3EEF7', green: '#D4E6F2' },
  irons: { sky: ['#E3F1F6', '#B9DCE8'], hill: '#97C9A0', ground: '#4E9E60', green: '#7CCB88' },
  wedges: { sky: ['#FDF1E4', '#F3D3B0'], hill: '#A9CC8E', ground: '#57A660', green: '#82CF8B' },
  fairway: { sky: ['#E2EEFB', '#B7D2F2'], hill: '#93C79C', ground: '#4B9C5D', green: '#7BCB88' },
  shaping: { sky: ['#F1E8FB', '#D6C4F0'], hill: '#9CC7A5', ground: '#509F62', green: '#7DCB8A' },
  fitness: { sky: ['#FFEDE6', '#F8C9B8'], hill: '#E7B9A6', ground: '#6EA67A', green: '#8ACB98', sun: '#FF8F6B' },
  fit18: { sky: ['#E3F4F1', '#B9E2DA'], hill: '#93CDB0', ground: '#4FA36A', green: '#7ACF8C', sun: '#FFB347' },
  turnier: { sky: ['#FFF3D6', '#F5D48E'], hill: '#A5CE8A', ground: '#52A45C', green: '#7ED089' },
  custom: { sky: ['#E8F6EC', '#C6E9D0'], hill: '#9DD2A8', ground: '#56AE69', green: '#7FD28E' },
  classic: { sky: ['#EEF5E8', '#D3E8C2'], hill: '#A3D193', ground: '#5DAE63', green: '#82D38B' }
};

function challengeArt(key, extraClass) {
  const p = CHALLENGE_ART_PALETTES[key] || CHALLENGE_ART_PALETTES.custom;
  const id = `cart${++challengeArtSeq}`;
  const ball = (x, y, r = 4.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" stroke="rgba(0,0,0,0.18)" stroke-width="0.8"/>`;
  const flag = (x, y, c = '#E5484D') => `<ellipse cx="${x}" cy="${y}" rx="5" ry="1.8" fill="rgba(0,0,0,0.45)"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 36}" stroke="#F5F5F5" stroke-width="1.6"/><path d="M${x} ${y - 36} L${x + 16} ${y - 31} L${x} ${y - 26} Z" fill="${c}"/>`;
  const dash = (d, c = '#FFFFFF', o = 0.9) => `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="2" stroke-dasharray="4 5" stroke-linecap="round"/>`;
  const spark = (x, y, s = 5, c = '#FFFFFF') => `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z" fill="${c}"/>`;
  const greenPad = (cx, cy, rx = 46, ry = 8) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${p.green}"/>`;
  const tee = (x, y) => `<path d="M${x - 3} ${y} L${x + 3} ${y} L${x + 0.8} ${y + 7} L${x - 0.8} ${y + 7} Z" fill="#F4E6C8"/>`;

  const motifs = {
    platzreife: () => `${greenPad(248, 93)}${flag(252, 93)}
      <path d="M112 96 Q114 80 113 66" stroke="#3E8E4A" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M113 74 Q96 70 92 56 Q108 56 113 72 Z" fill="#4FB35F"/><path d="M113 68 Q128 60 136 48 Q118 48 113 66 Z" fill="#6CCB78"/>
      ${tee(160, 94)}${ball(160, 89.5)}`,
    hcp36: () => `<ellipse cx="200" cy="92" rx="70" ry="13" fill="${p.green}"/><ellipse cx="200" cy="92" rx="48" ry="9" fill="#FFFFFF" fill-opacity="0.55"/>
      <ellipse cx="200" cy="92" rx="28" ry="5.4" fill="${p.green}"/><ellipse cx="200" cy="92" rx="11" ry="2.4" fill="#FFFFFF" fill-opacity="0.7"/>
      ${flag(200, 92)}${ball(226, 93)}${dash('M70 100 Q140 26 222 90')}`,
    hcp18: () => `<circle cx="70" cy="44" r="16" fill="${p.sun}" fill-opacity="0.85"/>${greenPad(222, 92, 54, 10)}${flag(232, 92)}
      ${dash('M60 102 Q140 22 220 90')}${ball(221, 91)}`,
    hcp9: () => `<path d="M0 116 C90 104 130 90 200 90 C240 90 280 86 320 84 L320 96 C270 98 230 101 200 102 C130 104 90 120 0 124 Z" fill="#FFFFFF" fill-opacity="0.28"/>
      <circle cx="44" cy="72" r="9" fill="#3F8F54"/><circle cx="58" cy="70" r="7" fill="#4A9C5E"/><circle cx="292" cy="66" r="8" fill="#3F8F54"/>
      ${greenPad(258, 87, 34, 6)}${flag(262, 87)}${ball(120, 104)}`,
    scratch: () => {
      const stars = [[30, 18], [62, 34], [96, 14], [140, 26], [282, 20], [304, 40], [250, 12], [190, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#FFFFFF" fill-opacity="0.8"/>`).join('');
      const steps = [0, 1, 2, 3].map(i => `<rect x="${132 + i * 24}" y="${96 - i * 10}" width="24" height="${24 + i * 10}" fill="#2E8A57" fill-opacity="${0.55 + i * 0.12}"/>`).join('');
      return `${stars}${steps}<g transform="translate(216 72)">
        <path d="M-13 -30 H13 Q13 -9 0 -5 Q-13 -9 -13 -30 Z" fill="#F3C03E"/>
        <path d="M-13 -26 Q-22 -26 -20 -18 Q-18 -12 -10 -12" fill="none" stroke="#F3C03E" stroke-width="2.6"/>
        <path d="M13 -26 Q22 -26 20 -18 Q18 -12 10 -12" fill="none" stroke="#F3C03E" stroke-width="2.6"/>
        <rect x="-2.5" y="-6" width="5" height="7" fill="#E0A928"/><rect x="-9" y="0" width="18" height="4" rx="1" fill="#E0A928"/></g>
        ${spark(244, 30, 4, '#F3C03E')}${spark(186, 38, 3, '#F3C03E')}`;
    },
    longhitter: () => `<circle cx="272" cy="58" r="20" fill="${p.sun}" fill-opacity="0.85"/>
      ${dash('M42 96 Q168 -6 300 88')}${tee(40, 101)}${ball(40, 96.5)}${ball(300, 88, 3.4)}
      <line x1="20" y1="88" x2="32" y2="88" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <line x1="16" y1="95" x2="30" y2="95" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <line x1="20" y1="102" x2="31" y2="102" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>`,
    shortgame: () => `${greenPad(232, 94, 58, 10)}${flag(244, 94)}${dash('M110 102 Q168 40 236 92')}${ball(237, 93)}
      ${ball(110, 103)}${spark(168, 36, 5)}${spark(196, 28, 3.5)}${spark(140, 44, 3)}`,
    puttking: () => `<ellipse cx="170" cy="104" rx="170" ry="20" fill="${p.green}"/>
      <ellipse cx="236" cy="100" rx="7" ry="2.6" fill="rgba(0,0,0,0.5)"/>${dash('M76 108 Q160 96 230 100')}${ball(76, 107)}
      <g transform="translate(236 70)"><path d="M-16 8 L-16 -8 L-8 0 L0 -12 L8 0 L16 -8 L16 8 Z" fill="#F3C03E"/>
      <circle cx="-16" cy="-9" r="2" fill="#F3C03E"/><circle cx="0" cy="-13" r="2" fill="#F3C03E"/><circle cx="16" cy="-9" r="2" fill="#F3C03E"/></g>`,
    bunker: () => `${greenPad(262, 86, 38, 7)}${flag(266, 86)}
      <ellipse cx="160" cy="102" rx="78" ry="15" fill="#E7C98B"/><ellipse cx="160" cy="100" rx="72" ry="12" fill="#F4DDA8"/>
      ${[[-22, -6], [-14, -13], [-4, -17], [8, -14], [18, -8], [-28, -1], [26, -2]].map(([dx, dy]) => `<circle cx="${160 + dx}" cy="${92 + dy}" r="2.2" fill="#E9CF95"/>`).join('')}
      ${dash('M160 92 Q206 28 260 84')}${ball(160, 92)}`,
    mental: () => `<circle cx="200" cy="62" r="40" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2"/>
      <circle cx="200" cy="62" r="27" fill="none" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="2"/>
      <circle cx="200" cy="62" r="14" fill="#FFFFFF" fill-opacity="0.6"/>
      <ellipse cx="90" cy="100" rx="56" ry="7" fill="#B9D7EE" fill-opacity="0.8"/>${tee(200, 98)}${ball(200, 93.5)}`,
    winter: () => {
      const flake = (x, y, s) => `<g stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"><line x1="${x - s}" y1="${y}" x2="${x + s}" y2="${y}"/><line x1="${x - s / 2}" y1="${y - s * 0.87}" x2="${x + s / 2}" y2="${y + s * 0.87}"/><line x1="${x - s / 2}" y1="${y + s * 0.87}" x2="${x + s / 2}" y2="${y - s * 0.87}"/></g>`;
      return `${flake(40, 26, 5)}${flake(88, 48, 4)}${flake(140, 20, 6)}${flake(270, 30, 5)}${flake(300, 56, 3.5)}${flake(110, 78, 3)}
        <g transform="translate(212 98)"><rect x="-30" y="-30" width="60" height="30" fill="#8FA9C4"/><path d="M-36 -28 L0 -54 L36 -28 Z" fill="#6E89A6"/>
        <path d="M-38 -27 L0 -56 L38 -27" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/>
        <rect x="-20" y="-22" width="14" height="12" fill="#FFD66B"/><rect x="6" y="-22" width="14" height="12" fill="#FFD66B"/><rect x="-5" y="-16" width="10" height="16" fill="#55708C"/></g>
        ${ball(150, 104)}`;
    },
    // v4.96.0
    irons: () => `<line x1="40" y1="104" x2="200" y2="104" stroke="#FFFFFF" stroke-width="2.4" stroke-opacity="0.85"/>
      <path d="M150 104 Q170 98 196 104 Q172 110 150 104 Z" fill="#3A7D45" fill-opacity="0.75"/>
      ${ball(132, 99.5)}${dash('M132 96 Q200 20 268 82')}${greenPad(270, 86, 30, 6)}${flag(274, 86)}`,
    wedges: () => {
      const ring = (rx, ry, o) => `<ellipse cx="230" cy="94" rx="${rx}" ry="${ry}" fill="none" stroke="#FFFFFF" stroke-opacity="${o}" stroke-width="1.8"/>`;
      return `${greenPad(230, 94, 62, 11)}${ring(46, 8, 0.45)}${ring(28, 5, 0.7)}${flag(230, 94)}
        ${dash('M60 104 Q110 70 150 96', '#FFFFFF', 0.55)}${dash('M60 104 Q130 40 196 94', '#FFFFFF', 0.75)}${dash('M60 104 Q150 10 226 92')}
        ${ball(60, 104)}${ball(150, 96, 3)}${ball(196, 94, 3.2)}`;
    },
    fairway: () => `<path d="M60 120 L140 88 L196 88 L280 120 Z" fill="#7FD28E" fill-opacity="0.75"/>
      <path d="M140 88 L196 88" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="1.6"/>
      <path d="M168 120 L168 88" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.6" stroke-dasharray="3 5"/>
      ${dash('M168 112 Q170 50 168 84')}${tee(168, 113)}${ball(168, 108.5)}${ball(168, 84, 3.2)}`,
    shaping: () => `${greenPad(250, 90, 40, 7)}${flag(254, 90)}
      ${dash('M70 104 Q120 20 250 88')}${dash('M70 104 Q220 34 250 88', '#FFFFFF', 0.55)}
      ${tee(70, 109)}${ball(70, 104.5)}
      <path d="M150 52 L162 46 L156 58" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    fitness: () => `<circle cx="270" cy="46" r="17" fill="${p.sun}" fill-opacity="0.8"/>
      <rect x="96" y="96" width="130" height="10" rx="5" fill="#5E7FB8"/>
      <g transform="translate(160 70)"><rect x="-34" y="-3" width="68" height="6" rx="3" fill="#4A4F5A"/>
      <rect x="-44" y="-13" width="10" height="26" rx="3" fill="#2F333B"/><rect x="34" y="-13" width="10" height="26" rx="3" fill="#2F333B"/>
      <rect x="-54" y="-9" width="8" height="18" rx="3" fill="#2F333B"/><rect x="46" y="-9" width="8" height="18" rx="3" fill="#2F333B"/></g>
      ${ball(60, 100)}`,
    // v4.121.0: Laufband mit Pulskurve, dahinter die Fahne
    fit18: () => `<circle cx="276" cy="40" r="15" fill="${p.sun}" fill-opacity="0.8"/>
      <path d="M70 98 L92 62 L102 62" stroke="#2F333B" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="64" y="94" width="112" height="9" rx="4.5" fill="#2F333B"/><circle cx="70" cy="98.5" r="3" fill="#8A93A3"/><circle cx="170" cy="98.5" r="3" fill="#8A93A3"/>
      <path d="M110 46 H128 L134 32 L142 60 L148 40 L152 46 H176" stroke="#E5484D" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      ${dash('M184 90 Q214 72 240 86')}${greenPad(252, 93, 30, 6)}${flag(254, 93)}`,
    turnier: () => {
      const board = [0, 1, 2].map(r => `<rect x="182" y="${40 + r * 14}" width="70" height="10" rx="2" fill="#FFFFFF" fill-opacity="${0.85 - r * 0.15}"/><rect x="236" y="${40 + r * 14}" width="16" height="10" rx="2" fill="${r === 0 ? '#E5484D' : '#1F8A4C'}" fill-opacity="0.9"/>`).join('');
      return `<rect x="176" y="28" width="82" height="58" rx="6" fill="#1F4D33" fill-opacity="0.85"/>${board}
        <line x1="190" y1="86" x2="190" y2="100" stroke="#6B5A3A" stroke-width="3"/><line x1="244" y1="86" x2="244" y2="100" stroke="#6B5A3A" stroke-width="3"/>
        ${greenPad(84, 98, 44, 8)}${flag(92, 98)}${ball(126, 101)}`;
    },
    custom: () => {
      const slider = (y, pos) => `<line x1="150" y1="${y}" x2="270" y2="${y}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-opacity="0.75"/><circle cx="${150 + pos * 120}" cy="${y}" r="7" fill="#1F8A4C" stroke="#FFFFFF" stroke-width="2.5"/>`;
      return `${slider(34, 0.25)}${slider(54, 0.7)}${slider(74, 0.45)}${ball(90, 100)}${flag(110, 100)}`;
    },
    classic: () => {
      const cells = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        const done = r * 5 + c < 6;
        cells.push(`<rect x="${172 + c * 13}" y="${44 + r * 13}" width="10" height="10" rx="2" fill="${done ? '#1F8A4C' : '#FFFFFF'}" fill-opacity="${done ? 0.9 : 0.75}"/>`);
      }
      return `<rect x="164" y="24" width="80" height="66" rx="8" fill="#FFFFFF" fill-opacity="0.55"/><rect x="164" y="24" width="80" height="14" rx="7" fill="#E5484D"/>
        ${cells.join('')}${ball(110, 102)}${flag(286, 98)}`;
    }
  };

  return `<svg class="md-chal-art ${extraClass || ''}" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" focusable="false">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient></defs>
    <rect width="320" height="120" fill="url(#${id})"/>
    <path d="M0 80 Q60 60 130 74 T260 68 T320 72 V120 H0 Z" fill="${p.hill}"/>
    <path d="M0 96 Q90 84 170 94 T320 90 V120 H0 Z" fill="${p.ground}"/>
    ${(motifs[key] || motifs.custom)()}
  </svg>`;
}

function challengeArtBox(key, cls) {
  return `<div class="md-chal-art-box ${cls || ''}">${challengeArt(key)}</div>`;
}

function challengeProgramOf(key) {
  return CHALLENGE_PROGRAMS.find(p => p.key === key) || null;
}

function recommendedProgramKey() {
  if (userHcp === null) return null;
  if (userHcp === 'none') return 'platzreife';
  if (userHcp > 36) return 'hcp36';
  if (userHcp > 18) return 'hcp18';
  if (userHcp > 9) return 'hcp9';
  return 'scratch';
}
const CHALLENGE_MINUTES = [15, 30, 45, 60];
// Trainingstage innerhalb einer Woche (0 = erster Tag der Woche)
const CHALLENGE_WEEK_PATTERN = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5] };
const CHALLENGE_PHASES = [
  { key: 'base', label: 'Fundament', hint: 'Wenige Drills, oft wiederholt – so festigst du die Bewegung.' },
  { key: 'vary', label: 'Variation', hint: 'Neue Drills aus deinem Fokus kommen dazu.' },
  { key: 'press', label: 'Druck & Test', hint: 'Trainieren unter Wettkampfbedingungen.' }
];
// Drills, die in der Druck-Phase bevorzugt werden
const CHALLENGE_NO_REPEAT = ['drill-driver-speedsets', 'drill-indoor-speed'];
const CHALLENGE_PRESSURE_DRILLS = ['drill-putt-pressure', 'drill-chip-updown', 'drill-warmup-par4', 'drill-warmup-1ball', 'drill-warmup-random', 'drill-indoor-putt-gate', 'drill-indoor-chip-basket'];

function drillGear(id) {
  return DRILL_GEAR[id] || [];
}

// Welches Warm-up passt? 'both' = Range & Kurzspiel: Range, außer es geht nur um Kurzspiel/Putten.
// Nur Fitness-Bereiche (v4.96.1): Aufwärmen ohne Schläger
const FITNESS_FOCUS = ['mobility', 'strength', 'endurance'];

function golfWarmupKey(placeKey, focusKeys) {
  if (placeKey === 'gym') return 'gym';
  if (placeKey === 'home' && (focusKeys || []).length && focusKeys.every(k => FITNESS_FOCUS.includes(k))) return 'homeFit';
  if (placeKey === 'home') return (focusKeys || []).length && focusKeys.every(k => k === 'putting') ? 'homePutt' : 'home';
  if (placeKey === 'green' || placeKey === 'range') return placeKey;
  const shortOnly = (focusKeys || []).length && focusKeys.every(k => ['putting', 'shortgame'].includes(k));
  return shortOnly ? 'green' : 'range';
}

function golfWarmup(placeKey, focusKeys) {
  const key = golfWarmupKey(placeKey, focusKeys);
  const w = GOLF_WARMUPS[key];
  const withPutt = key === 'home' && (focusKeys || []).includes('putting');
  if (key === 'green' && (focusKeys || []).length && focusKeys.every(k => k === 'putting')) {
    return { key, title: 'Grün-Warm-up: Tempo & Startlinie', meta: 'ca. 15 Putts', steps: w.steps.slice(1).concat('3 Putts bergauf und 3 bergab aus 5 m – merke dir, wie unterschiedlich das Grün läuft.'), gear: ['putter', 'balls'] };
  }
  return {
    key,
    title: w.title,
    meta: w.meta,
    steps: withPutt ? [...w.steps, w.puttStep] : [...w.steps],
    gear: withPutt ? [...w.gear, 'putter', 'balls'] : [...w.gear]
  };
}

function openGolfWarmupVideo(key, ev) {
  if (ev) ev.stopPropagation();
  const w = GOLF_WARMUPS[key];
  if (w && w.videoId) openVideoModal(w.videoId, w.videoTitle, 'Aufwärmen', w.videoChannel);
}

/* Abhak-Liste „Das brauchst du heute“ (pro Gerät gemerkt) */
let challengeGearChecked = {};
try {
  const raw = JSON.parse(localStorage.getItem('gpg_chal_gear') || '{}');
  if (isPlainObject(raw)) challengeGearChecked = raw;
} catch (e) { challengeGearChecked = {}; }

function gearListKey(day) {
  return `${customChallenge ? customChallenge.id : 'classic-' + challengeLevel}|${day}`;
}

function toggleChallengeGear(day, gearKey) {
  const k = gearListKey(day);
  const list = Array.isArray(challengeGearChecked[k]) ? challengeGearChecked[k] : [];
  challengeGearChecked[k] = list.includes(gearKey) ? list.filter(x => x !== gearKey) : [...list, gearKey];
  try { localStorage.setItem('gpg_chal_gear', JSON.stringify(challengeGearChecked)); } catch (e) { /* nur Komfort */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
  renderChallenge40View();
}

// Fasst Material zusammen: doppelte raus, „Wedge“ entfällt, wenn ein konkreter Wedge dabei ist usw.
function mergeGear(keys) {
  const set = new Set(keys.filter(k => GOLF_GEAR[k]));
  if (set.has('rangeballs')) set.add('range');
  if (set.has('wedges')) ['wedge', 'pw', 'sw'].forEach(k => set.delete(k));
  if (set.has('wedge') && (set.has('pw') || set.has('sw'))) set.delete('wedge');
  if (set.has('fullbag')) ['anyclub'].forEach(k => set.delete(k));
  if (set.has('anyclub') && [...set].some(k => GOLF_GEAR[k].group === 'club' && k !== 'anyclub')) set.delete('anyclub');
  if (set.has('longiron') && set.has('iron5')) set.delete('iron5');
  const order = Object.keys(GOLF_GEAR);
  return [...set].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

// Eingeklappte Bereiche der Challenge (v4.133.0): standardmäßig zu, bleiben offen, solange man sie offen lässt
const challengeFoldOpen = { gear: false, pillar: false, calendar: false };

function toggleChallengeCalendar() {
  challengeFoldOpen.calendar = !challengeFoldOpen.calendar;
  renderChallenge40View();
}

// Auswahl beim Öffnen: die Einheit mit laufendem Timer, sonst die nächste offene (v4.133.0)
function challengeAutoSelectNext() {
  if (challengeStatus === 'none') return;
  const sessions = getChallengeSessions();
  const running = typeof sessionTimer !== 'undefined' && sessionTimer && sessionTimer.kind === 'challenge' && sessionTimer.day
    ? sessions.find(x => x.day === sessionTimer.day && challengeActivityRef(x.day) === sessionTimer.ref) : null;
  const target = running || sessions.find(x => !completedChallengeDays.has(x.day));
  if (target && target.day !== selectedChallengeDay) selectChallengeDay(target.day);
}

// Läuft eine Einheit, steht die aktuelle Übung beim Öffnen gleich im Blick
function scrollToCurrentChallengeStep() {
  requestAnimationFrame(() => {
    const cur = document.querySelector('#challengeSessionDetailCard .ck-step.cur');
    if (cur) cur.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function renderGearChecklist(day, keys) {
  const gear = mergeGear(keys);
  if (!gear.length) return '';
  const checked = new Set(challengeGearChecked[gearListKey(day)] || []);
  const doneCount = gear.filter(k => checked.has(k)).length;
  const groups = GOLF_GEAR_GROUPS.map(g => {
    const items = gear.filter(k => GOLF_GEAR[k].group === g.key);
    if (!items.length) return '';
    return `<div class="md-gear-group">
      <div class="md-gear-group-label"><span class="material-symbols-rounded" aria-hidden="true">${g.icon}</span>${g.label}</div>
      <div class="md-gear-items">${items.map(k => `
        <button type="button" class="md-gear-item ${checked.has(k) ? 'checked' : ''}" onclick="toggleChallengeGear(${day}, '${k}')" aria-pressed="${checked.has(k)}">
          <span class="material-symbols-rounded ${checked.has(k) ? 'filled' : ''}" aria-hidden="true">${checked.has(k) ? 'check_box' : 'check_box_outline_blank'}</span>
          <span>${GOLF_GEAR[k].label}</span>
        </button>`).join('')}</div>
    </div>`;
  }).join('');
  return `<details class="md-gear-card" ${challengeFoldOpen.gear ? 'open' : ''} ontoggle="challengeFoldOpen.gear = this.open">
    <summary>
      <span class="material-symbols-rounded" aria-hidden="true">backpack</span>
      <strong>Das brauchst du heute</strong>
      <span class="md-gear-count font-mono">${doneCount}/${gear.length} gepackt</span>
    </summary>
    <p class="md-chal-block-text">Leg alles vorab bereit – dann kannst du ohne Unterbrechung trainieren. Tippe an, was du eingepackt hast.</p>
    ${groups}
  </details>`;
}

// Aktive eigene Challenge oder null (= klassische Challenge)
let customChallenge = null;
// Absolvierte Einheiten aus früheren Challenges (bleiben als XP erhalten)
let challengeArchivedSessions = 0;
// Beendete Challenges mit Fortschritt: { name, done, total, ended }
let challengeHistory = [];

function sanitizeChallengeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isPlainObject).map(h => ({
    name: typeof h.name === 'string' ? h.name.slice(0, 80) : 'Challenge',
    done: Number.isFinite(Number(h.done)) ? Math.max(0, Math.round(Number(h.done))) : 0,
    total: Number.isFinite(Number(h.total)) ? Math.max(1, Math.round(Number(h.total))) : 1,
    ended: isValidIsoDate(h.ended) ? h.ended : ''
  })).slice(0, 30);
}
let challengeSetupUi = null;
let customChallengeCache = { key: '', sessions: [] };

function challengePlaceOf(key) {
  return CHECKIN_PLACES.find(p => p.key === key) || CHECKIN_PLACES[0];
}

function normalizeChallengeConfig(raw) {
  const c = isPlainObject(raw) ? raw : {};
  const prog = challengeProgramOf(c.program);
  const focus = prog ? [...prog.focus] : cleanIdList(c.focus).filter(k => CHALLENGE_FOCUS.some(f => f.key === k)).slice(0, CHALLENGE_MAX_FOCUS);
  const perWeek = prog ? 3 : [2, 3, 4].includes(c.perWeek) ? c.perWeek : 3;
  const slots = Array.from({ length: perWeek }, (_, i) => {
    const v = Array.isArray(c.slots) ? c.slots[i] : null;
    return CHECKIN_PLACES.some(p => p.key === v) ? v : 'both';
  });
  return {
    focus: focus.length ? focus : ['longgame', 'putting'],
    perWeek,
    slots,
    minutes: CHALLENGE_MINUTES.includes(c.minutes) ? c.minutes : 30,
    level: prog ? prog.level : CHALLENGE_LEVELS.includes(c.level) ? c.level : 'beginner',
    seed: typeof c.seed === 'string' && c.seed ? c.seed : 'gpg',
    program: prog ? prog.key : null
  };
}

// Dauer (v4.44.0): vordefinierte Challenges 14 Tage mit 3 Einheiten pro Woche, eigene Challenge 30 Tage
const CHALLENGE_PROGRAM_DAYS = 14;
const CHALLENGE_CUSTOM_DAYS = 30;

function challengeScheduleDays(perWeek, lengthDays = CHALLENGE_CUSTOM_DAYS) {
  const days = [];
  for (let w = 0; w * 7 < lengthDays; w++) {
    (CHALLENGE_WEEK_PATTERN[perWeek] || CHALLENGE_WEEK_PATTERN[3]).forEach(o => {
      const d = 1 + w * 7 + o;
      if (d <= lengthDays) days.push(d);
    });
  }
  return days;
}

// Dauer der aktiven bzw. einer konfigurierten Challenge in Tagen
function challengeLengthDays(cfg) {
  const c = cfg === undefined ? (customChallenge ? customChallenge.config : null) : cfg;
  return c && !c.program ? CHALLENGE_CUSTOM_DAYS : CHALLENGE_PROGRAM_DAYS;
}

// Drills eines Fokus, die an einem Ort möglich sind
function challengePool(focusKey, placeKey) {
  const f = CHALLENGE_FOCUS.find(x => x.key === focusKey);
  if (!f) return [];
  if (f.drills) {
    const ids = f.drills[placeKey === 'home' ? 'home' : 'out'] || [];
    const places = challengePlaceOf(placeKey).places;
    return ids.map(id => TRAINING_DRILLS.find(d => d.id === id)).filter(d => d && drillPlaces(d).some(p => places.includes(p)));
  }
  if (placeKey === 'home') {
    return TRAINING_DRILLS.filter(d => d.discipline === 'indoor' && (INDOOR_FOCUS[d.id] || []).some(k => f.checkin.includes(k)));
  }
  const disciplines = new Set();
  f.checkin.forEach(ck => (CHECKIN_FOCUS.find(x => x.key === ck)?.disciplines || []).forEach(dd => disciplines.add(dd)));
  const places = challengePlaceOf(placeKey).places;
  return TRAINING_DRILLS.filter(d => disciplines.has(d.discipline) && d.discipline !== 'indoor' && drillPlaces(d).some(p => places.includes(p)));
}

function seededShuffle(list, rand) {
  return list.map(x => ({ x, s: rand() })).sort((a, b) => a.s - b.s).map(o => o.x);
}

// Erzeugt die Einheiten. Gleiche Konfiguration = gleicher Plan (fester Zufalls-Startwert).
function buildCustomChallengeSessions(rawConfig) {
  const cfg = normalizeChallengeConfig(rawConfig);
  const rand = checkinSeedRandom(`chal|${cfg.seed}|${cfg.focus.join(',')}|${cfg.slots.join(',')}|${cfg.minutes}|${cfg.level}`);
  const days = challengeScheduleDays(cfg.perWeek, challengeLengthDays(cfg));
  const total = days.length;
  const coreSize = cfg.level === 'advanced' ? 3 : 2;
  const progCfg = challengeProgramOf(cfg.program);

  // Pro Ort und Fokus: gemischte Drill-Liste, Druck-Drills nach hinten sortiert für Phase 1
  const pools = {};
  [...new Set(cfg.slots)].forEach(pk => {
    pools[pk] = {};
    cfg.focus.forEach(fk => {
      const pool = challengePool(fk, pk);
      // Kern-Drills (echte Golfübungen mit Schläger und Ball) stehen vorne, der Rest gemischt dahinter
      const coreSrc = Object.assign({}, CHALLENGE_CORE[fk] || {}, (progCfg && progCfg.core && progCfg.core[fk]) || {});
      const coreIds = coreSrc[pk === 'home' ? 'home' : 'out'] || [];
      const core = coreIds.map(id => pool.find(d => d.id === id)).filter(Boolean);
      const shuffled = seededShuffle(pool.filter(d => !core.includes(d)), rand);
      pools[pk][fk] = [
        ...core,
        ...shuffled.filter(d => !CHALLENGE_PRESSURE_DRILLS.includes(d.id)),
        ...shuffled.filter(d => CHALLENGE_PRESSURE_DRILLS.includes(d.id))
      ];
    });
  });

  return days.map((day, i) => {
    // Die letzte Einheit findet am Ort der ersten statt, damit Eingangs- und Abschlusstest vergleichbar sind.
    const placeKey = i === total - 1 ? cfg.slots[0] : cfg.slots[i % cfg.perWeek];
    const place = challengePlaceOf(placeKey);
    const phaseIdx = i < total / 3 ? 0 : i < (2 * total) / 3 ? 1 : 2;
    const phase = CHALLENGE_PHASES[phaseIdx];
    const isFirst = i === 0;
    const isLast = i === total - 1;
    const blocks = [];
    const notes = [];
    let remaining = cfg.minutes;

    const warmMin = cfg.minutes <= 15 ? 3 : 5;
    const warm = golfWarmup(placeKey, cfg.focus);
    blocks.push(Object.assign({ type: 'warmup', min: warmMin }, warm));
    remaining -= warmMin;

    if (isFirst || isLast) {
      cfg.focus.forEach(fk => {
        const variant = placeKey === 'home' ? 'home' : 'out';
        const t = progCfg?.tests?.[fk]?.[variant] || CHALLENGE_TESTS[fk]?.[variant];
        if (!t) return;
        const min = 5;
        const pushTest = (x, key) => {
          blocks.push({ type: 'test', min, focus: fk, testKey: key, title: (isFirst ? 'Eingangstest · ' : 'Abschlusstest · ') + x.title, text: x.how, max: x.max, unit: x.unit || '', gear: x.gear || [], metronome: x.metronome || null });
          remaining -= min;
        };
        pushTest(t, `${fk}-${variant}`);
        // Zweiter Test am Ort (z. B. Putt-Rhythmus zuhause), nur wenn die Einheit lang genug ist (v4.229.0)
        const extra = progCfg?.tests?.[fk]?.[variant + 'Extra'] || CHALLENGE_TESTS[fk]?.[variant + 'Extra'];
        if (extra && cfg.minutes >= 30) pushTest(extra, `${fk}-${variant}-extra`);
      });
    }

    // Aktive Drills je Fokus für diese Phase
    const active = {};
    cfg.focus.forEach(fk => {
      const pool = pools[placeKey][fk] || [];
      let set;
      if (phaseIdx === 0) set = pool.slice(0, coreSize);
      else if (phaseIdx === 1) set = pool.slice(0, coreSize + 2);
      else {
        const pressure = pool.filter(d => CHALLENGE_PRESSURE_DRILLS.includes(d.id));
        set = [...pressure, ...pool.slice(0, coreSize + 2).filter(d => !pressure.includes(d))];
      }
      active[fk] = set;
      const quiet = (CHALLENGE_FOCUS.find(f => f.key === fk).quietAt || []).includes(placeKey);
      if (!pool.length && !quiet) notes.push(`${CHALLENGE_FOCUS.find(f => f.key === fk).label} lässt sich am Ort „${place.label}“ nicht trainieren – die Einheit konzentriert sich auf deine anderen Bereiche.`);
    });
    let focusOrder = cfg.focus.filter(fk => active[fk].length);
    if (!focusOrder.length) {
      // Fallback: allgemeine Drills für diesen Ort
      const fallback = placeKey === 'home'
        ? TRAINING_DRILLS.filter(d => d.discipline === 'indoor')
        : TRAINING_DRILLS.filter(d => d.discipline !== 'indoor' && d.discipline !== 'warmup' && drillPlaces(d).some(p => place.places.includes(p)));
      active.fallback = fallback.slice(0, 4);
      focusOrder = ['fallback'];
    }

    const used = new Set();
    let turn = i; // pro Einheit anders beginnen, damit sich die Drills abwechseln
    let misses = 0;
    while (remaining >= 5 && misses < focusOrder.length) {
      const fk = focusOrder[turn % focusOrder.length];
      const set = active[fk];
      const candidates = set.map((_, j) => set[(i + j) % set.length]).filter(d => !used.has(d.id) && drillMinutes(d) <= remaining + 2);
      turn++;
      if (!candidates.length) { misses++; continue; }
      const d = candidates[0];
      used.add(d.id);
      blocks.push({ type: 'drill', id: d.id, min: drillMinutes(d), focus: fk });
      remaining -= drillMinutes(d);
      misses = 0;
    }

    // Restzeit füllen: in Phase Fundament lieber wiederholen; sonst (oder wenn noch gar kein Drill passt)
    // zuerst weitere passende Drills aus deinem Fokus …
    if (phaseIdx > 0 || !blocks.some(b => b.type === 'drill')) cfg.focus.forEach(fk => {
      (pools[placeKey][fk] || []).forEach(d => {
        if (remaining >= 5 && !used.has(d.id) && drillMinutes(d) <= remaining + 2) {
          used.add(d.id);
          blocks.push({ type: 'drill', id: d.id, min: drillMinutes(d), focus: fk });
          remaining -= drillMinutes(d);
        }
      });
    });

    // … dann die Drills des Tages ein zweites Mal – mit dem Ziel, das Ergebnis zu verbessern
    // Maximal-Tempo-Drills nie doppelt in einer Einheit (Belastung)
    const firstRound = blocks.filter(b => b.type === 'drill' && !CHALLENGE_NO_REPEAT.includes(b.id));
    for (let r = 0; r < firstRound.length && remaining >= 5; r++) {
      const b = firstRound[r];
      const min = Math.min(b.min, remaining);
      blocks.push({ type: 'drill', id: b.id, min, focus: b.focus, repeat: true });
      remaining -= min;
    }

    const labels = cfg.focus.map(fk => CHALLENGE_FOCUS.find(f => f.key === fk).label);
    const focusLabel = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}` : labels[0];
    const firstDrill = blocks.find(b => b.type === 'drill');
    const drillMeta = firstDrill ? TRAINING_DRILLS.find(d => d.id === firstDrill.id) : null;
    const prog = challengeProgramOf(cfg.program);
    return {
      custom: true,
      program: cfg.program,
      pillars: prog && prog.pillars
        ? SCRATCH_PILLARS.slice(Math.floor((i * SCRATCH_PILLARS.length) / total), Math.floor(((i + 1) * SCRATCH_PILLARS.length) / total)).map(x => x.id)
        : [],
      day,
      sessionNum: i + 1,
      place: placeKey,
      phase: phase.key,
      phaseLabel: phase.label,
      phaseHint: phase.hint,
      isFirst,
      isLast,
      focus: `${isFirst ? 'Eingangstest' : isLast ? 'Abschlusstest' : phase.label} · ${focusLabel}`,
      duration: `${cfg.minutes} Min.`,
      videoId: drillMeta ? drillMeta.videoId : '',
      gear: blocks.flatMap(b => b.type === 'drill' ? drillGear(b.id) : (b.gear || [])).map(k => placeKey === 'green' && k === 'rangeballs' ? 'balls' : k),
      blocks,
      notes
    };
  });
}

// Klassische Challenge (v4.44.0): 6 Kerneinheiten aus dem früheren 40-Tage-Plan, verteilt auf 14 Tage.
// Alter Tag -> neuer Tag (Fundament, Putten, Eisen, Kurzspiel, Driver, Abschluss)
const CLASSIC_DAY_MAP = { 1: 1, 4: 3, 7: 5, 10: 8, 13: 10, 40: 12 };
const CLASSIC_SESSIONS = CHALLENGE_40_SESSIONS
  .filter(s => CLASSIC_DAY_MAP[s.day])
  .map((s, i) => {
    const day = CLASSIC_DAY_MAP[s.day];
    const levels = {};
    Object.keys(s.levels).forEach(k => {
      levels[k] = Object.assign({}, s.levels[k], { title: s.levels[k].title.replace(/^Tag \d+:/, `Tag ${day}:`) });
    });
    return Object.assign({}, s, {
      origDay: s.day,
      day,
      sessionNum: i + 1,
      focus: s.focus.replace('40-Tage-Abschluss-Challenge', 'Abschluss-Challenge'),
      levels
    });
  });

// Einheiten der aktiven Challenge (eigene oder klassische)
function getChallengeSessions() {
  if (!customChallenge) return CLASSIC_SESSIONS;
  const key = JSON.stringify(customChallenge.config);
  if (customChallengeCache.key !== key) {
    customChallengeCache = { key, sessions: buildCustomChallengeSessions(customChallenge.config) };
  }
  return customChallengeCache.sessions;
}

function challengeTotal() {
  return getChallengeSessions().length;
}

function challengeActivityRef(dayNum) {
  return customChallenge ? `chal-${customChallenge.id}-${dayNum}` : `chal-${dayNum}`;
}

function sanitizeCustomChallenge(raw) {
  if (!isPlainObject(raw) || !isPlainObject(raw.config)) return null;
  const tests = {};
  if (isPlainObject(raw.tests)) {
    Object.keys(raw.tests).forEach(k => {
      const n = Number(raw.tests[k]);
      if (/^\d+:[a-z]+-(home|out)$/.test(k) && Number.isFinite(n) && n >= 0 && n <= 400) tests[k] = Math.round(n);
    });
  }
  const doneOn = {};
  if (isPlainObject(raw.doneOn)) {
    Object.keys(raw.doneOn).forEach(k => { if (/^\d+$/.test(k) && isValidIsoDate(raw.doneOn[k])) doneOn[k] = raw.doneOn[k]; });
  }
  return {
    id: typeof raw.id === 'string' && /^[a-z0-9]+$/.test(raw.id) ? raw.id : 'c1',
    config: normalizeChallengeConfig(raw.config),
    tests,
    doneOn
  };
}

/* --- Einrichtung der eigenen Challenge --- */
// programKey: Vorlage aus der Bibliothek, 'custom' = freie eigene Challenge, leer = aktive Challenge anpassen
function openChallengeSetup(programKey) {
  const customDefault = { focus: ['longgame', 'putting'], perWeek: 3, slots: ['home', 'home', 'both'], minutes: 30, level: challengeLevel };
  const prog = challengeProgramOf(programKey);
  let base;
  if (prog) {
    base = customChallenge && customChallenge.config.program === prog.key
      ? customChallenge.config
      : { program: prog.key, perWeek: prog.perWeek, slots: prog.slots, minutes: prog.minutes };
  } else if (programKey === 'custom') {
    base = customChallenge && !customChallenge.config.program ? customChallenge.config : customDefault;
  } else {
    base = customChallenge ? customChallenge.config : customDefault;
  }
  challengeSetupUi = Object.assign({}, normalizeChallengeConfig(base), { start: localDateKey() });
  challengeSetupFromLibrary = !!programKey;
  challengeLibraryOpen = false;
  renderChallenge40View();
  document.getElementById('challengeSetupCard')?.scrollIntoView({ block: 'start' });
}

/* --- Challenge-Bibliothek --- */
let challengeLibraryOpen = false;
let challengeSetupFromLibrary = false;

function openChallengeLibrary() {
  challengeSetupUi = null;
  challengeLibraryOpen = true;
  renderChallenge40View();
  document.getElementById('challengeLibraryCard')?.scrollIntoView({ block: 'start' });
}

function closeChallengeLibrary() {
  challengeLibraryOpen = false;
  renderChallenge40View();
}

/* --- Status: aktiv, pausiert oder keine Challenge (v4.41.0) --- */
let challengeStatus = 'none';
let challengePausedOn = '';
// Geplante Pause für eine Turniervorbereitung (v4.109.0): läuft am Tag nach challengePauseUntil weiter
let challengePauseUntil = '';
let challengePauseFor = '';   // ID des Termins (Runde/Turnier)

function isChallengePaused() {
  return challengeStatus === 'paused';
}

function pauseChallenge() {
  if (challengeStatus !== 'active') return;
  challengeStatus = 'paused';
  challengePausedOn = localDateKey();
  challengePauseUntil = '';
  challengePauseFor = '';
  savePersistedState();
  renderChallenge40View();
  showToast('Challenge pausiert. Beim Fortsetzen verschieben sich die offenen Einheiten um die Pausentage.', 3800);
}

// silent: ohne Hinweis (z. B. wenn während der Pause eine Einheit abgehakt wird)
// onDate: Tag, an dem es weitergeht (sonst heute) – für das automatische Fortsetzen nach dem Turnier
function resumeChallenge(silent, onDate) {
  if (challengeStatus !== 'paused') return;
  const today = isValidIsoDate(onDate) ? onDate : localDateKey();
  const days = isValidIsoDate(challengePausedOn) ? Math.max(0, daysBetweenKeys(challengePausedOn, today)) : 0;
  if (days > 0) challengeStartDate = getChallengeIsoForDay(challengeStartDate, days + 1);
  challengeStatus = 'active';
  challengePausedOn = '';
  challengePauseUntil = '';
  challengePauseFor = '';
  savePersistedState();
  renderChallenge40View();
  if (!silent) showToast(days > 0 ? `Weiter geht's! Deine offenen Einheiten sind um ${days} ${days === 1 ? 'Tag' : 'Tage'} verschoben.` : "Weiter geht's!", 3500);
}

// Pause bis nach einem Termin (Turniervorbereitung). Läuft die Challenge schon pausiert, wird nur das Ende gesetzt.
function pauseChallengeUntil(untilIso, eventId) {
  if (challengeStatus === 'none' || !isValidIsoDate(untilIso)) return false;
  if (challengeStatus === 'active') {
    challengeStatus = 'paused';
    challengePausedOn = localDateKey();
  }
  challengePauseUntil = untilIso;
  challengePauseFor = eventId || '';
  savePersistedState();
  return true;
}

// Nach dem Termin automatisch weiter – verschoben um genau die Pausentage bis zum Tag danach
function challengeAutoResume() {
  if (!isChallengePaused() || !isValidIsoDate(challengePauseUntil)) return false;
  const resumeOn = getChallengeIsoForDay(challengePauseUntil, 2);
  if (localDateKey() < resumeOn) return false;
  resumeChallenge(true, resumeOn);
  showToast(`${challengeDisplayName()} läuft wieder – viel Erfolg weiterhin! 💪`, 3500);
  return true;
}

function challengePauseLabel() {
  if (!isChallengePaused() || !isValidIsoDate(challengePauseUntil)) return '';
  const ev = typeof plannedEvents !== 'undefined' ? plannedEvents.find(e => e.id === challengePauseFor) : null;
  const d = challengePauseUntil.split('-').reverse().slice(0, 2).join('.');
  return ev ? `bis nach ${ev.title} (${d}.)` : `bis ${d}.`;
}

function toggleChallengePause() {
  if (isChallengePaused()) resumeChallenge(); else pauseChallenge();
}

function stopChallenge() {
  if (challengeStatus === 'none') return;
  const done = completedChallengeDays.size;
  const msg = `${challengeDisplayName()} beenden?\n\n` + (done
    ? `Deine ${done} absolvierten ${done === 1 ? 'Einheit bleibt' : 'Einheiten bleiben'} als XP und im Verlauf erhalten. `
    : '') + 'Danach kannst du eine neue Challenge wählen.';
  if (!window.confirm(msg)) return;
  if (sessionTimer && sessionTimer.kind === 'challenge') stopSessionTimer({ reason: 'challenge-stopped' });
  archiveCurrentChallenge();
  customChallenge = null;
  challengeStatus = 'none';
  challengePausedOn = '';
  challengePauseUntil = '';
  challengePauseFor = '';
  challengeSetupUi = null;
  challengeLibraryOpen = true;
  challengeStartDate = localDateKey();
  selectedChallengeDay = 1;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
  showToast('Challenge beendet. Wähle eine neue, wann immer du willst.', 3200);
}

function activeProgramKey() {
  if (challengeStatus === 'none') return null;
  if (!customChallenge) return 'classic';
  return customChallenge.config.program || 'custom';
}

function challengeDisplayName() {
  const k = activeProgramKey();
  if (k === 'classic') return 'Klassische Challenge';
  if (k === 'custom') return 'Eigene 30-Tage-Challenge';
  return challengeProgramOf(k).title;
}

function startProgramFromScratchPage() {
  switchMainTab('challenge');
  openChallengeSetup('scratch');
}

/* Challenge-Empfehlung vom Coach (v4.144.0): zum größten Hebel aus den Runden,
   sonst zum Handicap. { key, why } oder null, wenn der Coach noch nichts weiß. */
function challengeCoachPick() {
  try {
    if (typeof coachRecommendation === 'function') {
      const r = coachRecommendation();
      if (r && r.prog && typeof COACH_TOPIC_CHALLENGE !== 'undefined' && COACH_TOPIC_CHALLENGE[r.topic] === r.prog.key) {
        return { key: r.prog.key, why: `Laut deinen Runden ist dein größter Hebel gerade: ${r.title}.` };
      }
    }
  } catch (e) { /* ohne Runden: Handicap */ }
  const k = recommendedProgramKey();
  if (!k) return null;
  return { key: k, why: typeof userHcp === 'number' ? `Sie passt zu deinem Handicap ${formatHcp(userHcp)}.` : 'Sie passt zu deinem Einstieg ohne Handicap.' };
}

function challengeCoachPickHtml(pick, activeKey) {
  if (!pick || typeof coachSaysHtml !== 'function') return '';
  const prog = challengeProgramOf(pick.key);
  if (!prog) return '';
  const active = activeKey === prog.key;
  return coachSaysHtml('Meine Empfehlung', `
    <p>${active ? `Bleib bei „${prog.title}“ – die läuft schon und passt genau.` : `Ich empfehle dir „${prog.title}“.`} ${pick.why}</p>
    ${active ? '' : `<div class="coach-bubble-btns"><button type="button" class="md-filled-btn" onclick="openChallengeSetup('${prog.key}')"><span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">flag</span><span>${prog.title} ansehen</span></button></div>`}`, 'chal-coach-pick');
}

function renderChallengeProgramCard(prog, activeKey, recKey) {
  const isActive = activeKey === prog.key;
  const isRec = recKey === prog.key;
  const activeLabel = isChallengePaused() ? 'Pausiert' : 'Aktiv';
  const focusLabels = prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ');
  return `<article class="md-lib-card ${isActive ? 'active' : ''} ${isRec ? 'recommended' : ''}">
    ${challengeArtBox(prog.key)}
    <div class="md-lib-card-head">
      <span class="md-lib-icon" aria-hidden="true">${prog.icon}</span>
      <div style="flex: 1; min-width: 0;">
        <div class="md-lib-range">${prog.range}</div>
        <h3 class="md-lib-title">${prog.title}</h3>
      </div>
      ${isActive ? `<span class="md-assist-badge">${activeLabel}</span>` : isRec ? '<span class="md-assist-badge md-lib-rec">Coach-Tipp</span>' : ''}
    </div>
    <p class="md-lib-pitch">${prog.pitch}</p>
    <ul class="md-lib-goals">${prog.goals.map(g => `<li>${g}</li>`).join('')}</ul>
    <div class="md-lib-focus">${focusLabels}</div>
    <div class="md-lib-range">${CHALLENGE_PROGRAM_DAYS} Tage · ${challengeScheduleDays(3, CHALLENGE_PROGRAM_DAYS).length} Einheiten · 3× pro Woche</div>
    <div class="md-lib-actions">
      ${prog.pillars ? `<button type="button" class="md-text-btn" onclick="openMenuPage('scratch')">8 Prinzipien ansehen</button>` : ''}
      <button type="button" class="${isActive ? 'md-outlined-btn' : 'md-filled-btn'}" onclick="openChallengeSetup('${prog.key}')">${isActive ? 'Anpassen' : 'Auswählen'}</button>
    </div>
  </article>`;
}

function renderChallengeLibrary() {
  const activeKey = activeProgramKey();
  // v4.144.0: hervorgehoben wird die Challenge, die der Coach empfiehlt
  const pick = challengeCoachPick();
  const recKey = pick ? pick.key : null;
  const hcpVal = typeof userHcp === 'number' ? formatHcp(userHcp) : '';
  const hcpProgs = CHALLENGE_PROGRAMS.filter(p => p.kind === 'hcp');
  const themeProgs = CHALLENGE_PROGRAMS.filter(p => p.kind === 'theme');
  const hasProgress = completedChallengeDays.size > 0;
  return `
    <article id="challengeLibraryCard" class="md-card-elevated md-card-pad md-lib">
      <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.6rem;">
        <div>
          <span class="md-assist-badge">Challenge-Bibliothek</span>
          <h2 class="font-display" style="font-size: 1.2rem; font-weight: 800; margin-top: 0.35rem;">Wähle deine Challenge</h2>
          <p class="md-chal-block-text" style="margin-top: 0.2rem;">${activeKey
            ? `Es läuft immer nur eine Challenge. ${isChallengePaused() ? 'Pausiert' : 'Aktiv'}: <strong>${challengeDisplayName()}</strong>.`
            : 'Wähle eine Challenge – es läuft immer nur eine.'}</p>
        </div>
        ${activeKey ? `<button type="button" class="md-icon-btn" onclick="closeChallengeLibrary()" aria-label="Bibliothek schließen" title="Schließen"><span class="material-symbols-rounded">close</span></button>` : ''}
      </div>

      <div class="md-lib-hcp">
        <div class="md-chal-q-title">Dein Handicap <span>(freiwillig)</span></div>
        <p class="md-chal-block-text">Damit passt der Vorschlag zu dir.</p>
        <div class="md-lib-hcp-row">
          <input id="challengeHcpInput" type="text" inputmode="decimal" class="md-date-input md-lib-hcp-input" placeholder="z. B. 28,4" value="${hcpVal}" onchange="setUserHcp(this.value)" aria-label="Handicap-Index" ${userHcp === 'none' ? 'disabled' : ''} />
          <button type="button" class="md-filter-chip ${userHcp === 'none' ? 'selected' : ''}" onclick="setUserHcpNone()">Noch kein Handicap</button>
          ${userHcp !== null ? `<button type="button" class="md-text-btn md-text-btn-quiet" onclick="setUserHcp('')">Nicht angeben</button>` : ''}
        </div>
      </div>
      ${challengeCoachPickHtml(pick, activeKey)}

      <div class="md-home-section">Handicap-Wege</div>
      <div class="md-lib-grid">${hcpProgs.map(p => renderChallengeProgramCard(p, activeKey, recKey)).join('')}</div>

      <div class="md-home-section">Themen-Challenges</div>
      <div class="md-lib-grid">
        ${themeProgs.map(p => renderChallengeProgramCard(p, activeKey, recKey)).join('')}
        <article class="md-lib-card ${activeKey === 'custom' ? 'active' : ''}">
          ${challengeArtBox('custom')}
          <div class="md-lib-card-head">
            <span class="md-lib-icon" aria-hidden="true">🛠️</span>
            <div style="flex: 1; min-width: 0;"><div class="md-lib-range">${CHALLENGE_CUSTOM_DAYS} Tage · frei kombinierbar</div><h3 class="md-lib-title">Eigene Challenge</h3></div>
            ${activeKey === 'custom' ? `<span class="md-assist-badge">${isChallengePaused() ? 'Pausiert' : 'Aktiv'}</span>` : ''}
          </div>
          <p class="md-lib-pitch">Bis zu 3 Bereiche, deine Orte, deine Häufigkeit und Dauer.</p>
          <div class="md-lib-actions"><button type="button" class="${activeKey === 'custom' ? 'md-outlined-btn' : 'md-filled-btn'}" onclick="openChallengeSetup('custom')">${activeKey === 'custom' ? 'Anpassen' : 'Zusammenstellen'}</button></div>
        </article>
        <article class="md-lib-card ${activeKey === 'classic' ? 'active' : ''}">
          ${challengeArtBox('classic')}
          <div class="md-lib-card-head">
            <span class="md-lib-icon" aria-hidden="true">📅</span>
            <div style="flex: 1; min-width: 0;"><div class="md-lib-range">${CHALLENGE_PROGRAM_DAYS} Tage · ${CLASSIC_SESSIONS.length} Einheiten · 3× pro Woche</div><h3 class="md-lib-title">Klassische Allround-Challenge</h3></div>
            ${activeKey === 'classic' ? `<span class="md-assist-badge">${isChallengePaused() ? 'Pausiert' : 'Aktiv'}</span>` : ''}
          </div>
          <p class="md-lib-pitch">Fester Plan für Range und Übungsgrün in drei Stufen.</p>
          ${activeKey === 'classic' ? '' : `<div class="md-lib-actions"><button type="button" class="md-filled-btn" onclick="switchToClassicChallenge()">Auswählen</button></div>`}
        </article>
      </div>
      ${challengeHistory.length ? `<div class="md-lib-hcp">
        <div class="md-chal-q-title">Frühere Challenges</div>
        ${challengeHistory.slice(0, 5).map(h => `<div class="md-chal-block-text">${h.name} · ${h.done}/${h.total} Einheiten${h.ended ? ` · beendet am ${h.ended.split('-').reverse().join('.')}` : ''}</div>`).join('')}
      </div>` : ''}
      ${hasProgress ? `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>Beim Wechsel bleiben deine ${completedChallengeDays.size} absolvierten Einheiten als XP erhalten. Der Kalender beginnt neu.</p>` : ''}
    </article>`;
}

function closeChallengeSetup() {
  challengeSetupUi = null;
  renderChallenge40View();
}

function toggleSetupFocus(key) {
  const f = challengeSetupUi.focus;
  if (f.includes(key)) { if (f.length > 1) challengeSetupUi.focus = f.filter(k => k !== key); }
  else if (f.length < CHALLENGE_MAX_FOCUS) challengeSetupUi.focus = [...f, key];
  else showToast(`Höchstens ${CHALLENGE_MAX_FOCUS} Bereiche – nimm zuerst einen heraus.`, 2600);
  renderChallenge40View();
}

function setSetupPerWeek(n) {
  const slots = challengeSetupUi.slots;
  challengeSetupUi.perWeek = n;
  challengeSetupUi.slots = Array.from({ length: n }, (_, i) => slots[i] || slots[slots.length - 1] || 'both');
  renderChallenge40View();
}

function setSetupSlot(idx, placeKey) {
  challengeSetupUi.slots[idx] = placeKey;
  renderChallenge40View();
}

function setSetupValue(field, value) {
  challengeSetupUi[field] = value;
  renderChallenge40View();
}

// Löscht die Packliste der aktiven Challenge (alle Tage)
function clearChallengeGear() {
  const prefix = customChallenge ? `${customChallenge.id}|` : 'classic-';
  Object.keys(challengeGearChecked).forEach(k => { if (k.startsWith(prefix)) delete challengeGearChecked[k]; });
  try { localStorage.setItem('gpg_chal_gear', JSON.stringify(challengeGearChecked)); } catch (e) { /* nur Komfort */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
}

// Beendet die aktive Challenge: Einheiten bleiben als XP und im Verlauf erhalten,
// alles andere (Kalender, Tests, Packliste) startet bei der nächsten Challenge neu.
function archiveCurrentChallenge() {
  const done = challengeStatus === 'none' ? 0 : completedChallengeDays.size;
  if (done > 0) {
    challengeHistory.unshift({ name: challengeDisplayName(), done, total: challengeTotal(), ended: localDateKey() });
    challengeHistory = challengeHistory.slice(0, 30);
    challengeArchivedSessions += done;
    // Verlaufseinträge eindeutig umbenennen, damit eine spätere Runde derselben Challenge sie nicht überschreibt
    const tag = `arch${Date.now().toString(36)}`;
    completedChallengeDays.forEach(d => {
      const ref = challengeActivityRef(d);
      activityLog.forEach(a => { if (a.refId === ref) a.refId = `chal-${tag}-${d}`; });
    });
  }
  clearChallengeGear();
  completedChallengeDays = new Set();
}

function startCustomChallenge() {
  const cfg = normalizeChallengeConfig(Object.assign({}, challengeSetupUi, { seed: Date.now().toString(36) }));
  archiveCurrentChallenge();
  customChallenge = { id: Date.now().toString(36), config: cfg, tests: {}, doneOn: {} };
  if (isValidIsoDate(challengeSetupUi.start)) challengeStartDate = challengeSetupUi.start;
  challengeStatus = 'active';
  challengePausedOn = '';
  challengePauseUntil = '';
  challengePauseFor = '';
  challengeLevel = cfg.level;
  challengeSetupUi = null;
  selectedChallengeDay = getChallengeSessions()[0].day;
  challengeManageOpen = false;
  if (typeof coachLogNoteTake === 'function') coachLogNoteTake('chal', challengeDisplayName());
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
  showToast(`${challengeDisplayName()} ist bereit: ${challengeTotal()} Einheiten in ${challengeLengthDays()} Tagen.`, 3500);
}

function switchToClassicChallenge() {
  archiveCurrentChallenge();
  customChallenge = null;
  challengeStartDate = localDateKey();
  challengeStatus = 'active';
  challengePausedOn = '';
  challengePauseUntil = '';
  challengePauseFor = '';
  challengeSetupUi = null;
  challengeLibraryOpen = false;
  selectedChallengeDay = 1;
  challengeManageOpen = false;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
}

function setChallengeTestResult(dayNum, testKey, value) {
  if (!customChallenge) return;
  const key = `${dayNum}:${testKey}`;
  const n = parseInt(value, 10);
  if (value === '' || !Number.isFinite(n)) delete customChallenge.tests[key];
  else customChallenge.tests[key] = Math.max(0, Math.min(400, n));
  savePersistedState();
  renderChallenge40View();
}

function challengeTestResult(dayNum, testKey) {
  const v = customChallenge?.tests[`${dayNum}:${testKey}`];
  return Number.isFinite(v) ? v : null;
}

function renderChallengeSetup() {
  const ui = challengeSetupUi;
  const chip = (selected, onclick, label) => `<button type="button" class="md-filter-chip ${selected ? 'selected' : ''}" onclick="${onclick}">${label}</button>`;
  const preview = buildCustomChallengeSessions(ui);
  const placeCount = {};
  preview.forEach(s => { placeCount[s.place] = (placeCount[s.place] || 0) + 1; });
  const drillIds = new Set();
  preview.forEach(s => s.blocks.forEach(b => { if (b.type === 'drill') drillIds.add(b.id); }));
  const notes = [...new Set(preview.flatMap(s => s.notes))];
  const sample = [0, Math.floor(preview.length / 2), preview.length - 1].map(i => preview[i]);
  const hasProgress = completedChallengeDays.size > 0;
  const prog = challengeProgramOf(ui.program);
  let qn = 0;
  const q = () => `${++qn}.`;

  return `
    <article id="challengeSetupCard" class="md-card-elevated md-card-pad md-chal-setup">
      ${challengeArtBox(prog ? prog.key : 'custom', 'md-art-tall')}
      <div>
        <span class="md-assist-badge">${prog ? `${prog.icon} ${prog.kind === 'hcp' ? 'Handicap-Weg' : 'Themen-Challenge'}` : 'Eigene Challenge'}</span>
        <h2 class="font-display" style="font-size: 1.2rem; font-weight: 800; margin-top: 0.35rem;">${prog ? `${prog.title}: Plane deine ${CHALLENGE_PROGRAM_DAYS} Tage` : `Stell dir deine ${CHALLENGE_CUSTOM_DAYS} Tage zusammen`}</h2>
      </div>

      ${prog ? `
      <div class="md-chal-preview">
        <p>${prog.pitch}</p>
        <p><strong>Inhalte:</strong> ${prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ')} · Niveau ${({ beginner: 'Einsteiger', intermediate: 'Fortgeschritten', advanced: 'Ambitioniert' })[prog.level]}</p>
        ${prog.note ? `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">health_and_safety</span>${prog.note}</p>` : ''}
        <p class="md-chal-block-text">${CHALLENGE_PROGRAM_DAYS} Tage mit 3 Einheiten pro Woche. Inhalte und Niveau sind fest – wo und wie lange du trainierst, stellst du hier ein.</p>
      </div>` : `
      <div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Worauf legst du den Fokus? <span>(bis zu ${CHALLENGE_MAX_FOCUS})</span></div>
        <div class="md-chal-chips">${CHALLENGE_FOCUS.map(f => chip(ui.focus.includes(f.key), `toggleSetupFocus('${f.key}')`, `${f.icon} ${f.label}`)).join('')}</div>
      </div>`}

      <div class="md-chal-q ${prog ? 'hidden' : ''}">
        <div class="md-chal-q-title">${prog ? '' : q()} Wie oft pro Woche?</div>
        <div class="md-segmented-group">${[2, 3, 4].map(n => `<button type="button" class="md-segmented-btn ${ui.perWeek === n ? 'selected' : ''}" onclick="setSetupPerWeek(${n})">${n}× pro Woche</button>`).join('')}</div>
      </div>

      <div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Wo trainierst du jeweils?</div>
        ${ui.slots.map((sk, idx) => `
          <div class="md-chal-slot">
            <span class="md-chal-slot-label">${idx + 1}. Einheit der Woche</span>
            <div class="md-chal-chips">${CHECKIN_PLACES.map(p => chip(sk === p.key, `setSetupSlot(${idx}, '${p.key}')`, `${p.icon} ${p.label}`)).join('')}</div>
          </div>`).join('')}
      </div>

      <div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Wie lange dauert eine Einheit?</div>
        <div class="md-chal-chips">${CHALLENGE_MINUTES.map(m => chip(ui.minutes === m, `setSetupValue('minutes', ${m})`, `${m} Min.`)).join('')}</div>
      </div>

      ${prog ? '' : `<div class="md-chal-q">
        <div class="md-chal-q-title">${q()} Dein Niveau</div>
        <div class="md-segmented-group">${[['beginner', 'Einsteiger'], ['intermediate', 'Fortgeschritten'], ['advanced', 'Ambitioniert']].map(([k, l]) => `<button type="button" class="md-segmented-btn ${ui.level === k ? 'selected' : ''}" onclick="setSetupValue('level', '${k}')">${l}</button>`).join('')}</div>
      </div>`}

      <label class="md-chal-q" style="display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap;">
        <span class="md-chal-q-title">${q()} Starttag</span>
        <input id="challengeSetupStart" type="date" class="md-date-input" value="${ui.start}" onchange="setSetupValue('start', this.value)" />
      </label>

      <div class="md-chal-preview">
        <div class="md-chal-q-title">Vorschau</div>
        <p><strong>${preview.length} Einheiten</strong> in ${challengeLengthDays(ui)} Tagen · ${Object.entries(placeCount).map(([k, n]) => `${n}× ${challengePlaceOf(k).icon} ${challengePlaceOf(k).label}`).join(' · ')} · ${drillIds.size} verschiedene Drills</p>
        <p>Phasen: Fundament → Variation → Druck & Test. Am ersten und letzten Tag misst ein kurzer Test deinen Fortschritt.</p>
        ${notes.map(n => `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>${n}</p>`).join('')}
        <div class="md-chal-sample">
          ${sample.map(s => `
            <div class="md-chal-sample-item">
              <div class="md-chal-sample-head">Tag ${s.day} · ${challengePlaceOf(s.place).icon} ${challengePlaceOf(s.place).label}</div>
              <div class="md-chal-sample-title">${s.focus}</div>
              <div class="md-chal-sample-drills">${s.blocks.filter(b => b.type !== 'warmup' && !b.repeat).map(b => b.type === 'test' ? b.title : (TRAINING_DRILLS.find(d => d.id === b.id)?.title || '')).join(' · ')}</div>
            </div>`).join('')}
        </div>
      </div>

      ${hasProgress ? `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>Deine ${completedChallengeDays.size} bisher absolvierten Einheiten bleiben als XP erhalten. Der Kalender beginnt neu.</p>` : ''}

      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
        <button type="button" class="md-text-btn" onclick="${customChallenge && !challengeSetupFromLibrary ? 'closeChallengeSetup()' : 'openChallengeLibrary()'}">${customChallenge && !challengeSetupFromLibrary ? 'Abbrechen' : 'Zurück zur Auswahl'}</button>
        <button type="button" class="md-filled-btn" onclick="startCustomChallenge()">
          <span class="material-symbols-rounded" style="font-size: 18px;">flag</span>
          <span>Challenge starten</span>
        </button>
      </div>
    </article>`;
}

// v4.131.0: Übungen einer eigenen Challenge-Einheit als Schritte – Ablauf wie beim spontanen Training
function customChallengeSteps(s) {
  const firstSession = getChallengeSessions()[0];
  return s.blocks.map(b => {
    if (b.type === 'warmup') {
      const w = GOLF_WARMUPS[b.key];
      return { min: b.min, title: b.title || 'Aufwärmen', meta: `${b.meta || 'Aufwärmen'} · ${b.min} Min.`, body: `
        ${b.gear && b.gear.length ? `<div class="ck-info"><strong>Material:</strong> ${mergeGear(b.gear).map(k => GOLF_GEAR[k].label).join(', ')}</div>` : ''}
        <ol class="ck-detail">${(b.steps || [b.text]).map(st => `<li>${st}</li>`).join('')}</ol>
        ${w && w.videoId ? `<button type="button" class="md-tonal-btn ck-video" onclick="openGolfWarmupVideo('${b.key}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` };
    }
    if (b.type === 'test') {
      const val = challengeTestResult(s.day, b.testKey);
      const before = s.isLast ? challengeTestResult(firstSession.day, b.testKey) : null;
      const delta = s.isLast && before !== null && val !== null ? val - before : null;
      return { min: b.min, title: b.title, tag: 'Test', meta: `${b.min} Min.`, body: `
        <div class="ck-info">${b.text}</div>
        ${b.gear && b.gear.length ? `<div class="ck-info"><strong>Material:</strong> ${mergeGear(b.gear).map(k => GOLF_GEAR[k].label).join(', ')}</div>` : ''}
        ${b.metronome && typeof drillMetronomeHtml === 'function' ? drillMetronomeHtml({ id: `test-${b.testKey}`, metronome: b.metronome }) : ''}
        <label class="md-chal-test-input" onclick="event.stopPropagation()">
          <span>Ergebnis</span>
          <input type="number" inputmode="numeric" min="0" max="${b.max}" value="${val === null ? '' : val}" onchange="setChallengeTestResult(${s.day}, '${b.testKey}', this.value)" aria-label="Ergebnis ${b.title}" />
          <span>${b.unit || `von ${b.max}`}</span>
        </label>
        ${s.isLast ? `<div class="md-chal-test-compare">Eingangstest: ${before === null ? '–' : b.unit ? `${before} ${b.unit}` : `${before} von ${b.max}`}${delta !== null ? ` · <strong>${delta > 0 ? '+' : ''}${delta}${b.unit ? ' m' : ''}</strong>` : ''}</div>` : ''}` };
    }
    const d = TRAINING_DRILLS.find(x => x.id === b.id);
    if (!d) return null;
    if (b.repeat) {
      return { min: b.min, title: d.title, tag: '2. Durchgang', meta: `${d.disciplineLabel} · ${b.min} Min.`, body: `<div class="ck-info">Gleicher Aufbau wie im 1. Durchgang – versuche, dein Ergebnis zu übertreffen.</div><div class="ck-info"><strong>Ziel:</strong> ${d.successGoal}</div>` };
    }
    const m = drillMastery(d.id);
    return { min: b.min, title: d.title, meta: `${d.disciplineLabel}${m.tier ? ` · ${m.tier.icon} ${m.tier.label}` : ''} · ${m.reps}× trainiert · ${b.min} Min.`, body: `
      <ol class="ck-detail">${d.steps.map(st => `<li>${st}</li>`).join('')}</ol>
      <div class="ck-info"><strong>Material:</strong> ${d.setupMaterial}</div>
      <div class="ck-info"><strong>Ziel:</strong> ${d.successGoal}</div>
      ${typeof drillMetronomeHtml === 'function' ? drillMetronomeHtml(d) : ''}
      ${d.videoId ? `<button type="button" class="md-tonal-btn ck-video" onclick="openCheckinDrillVideo('${d.id}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` };
  }).filter(Boolean);
}

function renderCustomSessionDetail(s) {
  const sessions = getChallengeSessions();
  const isDone = completedChallengeDays.has(s.day);
  const next = sessions.find(x => x.day > s.day);
  const place = challengePlaceOf(s.place);
  const steps = customChallengeSteps(s);

  // Trainingsmodus (v4.225.0): kurzer Kopf, gleich die Übungen; Prinzip und Material darunter
  if (challengeUnitRunning(s.day)) {
    return `
    ${challengeRunHeadHtml(`Einheit ${s.sessionNum}/${sessions.length} · Tag ${s.day}`, s.focus)}
    ${challengeRunnerHtml(s.day, steps, isDone)}
    ${renderPillarOfSession(s)}
    ${renderGearChecklist(s.day, s.gear || [])}`;
  }

  return `
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
      <span class="md-assist-badge font-mono">Einheit ${s.sessionNum}/${sessions.length} &bull; Tag ${s.day}</span>
      <span class="font-mono" style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-primary);">${s.duration}</span>
    </div>
    ${challengeWhenHtml(s.day, isDone)}
    <div>
      <div style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-tertiary);">${place.icon} ${place.label} · Phase ${s.phaseLabel}</div>
      <h2 class="font-display" style="font-size: 1.15rem; font-weight: 800; margin-top: 0.2rem;">${s.focus}</h2>
      <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.25rem;">${s.isFirst ? 'Der Eingangstest zeigt, wo du heute stehst. Am letzten Tag wiederholst du ihn.' : s.isLast ? 'Wiederhole die Tests vom ersten Tag und sieh, was die 40 Tage gebracht haben.' : s.phaseHint}</p>
    </div>
    ${s.notes.map(n => `<p class="md-chal-note"><span class="material-symbols-rounded" aria-hidden="true">info</span>${n}</p>`).join('')}
    ${renderPillarOfSession(s)}
    ${renderGearChecklist(s.day, s.gear || [])}
    ${challengeRunnerHtml(s.day, steps, isDone)}
    <div style="background-color: var(--md-sys-color-surface-container); border-radius: 0.95rem; padding: 0.7rem 0.9rem; font-size: 0.8rem; display: flex; align-items: center; gap: 0.5rem;">
      <span class="material-symbols-rounded" style="font-size: 18px; color: var(--md-sys-color-secondary);">schedule</span>
      <span>${next ? `Nächstes Training: <strong>Tag ${next.day} (${formatChallengeDateLabel(challengeStartDate, next.day)})</strong> · ${challengePlaceOf(next.place).icon} ${challengePlaceOf(next.place).label}` : 'Das ist deine letzte Einheit – Challenge-Abschluss!'}</span>
    </div>
`;
}

// Weg zu Scratch: Prinzip(e) der Spielstrategie dieser Einheit
function renderPillarOfSession(s) {
  return (s.pillars || []).map(id => renderOnePillar(SCRATCH_PILLARS.find(x => x.id === id))).join('');
}

function renderOnePillar(p) {
  if (!p) return '';
  return `<details class="md-lib-pillar md-fold" ${challengeFoldOpen.pillar ? 'open' : ''} ontoggle="challengeFoldOpen.pillar = this.open">
    <summary>
      <span class="md-lib-range"><span class="material-symbols-rounded filled" style="font-size: 16px; vertical-align: -3px;">emoji_events</span> Prinzip dieser Einheit · ${p.impactTag}</span>
      <strong>${p.title}</strong>
      <span class="material-symbols-rounded md-fold-chev" aria-hidden="true">expand_more</span>
    </summary>
    <div class="md-chal-block-text">${p.actionSteps[0]}</div>
    <div class="md-chal-block-text"><strong>So machen es Scratch-Golfer:</strong> ${p.benchmark}</div>
    <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
      <button type="button" class="md-text-btn" onclick="openStrategyPrinciple('${p.id}')">Mehr lesen</button>
    </div>
  </details>`;
}

function setChallengeLevel(lvl) {
  challengeLevel = lvl;
  savePersistedState();
  renderChallenge40View();
}

function setChallengeStartDate(isoDate) {
  if (!isoDate) return;
  challengeStartDate = isoDate;
  savePersistedState();
  renderChallenge40View();
}

/* Ablauf einer Challenge-Einheit wie beim spontanen Training (v4.131.0):
   vorher Übersicht und „Einheit starten“ (startet den Timer), dann Timer-Zeile mit Pause und Stopp,
   die aktuelle Übung im Fokus mit „Erledigt – nächste Übung“, Erledigte zusammengefasst, „Danach“.
   Mit der letzten Übung ist die Einheit abgeschlossen (XP, Zeit, Feier wie bisher).
   Abgehakte Übungen je Einheit liegen auf dem Gerät (gpg_chal_steps). */
const CHAL_STEPS_KEY = 'gpg_chal_steps';
const challengeRunUi = { open: -1, showDone: false };

function readChallengeSteps() {
  try { const o = JSON.parse(localStorage.getItem(CHAL_STEPS_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}

function challengeStepsDone(ref) {
  const v = readChallengeSteps()[ref];
  return new Set(Array.isArray(v) ? v.filter(n => Number.isInteger(n) && n >= 0) : []);
}

function writeChallengeSteps(ref, set) {
  try {
    const map = readChallengeSteps();
    delete map[ref];
    if (set.size) map[ref] = [...set].sort((a, b) => a - b);
    const keys = Object.keys(map).slice(-30);
    const out = {};
    keys.forEach(k => { out[k] = map[k]; });
    if (keys.length) localStorage.setItem(CHAL_STEPS_KEY, JSON.stringify(out));
    else localStorage.removeItem(CHAL_STEPS_KEY);
  } catch (e) { /* ignorieren */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
}

function challengeStepCount(dayNum) {
  const el = document.querySelector('#challengeSessionDetailCard [data-step-count]');
  return el ? Number(el.dataset.stepCount) : 0;
}

function toggleChallengeStep(dayNum, i, ev) {
  if (ev) ev.stopPropagation();
  if (challengeStatus === 'none' || completedChallengeDays.has(dayNum)) return;
  const ref = challengeActivityRef(dayNum);
  const done = challengeStepsDone(ref);
  if (done.has(i)) done.delete(i); else done.add(i);
  writeChallengeSteps(ref, done);
  challengeRunUi.open = -1;
  challengeRunUi.showDone = false;
  const total = challengeStepCount(dayNum);
  if (done.has(i) && total && done.size >= total) {
    toggleChallengeDayDone(dayNum);
    return;
  }
  renderChallenge40View();
  if (done.has(i)) requestAnimationFrame(() => document.querySelector('#challengeSessionDetailCard .ck-step.cur')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function toggleChallengeStepOpen(i) {
  challengeRunUi.open = challengeRunUi.open === i ? -1 : i;
  renderChallenge40View();
}

function startChallengeUnit(dayNum) {
  challengeRunUi.open = -1;
  challengeRunUi.showDone = false;
  startChallengeSessionTimer(dayNum);
  requestAnimationFrame(() => document.querySelector('#challengeSessionDetailCard .ck-step.cur')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

// Einheit wieder öffnen: auch die abgehakten Übungen zurücksetzen
function reopenChallengeUnit(dayNum) {
  toggleChallengeDayDone(dayNum);
  if (!completedChallengeDays.has(dayNum)) {
    writeChallengeSteps(challengeActivityRef(dayNum), new Set());
    renderChallenge40View();
  }
}

/* Läuft die Einheit gerade (Timer an oder schon Übungen abgehakt, noch nicht abgeschlossen)?
   Dann zeigt die Challenge nur das Nötige fürs Training (v4.225.0). */
function challengeUnitRunning(dayNum) {
  if (challengeStatus === 'none' || completedChallengeDays.has(dayNum)) return false;
  const ref = challengeActivityRef(dayNum);
  return isSessionTimerRunning('challenge', ref) || challengeStepsDone(ref).size > 0;
}

function challengeRunHeadHtml(kicker, title) {
  return `<div class="chal-run-head">
    <span class="chal-run-kicker font-mono">${kicker}</span>
    <h2 class="font-display chal-run-title">${title}</h2>
  </div>`;
}

function challengeRunnerHtml(dayNum, steps, isDone) {
  const ref = challengeActivityRef(dayNum);
  const active = challengeStatus !== 'none';
  const done = challengeStepsDone(ref);
  const running = isSessionTimerRunning('challenge', ref);
  const started = running || done.size > 0;
  const withMin = steps.every(st => typeof st.min === 'number');
  let t = 0;
  const times = steps.map(st => { const a = t; t += st.min || 0; return withMin ? `${a}–${t}′` : ''; });
  const count = `data-step-count="${steps.length}"`;

  if (isDone || !started || !active) {
    const list = `<ol class="ck-prev-list" aria-label="Übungen dieser Einheit">
      ${steps.map((st, n) => `<li><span class="ck-prev-n" aria-hidden="true">${isDone ? '✓' : n + 1}</span><span>${st.title}</span><small>${withMin ? `${st.min} Min.` : ''}</small></li>`).join('')}
    </ol>`;
    if (isDone) {
      return `<div class="md-chal-run" ${count}>
        <div class="ck-summary"><div><strong>Einheit absolviert ✓</strong> · ${steps.length} ${steps.length === 1 ? 'Übung' : 'Übungen'}</div></div>
        ${list}
        <button type="button" class="md-text-btn" style="align-self: flex-start;" onclick="reopenChallengeUnit(${dayNum})"><span class="material-symbols-rounded" style="font-size: 18px;">undo</span><span>Wieder als offen markieren</span></button>
      </div>`;
    }
    return `<div class="md-chal-run" ${count}>
      ${list}
      ${active ? `<button type="button" class="md-filled-btn ck-prev-start" onclick="openStartSheet('challenge', ${dayNum})">
        <span class="material-symbols-rounded" style="font-size: 20px;" aria-hidden="true">play_arrow</span><span>Einheit starten</span>
      </button>
      <button type="button" class="md-text-btn" style="align-self: center;" onclick="toggleChallengeDayDone(${dayNum})">Schon trainiert? Einheit abhaken</button>` : ''}
    </div>`;
  }

  const curIdx = steps.findIndex((_, i) => !done.has(i));
  const nextIdx = curIdx < 0 ? -1 : steps.findIndex((_, i) => i > curIdx && !done.has(i));
  const doneCount = steps.filter((_, i) => done.has(i)).length;
  const pct = Math.round((doneCount / Math.max(1, steps.length)) * 100);
  const rows = steps.map((st, i) => {
    const isCur = i === curIdx;
    const isOpen = isCur || challengeRunUi.open === i;
    const isDoneStep = done.has(i);
    return `<div class="ck-step ${isDoneStep ? 'done' : ''} ${isOpen ? 'open' : ''} ${isCur ? 'cur' : ''}" ${isCur ? '' : `onclick="toggleChallengeStepOpen(${i})"`}>
      <div class="ck-time">${times[i] || `${i + 1}.`}</div>
      <div class="ck-body">
        ${isCur ? `<div class="ck-cur-head"><span class="ck-cur-kicker">Jetzt · Übung ${i + 1} von ${steps.length}</span></div>` : ''}
        <div class="ck-title">${st.title}${st.tag ? ` <span class="ck-tag">${st.tag}</span>` : ''}</div>
        ${st.meta ? `<div class="ck-meta">${st.meta}</div>` : ''}
        ${isOpen ? st.body : ''}
      </div>
      <button type="button" class="ck-check" onclick="toggleChallengeStep(${dayNum}, ${i}, event)" aria-label="Erledigt"><span class="material-symbols-rounded ${isDoneStep ? 'filled' : ''}">${isDoneStep ? 'check_circle' : 'radio_button_unchecked'}</span></button>
      ${isCur ? `<button type="button" class="md-filled-btn ck-cur-done" onclick="toggleChallengeStep(${dayNum}, ${i}, event)">
        <span class="material-symbols-rounded" style="font-size: 20px;" aria-hidden="true">check</span>
        <span>${nextIdx < 0 ? 'Erledigt – Einheit abschließen' : 'Erledigt – nächste Übung'}</span>
      </button>` : ''}
    </div>`;
  });
  const doneIdx = steps.map((_, i) => i).filter(i => done.has(i));
  const upcoming = steps.map((_, i) => i).filter(i => !done.has(i) && i !== curIdx);
  return `<div class="md-chal-run" ${count}>
    <div class="ck-summary chal-run-summary">
      <div class="chal-run-progress">
        <div class="ck-progress"><div class="ck-progress-fill" style="width: ${pct}%;"></div></div>
        <div class="ck-progress-label font-mono">${doneCount}/${steps.length} erledigt</div>
      </div>
      ${running ? '' : sessionTimerRowHtml('challenge', ref, `startChallengeSessionTimer(${dayNum})`, true)}
    </div>
    <div class="ck-steps">
      ${doneIdx.length ? `<button type="button" class="ck-done-toggle" onclick="challengeRunUi.showDone = !challengeRunUi.showDone; renderChallenge40View()" aria-expanded="${challengeRunUi.showDone}">
        <span class="material-symbols-rounded filled" aria-hidden="true">check_circle</span>
        <span>${doneIdx.length} ${doneIdx.length === 1 ? 'Übung' : 'Übungen'} erledigt</span>
        <span class="material-symbols-rounded" aria-hidden="true">${challengeRunUi.showDone ? 'expand_less' : 'expand_more'}</span>
      </button>
      ${challengeRunUi.showDone ? doneIdx.map(i => rows[i]).join('') : ''}` : ''}
      ${curIdx >= 0 ? rows[curIdx] : ''}
      ${upcoming.length ? `<div class="ck-next-label">Danach</div>${upcoming.map(i => rows[i]).join('')}` : ''}
    </div>
    <button type="button" class="md-text-btn" style="align-self: center;" onclick="toggleChallengeDayDone(${dayNum})">Einheit vorzeitig abschließen</button>
  </div>`;
}

function selectChallengeDay(dayNum) {
  if (selectedChallengeDay !== dayNum) { challengeRunUi.open = -1; challengeRunUi.showDone = false; challengeFoldOpen.gear = false; challengeFoldOpen.pillar = false; }
  selectedChallengeDay = dayNum;
  renderChallenge40View();
}

function toggleChallengeDayDone(dayNum) {
  if (challengeStatus === 'none') return;
  if (isChallengePaused()) resumeChallenge(true);
  const sessions = getChallengeSessions();
  const session = sessions.find(s => s.day === dayNum);
  const today = localDateKey();
  const drillIds = session && session.custom ? [...new Set(session.blocks.filter(b => b.type === 'drill').map(b => b.id))] : [];
  if (completedChallengeDays.has(dayNum)) {
    // Zurücknehmen nur nach Rückfrage (v4.95.0)
    const lost = ['die XP', 'den Eintrag im Verlauf samt Trainingszeit'];
    if (drillIds.length && customChallenge && customChallenge.doneOn[dayNum] === today) lost.push(`die ${drillIds.length} Drill-Wiederholungen`);
    if (!window.confirm(`Einheit ${session ? session.sessionNum : dayNum} wieder als offen markieren?\n\nDu verlierst ${lost.slice(0, -1).join(', ')}${lost.length > 1 ? ' und ' : ''}${lost[lost.length - 1]} dieser Einheit.`)) return;
    completedChallengeDays.delete(dayNum);
    removeActivityEvent(challengeActivityRef(dayNum));
    // Drills, die mit dieser Einheit heute eingetragen wurden, wieder herausnehmen
    if (customChallenge && customChallenge.doneOn[dayNum] === today) {
      drillIds.forEach(id => { removeRep('drill', id, today); removeActivityEvent(`drill-${id}@${today}`); });
    }
    if (customChallenge) delete customChallenge.doneOn[dayNum];
  } else {
    withXpFeedback(() => {
      completedChallengeDays.add(dayNum);
      if (customChallenge) customChallenge.doneOn[dayNum] = today;
      recordActivityEvent(
        challengeActivityRef(dayNum),
        'challenge',
        `${challengeDisplayName()} · Tag ${dayNum}`,
        session ? `${session.focus} (${session.duration})` : 'Trainingseinheit absolviert',
        35
      );
      // Jeder Drill der Einheit zählt als Wiederholung
      drillIds.forEach(id => {
        if (addRep('drill', id, today)) {
          const d = TRAINING_DRILLS.find(x => x.id === id);
          recordActivityEvent(`drill-${id}@${today}`, 'drill', d ? d.title : 'Trainings-Drill', `${d ? d.disciplineLabel : 'Drill'} · ${repDates('drill', id).length}. Trainingstag`, 12);
        }
      });
    }, () => `Einheit ${session ? session.sessionNum : ''} geschafft ✓`);
    applyMeasuredChallengeMinutes(challengeActivityRef(dayNum));
    const nextUnfinished = sessions.find(s => s.day > dayNum && !completedChallengeDays.has(s.day));
    if (nextUnfinished) selectedChallengeDay = nextUnfinished.day;
    const total = challengeTotal();
    if (completedChallengeDays.size >= total) {
      celebrate('Challenge abgeschlossen! 🏆', `${challengeDisplayName()}: alle ${total} Einheiten geschafft.`, { icon: 'military_tech', big: true });
    } else {
      celebrate('Einheit geschafft!', `${completedChallengeDays.size} von ${total} Einheiten · ${challengeDisplayName()}`, { icon: 'task_alt' });
    }
  }
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
}

function jumpToNextChallengeSession() {
  const sessions = getChallengeSessions();
  const nextSession = sessions.find(s => !completedChallengeDays.has(s.day)) || sessions[0];
  if (nextSession) {
    selectedChallengeDay = nextSession.day;
    renderChallenge40View();
    scrollToCurrentChallengeStep();
  }
}

function resetChallenge40Progress() {
  if (!confirmReset('Deinen Challenge-Fortschritt (Einheiten, Testergebnisse und Packliste – der Kalender startet heute neu)')) return;
  const sessions = getChallengeSessions();
  completedChallengeDays.forEach(d => {
    removeActivityEvent(challengeActivityRef(d));
    // Wie beim Abwählen einer Einheit: die mit ihr eingetragenen Drill-Wiederholungen wieder herausnehmen
    const doneDay = customChallenge ? customChallenge.doneOn[d] : null;
    const s = sessions.find(x => x.day === d);
    if (doneDay && s && s.custom) {
      [...new Set(s.blocks.filter(b => b.type === 'drill').map(b => b.id))].forEach(id => {
        removeRep('drill', id, doneDay);
        removeActivityEvent(`drill-${id}@${doneDay}`);
      });
    }
  });
  completedChallengeDays.clear();
  if (customChallenge) { customChallenge.tests = {}; customChallenge.doneOn = {}; }
  clearChallengeGear();
  challengeStartDate = localDateKey();
  selectedChallengeDay = getChallengeSessions()[0].day;
  savePersistedState();
  updateChallengeMenuBadge();
  renderChallenge40View();
}

function updateChallengeMenuBadge() {
  const str = `${completedChallengeDays.size}/${challengeTotal()}`;
  const dropBadge = document.getElementById('dropdownChallengeBadge');
  const headerBadge = document.getElementById('challengeProgressBadge');
  if (dropBadge) dropBadge.textContent = str;
  if (headerBadge) headerBadge.textContent = `${completedChallengeDays.size} / ${challengeTotal()} Einheiten`;
}

/* Kompakte Kopfkarte (v4.132.0): läuft eine Challenge, zeigt sie nur Titel, Fortschritt und
   die nächste Einheit. Wechseln, Anpassen, Pausieren, Beenden und Starttag stehen unter „Verwalten“. */
let challengeManageOpen = false;
function toggleChallengeManage() {
  challengeManageOpen = !challengeManageOpen;
  renderChallenge40View();
}

function renderChallenge40View() {
  updateChallengeMenuBadge();
  const sessions = getChallengeSessions();
  const total = sessions.length;
  const cfg = customChallenge ? customChallenge.config : null;

  const prog = cfg ? challengeProgramOf(cfg.program) : null;
  const modeBadge = document.getElementById('challengeModeBadge');
  if (modeBadge) modeBadge.textContent = cfg
    ? `${prog ? (prog.kind === 'hcp' ? 'Handicap-Weg' : 'Themen-Challenge') : 'Eigene Challenge'} · ${total} Einheiten · ${cfg.perWeek}× pro Woche`
    : `Klassisch · ${total} Einheiten · 3× pro Woche`;
  const headerArt = document.getElementById('challengeHeaderArt');
  const artKey = activeProgramKey();
  if (headerArt && artKey && headerArt.dataset.key !== artKey) {
    headerArt.innerHTML = challengeArtBox(artKey, 'md-art-tall');
    headerArt.dataset.key = artKey;
  }
  const titleEl = document.getElementById('challengeTitle');
  if (titleEl) titleEl.textContent = prog ? `${prog.icon} ${prog.title}` : cfg ? 'Eigene 30-Tage-Challenge' : 'Klassische Allround-Challenge';
  const modeInfo = document.getElementById('challengeModeInfo');
  if (modeInfo) modeInfo.textContent = cfg
    ? `${cfg.focus.map(k => CHALLENGE_FOCUS.find(f => f.key === k).label).join(', ')} · ${[...new Set(cfg.slots)].map(k => challengePlaceOf(k).icon + ' ' + challengePlaceOf(k).label).join(', ')} · ${cfg.minutes} Min.`
    : 'Allround-Programm für Range und Übungsgrün.';
  document.getElementById('challengeLevelGroup')?.classList.toggle('hidden', !!cfg);
  document.getElementById('challengeAdjustBtn')?.classList.toggle('hidden', !cfg);
  const calHint = document.getElementById('challengeCalendarHint');
  if (calHint) calHint.textContent = `${cfg ? cfg.perWeek : 3} Trainingstage pro Woche`;
  const calTitle = document.getElementById('challengeCalendarTitle');
  if (calTitle) calTitle.textContent = `${challengeLengthDays()}-Tage-Trainingskalender`;

  if (challengeStatus === 'none' && !challengeSetupUi) challengeLibraryOpen = true;
  const paused = isChallengePaused();
  const pauseLabel = document.getElementById('challengePauseLabel');
  if (pauseLabel) pauseLabel.textContent = paused ? 'Fortsetzen' : 'Pausieren';
  const pauseIcon = document.getElementById('challengePauseIcon');
  if (pauseIcon) pauseIcon.textContent = paused ? 'play_circle' : 'pause_circle';
  // „Zur nächsten Einheit“ entfällt (v4.133.0): die nächste offene Einheit ist ohnehin ausgewählt.
  // Bleibt nur pausiert – als „Fortsetzen“.
  const nextBtn = document.getElementById('challengeNextBtn');
  if (nextBtn) { nextBtn.textContent = 'Fortsetzen'; nextBtn.classList.toggle('hidden', !paused); }
  document.getElementById('challengeMainLayout')?.classList.toggle('md-chal-paused', paused);

  const libraryHost = document.getElementById('challengeLibraryHost');
  if (libraryHost) libraryHost.innerHTML = challengeLibraryOpen && !challengeSetupUi ? renderChallengeLibrary() : '';
  const setupHost = document.getElementById('challengeSetupHost');
  if (setupHost) setupHost.innerHTML = challengeSetupUi ? renderChallengeSetup() : '';
  const overlay = !!challengeSetupUi || challengeLibraryOpen;
  document.getElementById('challengeMainLayout')?.classList.toggle('hidden', overlay);
  document.getElementById('challengeHeaderCard')?.classList.toggle('hidden', overlay);
  if (overlay) return;
  const compact = challengeStatus !== 'none' && !challengeManageOpen;
  document.getElementById('challengeHeaderCard')?.classList.toggle('chal-compact', compact);
  const manageBtn = document.getElementById('challengeManageBtn');
  if (manageBtn) {
    manageBtn.setAttribute('aria-expanded', String(!compact));
    manageBtn.innerHTML = `<span class="material-symbols-rounded" style="font-size: 18px;">${compact ? 'tune' : 'expand_less'}</span><span>${compact ? 'Verwalten' : 'Weniger'}</span>`;
  }

  document.querySelectorAll('.challenge-lvl-btn').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.lvl === challengeLevel);
  });

  const dateInput = document.getElementById('challengeStartDateInput');
  if (dateInput) dateInput.value = challengeStartDate;

  const todayIso = localDateKey();
  const nextSession = sessions.find(s => !completedChallengeDays.has(s.day));
  const nextBannerText = document.getElementById('challengeNextWorkoutText');
  if (nextBannerText) {
    if (paused) {
      nextBannerText.innerHTML = challengePauseLabel()
        ? `<strong>Pausiert ${escRound(challengePauseLabel())}</strong> – danach geht es automatisch weiter, die offenen Einheiten verschieben sich um die Pausentage.`
        : `<strong>Pausiert seit ${challengePausedOn.split('-').reverse().join('.')}</strong> – beim Fortsetzen verschieben sich die offenen Einheiten um die Pausentage.`;
    } else if (!nextSession) {
      nextBannerText.innerHTML = `<strong>Glückwunsch!</strong> Du hast alle ${total} Einheiten deiner Challenge abgeschlossen!`;
    } else {
      const nextDateStr = formatChallengeDateLabel(challengeStartDate, nextSession.day);
      const nextIso = getChallengeIsoForDay(challengeStartDate, nextSession.day);
      let timingHint = '';
      if (nextIso === todayIso) {
        timingHint = ', heute fällig';
      } else if (nextIso > todayIso) {
        const diffDays = Math.round((new Date(nextIso) - new Date(todayIso)) / 86400000);
        timingHint = diffDays === 1 ? ', morgen fällig' : `, in ${diffDays} Tagen`;
      } else {
        timingHint = ', bereit zum Nachholen';
      }
      nextBannerText.innerHTML = `Nächste Einheit: <strong>Tag ${nextSession.day} (${nextDateStr})</strong>${timingHint} – ${nextSession.focus}`;
    }
  }

  const calGrid = document.getElementById('challengeCalendarGrid');
  calGrid?.classList.toggle('hidden', !challengeFoldOpen.calendar);
  document.getElementById('challengeCalendarToggle')?.setAttribute('aria-expanded', String(challengeFoldOpen.calendar));
  const calChev = document.getElementById('challengeCalendarChevron');
  if (calChev) calChev.textContent = challengeFoldOpen.calendar ? 'expand_less' : 'expand_more';
  if (calGrid) {
    const sessionByDay = new Map(sessions.map(s => [s.day, s]));
    let html = '';
    for (let d = 1; d <= challengeLengthDays(); d++) {
      const session = sessionByDay.get(d);
      const dateLabel = formatChallengeDateLabel(challengeStartDate, d);
      const dayIso = getChallengeIsoForDay(challengeStartDate, d);
      const isToday = dayIso === todayIso;

      if (session) {
        const isDone = completedChallengeDays.has(d);
        const isSelected = selectedChallengeDay === d;
        html += `
          <button type="button" onclick="selectChallengeDay(${d})" class="md-cal-day training-day ${isDone ? 'done-day' : ''} ${isSelected ? 'selected-day' : ''} ${isToday ? 'today-ring' : ''}" title="Tag ${d} (${dateLabel}): ${session.focus}">
            <span class="font-mono" style="font-size: 0.72rem; font-weight: 800;">Tag ${d}</span>
            <span class="font-mono" style="font-size: 0.65rem; opacity: 0.8;">${dateLabel}</span>
            ${session.custom && !isDone
              ? `<span style="font-size: 15px; line-height: 1;" aria-label="${challengePlaceOf(session.place).label}">${challengePlaceOf(session.place).icon}</span>`
              : `<span class="material-symbols-rounded ${isDone ? 'filled' : ''}" style="font-size: 16px; color: var(--md-sys-color-primary);">${isDone ? 'check_circle' : 'sports_golf'}</span>`}
          </button>
        `;
      } else {
        html += `
          <div class="md-cal-day rest-day ${isToday ? 'today-ring' : ''}" title="Tag ${d} (${dateLabel}): Regeneration / Pause">
            <span class="font-mono" style="font-size: 0.7rem; font-weight: 700;">Tag ${d}</span>
            <span class="font-mono" style="font-size: 0.63rem; opacity: 0.75;">${dateLabel}</span>
            <span style="font-size: 0.62rem; font-weight: 600;">Pause</span>
          </div>
        `;
      }
    }
    calGrid.innerHTML = html;
  }

  const detailCard = document.getElementById('challengeSessionDetailCard');
  // Trainingsmodus: Kopf und Kalender treten zurück, die Einheit steht oben (v4.225.0)
  const shownSession = sessions.find(s => s.day === selectedChallengeDay) || sessions[0];
  document.getElementById('tabChallenge')?.classList.toggle('chal-running', !!shownSession && challengeUnitRunning(shownSession.day));
  if (detailCard) {
    const activeSession = shownSession;
    if (activeSession.custom) { detailCard.innerHTML = renderCustomSessionDetail(activeSession); return; }
    const plan = activeSession.levels[challengeLevel] || activeSession.levels.beginner;
    const extras = CLASSIC_PLAN_EXTRAS[`${activeSession.origDay}-${activeSession.levels[challengeLevel] ? challengeLevel : 'beginner'}`] || {};
    const isDone = completedChallengeDays.has(activeSession.day);
    const nextClassic = sessions.find(x => x.day > activeSession.day);
    const nextDayNum = nextClassic ? nextClassic.day : null;
    const nextDayLabel = nextDayNum ? `Tag ${nextDayNum} (${formatChallengeDateLabel(challengeStartDate, nextDayNum)})` : 'Challenge-Abschluss!';

    if (challengeUnitRunning(activeSession.day)) {
      detailCard.innerHTML = `
        ${challengeRunHeadHtml(`Einheit ${activeSession.sessionNum}/${total} · Tag ${activeSession.day}`, plan.title)}
        ${challengeRunnerHtml(activeSession.day, classicChallengeSteps(activeSession), isDone)}
        ${renderGearChecklist(activeSession.day, extras.gear || [])}`;
      return;
    }

    detailCard.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
        <span class="md-assist-badge font-mono">Einheit ${activeSession.sessionNum}/${total} &bull; Tag ${activeSession.day}</span>
        <span class="font-mono" style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-primary);">${activeSession.duration}</span>
      </div>
      ${challengeWhenHtml(activeSession.day, isDone)}

      <div>
        <div style="font-size: 0.76rem; font-weight: 700; color: var(--md-sys-color-tertiary);">${activeSession.focus}</div>
        <h2 class="font-display" style="font-size: 1.15rem; font-weight: 800; margin-top: 0.2rem;">${plan.title}</h2>
        <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.25rem;">
          <strong>Trainingsziel:</strong> ${plan.goal}
        </p>
      </div>

      ${renderGearChecklist(activeSession.day, extras.gear || [])}

      ${challengeRunnerHtml(activeSession.day, classicChallengeSteps(activeSession), isDone)}

      <div style="background-color: var(--md-sys-color-surface-container); border-radius: 0.95rem; padding: 0.7rem 0.9rem; font-size: 0.8rem; display: flex; align-items: center; gap: 0.5rem;">
        <span class="material-symbols-rounded" style="font-size: 18px; color: var(--md-sys-color-secondary);">schedule</span>
        <span>Danach 2 Tage Regeneration &rarr; Nächstes Training: <strong>${nextDayLabel}</strong></span>
      </div>

      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; padding-top: 0.35rem; border-top: 1px solid var(--md-sys-color-outline-variant);">
        <button type="button" onclick="openChallengeVideo(${activeSession.sessionNum})" class="md-text-btn">
          <span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span>
          <span>Übungs-Video</span>
        </button>

      </div>
    `;
  }
}

// Übungen einer klassischen Challenge-Einheit (Stufe wie gewählt) als Schritte
function classicChallengeSteps(s) {
  const lvl = s.levels[challengeLevel] ? challengeLevel : 'beginner';
  const plan = s.levels[lvl];
  const extras = CLASSIC_PLAN_EXTRAS[`${s.origDay}-${lvl}`] || {};
  return plan.exercises.map((ex, i) => {
    const d = extras.drills && extras.drills[i] ? TRAINING_DRILLS.find(x => x.id === extras.drills[i]) : null;
    return d ? { title: d.title, meta: ex, body: `
      <ol class="ck-detail">${d.steps.map(st => `<li>${st}</li>`).join('')}</ol>
      <div class="ck-info"><strong>Material:</strong> ${d.setupMaterial}</div>
      <div class="ck-info"><strong>Ziel im Drill:</strong> ${d.successGoal}</div>
      ${typeof drillMetronomeHtml === 'function' ? drillMetronomeHtml(d) : ''}
      ${d.videoId ? `<button type="button" class="md-tonal-btn ck-video" onclick="openCheckinDrillVideo('${d.id}', event)"><span class="material-symbols-rounded" style="font-size: 18px;">smart_display</span><span>Video ansehen</span></button>` : ''}` } : { title: ex, meta: '', body: '' };
  });
}

// Schritte und Titel jeder Einheit (eigene oder klassische) – auch für das Start-Fenster
function challengeSessionSteps(s) {
  return s.custom ? customChallengeSteps(s) : classicChallengeSteps(s);
}

function challengeSessionTitle(s) {
  return s.custom ? s.focus : (s.levels[challengeLevel] || s.levels.beginner).title;
}

function startChallengeFromPromo() {
  closeChallengePromoModal();
  switchMainTab('stats');
}
