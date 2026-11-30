/* Golf Pocket Trainer – Inhaltsdaten: technique.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   6 GOLF DISCIPLINES & VARIANTS DATA
   ======================================================================== */
const GOLF_DISCIPLINES = [
  {
    id: 'driver',
    chipLabel: 'Driver',
    badge: 'Abschlag & Maximaldistanz',
    focus: 'Fokus: Aufwärtswinkel (+3° bis +5°)',
    title: 'Driver (Holz 1)',
    subtitle: 'Der längste Schläger im Bag: Das Ziel ist ein kontrollierter Aufwärtsschlag am höchsten Tee für maximalen Carry und wenig Backspin.',
    quote: '„Schwinge den Driver mit 80 % Kraft und 100 % Balance – die Mitte der Schlagfläche schlägt rohe Gewalt jedes Mal.“',
    quoteAuthor: '— Fred Couples',
    variants: [
      {
        key: 'standard',
        label: 'Standard Fairway-Drive',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: 'Innenseite linke Ferse' },
          { icon: 'trending_up', label: 'Attack Angle', value: '+3,5° bis +5,0°' },
          { icon: 'accessibility_new', label: 'Spine Tilt', value: '+10° vom Ziel weg' },
          { icon: 'balance', label: 'Gewicht Start', value: '45% links / 55% rechts' }
        ],
        golferNote: 'Deutlicher Spine Tilt (+10°) vom Ziel weg, breiter Stand (schulterbreit + 1 Fußbreite) und gestrecktes Arm-Dreieck hinter dem Ball.',
        topNote: 'Ball liegt an der Innenseite der linken Ferse; Fuß-, Hüft- und Schulterlinie verlaufen exakt parallel zur Ball-Ziel-Linie.',
        sideNote: 'Tiefpunkt (Low Point) liegt ca. 8–10 cm VOR dem Ball – der Schlägerkopf trifft den Ball in der Aufwärtsbewegung.',
        setup: [
          '<strong>Tee-Höhe:</strong> Der halbe Golfball ragt über die Oberkante des Driver-Kopfes hinaus.',
          '<strong>Ballposition:</strong> Exakt an der Innenseite der linken Ferse platzieren.',
          '<strong>Standbreite:</strong> Etwas breiter als schulterbreit für maximale Rotationsstabilität.'
        ],
        posture: [
          '<strong>Spine Tilt (+10°):</strong> Oberkörper leicht nach rechts (vom Ziel weg) neigen, sodass die rechte Schulter tiefer steht.',
          '<strong>Gewichtsverteilung:</strong> 45 % auf dem linken Fuß, 55 % auf dem rechten Fuß beim Ansprechen.',
          '<strong>Arm-Dreieck:</strong> Arme hängen entspannt unter den Schultern, ohne die Hände nach vorne zu drücken.'
        ],
        swing: [
          '<strong>Breiter Takeaway:</strong> Schlägerkopf flach und weit nach hinten führen, um einen großen Schwungbogen zu erzeugen.',
          '<strong>Sequenz im Abschwung:</strong> Hüfte leitet die Rotation ein, während der Kopf ruhig hinter dem Ball bleibt.',
          '<strong>Volles Finish:</strong> Gewichtsverlagerung komplett auf die linke Ferse, Gürtelschnalle zeigt zum Ziel.'
        ],
        mistakes: [
          { title: 'Slice (Ball kurvt stark nach rechts)', cause: 'Schwungbahn von außen nach innen bei geöffneter Schlagfläche.', fix: 'Rechte Schulter im Abschwung länger unten halten und den Schläger von innen an den Ball führen.' },
          { title: 'Sky-Mark / Ball steigt extrem hoch', cause: 'Zu steiler Eintreffwinkel von oben auf den hoch aufgeteeten Ball.', fix: 'Spine Tilt (+10°) beim Ansprechen einstellen und Kopf hinter dem Ball lassen.' }
        ],
        svgConfig: {
          clubType: 'driver', stanceWidth: 162, ballOffset: -54, teeHeight: 28,
          spineTiltDeg: 10, shaftLeanDeg: -4, attackAngle: 4.5, lowPointOffset: 38,
          showDivot: false, ballTrajectoryAngle: -14, alignmentOffset: 0,
          leftFootAngle: -20, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'fairwayfinder',
        label: 'Fairway-Finder (Kontrolle)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: '1 Ball weiter innen' },
          { icon: 'trending_up', label: 'Attack Angle', value: '+1,5° bis +2,5°' },
          { icon: 'accessibility_new', label: 'Griff-Länge', value: '3 cm kürzer greifen' },
          { icon: 'balance', label: 'Tempo', value: '3/4 Rückschwung' }
        ],
        golferNote: '3 cm kürzer gegriffener Schaft, etwas kompakterer Stand und 3/4-Rückschwung für maximale Fairway-Trefferquote.',
        topNote: 'Ball 1 Ballbreite weiter Richtung Mitte als beim Standard-Drive; parallele Ausrichtung auf die Fairway-Mitte.',
        sideNote: 'Flacherer Aufwärtswinkel (+2°) sorgt für einen durchdringenden Ballflug mit viel Roll auf engen Spielbahnen.',
        setup: [
          '<strong>Kürzer greifen:</strong> 2,5 bis 3 cm tiefer am Griff fassen für spürbar mehr Schlägerkopfkontrolle.',
          '<strong>Tee-Höhe:</strong> Etwas niedriger aufteen (ca. 1/3 des Balls über der Krone).',
          '<strong>Ballposition:</strong> Eine Ballbreite weiter innen als bei der linken Ferse.'
        ],
        posture: [
          '<strong>Kompakter Stand:</strong> Schulterbreiter Stand mit leicht reduzierter Wirbelsäulenneigung (+7°).',
          '<strong>Ruhiger Unterkörper:</strong> Stabile Beinbasis verhindert seitliches Ausweichen (Sway).',
          '<strong>Griffdruck:</strong> Locker (4 von 10), damit die Handgelenke frei rotieren können.'
        ],
        swing: [
          '<strong>3/4-Rückschwung:</strong> Rückschwung auf Schulterhöhe stoppen, bevor die Übergangsphase startet.',
          '<strong>Rhythmus 3:1:</strong> Gleichmäßiges Tempo ohne Beschleunigungsruck am Umkehrpunkt.',
          '<strong>Kontrolliertes Finish:</strong> Finish 3 Sekunden im Gleichgewicht halten.'
        ],
        mistakes: [
          { title: 'Zu vorsichtiges Abbremsen im Treffmoment', cause: 'Angst vor dem Aus führt zum Stoppen der Körperrotation.', fix: 'Kürzer ausholen, aber den Brustkorb entschlossen durch den Ball rotieren.' },
          { title: 'Pull-Hook nach links', cause: 'Zu viel Handgelenksaktion bei langsamem Körper.', fix: 'Brustkorb und Arme als Einheit durchschwingen lassen.' }
        ],
        svgConfig: {
          clubType: 'driver', stanceWidth: 146, ballOffset: -42, teeHeight: 20,
          spineTiltDeg: 7, shaftLeanDeg: -2, attackAngle: 2.0, lowPointOffset: 24,
          showDivot: false, ballTrajectoryAngle: -11, alignmentOffset: 0,
          leftFootAngle: -15, rightFootAngle: 0, swingPathType: 'neutral'
        }
      }
    ]
  },
  {
    id: 'irons',
    chipLabel: 'Eisenschläge',
    badge: 'Präzision & Ball-Boden-Kontakt',
    focus: 'Fokus: Abwärtswinkel (-3° bis -4,5°)',
    title: 'Eisenschläge (Lang, Mittel & Kurz)',
    subtitle: 'Bei Eisenschlägen gilt das Prinzip „Erst der Ball, dann der Rasen“: Der tiefste Punkt des Schwungs liegt immer zielseitig vor dem Ball.',
    quote: '„Der Ball weiß nicht, wie schön dein Rückschwung aussah – er reagiert nur auf die Schlagfläche im Treffmoment.“',
    quoteAuthor: '— Ben Hogan',
    variants: [
      {
        key: 'mid',
        label: 'Mittleres Eisen (Eisen 7)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: 'Exakt Standmitte' },
          { icon: 'trending_down', label: 'Attack Angle', value: '-3,5° (abwärts)' },
          { icon: 'straighten', label: 'Shaft Lean', value: '+5° nach vorne' },
          { icon: 'balance', label: 'Gewicht Impact', value: '75% auf linkem Fuß' }
        ],
        golferNote: 'Hände stehen leicht vor dem Ball (Forward Shaft Lean +5°), neutraler Spine Tilt (+2°) und kompaktes Arm-Dreieck.',
        topNote: 'Ball liegt exakt in der Mitte zwischen beiden Füßen; linker Fuß um ca. 15° zum Ziel geöffnet.',
        sideNote: 'Der Schlägerkopf trifft den Ball in der Abwärtsbewegung (-3,5°) und schlägt das Divot erst HINTER dem Ball aus.',
        setup: [
          '<strong>Ballposition:</strong> Exakt in der Mitte zwischen der linken und rechten Ferse.',
          '<strong>Standbreite:</strong> Genau schulterbreit (Innenseiten der Füße unter den Schultergelenken).',
          '<strong>Linker Fuß:</strong> Ca. 15° nach außen drehen, um die Hüftrotation im Durchschwung zu erleichtern.'
        ],
        posture: [
          '<strong>Forward Shaft Lean (+5°):</strong> Griffende zeigt auf die Innenseite des linken Oberschenkels.',
          '<strong>Natürliche Hüftbeuge:</strong> Aus der Hüfte nach vorne beugen, Knie leicht gebeugt, Gewicht auf den Fußballen.',
          '<strong>Armabstand:</strong> Ca. eine Handbreit Platz zwischen Griffende und Oberschenkeln.'
        ],
        swing: [
          '<strong>Gewichtsverlagerung:</strong> Im Abschwung sofort Druck auf den linken Vorderfuß aufbauen.',
          '<strong>Handgelenkswinkel halten:</strong> Den Winkel im rechten Handgelenk bis kurz vor den Treffmoment bewahren.',
          '<strong>Divot nach dem Ball:</strong> Rasenkontakt beginnt exakt auf Höhe des Balls und verläuft nach vorne.'
        ],
        mistakes: [
          { title: 'Fetter Schlag (Boden vor dem Ball getroffen)', cause: 'Gewicht bleibt im Abschwung auf dem rechten Fuß hängen.', fix: 'Vor dem Schwung bewusst 55 % Gewicht links spüren und Brustbein über den Ball bewegen.' },
          { title: 'Getoppter Ball (Ball fliegt flach über den Boden)', cause: 'Oberkörper richtet sich im Treffmoment auf (Early Extension).', fix: 'Wirbelsäulenwinkel bis zum Durchschwung beibehalten.' }
        ],
        svgConfig: {
          clubType: 'iron', stanceWidth: 132, ballOffset: 0, teeHeight: 0,
          spineTiltDeg: 2, shaftLeanDeg: 5, attackAngle: -3.5, lowPointOffset: -24,
          showDivot: true, divotLength: 36, ballTrajectoryAngle: -17, alignmentOffset: 0,
          leftFootAngle: -15, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'long',
        label: 'Langes Eisen (Eisen 4/5)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: '2 Bälle links der Mitte' },
          { icon: 'trending_down', label: 'Attack Angle', value: '-2,0° (flach abwärts)' },
          { icon: 'straighten', label: 'Shaft Lean', value: '+3° nach vorne' },
          { icon: 'balance', label: 'Standbreite', value: 'Schulterbreit + 3 cm' }
        ],
        golferNote: 'Ball liegt 2 Ballbreiten weiter links für einen flacheren Eintreffwinkel (-2°) und optimale Abflughöhe.',
        topNote: 'Ballposition zwischen Standmitte und linker Ferse; etwas breiterer Stand für stabilen Schwungbogen.',
        sideNote: 'Flacherer Eintreffwinkel (-2,0°) streift den Rasen leicht nach dem Ball, ohne tief einzugraben.',
        setup: [
          '<strong>Ballposition:</strong> Ca. 2 Ballbreiten links von der Standmitte Richtung linke Ferse.',
          '<strong>Standbreite:</strong> Minimal breiter als schulterbreit.',
          '<strong>Vertrauen in den Loft:</strong> Nicht versuchen, den Ball hochzulöffeln.'
        ],
        posture: [
          '<strong>Leichter Spine Tilt (+4°):</strong> Minimale Neigung nach rechts unterstützt einen flachen Eintreffwinkel.',
          '<strong>Ruhiger Kopf:</strong> Kopfhöhe während des gesamten Rückschwungs konstant halten.',
          '<strong>Lockere Unterarme:</strong> Spannung in den Schultern vermeiden für hohe Schlägerkopfgeschwindigkeit.'
        ],
        swing: [
          '<strong>Flacher Schwungbogen:</strong> Schläger weit nach hinten schwingen statt steil anzuheben.',
          '<strong>Volle Hüftdrehung:</strong> Oberkörper vollständig gegen den stabilen Unterkörper aufdrehen.',
          '<strong>Durchziehen:</strong> Nicht nach dem Ball abstoppen – langes, hohes Finish anstreben.'
        ],
        mistakes: [
          { title: 'Ball startet zu flach und verliert Distanz', cause: 'Versuch, dem Ball durch Zurücklehnen Höhe zu geben.', fix: 'Gleichmäßiges Tempo und Gewichtsverlagerung nach links – der Loft erledigt die Höhe.' },
          { title: 'Push-Slice nach rechts', cause: 'Langer Schaft kommt zu spät an den Ball.', fix: 'Im Abschwung die linke Hüfte rotieren und die Hände aktiv durch den Treffmoment führen.' }
        ],
        svgConfig: {
          clubType: 'iron', stanceWidth: 142, ballOffset: -22, teeHeight: 0,
          spineTiltDeg: 4, shaftLeanDeg: 3, attackAngle: -2.0, lowPointOffset: -16,
          showDivot: true, divotLength: 26, ballTrajectoryAngle: -14, alignmentOffset: 0,
          leftFootAngle: -18, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'short',
        label: 'Kurzes Eisen (Eisen 9 / PW)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: 'Mitte bis 1 Ball rechts' },
          { icon: 'trending_down', label: 'Attack Angle', value: '-4,5° (knackig abwärts)' },
          { icon: 'straighten', label: 'Shaft Lean', value: '+7° nach vorne' },
          { icon: 'balance', label: 'Gewicht Start', value: '60% links / 40% rechts' }
        ],
        golferNote: 'Deutlicher Shaft Lean (+7°), 60 % Startgewicht links und engerer Stand für maximale Distanz- und Spin-Kontrolle.',
        topNote: 'Kompakter, etwas schmalerer Stand mit Ball in der Mitte; linker Fuß leicht geöffnet.',
        sideNote: 'Steilerer Abwärtswinkel (-4,5°) komprimiert den Ball gegen die Schlagfläche für hohen Backspin auf dem Grün.',
        setup: [
          '<strong>Ballposition:</strong> Exakt in der Standmitte (oder eine halbe Ballbreite rechts davon).',
          '<strong>Schmalerer Stand:</strong> Etwas enger als schulterbreit für maximale Präzision.',
          '<strong>60/40 Gewichtsverteilung:</strong> Von Beginn an 60 % des Gewichts auf dem linken Fuß.'
        ],
        posture: [
          '<strong>Deutlicher Shaft Lean (+7°):</strong> Hände stehen klar vor dem Ball.',
          '<strong>Aufrechterer Oberkörper:</strong> Näher am Ball stehen durch den kürzeren Schaft.',
          '<strong>Stabiles Arm-Dreieck:</strong> Kompakter Schwung ohne Überstrecken am höchsten Punkt.'
        ],
        swing: [
          '<strong>Kontrollierter 85%-Schwung:</strong> Kurze Eisen sind Scoring-Schläger, keine Distanzschläger.',
          '<strong>Knackiger Ball-Boden-Kontakt:</strong> Tiefpunkt liegt ca. 4–5 cm vor dem Ball.',
          '<strong>Stabiles Finish:</strong> Balance auf dem linken Bein halten, bis der Ball auf dem Grün landet.'
        ],
        mistakes: [
          { title: 'Ball fliegt zu weit links (Pull)', cause: 'Zu starker Einsatz der Hände bei einem kurzen Schläger.', fix: 'Brustkorb durch den Treffmoment drehen und Hände passiv halten.' },
          { title: 'Längenstreuung nach vorne/hinten', cause: 'Unterschiedliche Schwunggeschwindigkeiten.', fix: 'Immer mit demselben 3/4- bis 85%-Rhythmus schwingen.' }
        ],
        svgConfig: {
          clubType: 'iron', stanceWidth: 118, ballOffset: 6, teeHeight: 0,
          spineTiltDeg: 0, shaftLeanDeg: 7, attackAngle: -4.5, lowPointOffset: -30,
          showDivot: true, divotLength: 42, ballTrajectoryAngle: -21, alignmentOffset: 0,
          leftFootAngle: -15, rightFootAngle: 0, swingPathType: 'neutral'
        }
      }
    ]
  },
  {
    id: 'wedges',
    chipLabel: 'Wedges & Kurzspiel',
    badge: 'Scoring Zone (unter 80 m)',
    focus: 'Fokus: Landepunkt & Bounce nutzen',
    title: 'Wedges & Kurzspiel (Chip, Pitch & Bunker)',
    subtitle: 'Rund 60 % aller Schläge einer Runde finden innerhalb von 80 Metern zum Loch statt. Saubere Technik entscheidet hier direkt über Par oder Bogey.',
    quote: '„Wähle beim Chippen immer den flachsten Schlag, der sicher auf dem Grün landet und wie ein Putt ausrollt.“',
    quoteAuthor: '— Seve Ballesteros',
    variants: [
      {
        key: 'chip',
        label: 'Chip (Flach & Rollend)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: 'Rechts (Innenseite Fuß)' },
          { icon: 'trending_down', label: 'Attack Angle', value: '-4,0° (kompakt)' },
          { icon: 'straighten', label: 'Shaft Lean', value: '+8° nach vorne' },
          { icon: 'balance', label: 'Gewicht', value: '70% links (statisch)' }
        ],
        golferNote: 'Schmaler Stand, 70 % Gewicht dauerhaft auf dem linken Fuß und ruhige Handgelenke wie beim Putten.',
        topNote: 'Füße nur ca. 20 cm auseinander, leicht offener Stand; Ball liegt nahe dem rechten Fuß.',
        sideNote: 'Kurze Pendelbewegung aus den Schultern: Der Ball startet flach, landet kurz nach der Vorgrünkante und rollt zum Loch.',
        setup: [
          '<strong>Schmaler Stand:</strong> Füße stehen nur etwa eine Schlägerkopfbreite auseinander.',
          '<strong>Ballposition rechts:</strong> Ball liegt vor der Innenseite des rechten Fußes.',
          '<strong>Kürzer greifen:</strong> Ganz unten am Griff fassen für maximale Kontrolle.'
        ],
        posture: [
          '<strong>70 % Gewicht links:</strong> Gewicht bleibt während des gesamten Schlags auf dem linken Fuß.',
          '<strong>Hände vor dem Ball (+8°):</strong> Schaft neigt sich deutlich zum Ziel.',
          '<strong>Steilerer Schaft:</strong> Etwas näher an den Ball stellen, damit die Spitze leicht aufliegt.'
        ],
        swing: [
          '<strong>Keine Handgelenksaktion:</strong> Schläger wie einen Putter aus den Schultern pendeln.',
          '<strong>Länge = Rückschwung:</strong> Distanz ausschließlich über die Länge des Rückschwungs steuern.',
          '<strong>Durchbeschleunigen:</strong> Im Durchschwung niemals abbremsen.'
        ],
        mistakes: [
          { title: 'Doppelkontakt oder getoppter Chip', cause: 'Versuch, den Ball mit den Handgelenken in die Luft zu heben.', fix: 'Hände vor dem Ball halten und Gewicht konsequent auf dem linken Fuß lassen.' },
          { title: 'Zu lange Ausrollstrecke', cause: 'Zu viel Loft oder Landepunkt zu tief auf dem Grün gewählt.', fix: 'Landepunkt 1–2 Meter auf dem Grün markieren und Eisen 8/9 für lange Chips nutzen.' }
        ],
        svgConfig: {
          clubType: 'wedge', stanceWidth: 82, ballOffset: 24, teeHeight: 0,
          spineTiltDeg: -3, shaftLeanDeg: 8, attackAngle: -4.0, lowPointOffset: -20,
          showDivot: false, ballTrajectoryAngle: -14, alignmentOffset: -8,
          leftFootAngle: -20, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'pitch',
        label: 'Pitch (Hoch & Weich)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: 'Exakt Standmitte' },
          { icon: 'trending_down', label: 'Attack Angle', value: '-5,0° (mit Bounce)' },
          { icon: 'straighten', label: 'Shaft Lean', value: '+3° neutral' },
          { icon: 'balance', label: 'Gewicht', value: '60% links / 40% rechts' }
        ],
        golferNote: 'Neutraler Schaft (+3°) lässt die Sohle (Bounce) über den Rasen gleiten, während der Brustkorb zum Ziel dreht.',
        topNote: 'Mittelbreiter, leicht offener Stand; Ball liegt in der Standmitte.',
        sideNote: 'Der Bounce der Wedge-Sohle gleitet unter dem Ball durch – ideal für weiche Landungen über Bunker hinweg.',
        setup: [
          '<strong>Ballposition Mitte:</strong> Ball in der Standmitte platzieren, um den Loft des Wedges zu nutzen.',
          '<strong>Leicht offener Stand:</strong> Linken Fuß etwas zurückziehen, um die Hüftrotation freizugeben.',
          '<strong>Neutraler Schaft (+3°):</strong> Hände nicht extrem nach vorne drücken, damit der Bounce arbeitet.'
        ],
        posture: [
          '<strong>60 % Gewicht links:</strong> Stabile vordere Achse verhindert das Eingraben der Vorderkante.',
          '<strong>Entspannte Handgelenke:</strong> Im Rückschwung dürfen die Handgelenke sanft anwinkeln.',
          '<strong>Aufrechter Blick:</strong> Ziel und Landezone vor dem Schlag klar visualisieren.'
        ],
        swing: [
          '<strong>Uhren-System (8, 9, 10 Uhr):</strong> Schwunglänge über die Position des linken Arms kontrollieren.',
          '<strong>Körperdrehung im Durchschwung:</strong> Brustkorb und Gürtelschnalle drehen sich aktiv zum Ziel.',
          '<strong>Schlagfläche zeigt zum Himmel:</strong> Im Finish zeigt das Schlägerblatt nach oben.'
        ],
        mistakes: [
          { title: 'Schlägerkopf gräbt sich im Rasen fest', cause: 'Zu viel Forward Shaft Lean bringt die scharfe Vorderkante in den Boden.', fix: 'Schaft neutral halten und die breite Sohle (Bounce) über den Rasen gleiten lassen.' },
          { title: 'Ball bleibt viel zu kurz', cause: 'Großer Rückschwung, aber Abbremsen vor dem Ball.', fix: 'Kürzer ausholen und mit gleichmäßiger Brustkorb-Rotation durchziehen.' }
        ],
        svgConfig: {
          clubType: 'wedge', stanceWidth: 108, ballOffset: 0, teeHeight: 0,
          spineTiltDeg: 0, shaftLeanDeg: 3, attackAngle: -5.0, lowPointOffset: -22,
          showDivot: true, divotLength: 24, ballTrajectoryAngle: -28, alignmentOffset: -10,
          leftFootAngle: -22, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'bunker',
        label: 'Grünbunker (Sand-Explosion)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: 'Links (2 Bälle vor Mitte)' },
          { icon: 'trending_down', label: 'Sand-Kontakt', value: '3–4 cm HINTER dem Ball' },
          { icon: 'straighten', label: 'Schlagfläche', value: 'Leicht geöffnet (Bounce)' },
          { icon: 'balance', label: 'Gewicht', value: '65% links (eingegraben)' }
        ],
        golferNote: 'Füße fest in den Sand eingraben, Schlagfläche vor dem Greifen öffnen und 3–4 cm hinter dem Ball in den Sand schlagen.',
        topNote: 'Offener Stand (Körperlinie zeigt links vom Ziel), Schlagfläche zeigt zum Ziel, Ball liegt weit vorne.',
        sideNote: 'Der Schlägerkopf trifft niemals den Ball direkt – ein Sandkissen hebt den Ball hoch auf das Grün.',
        setup: [
          '<strong>Schlagfläche ZUERST öffnen:</strong> Sand Wedge vor dem Greifen nach rechts drehen, dann erst greifen.',
          '<strong>Füße eingraben:</strong> Tiefer und breiter stehen für festen Halt und tieferen Schwungbogen.',
          '<strong>Ballposition links:</strong> Ca. 2 Ballbreiten links der Mitte platzieren.'
        ],
        posture: [
          '<strong>65 % Gewicht links:</strong> Gewicht bleibt konstant auf dem linken Fuß.',
          '<strong>Hände tief & neutral:</strong> Kein Forward Shaft Lean, damit der Bounce durch den Sand pflügt.',
          '<strong>Blick auf den Sandpunkt:</strong> 3–4 cm hinter dem Ball einen Punkt im Sand fixieren.'
        ],
        swing: [
          '<strong>Steileres Anwinkeln:</strong> Handgelenke im Rückschwung früh anwinkeln.',
          '<strong>Sand auf das Grün werfen:</strong> Versuche, eine Handvoll Sand unter dem Ball auf das Grün zu schaufeln.',
          '<strong>Volles Durchschwingen:</strong> Im Bunker braucht es Geschwindigkeit – immer bis zum Finish durchziehen.'
        ],
        mistakes: [
          { title: 'Ball bleibt im Bunker liegen', cause: 'Schlag im Sand abgestoppt oder zu steil eingegraben.', fix: 'Mit offenem Schlägerblatt entschlossen durch den Sand hindurch bis ins Finish schwingen.' },
          { title: 'Ball fliegt weit über das Grün', cause: 'Ball direkt getroffen (getoppt) ohne Sandkontakt.', fix: 'Füße tiefer eingraben und 3–4 cm hinter dem Ball in den Sand schlagen.' }
        ],
        svgConfig: {
          clubType: 'wedge', stanceWidth: 136, ballOffset: -28, teeHeight: 0,
          spineTiltDeg: 2, shaftLeanDeg: -2, attackAngle: -5.5, lowPointOffset: 16,
          showDivot: true, divotLength: 48, ballTrajectoryAngle: -32, alignmentOffset: -18,
          leftFootAngle: -25, rightFootAngle: 0, swingPathType: 'neutral'
        }
      }
    ]
  },
  {
    id: 'putting',
    chipLabel: 'Putten',
    badge: 'Grün & Score-Sicherung',
    focus: 'Fokus: Startlinie & Längenkontrolle',
    title: 'Putten (Straight-Back & Slight Arc)',
    subtitle: 'Rund 40 % aller Schläge passieren auf dem Grün. Eine ruhige Kopfposition, Augen über dem Ball und ein gleichmäßiges Schulter-Pendel sind der Schlüssel.',
    quote: '„Putten erlaubt jedem Golfer, die Weltbesten herauszufordern – entscheidend sind Tempo und Vertrauen in die Linie.“',
    quoteAuthor: '— Dave Pelz',
    variants: [
      {
        key: 'sbsp',
        label: 'Straight-Back-Straight-Through',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: '1 Ball links der Mitte' },
          { icon: 'visibility', label: 'Augenposition', value: 'Senkrecht über dem Ball' },
          { icon: 'accessibility_new', label: 'Armstellung', value: 'Entspanntes Fünfeck' },
          { icon: 'balance', label: 'Unterkörper', value: '100% ruhig & fixiert' }
        ],
        golferNote: 'Entspanntes, kurzes Fünfeck der Arme, Ellbogen nahe am Körper und Augen exakt senkrecht über der Ball-Ziel-Linie.',
        topNote: 'Parallele Füße, Hüfte und Schultern; Putterkopf bewegt sich gerade nach hinten und gerade durch.',
        sideNote: 'Minimaler Aufwärtswinkel (+1,5°) hebt den Ball aus seiner leichten Rasendelle in sofortiges Vorwärtsrollen (Topspin).',
        setup: [
          '<strong>Augen über dem Ball:</strong> Prüfe mit einem zweiten Ball aus der Nasenwurzel – er sollte auf den Spielball fallen.',
          '<strong>Ballposition leicht links:</strong> Ca. eine Ballbreite links der Standmitte für reinen Topspin.',
          '<strong>Parallele Ausrichtung:</strong> Zehenspitzen, Knie, Hüfte und Schultern parallel zur Startlinie.'
        ],
        posture: [
          '<strong>Entspanntes Fünfeck:</strong> Oberarme leicht an den Rippen anlegen, Unterarme bilden eine Linie mit dem Schaft.',
          '<strong>Reverse-Overlap-Griff:</strong> Beide Handflächen zeigen zueinander, um Handgelenks-Zucken auszuschalten.',
          '<strong>Ruhiger Kopf:</strong> Den Ball nach dem Treffmoment noch 1 Sekunde am Boden nachschauen.'
        ],
        swing: [
          '<strong>Reines Schulter-Pendel:</strong> Nur das Dreieck aus Schultern und Armen bewegt sich wie ein Uhrpendel.',
          '<strong>Gleicher Rhythmus (1:1):</strong> Rückschwung und Durchschwung dauern gleich lang.',
          '<strong>Längenkontrolle über Amplitude:</strong> Längerer Putt = größeres Pendel, nicht schnelleres Schlagen.'
        ],
        mistakes: [
          { title: 'Kurze Putts werden rechts oder links vorbei geschoben', cause: 'Kopf dreht zu früh dem Ball hinterher und öffnet die Schultern.', fix: 'Ohren hören den Ball im Loch fallen, bevor der Kopf sich bewegt.' },
          { title: 'Schlechte Längenkontrolle bei langen Putts', cause: 'Ruckartiges Beschleunigen aus den Handgelenken.', fix: 'Probeschwünge mit Blick auf das Loch machen, um das Tempo zu fühlen.' }
        ],
        svgConfig: {
          clubType: 'putter', stanceWidth: 112, ballOffset: -14, teeHeight: 0,
          spineTiltDeg: 0, shaftLeanDeg: 1, attackAngle: 1.5, lowPointOffset: 10,
          showDivot: false, ballTrajectoryAngle: 0, alignmentOffset: 0,
          leftFootAngle: 0, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'arc',
        label: 'Slight Arc (Natürlicher Bogen)',
        kpis: [
          { icon: 'sports_golf', label: 'Ballposition', value: '1 Ball links der Mitte' },
          { icon: 'visibility', label: 'Schwungbahn', value: 'Leicht innen – square – innen' },
          { icon: 'accessibility_new', label: 'Schläger-Typ', value: 'Toe-Hang Putter ideal' },
          { icon: 'balance', label: 'Griffdruck', value: 'Sehr locker (3 von 10)' }
        ],
        golferNote: 'Natürliche Schulterrotation führt den Putterkopf auf einem sanften Bogen nach innen und square durch den Ball.',
        topNote: 'Der Putterkopf öffnet sich im Rückschwung minimal nach innen und schließt sich im Durchschwung natürlich.',
        sideNote: 'Ideal für Golfer mit etwas mehr Abstand zum Ball und Blade- oder Mid-Mallet-Puttern.',
        setup: [
          '<strong>Natürliche Haltung:</strong> Aus der Hüfte beugen, bis die Arme frei unter den Schultern hängen.',
          '<strong>Ballposition:</strong> Eine Ballbreite links von der Mitte.',
          '<strong>Ausrichtung:</strong> Putterlinie exakt auf den gewählten Break-Punkt ausrichten.'
        ],
        posture: [
          '<strong>Lockerer Griffdruck (3/10):</strong> Zu festes Greifen blockiert die natürliche Rotation.',
          '<strong>Stabile Beine:</strong> Hüfte und Knie bleiben komplett ruhig.',
          '<strong>Gleichmäßige Balance:</strong> 50 % links / 50 % rechts über den Mittelfüßen.'
        ],
        swing: [
          '<strong>Brustbein-Rotation:</strong> Brustbein dreht sich leicht nach rechts und links – der Bogen entsteht von selbst.',
          '<strong>Flüssiger Übergang:</strong> Keine Pause oder Ruck am Umkehrpunkt des Rückschwungs.',
          '<strong>Putterkopf tief halten:</strong> Nach dem Treffmoment flach über das Grün nachschwingen.'
        ],
        mistakes: [
          { title: 'Ball springt (hopst) auf den ersten 50 cm', cause: 'Putter trifft den Ball von oben nach unten.', fix: 'Ball 1 cm weiter links legen, um ihn leicht in der Aufwärtsbewegung zu treffen.' },
          { title: 'Putt wird nach links gezogen (Pull)', cause: 'Rechte Hand übernimmt aktiv im Treffmoment.', fix: 'Mit der Rückseite der linken Hand zum Ziel putten.' }
        ],
        svgConfig: {
          clubType: 'putter', stanceWidth: 116, ballOffset: -16, teeHeight: 0,
          spineTiltDeg: 0, shaftLeanDeg: 1, attackAngle: 1.5, lowPointOffset: 10,
          showDivot: false, ballTrajectoryAngle: 0, alignmentOffset: 0,
          leftFootAngle: -5, rightFootAngle: 0, swingPathType: 'neutral'
        }
      }
    ]
  },
  {
    id: 'basics',
    chipLabel: 'Setup & Griff',
    badge: 'Fundament jedes Schlags',
    focus: 'Fokus: Neutraler Griff & Parallele Ausrichtung',
    title: 'Basis-Setup, Griff & Ausrichtung',
    subtitle: 'Über 80 % aller Schwungfehler entstehen bereits vor dem Rückschwung. Ein neutraler Griff und parallele Eisenbahnschienen legen das Fundament.',
    quote: '„Gutes Golf beginnt mit einem guten Griff – er ist deine einzige physische Verbindung zum Schläger.“',
    quoteAuthor: '— Harry Vardon',
    variants: [
      {
        key: 'grip',
        label: 'Neutraler 2-Knöchel-Griff',
        kpis: [
          { icon: 'pan_tool', label: 'Linke Hand', value: '2 Knöchel sichtbar' },
          { icon: 'pan_tool', label: 'Rechte Hand', value: 'V zeigt zur re. Schulter' },
          { icon: 'fitness_center', label: 'Griffdruck', value: '4 von 10 (locker)' },
          { icon: 'straighten', label: 'Abstand Körper', value: '1 Handbreit Platz' }
        ],
        golferNote: 'Beide „V“ zwischen Daumen und Zeigefinger zeigen zwischen Kinn und rechter Schulter; natürliche Faustbreite Abstand zum Körper.',
        topNote: 'Eisenbahnschienen-Prinzip: Äußere Schiene = Ball-Ziel-Linie, innere Schiene = Füße, Hüfte und Schultern.',
        sideNote: 'Ausgewogene athletische Haltung: Knie locker, Rücken gerade aus der Hüfte gebeugt, Gewicht auf den Fußballen.',
        setup: [
          '<strong>Linke Hand (Fingergriff):</strong> Schläger diagonal durch die Fingerwurzeln legen, nicht in die Handfläche.',
          '<strong>2-Knöchel-Check:</strong> Beim Blick nach unten sind genau zwei Knöchel der linken Hand sichtbar.',
          '<strong>Rechte Hand:</strong> Lebenslinie der rechten Hand umschließt den linken Daumen (Overlap oder Interlock).'
        ],
        posture: [
          '<strong>Athletische Grundstellung:</strong> Erst gerade stehen, dann aus den Hüftgelenken nach vorne neigen, zuletzt Knie leicht entriegeln.',
          '<strong>Natürliche Faustbreite:</strong> Zwischen Griffende und Oberschenkeln passt genau eine Faust.',
          '<strong>Griffdruck 4/10:</strong> So locker greifen, als würdest du eine offene Zahnpastatube halten.'
        ],
        swing: [
          '<strong>Pre-Shot-Routine:</strong> Immer von hinter dem Ball ein Zwischenziel 1 Meter vor dem Ball wählen.',
          '<strong>Schlagfläche zuerst ausrichten:</strong> Erst das Schlägerblatt auf das Zwischenziel stellen, dann die Füße parallel dazu.',
          '<strong>Spannungsfreier Start:</strong> Ein kleiner Waggle (Schlägerwedeln) löst Verkrampfungen vor dem Takeaway.'
        ],
        mistakes: [
          { title: 'Zu schwacher Griff (führt zu offenem Schlägerblatt)', cause: 'Linke Hand zu weit nach links gedreht (0–1 Knöchel sichtbar).', fix: 'Linke Hand so weit nach rechts drehen, bis du beim Ansprechen klar 2 Knöchel siehst.' },
          { title: 'Körper zielt rechts am Ziel vorbei', cause: 'Anfänger richten die Füße auf das Ziel aus statt parallel dazu.', fix: 'Auf der Range immer 2 Alignment-Sticks als Eisenbahnschienen auf den Boden legen.' }
        ],
        svgConfig: {
          clubType: 'iron', stanceWidth: 130, ballOffset: 0, teeHeight: 0,
          spineTiltDeg: 2, shaftLeanDeg: 4, attackAngle: -3.5, lowPointOffset: -22,
          showDivot: true, divotLength: 32, ballTrajectoryAngle: -17, alignmentOffset: 0,
          leftFootAngle: -15, rightFootAngle: 0, swingPathType: 'neutral'
        }
      },
      {
        key: 'alignment',
        label: 'Eisenbahnschienen-Ausrichtung',
        kpis: [
          { icon: 'straighten', label: 'Äußere Schiene', value: 'Schlägerblatt → Ziel' },
          { icon: 'straighten', label: 'Innere Schiene', value: 'Füße & Schultern parallel' },
          { icon: 'visibility', label: 'Zwischenziel', value: '1 m vor dem Ball' },
          { icon: 'balance', label: 'Kopf-Position', value: 'Kinn hoch & frei' }
        ],
        golferNote: 'Kinn hoch halten, damit die linke Schulter im Rückschwung ungehindert unter dem Kinn durchdrehen kann.',
        topNote: 'Strikte Parallelität zwischen Ball-Ziel-Linie und Körperlinie verhindert kompensierende Schwungbahnen.',
        sideNote: 'Saubere Wirbelsäulenachse (Spine Angle) bleibt im Rück- und Durchschwung stabil.',
        setup: [
          '<strong>Zwischenziel suchen:</strong> Ein Grashalm oder Blatt 1 Meter vor dem Ball auf der Ziellinie fixieren.',
          '<strong>Schlagfläche ausrichten:</strong> Unterkante des Schlägerblatts exakt im 90°-Winkel zum Zwischenziel ausrichten.',
          '<strong>Körper ausrichten:</strong> Füße, Hüfte und Schultern parallel zur Ziellinie aufbauen.'
        ],
        posture: [
          '<strong>Kinn hoch:</strong> Brustbein nicht einfallen lassen – Platz für die Schulterdrehung schaffen.',
          '<strong>Gleichgewicht:</strong> Gewicht mittig auf den Fußballen, weder auf den Zehen noch auf den Fersen.',
          '<strong>Lockerer Nacken:</strong> Blick ruhig auf die Rückseite des Balls richten.'
        ],
        swing: [
          '<strong>Einteiliger Takeaway:</strong> Schultern, Arme und Schläger starten gemeinsam bis Hüfthöhe.',
          '<strong>Volle Schulterdrehung:</strong> Rücken zeigt am höchsten Punkt zum Ziel.',
          '<strong>Gleichgewicht im Finish:</strong> 90 % des Gewichts ruhen am Ende auf dem linken Fuß.'
        ],
        mistakes: [
          { title: 'Schultern zeigen nach links (Open Shoulders)', cause: 'Rechte Hand greift von oben auf den Schläger.', fix: 'Rechte Schulter leicht zurücknehmen und Ellbogen nahe am Körper halten.' },
          { title: 'Zu nahes Stehen am Ball', cause: 'Hände hängen unter dem Kinn statt unter den Schultern.', fix: 'Einen halben Schritt zurücktreten, bis die Arme senkrecht unter den Schultergelenken hängen.' }
        ],
        svgConfig: {
          clubType: 'iron', stanceWidth: 132, ballOffset: 0, teeHeight: 0,
          spineTiltDeg: 2, shaftLeanDeg: 4, attackAngle: -3.5, lowPointOffset: -22,
          showDivot: true, divotLength: 32, ballTrajectoryAngle: -17, alignmentOffset: 0,
          leftFootAngle: -15, rightFootAngle: 0, swingPathType: 'neutral'
        }
      }
    ]
  },
  {
    id: 'shaping',
    chipLabel: 'Draw & Fade',
    badge: 'Shot-Shaping & Flugkurven',
    focus: 'Fokus: Schwungbahn vs. Schlagfläche',
    title: 'Kontrollierter Draw & Fade',
    subtitle: 'Nach den Ballfluggesetzen startet der Ball zu 80 % dort, wohin die Schlagfläche zeigt, und kurvt weg von der Schwungbahn.',
    quote: '„Du kannst mit einem Fade reden, aber ein Hook hört dir nicht zu.“',
    quoteAuthor: '— Lee Trevino',
    variants: [
      {
        key: 'draw',
        label: 'Kontrollierter Draw (Rechts-nach-Links)',
        kpis: [
          { icon: 'turn_slight_left', label: 'Schwungbahn', value: 'Von innen nach außen (+3°)' },
          { icon: 'sports_golf', label: 'Schlagfläche', value: 'Geschlossen zur Bahn (+1,5°)' },
          { icon: 'straighten', label: 'Körperlinie', value: 'Leicht rechts vom Ziel' },
          { icon: 'trending_up', label: 'Flugkurve', value: 'Start rechts → Kurve Ziel' }
        ],
        golferNote: 'Rechter Fuß 3–4 cm zurückgezogen (geschlossener Stand), Schlagfläche zeigt zum Ziel, Schwungbahn folgt der Fußlinie.',
        topNote: 'Körperlinie zeigt rechts vom Ziel (innen-nach-außen Bahn), Schlagfläche zeigt zum Ziel → Ball kurvt nach links.',
        sideNote: 'Durch den leicht geschlossenen Eintreffwinkel erhält der Draw mehr Roll und Gesamtdistanz.',
        setup: [
          '<strong>1. Schlagfläche zum Ziel:</strong> Schlägerblatt exakt auf das Endziel ausrichten.',
          '<strong>2. Stand schließen:</strong> Rechten Fuß 3–4 cm nach hinten ziehen, sodass Füße und Schultern rechts vom Ziel zeigen.',
          '<strong>3. Normaler Schwung:</strong> Einfach entlang der eigenen Fußlinie schwingen.'
        ],
        posture: [
          '<strong>Rechte Schulter leicht zurück:</strong> Unterstützt die Schwungbahn von innen nach außen.',
          '<strong>Neutraler bis leicht starker Griff:</strong> 2,5 Knöchel der linken Hand sichtbar.',
          '<strong>Stabile Balance:</strong> Nicht nach rechts kippen, sondern sauber auf das linke Bein rotieren.'
        ],
        swing: [
          '<strong>Entlang der Körperlinie schwingen:</strong> Nicht versuchen, den Ball mit den Händen nach links zu drehen.',
          '<strong>Schläger von innen kommen lassen:</strong> Rechten Ellbogen im Abschwung nahe an der rechten Hüfte führen.',
          '<strong>Hohes Finish:</strong> Nach rechts-oben Richtung rechter Zielseite ausschwingen.'
        ],
        mistakes: [
          { title: 'Snap-Hook (Ball stürzt scharf nach links ab)', cause: 'Schlagfläche ist zum Ziel geschlossen UND die Handgelenke rollen zu stark.', fix: 'Schlagfläche beim Ansprechen wirklich auf das Ziel (nicht links davon) ausrichten.' },
          { title: 'Push (Ball fliegt gerade rechts am Ziel vorbei)', cause: 'Schlagfläche blieb parallel zur Körperlinie geöffnet.', fix: 'Unterarme im Durchschwung natürlich rotieren lassen.' }
        ],
        svgConfig: {
          clubType: 'driver', stanceWidth: 152, ballOffset: -36, teeHeight: 22,
          spineTiltDeg: 8, shaftLeanDeg: -2, attackAngle: 3.0, lowPointOffset: 26,
          showDivot: false, ballTrajectoryAngle: -13, alignmentOffset: 24,
          leftFootAngle: -15, rightFootAngle: 5, swingPathType: 'draw'
        }
      },
      {
        key: 'fade',
        label: 'Kontrollierter Fade (Links-nach-Rechts)',
        kpis: [
          { icon: 'turn_slight_right', label: 'Schwungbahn', value: 'Leicht außen-nach-innen (-3°)' },
          { icon: 'sports_golf', label: 'Schlagfläche', value: 'Offen zur Bahn (-1,5°)' },
          { icon: 'straighten', label: 'Körperlinie', value: 'Leicht links vom Ziel' },
          { icon: 'trending_up', label: 'Flugkurve', value: 'Start links → Kurve Ziel' }
        ],
        golferNote: 'Linker Fuß 3–4 cm zurückgezogen (offener Stand), Schlagfläche zeigt zum Ziel, höherer Ballflug mit weicher Landung.',
        topNote: 'Körperlinie zeigt links vom Ziel (außen-nach-innen Bahn), Schlagfläche zeigt zum Ziel → Ball kurvt sanft nach rechts.',
        sideNote: 'Der Fade erzeugt etwas mehr Backspin, fliegt höher und stoppt schneller auf harten Grüns.',
        setup: [
          '<strong>1. Schlagfläche zum Ziel:</strong> Schlägerblatt exakt auf das Endziel ausrichten.',
          '<strong>2. Stand öffnen:</strong> Linken Fuß 3–4 cm zurückziehen, Füße und Schultern zeigen leicht links vom Ziel.',
          '<strong>3. Ball 1 cm weiter vorne:</strong> Unterstützt die leicht offene Schwungbahn.'
        ],
        posture: [
          '<strong>Offene Schulterlinie:</strong> Parallel zur leicht links ausgerichteten Fußlinie.',
          '<strong>Festeres linkes Handgelenk:</strong> Verhindert das Überrollen der Schlagfläche im Treffmoment.',
          '<strong>Kompakte Haltung:</strong> Volle Kontrolle über die Schwungbahn.'
        ],
        swing: [
          '<strong>Entlang der offenen Fußlinie schwingen:</strong> Nach dem Treffmoment zieht der Schläger leicht nach links.',
          '<strong>Brustkorb durchrotieren:</strong> Nicht abstoppen, sonst wird aus dem Fade ein Slice.',
          '<strong>Kontrolliertes Finish:</strong> Etwas flacheres, kompakteres Finish auf der linken Seite.'
        ],
        mistakes: [
          { title: 'Aus dem Fade wird ein unkontrollierter Slice', cause: 'Schlagfläche wurde zusätzlich geöffnet oder Oberkörper stürzt nach vorne.', fix: 'Schlagfläche beim Ansprechen strikt auf das Ziel (nie rechts davon) ausrichten.' },
          { title: 'Pull (Ball fliegt gerade nach links)', cause: 'Schlagfläche war zur Körperlinie ausgerichtet statt zum Ziel.', fix: 'Immer zuerst das Schlägerblatt auf das Ziel stellen, erst danach die Füße öffnen.' }
        ],
        svgConfig: {
          clubType: 'driver', stanceWidth: 148, ballOffset: -44, teeHeight: 22,
          spineTiltDeg: 6, shaftLeanDeg: 0, attackAngle: 1.5, lowPointOffset: 18,
          showDivot: false, ballTrajectoryAngle: -15, alignmentOffset: -24,
          leftFootAngle: -25, rightFootAngle: 0, swingPathType: 'fade'
        }
      }
    ]
  }
];

/* ========================================================================
   COMPARATOR CLUBS DATA
   ======================================================================== */
const COMPARATOR_CLUBS = [
  {
    name: 'Driver (Holz 1)', shortName: 'Driver',
    ballPos: 'Innenseite linke Ferse', attack: '+4,5° (aufwärts)', angles: 'Spine Tilt +10° · Shaft -4°',
    launch: '13,5° (hoch)', spin: '2.350 rpm', carry: '215 m',
    stanceHalf: 82, ballX: 196, lowPointX: 242, teeH: 26, divot: false, launchDx: -165, launchDy: -78,
    tip: 'Hoch aufgeteer Ball wird nach dem tiefsten Punkt in der Aufwärtsbewegung getroffen.'
  },
  {
    name: 'Fairwayholz (Holz 3)', shortName: 'Holz 3',
    ballPos: '3 Bälle links der Mitte', attack: '-0,5° (flach streifend)', angles: 'Spine Tilt +5° · Shaft 0°',
    launch: '12,0° (mittel)', spin: '3.400 rpm', carry: '190 m',
    stanceHalf: 74, ballX: 218, lowPointX: 222, teeH: 6, divot: false, launchDx: -165, launchDy: -68,
    tip: 'Langer, flacher Schwungbogen fegt den Ball sauber vom Fairway ohne tiefes Divot.'
  },
  {
    name: 'Mittleres Eisen (Eisen 7)', shortName: 'Eisen 7',
    ballPos: 'Exakt Standmitte', attack: '-3,5° (abwärts)', angles: 'Spine Tilt +2° · Shaft +5°',
    launch: '16,3° (optimal)', spin: '7.000 rpm', carry: '145 m',
    stanceHalf: 66, ballX: 250, lowPointX: 226, teeH: 0, divot: true, launchDx: -160, launchDy: -88,
    tip: 'Erst der Ball, dann der Rasen: Der Tiefpunkt liegt 3–4 cm zielseitig vor dem Ball.'
  },
  {
    name: 'Pitching Wedge (PW)', shortName: 'Pitching W.',
    ballPos: 'Mitte bis 1 Ball rechts', attack: '-4,5° (knackig abwärts)', angles: 'Spine Tilt 0° · Shaft +7°',
    launch: '24,0° (hoch)', spin: '9.200 rpm', carry: '112 m',
    stanceHalf: 58, ballX: 258, lowPointX: 228, teeH: 0, divot: true, launchDx: -145, launchDy: -108,
    tip: 'Kompakter Stand mit 60 % Startgewicht links für maximale Distanz- und Spin-Kontrolle.'
  },
  {
    name: 'Sand Wedge (56°)', shortName: 'Sand Wedge',
    ballPos: 'Rechts (Chip) / Mitte (Pitch)', attack: '-5,5° (mit Bounce)', angles: 'Spine Tilt -2° · Shaft +6°',
    launch: '30,5° (sehr hoch)', spin: '10.400 rpm', carry: '82 m',
    stanceHalf: 50, ballX: 266, lowPointX: 236, teeH: 0, divot: true, launchDx: -130, launchDy: -124,
    tip: 'Die breite Sohle (Bounce) gleitet über den Rasen, während der Brustkorb zum Ziel dreht.'
  }
];
