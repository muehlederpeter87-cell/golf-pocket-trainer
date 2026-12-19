/* Freunde mit Konto (v4.177.0): Spielername wählen, Freunde über ihren Spielernamen finden, Anfragen schicken
   und annehmen, in Cups einladen. Setzt ein Konto voraus (js/account-sync.js); Datenbank in supabase/friends.sql.

   Datenschutz: Auffindbar ist nur, wer selbst einen Spielernamen wählt. Gesucht wird nur nach dem Spielernamen
   (ganz oder Anfang), es gibt keine Liste aller Nutzer. In der Suche erscheinen Spielername, Name und Avatar,
   das Handicap sehen nur bestätigte Freunde.

   Bestätigte Freunde werden mit den Golffreunden verknüpft (uid, un): Avatar und Handicap kommen dann automatisch
   aus ihrem Profil. Der Name bleibt, wie er bei dir steht – über ihn sind die Mitspieler deiner Runden zugeordnet. */

const FO_REFRESH_GAP_MS = 30 * 1000;
const FO_SEARCH_DELAY_MS = 350;
const FO_STORE_KEY = 'gpg_fo';

/* ---------- Reine Funktionen (getestet) ---------- */

function foCleanUsername(v) {
  return String(v || '').trim().replace(/^@+/, '').toLowerCase();
}

// '' wenn der Spielername passt, sonst der Grund
function foUsernameProblem(v) {
  const u = foCleanUsername(v);
  if (u.length < 3) return 'Der Spielername braucht mindestens 3 Zeichen.';
  if (u.length > 20) return 'Der Spielername darf höchstens 20 Zeichen haben.';
  if (!/^[a-z0-9]/.test(u)) return 'Der Spielername muss mit einem Buchstaben oder einer Ziffer beginnen.';
  if (!/^[a-z0-9_.]+$/.test(u)) return 'Erlaubt sind Buchstaben ohne Umlaute, Ziffern, Punkt und Unterstrich.';
  return '';
}

// Vorschlag aus dem Profilnamen: „Peter Müller“ → „peter.mueller“
function foSuggestUsername(name) {
  const base = String(name || '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '.').replace(/[^a-z0-9_.]/g, '').replace(/\.{2,}/g, '.').replace(/^[._]+|[._]+$/g, '')
    .slice(0, 20);
  return base.length >= 3 ? base : '';
}

function foErrorText(err) {
  const msg = String((err && err.message) || '').toLowerCase();
  if (msg.includes('username taken')) return 'Diesen Spielernamen hat schon jemand. Probier einen anderen.';
  if (msg.includes('bad username')) return 'Dieser Spielername geht nicht (3–20 Zeichen: a–z, 0–9, Punkt, Unterstrich).';
  if (msg.includes('no profile')) return 'Wähle zuerst deinen Spielernamen.';
  if (msg.includes('not friends')) return 'Einladen geht nur bei bestätigten Freunden.';
  if (msg.includes('too many')) return 'Du hast schon sehr viele Freunde und Anfragen.';
  if (msg.includes('could not find the function') || (err && err.code === 'PGRST202')) return 'Die Freundessuche ist im Supabase-Projekt noch nicht eingerichtet (supabase/friends.sql ausführen).';
  return typeof accountErrorText === 'function' ? accountErrorText(err) : 'Das hat nicht geklappt.';
}

// Was andere von mir sehen: aus dem eigenen Profil der App
function foPublicFields(profile, hcp) {
  const p = profile && typeof profile === 'object' ? profile : {};
  return {
    name: String(p.n || '').trim().slice(0, 24),
    avatar: typeof p.av === 'string' ? p.av : '',
    col: Number.isInteger(p.col) ? p.col : 0,
    hcp: typeof hcp === 'number' && Number.isFinite(hcp) ? Math.round(hcp * 10) / 10 : null
  };
}

// Muss das Profil in der Cloud angepasst werden?
function foProfileDiffers(remote, fields) {
  if (!remote) return false;
  const rh = remote.hcp === null || remote.hcp === undefined ? null : Number(remote.hcp);
  return (remote.name || '') !== fields.name || (remote.avatar || '') !== fields.avatar
    || Number(remote.col || 0) !== fields.col || rh !== fields.hcp;
}

/* Bestätigte Freunde mit den Golffreunden zusammenführen.
   local: Golffreunde [{ id, n, hi, av, col, uid?, un? }], online: Einträge aus friends_list (alle Beziehungen),
   opts: { max, avatarKeys, avatarKey(key), colors, makeFriend(n) } → { friends, changed, added: [Namen] } */
function foMergeFriends(local, online, opts) {
  const o = opts || {};
  const max = o.max || 30;
  const keys = o.avatarKeys || [];
  const colors = o.colors || 6;
  const friends = (local || []).map(f => ({ ...f }));
  const accepted = (online || []).filter(x => x && x.rel === 'accepted' && x.uid);
  const ids = new Set(accepted.map(x => x.uid));
  const added = [];
  let changed = false;
  const set = (f, k, v) => { if (f[k] !== v) { f[k] = v; changed = true; } };
  // Freundschaft gelöst (auch vom anderen): Verknüpfung entfernen, der Golffreund bleibt
  friends.forEach(f => {
    if (f.uid && !ids.has(f.uid)) { delete f.uid; delete f.un; changed = true; }
  });
  accepted.forEach(x => {
    const display = String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 24) || x.username;
    let f = friends.find(g => g.uid === x.uid)
      || friends.find(g => !g.uid && g.n.toLowerCase() === display.toLowerCase())
      || friends.find(g => !g.uid && g.n.toLowerCase() === String(x.username).toLowerCase());
    if (!f) {
      if (friends.length >= max || typeof o.makeFriend !== 'function') return;
      // Name schon vergeben (anderer Freund): Spielername nehmen
      const taken = n => friends.some(g => g.n.toLowerCase() === n.toLowerCase());
      const n = !taken(display) ? display : !taken(x.username) ? x.username : '';
      if (!n) return;
      f = o.makeFriend(n);
      friends.push(f);
      added.push(n);
      changed = true;
    }
    set(f, 'uid', x.uid);
    set(f, 'un', x.username);
    // Bild und Farbe kommen aus dem Profil des Freundes (v4.184.0: bei dir nicht mehr änderbar).
    // Ohne gültiges Bild im Profil: Initialen.
    // Entfernte Avatare (v4.235.0) bekommen über o.avatarKey ihren Ersatz
    if (x.avatar !== undefined) set(f, 'av', typeof o.avatarKey === 'function' ? o.avatarKey(x.avatar) : keys.includes(x.avatar) ? x.avatar : '');
    if (Number.isInteger(x.col)) set(f, 'col', ((x.col % colors) + colors) % colors);
    if (x.hcp !== null && x.hcp !== undefined && Number.isFinite(Number(x.hcp))) set(f, 'hi', Math.round(Number(x.hcp) * 10) / 10);
  });
  return { friends, changed, added };
}

/* Einladungslink (v4.197.0): …/?freund=spielername. Wer ihn öffnet, sieht unter Golffreunde
   „<Name> lädt dich ein“ und fragt mit einem Tipp an – auch erst nach Konto und Spielernamen. */
const FO_INVITE_PARAM = 'freund';
const FO_INVITE_KEY = 'gpg_friend_invite';

function foInviteLink(base, username) {
  const u = foCleanUsername(username);
  return u ? `${String(base || '').split(/[?#]/)[0]}?${FO_INVITE_PARAM}=${encodeURIComponent(u)}` : '';
}

// Spielername aus der Adresse ('' = keine gültige Einladung)
function foInviteFromSearch(search) {
  const m = new RegExp(`[?&]${FO_INVITE_PARAM}=([^&#]*)`).exec(String(search || ''));
  if (!m) return '';
  let u = '';
  try { u = foCleanUsername(decodeURIComponent(m[1])); } catch (e) { return ''; }
  return foUsernameProblem(u) ? '' : u;
}

function foInviteText(name, username, link) {
  const who = String(name || '').trim();
  return `${who ? `${who} hier – ` : ''}trainier und spiel mit mir im Golf Pocket Trainer! Über diesen Link verbindest du dich mit mir (@${foCleanUsername(username)}) als Golffreund: ${link}`;
}

/* ---------- App-Teil (Browser) ---------- */

const fo = {
  profile: undefined,   // undefined = noch nicht geladen, null = kein Spielername
  list: [], invites: [], results: null, q: '',
  busy: false, error: '', editName: false, loadedAt: 0, loading: null, sent: {}, searchTimer: null
};

function foReady() {
  return typeof accountConfigured === 'function' && accountConfigured() && accountSignedIn();
}

function foLoadSeen() {
  try { const s = JSON.parse(localStorage.getItem(FO_STORE_KEY) || '{}'); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; }
}

function foSaveSeen(s) {
  // Konto (v4.188.0): nur bei echter Änderung abgleichen – beim Laden der Freunde wird oft dasselbe gespeichert
  const text = JSON.stringify(s);
  try {
    if (localStorage.getItem(FO_STORE_KEY) === text) return;
    localStorage.setItem(FO_STORE_KEY, text);
  } catch (e) { return; }
  if (typeof accountNoteChange === 'function') accountNoteChange();
}

function foRerender() {
  if (typeof currentMainTab === 'undefined') return;
  if (currentMainTab === 'friends' && typeof renderFriendsView === 'function') {
    const q = document.getElementById('foSearch');
    const hadFocus = q && document.activeElement === q;
    const un = document.getElementById('foUsername');
    const unVal = un ? un.value : null;
    renderFriendsView(true);
    const q2 = document.getElementById('foSearch');
    if (q2 && hadFocus) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); }
    const un2 = document.getElementById('foUsername');
    if (un2 && unVal !== null) un2.value = unVal;
  }
  if (currentMainTab === 'standings' && typeof cupRerender === 'function') cupRerender();
  if (currentMainTab === 'profile' && typeof renderProfileAccount === 'function') renderProfileAccount();
  if (currentMainTab === 'performance' && typeof fsFlightSig === 'function' && typeof fsUi !== 'undefined' && fsFlightSig() !== fsUi.overviewSig && typeof renderPerformanceOverview === 'function') renderPerformanceOverview();
  // Runden der Freunde im Verlauf (v4.199.0, js/round-share.js)
  if (currentMainTab === 'roundlog' && typeof rsFeedSig === 'function' && rsFeedSig() !== rsFeed.sig && typeof renderRoundsView === 'function') renderRoundsView();
  // Unter Freunden in der Statistik (v4.199.0, js/form-share.js): nur neu zeichnen, wenn sich etwas geändert hat
  if (currentMainTab === 'roundstats' && typeof fsFlightSig === 'function' && typeof fsUi !== 'undefined' && fsFlightSig() !== fsUi.flightSig && typeof renderRoundsView === 'function') renderRoundsView();
  if (typeof updateMenuBadges === 'function') updateMenuBadges();
}

// Profil, Freunde und Einladungen laden; danach verknüpfen und das eigene Profil aktuell halten
function foRefresh(force) {
  if (!foReady()) return Promise.resolve();
  if (fo.loading) return fo.loading;
  if (!force && Date.now() - fo.loadedAt < FO_REFRESH_GAP_MS) return Promise.resolve();
  fo.loadedAt = Date.now();
  fo.loading = (async () => {
    try {
      const [profile, list, invites] = await Promise.all([
        accountRpc('profile_get_mine', {}), accountRpc('friends_list', {}), accountRpc('cup_invites_mine', {})
      ]);
      fo.profile = profile || null;
      fo.list = Array.isArray(list) ? list : [];
      fo.invites = Array.isArray(invites) ? invites : [];
      fo.error = '';
      foApplyLinks();
      foNotifyNew();
      await foPublish();
      // Golf-Form & Statistik teilen (v4.198.0, js/form-share.js)
      if (typeof fsPublish === 'function') await fsPublish();
      // Runden mit Freunden (v4.178.0, js/round-share.js): Postfach, geteilte Liste, gemeinsame Runden senden
      if (typeof rsAfterRefresh === 'function') await rsAfterRefresh();
      // Kudos (v4.242.0, js/kudos.js)
      if (typeof kdAfterRefresh === 'function') await kdAfterRefresh(force);
    } catch (e) {
      if (!e.offline) fo.error = foErrorText(e);
    } finally {
      fo.loading = null;
      foRerender();
    }
  })();
  return fo.loading;
}

function foApplyLinks() {
  const res = foMergeFriends(golfFriends, fo.list, {
    max: FRIENDS_MAX,
    avatarKeys: friendAvatarKeys(),
    avatarKey: friendAvatarKey,
    colors: FRIEND_COLORS,
    makeFriend: n => newFriend(n, null)
  });
  if (!res.changed) return;
  golfFriends = sanitizeFriends(res.friends);
  savePersistedState();
  if (res.added.length) showToast(`${res.added.join(', ')} ${res.added.length === 1 ? 'ist' : 'sind'} jetzt bei deinen Golffreunden.`);
}

// Neue Anfragen und Einladungen einmal melden
function foNotifyNew() {
  const seen = foLoadSeen();
  const known = new Set(Array.isArray(seen.ids) ? seen.ids : []);
  const incoming = fo.list.filter(x => x.rel === 'incoming');
  const fresh = [
    ...incoming.filter(x => !known.has(`r:${x.uid}`)).map(x => `Freundschaftsanfrage von ${x.name || x.username}`),
    ...fo.invites.filter(i => !known.has(`i:${i.id}`)).map(i => `${i.from || i.username} lädt dich in den Cup „${i.cup}“ ein`)
  ];
  if (fresh.length && seen.ids) showToast(fresh.length === 1 ? `${fresh[0]} – unter Golffreunde.` : `${fresh.length} neue Anfragen und Einladungen – unter Golffreunde.`, 5000);
  foSaveSeen({ ...seen, ids: [...incoming.map(x => `r:${x.uid}`), ...fo.invites.map(i => `i:${i.id}`)] });
}

async function foPublish() {
  if (!fo.profile || !foReady()) return;
  const fields = foPublicFields(typeof userProfile !== 'undefined' ? userProfile : {}, typeof userHcp !== 'undefined' ? userHcp : null);
  if (!fields.name) fields.name = fo.profile.name || '';
  if (!foProfileDiffers(fo.profile, fields)) return;
  try {
    fo.profile = await accountRpc('profile_save', { p_username: fo.profile.username, p_name: fields.name, p_avatar: fields.avatar, p_col: fields.col, p_hcp: fields.hcp });
  } catch (e) { /* beim nächsten Mal */ }
}

// Nach jedem erfolgreichen Abgleich (aus js/account-sync.js): Profil aktuell halten, Freunde neu laden
function foAfterSync() {
  if (fo.profile === undefined) foRefresh(false);
  else foPublish().then(() => foRefresh(false));
}

// Abgemeldet oder Konto gelöscht: nichts mehr anzeigen (die Golffreunde bleiben)
function foReset() {
  Object.assign(fo, { profile: undefined, list: [], invites: [], results: null, q: '', busy: false, error: '', editName: false, loadedAt: 0, sent: {}, inviter: undefined });
  if (typeof rs !== 'undefined') { rs.inbox = []; rs.view = {}; }
}

function foIncomingCount() {
  const rounds = typeof rs !== 'undefined' ? rs.inbox.length : 0;
  const link = foPendingInvite() ? 1 : 0;
  return foReady() ? fo.list.filter(x => x.rel === 'incoming').length + fo.invites.length + rounds + link : link;
}

/* --- Einladungslink --- */

function foPendingInvite() {
  try { return foInviteFromSearch(`?${FO_INVITE_PARAM}=${localStorage.getItem(FO_INVITE_KEY) || ''}`); } catch (e) { return ''; }
}

function foClearInvite() {
  try { localStorage.removeItem(FO_INVITE_KEY); } catch (e) {}
  fo.inviter = undefined;
}

// Beim Start: Einladung aus der Adresse merken und die Adresse wieder sauber machen
function foCaptureInvite() {
  if (typeof location === 'undefined') return;
  const u = foInviteFromSearch(location.search);
  if (!u) return;
  try { localStorage.setItem(FO_INVITE_KEY, u); } catch (e) {}
  fo.inviter = undefined;
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  setTimeout(() => {
    showToast(`@${u} lädt dich als Golffreund ein – du findest die Einladung unter Golffreunde (Menü ⋮ → Profil).`, 6000);
    if (typeof updateMenuBadges === 'function') updateMenuBadges();
  }, 1200);
}
if (typeof window !== 'undefined') window.addEventListener('DOMContentLoaded', foCaptureInvite);

// Wer lädt ein? Einmal über die Suche nachschlagen (genauer Spielername)
async function foLookupInviter() {
  const u = foPendingInvite();
  if (!u || fo.inviter !== undefined || !foReady() || !fo.profile) return;
  fo.inviter = null;
  try {
    const res = await accountRpc('profile_search', { p_q: u });
    const hit = (Array.isArray(res) ? res : []).find(x => x.username === u) || null;
    if (!hit && fo.profile.username === u) { foClearInvite(); return; }
    if (hit && (foRelOf(hit.uid) || hit.rel) === 'accepted') {
      showToast(`Du bist mit ${hit.name || `@${hit.username}`} schon verbunden.`);
      foClearInvite();
    } else fo.inviter = hit || { username: u, missing: true };
  } catch (e) {
    fo.inviter = undefined;
    return;
  }
  foRerender();
}

async function foAcceptInvite() {
  const x = fo.inviter;
  if (!x || !x.uid) return;
  await foAction('request', x.uid);
  if (!fo.error) foClearInvite();
  foRerender();
}

function foDismissLinkInvite() {
  foClearInvite();
  foRerender();
  if (typeof updateMenuBadges === 'function') updateMenuBadges();
}

// Hinweis oben auf der Seite: wer dich eingeladen hat und was als Nächstes kommt
function foLinkInviteHtml() {
  const u = foPendingInvite();
  if (!u) return '';
  const no = `<button type="button" class="md-text-btn" onclick="foDismissLinkInvite()"><span>Nein danke</span></button>`;
  const box = (text, btn) => `<div class="cup-names-note fo-invite"><span>${text}</span><span class="fo-invite-btns">${btn}${no}</span></div>`;
  if (!foReady()) return box(`<b>@${escRound(u)}</b> lädt dich als Golffreund ein. Leg ein Konto an oder melde dich an – danach verbindest du dich mit einem Tipp.`, '');
  if (!fo.profile) return box(`<b>@${escRound(u)}</b> lädt dich als Golffreund ein. Wähle zuerst deinen Spielernamen, danach verbindest du dich mit einem Tipp.`, '');
  if (fo.inviter === undefined) { setTimeout(foLookupInviter, 0); return ''; }
  const x = fo.inviter;
  if (!x) return '';
  if (x.missing) return box(`Die Einladung von <b>@${escRound(u)}</b> passt zu keinem Spielernamen mehr – vielleicht hat er ihn geändert. Frag ihn nach dem neuen.`, '');
  const rel = foRelOf(x.uid) || x.rel;
  if (rel === 'outgoing') return box(`Anfrage an <b>${escRound(x.name || `@${x.username}`)}</b> ist verschickt – sobald er annimmt, seid ihr verbunden.`, '');
  const busy = fo.busy ? ' disabled' : '';
  return `<span class="md-today-label">Einladung per Link</span>${foPersonHtml(x, `<button type="button" class="md-filled-btn" onclick="foAcceptInvite()"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">person_add</span><span>${rel === 'incoming' ? 'Annehmen' : 'Verbinden'}</span></button>${no}`)}`;
}

// Eigenen Einladungslink teilen (Teilen-Menü, sonst kopieren)
async function foShareInvite() {
  if (!fo.profile) return;
  const link = foInviteLink(location.origin + location.pathname, fo.profile.username);
  const text = foInviteText(userProfile && userProfile.n, fo.profile.username, link);
  try {
    if (navigator.share) { await navigator.share({ title: 'Golf Pocket Trainer', text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); showToast('Einladung kopiert – schick sie per WhatsApp oder Mail.'); }
  catch (e) { showToast(link, 6000); }
}

/* --- Spielername --- */

async function foSaveUsername(event) {
  if (event) event.preventDefault();
  const el = document.getElementById('foUsername');
  const u = foCleanUsername(el ? el.value : '');
  const problem = foUsernameProblem(u);
  if (problem) { fo.error = problem; foRerender(); return; }
  fo.busy = true;
  fo.error = '';
  foRerender();
  try {
    const fields = foPublicFields(userProfile, userHcp);
    fo.profile = await accountRpc('profile_save', { p_username: u, p_name: fields.name || u, p_avatar: fields.avatar, p_col: fields.col, p_hcp: fields.hcp });
    fo.editName = false;
    showToast(`Du bist jetzt @${fo.profile.username} – Freunde finden dich unter diesem Namen.`);
  } catch (e) {
    fo.error = foErrorText(e);
  } finally {
    fo.busy = false;
    foRerender();
  }
}

function foEditUsername(open) {
  fo.editName = !!open;
  fo.error = '';
  foRerender();
}

async function foDeleteProfile() {
  if (!window.confirm('Spielernamen löschen?\n\nDu bist dann nicht mehr auffindbar, alle Freundschaften und Einladungen enden. Deine Golffreunde bleiben in der App, nur ohne Verknüpfung.')) return;
  fo.busy = true;
  foRerender();
  try {
    await accountRpc('profile_delete', {});
    fo.profile = null;
    fo.list = [];
    fo.invites = [];
    fo.results = null;
    fo.editName = false;
    foApplyLinks();
    showToast('Spielername gelöscht.');
  } catch (e) {
    fo.error = foErrorText(e);
  } finally {
    fo.busy = false;
    foRerender();
  }
}

/* --- Suche & Anfragen --- */

function foSearchInput(value) {
  fo.q = String(value || '');
  clearTimeout(fo.searchTimer);
  const q = foCleanUsername(fo.q);
  if (q.length < 2) { fo.results = null; foRenderResults(); return; }
  fo.searchTimer = setTimeout(async () => {
    try {
      const res = await accountRpc('profile_search', { p_q: q });
      if (foCleanUsername(fo.q) !== q) return;   // inzwischen weitergetippt
      fo.results = Array.isArray(res) ? res : [];
    } catch (e) {
      fo.results = [];
      fo.error = foErrorText(e);
    }
    foRenderResults();
  }, FO_SEARCH_DELAY_MS);
}

function foRenderResults() {
  const box = document.getElementById('foResults');
  if (box) box.innerHTML = foResultsHtml();
}

function foRelOf(uid) {
  const x = fo.list.find(y => y.uid === uid);
  return x ? x.rel : null;
}

async function foAction(kind, uid) {
  if (fo.busy) return;
  const who = fo.list.find(x => x.uid === uid) || (fo.results || []).find(x => x.uid === uid) || {};
  const label = who.name || (who.username ? `@${who.username}` : 'diese Person');
  if (kind === 'remove' && !window.confirm(`Freundschaft mit ${label} lösen?\n\nDer Golffreund bleibt in deiner Liste, nur Avatar und Handicap kommen nicht mehr automatisch.`)) return;
  if (kind === 'withdraw' && !window.confirm(`Anfrage an ${label} zurückziehen?`)) return;
  fo.busy = true;
  fo.error = '';
  foRerender();
  try {
    if (kind === 'request') {
      const rel = await accountRpc('friend_request', { p_uid: uid });
      showToast(rel === 'accepted' ? `Ihr seid jetzt befreundet: ${label}.` : `Anfrage an ${label} geschickt.`);
      fo.q = '';
      fo.results = null;
    } else if (kind === 'accept' || kind === 'decline') {
      await accountRpc('friend_respond', { p_uid: uid, p_accept: kind === 'accept' });
      showToast(kind === 'accept' ? `Ihr seid jetzt befreundet: ${label}.` : 'Anfrage abgelehnt.');
    } else {
      await accountRpc('friend_remove', { p_uid: uid });
      if (kind === 'remove') showToast(`Freundschaft mit ${label} gelöst.`);
    }
    fo.busy = false;
    await foRefresh(true);
    if (fo.results) fo.results = fo.results.map(r => ({ ...r, rel: foRelOf(r.uid) }));
  } catch (e) {
    fo.error = foErrorText(e);
  } finally {
    fo.busy = false;
    foRerender();
  }
}

// Golffreund entfernen (aus js/friends.js): Verknüpfte Freundschaft vorher online lösen
async function foRemoveLinkedFriend(f) {
  if (!f.uid) return true;
  if (!foReady()) {
    showToast('Melde dich an, um die Freundschaft auch online zu lösen – sonst kommt er beim nächsten Abgleich zurück.', 5000);
    return false;
  }
  try {
    await accountRpc('friend_remove', { p_uid: f.uid });
    fo.list = fo.list.filter(x => x.uid !== f.uid);
    return true;
  } catch (e) {
    showToast(foErrorText(e), 5000);
    return false;
  }
}

/* --- Cups --- */

function foAcceptedFriends() {
  return foReady() ? fo.list.filter(x => x.rel === 'accepted') : [];
}

async function foInviteToCup(uid) {
  const s = typeof loadCupState === 'function' ? loadCupState() : null;
  if (!s || !s.code) return;
  const who = fo.list.find(x => x.uid === uid) || {};
  try {
    await accountRpc('cup_invite', { p_uid: uid, p_code: s.code, p_name: s.name });
    fo.sent[`${s.code}:${uid}`] = true;
    showToast(`Einladung an ${who.name || who.username} geschickt.`);
  } catch (e) {
    showToast(foErrorText(e), 5000);
  }
  if (typeof cupRerender === 'function') cupRerender();
}

function foCupInviteHtml(s) {
  const friends = foAcceptedFriends();
  if (!s || !s.code || !friends.length) return '';
  return `<div class="fo-cup-invite">
    <span class="md-today-label">Golffreunde mit Konto einladen</span>
    <div class="sc-chips" style="justify-content: flex-start; flex-wrap: wrap;">
      ${friends.map(x => {
        const sent = fo.sent[`${s.code}:${x.uid}`];
        return `<button type="button" class="sc-chip${sent ? ' on' : ''}" style="flex: 0 1 auto; padding: 0 0.75rem;" ${sent ? 'disabled' : `onclick="foInviteToCup('${escRound(x.uid)}')"`}><span class="material-symbols-rounded">${sent ? 'check' : 'send'}</span>${escRound(x.name || x.username)}</button>`;
      }).join('')}
    </div>
  </div>`;
}

async function foJoinInvite(id) {
  const inv = fo.invites.find(i => i.id === id);
  if (!inv) return;
  const done = () => accountRpc('cup_invite_done', { p_id: id }).catch(() => {}).then(() => { fo.invites = fo.invites.filter(i => i.id !== id); foRerender(); });
  const known = loadCupStore().cups.find(c => c.code === inv.code);
  if (currentMainTab !== 'standings') switchMainTab('standings');
  if (known) {
    cupSwitch(inv.code);
    showToast(`Du bist schon im Cup „${known.name}“.`);
    done();
    return;
  }
  cupOpenForm('join');
  const input = document.getElementById('cupCode');
  if (input) input.value = inv.code;
  await cupSubmitForm();
  // Weiter geht es im Cup mit „Wer bist du?“ – die Einladung ist damit erledigt
  done();
}

async function foDismissInvite(id) {
  try { await accountRpc('cup_invite_done', { p_id: id }); } catch (e) { /* bleibt bis zum nächsten Mal */ }
  fo.invites = fo.invites.filter(i => i.id !== id);
  foRerender();
}

function foInvitesHtml() {
  if (!foReady() || !fo.invites.length) return '';
  return fo.invites.map(i => `<div class="cup-names-note fo-invite">
      <span class="material-symbols-rounded" aria-hidden="true">mail</span>
      <span><b>${escRound(i.from || i.username)}</b>${i.username ? ` (@${escRound(i.username)})` : ''} lädt dich in den Cup <b>„${escRound(i.cup)}“</b> ein.</span>
      <span class="fo-invite-btns">
        <button type="button" class="md-filled-btn" onclick="foJoinInvite('${escRound(i.id)}')"><span>Beitreten</span></button>
        <button type="button" class="md-text-btn" onclick="foDismissInvite('${escRound(i.id)}')"><span>Nein danke</span></button>
      </span>
    </div>`).join('');
}

/* --- Anzeige auf der Seite Golffreunde --- */

function foPersonHtml(x, actions) {
  const look = { n: x.name || x.username, av: friendAvatarKey(x.avatar), col: Number.isInteger(x.col) ? ((x.col % FRIEND_COLORS) + FRIEND_COLORS) % FRIEND_COLORS : friendDefaultCol(x.username) };
  return `<div class="fo-person">
    ${friendAvatarHtml(look, 'md')}
    <span class="fo-person-txt"><strong>${escRound(x.name || x.username)}</strong><span>@${escRound(x.username)}${typeof x.hcp === 'number' ? ` · HCP ${formatHcp(x.hcp)}` : ''}</span></span>
    <span class="fo-person-btns">${actions}</span>
  </div>`;
}

function foResultsHtml() {
  if (!fo.results) return '';
  if (!fo.results.length) return `<p class="sc-hint" style="margin: 0;">Niemand mit diesem Spielernamen. Frag deinen Freund nach seinem genauen Spielernamen.</p>`;
  const busy = fo.busy ? ' disabled' : '';
  return fo.results.map(x => {
    const rel = foRelOf(x.uid) || x.rel;
    const btn = rel === 'accepted' ? '<span class="fo-tag">Befreundet</span>'
      : rel === 'outgoing' ? '<span class="fo-tag">Angefragt</span>'
      : rel === 'incoming' ? `<button type="button" class="md-filled-btn" onclick="foAction('accept', '${escRound(x.uid)}')"${busy}><span>Annehmen</span></button>`
      : `<button type="button" class="md-filled-btn" onclick="foAction('request', '${escRound(x.uid)}')"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">person_add</span><span>Anfragen</span></button>`;
    return foPersonHtml(x, btn);
  }).join('');
}

function foCardHtml() {
  if (typeof accountConfigured !== 'function' || !accountConfigured()) return '';
  const head = (title) => `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">person_search</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Freunde mit Konto</span>
        <span class="md-today-title">${title}</span>
      </span>
    </div>`;
  if (!accountSignedIn()) {
    return `<article class="md-home-card">
    ${head('Freunde in der App finden')}
    ${foLinkInviteHtml()}
    <p class="sc-hint" style="margin: 0;">Mit einem Konto findest du Freunde über ihren Spielernamen. Avatar und Handicap deiner Golffreunde kommen dann automatisch, und du lädst sie mit einem Tipp in deine Cups ein.</p>
    <button type="button" class="md-tonal-btn" style="justify-content: center;" onclick="openMenuPage('data')"><span class="material-symbols-rounded" style="font-size: 18px;">login</span><span>Konto anlegen oder anmelden</span></button>
  </article>`;
  }
  if (fo.profile === undefined) {
    setTimeout(() => foRefresh(false), 0);
    return `<article class="md-home-card">${head('Lädt …')}${fo.error ? `<p class="sc-hint acc-error" style="margin: 0;">${escRound(fo.error)}</p>` : ''}</article>`;
  }
  const err = fo.error ? `<p class="sc-hint acc-error" role="alert" style="margin: 0;">${escRound(fo.error)}</p>` : '';
  const busy = fo.busy ? ' disabled' : '';
  if (!fo.profile || fo.editName) {
    const suggest = fo.profile ? fo.profile.username : foSuggestUsername(userProfile.n);
    return `<article class="md-home-card">
    ${head(fo.profile ? 'Spielernamen ändern' : 'Wähle deinen Spielernamen')}
    ${fo.profile ? '' : foLinkInviteHtml()}
    <p class="sc-hint" style="margin: 0;">Unter diesem Namen finden dich deine Freunde. Sie sehen deinen Namen aus dem Profil und deinen Avatar, nach dem Annehmen auch dein Handicap. Deine E-Mail sieht niemand, und eine Liste aller Nutzer gibt es nicht.</p>
    <form class="acc-form" onsubmit="foSaveUsername(event)" novalidate>
      <label class="acc-label" for="foUsername">Spielername (3–20 Zeichen: a–z, 0–9, Punkt, Unterstrich)</label>
      <div class="fo-at-wrap"><span aria-hidden="true">@</span><input id="foUsername" class="sc-input" type="text" maxlength="21" autocomplete="off" autocapitalize="off" spellcheck="false" value="${escRound(suggest || '')}" placeholder="z. B. peter.golf"></div>
      ${err}
      <div class="dm-backup-btns">
        <button type="submit" class="md-filled-btn" style="justify-content: center;"${busy}><span>${fo.busy ? 'Moment …' : 'Speichern'}</span></button>
        ${fo.profile ? '<button type="button" class="md-outlined-btn" style="justify-content: center;" onclick="foEditUsername(false)"><span>Abbrechen</span></button>' : ''}
      </div>
    </form>
  </article>`;
  }
  const incoming = fo.list.filter(x => x.rel === 'incoming');
  const outgoing = fo.list.filter(x => x.rel === 'outgoing');
  const accepted = fo.list.filter(x => x.rel === 'accepted');
  return `<article class="md-home-card">
    ${head(`Du bist @${escRound(fo.profile.username)}`)}
    ${foLinkInviteHtml()}
    ${foInvitesHtml()}
    ${typeof rsInboxHtml === 'function' ? rsInboxHtml() : ''}
    ${incoming.length ? `<span class="md-today-label">Anfragen an dich</span>
    ${incoming.map(x => foPersonHtml(x, `<button type="button" class="md-filled-btn" onclick="foAction('accept', '${escRound(x.uid)}')"${busy}><span>Annehmen</span></button>
      <button type="button" class="md-text-btn" onclick="foAction('decline', '${escRound(x.uid)}')"${busy}><span>Ablehnen</span></button>`)).join('')}` : ''}
    <button type="button" class="md-tonal-btn" style="justify-content: center;" onclick="foShareInvite()"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Freunde einladen</span></button>
    <p class="sc-hint" style="margin: 0;">Schick deinen Link per WhatsApp oder Mail. Wer ihn öffnet, verbindet sich mit einem Tipp mit dir – auch wenn er die App erst noch einrichtet.</p>
    <label class="acc-label" for="foSearch">Oder Freund suchen</label>
    <div class="fo-at-wrap"><span aria-hidden="true">@</span><input id="foSearch" class="sc-input" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Spielername deines Freundes" value="${escRound(fo.q)}" oninput="foSearchInput(this.value)"></div>
    <div id="foResults" class="fo-results">${foResultsHtml()}</div>
    ${err}
    ${outgoing.length ? `<span class="md-today-label">Warten auf Antwort</span>
    ${outgoing.map(x => foPersonHtml(x, `<button type="button" class="md-text-btn" onclick="foAction('withdraw', '${escRound(x.uid)}')"${busy}><span>Zurückziehen</span></button>`)).join('')}` : ''}
    <p class="sc-hint" style="margin: 0;">${accepted.length ? `${accepted.length} ${accepted.length === 1 ? 'Freund ist' : 'Freunde sind'} verbunden – bei ihnen steht unten ein <span class="material-symbols-rounded" style="font-size: 14px; vertical-align: -2px;">cloud_done</span>. Avatar und Handicap kommen aus ihrem Profil.` : 'Sobald jemand annimmt, erscheint er unten bei deinen Golffreunden – Avatar und Handicap kommen dann aus seinem Profil.'}</p>
    ${typeof rsSettingsHtml === 'function' ? rsSettingsHtml() : ''}
    ${typeof fsSettingsHtml === 'function' ? fsSettingsHtml() : ''}
    <p class="sc-hint" style="margin: 0;"><button type="button" class="cup-link" onclick="foEditUsername(true)">Spielernamen ändern</button> · <button type="button" class="cup-link" onclick="foDeleteProfile()">Nicht mehr auffindbar sein</button></p>
  </article>`;
}

// Für einen verknüpften Golffreund: Eintrag aus friends_list (oder null)
function foOnlineOf(f) {
  return f && f.uid && foReady() ? fo.list.find(x => x.uid === f.uid && x.rel === 'accepted') || null : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { foCleanUsername, foUsernameProblem, foSuggestUsername, foErrorText, foPublicFields, foProfileDiffers, foMergeFriends, foInviteLink, foInviteFromSearch, foInviteText };
}
