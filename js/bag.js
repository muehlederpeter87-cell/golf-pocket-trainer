/* Golf Pocket Trainer – Mein Bag (Schläger, Weiten, Lücken).
   Klassisches Skript (global), geladen vor js/app.js. */

const BAG_STARTER = ['driver', 'w3', 'h4', 'i5', 'i6', 'i7', 'i8', 'i9', 'pw', 'gw', 'sw', 'putter'];
const BAG_MAX_CLUBS = 14;   // Regel 4.1b
let myBag = [];             // { id, key, name, min, max }
let bagIsDefault = true;    // v4.57.0: Standard-Bag, bis du etwas änderst

// Standard-Bag: 12 typische Schläger mit Richtwerten für Durchschnitts-Amateure
function defaultBagClubs() {
  const stamp = Date.now().toString(36);
  return BAG_STARTER.map(k => { const c = bagCatalogOf(k); return { id: `${k}-${stamp}`, key: k, name: c.name, min: c.min, max: c.max }; });
}

// Jede Änderung macht aus dem Standard-Bag dein eigenes
function markBagCustomized() {
  bagIsDefault = false;
}

function bagCatalogOf(key) {
  return BAG_CATALOG.find(c => c.key === key) || null;
}

function sanitizeBag(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(c => {
    if (!isPlainObject(c) || typeof c.id !== 'string' || !/^[a-z0-9-]{1,30}$/.test(c.id) || out.some(x => x.id === c.id)) return;
    const cat = bagCatalogOf(c.key);
    const name = cleanCourseName(c.name).slice(0, 30) || (cat ? cat.name : '');
    if (!name) return;
    let min = sanitizeRoundInt(c.min, 0, 400);
    let max = sanitizeRoundInt(c.max, 0, 400);
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    out.push({ id: c.id, key: cat ? cat.key : 'custom', name, min, max });
  });
  return out.slice(0, 30);
}

// Sortierung: Katalog-Reihenfolge, eigene Schläger nach Weite einsortiert
function sortedBag() {
  const order = (c) => {
    const i = BAG_CATALOG.findIndex(x => x.key === c.key);
    if (i >= 0) return i;
    // eigener Schläger: vor dem ersten Katalog-Schläger mit kleinerer Weite
    const ref = c.max ?? c.min;
    if (ref === null) return BAG_CATALOG.length - 1.5;
    const j = BAG_CATALOG.findIndex(x => x.max !== null && x.max < ref);
    return (j < 0 ? BAG_CATALOG.length - 1 : j) - 0.5;
  };
  return [...myBag].sort((a, b) => order(a) - order(b));
}

function addBagClub(key) {
  const cat = bagCatalogOf(key);
  if (!cat || myBag.some(c => c.key === key)) return;
  myBag.push({ id: `${key}-${Date.now().toString(36)}`, key, name: cat.name, min: cat.min, max: cat.max });
  markBagCustomized();
  savePersistedState();
  if (myBag.length === BAG_MAX_CLUBS + 1) showToast('Achtung: Mehr als 14 Schläger sind im Turnier nicht erlaubt (Regel 4.1b).', 4500);
  renderBagView();
  updateMenuBadges();
}

function addCustomBagClub() {
  const input = document.getElementById('bagCustomName');
  const name = cleanCourseName(input ? input.value : '').slice(0, 30);
  if (!name) { showToast('Gib einen Namen für den Schläger ein, z. B. „Driving Iron“.'); return; }
  myBag.push({ id: `custom-${Date.now().toString(36)}`, key: 'custom', name, min: null, max: null });
  markBagCustomized();
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast(`${name} hinzugefügt – trag jetzt die Weite ein.`);
}

function removeBagClub(id) {
  const c = myBag.find(x => x.id === id);
  if (!c) return;
  myBag = myBag.filter(x => x !== c);
  markBagCustomized();
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast(`${c.name} aus dem Bag entfernt.`);
}

function fillStarterBag() {
  if (myBag.length) return;
  myBag = defaultBagClubs();
  bagIsDefault = true;
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast('Standard-Bag angelegt – passe Schläger und Weiten an dein Bag an.', 4000);
}

function resetBagToDefault() {
  if (!bagIsDefault && !window.confirm('Dein Bag auf das Standard-Bag (12 Schläger mit Richtwerten) zurücksetzen?\n\nDeine eingetragenen Schläger und Weiten gehen dabei verloren. Gespielte Runden bleiben unverändert.')) return;
  myBag = defaultBagClubs();
  bagIsDefault = true;
  savePersistedState();
  renderBagView();
  updateMenuBadges();
  showToast('Standard-Bag wiederhergestellt.', 2400);
}

function acceptDefaultBag() {
  markBagCustomized();
  savePersistedState();
  renderBagView();
  showToast('Bag übernommen – du kannst es jederzeit weiter anpassen.', 3000);
}

function clearBag() {
  if (!myBag.length || !window.confirm('Alle Schläger aus deinem Bag entfernen?')) return;
  myBag = [];
  markBagCustomized();
  savePersistedState();
  renderBagView();
  updateMenuBadges();
}

function updateBagDistance(id, field, value) {
  const c = myBag.find(x => x.id === id);
  if (!c) return;
  const n = value === '' ? null : Math.round(Number(value));
  c[field] = Number.isFinite(n) && n >= 0 && n <= 400 ? n : null;
  markBagCustomized();
  if (c.min !== null && c.max !== null && c.min > c.max) {
    if (field === 'min') c.max = c.min; else c.min = c.max;
    const other = document.getElementById(`bag-${field === 'min' ? 'max' : 'min'}-${id}`);
    if (other) other.value = field === 'min' ? c.max : c.min;
  }
  savePersistedState();
  renderBagChart();
  renderBagFinder();
}

function bagGapsAndOverlaps(list) {
  const withDist = list.filter(c => c.min !== null && c.max !== null && c.max > 0).sort((a, b) => b.max - a.max);
  const notes = [];
  for (let i = 0; i < withDist.length - 1; i++) {
    const a = withDist[i], b = withDist[i + 1];
    const gap = a.min - b.max;
    if (gap >= 15) notes.push({ type: 'gap', text: `Lücke von ${gap} m zwischen ${a.name} (ab ${a.min} m) und ${b.name} (bis ${b.max} m).` });
  }
  for (let i = 0; i < withDist.length - 1; i++) {
    const a = withDist[i], b = withDist[i + 1];
    if (a.max - b.max <= 3 && Math.abs(a.min - b.min) <= 3) notes.push({ type: 'overlap', text: `${a.name} und ${b.name} gehen fast gleich weit – einer davon ist eventuell überflüssig.` });
  }
  return notes;
}

function renderBagChart() {
  const el = document.getElementById('bagChart');
  if (!el) return;
  const list = sortedBag().filter(c => c.min !== null || c.max !== null);
  if (!list.length) { el.innerHTML = '<p class="sc-hint">Trag bei deinen Schlägern die Weiten ein – dann siehst du hier deine Distanz-Abstufung.</p>'; return; }
  const top = Math.max(50, ...list.map(c => c.max ?? c.min ?? 0));
  const scale = Math.ceil(top / 50) * 50;
  const notes = bagGapsAndOverlaps(list);
  el.innerHTML = `
    <div class="bag-chart" role="img" aria-label="Weiten deiner Schläger">
      ${list.map(c => {
        const lo = c.min ?? c.max, hi = c.max ?? c.min;
        const left = (lo / scale) * 100, width = Math.max(1.5, ((hi - lo) / scale) * 100);
        return `<div class="bag-bar-row">
          <span class="bag-bar-name">${escRound(c.name)}</span>
          <span class="bag-bar-track"><i style="left: ${left}%; width: ${width}%;"></i></span>
          <span class="bag-bar-val">${lo === hi ? lo : `${lo}–${hi}`} m</span>
        </div>`;
      }).join('')}
      <div class="bag-bar-row bag-axis"><span></span><span class="bag-bar-track bag-axis-track">${[0, 0.5, 1].map(f => `<b style="left: ${f * 100}%;">${Math.round(scale * f)} m</b>`).join('')}</span><span></span></div>
    </div>
    ${notes.map(n => `<div class="md-chal-note"><span class="material-symbols-rounded">${n.type === 'gap' ? 'straighten' : 'compare_arrows'}</span><span>${escRound(n.text)}</span></div>`).join('')}`;
}

function renderBagFinder() {
  const out = document.getElementById('bagFinderResult');
  const input = document.getElementById('bagFinderInput');
  if (!out || !input) return;
  const d = Math.round(Number(input.value));
  if (!input.value || !Number.isFinite(d) || d <= 0) { out.innerHTML = ''; return; }
  const list = sortedBag().filter(c => c.min !== null && c.max !== null && c.max > 0);
  if (!list.length) { out.innerHTML = '<span class="sc-hint">Trag zuerst die Weiten deiner Schläger ein.</span>'; return; }
  const fits = list.filter(c => d >= c.min && d <= c.max);
  let text;
  if (fits.length) {
    text = fits.length === 1 ? `<strong>${escRound(fits[0].name)}</strong> passt für ${d} m.` : `Für ${d} m passen: <strong>${fits.map(c => escRound(c.name)).join(' oder ')}</strong> – bei Gegenwind oder bergauf den längeren nehmen.`;
  } else {
    const nearest = [...list].sort((a, b) => Math.min(Math.abs(d - a.min), Math.abs(d - a.max)) - Math.min(Math.abs(d - b.min), Math.abs(d - b.max)))[0];
    const longest = list.reduce((a, b) => (b.max > a.max ? b : a));
    text = d > longest.max
      ? `${d} m ist weiter als dein längster Schläger (${escRound(longest.name)}, bis ${longest.max} m) – lieber vorlegen.`
      : `Kein Schläger deckt genau ${d} m ab. Am nächsten liegt <strong>${escRound(nearest.name)}</strong> (${nearest.min}–${nearest.max} m) – mit kürzerem oder vollerem Schwung.`;
  }
  out.innerHTML = `<div class="md-chal-note"><span class="material-symbols-rounded">sports_golf</span><span>${text}</span></div>`;
}

function renderBagView() {
  const root = document.getElementById('bagRoot');
  if (!root) return;
  const list = sortedBag();
  const count = list.length;
  const available = BAG_CATALOG.filter(c => !myBag.some(b => b.key === c.key));
  const groups = [...new Set(available.map(c => c.group))];
  const over = count > BAG_MAX_CLUBS;

  root.innerHTML = `
  <article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">backpack</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${bagIsDefault ? 'Standard-Bag' : 'Mein Bag'} · ${count} von ${BAG_MAX_CLUBS} Schlägern</span>
        <span class="md-today-title">${count ? (over ? `${count - BAG_MAX_CLUBS} Schläger zu viel für ein Turnier` : 'Deine Schläger und wie weit du sie schlägst') : 'Stell dein Bag zusammen'}</span>
      </span>
    </div>
    <div class="md-mini-bar"><i style="width: ${Math.min(100, (count / BAG_MAX_CLUBS) * 100)}%;${over ? ' background-color: var(--md-sys-color-error);' : ''}"></i></div>
    ${over ? '<div class="md-chal-note" style="color: var(--md-sys-color-error);"><span class="material-symbols-rounded" style="color: inherit;">warning</span><span>Regel 4.1b: Höchstens 14 Schläger. Jeder weitere kostet 2 Strafschläge pro Loch (max. 4 pro Runde).</span></div>' : ''}
    ${bagIsDefault && count ? `<div class="bag-default-note">
      <span class="material-symbols-rounded" aria-hidden="true">tune</span>
      <div>
        <strong>Das ist ein Standard-Bag</strong>
        <span>12 typische Schläger mit Richtwerten für Durchschnitts-Amateure. Mach es zu deinem: unten Schläger entfernen oder hinzufügen und deine echten Weiten eintragen – jede Änderung wird sofort gespeichert.</span>
        <button type="button" class="md-tonal-btn" onclick="acceptDefaultBag()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Passt so – übernehmen</span></button>
      </div>
    </div>` : ''}
    ${count ? '' : `<button type="button" class="md-filled-btn" style="width: 100%; height: 3rem;" onclick="fillStarterBag()"><span class="material-symbols-rounded" style="font-size: 18px;">auto_awesome</span><span>Standard-Set vorschlagen (12 Schläger)</span></button>
      <p class="sc-hint">Oder wähle unten einzeln die Schläger aus, die in deinem Bag sind.</p>`}
  </article>

  ${count ? `
  <div class="md-home-section">Schläger &amp; Weiten (Carry in Metern, von – bis)</div>
  <div class="md-home-stack" style="gap: 0.4rem;">
    ${list.map(c => {
      const isPutter = c.key === 'putter';
      const input = (field) => `<span class="bag-input-wrap"><input id="bag-${field}-${c.id}" class="sc-input" type="number" inputmode="numeric" min="0" max="400" placeholder="–" aria-label="${escRound(c.name)}: Weite ${field === 'min' ? 'von' : 'bis'} in Metern" value="${c[field] ?? ''}" onchange="updateBagDistance('${c.id}', '${field}', this.value)" /><span>m</span></span>`;
      return `<div class="bag-club">
        <strong class="bag-club-name">${escRound(c.name)}</strong>
        ${isPutter ? '<span class="sc-hint bag-club-putter">keine Weite nötig</span>' : `<span class="bag-range">${input('min')}<span class="bag-range-dash" aria-hidden="true">–</span>${input('max')}</span>`}
        <button type="button" class="md-icon-btn" style="width: 2.4rem; height: 2.4rem;" aria-label="${escRound(c.name)} entfernen" onclick="removeBagClub('${c.id}')"><span class="material-symbols-rounded" style="font-size: 20px;">delete</span></button>
      </div>`;
    }).join('')}
  </div>

  <div class="md-home-section">Deine Distanz-Abstufung</div>
  <article class="md-home-card">
    <div id="bagChart"></div>
  </article>

  ${measuredShotsHtml()}

  ${(() => { const done = finishedRounds(); const html = clubApproachHtml(done, `aus ${done.length} ${done.length === 1 ? 'Runde' : 'Runden'}`); return html ? `<div class="md-home-section">Genauigkeit ins Grün</div><article class="md-home-card">${html}</article>` : ''; })()}

  <div class="md-home-section">Welcher Schläger?</div>
  <article class="md-home-card">
    <label class="sc-field">Entfernung zum Ziel
      <span class="bag-input-wrap"><input id="bagFinderInput" class="sc-input" type="number" inputmode="numeric" min="1" max="400" placeholder="z. B. 135" oninput="renderBagFinder()" /><span>m</span></span>
    </label>
    <div id="bagFinderResult"></div>
  </article>` : ''}

  <div class="md-home-section">Schläger hinzufügen</div>
  <article class="md-home-card">
    ${groups.map(g => `<div style="display: flex; flex-direction: column; gap: 0.35rem;">
      <span class="md-today-label">${g}</span>
      <div class="sc-chips" style="justify-content: flex-start;">
        ${available.filter(c => c.group === g).map(c => `<button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.75rem;" onclick="addBagClub('${c.key}')"><span class="material-symbols-rounded">add</span>${c.name}</button>`).join('')}
      </div>
    </div>`).join('')}
    <div style="display: flex; flex-direction: column; gap: 0.35rem;">
      <span class="md-today-label">Eigener Schläger</span>
      <div style="display: flex; gap: 0.45rem;">
        <input id="bagCustomName" class="sc-input" type="text" maxlength="30" placeholder="z. B. Driving Iron, 46° Wedge" onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomBagClub();}" />
        <button type="button" class="md-tonal-btn" style="height: 44px; flex-shrink: 0;" onclick="addCustomBagClub()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Hinzufügen</span></button>
      </div>
    </div>
  </article>

  <p class="sc-hint">Die vorgeschlagenen Weiten sind Richtwerte für Durchschnitts-Amateure (Carry, ohne Ausrollen). Am besten misst du deine echten Weiten auf der Range oder dem Platz und trägst sie hier ein.</p>
  <div class="md-home-btns" style="flex-wrap: wrap; justify-content: flex-start;">
    ${bagIsDefault ? '' : '<button type="button" class="md-text-btn" style="flex: 0 0 auto;" onclick="resetBagToDefault()"><span class="material-symbols-rounded" style="font-size: 18px;">restart_alt</span><span>Auf Standard-Bag zurücksetzen</span></button>'}
    ${count ? '<button type="button" class="md-text-btn" style="flex: 0 0 auto; color: var(--md-sys-color-error);" onclick="clearBag()"><span class="material-symbols-rounded" style="font-size: 18px;">delete_sweep</span><span>Bag leeren</span></button>' : ''}
  </div>`;
  renderBagChart();
}
