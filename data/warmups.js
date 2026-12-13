/* Golf Pocket Trainer – Inhaltsdaten: warmups.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   WARM-UP ROUTINES DATA (15 MIN & 45 MIN)
   ======================================================================== */
const WARMUP_ROUTINES = {
  quick5: {
    totalMinutes: 5,
    buttonLabel: '5 Min. Notfall',
    activityLabel: 'Notfall-Warm-up (5 Min.)',
    totalBallsLabel: '5 Putts · keine Range nötig',
    heading: '5-Minuten Notfall-Warm-up (knapp am Tee)',
    mentalMotto: '„Wenig Zeit ist kein Grund für Hektik: Lockere den Körper, hol dir das Grüntempo und geh mit einem klaren Plan für den ersten Schlag zu Tee 1.“',
    phases: [
      {
        id: 'mob', startMin: 0, endMin: 2, club: 'Ohne Ball', intensity: 35, color: '#138A8A',
        title: 'Mobilisation im Schnelldurchlauf',
        details: 'Armkreisen, Rumpfdrehung mit dem Schläger hinter den Schultern (5x je Seite), Hüftkreisen und 5 lockere Probeschwünge, die langsam länger werden.'
      },
      {
        id: 'putt', startMin: 2, endMin: 4, club: 'Putter (5 Putts)', intensity: 40, color: '#56615A',
        title: 'Grüntempo prüfen',
        details: '3 lange Putts (8–12 m) nur fürs Tempo, ohne aufs Loch zu zielen. Danach 2 Putts aus 1 m ins Loch.'
      },
      {
        id: 'tee1', startMin: 4, endMin: 5, club: 'Schläger für Tee 1', intensity: 60, color: '#2F6FED',
        title: 'Tee-1-Plan festlegen',
        details: 'Lege Schläger und Zielkorridor für den ersten Abschlag fest und mach 3 Probeschwünge mit voller Pre-Shot-Routine. Am ersten Loch lieber sicher als lang.'
      }
    ]
  },
  round15: {
    totalMinutes: 15,
    buttonLabel: '15 Min. Runde',
    activityLabel: 'Runden-Warm-up (15 Min.)',
    totalBallsLabel: '20 Bälle (13 Range + 7 Putting)',
    heading: '15-Minuten Warm-up vor der normalen Runde',
    mentalMotto: '„Auf der Range vor der Runde wird nicht an der Technik geschraubt – du prüfst nur dein heutiges Tempo und deine Startrichtung.“',
    phases: [
      {
        id: 'mob', startMin: 0, endMin: 3, club: 'Ohne Ball / 2 Eisen', intensity: 35, color: '#138A8A',
        title: 'Phase 1: Dynamische Mobilisation',
        details: 'Armkreisen, Brustwirbelsäulen-Rotation mit Schläger hinter den Schultern (10x je Seite), Hüftkreisen und 6 lockere Probeschwünge auf Grashöhe.'
      },
      {
        id: 'wedge', startMin: 3, endMin: 6, club: 'Wedge (5 Bälle)', intensity: 60, color: '#0B7A43',
        title: 'Phase 2: Kontakt & Rhythmus finden',
        details: '2 halbe Schwünge für sauberen Ball-Boden-Kontakt, danach 3 rhythmische 3/4-Schwünge auf ein klares Ziel auf der Range.'
      },
      {
        id: 'full', startMin: 6, endMin: 10, club: 'Eisen 7 + Tee-1-Schläger (8 Bälle)', intensity: 80, color: '#2F6FED',
        title: 'Phase 3: Vollschwung & Tee-1-Simulation',
        details: '5 Bälle mit dem Eisen 7 bei ca. 80 % Tempo – nur Rhythmus und Startrichtung prüfen. Danach 3 Bälle mit dem Schläger, den du an Tee 1 spielst; den letzten mit voller Pre-Shot-Routine auf den Zielkorridor von Loch 1.'
      },
      {
        id: 'walk', startMin: 10, endMin: 11, club: 'Wechsel', intensity: 15, color: '#6B7280',
        title: 'Wechsel zum Putting-Grün',
        details: 'Schläger einpacken, zum Übungsgrün gehen und dabei ruhig durchatmen. Bälle und Tee für die Putts bereitlegen.'
      },
      {
        id: 'putt', startMin: 11, endMin: 15, club: 'Putter (7 Bälle)', intensity: 45, color: '#56615A',
        title: 'Phase 4: Grün-Geschwindigkeit & 1-m-Putts',
        details: '4 lange Lag-Putts (8–12 m) auf ein Tee zur Tempo-Kalibrierung der heutigen Grüngeschwindigkeit, danach 3 kurze Putts (1 m) ins Loch. Der letzte Putt muss fallen – dann gehst du zu Tee 1.'
      }
    ]
  },
  tournament45: {
    totalMinutes: 45,
    buttonLabel: '45 Min. Turnier',
    activityLabel: 'Turnier-Warm-up (45 Min.)',
    totalBallsLabel: '53 Bälle (30 Range + 10 Kurzspiel + 13 Putting)',
    heading: '45-Minuten Turnier-Warm-up (Rückwärts-Aufbau)',
    mentalMotto: '„Baue dein Warm-up rückwärts auf: Vom kurzen Gefühl auf dem Grün über präzise Wedges bis zur exakten Simulation der ersten 3 Spielbahnen.“',
    phases: [
      {
        id: 'mob', startMin: 0, endMin: 5, club: 'Ohne Ball / Band', intensity: 30, color: '#138A8A',
        title: 'Phase 1: Aktives Aufwärmen & Balance',
        details: 'Ausfallschritte mit Oberkörperdrehung, Schulter- und Hüftmobilisation sowie 10 Probeschwünge, abwechselnd in Schlag- und Gegenrichtung, zur Aktivierung der Rumpfmuskulatur.'
      },
      {
        id: 'putt', startMin: 5, endMin: 12, club: 'Putter (10 Putts)', intensity: 40, color: '#56615A',
        title: 'Phase 2: Putting-Tempo (lang vor kurz)',
        details: '6 lange Putts (10–15 m) bergauf und bergab in eine 1-Meter-Zone rund ums Loch, danach 4 Putts aus 1 m. Ziel: die heutige Grüngeschwindigkeit im Gefühl haben.'
      },
      {
        id: 'short', startMin: 12, endMin: 20, club: 'Wedges (10 Bälle)', intensity: 50, color: '#0B7A43',
        title: 'Phase 3: Chip, Pitch & Bunker',
        details: '4 flache Chips und 3 Pitches auf verschiedene Fahnen, dazu 3 Bunkerschläge, um den Sand des Platzes zu testen. Danach zur Range gehen.'
      },
      {
        id: 'wedge', startMin: 20, endMin: 27, club: 'Sand & Pitching Wedge (10 Bälle)', intensity: 60, color: '#0B7A43',
        title: 'Phase 4: Wedge-Längen (20 / 40 / 60 m)',
        details: 'Je 2 Bälle auf 20 m, 40 m und 60 m mit deinen persönlichen Uhrzeit-Längen (z. B. 8, 9, 10 Uhr), dann 4 volle Wedges. Fokus auf sauberen Bounce-Kontakt und Längensteuerung.'
      },
      {
        id: 'irons', startMin: 27, endMin: 35, club: 'Eisen 8, 6 & Hybrid (12 Bälle)', intensity: 80, color: '#2F6FED',
        title: 'Phase 5: Eisen-Progression & Flugkurven-Check',
        details: 'Je 4 Bälle mit Eisen 8, Eisen 6 und Hybrid. Beobachte deine heutige natürliche Tendenz (leichter Draw oder Fade) und akzeptiere sie für die Runde – keine Technik-Korrekturen.'
      },
      {
        id: 'tee', startMin: 35, endMin: 41, club: 'Holz & Driver (8 Bälle)', intensity: 85, color: '#E08A00',
        title: 'Phase 6: Abschläge & Simulation Loch 1–3',
        details: '5 Bälle mit Holz 3 und Driver bei ca. 85 % Tempo. Spiele die letzten 3 Bälle mit genau den Schlägern, die du an Loch 1, 2 und 3 nimmst – jeweils mit voller Routine auf einen Zielkorridor.'
      },
      {
        id: 'transfer', startMin: 41, endMin: 45, club: 'Putter (3 Putts)', intensity: 20, color: '#6B7280',
        title: 'Phase 7: Übergang zu Tee 1',
        details: 'Wasser trinken, ruhig atmen, Scorekarte und Bälle checken. Liegt ein Grün am Weg, 3 Putts aus 1 m lochen – mit einem gelochten Putt zu Tee 1 gehen.'
      }
    ]
  }
};

// Golfspezifisches Aufwärmen – mit Schläger und Ball statt reiner Gymnastik
const GOLF_WARMUPS = {
  home: {
    title: 'Golf-Warm-up mit dem Wedge',
    meta: 'Mit Schläger, ohne Ball',
    gear: ['wedge'],
    steps: [
      'Griff und Ansprechhaltung 5-mal komplett neu aufbauen – so kommst du in deine Golfposition.',
      '10 Mini-Schwünge (8 bis 4 Uhr) mit dem Wedge: Der Schläger streift leise den Teppich oder die Matte.',
      '5 Halbschwünge (9 bis 3 Uhr), dann 5 Dreiviertel-Schwünge – jedes Finish 2 Sekunden halten.'
    ],
    puttStep: '5 Putts aus 1 m auf dein Ziel, damit du ins Gefühl kommst.',
    videoId: 'k3bvkl6jbA8',
    videoTitle: 'Einfaches Aufwärmen vor dem Training und Golfspiel',
    videoChannel: 'Golfen mit Freude'
  },
  homePutt: {
    title: 'Putt-Warm-up auf dem Teppich',
    meta: 'Mit Putter und Ball',
    gear: ['putter', 'balls', 'cup'],
    steps: [
      'Putt-Griff und Setup 5-mal neu aufbauen: Augen über dem Ball, Arme hängen locker, Schultern parallel zur Ziellinie.',
      '10 Pendel-Bewegungen ohne Ball – nur die Schultern bewegen, die Handgelenke bleiben ruhig.',
      '10 Putts aus 1 m auf dein Ziel, dann 5 Putts über 3 m nur fürs Tempo.'
    ],
    videoId: '2QFk4Jncu4s',
    videoTitle: 'Rhythmus beim Putten – Golf zu Hause trainieren',
    videoChannel: 'GOLFSTUN.DE'
  },
  // v4.121.0: im Fitnessstudio – Einlaufen am Laufband, ohne Schläger
  gym: {
    title: 'Laufband-Warm-up',
    meta: 'Am Laufband · ca. 5 Min.',
    gear: ['treadmill'],
    steps: [
      '2 Minuten zügig gehen, dann 2–3 Minuten locker joggen, bis dir warm ist.',
      '10 Armkreise vorwärts und 10 rückwärts, danach 10 Hüftkreise in jede Richtung.',
      '10 Rumpfdrehungen im Stand: Arme vor der Brust verschränkt, die Hüfte bleibt ruhig, nur die Schultern drehen.'
    ]
  },
  // v4.96.1: für Fitness-Einheiten (Beweglichkeit, Kraft & Stabilität) – ohne Schläger
  homeFit: {
    title: 'Fitness-Warm-up',
    meta: 'Ohne Schläger · ca. 5 Min.',
    gear: ['fitmat'],
    steps: [
      '1 Minute auf der Stelle gehen und die Arme locker mitschwingen – der Puls darf leicht steigen.',
      '10 Armkreise vorwärts und 10 rückwärts, danach 10 Schulterkreise.',
      '10 Hüftkreise in jede Richtung: Hände an der Hüfte, der Oberkörper bleibt ruhig.',
      '10 Kniebeugen mit dem eigenen Körpergewicht: langsam runter, zügig hoch, die Fersen bleiben am Boden.',
      '10 Rumpfdrehungen im Stand: Arme vor der Brust verschränkt, die Hüfte bleibt ruhig, nur die Schultern drehen.'
    ]
  },
  range: {
    title: 'Range-Warm-up: vom Wedge zum Eisen 7',
    meta: 'ca. 10 Bälle',
    gear: ['wedge', 'iron7', 'rangeballs'],
    steps: [
      'Ohne Ball: 10 lockere Schwünge mit dem Wedge, die von klein (8 bis 4 Uhr) langsam länger werden.',
      '5 Bälle mit dem Wedge im Halbschwung (9 bis 3 Uhr) – es zählt nur sauberer Kontakt, nicht die Länge.',
      '5 Bälle mit Eisen 7 im Dreiviertel-Schwung auf eine Fahne. Erst danach zu den Übungen.'
    ],
    videoId: 'k3bvkl6jbA8',
    videoTitle: 'Einfaches Aufwärmen vor dem Training und Golfspiel',
    videoChannel: 'Golfen mit Freude'
  },
  green: {
    title: 'Grün-Warm-up: Kontakt & Tempo',
    meta: 'ca. 15 Bälle',
    gear: ['wedge', 'putter', 'balls'],
    steps: [
      '5 kurze Chips mit dem Wedge auf die Grünmitte – Gewicht links, ruhige Handgelenke.',
      '5 lange Putts quer übers Grün: Wie schnell ist das Grün heute?',
      '5 Putts aus 1 m – sieh den Ball ein paar Mal fallen, bevor die Übungen starten.'
    ],
    videoId: 'PI9o7pwJpbc',
    videoTitle: 'Putts richtig dosieren – Längenkontrolle beim Putten',
    videoChannel: 'GOLFSTUN.DE'
  }
};

/* Setup-Check vor dem ersten vollen Schlag (v4.150.0): der Kern der früheren Range-Checkliste.
   Steht im Aufwärm-Block von Trainings auf der Range und auf der Warm-up-Seite.
   {lead} = vordere Seite (Rechtshänder: links), {trail} = hintere Seite. */
const SETUP_CHECK_ITEMS = [
  { id: 'setup-grip', icon: 'back_hand', label: 'Griff', text: 'Neutraler Griff: 2 Knöchel der {lead}en Hand sichtbar, Griffdruck locker – etwa 4 von 10.' },
  { id: 'setup-align', icon: 'straighten', label: 'Ausrichtung', text: 'Erst das Schlägerblatt aufs Ziel, dann Füße, Hüfte und Schultern parallel zur Ziellinie. Ein Stick am Boden hilft.' },
  { id: 'setup-ball', icon: 'sports_golf', label: 'Ballposition', text: 'Wedge mittig, mittlere Eisen eine Ballbreite {lead}s der Mitte, Driver an der Innenseite der {lead}en Ferse.' },
  { id: 'setup-routine', icon: 'replay', label: 'Routine', text: 'Jeden 5. Ball mit kompletter Pre-Shot-Routine und neuem Ziel schlagen – wie auf dem Platz.' }
];
