/* Golf Pocket Trainer – Inhaltsdaten: courses.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* Hinterlegte Plätze (v4.47.0). Quelle GC Sterngartl: golf-sterngartl.at/anlage/golfplatz (Stand 29.11.2026).
   si = Handicap-Reihenfolge (Hcp) je Loch, len = Längen in Metern, Wertung = Course Rating / Slope. */
const COURSE_PRESETS = [
  {
    id: 'sterngartl',
    name: 'GC Sterngartl',
    // Ort fürs Wetter im Tagestipp (v4.139.0): Gemeinde laut Club-Website (Oberneukirchen), gerundet
    loc: { lat: 48.47, lon: 14.22, place: 'Oberneukirchen' },
    aliases: ['sterngartl', 'golfclub sterngartl', 'gc sterngartl', 'golf sterngartl'],
    pars: [4, 3, 4, 3, 5, 4, 4, 3, 4, 5, 4, 5, 3, 4, 5, 3, 4, 3],
    si: [5, 17, 7, 11, 1, 9, 3, 15, 13, 8, 6, 4, 12, 2, 10, 14, 16, 18],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [366, 132, 293, 181, 556, 344, 384, 149, 296, 478, 367, 481, 175, 382, 436, 219, 345, 141], m: { cr: 70.3, slope: 128 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [332, 127, 286, 166, 524, 344, 373, 142, 296, 465, 322, 441, 143, 369, 426, 173, 335, 141], m: { cr: 68.6, slope: 128 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [332, 121, 286, 166, 465, 304, 334, 142, 262, 452, 276, 370, 138, 369, 426, 173, 335, 125], m: { cr: 66.8, slope: 123 }, w: { cr: 72.0, slope: 122 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [310, 116, 254, 152, 458, 298, 324, 121, 262, 415, 276, 360, 130, 337, 391, 150, 288, 125], m: { cr: 65.3, slope: 118 }, w: { cr: 70.3, slope: 121 } }
    ]
  },
  {
    id: 'donau-championship',
    name: 'GC Donau (Championship)',
    loc: { lat: 48.34, lon: 14.05, place: 'Feldkirchen an der Donau' },
    aliases: ['gc donau', 'golfclub donau', 'donau', 'donau championship', 'gc donau championship', 'golfclub donau championship', 'gc donau (championship)', 'golfclub donau (championship)', 'championship course'],
    source: 'golfclub-donau.at/anlage/championship-course',
    pars: [4, 3, 4, 4, 4, 4, 5, 5, 3, 4, 3, 5, 3, 4, 5, 4, 5, 3],
    si: [11, 9, 1, 3, 15, 5, 7, 13, 17, 6, 12, 4, 14, 16, 10, 18, 2, 8],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [300, 214, 325, 383, 341, 417, 520, 453, 150, 384, 180, 464, 130, 324, 440, 334, 556, 180], m: { cr: 72.7, slope: 129 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [300, 190, 325, 364, 341, 383, 482, 453, 131, 345, 172, 464, 124, 324, 428, 334, 541, 163], m: { cr: 71.4, slope: 128 }, w: { cr: 77.0, slope: 135 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [295, 190, 257, 364, 291, 365, 464, 424, 122, 345, 145, 420, 107, 265, 422, 289, 502, 133], m: { cr: 68.7, slope: 119 }, w: { cr: 74.3, slope: 131 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [275, 162, 257, 326, 287, 320, 452, 424, 92, 321, 145, 396, 107, 265, 373, 289, 476, 97], m: { cr: 66.5, slope: 119 }, w: { cr: 72.2, slope: 125 } }
    ]
  },
  {
    // 9-Loch-Platz: 18 Loch = zwei Runden (Par 60); Rating gilt für 18 Loch
    id: 'donau-academy',
    name: 'GC Donau (Academy)',
    loc: { lat: 48.34, lon: 14.05, place: 'Feldkirchen an der Donau' },
    aliases: ['donau academy', 'gc donau academy', 'golfclub donau academy', 'gc donau (academy)', 'golfclub donau (academy)', 'lakeside academy', 'lakeside academy course', 'gc donau lakeside'],
    source: 'golfclub-donau.at/anlage/lakeside-academy-course',
    loop9: true,
    pars: [3, 4, 4, 3, 3, 4, 3, 3, 3],
    si: [2, 4, 9, 6, 8, 3, 5, 7, 1],
    si18: [3, 7, 17, 11, 15, 5, 9, 13, 1, 4, 8, 18, 12, 16, 6, 10, 14, 2],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [114, 261, 246, 154, 126, 247, 157, 146, 187], m: { cr: 56.6, slope: 91 }, w: { cr: 60.0, slope: 92 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [99, 254, 208, 141, 119, 239, 115, 118, 166], m: { cr: 54.9, slope: 85 }, w: { cr: 57.6, slope: 91 } }
    ]
  }
];

/* ========================================================================
   MEIN BAG (v4.46.0): eigene Schläger mit Weiten-Bereich (von–bis in Metern)
   ======================================================================== */
// Katalog in Bag-Reihenfolge. Weiten = Richtwerte (Carry) für Durchschnitts-Amateure, bitte anpassen.
const BAG_CATALOG = [
  { key: 'driver', name: 'Driver', group: 'Hölzer', min: 190, max: 220 },
  { key: 'w3', name: 'Holz 3', group: 'Hölzer', min: 170, max: 195 },
  { key: 'w5', name: 'Holz 5', group: 'Hölzer', min: 160, max: 180 },
  { key: 'w7', name: 'Holz 7', group: 'Hölzer', min: 150, max: 170 },
  { key: 'h2', name: 'Hybrid 2', group: 'Hybrids', min: 165, max: 185 },
  { key: 'h3', name: 'Hybrid 3', group: 'Hybrids', min: 155, max: 175 },
  { key: 'h4', name: 'Hybrid 4', group: 'Hybrids', min: 145, max: 165 },
  { key: 'h5', name: 'Hybrid 5', group: 'Hybrids', min: 135, max: 155 },
  { key: 'i2', name: 'Eisen 2', group: 'Eisen', min: 160, max: 180 },
  { key: 'i3', name: 'Eisen 3', group: 'Eisen', min: 150, max: 170 },
  { key: 'i4', name: 'Eisen 4', group: 'Eisen', min: 140, max: 160 },
  { key: 'i5', name: 'Eisen 5', group: 'Eisen', min: 130, max: 150 },
  { key: 'i6', name: 'Eisen 6', group: 'Eisen', min: 120, max: 140 },
  { key: 'i7', name: 'Eisen 7', group: 'Eisen', min: 110, max: 130 },
  { key: 'i8', name: 'Eisen 8', group: 'Eisen', min: 100, max: 120 },
  { key: 'i9', name: 'Eisen 9', group: 'Eisen', min: 90, max: 110 },
  { key: 'pw', name: 'Pitching Wedge', group: 'Wedges', min: 80, max: 100 },
  { key: 'gw', name: 'Gap Wedge (50–52°)', group: 'Wedges', min: 70, max: 90 },
  { key: 'sw', name: 'Sand Wedge (54–56°)', group: 'Wedges', min: 55, max: 75 },
  { key: 'lw', name: 'Lob Wedge (58–60°)', group: 'Wedges', min: 40, max: 60 },
  { key: 'putter', name: 'Putter', group: 'Putter', min: null, max: null }
];
