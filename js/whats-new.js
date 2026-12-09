/* Golf Pocket Trainer – Dialog „Was ist neu in der App?“ (v4.95.1).
   Der Inhalt kommt aus dem Versionsverlauf (data/changelog.js): Gezeigt werden genau die Versionen,
   die seit dem letzten Besuch dazugekommen sind. Vorher stand der Text fest in index.html und
   veraltete mit jedem Update.
   Der Dialog erscheint einmal pro größerem Update (z. B. v4.94 → v4.95), nicht beim allerersten
   Start und nicht für kleine Korrekturen. Wer früher „Nicht mehr anzeigen“ gewählt hat, sieht ihn nicht.
   Oben reine Funktionen (getestet in tests/whats-new.test.js), unten der App-Teil. */

const WHATS_NEW_MAX = 3;

// 'v4.95.1' → [4, 95, 1]
function parseAppVersion(v) {
  const m = /^v?(\d+)\.(\d+)(?:\.(\d+))?/.exec(String(v || '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] || 0)] : null;
}

// < 0, wenn a älter ist als b; 0 bei gleicher Version; > 0, wenn a neuer ist
function compareAppVersions(a, b) {
  const pa = parseAppVersion(a) || [0, 0, 0];
  const pb = parseAppVersion(b) || [0, 0, 0];
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

// Einträge, die neuer als `seen` und höchstens so neu wie `current` sind – neueste zuerst
function whatsNewEntries(entries, seen, current) {
  return (entries || [])
    .filter(e => e && compareAppVersions(e.version, seen) > 0 && compareAppVersions(e.version, current) <= 0)
    .sort((a, b) => compareAppVersions(b.version, a.version));
}

// Dialog zeigen? Nur wenn eine neue Minor-Version dazugekommen ist und es Einträge dazu gibt
function shouldShowWhatsNew(entries, seen, current) {
  const ps = parseAppVersion(seen);
  const pc = parseAppVersion(current);
  if (!ps || !pc) return false;
  if (ps[0] === pc[0] && ps[1] === pc[1]) return false;
  return whatsNewEntries(entries, seen, current).length > 0;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseAppVersion, compareAppVersions, whatsNewEntries, shouldShowWhatsNew };
}

/* ---------- App-Teil ---------- */

function renderWhatsNewBody(list) {
  const body = document.getElementById('whatsNewBody');
  if (!body) return;
  const shown = list.slice(0, WHATS_NEW_MAX);
  const more = list.length - shown.length;
  body.innerHTML = shown.map(e => `
    <section class="wn-entry">
      <div class="wn-head"><h3 class="font-display">${e.title}</h3><span class="wn-version">${e.version}</span></div>
      <ul class="wn-notes">${e.notes.map(n => `<li>${n}</li>`).join('')}</ul>
    </section>`).join('') + (more > 0 ? `
    <button type="button" class="md-text-btn" style="align-self: flex-start;" onclick="closeChallengePromoModal(); openChangelogModal();">
      <span class="material-symbols-rounded" style="font-size: 18px;">history</span>
      <span>${more} ${more === 1 ? 'weiteres Update' : 'weitere Updates'} im Versionsverlauf</span>
    </button>` : '');
}

function openChallengePromoModal() {
  let seen = '';
  try {
    if (localStorage.getItem('gpg_hide_whatsnew_v415') === '1') return;
    seen = localStorage.getItem('gpg_whatsnew_seen');
    if (!seen) {
      // Neue Nutzer brauchen keine Liste von Änderungen
      localStorage.setItem('gpg_whatsnew_seen', APP_VERSION);
      return;
    }
  } catch (e) { return; }
  if (!shouldShowWhatsNew(CHANGELOG_ENTRIES, seen, APP_VERSION)) {
    try { localStorage.setItem('gpg_whatsnew_seen', APP_VERSION); } catch (e) { /* ignorieren */ }
    return;
  }
  const list = whatsNewEntries(CHANGELOG_ENTRIES, seen, APP_VERSION);
  const versionLabel = document.getElementById('promoVersionLabel');
  if (versionLabel) versionLabel.textContent = APP_VERSION;
  renderWhatsNewBody(list);
  document.getElementById('challengePromoModal')?.classList.add('open');
}

function closeChallengePromoModal() {
  try { localStorage.setItem('gpg_whatsnew_seen', APP_VERSION); } catch (e) { /* ignorieren */ }
  document.getElementById('challengePromoModal')?.classList.remove('open');
}
