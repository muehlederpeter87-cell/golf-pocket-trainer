/* Runden mit Freunden (v4.178.0) – baut auf js/friends-online.js und dem Konto auf; Datenbank in supabase/friends.sql.

   1. Runden sehen: Wer „Runden mit Freunden teilen“ einschaltet, legt eine kompakte Liste seiner Runden ins Profil
      (Datum, Platz, Par und Schläge je Loch, Ergebnis, Stableford). Keine GPS-Daten, Putts oder Fairways.
      Ein bestätigter Freund sieht sie nur, wenn ihr beide teilt.
   2. Gemeinsame Runde: Spielst du mit einem verbundenen Golffreund, geht die beendete Runde an ihn (letzte 30 Tage).
      Er sieht sie unter Golffreunde und übernimmt sie mit einem Tipp – umgerechnet auf seine Sicht: seine Schläge
      werden „ich“, du wirst Mitspieler, die Teams der Spielformen werden mitgedreht. Ändert der Absender die Runde
      später, kommt sie als „geändert“ noch einmal und kann die übernommene Fassung ersetzen. */

const RS_SEND_DAYS = 30;
const RS_SHARE_MAX = 50;

const rsLib = (typeof module !== 'undefined' && module.exports)
  ? { playerRoundResult: require('./round-stats.js').playerRoundResult, accountHash: require('./account-sync.js').accountHash }
  : { playerRoundResult: (...a) => playerRoundResult(...a), accountHash: (...a) => accountHash(...a) };

/* ---------- Reine Funktionen (getestet) ---------- */

function rsScoresOf(r, p) {
  return p === 0 ? r.h.map(x => (x ? x.s : null)) : ((r.pl || [])[p - 1] || {}).s || [];
}

function rsHasScores(arr) {
  return (arr || []).some(v => Number.isInteger(v));
}

// Kompakte Zeile für „Runden sehen“
function rsRoundSummary(r) {
  const s = rsScoresOf(r, 0);
  const res = rsLib.playerRoundResult(r, s, r.hi);
  return {
    id: r.id, date: r.date, course: r.course || '', holes: r.holes,
    tee: r.tee && r.tee.label ? r.tee.label : '',
    hi: typeof r.hi === 'number' ? r.hi : null,
    par: r.h.map(x => x.par), s,
    played: res.played, strokes: res.strokes, toPar: res.toPar, stb: res.stb,
    with: (r.pl || []).length
  };
}

function rsShareList(rounds, max) {
  return (rounds || [])
    .filter(r => r && r.status === 'done' && rsHasScores(rsScoresOf(r, 0)))
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1))
    .slice(0, max || RS_SHARE_MAX)
    .map(rsRoundSummary);
}

// Nur was der Mitspieler braucht: Platz, Par, Vorgaben, alle Scores, Spielformen
function rsCompactRound(r) {
  return {
    id: r.id, date: r.date, course: r.course, holes: r.holes,
    tee: r.tee || null, si: r.si || null, len: r.len || null, hi: typeof r.hi === 'number' ? r.hi : null,
    h: r.h.map(x => ({ par: x.par, s: x.s })),
    pl: (r.pl || []).map(p => ({ n: p.n, hi: p.hi, s: p.s, ...(p.tee ? { tee: p.tee } : {}) })),
    ...(Array.isArray(r.games) && r.games.length ? { games: r.games } : {})
  };
}

function rsDaysBetween(a, b) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}

/* Welche Runden an welche verbundenen Golffreunde gehen.
   friends: Golffreunde mit uid; sent: { key: hash } (schon geschickt); → [{ key, uid, payload, hash }]
   skipIds (v4.192.0): Runden, die du selbst von einem Freund übernommen hast – die verteilt der, der sie getrackt
   hat; sonst käme sie als „gemeinsame Runde“ zu ihm zurück. */
function rsRoundsToSend(rounds, friends, sent, today, days, skipIds) {
  const linked = (friends || []).filter(f => f.uid);
  const skip = new Set(skipIds || []);
  const out = [];
  (rounds || []).forEach(r => {
    if (!r || r.status !== 'done' || !Array.isArray(r.pl) || !r.pl.length || skip.has(r.id)) return;
    const age = rsDaysBetween(r.date, today);
    if (!(age >= 0 && age <= (days || RS_SEND_DAYS))) return;
    const uids = [null, ...r.pl.map(p => { const f = linked.find(g => g.n.toLowerCase() === p.n.toLowerCase()); return f ? f.uid : null; })];
    const teamGames = (r.games || []).some(g => Array.isArray(g.ts));
    r.pl.forEach((p, i) => {
      const uid = uids[i + 1];
      if (!uid || (!rsHasScores(p.s) && !teamGames)) return;
      const payload = { v: 1, idx: i + 1, uids, round: rsCompactRound(r) };
      const hash = rsLib.accountHash(JSON.stringify(payload));
      const key = `${r.id}:${uid}`;
      if ((sent || {})[key] !== hash) out.push({ key, uid, roundKey: r.id, payload, hash });
    });
  });
  return out;
}

/* Runde aus der Sicht des Empfängers (Spieler payload.idx).
   opts: { senderName, nameOf(uid) → eigener Name des Golffreunds oder '', newId } */
function rsFlipRound(payload, opts) {
  const o = opts || {};
  const r = payload.round;
  const j = payload.idx;
  const n = 1 + r.pl.length;
  const order = [j, 0, ...Array.from({ length: n }, (_, p) => p).filter(p => p !== 0 && p !== j)];
  const uids = Array.isArray(payload.uids) ? payload.uids : [];
  const nameOf = p => {
    if (p === 0) return o.senderName || 'Mitspieler';
    const own = uids[p] && typeof o.nameOf === 'function' ? o.nameOf(uids[p]) : '';
    return own || r.pl[p - 1].n;
  };
  const hiOf = p => (p === 0 ? r.hi : r.pl[p - 1].hi);
  // v4.196.0: Abschlag je Spieler – der Empfänger bekommt seinen als Abschlag der Runde
  const teeOf = p => (p === 0 ? r.tee || null : r.pl[p - 1].tee || r.tee || null);
  const myTee = teeOf(j);
  const sameTee = (a, b) => !!a && !!b && a.cr === b.cr && a.slope === b.slope && (a.par || null) === (b.par || null);
  const mine = rsScoresOf(r, j);
  const games = (r.games || []).map(g => {
    let t = order.map(p => (Array.isArray(g.t) && (g.t[p] === 0 || g.t[p] === 1) ? g.t[p] : 0));
    const flip = t[0] === 1;
    if (flip) t = t.map(x => 1 - x);
    const out = { ...g, t };
    if (Array.isArray(g.ts) && flip) out.ts = [g.ts[1], g.ts[0]];
    return out;
  });
  return {
    id: o.newId || `r${Date.now().toString(36)}`,
    date: r.date, course: r.course, holes: r.holes, status: 'done', cur: 0,
    h: r.h.map((x, i) => ({ par: x.par, s: Number.isInteger(mine[i]) ? mine[i] : null, p: null, fw: null, pen: 0, sand: null, ap: null, d1: null, cl: null })),
    tee: myTee, si: r.si,
    // Längen gelten für den Abschlag des Absenders
    len: sameTee(myTee, r.tee) || (!myTee && !r.tee) ? r.len : null,
    hi: typeof hiOf(j) === 'number' ? hiOf(j) : null,
    pl: order.slice(1).map(p => ({ n: nameOf(p), hi: hiOf(p), s: rsScoresOf(r, p), ...(teeOf(p) && !sameTee(teeOf(p), myTee) ? { tee: teeOf(p) } : {}) })),
    ...(games.length ? { games } : {})
  };
}

// Hast du diese Runde schon (selbst eingetragen oder früher übernommen)? Gleicher Tag und Platz.
function rsFindDuplicate(rounds, flipped) {
  const c = String(flipped.course || '').trim().toLowerCase();
  return (rounds || []).find(r => r && r.date === flipped.date && String(r.course || '').trim().toLowerCase() === c) || null;
}

/* ---------- App-Teil (Browser) ---------- */

const rs = { inbox: [], view: {}, busy: false };

function rsStore() {
  const s = typeof foLoadSeen === 'function' ? foLoadSeen() : {};
  return {
    s,
    sent: s.sent && typeof s.sent === 'object' ? s.sent : {},
    got: s.got && typeof s.got === 'object' ? s.got : {},   // 'fromUid:key' → { hash, id } bzw. { hash, no: true }
    noSend: s.noSend === true
  };
}

function rsSaveStore(st) {
  foSaveSeen({ ...st.s, sent: st.sent, got: st.got, noSend: st.noSend });
}

// Nach jedem Laden der Freunde (aus foRefresh): Postfach, eigene Liste, Senden
async function rsAfterRefresh() {
  if (!foReady() || !fo.profile) return;
  try {
    await rsLoadInbox();
    await rsPublishShareList();
    await rsSendRounds();
  } catch (e) {
    // friends.sql noch ohne Runden-Teil: Freunde funktionieren trotzdem
    if (!e.offline && String(e.message || '').toLowerCase().includes('could not find the function')) rs.missing = true;
  }
}

async function rsLoadInbox() {
  const list = await accountRpc('rounds_inbox', {});
  const st = rsStore();
  const keep = [];
  for (const it of Array.isArray(list) ? list : []) {
    const hash = rsLib.accountHash(JSON.stringify(it.payload));
    const prev = st.got[`${it.from_uid}:${it.key}`];
    // Dieselbe Fassung schon übernommen oder abgelehnt (z. B. auf einem anderen Gerät): still erledigen
    if (prev && prev.hash === hash) { accountRpc('round_inbox_done', { p_id: it.id }).catch(() => {}); continue; }
    // v4.240.0: Ich habe diese Runde live gezählt – meine Scorekarte gilt, die Fassung des Mitspielers braucht es nicht
    if (!prev) {
      const own = rsFindDuplicate(scoredRounds, rsFlipItem(it, 'rcheck'));
      if (own && own.live && own.live.h) { accountRpc('round_inbox_done', { p_id: it.id }).catch(() => {}); continue; }
    }
    keep.push({ ...it, hash, update: !!(prev && prev.id && scoredRounds.some(r => r.id === prev.id)) });
  }
  rs.inbox = keep;
  // Neue gemeinsame Runden einmal melden
  const seen = foLoadSeen();
  const known = new Set(Array.isArray(seen.rids) ? seen.rids : []);
  const fresh = keep.filter(it => !known.has(it.id));
  if (fresh.length) showToast(fresh.length === 1 ? `${rsSenderName(fresh[0])} hat eine gemeinsame Runde geschickt – unter Golffreunde.` : `${fresh.length} gemeinsame Runden warten unter Golffreunde.`, 5000);
  foSaveSeen({ ...seen, rids: keep.map(it => it.id) });
}

async function rsPublishShareList() {
  if (!fo.profile.share_rounds) return;
  const list = rsShareList(scoredRounds);
  const hash = rsLib.accountHash(JSON.stringify(list));
  const st = rsStore();
  if (st.s.pubHash === hash) return;
  await accountRpc('profile_share_rounds', { p_on: true, p_rounds: list });
  foSaveSeen({ ...foLoadSeen(), pubHash: hash });
}

async function rsSendRounds() {
  const st = rsStore();
  if (st.noSend) return;
  const adopted = Object.values(st.got).map(g => g && g.id).filter(Boolean);
  const todo = rsRoundsToSend(scoredRounds, golfFriends, st.sent, localDateKey(), RS_SEND_DAYS, adopted);
  if (!todo.length) return;
  let n = 0;
  for (const t of todo) {
    try {
      await accountRpc('round_send', { p_uid: t.uid, p_key: t.roundKey, p_payload: t.payload });
      st.sent[t.key] = t.hash;
      n++;
    } catch (e) { if (e.offline) break; }
  }
  rsSaveStore(st);
  if (n) showToast(`${n === 1 ? 'Runde' : `${n} Runden`} an deine Mitspieler mit Konto geschickt.`);
}

async function rsToggleShare(on) {
  if (!fo.profile) return;
  rs.busy = true;
  foRerender();
  try {
    await accountRpc('profile_share_rounds', { p_on: !!on, p_rounds: on ? rsShareList(scoredRounds) : null });
    fo.profile = { ...fo.profile, share_rounds: !!on };
    const s = foLoadSeen();
    delete s.pubHash;
    foSaveSeen(s);
    showToast(on ? 'Deine Freunde, die auch teilen, sehen jetzt deine Runden.' : 'Deine Runden sind nicht mehr geteilt.');
  } catch (e) {
    showToast(foErrorText(e), 5000);
  } finally {
    rs.busy = false;
    rs.view = {};
    foRerender();
  }
}

function rsToggleSend(on) {
  const st = rsStore();
  st.noSend = !on;
  rsSaveStore(st);
  if (on) rsSendRounds();
  foRerender();
}

function rsSenderName(it) {
  const f = golfFriends.find(g => g.uid === it.from_uid);
  return f ? f.n : (it.from || it.username || 'Mitspieler');
}

function rsFlipItem(it, id) {
  return rsFlipRound(it.payload, {
    senderName: rsSenderName(it),
    nameOf: uid => { const f = golfFriends.find(g => g.uid === uid); return f ? f.n : ''; },
    newId: id
  });
}

async function rsAccept(id) {
  const it = rs.inbox.find(x => x.id === id);
  if (!it) return;
  const st = rsStore();
  const gotKey = `${it.from_uid}:${it.key}`;
  const prev = st.got[gotKey];
  let replaceId = prev && prev.id && scoredRounds.some(r => r.id === prev.id) ? prev.id : null;
  let newId = replaceId || `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  let round = (sanitizeScoredRounds([rsFlipItem(it, newId)]) || [])[0];
  if (!round) { showToast('Diese Runde lässt sich nicht übernehmen.'); return; }
  /* v4.240.0: Selbst mitgetrackt (gleicher Tag und Platz)? Dann zusammenführen statt doppelt: deine Details bleiben,
     Schläge, Mitspieler und Spielformen kommen vom Absender (js/live-round.js). Spätere Änderungen ebenso. */
  const canMerge = typeof lvMergeTarget === 'function';
  const target = replaceId ? (prev.merged ? scoredRounds.find(r => r.id === replaceId) : null) : canMerge ? lvMergeTarget(scoredRounds, round, rsFindDuplicate) : null;
  // Gleicher Tag und Platz, aber andere Lochzahl (z. B. 9 selbst, 18 gezählt): nicht zusammenführen, nur nachfragen
  if (!replaceId && !target) {
    const other = rsFindDuplicate(scoredRounds, round);
    if (other && !window.confirm(`Du hast am ${formatRoundDate(other.date)} schon eine Runde auf ${other.course || 'diesem Platz'} (${other.holes} Loch, diese hat ${round.holes}).\n\nTrotzdem übernehmen? Dann hast du beide.`)) return;
  }
  let diffs = [];
  if (target && canMerge) {
    if (target.status === 'active') { showToast('Beende zuerst deine laufende Runde – dann kannst du sie zusammenführen.', 4000); return; }
    const m = lvMergeRounds(target, round);
    const merged = (sanitizeScoredRounds([m.round]) || [])[0];
    if (!merged) { showToast('Diese Runde lässt sich nicht zusammenführen.'); return; }
    round = merged;
    diffs = m.diffs;
    replaceId = target.id;
    newId = target.id;
  }
  const isMerge = !!(target && replaceId === target.id);
  withXpFeedback(() => {
    if (replaceId) scoredRounds = scoredRounds.map(r => (r.id === replaceId ? round : r));
    else scoredRounds = [round, ...scoredRounds].slice(0, ROUNDS_MAX);
    if (!replaceId && typeof syncRoundCreditForDay === 'function' && round.date.slice(0, 4) === localDateKey().slice(0, 4)) syncRoundCreditForDay(round.date, true);
    savePersistedState();
  }, () => (isMerge ? `Runde mit ${rsSenderName(it)} zusammengeführt ⛳` : replaceId ? 'Runde aktualisiert' : `Runde mit ${rsSenderName(it)} übernommen ⛳`));
  if (diffs.length && typeof lvDiffText === 'function') setTimeout(() => showToast(lvDiffText(diffs), 6000), 2500);
  st.got[gotKey] = { hash: it.hash, id: newId, ...(isMerge ? { merged: true } : {}) };
  rsSaveStore(st);
  rs.inbox = rs.inbox.filter(x => x.id !== id);
  accountRpc('round_inbox_done', { p_id: id }).catch(() => {});
  if (typeof cupAfterRoundChange === 'function') cupAfterRoundChange();
  foRerender();
}

function rsDecline(id) {
  const it = rs.inbox.find(x => x.id === id);
  if (!it) return;
  const st = rsStore();
  const gotKey = `${it.from_uid}:${it.key}`;
  st.got[gotKey] = { ...(st.got[gotKey] || {}), hash: it.hash, no: true };
  rsSaveStore(st);
  rs.inbox = rs.inbox.filter(x => x.id !== id);
  accountRpc('round_inbox_done', { p_id: id }).catch(() => {});
  foRerender();
}

function rsScoreText(res) {
  if (!res.played) return 'ohne eigenen Score (Team-Spiel)';
  const tp = res.toPar === 0 ? 'Par' : res.toPar > 0 ? `+${res.toPar}` : String(res.toPar);
  return `${res.strokes} Schläge (${tp})${res.stb !== null ? ` · ${res.stb} Stableford` : ''}`;
}

function rsInboxHtml() {
  if (!foReady() || !rs.inbox.length) return '';
  return `<span class="md-today-label">Gemeinsame Runden</span>` + rs.inbox.map(it => {
    const flipped = rsFlipItem(it, 'rpreview');
    const res = rsLib.playerRoundResult(flipped, flipped.h.map(x => x.s), flipped.hi);
    const dup = !it.update && (typeof lvMergeTarget === 'function' ? lvMergeTarget(scoredRounds, flipped, rsFindDuplicate) : null);
    const other = !it.update && !dup && rsFindDuplicate(scoredRounds, flipped);
    const who = escRound(rsSenderName(it));
    return `<div class="cup-names-note fo-invite rs-inbox">
      <span class="material-symbols-rounded" aria-hidden="true">${it.update ? 'update' : 'golf_course'}</span>
      <span>${it.update
        ? `<b>${who}</b> hat eure Runde vom ${escRound(formatRoundDate(flipped.date))} geändert.`
        : `<b>${who}</b> hat am ${escRound(formatRoundDate(flipped.date))} auf <b>${escRound(flipped.course || 'einem Platz')}</b> mit dir gespielt (${flipped.holes} Loch).`}
        Du: ${escRound(rsScoreText(res))}.${dup ? (dup.status === 'active' ? ` <b>Du trackst diese Runde gerade selbst.</b> Beende sie zuerst, dann kannst du zusammenführen.` : ` <b>Du hast diese Runde selbst getrackt.</b> Beim Zusammenführen bleiben deine Putts, Fairways und GPS-Daten, Schläge, Mitspieler und Spielformen kommen von ${who}.`) : other ? ` <b>Du hast an diesem Tag schon eine Runde auf diesem Platz (${other.holes} Loch).</b>` : ''}</span>
      <span class="fo-invite-btns">
        <button type="button" class="md-filled-btn" onclick="rsAccept('${escRound(it.id)}')"><span>${it.update ? 'Aktualisieren' : dup ? 'Zusammenführen' : other ? 'Trotzdem übernehmen' : 'Übernehmen'}</span></button>
        <button type="button" class="md-text-btn" onclick="rsDecline('${escRound(it.id)}')"><span>Nein danke</span></button>
      </span>
    </div>`;
  }).join('');
}

function rsSettingsHtml() {
  if (!fo.profile) return '';
  const st = rsStore();
  const busy = rs.busy ? ' disabled' : '';
  return `<span class="md-today-label">Runden</span>
    <label class="cal-prep-pause coach-auto">
      <input type="checkbox" ${fo.profile.share_rounds ? 'checked' : ''} onchange="rsToggleShare(this.checked)"${busy} />
      <span><strong>Runden mit Freunden teilen</strong><small>Freunde, die auch teilen, sehen Datum, Platz, Ergebnis und Schläge je Loch deiner Runden – keine GPS-Daten, Putts oder Fairways.</small></span>
    </label>
    <label class="cal-prep-pause coach-auto">
      <input type="checkbox" ${st.noSend ? '' : 'checked'} onchange="rsToggleSend(this.checked)" />
      <span><strong>Gemeinsame Runden an Mitspieler schicken</strong><small>Spielst du mit einem verbundenen Golffreund, bekommt er die Runde und kann sie mit einem Tipp übernehmen.</small></span>
    </label>${rs.missing ? '<p class="sc-hint acc-error" style="margin: 0;">Runden teilen ist im Supabase-Projekt noch nicht eingerichtet (supabase/friends.sql noch einmal ausführen).</p>' : ''}`;
}

/* --- Runden eines Freundes ansehen (in der aufgeklappten Bilanz) --- */

async function rsLoadFriendRounds(uid) {
  rs.view[uid] = { loading: true };
  renderFriendsView();
  try {
    const res = await accountRpc('friend_rounds', { p_uid: uid });
    rs.view[uid] = { data: res || {}, open: null };
  } catch (e) {
    rs.view[uid] = { error: foErrorText(e) };
  }
  renderFriendsView();
}

function rsToggleFriendRound(uid, id) {
  const v = rs.view[uid];
  if (!v) return;
  v.open = v.open === id ? null : id;
  renderFriendsView();
}

function rsMiniCardHtml(x) {
  const cell = (v, par) => {
    if (!Number.isInteger(v)) return '<td>–</td>';
    const d = v - par;
    return `<td class="${d < 0 ? 'sc-good' : d > 1 ? 'sc-bad' : ''}">${v}</td>`;
  };
  const half = (from, to) => `<tr><th style="text-align: left;">Loch</th>${x.par.slice(from, to).map((_, i) => `<th>${from + i + 1}</th>`).join('')}</tr>
    <tr><td style="text-align: left;">Par</td>${x.par.slice(from, to).map(p => `<td>${p}</td>`).join('')}</tr>
    <tr><td style="text-align: left;">Schläge</td>${x.s.slice(from, to).map((v, i) => cell(v, x.par[from + i])).join('')}</tr>`;
  return `<div class="sc-table-wrap"><table class="sc-table rs-card">${half(0, Math.min(9, x.holes))}${x.holes > 9 ? half(9, x.holes) : ''}</table></div>`;
}

function rsFriendRoundsHtml(f) {
  if (!f.uid || !foReady()) return '';
  const v = rs.view[f.uid];
  const name = escRound(f.n);
  if (!v) return `<button type="button" class="md-tonal-btn rs-open-btn" onclick="rsLoadFriendRounds('${escRound(f.uid)}')"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Runden von ${name} ansehen</span></button>`;
  if (v.loading) return '<p class="sc-hint" style="margin: 0;">Lädt Runden …</p>';
  if (v.error) return `<p class="sc-hint acc-error" style="margin: 0;">${escRound(v.error)}</p>`;
  const d = v.data;
  if (!d.mine) return `<p class="sc-hint" style="margin: 0;">Schalte oben „Runden mit Freunden teilen“ ein – wenn ${name} auch teilt, seht ihr gegenseitig eure Runden.</p>`;
  if (!d.his) return `<p class="sc-hint" style="margin: 0;">${name} teilt seine Runden nicht. Sobald er „Runden mit Freunden teilen“ einschaltet, siehst du sie hier.</p>`;
  const list = Array.isArray(d.rounds) ? d.rounds : [];
  if (!list.length) return `<p class="sc-hint" style="margin: 0;">${name} hat noch keine Runden.</p>`;
  return `<div class="md-today-label">Runden von ${name} (${list.length})</div>
    <div class="friend-games">${list.slice(0, 20).map(x => `
      <button type="button" class="friend-game" aria-expanded="${v.open === x.id}" onclick="rsToggleFriendRound('${escRound(f.uid)}', '${escRound(x.id)}')">
        <span class="friend-game-res rs-score">${x.played ? x.strokes : '–'}</span>
        <span class="friend-game-txt"><strong>${escRound(x.course || 'Runde')}</strong><span>${escRound(formatRoundDate(x.date))} · ${x.holes} Loch · ${escRound(rsScoreText(x))}${x.with ? ` · mit ${x.with} ${x.with === 1 ? 'Mitspieler' : 'Mitspielern'}` : ''}</span></span>
        <span class="material-symbols-rounded" style="font-size: 18px; color: var(--md-sys-color-on-surface-variant);">${v.open === x.id ? 'expand_less' : 'expand_more'}</span>
      </button>${v.open === x.id ? `${rsMiniCardHtml(x)}${typeof kdButtonHtml === 'function' ? kdButtonHtml(f.uid, x.id, f.n) : ''}` : ''}`).join('')}
    </div>`;
}

/* ---------- Runden der Freunde im Verlauf (v4.199.0) ----------
   Schalter über „Gespielte Runden“: blendet die geteilten Runden der verbundenen Golffreunde in die eigene Liste
   ein – nach Datum einsortiert, mit Bild und Name. Tippen klappt die Scorekarte auf. Gilt wie unter Golffreunde
   nur, wenn ihr beide „Runden mit Freunden teilen“ eingeschaltet habt. */

const RS_FEED_KEY = 'gpg_rounds_feed';
const RS_FEED_GAP_MS = 5 * 60 * 1000;
const rsFeed = { loading: false, loadedAt: 0, lists: [], error: '', open: null, sig: '' };

/* Reine Funktion: eigene Runden und Listen der Freunde ([{ f, rounds }]) nach Datum zusammenführen.
   Ergebnis: [{ me: true, r } | { me: false, f, x }], neueste zuerst; bei gleichem Datum die eigene zuerst. */
function rsFeedMerge(mine, lists) {
  const out = (mine || []).map(r => ({ me: true, r, date: r.date }));
  (lists || []).forEach(l => (l.rounds || []).forEach(x => {
    if (x && typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && Array.isArray(x.par) && Array.isArray(x.s)) out.push({ me: false, f: l.f, x, date: x.date });
  }));
  return out.sort((a, b) => (a.date === b.date ? (a.me === b.me ? 0 : a.me ? -1 : 1) : a.date < b.date ? 1 : -1));
}

function rsFeedOn() {
  try { return localStorage.getItem(RS_FEED_KEY) === '1'; } catch (e) { return false; }
}

// Verbundene Freunde, die ihre Runden teilen
function rsFeedFriends() {
  return (typeof golfFriends !== 'undefined' ? golfFriends : []).filter(f => {
    const o = f.uid && typeof foOnlineOf === 'function' ? foOnlineOf(f) : null;
    return !!(o && o.shares);
  });
}

// Schalter nur, wenn angemeldet und Freundesliste geladen
function rsFeedAvailable() {
  return typeof foReady === 'function' && foReady() && !!fo.profile && rsLinkedCount() > 0;
}

function rsLinkedCount() {
  return (typeof golfFriends !== 'undefined' ? golfFriends : []).filter(f => f.uid && typeof foOnlineOf === 'function' && foOnlineOf(f)).length;
}

async function rsFeedLoad(force) {
  if (rsFeed.loading || !rsFeedAvailable() || !fo.profile.share_rounds) return;
  if (!force && Date.now() - rsFeed.loadedAt < RS_FEED_GAP_MS) return;
  rsFeed.loading = true;
  rsFeed.error = '';
  try {
    const friends = rsFeedFriends();
    const res = await Promise.all(friends.map(f => accountRpc('friend_rounds', { p_uid: f.uid }).then(d => ({ f, d })).catch(() => ({ f, d: null }))));
    rsFeed.lists = res.filter(x => x.d && Array.isArray(x.d.rounds)).map(x => ({ f: x.f, rounds: x.d.rounds }));
    rsFeed.loadedAt = Date.now();
  } catch (e) {
    rsFeed.error = foErrorText(e);
  } finally {
    rsFeed.loading = false;
    if (typeof renderRoundsView === 'function') renderRoundsView();
  }
}

function rsFeedToggle(on) {
  try { localStorage.setItem(RS_FEED_KEY, on ? '1' : '0'); } catch (e) { /* egal */ }
  if (on) rsFeedLoad(true);
  if (typeof renderRoundsView === 'function') renderRoundsView();
}

function rsFeedToggleRound(key) {
  rsFeed.open = rsFeed.open === key ? null : key;
  if (typeof renderRoundsView === 'function') renderRoundsView();
}

// Schalter über der Liste
// Was der Schalter zeigt – ändert es sich nach dem Laden der Freunde, wird der Verlauf neu gezeichnet
function rsFeedSig() {
  return rsFeedAvailable() ? `1${fo.profile.share_rounds ? 1 : 0}${rsFeedFriends().length}` : '0';
}

function rsFeedSwitchHtml() {
  rsFeed.sig = rsFeedSig();
  if (typeof foReady === 'function' && foReady() && fo.profile === undefined) setTimeout(() => foRefresh(false), 0);
  if (!rsFeedAvailable()) return '';
  const on = rsFeedOn();
  let note = '';
  if (on && !fo.profile.share_rounds) note = 'Schalte unter Golffreunde „Runden mit Freunden teilen“ ein – dann siehst du die Runden der Freunde, die auch teilen.';
  else if (on && rsFeed.loading && !rsFeed.loadedAt) note = 'Lädt Runden deiner Freunde …';
  else if (on && rsFeed.error) note = rsFeed.error;
  else if (on && rsFeed.loadedAt && !rsFeed.lists.some(l => l.rounds.length)) note = 'Deine Golffreunde teilen noch keine Runden.';
  if (on && fo.profile.share_rounds) setTimeout(() => rsFeedLoad(false), 0);
  return `<label class="cal-prep-pause coach-auto rs-feed-switch">
      <input type="checkbox" ${on ? 'checked' : ''} onchange="rsFeedToggle(this.checked)" />
      <span><strong>Runden deiner Freunde einblenden</strong><small>${note ? escRound(note) : 'Geteilte Runden deiner Golffreunde, nach Datum einsortiert.'}</small></span>
    </label>`;
}

// Runden der Freunde für die Liste – leer, wenn der Schalter aus ist
function rsFeedLists() {
  return rsFeedAvailable() && rsFeedOn() && fo.profile.share_rounds ? rsFeed.lists : [];
}

// Eine Runde eines Freundes in der Liste
function rsFeedItemHtml(f, x) {
  const key = `${f.id}:${x.id}`;
  const open = rsFeed.open === key;
  const tp = !x.played ? '' : x.toPar === 0 ? '±0' : x.toPar > 0 ? `+${x.toPar}` : String(x.toPar);
  const holes = x.played === x.holes || !x.played ? `${x.holes} Loch` : `${x.played}/${x.holes} Loch`;
  return `<div class="rs-feed-item${open ? ' open' : ''}">
    <button type="button" class="sc-round-item rs-feed-btn" aria-expanded="${open}" onclick="rsFeedToggleRound('${escRound(key)}')">
      <span class="sc-round-score">${x.played ? x.strokes : '–'}<small>${tp || 'Team'}</small></span>
      <span class="sc-round-main">
        <span class="rs-feed-who">${friendAvatarHtml(f, 'xs')}<span>${escRound(f.n)}</span></span>
        <strong>${escRound(x.course || 'Runde')}</strong>
        <span>${formatRoundDate(x.date)} · ${holes}${x.stb !== null && x.stb !== undefined ? ` · ${x.stb} Stableford` : ''}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">${open ? 'expand_less' : 'expand_more'}</span>
    </button>${open ? `${rsMiniCardHtml(x)}${typeof kdButtonHtml === 'function' ? kdButtonHtml(f.uid, x.id, f.n) : ''}` : ''}
  </div>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { rsFeedMerge, rsRoundSummary, rsShareList, rsCompactRound, rsRoundsToSend, rsFlipRound, rsFindDuplicate, rsDaysBetween };
}
