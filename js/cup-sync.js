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
   Spielt dieselbe Gruppe am selben Tag mehrmals, bekommt jede weitere Runde #2, #3 … (nach Startzeit).
   alias = { name in Kleinbuchstaben: Name im Cup } aus „Namen zuordnen“ (v4.166.0), gilt nur für den Cup. */
function cupEntriesFromRounds(rounds, meName, season, alias) {
  const map = alias && typeof alias === 'object' ? alias : {};
  const me = cupCleanName(meName, 24);
  if (!me) return [];
  const list = rounds
    .filter(r => r && r.status === 'done' && typeof r.date === 'string' && r.date.startsWith(String(season)))
    .map(r => {
      const games = roundStandingsGames(r).map(g => ({
        label: g.label,
        ps: g.ps.map(p => ({ n: p.key ? cupCleanName(map[cupNameKey(p.name)] || p.name, 24) : me, s: p.side, r: p.rank }))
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

/* Namen, die im Cup schon vorkommen (v4.166.0), alphabetisch. Gleiche Namen in anderer Schreibweise
   (Groß/klein, Leerzeichen) zählen als einer; angezeigt wird die häufigste Schreibweise. */
function cupNamesFromEntries(entries) {
  const byKey = new Map();
  (entries || []).forEach(e => {
    const games = e && e.payload && Array.isArray(e.payload.games) ? e.payload.games : [];
    games.forEach(g => (g && Array.isArray(g.ps) ? g.ps : []).forEach(x => {
      const name = cupCleanName(x && x.n, 24);
      const key = cupNameKey(name);
      if (!key) return;
      const spell = byKey.get(key) || new Map();
      spell.set(name, (spell.get(name) || 0) + 1);
      byKey.set(key, spell);
    }));
  });
  return [...byKey.values()]
    .map(spell => [...spell.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0])
    .sort((a, b) => a.localeCompare(b, 'de'));
}

// Vorschlag für „Wer bist du?“: der Name aus dem Profil, wenn er (oder sein Vorname) im Cup vorkommt
function cupGuessName(names, profileName) {
  const full = cupNameKey(profileName);
  if (!full) return '';
  const first = full.split(' ')[0];
  return names.find(n => cupNameKey(n) === full) || names.find(n => cupNameKey(n) === first) || '';
}

/* Namen zuordnen (v4.166.0): Mitspieler auf diesem Handy, die in den Einträgen der anderen nicht vorkommen
   (z. B. hier „Maxi“, im Cup „Max“). Dann wäre er zweimal in der Tabelle und gemeinsame Runden zählten doppelt.
   Liefert [{ name, key, to, open, options }]: to = aktuelle Zuordnung, open = noch nicht entschieden,
   options = Cup-Namen, ähnliche zuerst. */
function cupNameMatches(rounds, season, meName, entries, alias) {
  const map = alias && typeof alias === 'object' ? alias : {};
  const meKey = cupNameKey(meName);
  const cupNames = cupNamesFromEntries((entries || []).filter(e => e && !e.mine)).filter(n => cupNameKey(n) !== meKey);
  const cupKeys = new Set(cupNames.map(cupNameKey));
  const local = new Map();
  rounds.filter(r => r && r.status === 'done' && typeof r.date === 'string' && r.date.startsWith(String(season))).forEach(r => {
    roundStandingsGames(r).forEach(g => g.ps.forEach(p => {
      const name = cupCleanName(p.name, 24);
      if (p.key && cupNameKey(name) && !local.has(cupNameKey(name))) local.set(cupNameKey(name), name);
    }));
  });
  const prefix = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
  return [...local.entries()]
    .filter(([key]) => key !== meKey && (map[key] !== undefined || !cupKeys.has(key)))
    .map(([key, name]) => ({
      name, key,
      to: map[key] || name,
      open: map[key] === undefined,
      options: cupNames.slice().sort((a, b) => prefix(cupNameKey(b), key) - prefix(cupNameKey(a), key) || a.localeCompare(b, 'de'))
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/* Spiele im Cup (v4.167.0): alle gewerteten Spiele der Saison als Liste, neueste zuerst.
   [{ key, date, course, label, winners, others, draw, team, mine }]; draw = alle teilen sich Platz 1,
   team = die Sieger bilden ein Team (Anzeige „Peter & Anna“). Wie die Tabelle zählt jeder Schlüssel einmal. */
function cupGameLog(entries, season) {
  const seen = new Set();
  const out = [];
  (entries || []).forEach(e => {
    const p = e && e.payload;
    if (!p || seen.has(e.key) || typeof p.date !== 'string' || !p.date.startsWith(String(season)) || !Array.isArray(p.games)) return;
    seen.add(e.key);
    p.games.forEach(g => {
      if (!g || !Array.isArray(g.ps) || g.ps.length < 2) return;
      const ps = g.ps.filter(x => x && cupNameKey(x.n));
      if (ps.length !== g.ps.length) return;
      const win = ps.filter(x => x.r === 1);
      const rest = ps.filter(x => x.r !== 1).sort((a, b) => a.r - b.r);
      out.push({
        key: e.key,
        date: p.date,
        course: cupCleanName(p.course, 60) || 'Golfrunde',
        label: cupCleanName(g.label, 60),
        winners: win.map(x => cupCleanName(x.n, 24)),
        others: rest.map(x => cupCleanName(x.n, 24)),
        draw: !rest.length,
        team: win.length > 1 && new Set(win.map(x => x.s)).size === 1,
        mine: !!e.mine
      });
    });
  });
  return out.sort((a, b) => (a.date === b.date ? (a.key < b.key ? 1 : a.key > b.key ? -1 : 0) : a.date < b.date ? 1 : -1));
}

/* Cup-Stand als Nachricht (v4.168.0), z. B. für die WhatsApp-Gruppe: Tabelle, die letzten Spiele, Code.
   day = Datumsformat (optional), url = Link zur App (optional). */
function cupStandingsText(state, day, url) {
  const s = state || {};
  const y = cupStandings(s.entries, s.me, s.season);
  const fmt = typeof formatHalf === 'function' ? formatHalf : (x => String(x).replace('.5', '½'));
  const medal = ['🥇', '🥈', '🥉'];
  const title = String(s.name || 'Saison-Cup') + (String(s.name || '').includes(String(s.season)) ? '' : ` ${s.season}`);
  const lines = [`🏆 ${title} · ${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'}`, ''];
  if (!y.rows.length) lines.push('Noch keine Spiele eingetragen.');
  y.rows.forEach(x => {
    const pts = fmt(x.pts) || '0';
    lines.push(`${x.rank <= 3 && x.pts ? medal[x.rank - 1] : `${x.rank}.`} ${x.name} – ${pts} ${pts === '1' ? 'Punkt' : 'Punkte'} (${x.rounds} ${x.rounds === 1 ? 'Spiel' : 'Spiele'}, ${x.w}–${x.h}–${x.l})`);
  });
  const log = cupGameLog(s.entries, s.season).slice(0, 3);
  if (log.length) {
    lines.push('', 'Letzte Spiele:');
    log.forEach(g => {
      const res = g.draw ? `Unentschieden (${g.winners.join(', ')})`
        : `${g.winners.join(g.team ? ' & ' : ', ')}${g.winners.length > 1 && !g.team ? ' (geteilt)' : ''}${g.others.length ? ` vor ${g.others.join(', ')}` : ''}`;
      lines.push(`• ${day ? day(g.date) : g.date} ${g.course}, ${g.label}: ${res}`);
    });
  }
  lines.push('', 'Sieg = 1 Punkt, geteilt = ½');
  lines.push(`Mitmachen im Golf Pocket Trainer: Saison-Cup → Gemeinsamer Cup → Beitreten, Code ${s.code}${url ? `\n${url}` : ''}`);
  return lines.join('\n');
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
const cupUi = { form: null, pending: null, matches: null, logOpen: false, logAll: false, busy: false, error: '' };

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
    const plan = cupSyncPlan(cupEntriesFromRounds(playedRounds(), s.me, s.season, s.alias), s.sent);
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
  if (kind === 'rename') {
    const s = loadCupState();
    cupUi.pending = { names: cupNamesFromEntries(s.entries), pick: s.me };
  } else if (kind !== 'pick') cupUi.pending = null;
  cupRerender();
}

function cupFormVal(id) {
  return (document.getElementById(id) || {}).value || '';
}

// Name aus der Liste antippen: übernimmt ihn ins Feld (ohne neu zu zeichnen, damit Eingaben bleiben)
function cupPickName(i) {
  const p = cupUi.pending;
  if (!p || !p.names[i]) return;
  p.pick = p.names[i];
  const input = document.getElementById('cupMe');
  if (input) input.value = p.pick;
  document.querySelectorAll('.cup-name-chip').forEach((el, j) => {
    el.classList.toggle('on', j === i);
    el.setAttribute('aria-pressed', String(j === i));
  });
}

async function cupSubmitForm() {
  const kind = cupUi.form;
  const me = cupCleanName(cupFormVal('cupMe'), 24);
  const year = localDateKey().slice(0, 4);
  const cupName = cupCleanName(cupFormVal('cupName'), 40) || `Saison-Cup ${year}`;
  const code = cupCleanCode(cupFormVal('cupCode'));
  if (kind !== 'join' && !me) { cupUi.error = 'Wähle deinen Namen oder gib ihn ein – so, wie deine Freunde dich als Mitspieler eintragen.'; cupRerender(); return; }
  if (kind === 'rename') {
    const s = loadCupState();
    if (cupNameKey(me) !== cupNameKey(s.me) || me !== s.me) {
      s.me = me;
      s.syncedAt = null;
      saveCupState();
      showToast(`Du spielst jetzt als ${me}.`);
    }
    cupUi.form = null;
    cupUi.pending = null;
    await cupSync(true);
    return;
  }
  cupUi.busy = true;
  cupUi.error = '';
  cupRerender();
  try {
    if (kind === 'join') {
      // Schritt 1: Cup suchen und die Namen auslesen, die dort schon vorkommen
      if (code.length !== 8) throw new Error('notfound');
      const info = await cupRpc('cup_info', { p_code: code });
      if (!info) throw new Error('notfound');
      const rows = await cupRpc('cup_rounds', { p_code: info.code, p_device: loadCupState().device });
      const names = cupNamesFromEntries(Array.isArray(rows) ? rows : []);
      cupUi.pending = { info, names, pick: cupGuessName(names, typeof userProfile !== 'undefined' ? userProfile.n : '') };
      cupUi.form = 'pick';
      cupUi.busy = false;
      cupRerender();
      return;
    }
    const info = kind === 'create' ? await cupRpc('cup_create', { p_name: cupName, p_season: Number(year) }) : cupUi.pending.info;
    const s = loadCupState();
    Object.assign(s, { code: info.code, name: info.name, season: info.season, me, sent: {}, alias: {}, entries: [], syncedAt: null });
    saveCupState();
    cupUi.form = null;
    cupUi.pending = null;
    cupUi.busy = false;
    showToast(kind === 'create' ? `Cup gegründet – Code ${info.code}` : `Du bist im Cup „${info.name}“.`);
    await cupSync(true);
  } catch (e) {
    cupUi.busy = false;
    cupUi.error = e.message === 'notfound' ? 'Diesen Cup-Code gibt es nicht. Bitte prüfen.' : 'Das hat nicht geklappt. Bist du online?';
    cupRerender();
  }
}

// Zuordnung setzen: to = Cup-Name oder der eigene Name (= eigener Spieler im Cup)
function cupSetAlias(i, j) {
  const s = loadCupState();
  const m = (cupUi.matches || [])[i];
  if (!m) return;
  if (!s.alias || typeof s.alias !== 'object') s.alias = {};
  s.alias[m.key] = j < 0 ? m.name : m.options[j];
  saveCupState();
  cupUi.matches = cupNameMatches(playedRounds(), s.season, s.me, s.entries, s.alias);
  cupRerender();
}

function cupOpenNames() {
  const s = loadCupState();
  cupUi.matches = cupNameMatches(playedRounds(), s.season, s.me, s.entries, s.alias);
  cupUi.form = 'names';
  cupUi.error = '';
  cupRerender();
}

async function cupCloseNames() {
  cupUi.form = null;
  cupUi.matches = null;
  await cupSync(true);
}

function cupNamesFormHtml(err, busy) {
  const list = cupUi.matches || [];
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">link</span>Namen zuordnen</div>
    <p class="sc-hint" style="margin: 0;">Diese Mitspieler heißen auf deinem Handy anders als bei den anderen im Cup. Tipp an, wer gemeint ist – sonst stehen sie zweimal in der Tabelle und gemeinsame Runden zählen doppelt. Deine Runden am Handy bleiben, wie sie sind.</p>
    ${list.length ? list.map((m, i) => `<div style="display: flex; flex-direction: column; gap: 0.35rem;">
      <div class="md-today-label">Bei dir „${escRound(m.name)}“ – im Cup:</div>
      <div class="sc-chips" role="group" aria-label="${escRound(m.name)} zuordnen" style="justify-content: flex-start; flex-wrap: wrap;">
        ${m.options.map((n, j) => {
          const on = !m.open && cupNameKey(m.to) === cupNameKey(n);
          return `<button type="button" class="sc-chip ${on ? 'on' : ''}" aria-pressed="${on}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupSetAlias(${i}, ${j})">${escRound(n)}</button>`;
        }).join('')}
        <button type="button" class="sc-chip ${!m.open && cupNameKey(m.to) === m.key ? 'on' : ''}" aria-pressed="${!m.open && cupNameKey(m.to) === m.key}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupSetAlias(${i}, -1)">Eigener Spieler</button>
      </div>
    </div>`).join('') : '<p class="cup-text" style="margin: 0;">Alle deine Mitspieler passen zu den Namen im Cup.</p>'}
    ${err}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupCloseNames()"${busy}><span>Fertig</span></button>
    </div>
  </article>`;
}

// Stand direkt in WhatsApp öffnen (App am Handy, WhatsApp Web am Computer)
function cupShareWhatsApp() {
  const s = loadCupState();
  if (!s.code) return;
  const day = d => { const [, m, dd] = d.split('-'); return `${dd}.${m}.`; };
  const text = cupStandingsText(s, day, location.origin + location.pathname);
  const win = window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  if (win) { try { win.opener = null; } catch (e) { /* egal */ } return; }
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('WhatsApp ging nicht auf – Text ist kopiert, einfach einfügen.')).catch(() => {});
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

function cupNameFieldHtml(names, pick, label) {
  const value = pick || cupDefaultName();
  return `${names.length ? `<div class="md-today-label">${label}</div>
    <div class="sc-chips" role="group" aria-label="${label}" style="justify-content: flex-start; flex-wrap: wrap;">${names.map((n, i) => {
      const on = cupNameKey(n) === cupNameKey(pick);
      return `<button type="button" class="sc-chip cup-name-chip ${on ? 'on' : ''}" aria-pressed="${on}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupPickName(${i})">${escRound(n)}</button>`;
    }).join('')}</div>
    <label class="md-today-label" for="cupMe">Nicht dabei? Dann deinen Namen eingeben</label>` : '<label class="md-today-label" for="cupMe">Dein Name im Cup</label>'}
    <input id="cupMe" class="sc-input" maxlength="24" autocomplete="off" value="${escRound(value)}" placeholder="z. B. Peter">`;
}

function cupFormHtml(err, busy) {
  const kind = cupUi.form;
  const p = cupUi.pending || { names: [], pick: '' };
  const year = localDateKey().slice(0, 4);
  const btn = { create: 'Cup gründen', join: 'Weiter', pick: 'Beitreten', rename: 'Speichern' }[kind];
  let body;
  if (kind === 'join') {
    body = `<label class="md-today-label" for="cupCode">Cup-Code</label>
      <input id="cupCode" class="sc-input" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="8 Zeichen" style="text-transform: uppercase; letter-spacing: 0.1em;">
      <p class="sc-hint" style="margin: 0;">Im nächsten Schritt zeigt die App, wer im Cup schon eingetragen ist – du tippst einfach auf deinen Namen.</p>`;
  } else if (kind === 'create') {
    body = `${cupNameFieldHtml([], '', '')}
      <label class="md-today-label" for="cupName">Name des Cups</label>
      <input id="cupName" class="sc-input" maxlength="40" autocomplete="off" placeholder="Saison-Cup ${year}">
      <p class="sc-hint" style="margin: 0;">Nimm denselben Namen, mit dem dich deine Freunde als Mitspieler eintragen.</p>`;
  } else {
    body = `${kind === 'pick' ? `<div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">groups</span>${escRound(p.info.name)}</div>` : ''}
      ${cupNameFieldHtml(p.names, p.pick, 'Wer bist du?')}
      <p class="sc-hint" style="margin: 0;">${p.names.length ? 'Die Namen kommen aus den Spielen, die im Cup schon eingetragen sind. Tipp auf deinen, dann zählen deine Runden für denselben Spieler.' : 'Im Cup ist noch nichts eingetragen. Nimm den Namen, mit dem dich deine Freunde als Mitspieler eintragen.'}</p>`;
  }
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    ${body}
    ${err}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" style="flex: 2 1 auto;" onclick="cupSubmitForm()"${busy}><span>${cupUi.busy ? 'Moment …' : btn}</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupOpenForm(null)"${busy}><span>Abbrechen</span></button>
    </div>
  </article>`;
}

const CUP_LOG_SHORT = 5;

function cupToggleLog(what) {
  if (what === 'all') cupUi.logAll = !cupUi.logAll;
  else { cupUi.logOpen = !cupUi.logOpen; if (!cupUi.logOpen) cupUi.logAll = false; }
  cupRerender();
}

function cupGameLogHtml(s) {
  const log = cupGameLog(s.entries, s.season);
  if (!log.length) return '';
  const meKey = cupNameKey(s.me);
  const nm = n => (cupNameKey(n) === meKey ? `<b>${escRound(n)}</b>` : escRound(n));
  const day = d => (typeof formatRoundDate === 'function' ? formatRoundDate(d) : d);
  const shown = cupUi.logAll ? log : log.slice(0, CUP_LOG_SHORT);
  const toggle = `<button type="button" class="cup-log-toggle" aria-expanded="${!!cupUi.logOpen}" onclick="cupToggleLog()">
      <span class="material-symbols-rounded" aria-hidden="true">${cupUi.logOpen ? 'expand_less' : 'expand_more'}</span>
      <span>Spiele im Cup (${log.length})</span>
    </button>`;
  if (!cupUi.logOpen) return toggle;
  return `${toggle}
    <ol class="cup-log">${shown.map(g => `<li>
      <div class="cup-log-head"><span>${escRound(day(g.date))} · ${escRound(g.course)}</span>${g.mine ? '<span class="cup-log-mine">von dir</span>' : ''}</div>
      <div class="cup-log-game">${escRound(g.label)}</div>
      <div class="cup-log-res">${g.draw
        ? `<span class="material-symbols-rounded" aria-hidden="true">handshake</span><span>Unentschieden: ${g.winners.map(nm).join(', ')}</span>`
        : `<span class="material-symbols-rounded filled" aria-hidden="true">emoji_events</span><span>${g.winners.map(nm).join(g.team ? ' &amp; ' : ', ')}${g.winners.length > 1 && !g.team ? ' <span class="cup-log-rest">(geteilt)</span>' : ''}${g.others.length ? ` <span class="cup-log-rest">vor ${g.others.map(nm).join(', ')}</span>` : ''}</span>`}</div>
    </li>`).join('')}</ol>
    ${log.length > CUP_LOG_SHORT ? `<button type="button" class="cup-link" style="align-self: flex-start;" onclick="cupToggleLog('all')">${cupUi.logAll ? 'Weniger anzeigen' : `Alle ${log.length} anzeigen`}</button>` : ''}`;
}

function cupCardHtml() {
  if (!cupConfigured()) return '';
  const s = loadCupState();
  const err = cupUi.error ? `<p class="sc-hint" style="margin: 0; color: var(--md-error, #b3261e);">${escRound(cupUi.error)}</p>` : '';
  const busy = cupUi.busy ? ' disabled' : '';
  if (!s.code) {
    if (cupUi.form) return cupFormHtml(err, busy);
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
  if (cupUi.form === 'rename') return cupFormHtml(err, busy);
  if (cupUi.form === 'names') return cupNamesFormHtml(err, busy);
  const others = (s.entries || []).some(e => !e.mine);
  const openNames = others ? cupNameMatches(playedRounds(), s.season, s.me, s.entries, s.alias).filter(m => m.open) : [];
  const y = cupStandings(s.entries, s.me, s.season);
  const medal = ['🥇', '🥈', '🥉'];
  const rec = d => `${d.w}–${d.h}–${d.l}`;
  const synced = s.syncedAt ? new Date(s.syncedAt).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">groups</span>${escRound(s.name)}${String(s.name).includes(String(s.season)) ? '' : ` · ${s.season}`}</div>
    <div class="md-today-label">Code <b style="letter-spacing: 0.1em;">${escRound(s.code)}</b> · du spielst als <b>${escRound(s.me)}</b> <button type="button" class="cup-link" onclick="cupOpenForm('rename')">ändern</button> · ${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'}</div>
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
    ${openNames.length ? `<div class="cup-names-note">
      <span class="material-symbols-rounded" aria-hidden="true">help</span>
      <span>${openNames.length === 1 ? `„${escRound(openNames[0].name)}“ kommt` : `${openNames.length} deiner Mitspieler kommen`} bei den anderen im Cup nicht vor. Gleicher Spieler mit anderem Namen?</span>
      <button type="button" class="md-filled-btn" onclick="cupOpenNames()"><span>Zuordnen</span></button>
    </div>` : ''}
    ${cupGameLogHtml(s)}
    <p class="sc-hint" style="margin: 0;">Spielt ihr zusammen und zählen mehrere mit, wird die Runde nur einmal gewertet.${synced ? ` Stand: ${synced}.` : ''}</p>
    ${err}
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupSync()"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">sync</span><span>${cupUi.busy ? 'Gleicht ab …' : 'Aktualisieren'}</span></button>
      <button type="button" class="md-tonal-btn cup-wa-btn" style="flex: 1 1 100%;" onclick="cupShareWhatsApp()"><span class="material-symbols-rounded" style="font-size: 18px;">chat</span><span>Stand per WhatsApp</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupShareCode()"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Freunde einladen</span></button>
      ${others ? `<button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupOpenNames()"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">link</span><span>Namen</span></button>` : ''}
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupLeave()"${busy}><span>Verlassen</span></button>
    </div>
  </article>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { cupNameKey, cupCleanCode, cupNamesFromEntries, cupGuessName, cupNameMatches, cupGameLog, cupStandingsText, cupEntriesFromRounds, cupStandings, cupSyncPlan };
}
