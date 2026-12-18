/* Golf Pocket Trainer – Golffreunde (v4.76.0).
   Feste Mitspieler mit Handicap-Index, beim Rundenstart mit einem Tipp auswählbar.
   Klassisches Skript (global), geladen vor js/app.js. */

const FRIENDS_MAX = 30;
let golfFriends = [];   // { id, n, hi, av, col, uid?, un? } – uid/un: verknüpftes Konto (v4.177.0, js/friends-online.js)

// Avatar je Golffreund (v4.98.0): Golfer-Avatar (av) oder Initialen, Hintergrund col = Index in PROFILE_COLORS
const FRIEND_COLORS = 6;
function friendAvatarKeys() {
  if (typeof GOLFER_AVATAR_KEYS !== 'undefined') return GOLFER_AVATAR_KEYS;
  return (typeof module !== 'undefined' && module.exports) ? require('./avatars.js').GOLFER_AVATAR_KEYS : [];
}
// Gespeicherter Avatar → gültiger Schlüssel; entfernte Avatare bekommen ihren Ersatz (v4.235.0)
function friendAvatarKey(key) {
  if (typeof golferAvatarKey === 'function') return golferAvatarKey(key);
  return (typeof module !== 'undefined' && module.exports) ? require('./avatars.js').golferAvatarKey(key) : '';
}

// Feste, aber je Name unterschiedliche Startfarbe – damit nicht alle Freunde gleich aussehen
function friendDefaultCol(name) {
  let h = 0;
  for (const ch of String(name || '').toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % FRIEND_COLORS;
}

function newFriend(n, hi) {
  return { id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, n, hi: typeof hi === 'number' ? hi : null, av: '', col: friendDefaultCol(n) };
}

function sanitizeFriends(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(f => {
    if (!isPlainObject(f) || typeof f.id !== 'string' || !/^f[a-z0-9]{1,24}$/.test(f.id) || out.some(x => x.id === f.id)) return;
    const n = typeof f.n === 'string' ? f.n.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
    if (!n || out.some(x => x.n.toLowerCase() === n.toLowerCase())) return;
    const hi = typeof f.hi === 'number' ? sanitizeHcp(f.hi) : null;
    const av = friendAvatarKey(f.av);
    const col = Number.isInteger(f.col) && f.col >= 0 && f.col < FRIEND_COLORS ? f.col : friendDefaultCol(n);
    const item = { id: f.id, n, hi: typeof hi === 'number' ? hi : null, av, col };
    // Verknüpftes Konto (v4.177.0): uid aus Supabase, un = Spielername
    if (typeof f.uid === 'string' && /^[0-9a-f-]{36}$/i.test(f.uid) && !out.some(x => x.uid === f.uid)) {
      item.uid = f.uid.toLowerCase();
      if (typeof f.un === 'string' && /^[a-z0-9][a-z0-9_.]{2,19}$/.test(f.un)) item.un = f.un;
    }
    out.push(item);
  });
  return out.slice(0, FRIENDS_MAX);
}

/* Zusammenführen (v4.189.0): Ein Freund mit Konto wurde als eigener Golffreund angelegt, weil er bei dir
   anders heißt („Max Huber“ aus seinem Profil, bei dir „Maxi“). keepId = dein bisheriger Golffreund (Name und
   Runden bleiben), dropId = der verbundene Eintrag. Die Verbindung (uid, Spielername, Bild, Farbe, Handicap)
   wandert zu keep, Mitspieler mit dem Namen von drop heißen in den Runden danach wie keep.
   Pur: liefert { friends, rounds, renamed } oder null, wenn es nicht passt. */
function friendMergeInto(friends, rounds, keepId, dropId) {
  const keep = (friends || []).find(f => f.id === keepId);
  const drop = (friends || []).find(f => f.id === dropId);
  if (!keep || !drop || keep === drop || keep.uid || !drop.uid) return null;
  const merged = { ...keep, uid: drop.uid };
  if (drop.un) merged.un = drop.un;
  merged.av = drop.av || '';
  merged.col = drop.col;
  if (typeof drop.hi === 'number') merged.hi = drop.hi;
  const from = drop.n.toLowerCase();
  const to = keep.n.toLowerCase();
  let renamed = 0;
  const outRounds = (rounds || []).map(r => {
    if (!r || !Array.isArray(r.pl)) return r;
    const names = r.pl.map(p => String(p && p.n || '').toLowerCase());
    // Stehen beide in derselben Runde, sind es offenbar zwei Personen – dann nichts umbenennen
    if (!names.includes(from) || names.includes(to)) return r;
    renamed++;
    return { ...r, pl: r.pl.map(p => (String(p && p.n || '').toLowerCase() === from ? { ...p, n: keep.n } : p)) };
  });
  return {
    friends: friends.filter(f => f !== drop).map(f => (f === keep ? merged : f)),
    rounds: outRounds,
    renamed
  };
}

function sortedFriends() {
  return [...golfFriends].sort((a, b) => a.n.localeCompare(b.n, 'de'));
}

function friendByName(name) {
  const k = String(name || '').trim().toLowerCase();
  return k ? golfFriends.find(f => f.n.toLowerCase() === k) || null : null;
}

// Gibt den neuen Freund zurück oder null (mit Hinweis)
function createFriend(name, hi) {
  const n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (!n) { showToast('Bitte einen Namen eingeben.'); return null; }
  if (friendByName(n)) { showToast(`${n} ist schon in deiner Liste.`); return null; }
  if (golfFriends.length >= FRIENDS_MAX) { showToast(`Höchstens ${FRIENDS_MAX} Golffreunde.`); return null; }
  const f = newFriend(n, hi);
  golfFriends.push(f);
  savePersistedState();
  updateMenuBadges();
  return f;
}

function addFriendFromForm() {
  const nameEl = document.getElementById('friendNewName');
  const hiEl = document.getElementById('friendNewHi');
  const hiRaw = hiEl ? hiEl.value : '';
  const hi = parseHcpInput(hiRaw);
  if (hiRaw.trim() && hi === null) { showToast('Handicap zwischen +10 und 54 eingeben – oder leer lassen.', 2800); return; }
  const f = createFriend(nameEl ? nameEl.value : '', hi);
  if (!f) return;
  renderFriendsView();
  showToast(`${f.n} gespeichert – beim Rundenstart mit einem Tipp auswählbar.`);
  const again = document.getElementById('friendNewName');
  if (again) again.focus();
}

function adoptRecentAsFriend(i) {
  const p = recentPartners().filter(x => !friendByName(x.n))[i];
  if (!p) return;
  if (createFriend(p.n, p.hi)) renderFriendsView();
}

function updateFriendHcp(id, value) {
  const f = golfFriends.find(x => x.id === id);
  if (!f) return;
  const raw = String(value || '').trim();
  const hi = parseHcpInput(raw);
  if (raw && hi === null) { showToast('Handicap zwischen +10 und 54 eingeben – oder leer lassen.', 2800); renderFriendsView(); return; }
  f.hi = hi;
  savePersistedState();
  showToast(`${f.n}: ${hi === null ? 'kein Handicap' : `HCP ${formatHcp(hi)}`}`);
}

async function removeFriend(id) {
  const f = golfFriends.find(x => x.id === id);
  if (!f) return;
  if (!window.confirm(`${f.n} aus deinen Golffreunden entfernen?\n\nGespielte Runden mit ${f.n} bleiben erhalten.${f.uid ? `\nDie Freundschaft mit @${f.un || f.n} in der App wird dabei auch gelöst.` : ''}`)) return;
  // Verknüpfter Freund: erst online lösen, sonst käme er beim nächsten Abgleich zurück
  if (f.uid && typeof foRemoveLinkedFriend === 'function' && !(await foRemoveLinkedFriend(f))) return;
  golfFriends = golfFriends.filter(x => x !== f);
  savePersistedState();
  updateMenuBadges();
  renderFriendsView();
}

// Wie oft und wann zuletzt mit jemandem gespielt (aus den Runden)
function friendRoundInfo(name) {
  const k = name.toLowerCase();
  const rounds = (typeof playedRounds === 'function' ? playedRounds() : finishedRounds()).filter(r => (r.pl || []).some(p => p.n.toLowerCase() === k));
  return { count: rounds.length, last: rounds[0] ? rounds[0].date : null };
}

// Rundes Bild eines Golffreunds; size: '' (2rem), 'xs' (Chips) oder 'md' (Liste)
function friendAvatarHtml(f, size) {
  const cols = typeof PROFILE_COLORS !== 'undefined' ? PROFILE_COLORS : ['#146C38'];
  return `<span class="pf-avatar ${size || ''} ${f.av ? 'has-img' : ''}" style="--pf-col: ${cols[f.col] || cols[0]};" aria-hidden="true">${profileAvatarInner(f.av, f.n)}</span>`;
}

// Für Mitspieler auf der Scorekarte: Bild des Golffreunds, sonst Initialen in fester Farbe
function partnerAvatarHtml(name, size) {
  return friendAvatarHtml(friendByName(name) || { n: name, av: '', col: friendDefaultCol(name) }, size);
}

let friendPickId = null;   // Golffreund, dessen Bildauswahl offen ist

// Freunde mit Konto (uid): Bild und Farbe kommen aus ihrem Profil, keine eigene Auswahl (v4.184.0)
function friendLookLocked(f) {
  return !!(f && f.uid);
}

function toggleFriendPicker(id) {
  if (friendLookLocked(golfFriends.find(x => x.id === id))) return;
  friendPickId = friendPickId === id ? null : id;
  renderFriendsView();
}

function setFriendLook(id, field, value) {
  const f = golfFriends.find(x => x.id === id);
  if (!f || friendLookLocked(f)) return;
  if (field === 'av') f.av = friendAvatarKeys().includes(value) ? value : '';
  else if (field === 'col') f.col = Math.max(0, Math.min(FRIEND_COLORS - 1, Number(value) || 0));
  savePersistedState();
  renderFriendsView();
}

function friendPickerHtml(f) {
  const pick = (av, label, inner, img) => `<button type="button" role="radio" class="pf-avatar-pick ${f.av === av ? 'on' : ''}" aria-checked="${f.av === av}" aria-label="${label}" title="${label}" onclick="setFriendLook('${f.id}', 'av', '${av}')">
      <span class="pf-avatar ${img ? 'has-img' : ''}" style="--pf-col: ${PROFILE_COLORS[f.col]};">${inner}</span></button>`;
  return `<div class="friend-pick">
    <div class="cal-field"><span>Bild für ${escRound(f.n)}</span>
      <div class="pf-avatars" role="radiogroup" aria-label="Bild für ${escRound(f.n)}">
        ${pick('', 'Initialen', profileAvatarInner('', f.n), false)}
        ${GOLFER_AVATARS.map(a => pick(a.key, a.label, golferAvatarHtml(a.key), true)).join('')}
      </div>
    </div>
    ${f.av ? '' : `<div class="cal-field"><span>Hintergrund</span>
      <div class="pf-colors" role="radiogroup" aria-label="Hintergrundfarbe für ${escRound(f.n)}">
        ${PROFILE_COLORS.map((c, i) => `<button type="button" role="radio" class="pf-color ${i === f.col ? 'on' : ''}" style="--pf-col: ${c};" aria-checked="${i === f.col}" aria-label="Farbe ${i + 1}" onclick="setFriendLook('${f.id}', 'col', ${i})">${profileAvatarInner('', f.n)}</button>`).join('')}
      </div>
    </div>`}
    <button type="button" class="md-text-btn" style="align-self: flex-end;" onclick="toggleFriendPicker('${f.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Fertig</span></button>
  </div>`;
}

// Bilanz je Golffreund (v4.88.0): aufgeklappter Freund
let friendOpenId = null;

function toggleFriendRecord(id) {
  friendOpenId = friendOpenId === id ? null : id;
  renderFriendsView();
}

const FRIEND_RES = { w: 'Sieg', h: 'Geteilt', l: 'Niederlage' };

function friendRecTxt(x) {
  return `${x.w}–${x.h}–${x.l}`;
}

// Kurzzeile unter dem Namen: Bilanz im laufenden (bzw. letzten) Jahr
function friendRecordLine(fr) {
  const y = fr.years[0];
  if (!y) return '';
  const parts = [];
  if (y.vs.w + y.vs.h + y.vs.l) parts.push(`Duell ${friendRecTxt(y.vs)}`);
  if (y.with.w + y.with.h + y.with.l) parts.push(`im Team ${friendRecTxt(y.with)}`);
  return `${y.year}: ${parts.join(' · ')}`;
}

function friendRecordDetailHtml(f, fr) {
  if (!fr.games.length) return `<div class="friend-rec"><p class="sc-hint" style="margin: 0;">Noch kein gewertetes Spiel mit ${escRound(f.n)}.</p></div>`;
  const sum = (x) => x.w + x.h + x.l;
  const cell = (x) => sum(x) ? `<b>${friendRecTxt(x)}</b>` : '–';
  const rows = [...fr.years, ...(fr.years.length > 1 ? [{ year: 'Gesamt', vs: fr.total.vs, with: fr.total.with }] : [])];
  const shown = fr.games.slice(0, 12);
  return `<div class="friend-rec">
    <div class="sc-table-wrap"><table class="sc-table sc-lb">
      <tr><th style="text-align: left;">Jahr</th><th title="Du gegen ${escRound(f.n)}: Siege – geteilt – Niederlagen">Gegeneinander</th><th title="Im selben Team">Zusammen</th></tr>
      ${rows.map(y => `<tr${y.year === 'Gesamt' ? ' class="me"' : ''}><td style="text-align: left;">${y.year}</td><td>${cell(y.vs)}</td><td>${cell(y.with)}</td></tr>`).join('')}
    </table></div>
    <div class="md-today-label">Gemeinsame Spiele${fr.games.length > shown.length ? ` (letzte ${shown.length} von ${fr.games.length})` : ''}</div>
    <div class="friend-games">
      ${shown.map(g => `<button type="button" class="friend-game" onclick="openFriendGameRound('${g.id}')">
        <span class="friend-game-res ${g.res}">${g.res === 'w' ? 'S' : g.res === 'h' ? 'U' : 'N'}</span>
        <span class="friend-game-txt"><strong>${escRound(g.course || 'Runde')}</strong><span>${formatRoundDate(g.date)} · ${escRound(g.label)}${g.together ? ' · zusammen' : ''} · ${FRIEND_RES[g.res]}</span></span>
        <span class="material-symbols-rounded" style="font-size: 18px; color: var(--md-sys-color-on-surface-variant);">chevron_right</span>
      </button>`).join('')}
    </div>
    <p class="sc-hint" style="margin: 0;">S–U–N aus deiner Sicht.</p>
  </div>`;
}

// Für einen verbundenen Golffreund: „Schon unter anderem Namen da?“ – nur, wenn es Golffreunde ohne Konto gibt
function friendMergeHtml(f) {
  if (!f.uid) return '';
  const others = sortedFriends().filter(g => !g.uid && g.id !== f.id);
  if (!others.length) return '';
  return `<div class="friend-rec friend-merge">
    <label class="md-today-label" for="friendMerge-${f.id}">Hast du ${escRound(f.n)} schon unter anderem Namen?</label>
    <div class="friend-merge-row">
      <select id="friendMerge-${f.id}" class="sc-input">
        <option value="">Wählen …</option>
        ${others.map(g => `<option value="${g.id}">${escRound(g.n)}</option>`).join('')}
      </select>
      <button type="button" class="md-tonal-btn" onclick="mergeFriendFromForm('${f.id}')"><span>Zusammenführen</span></button>
    </div>
    <p class="sc-hint" style="margin: 0;">Dann bleibt es ein Golffreund: mit deinem Namen und euren Runden, verbunden mit dem Konto von @${escRound(f.un || f.n)}.</p>
  </div>`;
}

function mergeFriendFromForm(dropId) {
  const keepId = document.getElementById(`friendMerge-${dropId}`)?.value;
  const drop = golfFriends.find(x => x.id === dropId);
  const keep = golfFriends.find(x => x.id === keepId);
  if (!drop || !keep) { showToast('Bitte zuerst einen Golffreund wählen.'); return; }
  if (!window.confirm(`${drop.n} und ${keep.n} sind dieselbe Person?\n\nEs bleibt „${keep.n}“ mit euren Runden, verbunden mit dem Konto von @${drop.un || drop.n}. Mitspieler „${drop.n}“ in deinen Runden heißen danach „${keep.n}“.`)) return;
  const res = friendMergeInto(golfFriends, scoredRounds, keepId, dropId);
  if (!res) { showToast('Das lässt sich nicht zusammenführen.'); return; }
  golfFriends = sanitizeFriends(res.friends);
  scoredRounds = res.rounds;
  friendOpenId = keepId;
  savePersistedState();
  if (typeof cupAfterRoundChange === 'function') cupAfterRoundChange();
  updateMenuBadges();
  renderFriendsView();
  showToast(`Zusammengeführt: ${keep.n} ist jetzt mit @${drop.un || drop.n} verbunden.`);
}

function openFriendGameRound(id) {
  if (typeof switchMainTab === 'function') switchMainTab('roundlog');
  setRoundsMode('detail', id);
}

function renderFriendsView() {
  const root = document.getElementById('friendsRoot');
  if (!root) return;
  const list = sortedFriends();
  const recent = recentPartners().filter(x => !friendByName(x.n));
  if (typeof foRefresh === 'function') setTimeout(() => foRefresh(false), 0);
  root.innerHTML = `
  ${typeof fsDashboardHtml === 'function' ? fsDashboardHtml() : ''}
  ${typeof foCardHtml === 'function' ? foCardHtml() : ''}
  <article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">group</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Golffreunde · ${list.length}</span>
        <span class="md-today-title">${list.length ? 'Deine festen Mitspieler' : 'Leg deine Golffreunde an'}</span>
      </span>
    </div>
    <p class="sc-hint" style="margin: 0;">Tipp aufs Bild wählt einen Avatar – bei Freunden mit Konto kommt er aus ihrem Profil. Tipp auf den Namen zeigt eure Bilanz.</p>
    ${list.length ? `<div class="md-home-stack" style="gap: 0.4rem;">
      ${list.map(f => {
        const info = friendRoundInfo(f.n);
        const fr = friendRecord(typeof playedRounds === 'function' ? playedRounds() : finishedRounds(), f.n);
        const recLine = friendRecordLine(fr);
        const open = friendOpenId === f.id;
        const locked = friendLookLocked(f);
        const picking = !locked && friendPickId === f.id;
        const online = typeof foOnlineOf === 'function' ? foOnlineOf(f) : null;
        const ready = typeof foReady === 'function' && foReady();
        const listLoaded = typeof fo !== 'undefined' && fo.profile !== undefined;
        // Handicap aus dem Profil des Freundes – auch solange die Freundesliste noch lädt, damit nichts überschrieben wird
        const hiFromAccount = !!(f.uid && ready && (online ? typeof online.hcp === 'number' : !listLoaded));
        return `<div class="friend-item${open || picking ? ' open' : ''}"><div class="friend-row">
          ${locked ? `<span class="friend-av" title="Bild aus dem Profil von ${escRound(f.n)}">${friendAvatarHtml(f, 'md')}</span>` : `<button type="button" class="friend-av" aria-expanded="${picking}" aria-label="Bild für ${escRound(f.n)} wählen" title="Bild wählen" onclick="toggleFriendPicker('${f.id}')">${friendAvatarHtml(f, 'md')}</button>`}
          <button type="button" class="friend-who" aria-expanded="${open}" onclick="toggleFriendRecord('${f.id}')"><strong>${escRound(f.n)}${f.uid && ready ? ` <span class="material-symbols-rounded fo-linked" title="Mit Konto verbunden" aria-label="mit Konto verbunden">cloud_done</span>` : ''}</strong>${f.un ? `<span>@${escRound(f.un)}</span>` : ''}<span>${info.count ? `${info.count} ${info.count === 1 ? 'Runde' : 'Runden'} zusammen · zuletzt ${formatRoundDate(info.last)}` : 'noch keine Runde zusammen'}</span>${recLine ? `<span class="friend-recline"><span class="material-symbols-rounded" style="font-size: 14px; vertical-align: -2px;">emoji_events</span> ${recLine}</span>` : ''}${typeof fsFriendLineHtml === 'function' ? fsFriendLineHtml(f) : ''}</button>
          <input class="sc-input friend-hi" type="text" inputmode="decimal" placeholder="HCP" aria-label="Handicap-Index ${escRound(f.n)}" value="${typeof f.hi === 'number' ? formatHcp(f.hi) : ''}" onchange="updateFriendHcp('${f.id}', this.value)"${hiFromAccount ? ' disabled title="Kommt aus dem Profil deines Freundes"' : ''} />
          <button type="button" class="md-icon-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(f.n)} entfernen" onclick="removeFriend('${f.id}')"><span class="material-symbols-rounded" style="font-size: 20px;">delete</span></button>
        </div>${picking ? friendPickerHtml(f) : ''}${open ? friendRecordDetailHtml(f, fr) : ''}${open ? friendMergeHtml(f) : ''}${open && f.uid && typeof fsFriendDetailHtml === 'function' && fsFriendDetailHtml(f) ? `<div class="friend-rec">${fsFriendDetailHtml(f)}</div>` : ''}${open && f.uid && typeof rsFriendRoundsHtml === 'function' ? `<div class="friend-rec">${rsFriendRoundsHtml(f)}</div>` : ''}</div>`;
      }).join('')}
    </div>` : ''}
  </article>

  <div class="md-home-section">Golffreund hinzufügen</div>
  <article class="md-home-card">
    <div class="sc-pl-row" style="margin-top: 0;" onkeydown="if(event.key==='Enter'){event.preventDefault();addFriendFromForm();}">
      <input id="friendNewName" class="sc-input sc-pl-name" type="text" maxlength="24" autocomplete="off" placeholder="Name" aria-label="Name" />
      <input id="friendNewHi" class="sc-input sc-pl-hi" type="text" inputmode="decimal" placeholder="HCP-Index" aria-label="Handicap-Index" />
      <button type="button" class="sc-pl-del" style="background-color: var(--md-sys-color-primary); color: var(--md-sys-color-on-primary);" aria-label="Hinzufügen" onclick="addFriendFromForm()"><span class="material-symbols-rounded">add</span></button>
    </div>
    ${recent.length ? `<span class="md-today-label">Aus deinen Runden übernehmen</span>
    <div class="sc-chips" style="justify-content: flex-start; flex-wrap: wrap;">
      ${recent.map((p, i) => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="adoptRecentAsFriend(${i})"><span class="material-symbols-rounded">add</span>${escRound(p.n)}${typeof p.hi === 'number' ? ` · ${formatHcp(p.hi)}` : ''}</button>`).join('')}
    </div>` : ''}
    <p class="sc-hint" style="margin: 0;">Plus-Handicap mit „+“, z. B. +1,2.${typeof foReady === 'function' && foReady() ? ' Hat dein Freund die App? Dann such ihn oben über seinen Spielernamen – Bild und Handicap kommen danach von selbst.' : ''}</p>
  </article>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sanitizeFriends, friendDefaultCol, friendMergeInto };
}
