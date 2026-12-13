/* Golf Pocket Trainer – Inhaltsdaten: mental.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

/* ========================================================================
   MENTAL TEE-BOX QUOTES (10S AUTO-ROTATION)
   ======================================================================== */
const MENTAL_QUOTES = [
  { text: '„Golf wird auf einem Platz gespielt, der 15 Zentimeter breit ist – dem Raum zwischen deinen Ohren.“', author: 'Bobby Jones' },
  { text: '„Der wichtigste Schlag im Golf ist immer der nächste.“', author: 'Ben Hogan' },
  { text: '„Erfolg im Golf hängt weniger von der Stärke deines Körpers ab als von der Stärke deines Geistes und Charakters.“', author: 'Arnold Palmer' },
  { text: '„Ein klarer Plan mit 100 % Überzeugung schlägt einen perfekten Plan mit Zweifeln.“', author: 'Golf-Weisheit' },
  { text: '„Akzeptiere den guten Schlag, akzeptiere den schlechten Schlag – und geh einfach weiter zum Ball.“', author: 'Golf-Weisheit' },
  { text: '„Spiele den Schwung, den du heute hast – nicht den, den du gestern auf der Range hattest.“', author: 'Golf-Weisheit' },
  { text: '„Ein Fehlschlag kostet einen Schlag. Ein Ärger darüber kostet oft drei.“', author: 'Golf-Weisheit' },
  { text: '„Ziel klein wählen, Fehler klein halten: Nimm dir einen Baumwipfel vor, nicht das ganze Fairway.“', author: 'Golf-Weisheit' },
  { text: '„Die Fahne ist eine Einladung, keine Pflicht. Die Grünmitte ist nie ein schlechter Plan.“', author: 'Golf-Weisheit' },
  { text: '„Übe mit Absicht: 30 Bälle mit Ziel und Routine bringen mehr als 100 Bälle ohne Plan.“', author: 'Trainer-Tipp' },
  { text: '„Tempo vor Kraft. Ein Schwung im Gleichgewicht ist fast immer der längere.“', author: 'Trainer-Tipp' },
  { text: '„Ausatmen, Ziel anschauen, schwingen. Mehr braucht es über dem Ball nicht.“', author: 'Trainer-Tipp' },
  { text: '„Du musst nicht perfekt spielen, um gut zu scoren. Du musst nur deine Fehler klein halten.“', author: 'Golf-Weisheit' },
  { text: '„Der Bogey ist nicht dein Feind – der Doppelbogey ist es.“', author: 'Golf-Weisheit' },
  { text: '„Lies das Grün mit den Füßen, entscheide mit dem Kopf, putte mit Vertrauen.“', author: 'Trainer-Tipp' },
  { text: '„Jeder Putt ist gerade – nur der Startpunkt ist nicht immer das Loch.“', author: 'Golf-Weisheit' },
  { text: '„Kurzes Spiel ist Gefühl, und Gefühl entsteht nur durch Wiederholung.“', author: 'Trainer-Tipp' },
  { text: '„Wer aus dem Rough auf Sicherheit spielt, spart mehr Schläge als jeder Heldenschlag gewinnt.“', author: 'Golf-Weisheit' },
  { text: '„Bleib im Moment: Das vorige Loch ist vorbei, das nächste hat noch nicht begonnen.“', author: 'Golf-Weisheit' },
  { text: '„Routine ist dein Anker, wenn der Puls steigt. Gleicher Ablauf, gleiche Zeit, jeder Schlag.“', author: 'Trainer-Tipp' },
  { text: '„Ein guter Tag auf dem Platz beginnt mit einem ehrlichen Warm-up, nicht mit dem Driver.“', author: 'Trainer-Tipp' },
  { text: '„Fortschritt im Golf ist leise: ein Putt weniger hier, ein Fairway mehr dort.“', author: 'Golf-Weisheit' },
  { text: '„Spiele gegen den Platz, nicht gegen deine Flightpartner.“', author: 'Golf-Weisheit' },
  { text: '„Ein schlechter Schlag sagt nichts über den nächsten. Du entscheidest neu.“', author: 'Golf-Weisheit' },
  { text: '„Finish halten! Wer im Gleichgewicht endet, hat meist auch gut getroffen.“', author: 'Trainer-Tipp' },
  { text: '„Lieber ein Schläger mehr und locker schwingen, als ein Schläger zu wenig und pressen.“', author: 'Trainer-Tipp' },
  { text: '„Vertraue dem Schwung, den du trainiert hast. Auf dem Platz wird gespielt, nicht repariert.“', author: 'Golf-Weisheit' },
  { text: '„Lächle nach einem schlechten Schlag – dein Körper entspannt sich, dein nächster Schwung dankt es dir.“', author: 'Golf-Weisheit' },
  { text: '„Konstanz schlägt Glanzlicht: Zehn ordentliche Schläge sind mehr wert als ein spektakulärer.“', author: 'Golf-Weisheit' },
  { text: '„Heute ein bisschen besser als gestern – das ist der ganze Trainingsplan.“', author: 'Trainer-Tipp' }
];

/* ========================================================================
   10-POINT DRIVING RANGE CHECKLIST
   ======================================================================== */
// Frühere Range-Checkliste (bis v4.149.0): bleibt nur, damit alte Einträge, XP und das Abzeichen erhalten bleiben.
// Ihr Kern lebt im Setup-Check (SETUP_CHECK_ITEMS in data/warmups.js) weiter.
const CHECKLIST_ITEMS = [
  { id: 'chk-1', cat: 'Aufwärmen', text: '5 Min. dynamische Mobilisation (Brustwirbelsäule, Hüfte, Schultern) vor dem ersten Ball.' },
  { id: 'chk-2', cat: 'Griff-Check', text: 'Neutraler 2-Knöchel-Griff der linken Hand & lockerer Griffdruck (4 von 10) geprüft.' },
  { id: 'chk-3', cat: 'Ausrichtung', text: '2 Alignment-Sticks als Eisenbahnschienen (parallel zur Ball-Ziel-Linie & als Fußlinie) ausgelegt.' },
  { id: 'chk-4', cat: 'Kurzspiel Start', text: 'Erste 10 Bälle mit Pitching Wedge & Sand Wedge auf 30–60 m zum Rhythmus-Aufbau geschlagen.' },
  { id: 'chk-5', cat: 'Eisenschläge', text: 'Ball-Boden-Kontakt geprüft: Tiefpunkt (Low Point) liegt zielseitig vor dem Ball.' },
  { id: 'chk-6', cat: 'Driver Setup', text: 'Ball an Innenseite linke Ferse, Spine Tilt (+10°) und Aufwärtswinkel geprüft.' },
  { id: 'chk-7', cat: 'Wedge-Matrix', text: 'Mindestens 3 feste Distanzen (z. B. 40 m, 60 m, 80 m) mit dem Uhren-System kalibriert.' },
  { id: 'chk-8', cat: 'Pre-Shot-Routine', text: 'Die letzten 5 Range-Bälle mit kompletter Routine & Zielwechsel wie auf dem Platz gespielt.' },
  { id: 'chk-9', cat: 'Putten (Startlinie)', text: '10 Putts aus 1,5 m durch ein Tee-Tor gelocht.' },
  { id: 'chk-10', cat: 'Putten (Tempo)', text: 'Lag-Putts über 8–12 m innerhalb eines 1-Meter-Kreises ums Loch gestoppt.' }
];
