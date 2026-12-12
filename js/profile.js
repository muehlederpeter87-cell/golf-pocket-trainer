/* Golf Pocket Trainer – Mein Profil (v4.81.0).
   Ein lokales Profil pro Gerät: Name, Heimatclub und -platz, Abschlag, Wertung, Spielhand, Ziel-Handicap.
   Der Handicap-Index bleibt in userHcp (js/hcp.js). Alles liegt nur auf dem Gerät und ist im Backup.
   Klassisches Skript (global), geladen vor js/app.js. Die reinen Funktionen oben sind getestet. */

// Golfer-Avatare (js/avatars.js); in Node für die Tests per require
const pfAvatarKeys = (typeof module !== 'undefined' && module.exports) ? require('./avatars.js').GOLFER_AVATAR_KEYS : GOLFER_AVATAR_KEYS;

const PROFILE_TEES = [['weiss', 'Weiß', '#F4F4F4'], ['gelb', 'Gelb', '#F2C200'], ['blau', 'Blau', '#2D6BD6'], ['rot', 'Rot', '#D23B3B']];
const PROFILE_COLORS = ['#146C38', '#2F6FED', '#C2410C', '#7C3AED', '#0E7490', '#B45309'];

/* ---------- Reine Funktionen (ohne DOM, getestet) ---------- */

function profileCleanText(v, max) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function emptyProfile() {
  return { n: '', club: '', home: '', tee: 'gelb', g: 'm', hand: 'r', goal: null, col: 0, av: '', since: '', skip: false };
}

function sanitizeProfile(raw) {
  const p = emptyProfile();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return p;
  p.n = profileCleanText(raw.n, 24);
  p.club = profileCleanText(raw.club, 60);
  p.home = profileCleanText(raw.home, 60);
  if (PROFILE_TEES.some(t => t[0] === raw.tee)) p.tee = raw.tee;
  if (raw.g === 'w') p.g = 'w';
  if (raw.hand === 'l') p.hand = 'l';
  const goal = Number(raw.goal);
  if (raw.goal !== null && raw.goal !== '' && Number.isFinite(goal) && goal >= -10 && goal <= 54) p.goal = Math.round(goal * 10) / 10;
  if (Number.isInteger(raw.col) && raw.col >= 0 && raw.col < PROFILE_COLORS.length) p.col = raw.col;
  if (pfAvatarKeys.includes(raw.av)) p.av = raw.av;
  if (typeof raw.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.since)) p.since = raw.since;
  p.skip = raw.skip === true;
  return p;
}

// „Anna Maria Huber“ → „AH“, „peter“ → „PE“
function profileInitials(name) {
  const parts = profileCleanText(name, 24).split(' ').filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function profileFirstName(name) {
  return profileCleanText(name, 24).split(' ')[0] || '';
}

// Begrüßung nach Tageszeit (Stunde 0–23)
function profileGreeting(hour) {
  if (hour < 5) return 'Gute Nacht';
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Hallo';
  return 'Guten Abend';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sanitizeProfile, emptyProfile, profileInitials, profileFirstName, profileGreeting, PROFILE_TEES };
}

/* ---------- App-Teil ---------- */

let userProfile = emptyProfile();

function hasProfile() {
  return !!userProfile.n;
}

// Name für Bild und Text zum Teilen; in der App selbst bleibt es „Ich“
function myShareName() {
  return profileFirstName(userProfile.n) || 'Ich';
}

function saveProfile() {
  if (userProfile.n && !userProfile.since) userProfile.since = localDateKey();
  savePersistedState();
  renderProfileHeader();
}

function setProfileField(field, value) {
  const before = userProfile.n;
  if (field === 'n') userProfile.n = profileCleanText(value, 24);
  else if (field === 'club' || field === 'home') userProfile[field] = profileCleanText(value, 60);
  else if (field === 'tee' && PROFILE_TEES.some(t => t[0] === value)) userProfile.tee = value;
  else if (field === 'g') userProfile.g = value === 'w' ? 'w' : 'm';
  else if (field === 'hand') userProfile.hand = value === 'l' ? 'l' : 'r';
  else if (field === 'col') userProfile.col = Math.max(0, Math.min(PROFILE_COLORS.length - 1, Number(value) || 0));
  else if (field === 'av') userProfile.av = pfAvatarKeys.includes(value) ? value : '';
  else if (field === 'goal') {
    const raw = String(value || '').trim();
    const h = parseHcpInput(raw);
    if (raw && h === null) { showToast('Ziel-Handicap zwischen +10 und 54 eingeben – oder leer lassen.', 2800); renderProfileView(); return; }
    userProfile.goal = h;
  } else return;
  saveProfile();
  if (!before && userProfile.n) showToast(`Willkommen, ${profileFirstName(userProfile.n)}! Dein Profil ist gespeichert.`, 3200);
  // Textfelder nicht neu zeichnen, damit der Fokus beim Weitertippen bleibt
  if (!['n', 'club', 'home'].includes(field) || !before !== !userProfile.n) renderProfileView();
  else renderProfileHero();
}

// Heimatplatz: Auswahlliste mit allen Plätzen (v4.137.0); fehlt in den Node-Tests ohne rounds.js
if (typeof COMBO_SOURCES !== 'undefined') COMBO_SOURCES.pfHomeInput = {
  options: () => courseComboOptions(),
  pick: (name) => setProfileField('home', name)
};

function setProfileHcp(value) {
  if (setUserHcp(value) !== false) { renderProfileView(); renderProfileHeader(); }
  else renderProfileView();
}

function skipProfileSetup(event) {
  if (event) event.stopPropagation();
  userProfile.skip = true;
  savePersistedState();
  renderTodayProfileCard();
  showToast('Alles klar – dein Profil findest du jederzeit im Menü ⋮.', 3000);
}

function openProfile() {
  closeToolsDropdown();
  switchMainTab('profile');
}

function resetProfile() {
  if (!hasProfile()) return;
  if (!window.confirm('Profil löschen?\n\nName, Heimatclub, Heimatplatz und Einstellungen werden entfernt. Deine Runden, Trainings und dein Handicap bleiben erhalten.')) return;
  userProfile = { ...emptyProfile(), skip: true };
  savePersistedState();
  renderProfileHeader();
  renderProfileView();
  showToast('Profil gelöscht.');
}

/* ---------- Darstellung ---------- */

// Inhalt des runden Profilbilds: Golfer-Avatar, sonst Initialen, sonst ein Personen-Symbol
function profileAvatarInner(av, name) {
  if (av) return golferAvatarHtml(av);
  const ini = profileInitials(name);
  return ini ? escRound(ini) : '<span class="material-symbols-rounded">person</span>';
}

function profileAvatarHtml(size) {
  return `<span class="pf-avatar ${size || ''} ${userProfile.av ? 'has-img' : ''}" style="--pf-col: ${PROFILE_COLORS[userProfile.col]};" aria-hidden="true">${profileAvatarInner(userProfile.av, userProfile.n)}</span>`;
}

// Kopfzeile: Avatar-Knopf und Begrüßung statt Untertitel
function renderProfileHeader() {
  const btn = document.getElementById('profileBtn');
  if (btn) {
    btn.innerHTML = profileAvatarHtml();
    const label = hasProfile() ? `Mein Profil: ${userProfile.n}` : 'Profil anlegen';
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }
  const sub = document.getElementById('brandSub');
  if (sub) {
    if (hasProfile()) {
      const hcp = typeof userHcp === 'number' ? ` · HCP ${formatHcp(userHcp)}` : '';
      sub.textContent = `${profileGreeting(new Date().getHours())}, ${profileFirstName(userProfile.n)}${hcp}`;
    } else sub.textContent = 'Dein Trainings- & Platzbegleiter';
  }
  const mb = document.getElementById('dropdownProfileBadge');
  if (mb) mb.textContent = hasProfile() ? profileInitials(userProfile.n) : 'Neu';
}

// Heute: einmaliger Hinweis, solange kein Profil angelegt ist
function renderTodayProfileCard() {
  const card = document.getElementById('todayProfileCard');
  if (!card) return;
  const show = !hasProfile() && !userProfile.skip;
  card.classList.toggle('hidden', !show);
  card.innerHTML = show ? `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">person_add</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Mein Profil</span>
        <span class="md-today-title">Leg dein Profil an</span>
      </span>
      <button type="button" class="md-icon-btn" aria-label="Nicht jetzt" title="Nicht jetzt" onclick="skipProfileSetup(event)"><span class="material-symbols-rounded">close</span></button>
    </div>` : '';
}

function profileStats() {
  const rounds = finishedRounds();
  const best = rounds.filter(r => r.holes === 18 && r.h.every(x => x.s !== null))
    .map(r => r.h.reduce((a, x) => a + x.s, 0)).sort((a, b) => a - b)[0];
  const { currentLvl } = computeGamificationState();
  return { rounds: rounds.length, days: allTrainingDays().size, best: best ?? null, level: currentLvl };
}

function profileGoalHtml() {
  if (userProfile.goal === null) return '';
  if (typeof userHcp !== 'number') return `<div class="pf-goal"><span class="material-symbols-rounded" aria-hidden="true">flag</span>Ziel: HCP ${formatHcp(userProfile.goal)} – trag deinen aktuellen Handicap-Index ein, dann siehst du, wie weit es noch ist.</div>`;
  const diff = Math.round((userHcp - userProfile.goal) * 10) / 10;
  const eta = diff > 0 && typeof hcpForecastShort === 'function' ? hcpForecastShort() : '';
  const txt = diff <= 0 ? 'Ziel erreicht – Zeit für ein neues! 🎉' : `noch ${formatDec(diff, 1)} ${diff === 1 ? 'Schlag' : 'Schläge'} bis zum Ziel${eta ? `, ${eta}` : ''}`;
  return `<div class="pf-goal ${diff <= 0 ? 'reached' : ''}"><span class="material-symbols-rounded" aria-hidden="true">flag</span>Ziel: HCP ${formatHcp(userProfile.goal)} · ${txt}</div>`;
}

function renderProfileHero() {
  const el = document.getElementById('profileHero');
  if (!el) return;
  const st = profileStats();
  const since = userProfile.since ? userProfile.since.split('-').reverse().join('.') : '';
  const tee = PROFILE_TEES.find(t => t[0] === userProfile.tee);
  el.innerHTML = `
    <div class="pf-hero-top">
      ${profileAvatarHtml('lg')}
      <div class="pf-hero-text">
        <strong>${hasProfile() ? escRound(userProfile.n) : 'Dein Profil'}</strong>
        <span>${[userProfile.club, userProfile.home && userProfile.home !== userProfile.club ? `⛳ ${userProfile.home}` : ''].filter(Boolean).map(escRound).join(' · ') || (hasProfile() ? 'Heimatclub noch nicht eingetragen' : 'Trag unten deinen Namen ein')}</span>
        <span class="pf-tags">
          <span class="pf-tag">HCP ${typeof userHcp === 'number' ? formatHcp(userHcp) : userHcp === 'none' ? '–' : '?'}</span>
          <span class="pf-tag"><i style="background: ${tee[2]};"></i>${tee[1]}</span>
          <span class="pf-tag">${userProfile.g === 'w' ? 'Damen' : 'Herren'}</span>
          <span class="pf-tag">${userProfile.hand === 'l' ? 'Linkshänder' : 'Rechtshänder'}</span>
        </span>
      </div>
    </div>
    ${profileGoalHtml()}
    <div class="pf-stats">
      <div><b>${st.rounds}</b><span>Runden</span></div>
      <div><b>${st.days}</b><span>Trainingstage</span></div>
      <div><b>${st.best ?? '–'}</b><span>Beste 18 Loch</span></div>
    </div>
    ${since ? `<div class="pf-since">Dabei seit ${since}</div>` : ''}`;
}

// Level & Erfolge (v4.91.0): Karte im Profil, öffnet die Level-Seite
function profileLevelHtml() {
  const { currentLvl, nextLvl, xpRemaining, progressPct, totalXp } = computeGamificationState();
  return `<button type="button" class="md-home-card md-level-pill pf-level" onclick="switchMainTab('progress')">
    <span class="material-symbols-rounded filled" aria-hidden="true">military_tech</span>
    <span class="md-level-pill-text">
      <span class="md-level-pill-title">Level ${currentLvl.level} · ${escRound(currentLvl.name)}</span>
      <span class="md-mini-bar"><i style="width: ${progressPct}%;"></i></span>
      <span class="md-level-pill-sub">${nextLvl ? `${totalXp} XP · noch ${xpRemaining} XP bis Level ${nextLvl.level}` : `${totalXp} XP · höchstes Level erreicht`}</span>
    </span>
    <span class="material-symbols-rounded" style="color: var(--md-sys-color-on-surface-variant);" aria-hidden="true">chevron_right</span>
  </button>`;
}

function renderProfileView() {
  const root = document.getElementById('profileRoot');
  if (!root) return;
  const p = userProfile;
  const chip = (field, val, label, on, extra = '') => `<button type="button" role="radio" class="sc-chip ${on ? 'on' : ''}" aria-checked="${on}" onclick="setProfileField('${field}', '${val}')">${extra}${label}</button>`;
  root.innerHTML = `
  <article id="profileHero" class="md-home-card pf-hero"></article>
  ${profileLevelHtml()}

  <div class="md-home-section">Über dich</div>
  <article class="md-home-card pf-form">
    <label class="cal-field"><span>Name</span><input class="sc-input" type="text" maxlength="24" autocomplete="name" placeholder="Vor- und Nachname" value="${escRound(p.n)}" onchange="setProfileField('n', this.value)" /></label>
    <label class="cal-field"><span>Heimatclub</span><input class="sc-input" type="text" maxlength="60" placeholder="z. B. Golfclub am See" value="${escRound(p.club)}" onchange="setProfileField('club', this.value)" /></label>
    <div class="cal-field"><label for="pfHomeInput">Heimatplatz</label>${comboFieldHtml('pfHomeInput', { value: p.home, placeholder: 'Wird bei neuen Runden vorgeschlagen', label: 'Platzliste', onchange: "setProfileField('home', this.value)" })}</div>
    <div class="cal-form-row">
      <label class="cal-field"><span>Handicap-Index</span><input class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 18,4" value="${typeof userHcp === 'number' ? formatHcp(userHcp) : ''}" onchange="setProfileHcp(this.value)" /></label>
      <label class="cal-field"><span>Ziel-Handicap</span><input class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 12" value="${p.goal === null ? '' : formatHcp(p.goal)}" onchange="setProfileField('goal', this.value)" /></label>
    </div>
  </article>

  <div class="md-home-section">Auf dem Platz</div>
  <article class="md-home-card pf-form">
    <div class="cal-field"><span>Abschlag</span>
      <div class="sc-chips" role="radiogroup" aria-label="Abschlag">${PROFILE_TEES.map(([k, label, color]) => chip('tee', k, label, p.tee === k, `<span class="sc-tee-dot" style="background: ${color};"></span>`)).join('')}</div>
    </div>
    <div class="cal-field"><span>Wertung (Course Rating)</span>
      <div class="sc-chips" role="radiogroup" aria-label="Wertung">${chip('g', 'm', 'Herren', p.g === 'm')}${chip('g', 'w', 'Damen', p.g === 'w')}</div>
    </div>
    <div class="cal-field"><span>Spielhand</span>
      <div class="sc-chips" role="radiogroup" aria-label="Spielhand">${chip('hand', 'r', 'Rechtshänder', p.hand === 'r')}${chip('hand', 'l', 'Linkshänder', p.hand === 'l')}</div>
    </div>
    <p class="sc-hint" style="margin: 0;">Wird bei neuen Runden vorausgefüllt.</p>
  </article>

  <div class="md-home-section">Profilbild</div>
  <article class="md-home-card pf-form">
    <div class="cal-field"><span>Bild</span>
      <div class="pf-avatars" role="radiogroup" aria-label="Profilbild">
        <button type="button" role="radio" class="pf-avatar-pick ${!p.av ? 'on' : ''}" aria-checked="${!p.av}" aria-label="Initialen" title="Initialen" onclick="setProfileField('av', '')">
          <span class="pf-avatar" style="--pf-col: ${PROFILE_COLORS[p.col]};">${profileAvatarInner('', p.n)}</span>
        </button>
        ${GOLFER_AVATARS.map(a => `<button type="button" role="radio" class="pf-avatar-pick ${p.av === a.key ? 'on' : ''}" aria-checked="${p.av === a.key}" aria-label="${a.label}" title="${a.label}" onclick="setProfileField('av', '${a.key}')">
          <span class="pf-avatar has-img">${golferAvatarHtml(a.key)}</span>
        </button>`).join('')}
      </div>
    </div>
    ${p.av ? '' : `<div class="cal-field"><span>Hintergrund</span>
      <div class="pf-colors" role="radiogroup" aria-label="Hintergrundfarbe">
        ${PROFILE_COLORS.map((c, i) => `<button type="button" role="radio" class="pf-color ${i === p.col ? 'on' : ''}" style="--pf-col: ${c};" aria-checked="${i === p.col}" aria-label="Farbe ${i + 1}" onclick="setProfileField('col', ${i})">${profileInitials(p.n) ? escRound(profileInitials(p.n)) : ''}</button>`).join('')}
      </div>
    </div>`}
  </article>

  <p class="sc-hint" style="margin: 0 0.2rem;">Bleibt auf diesem Gerät. Beim Teilen steht dein Vorname statt „Ich“.</p>
  ${hasProfile() ? '<button type="button" class="md-text-btn md-text-btn-quiet" style="align-self: center;" onclick="resetProfile()">Profil löschen</button>' : ''}`;
  renderProfileHero();
}
