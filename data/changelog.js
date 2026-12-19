/* Golf Pocket Trainer – Inhaltsdaten: changelog.
   Klassisches Skript, wird vor js/app.js geladen; die Konstanten sind dort global verfügbar. */

const CHANGELOG_ENTRIES = [
  {
    version: 'v4.243.0',
    date: 'Aktuell',
    title: 'Golffreunde schauen live zu – und feiern Birdies',
    latest: true,
    notes: [
      'Neu beim Start einer Runde: „Alle Golffreunde dürfen zuschauen“. Dann sehen auch Freunde, die nicht mitspielen, deine Runde live unter Spielen → Runde – mit Scorekarte, Wertung und Spielform. Geht auch, wenn du allein spielst.',
      'Spielst du ein Birdie (oder besser), bekommen deine Zuschauer einen Hinweis und können es mit 👏 feiern. Du siehst in der Loch-Eingabe, wer gefeiert hat.',
      'Der Schalter ist standardmäßig aus. Mitspieler im Flight sehen die Runde wie bisher über „Live-Scoring“.'
    ]
  },
  {
    version: 'v4.242.0',
    date: 'Vorherige Version',
    title: 'Kudos für Runden deiner Golffreunde',
    latest: false,
    notes: [
      'Tippe eine Runde eines Golffreundes auf (unter Golffreunde oder im Verlauf) und feiere sie mit „👏 Kudos“. Nochmal tippen nimmt es zurück.',
      'Feiert ein Freund deine Runde, bekommst du einen Hinweis. In der Runde steht, wer sie feiert, in der Rundenliste die Anzahl 👏.',
      'Geht nur zwischen bestätigten Freunden, die beide „Runden mit Freunden teilen“ eingeschaltet haben. Gespeichert wird nur, wer wem für welche Runde Kudos gegeben hat.'
    ]
  },
  {
    version: 'v4.241.0',
    date: 'Ältere Version',
    title: 'Live-Scoring nachgeschärft',
    latest: false,
    notes: [
      'Nach dem Ende einer Live-Runde steht unter Spielen → Runde „Mit deiner Runde zusammenführen“ bzw. „Runde übernehmen“ – du musst nicht mehr unter Golffreunde suchen.',
      'Nur das Handy, auf dem die Live-Runde gestartet wurde, lädt hoch. Ein zweites eigenes Gerät mit älterem Stand überschreibt den Live-Stand nicht mehr.',
      'Zusammengeführt wird nur bei gleicher Lochzahl. Läuft deine eigene Runde noch, sagt die App, dass du sie zuerst beenden musst.',
      'Der Live-Stand in deiner eigenen Loch-Eingabe ist beim ersten Mal aufgeklappt.'
    ]
  },
  {
    version: 'v4.240.0',
    date: 'Ältere Version',
    title: 'Live-Scoring mit Golffreunden',
    latest: false,
    notes: [
      'Spielst du mit verbundenen Golffreunden, können sie deine Scorekarte live mitverfolgen: Schläge je Loch, Wertung und den Zwischenstand der Spielform. Du zählst für den ganzen Flight.',
      'Eingeschaltet wird es beim Start der Runde unter den Mitspielern („Live-Scoring“). Ohne Netz wird der Stand nachgeschickt, sobald wieder Netz da ist.',
      'Deine Golffreunde finden die Live-Runde unter Runden. Laufen sie mit einer eigenen Runde, steht der Live-Stand aufklappbar in ihrer Loch-Eingabe.',
      'Wer seine eigene Runde mittrackt (mit Putts, Fairways, GPS), führt sie am Schluss mit deiner zusammen: Die Details bleiben, Schläge, Mitspieler und Spielformen kommen vom Zähler.',
      'Hochgeladen werden nur Platz, Pars, Vorgaben, Schläge und Spielformen – keine Putts, kein GPS. Nach 3 Tagen ist die Live-Runde wieder gelöscht.'
    ]
  },
  {
    version: 'v4.239.0',
    date: 'Ältere Version',
    title: 'Alte Warm-up-Seite entfernt',
    latest: false,
    notes: [
      'Die frühere Warm-up-Seite mit eigenem Countdown, Zeitstrahl und Phasen-Checkliste ist weg – Aufwärmen läuft nur noch als Training im Start-Fenster.',
      'Der Setup-Check vor dem ersten Ball (Griff, Ausrichtung, Ballposition, Routine) steht jetzt im Aufwärm-Fenster.',
      'Die Knöpfe „Runde gespielt? 9 / 18 Loch eintragen“, die es nur auf der alten Seite gab, entfallen. Runden trägst du über die Scorekarte ein.'
    ]
  },
  {
    version: 'v4.238.0',
    date: 'Ältere Version',
    title: 'Aufwärmen wie ein Training',
    latest: false,
    notes: [
      'Aufwärmen öffnet jetzt dasselbe Start-Fenster wie ein Drill: Ablauf mit allen Phasen und Minuten, Dauer 5, 15 oder 45 Min. wählbar, grüner Start-Knopf mit XP.',
      'Nach dem Start läuft der Trainings-Timer unten mit – mit Pause und Stopp, der Bildschirm bleibt an. Die aktuelle Phase ist hervorgehoben, beim Phasenwechsel gibt es Ton und Vibration.',
      'Abschließen mit „Aufwärmen abschließen“ oder von selbst, wenn die Zeit um ist. Im Verlauf steht ein Eintrag mit der gemessenen Zeit statt einem je Phase.',
      'Schon aufgewärmt? „Nur eintragen“ hakt es ohne Timer ab.'
    ]
  },
  {
    version: 'v4.237.0',
    date: 'Ältere Version',
    title: 'Farb-Themes statt Hauptfarbe',
    latest: false,
    notes: [
      'Unter Menü ⋮ → Einstellungen → „Farbe & Design“ gibt es jetzt vier fertige Themes: Fairway (Grün & Bunkersand), Links (warm, Moos & Gold), Küste (Petrol & Meeresgrün) und Graphit (schlicht, Grau & Bernstein).',
      'Jedes Theme stimmt alle Farben aufeinander ab – Flächen, Karten, Kopfbereiche, Knöpfe und Skizzen – und hat eine eigene helle und dunkle Fassung.',
      'Wer bisher eine Hauptfarbe gewählt hatte, landet im passenden Theme: Ozean und Lagune werden Küste, Graphit bleibt Graphit, die übrigen Farben werden Fairway.',
      'Das Profil-Symbol in der Standardfarbe passt sich dem Theme an.'
    ]
  },
  {
    version: 'v4.236.0',
    date: 'Ältere Version',
    title: 'Golfer mit schwarzer Kappe ist zurück',
    latest: false,
    notes: [
      'Der Golfer mit schwarzer Kappe und blauem Polo ist wieder da, jetzt ohne Markenlogo. Wer ihn gewählt hatte, sieht wieder sein eigenes Bild.',
      'Damit stehen 44 gezeichnete Golfer zur Auswahl.'
    ]
  },
  {
    version: 'v4.235.0',
    date: 'Ältere Version',
    title: '20 neue Golfer-Avatare',
    latest: false,
    notes: [
      'Beim Profilbild, beim Coach und bei Golffreunden stehen jetzt 43 gezeichnete Golfer zur Auswahl, 20 davon neu: mit Visor, Sonnenbrille, Brille, Bart und in vielen Farben.',
      'Ein Golfer mit Markenlogo auf der Kappe ist raus. Wer ihn gewählt hatte, sieht jetzt automatisch einen ähnlichen Golfer.',
      'Der Golfer mit Navy-Kappe und weißem Polo trägt keine Markenlogos mehr.'
    ]
  },
  {
    version: 'v4.234.0',
    date: 'Ältere Version',
    title: 'Farben korrigiert und aufgeräumt',
    latest: false,
    notes: [
      'Der laufende Metronom-Knopf zeigt wieder weiße Schrift auf Rot statt dunkler Schrift.',
      'Fehlermeldungen bei Konto und Saison-Cup sind im Dunkelmodus besser lesbar, der Vergleichs-Schläger im Komparator ist im Dunkelmodus gut zu sehen.',
      'Gut, schwach und Fokus haben jetzt überall dieselben Farben: in der Statistik, beim Coach und auf der Scorekarte.',
      'Im Dunkelmodus sind Warnhinweise beim Coach kein heller Fleck mehr.',
      'Zwischenstand-Tafel, Schläger-Balken und Challenge-Farbe im Kalender folgen jetzt der gewählten Hauptfarbe, auch im Dunkelmodus.',
      'Hinter den Kulissen: Die Farben der App stehen an einer Stelle – die Grundlage für fertige Farb-Themes.'
    ]
  },
  {
    version: 'v4.233.0',
    date: 'Ältere Version',
    title: 'Abschlag aufs Logo',
    latest: false,
    notes: [
      'Tipp oben links auf das Logo mit Tee und Ball: Der Ball fliegt vom Tee, dazu kommt eine zufällige Drive-Weite. Dein weitester Drive wird als Rekord gespeichert.',
      'Ab und zu geht einer daneben, getoppt oder als Slice. Ganz selten gelingt ein Monster-Drive.',
      'Kleines Geheimnis: Wer das Logo fünfmal schnell hintereinander antippt, wird überrascht.'
    ]
  },
  {
    version: 'v4.232.0',
    date: 'Ältere Version',
    title: 'Neue Runde aufgeräumt',
    latest: false,
    notes: [
      'Mitspieler stehen als kompakte Zeile mit Bild, HCP, Abschlag und Vorgabe – nicht mehr doppelt als Chip und Eingabefelder. Antippen des Namens öffnet die Felder zum Ändern.',
      'Netto/Brutto und „Zählt im Cup“ stehen in einer Zeile, ohne zusätzliche Erklärtexte.',
      'Art der Runde und Titel sind zugeklappt – die App wählt die Art meist selbst. Die Zeile zeigt, was gerade gilt.'
    ]
  },
  {
    version: 'v4.231.0',
    date: 'Ältere Version',
    title: 'Auf einen Blick: wann die Einheit dran ist',
    latest: false,
    notes: [
      'Über jeder Challenge-Einheit steht jetzt groß, wann sie dran ist: „Heute“, „Morgen“, „Übermorgen“ oder „In 5 Tagen“, darunter Wochentag und Datum.',
      'Verpasste Einheiten zeigen „Seit 3 Tagen offen“, erledigte „Gestern erledigt“.'
    ]
  },
  {
    version: 'v4.230.0',
    date: 'Ältere Version',
    title: '12 neue Drills für bisher dünne Bereiche',
    latest: false,
    notes: [
      'Platz & Kopf: Atem-Reset vor dem Schlag und Spielplan für deinen Heimatplatz (zuhause), Ansage-Spiel ums Grün (Übungsgrün).',
      'Annäherung: Hybrid vom Boden, Fairwayholz-Tee-Leiter und Hanglagen mit Ball über und unter den Füßen.',
      'Kurzspiel: Pitch aus dem Rough, Lob über ein Hindernis und der lange Bunkerschlag über 20 bis 30 Meter.',
      'Putten: Break lesen mit der Falllinie und Bergab-Putts auf schnellem Grün.',
      'Abschlag zuhause: Driver-Setup vor dem Spiegel.',
      'Jeder neue Drill hat ein deutschsprachiges Video. Die Drills kommen auch im spontanen Training und in passenden Challenges vor.',
      'Der Abschluss-Drucktest im spontanen Training passt jetzt immer zum gewählten Ort.'
    ]
  },
  {
    version: 'v4.229.0',
    date: 'Ältere Version',
    title: 'Neuer Putt-Rhythmus-Test mit Metronom',
    latest: false,
    notes: [
      'Neu: Putt-Rhythmus-Test – 10 Putts aus 2 m im Takt des eingebauten Metronoms, Rückschwung auf den Klick, Treffen auf den hohen Ton.',
      'Er kommt in Challenges mit Putten zuhause als zweiter Eingangs- und Abschlusstest dazu, wenn die Einheit mindestens 30 Minuten dauert.',
      'Das Tempo ist fest auf 75 Schläge pro Minute, damit du Anfang und Ende vergleichen kannst.'
    ]
  },
  {
    version: 'v4.228.0',
    date: 'Ältere Version',
    title: 'Metronom auch beim Rhythmus-Test',
    latest: false,
    notes: [
      'Der Rhythmus-Test (Eingangs- und Abschlusstest bei „Fairway treffen“ zuhause) hat jetzt das eingebaute Metronom im 3:1-Takt.',
      'Das Tempo ist fest auf 76 Schläge pro Minute, damit Eingangs- und Abschlusstest vergleichbar sind.',
      'Die Metronom-App steht beim Test nicht mehr im Material.'
    ]
  },
  {
    version: 'v4.227.0',
    date: 'Ältere Version',
    title: 'Eingebautes Metronom, alle Übungen gut lesbar',
    latest: false,
    notes: [
      'Neu: eingebautes Metronom bei „Schwungrhythmus 3:1“ und „Putt-Rhythmus im Takt“ – direkt in der Übung starten, keine eigene App mehr nötig.',
      'Beim 3:1-Schwung klickt es dreimal für den Rückschwung, der hohe Ton ist der Treffmoment, danach bleibt es 4 Schläge still, damit du das Finish hältst. Die Anzeige zeigt mit, wo du im Takt bist.',
      'Das Tempo stellst du mit − und + ein, die App merkt es sich je Übung. Das Metronom hört auf, wenn du die Übung abhakst oder schließt.',
      'Auch die Übungen unter „Danach“ und die erledigten stehen in größerer Schrift: Titel, Zeit und Details.',
      'Tippst du eine spätere Übung an, ist die Beschreibung so groß wie bei der aktuellen.',
      'Größere Abhak-Kreise und ein größerer Knopf für die erledigten Übungen.'
    ]
  },
  {
    version: 'v4.226.0',
    date: 'Ältere Version',
    title: 'Aktuelle Übung gut lesbar am Platz',
    latest: false,
    notes: [
      'Die Übung, die gerade dran ist, steht in deutlich größerer Schrift: Titel, Schritte, Material und Ziel.',
      'Sie nutzt die ganze Breite: Die Zeitspalte links fällt bei der aktuellen Übung weg, der Abhak-Kreis sitzt in der Ecke.',
      'Größerer „Erledigt“-Knopf. Gilt für Challenge-Einheiten und das spontane Training.'
    ]
  },
  {
    version: 'v4.225.0',
    date: 'Ältere Version',
    title: 'Challenge-Einheit: weniger scrollen beim Training',
    latest: false,
    notes: [
      'Läuft eine Einheit, steht die aktuelle Übung gleich oben: Challenge-Kopf und Kalender treten zurück, bis die Einheit fertig oder gestoppt ist.',
      'Der Kopf der Einheit ist kurz – nur Einheit, Tag und Titel. Prinzipien und „Das brauchst du heute“ stehen weiter unten.',
      'Fortschritt in einer Zeile. Die Zeit siehst du in der Leiste unten, sie steht nicht mehr doppelt in der Karte.',
      'Nach „Erledigt – nächste Übung“ rutscht die nächste Übung nicht mehr unter die Kopfzeile.'
    ]
  },
  {
    version: 'v4.224.0',
    date: 'Ältere Version',
    title: 'Platz-Drills aufgeräumt',
    latest: false,
    notes: [
      'Die Platz-Aufgaben unter Training → Drills stehen jetzt in zwei kompakten Listen statt in 12 großen Karten. Ein Tipp auf eine Aufgabe klappt die Beschreibung auf, das Lesezeichen merkt sie vor.',
      'Die Aufgaben-Karte in der Runde ist kürzer: Die Beschreibung steht nur am ersten Loch des Blocks, darunter Stand und Ziel in zwei Zeilen.',
      'Im Trainingsplan fallen die Zähler neben den Aufgaben weg, und die Hinweistexte sind kürzer.'
    ]
  },
  {
    version: 'v4.223.0',
    date: 'Ältere Version',
    title: 'Platz-Drills: Coach, Verlauf und XP',
    latest: false,
    notes: [
      'Unter Training → Drills gibt es den Ort „Platz“: alle 12 Aufgaben für die Trainingsrunde, mit Beschreibung und deinem Verlauf pro Aufgabe.',
      'Aufgaben kannst du vormerken – sie kommen in deiner nächsten Trainingsrunde zuerst dran.',
      'Coach-Vorschlag: Der Trainingsplan nimmt Aufgaben zu deinen Schwächen, zum Beispiel „Kein 3-Putt“, wenn du beim Putten am meisten verlierst.',
      'Im Plan und während der Runde siehst du, wie oft du eine Aufgabe schon geschafft hast.',
      'Jede geschaffte Aufgabe bringt 15 XP.'
    ]
  },
  {
    version: 'v4.222.0',
    date: 'Ältere Version',
    title: 'Trainingsrunde mit Aufgaben',
    latest: false,
    notes: [
      'Eine Trainingsrunde kann jetzt einen Trainingsplan haben: je 3 Löcher eine Aufgabe – 6 bei 18 Loch, 3 bei 9 Loch.',
      'Ziele wie „Gegen dein Handicap“, „Bogey-Bremse“, „Par-Jagd“, „Kein 3-Putt“, „Fairway-Serie“ und „Grün-Treffer“ wertet die App selbst aus deinen Eingaben aus.',
      'Regeln wie „Nur Eisen“, „Ein Schläger plus Putter“, „Immer Grünmitte“, „Bump & Run“, „Sicher vom Abschlag“ und „Volle Routine“ spielst du – am Ende des Blocks tippst du, ob du sie eingehalten hast.',
      'Beim Start mischt die App einen Plan, abwechselnd Ziel und Regel. Du kannst jede Aufgabe ändern, neu mischen oder ohne Aufgaben spielen.',
      'Während der Runde steht die aktuelle Aufgabe über der Loch-Eingabe, mit Stand und Ergebnis. In der Runde siehst du danach, wie viele Aufgaben du geschafft hast.'
    ]
  },
  {
    version: 'v4.221.0',
    date: 'Ältere Version',
    title: 'Einstellungen der Runde aufgeräumt',
    latest: false,
    notes: [
      'Unter „Einstellungen“ in der laufenden Runde stehen Art der Runde, Spielform und Cup jetzt in einem Feld mit drei Abschnitten statt in einzelnen Karten mit großen Überschriften.',
      'Jede Spielform ist eine Zeile mit Symbol, Löchern und Stand – darunter Ändern, Beenden, Fortsetzen oder Löschen.',
      'Der Titel ist eingeklappt, bis du „Titel hinzufügen“ antippst – auch bei beendeten Runden.',
      'Die Einstellungen bleiben offen, wenn du darin etwas antippst – vorher klappten sie nach jeder Wahl wieder zu.'
    ]
  },
  {
    version: 'v4.220.0',
    date: 'Ältere Version',
    title: 'Neue Runde aufgeräumt',
    latest: false,
    notes: [
      'Das Formular für eine neue Runde ist in drei klare Blöcke geteilt: Platz und Abschlag, Mitspieler, Art der Runde.',
      'Unter Abschlag und Handicap stehen nur noch die Kennzahlen (Par, Länge, CR, Slope) – die Spielvorgabe als kleines Schild daneben.',
      'Die Art der Runde wählst du in einer Zeile mit fünf Kacheln. Den Titel blendest du mit „Titel hinzufügen“ ein, wenn du einen brauchst.'
    ]
  },
  {
    version: 'v4.219.0',
    date: 'Ältere Version',
    title: 'Art der Runde und eigener Titel',
    latest: false,
    notes: [
      'Jede Runde hat jetzt eine Art: Freie Runde, Turnierrunde, Cup-Runde, Spaßrunde oder Trainingsrunde – dazu auf Wunsch einen eigenen Titel wie „Clubmeisterschaft Tag 2“.',
      'Die App wählt die Art selbst: Steht im Kalender an dem Tag ein Turnier, ist es eine Turnierrunde, zählt die Runde in einem Cup, eine Cup-Runde, sonst eine Freie Runde. Du kannst sie beim Start, während der Runde (Einstellungen) und danach in der Runde ändern.',
      'Die Trainingsrunde wählst nur du – sie zählt nicht in Statistik, Coach und Handicap-Prognose. Serie und XP zählen weiter. Ob sie im Cup zählt, stellst du wie bisher unter „Zählt im Cup“ ein.',
      'In der Liste deiner Runden steht die Art als kleines Schild, mit Titel daneben.'
    ]
  },
  {
    version: 'v4.218.0',
    date: 'Ältere Version',
    title: 'Gespielte Löcher auf einen Blick',
    latest: false,
    notes: [
      'In der Loch-Auswahl unter der Eingabe sind gespielte Löcher jetzt gefüllt und zeigen Lochnummer und Score – markiert wie in der Scorekarte: Kreis für Birdie, Doppelkreis für Eagle, Quadrat für Bogey, rotes Doppelquadrat für Doppelbogey und mehr.',
      'Noch offene Löcher sind blass mit gestricheltem Rand, so siehst du sofort, was noch fehlt.'
    ]
  },
  {
    version: 'v4.217.0',
    date: 'Ältere Version',
    title: 'GPS als Schalter, Fremddaten einbinden',
    latest: false,
    notes: [
      'GPS auf der Runde ist ab jetzt aus: Ohne hinterlegte Platzdaten musst du jedes Grün erst selbst einmessen, bevor die Entfernungen etwas bringen.',
      'Wer es trotzdem nutzen will, schaltet es unter Menü ⋮ → Einstellungen → Runde → „GPS auf der Runde“ ein. Dann sind Entfernung zum Grün, Einmessen, Schläge tracken und der automatische Lochwechsel wie bisher in der Loch-Eingabe.',
      'Bereits eingemessene Grüns, Hindernisse und getrackte Schläge bleiben gespeichert.',
      'Daten & Backup: „Runden importieren“ heißt jetzt „Fremddaten einbinden“ → „Runden aus anderen Apps“. Dort steht, welche Apps gehen – aktuell Garmin und Hole19.'
    ]
  },
  {
    version: 'v4.216.0',
    date: 'Ältere Version',
    title: 'Profil und Cups aufgeräumt',
    latest: false,
    notes: [
      'Profil: „Angaben bearbeiten“ steht direkt unter deiner Profilkarte und ist zugeklappt. Das Profilbild wählst du jetzt dort mit – ein Tipp aufs Bild oben springt hin. Ohne Namen zeigt die Karte „Name eintragen“ statt eines Hinweistexts.',
      'Der Hinweis zum Speicherort und „Profil löschen“ stehen jetzt in den Angaben, die Konto-Zeile kommt ohne „An/Aus“-Schild aus.',
      'Cups: Die Tabelle der Jahreswertung ist zu Beginn zugeklappt, weil Platz und Podest schon oben stehen. Die Duelle stehen nur noch in der Bilanz mit deinen Golffreunden, die Einladung zum gemeinsamen Cup ganz unten.',
      'Bei Punktgleichheit hinter Platz 1 steht jetzt „Punktgleich mit Platz 1“ statt „Noch 0 Punkte bis Platz 1“.'
    ]
  },
  {
    version: 'v4.215.0',
    date: 'Ältere Version',
    title: 'Garmin-Runden direkt ins Konto',
    latest: false,
    notes: [
      'Das Garmin-Programm am Computer kann deine Runden jetzt direkt in dein Konto laden – ohne Datei, die du aufs Handy schicken musst.',
      'Die App übernimmt sie beim nächsten Öffnen von selbst, wie beim Import: keine doppelten Runden, deine eigenen Einträge bleiben.',
      'Das klappt für jeden mit Konto, auch für Golffreunde: Jeder lässt das Programm mit der eigenen Garmin-Anmeldung und dem eigenen Konto laufen.'
    ]
  },
  {
    version: 'v4.214.0',
    date: 'Ältere Version',
    title: 'Kalender aufgeräumt',
    latest: false,
    notes: [
      'Die Legende unter dem Monat zeigt nur noch die Arten, die in diesem Monat vorkommen – ohne Termine gar keine.',
      'An einem Termin stehen nur die wichtigsten Knöpfe (z. B. Tagestraining, Vorbereiten, Erledigt). Ändern, In Handy-Kalender und Löschen findest du hinter „…“.',
      'Runden und Turniere ohne Vorbereitung stehen nicht mehr doppelt unter „Pläne“ und „Demnächst“: „Demnächst“ zeigt jetzt „Noch nicht vorbereitet“ am Termin.',
      '„Demnächst“ lässt den gewählten Tag weg, weil er schon darüber steht, und verschwindet, wenn nichts ansteht.',
      'Der Challenge-Vorschlag im Kalender ist kompakter, ohne Bild und Themen-Zeile.'
    ]
  },
  {
    version: 'v4.213.0',
    date: 'Ältere Version',
    title: 'Neu: Was die App kann',
    latest: false,
    notes: [
      'Unter Menü → Einstellungen → Hilfe gibt es „Was die App kann“: eine kurze Vorstellung für alle, die neu dabei sind.',
      'Oben steht der Kreislauf aus Spielen, Auswerten, Coach und Training, darunter je Bereich der Nutzen in einem Satz, drei Stichpunkte und ein Knopf, der dich direkt dorthin bringt.',
      'Am Ende: was mit deinen Daten passiert, und die App-Tour zum nochmal Ansehen.'
    ]
  },
  {
    version: 'v4.212.0',
    date: 'Ältere Version',
    title: 'Runden importieren unter Daten & Backup',
    latest: false,
    notes: [
      '„Runden importieren“ (z. B. von Garmin) steht jetzt unter Menü → Einstellungen → Daten & Backup, direkt beim Backup – samt Anleitung für Garmin-Runden.',
      'Unter deinen gespielten Runden steht nur noch, wo sie gespeichert sind. Solange du noch keine Runde hast, findest du dort den Hinweis „Runden von Garmin? Importieren“.'
    ]
  },
  {
    version: 'v4.211.0',
    date: 'Ältere Version',
    title: 'Spielen und App-Tour aufgeräumt',
    latest: false,
    notes: [
      'Spielen: Aufwärmen (5, 15 oder 45 Min.) steht jetzt direkt in der Karte „Neue Runde starten“ statt als eigener Bereich darunter. Läuft das Warm-up, siehst du weiter die Karte „Warm-up läuft“.',
      'Beim gemeinsamen Cup ist der lange Datenschutz-Text eingeklappt: „Was wird gespeichert?“ öffnet ihn bei Bedarf.',
      'Die App-Tour hat sechs statt acht Schritte. Die Willkommensseite zeigt den Kreislauf aus Spielen, Auswerten, Coach und Training, dazu „Schon ein Konto? Anmelden“. Dein Handicap trägst du direkt bei „Wo stehst du gerade?“ ein.',
      'Der letzte Schritt der Tour erklärt die Leiste unten kompakt in einer Zeile mit Symbolen und markiert die Bereiche, die zu dir passen.'
    ]
  },
  {
    version: 'v4.210.0',
    date: 'Ältere Version',
    title: 'Verlauf aufgeräumt',
    latest: false,
    notes: [
      '„Was du gemacht hast“ ist jetzt nach Tagen gruppiert – Heute, Gestern, dann das Datum – mit einer kompakten Zeile je Eintrag und nur der Uhrzeit. Der Zeitraum (7 Tage, 30 Tage, Alle) steht klein daneben.',
      'Die zwei langen Balkenlisten „Fortschritt nach App-Bereichen“ und „Drills nach Rubrik“ sind eine zugeklappte Karte „Fortschritt nach Bereichen“. Darin stehen nur Themen, die du schon trainiert hast, und die Challenge nur, wenn eine läuft.',
      'Unter den Runden ist „Runden importieren“ eine Zeile, die Hinweise zu Speicherort und Garmin stehen zusammen in einer Zeile darunter.'
    ]
  },
  {
    version: 'v4.209.0',
    date: 'Ältere Version',
    title: 'Statistik aufgeräumt',
    latest: false,
    notes: [
      'Oben auf der Statistik stehen jetzt zwei Kacheln nebeneinander: dein Handicap mit kleinem Verlauf und deine letzte Runde. Ein Tipp öffnet jeweils die Details.',
      'Direkt darunter „Deine Zahlen“. Schwächen haben einen einheitlichen Ton – „Baustelle“ ist nicht mehr kräftig rot. Im Vergleich mit Freunden ist der Rang ein kleines Schild statt eines großen Knopfs (Tipp öffnet weiter die Rangliste), der Hinweis darunter ist kürzer.',
      'Der Coach steht als helle Karte unter deinen Zahlen statt als große dunkle Karte ganz oben. Alle Runden, Monats- und Jahresreport findest du unter „Mehr“.',
      'Ohne Runde zeigt die Seite nur noch eine Karte mit „Erste Runde scoren“, darunter Handicap eintragen und das passende Programm vom Coach.'
    ]
  },
  {
    version: 'v4.208.0',
    date: 'Ältere Version',
    title: 'Video-Schwunganalyse aufgeräumt',
    latest: false,
    notes: [
      'Ohne Video zeigt der Video-Reiter nur noch das Videofeld mit „Video laden“ und „Kamera starten“ und darunter kurz, was du mit einem Clip machen kannst – plus einen Tipp zum Filmen. Die Seite ist ohne Video nur noch halb so lang.',
      'Zeitlupe, automatische Analyse, Flugkurve, Referenzlinien und Key-Frames erscheinen, sobald ein Clip geladen oder aufgenommen ist. Bei der Live-Kamera stehen die Referenzlinien bereit.',
      'Titel und Status stehen jetzt direkt in der Videokarte statt in einer eigenen Karte darüber.'
    ]
  },
  {
    version: 'v4.207.0',
    date: 'Ältere Version',
    title: 'Training aufgeräumt',
    latest: false,
    notes: [
      '„Für dich empfohlen“ steht jetzt ganz oben auf der Drills-Seite, darunter „Alle Drills“ mit den Filtern Thema und Ort direkt über der Liste.',
      'Jeder Drill ist eine kompakte Zeile: Bild, Thema und Dauer, Titel, Stufe. Tipp auf die Zeile öffnet Details, Video und Start. Der Fortschrittsbalken erscheint erst ab dem ersten Trainingstag.',
      'Der Balken „Heute trainiert 0 / 83“ ist weg – trainierte Drills stehen kurz unter der Überschrift. Der Coach-Hinweis zum größten Hebel erscheint nur noch beim Filtern, ungefiltert sagt „Für dich empfohlen“ dasselbe.'
    ]
  },
  {
    version: 'v4.206.0',
    date: 'Ältere Version',
    title: 'Heute aufgeräumt',
    latest: false,
    notes: [
      'Oben auf Heute steht jetzt direkt, was heute ansteht – der Hinweis zum Profil rutscht nach unten.',
      '„Spontan trainieren“ und „Runde spielen“ sind zwei kompakte Kacheln nebeneinander statt zwei langer Karten.',
      'Profil-Hinweis, Backup-Erinnerung und die Reports vom Coach stehen gesammelt unter „Für dich“ am Ende – der Abschnitt erscheint nur, wenn es etwas gibt.'
    ]
  },
  {
    version: 'v4.205.0',
    date: 'Ältere Version',
    title: 'Kalender: Plan oben bei den Terminen',
    latest: false,
    notes: [
      'Im Kalender steht „Plan“ jetzt oben neben Training, Runde und Turnier. Ein Tipp öffnet den eigenen Trainingsplan über mehrere Wochen – läuft schon einer, kannst du ihn dort anpassen.',
      'Der Abschnitt „Pläne“ weiter unten erscheint nur noch, wenn ein Plan läuft oder ein Termin auf seine Vorbereitung wartet. Leere Hinweiskarten sind weg.'
    ]
  },
  {
    version: 'v4.204.0',
    date: 'Ältere Version',
    title: 'Feedback senden',
    latest: false,
    notes: [
      'Neu unter Menü ⋮ → Einstellungen → Hilfe: „Feedback senden“. Wähle Fehler, Idee oder Lob, schreib ein paar Worte – die Nachricht geht direkt an den Entwickler, auch ohne Konto.',
      'Einen Kontakt kannst du freiwillig angeben, falls du eine Antwort möchtest. Mitgeschickt werden nur App-Version, Gerät und Browser.',
      'Ohne Internet bleibt deine Nachricht gespeichert und wird automatisch gesendet, sobald du wieder online bist. Deine letzten Meldungen siehst du unter dem Formular.'
    ]
  },
  {
    version: 'v4.203.0',
    date: 'Ältere Version',
    title: 'Kalender passt zum aktuellen Stand',
    latest: false,
    notes: [
      'Der Trainingsvorschlag im Kalender folgt jetzt deinem Coach-Fokus: Sagt der Coach „Putten“, schlägt der Kalender auch Putten vor – nicht mehr etwas anderes. Der zweitschwächste Bereich kommt als Ergänzung dazu.',
      'Team-Runden (Vierer, Scramble) mit nur einem Teamscore erscheinen jetzt im Kalender und haken den geplanten Termin als gespielt ab.',
      'Startest du eine Runde aus einem Termin auf einem 9-Loch-Platz, sind direkt 9 Löcher eingestellt.'
    ]
  },
  {
    version: 'v4.202.0',
    date: 'Ältere Version',
    title: 'Plätze aufgeräumt',
    latest: false,
    notes: [
      'Die Plätze-Seite ist nur noch halb so lang: oben die Suche (auch nach Ort), darunter „Deine Plätze“ – Heimatplatz zuerst, dann zuletzt gespielte und eigene Plätze – und „Weitere Plätze“.',
      'Jeder Platz ist eine kompakte Zeile mit Ort, Löchern, Par und – wenn gespielt – deiner Bilanz. Abschläge, Wertung, Lochtabelle und „Runde hier starten“ kommen beim Aufklappen.',
      'Der Heimatplatz aus deinem Profil ist markiert.'
    ]
  },
  {
    version: 'v4.201.0',
    date: 'Ältere Version',
    title: 'Profil aufgeräumt',
    latest: false,
    notes: [
      'Das Profil ist deutlich kürzer: oben deine Karte mit Handicap, Abschlag und Zahlen, darunter „Mein Golf“ als Liste – Mein Bag, Golffreunde, Level & Erfolge und Konto & Geräte.',
      'Angaben (Name, Club, Heimatplatz, Handicap, Abschlag, Wertung, Spielhand) und das Profilbild klappen erst auf, wenn du sie brauchst. Tipp auf dein Bild oben öffnet direkt die Bildauswahl.',
      'Herren und Rechtshänder stehen nicht mehr als eigene Schilder oben – nur Damen bzw. Linkshänder, wenn es so eingestellt ist.'
    ]
  },
  {
    version: 'v4.200.0',
    date: 'Ältere Version',
    title: 'Aufgeräumtes Menü und Freunde statt Flight',
    latest: false,
    notes: [
      'Das Menü ⋮ hat nur noch vier Einträge: Profil, Plätze, Wissen und Einstellungen. Alles andere steht auf diesen Seiten.',
      'Profil: jetzt mit „Mein Golf“ – Mein Bag und Golffreunde. Neue Freundschaftsanfragen zeigen sich im Menü direkt bei Profil.',
      'Wissen: eine Übersicht mit Schlagtechnik, Golfregeln, Spielstrategie und Schläger-Vergleich. „Zurück“ führt wieder zur Übersicht.',
      'Einstellungen: Darstellung (Farbe & Design, Hell/Dunkel, Ton), Coach (anpassen, Hinweise an/aus, Verlauf), Daten & Backup und Hilfe (App-Tour, Versionsverlauf).',
      'Der Vergleich mit deinen Golffreunden heißt jetzt überall einfach „Freunde“: „vs. Freunde“ in „Deine Zahlen“, „Freunde Ø“ in den Zeilen, „Unter Freunden“ auf den Statistik-Seiten mit dem Link „Alle Freunde“ und „Rangliste“ unter Golffreunde.'
    ]
  },
  {
    version: 'v4.199.0',
    date: 'Ältere Version',
    title: 'Vergleich mit Freunden in der Statistik und Runden der Freunde im Verlauf',
    latest: false,
    notes: [
      '„Deine Zahlen“ hat einen Umschalter „vs. HCP | vs. Freunde“. Im Freunde-Modus siehst du je Zeile deinen Wert mit Trend zu den 10 Runden davor, den Durchschnitt deiner Freunde und deinen Platz – Tipp auf den Platz öffnet die Rangliste für genau diesen Wert.',
      'Verlauf → Runden: Mit „Runden deiner Freunde einblenden“ stehen die geteilten Runden deiner Golffreunde nach Datum zwischen deinen eigenen – mit Bild und Name, Tipp zeigt die Scorekarte.',
      'Auf jeder Bereichsseite der Statistik zeigt „Unter Freunden“, wo du mit deinen Golffreunden stehst – beim Score über Par, netto und Strafschläge, beim Abschlag die Fairways, bei der Annäherung die Grüns, im Kurzspiel Up & Down und beim Putten die Putts.',
      'Auf der Handicap-Seite stehen deine Freunde nach Handicap-Index – dafür reicht ein verbundenes Konto, Teilen der Statistik ist nicht nötig.',
      'Gezeigt werden die ersten drei und du, mit deinem Platz. „Alle Freunde“ führt zur kompletten Rangliste unter Golffreunde.',
      'Für alle gilt dieselbe Grundlage: die letzten 10 Runden der letzten 12 Monate – auch für dich, egal welchen Zeitraum du oben in der Statistik gewählt hast.'
    ]
  },
  {
    version: 'v4.198.0',
    date: 'Ältere Version',
    title: 'Golf-Form und Statistik mit Freunden vergleichen',
    latest: false,
    notes: [
      'Neu unter Golffreunde: „Golf-Form & Statistik mit Freunden teilen“. Freiwillig – geteilt werden nur deine Golf-Form mit Trend zur Vorwoche und deine Hauptwerte der letzten 10 Runden aus den letzten 12 Monaten: über Par, netto über Par, Putts, Fairways, Grüns, Up & Down und Strafschläge je 18 Loch. Keine einzelnen Runden, keine Trainings.',
      'Bei verbundenen Golffreunden steht die Golf-Form direkt in der Liste. Tippst du auf den Namen, siehst du euch im Vergleich – der jeweils bessere Wert ist grün.',
      'Neues Vergleichs-Dashboard oben auf der Freunde-Seite: eine Rangliste mit dir und allen Freunden, die teilen – wählbar nach Golf-Form, über Par, netto, Putts, Fairways, Grüns, Up & Down oder Strafschläge, mit deinem Platz und Balken. Ein Wert zählt erst mit genug Löchern dahinter, sonst steht „zu wenig Daten“.',
      'Wie bei den Runden gilt: Ihr seht die Werte nur, wenn ihr beide teilt. Teilt dein Freund und du noch nicht, sagt dir die App das.',
      'Für Supabase: supabase/friends.sql einmal neu ausführen (neue Spalten und die Funktion profile_share_stats).'
    ]
  },
  {
    version: 'v4.197.0',
    date: 'Ältere Version',
    title: 'Golffreunde per Link einladen',
    latest: false,
    notes: [
      'Unter Golffreunde gibt es „Freunde einladen“: Du schickst deinen persönlichen Link per WhatsApp, Mail oder kopiert. Den Spielernamen musst du niemandem mehr buchstabieren.',
      'Wer den Link öffnet, sieht unter Golffreunde „Einladung per Link“ mit deinem Namen und Avatar und verbindet sich mit einem Tipp. Hat er noch kein Konto oder keinen Spielernamen, merkt sich die App die Einladung, bis er so weit ist.',
      'Du bekommst dann wie gewohnt eine Anfrage und nimmst sie an. Eine offene Einladung zählt am Menüpunkt Golffreunde mit.'
    ]
  },
  {
    version: 'v4.196.0',
    date: 'Ältere Version',
    title: 'Neue Runde: Auswahllisten und Abschlag je Mitspieler',
    latest: false,
    notes: [
      'Löcher und Abschlag wählst du jetzt aus einer Liste. Herren oder Damen steckt mit im Abschlag (z. B. „Gelb · Herren“), daneben steht dein Handicap-Index – das Formular ist deutlich kürzer.',
      'Jeder Mitspieler bekommt einen eigenen Abschlag. Daneben steht gleich seine Spielvorgabe. Sie zählt für Stableford, Einzelwertung und Spielformen – z. B. Rot · Damen mit anderem Course Rating und Slope als deine Herren-Wertung von Weiß.',
      'Schickst du die Runde einem verbundenen Golffreund, bekommt er seinen Abschlag als Abschlag der Runde und du stehst mit deinem bei ihm drin.'
    ]
  },
  {
    version: 'v4.195.0',
    date: 'Ältere Version',
    title: 'Scorekarte aufgeräumt',
    latest: false,
    notes: [
      'Je Spieler stehen nur noch die Schläge und eine Zeile Stableford-Punkte – netto, wenn alle einen HCP-Index haben, sonst für alle brutto. Bisher waren es drei Zeilen pro Spieler (Schläge, brutto, netto).',
      'Deine Putts stehen in einem eigenen Abschnitt unter den Spielern. Fairway, GIR, Sand und Schläger ins Grün zeigt die Scorekarte nur noch in der Rundenansicht, beim Scoren bleibt sie schlank.',
      'Das aktuelle Loch ist in der Scorekarte hinterlegt, die Hcp-Zeile ist dezenter, und ein kurzer Hinweis sagt, was „Pkt.“ bedeutet.'
    ]
  },
  {
    version: 'v4.194.0',
    date: 'Ältere Version',
    title: 'Loch-Eingabe: nur Schläge und Putts',
    latest: false,
    notes: [
      'Beim Scoren stehen oben nur noch Schläge und Putts – direkt darunter die Scores deiner Mitspieler. Mehr brauchst du für Score, Stableford und Spielformen nicht.',
      'Abschlag, Schlag ins Grün, erster Putt, Strafschläge und Bunker findest du aufklappbar unter „Für Coach & Statistik“. Alles ist optional – je mehr du erfasst, desto genauer werden Statistik und Coach-Tipps. Die Kopfzeile zeigt, was auf dem Loch schon erfasst ist.',
      'Der Umschalter „Schnell / Detail“ entfällt. Ob der Bereich offen ist, merkt sich die App; hattest du „Detail“ gewählt, bleibt er offen. Hat ein Loch schon Details, ist er immer aufgeklappt.'
    ]
  },
  {
    version: 'v4.193.0',
    date: 'Ältere Version',
    title: 'Spielformen und Scoring passen zusammen',
    latest: false,
    notes: [
      'Ist ein Vierer, Greensome oder Scramble vorzeitig entschieden (z. B. 5 & 4) und ihr startet danach ein Einzel-Spiel wie Skins, tragt ihr auf den restlichen Löchern wieder Einzel-Scores ein. Bisher blieb dort die Team-Eingabe stehen und das neue Spiel bekam keine Scores.',
      'Startest du eine Team-Ball-Form auf Löchern, auf denen schon Einzel-Scores stehen, fragt die App nach und entfernt sie. Sonst zählten sie unsichtbar weiter in Statistik, Einzelwertung und Cup. Umgekehrt startet eine Einzel-Spielform nicht auf Löchern mit Team-Scores eines anderen Spiels.',
      'Stellst du ein Spiel zwischen Team-Ball und Einzel-Form um, sagt die App vorher, welche Scores dabei nicht mehr passen. Beim Löschen eines Team-Ball-Spiels steht jetzt, dass seine Team-Scores verloren gehen – statt „Das Einzel-Scoring bleibt erhalten“.',
      '„Fortsetzen“ gibt es nur noch beim zuletzt gestarteten Spiel, damit sich zwei Spiele nicht überlappen.',
      'Habt ihr als ein Team gespielt (Vierball zu zweit, Scramble zu viert), zählt in Cup und Jahreswertung kein Einzel-Duell zwischen euch Partnern mehr.'
    ]
  },
  {
    version: 'v4.192.0',
    date: 'Ältere Version',
    title: 'Runden: Cup und Freunde passen zusammen',
    latest: false,
    notes: [
      'Bearbeitest du eine beendete Runde nach, bleibt sie dabei im Cup. Bisher fiel sie währenddessen heraus – zählte dein Eintrag, trat dann der deines Mitspielers an seine Stelle, und deine Korrektur kam im Cup nicht mehr an.',
      'Eine Runde, die du von einem Golffreund übernommen hast, schickt deine App nicht mehr an ihn zurück. Er bekam sonst seine eigene Runde noch einmal als „gemeinsame Runde“.',
      'Beim Löschen einer Runde steht jetzt dabei, aus welchem Cup sie verschwindet und dass es mit Konto für alle deine Geräte gilt.'
    ]
  },
  {
    version: 'v4.191.0',
    date: 'Ältere Version',
    title: 'Cups: neue Saison mit einem Tipp',
    latest: false,
    notes: [
      'Ein Cup gilt für eine Saison. Ist sie vorbei, zeigt die Cup-Karte den Sieger und „Saison 2027 starten“. Der neue Cup übernimmt Namen, „du spielst als“ und deine Zuordnungen; Golffreunde mit Konto aus dem alten Cup werden gleich eingeladen.',
      'Wer als Erster startet, legt den Cup für alle an: Bei den anderen steht im alten Cup dann „Saison 2027 beitreten“ – so landet ihr im selben Cup statt in zwei verschiedenen.',
      'Spielst du im neuen Jahr, bevor die Saison gestartet ist, sagt die Runde jetzt, warum sie in keinem Cup zählt.',
      'Bist du je Saison nur in einem Cup, kommen deine Runden wie gewohnt automatisch hinein – alte Saisons zählen dabei nicht mehr als weiterer Cup.'
    ]
  },
  {
    version: 'v4.190.0',
    date: 'Ältere Version',
    title: 'Cup: Hinweis bei abweichendem Ergebnis',
    latest: false,
    notes: [
      'Zählen mehrere dieselbe Runde mit, gilt im Cup der Eintrag, der zuerst ankam. Steht bei dir ein anderes Ergebnis – etwa weil sich jemand vertippt hat –, zeigt die Cup-Karte das jetzt an: wessen Eintrag zählt und wer jeweils gewonnen hat.',
      'Stimmt deines, bitte deinen Mitspieler, seine Runde zu korrigieren – sein Eintrag im Cup ändert sich dann von selbst. Stimmt seines, tippst du auf „Passt so“ und der Hinweis verschwindet.'
    ]
  },
  {
    version: 'v4.189.0',
    date: 'Ältere Version',
    title: 'Golffreunde zusammenführen',
    latest: false,
    notes: [
      'Heißt ein Freund bei dir anders als in seinem Profil (bei dir „Maxi“, im Profil „Max Huber“), legte die App beim Verbinden einen zweiten Golffreund an. Tipp jetzt beim verbundenen Freund auf den Namen und wähle unter „Schon unter anderem Namen?“ deinen bisherigen Eintrag – dann bleibt es ein Golffreund mit deinem Namen, euren Runden und eurer Bilanz.',
      'Das Handicap verbundener Freunde ist jetzt auch gesperrt, solange die Freundesliste noch lädt – so überschreibt das Profil nichts, was du gerade eingetippt hast.',
      'Das Wolken-Zeichen „mit Konto verbunden“ erscheint nur noch, wenn du angemeldet bist.',
      'Beim Anlegen eines Golffreunds erinnert ein Hinweis daran, Freunde mit der App über ihren Spielernamen zu suchen.'
    ]
  },
  {
    version: 'v4.188.0',
    date: 'Ältere Version',
    title: 'Konto: alles gleich auf allen Geräten',
    latest: false,
    notes: [
      'Trittst du einem Cup bei, verlässt ihn oder ordnest Namen zu, kommt das jetzt gleich auf deine anderen Geräte – nicht erst beim nächsten Öffnen der App. Dasselbe gilt für Coach-Einstellungen, Packliste der Challenge, Setup-Check, Töne und die Freunde-Hinweise.',
      'Auch die Wahl „Schnell“ oder „Detail“ bei der Loch-Eingabe gilt jetzt auf allen deinen Geräten.',
      'Cup verlassen sagt mit Konto vorher dazu, dass es für alle deine Geräte gilt. „Farbe & Design“ sagt jetzt richtig, dass die Farbe mit deinem Konto auch auf die anderen Geräte kommt.'
    ]
  },
  {
    version: 'v4.187.0',
    date: 'Ältere Version',
    title: 'Dein Konto im Profil',
    latest: false,
    notes: [
      'Im Profil steht jetzt eine Karte „Konto“: Bist du angemeldet, siehst du deine E-Mail, deinen Spielernamen und wann zuletzt abgeglichen wurde – mit „Konto verwalten“ und „Golffreunde“ einen Tipp entfernt.',
      'Ohne Konto legst du dort eines an oder meldest dich an.',
      'Der Hinweis unten im Profil sagt jetzt, wohin deine Angaben gehen: mit Konto auf alle deine Geräte, Name, Bild und Handicap auch zu deinen verbundenen Golffreunden.'
    ]
  },
  {
    version: 'v4.186.0',
    date: 'Ältere Version',
    title: 'Cups erkennen Freunde mit Konto',
    latest: false,
    notes: [
      'Golffreunde, die mit ihrem Konto verbunden sind, ordnet der Cup jetzt von selbst zu: Heißt jemand bei dir „Maxi“ und im Cup „Max“, läuft er automatisch als „Max“. Gemeinsame Runden zählen so nur einmal, „Namen zuordnen“ ist für sie nicht mehr nötig.',
      'Spielen zwei Leute mit eigenem Konto, fragt der Cup nicht mehr, ob sie dieselbe Person sind.',
      'Das klappt, sobald ihr beide diese Version habt und angemeldet seid. Für Mitspieler ohne Konto bleibt „Namen zuordnen“ wie bisher; was du selbst zugeordnet hast, gilt weiter.',
      'Im Cup steht dafür nur ein Kennzeichen, das in jedem Cup anders ist – deine Konto-Daten sieht dort niemand.',
      'Noch keine Runden auf einem neuen Gerät? Der Rundenverlauf bietet jetzt „Anmelden“ an, damit deine Runden aus dem Konto kommen.'
    ]
  },
  {
    version: 'v4.185.0',
    date: 'Ältere Version',
    title: 'Backup und Konto passen zusammen',
    latest: false,
    notes: [
      'Bist du mit einem Konto angemeldet, erinnert „Heute“ nicht mehr ans Backup – dein Stand ist im Konto gesichert. Unter Daten & Backup steht das jetzt auch so; eine Backup-Datei kannst du weiter als zusätzliche Kopie sichern.',
      'Ohne Konto zeigt „Heute“ nicht mehr zwei Karten zum selben Thema: Steht dort der Hinweis aufs Konto, entfällt die Backup-Erinnerung.',
      'Zurücksetzen und Backup wiederherstellen sagen jetzt vorher dazu, dass es mit Konto auch auf deinen anderen Geräten gilt.'
    ]
  },
  {
    version: 'v4.184.0',
    date: 'Ältere Version',
    title: 'Freunde mit Konto: Bild aus ihrem Profil',
    latest: false,
    notes: [
      'Bei Golffreunden, die mit ihrem Konto verbunden sind, kommen Avatar und Farbe jetzt immer aus ihrem Profil. Ändern sie ihr Bild, siehst du es beim nächsten Abgleich.',
      'Für sie lässt sich bei dir kein eigenes Bild mehr wählen. Bei Freunden ohne Konto wählst du es wie bisher mit einem Tipp aufs Bild.'
    ]
  },
  {
    version: 'v4.183.0',
    date: 'Ältere Version',
    title: 'Jahreswertung zum Aufklappen',
    latest: false,
    notes: [
      'Auf der Seite Cups lässt sich die Jahreswertung jetzt auf- und zuklappen. Zugeklappt siehst du deinen Platz und deine Punkte.',
      'Bist du in einem gemeinsamen Cup, ist sie anfangs zu. Danach merkt sich die App, ob du sie offen oder zu haben willst.'
    ]
  },
  {
    version: 'v4.182.0',
    date: 'Ältere Version',
    title: 'Rundenübersicht aufgeräumt',
    latest: false,
    notes: [
      'Oben in der Runde stehen jetzt nur noch Score, Stableford netto, drei Kennzahlen (Putts, Fairways, Grüns in Regulation) und die Verteilung: Birdies, Pars, Bogeys, Doppelbogeys.',
      'Die doppelte Quoten-Leiste ist weg. Up & Down, Scrambling, Schläge ins Grün, Sandschläge, 1. Putt, SG Putten, 3-Putts, Strafschläge, Spielvorgabe und Differential stehen zugeklappt unter „Weitere Zahlen“ – mit Verlauf, wo es einen gibt.'
    ]
  },
  {
    version: 'v4.181.0',
    date: 'Ältere Version',
    title: 'Gleich beim Start anmelden',
    latest: false,
    notes: [
      'Öffnest du die App auf einem neuen Gerät, kannst du dich schon im ersten Bild der Tour anmelden („Schon ein Konto?“). Die App holt dann deinen Stand – Runden, Trainings, Profil und Einstellungen – und die Einrichtung entfällt.',
      'Liegt in deinem Konto noch nichts, geht es einfach mit den Einrichtungsfragen weiter.',
      'Am Ende der Tour kannst du direkt ein Konto anlegen – für mehrere Geräte und Golffreunde. Ohne Konto funktioniert alles wie bisher.',
      'Ohne Konto zeigt „Heute“ ab und zu einen Hinweis, was ein Konto bringt – jedes Mal ein anderer Vorteil. Nach „Nicht jetzt“ kommt er erst nach 2 Wochen wieder, danach nach einem und dann nach zwei Monaten. Wer sich schon einmal angemeldet hatte, sieht ihn nicht.'
    ]
  },
  {
    version: 'v4.180.0',
    date: 'Ältere Version',
    title: 'Cups: dein Cup steht oben',
    latest: false,
    notes: [
      'Bist du in einem gemeinsamen Cup, beginnt die Seite Spielen → Cups jetzt mit dem Cup. Der große Kasten „Jahreswertung“ oben entfällt dann – deine Jahreswertung steht weiter als Tabelle darunter.',
      'Ohne gemeinsamen Cup bleibt alles wie bisher.'
    ]
  },
  {
    version: 'v4.179.0',
    date: 'Ältere Version',
    title: 'Cup: doppelte Namen zusammenführen',
    latest: false,
    notes: [
      'Steht im Cup jemand einmal mit Vornamen und einmal mit vollem Namen („Peter“ und „Peter Mühleder“), fragt die Cup-Karte: „dieselbe Person?“. Du wählst, unter welchem Namen er weiterläuft, oder „Nein, zwei Spieler“.',
      'Zusammengeführt wird in deiner Tabelle und Spieleliste, in deinen nachgetragenen Spielen und bei deinen Runden. Einträge deiner Freunde zeigt deine App zusammengeführt an; auf ihrem Handy fragt der Cup sie selbst.',
      'Änderst du „du spielst als“ von „Peter“ auf „Peter Mühleder“ (oder umgekehrt), ziehen deine nachgetragenen Spiele jetzt mit.'
    ]
  },
  {
    version: 'v4.178.0',
    date: 'Ältere Version',
    title: 'Runden mit Freunden',
    latest: false,
    notes: [
      'Spielst du mit einem verbundenen Golffreund, bekommt er die Runde nach dem Beenden geschickt. Unter Golffreunde tippt er auf „Übernehmen“ – mit seinen Schlägen als „ich“ und dir als Mitspieler, die Teams der Spielformen sind mitgedreht.',
      'Hat er die Runde schon selbst eingetragen, warnt die App. Änderst du die Runde später, kann er seine Fassung mit einem Tipp aktualisieren.',
      'Neu unter Golffreunde: „Runden mit Freunden teilen“. Teilt ihr beide, siehst du beim Freund (Tipp auf den Namen) seine Runden mit Ergebnis und Schlägen je Loch – keine GPS-Daten, Putts oder Fairways.',
      'Beides lässt sich unter Golffreunde → Runden ausschalten.'
    ]
  },
  {
    version: 'v4.177.0',
    date: 'Ältere Version',
    title: 'Freunde mit Konto finden',
    latest: false,
    notes: [
      'Unter Golffreunde wählst du einen Spielernamen, z. B. @peter.golf. Unter diesem Namen finden dich deine Freunde – eine Liste aller Nutzer gibt es nicht, deine E-Mail sieht niemand.',
      'Such deine Freunde über ihren Spielernamen und schick eine Anfrage. Nimmt jemand an, erscheint er bei deinen Golffreunden – Avatar und Handicap kommen dann automatisch aus seinem Profil.',
      'Unter Spielen → Cups lädst du Golffreunde mit Konto mit einem Tipp in deinen Cup ein. Wer eingeladen ist, sieht die Einladung und tritt mit „Beitreten“ bei.',
      'Neue Anfragen und Einladungen zeigt die App beim Öffnen und im Menü bei Golffreunde.'
    ]
  },
  {
    version: 'v4.176.0',
    date: 'Ältere Version',
    title: 'Konto: auf allen Geräten derselbe Stand',
    latest: false,
    notes: [
      'Unter Menü ⋮ → Konto & Geräte legst du mit E-Mail und Passwort ein Konto an. Danach siehst du auf Handy, Tablet und Computer dieselben Runden, Trainings, Freunde und Einstellungen.',
      'Der Abgleich läuft von selbst: Änderungen gehen kurz danach in dein Konto, beim Öffnen der App kommt der neueste Stand von deinen anderen Geräten.',
      'Hast du auf zwei Geräten gleichzeitig etwas geändert, fragt die App, welcher Stand bleiben soll – überschrieben wird nichts ohne Nachfrage.',
      'Freiwillig: Ohne Konto bleibt alles wie bisher nur auf deinem Gerät. Gespeichert wird dasselbe wie im Backup, keine Fotos oder Videos.'
    ]
  },
  {
    version: 'v4.175.0',
    date: 'Ältere Version',
    title: 'Runde: Einstellungen zugeklappt, Cup-Wahl schon beim Spielen',
    latest: false,
    notes: [
      'Während der Runde zeigt die Spielform nur noch den Stand. Ändern, „Spielform beenden“, ein weiteres Spiel und die Cup-Wahl findest du unten im zugeklappten Abschnitt „Einstellungen“.',
      'Unter Einstellungen wählst du schon während der Runde, in welchen Cups sie zählt – vorher ging das erst nach dem Beenden.',
      'Jede Spielform hat den Schalter „Zählt im Cup“ oder „Nur zum Spaß“, beim Start der Runde, beim weiteren Spiel und unter „Ändern“. „Nur zum Spaß“ zählt weder in deinen Cups noch in der Jahreswertung.',
      'Beendest du die Runde, enden laufende Spielformen mit – nach dem letzten gespielten Loch. So zählt auch eine früher abgebrochene Runde im Cup.',
      'Die Knöpfe heißen jetzt „Spielform beenden“ und „Runde beenden“.'
    ]
  },
  {
    version: 'v4.174.0',
    date: 'Ältere Version',
    title: '„Saison-Cup“ heißt jetzt „Cups“',
    latest: false,
    notes: [
      'Unter Spielen heißt der Reiter jetzt „Cups“ – du kannst ja in mehreren Cups gleichzeitig sein.',
      'Deine eigene Tabelle aus deinen Runden heißt „Jahreswertung“, die Sieger der Vorjahre stehen unter „Jahressieger“. Gezählt wird wie bisher.',
      'Einladungen und der Stand per WhatsApp sagen jetzt „Spielen → Cups → Beitreten“. Ein neuer Cup ohne eigenen Namen heißt „Cup 2026“. Bestehende Cups behalten ihren Namen.'
    ]
  },
  {
    version: 'v4.173.0',
    date: 'Ältere Version',
    title: 'Zu dritt: Zweiter bekommt ½ Punkt',
    latest: false,
    notes: [
      'Spielt ihr zu dritt jeder für sich und steht die Reihenfolge fest (1., 2., 3.), bekommt der Zweite jetzt ein U und ½ Punkt. Der Sieger bekommt wie bisher 1 Punkt, der Dritte 0.',
      'Das gilt für Cup und Jahreswertung, z. B. bei 4-2-0, Skins oder der Einzelwertung nach Stableford bzw. Brutto – auch für frühere Runden. Teilen sich zwei Platz 2 oder zwei Platz 1, bleibt es wie bisher.',
      'Beim Nachtragen zu dritt tippst du den Sieger einmal an und den Zweiten zweimal („🥈 Zweiter“).'
    ]
  },
  {
    version: 'v4.172.2',
    date: 'Ältere Version',
    title: 'Teamspiele nachtragen: Sieger zählen als Sieg',
    latest: false,
    notes: [
      'Wer beim Nachtragen eine Teamform wie Bestball-Aggregat, Vierball-Bestball, Vierer, Greensome oder Scramble wählt, bekommt jetzt automatisch „Zwei Teams“. Vorher blieb „Jeder für sich“ stehen – zwei angetippte Sieger galten dann als geteilt und bekamen nur ½ Punkt.',
      'Schon so nachgetragene Teamspiele werden repariert: Haben genau die Hälfte gewonnen, bilden sie das Sieger-Team und bekommen je einen vollen Punkt. Der Cup gleicht das beim nächsten Aktualisieren ab.'
    ]
  },
  {
    version: 'v4.172.1',
    date: 'Ältere Version',
    title: 'Cup-Karte aufgeräumt',
    latest: false,
    notes: [
      'In der Cup-Karte bleiben Aktualisieren, Ergebnis nachtragen, Stand per WhatsApp und Freunde einladen große Knöpfe.',
      '„Weiterer Cup“, „Namen“ und „Verlassen“ braucht man selten – sie stehen jetzt klein darunter. „Verlassen“ fragt wie bisher nach, bevor du einen Cup verlässt.'
    ]
  },
  {
    version: 'v4.172.0',
    date: 'Ältere Version',
    title: 'Mehrere Cups gleichzeitig',
    latest: false,
    notes: [
      'Du kannst jetzt in bis zu zehn gemeinsamen Cups gleichzeitig sein, z. B. einer mit der Freitagsrunde und einer mit dem Club. In der Cup-Karte unter Saison-Cup tippst du auf „Weiterer Cup“ und trittst mit dem Code bei oder gründest einen neuen.',
      'Oben in der Karte schaltest du zwischen deinen Cups um. Tabelle, Spiele, „Ergebnis nachtragen“, WhatsApp und Einladen gelten immer für den Cup, der gerade angezeigt wird.',
      'Du entscheidest pro Runde, in welchen Cups sie zählt: In der Runde unter „Zählt im Cup“ tippst du einen, mehrere oder keinen Cup an. Dort steht auch, wo sie gerade zählt.',
      'Wählst du nichts, ordnet die App selbst zu: in jeden Cup, in dem einer deiner Mitspieler vorkommt. Bist du nur in einem Cup, geht wie bisher jede Runde mit Mitspielern hinein. „Automatisch“ macht deine Wahl wieder rückgängig.',
      'Dein bisheriger Cup bleibt mit allen Einträgen erhalten. „Verlassen“ betrifft nur den angezeigten Cup.'
    ]
  },
  {
    version: 'v4.171.0',
    date: 'Ältere Version',
    title: 'Vier weitere Plätze in Oberösterreich',
    latest: false,
    notes: [
      'Neu hinterlegt: GC am Mondsee, GC Maria Theresia in Haag am Hausruck, GC Schärding (Maad) und der 9-Loch-Platz GC Stärk Linz-Pichling.',
      'Jeweils mit Par, Hcp und Längen je Loch von der Scorekarte des Clubs sowie Course Rating und Slope von golf.at für Herren und Damen. Übernommen wurde ein Abschlag nur, wenn seine Längen zusammen die Länge auf golf.at ergeben.',
      'In Pichling spielst du die 9 Löcher für eine 18-Loch-Runde zweimal; die App rechnet mit der Hcp-Reihenfolge für beide Runden. Der Abschlag Orange ist dort nur für Damen bewertet.',
      'Der GC am Mondsee ist ein eigener Platz und nicht der GC Drachenwand, auch wenn beide in St. Lorenz liegen.'
    ]
  },
  {
    version: 'v4.170.0',
    date: 'Ältere Version',
    title: 'Farbe & Design',
    latest: false,
    notes: [
      'Neu im Menü ⋮ unter Einstellungen: „Farbe & Design“. Wähle die Hauptfarbe der App aus sieben Farben – Fairway (Grün, wie bisher), Ozean, Lagune, Abendrot, Flieder, Bordeaux und Graphit.',
      'Die Farbe ändert Knöpfe, Markierungen, die dunklen Kopfbereiche und den Akzent darin sofort in der ganzen App. Status- und Statistikfarben wie Birdie, Par oder die Bereiche der Strokes Gained bleiben gleich, damit du sie wiedererkennst.',
      'Im selben Fenster schaltest du zwischen Hell und Dunkel um; jede Farbe hat eine eigene, gut lesbare Variante für den Dunkelmodus. Eine kleine Vorschau zeigt, wie es aussieht.',
      'Die Wahl bleibt auf diesem Gerät gespeichert und ist im Backup enthalten. Auf dem Handy passt sich auch die Statusleiste der installierten App an.'
    ]
  },
  {
    version: 'v4.169.0',
    date: 'Ältere Version',
    title: 'Fünf Plätze in Bad Griesbach',
    latest: false,
    notes: [
      'Neu hinterlegt: die 18-Loch-Plätze im Quellness Golf Resort Bad Griesbach – Beckenbauer Golf Course, Porsche Golf Course, Golfplatz Brunnwies, Golfplatz Lederbach und Golfplatz Uttlau.',
      'Mit Par, Hcp und Längen je Loch für Weiß, Gelb, Blau und Rot sowie Course Rating und Slope. Quelle sind die Scorekarten und die DGV-Vorgabentabellen des Resorts.',
      'In Bayern sind Weiß und Gelb nur für Herren und Blau und Rot nur für Damen bewertet. Wählst du Blau oder Rot, rechnet die App deshalb automatisch mit der Damenwertung.',
      'In Brunnwies ist Loch 13 von Gelb und Rot ein Par 4 (Par 70 statt 71). Die App übernimmt das je nach Abschlag.'
    ]
  },
  {
    version: 'v4.168.0',
    date: 'Ältere Version',
    title: 'Cup: Ergebnisse nachtragen, Stand per WhatsApp',
    latest: false,
    notes: [
      'Neu im gemeinsamen Cup: „Ergebnis nachtragen“ für Spiele, die nicht mit der App gezählt wurden. Datum, Platz und Spielform wählen, Mitspieler antippen oder neu eingeben, dann die Sieger antippen – oder bei zwei Teams die Teams einteilen und Sieg bzw. Unentschieden wählen.',
      'Hat ein Freund dieselbe Runde schon in der App gezählt, zählt sie trotzdem nur einmal; vor einem möglichen Doppel fragt die App nach. Nachgetragene Spiele stehen unter „Spiele im Cup“ mit „nachgetragen“, deine eigenen kannst du dort löschen.',
      'In der Karte „Gemeinsamer Cup“ öffnet „Stand per WhatsApp“ direkt WhatsApp mit einer fertigen Nachricht: Tabelle mit Punkten, die letzten drei Spiele und der Cup-Code zum Mitmachen.',
      'Du wählst nur noch die Gruppe oder den Kontakt aus. Am Computer öffnet sich WhatsApp Web.',
      'Geht WhatsApp nicht auf, kopiert die App den Text, damit du ihn selbst einfügen kannst.'
    ]
  },
  {
    version: 'v4.167.0',
    date: 'Ältere Version',
    title: 'Spiele im Cup',
    latest: false,
    notes: [
      'In der Karte „Gemeinsamer Cup“ klappst du unter „Spiele im Cup“ alle gewerteten Spiele der Saison auf – neueste zuerst, mit Datum, Platz, Spielform und Ergebnis.',
      'Teamsiege stehen als „Peter & Anna vor Max, Ben“, geteilte Siege und Unentschieden sind gekennzeichnet. Dein Name ist fett, Einträge von deinem Handy tragen „von dir“.',
      'Wie in der Tabelle zählt jede Runde nur einmal, auch wenn mehrere sie eingetragen haben. Angezeigt werden zuerst fünf Spiele, „Alle anzeigen“ zeigt den Rest.'
    ]
  },
  {
    version: 'v4.166.0',
    date: 'Ältere Version',
    title: 'Cup: Namen antippen und zuordnen',
    latest: false,
    notes: [
      'Beim Beitreten zum gemeinsamen Cup gibst du zuerst den Code ein. Danach zeigt die App alle Namen, die im Cup schon vorkommen, und du tippst auf deinen – so landen alle Runden beim selben Spieler.',
      'Passt dein Profilname zu einem Namen im Cup, ist er schon ausgewählt. Wer noch nicht vorkommt, gibt seinen Namen wie bisher ein.',
      'Den eigenen Namen im Cup kannst du später über „ändern“ neben deinem Namen wechseln; deine eingetragenen Runden ziehen mit.',
      'Neu: Namen zuordnen. Heißt ein Mitspieler bei dir anders als bei den anderen im Cup (z. B. „Maxi“ statt „Max“), weist die App darauf hin. Du tippst an, wer gemeint ist – dann steht er nur einmal in der Tabelle und eure gemeinsame Runde zählt nicht doppelt.',
      'Die Zuordnung gilt nur für den Cup; deine Runden und Golffreunde am Handy bleiben, wie sie sind. Ändern kannst du sie jederzeit über „Namen“ in der Cup-Karte.'
    ]
  },
  {
    version: 'v4.165.0',
    date: 'Ältere Version',
    title: 'Gemeinsamer Saison-Cup',
    latest: false,
    notes: [
      'Unter Spielen → Saison-Cup gibt es jetzt den gemeinsamen Cup: Einer gründet ihn, die anderen treten mit dem Cup-Code bei. Danach sehen alle dieselbe Tabelle.',
      'Beendete Runden mit Mitspielern werden automatisch eingetragen; geänderte oder gelöschte Runden gleicht die App beim nächsten Mal ab.',
      'Spielt ihr zusammen und zählen mehrere mit, wird die Runde nur einmal gewertet. Erkannt wird das an Datum und Spielergruppe – nimm deshalb im Cup denselben Namen, mit dem dich deine Freunde eintragen.',
      'Der Cup ist freiwillig. Online gespeichert werden nur Datum, Platzname, Spielernamen und Platzierungen, keine Schläge, kein Handicap und kein Standort. Ohne Cup bleibt alles auf deinem Handy.'
    ]
  },
  {
    version: 'v4.164.0',
    date: 'Ältere Version',
    title: '19 Plätze aus Oberösterreich',
    latest: false,
    notes: [
      'Neu hinterlegt: GC am Attersee, Attersee GC Weyregg, Golfpark Böhmerwald, GC Dilly, GC Drachenwand, GC Herzog Tassilo, Golf Resort Kremstal (A+B und Scherndlgut), GC Linz-St. Florian, Linzer GC Luftenberg, Golfpark Metzenhof, GC Mühlviertel St. Oswald-Freistadt, GC Perg-Karlingberg, GC Pischelsdorf Gut Kaltenhausen, Golf Regau Attersee-Traunsee, GC Salzkammergut Bad Ischl, GC Sonnberg, GC Traunsee Almtal und GC Über den Dächern von Passau.',
      'Wie bei Sterngartl und Donau mit Par, Hcp und Längen je Loch sowie Course Rating und Slope für Herren und Damen. Damit gibt es dort Netto-Wertung, Stableford und Spielformen mit Vorgabe.',
      'Par, Hcp und Längen stammen von der Scorekarte des Clubs, Course Rating und Slope vom Golfverband (golf.at). Ein Platz kam nur dazu, wenn die Längen mit den Angaben des Verbands übereinstimmen (bei GC Dilly bis auf wenige Meter).',
      'Beim Anlegen einer Runde stehen als Schnellwahl dein Heimatplatz und die zuletzt gespielten Plätze. Alle Plätze findest du über die Liste im Feld „Golfplatz“.'
    ]
  },
  {
    version: 'v4.163.0',
    date: 'Ältere Version',
    title: 'Runden von Garmin',
    latest: false,
    notes: [
      'Runden von einer Garmin-Uhr kommen jetzt in die App: Ein kleines Programm am Computer holt sie aus Garmin Connect in eine Datei, die du unter Verlauf → Runden → „Runden importieren“ lädst.',
      'Übernommen werden Schläge, Putts, Fairways und Strafschläge je Loch, dazu Par, Stroke Index und Abschlag des Platzes.',
      'In der Runde steht dann „Aus Garmin übernommen“. Gibt es die Runde schon, ergänzt der Import nur fehlende Werte.',
      'Die Anleitung erreichst du über „So geht’s“ unter dem Import-Knopf.'
    ]
  },
  {
    version: 'v4.162.0',
    date: 'Ältere Version',
    title: 'Neue Schrift: Roboto',
    latest: false,
    notes: [
      'Die App nutzt jetzt Roboto statt der breiten Archivo – für Text, Überschriften und große Zahlen wie „Loch 1“ oder deinen Score.',
      'Das wirkt ruhiger, und weil Roboto schmaler läuft, passen lange Platz- und Mitspielernamen besser in eine Zeile.',
      'Auch geteilte Ergebnisbilder, die Level-Karte und die Skizzen in der Schlagtechnik verwenden die neue Schrift.'
    ]
  },
  {
    version: 'v4.161.0',
    date: 'Ältere Version',
    title: 'Navigation auf Deutsch',
    latest: false,
    notes: [
      'Die Leiste unten heißt jetzt Plan, Training, Verlauf, Statistik und Spielen (vorher Plans, Drills, Activity, Performance, Play). Inhalt und Reihenfolge bleiben gleich.',
      'Unter Verlauf heißen die Reiter „Aktivitäten“ und „Runden“.',
      'Neue Runde: Ohne Mitspieler gibt es keine Spielform-Auswahl mehr – du spielst einfach dein Einzel.',
      'Mit Mitspielern siehst du „Nur Einzel“ und die Spielform, die zu eurer Anzahl passt (zu zweit Matchplay, zu dritt 4-2-0, zu viert Vierball). Alle anderen passenden Formen kommen mit „Weitere Spielformen“.',
      'Die Auswahl passt sich schon beim Eintippen eines Mitspieler-Namens an.'
    ]
  },
  {
    version: 'v4.160.0',
    date: 'Ältere Version',
    title: 'Leichter einsteigen',
    latest: false,
    notes: [
      'Drills: Oben stehen jetzt drei Drills „Für dich empfohlen“ – passend zu deinem größten Hebel aus den Runden, sonst zu deiner Spielstärke aus der Tour. Im Winter bevorzugt solche für zuhause.',
      'Darunter zeigt „Alle Drills“ zuerst sechs Übungen, der Rest kommt mit „Alle Drills zeigen“. Mit Thema oder Ort gefiltert siehst du wie bisher alles.',
      'Die Anleitung „So trainierst du effektiv“ klappt nicht mehr von selbst auf – sie liegt hinter dem ?-Knopf.',
      'Scorekarte: Wer neu ist, trägt Löcher zuerst mit „Schnell“ ein – Schläge, Putts, Fairway und Strafen. „Detail“ ist einen Tipp entfernt, deine Wahl bleibt gemerkt. Wer schon Runden gespielt hat, behält seine Einstellung.',
      'Activity: Solange noch nichts eingetragen ist, siehst du statt Diagrammen voller Nullen eine Karte mit „Training starten“, „Drill aussuchen“ und „Runde starten“.'
    ]
  },
  {
    version: 'v4.159.0',
    date: 'Ältere Version',
    title: 'Saison-Cup',
    latest: false,
    notes: [
      'Aus der Rangliste wird der Saison-Cup. Du findest ihn unter Play neben „Runde“, also dort, wo du gegen deine Golffreunde spielst.',
      'Oben siehst du den Stand der laufenden Saison: deinen Platz, deine Punkte und wie viel dir zu Platz 1 fehlt oder wie weit du vorne liegst, dazu das Podest.',
      'Darunter steht die Tabelle für jedes Jahr oder gesamt, dann die Cup-Sieger der vergangenen Saisons und deine Bilanz mit jedem Golffreund.',
      'Gewertet wird wie bisher jedes Spiel mit Mitspielern: Sieg 1 Punkt, geteilt ½. Teilen als Bild heißt jetzt „Saison-Cup 2026“.',
      'Läuft eine Runde, führt Play immer direkt zur Scorekarte.'
    ]
  },
  {
    version: 'v4.158.0',
    date: 'Ältere Version',
    title: 'Performance auf einer Seite',
    latest: false,
    notes: [
      'Performance hat keine Reiter mehr: oben dein Handicap, darunter dein Coach in einem Satz, dann „Deine Zahlen“ und die letzte Runde.',
      'Dein Coach startet die passende Challenge direkt mit einem Knopf – oder du machst dir einen eigenen Plan.',
      '„Deine Zahlen“ zeigt Score, Abschlag, Annäherung, Kurzspiel und Putten je in einer Zeile. Ein Tipp öffnet die Seite des Bereichs mit Verlauf, Vergleich zu deiner Handicap-Klasse und dem Coach; „Zurück“ führt wieder zur Performance.',
      'Tippst du auf dein Handicap, siehst du die Prognose bis zum Ziel.',
      'Die Rangliste mit deinen Golffreunden findest du jetzt unter Activity neben deinen Runden.'
    ]
  },
  {
    version: 'v4.157.0',
    date: 'Ältere Version',
    title: 'Performance aufgeräumt',
    latest: false,
    notes: [
      'Übersicht: oben dein Handicap mit Ziel und Prognose („Prognose ansehen“ zeigt das Diagramm), darunter dein Coach mit dem größten Hebel und „Passendes Training“, dann deine Bereiche und die letzte Runde.',
      'Tippst du auf einen Bereich, klappen die Zahlen und die Einschätzung des Coaches direkt darunter auf – kein Wechsel zur Statistik mehr.',
      'Statistik: nur noch die Zahlen zum Vergleichen, mit einer Coach-Zeile oben. Monats- und Jahresreport findest du ganz unten.',
      'Die Karte „Training“ gibt es hier nicht mehr – dein Training siehst du unter Activity.'
    ]
  },
  {
    version: 'v4.156.0',
    date: 'Ältere Version',
    title: 'Menü aufgeräumt',
    latest: false,
    notes: [
      'Das Menü ⋮ hat jetzt fünf kurze Gruppen: Wissen, Mein Golf (Bag, Plätze, Golffreunde), Coach, Einstellungen und Hilfe (App-Tour, Versionsverlauf).',
      'Sichern, Wiederherstellen und Zurücksetzen findest du gemeinsam unter „Daten & Backup“.',
      'Dein Profil öffnest du über dein Bild oben rechts.'
    ]
  },
  {
    version: 'v4.155.0',
    date: 'Ältere Version',
    title: 'Strategie-Minute vom Coach',
    latest: false,
    notes: [
      'Etwa einmal pro Woche bringt dir dein Coach auf „Heute“ ein Prinzip der Spielstrategie als kurzen Theorie-Block: der Kern in zwei Sätzen und ein Tipp für die nächste Runde. Zuerst kommt das Prinzip zu deiner größten Baustelle aus den Runden, sonst geht es der Reihe nach.',
      'Im Briefing vor der Runde steht jetzt „Strategie heute“ mit einem Satz aus dem passenden Prinzip.',
      'Die Prinzipien werden nicht mehr abgehakt – die Seite unter „Wissen“ ist zum Nachlesen da. Früher gesammelte XP und das Abzeichen bleiben.'
    ]
  },
  {
    version: 'v4.154.1',
    date: 'Ältere Version',
    title: 'Verlauf mit neuen Namen',
    latest: false,
    notes: [
      'Ältere Einträge unter Activity › Verlauf und im Kalender zeigen jetzt die neuen Namen der Spielstrategie statt „Scratch-Säule“ oder „Road to HCP 0“.',
      'Das Abzeichen für 4 Prinzipien heißt jetzt „Strategie-Kopf“.'
    ]
  },
  {
    version: 'v4.154.0',
    date: 'Ältere Version',
    title: 'Spielstrategie statt „Weg zu Scratch“',
    latest: false,
    notes: [
      'Aus „Weg zu Scratch · 8 Säulen“ wird „Spielstrategie · 8 Prinzipien“ (Menü ⋮ unter „Wissen“): was Scratch-Golfer anders machen – und was dir davon heute schon Schläge spart, egal mit welchem Handicap.',
      'Die Prinzipien heißen jetzt deutsch, zum Beispiel „Grünmitte statt Fahne“ oder „Vom Tee nur eine Fehlerseite“. Der Fachbegriff steht klein darunter.',
      'Statt „Säule gemeistert“ hakst du ab, was du schon kannst: „Kann ich schon“. Deine bisherigen Häkchen, XP und Abzeichen bleiben.',
      'Dein Coach zeigt dir das Prinzip zu deiner größten Baustelle aus deinen Runden – oben auf der Seite und unter Performance › Übersicht, zum Beispiel bei vielen 3-Putts „Kurze Putts lochen, lange ans Loch legen“.'
    ]
  },
  {
    version: 'v4.153.0',
    date: 'Ältere Version',
    title: 'Schlagtechnik unter Wissen',
    latest: false,
    notes: [
      'Die Schlagtechnik – Technik pro Schläger und Profi-Schwung in Zeitlupe – findest du jetzt im Menü ⋮ unter „Wissen“, neben Golfregeln und Schläger-Vergleich.',
      'Unter Drills bleiben die Übungen und deine Video-Schwunganalyse.'
    ]
  },
  {
    version: 'v4.152.0',
    date: 'Ältere Version',
    title: 'Plans aufgeräumt',
    latest: false,
    notes: [
      'Unter Plans gibt es nur noch „Heute“ und „Kalender“. Fällige Challenge-Einheiten stehen wie bisher auf Heute.',
      'Deine Challenge findest du im Kalender unter „Challenge“: mit „Übersicht & Einstellungen“ zu allen Einheiten, Tests, Pause und Wechsel. Ohne Challenge zeigt dir „Alle Challenges ansehen“ die ganze Auswahl.',
      '„Zurück“ auf der Challenge-Seite führt dorthin, woher du kamst.'
    ]
  },
  {
    version: 'v4.151.0',
    date: 'Ältere Version',
    title: 'Play aufgeräumt',
    latest: false,
    notes: [
      'Unter Play gibt es nur noch „Runde“ – ein Tipp, und du kannst loslegen.',
      'Das Warm-up startest du wie bisher auf der Runden-Seite unter „Zeit bis zum Abschlag“ (5, 15 oder 45 Min.). „Zurück zu Runde“ bringt dich wieder hin.',
      'Die Plätze (Par, Hcp, Längen, eigene Plätze) findest du jetzt im Menü ⋮ neben „Mein Bag“ und „Golffreunde“.'
    ]
  },
  {
    version: 'v4.150.0',
    date: 'Ältere Version',
    title: 'Setup-Check statt Range-Checkliste',
    latest: false,
    notes: [
      'Die Range-Checkliste im Menü ist weg: Fast alles darin steckt schon im Warm-up, in den Drills und im Trainingsplan.',
      'Ihr Kern ist jetzt der Setup-Check vor dem ersten Ball – Griff, Ausrichtung, Ballposition und Routine. Du findest ihn im Aufwärm-Block deines Trainings auf der Range und im Warm-up vor der Runde. Für Linkshänder passen die Seiten.',
      'Früher abgehakte Tage, die XP dafür und ein schon verdientes Abzeichen bleiben erhalten.'
    ]
  },
  {
    version: 'v4.149.0',
    date: 'Ältere Version',
    title: 'Die Idee der App in der Tour',
    latest: false,
    notes: [
      'Die Tour zeigt jetzt gleich nach der Begrüßung, wie die App dich besser macht: Spielen → Auswerten → Coach plant → Trainieren – und wieder von vorn.',
      'Jede Station ist in einem Satz erklärt. Wer noch keine Runde hat, startet beim Training.'
    ]
  },
  {
    version: 'v4.148.0',
    date: 'Ältere Version',
    title: 'Tour beim ersten Start',
    latest: false,
    notes: [
      'Neu in der App? Eine kurze Tour erklärt, wofür der Golf Pocket Trainer da ist: trainieren, spielen, auswerten und dein Coach.',
      'Fünf kurze Fragen stellen die App auf dich ein: was du mit ihr machen willst, wo du gerade stehst, dein Handicap und Ziel-Handicap, Name, Heimatplatz und Profilbild sowie Name und Bild deines Coaches.',
      'Am Ende schlägt dir die App genau einen ersten Schritt vor und zeigt, welche Bereiche für dich wichtig sind.',
      'Die Tour kannst du jederzeit wieder im Menü ⋮ unter „App-Tour“ ansehen und deine Antworten ändern.'
    ]
  },
  {
    version: 'v4.147.0',
    date: 'Ältere Version',
    title: 'Spontanes Training abbrechen',
    latest: false,
    notes: [
      'Ein gestartetes Training lässt sich jetzt abbrechen: „Training abbrechen“ unter dem Plan verwirft den Plan von heute und stoppt den Timer, ohne Zeit zu speichern.',
      'Schon abgehakte Übungen bleiben im Verlauf, die XP für den Check-in fallen weg. Danach kannst du sofort ein neues Training starten.'
    ]
  },
  {
    version: 'v4.146.0',
    date: 'Ältere Version',
    title: 'Schlag ins Grün Schritt für Schritt',
    latest: false,
    notes: [
      'In der Detail-Eingabe fragt „Schlag ins Grün“ jetzt wie bei den Putts nacheinander: zuerst „Mit welchem Schläger?“, danach klappt „Wo ging der Ball hin?“ (Grün, Kurz, Lang, Links, Rechts) auf.',
      'Schon eingetragene Ergebnisse ohne Schläger bleiben sichtbar und lassen sich weiter ändern.'
    ]
  },
  {
    version: 'v4.145.0',
    date: 'Ältere Version',
    title: 'Übersicht: Trends vom Coach',
    latest: false,
    notes: [
      '„Was dein Coach sieht“ auf der Übersicht ist jetzt eine Sprechblase deines Coaches: „Was ich sehe · letzte 4 Wochen“ mit den Trends und seiner Einschätzung dazu.',
      'Ohne Handicap-Index sagt dir der Coach auf der Handicap-Karte, was er für Verlauf und Prognose braucht.'
    ]
  },
  {
    version: 'v4.144.0',
    date: 'Ältere Version',
    title: 'Statistik und Challenge-Empfehlung vom Coach',
    latest: false,
    notes: [
      'Statistik: Die Hinweise unter Score, Abschlag, Annäherung, Kurzspiel und Putten sind jetzt Nachrichten deines Coaches (Sprechblase mit Bild). Beim Score steht seine aktuelle Einschätzung ganz oben, über dem Diagramm – auch wenn es noch keinen Trend gibt.',
      'Auch Handicap-Prognose, Strokes Gained und Streuung je Schläger bekommen eine kurze Einschätzung vom Coach. Erklärungen zu den Diagrammen bleiben als kleiner Text darunter.',
      'Übersicht: Die Coach-Zeilen bei Handicap, Training und letzter Runde sind ebenfalls Sprechblasen.',
      'Challenges: Dein Coach empfiehlt dir in der Bibliothek und auf der Vorschlagskarte eine Challenge – passend zu deinem größten Hebel aus den Runden, sonst zu deinem Handicap. Die Karte in der Bibliothek ist mit „Coach-Tipp“ markiert.'
    ]
  },
  {
    version: 'v4.143.0',
    date: 'Ältere Version',
    title: 'Vorschläge im Kalender vom Coach',
    latest: false,
    notes: [
      'Auch im Kalender kommen persönliche Vorschläge jetzt als Nachricht von deinem Coach (grüne Sprechblase mit seinem Bild):',
      'Neues Training: „Mein Vorschlag“ mit Schwerpunkt und Begründung aus deinen Runden und deinem Training. Fokus, Ort und Dauer stellst du darunter wie bisher ein.',
      'Vorbereitung auf Runde oder Turnier: der Schwerpunkt der ersten Phase und woran der Coach ihn erkennt.',
      'Eigener Plan, den der Coach vorgeschlagen hat: sein Vorschlag steht oben als Nachricht.'
    ]
  },
  {
    version: 'v4.142.0',
    date: 'Ältere Version',
    title: 'Größter Hebel vom Coach',
    latest: false,
    notes: [
      'Der Hinweis „Größter Hebel“ unter Drills kommt jetzt von deinem Coach: als grüne Sprechblase mit seinem Bild, wie der Tagestipp auf „Heute“.',
      'Ein Tipp auf „…-Drills zeigen“ filtert wie bisher auf den Bereich, in dem du am meisten holst.'
    ]
  },
  {
    version: 'v4.141.0',
    date: 'Ältere Version',
    title: 'Ein Start-Fenster für alles',
    latest: false,
    notes: [
      'Challenge-Einheiten und Drills starten jetzt im selben Fenster wie das spontane Training: Dauer, Übungsliste und ein grüner Start-Knopf mit XP – auf dem Handy von unten.',
      'Challenge: „Einheit starten“ auf „Heute“ und im Challenge-Tab öffnet zuerst die Übersicht der Einheit. Dort startest du sie oder hakst sie ab, wenn du schon trainiert hast.',
      'Drills: Die Karten sind kompakt (Bild, Titel, Stufe). Aufbau, Ablauf, Ziel und Video stehen im Fenster. Neu läuft auch für einen einzelnen Drill der Timer – mit „Erledigt“ wird er eingetragen und die Zeit landet im Verlauf. „Nur eintragen“ geht weiterhin.',
      'Geplante Einheiten aus dem Kalender oder deinem eigenen Plan zeigen im Fenster ihren Namen und „Einheit x von y“ statt „Spontanes Training“.'
    ]
  },
  {
    version: 'v4.140.0',
    date: 'Ältere Version',
    title: 'Tagestipp als Sprechblase',
    latest: false,
    notes: [
      'Der Tagestipp auf „Heute“ sieht jetzt aus wie der Coach auf der Runde: grüne Sprechblase, eingerückt neben dem Bild deines Coaches.'
    ]
  },
  {
    version: 'v4.139.0',
    date: 'Ältere Version',
    title: 'Tagestipp vom Coach',
    latest: false,
    notes: [
      'Ist heute nichts geplant, schlägt dein Coach auf „Heute“ ein passendes Training vor – statt nur „Heute ist nichts geplant“.',
      'Der Tipp richtet sich nach deinen Runden (größte Schwäche, z. B. 3-Putts), den Bereichen, die du zuletzt vernachlässigt hast, deiner Trainingspause, anstehenden Turnieren, Runden und Challenge-Einheiten, der Jahreszeit und dem Wetter.',
      'Ein Tipp auf den Knopf stellt Bereich, Ort und Dauer im Trainingsplan ein. „Selbst wählen“ öffnet den Plan wie bisher.',
      'Das Wetter kommt von Open-Meteo für den Ort deines Heimatplatzes (GC Sterngartl: Oberneukirchen, GC Donau: Feldkirchen an der Donau) – nie für den Standort deines Handys. Abschalten kannst du es unter Menü ⋮ → Coach anpassen → „Wetter im Tagestipp“.'
    ]
  },
  {
    version: 'v4.138.0',
    date: 'Ältere Version',
    title: 'Erinnerung an Profil und Coach',
    latest: false,
    notes: [
      'Hast du noch kein Profil angelegt, fragt „Heute“ wieder danach – auch wenn du den Hinweis früher weggetippt hast. „Nicht jetzt“ verschiebt die Frage um 3 Tage statt für immer.',
      'Neu: Hat dein Coach noch keinen Namen und kein Bild, erinnert „Heute“ daran, ihn einzurichten – ebenfalls alle 3 Tage, bis er eingerichtet ist.',
      'Es kommt immer nur eine Frage auf einmal: zuerst das Profil, dann der Coach. Wer das Profil wegtippt, wird am selben Tag nicht auch noch nach dem Coach gefragt.'
    ]
  },
  {
    version: 'v4.137.0',
    date: 'Ältere Version',
    title: 'Platzauswahl bei neuer Runde repariert',
    latest: false,
    notes: [
      'Beim Anlegen einer Runde öffnet der Pfeil im Feld „Golfplatz“ jetzt zuverlässig eine Liste aller Plätze – auch auf Android, wenn schon ein Platz eingetragen ist.',
      'In der Liste stehen die hinterlegten Plätze (GC Sterngartl, GC Donau) zuerst, danach dein Heimatplatz und deine eigenen Plätze. Beim Tippen wird gefiltert.',
      'Dieselbe Liste gibt es jetzt auch beim Heimatplatz im Profil und beim Ort bzw. Platz eines Kalender-Termins (dort zusätzlich deine früheren Orte).'
    ]
  },
  {
    version: 'v4.136.0',
    date: 'Ältere Version',
    title: 'Spielform und Wertung aufklappbar',
    latest: false,
    notes: [
      'Spielt ihr mit Mitspielern, sind unter der Loch-Eingabe jetzt auch „Spielform“ und „Wertung · Einzel“ eingeklappt – wie die Scorekarte.',
      'Zugeklappt zeigt die Spielform den Stand (z. B. „All Square nach 2 Loch“), die Wertung, wer führt.',
      'Beim Ändern oder Anlegen eines Spiels bleibt die Spielform offen. Offen oder zu merkt sich die App je Bereich.'
    ]
  },
  {
    version: 'v4.135.0',
    date: 'Ältere Version',
    title: 'Scorekarte in der Loch-Eingabe aufklappbar',
    latest: false,
    notes: [
      'Die Scorekarte unter der Loch-Eingabe ist jetzt eingeklappt. Zugeklappt zeigt sie deinen Stand: Schläge, Ergebnis zum Par und gespielte Löcher.',
      'Ein Tipp klappt sie auf. Ob sie offen oder zu ist, merkt sich die App auf deinem Gerät.'
    ]
  },
  {
    version: 'v4.134.0',
    date: 'Ältere Version',
    title: 'Kompaktere Loch-Eingabe',
    latest: false,
    notes: [
      'Die Schläger beim Schlag ins Grün stehen enger und passen in zwei statt drei Reihen.',
      'Auf Par 3 fällt der leere Abschnitt „Abschlag – kein Fairway“ weg; der Titel heißt „Abschlag ins Grün · Par 3“.',
      'Statt der Zeile „Schläger: bitte wählen“ stehen kleine Überschriften „Schläger“ und „Ergebnis“. Der Hinweis zum Ergebnis verschwindet, sobald du eins gewählt hast.'
    ]
  },
  {
    version: 'v4.133.0',
    date: 'Ältere Version',
    title: 'Challenge aufgeräumt: eingeklappt und Fokus auf die Übung',
    latest: false,
    notes: [
      'Trainingskalender, Packliste „Das brauchst du heute“ und die Scratch-Säule sind in der Challenge standardmäßig eingeklappt – ein Tipp klappt sie auf.',
      'Erledigte Übungen klappen beim Abhaken wieder zu, im Challenge-Training wie im spontanen Training.',
      'Läuft eine Einheit, springt die Challenge beim Öffnen direkt zur aktuellen Übung.',
      'Beim Öffnen der Challenge ist immer die laufende oder nächste offene Einheit ausgewählt – auch nach einem Neustart der App. Der Knopf „Zur nächsten Einheit“ fällt deshalb weg; pausiert steht dort „Fortsetzen“.'
    ]
  },
  {
    version: 'v4.132.0',
    date: 'Ältere Version',
    title: 'Kompakte Challenge, nächster Trainingstag auf „Heute“',
    latest: false,
    notes: [
      'Läuft eine Challenge, ist der Kopf jetzt kompakt: Titel, Fortschritt und die nächste Einheit. Wechseln, Anpassen, Pausieren, Beenden und Starttag stehen unter „Verwalten“.',
      'Auf „Heute“ steht jetzt immer, wann dein nächster Challenge-Trainingstag ist – mit Wochentag, Datum, „morgen“ oder „in X Tagen“ und der Einheit. Ist die Einheit heute fällig, steht sie wie bisher ganz oben zum Starten.'
    ]
  },
  {
    version: 'v4.131.0',
    date: 'Ältere Version',
    title: 'Challenge-Einheiten wie ein Training',
    latest: false,
    notes: [
      'Eine Challenge-Einheit läuft jetzt wie ein spontanes Training: Übersicht, dann „Einheit starten“ – der Timer läuft mit Pause und Stopp direkt in der Einheit.',
      'Die aktuelle Übung steht im Fokus mit „Erledigt – nächste Übung“, erledigte sind zusammengefasst, die kommenden stehen unter „Danach“. Mit der letzten Übung ist die Einheit abgeschlossen.',
      'Gilt für eigene Challenges und die klassische Challenge. Schon trainiert? „Einheit abhaken“ geht weiterhin ohne Timer.'
    ]
  },
  {
    version: 'v4.130.0',
    date: 'Ältere Version',
    title: 'Aktuelle Übung im Fokus',
    latest: false,
    notes: [
      'Im Trainingsplan steht die Übung, an der du gerade bist, als große Karte mit allen Schritten, Material, Ziel und Video – ohne erst aufzuklappen.',
      'Ein Tipp auf „Erledigt – nächste Übung“ hakt sie ab und holt die nächste Übung nach oben.',
      'Erledigte Übungen sind zu einer Zeile zusammengefasst (aufklappbar), die kommenden stehen kompakt unter „Danach“.'
    ]
  },
  {
    version: 'v4.129.0',
    date: 'Ältere Version',
    title: 'Training pausieren',
    latest: false,
    notes: [
      'Der Trainings-Timer hat jetzt einen Pause-Knopf – im Plan und in der Leiste unten, auch bei Challenge-Einheiten. In der Pause steht die Zeit, mit ▶ geht es weiter.',
      'Pausen zählen nicht: Gespeichert werden nur die Minuten, in denen du trainiert hast. Während der Pause darf der Bildschirm ausgehen.',
      'Dauert eine Pause länger als 2 Stunden, endet das Training automatisch mit der Zeit bis zur Pause.'
    ]
  },
  {
    version: 'v4.128.0',
    date: 'Ältere Version',
    title: 'Timer im Trainingsplan',
    latest: false,
    notes: [
      'Spontanes Training: Die laufende Zeit steht jetzt direkt im Plan, mit Stopp-Knopf. Vorher lag die Timer-Leiste hinter dem Trainings-Fenster und war nicht zu sehen.',
      'Läuft kein Timer (z. B. gestoppt oder später am Tag wieder geöffnet), startet „Timer starten“ ihn im Plan neu.'
    ]
  },
  {
    version: 'v4.127.0',
    date: 'Ältere Version',
    title: 'Details nach der Runde ergänzen',
    latest: false,
    notes: [
      'Fehlen bei einer gespielten Runde Putts oder der Schlag ins Grün (z. B. im Schnell-Modus eingetragen), heißt der Button im Rundendetail jetzt „Details ergänzen“.',
      'Nachbearbeiten startet auf Loch 1 und zeigt immer die Detail-Eingabe. GPS, automatischer Lochwechsel und Coach bleiben aus – zu Hause springt nichts mehr weiter.',
      'Statt „Beenden“ und „Verwerfen“ gibt es nur „Fertig“: Die Runde wird ohne erneute Feier gespeichert, Serie und XP bleiben wie sie waren. Auf „Heute“ steht solange „Runde wird nachbearbeitet“.'
    ]
  },
  {
    version: 'v4.126.0',
    date: 'Ältere Version',
    title: 'Score-Vorschlag und Schnell-Eingabe',
    latest: false,
    notes: [
      'Score-Vorschlag: Sind Schlag ins Grün und Putts eingetragen, schlägt die Loch-Eingabe die Schläge vor – z. B. Grün getroffen und 2 Putts auf Par 4 = 4. Ein Tipp auf „Übernehmen“ trägt ihn ein, Strafschläge und Bunker rechnet er mit.',
      'Neuer Schalter Schnell / Detail oben in der Loch-Eingabe. Schnell zeigt nur Fairway, Putts, Schläge und Strafe/Bunker – drei Tipps pro Loch. Detail zeigt zusätzlich Schläger, Schlag ins Grün und Puttabstand. Die Wahl bleibt auf dem Gerät gespeichert.'
    ]
  },
  {
    version: 'v4.125.0',
    date: 'Ältere Version',
    title: 'Loch-Eingabe: schneller und in Spielreihenfolge',
    latest: false,
    notes: [
      'Die Eingabe folgt jetzt dem Loch: Abschlag, Schlag ins Grün, Putts, Schläge.',
      'Putts mit einem Tipp: 0, 1, 2, 3 oder 4+. Der Abstand zur Fahne erscheint erst, wenn mindestens ein Putt eingetragen ist.',
      'Strafschläge und Sandschläge stecken unter „Strafe / Bunker“ und klappen nur bei Bedarf auf.',
      'Feste Leiste unten mit „‹ Loch“ und „Loch ›“, dazwischen der Coach – kein Scrollen mehr zum Weiter-Button. Wischen nach links oder rechts wechselt ebenfalls das Loch. Während der Runde ist dafür die Tab-Leiste ausgeblendet; „Übersicht“ führt zurück.',
      'Weniger Ballast: Die Par-Karte fällt weg, wenn der Platz das Par vorgibt (steht oben im Kopf). Die Quoten Fairway, GIR, Up & Down und Scrambling stehen jetzt unter der Eingabe, „Mitspieler hinzufügen“ ist ein Button unten.'
    ]
  },
  {
    version: 'v4.124.1',
    date: 'Ältere Version',
    title: 'Putts eindeutig beschriftet',
    latest: false,
    notes: [
      'Loch-Eingabe: Die Zahl der Putts trägt jetzt „Putt“ bzw. „Putts“ darunter, und „Abstand zur Fahne beim 1. Putt (m)“ steht direkt über den Meter-Tasten. Vorher stand die Meter-Beschriftung neben der Putt-Anzahl – „1“ las sich wie „1 m“, obwohl z. B. 4–7 m gewählt war.'
    ]
  },
  {
    version: 'v4.124.0',
    date: 'Ältere Version',
    title: 'Neuer Golfer-Avatar',
    latest: false,
    notes: [
      'Ein weiterer gezeichneter Golfer für Profilbild, Golffreunde und Coach: Navy-Kappe, Brille und brauner Pullunder – jetzt 24 zur Auswahl.'
    ]
  },
  {
    version: 'v4.123.0',
    date: 'Ältere Version',
    title: 'Runde spielen direkt von „Heute“',
    latest: false,
    notes: [
      'Neu auf „Heute“: die Karte „Runde spielen“. Ein Tipp öffnet sofort das Formular für eine neue Runde, mit deinem letzten Platz vorausgefüllt.',
      'Läuft schon eine Runde oder ist für heute eine Runde oder ein Turnier geplant, verschwindet die Karte – dann steht „Weiter scoren“ oder „Runde starten“ oben bei „Was steht heute an?“.'
    ]
  },
  {
    version: 'v4.122.0',
    date: 'Ältere Version',
    title: 'Eigener Trainingsplan, Coach mit Challenge oder Plan, Coach mit Bild, Name und Verlauf',
    latest: false,
    notes: [
      'Neu im Kalender unter „Pläne“: dein eigener Trainingsplan, ganz ohne Runde oder Turnier. Du wählst Schwerpunkt, Dauer (2 bis 8 Wochen) und feste Trainingstage mit Ort und Dauer.',
      'Der Plan läuft auch neben einer Challenge. Auf Wunsch bleiben Challenge-Tage frei: Eine Einheit an so einem Tag rutscht auf den nächsten freien Tag.',
      'Jede Einheit steht im Kalender und auf „Heute“ und öffnet einen passenden Trainingsplan, dessen Übungen wechseln. Mit „Anpassen“ verteilst du die offenen Einheiten neu, erledigte bleiben.',
      'Bereitest du dich auf ein Turnier vor, kannst du deinen Plan bis dahin aussetzen.',
      'Der Coach schlägt keine einzelnen Drills mehr vor, sondern zu deinem größten Hebel eine passende Challenge oder einen eigenen Plan. Läuft schon etwas, zeigt er deinen Fortschritt und sagt, ob es zum Hebel passt.',
      'Auch Fazit nach der Runde, Monats- und Jahresreport führen jetzt zu Challenge oder Plan.',
      'Gib deinem Coach ein Gesicht und einen Namen: Tippe auf sein Bild in der Übersicht oder nutze Menü ⋮ → Coach anpassen. Zur Wahl stehen die 23 Golfer-Avatare oder das bisherige Klemmbrett. Bild und Name erscheinen überall, wo der Coach auftaucht, auch auf der Runde.',
      'Neu: Menü ⋮ → Coach-Verlauf. Dort steht alles, was der Coach getan hat: Empfehlungen, angenommene Vorschläge, beendete Challenges und Pläne, Fazit und Unterstützung auf der Runde sowie Monats- und Jahresreports. Filtern nach Empfehlungen, Runden und Reports; ein Tipp öffnet den Eintrag.',
      'Hat es geholfen? Hast du einen Vorschlag angenommen, vergleicht der Verlauf nach 3 Runden deinen Hebel vorher und nachher, zum Beispiel 3-Putts pro Runde. Der Verlauf ist im Backup und lässt sich unter „Daten verwalten“ löschen.'
    ]
  },
  {
    version: 'v4.121.0',
    date: 'Ältere Version',
    title: 'Ausdauer am Laufband und Challenge „Fit für 18 Löcher“',
    latest: false,
    notes: [
      'Neuer Ort „Fitnessstudio“: bei den Drills, im Tagestraining, im Kalender und in Challenges. Dort findest du sechs Laufband-Übungen und alle Fitness-Übungen.',
      'Neue Challenge „Fit für 18 Löcher“: 14 Tage, zwei Einheiten im Fitnessstudio und eine zuhause. Herzstück ist der Platz-Zirkel: 2 Minuten joggen, Puls runter, Rotation und Balance, dann Probeschwünge mit voller Routine.',
      'Eingangs- und Abschlusstest der Challenge: wie schnell dein Puls nach 3 Minuten Joggen fällt und wie viele von 10 Probeschwüngen danach ein ruhiges Finish haben.',
      'Die Laufband-Drills: lockerer Dauerlauf in Zone 2, Steigungsgehen, Puls-Recovery mit Pre-Shot-Routine, Seitwärtsgehen für eine stabile Hüfte und Einlaufen vor dem Fitness-Training.',
      'Laufband-Übungen kommen nicht in Trainingspläne für zu Hause.'
    ]
  },
  {
    version: 'v4.120.0',
    date: 'Ältere Version',
    title: 'Performance neu: der Coach im Mittelpunkt',
    latest: false,
    notes: [
      'Die Übersicht beginnt mit deinem Coach: Er fasst deine Lage in einem Satz zusammen, sagt warum und stellt dir einen Plan für die Woche zusammen. Zwei Drills zum größten Hebel und ein Fokus für die nächste Runde, zum Abhaken.',
      'Darunter dein Handicap mit Verlauf, Ziel und Prognose, die vier Bereiche als Kacheln in Handicap-Sprache (Stärke, Auf Niveau, Etwas schwächer, Baustelle) und was dein Coach in den letzten Wochen sieht.',
      'Training und letzte Runde haben je eine Coach-Zeile. Die frühere Karte „Dein Spiel“ ist darin aufgegangen.',
      'Die Statistik ist nach Bereichen geordnet: Score, Abschlag, Annäherung, Kurzspiel und Putten, jeweils mit dem Vergleich zur HCP-Klasse in Worten und einer Einschätzung vom Coach. Den Zeitraum wählst du oben (letzte 5, letzte 10, dieses Jahr, alle).',
      'Alle Verlaufsdiagramme zeigen die Zahlen jetzt gleich herum: größere Zahl oben. Ein Hinweis „besser ↓“ oder „besser ↑“ sagt, welche Richtung gut ist.'
    ]
  },
  {
    version: 'v4.119.0',
    date: 'Ältere Version',
    title: 'Handicap-Prognose',
    latest: false,
    notes: [
      'Neu in der Rundenstatistik: Die App schätzt aus deinem Verlauf, wann du dein Ziel-Handicap ungefähr erreichst, mit einer Spanne von schnell bis langsam.',
      'Grundlage sind die Score-Differentials deiner 18-Loch-Runden mit Abschlag aus dem letzten Jahr, oder der Handicap-Index der Runden, wenn er dabei ist. Einzelne Ausreißer-Runden kippen die Prognose nicht.',
      'Ein Diagramm zeigt den Verlauf und den Weg bis zum Ziel. Dazu nennt der Coach den größten Hebel aus deinen Runden.',
      'Ohne Ziel siehst du, wo du in 3 und 6 Monaten etwa stehst. Im Profil steht beim Ziel jetzt „voraussichtlich …“.'
    ]
  },
  {
    version: 'v4.118.0',
    date: 'Ältere Version',
    title: 'Backup-Erinnerung',
    latest: false,
    notes: [
      'Deine Daten liegen nur auf diesem Gerät. Wenn das letzte Backup alt ist oder seither viel dazugekommen ist, erinnert dich eine Karte auf „Heute“ ans Sichern.',
      'Die Erinnerung kommt sparsam: frühestens 14 Tage nach dem letzten Backup, dann nach 30 Tagen mit neuen Einträgen oder nach 15 neuen Runden und Trainingstagen. „Später“ gibt zwei Wochen Ruhe.',
      'Die App bittet den Browser, ihren Speicher als dauerhaft zu behandeln, damit er ihn bei Platzmangel nicht von selbst leert. Gegen das Löschen der App hilft nur ein Backup.',
      'Unter „Daten verwalten“ siehst du, wann du zuletzt gesichert hast und was seither dazukam.'
    ]
  },
  {
    version: 'v4.117.0',
    date: 'Ältere Version',
    title: 'Monatsreport vom Coach',
    latest: false,
    notes: [
      'In der ersten Woche jedes Monats erscheint auf „Heute“ der Rückblick auf den Vormonat: Runden, Schnitt zu Par, beste Runde und Trainingstage.',
      'Der Monat wird mit dem Schnitt der 6 Monate davor verglichen (pro 18 Loch), das Training mit dem Vormonat.',
      'Der Coach fasst zusammen, was besser lief, wie regelmäßig du trainiert hast und wo die Baustelle liegt. Dazu kommt ein Fokus für den nächsten Monat mit Drills und „Training planen“.',
      'Erreichbar über „Monatsreport“ in der Rundenstatistik. Mit den Pfeilen blätterst du durch die Monate, im Jahresreport führen die Monatsnamen direkt dorthin.'
    ]
  },
  {
    version: 'v4.116.0',
    date: 'Ältere Version',
    title: 'Jahresreport wird gespeichert',
    latest: false,
    notes: [
      'Am ersten App-Start im neuen Jahr speichert die App automatisch eine Kopie deines Jahresreports. Abgeschlossene Jahre ohne Kopie werden dabei nachgeholt.',
      'Die gespeicherten Reports sind Teil deiner Daten und damit auch im Backup enthalten.',
      'Beim Öffnen siehst du die gespeicherte Fassung mit Datum. Hast du danach Runden nachgetragen oder geändert, zeigt der Report das an. Dann kannst du die aktuelle Berechnung ansehen und sie bei Bedarf neu speichern.',
      'Gespeicherte Jahre bleiben im Report wählbar, auch wenn die Runden dazu nicht mehr in der App sind.'
    ]
  },
  {
    version: 'v4.115.0',
    date: 'Ältere Version',
    title: 'Jahresreport vom Coach',
    latest: false,
    notes: [
      'Im Dezember und Januar erscheint auf „Heute“ dein Jahresreport: Runden, Schnitt zu Par, beste Runde und Birdies des Jahres.',
      'Jahresvergleich: Score, Putten, 3-Putts, Abschlag, Annäherung, Kurzspiel und Strafschläge gegen das Vorjahr, pro 18 Loch und mit Trend-Symbol.',
      'Monatsvergleich: Runden pro Monat als Balken (das Vorjahr daneben) und eine Tabelle mit Schnitt zu Par je Monat gegenüber dem Vorjahresmonat.',
      'Der Coach fasst zusammen: Vergleich zum Vorjahr, größter Fortschritt, bester Monat, Baustelle. Dazu kommt ein Ziel fürs nächste Jahr mit passenden Drills.',
      'Jederzeit erreichbar über „Jahresreport“ in der Rundenstatistik, auch für frühere Jahre.'
    ]
  },
  {
    version: 'v4.114.0',
    date: 'Ältere Version',
    title: 'Coach erkennt Trends',
    latest: false,
    notes: [
      'Neue Karte „Coach · Trend“ in der Rundenstatistik: Der Coach vergleicht deine Runden der letzten 4 Wochen mit den Runden davor und zeigt, was besser wird und was nachlässt.',
      'Bewertet werden Score, Putten, 3-Putts, Abschlag (Fairways), Annäherung (Grüns in Regulation), Kurzspiel (Scrambling) und Strafschläge. Gezeigt wird nur, was sich deutlich verändert hat.',
      'Lässt ein Bereich nach, führt ein Knopf direkt zu passenden Drills. Ohne genug Runden in den 4 Wochen vergleicht der Coach deine letzten 3 Runden mit den Runden davor.',
      'Im Briefing vor der Runde steht zusätzlich ein Trend: zuerst Rückenwind, sonst eine Warnung. Ein Bereich, der schon als Baustelle genannt ist, wird dabei übersprungen.'
    ]
  },
  {
    version: 'v4.113.0',
    date: 'Ältere Version',
    title: 'Coach wieder einschalten',
    latest: false,
    notes: [
      'Neu im Menü ⋮ unter Einstellungen: „Coach-Hinweise“ schaltet den Coach an oder aus.',
      'Ist der Coach leise, steht unten im Trainingsplan ein Knopf „Coach-Tipps einschalten“.',
      'Die Hinweise beim Abschalten sagen jetzt, wo du den Coach wieder anschaltest.'
    ]
  },
  {
    version: 'v4.112.0',
    date: 'Ältere Version',
    title: 'Coach im Training',
    latest: false,
    notes: [
      'Der Coach begleitet jetzt auch dein Training: Im Trainingsplan steht ein kurzer Hinweis zur nächsten Übung, wo möglich aus deiner Rundenstatistik (z. B. 3-Putts beim Putt-Drill, Abschlagrichtung beim Driver-Drill).',
      'Nach erledigten Blöcken gibt es ein kurzes Lob mit deinem Fortschritt, vor dem Abschluss-Test einen Hinweis zur Routine.',
      'Nach 45 Minuten mit laufendem Timer erinnert dich der Coach an eine kurze Pause, auch wenn der Plan gerade nicht offen ist.',
      'Gehört die Einheit zu einer Turniervorbereitung, zeigt er, die wievielte es ist und wie viele Tage noch bleiben.',
      'Jeder Hinweis lässt sich mit „Danke“ wegklicken, „Coach leise“ schaltet ihn ganz ab.'
    ]
  },
  {
    version: 'v4.111.0',
    date: 'Ältere Version',
    title: 'Dein Coach auf der Runde',
    latest: false,
    notes: [
      'Beim Start einer Runde gibt dir der Coach ein kurzes Briefing: deine größte Baustelle und dein Fehlermuster aus den letzten Runden, ein Aufwärmprogramm und dein Wort für heute.',
      'Auf der Scorekarte meldet er sich höchstens einmal pro Loch mit einem Tipp aus deinen früheren Runden auf diesem Platz. Jeder Tipp sagt dazu, woher er kommt.',
      'Nach einem Doppel-Bogey oder schlechter hilft ein mentaler Reset mit der Atemübung 4-7-8. Über das Coach-Symbol erreichst du ihn jederzeit, mit „Coach leise“ hält er sich zurück.',
      'Turnier-Modus nach Regel 4.3: Ist für den Tag ein Turnier geplant, gibt es nur Briefing und mentale Hilfe, keine Tipps zu einzelnen Löchern.',
      'Nach der Runde fasst der Coach in drei Zeilen zusammen, was gut lief und was am meisten gekostet hat, und schlägt passende Drills vor.'
    ]
  },
  {
    version: 'v4.110.0',
    date: 'Ältere Version',
    title: 'Rückblick nach dem Turnier',
    latest: false,
    notes: [
      'Nach einer Runde oder einem Turnier mit Vorbereitungsplan zeigt der Kalender einen Rückblick: dein Ergebnis im Vergleich zum Schnitt deiner Runden davor.',
      'Abschlag, Annäherung, Kurzspiel und Putten stehen vorher und jetzt nebeneinander – die trainierten Bereiche sind markiert, Pfeile zeigen, was besser oder schlechter lief.',
      'Dazu ein kurzes Fazit und wie viele Einheiten du geschafft hast. Noch keine Runde eingetragen? Ein Tipp öffnet die Scorekarte mit Datum und Platz des Termins.',
      'Auf „Heute“ erinnert dich der Rückblick ein paar Tage lang daran.'
    ]
  },
  {
    version: 'v4.109.0',
    date: 'Ältere Version',
    title: 'Challenge-Pause fürs Turnier',
    latest: false,
    notes: [
      'Beim Planen einer Vorbereitung kannst du deine laufende Challenge bis nach dem Turnier pausieren – so kommen sich Vorbereitung und Challenge nicht in die Quere.',
      'Am Tag nach dem Termin läuft die Challenge automatisch weiter; die offenen Einheiten verschieben sich genau um die Pausentage und stehen schon vorher richtig im Kalender.',
      'Verschiebst du den Termin, wandert das Pausen-Ende mit. Löschst du den Termin oder den Plan, geht die Challenge sofort weiter.'
    ]
  },
  {
    version: 'v4.108.0',
    date: 'Ältere Version',
    title: 'Vorbereitung auf Runde & Turnier',
    latest: false,
    notes: [
      'Bei jedem geplanten Turnier und jeder Runde gibt es im Kalender jetzt „Vorbereiten“: Zeitraum (7, 14 oder 21 Tage) und Einheiten pro Woche wählen – die App plant rückwärts vom Termin.',
      'Erst Technik & Schwächen (aus deiner Performance), in der letzten Woche Kurzspiel & Putten, am Tag davor locker bleiben mit Platzstrategie.',
      'Die Einheiten stehen als Trainings mit fertigem Plan im Kalender und auf „Heute“ – mit Countdown und Fortschritt. Ist dein Training komplett, wird die Einheit automatisch abgehakt.',
      'Unter Plans → Kalender zeigt „Vorbereitung auf Runde & Turnier“ deine Pläne und Termine, für die es noch keinen gibt.'
    ]
  },
  {
    version: 'v4.107.0',
    date: 'Ältere Version',
    title: 'Neue Seite „Heute“',
    latest: false,
    notes: [
      '„Heute“ zeigt oben in einer Karte, was heute ansteht – eine laufende Runde, geplante Termine, dein Training oder die fällige Challenge-Einheit – mit genau einem Startknopf. Steht nichts an, bekommst du einen Vorschlag.',
      '„Spontanes Training“ öffnet die Auswahl von Fokus, Ort und Dauer als Fenster; dein Plan steht sofort.',
      '„Als Nächstes“ zeigt die nächsten drei Termine und Challenge-Einheiten, ein Tipp führt in den Kalender.',
      'Die Golf-Form steht mit Zahl und Status oben rechts. Ein Tipp führt zu Level & Erfolge – dort steht jetzt die große Golf-Form-Karte mit Trend, Runden, Serie, Wochenziel und „Woche teilen“.',
      'Die Challenge findest du jetzt unter Plans → Kalender.'
    ]
  },
  {
    version: 'v4.106.0',
    date: 'Ältere Version',
    title: 'Aufgeräumte Statistik',
    latest: false,
    notes: [
      'Die Statistik zeigt oben nur noch drei große Zahlen: Ø über Par, Ø Putts und deine beste Runde.',
      'Darunter stehen Fairways, Grüns, Strafschläge, Up & Down, Scrambling und Sand Save als Liste – mit Pfeil und Abstand zu deiner Handicap-Klasse.',
      'Ein Tipp auf eine Zahl oder Zeile zeigt wie bisher den Verlauf.'
    ]
  },
  {
    version: 'v4.105.0',
    date: 'Ältere Version',
    title: 'Tagestraining mit Vorschau',
    latest: false,
    notes: [
      'Die Karte „Dein Tagestraining“ zeigt jetzt vor dem Start, was dich erwartet: alle Übungen von heute, nummeriert und mit Minuten.',
      'Fokus und Ort stehen in einer Zeile mit „Ändern“ daneben, die Dauer oben rechts.',
      '„Training starten“ zeigt die XP direkt im Knopf.'
    ]
  },
  {
    version: 'v4.104.0',
    date: 'Ältere Version',
    title: 'Zehn neue Golfer-Avatare',
    latest: false,
    notes: [
      'Für dein Profilbild und deine Golffreunde gibt es zehn weitere gezeichnete Golferinnen und Golfer – jetzt 23 zur Auswahl.'
    ]
  },
  {
    version: 'v4.103.0',
    date: 'Ältere Version',
    title: 'Warm-up: Ablauf und Intensität auf einen Blick',
    latest: false,
    notes: [
      'Statt der Balkengrafik zeigt das Warm-up eine Zeitleiste: Jede Phase ist so breit wie ihre Dauer, je kräftiger die Farbe, desto intensiver.',
      'Ein Strich zeigt, wo du gerade stehst – er läuft mit dem Timer mit.',
      'Darunter stehen alle Phasen mit Zeit und Intensität; die aktuelle ist hervorgehoben. Ein Tipp auf eine Phase springt dorthin.'
    ]
  },
  {
    version: 'v4.102.0',
    date: 'Ältere Version',
    title: 'Aufgeräumter Kopf auf der Drills-Seite',
    latest: false,
    notes: [
      'Thema und Ort wählst du jetzt über zwei Auswahlfelder statt über viele Knöpfe – der erste Drill ist sofort zu sehen.',
      'Darunter zeigt ein Balken, wie viele Drills du heute schon trainiert hast; der Performance-Tipp ist eine schmale Leiste.',
      'Die Anleitung „So trainierst du effektiv“ öffnest du über das ?-Symbol oben rechts.'
    ]
  },
  {
    version: 'v4.101.0',
    date: 'Ältere Version',
    title: 'Scorekarte mit Stableford brutto und netto',
    latest: false,
    notes: [
      'Die Scorekarte zeigt für jeden Spieler unter den Schlägen jetzt auch die Stableford-Punkte brutto und netto – pro Loch, für Out und In und gesamt.',
      'Netto braucht ein Handicap und eine 18-Loch-Runde mit Abschlag; sonst steht dort ein Strich.'
    ]
  },
  {
    version: 'v4.100.1',
    date: 'Ältere Version',
    title: 'Bestball-Aggregat und 4-2-0: Stand als Differenz',
    latest: false,
    notes: [
      'Beim Bestball-Aggregat zeigt der Zwischenstand jetzt nur noch die Differenz wie im Lochspiel – z. B. „Ich & Christian · 1 AUF“ oder AS bei Gleichstand – statt beider Punktestände.',
      'Bei 4-2-0 zählt der Zwischenstand vom Letzten aus: Statt 8 : 2 : 2 steht dort 6 : 0 : 0 – so siehst du sofort, wie weit jemand vorn liegt.'
    ]
  },
  {
    version: 'v4.100.0',
    date: 'Ältere Version',
    title: 'Zwischenstand als Scoreboard',
    latest: false,
    notes: [
      'Beim Scoren steht der Zwischenstand jetzt in einem eigenen Scoreboard: Loch, Par und darunter dein Score zum Par, Stableford brutto und Stableford netto – auch bei großer Schrift ohne Umbrüche.',
      'Bei Matchplay, Vierball und Co. siehst du darunter beide Teams untereinander: wer führt, steht oben, der Stand als Marke (z. B. 1 AUF oder AS für All Square).'
    ]
  },
  {
    version: 'v4.99.1',
    date: 'Ältere Version',
    title: 'Zwei weitere Golfer-Avatare',
    latest: false,
    notes: [
      'Neu dabei: ein Golfer mit Navy-Kappe und weißem Polo und einer ohne Kappe mit Schläger – jetzt sind es 13 Profilbilder, auch für deine Golffreunde.'
    ]
  },
  {
    version: 'v4.99.0',
    date: 'Ältere Version',
    title: 'Vier weitere Golfer-Avatare',
    latest: false,
    notes: [
      'Zu den Profilbildern kommen vier neue Golfer-Porträts dazu – jetzt sind es elf. Du findest sie unter Mein Profil → Profilbild und bei deinen Golffreunden.'
    ]
  },
  {
    version: 'v4.98.0',
    date: 'Ältere Version',
    title: 'Neue Golfer-Avatare – auch für deine Golffreunde',
    latest: false,
    notes: [
      'Die Profilbilder sind neu: sieben gezeichnete Golfer-Porträts mit Kappe vor Fairway-Kulisse ersetzen die bisherigen Figuren. Hattest du eine der alten gewählt, siehst du wieder deine Initialen – such dir einfach ein neues Bild aus.',
      'Unter Golffreunde tippst du auf das Bild vor einem Namen und gibst deinen Freunden ebenfalls einen Avatar – oder Initialen in einer Farbe deiner Wahl.',
      'Die Bilder erscheinen beim Rundenstart in der Mitspieler-Auswahl und auf der Scorekarte neben den Schlägen deiner Mitspieler.',
      'Die Bilder bleiben auf deinem Gerät – deine Freunde wählen ihr eigenes Profilbild in ihrer App.'
    ]
  },
  {
    version: 'v4.97.1',
    date: 'Ältere Version',
    title: 'Kappe statt Mütze',
    latest: false,
    notes: [
      'Der Avatar mit der gestreiften Mütze trägt jetzt eine graue Kappe.'
    ]
  },
  {
    version: 'v4.97.0',
    date: 'Ältere Version',
    title: 'Golfer-Avatare fürs Profilbild',
    latest: false,
    notes: [
      'Unter Mein Profil → Profilbild wählst du jetzt einen von 23 Golfer-Avataren – mit Kappe, Visor, Fischerhut, Wintermütze, Weste, Brille und mehr – oder bleibst bei deinen Initialen.',
      'Die Hintergrundfarbe wählst du wie bisher; die Auswahl zeigt dir dein Bild gleich in jeder Farbe.',
      'Dein Avatar erscheint oben rechts in der Kopfzeile und in deinem Profil.'
    ]
  },
  {
    version: 'v4.96.1',
    date: 'Ältere Version',
    title: 'Eigenes Aufwärmen für Golf-Fitness',
    latest: false,
    notes: [
      'Fitness-Einheiten beginnen jetzt mit einem Fitness-Warm-up ohne Schläger: Gehen auf der Stelle, Arm- und Hüftkreise, Kniebeugen und Rumpfdrehungen.',
      'Das gilt für die Challenge Golf-Fitness und für eigene Challenges, die nur Beweglichkeit oder Kraft & Stabilität trainieren.'
    ]
  },
  {
    version: 'v4.96.0',
    date: 'Ältere Version',
    title: 'Sechs neue Challenges',
    latest: false,
    notes: [
      'Neu unter Challenges: Eisen-Treffer, Wedge-Distanzen, Fairway-Finder, Draw & Fade, Golf-Fitness und Turnier-Vorbereitung – jeweils 14 Tage mit 6 Einheiten, Eingangs- und Abschlusstest.',
      'Alle Einheiten bestehen aus Drills, die es schon in der App gibt – mit Video, Schritten und Material.',
      'Für deine eigene Challenge kannst du jetzt auch Eisen & Treffmoment, Wedge-Distanzen, Fairway treffen, Beweglichkeit sowie Kraft & Stabilität wählen.'
    ]
  },
  {
    version: 'v4.95.1',
    date: 'Ältere Version',
    title: '„Was ist neu?“ zeigt wieder das Neueste',
    latest: false,
    notes: [
      'Der Dialog nach einem Update zeigt jetzt genau die Neuerungen seit deinem letzten Besuch – direkt aus dem Versionsverlauf. Vorher stand dort noch ein alter Text vom Clubhaus-Design.',
      'Hast du mehrere Updates verpasst, siehst du die drei neuesten; der Rest ist einen Tipp entfernt im Versionsverlauf.'
    ]
  },
  {
    version: 'v4.95.0',
    date: 'Ältere Version',
    title: 'Zurücksetzen nur noch unter „Daten verwalten“',
    latest: false,
    notes: [
      'Neu im Menü ⋮: „Daten verwalten“. Nur noch dort setzt du Drill-Fortschritt, Challenge, Weg zu Scratch und den Activity-Verlauf zurück – jeweils mit Angabe, was gelöscht wird, und einem Knopf fürs Backup vorher.',
      'Die Knöpfe „Zurücksetzen“ und „Verlauf leeren“ sind von den Seiten Drills, Challenge, Weg zu Scratch und Activity verschwunden.',
      'Drill-Fortschritt wird immer für alle Drills zurückgesetzt, nicht mehr abhängig vom gewählten Filter.',
      'Eine erledigte Challenge-Einheit oder eine gemeisterte Scratch-Säule wieder zu öffnen, fragt jetzt nach – mit Hinweis, was dabei verloren geht.'
    ]
  },
  {
    version: 'v4.94.0',
    date: 'Ältere Version',
    title: 'Trainings-Timer',
    latest: false,
    notes: [
      'Nach „Training starten“ und „Einheit starten“ (Challenge) läuft unten eine schmale Leiste mit der Trainingszeit mit. Ein Tipp darauf bringt dich zurück zu deinem Plan.',
      'Solange der Timer läuft, bleibt der Bildschirm an.',
      'Der Timer stoppt, wenn alle Blöcke abgehakt sind, die Einheit abgeschlossen ist oder du auf Stopp tippst. Vergessen? Nach der doppelten geplanten Zeit stoppt er von selbst.',
      'Die gemessene Zeit steht im Activity-Verlauf und zählt in deine Trainingszeit.'
    ]
  },
  {
    version: 'v4.93.0',
    date: 'Ältere Version',
    title: 'Breite Zahlen und Platz-Modus',
    latest: false,
    notes: [
      'Überschriften und große Zahlen stehen jetzt in breiter Schrift – wie auf Abschlagtafeln und Entfernungsmarkern.',
      'Während einer Runde wird die Kopfzeile schmal und die Reiter verschwinden: Die Loch-Eingabe beginnt direkt oben.',
      'Deine Schlagzahl ist deutlich größer, Knöpfe und Auswahlfelder haben mehr Kontrast – besser lesbar in der Sonne.'
    ]
  },
  {
    version: 'v4.92.0',
    date: 'Ältere Version',
    title: 'Mehr Details aus Hole19',
    latest: false,
    notes: [
      'Runden importieren ergänzt jetzt auch Runden, die schon in der App sind: Gleiches Datum, gleich viele Löcher und gleiche Schlagzahl gelten als dieselbe Runde. Nur leere Felder werden befüllt, deine eigenen Einträge bleiben unverändert.',
      'Aus Hole19 kommen pro Loch Putts, Fairway (links/getroffen/rechts), Strafschläge, Bunkerschläge, Hcp und Länge – die Statistik rechnet dann mit echten Werten statt mit Rundensummen.',
      'Neu im Rundendetail: Abschlag, Platzlänge, Longest Drive und die Zahl der 1-Putts (wenn keine Putts pro Loch vorliegen).'
    ]
  },
  {
    version: 'v4.91.0',
    date: 'Ältere Version',
    title: 'Level jetzt im Profil',
    latest: false,
    notes: [
      'Level & Erfolge sind von Performance ins Profil umgezogen: Unter deinem Profil zeigt eine Karte Level, XP-Balken und was bis zum nächsten Level fehlt – ein Tipp öffnet alle Details.',
      'Performance hat jetzt nur noch Übersicht, Statistik und Rangliste.',
      'Wie bisher öffnet auch ein Tipp auf die Golf-Form unter Heute die Level-Seite.'
    ]
  },
  {
    version: 'v4.90.1',
    date: 'Ältere Version',
    title: 'Neues Diagramm „Letzte 14 Tage“',
    latest: false,
    notes: [
      'Activity → Verlauf: Das Balkendiagramm hat 14 gleich breite Spalten mit Wochentag und Datum unter jedem Tag. Auch Tage ohne Aktivität sind als leere Spalte sichtbar, heute ist umrandet, eine Linie trennt die Wochen.',
      'Oben steht, an wie vielen der 14 Tage du aktiv warst, darunter die Summe und der Schnitt pro aktivem Tag.'
    ]
  },
  {
    version: 'v4.90.0',
    date: 'Ältere Version',
    title: 'Weniger Text auf allen Seiten',
    latest: false,
    notes: [
      'Alle Seiten durchgesehen: Erklär- und Hinweistexte sind gekürzt oder weggelassen, wo die Bedienung selbsterklärend ist – Heute, Kalender, Challenges, Warm-up, Video, Runde, Statistik, Rangliste, Plätze, Profil, Bag und Golffreunde.',
      'Die wiederholten Hinweise „bleibt nur auf deinem Gerät“ stehen nur noch kurz unter Runden und im Profil.'
    ]
  },
  {
    version: 'v4.89.4',
    date: 'Ältere Version',
    title: 'Play aufgeräumt – weniger Erklärtext',
    latest: false,
    notes: [
      'Play → Runde: Der Erklärtext über „Neue Runde starten“ und der Hinweis am Seitenende sind weg. Das Warm-up zeigt nur noch „Zeit bis zum Abschlag“ und die drei Zeiten.',
      'Kleiner Fehler beim Laden der App behoben.'
    ]
  },
  {
    version: 'v4.89.3',
    date: 'Ältere Version',
    title: 'Lochwechsel springt nach oben',
    latest: false,
    notes: [
      'Wechselst du beim Spielen das Loch – mit „Loch weiter/zurück“, über die Lochübersicht oder automatisch per GPS –, springt die Seite wieder nach oben zum neuen Loch. Kein Hochscrollen mehr.'
    ]
  },
  {
    version: 'v4.89.2',
    date: 'Ältere Version',
    title: 'Wertung heißt jetzt Rangliste',
    latest: false,
    notes: [
      'Die Rubrik unter Performance heißt jetzt „Rangliste“ statt „Wertung“.'
    ]
  },
  {
    version: 'v4.89.1',
    date: 'Ältere Version',
    title: 'Wertung nur noch unter Performance',
    latest: false,
    notes: [
      'Die Jahreswertung steht nicht mehr unter Activity → Runden, sondern nur noch unter Performance → Wertung. Unter Runden führt ein Hinweis direkt dorthin.'
    ]
  },
  {
    version: 'v4.89.0',
    date: 'Ältere Version',
    title: 'Neue Rubrik: Performance → Wertung',
    latest: false,
    notes: [
      'Unter Performance gibt es jetzt die Rubrik „Wertung“ mit der Tabelle aller gewerteten Spiele – je Jahr oder als Gesamtwertung über alle Jahre.',
      'Darunter steht deine Bilanz mit jedem Golffreund über alle Jahre (Duell und im Team). Ein Tipp öffnet die Details auf der Freundesseite.',
      'Auch die Gesamtwertung lässt sich als Bild oder Text teilen.'
    ]
  },
  {
    version: 'v4.88.0',
    date: 'Ältere Version',
    title: 'Jahreswertung teilen und Bilanz mit deinen Golffreunden',
    latest: false,
    notes: [
      'Jahreswertung teilen: als Bild (Tabelle mit Medaillen und deinen Duellen) oder als Text, z. B. für die WhatsApp-Gruppe.',
      'Golffreunde: Unter jedem Namen steht eure Bilanz im aktuellen Jahr – im Duell gegeneinander und im Team zusammen (Siege–geteilt–Niederlagen).',
      'Tipp auf einen Golffreund zeigt die Bilanz je Jahr und insgesamt sowie die gemeinsamen Spiele. Ein Tipp auf ein Spiel öffnet die Runde.'
    ]
  },
  {
    version: 'v4.87.0',
    date: 'Ältere Version',
    title: 'Spielformen als zusätzliches Spiel – beenden und neu starten',
    latest: false,
    notes: [
      'Das Einzel-Scoring läuft jetzt immer mit: Jeder Spieler hat seine eigene Zeile, die Einzelwertung (Stableford bzw. Brutto) bleibt stehen. Die Spielform kommt als Spiel dazu.',
      'Ein Spiel lässt sich beenden, z. B. wenn der Rückstand zu groß ist – es zählt der Stand beim Beenden. Danach startest du auf derselben Runde ein weiteres Spiel, ab einem beliebigen Loch. Beendete Spiele kannst du fortsetzen oder löschen.',
      'Ausnahme Vierer, Greensome und Scramble: Auf diesen Löchern gibt es nur den Team-Score, kein Einzel-Scoring (keine Putts, Fairways usw.). Team-Löcher zählen nicht für deine persönliche Statistik; Löcher mit eigenem Score in derselben Runde schon. Reine Team-Runden erscheinen trotzdem in der Rundenliste, in der Jahreswertung und zählen für Serie und XP.',
      'Jahreswertung: Jedes entschiedene oder beendete Spiel zählt einzeln. Runden ohne Spiel zählen wie bisher nach der Einzelwertung.',
      'Rundendetail, Text und Bild zeigen alle Spiele der Runde mit ihrem Lochbereich. Bestehende Runden mit Spielform werden automatisch übernommen.'
    ]
  },
  {
    version: 'v4.86.1',
    date: 'Ältere Version',
    title: 'Bestball-Aggregat: neue Zählweise mit Birdie-Bonus',
    latest: false,
    notes: [
      'Pro Loch gibt es 1 Punkt für den besten Ball und 1 Punkt für die Summe beider Scores. Bei Gleichstand bekommt niemand den Punkt (bisher je ½).',
      'Neu: Jedes Brutto-Birdie bringt dem Team 1 Extrapunkt, jedes Eagle 2 (ein Albatros 3). Spielen beide im Team ein Birdie, zählen beide.',
      'Bereits gespielte Bestball-Aggregat-Runden werden automatisch nach der neuen Zählweise berechnet – auch in der Jahreswertung.'
    ]
  },
  {
    version: 'v4.86.0',
    date: 'Ältere Version',
    title: 'Spielform nachträglich ändern',
    latest: false,
    notes: [
      'Die Spielform lässt sich jetzt auch nach dem Start ändern – während der Runde und bei fertigen Runden im Rundendetail. Tipp auf „Spielform ändern“ in der Ergebniskarte, bei einer Zählspiel-Runde mit Mitspielern auf „Spielform wählen“.',
      'Spielform, Teams und Netto/Brutto werden wie beim Start gewählt. Alle eingetragenen Schläge bleiben erhalten; Spielstand, Ergebnis, Bild, Jahreswertung und Statistik rechnen sich sofort neu.',
      'Wechselst du zwischen Team-Formen (z. B. von Vierball zu Vierer), bleibt deine Teamaufteilung erhalten – auch beim Anlegen einer Runde.'
    ]
  },
  {
    version: 'v4.85.0',
    date: 'Ältere Version',
    title: 'Neue Spielform 4-2-0 und Spielform im Ergebnisbild',
    latest: false,
    notes: [
      'Neue Spielform für drei Spieler: 4-2-0. Auf jedem Loch gibt es 6 Punkte – 4 für den Besten, 2 für den Zweiten, 0 für den Letzten. Bei Gleichstand wird geteilt (3-3-0, 4-1-1, 2-2-2). Netto mit voller Vorgabe, bezogen auf den besten Spieler.',
      'Beim Scoren steht der Punktestand direkt beim Loch, die Ergebniskarte zeigt die Punkte je Loch. 4-2-0 zählt voll für deine Statistik und in der Jahreswertung.',
      'Beim Teilen als Bild steht die Spielform jetzt im Kopf und in einem eigenen Block: Ergebnis („Ich gewinne 3 & 2“), Teams bzw. Spieler mit Sieger, bei Bestball-Aggregat die Punkte, bei Skins der Stand – und darunter das Ergebnis Loch für Loch in den Teamfarben.',
      'Bei Vierer, Greensome und Scramble zeigt die Scorekarte im Bild eine Zeile pro Team und den Team-Score statt eigener Stableford-Punkte.',
      'Skins: Nach 18 Löchern heißt es jetzt „gewinnt“ statt „führt“.'
    ]
  },
  {
    version: 'v4.84.1',
    date: 'Ältere Version',
    title: 'Matchplay: Scorekarte über alle 18 Löcher',
    latest: false,
    notes: [
      'Ist ein Match vorzeitig entschieden (z. B. „3 & 2“), scort ihr einfach bis Loch 18 weiter – die App sagt das jetzt direkt beim Spielstand.',
      'Score, Stableford, Differential und Statistik zählen über alle Löcher. Das Matchergebnis bleibt beim Stand der Entscheidung; die Löcher danach sind in der Ergebniskarte blass markiert.'
    ]
  },
  {
    version: 'v4.84.0',
    date: 'Ältere Version',
    title: 'Spielformen und Jahreswertung',
    latest: false,
    notes: [
      'Beim Anlegen einer Runde wählst du jetzt die Spielform: Zählspiel, Matchplay, Vierball-Bestball, Bestball-Aggregat, Vierer (Foursome), Greensome, Texas Scramble oder Skins.',
      'Teams teilst du mit einem Tipp ein (Team A / Team B). Die App prüft, ob die Spielerzahl passt, z. B. Matchplay zu zweit und Bestball-Aggregat 2 gegen 2.',
      'Netto oder brutto: Auf einem hinterlegten 18-Loch-Platz rechnet die App die Vorgaben nach WHS-Empfehlung – Lochspiel 100 %, Vierball 90 %, Vierer 50 % der Summe, Greensome 60/40 %, Scramble 35/15 % bzw. 25/20/15/10 %.',
      'Beim Scoren steht der Spielstand direkt unter der Lochnummer („Ich & Anna 2 auf“, „Dormie“, „gewinnt 3 & 2“), dazu wer auf diesem Loch einen Vorgabeschlag bekommt. Unten siehst du das Ergebnis Loch für Loch.',
      'Bei Vierer, Greensome und Scramble tragt ihr nur den Team-Score ein. Diese Runden zählen nicht für deine persönliche Statistik, das Differential und die Golf-Form.',
      'Die Spielform steht in der Rundenliste, im Rundendetail und beim Teilen als Text.',
      'Neu unter Activity → Runden: die Jahreswertung. Für jedes Jahr gibt es eine Rangliste mit dir und deinen Mitspielern: Siege, Teilungen, Niederlagen und Punkte (Sieg 1, geteilt ½). Dazu kommt deine Bilanz gegen jeden Einzelnen.',
      'Gewertet werden abgeschlossene Runden mit Mitspielern – Matchplay & Co. nach dem Ergebnis, Skins nach gewonnenen Skins, Zählspiel nach der Wertung. Teamsiege zählen für beide Partner.'
    ]
  },
  {
    version: 'v4.83.0',
    date: 'Ältere Version',
    title: 'Drills neu sortiert: nach Thema und Ort',
    latest: false,
    notes: [
      'Die Drills heißen jetzt wie die Bereiche unter Performance: Abschlag, Annäherung, Kurzspiel, Putten – dazu Grundlagen, Platz & Kopf und Fitness. „Draw & Fade“ gehört zur Annäherung, „Warm-up & Platz“ heißt „Platz & Kopf“.',
      'Wo du trainierst, wählst du in einer zweiten Reihe: Überall, Range, Übungsgrün oder Zuhause. Die bisherigen Winter- und Indoor-Drills stehen jetzt bei ihrem Thema, z. B. die Putt-Drills fürs Wohnzimmer unter Putten. Jede Übung zeigt, wo sie geht.',
      'Die Drills-Seite startet mit „Alle“. Liegt ein Bereich laut deinen Runden besonders zurück, zeigt sie ihn als Tipp an.',
      'Unter Performance → Übersicht führen „Passende Drills“ direkt zur Rubrik. Drills für zu Hause zählen jetzt auch beim Training des jeweiligen Bereichs.',
      'Tagestraining, Kalender und Challenges nutzen dieselben Namen. Neu: „Fitness“ als Fokus im Tagestraining und im Kalender-Plan – dann ohne Golf-Warm-up und mit Ort „Zuhause“.',
      'Dein Fortschritt (Stufen, XP, Verlauf) bleibt unverändert.'
    ]
  },
  {
    version: 'v4.82.0',
    date: 'Ältere Version',
    title: 'Trainingsvorschlag im Kalender',
    latest: false,
    notes: [
      'Planst du im Kalender ein Training, schlägt die App vor, woran du arbeiten solltest – passend zu deiner aktuellen Performance.',
      'Grundlage sind deine letzten 10 Runden (Fairways, Grüns in Regulation, Up & Down, Putts im Vergleich zu deinem Handicap), mit getrackten Schlägen deine Strokes Gained – und wie oft du jeden Bereich in den letzten Wochen trainiert hast.',
      'Der Vorschlag nennt den Grund, z. B. „Up & Down 22 % ≈ Niveau HCP 30 – schwächer als dein HCP 18,4 · seit 3 Wochen nicht trainiert“, und zeigt die passenden Übungen.',
      'Fokus, Ort und Dauer kannst du anpassen oder den Plan weglassen. Am Trainingstag startet „Plan starten“ dein Tagestraining genau mit diesen Einstellungen.',
      'Der Plan steht auch in der Terminkarte und beim Export in den Handy-Kalender.'
    ]
  },
  {
    version: 'v4.81.0',
    date: 'Ältere Version',
    title: 'Mein Profil',
    latest: false,
    notes: [
      'Neu: dein eigenes Profil – oben rechts über den runden Knopf mit deinen Initialen oder im Menü ⋮ unter „Mein Profil“.',
      'Trag Name, Heimatclub, Heimatplatz, Handicap-Index und ein Ziel-Handicap ein. Die App begrüßt dich mit Namen und zeigt, wie weit es noch bis zu deinem Ziel ist.',
      'Abschlag (Weiß, Gelb, Blau, Rot), Wertung (Herren/Damen) und Spielhand gehören auch dazu. Neue Runden starten mit deinem Heimatplatz, Abschlag und deiner Wertung.',
      'Auf der Profilseite siehst du deine Runden, Trainingstage, die beste 18-Loch-Runde und dein Level. Beim Teilen einer Runde steht dein Vorname statt „Ich“.',
      'Das Profil bleibt nur auf deinem Gerät und ist im Backup enthalten.'
    ]
  },
  {
    version: 'v4.80.0',
    date: 'Ältere Version',
    title: 'Kalender unter Plans',
    latest: false,
    notes: [
      'Neu unter Plans: der Kalender. In der Monatsansicht siehst du alle Einheiten deiner laufenden Challenge, deine gespielten Runden und die Tage, an denen du trainiert hast.',
      'Plane Trainings, Runden und Turniere mit Datum, Uhrzeit, Ort bzw. Platz und Notiz. Trainings lassen sich für 4, 8 oder 12 Wochen jede Woche wiederholen.',
      'Tipp auf einen Tag zeigt, was ansteht: Challenge-Einheit öffnen, geplante Runde mit dem Platz direkt starten, Termin abhaken, ändern oder löschen. Ist an dem Tag eine Runde gespielt, gilt der Termin als erledigt.',
      '„Demnächst“ listet die nächsten Termine. Mit „Handy“ bzw. „Alle kommenden in den Handy-Kalender“ übernimmst du Termine als Kalenderdatei in deinen normalen Kalender.',
      'Unter Plans → Heute erscheint dein nächster geplanter Termin der kommenden 7 Tage. Die Termine sind im Backup enthalten.'
    ]
  },
  {
    version: 'v4.79.0',
    date: 'Ältere Version',
    title: 'Neue Drill-Rubrik: Fitness für Golfer',
    latest: false,
    notes: [
      'Unter Drills gibt es die Rubrik „Fitness“ mit 14 Übungen für zu Hause – jede mit Video vom Deutschen Golf Verband (Reihen „Golf&Fitness“ und „Golf&Gesundheit“).',
      'Beweglichkeit: Schulter-Außenrotation, Trapez-Rotation, Schulterzug, Vorbeuge, Hüfte und Brustwirbelsäule mobilisieren.',
      'Kraft: Stork-Turns, Pallof-Rotation, Step-Up mit Rotation, Rotation gegen Widerstand. Stabilität: Lastheben, vorgebeugtes Rudern, rumänisches Kreuzheben, Liegestütz.',
      'Fitness-Übungen zählen wie alle Drills für Stufen, XP und Golf-Form. Über den Übungen stehen Hinweise zu Aufbau und Sicherheit.'
    ]
  },
  {
    version: 'v4.78.0',
    date: 'Ältere Version',
    title: 'Schlägerempfehlung mit deinen echten Weiten und Hindernissen',
    latest: false,
    notes: [
      'Die Schlägerempfehlung in der GPS-Box nimmt jetzt deine gemessenen Weiten: Hast du einen Schläger mindestens 3× gemessen oder getrackt, rechnet sie mit deinem Schnitt („Eisen 7 · Ø 133 m, 4× gemessen“), sonst mit den Weiten aus „Mein Bag“.',
      'Hast du Grünanfang und -ende eingemessen, sagt die App, ob der Schläger zwischen beiden landet.',
      'Bei eingemessenen Bunkern und Wasser vor dir: mit welchem Schläger du sicher drüber kommst und mit welchem du sicher davor bleibst (je 10 m Abstand). Bei Vorlage-Punkten: welcher Schläger dich hinbringt. Hindernisse außer Reichweite blendet die App aus.',
      'Ist das Grün zu weit, zeigt die App deinen längsten Schläger und wie viel danach etwa bleibt.'
    ]
  },
  {
    version: 'v4.77.1',
    date: 'Ältere Version',
    title: 'Gesamtschläge auf der Scorekarte',
    latest: false,
    notes: [
      'Die Scorekarte passt jetzt ganz aufs Handy: Neben „In“ siehst du die Spalte „Ges.“ mit den Gesamtschlägen, ohne seitlich zu wischen – für dich und deine Mitspieler.',
      'Auch auf dem Bild zum Teilen steht bei 18 Loch neben „Out“ und „In“ jetzt das Gesamt-Ergebnis.'
    ]
  },
  {
    version: 'v4.77.0',
    date: 'Ältere Version',
    title: 'Ergebnis als Bild teilen',
    latest: false,
    notes: [
      'Im Rundendetail macht „Als Bild teilen“ aus deiner Runde eine Scorekarten-Grafik – fertig für WhatsApp, Instagram und Co.',
      'Auf dem Bild: Platz, Datum, Score zu Par, Stableford-Punkte, Putts, Fairways, Grüns in Regulation, Birdies und die Scorekarte mit Birdie-Kreisen und Bogey-Quadraten. Mit Mitspielern stehen ihre Zeilen und die Wertung mit drauf.',
      'Am Handy öffnet sich das Teilen-Menü; am Computer wird das Bild heruntergeladen. Der Text zum Teilen bleibt unter „Als Text“.'
    ]
  },
  {
    version: 'v4.76.0',
    date: 'Ältere Version',
    title: 'Mitspieler auf der Scorekarte mit Stableford',
    latest: false,
    notes: [
      'Neu im Menü ⋮: Golffreunde – deine festen Mitspieler mit Handicap-Index, ähnlich wie „Mein Bag“. Dort siehst du auch, wie oft ihr zusammen gespielt habt.',
      'Beim Start einer Runde wählst du bis zu 3 Golffreunde mit einem Tipp aus oder trägst jemand anderen ein; neue Namen merkt sich die App als Golffreund. Während der Runde kannst du noch jemanden dazunehmen.',
      'In der Loch-Eingabe zählst du die Schläge deiner Mitspieler mit ± oder einem Tipp auf „Par“. Die Scorekarte zeigt eine Zeile pro Spieler.',
      'Die Wertung zeigt Brutto zu Par und – auf 18 Loch eines hinterlegten Platzes mit Handicap-Index – Spielvorgabe und Stableford-Punkte netto für alle, sortiert nach Punkten.',
      'Die Wertung steht im Rundendetail und beim Teilen des Ergebnisses. Deine Statistiken zählen weiterhin nur deine eigenen Schläge.'
    ]
  },
  {
    version: 'v4.75.0',
    date: 'Ältere Version',
    title: 'Schläge tracken: Strokes Gained und Streuung',
    latest: false,
    notes: [
      'In der Loch-Eingabe (GPS an) trackst du jetzt jeden Schlag: Lage und Schläger wählen, „von hier“ tippen – am Grün „Ball auf dem Grün“. Die App schlägt Lage und Schläger vor; die Putts trägst du wie gewohnt ein.',
      'Strokes Gained für Abschlag, Annäherung, Kurzspiel und Putten unter Performance → Statistik – verglichen mit einem Tour-Profi (Broadie-Baseline). Ein Loch zählt, wenn Schläge + Putts + Strafschläge den Score ergeben; die App zeigt das direkt an.',
      'Streuung je Schläger: wohin deine Bälle relativ zur Linie zur Grünmitte gehen – links/rechts und kurz/lang, mit Schnitt und Anteil innerhalb ±10 m.',
      'Getrackte Weiten fließen in „Mein Bag“ ein. In der Rundenübersicht steht Strokes Gained pro Runde; jeder Bereich hat einen Verlauf über deine Runden.'
    ]
  },
  {
    version: 'v4.74.0',
    date: 'Ältere Version',
    title: 'Grünanfang, Grünende, Hindernisse und automatischer Lochwechsel',
    latest: false,
    notes: [
      'Unter „Einmessen“ in der Loch-Eingabe merkst du dir neben der Grünmitte jetzt auch Grünanfang und Grünende – danach siehst du alle drei Entfernungen auf einen Blick.',
      'Bunker, Wasser, Vorlage-Punkte und andere Hindernisse kannst du genauso einmessen (bis zu 8 pro Loch). Sie erscheinen nach Entfernung sortiert; Hindernisse hinter dem Grün oder hinter dir blendet die App aus.',
      'Automatischer Lochwechsel: Trägst du den Score ein und gehst dann mehr als 60 m weiter, springt die App zum nächsten Loch. Trägst du Scores erst später ein, ohne dich zu bewegen, passiert nichts. Ein Tipp auf die Zeile darunter schaltet es aus.',
      'Alle Punkte bleiben nur auf deinem Gerät, sind im Backup enthalten und lassen sich unter Play → Plätze zusammen mit den Grüns löschen.'
    ]
  },
  {
    version: 'v4.73.2',
    date: 'Ältere Version',
    title: 'Golf-Form wieder auf der Startseite, Menü am Handy voll erreichbar',
    latest: false,
    notes: [
      'Das Menü ⋮ endet am Handy jetzt über der Tab-Leiste und lässt sich scrollen – auch die letzten Einträge (Daten sichern, Versionsverlauf) sind wieder antippbar, selbst bei großer Schrift.',
      'Die Golf-Form steht wieder ganz oben auf Plans → Heute – am großen Bildschirm links neben deinen Karten. Ein Tipp darauf öffnet Performance → Level.',
      'Läuft eine Runde, steht die Karte „Weiter auf Loch …“ darüber.'
    ]
  },
  {
    version: 'v4.73.1',
    date: 'Ältere Version',
    title: 'Performance in den Farben der App',
    latest: false,
    notes: [
      'Die Balken der Performance-Übersicht nutzen jetzt die Farben des Green-Buch-Designs: Abschlag, Annäherung und Putten in Fairway-Grün, Kurzspiel in Bunkersand.',
      'Die Trainingsdisziplin verläuft von Sand („Unregelmäßig“) zu sattem Grün („Konsequent“) statt von Rot zu Grün – auch im Dark Mode passend.'
    ]
  },
  {
    version: 'v4.73.0',
    date: 'Ältere Version',
    title: 'Neue Navigation: Plans · Drills · Activity · Performance · Play',
    latest: false,
    notes: [
      'Die Tab-Leiste hat jetzt fünf Bereiche: Plans (Startseite mit Tagestraining und Challenges), Drills (Drills, Schlagtechnik, Video), Activity (Verlauf und alle Runden), Performance (Übersicht, Statistik, Level) und Play (Runde scoren, Warm-up, Plätze).',
      'Läuft gerade eine Runde, steht auf der Startseite ganz oben „Weiter auf Loch …“ – ein Tipp führt direkt zur Scorekarte.',
      'Performance → Übersicht ist neu: oben deine Trainingsdisziplin der letzten 4 Wochen als Farbbalken, darunter Abschlag, Annäherung, Kurzspiel und Putten mit Balken (100 % = Scratch-Niveau) und Strichen für deine Trainingswochen. Ein Tipp auf einen Bereich öffnet die Detail-Analyse mit Verlauf. Der Tab Performance startet immer mit dieser Übersicht.',
      'Das Warm-up mit Timer findest du jetzt unter Play – direkt unter „Neue Runde starten“ und als eigener Reiter.',
      'Die Golf-Form steht jetzt bei Performance → Level, die letzte Runde mit HCP und Score-Leck unter der Übersicht.',
      'Activity → Verlauf zeigt die letzten 14 Tage, den Fortschritt nach Bereichen und den Zeitverlauf aller Einheiten und Runden.',
      'Golfregeln, Weg zu Scratch, Schläger-Vergleich, Mein Bag und die Range-Checkliste findest du im Menü ⋮ rechts oben.'
    ]
  },
  {
    version: 'v4.72.1',
    date: 'Ältere Version',
    title: 'Warm-up hakt sich nicht mehr von selbst ab',
    latest: false,
    notes: [
      'Ein gestarteter und dann liegen gelassener Warm-up-Timer hat beim späteren Öffnen der App alle Phasen abgehakt – teils sogar für den nächsten Tag – und dafür XP vergeben.',
      'Jetzt zählt das Warm-up nur, wenn du innerhalb von 10 Minuten nach dem Ende zurück in der App bist und der Tag noch derselbe ist. Sonst wird der Timer zurückgesetzt („Abgelaufen“) und nichts abgehakt.'
    ]
  },
  {
    version: 'v4.72.0',
    date: 'Ältere Version',
    title: 'Erfolgsmeldung mit Ton',
    latest: false,
    notes: [
      'Wenn du ein Training abschließt, eine Runde beendest oder eine Challenge-Einheit schaffst, erscheint oben eine kleine Erfolgsmeldung mit kurzer Fanfare.',
      'Gilt für das fertige Warm-up, den komplett erledigten Trainingsplan, beendete und schnell eingetragene Runden sowie jede Challenge-Einheit – die letzte Einheit einer Challenge wird extra gefeiert.',
      'Den Ton (und die Vibration) kannst du im Menü unter „Einstellungen → Ton bei Erfolgen“ ausschalten. Die Meldung verschwindet von selbst oder per Antippen.'
    ]
  },
  {
    version: 'v4.71.1',
    date: 'Ältere Version',
    title: 'Schrift wieder in normaler Breite',
    latest: false,
    notes: [
      'Überschriften und große Zahlen werden nicht mehr in die Breite gezogen und wirken dadurch nicht mehr verzerrt.',
      'Gilt auch für das Bild zum Teilen deiner Woche und die Beschriftungen der Technik-Grafiken.',
      'Die Schrift lädt etwas schneller, weil die breiten Varianten nicht mehr heruntergeladen werden.',
      'Der Strich über dem aktiven Bereich in der unteren Navigation sitzt jetzt genau auf der Trennlinie statt lose darüber.'
    ]
  },
  {
    version: 'v4.71.0',
    date: 'Ältere Version',
    title: 'Neues Aussehen: Green-Buch',
    latest: false,
    notes: [
      'Die Kopfbereiche (Golf-Form, Warm-up-Timer, Level) zeigen jetzt Höhenlinien – wie die Grün-Skizzen in einem Yardage-Buch.',
      'Neue Schrift Archivo: normal für Texte, breit und kräftig für Überschriften und große Zahlen – wie auf Abschlagtafeln und Entfernungsmarkern.',
      'Bunkersand statt Gelb als Akzentfarbe, ein tieferes Grün für die Kopfbereiche.',
      'Straffere Formen: Knöpfe, Karten und Filter sind weniger rund. Unten in der Navigation markiert ein Strich den aktiven Bereich.',
      'Das Bild zum Teilen deiner Woche hat das neue Aussehen.'
    ]
  },
  {
    version: 'v4.70.0',
    date: 'Ältere Version',
    title: 'Flugkurve zum Antippen',
    latest: false,
    notes: [
      'In der Video-Schwunganalyse kannst du die Flugbahn deines Balls einzeichnen – wie im Fernsehen.',
      'Tippe den Ball an drei Stellen an: beim Abflug, am höchsten Punkt und bei der Landung (oder dort, wo er aus dem Bild verschwindet) – jeweils in dem Videobild, in dem er dort ist. Die App legt eine Kurve hindurch.',
      'Beim Abspielen wächst die Kurve zeitgleich mit dem Ball mit. Hat die automatische Analyse den Treffmoment gefunden, springt die App für den Abflug direkt dorthin.',
      '„Clip mit Flugkurve speichern“ macht daraus ein Video zum Teilen – ab 1 s vor dem Treffmoment bis kurz nach der Landung.'
    ]
  },
  {
    version: 'v4.69.0',
    date: 'Ältere Version',
    title: 'Automatische Schwunganalyse',
    latest: false,
    notes: [
      'In der Video-Schwunganalyse gibt es „Schwung automatisch analysieren“: Die App erkennt deinen Körper Bild für Bild und setzt Setup, Top, Treffmoment und Finish selbst.',
      'Dazu bekommst du vier Kennzahlen mit Ampel und Tipp: Tempo (Rückschwung zu Abschwung, ideal etwa 3 : 1), Kopfbewegung bis zum Treffmoment, ob du deinen Oberkörperwinkel hältst, und wie gestreckt der führende Arm im Top ist.',
      'Über dem Video zeichnet die App deine Körperlinien und den Weg deiner Hände ein – gelb im Rückschwung, blau im Abschwung.',
      'Alles läuft auf deinem Handy, das Video verlässt das Gerät nicht. Beim ersten Mal lädt die App die Bewegungserkennung (ca. 25 MB), danach geht es auch offline.'
    ]
  },
  {
    version: 'v4.68.0',
    date: 'Ältere Version',
    title: 'GPS: Schlägervorschlag und Schlag messen',
    latest: false,
    notes: [
      'Unter der Entfernung zum Grün schlägt die App den passenden Schläger aus deinem Bag vor – zum Beispiel „Eisen 7 (110–130 m)“ oder „weiter als dein Driver – vorlegen?“.',
      'Neu: „Schlag messen“. Vor dem Schlag tippen, zum Ball gehen, Schläger wählen, „Am Ball – speichern“. Die Weite misst die App per GPS; der vorgeschlagene Schläger ist schon ausgewählt.',
      'In „Mein Bag“ stehen deine gemessenen Weiten pro Schläger (Schnitt, typischer Bereich, weitester Schlag). Ab 3 Messungen übernimmst du den Bereich mit einem Tipp als Weite des Schlägers.',
      'GPS misst bis zum Ball, also mit Ausrollen – bei Driver und Hölzern ist der Carry etwas kürzer. Die Messungen sind im Backup enthalten.'
    ]
  },
  {
    version: 'v4.67.0',
    date: 'Ältere Version',
    title: 'GPS: Entfernung zum Grün',
    latest: false,
    notes: [
      'In der Loch-Eingabe gibt es oben einen GPS-Kasten: Tippe auf „GPS an“, und die App zeigt die Entfernung von deinem Standort zur Grünmitte – sie aktualisiert sich, während du gehst.',
      'Die Grüns merkst du dir selbst: Beim ersten Mal auf dem Platz stellst du dich in die Mitte des Grüns und tippst „Grün hier merken“. Ab dann kennt die App das Loch – auf eigenen und hinterlegten Plätzen.',
      'Die Genauigkeit steht daneben (grün = gut, rot = ungenau). Bei mehr als ±30 m speichert die App kein Grün.',
      'GPS läuft nur, solange die Loch-Eingabe offen ist, und pausiert bei ausgeschaltetem Bildschirm. Dein Standort bleibt auf dem Gerät; die gemerkten Grüns sind im Backup enthalten.',
      'Unter „Plätze“ siehst du, wie viele Grüns pro Platz gespeichert sind, und kannst sie dort wieder löschen.'
    ]
  },
  {
    version: 'v4.66.0',
    date: 'Ältere Version',
    title: 'Golf-Form mit deinen Rundenergebnissen',
    latest: false,
    notes: [
      'Die Golf-Form zählt jetzt nicht nur, wie viel du trainierst und spielst, sondern auch, wie gut deine Runden waren – gemessen an deinem Handicap.',
      'Verglichen wird mit dem Score, der für dein Handicap typisch ist (mit Abschlag über das Score-Differential). Bei HCP 30 sind ein paar Schläge Unterschied normal, bei HCP 4 eine starke oder schwache Runde.',
      'Es zählen die Runden der letzten 6 Wochen, neuere mehr als ältere; 9-Loch-Runden halb. Ab etwa zwei frischen Runden machen die Ergebnisse bis zu 40 % der Golf-Form aus.',
      'Grundlage ist der HCP-Index, der bei der Runde eingetragen ist, sonst dein eigener. Auf „Heute“ steht unter der Form, wie deine letzten Runden im Vergleich zu deinem Handicap waren.'
    ]
  },
  {
    version: 'v4.65.0',
    date: 'Ältere Version',
    title: 'Quoten auch in der Rundenübersicht',
    latest: false,
    notes: [
      'Nach dem Beenden und beim Öffnen einer gespeicherten Runde stehen dieselben zwei Zeilen wie bei der Loch-Eingabe: Fairway und GIR, darunter Up & Down, Scrambling und Sand Save.',
      'Up & Down und Scrambling stehen dadurch nicht mehr zusätzlich in der Textzeile darunter.'
    ]
  },
  {
    version: 'v4.64.0',
    date: 'Ältere Version',
    title: 'Quoten direkt bei der Loch-Eingabe',
    latest: false,
    notes: [
      'Unter der Lochnummer stehen jetzt zwei schmale Zeilen mit den Quoten der laufenden Runde (z. B. 2/4): Fairway und GIR, darunter Up & Down, Scrambling und Sand Save.',
      'Das aktuelle Loch ist farbig markiert: grün mit Häkchen, wenn es geklappt hat, rot, wenn nicht.',
      'Alles ergibt sich aus deinen Eingaben (Schläge, Putts, Abschlag, Sandschläge) – nichts zusätzlich einzutragen.',
      'Sand Save erscheint, sobald du in der Runde einen Sandschlag eingetragen hast.'
    ]
  },
  {
    version: 'v4.63.0',
    date: 'Ältere Version',
    title: 'Loch-Eingabe aufgeräumt, Scorekarte mit Fairway und GIR',
    latest: false,
    notes: [
      'Hinterlegte Plätze: Das Par jedes Lochs ist vom Platz vorgegeben und lässt sich beim Scoren nicht mehr versehentlich umstellen. Bei eigenen Plätzen kannst du es weiter ändern.',
      'Neue Reihenfolge bei der Eingabe: Par, Schläge, Putts, Abschlag, Strafschläge und Sandschläge – der Schlag ins Grün kommt jetzt als letzter Schritt.',
      '„Grün in Regulation“ steht jetzt beim Schlag ins Grün statt beim Abschlag.',
      'Die Scorekarte zeigt zwei neue Zeilen: Fairway (✓ getroffen, ← links, → rechts verfehlt) und GIR (✓ Grün in Regulation).'
    ]
  },
  {
    version: 'v4.62.0',
    date: 'Ältere Version',
    title: 'Neues Aussehen: Clubhaus-Design',
    latest: false,
    notes: [
      'Neue Schrift: Barlow für Texte, Barlow Condensed für Überschriften und große Zahlen – wie auf den Anzeigetafeln am Platz. Scores, Putts und Prozentwerte sind damit auf einen Blick lesbar.',
      'Einheitliche Karten auf allen Seiten: weiße Karten mit feiner Linie, darin ruhige graue Kacheln. Keine doppelten Schatten mehr.',
      'Kopfbereiche (Golf-Form, Warm-up-Timer, Level) in dunklem Clubhaus-Grün mit Mähstreifen, Akzentfarbe ist das Gelb der Fahne. Hinweise wie das Score-Leck stehen auf sandfarbenem Grund.',
      'Unter-Navigation (Drills, Warm-up, Challenge bzw. Schlagtechnik, Vergleich, Video) jetzt als Reiter mit Unterstrich – klar als Ebene unter der Hauptleiste erkennbar.',
      'Grafiken ohne leere Flächen: Draufsicht, Vergleich, Streuungskegel und Warm-up-Verlauf füllen ihre Karte. Der Warm-up-Verlauf zeigt die Intensität in Grüntönen.',
      'Großer Bildschirm: Auf „Heute“ steht die Golf-Form links, alles andere rechts. Runden, Bag und Plätze in angenehmer Lesebreite, Titelbilder nicht mehr riesig.'
    ]
  },
  {
    version: 'v4.61.1',
    date: 'Ältere Version',
    title: '„Schlag ins Grün“ klar definiert',
    latest: false,
    notes: [
      '„Schlag ins Grün“ meint nur den ersten vollen Schlag aufs Grün (ab ca. 40 m, bei Par 3 den Abschlag). Chips und Pitches rund ums Grün gehören nicht hierher – die wertet die App über Up & Down und Scrambling aus.',
      'Liegst du nach einem Notschlag schon nah am Grün, lässt du das Feld einfach leer.',
      'Der Hinweis steht jetzt direkt bei der Eingabe sowie in der Statistik und im Verlauf. So bleiben Trefferquote, Fehlschlag-Muster und die Schläger-Analyse sauber.'
    ]
  },
  {
    version: 'v4.61.0',
    date: 'Ältere Version',
    title: 'Strokes Gained Putten',
    latest: false,
    notes: [
      'Neu: Strokes Gained Putten – die Kennzahl, mit der auch die PGA Tour das Putten bewertet. Sie vergleicht deine Putts mit dem, was ein Tour-Profi aus denselben Entfernungen bräuchte. 0 = Tour-Niveau, −2 = du brauchst 2 Putts mehr pro Runde.',
      'Anders als die reine Putt-Anzahl berücksichtigt SG, von wo du puttest: Wer oft nah an die Fahne chippt, hat wenige Putts, puttet aber nicht unbedingt gut.',
      'Du findest SG Putten in der Statistik unter „Abstand zur Fahne · erster Putt“ (mit SG je Abstandsstufe), in jeder Runde und mit eigenem Verlauf. Grundlage ist der Abstand beim ersten Putt, den du pro Loch einträgst.',
      'Die Tour-Werte stammen aus der PGA-Tour-Baseline von Mark Broadie („Every Shot Counts“).'
    ]
  },
  {
    version: 'v4.60.0',
    date: 'Ältere Version',
    title: 'Statistik: Referenzwerte für deine Handicap-Klasse',
    latest: false,
    notes: [
      'Unter jeder Kennzahl der Statistik steht jetzt klein der Referenzwert deiner Handicap-Klasse (Klasse 1: bis 4,4 · 2: 4,5–11,4 · 3: 11,5–18,4 · 4: 18,5–26,4 · 5: 26,5–36 · 6: 37–54) – grün, wenn du besser bist, rot, wenn schlechter.',
      'Im Verlauf einer Kennzahl zeigt eine gepunktete Linie die Referenz deiner Klasse. Dazu siehst du, wie weit dein Schnitt davon entfernt ist – und als Ziel den Wert der nächstbesseren Klasse.',
      'Die Klasse ergibt sich aus deinem Handicap-Index; hast du keinen eingetragen, nimmt die App den neuesten aus deinen Runden.',
      'Die Richtwerte sind gerundet und beruhen auf veröffentlichten Auswertungen von Amateurrunden (Shot Scope, Arccos). Das „Größte Score-Leck“ rechnet jetzt mit denselben Werten – bisher waren die erwarteten Grüns in Regulation dort zu hoch angesetzt.'
    ]
  },
  {
    version: 'v4.59.0',
    date: 'Ältere Version',
    title: 'Statistik: Verlauf für jede Kennzahl',
    latest: false,
    notes: [
      'Tipp in der Statistik auf eine Kennzahl – z. B. Putts, Fairways, Grüns in Regulation, Up & Down, Scrambling oder Sand Save – und du siehst, wie sie sich über deine Runden entwickelt hat.',
      'Die Kurve zeigt jede Runde einzeln und dazu den gleitenden Schnitt der letzten 5 Runden, damit Ausreißer nicht täuschen. Oben ist immer besser.',
      'Auf einen Blick: Schnitt, letzte und beste Runde – und ob deine letzten 5 Runden besser oder schlechter waren als die 5 davor. Zeitraum wählbar: letzte 10, 20 oder alle Runden.',
      'Auch in einer einzelnen Runde lassen sich die Kacheln antippen – die Runde ist dann im Verlauf markiert. Neu im Verlauf: Birdies pro 18 Loch und dein Score-Differential.',
      'Prozentwerte sind fair gewichtet: 3 von 4 und 1 von 10 Fairways ergeben zusammen 4 von 14 (29 %), nicht den Mittelwert von 75 % und 10 %.'
    ]
  },
  {
    version: 'v4.58.12',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Startseite „Heute“ als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Die Startseite „Heute“ liegt jetzt in einer eigenen Datei. Damit ist der Umbau abgeschlossen – jeder Bereich der App hat seine eigene Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.11',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Trainings-Check-in als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Der tägliche Trainings-Check-in liegt jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.10',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Fortschritt als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Level, Abzeichen, Golf-Form und Bestwerte liegen jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.9',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Regeln und Scratch als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Golfregeln und der Weg zu Scratch liegen jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.8',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Warm-up und Drills als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Warm-up und Drills liegen jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.7',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Technik und Video als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Schlagtechnik, Vergleich und Video-Analyse liegen jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.6',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Challenge als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Alle Challenges liegen jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.5',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Handicap als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: Alles rund um deinen Handicap-Index liegt jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.4',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Mein Bag als eigener Baustein',
    latest: false,
    notes: [
      'Unter der Haube: „Mein Bag“ liegt jetzt in einer eigenen Datei. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.3',
    date: 'Ältere Version',
    title: 'Technischer Umbau: Runden und Plätze als eigene Bausteine',
    latest: false,
    notes: [
      'Unter der Haube: Scorekarte, Rundenübersicht und die Platz-Datenbank liegen jetzt in eigenen Dateien. Für dich ändert sich nichts.'
    ]
  },
  {
    version: 'v4.58.2',
    date: 'Ältere Version',
    title: 'Statistik-Berechnungen automatisch geprüft',
    latest: false,
    notes: [
      'Die Rechenlogik der Runden (Score, Grüns in Regulation, Up & Down, Scrambling, Sand Save, Spielvorgabe, Stableford, Score-Differential, Score-Leck) ist jetzt ein eigener Baustein mit automatischen Tests.',
      'Korrigiert: Bei Plus-Handicaps konnte intern „−0“ als Vorgabeschlag entstehen – ohne sichtbare Auswirkung, jetzt sauber 0.'
    ]
  },
  {
    version: 'v4.58.1',
    date: 'Ältere Version',
    title: 'Technischer Umbau: App in mehrere Dateien aufgeteilt',
    latest: false,
    notes: [
      'Unter der Haube: Design, Programmcode und Inhalte (Drills, Regeln, Challenge, Plätze …) liegen jetzt in eigenen Dateien. Für dich ändert sich nichts – die App sieht gleich aus und funktioniert weiterhin offline.',
      'Updates kommen zuverlässiger an: Programmcode und Inhalte werden immer gemeinsam in derselben Version geladen.'
    ]
  },
  {
    version: 'v4.58.0',
    date: 'Ältere Version',
    title: 'Up & Down, Scrambling und Puttabstand bei den Putts',
    latest: false,
    notes: [
      'Die Statistik zeigt jetzt Up & Down (Grün verfehlt, danach mit höchstens 1 Putt eingelocht), Scrambling (Grün verfehlt, trotzdem Par oder besser) und Sand Save auf einen Blick – auch in jeder Runde.',
      'Der Abstand zur Fahne beim ersten Putt sitzt jetzt direkt bei der Putt-Eingabe. Strafschläge und Sandschläge stehen dafür nebeneinander.'
    ]
  },
  {
    version: 'v4.57.0',
    date: 'Ältere Version',
    title: 'Standard-Bag zum Anpassen',
    latest: false,
    notes: [
      '„Mein Bag“ startet jetzt mit einem Standard-Bag: 12 typische Schläger (Driver bis Sand Wedge, Putter) mit Richtwerten für Durchschnitts-Amateure – auch wenn du dein Bag noch nie geöffnet hast.',
      'Anpassen wie gewohnt: Schläger entfernen oder hinzufügen, eigene Schläger anlegen und deine echten Weiten eintragen. Sobald du etwas änderst, ist es dein Bag. Mit „Passt so – übernehmen“ übernimmst du das Standard-Bag unverändert.',
      '„Auf Standard-Bag zurücksetzen“ stellt den Ausgangszustand jederzeit wieder her.',
      'Die Schlägerwahl beim Schlag ins Grün nutzt immer dein (Standard-)Bag.'
    ]
  },
  {
    version: 'v4.56.0',
    date: 'Ältere Version',
    title: 'Schläger-Analyse: Wie genau spielst du mit welchem Schläger zur Fahne?',
    latest: false,
    notes: [
      'Beim „Schlag ins Grün“ wählst du jetzt den Schläger – direkt aus deinem Bag (ohne Bag: Standard-Satz von Holz 3 bis Lob Wedge).',
      'Neue Auswertung „Schläger ins Grün“ unter Runden und in „Mein Bag“: pro Schläger Anzahl Schläge, wie oft das Grün getroffen wurde, Ø Abstand zur Fahne (aus dem ersten Putt nach getroffenem Grün) und wohin du meist verfehlst.',
      'Die Scorekarte zeigt in der Zeile „Grün mit“, welchen Schläger du an jedem Loch gespielt hast.'
    ]
  },
  {
    version: 'v4.55.0',
    date: 'Ältere Version',
    title: 'Scorekarte: Sandschläge, Schlag ins Grün, Abstand zur Fahne',
    latest: false,
    notes: [
      'Neu pro Loch: „Schlag ins Grün“ – getroffen oder kurz, lang, links, rechts daneben. Die Auswertung zeigt deine Trefferquote und wohin du am häufigsten verfehlst; das fließt auch in das größte Score-Leck ein.',
      'Neu pro Loch: Sandschläge. Ausgewertet als Sandschläge pro 18 Loch und Sand Save (nach einem Bunkerschlag trotzdem Par oder besser). In der Scorekarte erscheint eine Zeile „Sand“.',
      'Neu pro Loch: Abstand zur Fahne beim ersten Putt (unter 1 m bis über 12 m). Die Statistik zeigt den Ø Abstand und deine 1-Putt- und 3-Putt-Quote je Entfernung.',
      'Alle drei Angaben sind freiwillig – ältere Runden ohne diese Werte zählen dort einfach nicht mit.'
    ]
  },
  {
    version: 'v4.54.0',
    date: 'Ältere Version',
    title: 'Plätze: die Course-Datenbank',
    latest: false,
    notes: [
      'Neu im Menü ⋮: „Plätze (Course-Datenbank)“. Alle hinterlegten Plätze mit Abschlägen, Länge, Course Rating und Slope für Herren und Damen – aufgeklappt mit Par, Hcp-Reihenfolge und Länge jedes Lochs.',
      'Eigene Plätze anlegen, bearbeiten und löschen: Name, 9 oder 18 Loch und Par je Loch. Die Pars werden beim Start einer Runde automatisch übernommen. Plätze aus beendeten Runden erscheinen hier ebenfalls.',
      'Zu jedem Platz siehst du, wie oft du dort gespielt hast, deine beste Runde und den Schnitt – und startest mit einem Tipp eine neue Runde auf diesem Platz.',
      'Neues Symbol für „Runden“ in der Navigationsleiste: die Golffahne statt der Anzeigetafel. „Mein Bag“ hat im Menü jetzt ein Taschen-Symbol.'
    ]
  },
  {
    version: 'v4.53.0',
    date: 'Ältere Version',
    title: 'Handicap direkt eintragen',
    latest: false,
    notes: [
      'Dein Handicap-Index lässt sich jetzt direkt auf der Startseite eintragen: in „Dein Spiel“ auf die Kachel „HCP-Index“ tippen – oder, solange du noch keine Runde hast, auf „Handicap-Index: Eintragen“.',
      'Auch oben auf der Seite „Runden“ gibt es die Zeile „Handicap-Index“ zum Ändern. Plus-Handicaps gibst du mit „+“ ein (z. B. +1,2).',
      'Das Handicap gilt überall gleich: für Challenge-Vorschläge und als Vorschlag beim Start einer neuen Runde (Spielvorgabe, Stableford, Score-Differential).'
    ]
  },
  {
    version: 'v4.52.0',
    date: 'Ältere Version',
    title: 'Statistiken geprüft: Verlaufskurven mit Skala',
    latest: false,
    notes: [
      'Score-Verlauf unter „Runden“ hat jetzt eine beschriftete Achse (Schläge über Par), Datum je Runde, eine Ø-Linie und den letzten Wert. 9-Loch-Runden sind als offene Punkte markiert, weil sie auf 18 Loch hochgerechnet werden.',
      'Auch die kleine Kurve auf der Startseite zeigt jetzt den besten und schlechtesten Wert als Skala. Beide Kurven nutzen dieselben Runden (ab 9 gespielten Löchern) – vorher konnten wenige gespielte Löcher die Kurve unter „Runden“ verzerren.',
      'Gesamt-Fortschritt korrigiert: Challenge-Einheiten und Warm-up-Phasen waren fest mit 14 bzw. 10 eingerechnet statt mit der tatsächlichen Anzahl (z. B. 15 Warm-up-Phasen).',
      '14-Tage-Aktivität: Balkenhöhen sind jetzt proportional – kleine Werte wurden vorher künstlich groß dargestellt.',
      'Serie und aktive Tage zählen jetzt dieselben Trainingstage wie Bestwerte und Wochenziel.'
    ]
  },
  {
    version: 'v4.51.0',
    date: 'Ältere Version',
    title: 'GC Donau hinterlegt: Championship & Lakeside Academy',
    latest: false,
    notes: [
      'Der Championship Course (Par 72) des GC Donau ist jetzt fest in der Scorekarte hinterlegt: Par, Hcp-Reihenfolge und Längen aller 18 Löcher für Weiß, Gelb, Blau und Rot, dazu Course Rating und Slope für Herren und Damen – direkt von der Club-Website.',
      'Auch der 9-Loch Lakeside Academy Course (Par 30) ist hinterlegt. Mit „18 Loch“ spielst du ihn zweimal (Par 60) – dann rechnet die App mit dem 18-Loch-Rating Spielvorgabe, Stableford und Score-Differential.',
      'Beim Anlegen einer Runde findest du beide Plätze als Schnellwahl oder einfach mit „Donau“ bzw. „Academy“ im Platzfeld.'
    ]
  },
  {
    version: 'v4.50.0',
    date: 'Ältere Version',
    title: 'Neue Startseite: Dein Spiel',
    latest: false,
    notes: [
      'Neu auf der Startseite: „Dein Spiel“ direkt unter der Golf-Form – letzte Runde, Verlauf der letzten Runden, Ø über Par, beste Runde des Jahres und dein Handicap-Index.',
      'Dein größtes Score-Leck steht jetzt auf der Startseite und führt direkt zu passenden Drills.',
      'Ist in deinen Runden ein Handicap gespeichert (z. B. aus Hole19), kannst du es mit einem Tipp als dein Handicap übernehmen.',
      'Das Tagestraining steht wieder ganz oben in „Heute trainieren“, der Challenge-Vorschlag ist kompakter.',
      'Runde scoren oder ohne Scorekarte eintragen geht jetzt in einer Karte. Nach einer Pause zeigt die Golf-Form „Pause“ statt „Bereit zum Start“ – im Winter mit Tipp für Drills zuhause.'
    ]
  },
  {
    version: 'v4.49.0',
    date: 'Ältere Version',
    title: 'Runden importieren',
    latest: false,
    notes: [
      'Neu im Bereich Runden: „Runden importieren“. Damit fügst du Runden aus einer Runden-Datei hinzu – zum Beispiel deine aus Hole19 übertragenen Scorekarten.',
      'Vorhandene Runden bleiben erhalten. Runden, die schon da sind, werden erkannt und übersprungen.',
      'Importierte Runden zählen für Statistik und Score-Leck. Als Training (Golf-Form, Serie, XP) zählen nur Runden aus dem laufenden Jahr – ältere Runden bleiben Historie. Fehlen Putts oder Fairways pro Loch, nutzt die App die Rundensummen.',
      'Die Rundenliste ist jetzt nach Jahren gruppiert – das aktuelle Jahr ist offen, ältere Jahre klappst du bei Bedarf auf.'
    ]
  },
  {
    version: 'v4.48.0',
    date: 'Ältere Version',
    title: 'Runden direkt in der unteren Leiste',
    latest: false,
    notes: [
      'Die Scorekarte hat jetzt einen eigenen Punkt „Runden“ in der Navigationsleiste – mit einem Tipp zur laufenden Runde oder zu deiner Runden-Übersicht.'
    ]
  },
  {
    version: 'v4.47.0',
    date: 'Ältere Version',
    title: 'GC Sterngartl hinterlegt – mit Spielvorgabe & Stableford',
    latest: false,
    notes: [
      'Der GC Sterngartl ist jetzt fest in der Scorekarte hinterlegt: Par, Handicap-Reihenfolge (Hcp) und Längen aller 18 Löcher für die Abschläge Weiß, Gelb, Blau und Rot – direkt von der Club-Website.',
      'Beim Start wählst du Abschlag, Herren- oder Damenwertung und trägst deinen Handicap-Index ein. Die App rechnet deine Spielvorgabe aus Course Rating und Slope.',
      'Während der Runde siehst du pro Loch Hcp, Länge, deine Vorgabeschläge und die Netto-Stableford-Punkte.',
      'Nach 18 Loch zeigt die App das geschätzte Score-Differential nach WHS (mit Netto-Doppelbogey-Kappung).'
    ]
  },
  {
    version: 'v4.46.0',
    date: 'Ältere Version',
    title: 'Mein Bag: Schläger & Weiten',
    latest: false,
    notes: [
      'Neu im Menü ⋮ unter Werkzeuge: „Mein Bag“. Stell zusammen, welche Schläger in deinem Bag sind – vom Driver bis zum Putter, auch eigene Schläger wie ein Driving Iron.',
      'Für jeden Schläger trägst du deinen Weiten-Bereich ein (von–bis in Metern, Carry). Ein Standard-Set mit Richtwerten hilft beim Start.',
      'Die Distanz-Abstufung zeigt deine Schläger als Balken und weist auf Lücken und doppelte Weiten hin.',
      '„Welcher Schläger?“: Entfernung eingeben, die App nennt den passenden Schläger aus deinem Bag.',
      'Hinweis bei mehr als 14 Schlägern (Regel 4.1b). Dein Bag ist im Backup enthalten.'
    ]
  },
  {
    version: 'v4.45.0',
    date: 'Ältere Version',
    title: 'Eigene Scorekarte: Runden Loch für Loch scoren',
    latest: false,
    notes: [
      'Neu: „Runden & Scorekarte“ – score deine Runde direkt in der App, ganz ohne Drittanbieter-App oder Konto. Zu finden auf der Startseite („Runde scoren“) und im Menü ⋮.',
      'Pro Loch trägst du mit wenigen Tipps Par, Schläge, Putts, Fairway (links/getroffen/rechts) und Strafschläge ein. Schnellwahl für Birdie, Par, Bogey und Doppelbogey.',
      'Die App rechnet Score über Par, Grüns in Regulation, Up & Downs und 3-Putts selbst aus und zeigt eine klassische Scorekarte mit Out/In.',
      'Statistik über deine letzten 10 Runden: Ø Score, Putts, Fairways, Grüns in Regulation, Strafschläge und ein Verlaufs-Diagramm.',
      'Größtes Score-Leck: Die App schätzt, wo du die meisten Schläge verlierst, und führt dich direkt zu den passenden Drills.',
      'Plätze werden mit ihren Pars gemerkt. Eine laufende Runde wird automatisch gespeichert. Eine beendete Runde zählt wie gewohnt als Training für Golf-Form, Serie und XP.',
      'Alle Runden bleiben auf deinem Gerät und sind im Backup enthalten.'
    ]
  },
  {
    version: 'v4.44.0',
    date: 'Ältere Version',
    title: 'Kürzere Challenges: 14 und 30 Tage',
    latest: false,
    notes: [
      'Alle vordefinierten Challenges dauern jetzt 14 Tage mit 3 Einheiten pro Woche (6 Einheiten) – Handicap-Wege, Themen-Challenges und die klassische Challenge.',
      'Die eigene Challenge dauert 30 Tage. Häufigkeit (2–4× pro Woche), Orte und Dauer stellst du weiterhin selbst ein.',
      'Die klassische Challenge bündelt ihre 6 Kernthemen: Fundament, Putten, Eisen, Kurzspiel, Driver und Abschluss-Challenge.',
      '„Weg zu Scratch“ trainiert in 6 Einheiten alle 8 Säulen – an zwei Tagen sind es je zwei Säulen.',
      'Laufende Challenges werden automatisch umgestellt: Erledigte Einheiten, die es im neuen Plan gibt, bleiben abgehakt. Alle anderen bleiben als XP und im Verlauf erhalten.'
    ]
  },
  {
    version: 'v4.43.0',
    date: 'Ältere Version',
    title: 'Titelbilder für alle Challenges',
    latest: false,
    notes: [
      'Jede Challenge hat jetzt ein eigenes Titelbild: vom Keimling für die Platzreife über den Pokal für Scratch bis zum Schneehaus für die Winter-Challenge.',
      'Die Bilder erscheinen in der Challenge-Bibliothek, im Vorschlag auf der Startseite, bei der Einrichtung und oben bei deiner aktiven Challenge.',
      'Alle Bilder sind in der App gezeichnet – sie laden sofort und funktionieren auch offline.'
    ]
  },
  {
    version: 'v4.42.1',
    date: 'Ältere Version',
    title: 'Challenge-Vorschlag auch bei Pause',
    latest: false,
    notes: [
      'Ist deine Challenge pausiert, schlägt die Startseite jetzt zusätzlich eine neue Challenge vor. Startest du sie, endet die pausierte – absolvierte Einheiten bleiben als XP erhalten.',
      'Die pausierte Challenge selbst wird nicht vorgeschlagen.',
      'Nach der Handicap-Angabe zeigt der Vorschlag sofort den passenden Weg.'
    ]
  },
  {
    version: 'v4.42.0',
    date: 'Ältere Version',
    title: 'Challenge-Vorschlag auf der Startseite',
    latest: false,
    notes: [
      'Läuft gerade keine Challenge, zeigt die Startseite oben unter „Heute trainieren“ eine Challenge zum Starten – mit Inhalt, Zielen und Umfang.',
      'Mit Handicap-Angabe wird der passende Handicap-Weg empfohlen, sonst wechselt jede Woche eine Themen-Challenge. Die zuletzt beendete Challenge wird übersprungen.',
      '„Jetzt starten“ öffnet direkt die Einrichtung, „Anderer Vorschlag“ zeigt die nächste Challenge.'
    ]
  },
  {
    version: 'v4.41.0',
    date: 'Ältere Version',
    title: 'Challenge pausieren & beenden',
    latest: false,
    notes: [
      'Neu: Challenge pausieren. Beim Fortsetzen verschieben sich die offenen Einheiten um die Pausentage – nichts wird als verpasst angezeigt.',
      'Neu: Challenge beenden. Danach läuft keine Challenge mehr und du kannst in Ruhe eine neue wählen. Absolvierte Einheiten bleiben als XP und im Verlauf erhalten.',
      'Ohne aktive Challenge zeigt die Startseite statt einer Einheit den Weg zur Challenge-Auswahl.',
      '„Zurücksetzen“ heißt jetzt „Fortschritt zurücksetzen“: Es startet dieselbe Challenge neu, beendet sie aber nicht.'
    ]
  },
  {
    version: 'v4.40.1',
    date: 'Ältere Version',
    title: 'Challenge sauber beenden & zurücksetzen',
    latest: false,
    notes: [
      'Zurücksetzen startet den Kalender heute neu und leert Testergebnisse und Packliste. Die mit den Einheiten eingetragenen Drill-Wiederholungen werden wieder herausgenommen – wie beim Abwählen einer einzelnen Einheit.',
      'Beim Wechsel zur klassischen Challenge beginnt der Kalender heute statt am alten Starttag.',
      'Abgehakte Packlisten einer beendeten Challenge tauchen nicht mehr in einer späteren Runde auf.',
      'Verlaufseinträge beendeter Challenges bleiben erhalten und werden von einer neuen Runde nicht mehr überschrieben.',
      'Die Abzeichen „Challenge-Halbzeit“ und „40-Tage Finisher“ bleiben nach einem Wechsel erhalten. Die Bibliothek zeigt deine früheren Challenges.'
    ]
  },
  {
    version: 'v4.40.0',
    date: 'Ältere Version',
    title: 'Challenge-Bibliothek: Handicap-Wege & Themen-Challenges',
    latest: false,
    notes: [
      'Neu unter Training → Challenge: eine Bibliothek mit fertigen 40-Tage-Challenges. Deine eigene, frei zusammengestellte Challenge bleibt als Option erhalten. Es läuft immer nur eine Challenge, absolvierte Einheiten bleiben beim Wechsel als XP erhalten.',
      'Fünf Handicap-Wege: Platzreife, HCP 36, HCP 18, Single-Handicap und Scratch. Jeder Weg hat passende Schwerpunkte und ein festes Niveau. Ort, Häufigkeit und Dauer stellst du selbst ein.',
      'Der Scratch-Plan ist nicht mehr im Menü versteckt: „Weg zu Scratch“ ist die oberste Stufe. Jede Einheit trainiert eine der 8 Scratch-Säulen.',
      'Neue Themen-Challenge „Short Game Master“: Chippen, Pitchen, Bunker und Putten mit Up-&-Down-Test am ersten und letzten Tag.',
      'Neue Themen-Challenge „Putt-König“: kurze Putts sicher lochen, lange nah ans Loch – mit Putt-Punkte-Test.',
      'Neue Themen-Challenge „Winter-Indoor-Challenge“: alle Einheiten zuhause – Treffmoment, Putten, Chippen und Beweglichkeit.',
      'Neue Themen-Challenge „Mental & Routine“ mit 2 neuen Drills: Denk-Box & Spiel-Box sowie Fehlschlag-Reset in 3 Schritten.',
      'Neue Themen-Challenge „Bunker-Challenge“ mit 4 neuen Bunker-Drills (Setup, Längenkontrolle, Spiegelei & Hanglage, Bunker-Setup zuhause) und Bunker-Test.',
      'Neue Themen-Challenge „40 Tage zum Longhitter“ mit Speed-Training, Abschlagwinkel und Treffpunkt. Am ersten und letzten Tag misst du deinen längsten Drive im Korridor.',
      '4 neue Drills mit Video: Speed-Sätze, Aufwärts treffen, Release-Schwünge und Mobilität für Brustwirbelsäule & Hüfte.',
      'Dein Handicap kannst du freiwillig angeben – dann schlägt die App den passenden Weg vor.',
      'Der Schläger-Vergleich liegt jetzt unter Technik → Vergleich statt im Menü.'
    ]
  },
  {
    version: 'v4.39.0',
    date: 'Ältere Version',
    title: 'Neue Farben: Fairway Fresh',
    latest: false,
    notes: [
      'Modernere Farben: neutrale, helle Flächen statt grünem Grundton und weiße Karten mit weichem Schatten statt Rahmenlinien.',
      'Sattes Smaragdgrün als Hauptfarbe, dazu ein leuchtendes Limettengrün als Akzent.',
      'Golf-Form, Warm-up-Timer und Level-Übersicht sind jetzt dunkle Smaragd-Blöcke mit Limetten-Akzent – die wichtigsten Zahlen stechen sofort heraus.',
      'Dark Mode mit neutralem Anthrazit statt Grünschwarz.',
      'Farben für Kategorien, Warm-up-Phasen und Fortschrittsbalken passen jetzt zur Palette. Auch die Wochenkarte zum Teilen trägt die neuen Farben.'
    ]
  },
  {
    version: 'v4.38.0',
    date: 'Ältere Version',
    title: 'Woche teilen & persönliche Bestwerte',
    latest: false,
    notes: [
      'Neu: „Woche teilen“ auf der Startseite und im Fortschritt. Die App erstellt ein Bild mit Golf-Form, Trainingstagen, Runden, Serie und Level – direkt teilbar, z. B. in deiner WhatsApp-Gruppe. Alternativ Bild speichern oder Text kopieren.',
      'Kein Konto, kein Server: Es wird nur geteilt, was du selbst verschickst.',
      'Deine Bestwerte im Fortschritt: höchste Golf-Form, längste Serie und die meisten Trainingstage in einer Woche.',
      'Stellst du einen neuen Rekord auf, zeigt die Startseite „🏆 Neuer Rekord diese Woche“ – und die Wochenkarte nennt ihn.'
    ]
  },
  {
    version: 'v4.37.0',
    date: 'Meilenstein 62',
    title: 'Einheitliches Design in der ganzen App',
    latest: false,
    notes: [
      'Alle Bereiche sehen jetzt aus wie die neue Startseite: ruhige, flache Karten statt Schatten und eine Schrift für Text und Zahlen – die Schreibmaschinen-Schrift ist überall verschwunden.',
      'Erfolgs-Ziele, Praxis-Tipps, Sofort-Korrekturen und Scratch-Benchmarks stehen in dezentem Salbeigrün statt in grellem Mint. Kräftiges Grün bleibt für Fortschritt und Erledigtes reserviert.',
      'Warm-up-Timer und Level-Übersicht haben denselben Kopfbereich wie die Golf-Form auf der Startseite.',
      'Überschriften und Beschriftungen in normaler Schreibweise statt in GROSSBUCHSTABEN – leichter lesbar.',
      'Abzeichen auf dem Handy: Schloss-Symbol über dem Text, damit Namen nicht mehr mitten im Wort umbrechen.',
      'Kopfzeile auf dem Handy kompakter (Versionsnummer steht im Menü), „Zurücksetzen“ ist nicht mehr rot hervorgehoben und Fokus-Rahmen für die Tastatur sind überall sichtbar.'
    ]
  },
  {
    version: 'v4.36.0',
    date: 'Meilenstein 61',
    title: 'Neue Startseite mit Golf-Form & Runden',
    latest: false,
    notes: [
      'Ganz oben steht jetzt deine Golf-Form (0–100) groß im Kreis – berechnet aus deinen Trainings und Runden der letzten 14 Tage. Ohne Training sinkt sie langsam, mit dem nächsten Training steigt sie sofort wieder.',
      'Dein Level bleibt darunter als Abzeichen mit Fortschrittsbalken – es kann nur steigen. Dazu Serie, Wochenziel und Challenge-Stand auf einen Blick.',
      'Neu: „Runde gespielt?“ – trag 9 oder 18 Loch ein. Eine Runde zählt als Training für Form, Serie und Wochenziel (+25 bzw. +40 XP). Nach einem Warm-up fragt die App auch direkt danach.',
      'Das Tagestraining ist jetzt eine kompakte Karte mit deiner letzten Auswahl und „Training starten“; das Formular öffnet sich über „Ändern“.',
      'Die 40-Tage-Challenge zeigt die nächste Einheit samt Fortschritt und Material – ist sie heute fällig, steht sie ganz oben.',
      'Warm-up direkt von der Startseite: 5, 15 oder 45 Minuten antippen, der Timer startet sofort. Der Motivationsspruch ist in den Fortschritt umgezogen.'
    ]
  },
  {
    version: 'v4.35.0',
    date: 'Meilenstein 61',
    title: 'Challenge mit echten Golfübungen & Packliste',
    latest: false,
    notes: [
      'Jede Challenge-Einheit zeigt oben „Das brauchst du heute“: Ort, Schläger, Bälle und Hilfsmittel auf einen Blick – zum Abhaken beim Packen.',
      'Aufwärmen ist jetzt Golf statt Gymnastik: zuhause Griff, Setup und Schwünge mit dem Wedge, auf der Range vom Wedge zum Eisen 7, am Grün Chips und Putts – Schritt für Schritt und mit Video.',
      '4 neue Übungen für zuhause mit Schläger und Ball: Griff Schritt für Schritt, Halbschwung 9–3 Uhr von der Matte, Handtuch-Drill für den Tiefpunkt und Ausrichtung & Ballposition mit 2 Sticks.',
      'Die eigene Challenge setzt zuerst auf diese Kernübungen. Der Eingangstest fürs lange Spiel zuhause misst jetzt den Treffmoment statt „Finish halten“.',
      'Einheiten füllen die gewählte Zeit: Bleibt Zeit übrig, folgt ein 2. Durchgang mit dem Ziel, dein Ergebnis zu verbessern.',
      'Klassische Challenge: Jede Übung, zu der es einen passenden Drill gibt, lässt sich aufklappen – mit Material, Schritt-für-Schritt-Anleitung und Video.'
    ]
  },
  {
    version: 'v4.34.0',
    date: 'Meilenstein 60',
    title: 'Eigene 40-Tage-Challenge & 11 neue Übungen für zuhause',
    latest: false,
    notes: [
      'Die 40-Tage-Challenge lässt sich jetzt selbst zusammenstellen: bis zu 3 Fokus-Bereiche (z. B. Langes Spiel & Putten), 2–4 Einheiten pro Woche, 15–60 Minuten und dein Niveau.',
      'Für jede Einheit der Woche wählst du den Ort – z. B. zweimal Zuhause und einmal Range & Kurzspiel. Die App stellt passende Drills zusammen.',
      'Aufbau in drei Phasen: Fundament (wenige Drills, oft wiederholt), Variation und Druck & Test. Am ersten und letzten Tag misst ein kurzer Test deinen Fortschritt.',
      'Jeder Drill einer abgeschlossenen Einheit zählt als Wiederholung für Bronze, Silber und Gold.',
      '11 neue Übungen für zuhause: Buch-Tor, Teppich-Tempo-Leiter, Putt-Rhythmus im Takt, Einhändig putten, Pump-Drill, Schwungrhythmus mit Metronom, Speed-Schwünge, Treffmoment am Kissen, Chippen in den Wäschekorb, Landezonen aus Handtüchern und Platz im Kopf.',
      'Die klassische Challenge bleibt als Vorlage erhalten. Beim Wechsel bleiben bereits absolvierte Einheiten als XP erhalten.'
    ]
  },
  {
    version: 'v4.33.0',
    date: 'Meilenstein 59',
    title: 'Gamification neu: Wiederholung zählt',
    latest: false,
    notes: [
      'Drills sind nicht mehr nach einmal Abhaken „fertig“: Jeder neue Trainingstag zählt als Wiederholung und bringt +20 XP. Wiederholst du denselben Drill innerhalb von 7 Tagen, gibt es +10 XP Konstanz-Bonus.',
      'Neue Stufen je Drill: 🥉 Bronze (3 Trainingstage), 🥈 Silber (8) und 🥇 Gold (15) mit Bonus-XP. Jede Drill-Karte zeigt Stufe, Anzahl, letztes Training und „Wieder fällig“ nach einer Woche Pause.',
      'Neues Wochenziel: an 3 Tagen pro Woche trainieren für +50 XP.',
      'Warm-up-Phasen und die Range-Checkliste gelten jetzt pro Tag und bringen bei jedem Training neu XP (Checkliste komplett: +25 XP).',
      'Neu verteilte Level-Schwellen (bis 7.000 XP) und neue Abzeichen für Wiederholung. Unter „Golf-Abzeichen“ siehst du, woher deine XP stammen.',
      'Bisherige Häkchen werden als je ein Trainingstag übernommen. Durch die neuen Schwellen kann dein Level einmalig sinken – ab jetzt zählt jede Wiederholung.'
    ]
  },
  {
    version: 'v4.32.1',
    date: 'Meilenstein 58',
    title: 'Trainingsinhalte fachlich geprüft & korrigiert',
    latest: false,
    notes: [
      'Drills korrigiert: Abstände in der Carry-Leiter (20–25 m zwischen Eisen 9, 7 und 5), Roll-Verhältnis beim Chippen (Eisen 8 etwa 1:4), Lage der Alignment-Sticks und der Schlägerhaube, eindeutige Angaben „zielseitig der Linie“ bei Rasen- und Bunkerlinie.',
      'Zielzahlen an die Ballanzahl angepasst (Rasenlinie 12 von 15, Bunkerlinie 10 von 15).',
      'Scratch-Säulen und Challenge: unrealistische Statistiken korrigiert. Auch Tour-Profis lochen aus 1,5 m rund drei Viertel der Putts und kommen mit dem Wedge im Schnitt 5–6 m ans Loch.',
      'Drei passendere Videos: Pitchen auf 30–70 m (Landehandtuch & Challenge Tag 16), Carry-Längen kennen (Carry-Leiter) und Annäherung unter 100 m (Challenge Tag 25).'
    ]
  },
  {
    version: 'v4.32.0',
    date: 'Meilenstein 57',
    title: 'Warm-up überarbeitet: Rückwärts-Aufbau, Notfall-Variante & smarter Timer',
    latest: false,
    notes: [
      'Das 45-Min.-Turnier-Warm-up folgt jetzt wirklich dem Rückwärts-Aufbau: Mobilisation → Putten → Chip/Pitch/Bunker → Wedges → Eisen → Abschläge mit Simulation von Loch 1–3 → Übergang zu Tee 1.',
      'Das 15-Min.-Warm-up plant eine Minute für den Weg zum Grün ein. Der Abschlag-Test erfolgt mit dem Schläger, den du an Tee 1 wirklich spielst.',
      'Neu: „5 Min. Notfall“ für den Fall, dass du knapp am Platz ankommst.',
      'Der Timer bleibt bei gesperrtem Handy korrekt und hält den Bildschirm während des Warm-ups an.',
      'Ton und Vibration beim Phasenwechsel und 30 Sekunden vorher (oben im Timer abschaltbar).',
      'Unter dem Timer stehen jetzt Schläger, Bälle und Aufgabe der aktuellen Phase sowie die nächste Phase. Abgelaufene Phasen werden automatisch abgehakt.',
      'Hinweis: Wegen der neuen Abläufe wurden die bisherigen Warm-up-Häkchen einmalig zurückgesetzt. Dein Verlauf bleibt erhalten.'
    ]
  },
  {
    version: 'v4.31.0',
    date: 'Meilenstein 56',
    title: 'Schlagtechnik-Videos passend zu jeder Variante',
    latest: false,
    notes: [
      'Grünbunker zeigt jetzt Rory McIlroy im Bunker in Super-Zeitlupe (vorher: Chip-Video), mit eigenen Phasen und Tipps.',
      'Draw & Fade zeigt einen Zeitlupen-Vergleich von Draw- und Fade-Schwung (vorher: allgemeines Schwung-Video).',
      'Setup & Griff: Lehrvideos zum neutralen Griff und zur Ausrichtung statt eines kompletten Eisenschwungs.',
      'Korrigierte Video-Angaben bei den Wedges.'
    ]
  },
  {
    version: 'v4.30.0',
    date: 'Meilenstein 55',
    title: 'Passende Trainings-Videos für alle Drills',
    latest: false,
    notes: [
      'Jeder der 38 Drills hat jetzt ein eigenes, passendes YouTube-Video (vorher teilten sich alle Drills 5 Videos zum Training zu Hause).',
      'Fast alle Videos sind auf Deutsch, u. a. von GOLFSTUN.DE, Golf.de, Golfen mit Freude, Vaughan spielt den Platz und Einstellig Golf. Das Uhr-System für Wedges ist auf Englisch.',
      'Auch die 14 Einheiten der 40-Tage-Challenge zeigen jetzt thematisch passende Videos.',
      'Im Player stehen der echte Videotitel und der Kanal.'
    ]
  },
  {
    version: 'v4.29.0',
    date: 'Meilenstein 54',
    title: 'Schlankere Tab-Leiste & geordnetes Menü',
    latest: false,
    notes: [
      'Die Tab-Leiste hat nur noch 4 Bereiche für das tägliche Training: Heute, Training, Technik und Regeln.',
      'Training zeigt Drills, Warm-up und Challenge. Technik zeigt Schlagtechnik und Video.',
      'Fortschritt (Level & Abzeichen), Scratch-Plan und Schläger-Vergleich findest du jetzt im Menü ⋮. Das Menü ist in „Mein Fortschritt“, „Werkzeuge“ und „Einstellungen“ gegliedert.',
      'Seiten aus dem Menü haben oben einen Zurück-Knopf zum zuletzt offenen Bereich.',
      'Die Level-Kachel auf „Heute“ führt weiterhin direkt zu deinem Fortschritt.'
    ]
  },
  {
    version: 'v4.28.0',
    date: 'Meilenstein 53',
    title: 'Neue Navigation mit 5 Bereichen',
    latest: false,
    notes: [
      'Die Tab-Leiste hat jetzt 5 Bereiche: Heute, Training, Technik, Regeln und Fortschritt.',
      'Training bündelt Drills, Warm-up, 40-Tage-Challenge und Scratch. Technik bündelt Schlagtechnik, Schläger-Vergleich und Video-Analyse. Oben im Bereich wechselst du zwischen den Teilen.',
      'Challenge und Video-Analyse sind nicht mehr im Menü versteckt. Das Menü ⋮ enthält nur noch Checkliste, Dark Mode, Datensicherung und Versionsverlauf.',
      '„Heute“ zeigt den Check-in, die nächste Challenge-Einheit, den Weg zum Warm-up und dein Level auf einen Blick.',
      'Neuer Bereich „Fortschritt“ mit Level, Abzeichen und Verlauf.',
      'Beim Wechsel des Bereichs startet die Seite oben.'
    ]
  },
  {
    version: 'v4.27.0',
    date: 'Meilenstein 52',
    title: 'Neuer Tab „Heute“ & aufgeräumte Bedienung',
    latest: false,
    notes: [
      'Neuer erster Tab „Heute“ in der Tab-Leiste: Die Startseite mit Check-in und Fortschritt ist jetzt immer mit einem Tipp erreichbar.',
      'Auf „Heute“ steht der Trainings-Check-in ganz oben. Die Level-Karte ist kompakter, Level-Übersicht und Abzeichen lassen sich aufklappen.',
      'Der Motivationsspruch erscheint nur noch auf „Heute“, kompakt unter dem Check-in. Er wechselt nicht mehr automatisch – ein Tipp zeigt den nächsten.',
      '„Was ist neu?“ erscheint nur noch bei größeren Updates und nicht beim allerersten Start.',
      'Die Drill-Anleitung ist nur beim ersten Besuch aufgeklappt.',
      'Größere Tippflächen auf dem Handy (mind. 44 px) und eine Tab-Leiste, die Screenreader verstehen.'
    ]
  },
  {
    version: 'v4.26.1',
    date: 'Meilenstein 51',
    title: 'Golfregeln überarbeitet & neue Motivationssprüche',
    latest: false,
    notes: [
      'Rules: Alle 12 Regeln haben jetzt eine eigene Skizze. Die Erleichterungsbereiche sind korrekt gezeichnet – nicht näher zur Fahne, nicht in der Penalty Area, nicht auf dem Weg.',
      'Korrigiert: Ball vom Wind bewegt (auf dem Grün nach dem Zurücklegen wird zurückgelegt), Ursache nur bei mind. 95 % Sicherheit, Platzregel E-5 mit provisorischem Ball, Ball zum Identifizieren reinigen, selbststehender Putter seit 2025.',
      '24 neue Motivationssprüche im Mental-Tee-Box-Bereich.',
      'Die Drop-Grafik oben in den Rules ist jetzt eine kompakte Anleitung „So droppst du richtig“ statt eines leeren Rasters.'
    ]
  },
  {
    version: 'v4.25.0',
    date: 'Meilenstein 50',
    title: 'Trainings-Check-in mit persönlichem Trainingsplan',
    latest: false,
    notes: [
      'Der tägliche Check-in fragt jetzt deinen Fokus (bis zu 2 Bereiche), den Trainingsort und die Trainingsdauer (15–90 Min.) ab.',
      'Daraus wird automatisch ein Trainingsplan mit Zeitblöcken erstellt: Aufwärmen, passende Drills und ab 45 Min. ein Abschluss-Test unter Druck.',
      'Jede Übung lässt sich aufklappen (Ablauf, Material, Ziel, Video) und abhaken. „Neu mischen“ stellt einen anderen Plan zusammen.',
      '20 neue Drills, z. B. Uhr-System für Wedges, Up-and-Down-Challenge, Lag-Zone, Tempo-Leiter, Carry-Leiter und Random-Training.'
    ]
  },
  {
    version: 'v4.24.0',
    date: 'Meilenstein 49',
    title: 'Pro-Schwung in Zeitlupe',
    latest: false,
    notes: [
      'Schlagtechnik: Statt gezeichneter Figuren zeigt jetzt ein echtes Zeitlupen-Video eines Tour-Pros den Schwung – passend zum gewählten Schläger (Driver, Eisen, Wedges, Putter).',
      'Abspielen in 1×, ½× oder ¼× und Bild für Bild vor- und zurückspulen.',
      'Phasen-Marker: Pausiere an einer Schlüsselposition und markiere sie (z. B. Top oder Treffmoment). Danach springst du per Tipp direkt hin – mit passendem Technik-Tipp.',
      'Die Videos werden von YouTube eingebettet und brauchen eine Internetverbindung.'
    ]
  },
  {
    version: 'v4.23.0',
    date: 'Meilenstein 48',
    title: 'Schwung-Bildfolge nach Foto-Vorlage',
    latest: false,
    notes: [
      'Die 8 Schwungbilder sind neu gezeichnet: Posen nach einer echten Foto-Schwungsequenz – mit Hüftneigung, gebeugten Knien und natürlicher Körperdrehung.',
      'Stil wie ein Foto-Lehrbuch: Graustufen, dunkles Polo, helle Hose, Sattelschuhe und weiche Schatten.',
      'Neue Phase „Übergang“ zeigt den Start des Abschwungs aus dem Unterkörper.'
    ]
  },
  {
    version: 'v4.22.0',
    date: 'Meilenstein 47',
    title: 'Der Schwung in Bildern',
    latest: false,
    notes: [
      'Schlagtechnik: Statt der animierten Figur zeigt eine illustrierte Bildfolge die 8 Phasen des Schwungs – von Ansprechen über Top und Treffmoment bis zum Finish.',
      'Jede Phase antippen: großes Bild mit Technik-Tipp, mit Pfeilen blätterst du durch den Schwung.',
      'Eigene Bildfolgen für Chip und Putt (je 4 Phasen); Driver mit Tee, Ballposition und Standbreite passend zum Schläger.',
      'Schwungbahn-Grafik: Beschriftungen überlappen nicht mehr, Tippfehler korrigiert, Schlägerkopf läuft animiert über den Bogen.'
    ]
  },
  {
    version: 'v4.20.0',
    date: 'Meilenstein 46',
    title: 'Feste Navigation, bessere Video-Analyse & Fixes',
    latest: false,
    notes: [
      'Die Tab-Leiste sitzt am Handy jetzt fest unten, die Kopfzeile mit dem Menü bleibt beim Scrollen oben.',
      'Video-Analyse: Hochformat-Clips füllen das Bild, Aufnahmen lassen sich per „Clip speichern“ sichern, die Anzeige „Aufnahme läuft“ verschwindet korrekt.',
      'Check-in, Streak und Verlauf rechnen jetzt mit deiner Ortszeit statt UTC (vorher konnte der Tag am späten Abend/frühen Morgen falsch zählen).',
      'Vor dem Zurücksetzen von Fortschritt, Checkliste und Verlauf erscheint eine Sicherheitsabfrage.',
      'Der „Neu im Golf Pocket Trainer“-Dialog erscheint nur einmal pro Version und enthält korrekte Angaben.',
      'Kleine Korrekturen: Stufenauswahl der Challenge in einer Zeile, Key-Frame-Zeiten ohne Umbruch, Fälligkeits-Hinweise ohne doppelte Klammern.'
    ]
  },
  {
    version: 'v4.19.0',
    date: 'Meilenstein 45',
    title: 'Installierbare App & Offline-Modus (PWA)',
    notes: [
      'Der Golf Pocket Trainer lässt sich jetzt auf dem Startbildschirm installieren und funktioniert danach auch ohne Netz, etwa auf dem Platz.',
      'Schriften, Icons und Vorschaubilder werden beim ersten Online-Besuch zwischengespeichert. YouTube-Videos benötigen weiterhin Internet.',
      'Neue App-Icons sowie Hinweise bei Offline-/Online-Wechsel und geladenen Updates.'
    ]
  },
  {
    version: 'v4.18.0',
    date: 'Meilenstein 44',
    title: 'Datensicherung (Export/Import) & robustere Speicherung',
    latest: false,
    notes: [
      'Neu im Menü: „Daten sichern (Export)" und „Daten wiederherstellen (Import)". Dein Fortschritt (XP, Challenge, Drills, Check-ins) lässt sich als JSON-Datei sichern und auf jedem Gerät zurückspielen.',
      'Behebt einen Fehler, durch den der tägliche Check-in (inkl. Tages-Serie) nach dem Neuladen nicht gespeichert wurde.',
      'Robusteres Laden: ein beschädigter Speichereintrag blockiert die übrigen Daten nicht mehr. Dazu kommt eine Schema-Version für künftige Updates und ein Hinweis, wenn das Speichern nicht möglich ist.'
    ]
  },
  {
    version: 'v4.17.0',
    date: 'Meilenstein 43',
    title: 'Persönliche Statistik & Tages-Check-in als direkte Startseite',
    latest: false,
    notes: [
      'Setzt die Persönliche Statistik inklusive Level-Fortschritt und täglichem 60-Sekunden Golf-Check-in als direkte Startseite beim Öffnen der App.',
      'Die Schlagtechnik bleibt jederzeit über die Navigationsleiste sowie als Direktlink im Menü erreichbar.'
    ]
  },
  {
    version: 'v4.16.0',
    date: 'Meilenstein 42',
    title: 'Täglicher 60-Sekunden Golf-Check-in & Fokus-Ziel (+25 XP)',
    latest: false,
    notes: [
      'Fügt in der Persönlichen Statistik den täglichen 60-Sekunden Golf-Check-in hinzu: Wähle dein Tagesgefühl und dein heutiges Fokus-Ziel für +25 XP.',
      'Erhöht automatisch deine aktive Tages-Serie (Streak), dokumentiert jeden Check-in im Zeitverlauf und schaltet das neue Abzeichen „Tages-Routine (5 Check-ins)“ frei.'
    ]
  },
  {
    version: 'v4.15.0',
    date: 'Meilenstein 41',
    title: 'Gamification-System in der Statistik: Golfer-Levels, XP & Abzeichen',
    latest: false,
    notes: [
      'Erweitert die Persönliche Statistik um ein XP-Punktesystem und 6 aufsteigende Golfer-Levels (1. Range-Rookie, 2. Platzreife-Anwärter, 3. Club-Golfer, 4. Single-Handicaper, 5. Tour-Aspirant, 6. Scratch-Legende).',
      'Fügt 9 freischaltbare Golf-Abzeichen (Achievements) hinzu, die sich automatisch beim Abschließen von Drills, Challenge-Einheiten, Scratch-Säulen und Warm-ups freischalten.'
    ]
  },
  {
    version: 'v4.14.0',
    date: 'Meilenstein 40',
    title: 'Neues Tool unter „F“: Persönliche Statistik & Zeitverlauf',
    latest: false,
    notes: [
      'Fügt das persönliche Trainings-Cockpit unter „F → Persönliche Statistik“ hinzu: Zeigt alle abgeschlossenen Challenge-Einheiten, Drills, Scratch-Säulen, Warm-up-Phasen und Range-Checklisten-Punkte.',
      'Enthält ein interaktives 14-Tage-Aktivitäts-Diagramm, Serien-Zähler (Streak), Bereichs- und Disziplin-Auswertung sowie einen chronologischen Zeitverlauf mit Zeitstempeln und Export-Funktion.'
    ]
  },
  {
    version: 'v4.13.0',
    date: 'Meilenstein 39',
    title: 'Stabiler Stand wiederhergestellt (Basis v3.13.0)',
    latest: false,
    notes: [
      'Stellt den voll funktionsfähigen Stand der App inklusive 40-Tage Golf-Challenge, Start-Pop-up, Video-Schwunganalyse, Scratch-Blueprint, Rules, Komparator und Warm-up-Timer wieder her.'
    ]
  },
  {
    version: 'v3.13.0',
    date: 'Meilenstein 38',
    title: 'Start-Hinweis (Pop-up) für die 40-Tage Golf-Challenge',
    latest: false,
    notes: [
      'Zeigt beim Öffnen der App einen Material-3-Willkommensdialog mit direktem Einstieg in die 40-Tage Golf-Challenge (inklusive „Zur Challenge“, „Später“ und „Nicht mehr anzeigen“).'
    ]
  },
  {
    version: 'v3.12.0',
    date: 'Meilenstein 37',
    title: 'Neues Tool unter „F“: 40-Tage Golf-Challenge (alle 3 Tage Training + Kalender)',
    latest: false,
    notes: [
      'Fügt die 40-Tage Golf-Challenge mit 14 strukturierten Trainingstagen im 3-Tages-Rhythmus (Tag 1, 4, 7, 10 … bis Tag 40) inklusive Level-Auswahl (Einsteiger, Fortgeschritten, Ambitioniert), interaktivem 40-Tage-Kalender mit Startdatum & nächstem Termin sowie konkreten Golfübungen und Video-Links hinzu.'
    ]
  },
  {
    version: 'v3.11.0',
    date: 'Meilenstein 36',
    title: 'Navigation gestrafft & Menü auf „F“ umbenannt',
    latest: false,
    notes: [
      'Entfernt die Video-Schwunganalyse aus der Hauptnavigationsleiste, belässt sie im Dropdown-Menü und benennt das Menü auf „F“ um.'
    ]
  },
  {
    version: 'v3.10.0',
    date: 'Meilenstein 35',
    title: 'Neues Tool: Video-Schwunganalyse (Upload, Kamera, Zeitlupe & Linien)',
    latest: false,
    notes: [
      'Fügt die Video-Schwunganalyse mit Clip-Upload, Live-Kamera-Aufnahme, Zeitlupe (0.1x–1x), ±0,05s Frame-Schritten und Referenzlinien hinzu.'
    ]
  }
];
