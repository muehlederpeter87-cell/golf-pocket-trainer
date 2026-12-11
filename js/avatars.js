/* Golf Pocket Trainer – Golfer-Avatare fürs Profilbild (seit v4.97.0, Bilder seit v4.98.0).
   Gezeichnete Golfer-Porträts als kleine WebP-Bilder (img/avatars, 192 px, im Service Worker
   vorgeladen und damit offline da). Jedes Bild bringt seinen Hintergrund mit; die Profilfarbe
   (PROFILE_COLORS) gilt nur für Initialen.
   Klassisches Skript (global), geladen vor js/friends.js und js/profile.js; in Node per require (Tests). */

// Reihenfolge = Reihenfolge in der Auswahl
const GOLFER_AVATARS = [
  { key: 'golfer1', label: 'Blaue Kappe und blaue Weste' },
  { key: 'golfer2', label: 'Schwarze Kappe und dunkle Weste' },
  { key: 'golfer3', label: 'Dunkelblaue Kappe und Steppweste' },
  { key: 'golfer4', label: 'Grüne Kappe und grüne Jacke' },
  { key: 'golfer5', label: 'Hellgraue Kappe mit Schläger' },
  { key: 'golfer6', label: 'Senfgelbe Kappe und Bart' },
  { key: 'golfer7', label: 'Graue Kappe mit Schläger' },
  { key: 'golfer8', label: 'Schwarze Kappe mit Schriftzug' },
  { key: 'golfer9', label: 'Weiße Kappe und schwarze Jacke' },
  { key: 'golfer10', label: 'Ockerfarbene Kappe und Vollbart' },
  { key: 'golfer11', label: 'Navy-Kappe und blaue Weste' },
  { key: 'golfer12', label: 'Navy-Kappe und weißes Polo' },
  { key: 'golfer13', label: 'Ohne Kappe, weißes Polo und Schläger' },
  { key: 'golfer14', label: 'Navy-Kappe, grauer Bart und grüner Pullunder' },
  { key: 'golfer15', label: 'Weiße Kappe, blonder Zopf und Schläger' },
  { key: 'golfer16', label: 'Olivgrüne Kappe mit Sonnenbrille' },
  { key: 'golfer17', label: 'Rosa Kappe und Locken' },
  { key: 'golfer18', label: 'Beige Kappe, Schnurrbart und rote Weste' },
  { key: 'golfer19', label: 'Weinrote Kappe und Bart' },
  { key: 'golfer20', label: 'Hellblaue Kappe und Flechtzopf' },
  { key: 'golfer21', label: 'Graue Kappe, Brille und blaue Weste' },
  { key: 'golfer22', label: 'Weißer Visor und grünes Polo' },
  { key: 'golfer23', label: 'Gelbe Kappe und Schläger' },
  { key: 'golfer24', label: 'Navy-Kappe, Brille und brauner Pullunder' }
].map((a, i) => ({ ...a, src: `img/avatars/golfer-${i + 1}.webp` }));
const GOLFER_AVATAR_KEYS = GOLFER_AVATARS.map(a => a.key);

function golferAvatarOf(key) {
  return GOLFER_AVATARS.find(a => a.key === key) || null;
}

// Bild eines Avatars; title = zugänglicher Name (leer lassen, wenn der Knopf selbst beschriftet ist)
function golferAvatarHtml(key, title) {
  const a = golferAvatarOf(key);
  if (!a) return '';
  return `<img class="pf-avatar-img" src="${a.src}" width="192" height="192" decoding="async" alt="${title || ''}"${title ? '' : ' aria-hidden="true"'} />`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GOLFER_AVATARS, GOLFER_AVATAR_KEYS, golferAvatarOf, golferAvatarHtml };
}
