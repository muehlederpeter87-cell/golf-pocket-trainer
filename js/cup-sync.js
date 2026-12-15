/* Gemeinsamer Saison-Cup (v4.165.0): Freunde tragen ihre Spiele in einen Cup bei Supabase ein und sehen alle
   dieselbe Tabelle. Freiwillig – ohne Cup bleibt alles auf dem Handy. Kein Konto: Wer den Cup-Code kennt,
   ist dabei. Hochgeladen werden je Spiel nur Datum, Platzname, Spielernamen und Platzierungen.
   Doppelte Runden: Spielen mehrere Cup-Mitglieder zusammen und zählen alle mit, ergibt das je Handy einen
   Eintrag derselben Runde. Der Schlüssel (Datum + Spielergruppe, „Ich“ durch den Cup-Namen ersetzt) ist auf
   allen Handys gleich; die Datenbank nimmt je Schlüssel nur einen Eintrag an, die Wertung zählt ihn einmal. */

const CUP_STORE_KEY = 'gpg_cup';

// Name vergleichbar machen: Leerzeichen zusammenfassen, Kleinbuchstaben
function cupNameKey(n) {
  return String(n || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function cupCleanName(n, max) {
  return String(n || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function cupCleanCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/* Cup-Einträge aus den eigenen Runden einer Saison: [{ key, roundId, payload }].
   payload = { v: 1, date, course, games: [{ label, ps: [{ n, s, r }]}] } mit s = Seite, r = Platz im Spiel.
   Spielt dieselbe Gruppe am selben Tag mehrmals, bekommt jede weitere Runde #2, #3 … (nach Startzeit). */
function cupEntriesFromRounds(rounds, meName, season) {
  const me = cupCleanName(meName, 24);
  if (!me) return [];
  const list = rounds
    .filter(r => r && r.status === 'done' && typeof r.date === 'string' && r.date.startsWith(String(season)))
    .map(r => {
      const games = roundStandingsGames(r).map(g => ({
        label: g.label,
        ps: g.ps.map(p => ({ n: p.key ? cupCleanName(p.name, 24) : me, s: p.side, r: p.rank }))
      }));
      if (!games.length) return null;
      const group = [...new Set(games[0].ps.map(p => cupNameKey(p.n)))].sort().join(',');
      return { r, games, base: `${r.date}|${group}` };
    })
    .filter(Boolean)
    .sort((a, b) => (a.r.id < b.r.id ? -1 : a.r.id > b.r.id ? 1 : 0));
  const seen = new Map();
  return list.map(({ r, games, base }) => {
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return {
      key: n > 1 ? `${base}#${n}` : base,
      roundId: r.id,
      payload: { v: 1, date: r.date, course: cleanCourseName(r.course) || 'Golfrunde', games }
    };
  });
}

/* Tabelle des Cups aus den Einträgen aller Mitglieder (je Schlüssel einer, siehe oben). Zur Sicherheit wird
   auch hier jeder Schlüssel nur einmal gezählt. Ergebnis wie yearStandings, me = mein Cup-Name. */
function cupStandings(entries, meName, season) {
  const seen = new Set();
  const pss = [];
  (entries || []).forEach(e => {
    const p = e && e.payload;
    if (!p || seen.has(e.key) || typeof p.date !== 'string' || !p.date.startsWith(String(season)) || !Array.isArray(p.games)) return;
    seen.add(e.key);
    p.games.forEach(g => {
      if (!g || !Array.isArray(g.ps) || g.ps.length < 2) return;
      const ps = g.ps.filter(x => x && cupNameKey(x.n)).map(x => ({ key: cupNameKey(x.n), name: cupCleanName(x.n, 24), side: x.s, rank: x.r }));
      if (ps.length === g.ps.length) pss.push(ps);
    });
  });
  return { year: String(season), ...tallyStandings(pss, cupNameKey(meName)) };
}

/* Abgleich planen: was hochladen, was löschen? sent = { roundId: { k, h } } (zuletzt gesendet). */
function cupSyncPlan(entries, sent) {
  const upload = [];
  const remove = [];
  const byRound = new Map(entries.map(e => [e.roundId, e]));
  entries.forEach(e => {
    const old = sent[e.roundId];
    const h = JSON.stringify(e.payload);
    if (old && old.k !== e.key) remove.push({ roundId: e.roundId, key: old.k, keep: true });
    if (!old || old.k !== e.key || old.h !== h) upload.push({ ...e, h });
  });
  Object.keys(sent).forEach(id => { if (!byRound.has(id)) remove.push({ roundId: id, key: sent[id].k }); });
  return { upload, remove, all: entries };
}

/* ---------- App-Teil (Browser) ---------- */

let cupState = null;
const cupUi = { form: null, busy: false, error: '' };

function cupConfigured() {
  return typeof CUP_CONFIG !== 'undefined' && /^https:\/\/[a-z0-9.-]+$/i.test(String(CUP_CONFIG.url || '').replace(/\/+$/, '')) && !!CUP_CONFIG.key;
}

function loadCupState() {
  if (cupState) return cupState;
  try {
    const s = JSON.parse(localStorage.getItem(CUP_STORE_KEY) || 'null');
    cupState = s && typeof s === 'object' ? s : {};
  } catch (e) { cupState = {}; }
  if (!cupState.device) {
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
    cupState.device = [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  if (!cupState.sent || typeof cupState.sent !== 'object') cupState.sent = {};
  return cupState;
}

function saveCupState() {
  try { localStorage.setItem(CUP_STORE_KEY, JSON.stringify(cupState)); } catch (e) { /* voll – egal */ }
}

async function cupRpc(fn, args) {
  const base = String(CUP_CONFIG.url).replace(/\/+$/, '');
  const res = await fetch(`${base}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CUP_CONFIG.key, Authorization: `Bearer ${CUP_CONFIG.key}` },
    body: JSON.stringify(args)
  });
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).message || ''; } catch (e) { /* kein JSON */ }
    throw new Error(msg || `HTTP ${res.status}`);
  }
  return res.json();
}

function cupRerender() {
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'standings' && typeof renderRoundsView === 'function') renderRoundsView();
}

function cupDefaultName() {
  return typeof userProfile !== 'undefined' && userProfile.n && typeof profileFirstName === 'function' ? profileFirstName(userProfile.n) : '';
}

async function cupSync(quiet) {
  const s = loadCupState();
  if (!cupConfigured() || !s.code || cupUi.busy) return;
  cupUi.busy = true;
  cupUi.error = '';
  cupRerender();
  try {
    const plan = cupSyncPlan(cupEntriesFromRounds(playedRounds(), s.me, s.season), s.sent);
    for (const d of plan.remove) {
      await cupRpc('cup_delete', { p_code: s.code, p_device: s.device, p_key: d.key });
      if (!d.keep) delete s.sent[d.roundId];
    }
    for (const u of plan.upload) {
      // 'exists' = ein Freund hat dieselbe Runde schon eingetragen; sie zählt dann über seinen Eintrag
      await cupRpc('cup_submit', { p_code: s.code, p_device: s.device, p_key: u.key, p_payload: u.payload });
      s.sent[u.roundId] = { k: u.key, h: u.h };
    }
    let rows = await cupRpc('cup_rounds', { p_code: s.code, p_device: s.device });
    // Hat ein Freund seinen Eintrag einer gemeinsamen Runde gelöscht, springt meiner ein
    const have = new Set((Array.isArray(rows) ? rows : []).map(x => x.key));
    const missing = plan.all.filter(e => s.sent[e.roundId] && !have.has(e.key));
    if (missing.length) {
      for (const e of missing) await cupRpc('cup_submit', { p_code: s.code, p_device: s.device, p_key: e.key, p_payload: e.payload });
      rows = await cupRpc('cup_rounds', { p_code: s.code, p_device: s.device });
    }
    s.entries = Array.isArray(rows) ? rows.map(x => ({ key: x.key, payload: x.payload, mine: !!x.mine })) : [];
    s.syncedAt = new Date().toISOString();
    saveCupState();
    if (!quiet) showToast('Cup aktualisiert.', 2000);
  } catch (e) {
    cupUi.error = navigator.onLine === false ? 'Offline – du siehst den letzten Stand.' : 'Abgleich hat nicht geklappt. Später nochmal versuchen.';
    saveCupState();
  } finally {
    cupUi.busy = false;
    cupRerender();
  }
}

// Beim Öffnen der Saison-Cup-Seite abgleichen, höchstens alle 2 Minuten
function cupMaybeAutoSync() {
  const s = loadCupState();
  if (!cupConfigured() || !s.code || cupUi.busy || cupUi.error || navigator.onLine === false) return;
  if (s.syncedAt && Date.now() - Date.parse(s.syncedAt) < 120000) return;
  setTimeout(() => cupSync(true), 0);
}

// Nach einer beendeten oder geänderten Runde still im Hintergrund abgleichen
function cupAfterRoundChange() {
  const s = loadCupState();
  if (cupConfigured() && s.code) setTimeout(() => cupSync(true), 300);
}

function cupOpenForm(kind) {
  cupUi.form = kind;
  cupUi.error = '';
  cupRerender();
}

async function cupSubmitForm() {
  const kind = cupUi.form;
  const val = id => (document.getElementById(id) || {}).value || '';
  const me = cupCleanName(val('cupMe'), 24);
  const year = localDateKey().slice(0, 4);
  const cupName = cupCleanName(val('cupName'), 40) || `Saison-Cup ${year}`;
  const code = cupCleanCode(val('cupCode'));
  if (!me) { cupUi.error = 'Gib deinen Namen ein – so, wie deine Freunde dich als Mitspieler eintragen.'; cupRerender(); return; }
  cupUi.busy = true;
  cupUi.error = '';
  cupRerender();
  try {
    let info;
    if (kind === 'create') {
      info = await cupRpc('cup_create', { p_name: cupName, p_season: Number(year) });
    } else {
      if (code.length !== 8) throw new Error('notfound');
      info = await cupRpc('cup_info', { p_code: code });
      if (!info) throw new Error('notfound');
    }
    const s = loadCupState();
    Object.assign(s, { code: info.code, name: info.name, season: info.season, me, sent: {}, entries: [], syncedAt: null });
    saveCupState();
    cupUi.form = null;
    cupUi.busy = false;
    showToast(kind === 'create' ? `Cup gegründet – Code ${info.code}` : `Du bist im Cup „${info.name}“.`);
    await cupSync(true);
  } catch (e) {
    cupUi.busy = false;
    cupUi.error = e.message === 'notfound' ? 'Diesen Cup-Code gibt es nicht. Bitte prüfen.' : 'Das hat nicht geklappt. Bist du online?';
    cupRerender();
  }
}

function cupShareCode() {
  const s = loadCupState();
  if (!s.code) return;
  const url = location.origin + location.pathname;
  const text = `Mach mit beim „${s.name}“ im Golf Pocket Trainer!\nSaison-Cup → Gemeinsamer Cup → Beitreten, Code: ${s.code}\n${url}`;
  if (navigator.share) navigator.share({ title: s.name, text }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('Einladung kopiert.')).catch(() => showToast(`Cup-Code: ${s.code}`));
  else showToast(`Cup-Code: ${s.code}`);
}

async function cupLeave() {
  const s = loadCupState();
  if (!s.code) return;
  const mine = Object.keys(s.sent).length;
  const removeToo = mine && window.confirm(`Cup „${s.name}“ verlassen.\n\nSollen auch deine ${mine} eingetragenen Runden aus dem Cup gelöscht werden?\nOK = löschen, Abbrechen = drin lassen.`);
  if (!removeToo && !window.confirm(`Cup „${s.name}“ auf diesem Handy wirklich verlassen?`)) return;
  if (removeToo) {
    try {
      for (const id of Object.keys(s.sent)) await cupRpc('cup_delete', { p_code: s.code, p_device: s.device, p_key: s.sent[id].k });
    } catch (e) {
      showToast('Löschen hat nicht geklappt – bist du online?');
      return;
    }
  }
  cupState = { device: s.device, sent: {} };
  saveCupState();
  showToast('Cup verlassen.');
  cupRerender();
}

function cupCardHtml() {
  if (!cupConfigured()) return '';
  const s = loadCupState();
  const err = cupUi.error ? `<p class="sc-hint" style="margin: 0; color: var(--md-error, #b3261e);">${escRound(cupUi.error)}</p>` : '';
  const busy = cupUi.busy ? ' disabled' : '';
  if (!s.code) {
    if (cupUi.form) {
      const create = cupUi.form === 'create';
      return `<div class="md-home-section">Gemeinsamer Cup</div>
      <article class="md-home-card">
        <label class="md-today-label" for="cupMe">Dein Name im Cup</label>
        <input id="cupMe" class="sc-input" maxlength="24" autocomplete="off" value="${escRound(cupDefaultName())}" placeholder="z. B. Peter">
        ${create
          ? `<label class="md-today-label" for="cupName">Name des Cups</label>
             <input id="cupName" class="sc-input" maxlength="40" autocomplete="off" placeholder="Saison-Cup ${localDateKey().slice(0, 4)}">`
          : `<label class="md-today-label" for="cupCode">Cup-Code</label>
             <input id="cupCode" class="sc-input" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="8 Zeichen" style="text-transform: uppercase; letter-spacing: 0.1em;">`}
        <p class="sc-hint" style="margin: 0;">Wichtig: Nimm denselben Namen, mit dem dich deine Freunde als Mitspieler eintragen – nur so landen eure Spiele beim selben Spieler.</p>
        ${err}
        <div class="md-home-btns">
          <button type="button" class="md-filled-btn" style="flex: 2 1 auto;" onclick="cupSubmitForm()"${busy}><span>${cupUi.busy ? 'Moment …' : create ? 'Cup gründen' : 'Beitreten'}</span></button>
          <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupOpenForm(null)"${busy}><span>Abbrechen</span></button>
        </div>
      </article>`;
    }
    return `<div class="md-home-section">Gemeinsamer Cup</div>
    <article class="md-home-card">
      <p class="cup-text" style="margin: 0;">Spielt mit Freunden einen Cup, bei dem alle denselben Stand sehen. Jeder trägt seine Runden ein, doppelt gezählte Runden werden erkannt.</p>
      <p class="sc-hint" style="margin: 0;">Dafür werden Datum, Platzname, Spielernamen und Platzierungen deiner Spiele dieser Saison online gespeichert – keine Schläge, kein Handicap, kein Standort. Ohne Cup bleibt alles auf deinem Handy.</p>
      <div class="md-home-btns">
        <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupOpenForm('join')"><span class="material-symbols-rounded" style="font-size: 18px;">group_add</span><span>Beitreten</span></button>
        <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupOpenForm('create')"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Cup gründen</span></button>
      </div>
    </article>`;
  }
  const y = cupStandings(s.entries, s.me, s.season);
  const medal = ['🥇', '🥈', '🥉'];
  const rec = d => `${d.w}–${d.h}–${d.l}`;
  const synced = s.syncedAt ? new Date(s.syncedAt).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">groups</span>${escRound(s.name)}${String(s.name).includes(String(s.season)) ? '' : ` · ${s.season}`}</div>
    <div class="md-today-label">Code <b style="letter-spacing: 0.1em;">${escRound(s.code)}</b> · du spielst als <b>${escRound(s.me)}</b> · ${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'}</div>
    ${y.rows.length ? `<div class="sc-table-wrap"><table class="sc-table sc-lb">
      <tr><th>#</th><th style="text-align: left;">Spieler</th><th>Spiele</th><th title="Siege – geteilt – Niederlagen">S–U–N</th><th>Punkte</th></tr>
      ${y.rows.map(x => `<tr${x.me ? ' class="me"' : ''}>
        <td>${x.rank <= 3 && x.pts ? medal[x.rank - 1] : x.rank}</td>
        <td style="text-align: left; overflow-wrap: anywhere;">${x.me ? `<b>${escRound(x.name)}</b>` : escRound(x.name)}</td>
        <td>${x.rounds}</td>
        <td>${rec(x)}</td>
        <td><b>${formatHalf(x.pts) || '0'}</b></td>
      </tr>`).join('')}
    </table></div>` : `<p class="cup-text" style="margin: 0;">Noch keine Spiele im Cup. Beende eine Runde mit Mitspielern – sie wird automatisch eingetragen.</p>`}
    <p class="sc-hint" style="margin: 0;">Spielt ihr zusammen und zählen mehrere mit, wird die Runde nur einmal gewertet.${synced ? ` Stand: ${synced}.` : ''}</p>
    ${err}
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupSync()"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">sync</span><span>${cupUi.busy ? 'Gleicht ab …' : 'Aktualisieren'}</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupShareCode()"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Freunde einladen</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupLeave()"${busy}><span>Verlassen</span></button>
    </div>
  </article>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { cupNameKey, cupCleanCode, cupEntriesFromRounds, cupStandings, cupSyncPlan };
}
