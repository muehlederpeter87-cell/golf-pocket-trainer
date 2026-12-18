/* Golf Pocket Trainer – Handicap-Index (Eingabe, Anzeige, aus Runden übernehmen).
   Klassisches Skript (global), geladen vor js/app.js. */

// Neuester Handicap-Index aus den Runden (z. B. aus Hole19 übernommen)
function latestRoundHcp() {
  const r = finishedRounds().find(x => typeof x.hi === 'number');
  return r ? { hi: r.hi, date: r.date } : null;
}

function adoptRoundHcp(event) {
  if (event) event.stopPropagation();
  const h = latestRoundHcp();
  if (!h) return;
  userHcp = h.hi;
  challengePromoOffset = 0;
  savePersistedState();
  showToast(`Handicap ${formatHcp(h.hi)} übernommen – Vorschläge und Spielvorgabe passen sich an.`, 3500);
  renderTodayShortcuts();
}

// Handicap ist freiwillig: null = nicht angegeben, 'none' = noch kein Handicap, Zahl = Handicap-Index (Plus-HCP negativ)
let userHcp = null;

function sanitizeHcp(v) {
  if (v === 'none') return 'none';
  const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
  return Number.isFinite(n) && n >= -10 && n <= 54 ? Math.round(n * 10) / 10 : null;
}

function formatHcp(h) {
  if (h === 'none') return 'noch keins';
  if (typeof h !== 'number') return '';
  const abs = Math.abs(h).toFixed(1).replace('.', ',');
  return h < 0 ? `+${abs}` : abs;
}

function setUserHcp(value) {
  const raw = String(value || '').trim().replace(',', '.');
  if (raw === '') { userHcp = null; }
  else {
    // „+2,3“ = Plus-Handicap
    const n = raw.startsWith('+') ? -Number(raw.slice(1)) : Number(raw);
    const h = sanitizeHcp(n);
    if (h === null) { showToast('Bitte ein Handicap zwischen +10 und 54 eingeben.', 2800); renderChallenge40View(); return false; }
    userHcp = h;
  }
  challengePromoOffset = 0;
  savePersistedState();
  refreshHcpViews();
  return true;
}

function setUserHcpNone() {
  userHcp = userHcp === 'none' ? null : 'none';
  challengePromoOffset = 0;
  savePersistedState();
  refreshHcpViews();
}

/* Handicap direkt bei „Dein Spiel“ und auf der Runden-Seite eintragen (v4.53.0) */
let hcpEditorOpen = false;

function refreshHcpViews() {
  renderProfileHeader();
  if (currentMainTab === 'challenge') renderChallenge40View();
  renderTodayShortcuts();
  if (currentMainTab === 'rounds') renderRoundsView();
  if (currentMainTab === 'performance' && typeof renderPerformanceOverview === 'function') renderPerformanceOverview();
}

function hcpRowHtml() {
  const val = typeof userHcp === 'number' ? formatHcp(userHcp) : userHcp === 'none' ? 'noch keins' : null;
  return `<button type="button" class="md-hcp-row" onclick="openHcpEditor(event)">
    <span class="material-symbols-rounded" aria-hidden="true">tune</span>
    <span>Handicap-Index: <strong>${val ?? 'nicht angegeben'}</strong></span>
    <span class="md-hcp-row-action">${val ? 'Ändern' : 'Eintragen'}</span>
  </button>`;
}

function hcpEditorHtml() {
  const val = typeof userHcp === 'number' ? formatHcp(userHcp) : '';
  return `<div class="md-hcp-edit" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()">
    <label class="sc-field">Dein Handicap-Index
      <input id="hcpQuickInput" class="sc-input" type="text" inputmode="decimal" placeholder="z. B. 28,4 · Plus-HCP: +1,2" value="${val}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveHcpEditor();} else if(event.key==='Escape'){closeHcpEditor();}" />
    </label>
    <div class="md-hcp-edit-btns">
      <button type="button" class="md-filled-btn" onclick="saveHcpEditor()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Speichern</span></button>
      <button type="button" class="md-filter-chip ${userHcp === 'none' ? 'selected' : ''}" onclick="hcpEditorOpen = false; setUserHcpNone()">Noch kein Handicap</button>
      <button type="button" class="md-text-btn" onclick="closeHcpEditor()">Abbrechen</button>
    </div>
    <p class="sc-hint">Für Challenges und neue Runden. Leer lassen = keine Angabe.</p>
  </div>`;
}

function openHcpEditor(ev) {
  if (ev) ev.stopPropagation();
  hcpEditorOpen = true;
  refreshHcpViews();
  const inputs = [...document.querySelectorAll('#hcpQuickInput')].filter(el => el.offsetParent !== null);
  if (inputs[0]) { inputs[0].focus(); inputs[0].select(); }
}

function closeHcpEditor() {
  hcpEditorOpen = false;
  refreshHcpViews();
}

function saveHcpEditor() {
  const inputs = [...document.querySelectorAll('#hcpQuickInput')].filter(el => el.offsetParent !== null);
  const value = inputs[0] ? inputs[0].value : '';
  hcpEditorOpen = false;
  if (!setUserHcp(value)) { hcpEditorOpen = true; refreshHcpViews(); return; }
  showToast(typeof userHcp === 'number' ? `Handicap ${formatHcp(userHcp)} gespeichert.` : 'Handicap entfernt.', 2400);
}
