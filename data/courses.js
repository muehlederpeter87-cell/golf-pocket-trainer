/* Golf Pocket Trainer – Inhaltsdaten: courses.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* Hinterlegte Plätze (v4.47.0). Quelle GC Sterngartl: golf-sterngartl.at/anlage/golfplatz (Stand 29.11.2026).
   si = Handicap-Reihenfolge (Hcp) je Loch, len = Längen in Metern, Wertung = Course Rating / Slope.
   Oberösterreich (v4.164.0): Par, Hcp und Längen von der Scorekarte des Clubs, Course Rating und Slope
   vom Vorgabenrechner auf golf.at. Übernommen nur, wenn die Längen je Abschlag in Summe genau
   die Länge auf golf.at ergeben (tests/courses.test.js prüft Par, Hcp und Längen).
   Oberösterreich, Nachtrag (v4.171.0): GC am Mondsee, GC Maria Theresia, GC Schärding (Maad) und GC Stärk
   Linz-Pichling nach derselben Regel. Am Mondsee Weiß ergibt auf der Scorekarte 6248 m, golf.at 6241 m (Toleranz im Test).
   Bad Griesbach (v4.169.0): Scorekarten und DGV-Vorgabentabellen von quellness-golf.com. In Bayern sind
   Weiß/Gelb nur für Herren und Blau/Rot nur für Damen bewertet (m bzw. w = null). tee.pars = eigenes Par
   eines Abschlags (Brunnwies: Loch 13 von Gelb/Rot Par 4). */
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
  },
  {
    id: 'salzkammergut',
    name: 'GC Salzkammergut Bad Ischl',
    loc: { lat: 47.72, lon: 13.53, place: 'St. Wolfgang' },
    aliases: ['gc salzkammergut bad ischl', 'gc salzkammergut', 'golfclub salzkammergut', 'salzkammergut golfclub', 'golfclub salzkammergut bad ischl', 'gc bad ischl', 'golfclub bad ischl'],
    source: 'gcsalzkammergut.at/platz (Scorekarte); Wertung: golf.at (Stand 15.12.2026)',
    pars: [5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 3, 4, 4, 5, 3, 4, 3, 4],
    si: [7, 3, 1, 15, 13, 11, 9, 17, 5, 6, 16, 2, 12, 10, 18, 8, 4, 14],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [442, 390, 329, 164, 225, 454, 343, 129, 403, 486, 159, 383, 355, 442, 136, 333, 176, 358], m: { cr: 71.0, slope: 132 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [421, 350, 329, 154, 225, 454, 343, 129, 383, 428, 159, 327, 355, 442, 136, 290, 150, 331], m: { cr: 69.5, slope: 126 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [410, 317, 287, 134, 211, 407, 313, 107, 342, 418, 128, 327, 337, 420, 104, 281, 142, 318], m: { cr: 67.1, slope: 118 }, w: { cr: 72.3, slope: 130 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [372, 266, 240, 113, 211, 407, 313, 107, 342, 386, 128, 308, 337, 386, 104, 239, 130, 318], m: { cr: 65.5, slope: 113 }, w: { cr: 70.6, slope: 124 } }
    ]
  },
  {
    id: 'linz-st-florian',
    name: 'GC Linz-St. Florian',
    loc: { lat: 48.20, lon: 14.39, place: 'St. Florian' },
    aliases: ['gc linz st florian', 'golfclub linz st florian', 'golf club linz st florian', 'linz st florian'],
    source: 'gclinz.at/golfplatz/scorecard (Scorekarte 2021); Wertung: golf.at (Stand 15.12.2026)',
    pars: [5, 5, 3, 5, 4, 4, 3, 5, 4, 4, 3, 5, 4, 3, 4, 3, 4, 4],
    si: [3, 13, 17, 7, 1, 11, 9, 5, 15, 14, 18, 8, 10, 16, 2, 12, 6, 4],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [501, 461, 157, 501, 382, 322, 161, 517, 284, 328, 137, 471, 354, 141, 412, 157, 388, 422], m: { cr: 72.4, slope: 138 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [491, 435, 157, 501, 372, 310, 150, 500, 265, 294, 137, 455, 343, 128, 367, 157, 388, 414], m: { cr: 71.0, slope: 135 }, w: { cr: 76.8, slope: 137 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [442, 435, 138, 446, 334, 293, 150, 438, 265, 274, 118, 411, 309, 128, 367, 136, 337, 365], m: { cr: 68.5, slope: 129 }, w: { cr: 74.0, slope: 132 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [442, 388, 129, 446, 334, 283, 136, 438, 255, 261, 118, 385, 309, 106, 319, 136, 337, 365], m: { cr: 67.5, slope: 125 }, w: { cr: 72.6, slope: 132 } }
    ]
  },
  {
    id: 'luftenberg',
    name: 'Linzer GC Luftenberg',
    loc: { lat: 48.27, lon: 14.41, place: 'Luftenberg' },
    aliases: ['linzer gc luftenberg', 'linzer golfclub luftenberg', 'gc luftenberg', 'golfclub luftenberg', 'luftenberg'],
    source: 'gclinz-luftenberg.at/scorecard (Scorekarte); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 5, 4, 3, 4, 4, 3, 5, 4, 4, 4, 5, 3, 4, 3, 4, 3, 5],
    si: [9, 5, 1, 17, 11, 15, 13, 3, 7, 4, 6, 8, 14, 10, 16, 2, 18, 12],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [315, 517, 363, 169, 359, 322, 161, 444, 334, 380, 382, 511, 185, 396, 149, 366, 178, 507], m: { cr: 72.0, slope: 126 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [315, 503, 356, 155, 351, 308, 148, 428, 320, 369, 367, 492, 166, 368, 149, 366, 168, 498], m: { cr: 70.7, slope: 125 }, w: { cr: 77.0, slope: 130 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [289, 447, 309, 143, 317, 282, 139, 390, 291, 348, 331, 453, 161, 337, 127, 354, 157, 429], m: { cr: 67.8, slope: 122 }, w: { cr: 73.7, slope: 122 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [274, 435, 309, 143, 290, 282, 139, 368, 273, 333, 311, 433, 161, 337, 127, 291, 154, 410], m: { cr: 66.6, slope: 117 }, w: { cr: 72.4, slope: 119 } }
    ]
  },
  {
    id: 'boehmerwald',
    name: 'Golfpark Böhmerwald',
    loc: { lat: 48.68, lon: 13.91, place: 'Ulrichsberg' },
    aliases: ['golfpark böhmerwald', 'golfpark boehmerwald', 'gc böhmerwald', 'golfclub böhmerwald', 'böhmerwald', 'hochwaldcourse'],
    source: 'Scorecard des Clubs, Hochwaldcourse (PDF); Rot Loch 16 dort 103 m, korrigiert auf 151 m (= golf.at-Gesamtlänge); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 4, 3, 4, 5, 4, 5, 3, 4, 4, 5, 4, 4, 3, 4, 3, 5, 4],
    si: [3, 9, 13, 7, 11, 15, 1, 17, 5, 2, 16, 14, 4, 18, 12, 10, 6, 8],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [357, 366, 184, 374, 455, 342, 480, 152, 339, 400, 482, 277, 352, 160, 379, 186, 463, 350], m: { cr: 72.3, slope: 128 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [344, 349, 174, 358, 444, 323, 457, 152, 327, 387, 471, 267, 341, 160, 367, 159, 423, 331], m: { cr: 70.9, slope: 129 }, w: { cr: 76.9, slope: 137 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [301, 317, 174, 327, 402, 298, 457, 139, 304, 387, 432, 248, 321, 138, 367, 151, 410, 331], m: { cr: 69.2, slope: 124 }, w: { cr: 74.8, slope: 131 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [301, 317, 165, 318, 402, 291, 427, 139, 289, 355, 432, 248, 321, 128, 337, 151, 397, 318], m: { cr: 68.3, slope: 123 }, w: { cr: 73.9, slope: 127 } }
    ]
  },
  {
    id: 'herzog-tassilo',
    name: 'GC Herzog Tassilo',
    loc: { lat: 48.03, lon: 14.21, place: 'Bad Hall' },
    aliases: ['gc herzog tassilo', 'golfclub herzog tassilo', 'golf club herzog tassilo', 'herzog tassilo'],
    source: 'gcherzogtassilo.at/scorekarte (Scorekarte 2019); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 4, 3, 5, 5, 4, 4, 3, 4, 4, 5, 3, 5, 4, 3, 4, 4, 3],
    si: [9, 7, 11, 15, 5, 13, 3, 17, 1, 14, 16, 10, 4, 2, 18, 12, 8, 6],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [396, 334, 179, 462, 458, 260, 329, 130, 410, 398, 470, 189, 440, 314, 145, 283, 366, 212], m: { cr: 70.9, slope: 130 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [340, 315, 179, 462, 458, 260, 329, 130, 398, 398, 455, 189, 440, 314, 145, 283, 321, 212], m: { cr: 70.1, slope: 129 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [340, 285, 145, 436, 435, 246, 304, 119, 342, 380, 427, 159, 421, 295, 124, 265, 284, 192], m: { cr: 67.8, slope: 119 }, w: { cr: 73.2, slope: 127 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [328, 285, 145, 405, 403, 246, 304, 119, 342, 345, 400, 159, 397, 266, 124, 265, 284, 172], m: { cr: 66.7, slope: 119 }, w: { cr: 71.9, slope: 123 } }
    ]
  },
  {
    // 9-Loch-Platz: 18 Loch = zwei Runden; Rating gilt für 18 Loch
    id: 'drachenwand',
    name: 'GC Drachenwand',
    loc: { lat: 47.84, lon: 13.37, place: 'Mondsee' },
    aliases: ['gc drachenwand', 'golfclub drachenwand', 'gc drachenwand mondsee', 'gc drachenwand st lorenz', 'drachenwand'],
    source: 'golf-drachenwand.com/golfplatz/scrorecard (Scorecard); Wertung: golf.at (Stand 15.12.2026)',
    loop9: true,
    pars: [4, 3, 4, 3, 5, 4, 3, 5, 4],
    si: [4, 8, 6, 7, 1, 2, 9, 5, 3],
    si18: [7, 15, 11, 13, 1, 3, 17, 9, 5, 8, 16, 12, 14, 2, 4, 18, 10, 6],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [323, 153, 311, 150, 478, 334, 125, 450, 346], m: { cr: 68.4, slope: 125 }, w: { cr: 74.0, slope: 125 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [305, 125, 289, 115, 432, 322, 105, 410, 280], m: { cr: 65.3, slope: 113 }, w: { cr: 70.1, slope: 122 } }
    ]
  },
  {
    id: 'st-oswald',
    name: 'GC Mühlviertel St. Oswald-Freistadt',
    loc: { lat: 48.50, lon: 14.58, place: 'St. Oswald bei Freistadt' },
    aliases: ['gc mühlviertel st oswald freistadt', 'golfclub mühlviertel st oswald freistadt', 'gc st oswald freistadt', 'golfclub st oswald freistadt', 'gc st oswald', 'golfclub st oswald'],
    source: 'gcstoswald.at/golfplatz/spielvorgaben-und-platzregeln-und-birdiebook (Scorecard 2024); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 4, 5, 3, 5, 4, 5, 3, 4, 4, 4, 5, 3, 4, 3, 4, 4, 4],
    si: [1, 5, 13, 15, 7, 3, 11, 17, 9, 6, 4, 10, 12, 8, 14, 2, 16, 18],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [364, 372, 481, 177, 612, 351, 459, 135, 316, 303, 413, 445, 183, 332, 142, 398, 320, 272], m: { cr: 72.7, slope: 140 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [348, 344, 427, 171, 564, 332, 429, 135, 316, 303, 395, 436, 167, 313, 142, 352, 320, 272], m: { cr: 71.1, slope: 137 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [336, 336, 417, 133, 518, 295, 409, 116, 300, 287, 382, 421, 167, 313, 129, 311, 306, 266], m: { cr: 69.5, slope: 132 }, w: { cr: 75.5, slope: 135 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [325, 303, 405, 133, 470, 282, 400, 102, 234, 282, 382, 365, 136, 274, 119, 295, 242, 196], m: { cr: 66.9, slope: 124 }, w: { cr: 72.1, slope: 131 } },
      { key: 'orange', label: 'Orange', color: '#F28C28', len: [278, 274, 363, 127, 470, 282, 400, 102, 234, 282, 325, 365, 136, 274, 119, 256, 242, 196], m: { cr: 65.6, slope: 121 }, w: { cr: 70.7, slope: 129 } }
    ]
  },
  {
    id: 'kremstal',
    name: 'Golf Resort Kremstal (A+B)',
    loc: { lat: 48.11, lon: 14.19, place: 'Kematen an der Krems' },
    aliases: ['golf resort kremstal', 'golfresort kremstal', 'golf resort kremstal (a+b)', 'gc kremstal', 'golfclub kremstal', 'golf club kremstal', 'kremstal'],
    source: 'golfresort-kremstal.at (Scorekarte 27 Loch 2023, A-Bergergutkurs + B-Panoramakurs); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 3, 5, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 4, 4, 3, 5],
    si: [5, 15, 3, 1, 7, 17, 11, 13, 9, 2, 12, 8, 16, 6, 10, 4, 18, 14],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [350, 169, 545, 416, 399, 259, 481, 195, 252, 404, 209, 489, 335, 374, 343, 389, 133, 497], m: { cr: 73.3, slope: 128 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [343, 154, 493, 404, 343, 259, 481, 180, 252, 384, 190, 465, 304, 344, 333, 368, 133, 473], m: { cr: 71.3, slope: 127 }, w: { cr: 77.8, slope: 136 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [343, 154, 456, 390, 330, 227, 450, 156, 229, 364, 170, 438, 304, 300, 304, 357, 121, 450], m: { cr: 69.3, slope: 122 }, w: { cr: 75.4, slope: 130 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [321, 138, 446, 345, 269, 227, 450, 146, 216, 346, 150, 409, 248, 263, 284, 313, 121, 429], m: { cr: 67.2, slope: 117 }, w: { cr: 72.4, slope: 128 } }
    ]
  },
  {
    id: 'pischelsdorf',
    name: 'GC Pischelsdorf Gut Kaltenhausen',
    loc: { lat: 48.13, lon: 13.08, place: 'Pischelsdorf am Engelbach' },
    aliases: ['gc pischelsdorf gut kaltenhausen', 'golfclub pischelsdorf gut kaltenhausen', 'gc pischelsdorf', 'golfclub pischelsdorf', 'gut kaltenhausen', 'golfclub innviertel'],
    source: 'golfclub-pischelsdorf.at/anlage/golfplatz (Lochtabelle); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 4, 4, 4, 5, 4, 3, 5, 3, 4, 3, 5, 4, 4, 4, 5, 3, 4],
    si: [11, 3, 9, 5, 7, 15, 13, 1, 17, 4, 14, 12, 16, 18, 10, 2, 8, 6],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [308, 389, 317, 344, 480, 306, 192, 513, 201, 363, 209, 453, 320, 297, 353, 550, 152, 362], m: { cr: 72.1, slope: 122 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [292, 374, 317, 330, 470, 306, 178, 513, 149, 363, 185, 453, 305, 280, 339, 517, 152, 362], m: { cr: 70.8, slope: 123 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [292, 374, 279, 330, 470, 273, 178, 452, 134, 329, 185, 390, 305, 280, 324, 517, 138, 309], m: { cr: 69.0, slope: 123 }, w: { cr: 75.2, slope: 130 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [266, 354, 279, 297, 430, 273, 168, 452, 123, 329, 164, 390, 283, 266, 309, 481, 138, 309], m: { cr: 67.3, slope: 111 }, w: { cr: 73.8, slope: 124 } }
    ]
  },
  {
    id: 'sonnberg',
    name: 'GC Sonnberg',
    loc: { lat: 48.12, lon: 13.27, place: 'St. Johann am Walde' },
    aliases: ['gc sonnberg', 'golfclub sonnberg', 'golf club sonnberg', 'sonnberg'],
    source: 'gcsonnberg.at/platz/scorecard (Scorekarte 2024); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 4, 4, 3, 4, 4, 3, 4, 5, 4, 4, 4, 3, 5, 4, 3, 4, 5],
    si: [13, 7, 9, 17, 3, 1, 11, 15, 5, 14, 8, 10, 6, 18, 2, 12, 16, 4],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [314, 364, 285, 98, 330, 375, 140, 242, 456, 272, 336, 283, 131, 425, 375, 140, 240, 456], m: { cr: 69.5, slope: 128 }, w: { cr: 74.3, slope: 131 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [265, 290, 265, 98, 305, 310, 128, 230, 404, 265, 264, 225, 124, 393, 310, 128, 236, 404], m: { cr: 66.2, slope: 122 }, w: { cr: 70.9, slope: 125 } }
    ]
  },
  {
    // 9-Loch-Platz: 18 Loch = zwei Runden; Rating gilt für 18 Loch
    id: 'passau',
    name: 'GC Über den Dächern von Passau',
    loc: { lat: 48.54, lon: 13.42, place: 'Freinberg' },
    aliases: ['gc über den dächern von passau', 'golfclub über den dächern von passau', 'gc passau', 'golfclub passau'],
    source: 'golfclub-passau.com/golfplatz/scorekarte; Wertung: golf.at (Stand 15.12.2026)',
    loop9: true,
    pars: [4, 3, 4, 3, 4, 3, 4, 4, 4],
    si: [4, 5, 1, 8, 3, 6, 7, 2, 9],
    si18: [7, 9, 1, 15, 5, 11, 13, 3, 17, 8, 10, 2, 16, 6, 12, 14, 4, 18],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [251, 116, 306, 145, 234, 123, 236, 319, 278], m: { cr: 63.2, slope: 111 }, w: { cr: 66.8, slope: 115 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [179, 105, 287, 131, 213, 111, 210, 291, 249], m: { cr: 61.7, slope: 112 }, w: { cr: 64.1, slope: 114 } }
    ]
  },
  {
    // 9-Loch-Platz: 18 Loch = zwei Runden; Rating gilt für 18 Loch
    id: 'weyregg',
    name: 'Attersee GC Weyregg',
    loc: { lat: 47.90, lon: 13.57, place: 'Weyregg am Attersee' },
    aliases: ['attersee gc weyregg', 'attersee golfclub weyregg', 'gc weyregg', 'golfclub weyregg', 'weyregg'],
    source: 'gcweyregg.com (Scorekarte 2025); Wertung: golf.at (Stand 15.12.2026)',
    loop9: true,
    pars: [5, 3, 3, 5, 3, 4, 3, 4, 4],
    si: [8, 9, 7, 6, 3, 2, 4, 1, 5],
    si18: [15, 17, 13, 11, 5, 3, 7, 1, 9, 16, 18, 14, 12, 6, 4, 8, 2, 10],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [478, 138, 119, 430, 169, 288, 156, 350, 266], m: { cr: 66.6, slope: 122 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [459, 134, 119, 425, 143, 273, 121, 317, 261], m: { cr: 65.6, slope: 116 }, w: { cr: 69.5, slope: 121 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [459, 119, 100, 419, 138, 256, 121, 299, 254], m: { cr: 64.8, slope: 112 }, w: { cr: 69.1, slope: 120 } },
      { key: 'orange', label: 'Orange', color: '#F28C28', len: [435, 116, 100, 352, 114, 244, 113, 258, 226], m: { cr: 63.2, slope: 110 }, w: { cr: 66.3, slope: 112 } }
    ]
  },
  {
    id: 'metzenhof',
    name: 'Golfpark Metzenhof',
    loc: { lat: 48.14, lon: 14.46, place: 'Kronstorf' },
    aliases: ['golfpark metzenhof', 'gc metzenhof', 'golfclub metzenhof', 'metzenhof'],
    source: 'metzenhof.at/unser-golfplatz (Scorekarte 2020; Weiß/Blau dort veraltet, nicht übernommen); Wertung: golf.at (Stand 15.12.2026)',
    pars: [5, 4, 3, 5, 3, 4, 3, 4, 4, 4, 4, 5, 3, 4, 3, 4, 4, 5],
    si: [2, 4, 10, 14, 16, 6, 12, 8, 18, 13, 7, 9, 17, 3, 11, 15, 1, 5],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [495, 333, 143, 450, 142, 334, 153, 292, 303, 295, 337, 460, 167, 387, 131, 273, 382, 438], m: { cr: 69.9, slope: 129 }, w: { cr: 75.9, slope: 132 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [450, 285, 119, 374, 118, 302, 123, 258, 247, 248, 290, 402, 126, 289, 113, 238, 333, 396], m: { cr: 65.5, slope: 119 }, w: { cr: 70.6, slope: 125 } }
    ]
  },
  {
    // 9-Loch-Platz: 18 Loch = zwei Runden; Rating gilt für 18 Loch
    id: 'scherndlgut',
    name: 'Golf Resort Kremstal (Scherndlgut)',
    loc: { lat: 48.11, lon: 14.19, place: 'Kematen an der Krems' },
    aliases: ['golf resort kremstal (scherndlgut)', 'scherndlgutkurs', 'scherndlgut', 'gc bergergut', 'golfclub bergergut', 'golf club bergergut'],
    source: 'golfresort-kremstal.at (Scorekarte 27 Loch 2023, C-Scherndlgutkurs); Wertung: golf.at (Stand 15.12.2026)',
    loop9: true,
    pars: [3, 4, 5, 3, 4, 4, 5, 3, 4],
    si: [6, 4, 8, 9, 5, 2, 3, 7, 1],
    si18: [11, 7, 15, 17, 9, 3, 5, 13, 1, 12, 8, 16, 18, 10, 4, 6, 14, 2],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [140, 337, 410, 131, 326, 302, 435, 169, 318], m: { cr: 68.1, slope: 121 }, w: { cr: 73.5, slope: 128 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [114, 303, 391, 120, 277, 255, 398, 130, 276], m: { cr: 65.0, slope: 117 }, w: { cr: 71.2, slope: 118 } }
    ]
  },
  {
    id: 'regau',
    name: 'Golf Regau Attersee-Traunsee',
    loc: { lat: 47.99, lon: 13.69, place: 'Regau' },
    aliases: ['golf regau attersee traunsee', 'golf regau', 'gc regau', 'golfclub regau', 'regau', 'gc attersee traunsee', 'golfclub attersee traunsee'],
    source: 'golfregau.at/platz-range/scorecard-und-vorgaben (Scorecard 2025/2026); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 3, 5, 5, 4, 5, 4, 3, 4, 5, 4, 4, 5, 3, 4, 4, 3, 4],
    si: [13, 15, 3, 1, 7, 11, 5, 17, 9, 6, 16, 12, 8, 18, 10, 4, 14, 2],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [301, 182, 542, 522, 377, 500, 323, 177, 320, 518, 339, 312, 463, 157, 364, 412, 172, 411], m: { cr: 74.5, slope: 136 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [287, 173, 517, 507, 363, 481, 307, 162, 310, 504, 326, 312, 444, 153, 350, 396, 165, 393], m: { cr: 73.9, slope: 135 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [277, 167, 494, 484, 352, 459, 296, 154, 299, 483, 312, 304, 423, 148, 340, 378, 154, 384], m: { cr: 72.6, slope: 132 }, w: { cr: 79.0, slope: 134 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [250, 156, 453, 435, 310, 417, 283, 138, 272, 433, 287, 271, 379, 134, 303, 348, 135, 344], m: { cr: 69.4, slope: 125 }, w: { cr: 75.3, slope: 130 } }
    ]
  },
  {
    id: 'dilly',
    name: 'GC Dilly',
    loc: { lat: 47.72, lon: 14.33, place: 'Windischgarsten' },
    aliases: ['gc dilly', 'golfclub dilly', 'golfclub dilly windischgarsten', 'dilly'],
    source: 'Scorekarte des Clubs (Foto); Wertung: golf.at (Stand 15.12.2026); Längen weichen um bis zu 10 m von golf.at ab',
    pars: [5, 4, 4, 5, 4, 3, 4, 3, 4, 4, 5, 4, 3, 4, 5, 3, 4, 4],
    si: [10, 2, 14, 8, 16, 12, 4, 18, 6, 5, 1, 3, 17, 15, 7, 13, 11, 9],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [468, 377, 238, 444, 304, 150, 364, 134, 354, 354, 496, 411, 162, 356, 420, 204, 386, 352], m: { cr: 72.1, slope: 124 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [456, 355, 238, 428, 298, 150, 364, 124, 346, 340, 481, 393, 162, 335, 415, 200, 376, 335], m: { cr: 71.1, slope: 124 }, w: { cr: 72.2, slope: 132 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [440, 345, 229, 423, 292, 138, 355, 115, 326, 332, 463, 385, 157, 323, 380, 173, 359, 328], m: { cr: 69.7, slope: 123 }, w: { cr: 76.1, slope: 129 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [396, 314, 208, 374, 261, 125, 321, 105, 289, 299, 425, 353, 142, 304, 370, 167, 324, 293], m: { cr: 67.1, slope: 116 }, w: { cr: 72.9, slope: 123 } }
    ]
  },
  {
    id: 'am-attersee',
    name: 'GC am Attersee',
    loc: { lat: 47.91, lon: 13.54, place: 'Attersee am Attersee' },
    aliases: ['gc am attersee', 'golfclub am attersee', 'golfclub am attersee westufer', 'gc attersee westufer'],
    source: 'golfamattersee.at (ScoreCard 2021); Wertung: golf.at (Stand 15.12.2026)',
    pars: [3, 4, 4, 3, 4, 4, 3, 5, 5, 4, 3, 5, 4, 4, 3, 5, 3, 5],
    si: [9, 7, 17, 15, 5, 11, 13, 3, 1, 6, 10, 12, 8, 16, 14, 2, 18, 4],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [181, 346, 303, 147, 376, 292, 161, 493, 506, 397, 196, 541, 363, 357, 186, 480, 168, 467], m: { cr: 71.7, slope: 129 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [170, 337, 294, 141, 357, 283, 149, 482, 497, 383, 162, 522, 352, 291, 155, 468, 153, 402], m: { cr: 70.0, slope: 126 }, w: { cr: 75.8, slope: 125 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [156, 296, 263, 129, 307, 249, 139, 427, 435, 338, 162, 431, 318, 265, 155, 418, 145, 396], m: { cr: 66.8, slope: 120 }, w: { cr: 72.1, slope: 122 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [140, 288, 253, 118, 293, 238, 129, 386, 409, 317, 152, 411, 307, 254, 146, 396, 136, 374], m: { cr: 65.3, slope: 114 }, w: { cr: 70.2, slope: 121 } }
    ]
  },
  {
    // 9-Loch-Platz: 18 Loch = zwei Runden; Rating gilt für 18 Loch
    id: 'perg-karlingberg',
    name: 'GC Perg-Karlingberg',
    loc: { lat: 48.25, lon: 14.63, place: 'Perg' },
    aliases: ['gc perg karlingberg', 'golfclub perg karlingberg', 'gc perg', 'golfclub perg', 'karlingberg', 'karlingbergergut'],
    source: 'karlingbergergut.at (Score Card); Wertung: golf.at (Stand 15.12.2026)',
    loop9: true,
    pars: [4, 3, 3, 3, 3, 3, 3, 3, 5],
    si: [4, 6, 2, 8, 5, 3, 7, 9, 1],
    si18: [7, 11, 3, 15, 9, 5, 13, 17, 1, 8, 12, 4, 16, 10, 6, 14, 18, 2],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [238, 123, 156, 109, 109, 132, 120, 74, 328], m: { cr: 57.6, slope: 91 }, w: { cr: 58.2, slope: 95 } }
    ]
  },
  {
    id: 'traunsee-almtal',
    name: 'GC Traunsee Almtal',
    loc: { lat: 47.95, lon: 13.86, place: 'Kirchham' },
    aliases: ['gc traunsee almtal', 'golfclub traunsee almtal', 'gc traunsee', 'golfclub traunsee', 'traunsee almtal'],
    source: 'golfclubtraunsee.at/golfplatz (Scorekarte 2025); Wertung: golf.at (Stand 15.12.2026)',
    pars: [4, 5, 3, 4, 3, 4, 4, 4, 3, 4, 4, 4, 5, 5, 4, 3, 4, 4],
    si: [4, 6, 14, 18, 12, 16, 2, 8, 10, 17, 7, 5, 9, 3, 1, 13, 11, 15],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [310, 437, 175, 283, 129, 267, 341, 277, 145, 285, 286, 349, 460, 449, 396, 182, 311, 245], m: { cr: 70.4, slope: 132 }, w: { cr: 75.9, slope: 134 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [263, 413, 159, 231, 129, 261, 288, 251, 131, 249, 235, 312, 406, 334, 364, 154, 276, 214], m: { cr: 66.9, slope: 125 }, w: { cr: 71.8, slope: 132 } }
    ]
  },
  {
    id: 'am-mondsee',
    name: 'GC am Mondsee',
    loc: { lat: 47.83, lon: 13.36, place: 'St. Lorenz' },
    aliases: ['gc am mondsee', 'golfclub am mondsee', 'golf club am mondsee', 'gc mondsee', 'golfclub mondsee', 'am mondsee'],
    source: 'golfclubmondsee.at/en/score-card (Scorekarte); Weiß dort 6248 m, golf.at 6241 m; Wertung: golf.at (Stand 16.12.2026)',
    pars: [4, 4, 3, 4, 4, 4, 5, 3, 5, 4, 5, 4, 4, 4, 3, 4, 3, 5],
    si: [11, 13, 15, 7, 1, 5, 9, 17, 3, 18, 8, 12, 16, 4, 2, 10, 14, 6],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [337, 326, 175, 403, 411, 350, 440, 174, 499, 295, 558, 393, 364, 370, 192, 310, 161, 490], m: { cr: 73.3, slope: 131 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [326, 315, 156, 377, 404, 338, 440, 160, 479, 295, 524, 376, 364, 330, 150, 293, 155, 470], m: { cr: 72.0, slope: 131 }, w: { cr: 78.3, slope: 134 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [308, 293, 154, 337, 364, 323, 394, 152, 434, 265, 495, 337, 324, 315, 118, 273, 148, 418], m: { cr: 69.2, slope: 125 }, w: { cr: 75.0, slope: 129 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [296, 281, 133, 315, 348, 306, 384, 139, 413, 242, 458, 323, 295, 301, 111, 245, 132, 393], m: { cr: 67.5, slope: 117 }, w: { cr: 73.0, slope: 128 } }
    ]
  },
  {
    id: 'maria-theresia',
    name: 'GC Maria Theresia',
    loc: { lat: 48.19, lon: 13.64, place: 'Haag am Hausruck' },
    aliases: ['gc maria theresia', 'golfclub maria theresia', 'gc maria theresia haag', 'golfclub maria theresia haag', 'maria theresia'],
    source: 'gcmariatheresia.at/golfplatz/scorekarte (Scorekarte, PDF); Wertung: golf.at (Stand 16.12.2026)',
    pars: [4, 4, 4, 4, 5, 3, 4, 3, 4, 4, 3, 5, 4, 5, 4, 5, 4, 3],
    si: [3, 9, 5, 7, 1, 17, 15, 13, 11, 6, 12, 2, 10, 8, 18, 4, 14, 16],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [409, 342, 348, 365, 453, 153, 277, 202, 280, 391, 207, 577, 362, 414, 298, 466, 284, 124], m: { cr: 73.7, slope: 134 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [385, 333, 331, 343, 427, 130, 263, 191, 270, 334, 193, 563, 349, 392, 286, 425, 261, 116], m: { cr: 71.7, slope: 132 }, w: { cr: 77.8, slope: 137 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [374, 283, 304, 310, 385, 113, 257, 168, 250, 322, 171, 518, 330, 356, 276, 403, 231, 107], m: { cr: 69.1, slope: 129 }, w: { cr: 75.3, slope: 133 } }
    ]
  },
  {
    id: 'schaerding',
    name: 'GC Schärding (Maad)',
    loc: { lat: 48.42, lon: 13.57, place: 'Taufkirchen an der Pram' },
    aliases: ['gc schärding', 'gc schaerding', 'golfclub schärding', 'golfclub schaerding', 'golfclub maad', 'gc maad', 'golfclub schärding maad', 'celtic golf course schärding', 'celtic golf course', 'schärding'],
    source: 'golfclub-schaerding.at/golfplatz (Scorekarte 2025); Wertung: golf.at, Golfclub Schärding/Maad (Stand 16.12.2026)',
    pars: [5, 5, 4, 4, 4, 3, 4, 4, 3, 4, 4, 4, 4, 4, 4, 4, 5, 3],
    si: [9, 11, 13, 15, 3, 5, 7, 1, 17, 14, 4, 2, 16, 10, 8, 12, 6, 18],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [525, 456, 346, 336, 360, 183, 373, 385, 147, 365, 441, 427, 320, 325, 378, 342, 555, 142], m: { cr: 74.5, slope: 136 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [474, 456, 346, 336, 360, 157, 337, 356, 140, 331, 402, 378, 320, 321, 378, 315, 494, 133], m: { cr: 72.4, slope: 134 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [434, 421, 307, 305, 313, 157, 337, 356, 126, 331, 322, 378, 279, 321, 333, 315, 414, 133], m: { cr: 70.1, slope: 129 }, w: { cr: 76.2, slope: 133 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [434, 421, 307, 305, 313, 121, 312, 315, 126, 301, 322, 338, 279, 279, 333, 273, 414, 117], m: { cr: 68.5, slope: 123 }, w: { cr: 74.2, slope: 130 } }
    ]
  },
  {
    id: 'pichling',
    name: 'GC Stärk Linz-Pichling',
    loc: { lat: 48.24, lon: 14.37, place: 'Linz-Pichling' },
    aliases: ['gc stärk linz pichling', 'gc staerk linz pichling', 'golfclub stärk linz pichling', 'golf club stärk linz', 'gc pichling', 'golfclub pichling', 'linz pichling', 'stärk pichling'],
    source: 'pichling.golf-staerk.at/platz (Scorecard); Wertung: golf.at (Stand 16.12.2026)',
    loop9: true,
    pars: [4, 5, 4, 4, 4, 3, 4, 4, 3],
    si: [8, 2, 5, 7, 4, 6, 1, 3, 9],
    si18: [15, 3, 9, 13, 7, 11, 1, 5, 17, 16, 4, 10, 14, 8, 12, 2, 6, 18],
    tees: [
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [246, 438, 338, 340, 349, 173, 328, 327, 114], m: { cr: 67.7, slope: 122 }, w: { cr: 73.3, slope: 126 } },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [232, 424, 328, 330, 339, 162, 315, 314, 105], m: { cr: 66.6, slope: 121 }, w: { cr: 71.8, slope: 123 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [232, 416, 301, 299, 309, 153, 286, 306, 105], m: { cr: 64.5, slope: 119 }, w: { cr: 69.8, slope: 119 } },
      { key: 'orange', label: 'Orange', color: '#F28C28', len: [232, 406, 291, 290, 299, 146, 279, 294, 95], m: null, w: { cr: 68.7, slope: 115 } }
    ]
  },
  {
    id: 'bg-beckenbauer',
    name: 'Beckenbauer Golf Course (Bad Griesbach)',
    loc: { lat: 48.41, lon: 13.19, place: 'Bad Griesbach (Penning)' },
    aliases: ['beckenbauer golf course', 'beckenbauer', 'bad griesbach beckenbauer', 'beckenbauer course', 'gc beckenbauer'],
    source: 'quellness-golf.com: Scorekarte (Score_Beckenbauer.pdf) und DGV-Vorgabentabelle (Stand 15.12.2026); Weiß/Gelb nur Herren-, Blau/Rot nur Damenwertung',
    pars: [4, 4, 5, 3, 4, 4, 3, 5, 4, 5, 4, 5, 4, 3, 4, 4, 3, 4],
    si: [5, 3, 15, 17, 1, 9, 11, 13, 7, 10, 8, 4, 12, 18, 6, 16, 14, 2],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [385, 342, 500, 198, 430, 366, 206, 529, 392, 470, 346, 518, 337, 167, 400, 323, 163, 428], m: { cr: 74.8, slope: 130 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [362, 320, 481, 182, 407, 345, 192, 494, 328, 448, 328, 479, 331, 148, 382, 301, 150, 400], m: { cr: 73.1, slope: 127 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [335, 304, 438, 168, 349, 309, 192, 412, 328, 393, 287, 429, 297, 145, 342, 279, 135, 366], m: null, w: { cr: 75.5, slope: 131 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [314, 285, 401, 149, 347, 301, 176, 377, 286, 385, 274, 405, 297, 129, 318, 258, 122, 350], m: null, w: { cr: 73.5, slope: 128 } }
    ]
  },
  {
    id: 'bg-porsche',
    name: 'Porsche Golf Course (Bad Griesbach)',
    loc: { lat: 48.41, lon: 13.19, place: 'Bad Griesbach (Penning)' },
    aliases: ['porsche golf course', 'bad griesbach porsche', 'porsche course', 'gc porsche'],
    source: 'quellness-golf.com: Scorekarte (Score_Porsche.pdf) und DGV-Vorgabentabelle (Stand 15.12.2026); Weiß/Gelb nur Herren-, Blau/Rot nur Damenwertung',
    pars: [4, 5, 4, 4, 3, 4, 3, 5, 3, 4, 5, 4, 3, 4, 5, 4, 3, 4],
    si: [7, 9, 5, 3, 11, 1, 15, 13, 17, 14, 8, 18, 12, 6, 10, 4, 16, 2],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [342, 461, 336, 423, 199, 399, 156, 464, 152, 348, 459, 315, 158, 373, 497, 355, 171, 429], m: { cr: 72.5, slope: 135 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [327, 435, 321, 395, 177, 385, 145, 445, 135, 330, 444, 304, 140, 343, 462, 340, 154, 408], m: { cr: 71.1, slope: 129 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [304, 406, 308, 360, 160, 366, 145, 383, 135, 294, 396, 264, 127, 318, 420, 314, 154, 362], m: null, w: { cr: 74.0, slope: 130 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [289, 383, 284, 348, 151, 348, 130, 383, 115, 272, 372, 239, 113, 306, 391, 295, 139, 362], m: null, w: { cr: 72.3, slope: 128 } }
    ]
  },
  {
    id: 'bg-brunnwies',
    name: 'Golfplatz Brunnwies (Bad Griesbach)',
    loc: { lat: 48.43, lon: 13.19, place: 'Bad Griesbach (Brunnwies)' },
    aliases: ['golfplatz brunnwies', 'allfinanz golfplatz brunnwies', 'brunnwies', 'bad griesbach brunnwies'],
    source: 'quellness-golf.com: Scorekarte (Score_Brunnwies.pdf) und DGV-Vorgabentabelle (Stand 15.12.2026); Weiß/Gelb nur Herren-, Blau/Rot nur Damenwertung; Lochlängen Weiß/Gelb laut Scorekarte, deren Summe 5 bzw. 14 m über der aufgedruckten Gesamtlänge liegt',
    pars: [4, 4, 3, 4, 4, 3, 5, 3, 4, 5, 4, 4, 5, 3, 5, 4, 3, 4],
    si: [11, 5, 15, 7, 1, 17, 9, 13, 3, 12, 10, 8, 2, 18, 6, 14, 16, 4],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [314, 403, 192, 331, 368, 144, 503, 167, 384, 521, 361, 366, 499, 174, 450, 325, 199, 418], m: { cr: 73.3, slope: 133 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [304, 383, 180, 315, 359, 130, 490, 167, 347, 494, 336, 349, 372, 155, 439, 314, 180, 389], m: { cr: 70.9, slope: 132 }, w: null, pars: [4, 4, 3, 4, 4, 3, 5, 3, 4, 5, 4, 4, 4, 3, 5, 4, 3, 4] },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [272, 358, 156, 294, 319, 122, 436, 155, 324, 453, 322, 319, 441, 140, 395, 295, 175, 368], m: null, w: { cr: 75.2, slope: 128 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [259, 339, 127, 276, 304, 119, 436, 145, 303, 438, 299, 305, 332, 124, 382, 289, 157, 342], m: null, w: { cr: 72.5, slope: 125 }, pars: [4, 4, 3, 4, 4, 3, 5, 3, 4, 5, 4, 4, 4, 3, 5, 4, 3, 4] }
    ]
  },
  {
    id: 'bg-lederbach',
    name: 'Golfplatz Lederbach (Bad Griesbach)',
    loc: { lat: 48.43, lon: 13.19, place: 'Bad Griesbach (Lederbach)' },
    aliases: ['golfplatz lederbach', 'lederbach', 'bad griesbach lederbach'],
    source: 'quellness-golf.com: Scorekarte (Score_Lederbach.pdf) und DGV-Vorgabentabelle (Stand 15.12.2026); Weiß/Gelb nur Herren-, Blau/Rot nur Damenwertung',
    pars: [4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 3, 4, 3, 5, 4],
    si: [5, 15, 7, 13, 3, 9, 17, 11, 1, 4, 18, 6, 12, 14, 10, 16, 8, 2],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [397, 139, 532, 283, 342, 165, 480, 323, 385, 364, 155, 505, 279, 179, 391, 153, 499, 384], m: { cr: 72.3, slope: 134 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [369, 139, 515, 271, 333, 158, 467, 315, 377, 345, 139, 485, 260, 179, 370, 132, 472, 373], m: { cr: 70.8, slope: 133 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [348, 130, 492, 259, 305, 139, 425, 281, 346, 333, 122, 467, 240, 150, 346, 115, 446, 334], m: null, w: { cr: 74.3, slope: 131 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [323, 130, 480, 259, 281, 132, 405, 274, 338, 319, 122, 450, 240, 150, 330, 115, 427, 316], m: null, w: { cr: 73.1, slope: 130 } }
    ]
  },
  {
    id: 'bg-uttlau',
    name: 'Golfplatz Uttlau (Bad Griesbach)',
    loc: { lat: 48.43, lon: 13.19, place: 'Bad Griesbach (Uttlau)' },
    aliases: ['golfplatz uttlau', 'st wolfgang golfplatz uttlau', 'uttlau', 'bad griesbach uttlau'],
    source: 'quellness-golf.com: Scorekarte (Score_Uttlau.pdf) und DGV-Vorgabentabelle (Stand 15.12.2026); Weiß/Gelb nur Herren-, Blau/Rot nur Damenwertung',
    pars: [4, 5, 4, 3, 4, 4, 4, 5, 3, 4, 3, 5, 4, 3, 4, 5, 3, 5],
    si: [7, 11, 1, 13, 15, 3, 9, 5, 17, 6, 16, 8, 10, 18, 2, 12, 14, 4],
    tees: [
      { key: 'weiss', label: 'Weiß', color: '#F4F4F4', len: [284, 537, 401, 190, 338, 335, 381, 491, 117, 397, 150, 459, 281, 138, 409, 465, 196, 492], m: { cr: 73.2, slope: 140 }, w: null },
      { key: 'gelb', label: 'Gelb', color: '#F2C200', len: [284, 519, 370, 190, 324, 327, 371, 468, 117, 375, 145, 440, 273, 119, 376, 454, 191, 475], m: { cr: 71.9, slope: 136 }, w: null },
      { key: 'blau', label: 'Blau', color: '#2D6BD6', len: [274, 503, 364, 172, 308, 299, 349, 434, 101, 347, 119, 421, 243, 117, 355, 412, 181, 441], m: null, w: { cr: 75.4, slope: 137 } },
      { key: 'rot', label: 'Rot', color: '#D23B3B', len: [274, 477, 341, 152, 295, 275, 267, 414, 86, 332, 119, 390, 217, 101, 347, 390, 169, 428], m: null, w: { cr: 73.3, slope: 131 } }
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
