/* Golf Pocket Trainer – Golfer-Avatare fürs Profilbild (v4.97.0).
   Eigene SVG-Zeichnungen: offline verfügbar, ohne Bildrechte. Jeder Avatar wird aus Teilen
   zusammengesetzt (Hautton, Frisur, Kopfbedeckung, Polo, Brille, Bart, Weste), damit alle gleich wirken.
   Der Hintergrund ist die Profilfarbe (PROFILE_COLORS) – die SVG selbst ist transparent.
   Klassisches Skript (global), geladen vor js/profile.js; in Node per require (Tests). */

const AVATAR_SKIN = {
  1: ['#F6D3B3', '#E2B48E'],
  2: ['#EBBC93', '#D49F73'],
  3: ['#C98E5F', '#AE7347'],
  4: ['#9C6440', '#834F30'],
  5: ['#6E4429', '#5A361F']
};

// Reihenfolge = Reihenfolge in der Auswahl
const GOLFER_AVATARS = [
  { key: 'cap', label: 'Weiße Kappe', skin: 1, hair: 'short', hairCol: '#3B2A20', hat: 'cap', hatCol: '#FFFFFF', hatLogo: '#1F8A4C', shirt: '#24365E', collar: '#FFFFFF' },
  { key: 'visor', label: 'Visor mit Zopf', skin: 1, hair: 'ponytail', hairCol: '#E3B85C', hat: 'visor', hatCol: '#FFFFFF', shirt: '#E9668F', collar: '#FFFFFF' },
  { key: 'bucket', label: 'Fischerhut und Bart', skin: 3, hair: 'short', hairCol: '#2B1D14', beard: true, hat: 'bucket', hatCol: '#E4D3AE', shirt: '#2E7D4F', collar: '#E4D3AE' },
  { key: 'glasses', label: 'Graue Haare und Brille', skin: 2, hair: 'sidepart', hairCol: '#C9CDD2', glasses: true, shirt: '#8FB8E6', collar: '#FFFFFF' },
  { key: 'curls', label: 'Locken', skin: 5, hair: 'curly', hairCol: '#1E1612', shirt: '#F2C94C', collar: '#FFFFFF' },
  { key: 'redcap', label: 'Rote Kappe, lange Haare', skin: 3, hair: 'long', hairCol: '#2B1D14', hat: 'cap', hatCol: '#D23B3B', hatLogo: '#FFFFFF', shirt: '#FFFFFF', collar: '#D23B3B' },
  { key: 'beard', label: 'Glatze und Bart', skin: 4, hair: 'none', hairCol: '#1E1612', beard: true, shirt: '#FFFFFF', collar: '#24365E' },
  { key: 'bun', label: 'Dutt und Brille', skin: 1, hair: 'bun', hairCol: '#A4472A', glasses: true, shirt: '#139A8C', collar: '#FFFFFF' },
  { key: 'beanie', label: 'Wintermütze', skin: 2, hair: 'short', hairCol: '#6B4A2E', hat: 'beanie', hatCol: '#24365E', hatTrim: '#FFFFFF', shirt: '#8A939E', collar: '#FFFFFF' },
  { key: 'junior', label: 'Junior mit Kappe', skin: 1, hair: 'short', hairCol: '#9A6A3A', freckles: true, hat: 'cap', hatCol: '#2F6FED', hatLogo: '#FFFFFF', shirt: '#FFFFFF', collar: '#2F6FED' },
  { key: 'sunglasses', label: 'Sonnenbrille', skin: 2, hair: 'sidepart', hairCol: '#1E1612', sunglasses: true, shirt: '#1F2933', collar: '#FFFFFF' },
  { key: 'bob', label: 'Bob und Visor', skin: 4, hair: 'bob', hairCol: '#D9D9D9', hat: 'visor', hatCol: '#7C3AED', shirt: '#B9A2F2', collar: '#FFFFFF' },
  // Flight-Vierer: weiße Kappe & Daunenweste, grüne Steppweste, gestreifte Mütze, schwarze Kappe & rotes Polo
  { key: 'whitecapvest', label: 'Weiße Kappe und Daunenweste', skin: 1, hair: 'short', hairCol: '#8A6440', stubble: true, hat: 'cap', hatCol: '#FFFFFF', hatScript: '#1F2328', shirt: '#8C9198', vest: '#23272D', collar: '#FFFFFF' },
  { key: 'greenvest', label: 'Grüne Steppweste', skin: 1, hair: 'short', hairCol: '#4A3322', shirt: '#E3E7EB', vest: '#1F4D3A', collar: '#FFFFFF' },
  { key: 'stripebeanie', label: 'Gestreifte Mütze', skin: 2, hair: 'none', hairCol: '#6B4A2E', hat: 'beanie', hatCol: '#7A8087', hatStripes: '#3F444B', hatTrim: '#5F656C', hatPom: false, shirt: '#3B302B', collar: '#CFE0F0' },
  { key: 'blackcapred', label: 'Schwarze Kappe und rotes Polo', skin: 1, hair: 'short', hairCol: '#6B4A2E', hat: 'cap', hatCol: '#23272D', hatScript: '#FFFFFF', shirt: '#D23B3B', vest: '#7D848C', collar: '#23272D' },
  // 19. Loch: die Siebener-Runde auf der Terrasse (Mützen als Kappen)
  { key: 'whitecapgrey', label: 'Weiße Kappe und graue Weste', skin: 2, hair: 'short', hairCol: '#5A4A3E', hat: 'cap', hatCol: '#FFFFFF', hatScript: '#1F2328', shirt: '#1F2328', vest: '#4A5058', collar: '#FFFFFF' },
  { key: 'whitepulli', label: 'Blond im weißen Pulli', skin: 1, hair: 'short', hairCol: '#C9A15A', stubble: true, shirt: '#F2F2F2', collar: '#8C9198' },
  { key: 'whitecapdown', label: 'Weiße Kappe und Daunenjacke', skin: 1, hair: 'short', hairCol: '#8A6440', hat: 'cap', hatCol: '#FFFFFF', hatScript: '#1F2328', shirt: '#2B3036', vest: '#1C2024', collar: '#2B3036' },
  { key: 'navyvest', label: 'Blaue Weste über Weiß', skin: 1, hair: 'short', hairCol: '#9A7445', shirt: '#EEF0F2', vest: '#2A3550', collar: '#FFFFFF' },
  { key: 'mustardcap', label: 'Senfgelbe Kappe und Vollbart', skin: 1, hair: 'short', hairCol: '#5A3B26', beard: true, hat: 'cap', hatCol: '#C98A2B', shirt: '#1F2328', collar: '#3A3F46' },
  { key: 'greenjacket', label: 'Grüne Jacke und Dreitagebart', skin: 1, hair: 'short', hairCol: '#5A3B26', stubble: true, shirt: '#2E6B4F', vest: '#1F2328', collar: '#FFFFFF' },
  { key: 'greycapred', label: 'Graue Kappe und rote Jacke', skin: 2, hair: 'short', hairCol: '#8C8C8C', hat: 'cap', hatCol: '#9AA1A8', shirt: '#D7263D', vest: '#22304F', collar: '#22304F' }
];
const GOLFER_AVATAR_KEYS = GOLFER_AVATARS.map(a => a.key);

function golferAvatarOf(key) {
  return GOLFER_AVATARS.find(a => a.key === key) || null;
}

// Haare hinter dem Kopf (lange Haare, Zopf, Dutt, Bob)
function avatarHairBack(a) {
  const c = a.hairCol;
  if (a.hair === 'long') return `<path d="M19 27 C19 15 25 12 32 12 C40 12 45 16 45 27 L46.5 46 C42 47.5 38 47 36 45 L28 45 C26 47 22 47.5 17.5 46 Z" fill="${c}"/>`;
  if (a.hair === 'ponytail') return `<path d="M41 20 C50 19 53 30 49 41 C47.5 35 45 30 41.5 27.5 Z" fill="${c}"/>`;
  if (a.hair === 'bun') return `<circle cx="32" cy="13" r="5.5" fill="${c}"/>`;
  if (a.hair === 'bob') return `<path d="M18.5 28 C18.5 16 25 12.5 32 12.5 C39 12.5 45.5 16 45.5 28 L45.5 39 C43 40.5 40 40.5 38 39 L26 39 C24 40.5 21 40.5 18.5 39 Z" fill="${c}"/>`;
  return '';
}

// Haare vor dem Kopf (Stirn, Seiten)
function avatarHairFront(a) {
  const c = a.hairCol;
  if (a.hair === 'none') return `<path d="M25 19.5 C27.5 18 30 17.6 32 17.6" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  if (a.hair === 'curly') {
    const pts = [[22, 24, 3.6], [24.5, 19.5, 3.8], [28.5, 16.8, 3.9], [33, 16, 4], [37.5, 17.2, 3.9], [41, 20, 3.7], [42.8, 24.5, 3.4], [21.2, 28.5, 2.6], [43, 28.5, 2.6]];
    return pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
  }
  if (a.hair === 'sidepart') return `<path d="M21 28 C20 18 26 15.5 32.5 15.5 C39.5 15.5 44.5 19 43.2 28 C42 23.5 40 21.5 37 20.8 C33 22.8 27 23.5 21 28 Z" fill="${c}"/>`;
  if (a.hair === 'bob' || a.hair === 'long') return `<path d="M21 28 C20.5 18 26 15 32 15 C38 15 43.5 18 43 28 C40 23 37 21.2 32 21.2 C27 21.2 24 23 21 28 Z" fill="${c}"/>`;
  // short, ponytail, bun
  return `<path d="M21 27 C21 18 26 15 32 15 C39 15 44 19 43 27 C40.5 22.5 36 21 31 21.2 C26.5 21.4 23.5 23 21 27 Z" fill="${c}"/>`;
}

function avatarHat(a) {
  const c = a.hatCol;
  if (a.hat === 'cap') return `<path d="M20 25 C20 15 25.5 11.5 32 11.5 C38.5 11.5 44 15 44 25 Z" fill="${c}"/>
    <path d="M20 25 C20 15 25.5 11.5 32 11.5" fill="none" stroke="#000000" stroke-opacity="0.08" stroke-width="1.2"/>
    <ellipse cx="32" cy="25.6" rx="14.5" ry="3.1" fill="${c}"/><ellipse cx="32" cy="26.3" rx="13.5" ry="1.9" fill="#000000" fill-opacity="0.12"/>
    <circle cx="32" cy="12.2" r="1.1" fill="#000000" fill-opacity="0.15"/>${a.hatLogo ? `<circle cx="32" cy="19.5" r="2.2" fill="${a.hatLogo}"/>` : ''}${a.hatScript ? `<path d="M25.5 20.5 C26.5 17 28 17 28.4 19.6 C28.8 21.4 29.8 18.2 31 18.6 C32.2 19 31.6 21 33 20.2 C34.4 19.4 34.6 17.8 35.6 18.8 C36.4 19.6 37 20.6 38.6 19" stroke="${a.hatScript}" stroke-width="1.15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : ''}`;
  if (a.hat === 'visor') return `<path d="M20.2 21.5 C24 19.8 40 19.8 43.8 21.5 L43.8 25 L20.2 25 Z" fill="${c}"/>
    <ellipse cx="32" cy="25.6" rx="14.5" ry="3.1" fill="${c}"/><ellipse cx="32" cy="26.3" rx="13.5" ry="1.9" fill="#000000" fill-opacity="0.12"/>`;
  if (a.hat === 'bucket') return `<path d="M22 23 C22 14.5 26 12 32 12 C38 12 42 14.5 42 23 Z" fill="${c}"/>
    <path d="M22.3 20.5 C27 19.6 37 19.6 41.7 20.5" stroke="#000000" stroke-opacity="0.15" stroke-width="1.4" fill="none"/>
    <path d="M14.5 25 C18 20.5 46 20.5 49.5 25 C46 28.2 18 28.2 14.5 25 Z" fill="${c}"/><path d="M17 25.6 C24 27.2 40 27.2 47 25.6" stroke="#000000" stroke-opacity="0.12" stroke-width="1.2" fill="none"/>`;
  if (a.hat === 'beanie') return `<path d="M20 25 C20 13.5 25.5 10 32 10 C38.5 10 44 13.5 44 25 Z" fill="${c}"/>
    <path d="M26 12.5 L26 24 M32 10.2 L32 24 M38 12.5 L38 24" stroke="#000000" stroke-opacity="0.12" stroke-width="1.4"/>
    ${a.hatStripes ? `<clipPath id="bn-${a.key}"><path d="M20 25 C20 13.5 25.5 10 32 10 C38.5 10 44 13.5 44 25 Z"/></clipPath><g clip-path="url(#bn-${a.key})" stroke="${a.hatStripes}" stroke-width="2.2"><path d="M18 16.8 Q32 14.6 46 16.8 M18 20.6 Q32 18.6 46 20.6"/></g>` : ''}
    <rect x="19" y="21.5" width="26" height="5.5" rx="2.6" fill="${a.hatTrim || c}"/>${a.hatPom === false ? '' : `<circle cx="32" cy="9" r="3.3" fill="${a.hatTrim || c}"/>`}`;
  return '';
}

// SVG eines Avatars; title = zugänglicher Name (leer lassen, wenn der Knopf selbst beschriftet ist)
function golferAvatarSvg(key, title) {
  const a = golferAvatarOf(key);
  if (!a) return '';
  const [skin, shade] = AVATAR_SKIN[a.skin] || AVATAR_SKIN[1];
  const eye = '#2B2420';
  const mouthCol = a.beard ? '#F3E3D3' : eye;
  return `<svg class="pf-avatar-svg" viewBox="0 0 64 64" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true" focusable="false"'}>
    ${avatarHairBack(a)}
    <path d="M5 66 C7 51 17 45.5 32 45.5 C47 45.5 57 51 59 66 Z" fill="${a.shirt}" stroke="#000000" stroke-opacity="0.18" stroke-width="1.2"/>
    <rect x="27" y="37" width="10" height="10" rx="3" fill="${shade}"/>
    ${a.vest ? `<path d="M13.5 66 C14.5 55 19 49.5 25 47 L32 52.5 L39 47 C45 49.5 49.5 55 50.5 66 Z" fill="${a.vest}"/><path d="M16 57.5 C21 58.6 26 58.8 32 58.8 C38 58.8 43 58.6 48 57.5 M14.6 62.5 C21 63.6 26 63.8 32 63.8 C38 63.8 43 63.6 49.4 62.5" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1" fill="none"/>` : ''}
    <path d="M24.5 46 L32 52.5 L28.5 56.5 Z M39.5 46 L32 52.5 L35.5 56.5 Z" fill="${a.collar}"/>
    <path d="M32 52.5 L32 60" stroke="#000000" stroke-opacity="0.15" stroke-width="1.2"/>
    <circle cx="20.8" cy="30" r="2.7" fill="${shade}"/><circle cx="43.2" cy="30" r="2.7" fill="${shade}"/>
    <ellipse cx="32" cy="29" rx="11" ry="12.6" fill="${skin}"/>
    ${a.beard ? `<path d="M21.2 30 C21.6 39.5 26 44 32 44 C38 44 42.4 39.5 42.8 30 C41 35.5 38 37.2 32 37.2 C26 37.2 23 35.5 21.2 30 Z" fill="${a.hairCol}"/>` : ''}
    ${a.stubble ? `<path d="M21.6 31 C22.2 39.5 26.4 42.2 32 42.2 C37.6 42.2 41.8 39.5 42.4 31 C40.6 35.2 38 37.6 32 37.6 C26 37.6 23.4 35.2 21.6 31 Z M28 34.6 C30 33.6 34 33.6 36 34.6 C34 35.2 30 35.2 28 34.6 Z" fill="${a.hairCol}" fill-opacity="0.28"/>` : ''}
    ${avatarHairFront(a)}
    ${a.sunglasses
      ? `<path d="M23.5 28 H30.5 V30.6 C30.5 32.4 29.2 33.4 27 33.4 C24.8 33.4 23.5 32.4 23.5 30.6 Z M33.5 28 H40.5 V30.6 C40.5 32.4 39.2 33.4 37 33.4 C34.8 33.4 33.5 32.4 33.5 30.6 Z" fill="#1F2328"/><path d="M30.5 29 H33.5" stroke="#1F2328" stroke-width="1.2"/>`
      : `<circle cx="27.8" cy="30" r="1.25" fill="${eye}"/><circle cx="36.2" cy="30" r="1.25" fill="${eye}"/>`}
    ${a.glasses ? `<circle cx="27.8" cy="30" r="3.3" fill="#FFFFFF" fill-opacity="0.18" stroke="${eye}" stroke-width="1.1"/><circle cx="36.2" cy="30" r="3.3" fill="#FFFFFF" fill-opacity="0.18" stroke="${eye}" stroke-width="1.1"/><path d="M31.1 29.6 H32.9" stroke="${eye}" stroke-width="1.1"/>` : ''}
    ${a.freckles ? [[25.5, 33.4], [27, 34.4], [37, 34.4], [38.5, 33.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.55" fill="#B0703F"/>`).join('') : ''}
    <path d="M28.6 35.2 Q32 37.8 35.4 35.2" stroke="${mouthCol}" stroke-width="1.25" fill="none" stroke-linecap="round"/>
    ${avatarHat(a)}
  </svg>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GOLFER_AVATARS, GOLFER_AVATAR_KEYS, golferAvatarOf, golferAvatarSvg };
}
