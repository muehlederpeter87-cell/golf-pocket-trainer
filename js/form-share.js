/* Golf Pocket Trainer – Golf-Form & Statistik mit Freunden teilen (v4.198.0).
   Wer „Golf-Form & Statistik mit Freunden teilen“ einschaltet, legt eine kleine Zusammenfassung in sein Profil:
   Golf-Form (Wert, Veränderung zur Vorwoche, Einstufung) und die Hauptwerte der Statistik über die letzten
   Runden (über Par, Putts, Fairways, Grüns, Up & Down, Strafschläge – je 18 Loch). Keine Runden, keine Trainings.
   Ein bestätigter Freund sieht sie nur, wenn ihr beide teilt (wie bei den Runden). Datenbank: supabase/friends.sql
   (profile_share_stats, friends_list). Klassisches Skript, geladen nach js/round-share.js. Getestet in
   tests/form-share.test.js.
   v4.198.0 (Dashboard): oben auf der Freunde-Seite eine Rangliste je Wert (ich + Freunde, die teilen).
   Gezählt werden die letzten 10 Runden der letzten 12 Monate; ein Wert steht nur drin, wenn genug Löcher
   dahinter stehen (sonst „zu wenig Daten“). */

const FS_ROUNDS = 10;
const FS_MONTHS = 12;

// Hauptwerte der Statistik: Schlüssel, Bezeichnung, Feld aus computeRoundsAggregate, besser = niedriger?
// cnt/min: so viele Löcher (bzw. Versuche) braucht ein Wert mindestens, sonst bleibt er weg
const FS_METRICS = [
  { k: 'toPar', label: 'Über Par', short: 'Über Par', agg: 'toPar18', low: true, unit: 'par', cnt: 'holes', min: 18 },
  { k: 'net', label: 'Netto über Par', short: 'Netto', agg: null, low: true, unit: 'par' },
  { k: 'putts', label: 'Putts', short: 'Putts', agg: 'putts18', low: true, unit: 'dec', cnt: 'puttHoles', min: 27 },
  { k: 'fw', label: 'Fairways', short: 'Fairways', agg: 'fwPct', low: false, unit: 'pct', cnt: 'fwHoles', min: 20 },
  { k: 'gir', label: 'Grüns (GIR)', short: 'Grüns', agg: 'girPct', low: false, unit: 'pct', cnt: 'girHoles', min: 27 },
  { k: 'ud', label: 'Up & Down', short: 'Up & Down', agg: 'udPct', low: false, unit: 'pct', cnt: 'scrambleTry', min: 10 },
  { k: 'pen', label: 'Strafschläge', short: 'Strafen', agg: 'pen18', low: true, unit: 'dec', cnt: 'holes', min: 18 }
];
const FS_RANGE = { toPar: [-20, 80], net: [-30, 60], putts: [10, 60], fw: [0, 100], gir: [0, 100], ud: [0, 100], pen: [0, 30] };

/* ---------- Reine Funktionen (getestet) ---------- */

const fsRound1 = (v) => Math.round(v * 10) / 10;

// Runden fürs Teilen: die letzten FS_ROUNDS der letzten FS_MONTHS Monate (rounds neueste zuerst)
function fsWindowRounds(rounds, today) {
  const d = new Date(`${today}T12:00:00`);
  d.setMonth(d.getMonth() - FS_MONTHS);
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return (rounds || []).filter(r => r && typeof r.date === 'string' && r.date >= from && r.date <= today).slice(0, FS_ROUNDS);
}

/* Netto über Par je 18 Loch aus { toPar, played, ch } je Runde – nur Runden mit Spielvorgabe (ch),
   die Vorgabe anteilig für die gespielten Löcher. Ab 18 Löchern, sonst null. */
function fsNetPer18(list) {
  let net = 0, played = 0;
  (list || []).forEach(x => {
    if (!x || typeof x.ch !== 'number' || !x.played) return;
    net += x.toPar - (x.ch * x.played) / 18;
    played += x.played;
  });
  return played >= 18 ? (net / played) * 18 : null;
}

/* Zusammenfassung fürs Profil. form: { value, weekAgo, status }, agg: computeRoundsAggregate(...) oder null,
   extra: { net, from, to } (Netto über Par, ältestes und neuestes Rundendatum).
   Werte ohne Grundlage (z. B. keine Putts eingetragen oder zu wenige Löcher) bleiben weg. */
function fsBuildPayload(form, agg, today, extra) {
  const out = { v: 1, at: today };
  if (form && Number.isFinite(form.value)) {
    out.f = Math.round(form.value);
    if (Number.isFinite(form.weekAgo)) out.fd = Math.round(form.value) - Math.round(form.weekAgo);
    if (form.status) out.fs = String(form.status).slice(0, 24);
  }
  if (agg && agg.rounds) {
    out.n = agg.rounds;
    const st = {};
    FS_METRICS.forEach(m => {
      const v = m.agg ? agg[m.agg] : extra ? extra[m.k] : null;
      if (m.cnt && typeof agg[m.cnt] === 'number' && agg[m.cnt] < m.min) return;
      if (typeof v === 'number' && Number.isFinite(v)) st[m.k] = m.unit === 'pct' ? Math.round(v) : fsRound1(v);
    });
    if (Object.keys(st).length) out.st = st;
    const iso = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
    if (extra && iso(extra.from)) out.r0 = extra.from;
    if (extra && iso(extra.to)) out.r1 = extra.to;
  }
  return out;
}

// Geteilte Daten eines Freundes prüfen (kommt vom Server): nur bekannte Felder, Zahlen im sinnvollen Bereich
function fsSanitize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  const iso = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const out = { at: iso(raw.at) ? raw.at : null };
  if (iso(raw.r0)) out.r0 = raw.r0;
  if (iso(raw.r1)) out.r1 = raw.r1;
  const f = num(raw.f, 0, 100);
  if (f !== null) {
    out.f = f;
    const fd = num(raw.fd, -100, 100);
    if (fd !== null) out.fd = fd;
    if (typeof raw.fs === 'string') out.fs = raw.fs.slice(0, 24);
  }
  const n = num(raw.n, 1, 100);
  if (n !== null) out.n = n;
  if (raw.st && typeof raw.st === 'object') {
    const st = {};
    FS_METRICS.forEach(m => { const v = num(raw.st[m.k], ...FS_RANGE[m.k]); if (v !== null) st[m.k] = v; });
    if (Object.keys(st).length) out.st = st;
  }
  return out.f !== undefined || out.st ? out : null;
}

function fsFormat(unit, v) {
  if (v === null || v === undefined) return '–';
  const dec = (x) => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (unit === 'pct') return `${Math.round(v)} %`;
  if (unit === 'hcp') return v < 0 ? `+${dec(-v)}` : dec(v);
  if (unit === 'par') return v === 0 ? '±0' : v > 0 ? `+${dec(v)}` : `−${dec(-v)}`;
  return dec(v);
}

/* Vergleich ich gegen Freund: Zeilen { k, label, me, him, better: 'me' | 'him' | null } – nur Werte, die
   wenigstens einer hat. Die Golf-Form steht oben (höher = besser). */
function fsCompareRows(mine, his) {
  const a = mine || {}, b = his || {};
  const rows = [];
  if (a.f !== undefined || b.f !== undefined) {
    const me = a.f ?? null, him = b.f ?? null;
    rows.push({ k: 'form', label: 'Golf-Form', me: me === null ? '–' : String(me), him: him === null ? '–' : String(him),
      better: me === null || him === null || me === him ? null : me > him ? 'me' : 'him' });
  }
  FS_METRICS.forEach(m => {
    const me = a.st ? a.st[m.k] ?? null : null;
    const him = b.st ? b.st[m.k] ?? null : null;
    if (me === null && him === null) return;
    const better = me === null || him === null || me === him ? null : (m.low ? me < him : me > him) ? 'me' : 'him';
    rows.push({ k: m.k, label: m.label, me: fsFormat(m.unit, me), him: fsFormat(m.unit, him), better });
  });
  return rows;
}

/* Rangliste für das Dashboard. entries: [{ id, name, me, s }] (s = Zusammenfassung oder null), key: 'form'
   oder ein Schlüssel aus FS_METRICS. Ergebnis: { rows: [{ id, name, me, v, text, rank, bar }], none: [Namen
   ohne Wert], myRank, count }. Gleiche Werte teilen sich den Platz; bar in Prozent (Bester 100, Schlechtester 30). */
function fsRanking(entries, key) {
  const m = key === 'form' ? { k: 'form', low: false, unit: 'int' } : key === 'hcp' ? { k: 'hcp', low: true, unit: 'hcp' } : FS_METRICS.find(x => x.k === key);
  if (!m) return { rows: [], none: [], myRank: null, count: 0 };
  const val = (s) => {
    if (!s) return null;
    const v = key === 'form' ? s.f : s.st ? s.st[key] : undefined;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };
  const withV = [], none = [];
  (entries || []).forEach(e => { const v = val(e.s); if (v === null) none.push(e.name); else withV.push({ ...e, v }); });
  withV.sort((a, b) => (a.v === b.v ? (a.me ? -1 : b.me ? 1 : a.name.localeCompare(b.name, 'de')) : m.low ? a.v - b.v : b.v - a.v));
  const best = withV.length ? withV[0].v : 0, worst = withV.length ? withV[withV.length - 1].v : 0;
  let rank = 0, prev = null;
  const rows = withV.map((e, i) => {
    if (prev === null || e.v !== prev) rank = i + 1;
    prev = e.v;
    const bar = best === worst ? 100 : Math.round(30 + (70 * (e.v - worst)) / (best - worst));
    return { id: e.id, name: e.name, me: !!e.me, v: e.v, text: key === 'form' ? String(Math.round(e.v)) : fsFormat(m.unit, e.v), rank, bar, n: e.s && e.s.n, at: e.s && e.s.at };
  });
  const mine = rows.find(r => r.me);
  return { rows, none, myRank: mine ? mine.rank : null, count: rows.length };
}

/* Kurzfassung für die Statistik: die ersten max Plätze, dazu ich, falls weiter hinten (v4.199.0) */
function fsCompactRows(rows, max) {
  const top = (rows || []).slice(0, max);
  const me = (rows || []).find(r => r.me);
  return me && !top.includes(me) ? top.concat(me) : top;
}

/* Rangliste nach Handicap-Index (v4.199.0): entries [{ id, name, me, hi }], kleiner = besser.
   Gleiches Format wie fsRanking. */
function fsHcpRanking(entries) {
  return fsRanking((entries || []).map(e => ({ ...e, s: typeof e.hi === 'number' && Number.isFinite(e.hi) ? { st: { hcp: e.hi } } : null })), 'hcp');
}

// Durchschnitt der Freunde (ohne mich) für einen Wert – null, wenn keiner einen hat (v4.199.0)
function fsFlightAvg(entries, key) {
  const vals = (entries || []).filter(e => !e.me && e.s && e.s.st && typeof e.s.st[key] === 'number').map(e => e.s.st[key]);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

/* Trend gegenüber den Runden davor (v4.199.0): { d, better, text } oder null, wenn ein Wert fehlt oder sich
   kaum etwas getan hat (Prozent: unter 1, sonst unter 0,1). */
function fsTrend(key, cur, prev) {
  const m = FS_METRICS.find(x => x.k === key);
  if (!m || typeof cur !== 'number' || typeof prev !== 'number') return null;
  const d = cur - prev;
  if (Math.abs(d) < (m.unit === 'pct' ? 1 : 0.1)) return null;
  const abs = m.unit === 'pct' ? `${Math.round(Math.abs(d))} %` : Math.abs(d).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return { d, better: m.low ? d < 0 : d > 0, text: `${d > 0 ? '↑' : '↓'} ${abs}` };
}

// „72 · In Form · ↑ 5“ – kurze Zeile für die Liste der Golffreunde
function fsFormLine(s) {
  if (!s || s.f === undefined) return '';
  const trend = !s.fd ? '' : s.fd > 0 ? ` · ↑ ${s.fd}` : ` · ↓ ${-s.fd}`;
  return `Golf-Form ${s.f}${s.fs ? ` · ${s.fs}` : ''}${trend}`;
}

/* ---------- App-Teil (Browser) ---------- */

const fsUi = { busy: false, missing: false, metric: 'form', statMetric: null, flightSig: '', overviewSig: '' };

// Meine Zusammenfassung – so, wie Freunde sie sehen
function fsMyPayload() {
  const today = localDateKey();
  let form = null;
  try {
    const now = computeGolfForm(today);
    form = { value: now.value, weekAgo: formValueAt(dailyTrainingLoad(), shiftDayKey(today, -7)), status: golfFormStatus(now.value, !!now.lastDay) };
  } catch (e) { form = null; }
  return fsSummaryOf(fsWindowRounds(typeof statRounds === 'function' ? statRounds() : [], today), today, form);
}

// Zusammenfassung aus einer Liste Runden (neueste zuerst)
function fsSummaryOf(rounds, today, form) {
  if (!rounds.length) return fsBuildPayload(form, null, today);
  const net = fsNetPer18(rounds.map(r => {
    const st = computeRoundStats(r);
    return { toPar: st.toPar, played: st.played, ch: roundCourseHcp(r) };
  }));
  return fsBuildPayload(form, computeRoundsAggregate(rounds), today, { net, from: rounds[rounds.length - 1].date, to: rounds[0].date });
}

// Meine Werte der 10 Runden vor dem geteilten Zeitraum – für den Trend in der Statistik
function fsMyPrevStats() {
  const today = localDateKey();
  const all = typeof statRounds === 'function' ? statRounds() : [];
  const win = fsWindowRounds(all, today);
  if (!win.length) return null;
  const start = all.indexOf(win[win.length - 1]) + 1;
  const prev = all.slice(start, start + FS_ROUNDS);
  return prev.length ? fsBuildPayload(null, computeRoundsAggregate(prev), today).st || null : null;
}

// Nach dem Laden der Freunde: geteilte Zusammenfassung aktuell halten (nur bei Änderung)
async function fsPublish() {
  if (!fo.profile || !fo.profile.share_stats) return;
  const payload = fsMyPayload();
  const hash = accountHash(JSON.stringify(payload));
  const seen = foLoadSeen();
  if (seen.fsHash === hash) return;
  try {
    await accountRpc('profile_share_stats', { p_on: true, p_stats: payload });
    foSaveSeen({ ...foLoadSeen(), fsHash: hash });
  } catch (e) {
    if (!e.offline && String(e.message || '').toLowerCase().includes('could not find the function')) fsUi.missing = true;
  }
}

async function fsToggleShare(on) {
  if (!fo.profile) return;
  fsUi.busy = true;
  foRerender();
  try {
    const payload = on ? fsMyPayload() : null;
    await accountRpc('profile_share_stats', { p_on: !!on, p_stats: payload });
    fo.profile = { ...fo.profile, share_stats: !!on };
    // Gerade geschickt: beim nächsten Laden nicht noch einmal
    const s = foLoadSeen();
    if (payload) s.fsHash = accountHash(JSON.stringify(payload)); else delete s.fsHash;
    foSaveSeen(s);
    fsUi.missing = false;
    showToast(on ? 'Freunde, die auch teilen, sehen jetzt deine Golf-Form und Statistik.' : 'Golf-Form und Statistik sind nicht mehr geteilt.');
    await foRefresh(true);
  } catch (e) {
    if (String(e.message || '').toLowerCase().includes('could not find the function')) fsUi.missing = true;
    showToast(fsUi.missing ? 'Teilen der Golf-Form ist im Supabase-Projekt noch nicht eingerichtet (supabase/friends.sql noch einmal ausführen).' : foErrorText(e), 5000);
  } finally {
    fsUi.busy = false;
    foRerender();
  }
}

function fsSettingsHtml() {
  if (!fo.profile) return '';
  const busy = fsUi.busy ? ' disabled' : '';
  return `<span class="md-today-label">Golf-Form &amp; Statistik</span>
    <label class="cal-prep-pause coach-auto">
      <input type="checkbox" ${fo.profile.share_stats ? 'checked' : ''} onchange="fsToggleShare(this.checked)"${busy} />
      <span><strong>Golf-Form &amp; Statistik mit Freunden teilen</strong><small>Freunde, die auch teilen, sehen deine Golf-Form und deine Hauptwerte der letzten ${FS_ROUNDS} Runden aus den letzten ${FS_MONTHS} Monaten (über Par, netto, Putts, Fairways, Grüns, Up &amp; Down, Strafschläge) – keine einzelnen Runden oder Trainings.</small></span>
    </label>${fsUi.missing ? '<p class="sc-hint acc-error" style="margin: 0;">Teilen der Golf-Form ist im Supabase-Projekt noch nicht eingerichtet (supabase/friends.sql noch einmal ausführen).</p>' : ''}`;
}

// Geteilte Zusammenfassung eines verbundenen Golffreunds (oder null)
function fsOf(f) {
  const online = typeof foOnlineOf === 'function' ? foOnlineOf(f) : null;
  return online ? fsSanitize(online.stats) : null;
}

// Kurze Zeile in der Liste der Golffreunde
function fsFriendLineHtml(f) {
  const line = fsFormLine(fsOf(f));
  return line ? `<span class="friend-recline"><span class="material-symbols-rounded" style="font-size: 14px; vertical-align: -2px;">monitoring</span> ${escRound(line)}</span>` : '';
}

// Vergleich in der aufgeklappten Bilanz
function fsFriendDetailHtml(f) {
  const online = typeof foOnlineOf === 'function' ? foOnlineOf(f) : null;
  if (!online) return '';
  const his = fsSanitize(online.stats);
  const mineOn = !!(fo.profile && fo.profile.share_stats);
  if (!his) {
    if (online.stats_on && !mineOn) return `<p class="sc-hint" style="margin: 0;">${escRound(f.n)} teilt Golf-Form und Statistik. Schalte oben „Golf-Form &amp; Statistik mit Freunden teilen“ ein, dann seht ihr sie gegenseitig.</p>`;
    return '';
  }
  const rows = fsCompareRows(fsMyPayload(), his);
  const cell = (v, on) => `<td class="${on ? 'fs-better' : ''}">${escRound(v)}</td>`;
  return `<div class="fs-compare">
    <span class="md-today-label">Golf-Form &amp; Statistik${his.at ? ` · Stand ${escRound(formatRoundDate(his.at))}` : ''}</span>
    <table class="fs-table">
      <tr><th></th><th>Du</th><th>${escRound(f.n.length > 12 ? `${f.n.slice(0, 11)}…` : f.n)}</th></tr>
      ${rows.map(r => `<tr><td>${escRound(r.label)}</td>${cell(r.me, r.better === 'me')}${cell(r.him, r.better === 'him')}</tr>`).join('')}
    </table>
    <p class="sc-hint" style="margin: 0;">Statistik je 18 Loch über die letzten ${FS_ROUNDS} Runden (höchstens ${FS_MONTHS} Monate)${his.n ? ` (bei ${escRound(f.n)}: ${his.n})` : ''}. Grün = besser.</p>
  </div>`;
}

/* ---------- Dashboard: Vergleich mit allen Freunden, die teilen ---------- */

function fsSetMetric(k) {
  fsUi.metric = k;
  foRerender();
}

// Verbundene Golffreunde (mit Konto, bestätigt)
function fsLinkedFriends() {
  return (typeof golfFriends !== 'undefined' ? golfFriends : []).filter(f => f.uid && foOnlineOf(f));
}

// Ich + verbundene Freunde, die teilen – Einträge für fsRanking
function fsEntries() {
  const sharing = fsLinkedFriends().filter(f => fsOf(f));
  return [{ id: 'me', name: 'Du', me: true, s: fsSanitize(fsMyPayload()) }].concat(sharing.map(f => ({ id: f.id, name: f.n, s: fsOf(f), f })));
}

// Listenansicht einer Rangliste (Dashboard und Statistik)
function fsRankListHtml(rows, entries) {
  if (!rows.length) return '';
  const byId = {};
  entries.forEach(e => { byId[e.id] = e; });
  const myName = typeof userProfile !== 'undefined' && userProfile.n ? userProfile.n : '';
  const avatar = (r) => (r.me ? (typeof profileAvatarHtml === 'function' ? profileAvatarHtml('xs') : '') : friendAvatarHtml(byId[r.id].f, 'xs'));
  const sub = (r) => (r.me ? '' : [r.n ? `${r.n} ${r.n === 1 ? 'Runde' : 'Runden'}` : '', r.at ? `Stand ${r.at.slice(8, 10)}.${r.at.slice(5, 7)}.` : ''].filter(Boolean).join(' · '));
  return `<ol class="fs-rank">${rows.map(r => `<li class="${r.me ? 'me' : ''}">
      <span class="fs-rank-pos">${r.rank}.</span>
      ${avatar(r)}
      <span class="fs-rank-main">
        <span class="fs-rank-name"><strong>${escRound(r.me ? (myName ? `Du (${myName})` : 'Du') : r.name)}</strong>${sub(r) ? `<small>${escRound(sub(r))}</small>` : ''}</span>
        <span class="fs-rank-bar"><span style="width: ${r.bar}%;"></span></span>
      </span>
      <span class="fs-rank-val">${escRound(r.text)}</span>
    </li>`).join('')}</ol>`;
}

function fsDashboardHtml() {
  if (typeof foReady !== 'function' || !foReady() || !fo.profile) return '';
  const mineOn = !!fo.profile.share_stats;
  const linked = fsLinkedFriends();
  const sharing = linked.filter(f => fsOf(f));
  const head = (title) => `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">leaderboard</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Rangliste · letzte ${FS_ROUNDS} Runden</span>
        <span class="md-today-title">${title}</span>
      </span>
    </div>`;
  if (!mineOn) {
    const others = linked.filter(f => (foOnlineOf(f) || {}).stats_on).length;
    return `<article class="md-home-card">
    ${head('Wie stehst du im Vergleich?')}
    <p class="sc-hint" style="margin: 0;">Teile deine Golf-Form und Statistik, dann siehst du eine Rangliste mit allen Freunden, die auch teilen – Golf-Form, über Par, Putts, Fairways, Grüns und mehr.${others ? ` ${others === 1 ? 'Ein Freund teilt' : `${others} Freunde teilen`} schon.` : ''}</p>
    <button type="button" class="md-tonal-btn" onclick="fsToggleShare(true)"${fsUi.busy ? ' disabled' : ''}><span class="material-symbols-rounded">monitoring</span>Golf-Form &amp; Statistik teilen</button>
  </article>`;
  }
  if (!sharing.length) {
    return `<article class="md-home-card">
    ${head('Noch niemand zum Vergleichen')}
    <p class="sc-hint" style="margin: 0;">${linked.length ? 'Deine Golffreunde teilen ihre Golf-Form noch nicht. Sobald sie es unter „Freunde mit Konto“ einschalten, erscheint hier die Rangliste.' : 'Lade Golffreunde ein – sobald sie ihre Golf-Form teilen, erscheint hier die Rangliste.'}</p>
  </article>`;
  }
  const entries = fsEntries();
  const metrics = [{ k: 'form', short: 'Golf-Form' }].concat(FS_METRICS);
  if (!metrics.some(m => m.k === fsUi.metric)) fsUi.metric = 'form';
  const cur = metrics.find(m => m.k === fsUi.metric);
  const rk = fsRanking(entries, cur.k);
  const better = cur.k === 'form' ? 'höher ist besser' : cur.low ? 'weniger ist besser' : 'mehr ist besser';
  return `<article class="md-home-card fs-dash">
    ${head(rk.myRank ? `Platz ${rk.myRank} von ${rk.count} · ${escRound(cur.label || 'Golf-Form')}` : escRound(cur.label || 'Golf-Form'))}
    <div class="fs-chips" role="radiogroup" aria-label="Wert für die Rangliste">${metrics.map(m => `<button type="button" role="radio" class="sc-chip ${m.k === cur.k ? 'on' : ''}" aria-checked="${m.k === cur.k}" onclick="fsSetMetric('${m.k}')">${escRound(m.short)}</button>`).join('')}</div>
    ${fsRankListHtml(rk.rows, entries)}
    ${rk.none.length ? `<p class="sc-hint" style="margin: 0;">Zu wenig Daten: ${escRound(rk.none.join(', '))}</p>` : ''}
    <p class="sc-hint" style="margin: 0;">${cur.k === 'form' ? 'Golf-Form aus dem Training der letzten Wochen' : `Je 18 Loch, letzte ${FS_ROUNDS} Runden der letzten ${FS_MONTHS} Monate${cur.k === 'net' ? ', nur Runden mit Spielvorgabe' : ''}`} – ${better}.</p>
  </article>`;
}

/* ---------- Unter Freunden in der Statistik (v4.199.0, Name seit v4.200.0) ----------
   Auf jeder Bereichsseite der Statistik der passende Ausschnitt der Rangliste. Grundlage wie beim Teilen:
   die letzten 10 Runden der letzten 12 Monate – auch für mich, damit es fair bleibt. */

const FS_STAT_AREAS = {
  score: ['toPar', 'net', 'pen'],
  tee: ['fw'],
  approach: ['gir'],
  short: ['ud'],
  putting: ['putts']
};

function fsSetStatMetric(k) {
  fsUi.statMetric = k;
  if (typeof renderRoundsView === 'function') renderRoundsView();
}

function fsOpenFlight() {
  if (typeof openMenuPage === 'function') openMenuPage('friends');
}

// Was die Karte „Unter Freunden“ zeigt – ändert es sich nach dem Laden der Freunde, wird die Statistik neu gezeichnet
function fsFlightSig() {
  if (typeof foReady !== 'function' || !foReady() || !fo.profile) return '';
  return JSON.stringify([!!fo.profile.share_stats, fo.list.filter(x => x.rel === 'accepted').map(x => [x.uid, x.hcp, x.stats_on, x.stats])]);
}

function fsFlightCardHtml(areaKey) {
  if (typeof foReady !== 'function' || !foReady()) return '';
  // Freunde noch nicht geladen: im Hintergrund holen, die Karte kommt dann nach
  if (fo.profile === undefined) { setTimeout(() => foRefresh(false), 0); fsUi.flightSig = ''; return ''; }
  fsUi.flightSig = fsFlightSig();
  if (!fo.profile) return '';
  const linked = fsLinkedFriends();
  if (!linked.length) return '';
  const card = (label, title, body) => `<article class="md-home-card ps-card fs-flight">
      <div class="md-home-row">
        <span class="md-today-icon"><span class="material-symbols-rounded filled">groups</span></span>
        <span class="md-today-text">
          <span class="md-today-label">${label}</span>
          <span class="md-today-title">${title}</span>
        </span>
      </div>
      ${body}
    </article>`;
  const more = `<button type="button" class="md-text-btn fs-flight-more" onclick="fsOpenFlight()">Alle Freunde<span class="material-symbols-rounded" style="font-size: 18px;">chevron_right</span></button>`;
  if (areaKey === 'hcp') {
    const hi = typeof perfRefHcp === 'function' ? perfRefHcp() : null;
    const entries = [{ id: 'me', name: 'Du', me: true, hi }].concat(linked.map(f => {
      const o = foOnlineOf(f);
      return { id: f.id, name: f.n, f, hi: o && typeof o.hcp === 'number' ? o.hcp : null };
    }));
    const rk = fsHcpRanking(entries);
    if (rk.count < 2) return '';
    return card('Unter Freunden · Handicap-Index', rk.myRank ? `Platz ${rk.myRank} von ${rk.count}` : 'Handicap-Index',
      `${fsRankListHtml(fsCompactRows(rk.rows, 3), entries)}${more}`);
  }
  const keys = FS_STAT_AREAS[areaKey];
  if (!keys) return '';
  const metrics = keys.map(k => FS_METRICS.find(m => m.k === k));
  if (!fo.profile.share_stats) {
    const others = linked.filter(f => (foOnlineOf(f) || {}).stats_on).length;
    if (!others) return '';
    return card('Unter Freunden', 'Wo stehst du unter Freunden?',
      `<p class="sc-hint" style="margin: 0;">${others === 1 ? 'Ein Freund teilt' : `${others} Freunde teilen`} schon ${escRound(metrics[0].label)} und mehr. Teilst du auch, siehst du hier deinen Platz.</p>
      <button type="button" class="md-tonal-btn" onclick="fsToggleShare(true)"${fsUi.busy ? ' disabled' : ''}><span class="material-symbols-rounded">monitoring</span>Golf-Form &amp; Statistik teilen</button>`);
  }
  const entries = fsEntries();
  if (entries.length < 2) return '';
  const cur = metrics.find(m => m.k === fsUi.statMetric) || metrics[0];
  const rk = fsRanking(entries, cur.k);
  const chips = metrics.length > 1 ? `<div class="fs-chips" role="radiogroup" aria-label="Wert für die Rangliste">${metrics.map(m => `<button type="button" role="radio" class="sc-chip ${m.k === cur.k ? 'on' : ''}" aria-checked="${m.k === cur.k}" onclick="fsSetStatMetric('${m.k}')">${escRound(m.short)}</button>`).join('')}</div>` : '';
  const better = cur.low ? 'weniger ist besser' : 'mehr ist besser';
  return card(`Unter Freunden · ${escRound(cur.label)}`, rk.myRank ? `Platz ${rk.myRank} von ${rk.count}` : 'Noch zu wenig Daten von dir',
    `${chips}${fsRankListHtml(fsCompactRows(rk.rows, 3), entries)}
      ${rk.none.length ? `<p class="sc-hint" style="margin: 0;">Zu wenig Daten: ${escRound(rk.none.join(', '))}</p>` : ''}
      <p class="sc-hint" style="margin: 0;">Für alle gleich: je 18 Loch, letzte ${FS_ROUNDS} Runden der letzten ${FS_MONTHS} Monate${cur.k === 'net' ? ', nur Runden mit Spielvorgabe' : ''} – ${better}.</p>
      ${more}`);
}

/* ---------- Freunde in „Deine Zahlen“ (v4.199.0) ----------
   Umschalter „vs. HCP | vs. Freunde“. Im Freunde-Modus je Zeile: mein Wert mit Trend, Durchschnitt der Freunde und
   mein Platz – Tippen auf den Platz öffnet die Rangliste für diesen Wert. */

const FS_CMP_KEY = 'gpg_perf_cmp';
const FS_AREA_METRIC = { score: 'toPar', tee: 'fw', approach: 'gir', short: 'ud', putting: 'putts' };

// Daten für die Übersicht oder null (kein Vergleich: ich teile nicht oder kein Freund teilt)
function fsOverviewData() {
  if (typeof foReady !== 'function' || !foReady()) return null;
  if (fo.profile === undefined) { fsUi.overviewSig = ''; setTimeout(() => foRefresh(false), 0); return null; }
  fsUi.overviewSig = fsFlightSig();
  if (!fo.profile || !fo.profile.share_stats) return null;
  const entries = fsEntries();
  if (entries.length < 2) return null;
  return { entries, prev: fsMyPrevStats() };
}

function fsCmpMode() {
  try { return localStorage.getItem(FS_CMP_KEY) === 'hcp' ? 'hcp' : 'flight'; } catch (e) { return 'flight'; }
}

function fsSetCmpMode(mode) {
  try { localStorage.setItem(FS_CMP_KEY, mode === 'hcp' ? 'hcp' : 'flight'); } catch (e) { /* egal */ }
  if (typeof renderPerformanceOverview === 'function') renderPerformanceOverview();
}

// Umschalter rechts neben „Deine Zahlen“
function fsCmpToggleHtml(hi, mode) {
  const b = (k, label) => `<button type="button" role="radio" aria-checked="${mode === k}" class="${mode === k ? 'on' : ''}" onclick="fsSetCmpMode('${k}')">${label}</button>`;
  return `<span class="pc-cmp" role="radiogroup" aria-label="Vergleich">${b('hcp', hi !== null ? `vs. HCP ${formatHcp(hi)}` : 'vs. HCP')}${b('flight', 'vs. Freunde')}</span>`;
}

// Eine Zeile im Freunde-Modus: { text, trend, avg, rank } für einen Bereich
function fsOverviewRow(data, areaKey) {
  const key = FS_AREA_METRIC[areaKey];
  const m = FS_METRICS.find(x => x.k === key);
  const me = data.entries.find(e => e.me);
  const mine = me && me.s && me.s.st ? me.s.st[key] : undefined;
  const rk = fsRanking(data.entries, key);
  const avg = fsFlightAvg(data.entries, key);
  return {
    key, value: typeof mine === 'number' ? mine : null,
    trend: fsTrend(key, mine, data.prev ? data.prev[key] : undefined),
    avg: avg === null ? '–' : fsFormat(m.unit, m.unit === 'pct' ? Math.round(avg) : Math.round(avg * 10) / 10),
    rank: rk.myRank, count: rk.count + (rk.myRank ? 0 : 1), first: rk.myRank === 1
  };
}

// Rangliste für einen Wert öffnen (Golffreunde, Dashboard oben)
function fsOpenRanking(key) {
  fsUi.metric = key;
  if (typeof openMenuPage === 'function') openMenuPage('friends');
  window.scrollTo(0, 0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FS_METRICS, FS_ROUNDS, FS_MONTHS, fsBuildPayload, fsSanitize, fsFormat, fsCompareRows, fsFormLine, fsWindowRounds, fsNetPer18, fsRanking, fsCompactRows, fsHcpRanking, fsFlightAvg, fsTrend };
}
