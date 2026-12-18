/* Golf Pocket Trainer – Farb-Themes der App (v4.237.0, vorher Hauptfarbe seit v4.170.0)
   Menü ⋮ → Einstellungen → „Farbe & Design“: Theme und Hell/Dunkel wählen.
   Das Theme steht als data-palette am <html>; die Werte je Theme liegen in css/app.css
   (Abschnitt „FARB-THEMES“). Fairway ist der Standard und braucht kein Attribut.
   Gespeichert wird weiter unter gpg_accent bzw. im Feld „accent“ der Sicherung,
   damit ältere App-Versionen auf anderen Geräten nicht stolpern. */

// key, Name, Beschreibung, Musterfarben hell/dunkel: Fläche, Kopfbereich, Hauptfarbe, Akzent (hero = theme-color der Statusleiste)
const THEME_OPTIONS = [
  { key: 'fairway', label: 'Fairway', hint: 'Grün & Bunkersand',
    light: { bg: '#ECF0EB', hero: '#0B3324', primary: '#11633D', accent: '#E9D49C' },
    dark: { bg: '#09100C', hero: '#0C2C20', primary: '#7BD3A2', accent: '#E9D49C' } },
  { key: 'links', label: 'Links', hint: 'Warm, Moos & Gold',
    light: { bg: '#F2EEE4', hero: '#2D3A22', primary: '#4E6B2F', accent: '#E3C77E' },
    dark: { bg: '#12110D', hero: '#252D1C', primary: '#BCD39A', accent: '#E3C77E' } },
  { key: 'kueste', label: 'Küste', hint: 'Petrol & Meeresgrün',
    light: { bg: '#EBF0F2', hero: '#0F2F3F', primary: '#1B5F7A', accent: '#9FE3D4' },
    dark: { bg: '#091116', hero: '#0C2633', primary: '#8FD0EA', accent: '#9FE3D4' } },
  { key: 'graphit', label: 'Graphit', hint: 'Schlicht, Grau & Bernstein',
    light: { bg: '#EEEFF1', hero: '#1D2228', primary: '#2F3B48', accent: '#F2B84B' },
    dark: { bg: '#0D0E10', hero: '#1A1E23', primary: '#C5CED8', accent: '#F2B84B' } }
];
const THEME_KEYS = THEME_OPTIONS.map(t => t.key);
const THEME_DEFAULT = 'fairway';
// Frühere Hauptfarben (bis v4.236.0) → nächstpassendes Theme
const LEGACY_ACCENT_THEMES = { green: 'fairway', ocean: 'kueste', lagoon: 'kueste', graphite: 'graphit', sunset: 'fairway', violet: 'fairway', bordeaux: 'fairway' };

function sanitizeThemeKey(v) {
  if (typeof v !== 'string') return THEME_DEFAULT;
  if (THEME_KEYS.includes(v)) return v;
  return LEGACY_ACCENT_THEMES[v] || THEME_DEFAULT;
}

function themeOption(key) {
  return THEME_OPTIONS.find(t => t.key === sanitizeThemeKey(key));
}

function currentThemeKey() {
  if (typeof document === 'undefined') return THEME_DEFAULT;
  return sanitizeThemeKey(document.documentElement.getAttribute('data-palette') || THEME_DEFAULT);
}

function currentThemeMode() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

// Farbe der Statusleiste (Android/PWA) passend zum Kopfbereich
function syncThemeColorMeta() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  meta.setAttribute('content', themeOption(currentThemeKey())[currentThemeMode()].hero);
}

function updateThemeMenuBadge() {
  const badge = document.getElementById('accentMenuBadge');
  if (badge) badge.textContent = themeOption(currentThemeKey()).label;
}

function applyColorTheme(key, persist = true) {
  const k = sanitizeThemeKey(key);
  document.documentElement.removeAttribute('data-accent');
  if (k === THEME_DEFAULT) document.documentElement.removeAttribute('data-palette');
  else document.documentElement.setAttribute('data-palette', k);
  if (persist) {
    try { localStorage.setItem('gpg_accent', k); } catch (e) {}
    if (typeof accountNoteChange === 'function') accountNoteChange();
  }
  syncThemeColorMeta();
  updateThemeMenuBadge();
  // Canvas-Grafiken lesen die Farben beim Zeichnen
  if (typeof renderClubView === 'function') renderClubView();
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'video' && typeof drawSwingOverlayCanvas === 'function') drawSwingOverlayCanvas();
}

function colorSettingsHtml() {
  const current = currentThemeKey();
  const mode = currentThemeMode();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const swatches = THEME_OPTIONS.map(t => {
    const on = t.key === current;
    const c = t[mode];
    return `<button type="button" role="radio" class="tc-swatch${on ? ' on' : ''}" aria-checked="${on}" onclick="setColorThemeFromSheet('${t.key}')">
      <span class="tc-mini" aria-hidden="true" style="background: ${c.bg};">
        <span class="tc-mini-hero" style="background: ${c.hero};"><i style="background: ${c.accent};"></i></span>
        <span class="tc-mini-btn" style="background: ${c.primary};"></span>
        ${on ? '<span class="tc-mini-check material-symbols-rounded">check_circle</span>' : ''}
      </span>
      <span class="tc-name">${esc(t.label)}</span>
      <span class="tc-hint">${esc(t.hint)}</span>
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
  <div class="cal-field"><span>Theme</span>
    <div class="tc-swatches" role="radiogroup" aria-label="Farb-Theme der App">${swatches}</div>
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

function setColorThemeFromSheet(key) {
  applyColorTheme(key, true);
  if (typeof coachSheetOpen === 'function') coachSheetOpen(colorSettingsHtml());
}

function setThemeModeFromSheet(mode) {
  if (typeof applyTheme === 'function') applyTheme(mode === 'dark' ? 'dark' : 'light', true);
  if (typeof coachSheetOpen === 'function') coachSheetOpen(colorSettingsHtml());
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { THEME_OPTIONS, THEME_KEYS, THEME_DEFAULT, LEGACY_ACCENT_THEMES, sanitizeThemeKey, themeOption };
}
