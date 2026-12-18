/* Golf Pocket Trainer – Inhaltsdaten: drills.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   TRAINING & DRILLS (RUBRIKEN NACH THEMA, ORT GETRENNT)
   ======================================================================== */
/* Rubriken (v4.83.0): Thema wie unter Performance – Abschlag, Annäherung, Kurzspiel, Putten – plus
   Grundlagen, Platz & Kopf und Fitness. „discipline“ bleibt die interne Einteilung für Tagestraining und
   Challenges (z. B. 'indoor' = Drill für zu Hause), „topic“ ist die Rubrik, die die App anzeigt. */
const DRILL_TOPICS = [
  { key: 'tee', label: 'Abschlag', icon: 'sports_golf', heading: 'Abschlag: Driver-Drills für Richtung und Länge' },
  { key: 'approach', label: 'Annäherung', icon: 'golf_course', heading: 'Annäherung: Eisen-Drills, Treffmoment und Draw & Fade' },
  { key: 'short', label: 'Kurzspiel', icon: 'flag', heading: 'Kurzspiel: Chippen, Pitchen und Bunker' },
  { key: 'putting', label: 'Putten', icon: 'adjust', heading: 'Putten: Startlinie und Tempo' },
  { key: 'basics', label: 'Grundlagen', icon: 'foundation', heading: 'Grundlagen: Setup, Griff und Schwungablauf' },
  { key: 'course', label: 'Platz & Kopf', icon: 'psychology', heading: 'Platz & Kopf: Drucktraining, Routine und Entscheidungen' },
  { key: 'fitness', label: 'Fitness', icon: 'fitness_center', heading: 'Fitness: Beweglichkeit, Kraft, Stabilität und Ausdauer' }
];
// Orte (wie im Tagestraining): ein Drill kann an mehreren Orten gehen
const DRILL_PLACES = [
  { key: 'any', label: 'Überall', icon: 'public' },
  { key: 'range', label: 'Range', icon: 'sports_golf' },
  { key: 'green', label: 'Übungsgrün', icon: 'flag' },
  { key: 'home', label: 'Zuhause', icon: 'home' },
  { key: 'gym', label: 'Fitnessstudio', icon: 'fitness_center' },
  // v4.223.0: Platz-Drills für die Trainingsrunde (data/course-drills.js) – eigene Ansicht auf der Drills-Seite
  { key: 'course', label: 'Platz', icon: 'golf_course' }
];

const TRAINING_DRILLS = [
  {
    id: 'drill-driver-headcover',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Headcover-Gate gegen den Slice',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Driver, hohes Tee, 1 Schlägerhaube (Headcover)',
    steps: [
      'Lege deine Driver-Haube ca. 20 cm hinter den aufgeteeten Ball (Richtung rechter Fuß) und ca. 10 cm weiter von dir weg als die Ball-Ziel-Linie.',
      'Schwinge im 75%-Tempo so von innen nach außen, dass der Schlägerkopf die Haube nicht berührt.',
      'Steigere das Tempo erst, wenn 5 Bälle in Folge ohne Berührung sauber starten.'
    ],
    successGoal: '8 von 10 Drives starten rechts vom Ziel oder gerade, ohne die Haube zu treffen.',
    videoId: 'xRsbZTr38zc',
    videoTitle: 'Basket Gate – Übung gegen den Slice beim Golf',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-driver-step',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Step-Drill für Sequenz & Aufwärtswinkel',
    durationBalls: '12 Bälle · ca. 8 Min.',
    setupMaterial: 'Driver, mittelhohes Tee',
    steps: [
      'Stelle beide Füße zu Beginn eng zusammen, während der Ball vor deiner späteren linken Ferse liegt.',
      'Starte den Rückschwung und mache kurz vor dem Umkehrpunkt einen Schritt mit dem linken Fuß Richtung Ziel.',
      'Schwinge flüssig durch, während der Oberkörper hinter dem Ball bleibt.'
    ],
    successGoal: 'Spürbar bessere Gewichtsverlagerung und höherer, kraftvoller Ballstart.',
    videoId: '98wdSn_D0JI',
    videoTitle: 'Golf Training Drive: Gewicht richtig verteilt = längere Drives',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-iron-towel',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Handtuch-Drill für sauberen Ball-Boden-Kontakt',
    durationBalls: '20 Bälle · ca. 12 Min.',
    setupMaterial: 'Eisen 7, flach gefaltetes Golfhandtuch',
    steps: [
      'Lege ein flach gefaltetes Handtuch exakt eine Handbreit (ca. 12 cm) hinter den Ball.',
      'Schlage den Ball mit Eisen 7, ohne im Abschwung das Handtuch zu berühren.',
      'Halte dabei 60 % Startgewicht links und führe die Hände vor dem Schlägerkopf durch den Ball.'
    ],
    successGoal: '10 saubere Treffer in Folge, ohne dass das Handtuch verrutscht.',
    videoId: 'dKkA0KyVNKw',
    videoTitle: 'Konstante Eisen dank Handtuch-Drill',
    videoChannel: 'Golfundich',
    videoDuration: ''
  },
  {
    id: 'drill-iron-line',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Rasenlinie-Drill (Low-Point-Kontrolle)',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 8/9, Kreidespray oder Alignment-Stick auf Rasen',
    steps: [
      'Ziehe eine gerade Linie quer zur Ziellinie auf dem Rasen und lege jeweils einen Ball direkt auf diese Linie.',
      'Schlage die Bälle und kontrolliere nach jedem Schlag, wo dein Divot beginnt.',
      'Das Divot soll genau auf der Linie oder zielseitig davon beginnen – also erst Ball, dann Rasen.'
    ],
    successGoal: 'Mindestens 12 von 15 Divots beginnen auf der Linie oder zielseitig davon.',
    videoId: 'fIRndq3lXlk',
    videoTitle: 'Zuerst der Ball, dann der Boden (Golf Technik)',
    videoChannel: 'Einfach besser golfen',
    videoDuration: ''
  },
  {
    id: 'drill-wedge-towel',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    title: 'Landehandtuch-Challenge (30 / 45 / 60 m)',
    durationBalls: '18 Bälle · ca. 15 Min.',
    places: ['range'],
    setupMaterial: 'Sand Wedge (56°), 1 Handtuch als Landezone',
    steps: [
      'Lege ein Handtuch bei 30 Metern auf das Pitching-Grün oder die Range.',
      'Spiele 6 Bälle mit dem 8-Uhr-Schwung mit dem Ziel, den ersten Bodenkontakt exakt auf dem Handtuch zu setzen.',
      'Wiederhole die Übung auf 45 m (9 Uhr) und 60 m (10 Uhr).'
    ],
    successGoal: 'Mindestens 4 von 6 Bällen landen innerhalb eines 2-Meter-Radius um das Handtuch.',
    videoId: 'MZZ_jdZ56_A',
    videoTitle: 'Golf Pitch: Die schwierigen halben Entfernungen (30–70 m)',
    videoChannel: 'Vaughan spielt den Platz',
    videoDuration: '05:16'
  },
  {
    id: 'drill-wedge-onehand',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    title: 'Rechts-Hand-Only Bounce-Drill',
    durationBalls: '12 Bälle · ca. 8 Min.',
    setupMaterial: 'Sand Wedge (56°)',
    steps: [
      'Greife das Sand Wedge nur mit der rechten Hand und lege die linke Hand an deine rechte Schulter.',
      'Spiele kleine 15-Meter-Pitches und lasse die Sohle (Bounce) weich über den Rasen gleiten.',
      'Spüre, wie sich die Brustkorb-Rotation mit dem Schlägerkopf synchronisiert.'
    ],
    successGoal: 'Kein Eingraben der Vorderkante – weiche, hohe Flugkurve.',
    videoId: 'SEXD-jqF088',
    videoTitle: 'Eine einfache Methode, Bounce deines Wedges zu nutzen',
    videoChannel: 'Einstellig Golf',
    videoDuration: ''
  },
  {
    id: 'drill-putt-gate',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Tee-Tor (Startlinien-Drill aus 1,5 m)',
    durationBalls: '20 Putts · ca. 10 Min.',
    setupMaterial: 'Putter, 2 Tees, 1 Golfball',
    steps: [
      'Stecke 30 cm vor dem Ball zwei Tees so ins Grün, dass der Ball gerade so hindurchpasst (ca. 5 cm Breite).',
      'Putte 20 Bälle aus 1,5 m Entfernung durch das Tee-Tor in das Loch.',
      'Halte den Kopf still, bis der Ball das Tor passiert hat.'
    ],
    successGoal: '15 von 20 Putts laufen berührungsfrei durch das Tor ins Loch.',
    videoId: 'lS_B2dkpZB0',
    videoTitle: 'Putt-Training: Richtungskontrolle beim Putten',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-putt-ladder',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Leiter-Drill für perfekte Längenkontrolle',
    durationBalls: '15 Putts · ca. 12 Min.',
    setupMaterial: 'Putter, 4 Tees im Abstand von 4, 6, 8 und 10 m',
    steps: [
      'Stecke vier Tees im Abstand von 4 m, 6 m, 8 m und 10 m hintereinander ins Grün.',
      'Putte den ersten Ball knapp hinter Tee 1 (4 m), den zweiten hinter Tee 2 (6 m) usw.',
      'Jeder Ball muss weiter rollen als der vorherige, aber innerhalb von 60 cm hinter seinem Tee stoppen.'
    ],
    successGoal: 'Alle 4 Stufen in einem Durchgang ohne 3-Putt-Distanz absolvieren.',
    videoId: 'PI9o7pwJpbc',
    videoTitle: 'Putts richtig dosieren – Längenkontrolle beim Putten',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-basics-rails',
    discipline: 'basics',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Eisenbahnschienen-Setup mit 2 Alignment-Sticks',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 7, 2 Alignment-Sticks (oder 2 Schläger)',
    steps: [
      'Lege Stick 1 knapp hinter dem Ball parallel zur Ball-Ziel-Linie (Richtung Ziel zeigend) und Stick 2 parallel dazu vor deine Zehenspitzen.',
      'Baue bei jedem einzelnen Ball deine komplette Pre-Shot-Routine von hinten auf.',
      'Prüfe vor dem Abzug, ob Hüfte und Schultern exakt parallel zu Stick 2 stehen.'
    ],
    successGoal: '100 % reproduzierbare Ausrichtung ohne unbewusstes Rechts-Zielen.',
    videoId: 'EjK3jMyGE5w',
    videoTitle: 'Ausrichtungsstäbe: Das unterschätzte Tool – 7 Trainingsideen',
    videoChannel: 'Vaughan spielt den Platz',
    videoDuration: ''
  },
  {
    id: 'drill-basics-gripcheck',
    discipline: 'basics',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: '2-Knöchel- & 4/10-Griffdruck-Check',
    durationBalls: '10 Bälle · ca. 7 Min.',
    setupMaterial: 'Eisen 8',
    steps: [
      'Greife den Schläger in Brusthöhe vor dem Körper und prüfe die 2 Knöchel der linken Hand.',
      'Setze den Schläger ab und senke den Griffdruck bewusst auf Stufe 4 von 10.',
      'Schwinge im 70%-Tempo und achte darauf, dass sich der Griff im Umkehrpunkt nicht verdreht.'
    ],
    successGoal: 'Spürbar freiere Handgelenksaktion und geradere Ballstarts.',
    videoId: '8eXEvgmWB5M',
    videoTitle: 'Neutraler Golfgriff – so greifst du den Schläger richtig',
    videoChannel: 'Golfreich',
    videoDuration: ''
  },
  {
    id: 'drill-shaping-9window',
    discipline: 'shaping',
    topic: 'approach',
    disciplineLabel: 'Annäherung · Draw & Fade',
    title: 'Wechsel-Challenge: Draw & Fade im Wechsel',
    durationBalls: '16 Bälle · ca. 12 Min.',
    setupMaterial: 'Eisen 6 oder Holz 3, 1 Zielmarkierung',
    steps: [
      'Schlage Ball 1 als kontrollierten Draw (rechter Fuß zurück, Schlagfläche zum Ziel).',
      'Schlage Ball 2 als kontrollierten Fade (linker Fuß zurück, Schlagfläche zum Ziel).',
      'Wechsle bei jedem Ball bewusst die Flugkurve ab.'
    ],
    successGoal: 'Mindestens 10 von 16 Bällen zeigen die jeweils geplante Kurvenrichtung.',
    videoId: '_hE4UVhA1kU',
    videoTitle: 'Golf Training Schwung: So einfach sind Draw und Fade',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-shaping-startline',
    discipline: 'shaping',
    topic: 'approach',
    disciplineLabel: 'Annäherung · Draw & Fade',
    title: 'Zielkorridor-Startlinien-Test',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 7, Alignment-Stick 3 m vor dem Ball',
    steps: [
      'Stecke einen Alignment-Stick 3 Meter vor dem Ball in den Boden.',
      'Für einen Draw muss jeder Ball RECHTS am Stick vorbeistarten und nach links zurückkurven.',
      'Für einen Fade muss jeder Ball LINKS am Stick vorbeistarten und nach rechts kurven.'
    ],
    successGoal: 'Verständnis und Kontrolle über Startrichtung vs. Kurve.',
    videoId: 'ZnDJUYbsEIE',
    videoTitle: 'Fade & Draw – Die Unterschiede',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-warmup-par4',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Par-4 Simulation (Druck-Test vor Tee 1)',
    durationBalls: '6 Bälle · ca. 6 Min.',
    setupMaterial: 'Driver, Eisen 7, Pitching Wedge',
    steps: [
      'Simuliere Loch 1 deines Heimatplatzes mit voller Pre-Shot-Routine: Erst Driver auf einen 25 m breiten Fairway-Korridor.',
      'Danach sofort mit Eisen 7 auf eine konkrete Range-Fahne spielen.',
      'Falls der Fairway-Korridor verfehlt wurde, folgt ein realistischer Recovery-Chip mit dem Wedge.'
    ],
    successGoal: '2 simulierte Pars in Folge vor dem Gang zu Tee 1.',
    videoId: 'FJAxpE2N1pU',
    videoTitle: 'Von der Driving Range auf den Platz bringen – so klappt’s!',
    videoChannel: 'Einfach besser golfen',
    videoDuration: ''
  },
  {
    id: 'drill-warmup-1ball',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: '1-Ball-Fokus-Challenge (Kein zweiter Versuch)',
    durationBalls: '9 Bälle · ca. 9 Min.',
    setupMaterial: '9 verschiedene Schläger aus dem Bag',
    steps: [
      'Wähle für jeden der 9 Bälle ein neues Ziel und einen anderen Schläger.',
      'Führe jedes Mal die komplette Routine (Ziel, Probeschwung, Fokus) aus.',
      'Bewerte jeden Schlag ehrlich mit Fairway/Grün getroffen oder verfehlt.'
    ],
    successGoal: 'Mindestens 6 von 9 Bällen landen im gewählten Zielkorridor.',
    videoId: 'TBdcRyDz6AM',
    videoTitle: 'Platznahes Driving Range Training',
    videoChannel: 'HIO Fitting',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-ruler',
    discipline: 'indoor',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Wohnzimmer-Lineal & Trinkglas Putting-Drill',
    durationBalls: '20 Putts · ca. 10 Min.',
    setupMaterial: 'Putter, 1 m Metall-Lineal (oder Holzleiste), 1 liegendes Trinkglas',
    steps: [
      'Lege den Golfball auf das Anfangsloch eines 1 Meter langen flachen Metall-Lineals auf dem Teppich.',
      'Putte den Ball so gerade entlang der Linealkante, dass er erst am Ende herunterrollt und in ein flach hingelegtes Trinkglas (oder Putt-Cup) läuft.',
      'Fällt der Ball seitlich vom Lineal herunter, stand die Schlagfläche im Treffmoment nicht gerade zur Linie.'
    ],
    successGoal: '10 Putts in Folge über das komplette 1-Meter-Lineal ins Glas rollen lassen.',
    videoId: 'Aw8qsRdLXuk',
    videoTitle: 'Die richtige Puttbewegung zu Hause trainieren',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-mirror',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Ganzkörperspiegel-Setup & Griff-Check (Ohne Schwung)',
    durationBalls: 'Ohne Ball · ca. 8 Min.',
    setupMaterial: 'Eisen 7 oder Wedge, Ganzkörperspiegel (oder Terrassentür)',
    steps: [
      'Stelle dich seitlich vor den Spiegel und prüfe deine Hüftbeuge, den geraden Rücken und den 1-Faustbreit-Abstand der Hände.',
      'Drehe dich frontal zum Spiegel, greife den Schläger neu und kontrolliere die 2 Knöchel der linken Hand sowie den Spine Tilt.',
      'Löse den Griff, schüttle die Arme aus und baue das Setup 10-mal hintereinander in unter 8 Sekunden exakt wieder auf.'
    ],
    successGoal: '10 identische, athletische Setups ohne Nachkorrigieren im Spiegel.',
    videoId: 'BtgECjQ4qkw',
    videoTitle: 'Training Tuesday – Setup-Position',
    videoChannel: 'Golfschule Matthias Kraus',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-wallhip',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Hüftrotations- & Schwungsequenz-Drill an der Wand',
    durationBalls: '15 Wiederholungen · ca. 7 Min.',
    setupMaterial: 'Kein Schläger nötig (100 % deckensicher), freie Zimmerwand',
    steps: [
      'Stelle dich in Golf-Ansprechhaltung so vor eine Wand, dass dein Gesäß die Wand leicht berührt.',
      'Verschränke die Arme über der Brust und drehe in den Rückschwung: Die rechte Gesäßhälfte drückt gegen die Wand.',
      'Drehe in den Abschwung: Jetzt muss die linke Gesäßhälfte die Wand berühren – löst sich das Becken von der Wand, hast du Early Extension.'
    ],
    successGoal: '15 langsame, kontrollierte Wiederholungen mit dauerhaftem Wandkontakt.',
    videoId: 'AmUjUjOJnDw',
    videoTitle: 'Der Einsatz der Hüfte im Golfschwung (Übung für zu Hause)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-cushion',
    discipline: 'indoor',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    title: 'Sofakissen-Chipping mit Schaumstoffbällen',
    durationBalls: '15 Schaumstoffbälle · ca. 10 Min.',
    setupMaterial: 'Pitching Wedge / Sand Wedge, Schaumstoff- oder Tischtennisbälle, Sofakissen',
    steps: [
      'Lege ein dickes Sofakissen in 3 bis 4 Metern Entfernung auf den Teppich (nutze eine kleine Chipping-Matte zum Schutz des Bodens).',
      'Spiele kurze, kontrollierte Schulter-Pendel-Chips mit Schaumstoffbällen und 70 % Gewicht auf dem linken Fuß.',
      'Konzentriere dich darauf, den Schaumstoffball sanft auf dem Kissen landen zu lassen, ohne die Handgelenke zu knicken.'
    ],
    successGoal: '10 von 15 Schaumstoffbällen landen direkt auf dem Sofakissen.',
    videoId: 'HoJl7K68Nqg',
    videoTitle: 'Golf Training Indoor: Chippen im Wohnzimmer',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-driver-teeheight',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Treffpunkt-Check: Mitte der Schlagfläche',
    durationBalls: '12 Bälle · ca. 8 Min.',
    setupMaterial: 'Driver, Tees, Fußspray oder Trockenshampoo für die Schlagfläche',
    steps: [
      'Sprühe die Schlagfläche dünn ein – jeder Treffer hinterlässt einen sichtbaren Abdruck.',
      'Schlage 3 Bälle mit deiner normalen Tee-Höhe und Ballposition und prüfe nach jedem Ball den Abdruck.',
      'Passe Tee-Höhe oder Abstand zum Ball an, bis die Abdrücke mittig bis leicht oberhalb der Mitte liegen.'
    ],
    successGoal: 'Mindestens 7 von 12 Treffern im mittleren Drittel der Schlagfläche.',
    videoId: 'mdg8cPBe7xQ',
    videoTitle: 'Driver immer mittig treffen – für mehr Länge und geradere Drives',
    videoChannel: 'Peter Lepitschnik Golfprofessional',
    videoDuration: ''
  },
  {
    id: 'drill-driver-fairway',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Fairway-Korridor: 10 Drives zwischen zwei Zielen',
    durationBalls: '10 Bälle · ca. 10 Min.',
    setupMaterial: 'Driver, zwei Zielpunkte auf der Range (Fahnen oder Schilder)',
    steps: [
      'Wähle zwei Zielpunkte, die ca. 30 m auseinanderliegen – das ist dein Fairway.',
      'Spiele jeden Drive mit kompletter Pre-Shot-Routine, als stündest du am Abschlag.',
      'Zähle, wie viele Bälle zwischen den beiden Zielen landen.'
    ],
    successGoal: '6 von 10 Drives landen im Fairway-Korridor.',
    videoId: '9hysjHR60wg',
    videoTitle: 'Besser Ausrichten und Zielen auf der Driving Range',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-driver-tempo',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Tempo-Leiter: 70 % – 85 % – 100 %',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Driver, Tees',
    steps: [
      '4 Bälle mit 70 % Tempo – halte das Finish jeweils 3 Sekunden.',
      '4 Bälle mit 85 % Tempo – das Finish bleibt genauso stabil.',
      '4 Bälle mit vollem Tempo, aber nur so schnell, dass du das Finish noch halten kannst.'
    ],
    successGoal: 'Bei allen 12 Schlägen ein stabiles Finish für 3 Sekunden.',
    videoId: 'n_N7idygwaQ',
    videoTitle: 'Tempo und Rhythmus trainieren – aber wie die Profis!',
    videoChannel: 'Vaughan spielt den Platz',
    videoDuration: ''
  },
  {
    id: 'drill-driver-speedsets',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Speed-Sätze: Schnell schwingen, dann schnell treffen',
    durationBalls: '10 Schwünge + 6 Bälle · ca. 10 Min.',
    setupMaterial: 'Driver, Tees – nur nach dem Aufwärmen',
    steps: [
      'Greife den Driver am Kopf und mache 5 Schwünge ohne Ball mit vollem Tempo. Das lauteste „Whoosh“ soll nach der Ballposition kommen.',
      'Mache 5 gleiche Schwünge auf der Gegenseite (gespiegelter Stand). Das trainiert beide Körperseiten und bringt mehr Tempo in die Bewegung.',
      'Danach 6 Bälle mit dem Driver: Nimm das Tempo mit, halte aber jedes Finish 2 Sekunden. Zwischen den Bällen 30 Sekunden Pause.'
    ],
    successGoal: '6 Drives mit vollem Tempo und gehaltenem Finish – mindestens 4 davon in einem ca. 40 m breiten Korridor.',
    videoId: 'NzC9iMnLwe8',
    videoTitle: 'Schlägerkopfgeschwindigkeit mit einem ganz anderen Gefühl erreichen',
    videoChannel: 'Vaughan spielt den Platz',
    videoDuration: ''
  },
  {
    id: 'drill-driver-launch',
    discipline: 'driver',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Aufwärts treffen: Abschlagwinkel für mehr Carry',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Driver, hohe Tees, ein zweites Tee als Markierung',
    steps: [
      'Stecke das Tee so hoch, dass etwa die halbe Ballhöhe über die Oberkante des Driverkopfs ragt. Der Ball liegt innen vor der linken Ferse.',
      'Im Setup steht die rechte Schulter etwas tiefer als die linke, der Kopf bleibt hinter dem Ball. So bewegt sich der Schläger im Treffmoment schon wieder nach oben.',
      'Stecke ein zweites Tee ca. 10 cm vor dem Ball auf die Ziellinie, fast ganz in den Boden. Der Schlägerkopf soll nach dem Ball darüber hinwegfliegen, ohne es zu berühren.'
    ],
    successGoal: 'Mindestens 8 von 12 Drives berühren das Markierungs-Tee nicht und starten hoch.',
    videoId: '4JZu712sasM',
    videoTitle: 'Mehr Länge mit dem Driver durch den richtigen Eintreffwinkel',
    videoChannel: 'Alexander Marx',
    videoDuration: ''
  },
  {
    id: 'drill-iron-compression',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: '9-bis-3-Uhr-Kompressions-Drill',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 7 oder 8',
    steps: [
      'Schwinge nur halb: Rückschwung bis der linke Arm waagrecht ist (9 Uhr), Durchschwung bis der rechte Arm waagrecht ist (3 Uhr).',
      'Achte im Treffmoment darauf, dass die Hände vor dem Ball sind und das Gewicht links ist.',
      'Kontrolliere nach jedem Schlag, ob das Divot erst nach der Ballposition beginnt.'
    ],
    successGoal: '10 von 15 Divots beginnen nach dem Ball.',
    videoId: 'bkOibbs86g8',
    videoTitle: 'Perfekter Treffmoment mit den Eisen – der beste Drill',
    videoChannel: 'Florian Raggl Golf',
    videoDuration: ''
  },
  {
    id: 'drill-iron-carryladder',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Carry-Leiter mit 3 Eisen',
    durationBalls: '15 Bälle · ca. 12 Min.',
    setupMaterial: '3 Eisen (z. B. 9, 7 und 5), Range mit Distanzschildern',
    steps: [
      'Schlage je 5 Bälle mit jedem Eisen auf dasselbe Ziel.',
      'Schätze die Carry-Distanz (Landepunkt, nicht Ausrollen) und notiere den Durchschnitt.',
      'Vergleiche die Abstände zwischen den Schlägern – sie sollten gleichmäßig sein.'
    ],
    successGoal: 'Du kennst deine Carry-Distanzen. Pro Eisen-Nummer liegen etwa 10–12 m dazwischen, zwischen Eisen 9, 7 und 5 also jeweils etwa 20–25 m.',
    videoId: 'fxr7iuGPhHs',
    videoTitle: 'Carrylängen: Warum du deine Flugdistanz kennen musst',
    videoChannel: 'Martina Eberl Coaching',
    videoDuration: '02:54'
  },
  {
    id: 'drill-iron-gate',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Tee-Tor für die Schlagfläche',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 7, 2 Tees',
    steps: [
      'Stecke zwei Tees als Tor in den Boden – vor dem Ball, nur 2 cm breiter als dein Schlägerkopf.',
      'Beginne mit halben Schwüngen und triff den Ball, ohne die Tees zu berühren.',
      'Steigere auf Dreiviertel-Schwünge, sobald 5 Schläge in Folge sauber durch das Tor gehen.'
    ],
    successGoal: '8 von 10 Dreiviertel-Schwüngen ohne Berührung der Tees.',
    videoId: 'azKdhUB3cy4',
    videoTitle: 'Versuche, diesen Teil des Golfballs zu treffen',
    videoChannel: 'Golfen mit Freude',
    videoDuration: ''
  },
  {
    id: 'drill-wedge-clock',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['range'],
    title: 'Uhr-System: 7:30 – 9:00 – 10:30',
    durationBalls: '18 Bälle · ca. 15 Min.',
    setupMaterial: 'Sand Wedge oder Gap Wedge, Range mit Fahnen',
    steps: [
      'Schlage je 6 Bälle mit drei Rückschwunglängen: linker Arm auf 7:30, 9:00 und 10:30 Uhr.',
      'Halte das Tempo bei allen Längen gleich – nur die Länge des Rückschwungs ändert sich.',
      'Merke dir die Carry-Distanz jeder Länge – das sind deine festen Wedge-Distanzen.'
    ],
    successGoal: 'Die Bälle einer Rückschwunglänge streuen weniger als 5 m in der Länge.',
    videoId: 'wB1MShqS9Oo',
    videoTitle: 'Wedge Clock System: 7:30, 9 & 10:30 (Englisch)',
    videoChannel: 'FLYT Golf',
    videoDuration: ''
  },
  {
    id: 'drill-chip-ladder',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Chip-Leiter mit 3 Schlägern',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 8, Pitching Wedge, Sand Wedge, ein Handtuch als Landezone',
    steps: [
      'Lege das Handtuch ca. 2 m auf das Grün – das ist deine Landezone.',
      'Chippe mit allen drei Schlägern je 5 Bälle auf dieselbe Landezone und benutze dieselbe kurze Bewegung.',
      'Beobachte, wie weit jeder Schläger danach rollt.'
    ],
    successGoal: 'Du kennst das Verhältnis von Flug zu Rollen für jeden Schläger (Faustregel: Eisen 8 etwa 1:4, PW 1:2, SW 1:1).',
    videoId: '67tzqp2q-tE',
    videoTitle: 'Golf Training Chip: Flach spielen, hoch gewinnen',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-chip-updown',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Up-and-Down-Challenge (9 Lagen)',
    durationBalls: '9 Bälle · ca. 15 Min.',
    setupMaterial: 'Wedges, Putter, 9 Bälle',
    steps: [
      'Verteile 9 Bälle rund um das Übungsgrün – gute Lage, schlechte Lage, bergauf, bergab.',
      'Spiele jeden Ball mit einem Chip oder Pitch und loche ihn danach ein, wie auf dem Platz.',
      'Zähle, wie oft du mit maximal 2 Schlägen eingelocht hast (Up and Down).'
    ],
    successGoal: '4 von 9 Up and Downs (für Single-Handicapper: 6 von 9).',
    videoId: 'qhGOG_otW18',
    videoTitle: 'Platznah trainieren – Up & Down',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-bunker-line',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Linie im Sand: Bunker-Kontakt',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Sand Wedge, Übungsbunker',
    steps: [
      'Ziehe eine Linie quer zur Ziellinie in den Sand.',
      'Schwinge zuerst ohne Ball und triff den Sand genau ab der Linie – 5 Wiederholungen.',
      'Lege jetzt den Ball 5 cm zielseitig der Linie und spiele ihn mit offener Schlagfläche heraus – der Schläger taucht an der Linie in den Sand ein.'
    ],
    successGoal: '10 von 15 Bällen landen beim ersten Versuch auf dem Grün.',
    videoId: 'f7nalUCMRQY',
    videoTitle: 'Bunkerschlag: Golf-Übung für den richtigen Treffmoment',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-bunker-setup',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Bunker-Grundlage: Setup & offene Schlagfläche',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Sand Wedge, Übungsbunker',
    steps: [
      'Öffne zuerst die Schlagfläche und greife erst dann – so bleibt sie im Schwung offen. Drehe die Füße leicht in den Sand ein, damit du sicher stehst.',
      'Breiter Stand, Ball etwas vor der Standmitte, Gewicht ca. 60 % auf dem linken Fuß. Setze den Schläger nicht direkt hinter dem Ball im Sand auf – das ist nach den Regeln verboten.',
      'Schwinge etwa drei Viertel zurück und lass den Schläger 3–5 cm hinter dem Ball in den Sand eintauchen. Schwinge unbedingt bis ins Finish durch – der Sand trägt den Ball heraus.'
    ],
    successGoal: '9 von 12 Bällen landen beim ersten Versuch auf dem Grün.',
    videoId: 'zPSsqtnvc08',
    videoTitle: 'Der Bunkerschlag – die einfachste Technik',
    videoChannel: 'Florian Raggl Golf',
    videoDuration: ''
  },
  {
    id: 'drill-bunker-distance',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Längenkontrolle im Bunker: 3 Ziele',
    durationBalls: '15 Bälle · ca. 12 Min.',
    setupMaterial: 'Sand Wedge, Übungsbunker, 3 Tees oder Ballmarker als Ziele auf dem Grün',
    steps: [
      'Markiere auf dem Grün drei Ziele in ca. 5, 10 und 15 m Entfernung vom Bunkerrand.',
      'Setup und Eintrittspunkt im Sand bleiben immer gleich. Die Länge steuerst du nur über die Größe von Rück- und Durchschwung (z. B. 9, 10 und 11 Uhr).',
      'Spiele je 5 Bälle auf jedes Ziel – zuerst der Reihe nach, dann in zufälliger Reihenfolge.'
    ],
    successGoal: '8 von 15 Bällen bleiben innerhalb von 3 m um das jeweilige Ziel liegen.',
    videoId: 'l7Dc8g1gQeU',
    videoTitle: 'Längenkontrolle & Steckschuss im Bunker – kurzer & langer Bunkerschlag einfach erklärt',
    videoChannel: 'PGA Patrick Limbecker',
    videoDuration: ''
  },
  {
    id: 'drill-bunker-lies',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Schwierige Lagen: Spiegelei & Hanglage',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Sand Wedge, Übungsbunker',
    steps: [
      'Drücke 4 Bälle leicht in den Sand (Spiegelei). Die Schlagfläche bleibt hier gerade oder leicht geschlossen, der Ball liegt mittig, das Gewicht deutlich links.',
      'Hole steil aus und schlage den Schläger kräftig direkt hinter dem Ball in den Sand. Der Durchschwung bleibt kurz, der Ball rollt länger aus – Ziel ist nur: raus aufs Grün.',
      'Danach je 4 Bälle aus Bergauf- und Bergab-Lage: Stelle die Schultern parallel zum Hang und schwinge mit dem Hang.'
    ],
    successGoal: '8 von 12 Bällen kommen beim ersten Versuch aus dem Bunker.',
    videoId: '12jBh_I_cQ0',
    videoTitle: 'Golf Training Bunker: Das Spiegelei',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-putt-clock',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Uhr-Drill: 4 Putts rund ums Loch',
    durationBalls: '12+ Putts · ca. 8 Min.',
    setupMaterial: 'Putter, 4 Bälle, 4 Tees',
    steps: [
      'Stecke 4 Tees auf 3, 6, 9 und 12 Uhr jeweils 1 m vom Loch entfernt.',
      'Loche reihum von jedem Tee ein. Bei einem Fehlschlag beginnst du von vorne.',
      'Nach einer vollen Runde ohne Fehler rückst du auf 1,5 m zurück.'
    ],
    successGoal: '12 Putts in Folge (3 volle Runden) ohne Fehlschlag.',
    videoId: 'wIKaMMFbHeY',
    videoTitle: 'Die Konstanz beim Putten verbessern (Putt-Übung)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-putt-lagzone',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Lag-Zone: lange Putts in den 1-m-Kreis',
    durationBalls: '15 Putts · ca. 12 Min.',
    setupMaterial: 'Putter, 5 Bälle, 4 Tees',
    steps: [
      'Markiere mit 4 Tees einen Kreis mit 1 m Radius um das Loch.',
      'Putte je 5 Bälle aus 10, 15 und 20 m.',
      'Zähle jeden Ball, der im Kreis liegen bleibt – so vermeidest du Drei-Putts.'
    ],
    successGoal: '12 von 15 Bällen bleiben im Kreis liegen.',
    videoId: 'dDgoduUHncA',
    videoTitle: 'Schnelle Grüns kontrollieren (… und langsame auch)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-putt-pressure',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Druck-Putts: 10 in Folge aus 1,2 m',
    durationBalls: '10+ Putts · ca. 8 Min.',
    setupMaterial: 'Putter, 1 Ball',
    steps: [
      'Lege den Ball 1,2 m vom Loch entfernt – eine typische „Muss-Putt“-Distanz.',
      'Spiele jeden Putt mit kompletter Routine: Linie lesen, Probeschwung, ausrichten.',
      'Bei einem Fehlschlag fängst du wieder bei null an.'
    ],
    successGoal: '10 Putts in Folge einlochen.',
    videoId: 'VMBqHXYalis',
    videoTitle: 'Gerade putten – Technik-Grundlagen für einen konstanten Putt',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-basics-ballpos',
    discipline: 'basics',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Ballpositions-Leiter mit Alignment-Stick',
    durationBalls: '12 Bälle · ca. 8 Min.',
    setupMaterial: '2 Alignment-Sticks, Wedge, Eisen 7, Driver',
    steps: [
      'Lege einen Stick parallel zur Ziellinie und einen zweiten quer dazu als Markierung der Ballposition.',
      'Wedge: Ball mittig. Eisen 7: eine Ballbreite links der Mitte. Driver: Innenseite linke Ferse.',
      'Schlage je 4 Bälle und kontrolliere die Ballposition vor jedem Schlag am Stick.'
    ],
    successGoal: 'Du findest die richtige Ballposition für alle drei Schläger ohne Hinsehen.',
    videoId: 'JZrsILHBqTk',
    videoTitle: 'Das Setup: richtig am Ball stehen (Ansprechposition)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-basics-finish',
    discipline: 'basics',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Balance-Finish: 3 Sekunden halten',
    durationBalls: '10 Bälle · ca. 7 Min.',
    setupMaterial: 'Eisen 7',
    steps: [
      'Schwinge mit ca. 70 % Tempo und ende in einem hohen Finish.',
      'Halte das Finish 3 Sekunden: Gewicht links, Gürtelschnalle zeigt zum Ziel, rechter Fuß auf der Spitze.',
      'Wackelst du, zählt der Schlag nicht – das Tempo ist dann zu hoch.'
    ],
    successGoal: '10 von 10 Schlägen mit stabilem Finish.',
    videoId: 'WNw-X-uIdLQ',
    videoTitle: 'Rotation und stabiles Finish für einen konstanteren Golfschwung',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-shaping-height',
    discipline: 'shaping',
    topic: 'approach',
    disciplineLabel: 'Annäherung · Draw & Fade',
    title: 'Flughöhe steuern: hoch – mittel – flach',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 7',
    steps: [
      'Flach: Ball eine Ballbreite weiter rechts, Gewicht links, kurzes, tiefes Finish.',
      'Mittel: normales Setup und normales Finish.',
      'Hoch: Ball eine Ballbreite weiter links, hohes Finish. Spiele je 4 Bälle und wechsle die Reihenfolge.'
    ],
    successGoal: 'Drei klar unterscheidbare Flughöhen mit demselben Schläger.',
    videoId: 'gwEtK6cl3zM',
    videoTitle: 'Hohe und flache Bälle schlagen – mehr Kontrolle mit den Eisen',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-warmup-random',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Random-Training: jeder Ball ein anderer Schläger',
    durationBalls: '14 Bälle · ca. 12 Min.',
    setupMaterial: '4–5 verschiedene Schläger (Driver, Eisen, Wedge)',
    steps: [
      'Spiele in Gedanken ein Loch: Drive, Annäherung mit dem passenden Eisen, dann ein Wedge.',
      'Nutze nie zweimal hintereinander denselben Schläger oder dasselbe Ziel.',
      'Jeder Schlag bekommt die volle Pre-Shot-Routine – genau wie auf der Runde.'
    ],
    successGoal: '9 von 14 Schlägen landen im gewählten Zielbereich.',
    videoId: 'Bof1-F_vPYQ',
    videoTitle: 'Richtig trainieren auf der Driving Range',
    videoChannel: 'GolfLemming',
    videoDuration: ''
  },
  {
    id: 'drill-warmup-routine',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: '20-Sekunden-Pre-Shot-Routine',
    durationBalls: '10 Bälle · ca. 8 Min.',
    setupMaterial: 'Beliebiger Schläger, Handy mit Stoppuhr',
    steps: [
      'Lege deine Routine fest: hinter dem Ball das Ziel wählen, Probeschwung, ausrichten, schlagen.',
      'Stoppe bei jedem Ball die Zeit vom Hinter-dem-Ball-Stehen bis zum Schlag.',
      'Halte Reihenfolge und Dauer bei jedem Schlag gleich.'
    ],
    successGoal: '10 von 10 Routinen dauern 15–25 Sekunden.',
    videoId: 'DFgsG6MXJW0',
    videoTitle: 'Die einfachste Lösung gegen Nervosität: die Pre-Shot-Routine',
    videoChannel: 'Golfen mit Freude',
    videoDuration: ''
  },
  {
    id: 'drill-mental-boxes',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Denk-Box & Spiel-Box: Entscheiden, dann vertrauen',
    durationBalls: '10 Bälle · ca. 10 Min.',
    setupMaterial: 'Beliebiger Schläger, ein zweiter Schläger oder Alignment-Stick als Linie am Boden',
    steps: [
      'Lege einen Schläger quer ca. einen Schritt hinter deinen Ball: Dahinter ist die Denk-Box, davor die Spiel-Box.',
      'In der Denk-Box entscheidest du alles: Ziel, Schläger, Schlagart. Erst wenn du dir sicher bist, gehst du über die Linie.',
      'In der Spiel-Box wird nicht mehr nachgedacht: Setup, ein Blick zum Ziel, schlagen. Kommt ein Zweifel, gehst du zurück in die Denk-Box und beginnst neu.'
    ],
    successGoal: '10 Bälle, bei denen du in der Spiel-Box keinen Zweifel mehr zugelassen hast – egal, wie der Ball fliegt.',
    videoId: 'r8ojdNNYKFc',
    videoTitle: 'Routine – Mentale Stärke auf dem Golfplatz mit der Boxen-Strategie',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-mental-reset',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Fehlschlag-Reset: Abhaken in 3 Schritten',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Driver, Eisen 7 und Wedge',
    steps: [
      'Spiele 12 Bälle mit wechselnden Schlägern und Zielen, jeden mit voller Routine. Bewerte jeden Schlag sofort: gut oder Fehlschlag.',
      'Nach einem Fehlschlag darfst du dich 10 Sekunden ärgern. Dann atmest du einmal tief durch: 4 Sekunden ein, 6 Sekunden aus.',
      'Sag dir ein festes Stichwort (z. B. „Nächster“) und benenne das neue Ziel. Erst dann beginnt die Routine für den nächsten Ball.'
    ],
    successGoal: 'Nach jedem Fehlschlag ein vollständiger Reset – der nächste Ball bekommt dieselbe Routine wie nach einem guten Schlag.',
    videoId: 'KljGFOcLLE0',
    videoTitle: 'Golf Mentaltraining – Mentale und emotionale Stärke beim Golfspielen',
    videoChannel: 'Antje Heimsoeth',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-towelarms',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Handtuch unter den Achseln (Arm-Körper-Verbindung)',
    durationBalls: 'Ohne Ball · ca. 6 Min.',
    setupMaterial: 'Handtuch, kurzes Eisen oder Wedge – vorher Platz zur Decke prüfen!',
    steps: [
      'Klemme ein Handtuch quer unter beide Achseln.',
      'Mache halbe Schwünge (9 bis 3 Uhr): Das Handtuch darf nicht herunterfallen.',
      'Drei Sätze mit je 10 Schwüngen, dazwischen kurz lockern.'
    ],
    successGoal: '30 Schwünge, ohne dass das Handtuch herunterfällt.',
    videoId: 'gQ_7X0_BhCc',
    videoTitle: 'Im Golfschwung „connected“ bleiben? Die Handtuchübung genauer betrachtet',
    videoChannel: 'Bausek Golf DE',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-slowmo',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Zeitlupen-Schwung mit Pause am Top',
    durationBalls: '15 Wiederholungen · ca. 7 Min.',
    setupMaterial: 'Spiegel, kurzer Schläger oder ohne Schläger',
    steps: [
      'Schwinge in Zeitlupe – ein ganzer Schwung dauert ca. 10 Sekunden.',
      'Halte am Top 2 Sekunden an und prüfe im Spiegel: linker Arm gestreckt, Schultern gedreht.',
      'Schwinge langsam weiter bis ins Finish und halte es ebenfalls 2 Sekunden.'
    ],
    successGoal: '15 kontrollierte Wiederholungen mit sauberer Top-Position.',
    videoId: 'X0CkxbgR6jA',
    videoTitle: 'Mache diese Golfschwung-Übung jeden Tag für den ganzen Winter',
    videoChannel: 'Golfen mit Freude',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-putt-gate',
    discipline: 'indoor',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Buch-Tor: Startlinie aus 1,5 m',
    durationBalls: '20 Putts · ca. 10 Min.',
    setupMaterial: 'Putter, 2 Bücher (oder Tees in einem Teppich), 1 Ziel (Glas oder Münze)',
    steps: [
      'Lege zwei Bücher 30 cm vor den Ball – mit nur 2 cm Luft links und rechts vom Ball.',
      'Lege 1,5 m hinter dem Tor ein Ziel (liegendes Glas, Puttbecher oder Münze).',
      'Putte 20 Bälle: Jeder Ball muss das Tor berührungsfrei passieren und das Ziel treffen bzw. darüber rollen.'
    ],
    successGoal: '15 von 20 Putts laufen berührungsfrei durch das Tor ins Ziel.',
    videoId: 'wyzXJEk7k7M',
    videoTitle: 'Richtig ausrichten beim Putten – Übung',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '01:05'
  },
  {
    id: 'drill-indoor-putt-ladder',
    discipline: 'indoor',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Teppich-Tempo-Leiter: 1 – 2 – 3 m',
    durationBalls: '15 Putts · ca. 10 Min.',
    setupMaterial: 'Putter, 3 Bälle, 4 Münzen oder Tees als Markierungen',
    steps: [
      'Lege Markierungen bei 1 m, 2 m und 3 m – die letzte ist deine „Wand“ (z. B. Fußleiste oder Kissen).',
      'Putte je einen Ball so, dass er möglichst nah hinter der jeweiligen Markierung liegen bleibt.',
      'Rollt ein Ball über die 3-m-Wand hinaus oder bleibt vor seiner Markierung liegen, beginnst du die Leiter von vorne.'
    ],
    successGoal: '3 Leitern in Folge, bei denen alle Bälle höchstens 30 cm hinter ihrer Markierung liegen.',
    videoId: 'BtvXODIIDTM',
    videoTitle: 'Übung für die Puttingmatte: Richtung und Länge',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '01:20'
  },
  {
    id: 'drill-indoor-putt-rhythm',
    discipline: 'indoor',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Putt-Rhythmus im Takt (Metronom)',
    durationBalls: '20 Putts · ca. 8 Min.',
    setupMaterial: 'Putter, Ball – das Metronom ist in der Übung eingebaut',
    metronome: { pattern: 'putt', bpm: 75 },
    steps: [
      'Starte das Metronom in der Übung (ca. 75 Schläge pro Minute).',
      'Auf „Klick 1“ startet der Rückschwung, auf „Klick 2“ triffst du den Ball – für jede Länge im selben Takt.',
      'Ändere nur die Länge des Rückschwungs, um kürzer oder länger zu putten, nie das Tempo.'
    ],
    successGoal: '20 Putts in Folge im Takt, ohne zu beschleunigen oder abzubremsen.',
    videoId: '2QFk4Jncu4s',
    videoTitle: 'Rhythmus beim Putten – Golf zu Hause trainieren',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '02:49'
  },
  {
    id: 'drill-indoor-putt-onehand',
    discipline: 'indoor',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Einhändig putten (rechte Hand)',
    durationBalls: '20 Putts · ca. 8 Min.',
    setupMaterial: 'Putter, Ball, Ziel auf 1 m (Glas oder Münze)',
    steps: [
      'Greife den Putter nur mit der rechten Hand, die linke Hand liegt locker am Oberschenkel.',
      'Putte 10 Bälle auf ein Ziel in 1 m Entfernung – die Schultern führen, das rechte Handgelenk bleibt ruhig.',
      'Wiederhole danach 10 Putts mit beiden Händen und achte auf dasselbe ruhige Gefühl.'
    ],
    successGoal: '7 von 10 einhändigen Putts treffen das Ziel aus 1 m.',
    videoId: 'VnNjaVTz1F0',
    videoTitle: 'Golf Training Putt: Einhändig putten',
    videoChannel: 'Golf.de',
    videoDuration: '02:20'
  },
  {
    id: 'drill-indoor-pump',
    discipline: 'indoor',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Pump-Drill in Zeitlupe (ohne Ball)',
    durationBalls: '15 Wiederholungen · ca. 7 Min.',
    setupMaterial: 'Kurzes Eisen oder Wedge, Spiegel – vorher Platz zur Decke prüfen!',
    steps: [
      'Schwinge langsam bis zum Top und starte den Abschwung, bis die Hände auf Hüfthöhe sind.',
      'Schwinge zurück zum Top („Pumpen“) und wiederhole das zweimal: Die Hüfte startet, die Arme folgen, der Winkel im Handgelenk bleibt erhalten.',
      'Beim dritten Mal schwingst du langsam bis ins Finish durch.'
    ],
    successGoal: '15 Wiederholungen, bei denen der Schläger auf Hüfthöhe noch ungefähr parallel zur Ziellinie zeigt.',
    videoId: 'CAef1L7rh0s',
    videoTitle: 'Golf Swing Pump Drill To Create Lag (Englisch)',
    videoChannel: 'Meandmygolf',
    videoDuration: '03:56'
  },
  {
    id: 'drill-indoor-metronome',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Schwungrhythmus 3:1 mit Metronom',
    durationBalls: '20 Schwünge · ca. 8 Min.',
    setupMaterial: 'Kurzes Eisen oder umgedrehter Schläger – vorher Platz zur Decke prüfen! Das Metronom ist in der Übung eingebaut.',
    metronome: { pattern: 'swing31', bpm: 76 },
    steps: [
      'Starte das Metronom in der Übung: Der Rückschwung dauert 3 Klicks, der Abschwung 1 – der hohe Ton ist der Treffmoment.',
      'Schwinge im Takt mit 70 % Tempo: „eins – zwei – drei“ bis zum Top, „vier“ im Treffmoment.',
      'Danach bleibt das Metronom 4 Schläge still: Halte so lange dein Finish, dann startet der nächste Schwung.'
    ],
    successGoal: '20 Schwünge im 3:1-Takt mit stabilem Finish.',
    videoId: 'Ql1yw5eMQl8',
    videoTitle: 'Tempo- und Rhythmustraining für jeden Golfer',
    videoChannel: 'Martina Eberl Coaching',
    videoDuration: '03:13'
  },
  {
    id: 'drill-indoor-speed',
    discipline: 'indoor',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Speed-Schwünge: Der „Whoosh“-Drill',
    durationBalls: '3 × 5 Schwünge · ca. 6 Min.',
    setupMaterial: 'Umgedrehter Driver oder Alignment-Stick – nur mit viel Platz (Garten, Terrasse oder hoher Raum)!',
    steps: [
      'Greife den Schläger am Kopf, sodass du nur mit dem leichten Griffende schwingst.',
      'Schwinge mit vollem Tempo und höre, wo das „Whoosh“ am lautesten ist: Es soll nach der Ballposition kommen, nicht davor.',
      '3 Sätze mit je 5 Schwüngen, dazwischen 30 Sekunden Pause.'
    ],
    successGoal: '15 Schwünge, bei denen das lauteste Geräusch klar nach der Ballposition kommt.',
    videoId: 'CvLiutaoVC4',
    videoTitle: 'Übung für höhere Schlägerkopfgeschwindigkeit',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '02:24'
  },
  {
    id: 'drill-indoor-release',
    discipline: 'indoor',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Release-Schwünge: Tempo im richtigen Moment',
    durationBalls: '2 × 10 Schwünge · ca. 6 Min.',
    setupMaterial: 'Kurzes Eisen, genug Platz (Garten, Terrasse oder hoher Raum) – ohne Ball',
    steps: [
      'Halbschwung von 9 bis 3 Uhr mit lockerem Griffdruck (4 von 10). Lass die Unterarme nach dem Treffmoment drehen: Bei 3 Uhr zeigt die Schlägerspitze nach oben.',
      'Achte auf das Geräusch: Der Schläger soll links vom Ball am lautesten durch die Luft zischen – nicht schon im Abschwung vor dem Ball.',
      'Steigere auf Dreiviertel-Schwünge, der Griffdruck bleibt locker. 2 Sätze mit je 10 Schwüngen.'
    ],
    successGoal: '20 Schwünge, bei denen die Schlägerspitze bei 3 Uhr nach oben zeigt und das lauteste Geräusch links vom Ball kommt.',
    videoId: '_G29yAQXiII',
    videoTitle: 'Golfschwung RELEASE Übung für mehr GESCHWINDIGKEIT – Golftraining Zuhause 14',
    videoChannel: 'Vaughan spielt den Platz',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-rotation',
    discipline: 'indoor',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Mobilität: Mehr Drehung aus Brustwirbelsäule & Hüfte',
    durationBalls: '3 Übungen · ca. 8 Min.',
    setupMaterial: 'Etwas Platz auf dem Boden, ein Schläger',
    steps: [
      'Im Vierfüßlerstand eine Hand an den Hinterkopf legen und den Ellbogen langsam zur Decke aufdrehen, dann zurück. 8-mal pro Seite – die Drehung kommt aus der Brustwirbelsäule, nicht aus dem unteren Rücken.',
      'Schläger quer vor die Brust halten und Golfhaltung einnehmen. Oberkörper langsam in die Rückschwung-Position drehen, 2 Sekunden halten, dann zur Finish-Seite drehen. 10-mal.',
      'Ausfallschritt mit dem hinteren Knie am Boden: Hüfte sanft nach vorn schieben und 30 Sekunden halten, dann Seite wechseln. Es darf ziehen, aber nicht schmerzen.'
    ],
    successGoal: 'Alle 3 Übungen ohne Schmerzen – und am Ende spürbar mehr Drehung am Top als zu Beginn.',
    videoId: 'KtEAyAGLX5k',
    videoTitle: 'Mobility-Übungen Brustwirbelsäule – Rotation verbessern',
    videoChannel: 'Gino Lazzaro',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-bunker-setup',
    discipline: 'indoor',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    title: 'Bunker-Setup & Schwungform im Wohnzimmer',
    durationBalls: '15 Wiederholungen · ca. 8 Min.',
    setupMaterial: 'Sand Wedge, Spiegel – ohne Ball, vorher Platz zur Decke prüfen',
    steps: [
      'Öffne die Schlagfläche und greife erst dann. Prüfe im Spiegel: Die Schlagfläche zeigt leicht nach oben, der Griff bleibt neutral.',
      'Breiter Stand, gedachter Ball etwas vor der Standmitte, Gewicht ca. 60 % links. Baue das Setup 5-mal neu auf und kontrolliere es im Spiegel.',
      '10 langsame Dreiviertel-Schwünge ohne Bodenkontakt mit vollem Finish: Die Schlagfläche zeigt im Durchschwung zum Himmel und bleibt offen.'
    ],
    successGoal: '10 Schwünge mit offener Schlagfläche im Durchschwung und gehaltenem Finish.',
    videoId: 'prKV9CpaRO4',
    videoTitle: 'Aus dem Bunker spielen – Golf-Grundlagen',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-impact',
    discipline: 'indoor',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Treffmoment am Kissen (Impact-Bag)',
    durationBalls: '15 Wiederholungen · ca. 7 Min.',
    setupMaterial: 'Kurzes Eisen, Impact-Bag oder fest gestopfte Sporttasche bzw. 2 Sofakissen',
    steps: [
      'Lege das Kissen bzw. die Tasche dort hin, wo sonst der Ball liegt.',
      'Schwinge mit einem halben Rückschwung langsam ins Kissen und halte die Position im Treffmoment.',
      'Prüfe: Hände vor dem Schlägerkopf, Gewicht links, Hüfte leicht zum Ziel geöffnet.'
    ],
    successGoal: '15 Treffmoment-Positionen mit Händen vor dem Schlägerkopf.',
    videoId: 'uwTDvQzktY8',
    videoTitle: 'Impact Bag – den Golfschlag verbessern (Treffmoment)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '06:47'
  },
  {
    id: 'drill-indoor-chip-basket',
    discipline: 'indoor',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    title: 'Chippen in den Wäschekorb',
    durationBalls: '20 Schaumstoffbälle · ca. 10 Min.',
    setupMaterial: 'Wedge, Schaumstoff- oder Übungsbälle, Wäschekorb, Chipping-Matte oder dicker Teppich',
    steps: [
      'Stelle den Wäschekorb in 3 m Entfernung auf.',
      'Chippe 10 Bälle mit kurzem Schulter-Pendel und 70 % Gewicht links in den Korb.',
      'Stelle den Korb auf 5 m und spiele 10 weitere Bälle mit etwas längerem Rückschwung.'
    ],
    successGoal: '12 von 20 Bällen landen im Korb.',
    videoId: 'ZBTf1o_6MTA',
    videoTitle: 'Kontrolle beim Chippen – Golfübung für zu Hause',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '03:58'
  },
  {
    id: 'drill-indoor-chip-towels',
    discipline: 'indoor',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    title: 'Landezonen aus Handtüchern',
    durationBalls: '15 Schaumstoffbälle · ca. 8 Min.',
    setupMaterial: 'Wedge, Schaumstoffbälle, 3 kleine Handtücher, Chipping-Matte oder dicker Teppich',
    steps: [
      'Lege drei Handtücher auf 2 m, 3 m und 4 m Entfernung.',
      'Spiele je 5 Bälle auf jedes Handtuch – der Ball soll direkt auf dem Handtuch landen.',
      'Steuere die Länge nur über die Länge des Rückschwungs, nicht über mehr Kraft.'
    ],
    successGoal: '10 von 15 Bällen landen direkt auf dem richtigen Handtuch.',
    videoId: 'ft0xp_GkTLc',
    videoTitle: 'Chip-Training für zu Hause',
    videoChannel: 'Golfundich',
    videoDuration: '01:13'
  },
  {
    id: 'drill-indoor-visualize',
    discipline: 'indoor',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Platz im Kopf: 9 Löcher visualisieren',
    durationBalls: 'Ohne Ball · ca. 10 Min.',
    setupMaterial: 'Ein Schläger, Liste der ersten 9 Löcher deines Heimatplatzes',
    steps: [
      'Spiele in Gedanken Loch 1 bis 9 deines Platzes: Wähle für jeden Schlag Ziel, Schläger und Flugkurve.',
      'Mache zu jedem geplanten Schlag deine komplette Pre-Shot-Routine mit Probeschwung, als stündest du auf dem Platz.',
      'Notiere zu jedem Loch das sichere Ziel vom Tee und die Grünseite, die du meidest.'
    ],
    successGoal: 'Ein fertiger Spielplan für 9 Löcher mit sicherem Ziel je Abschlag.',
    videoId: 'GdlreB8i7Kg',
    videoTitle: 'Visualisieren und Fokussieren mit der Pre-Shot-Routine',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '02:15'
  },
  {
    id: 'drill-indoor-grip',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Griff Schritt für Schritt aufbauen',
    durationBalls: '10 Griffe · ca. 8 Min.',
    setupMaterial: 'Eisen 7 (oder ein anderer Schläger), Spiegel oder Handy-Kamera zur Kontrolle',
    steps: [
      'Stelle den Schläger mit flach aufliegender Sohle vor dich, die Schlagfläche zeigt gerade zum Ziel.',
      'Linke Hand: Lege den Griff schräg durch die Finger – vom Grundgelenk des Zeigefingers bis knapp unter den Ballen des kleinen Fingers. Dann die Hand schließen.',
      'Kontrolle linke Hand: Du siehst 2 bis 3 Knöchel, der Daumen liegt leicht rechts der Griffmitte, das „V“ zwischen Daumen und Zeigefinger zeigt zur rechten Schulter.',
      'Rechte Hand: Greife in den Fingern, die Handfläche deckt den linken Daumen ab. Kleiner Finger rechts über den Zeigefinger links legen (Overlap) oder einhaken (Interlock).',
      'Griffdruck auf 4 von 10 einstellen – fest genug, dass der Schläger nicht wackelt, locker genug, dass die Unterarme weich bleiben.',
      'Hände lösen, ausschütteln und den Griff 10-mal komplett neu aufbauen. Jedes Mal im Spiegel oder per Handyfoto prüfen.'
    ],
    successGoal: '10 Griffe in Folge, bei denen Knöchel, „V“ und Griffdruck ohne Nachkorrigieren stimmen.',
    videoId: 'gvDbVHB03-M',
    videoTitle: 'Grundlagen: Richtig greifen beim Golf',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '01:41'
  },
  {
    id: 'drill-indoor-halfswing',
    discipline: 'indoor',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Halbschwung 9–3 Uhr von der Matte (Schaumstoffbälle)',
    durationBalls: '20 Schaumstoffbälle · ca. 10 Min.',
    setupMaterial: 'Eisen 9 oder Pitching Wedge, Schlagmatte oder Teppichrest, Schaumstoff- oder Lochbälle, Ziel (Sofa, Netz oder Decke an der Wand) – vorher Platz zur Decke prüfen!',
    steps: [
      'Lege die Matte so, dass du auf ein weiches Ziel in 3 bis 4 m Entfernung schlägst (Sofa, Netz oder eine an die Wand gehängte Decke).',
      'Ball in die Mitte des Stands, Füße schulterbreit, Gewicht leicht links (55 %).',
      'Rückschwung bis „9 Uhr“: Der linke Arm ist waagerecht, der Schaft zeigt nach oben – das Handgelenk winkelt sich an.',
      'Durchschwung bis „3 Uhr“: Der rechte Arm ist waagerecht, die Gürtelschnalle zeigt zum Ziel. Finish 2 Sekunden halten.',
      'Achte auf das Geräusch: Erst der Ball, dann ein leises Streifen der Matte. Ein dumpfes „Plopp“ vor dem Ball heißt: Tiefpunkt zu früh.',
      '2 Durchgänge à 10 Bälle, dazwischen 3 Probeschwünge in Zeitlupe.'
    ],
    successGoal: '8 von 10 Bällen starten gerade ins Ziel, mit sauberem Kontakt (Ball vor Matte).',
    videoId: 'JrEkbwZXSEw',
    videoTitle: 'Golfschwung in klein (Übung)',
    videoChannel: 'Golfreich',
    videoDuration: '04:33'
  },
  {
    id: 'drill-indoor-lowpoint',
    discipline: 'indoor',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Handtuch-Drill auf der Matte: Tiefpunkt vor dem Ball',
    durationBalls: '15 Schaumstoffbälle · ca. 8 Min.',
    setupMaterial: 'Eisen 9 oder Wedge, Schlagmatte oder Teppichrest, Golfhandtuch, Schaumstoffbälle (oder ein Gummi-Tee als Ball-Ersatz) – vorher Platz zur Decke prüfen!',
    steps: [
      'Lege den Ball (oder ein Gummi-Tee) auf die Matte und das gefaltete Handtuch eine Handbreit (ca. 10 cm) dahinter.',
      'Ansprechen mit 60 % Gewicht auf dem linken Fuß, die Hände leicht vor dem Ball.',
      'Spiele kleine Schwünge (8 bis 4 Uhr): Der Schläger darf das Handtuch nicht berühren und streift die Matte erst nach dem Ball.',
      'Klappt das 5-mal in Folge, verlängere auf Halbschwünge (9 bis 3 Uhr).',
      'Berührst du das Handtuch: Gewicht mehr nach links und die Hände im Treffmoment vor dem Schlägerkopf lassen.'
    ],
    successGoal: '12 von 15 Schwüngen ohne Handtuch-Berührung – erst Ball, dann Matte.',
    videoId: 'dKkA0KyVNKw',
    videoTitle: 'Konstante Eisen dank Handtuch-Drill',
    videoChannel: 'Golfundich',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-alignment',
    discipline: 'indoor',
    topic: 'basics',
    disciplineLabel: 'Grundlagen',
    title: 'Ausrichtung & Ballposition mit 2 Sticks',
    durationBalls: '12 Setups · ca. 8 Min.',
    setupMaterial: 'Wedge, Eisen 7, Driver, 2 Alignment-Sticks (oder 2 Schläger), 1 Golfball, Spiegel oder Handy-Kamera',
    steps: [
      'Wähle ein Ziel im Raum (z. B. eine Türkante). Lege Stick 1 als Fußlinie parallel zur Linie Ball–Ziel auf den Boden.',
      'Lege Stick 2 im rechten Winkel dazu – er zeigt genau auf die Ballposition.',
      'Wedge: Ball in der Mitte des Stands. Füße, Knie, Hüfte und Schultern parallel zu Stick 1.',
      'Eisen 7: Ball eine Ballbreite links der Mitte. Driver: Ball auf Höhe der linken Ferse, Stand etwas breiter.',
      'Baue jedes Setup 4-mal neu auf – je einmal mit einem Handyfoto von hinten (Blick zum Ziel) kontrollieren: Zeigen die Schultern parallel zur Fußlinie?'
    ],
    successGoal: '12 Setups (je 4 mit Wedge, Eisen 7 und Driver) mit korrekter Ballposition und paralleler Ausrichtung.',
    videoId: '_sPzvK8bJmc',
    videoTitle: 'Die richtige Ballposition',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: '02:11'
  },
  /* ===== FITNESS FÜR GOLFER (v4.79.0) – Videos: Deutscher Golf Verband, Reihe „Golf&Fitness“ und „Golf&Gesundheit“ ===== */
  {
    id: 'drill-fit-shoulder-er',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Schulter-Außenrotation',
    durationBalls: '2 × 30 s je Seite · ca. 4 Min.',
    setupMaterial: 'Gymnastikmatte, ggf. ein Golfschläger',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Oberarm seitlich auf Schulterhöhe, Ellbogen 90° gebeugt. Unterarm langsam nach hinten-oben drehen, bis du eine deutliche, aber angenehme Dehnung vorne in der Schulter spürst.',
      'Position ruhig halten und weiteratmen, nicht wippen. Dann die andere Seite.'
    ],
    successGoal: 'Beide Schultern drehen gleich weit nach außen – wichtig für eine freie Ausholbewegung ohne Ausweichen.',
    videoId: 'JpnT-1vmXq0',
    videoTitle: 'Golf&Fitness: Übung 1.1 Schulter Außenrotation (Muskel-Längen-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '03:17'
  },
  {
    id: 'drill-fit-trapez-rotation',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Trapez-Rotation',
    durationBalls: '2 × 30 s je Seite · ca. 4 Min.',
    setupMaterial: 'Gymnastikmatte oder Stuhl',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Aufrecht sitzen oder stehen, Schultern tief. Kopf zur Seite neigen und leicht drehen, bis du die Dehnung im oberen Nacken- und Schulterbereich (Trapezmuskel) spürst.',
      'Ruhig atmen, die Schulter der gedehnten Seite aktiv nach unten ziehen. Dann die Seite wechseln.'
    ],
    successGoal: 'Lockerer Nacken- und Schulterbereich – der Kopf bleibt im Schwung ruhig, ohne dass die Schultern hochziehen.',
    videoId: 'jRIyCAgNNcM',
    videoTitle: 'Golf&Fitness: Übung 1.2 Trapez Rotation (Muskel-Längen-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '03:11'
  },
  {
    id: 'drill-fit-schulterzug',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Schulterzug',
    durationBalls: '2 × 30 s je Seite · ca. 4 Min.',
    setupMaterial: 'Gymnastikmatte',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Einen Arm gestreckt vor dem Körper zur Gegenseite führen und mit der anderen Hand am Oberarm sanft heranziehen – die Dehnung sitzt hinten in der Schulter.',
      'Schulter bleibt unten, Oberkörper dreht nicht mit. 30 Sekunden halten, dann die andere Seite.'
    ],
    successGoal: 'Der Arm lässt sich ohne Ziehen quer vor die Brust führen – entspricht der Armposition im Rückschwung.',
    videoId: 'm5fch6Zv2Sk',
    videoTitle: 'Golf&Fitness: Übung 1.3 Schulterzug (Muskel-Längen-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '03:01'
  },
  {
    id: 'drill-fit-vorbeuge',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Vorbeuge für die Rückseite der Beine',
    durationBalls: '3 × 30 s · ca. 4 Min.',
    setupMaterial: 'Gymnastikmatte',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Mit langem, geradem Rücken aus der Hüfte nach vorne beugen – wie in die Ansprechhaltung, nur tiefer. Knie leicht gebeugt.',
      'Dehnung an der Rückseite der Oberschenkel halten, nicht wippen und den Rücken nicht rund machen.'
    ],
    successGoal: 'Du kommst mit geradem Rücken in eine tiefe Vorbeuge – so hältst du den Winkel der Ansprechhaltung bis in den Treffmoment.',
    videoId: 'jlqx_AuqZJU',
    videoTitle: 'Golf&Fitness: Übung 1.4 Vorbeuge (Muskel-Längen-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '03:04'
  },
  {
    id: 'drill-fit-hip-mobility',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Hüfte mobilisieren',
    durationBalls: '2 × 10 Wdh. je Seite · ca. 3 Min.',
    setupMaterial: 'Gymnastikmatte',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Langsam und kontrolliert durch den ganzen Bewegungsumfang der Hüfte gehen – ohne Schwung und ohne Schmerz.',
      'Mit jeder Wiederholung ein kleines Stück weiter, dann die Seite wechseln.'
    ],
    successGoal: 'Beide Hüften drehen frei – Grundlage für eine volle Drehung im Rückschwung und ein Durchdrehen ins Finish.',
    videoId: 'q30ovzBp-Qc',
    videoTitle: 'Golf&Gesundheit: Mobilitätsübung für das Hüftgelenk',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '00:54'
  },
  {
    id: 'drill-fit-bws-mobility',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Beweglichkeit',
    title: 'Brustwirbelsäule mobilisieren',
    durationBalls: '2 × 10 Wdh. je Seite · ca. 3 Min.',
    setupMaterial: 'Gymnastikmatte',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Die Drehung kommt aus dem oberen Rücken, nicht aus dem Becken oder der Lendenwirbelsäule – das Becken bleibt ruhig.',
      'Langsam drehen, am Ende kurz ausatmen und ein Stück weiter gehen. Dann die andere Seite.'
    ],
    successGoal: 'Mehr Schulterdrehung bei ruhigem Becken – mehr Weite ohne Belastung für den unteren Rücken.',
    videoId: 'YtA6z48C0zM',
    videoTitle: 'Golf&Gesundheit: Mobilitätsübung für die Brustwirbelsäule',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '01:06'
  },
  {
    id: 'drill-fit-stork-turns',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Kraft',
    title: 'Stork-Turns: Drehen auf einem Bein',
    durationBalls: '2 × 8 Wdh. je Bein · ca. 5 Min.',
    setupMaterial: 'Golfschläger oder Stab',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'In Golfhaltung auf ein Bein stellen (wie ein Storch), Schläger vor der Brust verschränkt halten.',
      'Oberkörper kontrolliert zurück und nach vorne drehen, ohne das Gleichgewicht zu verlieren. Das Standknie bleibt stabil über dem Fuß.'
    ],
    successGoal: '8 Drehungen je Bein ohne Absetzen – mehr Stabilität im Stand und ein ruhigerer Schwung.',
    videoId: '5S9r5IsMsQI',
    videoTitle: 'Golf&Fitness: Übung 2.1 Stork-Turns (Spezial-Kraft-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:46'
  },
  {
    id: 'drill-fit-pallof',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Kraft',
    title: 'Pallof-Rotation mit Band',
    durationBalls: '3 × 10 Wdh. je Seite · ca. 6 Min.',
    setupMaterial: 'Widerstandsband (Theraband), Befestigung auf Brusthöhe (z. B. Türanker)',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Seitlich zur Befestigung stehen, Band mit beiden Händen vor der Brust. Das Band zieht dich in die Drehung – der Rumpf hält dagegen.',
      'Arme kontrolliert nach vorne strecken und zurückführen bzw. gegen den Zug drehen, wie im Video gezeigt. Becken und Schultern bleiben stabil.'
    ],
    successGoal: 'Alle Wiederholungen ohne Ausweichen im Rumpf – ein stabiler Rumpf überträgt mehr Kraft in den Schläger.',
    videoId: 'F_YRhzLWIas',
    videoTitle: 'Golf&Fitness: Übung 2.2 Pallof-Rotation (Spezial-Kraft-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:17'
  },
  {
    id: 'drill-fit-stepup-rotation',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Kraft',
    title: 'Step-Up mit Rotation',
    durationBalls: '2 × 8 Wdh. je Bein · ca. 6 Min.',
    setupMaterial: 'Stabile Stufe, Bank oder Treppe; optional Gewicht oder Medizinball',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Mit einem Fuß auf die Stufe steigen und dabei den Oberkörper zur Seite des vorderen Beins drehen.',
      'Kontrolliert wieder absteigen. Das Knie zeigt in Richtung Fußspitze, der Rücken bleibt lang.'
    ],
    successGoal: 'Saubere Wiederholungen ohne Wackeln im Knie – Beinkraft und Rotation arbeiten zusammen wie im Abschwung.',
    videoId: 'ImsZk4W_PXQ',
    videoTitle: 'Golf&Fitness: Übung 2.3 Step-Up-Rotation (Spezial-Kraft-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:26'
  },
  {
    id: 'drill-fit-resisted-rotation',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Kraft',
    title: 'Rotation gegen Widerstand',
    durationBalls: '3 × 10 Wdh. je Seite · ca. 6 Min.',
    setupMaterial: 'Widerstandsband (Theraband), Befestigung auf Hüft- bis Brusthöhe',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'In Golfhaltung seitlich zur Befestigung stehen und das Band mit beiden Händen greifen.',
      'Gegen den Widerstand aus Beinen und Hüfte in die Rotation drehen – wie in den Durchschwung – und kontrolliert zurück.'
    ],
    successGoal: 'Die Bewegung startet aus Beinen und Hüfte, die Arme folgen – mehr Tempo im Abschwung.',
    videoId: 'g3Z1Vr3TuaU',
    videoTitle: 'Golf&Fitness: Übung 2.4 Resisted-Rotation (Spezial-Kraft-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:40'
  },
  {
    id: 'drill-fit-lastheben',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Stabilität',
    title: 'Lastheben mit geradem Rücken',
    durationBalls: '3 × 8 Wdh. · ca. 6 Min.',
    setupMaterial: 'Kurzhantel, Kettlebell oder gefüllte Wasserflasche',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Gewicht zwischen den Füßen. Aus der Hüfte nach hinten beugen, Knie gebeugt, Rücken gerade und Rumpf fest.',
      'Mit Kraft aus Beinen und Gesäß aufrichten, das Gewicht bleibt nah am Körper. Kontrolliert absetzen.'
    ],
    successGoal: 'Jede Wiederholung mit geradem Rücken – die Grundlage, um Kraft aus dem Boden in den Schwung zu bringen.',
    videoId: 'S4FoofFvbhc',
    videoTitle: 'Golf&Fitness: Übung 3.1 Lastheben (Stabilitäts-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:40'
  },
  {
    id: 'drill-fit-rudern',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Stabilität',
    title: 'Vorgebeugtes Rudern',
    durationBalls: '3 × 10 Wdh. · ca. 6 Min.',
    setupMaterial: 'Kurzhanteln oder Widerstandsband',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Mit geradem Rücken aus der Hüfte nach vorne neigen – ähnlich der Ansprechhaltung.',
      'Gewichte zum Bauch ziehen, Schulterblätter zusammen und nach unten führen, kontrolliert ablassen. Der Rücken bleibt die ganze Zeit gerade.'
    ],
    successGoal: 'Du hältst die vorgebeugte Haltung über alle Wiederholungen – der Rücken hält auch über 18 Loch.',
    videoId: 'WqVPggEVZ5E',
    videoTitle: 'Golf&Fitness: Übung 3.2 Vorgebeugtes Rudern (Stabilitäts-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:31'
  },
  {
    id: 'drill-fit-rdl',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Stabilität',
    title: 'Rumänisches Kreuzheben',
    durationBalls: '3 × 8 Wdh. · ca. 6 Min.',
    setupMaterial: 'Kurzhanteln, Kettlebell oder Langhantel',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Aufrecht stehen, Gewicht vor den Oberschenkeln. Knie leicht gebeugt lassen und das Gesäß nach hinten schieben – das Gewicht gleitet an den Beinen entlang nach unten.',
      'Wenn die Rückseite der Oberschenkel spannt, mit Kraft aus dem Gesäß wieder aufrichten. Rücken bleibt gerade.'
    ],
    successGoal: 'Saubere Hüftbeuge ohne runden Rücken – stärkt die Muskeln, die dich in der Ansprechhaltung halten.',
    videoId: 'nYtJHx5GCss',
    videoTitle: 'Golf&Fitness: Übung 3.3 Rumänisches Kreuzheben (Stabilitäts-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:20'
  },
  {
    id: 'drill-fit-liegestuetz',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Stabilität',
    title: 'Liegestütz',
    durationBalls: '3 × 8–12 Wdh. · ca. 5 Min.',
    setupMaterial: 'Gymnastikmatte',
    places: ['home', 'gym'],
    steps: [
      'Schau dir zuerst das Video an – dort zeigt der DGV die genaue Ausführung.',
      'Hände etwas breiter als schulterbreit, Körper bildet eine gerade Linie von Kopf bis Ferse, Bauch und Gesäß fest.',
      'Kontrolliert absenken und wieder hochdrücken. Zu schwer? Auf den Knien oder mit den Händen auf einer Bank beginnen.'
    ],
    successGoal: 'Alle Wiederholungen mit gerader Körperlinie – Rumpfspannung und Kraft für Brust, Schultern und Arme.',
    videoId: 'vjXXP8zsABI',
    videoTitle: 'Golf&Fitness: Übung 3.4 Liegestütz (Stabilitäts-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: '02:24'
  },
  /* ===== AUSDAUER AM LAUFBAND (v4.121.0) – Ort „Fitnessstudio“ ===== */
  {
    id: 'drill-run-zone2',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Ausdauer',
    title: 'Lockerer Dauerlauf „18 Löcher“ (Zone 2)',
    durationBalls: '1 Einheit · ca. 40 Min.',
    setupMaterial: 'Laufband, Pulsuhr oder Brustgurt (ohne Pulsmesser geht der Sprechtest)',
    places: ['gym'],
    steps: [
      '5 Minuten zügig gehen. Grob gerechnet liegt dein Maximalpuls bei 220 minus Alter, Zone 2 bei 60–70 % davon.',
      '30–40 Minuten locker joggen, sodass der Puls in Zone 2 bleibt. Sprechtest: Du kannst noch ganze Sätze sprechen. Steigt der Puls darüber, gehst du kurz, bis er wieder unten ist, und joggst dann weiter.',
      '5 Minuten langsam auslaufen. Eine Runde mit 18 Löchern sind 8–10 km zu Fuß über 4–5 Stunden: Diese Grundlage hält dich auf den letzten Löchern konzentriert.'
    ],
    successGoal: '40 Minuten am Stück joggen und dabei in Zone 2 bleiben. Am Anfang sind Gehpausen normal, mit der Zeit werden sie kürzer. 1–2-mal pro Woche reichen.',
    videoId: 'lYYRY95J_JY',
    videoTitle: 'Das EINZIGE VIDEO, welches du zu ZONE 2 TRAINING brauchst',
    videoChannel: 'Doc Golo | Dr. med. Golo Röhrken',
    videoDuration: ''
  },
  {
    id: 'drill-run-incline',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Ausdauer',
    title: 'Steigungsgehen „Hügeliger Platz“',
    durationBalls: '1 Einheit · ca. 25 Min.',
    setupMaterial: 'Laufband mit Steigung, optional leichter Rucksack (5–8 kg) als „Bag“',
    places: ['gym'],
    steps: [
      '3 Minuten flach einlaufen, dann die Steigung auf 8–12 % stellen und mit 5–5,5 km/h gehen.',
      'Aufrecht gehen und den Handlauf loslassen: Festhalten nimmt den Beinen die Arbeit ab. Ganzer Fuß auf dem Band, Schritte ruhig und gleichmäßig.',
      '20 Minuten halten, zum Schluss 2 Minuten flach ausgehen. Wer mag, trägt einen leichten Rucksack wie ein Tragebag.'
    ],
    successGoal: '20 Minuten bei mindestens 10 % Steigung, ohne dich festzuhalten. Bergauf-Löcher kosten danach spürbar weniger Kraft.',
    videoId: 'l3DATpSv2EQ',
    videoTitle: 'Vermeide diesen Fehler auf dem Laufband',
    videoChannel: 'Gino Singh',
    videoDuration: ''
  },
  {
    id: 'drill-run-recovery',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Ausdauer & Kopf',
    title: 'Puls-Recovery „Vom Fairway zum Schlag“',
    durationBalls: '6–8 Runden · ca. 20 Min.',
    setupMaterial: 'Laufband, Pulsuhr oder Brustgurt',
    places: ['gym'],
    steps: [
      '5 Minuten locker einlaufen. Dann 1 Minute zügig joggen (z. B. 9–11 km/h), sodass du deutlich schneller atmest.',
      'Auf die Seitenleisten des Laufbands steigen (oder das Band stoppen) und 60 Sekunden ruhig atmen: 4 Sekunden ein, 6 Sekunden aus. Dabei gehst du deine Pre-Shot-Routine im Kopf durch: Ziel wählen, Probeschwung spüren, Ball ansprechen.',
      'Puls am Anfang und am Ende der 60 Sekunden ablesen und den Unterschied merken. 6–8 Runden, danach locker auslaufen.'
    ],
    successGoal: 'Der Puls fällt in den 60 Sekunden um mindestens 20 Schläge. So kommst du am Platz auch nach Bergauf-Wegen oder Ärger ruhig an den Ball.',
    videoId: 'hNmrgFp7ZbY',
    videoTitle: 'Golf- richtig atmen lernen (Pre- Shot Routine)',
    videoChannel: 'EINFACH BESSER GOLFEN',
    videoDuration: ''
  },
  {
    id: 'drill-run-lateral',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Stabilität',
    title: 'Seitwärtsgehen für eine stabile Hüfte',
    durationBalls: '3 Durchgänge je Seite · ca. 10 Min.',
    setupMaterial: 'Laufband mit Sicherheitsclip, optional ein Miniband um die Oberschenkel',
    places: ['gym'],
    steps: [
      'Sicherheitsclip anlegen, Band auf 1,5–2,5 km/h stellen und erst dann seitlich draufstellen. Eine Hand bleibt locker am Handlauf.',
      'In leichter Kniebeuge seitlich gehen, wie in der Ansprechhaltung: Füße setzen nach, aber überkreuzen nicht. Die Hüfte bleibt auf gleicher Höhe und schiebt nicht zur Seite.',
      '1 Minute pro Seite, 3 Durchgänge. Unsicher am Band? Mach die gleiche Bewegung auf dem Boden mit Miniband (siehe Video).'
    ],
    successGoal: 'Alle Durchgänge ohne Festklammern und mit ruhiger Hüfte. Stärkt die seitliche Gesäßmuskulatur, die im Schwung das seitliche Wegrutschen (Sway) verhindert.',
    videoId: 'aZ2ABzWPBoE',
    videoTitle: 'Miniband Side Steps - Mehr Stabilität für Schulter, Hüfte und Knie',
    videoChannel: 'Christian Roller | Bewusst Achtsam Leben',
    videoDuration: ''
  },
  {
    id: 'drill-run-warmup',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Aufwärmen',
    title: 'Einlaufen vor dem Golf-Fitness-Training',
    durationBalls: '1 Einheit · ca. 10 Min.',
    setupMaterial: 'Laufband, ein Schläger (oder ein Stab)',
    places: ['gym'],
    steps: [
      '5–8 Minuten am Laufband, erst gehen, dann locker traben, bis dir warm ist und du leicht schwitzt.',
      'Danach mit dem Schläger quer hinter den Schultern 10 Drehungen in Golfhaltung, dazu 10 Ausfallschritte mit Oberkörperdrehung.',
      'Erst dann Kraft- oder Stabilitätsübungen. Warme Muskeln senken das Verletzungsrisiko, und die Drehung ist von Anfang an freier.'
    ],
    successGoal: 'Vor jedem Fitness-Training aufgewärmt: warm, leicht außer Atem und ohne Steifheit in Rücken und Hüfte.',
    videoId: 'y2smq_zwXdw',
    videoTitle: 'AUFWÄRMEN VOR DER GOLFRUNDE - GOLF FITNESS',
    videoChannel: 'Florian Raggl Golf',
    videoDuration: ''
  },
  {
    id: 'drill-run-circuit',
    discipline: 'fitness',
    topic: 'fitness',
    disciplineLabel: 'Fitness · Ausdauer & Kraft',
    title: 'Platz-Zirkel: Joggen, Ruhe, Rotation, Schwung',
    durationBalls: '4 Runden · ca. 30 Min.',
    setupMaterial: 'Laufband, Widerstandsband mit Anker, Stufe oder Bank, ein Schläger, Pulsuhr',
    places: ['gym'],
    steps: [
      '2 Minuten zügig joggen, z. B. 9–11 km/h bei 1–2 % Steigung. Das ist der Weg zum nächsten Schlag.',
      'Absteigen und 60 Sekunden ruhig atmen: 4 Sekunden ein, 6 Sekunden aus. Dabei gehst du deine Pre-Shot-Routine im Kopf durch.',
      'Je 45 Sekunden: Rotation gegen das Widerstandsband, Storchen-Drehungen (auf einem Bein in Golfhaltung drehen), Step-up mit Rotation. Die Videos der DGV-Übungen findest du unter Fitness.',
      '3 Probeschwünge mit voller Routine. Jedes Finish 3 Sekunden ruhig halten. Dann die nächste Runde, insgesamt 4.'
    ],
    successGoal: 'In allen 4 Runden das Finish 3 Sekunden ruhig halten, obwohl der Puls hoch ist. Genau so kommst du auf dem Platz zum Ball.',
    videoId: 'g3Z1Vr3TuaU',
    videoTitle: 'Golf&Fitness: Übung 2.4 Resisted-Rotation (Spezial-Kraft-Training)',
    videoChannel: 'Deutscher Golf Verband',
    videoDuration: ''
  },
  // v4.230.0: 12 neue Drills für bisher dünne Bereiche (Platz & Kopf, Fairwayholz/Hybrid, Hanglagen,
  // Rough, Break lesen, Bergab-Putts, Lob, langer Bunkerschlag, Driver-Setup zuhause)
  {
    id: 'drill-indoor-breath',
    discipline: 'indoor',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Atem-Reset vor dem Schlag',
    durationBalls: '10 Durchgänge · ca. 6 Min.',
    setupMaterial: 'Ein beliebiger Schläger – geht überall, auch auf dem Platz',
    steps: [
      'Stell dich hinter einen gedachten Ball und atme 4 Sekunden durch die Nase ein, halte 4 Sekunden, atme 6 Sekunden lang aus. Die Schultern sinken dabei.',
      'Mit dem letzten Ausatmen gehst du in deine Routine: Ziel anschauen, Setup, ein Blick zum Ziel – und schwingen.',
      'Wiederhole das 10-mal. Spüre, wie ruhig die Hände am Griff sind. Auf dem Platz machst du genau das vor schweren Schlägen.'
    ],
    successGoal: '10 Durchgänge, bei denen du das lange Ausatmen schaffst und direkt danach ohne Zögern schwingst.',
    videoId: 'hNmrgFp7ZbY',
    videoTitle: 'Golf – richtig atmen lernen (Pre-Shot-Routine)',
    videoChannel: 'EINFACH BESSER GOLFEN',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-gameplan',
    discipline: 'indoor',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    title: 'Spielplan für deinen Heimatplatz',
    durationBalls: '9 Löcher · ca. 15 Min.',
    setupMaterial: 'Lochplan deines Heimatplatzes (Scorekarte, Platz-App oder Webseite des Clubs) und ein Stift',
    steps: [
      'Nimm dir 9 Löcher vor. Notiere für jedes Loch: Wo liegt die gefährliche Seite (Aus, Wasser, Bunker) – und wo darf der Ball hin?',
      'Lege für jedes Loch Schläger und Ziel vom Abschlag fest. Bei engen Löchern lieber Holz oder Hybrid auf die sichere Seite als Driver.',
      'Plane den Schlag aufs Grün: Wo ist die große, sichere Seite, wo der kurze Weg ins Hindernis? Schreib dein realistisches Ziel daneben, z. B. Bogey auf schweren Löchern.'
    ],
    successGoal: 'Ein schriftlicher Plan für 9 Löcher mit Ziel, Schläger und sicherer Seite – und auf der nächsten Runde hältst du dich daran.',
    videoId: 'uJAKprMXcU4',
    videoTitle: 'Course-Management – Spielplan & Spieltaktik',
    videoChannel: 'Golfakademie Jakobsberg (PGA Patrick Limbecker)',
    videoDuration: ''
  },
  {
    id: 'drill-mental-callout',
    discipline: 'warmup',
    topic: 'course',
    disciplineLabel: 'Platz & Kopf',
    places: ['green'],
    title: 'Ansage-Spiel ums Grün: entscheiden, ansagen, ausführen',
    durationBalls: '9 Bälle · ca. 12 Min.',
    setupMaterial: 'Wedges, kurzes Eisen, Putter, 9 Bälle, 1 Tee als Landepunkt-Marke',
    steps: [
      'Lege 9 Bälle an verschiedene Stellen ums Grün. Vor jedem Ball sagst du laut an: Schläger, Art des Schlags (Chip, Pitch, Bump & Run) und Landepunkt – und steckst dort ein Tee.',
      'Dann gibt es kein Zurück: Routine, schlagen, nicht nachkorrigieren. Danach lochst du den Ball ein.',
      'Wertung: 1 Punkt, wenn der Ball höchstens 1 Schritt vom angesagten Landepunkt aufkommt, 1 Punkt für ein Up and Down.'
    ],
    successGoal: '10 von 18 Punkten – und bei jedem Ball eine klare Ansage, bevor du dich hinstellst.',
    videoId: 'nc2g9_4ipP4',
    videoTitle: 'Kurzspiel-Test: die häufigsten Schläger ums Grün',
    videoChannel: 'Einstellig Golf',
    videoDuration: ''
  },
  {
    id: 'drill-hybrid-sweep',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Hybrid vom Boden: kehren statt schaufeln',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Hybrid, Range-Bälle, 2 Tees als flaches Tor',
    steps: [
      'Ball eine Handbreit innen vom linken Fuß, Gewicht leicht links, Hände über oder knapp vor dem Ball. Stecke 2 Tees tief in den Boden, je eine Schlägerkopflänge vor und hinter den Ball.',
      'Schwinge flach und breit durch, als ob du den Ball vom Rasen kehrst: Der Schläger streift das hintere Tee nicht, das vordere schon – ganz flach, ohne Divot.',
      'Kein Löffeln: Die Hände bleiben im Treffmoment vor dem Schlägerkopf, das Finish ist vollständig auf dem linken Bein.'
    ],
    successGoal: '10 von 15 Bällen sauber getroffen (kein Toppen, kein Fett), mit hohem, geradem Ballflug.',
    videoId: 'zuJWweqCM6E',
    videoTitle: 'Nie wieder Bälle mit dem Hybrid „toppen“ oder „fett“ schlagen',
    videoChannel: 'Alexander Marx',
    videoDuration: ''
  },
  {
    id: 'drill-wood-teeladder',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Fairwayholz-Tee-Leiter: vom Tee auf den Boden',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Holz 3 oder 5, Range-Bälle, Tees',
    steps: [
      '5 Bälle von einem Tee, auf dem der Ball eine Fingerbreite über dem Boden liegt. Ball etwas innen vom linken Fuß, breiter Stand.',
      '5 Bälle von einem Tee, das fast ganz im Boden steckt. Gleicher Schwung – flach durch den Ball, das Tee fliegt mit weg.',
      '5 Bälle direkt vom Boden. Denk an das tiefe Tee: Der Schläger trifft Ball und Rasen gleichzeitig, kein Hochhelfen.'
    ],
    successGoal: '3 von 5 Bällen vom Boden mit derselben Flughöhe und Länge wie vom tiefen Tee.',
    videoId: '_hyThATVJNM',
    videoTitle: 'Fairwayholz vom Boden (mit Marcus Bruns)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-iron-slopes',
    discipline: 'irons',
    topic: 'approach',
    disciplineLabel: 'Annäherung',
    title: 'Hanglagen: Ball über und unter den Füßen',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Eisen 7, Bälle, ein leichter Hang am Rand der Range oder neben dem Übungsgrün',
    steps: [
      'Ball über den Füßen: Griff 2–3 cm kürzer fassen, aufrechter stehen, etwas rechts vom Ziel zielen – der Ball fliegt nach links. 6 Bälle mit 3/4-Schwung.',
      'Ball unter den Füßen: tiefer in die Knie, Gewicht auf die Fußballen, etwas links vom Ziel zielen – der Ball fliegt nach rechts. 6 Bälle mit 3/4-Schwung.',
      'In beiden Lagen gilt: Gleichgewicht vor Kraft. Bleib bis ins Finish ruhig stehen, ohne einen Schritt zu machen.'
    ],
    successGoal: '8 von 12 Bällen mit sauberem Kontakt und stabilem Finish, die mit der erwarteten Kurve Richtung Ziel fliegen.',
    videoId: 'QZSOxcyZT-0',
    videoTitle: 'Golf Training Technik: Annäherung am Hang',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-wedge-rough',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Pitch aus dem Rough: steil rein, Rollen einplanen',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Sand oder Lob Wedge, Bälle, Rough am Rand des Übungsgrüns',
    steps: [
      'Lege 4 Bälle in leichtes, 4 in mittleres und 4 in dichtes Rough, 10–20 m vom Grün entfernt.',
      'Ball in Standmitte, Schlagfläche leicht offen, Griff etwas fester. Hole früh mit den Handgelenken aus und schwinge steil nach unten, damit wenig Gras zwischen Schläger und Ball kommt.',
      'Plane mehr Rollen ein als vom Fairway: Der Ball hat kaum Spin. Lande ihn früher und lass ihn zur Fahne laufen.'
    ],
    successGoal: '8 von 12 Bällen kommen beim ersten Versuch aufs Grün, davon 4 innerhalb von 3 m an der Fahne.',
    videoId: '4N35FO-Pmy4',
    videoTitle: 'Golf Training Pitch: Der Pitch aus schwieriger Lage',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-putt-break',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Break lesen: die Falllinie finden',
    durationBalls: '16 Putts · ca. 12 Min.',
    setupMaterial: 'Putter, 4 Bälle, 4 Tees, ein Loch mit deutlichem Gefälle',
    steps: [
      'Finde die Falllinie: Stell dich unter das Loch und such die Linie, auf der ein Putt gerade bergauf läuft. Lass zur Probe einen Ball langsam von oben ans Loch rollen.',
      'Stecke 4 Tees im Abstand von 3 m rund ums Loch: unten (gerade bergauf), oben (gerade bergab) und auf beiden Seiten (seitlich am Hang).',
      'Putte von jedem Tee 4 Bälle. Lies vorher, wie viel der Ball bricht, und such dir einen Punkt neben dem Loch als Ziel. Bei seitlichen Putts gilt: lieber zu viel Break spielen – der Ball fällt von oben ins Loch.'
    ],
    successGoal: '8 von 16 Putts gelocht, kein Putt bleibt unterhalb des Lochs (auf der „Amateur-Seite“).',
    videoId: 'Wjega5_5pPM',
    videoTitle: 'Grün lesen – immer auf der richtigen Seite der Fall-Linie',
    videoChannel: 'Golfakademie Jakobsberg (PGA Patrick Limbecker)',
    videoDuration: ''
  },
  {
    id: 'drill-putt-downhill',
    discipline: 'putting',
    topic: 'putting',
    disciplineLabel: 'Putten',
    title: 'Bergab-Putts: Tempo auf schnellem Grün',
    durationBalls: '15 Putts · ca. 10 Min.',
    setupMaterial: 'Putter, 5 Bälle, 3 Tees, ein Loch mit Gefälle',
    steps: [
      'Stecke ein Tee 50 cm hinter das Loch – dahin soll jeder Ball, der nicht fällt, höchstens rollen. Stecke Abschlags-Tees bergauf auf 2, 4 und 6 m.',
      'Putte je 5 Bälle bergab. Kürzerer Rückschwung, gleiches Tempo im Schwung – nicht abbremsen. Gedanklich puttest du auf einen Punkt vor dem Loch.',
      'Bei sehr schnellen Putts triffst du den Ball etwas zur Spitze des Putters: Er rollt weicher los.'
    ],
    successGoal: '12 von 15 Putts fallen oder bleiben zwischen Loch und dem Tee 50 cm dahinter liegen.',
    videoId: 'dDgoduUHncA',
    videoTitle: 'Schnelle Grüns kontrollieren (… und langsame auch)',
    videoChannel: 'GOLFSTUN.DE',
    videoDuration: ''
  },
  {
    id: 'drill-wedge-lob',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Lob über ein Hindernis: hoch und weich landen',
    durationBalls: '15 Bälle · ca. 10 Min.',
    setupMaterial: 'Lob oder Sand Wedge, Bälle, Golfbag oder Handtuch als Hindernis, gute Lage am Grünrand',
    steps: [
      'Stelle dein Golfbag 3–4 m vor dich als Hindernis, die Fahne steht 5–10 m dahinter. Nur aus guter Lage üben, nie von hartem Boden.',
      'Schlagfläche weit öffnen, dann greifen. Breiter Stand, Ball etwas vor der Mitte, Körper leicht links vom Ziel ausgerichtet.',
      'Langer, lockerer Schwung mit viel Handgelenk – unter dem Ball durch, die Schlagfläche zeigt im Finish zum Himmel. Nicht abbremsen: Ein zu kurzer Lob ist der häufigste Fehler.'
    ],
    successGoal: '10 von 15 Bällen fliegen über das Hindernis und bleiben innerhalb von 3 m an der Fahne liegen.',
    videoId: 'l99qmiSvjbc',
    videoTitle: 'Golf Training Technik: Der Flop-Shot',
    videoChannel: 'Golf.de',
    videoDuration: ''
  },
  {
    id: 'drill-bunker-long',
    discipline: 'wedges',
    topic: 'short',
    disciplineLabel: 'Kurzspiel',
    places: ['green'],
    title: 'Langer Bunkerschlag: 20 bis 30 Meter',
    durationBalls: '12 Bälle · ca. 10 Min.',
    setupMaterial: 'Sand Wedge und Pitching Wedge (oder Gap Wedge), Bälle, Übungsbunker mit Platz nach vorne',
    steps: [
      'Ziel in 20–30 m. Nimm mehr Loft weg als beim kurzen Bunkerschlag: Pitching oder Gap Wedge, Schlagfläche nur leicht offen.',
      'Ball in Standmitte, Füße gut eingegraben. Triff den Sand nur 2–3 cm hinter dem Ball – weniger Sand, mehr Ball.',
      'Voller, rhythmischer Schwung bis ins Finish. 6 Bälle mit dem Pitching Wedge, 6 mit dem Sand Wedge, und vergleiche die Längen.'
    ],
    successGoal: '8 von 12 Bällen kommen beim ersten Versuch heraus und landen innerhalb von 5 m am Ziel.',
    videoId: 'kvBdqzYslvY',
    videoTitle: 'Spieltipp: 30–50 Meter aus dem Bunker',
    videoChannel: 'Martina Eberl Coaching',
    videoDuration: ''
  },
  {
    id: 'drill-indoor-driver-setup',
    discipline: 'indoor',
    topic: 'tee',
    disciplineLabel: 'Abschlag',
    title: 'Driver-Setup vor dem Spiegel',
    durationBalls: '10 Setups · ca. 8 Min.',
    setupMaterial: 'Driver, Tee, Spiegel – ohne Schwung, nur das Setup',
    steps: [
      'Stell dich seitlich zum Spiegel. Ball (oder Tee) innen am linken Fuß, Stand etwas breiter als die Schultern.',
      'Rechte Schulter tiefer als die linke, der Oberkörper neigt sich leicht vom Ziel weg. Der Kopf ist hinter dem Ball, die Hände auf Höhe des Balls – nicht davor wie beim Eisen.',
      'Prüfe im Spiegel, dann Augen zu, Setup neu aufbauen und erneut prüfen. 10-mal, bis die Position ohne Nachdenken stimmt.'
    ],
    successGoal: '8 von 10 Setups mit Ball innen am linken Fuß, tieferer rechter Schulter und Kopf hinter dem Ball – ohne Korrektur.',
    videoId: '8AeaYXxCciE',
    videoTitle: 'Die richtige Ballposition beim Driver',
    videoChannel: 'Vaughan spielt den Platz',
    videoDuration: ''
  }
];

/* Golf-Material: Katalog für die Liste „Das brauchst du heute“ */
const GOLF_GEAR_GROUPS = [
  { key: 'place', label: 'Ort', icon: 'place' },
  { key: 'club', label: 'Schläger', icon: 'sports_golf' },
  { key: 'ball', label: 'Bälle', icon: 'circle' },
  { key: 'aid', label: 'Hilfsmittel', icon: 'construction' }
];

const GOLF_GEAR = {
  range: { group: 'place', label: 'Driving Range (mit Fahnen oder Distanzschildern)' },
  green: { group: 'place', label: 'Übungsgrün' },
  bunker: { group: 'place', label: 'Übungsbunker' },
  putter: { group: 'club', label: 'Putter' },
  wedge: { group: 'club', label: 'Wedge (Sand oder Pitching Wedge)' },
  pw: { group: 'club', label: 'Pitching Wedge' },
  sw: { group: 'club', label: 'Sand Wedge (56°)' },
  wedges: { group: 'club', label: 'Alle Wedges (z. B. PW, 52°, 56°, 60°)' },
  iron9: { group: 'club', label: 'Kurzes Eisen (8 oder 9)' },
  iron7: { group: 'club', label: 'Eisen 7' },
  iron6: { group: 'club', label: 'Eisen 6' },
  iron5: { group: 'club', label: 'Eisen 5' },
  longiron: { group: 'club', label: 'Langes Eisen (4 oder 5)' },
  hybrid: { group: 'club', label: 'Hybrid' },
  wood3: { group: 'club', label: 'Holz 3' },
  driver: { group: 'club', label: 'Driver' },
  fullbag: { group: 'club', label: 'Komplettes Bag (mind. 9 Schläger)' },
  anyclub: { group: 'club', label: 'Ein beliebiger Schläger' },
  rangeballs: { group: 'ball', label: 'Range-Bälle (1 Korb)' },
  balls: { group: 'ball', label: 'Eigene Golfbälle (3–10 Stück)' },
  foamballs: { group: 'ball', label: 'Schaumstoff- oder Lochbälle (10–20 Stück)' },
  tees: { group: 'aid', label: 'Tees' },
  sticks: { group: 'aid', label: '2 Alignment-Sticks (oder 2 Schläger)' },
  towel: { group: 'aid', label: 'Golfhandtuch' },
  towels3: { group: 'aid', label: '3 kleine Handtücher' },
  headcover: { group: 'aid', label: 'Schlägerhaube (Headcover)' },
  footspray: { group: 'aid', label: 'Fußspray oder Trockenshampoo (Treffbild)' },
  chalk: { group: 'aid', label: 'Kreidespray (oder ein Alignment-Stick)' },
  coins: { group: 'aid', label: '4 Münzen oder Ballmarker' },
  cup: { group: 'aid', label: 'Trinkglas (liegend) oder Putt-Becher' },
  ruler: { group: 'aid', label: '1-m-Lineal oder Holzleiste' },
  books: { group: 'aid', label: '2 Bücher (als Tor)' },
  basket: { group: 'aid', label: 'Wäschekorb' },
  cushion: { group: 'aid', label: 'Sofakissen' },
  impactbag: { group: 'aid', label: 'Impact-Bag oder fest gestopfte Sporttasche' },
  mat: { group: 'aid', label: 'Schlagmatte oder Teppichrest (schützt den Boden)' },
  target: { group: 'aid', label: 'Weiches Ziel: Sofa, Netz oder Decke an der Wand' },
  mirror: { group: 'aid', label: 'Spiegel (oder Terrassentür)' },
  phone: { group: 'aid', label: 'Handy (Stoppuhr / Kamera)' },
  metronome: { group: 'aid', label: 'Metronom-App' },
  wall: { group: 'aid', label: 'Freie Zimmerwand' },
  notes: { group: 'aid', label: 'Lochplan deines Heimatplatzes + Stift' },
  scorecard: { group: 'aid', label: 'Notizblock oder Scorekarte' },
  fitmat: { group: 'aid', label: 'Gymnastikmatte' },
  band: { group: 'aid', label: 'Widerstandsband (Theraband) mit Türanker' },
  weight: { group: 'aid', label: 'Kurzhantel, Kettlebell oder Wasserflasche' },
  step: { group: 'aid', label: 'Stabile Stufe, Bank oder Treppe' },
  chair: { group: 'aid', label: 'Stuhl' },
  treadmill: { group: 'place', label: 'Laufband (Fitnessstudio oder zu Hause)' },
  hrmonitor: { group: 'aid', label: 'Pulsuhr oder Brustgurt' },
  backpack: { group: 'aid', label: 'Leichter Rucksack (5–8 kg), optional' },
  miniband: { group: 'aid', label: 'Miniband (Fitnessband als Schlaufe), optional' }
};

// Material je Drill (Schlüssel aus GOLF_GEAR)
const DRILL_GEAR = {
  'drill-driver-headcover': ['driver', 'rangeballs', 'tees', 'headcover'],
  'drill-driver-step': ['driver', 'rangeballs', 'tees'],
  'drill-iron-towel': ['iron7', 'rangeballs', 'towel'],
  'drill-iron-line': ['iron9', 'rangeballs', 'chalk'],
  'drill-wedge-towel': ['sw', 'rangeballs', 'towel', 'range'],
  'drill-wedge-onehand': ['sw', 'rangeballs'],
  'drill-putt-gate': ['putter', 'balls', 'tees', 'green'],
  'drill-putt-ladder': ['putter', 'balls', 'tees', 'green'],
  'drill-basics-rails': ['iron7', 'rangeballs', 'sticks'],
  'drill-basics-gripcheck': ['iron9', 'rangeballs'],
  'drill-shaping-9window': ['iron6', 'rangeballs'],
  'drill-shaping-startline': ['iron7', 'rangeballs', 'sticks'],
  'drill-warmup-par4': ['driver', 'iron7', 'pw', 'rangeballs', 'tees'],
  'drill-warmup-1ball': ['fullbag', 'rangeballs', 'tees'],
  'drill-indoor-ruler': ['putter', 'balls', 'ruler', 'cup'],
  'drill-indoor-mirror': ['iron7', 'mirror'],
  'drill-indoor-wallhip': ['wall'],
  'drill-indoor-cushion': ['wedge', 'foamballs', 'cushion', 'mat'],
  'drill-driver-teeheight': ['driver', 'rangeballs', 'tees', 'footspray'],
  'drill-driver-fairway': ['driver', 'rangeballs', 'tees', 'range'],
  'drill-driver-tempo': ['driver', 'rangeballs', 'tees'],
  'drill-driver-speedsets': ['driver', 'rangeballs', 'tees'],
  'drill-driver-launch': ['driver', 'rangeballs', 'tees'],
  'drill-indoor-release': ['iron9'],
  'drill-indoor-rotation': ['anyclub'],
  'drill-iron-compression': ['iron7', 'rangeballs'],
  'drill-iron-carryladder': ['iron9', 'iron7', 'iron5', 'rangeballs', 'range'],
  'drill-iron-gate': ['iron7', 'rangeballs', 'tees'],
  'drill-wedge-clock': ['sw', 'rangeballs', 'range'],
  'drill-chip-ladder': ['iron9', 'pw', 'sw', 'balls', 'towel', 'green'],
  'drill-chip-updown': ['wedge', 'putter', 'balls', 'green'],
  'drill-bunker-line': ['sw', 'balls', 'bunker'],
  'drill-bunker-setup': ['sw', 'balls', 'bunker'],
  'drill-bunker-distance': ['sw', 'balls', 'tees', 'bunker'],
  'drill-bunker-lies': ['sw', 'balls', 'bunker'],
  'drill-indoor-bunker-setup': ['sw', 'mirror'],
  'drill-putt-clock': ['putter', 'balls', 'tees', 'green'],
  'drill-putt-lagzone': ['putter', 'balls', 'tees', 'green'],
  'drill-putt-pressure': ['putter', 'balls', 'green'],
  'drill-basics-ballpos': ['wedge', 'iron7', 'driver', 'rangeballs', 'tees', 'sticks'],
  'drill-basics-finish': ['iron7', 'rangeballs'],
  'drill-shaping-height': ['iron7', 'rangeballs'],
  'drill-warmup-random': ['driver', 'hybrid', 'iron7', 'wedge', 'rangeballs', 'tees'],
  'drill-warmup-routine': ['anyclub', 'rangeballs', 'phone'],
  // v4.230.0
  'drill-indoor-breath': ['anyclub'],
  'drill-indoor-gameplan': ['notes'],
  'drill-mental-callout': ['wedges', 'iron9', 'putter', 'balls', 'tees', 'green'],
  'drill-hybrid-sweep': ['hybrid', 'rangeballs', 'tees', 'range'],
  'drill-wood-teeladder': ['wood3', 'rangeballs', 'tees', 'range'],
  'drill-iron-slopes': ['iron7', 'balls'],
  'drill-wedge-rough': ['wedge', 'balls', 'green'],
  'drill-putt-break': ['putter', 'balls', 'tees', 'green'],
  'drill-putt-downhill': ['putter', 'balls', 'tees', 'green'],
  'drill-wedge-lob': ['sw', 'balls', 'green'],
  'drill-bunker-long': ['sw', 'pw', 'balls', 'bunker'],
  'drill-indoor-driver-setup': ['driver', 'tees', 'mirror'],
  'drill-mental-boxes': ['anyclub', 'rangeballs', 'sticks'],
  'drill-mental-reset': ['driver', 'iron7', 'wedge', 'rangeballs', 'tees'],
  'drill-indoor-towelarms': ['iron9', 'towel'],
  'drill-indoor-slowmo': ['iron9', 'mirror'],
  'drill-indoor-putt-gate': ['putter', 'balls', 'books', 'cup'],
  'drill-indoor-putt-ladder': ['putter', 'balls', 'coins'],
  'drill-indoor-putt-rhythm': ['putter', 'balls'],
  'drill-indoor-putt-onehand': ['putter', 'balls', 'cup'],
  'drill-indoor-pump': ['iron9', 'mirror'],
  'drill-indoor-metronome': ['iron9'],
  'drill-indoor-speed': ['driver'],
  'drill-indoor-impact': ['iron9', 'impactbag'],
  'drill-indoor-chip-basket': ['wedge', 'foamballs', 'basket', 'mat'],
  'drill-indoor-chip-towels': ['wedge', 'foamballs', 'towels3', 'mat'],
  'drill-indoor-visualize': ['anyclub', 'notes'],
  'drill-indoor-grip': ['iron7', 'mirror'],
  'drill-indoor-halfswing': ['iron9', 'foamballs', 'mat', 'target'],
  'drill-indoor-lowpoint': ['iron9', 'foamballs', 'mat', 'towel'],
  'drill-indoor-alignment': ['wedge', 'iron7', 'driver', 'sticks', 'balls', 'phone'],
  'drill-fit-shoulder-er': ['fitmat'],
  'drill-fit-trapez-rotation': ['fitmat', 'chair'],
  'drill-fit-schulterzug': ['fitmat'],
  'drill-fit-vorbeuge': ['fitmat'],
  'drill-fit-hip-mobility': ['fitmat'],
  'drill-fit-bws-mobility': ['fitmat'],
  'drill-fit-stork-turns': ['anyclub'],
  'drill-fit-pallof': ['band'],
  'drill-fit-stepup-rotation': ['step', 'weight'],
  'drill-fit-resisted-rotation': ['band'],
  'drill-fit-lastheben': ['weight'],
  'drill-fit-rudern': ['weight'],
  'drill-fit-rdl': ['weight'],
  'drill-fit-liegestuetz': ['fitmat'],
  'drill-run-zone2': ['treadmill', 'hrmonitor'],
  'drill-run-incline': ['treadmill', 'backpack'],
  'drill-run-recovery': ['treadmill', 'hrmonitor'],
  'drill-run-lateral': ['treadmill', 'miniband'],
  'drill-run-warmup': ['treadmill', 'anyclub'],
  'drill-run-circuit': ['treadmill', 'hrmonitor', 'band', 'step', 'anyclub']
};
