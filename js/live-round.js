/* Live-Scoring (v4.240.0) – baut auf dem Konto, js/friends-online.js und js/round-share.js auf; Datenbank in supabase/live.sql.

   Einer zählt den ganzen Flight („Zähler“). Spielen verbundene Golffreunde mit, sehen sie seine Scorekarte live:
   Schläge je Loch, Wertung und den Zwischenstand der Spielform. Hochgeladen wird nur, was eine gemeinsame Runde auch
   enthält (Platz, Pars, Vorgaben, Schläge aller Spieler, Spielformen) – keine Putts, kein GPS.
   Ohne Netz merkt sich die App den Stand und schickt ihn, sobald wieder Netz da ist.

   Die Mitspieler können nebenbei ihre eigene Runde tracken (auch offline, mit Putts, Fairways, GPS). Am Schluss kommt
   die Runde des Zählers wie bisher als „gemeinsame Runde“ (js/round-share.js) und wird mit der eigenen zusammengeführt:
   Details bleiben, Schläge, Mitspieler und Spielformen kommen vom Zähler (lvMergeRounds).

   v4.243.0: „Alle Golffreunde dürfen zuschauen“ – dann sehen auch Freunde, die nicht mitspielen, die Runde live
   (als Zuschauer, mit dem Namen des Zählers statt „Ich“). Birdies (oder besser) des Zählers melden sich bei den
   Zuschauern; mit 👏 feiern sie das Loch, der Zähler bekommt einen Hinweis. */

const LV_TICK_MS = 5 * 1000;
const LV_RETRY_MS = 20 * 1000;
const LV_VIEW_POLL_MS = 15 * 1000;
const LV_LIST_POLL_MS = 45 * 1000;
const LV_SEEN_KEY = 'gpg_live_seen';
const LV_DEVICE_KEY = 'gpg_live_dev';
const LV_BIRDIE_KEY = 'gpg_live_birdies';
const LV_CHEER_KEY = 'gpg_live_cheers_seen';
const LV_CHEER_POLL_MS = 20 * 1000;
const LV_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const lvLib = (typeof module !== 'undefined' && module.exports)
  ? { rsCompactRound: require('./round-share.js').rsCompactRound, rsFlipRound: require('./round-share.js').rsFlipRound }
  : { rsCompactRound: (...a) => rsCompactRound(...a), rsFlipRound: (...a) => rsFlipRound(...a) };

/* ---------- Reine Funktionen (getestet) ---------- */

/* Was an der Runde gespeichert wird: { id: '' (noch nicht gestartet) oder UUID, h: true (ich zähle),
   dev: Gerät, das hochlädt (v4.241.0) – andere eigene Geräte bekommen die Runde per Konto-Abgleich verspätet
   und dürften den Live-Stand nicht mit einem älteren überschreiben } */
function sanitizeLiveInfo(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x) || x.h !== true) return null;
  const id = typeof x.id === 'string' && LV_UUID.test(x.id) ? x.id.toLowerCase() : '';
  const dev = typeof x.dev === 'string' && /^[a-z0-9]{6,24}$/.test(x.dev) ? x.dev : '';
  // v4.243.0: open = alle Golffreunde dürfen zuschauen, nf = Mitspieler im Flight nicht als Mitglieder (nur offen)
  return { id, h: true, ...(dev ? { dev } : {}), ...(x.open === true ? { open: true } : {}), ...(x.nf === true && x.open === true ? { nf: true } : {}) };
}

// Lädt dieses Gerät hoch? Ohne Gerätekennung (Runden aus v4.240.0): ja
function lvIsUploader(live, dev) {
  return !!live && (!live.dev || live.dev === dev);
}

// Gibt es eine Runde, mit der zusammengeführt werden kann? Gleicher Tag und Platz und gleiche Lochzahl.
function lvMergeTarget(rounds, flipped, findDuplicate) {
  const dup = findDuplicate(rounds, flipped);
  return dup && dup.holes === flipped.holes ? dup : null;
}

// Konto-ID je Mitspieler (null ohne verbundenen Golffreund) – zugeordnet über den Namen wie bei gemeinsamen Runden
function lvPartnerUids(r, friends) {
  const linked = (friends || []).filter(f => f && f.uid);
  return (r.pl || []).map(p => {
    const f = linked.find(g => g.n.toLowerCase() === String(p.n || '').toLowerCase());
    return f ? f.uid : null;
  });
}

// Stand für den Server: wie eine gemeinsame Runde, dazu das aktuelle Loch
function lvPayload(r, partnerUids) {
  return {
    v: 1,
    uids: [null, ...(partnerUids || []).map(u => u || null)],
    cur: Number.isInteger(r.cur) ? r.cur : 0,
    round: lvLib.rsCompactRound(r)
  };
}

// Wie viele Löcher hat der Zähler schon (für irgendwen) eingetragen?
function lvPlayedHoles(round) {
  let n = 0;
  (round.h || []).forEach((x, i) => {
    const any = Number.isInteger(x.s) || (round.pl || []).some(p => Number.isInteger((p.s || [])[i]))
      || (round.games || []).some(g => Array.isArray(g.ts) && g.ts.some(t => Array.isArray(t) && Number.isInteger(t[i])));
    if (any) n = i + 1;
  });
  return n;
}

/* Live-Runde aus meiner Sicht (ich = „Ich“, der Zähler wird Mitspieler).
   item: Eintrag aus live_mine { host, round: payload, from, username }; opts: { uid, senderName, nameOf(uid) } */
function lvViewRound(item, opts) {
  const o = opts || {};
  const p = item && item.round;
  if (!p || !p.round || !Array.isArray(p.round.h) || !Array.isArray(p.round.pl)) return null;
  const uids = Array.isArray(p.uids) ? p.uids : [];
  const idx = o.uid ? uids.indexOf(o.uid) : -1;
  if (idx < 1 || idx > p.round.pl.length) return null;
  const fr = lvLib.rsFlipRound({ idx, uids: [item.host || null, ...uids.slice(1)], round: p.round }, {
    senderName: o.senderName, nameOf: o.nameOf, newId: 'rlive'
  });
  fr.status = 'active';
  fr.cur = Math.max(0, Math.min(fr.holes - 1, Number.isInteger(p.cur) ? p.cur : 0));
  return fr;
}

/* Zuschauer, der nicht mitspielt (v4.243.0): die Runde aus Sicht des Zählers. spec = sein Name – die Anzeigen
   (Scorekarte, Wertung, Spielformen) zeigen ihn statt „Ich“. opts: { hostName, nameOf(uid) } */
function lvSpectatorRound(item, opts) {
  const o = opts || {};
  const p = item && item.round;
  if (!p || !p.round || !Array.isArray(p.round.h) || !Array.isArray(p.round.pl)) return null;
  const r = p.round;
  const uids = Array.isArray(p.uids) ? p.uids : [];
  const holes = r.holes === 9 ? 9 : 18;
  return {
    id: 'rlive', date: r.date, course: r.course, holes, status: 'active',
    cur: Math.max(0, Math.min(holes - 1, Number.isInteger(p.cur) ? p.cur : 0)),
    tee: r.tee || null, si: r.si || null, len: r.len || null, hi: typeof r.hi === 'number' ? r.hi : null,
    h: r.h.map(x => ({ par: x.par, s: Number.isInteger(x.s) ? x.s : null, p: null, fw: null, pen: 0, sand: null, ap: null, d1: null, cl: null })),
    pl: r.pl.map((q, i) => {
      const own = uids[i + 1] && typeof o.nameOf === 'function' ? o.nameOf(uids[i + 1]) : '';
      return { n: own || q.n, hi: typeof q.hi === 'number' ? q.hi : null, s: Array.isArray(q.s) ? q.s.slice() : [], ...(q.tee ? { tee: q.tee } : {}) };
    }),
    ...(Array.isArray(r.games) && r.games.length ? { games: JSON.parse(JSON.stringify(r.games)) } : {}),
    spec: o.hostName || 'Spieler'
  };
}

// Birdies (oder besser) des Zählers selbst (Spieler 0 seiner Runde): [{ hole (ab 0), label }]
function lvBirdies(round) {
  const names = { '-1': 'Birdie', '-2': 'Eagle', '-3': 'Albatros' };
  return (round && Array.isArray(round.h) ? round.h : []).map((x, i) => {
    if (!x || !Number.isInteger(x.s) || !Number.isInteger(x.par) || x.s - x.par > -1) return null;
    return { hole: i, label: x.s === 1 ? 'Hole-in-One' : names[String(Math.max(-3, x.s - x.par))] };
  }).filter(Boolean);
}

/* Neue Birdies für die Zuschauer. items: Live-Runden, seen: schon gemeldete Schlüssel `id:loch`,
   known: Runden-IDs, die schon einmal geladen waren (beim ersten Laden nichts melden) → [{ id, hole, label, item }] */
function lvNewBirdies(items, seen, known) {
  const s = new Set(seen || []);
  const k = new Set(known || []);
  const out = [];
  (items || []).forEach(it => {
    if (!it || it.status !== 'live' || !k.has(it.id) || !it.round) return;
    lvBirdies(it.round.round).forEach(b => { if (!s.has(`${it.id}:${b.hole}`)) out.push({ ...b, id: it.id, item: it }); });
  });
  return out;
}

/* Eigene, selbst getrackte Runde mit der Runde des Zählers (aus meiner Sicht) zusammenführen.
   Bleibt: alles, was nur ich erfasst habe (Putts, Fairways, Schläge ins Grün, GPS …), Abschlag und Handicap.
   Vom Zähler: meine Schläge je Loch (wo er etwas eingetragen hat), Mitspieler und Spielformen.
   → { round, diffs: [{ hole (ab 1), own, scorer }] } */
function lvMergeRounds(own, scorer) {
  const out = JSON.parse(JSON.stringify(own));
  const diffs = [];
  out.h.forEach((x, i) => {
    const sc = scorer.h[i] ? scorer.h[i].s : null;
    if (!Number.isInteger(sc)) return;
    if (Number.isInteger(x.s) && x.s !== sc) diffs.push({ hole: i + 1, own: x.s, scorer: sc });
    x.s = sc;
    if (Number.isInteger(x.p) && x.p > sc) x.p = sc;
  });
  out.pl = JSON.parse(JSON.stringify(scorer.pl || []));
  if (Array.isArray(scorer.games) && scorer.games.length) out.games = JSON.parse(JSON.stringify(scorer.games));
  else delete out.games;
  if (!out.si && scorer.si) out.si = scorer.si.slice();
  if (!out.tee && scorer.tee) out.tee = { ...scorer.tee };
  if (typeof out.hi !== 'number' && typeof scorer.hi === 'number') out.hi = scorer.hi;
  return { round: out, diffs };
}

function lvDiffText(diffs) {
  if (!diffs.length) return '';
  const list = diffs.slice(0, 4).map(d => `Loch ${d.hole}: ${d.own} → ${d.scorer}`).join(', ');
  return `${diffs.length === 1 ? 'Ein Loch weicht' : `${diffs.length} Löcher weichen`} vom Zähler ab (${list}${diffs.length > 4 ? ' …' : ''}) – es gilt der Zähler.`;
}

/* ---------- App-Teil (Browser) ---------- */

const lv = {
  list: [], loadedAt: 0, loading: null, missing: false,
  pushing: false, lastTry: 0, sentHash: {}, err: '', at: 0, timer: null, cheers: [], cheersAt: 0
};

function lvAvailable() {
  return typeof foReady === 'function' && foReady() && typeof fo !== 'undefined' && !!fo.profile;
}

function lvMyUid() {
  try { return loadAccountMeta().uid || null; } catch (e) { return null; }
}

function lvIsMissing(e) {
  const msg = String((e && e.message) || '').toLowerCase();
  return msg.includes('could not find the function') || (e && e.code === 'PGRST202');
}

function lvHash(x) {
  return typeof accountHash === 'function' ? accountHash(JSON.stringify(x)) : JSON.stringify(x);
}

/* --- Zähler --- */

function lvDeviceId() {
  try {
    let id = localStorage.getItem(LV_DEVICE_KEY);
    if (!id || !/^[a-z0-9]{6,24}$/.test(id)) {
      id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(LV_DEVICE_KEY, id);
    }
    return id;
  } catch (e) { return ''; }
}

// Laufende Runde, die ich live zähle und die dieses Gerät hochlädt
function lvHostRound() {
  const r = typeof activeScoredRound === 'function' ? activeScoredRound() : null;
  return r && r.live && r.live.h && !r.edit && lvIsUploader(r.live, lvDeviceId()) ? r : null;
}

/* Beim Start der Runde (aus startScoredRound): Live, wenn verbundene Golffreunde mitspielen (und „Live-Scoring“ an ist)
   oder wenn „Alle Golffreunde dürfen zuschauen“ gewählt ist */
function lvLiveForStart(f, r) {
  if (!f || !lvAvailable()) return null;
  const flight = f.live !== false && lvPartnerUids(r, golfFriends).some(Boolean);
  const open = f.liveOpen === true && golfFriends.some(g => g.uid);
  if (!flight && !open) return null;
  const dev = lvDeviceId();
  return { id: '', h: true, ...(dev ? { dev } : {}), ...(open ? { open: true } : {}), ...(open && !flight ? { nf: true } : {}) };
}

function lvFormLiveNames(f) {
  if (!lvAvailable() || !f) return [];
  return (f.pl || []).map(p => p.n.trim()).filter(n => n && golfFriends.some(g => g.uid && g.n.toLowerCase() === n.toLowerCase()));
}

function lvSetFormLive(on) {
  if (roundsUi.form) roundsUi.form.live = !!on;
}

function lvSetFormOpen(on) {
  if (roundsUi.form) roundsUi.form.liveOpen = !!on;
}

// Schalter im Startformular unter den Mitspielern
function lvFormHtml(f) {
  if (!lvAvailable() || !f) return '';
  const names = lvFormLiveNames(f);
  const anyFriend = golfFriends.some(g => g.uid);
  if (!names.length && !anyFriend) return '';
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
  const flight = names.length ? `<label class="cal-prep-pause coach-auto">
      <input type="checkbox" ${f.live === false ? '' : 'checked'} onchange="lvSetFormLive(this.checked)" />
      <span><strong>Live-Scoring</strong><small>${escRound(who)} ${names.length === 1 ? 'sieht' : 'sehen'} deine Scorekarte und den Zwischenstand live mit. Du zählst für alle.</small></span>
    </label>` : '';
  const open = anyFriend ? `<label class="cal-prep-pause coach-auto">
      <input type="checkbox" ${f.liveOpen === true ? 'checked' : ''} onchange="lvSetFormOpen(this.checked)" />
      <span><strong>Alle Golffreunde dürfen zuschauen</strong><small>Auch Freunde, die nicht mitspielen, sehen deine Runde live – und können deine Birdies mit 👏 feiern.</small></span>
    </label>` : '';
  return flight + open;
}

// Stand hochladen. finish: Runde beenden (mit letztem Stand)
async function lvPushRound(r, finish) {
  if (!r || !r.live || !r.live.h || !lvAvailable() || !lvIsUploader(r.live, lvDeviceId())) return false;
  if (lv.pushing) return false;
  const rid = r.id;
  const payload = lvPayload(r, lvPartnerUids(r, golfFriends));
  const hash = lvHash(payload);
  lv.pushing = true;
  lv.lastTry = Date.now();
  try {
    if (!r.live.id) {
      if (finish) return false;   // nie live gegangen (die ganze Runde ohne Netz) – nichts zu beenden
      const members = r.live.nf ? [] : payload.uids.filter(Boolean);
      if (!members.length && !r.live.open) return false;
      const id = await accountRpc('live_start', { p_round: payload, p_members: members, ...(r.live.open ? { p_open: true } : {}) });
      const cur = scoredRounds.find(x => x.id === rid);
      if (cur && cur.live) { cur.live.id = String(id).toLowerCase(); savePersistedState(); }
      lv.sentHash[String(id).toLowerCase()] = hash;
    } else if (finish) {
      await accountRpc('live_finish', { p_id: r.live.id, p_round: payload });
    } else {
      await accountRpc('live_update', { p_id: r.live.id, p_round: payload });
      lv.sentHash[r.live.id] = hash;
    }
    lv.err = '';
    lv.at = Date.now();
    return true;
  } catch (e) {
    if (lvIsMissing(e)) lv.missing = true;
    lv.err = e.offline ? 'offline' : lvIsMissing(e) ? 'missing' : 'error';
    return false;
  } finally {
    lv.pushing = false;
    lvRerender('host');
  }
}

// Runde beendet (aus finishScoredRound): letzten Stand schicken, Live-Runde schließen
function lvAfterFinish(r) {
  if (r && r.live && r.live.h) lvPushRound(r, true);
}

// Runde verworfen: Live-Runde schließen
function lvAfterDiscard(r) {
  if (!r || !r.live || !r.live.id || !lvAvailable() || !lvIsUploader(r.live, lvDeviceId())) return;
  accountRpc('live_finish', { p_id: r.live.id, p_round: null }).catch(() => {});
}

function lvHostNoteHtml(r) {
  if (!r || !r.live || !r.live.h || r.edit) return '';
  const names = r.live.nf ? [] : (r.pl || []).filter((p, i) => lvPartnerUids(r, golfFriends)[i]).map(p => p.n);
  const who = r.live.open ? (names.length ? `${names.join(', ')} und alle Golffreunde` : 'Alle Golffreunde') : names.join(', ') || 'Deine Golffreunde';
  const plural = r.live.open || names.length !== 1;
  let state;
  if (!lvIsUploader(r.live, lvDeviceId())) state = 'Die Runde wurde auf einem anderen Gerät gestartet – nur von dort geht sie live. Zähl am besten dort weiter.';
  else if (!lvAvailable()) state = 'Melde dich an, damit deine Golffreunde mitschauen können.';
  else if (lv.missing) state = 'Live-Scoring ist im Supabase-Projekt noch nicht eingerichtet (supabase/live.sql ausführen).';
  else if (!r.live.id) state = lv.err === 'offline' ? 'Kein Netz – Live startet, sobald wieder Netz da ist.' : 'Live startet …';
  else if (lv.err === 'offline') state = 'Kein Netz – der Stand wird nachgeschickt.';
  else if (lv.err) state = 'Hochladen hat nicht geklappt – neuer Versuch gleich.';
  else state = lv.at ? `Aktuell (${new Date(lv.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })})` : 'Wird abgeglichen …';
  const cheers = lv.cheers.filter(c => c.rid === r.live.id);
  const cheerTxt = cheers.length ? ` · 👏 ${cheers.length} von ${[...new Set(cheers.map(lvCheerName))].join(', ')}` : '';
  return `<div class="sc-edit-note lv-note"><span class="material-symbols-rounded" aria-hidden="true">sensors</span><span><b>Live · ${escRound(who)} ${plural ? 'schauen' : 'schaut'} mit</b>${escRound(state + cheerTxt)}</span></div>`;
}

/* --- 👏 für Birdies: Zähler liest, wer gefeiert hat --- */

function lvCheerName(c) {
  const f = golfFriends.find(g => g.uid === c.from_uid);
  return f ? f.n : (c.from || c.username || 'Ein Golffreund');
}

async function lvLoadCheers(r) {
  if (!r || !r.live || !r.live.id || !lvAvailable()) return;
  lv.cheersAt = Date.now();
  try {
    const list = await accountRpc('live_cheers', { p_id: r.live.id });
    const rid = r.live.id;
    const cur = (Array.isArray(list) ? list : []).map(c => ({ ...c, rid }));
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(LV_CHEER_KEY) || '[]'); } catch (e) { seen = []; }
    if (!Array.isArray(seen)) seen = [];
    const key = c => `${rid}:${c.from_uid}:${c.hole}`;
    const fresh = cur.filter(c => !seen.includes(key(c)));
    if (fresh.length) {
      const c = fresh[fresh.length - 1];
      const x = r.h[c.hole];
      const b = x ? lvBirdies({ h: [x] })[0] : null;
      const who = [...new Set(fresh.map(lvCheerName))];
      showToast(fresh.length === 1 || who.length === 1
        ? `👏 ${who.join(', ')} ${who.length === 1 ? 'feiert' : 'feiern'} dein${b ? (b.label === 'Eagle' || b.label === 'Albatros' ? `en ${b.label}` : ` ${b.label}`) : ' Loch'} auf Loch ${c.hole + 1}!`
        : `👏 ${fresh.length}× gefeiert von ${who.join(', ')}!`, 5000);
      try { localStorage.setItem(LV_CHEER_KEY, JSON.stringify([...cur.map(key), ...seen].slice(0, 300))); } catch (e) { /* egal */ }
    }
    const changed = cur.length !== lv.cheers.filter(c => c.rid === rid).length;
    lv.cheers = cur;
    if (changed) lvRerender('host');
  } catch (e) { /* live.sql noch ohne 👏 oder kein Netz: beim nächsten Mal */ }
}

/* --- Mitspieler: Live-Runden ansehen --- */

function lvViewOf(item) {
  const senderName = (() => {
    const f = golfFriends.find(g => g.uid === item.host);
    return f ? f.n : (item.from || item.username || 'Zähler');
  })();
  const nameOf = uid => { const f = golfFriends.find(g => g.uid === uid); return f ? f.n : ''; };
  const fr = lvViewRound(item, { uid: lvMyUid(), senderName, nameOf });
  if (fr) return { fr, senderName, member: true };
  // v4.243.0: offene Runde eines Golffreundes – ich schaue nur zu
  const sp = item.open ? lvSpectatorRound(item, { hostName: senderName, nameOf }) : null;
  return sp ? { fr: sp, senderName, member: false } : null;
}

function lvReadList(key) {
  try { const s = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(s) ? s : []; } catch (e) { return []; }
}

function lvSeen() {
  try { const s = JSON.parse(localStorage.getItem(LV_SEEN_KEY) || '[]'); return Array.isArray(s) ? s : []; } catch (e) { return []; }
}

async function lvLoad() {
  if (!lvAvailable() || lv.loading) return lv.loading;
  lv.loadedAt = Date.now();
  lv.loading = (async () => {
    try {
      const list = await accountRpc('live_mine', {});
      const before = JSON.stringify(lv.list.map(x => [x.id, x.at, x.status]));
      lv.list = (Array.isArray(list) ? list : []).filter(it => it && it.id && lvViewOf(it));
      lv.missing = false;
      // Neue Live-Runden einmal melden
      const seen = lvSeen();
      const fresh = lv.list.filter(it => it.status === 'live' && !seen.includes(it.id));
      if (fresh.length) {
        const v = lvViewOf(fresh[0]);
        const course = fresh[0].round.round.course || 'dem Platz';
        showToast(v.member ? `${v.senderName} zählt live auf ${course} – mitschauen unter Spielen → Runde.` : `${v.senderName} spielt gerade live auf ${course} – zuschauen unter Spielen → Runde.`, 5000);
        try { localStorage.setItem(LV_SEEN_KEY, JSON.stringify([...fresh.map(it => it.id), ...seen].slice(0, 30))); } catch (e) { /* egal */ }
      }
      // v4.243.0: neue Birdies (oder besser) des Zählers melden – beim ersten Laden einer Runde still merken
      const bSeen = lvReadList(LV_BIRDIE_KEY);
      const birdies = lvNewBirdies(lv.list, bSeen, seen);
      const allKeys = lv.list.flatMap(it => lvBirdies(it.round.round).map(b => `${it.id}:${b.hole}`));
      try { localStorage.setItem(LV_BIRDIE_KEY, JSON.stringify([...new Set([...allKeys, ...bSeen])].slice(0, 300))); } catch (e) { /* egal */ }
      if (birdies.length) {
        const b = birdies[birdies.length - 1];
        const v = lvViewOf(b.item);
        setTimeout(() => showToast(`🐦 ${v.senderName}: ${b.label} auf Loch ${b.hole + 1}! Feiern mit 👏 unter Spielen → Runde.`, 6000), fresh.length ? 5500 : 0);
      }
      if (JSON.stringify(lv.list.map(x => [x.id, x.at, x.status])) !== before) lvRerender('view');
    } catch (e) {
      if (lvIsMissing(e)) lv.missing = true;
    } finally {
      lv.loading = null;
    }
  })();
  return lv.loading;
}

function lvItem(id) {
  return lv.list.find(x => x.id === id) || null;
}

function lvViewingLive() {
  if (typeof currentMainTab === 'undefined' || currentMainTab !== 'rounds' || typeof roundsUi === 'undefined') return false;
  return roundsUi.mode === 'live' || (roundsUi.mode === 'play' && lv.list.some(x => x.status === 'live'));
}

function lvRerender(kind) {
  if (typeof currentMainTab === 'undefined' || typeof roundsUi === 'undefined') return;
  if (currentMainTab !== 'rounds') return;
  // In der Loch-Eingabe nicht mitten im Tippen neu zeichnen, wenn sich nur die Statuszeile ändert
  const el = document.activeElement;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return;
  if (roundsUi.mode === 'live' || roundsUi.mode === 'list' || roundsUi.mode === 'auto' || (roundsUi.mode === 'play' && (kind === 'host' || kind === 'view'))) {
    const y = window.scrollY;
    renderRoundsView();
    window.scrollTo(0, y);
  }
}

function lvAgo(at) {
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return '';
  const min = Math.round((Date.now() - t) / 60000);
  return min < 1 ? 'gerade eben' : min < 60 ? `vor ${min} Min.` : `vor ${Math.round(min / 60)} Std.`;
}

function lvLeadText(fr) {
  const res = typeof roundGameResults === 'function' ? roundGameResults(fr) : [];
  const g = res.find(x => !x.issue && isGameRunning(x)) || res[res.length - 1];
  return g && !g.issue ? g.headline : '';
}

// 👏 für ein Loch geben oder zurücknehmen
async function lvCheer(id, hole) {
  const it = lvItem(id);
  if (!it || !lvAvailable()) return;
  const cur = new Set(Array.isArray(it.cheered) ? it.cheered : []);
  const on = !cur.has(hole);
  if (on) cur.add(hole); else cur.delete(hole);
  it.cheered = [...cur];
  lvRerender('view');
  try {
    await accountRpc('live_cheer', { p_id: id, p_hole: hole, p_on: on });
  } catch (e) {
    if (on) cur.delete(hole); else cur.add(hole);
    it.cheered = [...cur];
    showToast(lvIsMissing(e) ? '👏 ist im Supabase-Projekt noch nicht eingerichtet (supabase/live.sql noch einmal ausführen).' : (typeof foErrorText === 'function' ? foErrorText(e) : 'Das hat nicht geklappt.'), 4500);
    lvRerender('view');
  }
}

// Birdies des Zählers mit 👏-Knopf
function lvCheersHtml(it, v) {
  const list = lvBirdies(it.round.round);
  if (!list.length) return '';
  const done = new Set(Array.isArray(it.cheered) ? it.cheered : []);
  return `<div class="lv-cheers" role="group" aria-label="Highlights von ${escRound(v.senderName)}">${list.map(b => {
    const on = done.has(b.hole);
    return `<button type="button" class="${on ? 'md-tonal-btn' : 'md-outlined-btn'} kd-btn" aria-pressed="${on}" onclick="event.stopPropagation(); lvCheer('${it.id}', ${b.hole})"><span aria-hidden="true">🐦</span><span>Loch ${b.hole + 1} · ${escRound(b.label)}</span><span aria-hidden="true">${on ? '👏 Gefeiert' : '👏'}</span></button>`;
  }).join('')}</div>`;
}

/* Nach dem Ende (v4.241.0): Die Runde des Zählers kommt als gemeinsame Runde (js/round-share.js).
   → { inbox: Eintrag im Postfach oder null, taken: schon übernommen oder abgelehnt, target: eigene Runde zum
   Zusammenführen, busy: die eigene Runde läuft noch } */
function lvHandoff(it) {
  const key = `${it.host}:${it.round.round.id}`;
  const inbox = typeof rs !== 'undefined' ? rs.inbox.find(x => x.from_uid === it.host && x.key === it.round.round.id) || null : null;
  const st = typeof rsStore === 'function' ? rsStore() : { got: {} };
  const taken = !inbox && !!st.got[key];
  let target = null;
  if (inbox && typeof rsFlipItem === 'function') target = lvMergeTarget(scoredRounds, rsFlipItem(inbox, 'rpreview'), rsFindDuplicate);
  return { inbox, taken, target, busy: !!(target && target.status === 'active') };
}

async function lvAccept(inboxId) {
  if (typeof rsAccept !== 'function') return;
  await rsAccept(inboxId);
  renderRoundsView();
}

// Beendete Live-Runde: Postfach einmal frisch laden, falls die gemeinsame Runde noch nicht da ist
function lvAskInbox(it) {
  if (lv.asked === it.id || typeof rsLoadInbox !== 'function' || !lvAvailable()) return;
  lv.asked = it.id;
  rsLoadInbox().then(() => lvRerender('view')).catch(() => {});
}

// Karten auf der Runden-Startseite
function lvCardsHtml() {
  if (!lv.list.length) return '';
  return lv.list.map(it => {
    const v = lvViewOf(it);
    if (!v) return '';
    const played = lvPlayedHoles(it.round.round);
    const live = it.status === 'live';
    const lead = lvLeadText(v.fr);
    if (!live) {
      // Beendet: nur zeigen, bis die Runde übernommen (bzw. zusammengeführt) oder abgelehnt ist
      const h = v.member ? lvHandoff(it) : { inbox: null, taken: false };
      if (h.taken) return '';
      const title = h.inbox ? (h.target ? (h.busy ? 'Beende deine Runde, dann zusammenführen' : 'Mit deiner Runde zusammenführen') : 'Runde übernehmen') : `Endstand${lead ? ` · ${lead}` : ''}`;
      return `<article class="md-home-card md-chal-promo lv-card" role="button" tabindex="0" onclick="setRoundsMode('live', '${it.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setRoundsMode('live', '${it.id}');}">
        <div class="md-home-row">
          <span class="md-today-icon"><span class="material-symbols-rounded filled">flag</span></span>
          <span class="md-today-text">
            <span class="md-today-label">Beendet · Runde von ${escRound(v.senderName)} · ${escRound(v.fr.course)}</span>
            <span class="md-today-title">${escRound(title)}</span>
          </span>
          <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
        </div>
      </article>`;
    }
    return `<article class="md-home-card md-chal-promo lv-card" role="button" tabindex="0" onclick="setRoundsMode('live', '${it.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setRoundsMode('live', '${it.id}');}">
        <div class="md-home-row">
          <span class="md-today-icon"><span class="material-symbols-rounded filled">${live ? 'sensors' : 'flag'}</span></span>
          <span class="md-today-text">
            <span class="md-today-label">Live · ${escRound(v.senderName)} ${v.member ? 'zählt' : 'spielt'} · ${escRound(v.fr.course)}</span>
            <span class="md-today-title">${played ? `Nach Loch ${played} von ${v.fr.holes}` : 'Noch kein Loch eingetragen'}${lead ? ` · ${escRound(lead)}` : ''}${(() => { const b = lvBirdies(it.round.round).filter(x => !(it.cheered || []).includes(x.hole)).pop(); return b ? ` · 🐦 ${escRound(b.label)} auf Loch ${b.hole + 1}` : ''; })()}</span>
          </span>
          <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
        </div>
      </article>`;
  }).join('');
}

// Eigene Runde mittracken: Startformular mit Platz und Lochzahl der Live-Runde
function lvTrackOwn(id) {
  const it = lvItem(id);
  if (!it) return;
  if (activeScoredRound()) { setRoundsMode('play'); return; }
  openNewRoundForm();
  if (roundsUi.form) {
    roundsUi.form.course = it.round.round.course || roundsUi.form.course;
    roundsUi.form.holes = it.round.round.holes === 9 ? 9 : 18;
    renderRoundsView();
  }
}

function lvViewHtml(id) {
  const it = lvItem(id);
  const v = it ? lvViewOf(it) : null;
  const back = `<button type="button" class="md-text-btn" style="align-self: flex-start;" onclick="setRoundsMode('auto')"><span class="material-symbols-rounded" style="font-size: 18px;">arrow_back</span><span>Zurück</span></button>`;
  if (!v) return `${back}<article class="md-home-card"><p class="sc-hint" style="margin: 0;">Diese Live-Runde ist nicht mehr da.</p></article>`;
  const fr = v.fr;
  const live = it.status === 'live';
  const played = lvPlayedHoles(it.round.round);
  const st = computeRoundStats(fr);
  const res = roundGameResults(fr);
  const active = activeScoredRound();
  return `${back}
  <article class="md-home-card">
    <div class="sc-board">
      <div class="sc-board-label">${escRound(fr.course)} · ${formatRoundDate(fr.date)}</div>
      <div class="sc-board-head">
        <div class="sc-hole-num">${played ? `Loch ${played}` : 'Start'}<span class="sc-board-of"> / ${fr.holes}</span></div>
        <span class="sc-board-par"><span class="material-symbols-rounded" style="font-size: 16px; vertical-align: -3px;">${live ? 'sensors' : 'flag'}</span> ${live ? 'Live' : 'Beendet'}</span>
      </div>
      <div class="sc-board-label">${live ? `${escRound(v.senderName)} ${v.member ? 'zählt' : 'spielt'} · aktualisiert ${lvAgo(it.at)}` : `${v.member ? 'Gezählt von' : 'Gespielt von'} ${escRound(v.senderName)} · beendet ${lvAgo(it.at)}`}</div>
      ${st.played ? `<div class="sc-board-stats"><div><b>${st.strokes}</b><span>${v.member ? 'Deine Schläge' : `Schläge ${escRound(v.senderName)}`}</span></div><div><b>${formatToPar(st.toPar)}</b><span>zu Par</span></div><div><b>${st.played}</b><span>Löcher</span></div></div>` : ''}
    </div>
  </article>
  ${lvBirdies(it.round.round).length ? `<div class="md-home-section">Highlights von ${escRound(v.senderName)}</div>${lvCheersHtml(it, v)}` : ''}
  ${res.length ? `<div class="md-home-section">${res.length > 1 ? `Spiele (${res.length})` : 'Spielform'}</div>${res.map(g => gameCardHtml(fr, g, true)).join('')}` : ''}
  ${fr.pl.length ? `<div class="md-home-section">Wertung</div><article class="md-home-card">${leaderboardHtml(fr, false)}</article>` : ''}
  <div class="md-home-section">Scorekarte</div>
  <article class="md-home-card">${scorecardTableHtml(fr, live ? Math.max(0, played - 1) : -1)}</article>
  ${!v.member ? `<p class="sc-hint">${live ? 'Aktualisiert sich alle 15 Sekunden. ' : ''}${escRound(v.senderName)} lässt alle Golffreunde zuschauen.${lvBirdies(it.round.round).length ? '' : ' Birdies kannst du hier mit 👏 feiern.'}</p>`
    : live ? `${!active ? `<div class="md-home-btns"><button type="button" class="md-outlined-btn" onclick="lvTrackOwn('${it.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">sports_golf</span><span>Eigene Runde mittracken</span></button></div>` : ''}
  <p class="sc-hint">Aktualisiert sich alle 15 Sekunden. Trackst du deine eigene Runde mit (mit Putts, Fairways, GPS), führst du sie am Schluss hier mit der Runde von ${escRound(v.senderName)} zusammen.</p>` : lvDoneActionsHtml(it, v)}`;
}

// Beendete Live-Runde: übernehmen oder mit der eigenen zusammenführen
function lvDoneActionsHtml(it, v) {
  const h = lvHandoff(it);
  const who = escRound(v.senderName);
  if (h.taken) return '<p class="sc-hint">Diese Runde hast du schon übernommen.</p>';
  if (!h.inbox) {
    lvAskInbox(it);
    return `<p class="sc-hint">Die Runde von ${who} kommt in Kürze – dann kannst du sie hier übernehmen oder mit deiner eigenen zusammenführen.</p>`;
  }
  if (h.busy) {
    return `<div class="md-home-btns"><button type="button" class="md-outlined-btn" onclick="setRoundsMode('play')"><span class="material-symbols-rounded" style="font-size: 18px;">sports_golf</span><span>Zu deiner Runde</span></button></div>
  <p class="sc-hint">Beende zuerst deine eigene Runde – dann führst du sie hier mit der Runde von ${who} zusammen.</p>`;
  }
  const btn = (label, icon, fn, cls) => `<button type="button" class="${cls}" onclick="${fn}"><span class="material-symbols-rounded" style="font-size: 18px;">${icon}</span><span>${label}</span></button>`;
  const id = escRound(h.inbox.id);
  return `<div class="md-home-btns" style="flex-wrap: wrap;">
    ${h.target ? btn('Mit deiner Runde zusammenführen', 'merge', `lvAccept('${id}')`, 'md-filled-btn') : btn('Runde übernehmen', 'download', `lvAccept('${id}')`, 'md-filled-btn')}
    ${btn('Nein danke', 'close', `rsDecline('${id}'); renderRoundsView()`, 'md-text-btn')}
  </div>
  <p class="sc-hint">${h.target ? `Deine Putts, Fairways und GPS-Daten bleiben. Schläge, Mitspieler und Spielformen kommen von ${who}.` : `Die Runde kommt aus deiner Sicht in deine Liste – deine Schläge, ${who} und die anderen als Mitspieler.`}</p>`;
}

// In der eigenen Loch-Eingabe: Live-Stand des Zählers aufklappbar
function lvPlayFoldHtml(r) {
  const it = lv.list.find(x => x.status === 'live' && x.round.round.date === r.date);
  const v = it ? lvViewOf(it) : null;
  if (!v || typeof playFoldHtml !== 'function') return '';
  const res = roundGameResults(v.fr);
  const played = lvPlayedHoles(it.round.round);
  const lead = lvLeadText(v.fr);
  const body = `<div class="sc-fold-stack">
      ${lvCheersHtml(it, v)}
      ${res.map(g => gameCardHtml(v.fr, g, true)).join('')}
      ${v.fr.pl.length ? leaderboardHtml(v.fr, false) : ''}
      <button type="button" class="md-text-btn" style="align-self: flex-start;" onclick="setRoundsMode('live', '${it.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">table</span><span>Ganze Scorekarte</span></button>
    </div>`;
  let firstTime = false;
  try { firstTime = localStorage.getItem(PLAY_FOLD_KEYS.live) === null; } catch (e) { /* egal */ }
  const fresh = lvBirdies(it.round.round).filter(x => !(it.cheered || []).includes(x.hole)).pop();
  if (fresh) firstTime = true;
  return playFoldHtml('live', `Live · ${escRound(v.senderName)}`, `${played ? `Loch ${played}` : 'Start'}${lead ? ` · ${escRound(lead)}` : ''}`, body, firstTime);
}

/* --- Takt: hochladen (Zähler) und Live-Runden laden (Mitspieler) --- */

function lvTick() {
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!lvAvailable()) return;
  const r = lvHostRound();
  if (r && !lv.pushing) {
    const due = !lv.err || Date.now() - lv.lastTry > LV_RETRY_MS;
    if (due && (!r.live.id || lv.sentHash[r.live.id] !== lvHash(lvPayload(r, lvPartnerUids(r, golfFriends))))) lvPushRound(r);
    if (r.live.id && Date.now() - lv.cheersAt > LV_CHEER_POLL_MS) lvLoadCheers(r);
  }
  const gap = lvViewingLive() ? LV_VIEW_POLL_MS : LV_LIST_POLL_MS;
  if (Date.now() - lv.loadedAt > gap) lvLoad();
}

function lvStart() {
  if (lv.timer) return;
  lv.timer = setInterval(lvTick, LV_TICK_MS);
  window.addEventListener('online', () => { lv.lastTry = 0; lvTick(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lv.loadedAt = 0; lvTick(); } });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && !(typeof module !== 'undefined' && module.exports)) {
  window.addEventListener('DOMContentLoaded', () => setTimeout(lvStart, 3000));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sanitizeLiveInfo, lvIsUploader, lvMergeTarget, lvSpectatorRound, lvBirdies, lvNewBirdies, lvPartnerUids, lvPayload, lvPlayedHoles, lvViewRound, lvMergeRounds, lvDiffText };
}
