/* Golf Pocket Trainer – Inhaltsdaten: scratch.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   SPIELSTRATEGIE · 8 PRINZIPIEN (früher „Weg zu Scratch · 8 Säulen“)
   Was Scratch-Golfer anders machen. Die ids bleiben (scratch-…), weil Fortschritt,
   XP und die Challenge „Weg zu Scratch“ daran hängen.
   term: der Fachbegriff, klein hinter dem Titel.
   leaks: Coach-Baustellen (coachLeaks), zu denen dieses Prinzip passt.
   core: der Kern in ein, zwei Sätzen (Strategie-Minute auf „Heute“), cue: ein Satz fürs Runden-Briefing.
   ======================================================================== */
const SCRATCH_CATEGORIES = [
  { key: 'all', label: 'Alle (8)' },
  { key: 'strategy', label: 'Platzstrategie' },
  { key: 'longgame', label: 'Abschlag & Eisen' },
  { key: 'shortgame', label: 'Wedges & Putten' },
  { key: 'mental', label: 'Training & Kopf' }
];

const SCRATCH_PILLARS = [
  {
    id: 'scratch-no-doubles',
    core: 'Scratch-Golfer machen kaum mehr Birdies als du – aber fast keine Doppelbogeys. Nach einem Fehler holen sie den Ball sicher zurück, statt das Wunder zu suchen.',
    cue: 'Nach einem Fehlschlag sicher zurück aufs Fairway. Ein Bogey ist okay.',
    category: 'strategy',
    categoryLabel: 'Platzstrategie',
    impactTag: 'Spart ~3,5 Schläge / Runde',
    title: '1. Keine Doppelbogeys, keine Strafschläge',
    term: 'No-Double-Bogey-Regel',
    leaks: ['penalty', 'doubles'],
    summary: 'Der größte Unterschied zwischen HCP 10 und Scratch liegt nicht in der Anzahl der Birdies (ca. 2 pro Runde), sondern darin, dass Doppelbogeys und Strafschläge nahezu komplett verschwinden.',
    actionSteps: [
      'Spiele vom Tee nur einen Schläger, mit dem deine Streuung innerhalb der Fairway- bzw. Rough-Breite bleibt – niemals den Driver erzwingen, wenn bei 230 m Aus oder Wasser lauert.',
      'Nach einem Fehlschlag in den Wald gilt ausschließlich der sicherste Chip quer zurück aufs Fairway („Take your medicine“) – niemals durch eine 1-Meter-Lücke zwischen Bäumen zocken.',
      'Vermeide konsequent die „Short Side“: Steckt die Fahne rechts nahe am Bunker, ziele immer auf die linke bzw. mittlere Grünhälfte.'
    ],
    benchmark: 'Maximal 1 Strafschlag alle 2 Runden (Ø 0,6 / Runde) und weniger als 0,5 Doppelbogeys pro 18 Loch.'
  },
  {
    id: 'scratch-decade-targets',
    core: 'Niemand trifft genau den Punkt. Zielst du auf die Grünmitte, landet auch ein ungenauer Schlag meist noch auf dem Grün – zielst du auf eine Fahne am Rand, oft im Bunker.',
    cue: 'Ab 130 m auf die Grünmitte zielen, egal wo die Fahne steckt.',
    category: 'strategy',
    categoryLabel: 'Platzstrategie',
    impactTag: 'Spart ~2,0 Schläge / Runde',
    title: '2. Grünmitte statt Fahne: Zielen nach deiner Streuung',
    term: 'DECADE-Zielwahl',
    leaks: ['approach'],
    summary: 'Kein Mensch schlägt einen Golfball auf den Punkt. Scratch-Golfer kennen ihren realen Streuungskreis (ca. 16–20 m aus 140 m) und platzieren die Mitte dieses Kreises so, dass beide Ränder sicher liegen.',
    actionSteps: [
      'Ziele bei Annäherungen über 130 m grundsätzlich auf die Mitte des Grüns – unabhängig davon, wo die Fahne steckt.',
      'Greife nur dann eine Fahne direkt an, wenn du ein Wedge (unter 100 m) in der Hand hast UND kein Wasser oder tiefer Bunker auf der Fahnenseite liegt.',
      'Wähle bei der Schlägerwahl immer die Carry-Distanz bis zur Grünmitte/Hinterkante – die meisten Amateure lassen ihre Annäherungen zu kurz.'
    ],
    benchmark: 'Mindestens 11 Greens in Regulation (60 % GIR) pro Runde.'
  },
  {
    id: 'scratch-ott',
    core: 'Wenn dein Ball nur zu einer Seite ausbricht, kannst du die ganze Fairwaybreite nutzen: Du zielst auf die Seite, von der er wegkurvt. So bleibt fast jeder Abschlag im Spiel.',
    cue: 'Auf die Seite zielen, von der dein Ball wegkurvt. Wo es eng ist: Hybrid statt Driver.',
    category: 'longgame',
    categoryLabel: 'Abschlag & Eisen',
    impactTag: 'Mehr Fairways, weniger Strafen',
    title: '3. Vom Tee nur eine Fehlerseite',
    term: 'One-Way Miss',
    leaks: ['tee'],
    summary: 'Ein Scratch-Golfer eliminiert eine Seite des Golfplatzes komplett (entweder spielt er nur einen kontrollierten Fade oder nur einen Draw), sodass der Ball niemals nach links UND rechts ausbricht.',
    actionSteps: [
      'Lege dich auf eine Standard-Flugkurve vom Tee fest (z. B. leichter Fade) und ziele konsequent auf die linke Fairwayseite.',
      'Nutze den Fairway-Finder (3 cm kürzer gegriffener Driver oder Holz 3) auf allen Par 4 unter 350 m.',
      'Tracke auf der Scorekarte nicht nur „Fairway getroffen“, sondern „Freie Sicht & voller Schwung zum Grün möglich“ (Ziel: ≥ 12 von 14 Abschlägen).'
    ],
    benchmark: 'Carry-Distanz mit dem Driver von 225–245 m+ bei unter 1 Strafschlag alle 2 Runden.'
  },
  {
    id: 'scratch-wedge-matrix',
    core: 'Zwischen 40 und 110 m verlieren viele Schläge, weil sie schätzen. Wer für jedes Wedge drei Rückschwung-Längen kennt, hat für fast jede Distanz einen festen Schlag.',
    cue: 'Lieber auf deine Lieblings-Distanz vorlegen als einen halben Schlag dazwischen.',
    category: 'shortgame',
    categoryLabel: 'Wedges & Putten',
    impactTag: 'Bereich 40–110 m',
    title: '4. Feste Wedge-Längen statt Schätzen',
    term: 'Wedge-Matrix · Uhren-System',
    leaks: [],
    summary: 'Zwischen 40 und 110 Metern dürfen keine Schätzschläge passieren. Scratch-Golfer haben für ihre 3–4 Wedges jeweils 3 feste Rückschwung-Längen (Uhren-System) auf dem Launch Monitor vermessen.',
    actionSteps: [
      'Vermesse deine 4 Wedges (PW, 52°, 56°, 60°) mit Hüft- (8 Uhr), Brust- (9 Uhr) und Schulter-Rückschwung (10 Uhr) – das ergibt 12 feste Carry-Zahlen.',
      'Schwinge bei allen Teil-Wedges mit demselben ruhigen Rhythmus wie bei einem Pitch und kontrolliere die Flugbahn niedrig (Spin-Loft).',
      'Lege dir auf Par 5s den zweiten Schlag immer exakt auf deine Lieblings-Wedge-Distanz (z. B. 75 m) vor.'
    ],
    benchmark: 'Durchschnittliche Nähe zum Loch (Proximity) von unter 7 m bei Schlägen aus 40–100 m (Tour-Spieler: ca. 5–6 m).'
  },
  {
    id: 'scratch-scrambling',
    core: 'Ein verfehltes Grün muss kein Bogey sein. Der einfachste Schlag ans Loch rettet am öftesten das Par: Putten vor Chippen vor Pitchen.',
    cue: 'Rund ums Grün putten, wo es geht – sonst flach chippen.',
    category: 'shortgame',
    categoryLabel: 'Wedges & Putten',
    impactTag: 'Spart ~2,5 Schläge / Runde',
    title: '5. Rund ums Grün retten und Par 5 nutzen',
    term: 'Up & Down · Scrambling',
    leaks: [],
    summary: 'Wenn ein Scratch-Golfer 7 Grüns verfehlt, rettet er auf 4 dieser 7 Löcher dennoch das Par – und nutzt Par-5-Löcher konsequent als Scoring-Chancen.',
    actionSteps: [
      'Spiele rund ums Grün immer den Schlag mit dem geringsten Risiko: Putter vor Chip mit Eisen 8/9 vor Lob Wedge.',
      'Bringe jeden Bunkerschlag zuverlässig beim ersten Versuch aufs Grün (max. 4–5 m an die Fahne) – ein verfehlter Bunkerschlag kostet sofort 2 Schläge.',
      'Auf Par 5s: Greife das Grün mit dem 2. Schlag nur an, wenn kein Wasser/Aus im Spiel ist – sonst exakt auf 75–85 m vorlegen.'
    ],
    benchmark: '55 % Up & Down Quote (Scrambling) und ein Par-5-Durchschnittsscore von unter 4,9.'
  },
  {
    id: 'scratch-putting',
    core: 'Aus 1 m lochen gute Spieler fast alles, aus 6 m nur selten. Darum: kurze Putts sicher lochen und lange Putts nur nah ans Loch legen – dann gibt es kaum 3-Putts.',
    cue: 'Bei langen Putts zählt nur das Tempo: Ziel ist ein 1-Meter-Kreis ums Loch.',
    category: 'shortgame',
    categoryLabel: 'Wedges & Putten',
    impactTag: 'Max. 29–30 Putts / Runde',
    title: '6. Kurze Putts lochen, lange ans Loch legen',
    term: 'Lag Putting',
    leaks: ['putting'],
    summary: 'Tour- und Scratch-Spieler lochen aus 6 Metern nur ca. 15 % ihrer Putts – aber aus 1 m lochen sie fast alles, aus 1,5 m rund drei Viertel, und 3-Putts sind selten.',
    actionSteps: [
      'Trainiere den „1,5-Meter-Uhr-Drill“ (8 Bälle rund ums Loch): Verlasse das Übungsgrün erst, wenn 16 Putts in Folge gelocht wurden.',
      'Bei Putts über 9 Meter (Lag Putts) zählt nur die Geschwindigkeit: Stelle dir einen 1-Meter-Kreis um das Loch vor und fokussiere dich zu 90 % auf das Tempo.',
      'Lies das Grün bereits beim Herangehen aus der tiefsten Perspektive (AimPoint / Gefälle spüren), um die Routine am Ball unter 15 Sekunden zu halten.'
    ],
    benchmark: 'Mindestens 3 von 4 Putts aus 1,5 m gelocht und maximal 0,7 3-Putts pro Runde.'
  },
  {
    id: 'scratch-practice',
    core: 'Hundert Bälle mit demselben Schläger aufs selbe Ziel fühlen sich gut an, helfen auf dem Platz aber wenig. Wechsle Schläger und Ziel und gib jedem Ball eine Konsequenz.',
    cue: 'Jeder Schlag ist ein Ernstfall: volle Routine, auch beim kurzen Putt.',
    category: 'mental',
    categoryLabel: 'Training & Kopf',
    impactTag: 'Von der Range auf den Platz',
    title: '7. Unter Druck üben statt Bälle klopfen',
    term: '70/30-Trainingsregel',
    leaks: [],
    summary: 'Wer auf der Range 100 Bälle mit demselben Eisen auf dasselbe Ziel schlägt, trainiert ohne Konsequenzen. Scratch-Golfer verbringen 70 % ihrer Zeit unter simuliertem Platzdruck.',
    actionSteps: [
      '30 % Block-Training (Technik mit Alignment-Sticks & Video), 70 % Random- & Druck-Training (bei jedem Ball Schläger und Ziel wechseln).',
      'Spiele auf dem Übungsgrün „Par 18“ (9 verschiedene Chip- & Putt-Stationen): Jeder verfehlte Up & Down bedeutet sofort ein Bogey.',
      'Führe nach jeder Runde eine 2-Minuten-Statistik (Fairways, GIR, Up & Downs, Putts, Strafschläge), um dein größtes Score-Leck gezielt zu trainieren.'
    ],
    benchmark: 'Mindestens 50 % der gesamten Trainingszeit auf Kurzspiel (unter 80 m) und Putten verwenden.'
  },
  {
    id: 'scratch-mental',
    core: 'Ein schlechter Schlag passiert jedem. Gefährlich wird erst der Ärger, den du zum nächsten Schlag mitnimmst. Hinter dem Ball entscheiden, am Ball nur noch schwingen.',
    cue: 'Nach einem Fehler 10 Sekunden ärgern, dann Schläger ins Bag und abhaken.',
    category: 'mental',
    categoryLabel: 'Training & Kopf',
    impactTag: 'Ruhe nach Fehlern',
    title: '8. Nach dem Fehler: 10 Sekunden, dann abhaken',
    term: 'Think Box / Play Box',
    leaks: [],
    summary: 'Ein Bogey oder ein unglücklicher Bounce gehört zu jeder 72er-Runde. Scratch-Golfer verhindern, dass aus einem Bogey durch Frust ein Doppelbogey auf dem nächsten Tee wird.',
    actionSteps: [
      'Think Box (hinter dem Ball): Hier analysierst du Wind, Lage, Distanz und Schlägerwahl – sobald du die Linie über den Ball trittst, wird nicht mehr gezweifelt.',
      'Play Box (am Ball): Kein technischer Schwunggedanke mehr! Nur noch Zielbild, Rhythmus (3:1) und volle Entschlossenheit.',
      '10-Sekunden-Reset: Nach einem schlechten Schlag darfst du 10 Sekunden lang analysieren oder dich ärgern – sobald der Schläger zurück ins Bag kommt, ist der Schlag gelöscht.'
    ],
    benchmark: 'Keine zwei Bogeys in Folge („Bounce-Back-Mentalität“) und konstante Routine auf allen 18 Löchern.'
  }
];
