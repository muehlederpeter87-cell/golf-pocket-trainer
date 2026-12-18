/* Golf Pocket Trainer – Inhaltsdaten: challenge.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   40-DAY GOLF CHALLENGE CURRICULUM (14 SESSIONS, EVERY 3 DAYS)
   ======================================================================== */
const CHALLENGE_40_SESSIONS = [
  {
    day: 1, sessionNum: 1, focus: 'Fundament · Griff, Setup & Ausrichtung',
    duration: '30 Min.', videoId: '8eXEvgmWB5M',
    levels: {
      beginner: {
        title: 'Tag 1: Neutraler Griff & Eisenbahnschienen-Setup',
        goal: 'Reproduzierbares Ansprechen aufbauen, bevor volle Schwünge folgen.',
        exercises: [
          '<strong>10 Min. Griff- & Spiegel-Drill:</strong> 2-Knöchel-Griff der linken Hand und lockeren Griffdruck (4/10) 15-mal neu greifen.',
          '<strong>10 Min. Alignment-Sticks:</strong> 2 Schläger als Eisenbahnschienen auslegen und 15 halbe Schwünge mit Eisen 8 schlagen.',
          '<strong>10 Min. Putting-Pendel:</strong> 20 kurze Putts (1 m) mit ruhigem Kopf und Schulter-Pendel.'
        ]
      },
      intermediate: {
        title: 'Tag 1: Pre-Shot-Routine & Startlinien-Kalibrierung',
        goal: 'Füße, Hüfte und Schultern stehen bei jedem Ball parallel zur Ziellinie, die Ballposition bleibt konstant.',
        exercises: [
          '<strong>10 Min. Zwischenziel-Routine:</strong> 15 Bälle mit Eisen 7 – bei jedem Ball von hinten ein Zwischenziel 1 m vor dem Ball wählen.',
          '<strong>10 Min. Ballpositions-Check:</strong> Je 5 Bälle mit Pitching Wedge, Eisen 7 und Hybrid mit exakt geprüfter Ballposition.',
          '<strong>10 Min. Tee-Tor Putting:</strong> 15 Putts aus 1,5 m durch ein 5-cm-Tee-Tor lochen.'
        ]
      },
      advanced: {
        title: 'Tag 1: Tour-Setup & Startlinien-Präzision',
        goal: 'Null Ausrichtungsfehler & 90 % Startlinien-Trefferquote.',
        exercises: [
          '<strong>10 Min. Alignment-Stick-Gate:</strong> 20 Eisen-7-Schläge durch ein 1,5 m breites Stick-Tor in 4 m Entfernung.',
          '<strong>10 Min. Ball-Flight-Kontrolle:</strong> Je 5 Schläge mit tiefem (Punch) und normalem Abflugwinkel.',
          '<strong>10 Min. 1,5-m-Uhr-Drill:</strong> 16 Putts rund ums Loch in Folge lochen.'
        ]
      }
    }
  },
  {
    day: 4, sessionNum: 2, focus: 'Putting · Startlinie & Längenkontrolle',
    duration: '30 Min.', videoId: 'lS_B2dkpZB0',
    levels: {
      beginner: {
        title: 'Tag 4: Ruhiges Schulter-Pendel & 1-Meter-Sicherheit',
        goal: 'Keine Handgelenksbewegungen und sicheres Lochen aus kurzer Distanz.',
        exercises: [
          '<strong>10 Min. Lineal- / Teppich-Drill:</strong> 15 Putts entlang einer geraden Linie rollen lassen.',
          '<strong>10 Min. 1-Meter-Kreis:</strong> 12 Putts aus 1 m rund ums Loch ohne Kopfbewegung.',
          '<strong>10 Min. Lange Lag-Putts:</strong> 10 Putts aus 8 m mit Fokus auf gleichmäßiges Tempo.'
        ]
      },
      intermediate: {
        title: 'Tag 4: Leiter-Drill & 3-Putt-Eliminierung',
        goal: 'Alle langen Putts innerhalb eines 1-Meter-Kreises ums Loch stoppen.',
        exercises: [
          '<strong>15 Min. Leiter-Drill (4 / 6 / 8 / 10 m):</strong> Alle 4 Distanzen zweimal fehlerfrei absolvieren.',
          '<strong>10 Min. Tee-Tor aus 1,8 m:</strong> 15 von 20 Putts berührungsfrei durch das Tor.',
          '<strong>5 Min. Bergab-Tempo-Check:</strong> 6 schnelle Bergab-Putts am Übungsgrün kalibrieren.'
        ]
      },
      advanced: {
        title: 'Tag 4: Scratch Putting-Dominanz (1,5 m & Lag)',
        goal: 'Aus 1 m praktisch alles lochen, aus 1,5 m mindestens 3 von 4 – und keine 3-Putts.',
        exercises: [
          '<strong>15 Min. 1,5-Meter-Druck-Uhr:</strong> 20 Putts in Folge lochen – bei Fehlschlag wieder bei 0 starten.',
          '<strong>10 Min. 10–14 m Lag-Putting:</strong> 12 Putts auf ein 90-cm-Zonenfeld um das Loch.',
          '<strong>5 Min. Breaking Putts:</strong> 8 Break-Putts (rechts-links & links-rechts) mit AimPoint-Gefühl lesen.'
        ]
      }
    }
  },
  {
    day: 7, sessionNum: 3, focus: 'Eisenschläge · Erst der Ball, dann der Rasen',
    duration: '35 Min.', videoId: 'fIRndq3lXlk',
    levels: {
      beginner: {
        title: 'Tag 7: Sauberer Ballkontakt mit dem Handtuch-Drill',
        goal: 'Fette Schläge vermeiden und den Ball sauber treffen.',
        exercises: [
          '<strong>15 Min. Handtuch-Drill (Eisen 8):</strong> Handtuch 12 cm hinter den Ball legen – 15 kontrollierte 3/4-Schwünge.',
          '<strong>10 Min. Gewichtsverlagerung:</strong> 10 Schläge mit Fokus auf 75 % Gewicht links im Finish.',
          '<strong>10 Min. Finish-Balance:</strong> Jeden Schwung 3 Sekunden stabil auf dem linken Bein halten.'
        ]
      },
      intermediate: {
        title: 'Tag 7: Low-Point-Kontrolle & Forward Shaft Lean',
        goal: 'Tiefpunkt konsequent zielseitig vor dem Ball setzen.',
        exercises: [
          '<strong>15 Min. Rasenlinien-Drill:</strong> 15 Bälle mit Eisen 7 von einer gezogenen Linie – Divot beginnt nach der Linie.',
          '<strong>10 Min. Eisen-Progression:</strong> Je 5 Bälle mit Eisen 9, Eisen 7 und Eisen 5.',
          '<strong>10 Min. Zielkorridor-Test:</strong> 10 Schläge auf eine Range-Fahne (min. 6 im 15-m-Radius).'
        ]
      },
      advanced: {
        title: 'Tag 7: Eisen-Kompression & Distanzkontrolle',
        goal: '±4 m Längenkonstanz und kontrollierte Flugkurven.',
        exercises: [
          '<strong>15 Min. 9-Fenster-Kontrolle:</strong> Je 4 Bälle tief, mittel und hoch mit Eisen 7.',
          '<strong>10 Min. DECADE Grünmitte-Ziel:</strong> 10 Schläge mit Eisen 6 auf eine gedachte 20-m-Grünmitte.',
          '<strong>10 Min. Langes Eisen (Eisen 4/5):</strong> 10 Schläge vom Rasen mit flachem Eintreffwinkel (-2°).'
        ]
      }
    }
  },
  {
    day: 10, sessionNum: 4, focus: 'Kurzspiel · Chippen & Landepunkt-Kontrolle',
    duration: '35 Min.', videoId: '67tzqp2q-tE',
    levels: {
      beginner: {
        title: 'Tag 10: Flacher Chip wie ein Putt (70 % Gewicht links)',
        goal: 'Kein Toppen oder Doppelkontakt rund ums Grün.',
        exercises: [
          '<strong>15 Min. Eisen-8/9-Chipping:</strong> 20 flache Chips auf ein Handtuch 1,5 m auf dem Grün.',
          '<strong>10 Min. Schmaler Stand & ruhige Handgelenke:</strong> 15 Chips mit Pitching Wedge aus dem Vorgrün.',
          '<strong>10 Min. Up & Down Spiel:</strong> 6 Bälle chippen und jeweils zu Ende putten.'
        ]
      },
      intermediate: {
        title: 'Tag 10: Schlägerwahl ums Grün & Landehandtuch',
        goal: 'Den Ball konsequent innerhalb von 2,5 m ans Loch chippen.',
        exercises: [
          '<strong>15 Min. 3-Schläger-Test:</strong> Denselben Chip je 5-mal mit Eisen 8, PW und SW spielen und Ausrollverhalten vergleichen.',
          '<strong>10 Min. Landehandtuch-Challenge:</strong> 12 Chips mit dem Ziel, direkt auf dem Handtuch zu landen.',
          '<strong>10 Min. Par-18 Chip & Putt:</strong> 9 Stationen rund ums Übungsgrün (Ziel: max. 21 Schläge).'
        ]
      },
      advanced: {
        title: 'Tag 10: Scrambling-Meisterschaft (55 %+ Up & Down)',
        goal: 'Auch aus schwierigen Lagen das Par retten.',
        exercises: [
          '<strong>15 Min. Par-18 Challenge:</strong> 9 schwere Lagen (Rough, Bergab, Short-Sided) – Ziel: ≤ 19 Schläge.',
          '<strong>10 Min. Spin- vs. Roll-Chip:</strong> 10 Bälle mit 56°/60° Wedge auf kurze Fahnen.',
          '<strong>10 Min. 1-Ball-Pressure-Chips:</strong> 8 Bälle nacheinander innerhalb einer Schlägerlänge ans Loch.'
        ]
      }
    }
  },
  {
    day: 13, sessionNum: 5, focus: 'Driver · Aufwärtswinkel & Fairway-Kontrolle',
    duration: '35 Min.', videoId: 'mdg8cPBe7xQ',
    levels: {
      beginner: {
        title: 'Tag 13: Tee-Höhe, Spine Tilt (+10°) & Balance',
        goal: 'Konstante Ballkontakte mit dem Driver ohne Slice-Absturz.',
        exercises: [
          '<strong>15 Min. Step-Drill:</strong> 12 Drives im 75%-Tempo für flüssige Gewichtsverlagerung.',
          '<strong>10 Min. Headcover-Gate:</strong> 12 Drives mit Schlägerhaube außen hinter dem Ball (Schwungbahn von innen).',
          '<strong>10 Min. Fairway-Korridor:</strong> 8 Drives auf einen 35 m breiten Zielkorridor.'
        ]
      },
      intermediate: {
        title: 'Tag 13: Fairway-Finder & Aufwärtswinkel (+4°)',
        goal: 'Kontrollierte Abschläge für enge Par-4-Bahnen.',
        exercises: [
          '<strong>15 Min. Fairway-Finder (3 cm kürzer greifen):</strong> 12 Drives im 3/4-Rückschwung auf einen 25-m-Korridor.',
          '<strong>10 Min. Voller Drive mit Spine Tilt:</strong> 10 Drives mit Fokus auf hohen Launch und volle Hüftdrehung.',
          '<strong>10 Min. Tee-1-Simulation:</strong> 5 Drives mit kompletter Pre-Shot-Routine und 2 Minuten Pause dazwischen.'
        ]
      },
      advanced: {
        title: 'Tag 13: One-Way Miss & Strokes Gained Off-the-Tee',
        goal: 'Eine Platzseite komplett ausschalten (nur Fade oder nur Draw).',
        exercises: [
          '<strong>15 Min. One-Way-Miss-Test:</strong> 14 Drives auf einen 25-m-Korridor – kein einziger Fehlschlag zur verbotenen Seite.',
          '<strong>10 Min. Speed & Balance:</strong> 8 Drives mit 95 % Geschwindigkeit bei 100 % Balance im Finish.',
          '<strong>10 Min. Holz-3 / Driving-Iron Option:</strong> 8 Abschläge für taktische Par-4-Löcher.'
        ]
      }
    }
  },
  {
    day: 16, sessionNum: 6, focus: 'Pitching · Uhren-System (30–70 m)',
    duration: '35 Min.', videoId: 'MZZ_jdZ56_A',
    levels: {
      beginner: {
        title: 'Tag 16: Bounce nutzen & 8/9/10-Uhr-Schwung',
        goal: 'Weiche Pitches über Hindernisse ohne Eingraben.',
        exercises: [
          '<strong>10 Min. Rechts-Hand-Only Drill:</strong> 12 kurze Pitches mit dem Sand Wedge für Bounce-Gefühl.',
          '<strong>15 Min. Uhren-System:</strong> Je 6 Bälle mit 8-Uhr- und 9-Uhr-Rückschwung auf 30 m & 45 m.',
          '<strong>10 Min. Zielkreis:</strong> 10 Pitches auf 40 m in einen 4-m-Radius.'
        ]
      },
      intermediate: {
        title: 'Tag 16: Landehandtuch auf 30 / 45 / 60 m',
        goal: 'Präzise Längenkontrolle in der Scoring Zone.',
        exercises: [
          '<strong>20 Min. Landehandtuch-Challenge:</strong> Je 6 Bälle auf 30 m, 45 m und 60 m (Ziel: 4/6 im 2-m-Radius).',
          '<strong>15 Min. Bunker-Grundlagen:</strong> 12 Sand-Explosionen (3–4 cm hinter dem Ball in den Sand schlagen).'
        ]
      },
      advanced: {
        title: 'Tag 16: Wedge-Matrix Kalibrierung (12 Distanzen)',
        goal: 'Aus 30–50 m im Schnitt näher als 6 m ans Loch.',
        exercises: [
          '<strong>20 Min. 12-Distanzen-Matrix:</strong> Alle 4 Wedges (PW, 52°, 56°, 60°) mit 8, 9 und 10 Uhr durchspielen.',
          '<strong>15 Min. Grünbunker-Präzision:</strong> 12 Bunkerschläge auf kurze und lange Fahnenpositionen.'
        ]
      }
    }
  },
  {
    day: 19, sessionNum: 7, focus: 'Halbzeit-Check · Druck- & Platz-Simulation',
    duration: '40 Min.', videoId: 'FJAxpE2N1pU',
    levels: {
      beginner: {
        title: 'Tag 19: Halbzeit-Test (Kein zweiter Versuch)',
        goal: 'Routine und Schlägerwechsel wie auf dem Golfplatz.',
        exercises: [
          '<strong>15 Min. 1-Ball-Fokus-Challenge:</strong> 9 Bälle mit 9 verschiedenen Schlägern auf wechselnde Ziele.',
          '<strong>15 Min. Par-4 Simulation:</strong> 3-mal Driver + Eisen 7 + Wedge-Chip hintereinander.',
          '<strong>10 Min. 1,2-m-Putts:</strong> 10 Putts aus 1,2 m lochen.'
        ]
      },
      intermediate: {
        title: 'Tag 19: 9-Loch Range-Simulation',
        goal: 'Mindestens 6 von 9 simulierten Bahnen in Regulation oder Par spielen.',
        exercises: [
          '<strong>25 Min. 9 Löcher simulieren:</strong> Spiele dein Heimatplatz-Front-9 auf der Range mit exakten Schlägern & Pausen.',
          '<strong>15 Min. Kurzspiel-Rettung:</strong> Für jedes verfehlte Grün sofort einen Chip + Putt am Übungsgrün spielen.'
        ]
      },
      advanced: {
        title: 'Tag 19: Scratch-Drucktest (70/30-Regel)',
        goal: 'Unter simuliertem Turnierdruck unter Par bleiben.',
        exercises: [
          '<strong>25 Min. 18-Loch Range- & Grün-Test:</strong> Volle Abschläge, Annäherungen auf 15-m-Korridore und echte Up & Downs.',
          '<strong>15 Min. 2-Meter-Pressure-Putts:</strong> 10 Putts aus 2 m mit voller Routine.'
        ]
      }
    }
  },
  {
    day: 22, sessionNum: 8, focus: 'Shot-Shaping · Draw & Fade Kontrolle',
    duration: '35 Min.', videoId: '_hE4UVhA1kU',
    levels: {
      beginner: {
        title: 'Tag 22: Startrichtung vs. Kurve verstehen',
        goal: 'Bewusst den Unterschied zwischen offener und geschlossener Fußlinie spüren.',
        exercises: [
          '<strong>15 Min. Startlinien-Stick:</strong> Alignment-Stick 3 m vor dem Ball – 10 Bälle gezielt rechts oder links daran vorbei starten.',
          '<strong>10 Min. Leichter Draw-Aufbau:</strong> Rechter Fuß 3 cm zurück, Schlagfläche zum Ziel (10 Bälle mit Eisen 7).',
          '<strong>10 Min. Leichter Fade-Aufbau:</strong> Linker Fuß 3 cm zurück, Schlagfläche zum Ziel (10 Bälle mit Eisen 7).'
        ]
      },
      intermediate: {
        title: 'Tag 22: Wechsel-Challenge Draw & Fade',
        goal: '10 von 16 Bällen folgen der geplanten Kurve.',
        exercises: [
          '<strong>20 Min. Draw & Fade im Wechsel:</strong> 16 Bälle mit Eisen 6 – ungerade Bälle als Draw, gerade Bälle als Fade.',
          '<strong>15 Min. Niedriger Punch-Shot:</strong> 10 flache Befreiungsschläge mit Eisen 6 unter imaginären Ästen hindurch.'
        ]
      },
      advanced: {
        title: 'Tag 22: Arbeitskurven auf Fahnenpositionen',
        goal: 'Links gesteckte Fahnen mit Draw, rechts gesteckte mit Fade anspielen.',
        exercises: [
          '<strong>20 Min. Pin-Hunting-Simulation:</strong> 16 Annäherungen (Eisen 8 bis 5) mit passender Arbeitskurve zur Fahne.',
          '<strong>15 Min. Driver Shaping:</strong> Je 6 Drives als kontrollierter Fade und Draw.'
        ]
      }
    }
  },
  {
    day: 25, sessionNum: 9, focus: 'Scoring Zone · 50 bis 100 Meter',
    duration: '35 Min.', videoId: 'jY9vM25UvdA',
    levels: {
      beginner: {
        title: 'Tag 25: Sicherheit aus 50–80 Metern',
        goal: 'Jeden Annäherungsschlag unter 80 m sicher auf das Grün bringen.',
        exercises: [
          '<strong>20 Min. 60-m-Konstanz:</strong> 20 Bälle mit Pitching Wedge im 3/4-Schwung auf ein 60-m-Ziel.',
          '<strong>15 Min. Chip- & Pitch-Übergang:</strong> 15 Bälle abwechselnd auf 25 m und 50 m.'
        ]
      },
      intermediate: {
        title: 'Tag 25: Distanzleitern (50 / 65 / 80 / 95 m)',
        goal: 'Keine zu kurzen Annäherungen mehr.',
        exercises: [
          '<strong>25 Min. 4-Distanz-Leiter:</strong> Je 5 Bälle auf 50 m, 65 m, 80 m und 95 m – Carry-Länge notieren.',
          '<strong>10 Min. Bunker-Ausgang:</strong> 10 Bunkerschläge auf eine 12 m entfernte Fahne.'
        ]
      },
      advanced: {
        title: 'Tag 25: Birdie-Zone Attacke (55–105 m)',
        goal: 'Durchschnittliche Nähe zum Loch unter 7 m.',
        exercises: [
          '<strong>25 Min. Random Wedge Combine:</strong> 18 Bälle auf wechselnde Distanzen zwischen 55 und 105 m.',
          '<strong>10 Min. Spin-Kontrolle:</strong> 10 Wedges mit niedrigem Ballstart und schnellem Stopp.'
        ]
      }
    }
  },
  {
    day: 28, sessionNum: 10, focus: 'Grün-Dominanz · Lag-Putting & kurze Putts',
    duration: '35 Min.', videoId: 'PI9o7pwJpbc',
    levels: {
      beginner: {
        title: 'Tag 28: Zwei-Putt-Garantie auf jedem Grün',
        goal: 'Aus 6–10 Metern zuverlässig in einen 1-Meter-Kreis putten.',
        exercises: [
          '<strong>20 Min. 1-Meter-Zonen-Challenge:</strong> 15 lange Putts (7–11 m) in einen abgesteckten Kreis ums Loch.',
          '<strong>15 Min. 1-Meter-Finisher:</strong> 15 Putts aus 1 m hintereinander lochen.'
        ]
      },
      intermediate: {
        title: 'Tag 28: Bergauf / Bergab & 1,5-m-Uhr',
        goal: 'Unter 32 Putts pro 18-Loch-Runde erreichen.',
        exercises: [
          '<strong>15 Min. 1,5-Meter-Uhr:</strong> 8 Bälle rund ums Loch – 2 komplette Runden lochen.',
          '<strong>20 Min. 12-Meter-Tempo-Drill:</strong> 12 Putts abwechselnd bergauf und bergab.'
        ]
      },
      advanced: {
        title: 'Tag 28: Sub-29 Putts Tour-Routine',
        goal: 'Mindestens 3 von 4 Putts aus 1,8 m lochen und keine 3-Putts.',
        exercises: [
          '<strong>20 Min. 1,8-m-Druckserie:</strong> 15 Putts aus 1,8 m mit voller Pre-Putt-Routine.',
          '<strong>15 Min. 15-m-Monster-Lag-Putts:</strong> 10 Putts aus 15 m innerhalb von 90 cm ans Loch.'
        ]
      }
    }
  },
  {
    day: 31, sessionNum: 11, focus: 'Lange Schläge · Hybrid, Fairwayholz & Driver',
    duration: '40 Min.', videoId: '98wdSn_D0JI',
    levels: {
      beginner: {
        title: 'Tag 31: Hybrid vom Fairway & sichere Abschläge',
        goal: 'Lange Par-4- und Par-5-Löcher ohne Strafschläge überbrücken.',
        exercises: [
          '<strong>15 Min. Hybrid vom Boden:</strong> 15 Bälle mit flachem Schwungbogen („Rasen streifen“) schlagen.',
          '<strong>15 Min. Driver-Rhythmus 3:1:</strong> 15 Drives mit ruhigem Übergang am Umkehrpunkt.',
          '<strong>10 Min. Recovery-Chip:</strong> 10 flache Chips mit Eisen 7 aus schwieriger Lage.'
        ]
      },
      intermediate: {
        title: 'Tag 31: Par-5-Strategie (Abschlag + Vorlegen)',
        goal: 'Par-5-Löcher als Scoring-Chancen nutzen.',
        exercises: [
          '<strong>20 Min. Par-5-Sequenz:</strong> 5 Durchgänge aus Driver + Hybrid/Eisen 6 + Wedge auf 75 m.',
          '<strong>20 Min. Holz 3 vom Fairway:</strong> 15 Bälle mit Fokus auf sauberen Bodenkontakt.'
        ]
      },
      advanced: {
        title: 'Tag 31: Par-5-Scoring unter 4,8 & Tee-Präzision',
        goal: 'Maximale Länge bei voller Fairway-Kontrolle.',
        exercises: [
          '<strong>20 Min. Driver + Holz 3 Kombis:</strong> 16 Abschläge auf enge 24-m-Fairways.',
          '<strong>20 Min. 2. Schlag aufs Par-5-Grün:</strong> 12 Schläge mit Hybrid/Holz 3 aus 190–210 m.'
        ]
      }
    }
  },
  {
    day: 34, sessionNum: 12, focus: 'Short-Game Mix · Bunker, Lob & Chip',
    duration: '35 Min.', videoId: 'f7nalUCMRQY',
    levels: {
      beginner: {
        title: 'Tag 34: Bunker-Angst abbauen & sicher rauskommen',
        goal: 'Jeden Bunkerschlag beim ersten Versuch aufs Grün bringen.',
        exercises: [
          '<strong>20 Min. Linien-Drill im Bunker:</strong> Linie 4 cm hinter dem Ball in den Sand ziehen und 15-mal genau dort eintauchen.',
          '<strong>15 Min. Chip & Putt Mix:</strong> 10 Bälle rund ums Grün bis ins Loch zu Ende spielen.'
        ]
      },
      intermediate: {
        title: 'Tag 34: Up & Down Challenge (6 von 10 retten)',
        goal: 'Verfehlte Grüns souverän in Pars verwandeln.',
        exercises: [
          '<strong>25 Min. 10-Stationen-Scramble:</strong> 4 Chips, 3 Pitches, 3 Bunkerschläge – jeweils mit 1 Putt zum Par.',
          '<strong>10 Min. Hoch vs. Flach:</strong> 10 Schläge auf eine kurz gesteckte Fahne hinter dem Bunker.'
        ]
      },
      advanced: {
        title: 'Tag 34: Tour-Scrambling & Bunker-Spin',
        goal: 'Mindestens 7 von 10 Up & Downs verwandeln.',
        exercises: [
          '<strong>25 Min. Tough-Lie-Combine:</strong> 10 schwere Lagen (Deep Rough, Bunker, Downhill Lie) – Ziel: ≥ 7 Pars.',
          '<strong>10 Min. Bunker-Distanzkontrolle:</strong> Je 5 Bunkerschläge auf 8 m, 15 m und 22 m.'
        ]
      }
    }
  },
  {
    day: 37, sessionNum: 13, focus: 'Generalprobe · 15-Minuten Warm-up + Test',
    duration: '40 Min.', videoId: 'DFgsG6MXJW0',
    levels: {
      beginner: {
        title: 'Tag 37: Deine persönliche Runden-Vorbereitung',
        goal: 'Ohne Hektik und mit klarem Plan zu Tee 1 gehen.',
        exercises: [
          '<strong>15 Min. Komplette 15-Min-Warm-up-Routine (Warm-up-Timer):</strong> Mobilisation, 5 Wedges, 8 Eisen/Tee-1-Schläger, Wechsel zum Grün, 7 Putts.',
          '<strong>25 Min. 9-Loch-Platz- oder Range-Test:</strong> Fokus auf ruhige Routine und keine Doppelbogeys.'
        ]
      },
      intermediate: {
        title: 'Tag 37: DECADE Course Management Generalprobe',
        goal: 'Kluge Zielwahl und Disziplin auf allen 18 Löchern.',
        exercises: [
          '<strong>15 Min. Pre-Round Warm-up:</strong> 15-Min-Ablauf aus dem Warm-up-Timer inklusive Tee-1-Simulation mit dem Schläger, den du an Loch 1 spielst.',
          '<strong>25 Min. Grünmitte-Disziplin-Test:</strong> 18 Annäherungen auf Grünmitte-Korridore + 18 Putts.'
        ]
      },
      advanced: {
        title: 'Tag 37: Scratch-Generalprobe (No-Double-Bogey)',
        goal: 'Alle 8 Strategie-Prinzipien unter Wettkampfbedingungen verbinden.',
        exercises: [
          '<strong>15 Min. Pro-Warm-up kompakt:</strong> Rückwärts-Aufbau wie im 45-Min.-Turnier-Warm-up, nur gekürzt (Putts → Chips → Wedges → Eisen → Tee-1-Simulation).',
          '<strong>25 Min. 18-Loch-Score-Simulation:</strong> Komplette Runde mit Statistik-Tracking (GIR, Putts, Penalties).'
        ]
      }
    }
  },
  {
    day: 40, sessionNum: 14, focus: 'Finale · 40-Tage-Abschluss-Challenge',
    duration: '45 Min.', videoId: 'Bof1-F_vPYQ',
    levels: {
      beginner: {
        title: 'Tag 40: Abschluss-Challenge – Bereit für die Platzrunde!',
        goal: 'Alle erlernten Grundlagen in einer Abschluss-Prüfung bestätigen.',
        exercises: [
          '<strong>15 Min. Eisen- & Driver-Check:</strong> 10 Eisen-7-Schläge + 8 Drives mit voller Routine.',
          '<strong>15 Min. Kurzspiel-Abschluss:</strong> 6 Chips + 4 Pitches auf 35 m.',
          '<strong>15 Min. Putting-Finale:</strong> 10 Putts aus 1 m + 5 Lag-Putts aus 8 m.'
        ]
      },
      intermediate: {
        title: 'Tag 40: Abschluss-Challenge – Handicap-Sprung sichern',
        goal: 'Messbarer Fortschritt bei GIR, Kurzspiel und 3-Putt-Vermeidung.',
        exercises: [
          '<strong>15 Min. Tee-to-Green-Test:</strong> 5 Drives + 5 Eisen 7 + 5 Wedges auf 60 m.',
          '<strong>15 Min. Par-18 Kurzspiel-Finale:</strong> 9 Stationen rund ums Grün (Ziel: ≤ 20 Schläge).',
          '<strong>15 Min. 1,5-m-Uhr & Lag-Putts:</strong> 12 Putts aus 1,5 m + 6 Lag-Putts.'
        ]
      },
      advanced: {
        title: 'Tag 40: Scratch-Abschluss-Benchmark (HCP 0.0 Standard)',
        goal: 'Tour-reife Konstanz über alle Teilbereiche des Spiels.',
        exercises: [
          '<strong>15 Min. Off-the-Tee & Approach:</strong> 10 Drives (One-Way Miss) + 10 Eisen auf 18-m-Grünmitte.',
          '<strong>15 Min. Wedge-Matrix & Scrambling:</strong> 6 Wedge-Distanzen + 6 schwere Up & Downs.',
          '<strong>15 Min. Putting-Prüfung:</strong> 16 Putts in Folge aus 1,5 m.'
        ]
      }
    }
  }
];

/* ========================================================================
   EIGENE 40-TAGE-CHALLENGE (v4.34.0): aus Fokus, Orten, Häufigkeit und Dauer erzeugt
   ======================================================================== */
const CHALLENGE_FOCUS = [
  { key: 'longgame', icon: '🏌️', label: 'Langes Spiel', checkin: ['driver', 'irons'] },
  { key: 'shortgame', icon: '⛳', label: 'Kurzspiel', checkin: ['shortgame'] },
  { key: 'putting', icon: '🟢', label: 'Putten', checkin: ['putting'] },
  { key: 'basics', icon: '🧱', label: 'Grundlagen', checkin: ['basics'] },
  { key: 'shaping', icon: '↪️', label: 'Draw & Fade', checkin: ['shaping'] },
  { key: 'course', icon: '🧠', label: 'Platz & Kopf', checkin: ['course'] },
  // Länge & Speed: feste Drill-Auswahl statt aller Driver-Drills
  { key: 'speed', icon: '🚀', label: 'Länge & Speed', checkin: ['driver'],
    drills: {
      home: ['drill-indoor-speed', 'drill-indoor-rotation', 'drill-indoor-release', 'drill-indoor-pump'],
      out: ['drill-driver-speedsets', 'drill-driver-launch', 'drill-driver-teeheight', 'drill-driver-step', 'drill-driver-tempo', 'drill-driver-fairway']
    } },
  { key: 'bunker', icon: '🏖️', label: 'Bunker', checkin: ['shortgame'],
    drills: {
      home: ['drill-indoor-bunker-setup', 'drill-indoor-chip-towels'],
      out: ['drill-bunker-setup', 'drill-bunker-line', 'drill-bunker-distance', 'drill-bunker-lies', 'drill-bunker-long']
    } },
  // v4.96.0: weitere Bereiche mit fester Drill-Auswahl (für die neuen Themen-Challenges)
  { key: 'irons', icon: '🎯', label: 'Eisen & Treffmoment', checkin: ['irons'],
    drills: {
      home: ['drill-indoor-lowpoint', 'drill-indoor-halfswing', 'drill-indoor-impact', 'drill-indoor-towelarms'],
      out: ['drill-iron-towel', 'drill-iron-line', 'drill-iron-compression', 'drill-iron-gate', 'drill-iron-carryladder', 'drill-hybrid-sweep', 'drill-iron-slopes']
    } },
  { key: 'wedges', icon: '📐', label: 'Wedge-Distanzen', checkin: ['shortgame'],
    drills: {
      home: ['drill-indoor-chip-towels', 'drill-indoor-halfswing', 'drill-indoor-lowpoint'],
      out: ['drill-wedge-clock', 'drill-wedge-towel', 'drill-wedge-onehand', 'drill-chip-ladder']
    } },
  { key: 'driving', icon: '🛣️', label: 'Fairway treffen', checkin: ['driver'],
    drills: {
      home: ['drill-indoor-pump', 'drill-indoor-towelarms', 'drill-indoor-slowmo', 'drill-indoor-metronome', 'drill-indoor-driver-setup'],
      out: ['drill-driver-headcover', 'drill-driver-fairway', 'drill-driver-tempo', 'drill-driver-teeheight', 'drill-driver-step']
    } },
  { key: 'mobility', icon: '🤸', label: 'Beweglichkeit', checkin: [],
    drills: {
      home: ['drill-fit-hip-mobility', 'drill-fit-bws-mobility', 'drill-fit-shoulder-er', 'drill-fit-trapez-rotation', 'drill-fit-schulterzug', 'drill-fit-vorbeuge'],
      // v4.121.0: auch im Fitnessstudio (andere Orte fallen über die Orte der Drills weg)
      out: ['drill-fit-hip-mobility', 'drill-fit-bws-mobility', 'drill-fit-shoulder-er', 'drill-fit-trapez-rotation', 'drill-fit-schulterzug', 'drill-fit-vorbeuge']
    } },
  { key: 'strength', icon: '💪', label: 'Kraft & Stabilität', checkin: [],
    drills: {
      home: ['drill-fit-stork-turns', 'drill-fit-pallof', 'drill-fit-rdl', 'drill-fit-rudern', 'drill-fit-stepup-rotation', 'drill-fit-resisted-rotation', 'drill-fit-lastheben', 'drill-fit-liegestuetz'],
      out: ['drill-fit-stork-turns', 'drill-fit-pallof', 'drill-fit-rdl', 'drill-fit-rudern', 'drill-fit-stepup-rotation', 'drill-fit-resisted-rotation', 'drill-fit-lastheben', 'drill-fit-liegestuetz']
    } },
  // v4.121.0: Ausdauer am Laufband – nur im Fitnessstudio. Zuhause gibt es dafür keine Übungen, ohne Hinweis (quietAt).
  { key: 'endurance', icon: '🏃', label: 'Ausdauer', checkin: [], quietAt: ['home'],
    drills: {
      home: [],
      out: ['drill-run-circuit', 'drill-run-recovery', 'drill-run-zone2', 'drill-run-incline', 'drill-run-lateral']
    } }
];

/* ========================================================================
   CHALLENGE-BIBLIOTHEK (v4.40.0): Handicap-Wege & Themen-Challenges.
   Jede Vorlage legt Fokus und Niveau fest; Ort, Häufigkeit und Dauer bleiben einstellbar.
   Es läuft immer nur eine Challenge.
   ======================================================================== */
const CHALLENGE_PROGRAMS = [
  {
    key: 'platzreife', kind: 'hcp', icon: '🌱', title: 'Weg zur Platzreife', range: 'Noch kein Handicap',
    pitch: 'Vom ersten Schlag zur Platzreife: solides Fundament, sicheres Putten und Chippen.',
    goals: ['Griff, Setup und Ausrichtung sitzen ohne Nachdenken', 'Aus 1 m sicher lochen, Chips zuverlässig aufs Grün', 'Nebenbei im Bereich Regeln die wichtigsten Regeln & Etikette lernen'],
    focus: ['basics', 'putting', 'shortgame'], level: 'beginner', perWeek: 3, slots: ['range', 'green', 'home'], minutes: 45
  },
  {
    key: 'hcp36', kind: 'hcp', icon: '🎯', title: 'Weg zu HCP 36', range: 'HCP 54 – 36,1',
    pitch: 'Weniger Fehlschläge, weniger Strafschläge – der Ball kommt zuverlässig in die Luft.',
    goals: ['Ball mit Eisen und Holz sauber treffen', 'Mit einem Chip aufs Grün statt mit dreien', '3-Putts reduzieren durch besseres Längengefühl'],
    focus: ['longgame', 'shortgame', 'putting'], level: 'beginner', perWeek: 3, slots: ['both', 'home', 'range'], minutes: 45
  },
  {
    key: 'hcp18', kind: 'hcp', icon: '⛳', title: 'Weg zu HCP 18', range: 'HCP 36 – 18,1',
    pitch: 'Bogey-Golf: Die Schläge sparst du rund ums Grün und mit klugen Entscheidungen.',
    goals: ['Bogey ist dein Par: kluge Schlägerwahl statt Risiko', 'Öfter Up & Down aus 20 m', 'Putts bis 2 m sicher lochen'],
    focus: ['shortgame', 'putting', 'course'], level: 'intermediate', perWeek: 3, slots: ['green', 'home', 'both'], minutes: 45
  },
  {
    key: 'hcp9', kind: 'hcp', icon: '🏅', title: 'Weg zum Single-Handicap', range: 'HCP 18 – 9,1',
    pitch: 'Einstellig werden: Streuung kennen, feste Wedge-Distanzen, keine Doppelbogeys.',
    goals: ['Deine Streuung kennen und Ziele danach wählen', 'Feste Wedge-Distanzen von 40 bis 100 m', 'Doppelbogeys konsequent vermeiden'],
    focus: ['longgame', 'shortgame', 'course'], level: 'intermediate', perWeek: 3, slots: ['range', 'green', 'both'], minutes: 60
  },
  {
    key: 'scratch', kind: 'hcp', icon: '🏆', title: 'Weg zu Scratch', range: 'HCP 9 und besser',
    pitch: 'Die 8 Prinzipien der Spielstrategie als 14-Tage-Plan: Jede Einheit trainiert ein bis zwei davon unter Druck.',
    goals: ['Alle 8 Strategie-Prinzipien in 6 Einheiten', 'Training unter Wettkampfdruck', 'Benchmarks auf Scratch-Niveau'],
    focus: ['course', 'longgame', 'shortgame'], level: 'advanced', perWeek: 3, slots: ['range', 'green', 'both'], minutes: 60, pillars: true
  },
  {
    key: 'longhitter', kind: 'theme', icon: '🚀', title: '14 Tage zum Longhitter', range: 'Für jedes Handicap',
    pitch: 'Mehr Schlägerkopf-Tempo, aufwärts treffen, Mitte der Schlagfläche – und der Ball bleibt im Spiel.',
    goals: ['Speed-Training mit Pausentagen dazwischen', 'Abschlagwinkel, Tee-Höhe und Treffpunkt optimieren', 'Am ersten und letzten Tag misst du deinen längsten Drive im Korridor'],
    note: 'In 14 Tagen sind erste 2–3 % mehr Schlägerkopf-Tempo realistisch, vor allem durch bessere Technik und Treffpunkt – jeder km/h mehr bringt grob 1,5 m Carry. Speed-Training nie an zwei Tagen hintereinander, immer erst aufwärmen und bei Schmerzen sofort aufhören.',
    focus: ['speed'], level: 'intermediate', perWeek: 3, slots: ['range', 'home', 'range'], minutes: 45
  },
  {
    key: 'shortgame', kind: 'theme', icon: '✨', title: 'Short Game Master', range: 'Für jedes Handicap',
    pitch: 'Die meisten Schläge liegen rund ums Grün: Chippen, Pitchen, Bunker und Putten mit System.',
    goals: ['Öfter Up & Down: Chip oder Pitch plus ein Putt', 'Feste Längen mit dem Wedge-Uhrsystem, sicher aus dem Bunker', 'Putts bis 2 m unter Druck lochen'],
    note: 'Am ersten und letzten Tag spielst du 9 Bälle rund ums Grün – dein Up-&-Down-Wert zeigt direkt, wie viele Schläge du pro Runde sparst.',
    focus: ['shortgame', 'putting'], level: 'intermediate', perWeek: 3, slots: ['green', 'home', 'both'], minutes: 45,
    // Kern-Drills und Test speziell für diese Challenge
    core: { shortgame: { out: ['drill-chip-updown', 'drill-bunker-line', 'drill-chip-ladder', 'drill-wedge-clock'] } },
    tests: {
      shortgame: {
        out: { title: 'Up-&-Down-Test: 9 Bälle rund ums Grün', how: 'Lege 9 Bälle an verschiedene Stellen rund ums Grün: 3 kurze Chips, 3 Pitches aus 15–25 m und 3 aus dem Bunker (ohne Bunker: 3 Lob-Schläge über ein Hindernis). Spiele jeden Ball mit voller Routine und putte ihn ein. Zähle, wie oft du mit höchstens 2 Schlägen eingelocht hast.', max: 9, gear: ['wedge', 'sw', 'putter', 'balls', 'green', 'bunker'] }
      }
    }
  },
  {
    key: 'puttking', kind: 'theme', icon: '👑', title: 'Putt-König', range: 'Für jedes Handicap',
    pitch: 'Rund 40 % aller Schläge sind Putts: kurze sicher lochen, lange nah ans Loch legen.',
    goals: ['Aus 1 bis 2 m fast alles lochen', 'Lange Putts in die 1-m-Zone legen – 3-Putts abschaffen', 'Feste Routine, die auch unter Druck hält'],
    note: 'Am ersten und letzten Tag spielst du einen Putt-Punkte-Test: Ein-Putt = 2 Punkte, Zwei-Putt = 1, Drei-Putt = 0.',
    focus: ['putting'], level: 'intermediate', perWeek: 3, slots: ['green', 'home', 'green'], minutes: 30,
    core: { putting: { out: ['drill-putt-gate', 'drill-putt-lagzone', 'drill-putt-ladder', 'drill-putt-clock'] } },
    tests: {
      putting: {
        out: { title: 'Putt-Punkte-Test: 9 Löcher', how: '9 Putts auf dem Übungsgrün, jeweils auf ein anderes Loch und zu Ende geputtet: 3 aus 1,5 m, 3 aus 5 m und 3 aus 10 m. Punkte: Ein-Putt = 2, Zwei-Putt = 1, Drei-Putt oder mehr = 0. Trage deine Punktzahl ein.', max: 18, gear: ['putter', 'balls', 'green'] },
        home: { title: 'Putt-Punkte-Test: 9 Putts auf dem Teppich', how: '9 Putts auf ein Ziel (liegendes Glas oder Putt-Becher), jeweils zu Ende geputtet: 3 aus 1 m, 3 aus 2 m und 3 aus 4 m. Punkte: Ein-Putt = 2, Zwei-Putt = 1, mehr = 0. Trage deine Punktzahl ein.', max: 18, gear: ['putter', 'balls', 'cup'] }
      }
    }
  },
  {
    key: 'bunker', kind: 'theme', icon: '🏖️', title: 'Bunker-Challenge', range: 'Für jedes Handicap',
    pitch: 'Nie wieder Bunker-Angst: beim ersten Versuch raus und nah an die Fahne.',
    goals: ['Sicheres Setup mit offener Schlagfläche', 'Länge über die Größe des Schwungs steuern', 'Spiegelei und Hanglagen meistern'],
    note: 'Für 2 von 3 Einheiten pro Woche brauchst du einen Übungsbunker. Zuhause trainierst du Setup und Schwungform ohne Ball.',
    focus: ['bunker'], level: 'intermediate', perWeek: 3, slots: ['green', 'home', 'green'], minutes: 30
  },
  {
    key: 'mental', kind: 'theme', icon: '🧘', title: 'Mental & Routine', range: 'Für jedes Handicap',
    pitch: 'Ruhig bleiben, klar entscheiden, Fehlschläge abhaken – mit einer Routine, die auch unter Druck hält.',
    goals: ['Feste Pre-Shot-Routine von 15 bis 25 Sekunden', 'Fehlschläge in 3 Schritten abhaken', 'Unter Druck dieselbe Routine wie im Training'],
    note: 'Mentale Stärke trainierst du mit Schläger und Ball: Jede Übung hat eine klare Konsequenz, damit sich der Druck echt anfühlt.',
    focus: ['course', 'putting'], level: 'intermediate', perWeek: 3, slots: ['both', 'home', 'both'], minutes: 45,
    core: {
      course: { out: ['drill-mental-boxes', 'drill-warmup-routine', 'drill-mental-reset', 'drill-warmup-1ball'], home: ['drill-indoor-visualize', 'drill-indoor-metronome'] },
      putting: { out: ['drill-putt-pressure', 'drill-putt-gate'], home: ['drill-indoor-putt-rhythm', 'drill-indoor-putt-gate'] }
    }
  },
  {
    key: 'winter', kind: 'theme', icon: '❄️', title: 'Winter-Indoor-Challenge', range: 'Für jedes Handicap · nur zuhause',
    pitch: 'Fit durch den Winter ohne Range: Treffmoment, Putten, Chippen und Beweglichkeit im Wohnzimmer.',
    goals: ['Tiefpunkt und Treffmoment mit Halbschwüngen festigen', 'Putt-Startlinie und Tempo auf dem Teppich', 'Mehr Beweglichkeit für die neue Saison'],
    note: 'Alle Einheiten finden zuhause statt. Prüfe vor jedem Schwung den Platz zur Decke und zu Möbeln, nutze Schaumstoffbälle und eine Matte.',
    focus: ['longgame', 'putting', 'shortgame'], level: 'intermediate', perWeek: 3, slots: ['home', 'home', 'home'], minutes: 45,
    core: { longgame: { home: ['drill-indoor-halfswing', 'drill-indoor-lowpoint', 'drill-indoor-rotation', 'drill-indoor-impact'] } }
  },
  // v4.96.0: sechs weitere Themen-Challenges aus den vorhandenen Drills
  {
    key: 'irons', kind: 'theme', icon: '🎯', title: 'Eisen-Treffer', range: 'Für jedes Handicap',
    pitch: 'Erst der Ball, dann der Boden: Mit sauberem Treffmoment fliegen deine Eisen höher, weiter und gerader.',
    goals: ['Tiefpunkt konstant vor dem Ball', 'Schlagfläche im Treffmoment gerade', 'Feste Carry-Längen für drei Eisen kennen'],
    note: 'Am ersten und letzten Tag schlägst du 10 Bälle über eine Linie – du zählst, wie oft der Ball zuerst getroffen wird.',
    focus: ['irons'], level: 'intermediate', perWeek: 3, slots: ['range', 'home', 'range'], minutes: 45
  },
  {
    key: 'wedges', kind: 'theme', icon: '📐', title: 'Wedge-Distanzen', range: 'Für jedes Handicap',
    pitch: 'Von 30 bis 80 m jede Länge auf Kommando: Mit dem Uhr-System spielst du Annäherungen nah an die Fahne.',
    goals: ['Drei feste Schwunglängen je Wedge (7:30 – 9:00 – 10:30)', 'Deine Carry-Tabelle für jedes Wedge', 'Aus 30, 45 und 60 m in den 5-m-Kreis'],
    note: 'Schreib dir am Ende jeder Range-Einheit die Carry-Längen auf – nach 14 Tagen hast du deine eigene Wedge-Tabelle für die Scorekarte.',
    focus: ['wedges'], level: 'intermediate', perWeek: 3, slots: ['range', 'home', 'range'], minutes: 45
  },
  {
    key: 'fairway', kind: 'theme', icon: '🛣️', title: 'Fairway-Finder', range: 'Für jedes Handicap',
    pitch: 'Weniger Slice, mehr Fairways: Ein kontrollierter Abschlag ist mehr wert als 20 m mehr Länge.',
    goals: ['Schwungbahn von innen statt Slice', 'Mitte der Schlagfläche mit 80 % Tempo', '7 von 10 Drives im Fairway-Korridor'],
    note: 'Der Fairway-Finder ist das Gegenstück zum Longhitter: hier zählt die Richtung, nicht die Länge.',
    focus: ['driving'], level: 'intermediate', perWeek: 3, slots: ['range', 'home', 'range'], minutes: 45
  },
  {
    key: 'shaping', kind: 'theme', icon: '↪️', title: 'Draw & Fade', range: 'HCP 18 und besser',
    pitch: 'Den Ball um die Fahne biegen: Startlinie, Kurve und Flughöhe gezielt steuern.',
    goals: ['Startlinie innerhalb eines 5-m-Korridors', 'Draw und Fade auf Ansage', 'Hoch, mittel und flach mit demselben Eisen'],
    note: 'Voraussetzung ist ein stabiler Grundschwung. Wenn der Ball noch oft ungewollt kurvt, starte lieber mit Eisen-Treffer.',
    focus: ['shaping'], level: 'advanced', perWeek: 3, slots: ['range', 'home', 'range'], minutes: 45
  },
  {
    key: 'fitness', kind: 'theme', icon: '💪', title: 'Golf-Fitness', range: 'Für jedes Handicap · nur zuhause',
    pitch: 'Mehr Drehung, mehr Stabilität, weniger Rückenschmerzen: 30 Minuten zuhause für einen besseren Schwung.',
    goals: ['Mehr Beweglichkeit in Hüfte und Brustwirbelsäule', 'Stabiler Rumpf für die Rotation', 'Kraft für Beine und Rücken'],
    note: 'Langsam beginnen und sauber ausführen. Bei Schmerzen sofort aufhören. Wenn du Beschwerden hast, sprich vorher mit deinem Arzt oder Physiotherapeuten.',
    focus: ['mobility', 'strength'], level: 'beginner', perWeek: 3, slots: ['home', 'home', 'home'], minutes: 30
  },
  // v4.121.0: Laufband und Golf-Fitness kombiniert
  {
    key: 'fit18', kind: 'theme', icon: '🏃', title: 'Fit für 18 Löcher', range: 'Für jedes Handicap · Fitnessstudio & zuhause',
    pitch: 'Joggen, Puls runter, Rotation, Schwung: So schlägst du auf den letzten Löchern so ruhig wie auf den ersten.',
    goals: ['Ausdauer für 4–5 Stunden auf dem Platz', 'Puls vor dem Schlag schnell senken', 'Stabiles Finish auch mit müden Beinen'],
    note: 'Zwei Einheiten pro Woche im Fitnessstudio (ein Laufband zu Hause zählt auch), eine zuhause für Kraft und Stabilität. Herzstück ist der Platz-Zirkel. Langsam steigern und bei Schmerzen aufhören. Bei Herz-Kreislauf-Beschwerden vorher mit dem Arzt sprechen.',
    focus: ['endurance', 'strength'], level: 'intermediate', perWeek: 3, slots: ['gym', 'home', 'gym'], minutes: 45,
    core: {
      endurance: { out: ['drill-run-circuit', 'drill-run-recovery', 'drill-run-zone2'] },
      strength: { out: ['drill-fit-stork-turns', 'drill-fit-resisted-rotation', 'drill-fit-stepup-rotation'] }
    },
    tests: {
      endurance: {
        out: { title: 'Puls-Test: Erholung nach 3 Minuten Joggen', how: '3 Minuten joggen mit festem Tempo, z. B. 9 km/h bei 1 % Steigung. Wähle ein Tempo, das dich fordert, und notiere es: Beim Abschlusstest läufst du genau gleich. Dann absteigen, Puls ablesen, 60 Sekunden ruhig atmen (4 Sekunden ein, 6 aus) und wieder ablesen. Trage ein, um wie viele Schläge der Puls gefallen ist.', max: 80, unit: 'Schläge', gear: ['treadmill', 'hrmonitor'] }
      },
      strength: {
        out: { title: 'Balance-Test: 10 Probeschwünge nach Belastung', how: 'Direkt nach dem Puls-Test: 10 Probeschwünge mit voller Routine, ohne Pause dazwischen. Zähle die Schwünge, nach denen du das Finish 3 Sekunden ruhig hältst, ohne nachzusetzen.', max: 10, gear: ['anyclub'] }
      }
    }
  },
  {
    key: 'turnier', kind: 'theme', icon: '🏁', title: 'Turnier-Vorbereitung', range: 'Für jedes Handicap',
    pitch: 'Die 14 Tage vor deinem Turnier: Training unter Wettkampfbedingungen statt Bälle-Kloppen.',
    goals: ['Jeder Ball mit voller Routine und nur einem Versuch', 'Up & Down und kurze Putts unter Druck', 'Ein fester Plan für das Einspielen vor Tee 1'],
    note: 'Leg den Start so, dass die letzte Einheit 1–2 Tage vor dem Turnier liegt. Mit dem Trainings-Timer übst du gleich, wie lange dein Einspielen dauert.',
    focus: ['course', 'shortgame', 'putting'], level: 'intermediate', perWeek: 3, slots: ['both', 'home', 'both'], minutes: 60,
    core: {
      course: { out: ['drill-warmup-par4', 'drill-warmup-1ball', 'drill-warmup-random', 'drill-warmup-routine'], home: ['drill-indoor-visualize', 'drill-indoor-metronome'] },
      shortgame: { out: ['drill-chip-updown', 'drill-chip-ladder'] },
      putting: { out: ['drill-putt-pressure', 'drill-putt-lagzone'], home: ['drill-indoor-putt-gate', 'drill-indoor-putt-ladder'] }
    }
  }
];

// Eingangs- und Abschlusstest je Fokus. 'home' = Wohnzimmer, 'out' = draußen. gear = Material (Schlüssel aus GOLF_GEAR).
const CHALLENGE_TESTS = {
  putting: {
    home: { title: 'Putt-Test: 10 Putts aus 1,5 m', how: '10 Putts aus 1,5 m auf ein Ziel auf dem Teppich (liegendes Glas oder Putt-Becher). Jeder Putt mit kurzer Routine. Zähle die Treffer.', max: 10, gear: ['putter', 'balls', 'cup'] },
    // v4.229.0: zweiter Test zuhause (ab 30 Min.) – Rhythmus mit eingebautem Metronom, festes Tempo
    homeExtra: { title: 'Putt-Rhythmus-Test: 10 Putts im Takt', how: 'Starte das Metronom unten (75 Schläge pro Minute, fest für Eingangs- und Abschlusstest). Putte 10 Bälle aus 2 m auf ein Ziel: Rückschwung auf den Klick, Treffen genau auf den hohen Ton. Zähle die Putts, die genau im Takt sind – ohne Beschleunigen oder Abbremsen.', max: 10, gear: ['putter', 'balls', 'cup'], metronome: { pattern: 'putt', bpm: 75, fixed: true } },
    out: { title: 'Putt-Test: 10 Putts aus 1,5 m', how: '10 Putts aus 1,5 m auf dem Übungsgrün, rund ums Loch verteilt. Zähle die gelochten Putts.', max: 10, gear: ['putter', 'balls', 'tees', 'green'] }
  },
  longgame: {
    home: { title: 'Treffmoment-Test: 10 Halbschwünge von der Matte', how: 'Lege ein Handtuch eine Handbreit hinter den Ball. Spiele 10 Halbschwünge (9 bis 3 Uhr) mit dem kurzen Eisen auf dein Ziel. Zähle die Schläge, bei denen du das Handtuch nicht berührst und der Ball Richtung Ziel startet.', max: 10, gear: ['iron9', 'foamballs', 'mat', 'towel', 'target'] },
    out: { title: 'Eisen-Test: 10 Bälle mit Eisen 7', how: '10 Bälle mit Eisen 7 auf eine Range-Fahne, jeder Ball mit voller Routine. Zähle die Bälle, die innerhalb von 15 m um die Fahne landen.', max: 10, gear: ['iron7', 'rangeballs', 'range'] }
  },
  shortgame: {
    home: { title: 'Chip-Test: 10 Chips in den Korb', how: '10 Chips mit Schaumstoffbällen aus 3 m in einen Wäschekorb – Gewicht links, kurzer Schulter-Pendel. Zähle die Treffer.', max: 10, gear: ['wedge', 'foamballs', 'basket', 'mat'] },
    out: { title: 'Kurzspiel-Test: 10 Chips & Pitches', how: '10 Bälle von verschiedenen Stellen rund ums Grün (oder 10 Pitches auf 40 m). Zähle die Bälle, die innerhalb von 2 m (Pitch: 5 m) am Ziel liegen bleiben.', max: 10, gear: ['wedge', 'balls', 'green'] }
  },
  basics: {
    home: { title: 'Setup-Test: 10 Setups', how: 'Baue 10-mal Griff und Ansprechhaltung neu auf und prüfe im Spiegel: Knöchel der linken Hand, Hüftbeuge, Ballposition. Zähle die Setups, die ohne Korrektur stimmen.', max: 10, gear: ['iron7', 'mirror', 'balls'] },
    out: { title: 'Setup-Test: 10 Setups', how: 'Baue 10-mal dein Setup mit Eisen 7 neu auf und prüfe es mit einem Alignment-Stick: Füße, Hüfte und Schultern parallel zur Ziellinie. Zähle die korrekten Setups.', max: 10, gear: ['iron7', 'rangeballs', 'sticks'] }
  },
  shaping: {
    home: { title: 'Schlagflächen-Test: 10 × Pause am Top', how: '10 Zeitlupen-Schwünge mit Pause am Top. Zähle, wie oft die Schlagfläche im Spiegel parallel zum linken Unterarm steht.', max: 10, gear: ['iron9', 'mirror'] },
    out: { title: 'Kurven-Test: 10 Bälle Draw & Fade', how: '10 Bälle mit Eisen 7, abwechselnd als Draw und Fade angesagt. Zähle die Bälle mit der geplanten Kurve.', max: 10, gear: ['iron7', 'rangeballs'] }
  },
  course: {
    home: { title: 'Routine-Test: 10 Probeschläge', how: '10 Probeschwünge mit kompletter Pre-Shot-Routine (hinter dem Ball, Zwischenziel, Setup, Schwung), gestoppt mit dem Handy. Zähle die Routinen, die 15–25 Sekunden dauern.', max: 10, gear: ['anyclub', 'phone'] },
    out: { title: '9-Ball-Test', how: '9 Bälle mit 9 verschiedenen Schlägern auf wechselnde Ziele, jeweils mit voller Routine. Zähle die Bälle im Zielkorridor.', max: 9, gear: ['fullbag', 'rangeballs', 'tees'] }
  },
  bunker: {
    home: { title: 'Setup-Test: 10 Bunker-Setups', how: 'Baue 10-mal dein Bunker-Setup vor dem Spiegel auf: Schlagfläche erst öffnen, dann greifen, breiter Stand, Ball etwas vor der Standmitte, Gewicht leicht links. Zähle die Setups, die ohne Korrektur stimmen.', max: 10, gear: ['sw', 'mirror'] },
    out: { title: 'Bunker-Test: 10 Bälle aus dem Grünbunker', how: '10 Bälle aus normaler Lage im Grünbunker auf eine Fahne in 10–15 m, jeder mit voller Routine. Zähle die Bälle, die beim ersten Versuch herauskommen und höchstens 3 m von der Fahne liegen bleiben.', max: 10, gear: ['sw', 'balls', 'bunker', 'green'] }
  },
  speed: {
    home: { title: 'Speed-Test: 10 Tempo-Schwünge', how: 'Greife den Driver am Kopf und mache 10 Schwünge ohne Ball mit vollem Tempo. Zähle die Schwünge, bei denen das lauteste „Whoosh“ klar nach der Ballposition kommt und du das Finish 3 Sekunden ruhig hältst.', max: 10, gear: ['driver'] },
    out: { title: 'Longhitter-Test: längster Drive im Korridor', how: '3 Drives zum Einschwingen, dann 6 Drives mit voller Routine und vollem Tempo. Es zählen nur Bälle, die in einem ca. 40 m breiten Korridor landen. Trage die Carry-Länge des längsten gewerteten Drives in Metern ein – abgelesen an den Distanzschildern oder gemessen mit Messgerät bzw. App. Miss beim Abschlusstest auf dieselbe Weise.', max: 350, unit: 'm Carry', gear: ['driver', 'rangeballs', 'tees', 'range'] }
  },
  // v4.96.0
  irons: {
    home: { title: 'Treffmoment-Test: 10 Halbschwünge über das Handtuch', how: 'Lege ein Handtuch eine Handbreit hinter den Ball. Spiele 10 Halbschwünge mit dem kurzen Eisen von der Matte. Zähle die Schläge, bei denen du das Handtuch nicht berührst und der Ball sauber Richtung Ziel startet.', max: 10, gear: ['iron9', 'foamballs', 'mat', 'towel'] },
    out: { title: 'Linien-Test: 10 Bälle mit Eisen 7', how: 'Ziehe mit dem Schläger oder Spray eine Linie quer zur Ziellinie und lege jeden Ball direkt davor. Spiele 10 Bälle mit Eisen 7. Zähle die Schläge, bei denen das Divot erst nach der Linie beginnt.', max: 10, gear: ['iron7', 'rangeballs', 'footspray', 'range'] }
  },
  wedges: {
    home: { title: 'Landezonen-Test: 10 Chips aufs Handtuch', how: 'Lege ein Handtuch in 3 m Entfernung auf den Teppich. Spiele 10 Chips mit Schaumstoffbällen von der Matte. Zähle die Bälle, die auf dem Handtuch landen.', max: 10, gear: ['wedge', 'foamballs', 'mat', 'towel'] },
    out: { title: 'Wedge-Test: 9 Bälle auf 30, 45 und 60 m', how: 'Spiele je 3 Bälle auf Ziele in 30, 45 und 60 m – jeden mit voller Routine und der passenden Schwunglänge. Zähle die Bälle, die höchstens 5 m vom Ziel entfernt landen.', max: 9, gear: ['wedges', 'rangeballs', 'range'] }
  },
  driving: {
    home: { title: 'Rhythmus-Test: 10 Schwünge im 3:1-Takt', how: 'Starte das Metronom unten (76 Schläge pro Minute, fest für Eingangs- und Abschlusstest). Mache 10 Schwünge ohne Ball: Rückschwung über 3 Klicks, Abschwung auf den hohen Ton. Danach bleibt es 4 Schläge still – halte so lange dein Finish. Zähle die Schwünge im Takt mit ruhigem Finish.', max: 10, gear: ['driver'], metronome: { pattern: 'swing31', bpm: 76, fixed: true } },
    out: { title: 'Fairway-Test: 10 Drives im Korridor', how: 'Lege zwei Ziele auf der Range fest, ca. 30 m auseinander – das ist dein Fairway. Spiele 10 Drives mit voller Routine und ca. 80 % Tempo. Zähle die Bälle, die im Korridor landen.', max: 10, gear: ['driver', 'rangeballs', 'tees', 'range'] }
  },
  mobility: {
    home: { title: 'Dreh-Test: 10 Drehungen im Sitzen', how: 'Setz dich aufrecht auf einen Stuhl, Füße fest am Boden, Schläger quer vor der Brust. Drehe 5-mal nach rechts und 5-mal nach links, so weit es geht, ohne dass die Knie mitwandern. Zähle die Drehungen, bei denen der Schläger mindestens quer zur Stuhlkante steht (90°).', max: 10, gear: ['anyclub', 'chair'] }
  },
  strength: {
    home: { title: 'Balance-Test: 10 Drehungen auf einem Bein', how: 'Stelle dich in Ansprechhaltung auf ein Bein, Schläger quer vor der Brust. Drehe 5-mal langsam in die Ausholposition und zurück, dann auf dem anderen Bein. Zähle die Drehungen, bei denen du nicht absetzt und der Oberkörper in der Vorbeuge bleibt.', max: 10, gear: ['anyclub'] }
  }
};

// Bevorzugte Kern-Drills je Fokus und Ort (in dieser Reihenfolge) – echte Golfübungen mit Schläger und Ball zuerst
const CHALLENGE_CORE = {
  longgame: { home: ['drill-indoor-halfswing', 'drill-indoor-lowpoint', 'drill-indoor-impact', 'drill-indoor-pump'], out: ['drill-iron-towel', 'drill-iron-compression', 'drill-driver-step', 'drill-iron-gate'] },
  putting: { home: ['drill-indoor-putt-gate', 'drill-indoor-putt-ladder', 'drill-indoor-ruler'], out: ['drill-putt-gate', 'drill-putt-ladder', 'drill-putt-clock'] },
  shortgame: { home: ['drill-indoor-chip-towels', 'drill-indoor-lowpoint', 'drill-indoor-chip-basket'], out: ['drill-chip-ladder', 'drill-wedge-clock', 'drill-wedge-onehand'] },
  basics: { home: ['drill-indoor-grip', 'drill-indoor-alignment', 'drill-indoor-mirror'], out: ['drill-basics-gripcheck', 'drill-basics-rails', 'drill-basics-ballpos'] },
  shaping: { home: ['drill-indoor-slowmo', 'drill-indoor-impact', 'drill-indoor-alignment'], out: ['drill-shaping-startline', 'drill-shaping-height', 'drill-shaping-9window'] },
  course: { home: ['drill-indoor-visualize', 'drill-indoor-alignment', 'drill-indoor-metronome'], out: ['drill-warmup-routine', 'drill-warmup-1ball', 'drill-warmup-par4'] },
  speed: { home: ['drill-indoor-speed', 'drill-indoor-rotation'], out: ['drill-driver-speedsets', 'drill-driver-launch'] },
  bunker: { home: ['drill-indoor-bunker-setup'], out: ['drill-bunker-setup', 'drill-bunker-line'] },
  // v4.96.0
  irons: { home: ['drill-indoor-lowpoint', 'drill-indoor-halfswing', 'drill-indoor-impact'], out: ['drill-iron-towel', 'drill-iron-compression', 'drill-iron-line', 'drill-iron-gate'] },
  wedges: { home: ['drill-indoor-halfswing', 'drill-indoor-chip-towels'], out: ['drill-wedge-clock', 'drill-wedge-onehand', 'drill-wedge-towel'] },
  driving: { home: ['drill-indoor-pump', 'drill-indoor-towelarms', 'drill-indoor-metronome'], out: ['drill-driver-headcover', 'drill-driver-tempo', 'drill-driver-teeheight', 'drill-driver-fairway'] },
  mobility: { home: ['drill-fit-hip-mobility', 'drill-fit-bws-mobility', 'drill-fit-shoulder-er'] },
  strength: { home: ['drill-fit-stork-turns', 'drill-fit-pallof', 'drill-fit-rdl'] },
  endurance: { out: ['drill-run-circuit', 'drill-run-recovery'] }
};

/* Klassische Challenge: Material je Einheit & Stufe sowie passende Drills (Schritt für Schritt) je Übung */
const CLASSIC_PLAN_EXTRAS = {
  '1-beginner': { gear: ['iron9', 'putter', 'rangeballs', 'balls', 'sticks', 'mirror', 'green'], drills: ['drill-basics-gripcheck', 'drill-basics-rails', 'drill-putt-gate'] },
  '1-intermediate': { gear: ['pw', 'iron7', 'hybrid', 'putter', 'rangeballs', 'balls', 'tees', 'sticks', 'green'], drills: ['drill-warmup-routine', 'drill-basics-ballpos', 'drill-putt-gate'] },
  '1-advanced': { gear: ['iron7', 'putter', 'rangeballs', 'balls', 'tees', 'sticks', 'green'], drills: ['drill-shaping-startline', 'drill-shaping-height', 'drill-putt-clock'] },
  '4-beginner': { gear: ['putter', 'balls', 'tees', 'ruler', 'green'], drills: ['drill-indoor-ruler', 'drill-putt-clock', 'drill-putt-lagzone'] },
  '4-intermediate': { gear: ['putter', 'balls', 'tees', 'green'], drills: ['drill-putt-ladder', 'drill-putt-gate', null] },
  '4-advanced': { gear: ['putter', 'balls', 'tees', 'green'], drills: ['drill-putt-clock', 'drill-putt-lagzone', null] },
  '7-beginner': { gear: ['iron9', 'rangeballs', 'towel'], drills: ['drill-iron-towel', 'drill-iron-compression', 'drill-basics-finish'] },
  '7-intermediate': { gear: ['iron9', 'iron7', 'iron5', 'rangeballs', 'chalk', 'range'], drills: ['drill-iron-line', 'drill-iron-carryladder', null] },
  '7-advanced': { gear: ['iron7', 'iron6', 'longiron', 'rangeballs', 'range'], drills: ['drill-shaping-height', null, null] },
  '10-beginner': { gear: ['iron9', 'pw', 'putter', 'balls', 'towel', 'green'], drills: ['drill-chip-ladder', null, 'drill-chip-updown'] },
  '10-intermediate': { gear: ['iron9', 'pw', 'sw', 'putter', 'balls', 'towel', 'green'], drills: ['drill-chip-ladder', null, 'drill-chip-updown'] },
  '10-advanced': { gear: ['wedges', 'putter', 'balls', 'green'], drills: ['drill-chip-updown', null, null] },
  '13-beginner': { gear: ['driver', 'rangeballs', 'tees', 'headcover', 'range'], drills: ['drill-driver-step', 'drill-driver-headcover', 'drill-driver-fairway'] },
  '13-intermediate': { gear: ['driver', 'rangeballs', 'tees', 'footspray', 'phone', 'range'], drills: ['drill-driver-fairway', 'drill-driver-teeheight', 'drill-warmup-routine'] },
  '13-advanced': { gear: ['driver', 'wood3', 'longiron', 'rangeballs', 'tees', 'range'], drills: ['drill-driver-fairway', 'drill-driver-tempo', null] },
  '16-beginner': { gear: ['sw', 'rangeballs', 'range'], drills: ['drill-wedge-onehand', 'drill-wedge-clock', null] },
  '16-intermediate': { gear: ['sw', 'rangeballs', 'balls', 'towel', 'range', 'bunker'], drills: ['drill-wedge-towel', 'drill-bunker-line'] },
  '16-advanced': { gear: ['wedges', 'rangeballs', 'balls', 'scorecard', 'range', 'bunker'], drills: ['drill-wedge-clock', 'drill-bunker-line'] },
  '19-beginner': { gear: ['fullbag', 'putter', 'rangeballs', 'balls', 'tees', 'green'], drills: ['drill-warmup-1ball', 'drill-warmup-par4', 'drill-putt-pressure'] },
  '19-intermediate': { gear: ['fullbag', 'putter', 'rangeballs', 'balls', 'tees', 'notes', 'green'], drills: [null, 'drill-chip-updown'] },
  '19-advanced': { gear: ['fullbag', 'putter', 'rangeballs', 'balls', 'tees', 'scorecard', 'green'], drills: [null, 'drill-putt-pressure'] },
  '22-beginner': { gear: ['iron7', 'rangeballs', 'sticks'], drills: ['drill-shaping-startline', 'drill-shaping-9window', 'drill-shaping-9window'] },
  '22-intermediate': { gear: ['iron6', 'rangeballs'], drills: ['drill-shaping-9window', 'drill-shaping-height'] },
  '22-advanced': { gear: ['iron9', 'iron7', 'iron6', 'iron5', 'driver', 'rangeballs', 'tees', 'range'], drills: ['drill-shaping-9window', null] },
  '25-beginner': { gear: ['pw', 'sw', 'rangeballs', 'range'], drills: ['drill-wedge-clock', 'drill-wedge-towel'] },
  '25-intermediate': { gear: ['wedges', 'rangeballs', 'balls', 'scorecard', 'range', 'bunker'], drills: ['drill-wedge-clock', 'drill-bunker-line'] },
  '25-advanced': { gear: ['wedges', 'rangeballs', 'range'], drills: [null, null] },
  '28-beginner': { gear: ['putter', 'balls', 'tees', 'green'], drills: ['drill-putt-lagzone', 'drill-putt-pressure'] },
  '28-intermediate': { gear: ['putter', 'balls', 'tees', 'green'], drills: ['drill-putt-clock', 'drill-putt-ladder'] },
  '28-advanced': { gear: ['putter', 'balls', 'tees', 'green'], drills: ['drill-putt-pressure', 'drill-putt-lagzone'] },
  '31-beginner': { gear: ['hybrid', 'driver', 'iron7', 'rangeballs', 'tees'], drills: [null, 'drill-driver-tempo', null] },
  '31-intermediate': { gear: ['driver', 'wood3', 'hybrid', 'iron6', 'wedge', 'rangeballs', 'tees', 'range'], drills: [null, null] },
  '31-advanced': { gear: ['driver', 'wood3', 'hybrid', 'rangeballs', 'tees', 'range'], drills: ['drill-driver-fairway', null] },
  '34-beginner': { gear: ['sw', 'putter', 'balls', 'bunker', 'green'], drills: ['drill-bunker-line', 'drill-chip-updown'] },
  '34-intermediate': { gear: ['wedges', 'putter', 'balls', 'bunker', 'green'], drills: ['drill-chip-updown', null] },
  '34-advanced': { gear: ['wedges', 'putter', 'balls', 'bunker', 'green'], drills: ['drill-chip-updown', 'drill-bunker-line'] },
  '37-beginner': { gear: ['fullbag', 'putter', 'rangeballs', 'balls', 'tees', 'phone', 'green'], drills: [null, null] },
  '37-intermediate': { gear: ['fullbag', 'putter', 'rangeballs', 'balls', 'tees', 'notes', 'green'], drills: [null, null] },
  '37-advanced': { gear: ['fullbag', 'putter', 'rangeballs', 'balls', 'tees', 'scorecard', 'green'], drills: [null, null] },
  '40-beginner': { gear: ['driver', 'iron7', 'wedge', 'putter', 'rangeballs', 'balls', 'tees', 'green'], drills: ['drill-warmup-routine', 'drill-chip-updown', 'drill-putt-pressure'] },
  '40-intermediate': { gear: ['driver', 'iron7', 'wedge', 'putter', 'rangeballs', 'balls', 'tees', 'range', 'green'], drills: ['drill-driver-fairway', 'drill-chip-updown', 'drill-putt-clock'] },
  '40-advanced': { gear: ['driver', 'iron7', 'wedges', 'putter', 'rangeballs', 'balls', 'tees', 'range', 'green'], drills: ['drill-driver-fairway', 'drill-wedge-clock', 'drill-putt-clock'] }
};
