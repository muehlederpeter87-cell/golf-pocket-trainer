/* Golf Pocket Trainer – Golfregeln mit Skizzen, Spielstrategie (8 Prinzipien, früher „Weg zu Scratch“).
   Klassisches Skript (global), geladen vor js/app.js. */

/* ========================================================================
   TAB 5: OFFICIAL EUROPEAN GOLF RULES (2023–2027) & TACTICAL SKETCHES
   ======================================================================== */
function setRulesFilter(catKey) {
  currentRulesFilter = catKey;
  renderRulesView();
}

function clearRulesSearch() {
  const inp = document.getElementById('rulesSearchInput');
  if (inp) inp.value = '';
  renderRulesView();
}

/* ========================================================================
   REGEL-SKIZZEN (Draufsicht, Fahne links, gespielt wird von rechts)
   Erleichterungsbereiche geometrisch korrekt: nicht näher zur Fahne
   (Maske mit Kreis um das Loch), nicht in der Penalty Area / auf dem Weg.
   ======================================================================== */
function getRuleSketchSVG(ruleId) {
  const W = 360, H = 190;
  const green = 'var(--svg-turf-stroke)';
  const reliefFill = 'rgba(46, 160, 90, 0.28)';
  const red = '#C62828', yellowFill = '#FDE68A', yellowLine = '#CA8A04';
  const T = (x, y, txt, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" fill="${o.c || 'var(--svg-text-main)'}" font-size="${o.s || 10.5}" font-weight="${o.w || 700}">${txt}</text>`;
  const flag = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#1f2937"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 30}" stroke="#374151" stroke-width="1.6"/><path d="M${x} ${y - 30} l14 4.5 l-14 4.5 Z" fill="${red}"/>${T(x, y + 15, 'Fahne', { s: 9.5, c: 'var(--svg-text-sub)' })}`;
  const ball = (x, y, c = '#181D18') => `<circle cx="${x}" cy="${y}" r="4.6" fill="#fff" stroke="${c}" stroke-width="1.6"/>`;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const along = (a, b, len) => { const d = dist(a, b) || 1; return [a[0] + (b[0] - a[0]) / d * len, a[1] + (b[1] - a[1]) / d * len]; };
  const f = v => v.toFixed(1);
  const legend = rows => rows.map((r, i) => `<circle cx="14" cy="${H - 34 + i * 15}" r="4" fill="${r[0]}"/>${T(24, H - 30 + i * 15, r[1], { a: 'start', s: 9.8, w: 600 })}`).join('');
  // Bereich um einen Punkt, der nicht näher zur Fahne liegt und optional Flächen ausspart
  const reliefCircle = (id, c, r, hole, cutouts = '') => `
    <mask id="${id}"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/><circle cx="${hole[0]}" cy="${hole[1]}" r="${f(dist(hole, c))}" fill="#000"/>${cutouts}</mask>
    <circle cx="${f(c[0])}" cy="${f(c[1])}" r="${r}" fill="${reliefFill}" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 3" mask="url(#${id})"/>`;
  // Schnittpunkt Flugbahn -> Ellipse (Ball von außen nach innen)
  const ellipseHit = (from, to, cx, cy, rx, ry) => {
    let lo = 0, hi = 1;
    const inside = t => { const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t; return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1; };
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (inside(m)) hi = m; else lo = m; }
    return [from[0] + (to[0] - from[0]) * hi, from[1] + (to[1] - from[1]) * hi];
  };
  const wrap = (label, body) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${body}</svg>`;
  const grass = `<rect x="0" y="0" width="${W}" height="${H - 44}" rx="10" fill="var(--svg-turf-fill)"/>`;

  const penaltyArea = isRed => {
    const hole = [30, 92], last = [338, 34], water = [168, 96];
    const cx = 168, cy = 90, rx = 52, ry = 36;
    const X = ellipseHit(last, water, cx, cy, rx, ry);
    const far = along(hole, X, 330);
    const D = along(hole, X, dist(hole, X) + 62);
    const col = isRed ? red : yellowLine;
    let body = grass + `
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${isRed ? '#FECACA' : yellowFill}" stroke="${col}" stroke-width="2.4" stroke-dasharray="7 4"/>
      ${T(cx, cy - 12, isRed ? 'Rote Penalty Area' : 'Gelbe Penalty Area', { c: isRed ? '#991B1B' : '#854D0E', s: 10 })}
      ${flag(hole[0], hole[1])}
      <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(far[0])}" y2="${f(far[1])}" stroke="${green}" stroke-width="1.4" stroke-dasharray="5 4"/>
      <path d="M${last[0]} ${last[1]} Q ${(last[0] + water[0]) / 2 + 20} ${Math.min(last[1], water[1]) - 22} ${water[0]} ${water[1]}" fill="none" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="2 3"/>
      ${ball(water[0], water[1], '#6b7280')}
      ${ball(last[0], last[1])}${T(last[0] - 4, last[1] - 10, 'letzter Schlag', { s: 9.5, a: 'end' })}
      <circle cx="${f(X[0])}" cy="${f(X[1])}" r="4" fill="${col}"/>${T(X[0] + 4, X[1] - 9, 'X', { a: 'start', c: col, s: 11, w: 800 })}
      <circle cx="${f(D[0])}" cy="${f(D[1])}" r="11" fill="${reliefFill}" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 3"/>
      ${T(D[0] + 6, D[1] - 16, '② auf der Linie', { s: 9.5, c: green })}`;
    if (isRed) {
      body += reliefCircle(`m-red-lat`, X, 24, hole, `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000"/>`);
      body += T(X[0] + 8, X[1] + 40, '③ 2 SL seitlich', { a: 'start', s: 9.5, c: green });
    } else {
      body += T(cx, cy + ry + 14, 'keine seitliche Erleichterung', { s: 9.5, c: '#854D0E' });
    }
    body += legend([
      ['#6b7280', '① Zurück zum letzten Schlag · ② beliebig weit zurück auf Linie Fahne–X'],
      [green, isRed ? '③ Nur bei Rot: 2 SL ab X, nicht näher zur Fahne · je +1 Strafschlag' : 'Jeweils 1 Strafschlag · X = wo der Ball die Grenze zuletzt kreuzte']
    ]);
    return wrap(isRed ? 'Skizze rote Penalty Area' : 'Skizze gelbe Penalty Area', body);
  };

  const sketches = {
    'rule-search': () => {
      const hole = [30, 118], tee = [336, 118];
      const A = [182, 30];
      const rA = dist(hole, A);
      const fairY = 92;
      const B = [hole[0] + Math.sqrt(rA * rA - (hole[1] - fairY) ** 2), fairY];
      const dB = [(B[0] - hole[0]) / rA, (B[1] - hole[1]) / rA];
      const nB = [-dB[1], dB[0]];
      const B2 = [B[0] + nB[0] * 22, B[1] + nB[1] * 22];
      const dA = [(A[0] - hole[0]) / rA, (A[1] - hole[1]) / rA];
      const Af = [A[0] + dA[0] * 160, A[1] + dA[1] * 160];
      const Bf = [B2[0] + dB[0] * 160, B2[1] + dB[1] * 160];
      return wrap('Skizze Aus, verlorener Ball und Platzregel E-5', `
        <rect x="0" y="0" width="${W}" height="30" fill="#FFDAD6" opacity="0.8"/>${T(14, 20, 'AUS', { a: 'start', c: '#991B1B', w: 800 })}
        <rect x="0" y="30" width="${W}" height="${H - 74}" fill="var(--svg-turf-fill)"/>
        <rect x="8" y="${fairY}" width="${W - 16}" height="52" rx="22" fill="rgba(46,160,90,0.18)"/>${T(W - 18, fairY + 46, 'Fairway', { a: 'end', s: 9.5, c: 'var(--svg-text-sub)' })}
        <line x1="0" y1="30" x2="${W}" y2="30" stroke="#fff" stroke-width="3"/>
        ${[20, 80, 140, 200, 260, 320].map(x => `<circle cx="${x}" cy="30" r="3.6" fill="#fff" stroke="#181D18" stroke-width="1.2"/>`).join('')}
        <mask id="m-e5"><rect x="0" y="30" width="${W}" height="${H - 74}" fill="#fff"/><circle cx="${hole[0]}" cy="${hole[1]}" r="${f(rA)}" fill="#000"/></mask>
        <path d="M${f(A[0])} ${f(A[1])} L${f(Af[0])} ${f(Af[1])} L${f(Bf[0])} ${f(Bf[1])} L${f(B2[0])} ${f(B2[1])} Z" fill="rgba(2,132,199,0.22)" stroke="#0284c7" stroke-width="1.3" stroke-dasharray="4 3" mask="url(#m-e5)"/>
        <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(A[0])}" y2="${f(A[1])}" stroke="#0284c7" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(B[0])}" y2="${f(B[1])}" stroke="#0284c7" stroke-width="1" stroke-dasharray="3 3"/>
        ${flag(hole[0], hole[1])}
        <path d="M${tee[0]} ${tee[1]} Q 260 30 ${A[0]} ${A[1]} L ${A[0] - 12} 14" fill="none" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="2 3"/>
        ${ball(A[0] - 12, 14, '#991B1B')}
        ${ball(tee[0], tee[1])}${T(tee[0] - 9, tee[1] + 4, 'letzter Schlag', { s: 9.5, a: 'end' })}
        <circle cx="${f(A[0])}" cy="${f(A[1])}" r="3.5" fill="#0284c7"/>${T(A[0] - 6, A[1] + 14, 'A', { c: '#0284c7', w: 800 })}
        <circle cx="${f(B[0])}" cy="${f(B[1])}" r="3.5" fill="#0284c7"/>${T(B[0] - 8, B[1] - 6, 'B', { c: '#0284c7', w: 800 })}
        ${T(250, 76, 'E-5-Bereich', { s: 9.5, c: '#0369a1' })}
        ${legend([
          ['#6b7280', 'Regel 18.2: +1, neu vom letzten Schlagpunkt (provisorisch)'],
          ['#0284c7', 'Platzregel E-5: +2, zwischen Linien Fahne–A und Fahne–B']
        ])}`);
    },
    'rule-penalty-yellow': () => penaltyArea(false),
    'rule-penalty-red': () => penaltyArea(true),
    'rule-unplayable': () => {
      const hole = [30, 96], P = [214, 82], last = [336, 128];
      const far = along(hole, P, 330), D = along(hole, P, dist(hole, P) + 78);
      return wrap('Skizze unspielbarer Ball', grass + `
        ${flag(hole[0], hole[1])}
        <line x1="${hole[0]}" y1="${hole[1]}" x2="${f(far[0])}" y2="${f(far[1])}" stroke="${green}" stroke-width="1.4" stroke-dasharray="5 4"/>
        ${reliefCircle('m-unpl', P, 30, hole)}
        <circle cx="${P[0] - 6}" cy="${P[1] - 8}" r="15" fill="#2f5e3a"/><circle cx="${P[0] + 9}" cy="${P[1] - 4}" r="13" fill="#3b7148"/><circle cx="${P[0] + 1}" cy="${P[1] - 18}" r="12" fill="#24502f"/>
        ${ball(P[0], P[1] + 6)}
        <circle cx="${f(D[0])}" cy="${f(D[1])}" r="11" fill="${reliefFill}" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 3"/>
        ${T(D[0] + 4, D[1] - 16, '② Linie zurück', { s: 9.5, c: green })}
        ${T(P[0] + 2, P[1] + 46, '③ 2 SL, nicht näher', { s: 9.5, c: green })}
        <path d="M${last[0]} ${last[1]} Q 290 140 ${P[0]} ${P[1] + 6}" fill="none" stroke="#6b7280" stroke-width="1.3" stroke-dasharray="2 3"/>
        ${ball(last[0], last[1])}${T(last[0] - 2, last[1] - 10, '① letzter Schlag', { s: 9.5, a: 'end' })}
        ${legend([
          ['#6b7280', '① Zurück zum letzten Schlag · ② Linie Fahne–Ball (1 SL)'],
          [green, '③ 2 SL ab Ball, nicht näher zur Fahne · je 1 Strafschlag']
        ])}`);
    },
    'rule-free-relief': () => {
      const hole = [30, 92], B = [205, 92], N = [240, 92];
      return wrap('Skizze straflose Erleichterung vom Cartweg', grass + `
        <rect x="188" y="0" width="34" height="${H - 44}" fill="#cbd5e1"/>${T(205, 16, 'Weg', { s: 9.5, c: '#475569' })}
        ${flag(hole[0], hole[1])}
        ${reliefCircle('m-free', N, 13, hole, `<rect x="188" y="0" width="34" height="${H}" fill="#000"/>`)}
        ${ball(B[0], B[1], '#991B1B')}${T(B[0], B[1] + 18, 'Ball', { s: 9.5, c: '#991B1B' })}
        <circle cx="${N[0]}" cy="${N[1]}" r="3.4" fill="${green}"/>
        <line x1="${N[0] + 5}" y1="${N[1] - 5}" x2="${N[0] + 30}" y2="${N[1] - 32}" stroke="${green}" stroke-width="1"/>
        ${T(W - 8, N[1] - 50, 'Nächstgelegener Punkt', { a: 'end', s: 9.5, c: green })}
        ${T(W - 8, N[1] - 38, 'vollst. Erleichterung', { a: 'end', s: 9.5, c: green })}
        <rect x="${N[0] + 2}" y="${N[1] + 16}" width="7" height="13" rx="3" fill="#475569"/><rect x="${N[0] + 22}" y="${N[1] + 16}" width="7" height="13" rx="3" fill="#475569"/>
        ${T(W - 8, N[1] + 27, 'Stand frei', { a: 'end', s: 9.5, c: 'var(--svg-text-sub)' })}
        ${legend([
          [green, 'Straflos: Drop innerhalb 1 SL ab diesem Punkt, nicht näher zur Fahne'],
          ['#475569', 'Ball, Stand und Schwung dürfen danach nicht mehr behindert sein']
        ])}`);
    },
    'rule-loose-impediments': () => wrap('Skizze lose Naturstoffe und bewegliche Hemmnisse', `
      <rect x="4" y="4" width="172" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <rect x="184" y="4" width="172" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      ${T(90, 24, 'Lose Naturstoffe', { w: 800 })}${T(270, 24, 'Bewegliche Hemmnisse', { w: 800 })}
      <path d="M40 66 q14 -26 34 -8 q-14 22 -34 8 Z" fill="#65a30d"/><line x1="40" y1="66" x2="70" y2="58" stroke="#3f6212" stroke-width="1.2"/>
      <ellipse cx="102" cy="60" rx="14" ry="9" fill="#9ca3af" stroke="#6b7280"/>
      <line x1="122" y1="70" x2="152" y2="48" stroke="#78350f" stroke-width="3" stroke-linecap="round"/><line x1="138" y1="58" x2="146" y2="66" stroke="#78350f" stroke-width="2"/>
      ${T(90, 92, 'Blätter · Steine · Zweige', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}
      <line x1="206" y1="74" x2="246" y2="44" stroke="#6b7280" stroke-width="3" stroke-linecap="round"/><line x1="200" y1="66" x2="214" y2="82" stroke="#374151" stroke-width="4" stroke-linecap="round"/>
      <rect x="262" y="44" width="14" height="30" rx="4" fill="#93c5fd" stroke="#2563eb"/><rect x="266" y="38" width="6" height="7" fill="#2563eb"/>
      <rect x="300" y="38" width="6" height="38" fill="${red}"/><rect x="316" y="38" width="6" height="38" fill="${yellowLine}"/>
      ${T(270, 92, 'Rechen · Flasche · Pfähle', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}
      ${T(90, 116, '✓ überall entfernen', { c: green })}${T(270, 116, '✓ überall entfernen', { c: green })}
      ${T(90, 136, 'Ball bewegt sich?', { s: 9.8, w: 600 })}${T(270, 136, 'Ball bewegt sich?', { s: 9.8, w: 600 })}
      ${T(90, 152, '+1 und zurücklegen', { c: red })}${T(270, 152, 'straflos zurücklegen', { c: green })}
      ${T(90, 168, '(auf dem Grün straflos)', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}`),
    'rule-bunker': () => wrap('Skizze Bunker-Regeln', `
      <path d="M0 70 Q 40 64 70 92 L 290 92 Q 320 64 360 70 L 360 ${H - 50} L 0 ${H - 50} Z" fill="var(--svg-turf-fill)"/>
      <path d="M70 92 Q 180 104 290 92 L 290 ${H - 50} L 70 ${H - 50} Z" fill="#f3e2b3"/>
      <path d="M70 92 Q 180 104 290 92" fill="none" stroke="#c9a24a" stroke-width="1.6"/>
      ${ball(176, 93)}
      <line x1="236" y1="20" x2="186" y2="82" stroke="#6b7280" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M186 82 l-14 4 l2 5 l14 -4 Z" fill="#374151"/>
      <line x1="168" y1="96" x2="168" y2="84" stroke="${green}" stroke-width="1" stroke-dasharray="2 2"/>
      ${T(250, 42, '✓ Schläger schwebt', { a: 'start', c: green })}${T(250, 55, 'über dem Sand', { a: 'start', c: green, s: 9.8, w: 600 })}
      <text x="140" y="116" font-size="15" font-weight="800" fill="${red}">✕</text><text x="200" y="116" font-size="15" font-weight="800" fill="${red}">✕</text>
      ${T(178, 132, 'kein Sandkontakt vor/hinter dem Ball', { c: red, s: 9.8 })}
      ${legend([
        [green, 'Erlaubt: lose Blätter & Steine entfernen, auf den Schläger stützen'],
        [red, 'Verboten (+2): Sand beim Ansprechen, Probe- oder Rückschwung berühren']
      ])}`),
    'rule-green': () => wrap('Skizze Regeln auf dem Grün', `
      <ellipse cx="180" cy="74" rx="168" ry="66" fill="rgba(46,160,90,0.22)" stroke="${green}" stroke-width="1.4"/>
      <ellipse cx="262" cy="72" rx="5" ry="3" fill="#1f2937"/><line x1="262" y1="72" x2="262" y2="22" stroke="#374151" stroke-width="1.8"/><path d="M262 22 l16 5 l-16 5 Z" fill="${red}"/>
      ${T(262, 92, 'Fahne darf', { s: 9.5, c: green })}${T(262, 104, 'stecken bleiben ✓', { s: 9.5, c: green })}
      ${ball(120, 80)}<circle cx="111" cy="80" r="3.6" fill="#f59e0b" stroke="#92400e"/>
      <line x1="120" y1="80" x2="255" y2="73" stroke="var(--svg-text-sub)" stroke-width="1" stroke-dasharray="3 3"/>
      ${T(100, 104, 'Marker hinter den Ball,', { s: 9.5 })}${T(100, 116, 'dann aufheben ✓', { s: 9.5, c: green })}
      <path d="M184 62 a6 4 0 1 0 12 0" fill="none" stroke="#6b5b3a" stroke-width="2"/><line x1="200" y1="46" x2="192" y2="58" stroke="#374151" stroke-width="2"/>
      ${T(190, 40, 'Pitchmarke ausbessern ✓', { s: 9.5, c: green })}
      <rect x="36" y="30" width="4" height="34" fill="#4b5563"/><rect x="28" y="62" width="20" height="6" rx="2" fill="#4b5563"/>
      <text x="25" y="56" font-size="22" font-weight="800" fill="${red}">✕</text>
      ${T(38, 84, 'Putter als', { s: 9, c: red })}${T(38, 95, 'Zielhilfe', { s: 9, c: red })}
      ${legend([
        [green, 'Straflos: mit Fahne putten, Pitchmarken & Spikespuren ausbessern'],
        [red, 'Nicht erlaubt: Ball ohne Markieren aufheben (+1), Putter als Zielhilfe']
      ])}`),
    'rule-accidental-move': () => {
      const col = (x, title1, title2, icon, res1, res2, c) => `
        <rect x="${x}" y="4" width="114" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
        ${T(x + 57, 24, title1, { w: 800, s: 10 })}${T(x + 57, 37, title2, { w: 600, s: 9.5, c: 'var(--svg-text-sub)' })}
        ${icon}
        ${T(x + 57, 132, res1, { c, s: 10.5 })}${T(x + 57, 147, res2, { c, s: 9.5, w: 600 })}`;
      return wrap('Skizze Ball bewegt', `
        ${col(4, 'Bei der Suche', 'Regel 7.4', `<path d="M40 92 q6 -26 22 -26 q12 0 14 16 q2 12 -10 18 l-20 4 Z" fill="#475569"/>${ball(84, 96)}`, 'straflos', 'zurücklegen', green)}
        ${col(123, 'Selbst bewegt', 'z. B. Probeschwung', `<line x1="200" y1="52" x2="178" y2="92" stroke="#6b7280" stroke-width="2.6"/><path d="M178 92 l-12 3 l2 5 l12 -3 Z" fill="#374151"/>${ball(160, 100)}<path d="M150 108 q-8 -2 -14 4" fill="none" stroke="${red}" stroke-width="1.6"/>`, '+1 Strafschlag', 'zurücklegen', red)}
        ${col(242, 'Wind / Hang', 'Regel 9.3', `<path d="M262 64 q16 -8 30 0 q14 8 30 0 M262 76 q16 -8 30 0 q14 8 30 0" fill="none" stroke="#60a5fa" stroke-width="2"/>${ball(300, 100)}<path d="M290 100 h-14" stroke="#6b7280" stroke-width="1.4" stroke-dasharray="2 2"/>`, 'spielen, wie er liegt', 'Grün, schon zurückgelegt:', 'var(--svg-text-main)')}
        ${T(299, 162, 'zurücklegen', { c: green, s: 9.5 })}`);
    },
    'rule-wrong-ball': () => wrap('Skizze falscher Ball', grass + `
      ${[...Array(18)].map((_, i) => `<path d="M${14 + i * 19} ${112} q3 -10 6 0 q3 -8 6 0" fill="none" stroke="#3b7148" stroke-width="1.4"/>`).join('')}
      <circle cx="110" cy="80" r="22" fill="#fff" stroke="#181D18" stroke-width="1.6"/>${T(110, 84, '3', { s: 13, w: 800 })}<circle cx="102" cy="92" r="2.2" fill="${red}"/><circle cx="118" cy="92" r="2.2" fill="${red}"/>
      ${T(110, 132, 'dein Ball ✓', { c: green })}
      <circle cx="244" cy="80" r="22" fill="#fff" stroke="#181D18" stroke-width="1.6"/>${T(244, 84, '3', { s: 13, w: 800 })}
      ${T(244, 132, 'gleiche Nummer, fremd ✕', { c: red })}
      <circle cx="168" cy="52" r="14" fill="none" stroke="#374151" stroke-width="2.4"/><line x1="178" y1="62" x2="190" y2="74" stroke="#374151" stroke-width="3.4" stroke-linecap="round"/>
      ${legend([
        [red, 'Falscher Ball gespielt: +2 – Fehler korrigieren und eigenen Ball spielen'],
        [green, 'Prüfen: Lage markieren, aufheben, nur so weit nötig reinigen']
      ])}`),
    'rule-ready-golf': () => wrap('Skizze Spieltempo', `
      <rect x="4" y="4" width="112" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <rect x="124" y="4" width="112" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <rect x="244" y="4" width="112" height="${H - 8}" rx="12" fill="var(--svg-turf-fill)"/>
      <circle cx="60" cy="74" r="30" fill="#fff" stroke="#374151" stroke-width="2.4"/><rect x="55" y="38" width="10" height="7" fill="#374151"/>
      <path d="M60 74 L60 50 A24 24 0 0 1 82 66 Z" fill="rgba(46,160,90,0.45)"/>
      ${T(60, 80, '40 s', { w: 800, s: 12 })}
      ${T(60, 126, 'pro Schlag', { s: 10 })}${T(60, 140, 'empfohlen', { s: 9.5, c: 'var(--svg-text-sub)', w: 600 })}
      <rect x="164" y="48" width="32" height="56" rx="8" fill="#1E563A"/>${[0, 1, 2, 3].map(i => `<line x1="${170 + i * 7}" y1="48" x2="${168 + i * 8}" y2="28" stroke="#6b7280" stroke-width="2"/>`).join('')}
      ${T(180, 126, 'max. 14 Schläger', { s: 10 })}${T(180, 140, 'sonst +2 pro Loch', { s: 9.5, c: red, w: 600 })}${T(180, 153, '(max. 4 je Runde)', { s: 9, c: 'var(--svg-text-sub)', w: 600 })}
      ${[0, 1, 2].map(i => `<circle cx="${272 + i * 28}" cy="${62}" r="9" fill="${i === 1 ? green : '#9ca3af'}"/><rect x="${265 + i * 28}" y="72" width="14" height="24" rx="6" fill="${i === 1 ? green : '#9ca3af'}"/>`).join('')}
      ${T(300, 126, 'Wer bereit ist,', { s: 10 })}${T(300, 140, 'spielt zuerst', { s: 10, c: green })}${T(300, 153, '(Zählspiel)', { s: 9, c: 'var(--svg-text-sub)', w: 600 })}`),
    'rule-handicap-whs': () => {
      const vals = [18.2, 14.1, 20.5, 12.8, 16.9, 13.4, 22.0, 15.2, 11.9, 17.8, 19.4, 13.0, 15.9, 21.3, 12.4, 16.1, 14.6, 18.9, 13.8, 20.1];
      const best = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(x => x[1]);
      const avg = best.reduce((s, i) => s + vals[i], 0) / 8;
      const bars = vals.map((v, i) => {
        const h = v * 4.2;
        return `<rect x="${14 + i * 16.5}" y="${108 - h}" width="11" height="${h}" rx="2" fill="${best.includes(i) ? green : '#cbd5e1'}"/>`;
      }).join('');
      return wrap('Skizze World Handicap System', `
        ${T(14, 16, 'Letzte 20 Runden (Score-Differentials)', { a: 'start', s: 10, w: 800 })}
        ${bars}
        <line x1="10" y1="108" x2="${W - 10}" y2="108" stroke="var(--svg-line-muted)"/>
        ${T(14, 124, `Grün = die besten 8 → Ø ${avg.toFixed(1).replace('.', ',')} = Handicap-Index`, { a: 'start', s: 9.8, c: green })}
        <rect x="10" y="134" width="${W - 20}" height="48" rx="10" fill="var(--svg-turf-fill)"/>
        ${T(W / 2, 152, 'Netto-Doppelbogey (max. Score je Loch):', { s: 10, w: 800 })}
        ${T(W / 2, 170, 'Par + 2 + deine Vorgabeschläge an diesem Loch', { s: 10, c: 'var(--svg-text-sub)' })}`);
    }
  };
  const s = sketches[ruleId];
  return s ? s() : '';
}

function renderRulesView() {
  const searchInp = document.getElementById('rulesSearchInput');
  const clearBtn = document.getElementById('rulesSearchClearBtn');
  const query = (searchInp?.value || '').trim().toLowerCase();
  if (clearBtn) clearBtn.classList.toggle('hidden', query.length === 0);

  const pillsEl = document.getElementById('rulesFilterPills');
  if (pillsEl) {
    pillsEl.innerHTML = GOLF_RULES_CATEGORIES.map(c => {
      const active = c.key === currentRulesFilter;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="setRulesFilter('${c.key}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${c.label}</span>
        </button>
      `;
    }).join('');
  }

  const dropEl = document.getElementById('rulesDropDiagram');
  if (dropEl) {
    dropEl.innerHTML = `
      <div class="rd-head">
        <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-primary);">info</span>
        <span><strong>So droppst du richtig</strong> (Regel 14.3) – gilt für fast jede Erleichterung</span>
      </div>
      <div class="rd-steps">
        <div class="rd-step"><span class="rd-num">1</span><div><strong>Bezugspunkt</strong><span>Je nach Regel, z. B. nächstgelegener Punkt der Erleichterung – nie näher zur Fahne</span></div></div>
        <div class="rd-step"><span class="rd-num">2</span><div><strong>Bereich abmessen</strong><span>1 oder 2 Schlägerlängen mit dem längsten Schläger außer dem Putter</span></div></div>
        <div class="rd-step"><span class="rd-num">3</span><div><strong>Aus Kniehöhe droppen</strong><span>Senkrecht fallen lassen – der Ball muss im Bereich liegen bleiben. Sonst nochmal droppen, danach dort hinlegen, wo er beim 2. Drop aufkam</span></div></div>
      </div>`;
  }

  const filtered = GOLF_RULES_DATA.filter(r => {
    const matchesCat = currentRulesFilter === 'all' || r.category === currentRulesFilter;
    if (!matchesCat) return false;
    if (!query) return true;
    const hay = `${r.ruleNumber} ${r.title} ${r.summary} ${r.steps.join(' ')} ${r.proTip}`.toLowerCase();
    return hay.includes(query);
  });

  const countBadge = document.getElementById('rulesCountBadge');
  if (countBadge) countBadge.textContent = `${filtered.length} ${filtered.length === 1 ? 'Regel' : 'Regeln'}`;

  const gridEl = document.getElementById('rulesGrid');
  if (!gridEl) return;

  if (filtered.length === 0) {
    gridEl.innerHTML = `
      <div class="md-card-filled md-card-pad" style="grid-column: 1 / -1; text-align: center;">
        <p style="font-weight: 700;">Keine passende Regel gefunden.</p>
        <button type="button" onclick="clearRulesSearch()" class="md-outlined-btn" style="margin-top: 0.6rem;">Filter &amp; Suche zurücksetzen</button>
      </div>
    `;
    return;
  }

  gridEl.innerHTML = filtered.map(r => {
    const sketch = getRuleSketchSVG(r.id);
    return `
      <article class="md-rule-card">
        <div style="display: flex; flex-direction: column; gap: 0.65rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
            <span class="md-assist-badge font-mono">${r.ruleNumber}</span>
            <span class="md-penalty-badge ${r.penaltyType}">${r.penaltyText}</span>
          </div>
          <h2 class="font-display" style="font-size: 1.05rem; font-weight: 800;">${r.title}</h2>
          <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant);">${r.summary}</p>
          ${sketch ? `<div class="md-rule-sketch-box">${sketch}</div>` : ''}
          <ul class="md-tip-list" style="margin-top: 0.25rem;">
            ${r.steps.map(st => `
              <li class="md-tip-item">
                <span class="material-symbols-rounded filled" style="font-size: 17px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">arrow_right</span>
                <span>${st}</span>
              </li>
            `).join('')}
          </ul>
        </div>
        <div class="md-pro-fix-box">
          <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">verified</span>
          <span><strong>Praxis-Tipp:</strong> ${r.proTip}</span>
        </div>
      </article>
    `;
  }).join('');
}

/* ========================================================================
   TAB 6: SCRATCH HANDICAP BLUEPRINT (HCP 0.0)
   ======================================================================== */
function setScratchFilter(catKey) {
  currentScratchFilter = catKey;
  renderScratchView();
}

function toggleScratchGuideBox() {
  const box = document.getElementById('scratchHowToGuideBox');
  const lbl = document.getElementById('btnScratchGuideLabel');
  if (!box) return;
  const hidden = box.classList.toggle('hidden');
  if (lbl) lbl.textContent = hidden ? 'Wo fange ich an?' : 'Ausblenden';
}

function setScratchPwMax(pwMeters) {
  currentScratchPwMax = pwMeters;
  document.querySelectorAll('.pw-preset-btn').forEach(btn => {
    btn.classList.toggle('selected', parseInt(btn.dataset.pw, 10) === pwMeters);
  });
  renderScratchWedgeMatrix();
}

function renderScratchWedgeMatrix() {
  const el = document.getElementById('scratchWedgeMatrixContainer');
  if (!el) return;
  const pw = currentScratchPwMax;
  const wedges = [
    { name: 'Pitching Wedge (46°)', full: pw },
    { name: 'Gap Wedge (52°)', full: pw - 13 },
    { name: 'Sand Wedge (56°)', full: pw - 25 },
    { name: 'Lob Wedge (60°)', full: pw - 37 }
  ];

  el.innerHTML = `
    <table class="md-wedge-matrix-table">
      <thead>
        <tr>
          <th>Schläger</th>
          <th>8 Uhr (Hüfte ~62%)</th>
          <th>9 Uhr (Brust ~78%)</th>
          <th>10 Uhr (Schulter ~90%)</th>
          <th>Vollschwung (100%)</th>
        </tr>
      </thead>
      <tbody>
        ${wedges.map(w => `
          <tr>
            <td><strong>${w.name}</strong></td>
            <td class="font-mono">${Math.round(w.full * 0.62)} m</td>
            <td class="font-mono">${Math.round(w.full * 0.78)} m</td>
            <td class="font-mono">${Math.round(w.full * 0.90)} m</td>
            <td class="font-mono" style="font-weight: 700; color: var(--md-sys-color-primary);">${w.full} m</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function toggleScratchPillarMastered(pillarId) {
  if (masteredScratchPillars.has(pillarId)) {
    const pt = SCRATCH_PILLARS.find(x => x.id === pillarId);
    if (!window.confirm(`„${pt ? pt.title : 'Prinzip'}“ wieder als offen markieren?\n\nDie XP dafür und der Eintrag im Verlauf werden entfernt.`)) return;
    masteredScratchPillars.delete(pillarId);
    removeActivityEvent(`scratch-${pillarId}`);
  } else {
    masteredScratchPillars.add(pillarId);
    const p = SCRATCH_PILLARS.find(x => x.id === pillarId);
    recordActivityEvent(
      `scratch-${pillarId}`,
      'scratch',
      p ? `Kann ich: ${p.title}` : 'Strategie-Prinzip: kann ich',
      p ? `Spielstrategie · ${p.categoryLabel}` : 'Spielstrategie',
      20
    );
  }
  savePersistedState();
  renderScratchView();
}

function resetScratchMastered() {
  if (!confirmReset('Deine Häkchen bei der Spielstrategie')) return;
  masteredScratchPillars.forEach(id => removeActivityEvent(`scratch-${id}`));
  masteredScratchPillars.clear();
  savePersistedState();
  renderScratchView();
}

function renderScratchView() {
  const progBadge = document.getElementById('scratchProgressBadge');
  if (progBadge) progBadge.textContent = `${masteredScratchPillars.size} / ${SCRATCH_PILLARS.length} kann ich`;

  const pillsEl = document.getElementById('scratchFilterPills');
  if (pillsEl) {
    pillsEl.innerHTML = SCRATCH_CATEGORIES.map(c => {
      const active = c.key === currentScratchFilter;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="setScratchFilter('${c.key}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${c.label}</span>
        </button>
      `;
    }).join('');
  }

  const dispEl = document.getElementById('scratchDispersionDiagram');
  if (dispEl) {
    dispEl.innerHTML = `
      <svg viewBox="0 0 460 220" role="img" aria-label="Streuung: auf die Fahne gezielt gegen auf die Grünmitte gezielt">
        <ellipse cx="230" cy="116" rx="138" ry="74" fill="var(--svg-turf-fill)" stroke="var(--svg-turf-stroke)" stroke-width="2.2" />
        <text x="150" y="32" text-anchor="middle" fill="var(--svg-turf-stroke)" font-size="10.5" font-weight="800">GRÜN (30 m Breite)</text>

        <ellipse cx="384" cy="126" rx="34" ry="52" fill="#FDE68A" stroke="#D97706" stroke-width="1.8" />
        <text x="384" y="130" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">BUNKER</text>

        <line x1="316" y1="116" x2="316" y2="78" stroke="#BA1A1A" stroke-width="2.2" />
        <polygon points="316,78 334,84 316,90" fill="#BA1A1A" />
        <circle cx="316" cy="116" r="4" fill="#181D18" />
        <text x="316" y="134" text-anchor="middle" fill="#BA1A1A" font-size="9" font-weight="800">Randfahne</text>

        <circle cx="316" cy="116" r="56" fill="rgba(186, 26, 26, 0.12)" stroke="#BA1A1A" stroke-width="1.8" stroke-dasharray="4 3" />
        <text x="355" y="54" text-anchor="middle" fill="#BA1A1A" font-size="9" font-weight="700">Auf die Fahne: 40 % im Bunker</text>

        <circle cx="236" cy="116" r="56" fill="rgba(20, 108, 56, 0.14)" stroke="#146C38" stroke-width="2.2" />
        <circle cx="236" cy="116" r="4.5" fill="#146C38" />
        <text x="155" y="178" text-anchor="middle" fill="#146C38" font-size="9.5" font-weight="800">Auf die Grünmitte: 92 % auf dem Grün</text>
      </svg>
    `;
  }

  renderScratchWedgeMatrix();

  const filtered = currentScratchFilter === 'all'
    ? SCRATCH_PILLARS
    : SCRATCH_PILLARS.filter(p => p.category === currentScratchFilter);

  const grid = document.getElementById('scratchPillarsGrid');
  if (!grid) return;
  const focus = strategyFocusNow();
  const focusEl = document.getElementById('strategyCoachFocus');
  if (focusEl) focusEl.innerHTML = strategyFocusHtml(focus);

  grid.innerHTML = filtered.map(p => {
    const isMastered = masteredScratchPillars.has(p.id);
    const t = strategyPrincipleParts(p);
    const forYou = focus && focus.pillar.id === p.id;
    return `
      <article id="principle-${p.id}" class="md-scratch-card ${isMastered ? 'mastered' : ''} ${forYou ? 'for-you' : ''}">
        <div style="display: flex; flex-direction: column; gap: 0.7rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
            <span class="md-assist-badge">${forYou ? 'Für dich zuerst · ' : ''}${p.categoryLabel}</span>
            <span class="font-mono" style="font-size: 0.74rem; font-weight: 700; color: var(--md-sys-color-primary);">${p.impactTag}</span>
          </div>
          <div>
            <h2 class="font-display" style="font-size: 1.05rem; font-weight: 800;">${t.num ? `${t.num}. ` : ''}${t.text}</h2>
            ${p.term ? `<span class="strat-term">Fachbegriff: ${p.term}</span>` : ''}
          </div>
          <p style="font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant);">${p.summary}</p>
          <ul class="md-tip-list" style="margin-top: 0.2rem;">
            ${p.actionSteps.map(st => `
              <li class="md-tip-item">
                <span class="material-symbols-rounded filled" style="font-size: 17px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
                <span>${st}</span>
              </li>
            `).join('')}
          </ul>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.65rem;">
          <div class="md-pro-fix-box">
            <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">emoji_events</span>
            <span><strong>So machen es Scratch-Golfer:</strong> ${p.benchmark}</span>
          </div>
          <button type="button" onclick="toggleScratchPillarMastered('${p.id}')" class="${isMastered ? 'md-filled-btn' : 'md-outlined-btn'}" style="width: 100%;" aria-pressed="${isMastered}">
            <span class="material-symbols-rounded" style="font-size: 18px;">${isMastered ? 'verified' : 'radio_button_unchecked'}</span>
            <span>${isMastered ? 'Kann ich' : 'Kann ich schon'}</span>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

/* Coach-Verknüpfung (v4.154.0): größte Baustelle aus den Runden → passendes Prinzip */
function strategyFocusNow() {
  if (typeof coachProfile !== 'function' || typeof coachHistory !== 'function') return null;
  const p = coachProfile(coachHistory());
  if (!p || p.n < (typeof COACH_MIN_ROUNDS === 'number' ? COACH_MIN_ROUNDS : 2)) return null;
  for (const leak of p.leaks) {
    const pillar = strategyPrincipleForLeak(leak.key);
    if (pillar) return { pillar, leak, p };
  }
  return null;
}

function strategyFocusHtml(focus) {
  if (!focus) {
    return `<div class="strat-focus quiet"><span class="material-symbols-rounded" aria-hidden="true">insights</span>
      <span>Sobald du zwei Runden gescort hast, zeigt dir dein Coach hier, welches Prinzip dir die meisten Schläge spart.</span></div>`;
  }
  const t = strategyPrincipleParts(focus.pillar);
  const why = typeof coachLeakSentence === 'function' ? coachLeakSentence(focus.leak, focus.p) : '';
  return `<div class="strat-focus">
    <span class="coach-avatar small${typeof coachAvatarCls === 'function' ? coachAvatarCls() : ''}" aria-hidden="true">${typeof coachAvatarInner === 'function' ? coachAvatarInner() : ''}</span>
    <div class="strat-focus-text">
      <span class="strat-focus-kicker">${typeof coachLabel === 'function' ? escRound(coachLabel()) : 'Coach'} · Für dich zuerst</span>
      <strong>${t.num}. ${t.text}</strong>
      ${why ? `<span>${escRound(why)}</span>` : ''}
    </div>
    <button type="button" class="md-tonal-btn" onclick="openStrategyPrinciple('${focus.pillar.id}')">Lesen</button>
  </div>`;
}

/* Öffnet die Strategie-Seite beim passenden Prinzip (auch vom Coach auf der Übersicht) */
function openStrategyPrinciple(id) {
  currentScratchFilter = 'all';
  if (typeof openMenuPage === 'function' && !document.getElementById('tabScratch')?.offsetParent) openMenuPage('scratch');
  else renderScratchView();
  setTimeout(() => {
    const card = document.getElementById(`principle-${id}`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    card.classList.add('flash');
    setTimeout(() => card.classList.remove('flash'), 1600);
  }, 60);
}

/* Das Prinzip zur größten Baustelle des Coachs (putting, tee, approach, penalty, doubles) */
function strategyPrincipleForLeak(key) {
  return SCRATCH_PILLARS.find(p => (p.leaks || []).includes(key)) || null;
}

/* „6. Kurze Putts …“ → { num: '6', text: 'Kurze Putts …' } */
function strategyPrincipleParts(p) {
  const m = /^(\d+)\.\s*(.*)$/.exec(p.title);
  return m ? { num: m[1], text: m[2] } : { num: '', text: p.title };
}


