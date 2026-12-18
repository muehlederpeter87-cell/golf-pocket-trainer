/* Golf Pocket Trainer – Golfer-Avatare fürs Profilbild (seit v4.97.0, Bilder seit v4.98.0).
   Gezeichnete Golfer-Porträts als kleine WebP-Bilder (img/avatars, 192 px, im Service Worker
   vorgeladen und damit offline da). Jedes Bild bringt seinen Hintergrund mit; die Profilfarbe
   (PROFILE_COLORS) gilt nur für Initialen.
   v4.235.0: golfer12 ohne Logos neu gezeichnet, 20 neue dazu. v4.236.0: golfer8 ohne Logo zurück.
   Schlüssel bleiben fest; entfernte Schlüssel zeigen einen ähnlichen Ersatz (GOLFER_AVATAR_REPLACED).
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
  { key: 'golfer8', label: 'Schwarze Kappe und blaues Polo' },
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
  { key: 'golfer24', label: 'Navy-Kappe, Brille und brauner Pullunder' },
  { key: 'golfer25', label: 'Weißer Visor und rote Haare' },
  { key: 'golfer26', label: 'Sonnenbrille, Glatze und oranges Polo' },
  { key: 'golfer27', label: 'Weiße Kappe und fliederfarbenes Polo' },
  { key: 'golfer28', label: 'Navy-Visor und gelbes Polo' },
  { key: 'golfer29', label: 'Schwarze Kappe und petrolfarbene Jacke' },
  { key: 'golfer30', label: 'Beiger Visor und lachsfarbenes Polo' },
  { key: 'golfer31', label: 'Khaki-Kappe, Schnurrbart und Karo-Pullunder' },
  { key: 'golfer32', label: 'Graue Kappe, runde Brille und weinrotes Polo' },
  { key: 'golfer33', label: 'Mintgrüne Kappe und Navy-Jacke' },
  { key: 'golfer34', label: 'Dunkelgrüne Kappe und hellblauer Pullunder' },
  { key: 'golfer35', label: 'Weiß-blaue Kappe und Pferdeschwanz' },
  { key: 'golfer36', label: 'Grüne Kappe, Sonnenbrille und olivgrüne Jacke' },
  { key: 'golfer37', label: 'Weißer Visor, Brille und rote Weste' },
  { key: 'golfer38', label: 'Hellblaue Kappe und blaue Jacke' },
  { key: 'golfer39', label: 'Navy-Kappe und gelbe Weste' },
  { key: 'golfer40', label: 'Rote Kappe und rote Jacke' },
  { key: 'golfer41', label: 'Graue Kappe und schwarz-rote Jacke' },
  { key: 'golfer42', label: 'Grüne Kappe und grüne Weste' },
  { key: 'golfer43', label: 'Hellgraue Kappe, Sonnenbrille und blaue Jacke' },
  { key: 'golfer44', label: 'Rosa Kappe, Brille und türkises Polo' }
].map(a => ({ ...a, src: `img/avatars/golfer-${a.key.slice(6)}.webp` }));
const GOLFER_AVATAR_KEYS = GOLFER_AVATARS.map(a => a.key);

// Entfernte Avatare → ähnlicher Ersatz, damit niemand sein Bild verliert (z. B. { golfer8: 'golfer2' })
const GOLFER_AVATAR_REPLACED = {};

// Gespeicherten Schlüssel auf einen gültigen bringen ('' = keiner)
function golferAvatarKey(key) {
  if (GOLFER_AVATAR_KEYS.includes(key)) return key;
  return Object.prototype.hasOwnProperty.call(GOLFER_AVATAR_REPLACED, key) ? GOLFER_AVATAR_REPLACED[key] : '';
}

function golferAvatarOf(key) {
  const k = golferAvatarKey(key);
  return k ? GOLFER_AVATARS.find(a => a.key === k) : null;
}

// Bild eines Avatars; title = zugänglicher Name (leer lassen, wenn der Knopf selbst beschriftet ist)
function golferAvatarHtml(key, title) {
  const a = golferAvatarOf(key);
  if (!a) return '';
  return `<img class="pf-avatar-img" src="${a.src}" width="192" height="192" decoding="async" alt="${title || ''}"${title ? '' : ' aria-hidden="true"'} />`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GOLFER_AVATARS, GOLFER_AVATAR_KEYS, GOLFER_AVATAR_REPLACED, golferAvatarKey, golferAvatarOf, golferAvatarHtml };
}
