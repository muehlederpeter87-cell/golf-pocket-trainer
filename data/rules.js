/* Golf Pocket Trainer – Inhaltsdaten: rules.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   OFFICIAL EUROPEAN R&A / ÖGV / DGV GOLF RULES (2023–2027)
   ======================================================================== */
const GOLF_RULES_CATEGORIES = [
  { key: 'all', label: 'Alle Regeln (12)' },
  { key: 'search', label: 'Ballsuche, Aus & Unspielbar' },
  { key: 'penalty', label: 'Penalty Areas (Gelb/Rot)' },
  { key: 'relief', label: 'Erleichterung & Droppen' },
  { key: 'green', label: 'Bunker, Grün & Etikette' }
];

const GOLF_RULES_DATA = [
  {
    id: 'rule-search',
    ruleNumber: 'Regel 18.2 / 18.3',
    category: 'search',
    categoryLabel: 'Ballsuche & Aus',
    penaltyType: 'one',
    penaltyText: '1 Strafschlag + Distanzverlust',
    title: '3-Minuten-Suchzeit, Verlorener Ball & Aus (Weiße Pfähle)',
    summary: 'Ein Ball gilt als verloren, wenn er nicht innerhalb von 3 Minuten nach Beginn der Suche durch den Spieler oder Caddie gefunden wird.',
    steps: [
      'Hast du den Verdacht, dein Ball könnte im Aus (weiße Pfähle/Linien) oder außerhalb einer Penalty Area verloren sein, spiele sofort einen provisorischen Ball – und sage das Wort „provisorisch“ deutlich an.',
      'Wird der ursprüngliche Ball innerhalb von 3 Minuten im Spiel gefunden, musst du ihn weiterspielen und den provisorischen Ball aufnehmen.',
      'Ist der Ball im Aus oder nach 3 Minuten unauffindbar, wird der provisorische Ball mit 1 Strafschlag zum Ball im Spiel (oder du gehst zurück zum letzten Schlagpunkt).',
      'Platzregel E-5 (nur wenn der Club sie in Kraft gesetzt hat): Statt zurückzugehen darfst du mit 2 Strafschlägen droppen – irgendwo zwischen der Linie Fahne–Ball-Bezugspunkt (wo der Ball ins Aus ging bzw. vermutlich liegt) und der Linie Fahne–nächster Fairway-Punkt, plus 2 Schlägerlängen ins Fairway, nicht näher zur Fahne.',
      'Wichtig zu E-5: Hast du einen provisorischen Ball gespielt, gilt E-5 nicht für den Originalball – nur wenn auch der provisorische Ball verloren oder im Aus ist, darfst du E-5 für ihn anwenden.'
    ],
    proTip: 'Im Zweifel immer einen provisorischen Ball schlagen – das spart den Rückweg zum Abschlag und hält das Spieltempo hoch.'
  },
  {
    id: 'rule-penalty-yellow',
    ruleNumber: 'Regel 17.1d (1 & 2)',
    category: 'penalty',
    categoryLabel: 'Penalty Areas',
    penaltyType: 'one',
    penaltyText: '1 Strafschlag (2 Optionen)',
    title: 'Gelbe Penalty Area (Frontal-Wasserhindernis)',
    summary: 'Gelbe Pfähle oder Linien markieren eine Penalty Area, bei der es genau zwei Erleichterungsoptionen mit jeweils 1 Strafschlag gibt.',
    steps: [
      'Option 1 (Schlag und Distanzverlust): Spiele einen Ball mit 1 Strafschlag von dort, wo dein letzter Schlag ausgeführt wurde.',
      'Option 2 (Erleichterung auf der Linie zurück): Bestimme den Kreuzungspunkt, an dem der Ball die Grenze der gelben Penalty Area zuletzt überquert hat. Ziehe eine gedachte Linie vom Loch durch diesen Punkt beliebig weit nach hinten und droppe dort (1 Schlägerlänge Erleichterungsbereich).',
      'Wichtig: Bei einer gelben Penalty Area gibt es KEINE seitliche Erleichterung (2 Schlägerlängen)!'
    ],
    proTip: 'Du darfst in einer gelben oder roten Penalty Area den Boden mit dem Schläger berühren, Probeschwünge machen und lose Blätter/Äste entfernen.'
  },
  {
    id: 'rule-penalty-red',
    ruleNumber: 'Regel 17.1d (1, 2 & 3)',
    category: 'penalty',
    categoryLabel: 'Penalty Areas',
    penaltyType: 'one',
    penaltyText: '1 Strafschlag (3 Optionen)',
    title: 'Rote Penalty Area (Seitliches Wasserhindernis)',
    summary: 'Bei roten Pfählen oder Linien hast du zusätzlich zu den zwei gelben Optionen eine dritte, seitliche Erleichterungsoption.',
    steps: [
      'Option 1: Mit 1 Strafschlag zurück zum Punkt des letzten Schlags.',
      'Option 2: Beliebig weit zurück auf der geraden Linie „Loch – Kreuzungspunkt“ (1 Schlägerlänge Erleichterungsbereich).',
      'Option 3 (Seitliche Erleichterung – nur bei Rot): Miss ab dem Kreuzungspunkt an der roten Grenze 2 Schlägerlängen seitlich (nicht näher zum Loch) ab und droppe den Ball dort mit 1 Strafschlag.'
    ],
    proTip: 'Entscheidend ist immer der Punkt, an dem der Ball die rote Grenze zuletzt überquert hat – nicht die Stelle, an der er im Teich liegt.'
  },
  {
    id: 'rule-unplayable',
    ruleNumber: 'Regel 19.2 & 19.3',
    category: 'search',
    categoryLabel: 'Unspielbarer Ball',
    penaltyType: 'one',
    penaltyText: '1 Strafschlag (Bunker raus: 2)',
    title: 'Ball unspielbar erklären (überall außer in Penalty Areas)',
    summary: 'Nur du selbst kannst deinen Ball jederzeit überall auf dem Platz (außer in einer Penalty Area) für unspielbar erklären.',
    steps: [
      'Option 1 (Schlag & Distanzverlust): Mit 1 Strafschlag zurück zum letzten Schlagpunkt.',
      'Option 2 (Linie zurück): Beliebig weit zurück auf der Linie „Loch – Ballposition“ (1 Schlägerlänge Erleichterungsbereich).',
      'Option 3 (Seitlich): Innerhalb von 2 Schlägerlängen ab der Ballposition droppen, nicht näher zum Loch (1 Strafschlag).',
      'Sonderregel im Bunker (Regel 19.3): Im Bunker musst du für Optionen 2 & 3 im Bunker droppen (1 Strafschlag) – oder du darfst auf der Linie zurück AUSSERHALB des Bunkers droppen, was dann 2 Strafschläge kostet.'
    ],
    proTip: 'Bevor du unter einem tiefen Nadelbaum einen Befreiungsschlag gegen Äste riskierst, nutze die 2 Schlägerlängen seitlich für 1 Strafschlag.'
  },
  {
    id: 'rule-free-relief',
    ruleNumber: 'Regel 16.1 & 16.3',
    category: 'relief',
    categoryLabel: 'Straflose Erleichterung',
    penaltyType: 'free',
    penaltyText: 'Straflose Erleichterung',
    title: 'Cartwege, Boden in Ausbesserung (GUR), Pfützen & eingebetteter Ball',
    summary: 'Bei unbeweglichen Hemmnissen (befestigte Wege, Sprinklerdeckel), zeitweiligem Wasser und GUR erhältst du straflose Erleichterung.',
    steps: [
      'Bestimme den „nächstgelegenen Punkt der vollständigen Erleichterung“, an dem weder Ball, Stand noch Schwungbahn durch den Weg/die Pfütze behindert sind (nicht näher zum Loch).',
      'Droppe den Ball aus Kniehöhe innerhalb von 1 Schlägerlänge ab diesem Bezugspunkt.',
      'Eingebetteter Ball (Regel 16.3): Steckt dein Ball im eigenen Einschlagloch im Gelände (Fairway oder Rough, nicht im Bunker), darfst du ihn straflos aufnehmen, reinigen und innerhalb von 1 Schlägerlänge ab der Stelle direkt hinter dem Ball droppen (nicht näher zur Fahne).'
    ],
    proTip: 'Du musst vollständige Erleichterung nehmen – ein halbherziger Drop, bei dem du noch mit einem Fuß auf dem Cartweg stehst, ist nicht erlaubt.'
  },
  {
    id: 'rule-loose-impediments',
    ruleNumber: 'Regel 15.1 & 15.2',
    category: 'relief',
    categoryLabel: 'Naturstoffe & Hemmnisse',
    penaltyType: 'free',
    penaltyText: 'Straflos (bei Ballbewegung +1)',
    title: 'Lose hinderliche Naturstoffe vs. Bewegliche Hemmnisse',
    summary: 'Lose Blätter, Zweige, Tannenzapfen und Steine dürfen überall auf dem Platz (auch im Bunker und in Penalty Areas) straflos entfernt werden.',
    steps: [
      'Lose Naturstoffe (Blätter, Zweige, Steine): Dürfen überall entfernt werden. Bewegt sich dabei dein Ball (außer auf dem Grün), kostet das 1 Strafschlag und der Ball muss zurückgelegt werden.',
      'Bewegliche Hemmnisse (Bunkerrechen, Flaschen, Richtungsstangen, Penalty-Area-Pfähle): Dürfen überall straflos entfernt werden. Bewegt sich dabei der Ball, wird er straflos zurückgelegt!',
      'Auf dem Grün: Bewegt sich dein Ball beim Entfernen eines losen Naturstoffs oder beim Markieren versehentlich, wird er immer straflos zurückgelegt.'
    ],
    proTip: 'Herausziehbare rote oder gelbe Penalty-Area-Pfähle gelten als bewegliche Hemmnisse und dürfen vor dem Schlag herausgezogen werden.'
  },
  {
    id: 'rule-bunker',
    ruleNumber: 'Regel 12.2',
    category: 'green',
    categoryLabel: 'Bunker',
    penaltyType: 'general',
    penaltyText: 'Verstoß: 2 Strafschläge',
    title: 'Bunker-Regeln: Was erlaubt ist und was 2 Strafschläge kostet',
    summary: 'Im Bunker darfst du lose Blätter und Steine entfernen und dich auf deinen Schläger stützen, aber niemals die Sandbeschaffenheit testen.',
    steps: [
      'VERBOTEN (2 Strafschläge): Den Sand direkt vor oder hinter dem Ball mit dem Schläger berühren, beim Probeschwung den Sand treffen oder den Sand im Rückschwung berühren.',
      'VERBOTEN (2 Strafschläge): Den Sand absichtlich mit Hand, Schläger oder Rechen berühren, um die Beschaffenheit des Sandes zu prüfen.',
      'ERLAUBT (Straflos): Lose Blätter, Steine oder Zweige im Bunker entfernen, auf dem Schläger abstützen oder einen Rechen in den Bunker mitnehmen.'
    ],
    proTip: 'Hebe den Schläger im Bunker beim Ansprechen 1–2 cm über dem Sand in die Luft, um eine versehentliche Sandberührung im Rückschwung zu vermeiden.'
  },
  {
    id: 'rule-green',
    ruleNumber: 'Regel 13.1 & 13.2',
    category: 'green',
    categoryLabel: 'Auf dem Grün',
    penaltyType: 'free',
    penaltyText: 'Straflos erlaubt',
    title: 'Flaggenstock im Loch, Pitchmarken & Spike-Spuren ausbessern',
    summary: 'Auf dem Grün darfst du fast alle Beschädigungen ausbessern und mit eingestecktem Flaggenstock putten.',
    steps: [
      'Flaggenstock (Regel 13.2a): Du darfst putten, während der Flaggenstock im Loch steckt – trifft dein Ball den Stock, ist das straflos.',
      'Ausbessern (Regel 13.1c): Pitchmarken, alte Lochpfropfen, Schuhabdrücke und Tierspuren auf deiner Puttlinie dürfen straflos mit der Pitchgabel oder dem Putter ausgebessert werden.',
      'Seit 1. Januar 2025 (Regel 10.2b): Selbststehende Putter dürfen NICHT hinter oder neben dem Ball abgestellt werden, um beim Zielen oder beim Einnehmen des Stands zu helfen.'
    ],
    proTip: 'Markiere deinen Ball auf dem Grün immer mit einem Ballmarker, bevor du ihn zum Reinigen aufhebst – sonst droht 1 Strafschlag.'
  },
  {
    id: 'rule-accidental-move',
    ruleNumber: 'Regel 7.4 & 9.4',
    category: 'search',
    categoryLabel: 'Ballbewegung',
    penaltyType: 'free',
    penaltyText: 'Straflos bei Ballsuche / Grün',
    title: 'Versehentliches Bewegen des Balls bei der Suche oder durch Wind',
    summary: 'Bewegst du deinen Ball versehentlich während der Ballsuche oder auf dem Grün, ist das heute komplett straflos.',
    steps: [
      'Bei der Ballsuche (Regel 7.4): Trittst du im hohen Rough versehentlich auf deinen Ball oder stößt ihn an, legst du ihn straflos an die geschätzte ursprüngliche Stelle zurück.',
      'Im Gelände nach dem Ansprechen (Regel 9.4): Stößt du deinen Ball beim Ansprechen im Fairway/Rough versehentlich an, kostet das 1 Strafschlag und der Ball muss zurückgelegt werden.',
      'Durch Wind oder Schwerkraft (Regel 9.3): Bewegt der Wind deinen Ball, spielst du ihn von der NEUEN Stelle. Ausnahme Grün (Regel 13.1d(2)): Hattest du den Ball dort schon markiert, aufgehoben und zurückgelegt, legst du ihn straflos an die ursprüngliche Stelle zurück.'
    ],
    proTip: 'Du giltst nur als Verursacher, wenn das bekannt oder so gut wie sicher ist (mind. 95 %). Bist du dir nicht sicher, gilt der Wind bzw. die Natur als Ursache – dann straflos.'
  },
  {
    id: 'rule-wrong-ball',
    ruleNumber: 'Regel 6.3c & 11.1',
    category: 'relief',
    categoryLabel: 'Falscher Ball & Ablenkung',
    penaltyType: 'general',
    penaltyText: 'Falscher Ball: 2 Strafschläge',
    title: 'Falscher Ball gespielt & versehentliches Treffen von Ausrüstung',
    summary: 'Prüfe vor jedem Schlag im Rough deine Ballmarkierung – ein Schlag mit einem fremden Ball kostet 2 Strafschläge.',
    steps: [
      'Falscher Ball (Regel 6.3c): Im Zählspiel kostet ein Schlag mit einem falschen Ball 2 Strafschläge (im Lochspiel Lochverlust). Die Schläge mit dem falschen Ball zählen nicht – du musst deinen eigenen Ball weiterspielen.',
      'Ball zur Identifizierung aufheben (Regel 7.3): Du darfst deinen Ball überall straflos markieren, aufheben und zurücklegen – reinigen aber nur so weit, wie es zum Erkennen nötig ist.',
      'Versehentliche Ablenkung (Regel 11.1): Trifft dein geschlagener Ball versehentlich dich selbst, deinen Bag/Trolley oder den Mitspieler, ist das straflos und der Ball wird gespielt, wie er liegt.'
    ],
    proTip: 'Zeichne immer zwei persönliche Punkte neben die Ballnummer und sage deinem Flight vor Tee 1 Marke & Nummer an.'
  },
  {
    id: 'rule-ready-golf',
    ruleNumber: 'Regel 5.6 & 6.4b',
    category: 'green',
    categoryLabel: 'Spieltempo & Etikette',
    penaltyType: 'free',
    penaltyText: 'Empfehlung & 40-Sek.-Regel',
    title: 'Ready Golf, Maximal 14 Schläger & 40-Sekunden-Zeitlimit',
    summary: 'Im Zählspiel und auf allen europäischen Plätzen ist „Ready Golf“ ausdrücklich erwünscht, um Rundenzeiten unter 4 Stunden zu halten.',
    steps: [
      'Ready Golf (Regel 6.4b): Wenn der Spieler mit der Ehre noch nicht bereit ist oder seinen Ball sucht, schlägt derjenige zuerst, der sicher und bereit ist.',
      '40-Sekunden-Regel (Regel 5.6b): Jeder Schlag soll innerhalb von 40 Sekunden ausgeführt werden, sobald du ungestört an der Reihe bist.',
      'Maximal 14 Schläger (Regel 4.1b): Du darfst die Runde mit höchstens 14 Schlägern starten – ein 15. Schläger im Bag kostet 2 Strafschläge pro Loch (max. 4 pro Runde).'
    ],
    proTip: 'Stelle dein Bag oder deinen Trolley am Grün immer auf der Seite ab, die bereits Richtung nächster Abschlag zeigt.'
  },
  {
    id: 'rule-handicap-whs',
    ruleNumber: 'WHS / R&A 2024–2027',
    category: 'green',
    categoryLabel: 'World Handicap System',
    penaltyType: 'free',
    penaltyText: 'Netto-Doppelbogey Cap',
    title: 'World Handicap System (WHS) & Netto-Doppelbogey in Europa',
    summary: 'In ganz Europa (ÖGV, DGV, Swiss Golf) wird der Handicap-Index aus dem Durchschnitt der besten 8 aus den letzten 20 vorgabenwirksamen Runden berechnet.',
    steps: [
      'Netto-Doppelbogey: Für die Handicap-Berechnung zählt jedes Loch maximal als Par + 2 + deine persönlichen Vorgabeschläge an diesem Loch – du kannst also im Stableford-Turnier bei 0 Punkten aufheben.',
      '9-Loch-Runden: Nach den aktuellen WHS-Regeln werden 9-Loch-Runden direkt über dein „Expected Score“ auf ein volles 18-Loch-Differential hochgerechnet.',
      'RPR-Runden (Registrierte Privatrunden): Können vorab im Clubsekretariat oder per App angemeldet werden.'
    ],
    proTip: 'Ein einziges Katastrophenloch ruiniert dank Netto-Doppelbogey niemals dein Handicap – spiele nach einem Strafschlag ruhig und kontrolliert weiter.'
  }
];
