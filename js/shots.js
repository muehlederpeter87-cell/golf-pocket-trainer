/* Golf Pocket Trainer – Auswertung getrackter Schläge (v4.75.0):
   Strokes Gained nach Bereichen und Streuung je Schläger (Performance → Abschlag bzw. Annäherung),
   getrackte Weiten für „Mein Bag“. Klassisches Skript (global), geladen vor js/app.js. */
const SG_AREAS = [
  { key: 'ott', metric: 'sgOtt', label: 'Abschlag' },
  { key: 'app', metric: 'sgApp', label: 'Annäherung' },
  { key: 'arg', metric: 'sgArg', label: 'Kurzspiel' },
  { key: 'putt', metric: 'sgPutt', label: 'Putten' }
];
const SG_ROUNDS = 20;
const DISPERSION_ROUNDS = 40;

// Getrackte Schläge als Weiten-Messungen (wie shotLog) – nur volle Schläge mit Schläger
function trackedShotLog() {
  const rounds = scoredRounds.filter(r => r.h.some(x => Array.isArray(x.sh) && x.sh.length));
  return shotDispersion(rounds)
    .filter(p => ['tee', 'fw', 'rough'].includes(p.lie) && p.m >= SHOT_MIN_M && p.m <= SHOT_MAX_M)
    .map(p => ({ d: p.date, c: p.club, m: Math.round(p.m) }));
}

function sgCardHtml(done) {
  const rounds = done.slice(0, SG_ROUNDS);
  const agg = computeRoundsAggregate(rounds);
  const head = `<div class="md-home-section">Strokes Gained · getrackte Schläge</div>`;
  if (!agg.trackedHoles) {
    if (typeof gpsFeatureOn === 'function' && !gpsFeatureOn()) return '';
    return `${head}
    <article class="md-home-card">
      <p class="sc-hint" style="margin: 0;">Tracke deine Schläge per GPS in der Loch-Eingabe. Ab 9 getrackten Löchern siehst du hier Strokes Gained.</p>
    </article>`;
  }
  if (!agg.sg18) {
    return `${head}
    <article class="md-home-card">
      <p class="sc-hint" style="margin: 0;">${agg.sgHoles} von 9 Löchern vollständig getrackt${agg.trackedHoles > agg.sgHoles ? ` (${agg.trackedHoles - agg.sgHoles} weitere getrackt, aber Schläge + Putts + Strafe ergeben nicht den Score oder die Grünmitte fehlt)` : ''}. Ab 9 Löchern siehst du hier deine Strokes Gained.</p>
    </article>`;
  }
  const vals = SG_AREAS.map(a => ({ ...a, v: agg.sg18[a.key] }));
  const span = Math.max(2, ...vals.map(x => Math.abs(x.v)));
  const worst = vals.reduce((a, b) => (b.v < a.v ? b : a));
  const bar = x => {
    const w = Math.min(50, (Math.abs(x.v) / span) * 50);
    return `<button type="button" class="sg-row" onclick="openRoundMetric('${x.metric}')" aria-label="${x.label}: ${formatSigned(x.v)} Schläge pro 18 Loch – Verlauf anzeigen">
      <span class="sg-label">${x.label}</span>
      <span class="sg-track"><span class="sg-zero"></span><span class="sg-fill ${x.v < 0 ? 'neg' : 'pos'}" style="${x.v < 0 ? `right: 50%; width: ${w}%` : `left: 50%; width: ${w}%`}"></span></span>
      <span class="sg-val">${formatSigned(x.v)}</span>
    </button>`;
  };
  return `${head}
  <article class="md-home-card">
    <div class="sg-total"><span>Gesamt pro 18 Loch</span><b>${formatSigned(agg.sg18.total)}</b></div>
    <div class="sg-list">${vals.map(bar).join('')}</div>
    ${typeof coachSaysHtml === 'function' ? coachSaysHtml('Strokes Gained', `<p>Am meisten verlierst du gerade ${{ ott: 'beim Abschlag', app: 'bei der Annäherung', arg: 'im Kurzspiel', putt: 'beim Putten' }[worst.key]} (${formatSigned(worst.v)} Schläge pro Runde gegenüber Tour-Niveau).</p>`, 'pc-coach-msg') : ''}
    <p class="sc-hint" style="margin: 0;">Basis: ${agg.sgHoles} vollständig getrackte Löcher, verglichen mit einem Tour-Profi (0 = Tour-Niveau, negative Werte sind für Amateure normal). Strafschläge zählen beim Abschlag (Par 3: bei der Annäherung). Tipp auf einen Bereich zeigt den Verlauf.</p>
  </article>`;
}

function setDispersionClub(i) {
  const clubs = dispersionClubs(shotDispersion(statRounds().slice(0, DISPERSION_ROUNDS)));
  if (!clubs[i]) return;
  roundsUi.dispClub = clubs[i].club;
  renderRoundsView();
}

// Schläger mit Streuungs-Punkten, in Bag-Reihenfolge (lang → kurz), sonst nach Anzahl
function dispersionClubs(pts) {
  const byClub = new Map();
  pts.forEach(p => { if (!byClub.has(p.club)) byClub.set(p.club, []); byClub.get(p.club).push(p); });
  const order = typeof sortedBag === 'function' ? sortedBag().map(c => c.name) : [];
  return [...byClub.entries()].map(([club, list]) => ({ club, list }))
    .sort((a, b) => {
      const ia = order.indexOf(a.club), ib = order.indexOf(b.club);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0 || ib >= 0) return ia >= 0 ? -1 : 1;
      return b.list.length - a.list.length;
    });
}

function dispersionSvg(list) {
  // Gleicher Maßstab in beide Richtungen, damit die ±10/±20-m-Ringe echte Kreise sind
  const W = 300, H = 260, pad = 26;
  const alongs = list.map(p => p.along);
  const mid = (Math.min(...alongs) + Math.max(...alongs)) / 2;
  const reach = Math.max(22, ...list.map(p => Math.abs(p.side) + 4), ...alongs.map(a => Math.abs(a - mid) + 4));
  const sideMax = reach * ((W - 2 * pad) / (H - 2 * pad));
  const lo = mid - reach, hi = mid + reach;
  const x = s => pad + ((s + sideMax) / (2 * sideMax)) * (W - 2 * pad);
  const y = a => pad + ((hi - a) / (hi - lo)) * (H - 2 * pad);
  const avgS = list.reduce((s, p) => s + p.side, 0) / list.length;
  const avgA = list.reduce((s, p) => s + p.along, 0) / list.length;
  const ring = r => `<ellipse cx="${x(0)}" cy="${y(avgA)}" rx="${(r / (2 * sideMax)) * (W - 2 * pad)}" ry="${(r / (hi - lo)) * (H - 2 * pad)}" fill="none" stroke="var(--md-sys-color-outline-variant)" stroke-dasharray="3 4"/>`;
  return `<svg class="disp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Streuung von ${list.length} Schlägen: im Schnitt ${Math.abs(Math.round(avgS))} m ${avgS >= 0 ? 'rechts' : 'links'} der Linie zur Grünmitte, Ø ${Math.round(avgA)} m in Richtung Grün">
    <line x1="${x(0)}" y1="${pad - 8}" x2="${x(0)}" y2="${H - pad + 8}" stroke="var(--md-sys-color-primary)" stroke-width="1.5" stroke-dasharray="5 4"/>
    ${ring(10)}${ring(20)}
    <text x="${pad}" y="${H - 6}" font-size="10" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">◀ links</text>
    <text x="${W - pad}" y="${H - 6}" text-anchor="end" font-size="10" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">rechts ▶</text>
    <text x="${x(0) + 4}" y="${pad - 12}" font-size="10" fill="var(--md-sys-color-on-surface-variant)">${Math.round(hi)} m</text>
    <text x="${x(0) + 4}" y="${H - pad + 18}" font-size="10" fill="var(--md-sys-color-on-surface-variant)">${Math.round(lo)} m</text>
    ${list.map(p => `<circle cx="${x(p.side).toFixed(1)}" cy="${y(p.along).toFixed(1)}" r="5" fill="var(--perf-short, var(--md-sys-color-primary))" fill-opacity="0.75" stroke="var(--gpt-card-bg, #fff)" stroke-width="1.5"/>`).join('')}
    <circle cx="${x(avgS).toFixed(1)}" cy="${y(avgA).toFixed(1)}" r="7" fill="none" stroke="var(--md-sys-color-on-surface)" stroke-width="2"/>
    <line x1="${(x(avgS) - 4).toFixed(1)}" y1="${y(avgA).toFixed(1)}" x2="${(x(avgS) + 4).toFixed(1)}" y2="${y(avgA).toFixed(1)}" stroke="var(--md-sys-color-on-surface)" stroke-width="2"/>
  </svg>`;
}

function dispersionCardHtml(done) {
  const pts = shotDispersion(done.slice(0, DISPERSION_ROUNDS));
  const clubs = dispersionClubs(pts);
  if (!clubs.length) return '';
  const sel = clubs.find(c => c.club === roundsUi.dispClub) || clubs.reduce((a, b) => (b.list.length > a.list.length ? b : a));
  const sum = dispersionSummary(sel.list);
  const avgSide = sum ? sum.side : sel.list[0].side;
  const teeShare = sel.list.filter(p => p.lie === 'tee').length / sel.list.length;
  return `<div class="md-home-section">Streuung je Schläger</div>
  <article class="md-home-card">
    <div class="sc-club-chips" role="group" aria-label="Schläger wählen">${clubs.map((c, i) => `<button type="button" class="sc-chip ${c === sel ? 'on' : ''}" aria-pressed="${c === sel}" title="${escRound(c.club)}" onclick="setDispersionClub(${i})">${escRound(clubShort(c.club))} <small>${c.list.length}</small></button>`).join('')}</div>
    <div class="disp-wrap">${dispersionSvg(sel.list)}</div>
    <div class="disp-facts">
      <div><b>${sel.list.length}</b><span>Schläge</span></div>
      <div><b>${Math.round(sel.list.reduce((s, p) => s + p.m, 0) / sel.list.length)} m</b><span>Ø Weite</span></div>
      <div><b>${sum ? `${Math.round(sum.within10)} %` : '–'}</b><span>innerhalb ±10 m</span></div>
    </div>
    ${typeof coachSaysHtml === 'function' ? coachSaysHtml('Streuung', `<p>${Math.abs(avgSide) < 3
      ? `Mit dem ${escRound(sel.club)} triffst du im Schnitt gerade auf die Linie zur Grünmitte.`
      : `Mit dem ${escRound(sel.club)} landest du im Schnitt ${Math.round(Math.abs(avgSide))} m ${avgSide > 0 ? 'rechts' : 'links'} der Linie zur Grünmitte.`}${sum ? ` ${Math.round(sum.within10)} % deiner Schläge bleiben innerhalb ±10 m.` : ''}</p>`, 'pc-coach-msg') : ''}
    <p class="sc-hint" style="margin: 0;">Jeder Punkt ist ein Schlag, der Kreis mit Strich dein Schnitt, die gestrichelten Ringe zeigen ±10 und ±20 m.${teeShare > 0.5 ? ' Bei Abschlägen auf Dogleg-Löchern zeigt die Linie zum Grün nicht genau deine Ziellinie.' : ''}</p>
  </article>`;
}
