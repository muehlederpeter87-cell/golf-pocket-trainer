/* Golf Pocket Trainer – Farbe der App (v4.170.0)
   Menü ⋮ → Einstellungen → „Farbe & Design“: Hauptfarbe (Akzent) und Hell/Dunkel wählen.
   Die Farbe steht als data-accent am <html>; die Werte je Farbe liegen in css/app.css
   (Abschnitt „FARBEN DER APP“). Grün ist der Standard und braucht kein Attribut. */

// key, Name, Musterfarbe hell/dunkel (für die Auswahl-Kreise), Kopfbereich hell/dunkel (für theme-color der Statusleiste)
const ACCENT_OPTIONS = [
  { key: 'green',    label: 'Fairway',  hint: 'Grün (Standard)', swatch: '#11633D', swatchDark: '#7BD3A2', hero: '#0B3324', heroDark: '#0C2C20' },
  { key: 'ocean',    label: 'Ozean',    hint: 'Blau',            swatch: '#1D5FAF', swatchDark: '#9EC5FF', hero: '#0F2A4A', heroDark: '#0D2138' },
  { key: 'lagoon',   label: 'Lagune',   hint: 'Türkis',          swatch: '#0E6E73', swatchDark: '#7FD6D2', hero: '#0B3335', heroDark: '#0A2829' },
  { key: 'sunset',   label: 'Abendrot', hint: 'Orange',          swatch: '#B4471A', swatchDark: '#FFB38A', hero: '#3A1A0E', heroDark: '#2B150B' },
  { key: 'violet',   label: 'Flieder',  hint: 'Lila',            swatch: '#6741B5', swatchDark: '#CDB6FF', hero: '#24163F', heroDark: '#1C1432' },
  { key: 'bordeaux', label: 'Bordeaux', hint: 'Weinrot',         swatch: '#A3243B', swatchDark: '#FFB1BC', hero: '#3A0F18', heroDark: '#2B0D13' },
  { key: 'graphite', label: 'Graphit',  hint: 'Grau',            swatch: '#3F4A55', swatchDark: '#B8C4D0', hero: '#1E252C', heroDark: '#161B20' }
];
const ACCENT_KEYS = ACCENT_OPTIONS.map(a => a.key);
const ACCENT_DEFAULT = 'green';

function sanitizeAccent(v) {
  return typeof v === 'string' && ACCENT_KEYS.includes(v) ? v : ACCENT_DEFAULT;
}

function accentOption(key) {
  return ACCENT_OPTIONS.find(a => a.key === sanitizeAccent(key));
}

function currentAccent() {
  if (typeof document === 'undefined') return ACCENT_DEFAULT;
  return sanitizeAccent(document.documentElement.getAttribute('data-accent') || ACCENT_DEFAULT);
}

function currentThemeMode() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

// Farbe der Statusleiste (Android/PWA) passend zum Kopfbereich
function syncThemeColorMeta() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const opt = accentOption(currentAccent());
  meta.setAttribute('content', currentThemeMode() === 'dark' ? opt.heroDark : opt.hero);
}

function updateAccentMenuBadge() {
  const badge = document.getElementById('accentMenuBadge');
  if (badge) badge.textContent = accentOption(currentAccent()).label;
}

function applyAccent(key, persist = true) {
  const k = sanitizeAccent(key);
  if (k === ACCENT_DEFAULT) document.documentElement.removeAttribute('data-accent');
  else document.documentElement.setAttribute('data-accent', k);
  if (persist) {
    try { localStorage.setItem('gpg_accent', k); } catch (e) {}
    if (typeof accountNoteChange === 'function') accountNoteChange();
  }
  syncThemeColorMeta();
  updateAccentMenuBadge();
  // Canvas-Grafiken lesen die Farben beim Zeichnen
  if (typeof renderClubView === 'function') renderClubView();
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'video' && typeof drawSwingOverlayCanvas === 'function') drawSwingOverlayCanvas();
}

function colorSettingsHtml() {
  const accent = currentAccent();
  const mode = currentThemeMode();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const swatches = ACCENT_OPTIONS.map(a => {
    const on = a.key === accent;
    return `<button type="button" role="radio" class="tc-swatch${on ? ' on' : ''}" aria-checked="${on}" style="--tc-col: ${a.swatch}; --tc-col-dark: ${a.swatchDark};" onclick="setAccentFromSheet('${a.key}')">
      <span class="tc-dot" aria-hidden="true">${on ? '<span class="material-symbols-rounded">check</span>' : ''}</span>
      <span class="tc-name">${esc(a.label)}</span>
      <span class="tc-hint">${esc(a.hint)}</span>
    </button>`;
  }).join('');
  const modeBtn = (m, icon, label) => `<button type="button" role="radio" class="tc-mode${mode === m ? ' on' : ''}" aria-checked="${mode === m}" onclick="setThemeModeFromSheet('${m}')">
      <span class="material-symbols-rounded" aria-hidden="true">${icon}</span>${label}</button>`;
  return `<div class="coach-head">
    <span class="tc-head-icon material-symbols-rounded" aria-hidden="true">palette</span>
    <div>
      <div class="coach-kicker">Einstellungen</div>
      <h2 id="coachTitle" class="font-display coach-title">Farbe &amp; Design</h2>
    </div>
  </div>
  <div class="cal-field"><span>Hauptfarbe</span>
    <div class="tc-swatches" role="radiogroup" aria-label="Hauptfarbe der App">${swatches}</div>
  </div>
  <div class="cal-field"><span>Darstellung</span>
    <div class="tc-modes" role="radiogroup" aria-label="Hell oder dunkel">
      ${modeBtn('light', 'light_mode', 'Hell')}
      ${modeBtn('dark', 'dark_mode', 'Dunkel')}
    </div>
  </div>
  <div class="tc-preview" aria-hidden="true">
    <div class="tc-preview-hero">
      <span class="tc-preview-kicker">Vorschau</span>
      <b>Golf-Form 72</b>
      <span class="tc-preview-chip">+3 diese Woche</span>
    </div>
    <div class="tc-preview-row">
      <span class="md-filled-btn tc-preview-btn">Training starten</span>
      <span class="tc-preview-tag">Putten</span>
    </div>
  </div>
  <p class="sc-hint" style="margin: 0;">${typeof accountSignedIn === 'function' && accountSignedIn() ? 'Gilt sofort für die ganze App und kommt über dein Konto auch auf deine anderen Geräte.' : 'Gilt sofort für die ganze App und bleibt auf diesem Gerät gespeichert.'}</p>`;
}

function openColorSettings() {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  if (typeof coachSheetOpen === 'function') coachSheetOpen(colorSettingsHtml());
}

function setAccentFromSheet(key) {
  applyAccent(key, true);
  if (typeof coachSheetOpen === 'function') coachSheetOpen(colorSettingsHtml());
}

function setThemeModeFromSheet(mode) {
  if (typeof applyTheme === 'function') applyTheme(mode === 'dark' ? 'dark' : 'light', true);
  if (typeof coachSheetOpen === 'function') coachSheetOpen(colorSettingsHtml());
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ACCENT_OPTIONS, ACCENT_KEYS, ACCENT_DEFAULT, sanitizeAccent, accentOption };
}
