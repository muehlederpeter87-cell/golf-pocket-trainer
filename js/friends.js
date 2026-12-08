/* Golf Pocket Trainer – Golffreunde (v4.76.0).
   Feste Mitspieler mit Handicap-Index, beim Rundenstart mit einem Tipp auswählbar.
   Klassisches Skript (global), geladen vor js/app.js. */

const FRIENDS_MAX = 30;
let golfFriends = [];   // { id, n, hi }

function sanitizeFriends(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(f => {
    if (!isPlainObject(f) || typeof f.id !== 'string' || !/^f[a-z0-9]{1,24}$/.test(f.id) || out.some(x => x.id === f.id)) return;
    const n = typeof f.n === 'string' ? f.n.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
    if (!n || out.some(x => x.n.toLowerCase() === n.toLowerCase())) return;
    const hi = typeof f.hi === 'number' ? sanitizeHcp(f.hi) : null;
    out.push({ id: f.id, n, hi: typeof hi === 'number' ? hi : null });
  });
  return out.slice(0, FRIENDS_MAX);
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
  const f = { id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, n, hi: typeof hi === 'number' ? hi : null };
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

function removeFriend(id) {
  const f = golfFriends.find(x => x.id === id);
  if (!f) return;
  if (!window.confirm(`${f.n} aus deinen Golffreunden entfernen?\n\nGespielte Runden mit ${f.n} bleiben erhalten.`)) return;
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

function renderFriendsView() {
  const root = document.getElementById('friendsRoot');
  if (!root) return;
  const list = sortedFriends();
  const recent = recentPartners().filter(x => !friendByName(x.n));
  root.innerHTML = `
  <article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">group</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Golffreunde · ${list.length}</span>
        <span class="md-today-title">${list.length ? 'Deine festen Mitspieler' : 'Leg deine Golffreunde an'}</span>
      </span>
    </div>
    <p class="sc-hint" style="margin: 0;">Beim Start einer Runde wählst du sie mit einem Tipp aus – mit ihrem Handicap-Index rechnet die App Spielvorgabe und Stableford.</p>
    ${list.length ? `<div class="md-home-stack" style="gap: 0.4rem;">
      ${list.map(f => {
        const info = friendRoundInfo(f.n);
        return `<div class="friend-row">
          <div class="friend-who"><strong>${escRound(f.n)}</strong><span>${info.count ? `${info.count} ${info.count === 1 ? 'Runde' : 'Runden'} zusammen · zuletzt ${formatRoundDate(info.last)}` : 'noch keine Runde zusammen'}</span></div>
          <input class="sc-input friend-hi" type="text" inputmode="decimal" placeholder="HCP" aria-label="Handicap-Index ${escRound(f.n)}" value="${typeof f.hi === 'number' ? formatHcp(f.hi) : ''}" onchange="updateFriendHcp('${f.id}', this.value)" />
          <button type="button" class="md-icon-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(f.n)} entfernen" onclick="removeFriend('${f.id}')"><span class="material-symbols-rounded" style="font-size: 20px;">delete</span></button>
        </div>`;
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
    <p class="sc-hint" style="margin: 0;">Plus-Handicap mit „+“, z. B. +1,2. Ohne Handicap zählt für diesen Spieler nur das Brutto. Alles bleibt auf deinem Gerät.</p>
  </article>`;
}
