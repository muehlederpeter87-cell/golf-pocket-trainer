/* Golf Pocket Trainer – Setup-Check vor dem ersten Ball (v4.150.0).
   Vier kurze Punkte (Griff, Ausrichtung, Ballposition, Routine), abhakbar im Aufwärm-Block des
   Trainingsplans auf der Range und auf der Warm-up-Seite. Ersetzt die frühere Range-Checkliste im Menü.
   Gilt nur für heute und bringt keine eigenen XP: er ist Teil des Trainings.
   Klassisches Skript (global), geladen vor js/app.js. Die reinen Funktionen oben sind getestet. */

const setupItems = (typeof module !== 'undefined' && module.exports) ? null : SETUP_CHECK_ITEMS;

/* ---------- Reine Funktionen (ohne DOM, getestet) ---------- */

// Gespeicherter Stand { d: 'YYYY-MM-DD', ids: [] } → abgehakte Punkte von heute
function setupCheckIdsFor(stored, today, validIds) {
  if (!stored || typeof stored !== 'object' || stored.d !== today || !Array.isArray(stored.ids)) return [];
  return [...new Set(stored.ids.filter(id => validIds.includes(id)))];
}

// Text für Rechts- oder Linkshänder
function setupCheckText(text, hand) {
  const lead = hand === 'l' ? 'recht' : 'link';
  return String(text).replace(/\{lead\}/g, lead);
}

// Auf der Range sinnvoll, nicht zuhause, im Fitnessstudio oder nur am Übungsgrün
function setupCheckFitsPlace(placeKey) {
  return placeKey === 'range' || placeKey === 'both';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { setupCheckIdsFor, setupCheckText, setupCheckFitsPlace };
}

/* ---------- App-Teil ---------- */

const SETUP_CHECK_KEY = 'gpg_setup_check';

function setupCheckDone() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(SETUP_CHECK_KEY) || 'null'); } catch (e) { stored = null; }
  return new Set(setupCheckIdsFor(stored, localDateKey(), setupItems.map(x => x.id)));
}

function toggleSetupCheck(id, ev) {
  if (ev) ev.stopPropagation();
  const done = setupCheckDone();
  if (done.has(id)) done.delete(id); else done.add(id);
  try { localStorage.setItem(SETUP_CHECK_KEY, JSON.stringify({ d: localDateKey(), ids: [...done] })); } catch (e) { /* ignorieren */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
  if (done.size === setupItems.length) showToast('Setup-Check erledigt – jetzt den ersten vollen Schlag. ⛳', 2600);
  if (typeof renderDailyCheckinCard === 'function') renderDailyCheckinCard();
  renderWarmupSetupCheck();
}

// compact: im Trainingsplan (ohne Kartenrahmen)
function setupCheckHtml(compact) {
  const done = setupCheckDone();
  const hand = typeof userProfile !== 'undefined' ? userProfile.hand : 'r';
  const n = setupItems.filter(x => done.has(x.id)).length;
  // Im Trainingsplan ist wenig Platz: Erklärung nur beim nächsten offenen Punkt
  const nextId = (setupItems.find(x => !done.has(x.id)) || {}).id;
  return `<div class="setup-check ${compact ? 'compact' : ''}" onclick="event.stopPropagation()">
      <div class="setup-check-head">
        <span class="material-symbols-rounded" aria-hidden="true">checklist</span>
        <strong>${compact ? "Setup-Check" : "Setup-Check vor dem ersten Ball"}</strong>
        <span class="setup-check-count ${n === setupItems.length ? 'all' : ''}">${n}/${setupItems.length}</span>
      </div>
      <ul class="setup-check-list">${setupItems.map(x => {
        const on = done.has(x.id);
        return `<li><button type="button" class="setup-check-item ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" onclick="toggleSetupCheck('${x.id}', event)">
          <span class="material-symbols-rounded ${on ? 'filled' : ''}" aria-hidden="true">${on ? 'check_circle' : 'radio_button_unchecked'}</span>
          <span><strong>${x.label}</strong>${!compact || x.id === nextId ? `<small>${setupCheckText(x.text, hand)}</small>` : ''}</span>
        </button></li>`;
      }).join('')}</ul>
    </div>`;
}

function renderWarmupSetupCheck() {
  const el = document.getElementById('warmupSetupCheck');
  if (el) el.innerHTML = setupCheckHtml(false);
}
