/* Golf Pocket Trainer – Inhaltsdaten: Platz-Drills für die Trainingsrunde (v4.220.0).
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar.
   type 'score': die App wertet aus den normalen Eingaben aus (Score, Putts, Fairway).
   type 'rule':  du spielst mit einer Regel und bestätigst am Ende des Blocks, ob du sie eingehalten hast.
   needs: Eingaben, ohne die sich die Aufgabe nicht auswerten lässt. */

const COURSE_DRILLS = [
  {
    id: 'hcp', type: 'score', icon: 'balance', area: 'Score',
    title: 'Gegen dein Handicap',
    how: 'Spiel diese Löcher netto mindestens Par – mit deinen Vorgabeschlägen. Jeder Schlag zählt.'
  },
  {
    id: 'nodouble', type: 'score', icon: 'shield', area: 'Score',
    title: 'Bogey-Bremse',
    how: 'Kein Doppelbogey. Nach einem Fehler sicher zurück ins Spiel statt den Rettungsschlag zu wagen.'
  },
  {
    id: 'par', type: 'score', icon: 'flag', area: 'Score',
    title: 'Par-Jagd',
    how: 'Hol dir Pars. Spiel jedes Loch mit einem Plan, der ein Par möglich macht.'
  },
  {
    id: 'no3putt', type: 'score', icon: 'adjust', area: 'Putten', needs: ['p'],
    title: 'Kein 3-Putt',
    how: 'Höchstens zwei Putts pro Loch. Beim ersten Putt zählt das Tempo – lass ihn nah ans Loch rollen.'
  },
  {
    id: 'fairway', type: 'score', icon: 'straighten', area: 'Abschlag', needs: ['fw'], minPar: 4,
    title: 'Fairway-Serie',
    how: 'Triff die Fairways der Par 4 und Par 5. Lieber kürzer und gerade als lang im Rough.'
  },
  {
    id: 'gir', type: 'score', icon: 'golf_course', area: 'Annäherung', needs: ['p'],
    title: 'Grün-Treffer',
    how: 'Mindestens ein Grün in Regulation (Par 3 mit dem 1., Par 4 mit dem 2., Par 5 mit dem 3. Schlag).'
  },
  {
    id: 'irons', type: 'rule', icon: 'sports_golf', area: 'Abschlag',
    title: 'Nur Eisen',
    how: 'Kein Holz und kein Hybrid – auch nicht vom Abschlag. Die Länge kommt aus sauberem Treffen.'
  },
  {
    id: 'oneclub', type: 'rule', icon: 'looks_one', area: 'Kreativität',
    title: 'Ein Schläger plus Putter',
    how: 'Wähl ein Eisen (z. B. Eisen 7) und spiel damit alles bis aufs Grün. Schwunglänge und Ballposition statt Schlägerwahl.'
  },
  {
    id: 'center', type: 'rule', icon: 'center_focus_strong', area: 'Strategie',
    title: 'Immer Grünmitte',
    how: 'Nie auf die Fahne zielen – immer auf die Mitte des Grüns. Schau, wie viele Grüns du so triffst.'
  },
  {
    id: 'bump', type: 'rule', icon: 'trending_flat', area: 'Kurzspiel',
    title: 'Bump & Run',
    how: 'Rund ums Grün nur flach: Ball früh aufs Grün bringen und rollen lassen, kein hoher Pitch.'
  },
  {
    id: 'safetee', type: 'rule', icon: 'verified_user', area: 'Abschlag',
    title: 'Sicher vom Abschlag',
    how: 'Schlag mit dem Schläger ab, mit dem du sicher im Fairway landest – nicht automatisch mit dem Driver.'
  },
  {
    id: 'routine', type: 'rule', icon: 'psychology', area: 'Kopf',
    title: 'Volle Routine',
    how: 'Vor jedem Schlag deine komplette Pre-Shot-Routine – auch beim kurzen Putt.'
  }
];
