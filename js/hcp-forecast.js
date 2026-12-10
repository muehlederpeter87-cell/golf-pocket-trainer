/* Golf Pocket Trainer – Handicap-Prognose (v4.119.0).
   Schätzt aus dem bisherigen Verlauf, wann das Ziel-Handicap (Profil) erreicht wird.
   Datenquelle, in dieser Reihenfolge:
   1. Handicap-Index der Runden (r.hi, z. B. aus Hole19), wenn es genug Werte gibt – das ist der echte Index.
   2. Sonst die Score-Differentials der 18-Loch-Runden mit Abschlag (Schätzung nach WHS).
   Das Tempo kommt aus einer robusten Trendgeraden (Theil-Sen: Median aller paarweisen Steigungen),
   damit eine einzelne Ausreißer-Runde die Prognose nicht kippt. Die Spanne „zwischen … und …“
   kommt aus dem 25. und 75. Perzentil dieser Steigungen. */

const HCPF_WINDOW_DAYS = 365;   // nur das letzte Jahr zählt fürs Tempo
const HCPF_MIN_POINTS = 6;
const HCPF_MIN_SPAN_DAYS = 28;
const HCPF_FLAT = 0.05;         // weniger als 0,05 Schläge pro Monat besser = Stillstand
const HCPF_MAX_MONTHS = 36;
const HCPF_DAYS_PER_MONTH = 30.44;

function hcpfDayNum(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function hcpfIsoFromDayNum(n) {
  return new Date(Math.round(n) * 86400000).toISOString().slice(0, 10);
}

function hcpfRound1(n) {
  return Math.round(n * 10) / 10;
}

// Handicap-Index nach WHS aus bis zu 20 Differentials (neueste zuerst). Unter 3: keiner.
function hcpWhsIndex(diffs) {
  const list = (diffs || []).filter(Number.isFinite).slice(0, 20);
  const n = list.length;
  if (n < 3) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const table = { 3: [1, -2], 4: [1, -1], 5: [1, 0], 6: [2, -1], 7: [2, 0], 8: [2, 0], 9: [3, 0], 10: [3, 0], 11: [3, 0],
    12: [4, 0], 13: [4, 0], 14: [4, 0], 15: [5, 0], 16: [5, 0], 17: [6, 0], 18: [6, 0], 19: [7, 0], 20: [8, 0] };
  const [take, adj] = table[n];
  const avg = sorted.slice(0, take).reduce((a, b) => a + b, 0) / take;
  return Math.max(-10, Math.min(54, hcpfRound1(avg + adj)));
}

function hcpfQuantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// Theil-Sen: Steigungen pro Tag (Median und Quartile). points: [{ d: Tageszahl, v }]
function hcpfSlopes(points) {
  const s = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dd = points[j].d - points[i].d;
      if (dd !== 0) s.push((points[j].v - points[i].v) / dd);
    }
  }
  s.sort((a, b) => a - b);
  if (!s.length) return null;
  return { med: hcpfQuantile(s, 0.5), fast: hcpfQuantile(s, 0.25), slow: hcpfQuantile(s, 0.75) };
}

// Pur: Verlaufspunkte aus den Runden (neueste zuerst oder beliebig sortiert).
// { source: 'hi' | 'diff', raw: [{date, v}], index: [{date, v}] } – raw fürs Tempo, index fürs Diagramm.
function hcpForecastSeries(rounds) {
  const list = (rounds || []).filter(r => r && typeof r.date === 'string').slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const hi = list.filter(r => typeof r.hi === 'number').map(r => ({ date: r.date, v: r.hi }));
  const diffs = list.map(r => ({ date: r.date, v: typeof r.diff === 'number' ? r.diff : null })).filter(p => p.v !== null);
  const span = pts => (pts.length ? hcpfDayNum(pts[pts.length - 1].date) - hcpfDayNum(pts[0].date) : 0);
  if (hi.length >= HCPF_MIN_POINTS && span(hi) >= HCPF_MIN_SPAN_DAYS) return { source: 'hi', raw: hi, index: hi };
  const index = [];
  diffs.forEach((p, i) => {
    const recent = diffs.slice(Math.max(0, i - 19), i + 1).map(x => x.v).reverse();
    const v = hcpWhsIndex(recent);
    if (v !== null) index.push({ date: p.date, v });
  });
  return { source: 'diff', raw: diffs, index };
}

// Pur: die Prognose. opts: { current: Zahl|null (eigener Index), goal: Zahl|null, today: ISO }
function hcpForecast(rounds, opts) {
  const { current = null, goal = null, today } = opts || {};
  const series = hcpForecastSeries(rounds);
  const t0 = hcpfDayNum(today);
  const recent = series.raw.filter(p => t0 - hcpfDayNum(p.date) <= HCPF_WINDOW_DAYS && hcpfDayNum(p.date) <= t0);
  const out = { source: series.source, n: recent.length, need: HCPF_MIN_POINTS, index: series.index, current: null, goal, status: 'need-data' };
  const estimate = series.index.length ? series.index[series.index.length - 1].v : null;
  out.current = typeof current === 'number' ? current : estimate;
  out.currentFrom = typeof current === 'number' ? 'user' : estimate !== null ? series.source : null;
  if (recent.length < HCPF_MIN_POINTS || hcpfDayNum(recent[recent.length - 1].date) - hcpfDayNum(recent[0].date) < HCPF_MIN_SPAN_DAYS || out.current === null) return out;

  const sl = hcpfSlopes(recent.map(p => ({ d: hcpfDayNum(p.date), v: p.v })));
  out.perMonth = hcpfRound1(sl.med * HCPF_DAYS_PER_MONTH);
  out.perMonthExact = sl.med * HCPF_DAYS_PER_MONTH;
  out.in3 = hcpfRound1(Math.max(-10, out.current + sl.med * HCPF_DAYS_PER_MONTH * 3));
  out.in6 = hcpfRound1(Math.max(-10, out.current + sl.med * HCPF_DAYS_PER_MONTH * 6));

  if (typeof goal === 'number' && out.current <= goal) { out.status = 'reached'; return out; }
  if (sl.med * HCPF_DAYS_PER_MONTH > -HCPF_FLAT) {
    out.status = sl.med * HCPF_DAYS_PER_MONTH > HCPF_FLAT ? 'rising' : 'flat';
    return out;
  }
  if (typeof goal !== 'number') { out.status = 'no-goal'; return out; }

  const gap = out.current - goal;
  const daysAt = slope => (slope < 0 ? gap / -slope : Infinity);
  const dMed = daysAt(sl.med);
  const maxDays = HCPF_MAX_MONTHS * HCPF_DAYS_PER_MONTH;
  if (dMed > maxDays) { out.status = 'far'; return out; }
  out.status = 'eta';
  out.eta = hcpfIsoFromDayNum(t0 + dMed);
  out.months = hcpfRound1(dMed / HCPF_DAYS_PER_MONTH);
  const dFast = daysAt(sl.fast), dSlow = daysAt(sl.slow);
  out.etaFrom = hcpfIsoFromDayNum(t0 + Math.min(dFast, dMed));
  out.etaTo = dSlow <= maxDays ? hcpfIsoFromDayNum(t0 + Math.max(dSlow, dMed)) : null;
  return out;
}

const HCPF_MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function hcpfMonthLabel(iso, withYear = true) {
  const [y, m] = iso.split('-').map(Number);
  return withYear ? `${HCPF_MONTHS[m - 1]} ${y}` : HCPF_MONTHS[m - 1];
}

function hcpfFmt(h) {
  const abs = Math.abs(h).toFixed(1).replace('.', ',');
  return h < 0 ? `+${abs}` : abs;
}

// Pur: Überschrift und Text der Karte
function hcpForecastText(f) {
  if (!f) return null;
  const rate = f.perMonth !== undefined ? `${f.perMonth < 0 ? '−' : '+'}${Math.abs(f.perMonth).toFixed(1).replace('.', ',')} pro Monat` : '';
  if (f.status === 'need-data') {
    const what = f.source === 'hi' ? 'Runden mit Handicap-Index' : 'Runden über 18 Loch mit Abschlag';
    return { title: 'Noch zu wenig Runden', text: `Für eine Prognose brauche ich ${f.need} ${what} aus dem letzten Jahr, verteilt über mindestens 4 Wochen. Bisher: ${Math.min(f.n, f.need)} von ${f.need}.` };
  }
  if (f.status === 'reached') return { title: 'Ziel erreicht', text: `Dein Handicap ${hcpfFmt(f.current)} ist schon auf oder unter dem Ziel ${hcpfFmt(f.goal)}. Zeit für ein neues Ziel im Profil.` };
  if (f.status === 'rising') return { title: 'Gerade geht es nach oben', text: `Dein Trend liegt bei ${rate}. Mit diesem Tempo erreichst du ${typeof f.goal === 'number' ? `das Ziel ${hcpfFmt(f.goal)}` : 'kein tieferes Handicap'} nicht. Oft ist das nur eine Phase, der Hebel unten zeigt, wo es am meisten bringt.` };
  if (f.status === 'flat') return { title: 'Dein Handicap ist stabil', text: `Zuletzt hat sich kaum etwas bewegt. Für ${typeof f.goal === 'number' ? `das Ziel ${hcpfFmt(f.goal)}` : 'den nächsten Schritt'} braucht es einen neuen Impuls, der Hebel unten ist ein guter Start.` };
  if (f.status === 'no-goal') return { title: `In 6 Monaten etwa ${hcpfFmt(f.in6)}`, text: `Bei deinem Tempo (${rate}) liegst du in 3 Monaten bei etwa ${hcpfFmt(f.in3)}. Trag im Profil ein Ziel-Handicap ein, dann siehst du, wann du es erreichst.` };
  if (f.status === 'far') return { title: 'Das Ziel ist noch weit', text: `Bei deinem Tempo (${rate}) dauert es mehr als 3 Jahre bis ${hcpfFmt(f.goal)}. Ein Zwischenziel macht den Weg greifbarer.` };
  const sameYear = f.etaFrom.slice(0, 4) === (f.etaTo || '').slice(0, 4);
  const range = f.etaTo
    ? (f.etaFrom.slice(0, 7) === f.etaTo.slice(0, 7) ? '' : ` (zwischen ${hcpfMonthLabel(f.etaFrom, !sameYear)} und ${hcpfMonthLabel(f.etaTo)})`)
    : ` (frühestens ${hcpfMonthLabel(f.etaFrom)})`;
  return { title: `Ziel ${hcpfFmt(f.goal)} etwa im ${hcpfMonthLabel(f.eta)}`, text: `Bei deinem Tempo (${rate}) erreichst du dein Ziel in rund ${f.months < 1.5 ? 'einem Monat' : `${Math.round(f.months)} Monaten`}${range}.` };
}

/* ---------- App-Anbindung ---------- */
function hcpForecastRounds() {
  const list = typeof statRounds === 'function' ? statRounds() : [];
  return list.map(r => {
    const d = typeof roundDifferential === 'function' ? roundDifferential(r) : null;
    return { date: r.date, hi: typeof r.hi === 'number' ? r.hi : null, diff: d ? d.diff : null };
  });
}

function hcpForecastNow() {
  const goal = typeof userProfile !== 'undefined' && userProfile && typeof userProfile.goal === 'number' ? userProfile.goal : null;
  return hcpForecast(hcpForecastRounds(), { current: typeof userHcp === 'number' ? userHcp : null, goal, today: localDateKey() });
}

// Diagramm: Index-Verlauf (Linie), Trend bis zum Ziel (gestrichelt), Ziel (Linie mit Beschriftung)
function hcpForecastChartSvg(f) {
  const pts = f.index.filter(p => hcpfDayNum(localDateKey()) - hcpfDayNum(p.date) <= HCPF_WINDOW_DAYS);
  if (pts.length < 2) return '';
  const W = 320, H = 140, L = 30, R = 10, T = 12, B = 22;
  const t0 = hcpfDayNum(pts[0].date);
  const tNow = hcpfDayNum(localDateKey());
  const tEnd = f.status === 'eta' ? Math.max(hcpfDayNum(f.eta), tNow + 30) : tNow + (f.perMonth !== undefined ? 90 : 0);
  const proj = f.perMonthExact !== undefined && f.status !== 'reached'
    ? [{ d: tNow, v: f.current }, { d: tEnd, v: f.status === 'eta' ? f.goal : f.current + (f.perMonthExact / HCPF_DAYS_PER_MONTH) * (tEnd - tNow) }]
    : [];
  const vals = [f.current, ...pts.map(p => p.v), ...proj.map(p => p.v), ...(typeof f.goal === 'number' ? [f.goal] : [])];
  let lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
  if (hi - lo < 4) { const m = (hi + lo) / 2; lo = Math.floor(m - 2); hi = Math.ceil(m + 2); }
  const x = d => L + ((d - t0) / Math.max(1, tEnd - t0)) * (W - L - R);
  const y = v => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(hcpfDayNum(p.date)).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const ticks = [hi, (hi + lo) / 2, lo].map(v => Math.round(v));
  const shortMonth = iso => `${HCPF_MONTHS[Number(iso.slice(5, 7)) - 1].slice(0, 3)} ${iso.slice(0, 4)}`;
  const fmtDate = iso => iso.split('-').reverse().join('.');
  return `<svg class="hcpf-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Handicap-Verlauf im letzten Jahr${f.status === 'eta' ? ` mit Trend bis zum Ziel ${hcpfFmt(f.goal)}` : ''}">
    ${ticks.map(v => `<line class="hcpf-grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="hcpf-axis" x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${v}</text>`).join('')}
    ${typeof f.goal === 'number' ? `<line class="hcpf-goal" x1="${L}" x2="${W - R}" y1="${y(f.goal).toFixed(1)}" y2="${y(f.goal).toFixed(1)}"/><text class="hcpf-label" x="${L + 4}" y="${(y(f.goal) - 5).toFixed(1)}">Ziel ${hcpfFmt(f.goal)}</text>` : ''}
    <path class="hcpf-line" d="${line}"/>
    ${proj.length ? `<path class="hcpf-proj" d="M${x(proj[0].d).toFixed(1)},${y(proj[0].v).toFixed(1)} L${x(proj[1].d).toFixed(1)},${y(proj[1].v).toFixed(1)}"/>` : ''}
    ${pts.map(p => `<circle class="hcpf-dot" cx="${x(hcpfDayNum(p.date)).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3"><title>${fmtDate(p.date)}: ${hcpfFmt(p.v)}</title></circle>`).join('')}
    <circle class="hcpf-now" cx="${x(tNow).toFixed(1)}" cy="${y(f.current).toFixed(1)}" r="5"><title>Heute: ${hcpfFmt(f.current)}</title></circle>
    <text class="hcpf-label" x="${(x(tNow) + 8).toFixed(1)}" y="${(y(f.current) - 7).toFixed(1)}">${hcpfFmt(f.current)}</text>
    <text class="hcpf-axis" x="${L}" y="${H - 6}">${shortMonth(pts[0].date)}</text>
    <text class="hcpf-axis" x="${W - R}" y="${H - 6}" text-anchor="end">${f.status === 'eta' ? shortMonth(f.eta) : 'heute'}</text>
  </svg>`;
}

function hcpForecastCardHtml() {
  const rounds = hcpForecastRounds();
  if (!rounds.length) return '';
  const f = hcpForecastNow();
  const txt = hcpForecastText(f);
  const icon = { 'need-data': 'hourglass_empty', reached: 'emoji_events', rising: 'trending_up', flat: 'trending_flat', 'no-goal': 'trending_down', far: 'flag', eta: 'flag' }[f.status];
  const leak = (f.status === 'rising' || f.status === 'flat' || f.status === 'far' || f.status === 'eta') && typeof coachLeaks === 'function'
    ? coachLeaks(coachProfile(typeof coachHistory === 'function' ? coachHistory() : []))[0] : null;
  const basis = f.status === 'need-data' ? '' : `<p class="sc-hint" style="margin: 0;">Schätzung aus ${f.n} ${f.source === 'hi' ? 'Runden mit Handicap-Index' : 'Score-Differentials'} im letzten Jahr${f.currentFrom === 'user' ? ', ausgehend von deinem eingetragenen Index' : ''}. Je tiefer das Handicap, desto langsamer geht es meist.</p>`;
  return `<div class="md-home-section">Handicap-Prognose</div>
  <article class="md-home-card hcpf-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">${icon}</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${typeof f.current === 'number' ? `Aktuell HCP ${hcpfFmt(f.current)}` : 'Handicap'}</span>
        <span class="md-today-title">${escRound(txt.title)}</span>
      </span>
    </div>
    <p class="hcpf-text">${escRound(txt.text)}</p>
    ${f.status !== 'need-data' ? hcpForecastChartSvg(f) : ''}
    ${leak ? `<div class="hcpf-leak"><span class="material-symbols-rounded" aria-hidden="true">bolt</span><span><b>Größter Hebel: ${escRound(leak.title.replace(/^Größtes Leck: /, ''))}.</b> ${escRound(leak.tip)}</span></div>` : ''}
    ${basis}
    ${typeof f.goal !== 'number' || f.status === 'reached' ? `<button type="button" class="md-text-btn" style="align-self: flex-start;" onclick="openProfile()"><span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>${typeof f.goal === 'number' ? 'Neues Ziel setzen' : 'Ziel-Handicap eintragen'}</span></button>` : ''}
  </article>`;
}

// Kurzfassung fürs Profil: „voraussichtlich Mai 2027“
function hcpForecastShort() {
  const f = hcpForecastNow();
  return f.status === 'eta' ? `voraussichtlich ${hcpfMonthLabel(f.eta)}` : '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HCPF_MIN_POINTS, hcpWhsIndex, hcpfSlopes, hcpForecastSeries, hcpForecast, hcpForecastText, hcpfMonthLabel };
}
