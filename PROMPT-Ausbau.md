# Prompt: Water Sort Puzzle zum vollständigen Spiel ausbauen

Baue das vorhandene Spiel `water-sort.html` aus: Engine-Schnittstelle, Startmenü, Levelübersicht, Münzen, Shop, tägliche Belohnungen, Level-Editor, Generator, Online-Modus und Veröffentlichung auf GitHub Pages.

Die bestehende Datei ist die Grundlage. Lies sie zuerst ganz. Schreibe sie nicht neu.

## 1. Was erhalten bleiben muss

- Flüssigkeitsphysik, Gießablauf und Aussehen der Gläser bleiben, wie sie sind. Neue Skins dürfen Farben und Zeichnung ändern, aber weder Volumen noch Geometrie.
- Die Logik ist die alleinige Wahrheit über den Spielstand. Physik und Rendering stellen ihn nur dar.
- Alles außer dem Online-Modus funktioniert ohne Internet.
- Oberfläche auf Deutsch, bedienbar mit Maus und Finger, Hoch- und Querformat, Ziel 60 fps.
- Ein vorhandener Spielstand unter `reagenz-sortierer-v1` wird übernommen.

## 2. Aufbau

- Teile den Code in `src/` auf: `logic.js`, `solver.js`, `physics.js`, `render.js`, `sound.js`, `store.js`, `economy.js`, `api.js`, `editor.js`, `screens.js`, `online.js`, `main.js`.
- `node build.js` setzt daraus eine einzige `index.html` zusammen, ohne npm-Pakete. Sie läuft weiterhin per Doppelklick.
- Solver und Generator laufen in einem Web Worker (aus einem Blob erzeugt), damit das Bild nie stockt. Ist kein Worker möglich, laufen sie im Hauptthread in kleinen Portionen.
- Neuer Spielstand mit Versionsnummer und Umwandlung alter Stände. Bei blockiertem Speicher läuft das Spiel trotzdem.

## 3. Engine-API

Stelle `window.WaterSort` bereit, nutzbar aus der Browserkonsole und für angeschlossene Programme.

**Auslesen und Spielen**

| Aufruf | Wirkung |
|---|---|
| `help()` | gibt alle Befehle mit Beispielen aus |
| `state()` | Kopie des Zustands: Gläser von unten nach oben, Level, Züge, gesperrte Gläser, gewonnen, blockiert |
| `print()` | zeichnet das Spielfeld lesbar in die Konsole |
| `legalMoves()` | Liste aus `{from, to, amount}` |
| `move(from, to)` | Promise, erfüllt nach dem Gießen; bei ungültigem Zug Fehler mit Grund |
| `load(level)` / `loadPosition(text)` | Level oder eigene Stellung laden |
| `exportPosition()` | Stellung als kurzer Text, z. B. `4:0011/1100//` (Kapazität, dann Gläser) |
| `solve({limit})` | `{status, moves, nodes, ms}` mit Status `solvable`, `unsolvable` oder `unknown` |
| `autoplay({delay})` / `stop()` | spielt die Lösung sichtbar vor |
| `on(event, fn)` / `off(...)` | Ereignisse `move`, `pourEnd`, `tubeDone`, `win`, `stuck`, `levelStart` |

**Eigene Engine anschließen**

- Im Browser: `attachEngine({name, nextMove(state)})`. `nextMove` liefert `{from, to}` oder `null`, auch als Promise.
- Als externes Programm: `connectEngine('ws://127.0.0.1:8765')`. Zeilenweise JSON: Spiel sendet `{"type":"state", ...}`, Engine antwortet `{"type":"move","from":0,"to":3}`.
- Nur Adressen auf dem eigenen Rechner zulassen und vor dem Verbinden fragen. Zeitlimit pro Zug, saubere Trennung bei Fehlern, keine Ausführung von empfangenem Code.
- Lege eine Beispiel-Engine in Python (nur Standardbibliothek) und eine in JavaScript bei, dazu `SOLVER-API.md` mit dem Protokoll.

**Fairness:** Rückgabewerte sind Kopien, die API kann den Zustand nur über gültige Züge ändern. Von Engine, `solve` oder `autoplay` unterstützte Level zählen als „mit Engine gelöst“ und geben keine Münzen. In Online-Partien ist die API gesperrt, außer im eigenen Modus „Engine gegen Engine“.

## 4. Menü und Bildschirme

- **Startmenü:** Weiterspielen, Levelübersicht, Tagesrätsel, Online, Editor, Shop, Einstellungen. Oben Münzstand und tägliche Belohnung. Im Hintergrund schwappen echte Gläser aus der bestehenden Physik.
- **Levelübersicht:** Raster mit gesperrt, offen, geschafft, 1 bis 3 Sternen und Bestwert. Sterne nach Zügen im Verhältnis zur Lösungslänge des Solvers. Endlos nachladend. Geschaffte Level sind wiederholbar.
- **Pausenmenü:** Fortsetzen, Aufgeben, Einstellungen, Startmenü.
- **Einstellungen:** Ton, Effekte, reduzierte Bewegung, Beschriftung der Farben (automatisch, aus, Symbole, Buchstaben), Spielstand exportieren, importieren und löschen (mit Rückfrage).
- Die Zurück-Taste des Browsers und Handys führt zum vorherigen Bildschirm.

## 5. Münzen, Boni, Shop

**Boni sind Verbrauchsgüter:** Rückgängig, Tipp, Neustart und Extra-Glas. Jeder Knopf zeigt den Vorrat. Ist er leer, öffnet ein Tipp darauf ein kleines Kauffenster.

| Quelle | Belohnung |
|---|---|
| Start | 5 Rückgängig, 3 Tipps, 3 Neustarts, 1 Extra-Glas |
| Level erstmals geschafft | 20 Münzen + 10 je Stern |
| Level wiederholt | 5 Münzen, höchstens 10-mal täglich |
| Tagesrätsel | 60 Münzen |
| Tägliche Belohnung | 7-Tage-Reihe, von 30 Münzen bis zu einem Skin oder 300 Münzen an Tag 7 |
| Online-Partie | 15 für die Teilnahme, 40 für den Sieg, höchstens 10 Partien täglich |

Preise: Rückgängig 15, Neustart 20, Tipp 40, Extra-Glas 80, Skins 200 bis 1500 Münzen.

- **Niemand darf festsitzen:** „Aufgeben“ ist immer kostenlos und führt zur Levelübersicht, von dort beginnt das Level neu. Der Neustart-Bonus ist nur der schnelle Weg ohne Verlust der Siegesserie.
- Ein Bonus wird erst abgezogen, wenn er wirklich gewirkt hat. Ein Tipp ohne Ergebnis kostet nichts.
- Verpasste Tage setzen die 7-Tage-Reihe nur um einen Tag zurück. Eine zurückgestellte Uhr gibt keine zweite Belohnung.
- **Skins:** Glasformen (Abschnitt 20), Farbpaletten (Standard, Pastell, Kontrast), Hintergründe (Nacht, Labor, Unterwasser, Weltraum), Korken, Gieß-Effekte (Funken, Dampf), Siegeffekte. Alle Teile sind frei kombinierbar, siehe Abschnitt 13. Mit Vorschau vor dem Kauf. In jeder Palette bleiben alle Farben klar unterscheidbar.
- Kein Echtgeld, keine Werbung, keine Zufallskisten.

## 6. Editor und Generator

**Generator**
- Regler für Farben (2 bis 24) und Gläser (Farben + 1 bis 29), dazu Seed und Schwierigkeit. Der Gläserregler passt seine Untergrenze an die Farben an.
- Mischt neu, bis der Solver eine Lösung beweist, mit Fortschritt und Abbrechen. Findet er in 10 Sekunden nichts, erklärt er das und schlägt ein Glas mehr vor. Nie ein ungeprüftes Level ausgeben.

**Editor**
- Gebaut wird in der Sandbox aus Abschnitt 20.
- Farbe wählen und in Gläser tippen, Gläser hinzufügen und entfernen, Rückgängig im Editor kostenlos, Probespielen.
- Zeigt laufend, was fehlt, z. B. „Rot: noch 2 Einheiten“. Jede Farbe braucht genau 4 Einheiten.
- Lösbarkeit mit drei klaren Ergebnissen: **lösbar** (mit Zugzahl), **unlösbar**, **nicht entschieden** (Suchlimit erreicht). Nur bewiesen lösbare Level dürfen gespeichert als „fertig“, geteilt oder veröffentlicht werden. Entwürfe lassen sich immer speichern.
- Teilen als Link, der das ganze Level enthält. Eingelesene Links streng prüfen und erneut lösen.

**Unendlich viele Level aus Formeln**

Jede Levelnummer `L` ab 1 ergibt immer dasselbe Level, ohne gespeicherte Liste und ohne feste Tabelle. Alle Eigenschaften kommen aus Funktionen von `L`:

| Eigenschaft | Formel | Wirkung |
|---|---|---|
| Farben `F` | `begrenze(runde(3 + 7·(1 − e^(−(L−1)/18)) + 14·(1 − e^(−S/250)) + (1,2·min(1, L/10) + 3·min(1, S/300))·sin(2πL/10)), 3, 24)` mit `S = max(0, L − 40)` | steigt schnell, dann langsam, mit leichteren und schwereren Phasen |
| Leere Gläser `E` | 2 bis 13 Farben, 3 bis 18, sonst 4; ab Level 9 nur 1, wenn `L mod 9 = 0`, dann höchstens 5 Farben | seltene knappe Level |
| Gläser `G` | `F + E` | ergibt sich immer passend |
| Auswahl `K` | `min(12, 1 + ⌊log2(L)⌋)` | so viele lösbare Mischungen werden verglichen |
| Zielschwierigkeit `Z` | `1 − 1/(1 + L/40)` | wächst immer weiter und nähert sich 1 |
| Farbauswahl und Mischung | Zufallszahlen mit Seed aus `L` und Versuch | jedes Level sieht anders aus |

- Schwierigkeit einer Mischung aus Lösungslänge, Anteil der Sackgassen und Zahl der Farbwechsel berechnen und auf 0 bis 1 bringen. Von `K` lösbaren Mischungen gewinnt die, die `Z` am nächsten liegt.
- Jede zehnte Nummer ist ein Boss-Level mit eigenem Rahmen und der schwersten der `K` Mischungen.
- 24 Farben und 29 Gläser (mit Extra-Glas) sind die Obergrenze, siehe Abschnitt 11. Danach steigt die Schwierigkeit über die Mischung statt über die Menge.
- Der Solver beweist die Lösbarkeit jedes Levels. Findet sich in 60 Versuchen nichts, kommt ein leeres Glas dazu.
- Rechnen im Web Worker, das nächste Level im Voraus. Nur Such- und Versuchslimits verwenden, keine Zeitlimits, damit jedes Gerät dasselbe Level erhält.
- Formeln als `LEVEL_FORMULA = 3` kennzeichnen und die Version mitspeichern. Ein angefangenes Level aus der alten Fassung wird noch in der alten Fassung zu Ende gespielt.
- Prüfen: Level 1 bis 1000 sowie Stichproben um 10.000, 1 Million und 1 Milliarde sind lösbar, bei jedem Aufruf gleich und in unter 1 Sekunde fertig. Die mittlere Schwierigkeit steigt über je 100 Level bis zu einem Plateau.

## 7. Online

GitHub Pages liefert nur Dateien aus, daher braucht der Online-Modus einen Dienst. Nutze **Firebase** im kostenlosen Tarif (anonyme Anmeldung, Realtime Database, Firestore). `online.js` lädt das SDK in fester Version erst, wenn jemand „Online“ öffnet. Ohne Konfiguration bleibt der Bereich sichtbar mit dem Hinweis „noch nicht eingerichtet“.

**Partien für 2 bis 8 Spieler (1v1, 1v1v1 und so weiter)**
- Raum erstellen, 5-stelliger Code, Einladungslink, Bereit-Knopf, gemeinsamer Countdown nach Serverzeit. Zusätzlich Schnellsuche für 1v1.
- Alle bekommen dasselbe Level. Die Mini-Spielfelder der Gegner laufen live mit.
- Modi: **Wettrennen** (zuerst fertig), **Sparsam** (wenigste Züge im Zeitlimit), **Best of 3 / 5**, **Teams 2v2**, **Engine gegen Engine**.
- Boni aus dem Shop sind gesperrt, damit niemand Siege kauft. Jeder hat dieselben 3 Rückgängig.
- Verbindungsabbruch: 30 Sekunden zum Wiederkommen, danach Aufgabe. Verlässt der Gastgeber den Raum, übernimmt ein anderer.
- Schnellnachrichten aus festen Texten und Emojis, kein freier Chat.
- Jeder überträgt seine Zugliste. Die anderen spielen sie mit der Logik nach und erkennen ungültige Ergebnisse.

**Weitere Online-Funktionen**
- Community-Level: veröffentlichen, suchen, nach Beliebtheit, Neuheit und Schwierigkeit sortieren, Herz geben, eigene löschen, melden. Ab 3 Meldungen ausgeblendet.
- Tagesrätsel mit Bestenliste, Geisterrennen gegen gespeicherte Läufe, Profil mit Statistik und Abzeichen.

**Sicherheit und Datenschutz**
- Schreibe die Sicherheitsregeln als Dateien ins Repo: nur eigene Daten schreiben, feste Feldtypen und Längen, Begrenzung der Schreibrate. Teste sie mit dem Firebase-Emulator.
- Alles aus dem Netz ist nicht vertrauenswürdig: Namen und Titel nur mit `textContent` einsetzen, Level vor dem Laden prüfen und lösen.
- Nur Spitzname, kein Klarname, keine E-Mail. Namen und Leveltitel filtern.
- Vor der ersten Verbindung ein kurzer Datenschutzhinweis mit Zustimmung. „Meine Online-Daten löschen“ ist im Profil vorhanden.
- Halte in der Readme fest: Ohne eigenen Server lassen sich Betrug und Münzstand nicht vollständig absichern. Münzen sind deshalb nur lokal und ohne Einfluss auf Bestenlisten.

## 8. GitHub Pages

- Repo `platsch` (früher `water-sort-puzzle`) mit Readme, `SOLVER-API.md` und einer GitHub Action, die testet, baut und auf Pages veröffentlicht. Alle Pfade relativ.
- Als App installierbar (Manifest, Service Worker), offline spielbar, neue Versionen kommen zuverlässig an.
- Vor dem ersten Push prüfen: keine Schlüssel, Mailadressen oder lokalen Pfade in Dateien und Commits. Die Commit-Mail ist die `noreply`-Adresse von GitHub.
- Vor dem Anlegen des öffentlichen Repos einmal Konto, Name und Sichtbarkeit bestätigen lassen.

## 9. Reihenfolge

Jede Etappe endet spielbar, getestet und mit eigenem Commit.

1. Code aufteilen, Build, Tests, Engine-API mit Beispiel-Engines
2. Unendliche Level aus Formeln, Startmenü, Levelübersicht, Pausenmenü, Einstellungen
   Zusatz: 24 Farben, Muster, Beschriftungen, Farbspiel (Abschnitt 11)
3. Level-Vorrat und Spezialgläser (Abschnitt 12), vor Shop, Editor und Online, weil diese die neuen Regeln kennen müssen
4. Münzen, Boni, tägliche Belohnung, Shop, Skins
5. Generator, Editor, Teilen per Link
6. GitHub Pages und installierbare App
7. Online mit Cheat-Schutz (Abschnitt 12): Räume und Partien, danach Community-Level, Tagesrätsel, Bestenlisten

**Nur der Besitzer kann das erledigen:** ein Firebase-Projekt im eigenen Google-Konto anlegen und die Web-Konfiguration bereitstellen. Vor Etappe 7 mit einer genauen Klick-Anleitung darum bitten. Bis dahin gegen den lokalen Emulator entwickeln.

## 10. Vor der Abgabe jeder Etappe prüfen

- Bestehende Tests weiter grün: Volumen je Farbe, Level 1 bis 120 lösbar, Zufallsklicks, Größenänderung beim Gießen, Tabwechsel.
- 200 erzeugte Level über alle Reglerstellungen: jedes gelieferte ist nachweislich lösbar.
- Unlösbare und falsch gefüllte Editor-Level lassen sich nicht veröffentlichen.
- Eine Engine löst 20 Level nur über die API. Ungültige Züge und eine hängende Engine schaden dem Spiel nicht.
- Boni, Käufe und Belohnungen: kein doppeltes Abziehen oder Auszahlen bei schnellem Klicken, Neuladen oder zwei offenen Tabs.
- Online mit 2, 3 und 8 gleichzeitigen Clients: gleicher Start, Abbruch, Wiederkommen, Gleichstand.
- Handy-Hochformat, Querformat und Desktop im Browser angesehen, keine Fehler in der Konsole.

Berichte am Ende jeder Etappe kurz, was geht, was geprüft wurde und was offen ist. Keine Platzhalter und keine Knöpfe ohne Funktion. Bei kleinen Unklarheiten selbst sinnvoll entscheiden.

## 11. Mehr Farben und eine verspielte Oberfläche

Auftrag: Das Spiel bekommt mehr als 20 Farben, die jeder unterscheiden kann, und eine Oberfläche, in der überall Farbe fließt. Physik, Regeln und vorhandene Spielstände bleiben unverändert.

**24 Farben**
- Die ersten 10 Farben bleiben gleich. Farbe 11 bis 24 unterscheiden sich vor allem in der Helligkeit, von fast Weiß bis fast Schwarz.
- Hilfen kommen erst, wenn sie nötig sind, und zuerst einzeln. Farbe 1 bis 12 bleibt dabei immer normal:

| Farben im Level | Hilfe auf den Farben 13 bis 24 |
|---|---|
| bis 12 | keine, alle Farben normal |
| 13 bis 16 | nur Muster |
| 17 bis 20 | nur Symbole |
| 21 bis 24 | Muster und Symbole zusammen |

- Abstände in OKLab messen: Jede neue Farbe ist von jeder anderen weiter entfernt als das ähnlichste Paar der ersten 10. Auch zum Hintergrund genug Abstand halten.
- Muster liegen in der Flüssigkeit und kippen mit ihr, ohne Volumen oder Geometrie zu ändern.
- Neue Farben kommen erst nach Level 40 dazu, eine nach der anderen. Mehr Farben bekommen mehr leere Gläser. Der Solver beweist weiterhin jedes Level.
- Bis zu 29 Gläser passen auf ein Handy im Hochformat, notfalls in 5 Reihen, und bleiben antippbar.

**Beschriftungen**
- Einstellung mit vier Möglichkeiten: Automatisch (nach der Tabelle oben), Aus (dann helfen ab 13 Farben immer Muster), Symbole, Buchstaben (beide auf allen Farben). 24 verschiedene Symbole, weiß mit dunklem Rand, immer aufrecht.

**Farbe überall**
- Hintergrund: ein Farbkreislauf aus Strahlen, Gläsern und Becken, siehe Abschnitt 14. Farbe fließt als durchgehender Strahl, nicht als Tropfen.
- Die Ströme sind im Menü kräftig, im Spiel so blass, dass die Gläser klar im Vordergrund stehen.
- Bildschirmwechsel: Ein Farbvorhang aus drei Farben deckt den alten Bildschirm zu und gibt den neuen frei. Vorwärts fließt er von oben, zurück steigt er von unten. Unter einer Sekunde.
- Knöpfe wechseln bei jedem Wechsel ihre Farbe, die Schrift bleibt immer gut lesbar. Beim Drücken breitet sich ein Farbklecks von der Berührungsstelle aus.
- Titelbuchstaben bunt, Levelübersicht alle zehn Level in einer neuen Farbe. Ist ein Glas fertig, läuft seine Farbe im Hintergrund herunter, beim Sieg alle Farben des Levels.
- „Effekte“ aus schaltet das ab. „Weniger Bewegung“ lässt den Hintergrund stehen und wechselt ohne Vorhang.

**Prüfen:** Farbabstände und Schriftkontrast per Test, alte angefangene Level unverändert, große Level lösbar und in unter 1 Sekunde berechnet, 28 Gläser auf 375 × 760 ansehen, flüssige Bildrate im größten Level.

## 12. Faire Online-Partien, Level-Vorrat, Spezialgläser

### Cheat-Schutz online
- In jeder Partie gegen andere (1v1, 1v1v1 …) ist die Engine-API gesperrt: Beim Start wird eine laufende Engine getrennt, danach antworten alle Befehle, auch das Auslesen und `solve`, mit dem Fehler `locked-online`. Der Tipp ist ebenfalls aus. Nach der Partie geht alles wieder.
- Diese Sperre hält nur ehrliche Spieler auf. Wer den Code im eigenen Browser ändert, umgeht sie. Deshalb zählt nie eine bloße Meldung „ich habe gewonnen“, sondern nur das Zugprotokoll.
- Jeder Mitspieler spielt das Protokoll der anderen mit derselben Logik nach. Ungültige Züge, falsches Level oder unmöglich schnelle Züge machen das Ergebnis ungültig. Bei Widerspruch zählt die Partie nicht.
- Das Level wird erst mit dem gemeinsamen Startzeitpunkt bekannt. Bestenlisten nehmen nur geprüfte Protokolle an, am besten auf einem Server geprüft. Kostet das beim Anbieter Geld, vorher fragen.
- Ehrlich bleiben: Ein Programm, das den Bildschirm abliest und in menschlichem Tempo spielt, lässt sich nicht sicher erkennen. Auffällige Partien nur markieren, niemanden automatisch sperren.
- Freundschaftspartie „Engine gegen Engine“ als eigene Art erlauben, klar gekennzeichnet und ohne Wertung.

### Immer 100 Level im Voraus
- Bei Level `n` liegen `n + 1` bis `n + 100` fertig bereit, bei Level 3 also bis 103. Nach jedem Level kommt eines nach.
- Formel-Level müssen nicht geladen werden: Der Web Worker berechnet sie im Hintergrund, eines nach dem anderen, das nächste zuerst. Beim Gießen darf das Bild nicht ruckeln, und ein Tipp hat Vorrang.
- Als kurze Stellungstexte mit Formelversion speichern (rund 15 KB). Ist der Speicher voll oder gesperrt, geht es ohne weiter. Eine neue Formelversion verwirft den Vorrat.
- Echte Downloads sind nur Community-Level und Tagesrätsel: Davon ebenfalls bis zu 100 auf Vorrat halten, nach dem Laden prüfen und selbst lösen.
- Prüfen: Offline lassen sich 100 Level hintereinander ohne Wartezeit öffnen.

### Spezialgläser
Gute Idee, wenn jede Fähigkeit eindeutig, ohne Zufall und am Glas sofort erkennbar ist. Mit vier Arten anfangen:

| Glas | Fähigkeit | Aussehen |
|---|---|---|
| Schloss | öffnet sich erst, wenn 1 bis 3 andere Gläser fertig sind | Kette mit Zahl, springt auf |
| Filter | nimmt nur eine bestimmte Farbe an | Ring in dieser Farbe mit ihrem Zeichen |
| Ventil | lässt nur hineingießen, nichts mehr heraus | Pfeil nach unten am Hals |
| Zentrifuge | dreht den Inhalt einmal pro Level auf den Kopf | Drehknopf, Flüssigkeit wirbelt sichtbar |

- Einführung einzeln ab Level 15, jeweils mit einem leichten Level und einem Satz Erklärung. Danach höchstens zwei Arten und drei Spezialgläser pro Level. Boss-Level dürfen mehr mischen.
- Die Logik bleibt alleinige Wahrheit. Solver, Tipp, Rückgängig, Neustart, Speichern, Sackgassen-Prüfung, API und Stellungstext kennen die Regeln. Spezialgläser sind im Solver nicht austauschbar, und das Drehen ist ein eigener Zug.
- Jedes Level bleibt mit den Spezialgläsern bewiesen lösbar. Als `LEVEL_FORMULA = 4` einführen, angefangene Level bleiben in ihrer Fassung.
- Erst danach prüfen, ob weitere Arten Spaß machen, z. B. verdeckte Schichten oder ein Eis-Glas. Glasgrößen mit anderer Kapazität vorerst nicht, sie ändern Volumen und Geometrie.

## 13. Skins frei kombinieren

- Ein Aussehen besteht aus unabhängigen Teilen. Jeder Platz wird einzeln gekauft und gewählt, jede Kombination ist erlaubt:

| Platz | Beispiele |
|---|---|
| Glasform | Reagenzglas, Becher, Kelch, Kolben, Sanduhr, Tropfen, Welle, Diamant |
| Rand | Rund, Gold, Gezackt, Ausgestellt |
| Verschluss | Korken, Kronkorken, Edelstein, Schleife |
| Flüssigkeit | Glatt, Glitzer, Perlmutt, Lava-Leuchten |
| Farbpalette | Standard, Pastell, Kontrast |
| Gieß-Effekt | Ohne, Funken, Dampf, Notenblätter |
| Siegeffekt | Konfetti, Feuerwerk, Farbregen |
| Hintergrund | Nacht, Labor, Unterwasser, Weltraum |
| Becken | Farbe, Lava, Aquarium, Sternenmeer |

- Umkleide mit einem großen echten Glas als Vorschau, das man antippen und kippen kann. Nicht gekaufte Teile lassen sich anprobieren.
- Fünf Speicherplätze für eigene Looks mit Namen, dazu ein Würfel-Knopf, der aus den eigenen Teilen einen Look mischt.
- „Bunt gemischt“: Auf Wunsch bekommt jedes Glas im Level ein anderes gekauftes Glas-Teil.
- Online sehen Mitspieler deinen Look. Übertragen werden nur Nummern der Teile, nie eigener Code oder Bilder.
- Teile ändern nur die Zeichnung, nie Volumen, Geometrie oder Regeln. Muster, Zeichen und Farbabstände bleiben in jeder Kombination erkennbar. Kein Teil bringt einen Spielvorteil.
- Prüfen: Alle Paare aus zwei Plätzen zeichnen fehlerfrei, ein unbekanntes Teil im Spielstand fällt auf „Klassisch“ zurück, die Bildrate bleibt im größten Level flüssig.

## 14. Farbkreislauf im Hintergrund

- **Strahlen** kommen direkt vom oberen Bildrand, ohne Trichter. Jeder versiegt nach einer Weile und kommt in einer anderen Farbe wieder.
- **Viele Strahlen:** Im Menü laufen je nach Breite vier bis sechs freie Strahlen zugleich. Ganz hinten, hinter Gläsern und Titel, kommen fünf bis zwölf dünnere, dunklere Strahlen über die ganze Breite herunter. Auch sie laufen nur seitlich über eine Taste und fallen ins Becken.
- **Über eine Taste:** Das Menü ist wie von der Seite gesehen, Farbe kann weder vor noch hinter einer Taste vorbei. Sie landet oben auf der ersten Taste, läuft dort zur Seite, über die Ecke und fällt neben den Tasten ins Becken. So berührt sie immer nur eine Taste. Ein dicker Schwall teilt sich nach beiden Seiten. Scherben rutschen genauso ab.
- **Becken** am unteren Rand fängt alles auf, hat echte Wellen und nimmt an jeder Stelle die Farbe an, die dort hineinläuft. Der Pegel steigt durch Zufluss und sinkt langsam wieder. Antippen macht Wellen und Spritzer.
- **Kräftige Reaktion:** Je dicker der Strahl oder größer der Schwall, desto höher Wellen und Spritzer. Unter der Oberfläche breiten sich Farbwolken aus.
- **Mischen wie beim Malen:** Treffen sich Farben im Becken, mischen sie sich mit Rot, Gelb und Blau als Grundlage. Blau und Gelb ergeben Grün, nicht Grau.
- **Volle Gläser** im Startmenü tun etwas, das Sinn ergibt, immer nur eines gleichzeitig:
  - **Umkippen:** wackelt, kippt, gießt Schicht für Schicht mit der echten Kipp-Physik ins Becken und richtet sich auf.
  - **Überlaufen:** Der Strahl gibt zu viel, die Farbe läuft außen an beiden Seiten herunter.
  - **Zerspringen:** Risse wachsen, das Glas platzt, Farbe und Scherben fallen ins Becken, ein neues Glas kommt von oben.
- Antippen löst sofort etwas aus. Geräusche gibt es nur dann, nicht von allein.
- In den anderen Bildschirmen laufen Strahlen und Becken blasser mit. „Weniger Bewegung“ hält alles an, „Effekte aus“ blendet es aus.
- Mit den eigentlichen Spielgläsern hat das nichts zu tun: Im Level kippt, überläuft oder zerbricht nie etwas von selbst.

## 15. Wege aus dem Level

- Oben links im Level steht ein Pfeil nach links. Er führt zum letzten Bildschirm zurück, also zum Startmenü oder zur Levelübersicht.
- Die Levelübersicht ist aus jedem Level direkt erreichbar: im Pausenmenü und im Gewinnfenster. Das angefangene Level bleibt gespeichert, anders als bei „Aufgeben“.
- Nach dem Gewinnen führt jeder Weg zurück ins Spiel zum nächsten Level.

## 16. Mischmodus „Mischlabor“

- Eigener Modus im Startmenü mit unendlich vielen Leveln. In den normalen Leveln bleibt das Mischen aus, damit deren Regeln gleich bleiben.
- Am Anfang gibt es nur Grundfarben: Rot, Gelb, Blau, später Weiß.
- **Mischen:** Gießt man eine Grundfarbe auf eine passende andere, verbinden sich gleich viele Einheiten. Aus 1 Rot und 1 Gelb werden 2 Orange.

| Mischung | Ergebnis |
|---|---|
| Rot + Gelb | Orange |
| Gelb + Blau | Grün |
| Rot + Blau | Violett |
| Rot + Weiß | Pink |
| Blau + Weiß | Hellblau |

- **Aufträge:** Oben stehen die gesuchten Farben. Gewonnen ist, wenn jede davon ein volles Glas hat. Gemischte Farben lassen sich nicht weiter mischen.
- Die Einheiten gehen immer genau auf. Jedes Level wird vorher gelöst, und wer sich vermischt hat, kann rückgängig machen.
- Eine Tafel mit den Mischungen ist jederzeit erreichbar. Tipp, Rückgängig, Neustart, Extra-Glas, Sterne, Speichern und API funktionieren wie sonst.

## 17. Spezialgläser erklären

- Taucht eine Art zum ersten Mal auf, erklärt ein Fenster ihre Fähigkeit, einmal pro Art.
- Danach zeigt jedes Spezialglas seine Erklärung beim Darüberfahren mit der Maus, am Handy durch langes Drücken. Die Erklärung passt zum Zustand: wie viele Gläser dem Schloss fehlen, welche Farbe der Filter nimmt, ob die Zentrifuge schon benutzt ist.
- Langes Drücken löst keinen Zug aus.

## 18. Symbole der Spezialgläser

- Jede Art hat eine eigene Form, nicht nur eine eigene Farbe: Vorhängeschloss mit Ketten und Zahl, Trichter in der erlaubten Farbe, Pfeil auf eine Klappe, zwei kreisende Pfeile.
- Plastische Plaketten mit Rand, Glanz und Schatten. Auf kleinen Gläsern werden sie im Verhältnis größer, damit sie am Handy lesbar bleiben.
- Ein leeres Filterglas zeigt innen zusätzlich blass das Zeichen seiner Farbe. Eine benutzte Zentrifuge wird grau und bekommt einen Haken.
- Dasselbe Symbol steht groß in der Erklärung.

## 19. Duelle per Link und Tagesrätsel (ohne Server)

Auftrag: Der Teil des Online-Modus, der ohne Konto und ohne Server geht, kommt vor den Live-Partien.

- Ein Duell ist ein Link mit Level und Läufen. Wer ihn öffnet, spielt dasselbe Level gegen die aufgezeichneten Läufe, die als kleine Spielfelder mitlaufen. Danach geht der Link mit dem eigenen Lauf weiter, für bis zu 8 Spieler.
- Zwei Arten: Wettrennen (Zeit) und Sparsam (Züge). Bei Gleichstand entscheidet der andere Wert.
- Fair: Engine-API gesperrt (`locked-online`), keine Tipps und Boni, für alle 3 Rückgängig. Das Level erscheint erst nach dem Countdown.
- Es zählt nur das Zugprotokoll. Jedes wird mit der eigenen Logik nachgespielt; ungültige, unfertige oder unmöglich schnelle Läufe werden abgelehnt.
- Tagesrätsel: ein Level je Kalendertag, für alle gleich, einmal täglich 40 Münzen. Der eigene Rekord läuft beim nächsten Versuch mit.
- Grenze: Ob jemand vorher geübt hat, lässt sich ohne Server nicht erkennen. Das prüfen erst die Live-Partien aus Abschnitt 7.

## 20. Glasformen, Shop mit Bildern, freies Mischlabor, Bau-Sandbox

### Glasformen statt Materialien

- Milchglas, Holzfassung, Neon und Kristall entfallen. Wer sie gekauft hat, bekommt die Münzen einmalig zurück.
- Jede Form hat eine eigene Wand, der auch Flüssigkeit, Blasen, Strahl und Glanzlichter folgen. In jede passen genau vier Einheiten, die Regeln ändern sich nicht.
- Öffnung und Höhe sind bei allen gleich, damit jeder Rand und jeder Verschluss passt. Jede Form muss sich ganz ausgießen lassen.

### Shop mit Bildern

- Zu jedem Bonus und jedem Skin steht ein Bild, gezeichnet mit denselben Funktionen wie im Spiel. Dieselben Bilder zeigt die Umkleide.
- Skins stehen nach Plätzen sortiert im Shop. Vor dem Kauf wird gefragt, ein gekauftes Teil wird sofort angelegt, eigene Teile lassen sich dort wechseln.

### Freies Mischlabor

- Keine Vorgaben. Zuerst sucht man ein Glas aus: Größe von 100 bis 1000 ml und Form.
- Oben sitzen Rohre mit Rot, Gelb, Blau, Weiß und Schwarz. Farbe wählen, Knopf halten: solange er gedrückt ist, läuft sie herunter. Zu viel läuft über den Rand.
- Es gibt keine Schichten. Alles im Glas vermischt sich zu einer Farbe, angezeigt werden Menge, Name und Anteile. Eine Mischung ist nie heller als ihre Zutaten.
- Das Glas lässt sich in beide Richtungen kippen, mit dem Regler oder durch Ziehen am Glas. Je nach Neigung fließt ein bisschen oder alles heraus. „Alles ausgießen“ leert es ganz.
- „Glas austauschen“ stellt ein gefülltes Glas ins Regal (höchstens fünf), von dort kann man es zurückholen. Rückgängig ist kostenlos, der Stand wird gespeichert.
- Der Modus mit Rezepten aus Abschnitt 16 bleibt über „Aufträge“ erreichbar.

### Bau-Sandbox

- Ein großes Raster zum Schieben und Zoomen. Gläser stehen frei, wo man sie hinsetzt, aber nie übereinander.
- Drei Reiter: **Bauen** (24 Farben, Glas, Schloss, Filter, Ventil, Zentrifuge), **Bearbeiten** (auswählen, verdoppeln, umdrehen, leeren, löschen, ordnen) und **Löschen**. Ziehen verschiebt in jedem Reiter. Rückgängig und Wiederholen ohne Kosten.
- Der Solver prüft nach jeder Änderung und zeigt immer eines davon: lösbar in n Zügen, unlösbar, nicht entschieden, unvollständig mit den fehlenden Farben.
- **Korrigieren** ändert so wenig wie möglich, in dieser Reihenfolge: fehlende Farben ergänzen, zwei Einheiten tauschen, ein Glas hinzufügen, ein Spezialglas entfernen, neu mischen. Übernommen wird nur, was der Solver als lösbar beweist. Es sagt, was geändert wurde, lässt sich abbrechen und mit einem Schritt zurücknehmen. Findet es nichts, sagt es das ehrlich.
- Die Plätze der Gläser stehen auch im Teilen-Link und gelten beim Spielen.

### Startmenü nur mit Farbpool

- Im Startmenü stehen keine Gläser mehr. Die Strahlen laufen von oben über die Knöpfe in das Becken.
- Beim Start ist das Becken leer und durchsichtig. Jeder Strahl färbt das Wasser an seiner Stelle, die Farben mischen sich nach ihrer Menge, und der Pegel steigt, bis das Becken etwa ein Fünftel des Bildschirms füllt.

## 21. Bessere Physik und neue Spielmodi

### Physik im Startmenü

- Strahlen fallen wirklich: Sie werden nach unten schneller und dadurch dünner. Unebenheiten wandern mit dem Wasser hinunter und wachsen, ein abgerissenes Ende zerfällt in Tropfen. Licht links und Schatten rechts lassen den Strahl rund wirken.
- Das Becken ist eine kleine Strömungsrechnung. Oben laufen Wellen, in tiefem Wasser schneller. Darunter rechnet ein Gitter mit Geschwindigkeit und Druck: Strahlen drücken das Wasser nach unten, es weicht aus, bildet Wirbel und nimmt die Farbe mit. So mischen sich die Farben von selbst.
- Beim Auftreffen entsteht eine Krone aus Spritzern, der Strahl reißt Luftblasen mit. Antippen des Beckens wirft Farbe hinein.
- Die Rechnung darf auch auf großen Bildschirmen nur etwa eine Millisekunde je Bild brauchen. „Weniger Bewegung“ und „Effekte aus“ halten alles an.

### Physik in den Leveln

- Das Schwappen richtet sich nach Breite und Füllhöhe. Die Grenzen zwischen zwei Farben schwappen träger als die Oberfläche und bleiben beim Kippen nicht mehr starr.
- Beim Ausgießen gluckert Luft ins Glas, der Strahl pulsiert, beim ersten Kontakt spritzt es. An der Wand bleibt ein dünner Film und läuft hinunter.
- Die Logik bleibt die Wahrheit: Kein Tropfen Volumen geht verloren, die Regeln ändern sich nicht.

### Spielmodi

Eigene Seite „Spielmodi“, im Startmenü unter „Modi“. Jedes Rätsel ist vom Solver als lösbar bewiesen.

- **Zeitrennen**: 60 Sekunden, die Uhr beginnt mit dem ersten Zug. Jedes gelöste Rätsel bringt 5 Sekunden je Farbe, jedes zweite wird größer (3 bis 8 Farben). Die Uhr steht nach dem Lösen und in der Pause, dann ist das Rätsel verdeckt. Rückgängig und Neustart sind frei, Tipps und Extra-Gläser gibt es nicht. 5 Münzen je Rätsel, höchstens 100 am Tag, dazu ein Rekord. Die Schnittstelle ist gesperrt.
- **Blindmodus**: Nur die oberste Farbe jedes Glases ist zu sehen, der Rest ist grau mit Fragezeichen. Freigelegtes bleibt bekannt, auch nach Rückgängig. Rückgängig und Neustart sind frei. Wer den Stand über die Schnittstelle ausliest, spielt „mit Engine“.
- **Wenige Züge**: Die Züge sind gezählt. Eine Suche bestimmt die kürzeste Lösung, dazu kommen anfangs 5, später 2 Züge Spielraum. Neustart ist frei. Tipps führen immer innerhalb der übrigen Züge zum Ziel oder sagen ehrlich, dass es nicht mehr geht.
- Blindmodus und Wenige Züge haben eigene Levelreihen mit Sternen, eigenem Fortschritt und Münzen wie normale Level.

## 22. Flüssigkeits-Engine und ruhiges Startmenü

### Eigene Engine statt fertiger Bibliothek

Fertige Physik-Engines wie Matter.js rechnen nur mit festen Körpern. Flüssigkeit braucht ein anderes Verfahren, darum hat das Spiel eine eigene kleine Engine (`src/fluid.js`), ohne Zusatzpakete.

- Echte Teilchen: Nachbarn halten zusammen, drängen sich aber nie dichter als Wasser. Sie prallen ab, haften an Rundungen, reißen ab und fallen als Tropfen.
- Feste Körper sind die Taste „Spielen“, die vier Blasen und der Finger. Kein Teilchen darf je in einem davon stecken.
- Fällt ein Teilchen ins Becken, gibt es Farbe, Schwung und Welle an die Strömung dort ab.
- Auf der Taste bleibt nur ein dünner Film, kein Klumpen. Die Farbe fließt zügig zu beiden Seiten ab und läuft um die Rundung.
- Am Aufprall bleiben die Farben scharf getrennt: Verschiedene Farben halten kaum aneinander, der Strahl schlägt mit einem klaren Fuß durch den Film bis auf die Taste, und Spritzer sind einzelne saubere Tropfen. Unter der Taste bleibt nichts kleben.
- Farben laufen als klare Schlieren ineinander und verschwimmen nicht. Das Becken hat dafür ein dreimal feineres Farbgitter und ein Verfahren, das Kanten erhält. Vermischt wird erst durch langes Rühren.
- Ist ein Gerät zu langsam, rechnet das Spiel von selbst mit weniger Teilchen und gröberem Farbgitter.

### Startmenü

Wenige Elemente, viel Ruhe: weißer Titel, eine große Taste „Spielen“, darunter vier Glasblasen, die auf dem Farbbecken schwimmen.

- **Blasen**: Modi, Level, Bauen, Shop. Bei leerem Becken liegen sie am Boden, mit dem Pegel steigen sie auf, schaukeln mit den Wellen und tauchen beim Drücken kurz ein.
- Die Taste nimmt die Farbe des Strahls an, der sie gerade trifft.
- Mischlabor und Duelle stehen jetzt bei den Spielmodi, die Umkleide im Shop. Das Geschenk ist nur da, wenn es etwas abzuholen gibt.
- Hintergrundstrahlen sind weniger und dunkler, höchstens einer davon trifft die Taste.

### Farbe zum Anfassen

- Finger und Maus teilen Strahlen, schieben Farbe weg und rühren im Becken. Tippen in die Luft wirft eine Kugel Farbe, Tippen ins Becken spritzt.
- Neigt man das Handy, fallen die Strahlen schräg, und Becken, Blasen und die Flüssigkeit in den Gläsern neigen sich mit. Das ist an, sobald der Sensor Werte liefert, und lässt sich in den Einstellungen abschalten. Das iPhone fragt beim Einschalten um Erlaubnis.
- Wischt man im Level über Gläser, schwappen sie. Die Spielregeln ändern sich dadurch nicht.
- „Weniger Bewegung“ und „Effekte aus“ halten alles an.

## 23. „Platsch“: neuer Name, Farbfluss und Wasser, das überall hinläuft

### Name und Aufbau

- Das Spiel heißt jetzt **Platsch**. „Water Sort“ ist der Name des alten Spiels. Adresse und Spielstand bleiben.
- Das Startmenü zeigt nur den Titel und einen großen Knopf „Spielen“, dazu klein am Rand Münzen und Einstellungen.
- „Spielen“ öffnet die Übersicht: neue Spiele groß oben, die alten klein unter „Klassiker“, dazu Shop und Bauen. Nichts geht verloren.
- Die Seite dreht sich nicht mit, soweit das Gerät es erlaubt.

### Wasser

- Das Becken besteht aus Tausenden Teilchen auf einem Gitter (`src/tank.js`). Es läuft beim Neigen in jede Richtung, auch nach oben. Schütteln wirbelt alles auf und mischt die Farben. Die Strahlen fallen immer gerade.
- Gezeichnet wird auf der Grafikkarte (`src/dye.js`), scharf statt verschwommen. Ohne Grafikkarte zeichnet der Prozessor.
- Farben mischen sich, aber nicht zu leicht. Sie bleiben leuchtend, damit nicht schnell Braun oder Beige entsteht. Ein Linien- oder Rauschmuster darf nie zu sehen sein.
- Wird das Gerät langsam oder das Fenster anders, bleibt das Becken gleich voll.

### Knopf und Titel

- Der Pegel steigt ohne Ende. Der Knopf „Spielen“ schwimmt immer auf wie ein Stück Holz: Er taucht zum Teil ein, kippt mit den Wellen und schnellt hoch, wenn man ihn untertaucht. Am Ende treibt er oben hinaus. Erst Neuladen bringt ihn zurück.
- Der Knopf ist ein weiches Glas, das sich mit den Farben der Strahlen füllt. Seine Schrift ist immer weiß.
- Knöpfe, Becken, Strahlen und die Kleckse reagieren auf Maus und Finger. Strahlen lassen sich greifen und ziehen.
- Die Buchstaben des Titels bewegen sich nur, wenn der Zeiger darauf oder ganz nah ist.

### Farbfluss

Man zeichnet mit begrenzter Tinte Rampen und lenkt Farbstrahlen in Gläser. Jedes Glas will eine bestimmte Farbe.

- Unendlich viele Level aus einer berechneten Lösung. Jedes hat dadurch sicher mindestens einen Weg. Der Tipp zeigt die Rampen nacheinander.
- Je zehn Level bilden eine Welt mit eigener Farbe und Besonderheit: Wind, Trampoline, Sternentore, Mischen mit Weiß. Danach entstehen neue Welten mit je zwei Besonderheiten.
- Bis zu drei Sterne nach verbrauchter Tinte, Münzen für jeden Sieg, eine Zugabe für jede geschaffte Welt.

### Tägliche Belohnung

- Für jeden der sieben Tage gibt es ein eigenes Fläschchen mit Namen und Farben, vom „Goldtropfen“ bis zur „Wundertüte“.
- Antippen: Es rüttelt, der Korken fliegt, Farbe spritzt heraus, und die Geschenke springen als Bilder hervor. Im Startmenü landet etwas von der Farbe im Becken.
- Darunter steht die ganze Woche als Bilder: Münzstapel, Boni und am siebten Tag der Skin, den man bekommt. Antippen erklärt, was drin ist.
- Gutgeschrieben wird sofort beim Antippen und genau einmal, auch wenn man mitten in der Animation schließt.
- Danach zeigt ein Zähler, wann das nächste Fläschchen kommt.

### Später

Spiel *Klecks* und *Farbinsel* (beide in Abschnitt 24), Farbbuch mit gemischten Farben und ein Ton für jede Farbe.

## 24. Kleckse und Oktopus

Ersetzt das frühere einzelne Maskottchen und die alte Beschreibung des Spiels *Klecks*.

### Kleckse
- **Geburt:** Alle paar Sekunden rutscht eine Beule einen Strahl herunter. Unten löst sich ein Klecks in dieser Farbe, macht die Augen auf und hüpft los. Aus einem fernen Strahl kommt ein kleiner, dunkler Klecks. Er springt später nach vorn, wird dabei größer und heller und lässt sich erst dann greifen.
- **Mischen:** Läuft ein Strahl über einen Klecks, nimmt er dessen Farbe an. Gelb unter Blau wird grün. Mischfarben bleiben fröhlich, nie braun.
- **Verschmelzen:** Zwei, die sich berühren, werden ein größerer in der Mischfarbe. Je größer, desto träger und wackeliger.
- **Riese:** Kurz vor dem Platzen zittert er, schwillt an und schaut erschrocken.
- **Explosion:** Farbe spritzt über den Bildschirm, eine Welle läuft durchs Becken, drei winzige bleiben übrig. Dann beginnt alles von vorn.
- **Becken:** Dort schwimmen sie, tauschen langsam Farbe mit dem Wasser und lösen sich nach längerer Zeit ganz auf. Bis dahin kann man sie herausfischen. Platzt ein Riese im Becken, färbt er es um.
- **Aussehen:** rund und weich mit kleiner Tropfenspitze, zwei große Augen, kleiner Mund, blubbernde Geräusche.
- **Steuerung:** anstupsen, werfen, Strahlen über sie ziehen, durch Neigen zusammenrollen.

### Oktopus „Tinto“ (Arbeitsname)
- Lebt im Becken, sobald genug Wasser da ist. Oft schauen nur seine Augen heraus.
- Nimmt langsam die Farbe des Wassers an, greift nach Strahlen, rührt um und hält sich am Knopf „Spielen“ fest.
- Wirft Kleckse einander zu. Vor einem zitternden Riesen taucht er weg.
- Erschrickt er oder tippt man ihn an, spritzt er Tinte in seiner Farbe.

### Grenzen
- Das Menü bleibt ruhig: höchstens Tinto und drei Kleckse, nach einer Explosion kurz die Reste dazu.
- Mit „Weniger Bewegung“ steht alles still.
- Die Kleckse gehören zum Bild. Auf Level, Münzen und Speicherstand haben sie keinen Einfluss.

### Später in den Spielen
- **Klecks:** siehe Abschnitt 25.
- **Farbfluss:** siehe Abschnitt 29.
- **Farbinsel:** siehe Abschnitt 28.

## 25. Das Spiel „Klecks“

- **Ziel:** Oben steht eine Wunschfarbe. Zieh Kleckse zusammen, bis einer groß genug ist und die Farbe stimmt, und tipp ihn an. Er platzt und bringt Punkte.
- **Punkte:** Je größer und reiner, desto mehr. Wird der Riese zu groß, zittert er: Jetzt angetippt gibt es am meisten. Wer zu lange wartet, bekommt nur die Hälfte.
- **Nachschub:** Die Kleckse rutschen aus Rohren in Mulden. Es sind nur eine bestimmte Zahl, sie steht oben. Ihre Farben mischen sich nach Menge, eine Zutat zu viel macht die Farbe unrein.
- **Wasser:** Unbrauchbares wirft man hinein. Es löst sich auf, der Oktopus freut sich.
- **Wünsche:** ein bis drei je Level, erst Grundfarben, dann Mischungen eins zu eins, zwei zu eins und mit Weiß. Der nächste Wunsch ist schon zu sehen.
- **Lösbar:** Jedes Level entsteht aus seiner Lösung. Für jeden Wunsch kommt von jeder Farbe mehr als nötig, dazu ein paar Störer. Unendlich viele Level, zehn je Welt.
- **Sterne und Münzen** wie beim Farbfluss.

## 26. Der Knopf „Spielen“ als schwimmender Körper

- Am Anfang quillt etwas Farbe herein, der Knopf plumpst hinein. Von da an schwimmt er immer auf dem Becken.
- In neun Spalten wird gerechnet, wie tief er steckt. Daraus folgen Auftrieb und Kippen. Er rutscht Wellen hinunter, treibt mit der Strömung der Farben und stößt an den Rändern an.
- Er schiebt selbst Wasser vor sich her. Strahlen, der Farbfilm und Kleckse drücken ihn auf ihrer Seite hinunter.
- Liegt das Handy auf der Seite, fühlt er rundum, wo Wasser ist, und treibt langsam. Er schiebt das Wasser nicht wie ein Kolben zurück.
- Er kippt höchstens 20 Grad, bleibt im Bild und lässt sich immer antippen. Ist der Bildschirm voll, treibt er oben hinaus.
- Mit „Weniger Bewegung“ liegt er still.

## 27. Tutorial im ersten Level

- Jedes Spiel zeigt im ersten Level, wie es geht: eine Sprechblase mit einem kurzen Satz und eine Hand, die den Griff an der richtigen Stelle vormacht.
- Der nächste Schritt kommt, sobald man es selbst getan hat. Nur wo es nichts zu tun gibt, steht „Weiter“. „Überspringen“ geht jederzeit.
- Beim Sortieren führt die Hand Zug für Zug zur Lösung. Wer etwas anderes tut, bekommt einen neuen Weg gezeigt.
- Spiele mit Leveln zeigen es immer im ersten Level. Zeitrennen, Duelle, Mischlabor und Bauplatz zeigen es beim ersten Besuch. In den Einstellungen holt man es zurück.

## 28. Farbinsel und Farbbuch

- **Idee:** eine eigene kleine Insel im Meer. Kein Ziel, keine Uhr, nichts geht verloren. Alles wird gespeichert.
- **Gießen:** Finger halten, dann regnet es aus einer Wolke. Pflanzen trinken, was sie berührt, wachsen und bekommen genau die Farbe, die sie getrunken haben. Auch der Boden saugt sich voll.
- **Säen:** Blume, Baum, Pilz und Palme, höchstens 24. Ausgewachsen haben sie ein Gesicht und freuen sich beim Antippen.
- **Rampe:** Linien malen, über die Farbe und Kleckse rutschen.
- **Klecks:** bis zu fünf Kleckse aussetzen. Sie hüpfen herum, verschmelzen und mischen ihre Farben. Im Meer wohnt der Oktopus.
- **Radieren** nimmt einzelne Dinge weg, „Alles wegräumen“ fragt vorher nach. Das Farbbuch bleibt immer.
- **Farbbuch:** 24 Farben mit Namen. Vier Grundfarben sind von Anfang an da, der Rest entsteht durch Mischen, in Pflanzen oder mit Klecksen. Jede neue Farbe bringt 10 Münzen, das volle Buch 200 dazu. Geheime Farben verraten nur, aus wie vielen Farben sie bestehen.
- **Gießfarbe:** Mit jeder entdeckten Farbe kann man danach selbst gießen.
- **Töne:** Jede Farbe hat ihren eigenen Ton. Wer Pflanzen antippt, spielt auf seiner Insel Musik.
- **Meer:** Was zu viel ist, versickert am Grund. Das Meer läuft nie über.

## 29. Kleckse und Oktopus im Farbfluss

- **Durstige Kleckse statt Gläser:** Sie sitzen mit offenem Mund da und schauen nach oben. Ihre Haut zeigt blass die Farbe, die sie wollen, dazu schwebt der Wunsch als Blase daneben.
- **Trinken:** Der Bauch füllt sich von unten, der Klecks wächst ein wenig. Ist er satt, macht er den Mund zu, wird ein runder Tropfen und hüpft vor Freude. Falsche Farbe schüttelt ihn.
- **Oktopus:** Er schaut unten aus einem kleinen Brunnen, immer in der größten Lücke. Auf breiten Bildschirmen sitzt er neben dem Spielfeld. Er nimmt die Farbe an, die an ihm vorbeiläuft.
- **Tipp:** Antippen zeigt die nächste Rampe, sein Arm deutet dorthin. Wer lange nichts tut, dem bietet er einmal Hilfe an. Seine Sprechblase verdeckt nie einen Wunsch.
- **Regeln und Level bleiben gleich.** Jede bisherige Lösung gilt weiter.
- **Querformat:** Die Knöpfe stehen rechts, die Aufgabe links, das Spielfeld bleibt frei.

## 30. Das Becken bleibt farbenfroh

- Braun setzt sich langsam ab: Was alle drei Malfarben gemeinsam haben, verschwindet nach und nach, der Farbton bleibt. Grün, Orange und Lila bleiben also Mischfarben, nur Matsch entsteht keiner.
- Nach zweieinhalb Minuten Dauerregen müssen noch mindestens 70 % der Farbe kräftig sein.

## 31. Farbfluss: faire Sterne

- **Sterngrenzen:** Auf dem Farbbalken sitzen die Sterne genau dort, wo sie verloren gehen. Beim Malen steht am Finger, wie viele Sterne es noch gibt und wie viel bis zum nächsten bleibt. Was einen Stern gekostet hat, wird gelb, was den zweiten gekostet hat, rot.
- **Kein Trick mit Radieren:** Wird ein Strich gelöscht, gilt für jeden Klecks der Stand von vor diesem Strich. Farbe, die noch unterwegs ist oder sich irgendwo gesammelt hat, zählt dann auch nicht mehr.
- **Kein Level löst sich selbst:** Ohne einen Strich zählt nichts. Jedes geprüfte Level wird mit echter Flüssigkeit ohne Rampen durchgespielt, dabei darf niemand satt werden.

## 32. Klecks neu: zusammenführen und füttern

Ersetzt Abschnitt 25. Level, Sterne und das Einbüßen beim Wegwerfen gibt es seit Abschnitt 39 nicht mehr.

- Aus den Rohren tropfen Kleckse mit einer Zahl auf einen Steg. Zwei gleiche werden zu einem mit der nächsten Zahl, zwei gleich große Grundfarben mischen sich zu einer neuen Farbe. Der Regenbogen-Klecks passt zu jeder Farbe.
- Unten sitzen bis zu drei Oktopusse. Jeder zeigt in einer Sprechblase, welchen Klecks er will. Richtig gefüttert macht er Platz für den nächsten, und das Wasser wird bunter. Falsches wirft er zurück.
- Sind alle Wünsche erfüllt, geht im nächsten Level ein neuer Strahl auf: Gelb, Blau, Rot, Weiß, Regenbogen, Grün, Orange, Lila, Rosa, Himmelblau, Vanille. Danach tropfen immer größere Zahlen heraus.
- Nichts geschieht von selbst. Verschmelzen und Füttern gelten nur, wenn der Spieler den Klecks gerade bewegt hat.
- Überzähliges darf man zwischen den Oktopussen ins Wasser werfen. Das kostet Sterne: keiner weg drei, bis drei zwei, sonst einen.
- Jedes Level ist anders: Strahlen, Wünsche, Form des Stegs und Besonderheiten (Mondluft, Wind, Gummisteg, schwebende Insel, Regenzeit, Wackelsteg, später zwei zugleich). Alles folgt aus der Levelnummer, es gibt kein Ende, und jedes Level ist zu schaffen, weil immer nachtropft, was fehlt.
- Ein angefangenes Level wartet, bis man zurückkommt.

## 33. Sterne als volle Gläser

- Überall dieselben goldenen Sterne: im Spiel, am Levelende und in jeder Übersicht.
- Im Spiel sind sie mit Farbe gefüllt. Der vorderste läuft aus, während man malt, Züge macht oder Kleckse wegwirft. Wird es knapp, wackelt er und bekommt einen roten Rand. Ist er leer, fällt er herunter.
- Beim Malen stehen dieselben Sterne auch über dem Finger.
- Am Levelende landen sie nacheinander groß in der Mitte.

## 34. Kurze Arme für den Oktopus

- Kein Oktopus greift quer über das Feld. Er fasst nur an, was höchstens drei Kopfbreiten entfernt ist, und schwimmt sonst zuerst hin.
- Einen Strahl zieht er nur ein kleines Stück zur Seite, einen Klecks wirft er nur bis zum Nachbarn.

## 35. Eigenes Menü für jedes Spiel

Prompt: „Wer ein Spiel antippt, landet zuerst in dessen eigenem kleinen Menü: ein großes Bild, eigene Farben, drei Zahlen und ein großer Knopf zum Starten oder Weiterspielen. Darunter liegen die Levelübersicht, ein Zufallslevel, das Tutorial und was nur dieses Spiel hat, zum Beispiel das Farbbuch der Insel oder das Zeitrennen ohne Uhr. Jede Levelreihe bekommt ihre eigene Levelübersicht mit Sternen.“

- `HUBS` in `hub.js` beschreibt jedes Spiel in einer Zeile, `Series` zeigt alle Levelreihen auf dieselbe Art. Eine Übersicht reicht so für Sortieren, Blindmodus, Wenige Züge, Aufträge und Farbfluss.
- Angefangenes geht vor: „Weiter“ führt in das begonnene Level, sonst in das neueste.
- Zeitrennen „Ohne Uhr“ läuft endlos, bringt aber weder Rekord noch Münzen. Nach Ablauf der Zeit kann man ohne Uhr am selben Rätsel weitermachen.

## 36. Knopf zum Verschieben, Strahlen für große Bildschirme

Prompt: „Der Knopf ‚Spielen‘ lässt sich mit Finger oder Maus greifen und durch das ganze Bild ziehen. Losgelassen fällt er ins Becken und schwimmt dort weiter. Nur ein kurzes Antippen startet das Spiel. Am Rechner fallen mehr und dickere Strahlen, damit sich das Becken dort genauso schnell füllt wie am Handy.“

- `Jelly.drag` und `Jelly.carry`: Ab neun Bildpunkten gilt der Griff als Ziehen, und der folgende Klick wird geschluckt. Mit der Eingabetaste startet das Spiel immer.
- `Acts.side`: kräftige Strahlen neben dem Knopf ab 640 Punkten Breite, höchstens neun. `Acts.RISE` legt fest, welcher Teil des Bildschirms sich je Sekunde füllt. Gemessen steigt das Becken in 40 Sekunden überall um 11 bis 20 Prozent, vorher waren es auf großen Bildschirmen nur 3.

## 37. Farbfluss wird immer schwerer

Prompt: „Jedes Level im Farbfluss ist ein bisschen schwerer als das davor, und keines sieht aus wie ein anderes. Es kommen mehr Kleckse, mehr Rohre, Balken und neue Hindernisse dazu, und für drei Sterne muss man immer genauer malen. Trotzdem ist jedes Level mit echter Flüssigkeit zu schaffen, und keines löst sich von selbst.“

- `Worlds.recipe` verteilt je Level Punkte auf Kleckse, Rohre, Umwege, Balken und Besonderheiten. Je höher die Nummer, desto mehr Punkte. Innerhalb einer Welt geht es von leicht nach schwer, das zehnte Level ist die Prüfung. Jedes Level hat eine eigene Vorliebe, damit sich keine zwei gleichen.
- Drei neue Welten: **Nebelwald** (im Nebel reißt der Strich ab), **Magnetberg** (Magnete lenken den Strahl) und **Schwammriff** (Schwämme trinken alles weg, was sie berührt). Ab Level 81 mischen sich zwei Besonderheiten.
- `Worlds.SEEDS` enthält für die Level 6 bis 500 den Entwurf, der die Prüfung mit echter Flüssigkeit bestanden hat: ohne Rampen wird niemand satt, mit der Lösung gibt es drei Sterne. Ab Level 501 kommen die Entwürfe 251 bis 500 gespiegelt und umgefärbt wieder, mit noch strengeren Sternen.
- Ist ein Entwurf für seine Nummer noch zu leicht, kommen Balken und Schwämme dazu, wo Platz ist. `Worlds.weight` schätzt die Schwierigkeit: im Schnitt 7 am Anfang, 11 um Level 100, 14 bis 15 um Level 500.
- Die Entwürfe wurden mehrmals nachgespielt, auch gespiegelt und umgefärbt. Was nur manchmal gelang, wurde ersetzt.
- Jeder Klecks hat seine Wunschblase auf der Seite, auf der sie keine andere verdeckt.
- Die Level 1 bis 5 sind unverändert. Fortschritt und Sterne bleiben.

## 38. Alle Spiele ohne Ende, und jedes Level anders

Prompt: „Alle Spiele außer den Sandboxen gehen endlos weiter. Auch weit oben ist jedes Level lösbar, wird im Schnitt schwerer und sieht anders aus als das davor.“

- Endlos sind Sortieren, Farbfluss, Klecks, Blindmodus, Wenige Züge, die Mischaufträge und das Zeitrennen ohne Uhr. Ein Duell bekommt jedes Mal ein neues Rätsel, das Tagesrätsel jeden Tag. Farbinsel, freies Mischlabor und Bauen sind Sandboxen ohne Ziel.
- Bis Level 22 bleiben Blindmodus, Wenige Züge und Aufträge, wie sie waren. Danach gibt `Modes.shape` jedem Level eine eigene Form: viele Farben, wenige Farben mit nur einem leeren Glas oder Spezialgläser. Jedes zehnte Level von Wenige Züge erlaubt nur einen Zug mehr als die kürzeste Lösung.
- Wer gerade ein Level über 22 angefangen hatte, beginnt es neu. Sterne und Fortschritt bleiben.

## 39. Klecks ohne Level

Prompt: „Klecks hat keine Level mehr, sondern ist ein einziges Feld wie in den bekannten Merge-Spielen mit Bestellungen. Unten sitzen Gäste und wünschen sich etwas. Wer satt ist, macht dem nächsten Platz. Satte Gäste füllen einen Balken, und ist er voll, geht etwas Neues auf. Nichts wird abgeräumt, nichts kann man verlieren, und wer wiederkommt, findet alles so vor, wie es war.“

- **Balken:** Er zeigt, wie viele Gäste noch fehlen und was dann kommt. Zuerst gehen die fünf Strahlen auf: Gelb, Blau, Rot, Weiß, Regenbogen. Danach wird reihum einer stärker und tropft gleich mit der nächsten Zahl. Kleine Kleckse auf dem Feld wachsen dabei mit, damit nichts liegen bleibt, das keiner mehr brauchen kann.
- **Abwechslung:** Mit jedem vollen Balken formt sich der Steg langsam um, und das Wetter wechselt (Mondluft, Wind, Gummisteg, Insel, Regenzeit, Wackelsteg, später zwei zugleich). Alle vier Balken wechseln Ort und Farben.
- **Gäste:** Manche wollen zwei oder drei Stück. Jeder zehnte ist königlich, will etwas Größeres und zahlt fünfmal so viel. Jeder Wunsch ist mit den offenen Strahlen zu schaffen, und es tropft bevorzugt, was gerade fehlt.
- **Sammlung:** Der größte Klecks jeder der zehn Farben steht in einem Album, neue Rekorde bringen Münzen.
- **Wegwerfen** zwischen den Oktopussen kostet nichts mehr.
- **Tutorial noch einmal** läuft auf einem Probefeld, das eigene bleibt unberührt. „Neu anfangen“ fragt vorher nach.
- Aus der Fassung mit Leveln bleiben die offenen Strahlen und die Münzen, die Levelsterne fallen weg.

## 40. Neue Adresse

Prompt: „Das Spiel heißt Platsch, also soll auch die Adresse so heißen. Wer die alte aufruft, landet von selbst auf der neuen, und niemand verliert seinen Spielstand.“

- Neu: https://axsel1-eins.github.io/platsch/ . Unter dem alten Namen `water-sort-puzzle` liegt nur noch eine kleine Seite, die weiterleitet und den alten Speicher der App abmeldet.
- Der Weg der Engine steht in `PLAN-Engine.md`.

## 41. Farbfluss, der wirklich schwer wird

Prompt: „Farbfluss ist immer noch ziemlich einfach. Schon nach den ersten Leveln soll man nachdenken müssen: mehr Kleckse auf einmal, gemischte Wünsche, versperrte Abkürzungen und wenig Farbe zum Malen. Jedes Level ist geprüft lösbar, und es wird nie wieder leichter.“

- Gemessen wird die Schwierigkeit so: Ein Spieler, der nur zufällig Rampen malt, probiert es sehr oft. Je seltener er trifft, desto schwerer. Vorher lag der Wert von Level 6 bis 80 bei 9 und wuchs kaum. Jetzt beginnt er bei 13, liegt um Level 30 bei 21 und ab Level 100 bei 27 und mehr. Eine Stufe mehr heißt: halb so oft Glück.
- Ab Level 15 warten meistens drei Kleckse, dazu bis zu fünf Rohre. Balken, Schwämme und Magnete stehen genau dort, wo sonst eine einfache Abkürzung wäre.
- Die Farbe zum Malen wird knapper: am Anfang gut das Doppelte der Lösung, später nur noch gut die Hälfte mehr.
- Die Level 6 bis 500 stehen fertig in `src/flows.js`, eine Zeile je Level. Gerechnet hat sie `tools/farbfluss.js` auf dem PC. Jedes wurde mehrmals mit echter Flüssigkeit und verschiedenem Zufall nachgespielt: ohne Rampen wird niemand satt, mit der Lösung gibt es drei Sterne.
- Ab Level 501 kommen die schwersten 250 wieder, gespiegelt und in anderen Farben. Welche dieser Fassungen sicher gelingen, ist vorher geprüft (`TURNS`).
- Die Level 1 bis 5 bleiben zum Lernen leicht. Fortschritt und Sterne bleiben erhalten.

## 42. Labor

Prompt: „Ich will vor allem unsere Physik herzeigen. Bau ein Labor: ein großes Becken, in dem man alles ausprobieren kann, mit fertigen Szenen und einem Röntgenblick, der zeigt, wie gerechnet wird. Das Startmenü bleibt, wie es ist.“

- Direkter Link: https://axsel1-eins.github.io/platsch/#labor . In der Spielauswahl steht das Labor gleich nach dem 3D-Spielplatz.
- **Werkzeuge**: Gießen in fünf Farben, Wände malen und löschen, Rühren, Leeren. Tore und Hähne lassen sich antippen.
- **Szenen**: Dammbruch, Wasserfall, Mischwirbel, Sanduhr, die sich selbst umdreht, Schleuse und ein leeres Becken.
- **Röntgen**: Farbe, einzelne Teilchen, Tempo, Druck oder das Gitter mit der Strömung in jeder Zelle. Oben links stehen Teilchen, Rechenzeit und Bilder je Sekunde.
- **Zeit**: anhalten, einen Schritt weiter, Zeitlupe.
- Neigen und Schütteln wirken auch hier. Eine Szene steht in Anteilen der Größe und passt so auf jeden Bildschirm.
- Dünne Wände sind jetzt dicht: `Tank.twice` bewegt die Teilchen in zwei Hälften und schiebt sie im Gedränge nur ein kleines Stück. Vorher sickerte unter Druck etwas durch.
- Die Tests würfeln immer gleich und rechnen immer mit voller Güte. So kommt auf GitHub dasselbe heraus wie zu Hause. Mit `SAAT=7` davor würfeln sie anders.

## 43. Klecks mit Raster und Energie

Prompt: „Klecks soll eher so sein wie Merge Fever: ein festes Raster, Rohre, die auf Antippen etwas hergeben, und Energie, die dabei weniger wird und sich mit der Zeit wieder auflädt.“

- **Raster:** 7 mal 6 Felder. Am Anfang sind 20 offen, mit jedem vollen Balken gehen zwei weitere auf. Ein Klecks lässt sich auf ein freies Feld ziehen, auf einen gleichen (sie werden eins) oder auf einen anderen (sie tauschen).
- **Rohre:** Es tropft nichts mehr von selbst. Ein Tipp auf ein Rohr bringt einen Klecks auf das nächste freie Feld und kostet eine Energie. Ab und zu kommt gleich ein größerer.
- **Energie:** höchstens 100, alle 30 Sekunden kommt eine dazu, auch wenn das Spiel zu ist. Ein voller Balken schenkt 15, ein königlicher Gast 10. Für 100 Münzen gibt es 50 dazu, Münzen gibt es nur im Spiel.
- **Gäste** bleiben, wie sie waren. Was jemand haben will, liegt auf einem grünen Feld.
- **Besondere Zeiten** ab dem siebten Balken statt des Wetters: Doppelzeit, Glückszeit, Sparzeit, Goldzeit und Ladezeit.
- Der Steg, das freie Rollen und das Wetter fallen weg. Kleckse federn auf ihrem Feld, neigen sich mit dem Handy und machen dem Finger Platz.
- Alte Spielstände ziehen um: Strahlen, Gäste, Sammlung und die größten Kleckse bleiben.

## 44. Strahlen aus Klumpen

Prompt: „Die Strahlen wirken unecht, wie Stäbe. Sie sollen so klumpig fallen wie dort, wo man die Maus darunter hält.“

- Jeder Strahl kommt zäh aus dem Rohr und zieht sich im Fallen zu Klumpen zusammen. Dazwischen bleibt ein dünner Faden, der irgendwann reißt. Kein Klumpen gleicht dem anderen.
- Unten kommt die Farbe stoßweise an: Ein Klumpen platscht, dazwischen ist Ruhe. Im Mittel fließt gleich viel wie vorher (`Stream.pulse`), das Becken steigt also gleich schnell.
- Das gilt überall, wo Strahlen fallen: im Startmenü, hinter den Menüs und im Mischlabor.

## 45. Echte Körper im Labor

Prompt: „Etappe 2 der Physik: Kisten, Bälle, Bretter und Boote, die fallen, kippen, rutschen und sich stapeln. Sie schwimmen oder sinken nach ihrem Gewicht, und der Auftrieb kommt aus dem Wasserdruck, nicht aus einer Formel. Dazu Gelenke und Seile für ein Wasserrad, eine Wippe und eine Hängebrücke. Ein Turm aus zehn Kisten muss still stehen.“

- **Werkzeug „Körper“**: Kiste, Stein, Ball, Brett, Boot und Seil. Antippen setzt einen Körper, ziehen und loslassen wirft ihn. Ein Seil verbindet zwei Körper oder hängt einen auf. Gelöscht wird mit dem Radierer unter „Wand“.
- **Szenen**: Treibgut, Kistenturm mit Eisenkugel, Wasserrad, Hängebrücke und Wippe. Beim Dammbruch steht jetzt eine Pyramide im Weg.
- **Auftrieb**: Das Wasser drückt auf jede Seite eines Körpers, daraus ergibt sich, ob er schwimmt. Gemessen stimmt die Kraft auf etwa ein Zehntel genau mit dem Gewicht des verdrängten Wassers überein.
- Liegt eine Kiste auf dem Boden und wird überflutet, passt kein Teilchen unter sie. Echtes Wasser sickert darunter, deshalb hebt `Bodies.seep` sie trotzdem an.
- Im Röntgenblick zeigen Pfeile, wie stark das Wasser gegen jeden Körper drückt, und gelbe Punkte, wo sich zwei berühren.
- Höchstens 48 Körper auf einmal, auf langsamen Geräten 32 oder 20.

## 46. Farbe, die nass aussieht

Prompt: „Die Strahlen sehen immer noch nicht echt aus. Farbe soll glänzen, Rundungen und Schatten haben und zusammenfließen wie echte Flüssigkeit. Und alles, was im Labor steht, soll man in 3D von allen Seiten anschauen können.“

- **Strahlen, Klumpen und Tropfen** sind auf der Grafikkarte aus weichen Kugeln gebaut, die zusammenfließen, wo sie sich berühren (`src/wet.js`). Aus der Dicke entsteht die Rundung, daraus Licht, Schatten und ein Fenster, das sich spiegelt.
- **Becken** bekommen dieselbe Beleuchtung. Einzelne Teilchen sieht man nicht mehr, auch nicht in einem dünnen Strahl.
- Die erste 3D-Ansicht hat nur das flache Becken gedreht. Sie ist durch den echten 3D-Spielplatz ersetzt (Abschnitt 49), dorthin führt jetzt der Knopf „3D“ im Labor.

## 47. Fallen, Bewegen und Mischen wie in echt

Prompt: „Alles soll realistischer werden: wie die Farbe fällt, wie sie sich bewegt, wie sie aussieht und wie sich Wasser, Öl und Farbe mischen oder eben nicht mischen.“

- **Fallen:** Überall gilt dieselbe Schwerkraft. Ein Strahl wird beim Fallen schneller und dadurch dünner, bis er in Tropfen zerreißt.
- **Aufprall:** Trifft ein Strahl das Becken, drückt er eine Mulde hinein, und ringsum spritzt eine Krone hoch.
- **Wasser und Öl:** Im Labor gibt es beides zum Gießen. Öl ist leichter und zäher, steigt durch das Wasser nach oben und bleibt als eigene Schicht liegen. Farbe löst sich im Wasser, aber nie im Öl.
- **Farbe in Wasser:** Sie sinkt als Wolke, zieht Schlieren und verteilt sich erst mit der Zeit. Umrühren hilft.
- **Körper** sind steifer und liegen ruhiger, weil in sechs kleinen Schritten je Bild gerechnet wird.

## 48. Farbfluss zum Nachdenken

Prompt: „Farbfluss ist immer noch viel zu einfach. Eine kurze Rampe direkt über dem Klecks darf nicht mehr reichen. Man soll überlegen, zielen und nachbessern müssen, und das von Level 3 an.“

- **Warum es leicht blieb:** Gemessen wurde bisher ein Spieler, der blind herummalt. Ein Mensch zielt aber. Fast überall stand der passende Klecks schräg unter seinem Rohr, und die gerade Rampe reichte.
- **Neues Maß:** Ein Testspieler, der zielt wie ein Mensch (`Bau.aimed`). Er malt zuerst die gerade Rampe, schaut, wo die Farbe landet, bessert nach, fängt den Strahl mit einer zweiten Rampe auf oder fängt neu an. Gezählt wird, wie viele Rampen er malt, bis alle satt sind:

| Level | vorher | jetzt |
|---|---|---|
| 3 bis 10 | 9 | 20 |
| 12 bis 20 | 8 | 23 |
| 22 bis 40 | 12 | 27 |
| 42 bis 90 | 20 | 36 |
| 92 bis 500 | 15 | 43 |

- **Würfe:** Das Rohr ist weit weg vom Klecks. Eine kurze Rampe weit oben wirft den Strahl im Bogen hinüber, oft durch Wind, über Trampoline, an Magneten vorbei oder durch ein Sternentor.
- **Mischungen von zwei Seiten:** Zwei Strahlen müssen denselben Klecks treffen.
- **Knappe Farbe:** Für lange Rampen quer durchs Bild reicht sie in höheren Leveln nicht (`Worlds.limits`).
- **Abkürzungen** werden genau dort versperrt, wo der zielende Spieler sie findet.
- **Fair bleibt es:** Jede Lösung wurde mit echter Flüssigkeit nachgespielt, zweimal mit anderem Zufall. Lösungen, die nur auf den Punkt genau gelingen, sind aussortiert. Ohne Rampen wird niemand satt. Ab Level 501 kommen die schwersten 250 gespiegelt und in anderen Farben wieder.
- Nur Level 1 und 2 sind zum Lernen da. Fortschritt und Sterne bleiben erhalten.

## 49. 3D-Spielplatz

Prompt: „Mit 3D ist wirklich 3D gemeint: Wasser, Farbe, Kisten, alles bewegt sich in alle Richtungen, und man fliegt mit einer Kamera herum und schaut aus jedem Blickwinkel zu, wie auf einem Spielplatz.“

- Direkter Link: https://axsel1-eins.github.io/platsch/#3d . In der Spielauswahl steht der Spielplatz ganz oben, und der Knopf „3D“ im Labor führt mit derselben Szene hinein, wenn es sie dort gibt.
- **Eigener Rechenkern in 3D:** Bis zu 24 000 Teilchen und 60 Körper, gerechnet auf einem zweiten Kern (`src/sea.js` Wasser, `src/crew3.js` Körper, `src/world3.js` Szenen und Werkzeuge). Der Auftrieb kommt wie im Labor aus dem Wasserdruck.
- **Kamera:** W A S D oder Pfeile, Q und E für hinunter und hinauf, rechte Maustaste zum Umsehen, Mausrad vor und zurück. Am Handy ein Steuerkreuz, ein Finger zum Umsehen, zwei zum Fliegen. Dazu fertige Blickwinkel, auch unter Wasser, und ein Rundflug.
- **Werkzeuge:** Hand (packen, werfen, rühren), Dinge (Kiste, Ball, Ente, Boot, Fass, Ring, Brett, Stein), Gießen von oben, Strahl aus der Kamera, Weg und Leeren. Gießen lassen sich Wasser, Öl und Farben.
- **Szenen:** Dammbruch, Hafen mit Wellen, Öl und Wasser, Farbregen, Abrissbirne und weitere.
- **Blick:** Wasser, einzelne Teilchen oder Tempo. Anhalten, Einzelschritt und Zeitlupe wie im Labor.
- **Aussehen** (`src/look3.js`): Das Wasser bricht das Licht, spiegelt, schäumt und wirft Lichtnetze auf den Boden. Holz, Stein und Gummi haben eigene Oberflächen und Schatten.
- Ist ein Gerät zu langsam, sinkt zuerst die Auflösung. Die nächste Szene rechnet dann mit weniger Teilchen. Ohne passende Grafikkarte führt der Spielplatz höflich zurück.
- Das Startmenü und die Spiele bleiben flach.

## 50. Ein Becken, das man glaubt

Prompt: „Der Pool ist nicht realistisch: Er steigt einfach irgendwie an, vermischt sich nicht richtig, bleibt durchsichtig und sieht buggy aus. Der Glanz und das halbe 3D sind gut und bleiben. Der Pegel soll nur durch das steigen, was hineinläuft, die Farben sollen decken und sich sichtbar vermischen, und Strahlen, Wellen und Spritzer sollen sich echter bewegen.“

- **Pegel:** Vorher quoll am Anfang ein Sechstel des Bildschirms von unten herein, ganz ohne Strahl. Jetzt steht am Anfang ruhiges, klares Wasser da, und mehr wird es nur durch das, was hineinläuft. Ein dreimal so dicker Strahl füllt dreimal so schnell. Wie schnell es insgesamt steigt, ist auf Handy, Tablet und Rechner etwa gleich (`Acts.RISE`).
- **Deckkraft:** Ein wenig Farbe färbt viel Wasser, und dabei setzt sich die kräftigste Farbe durch, damit kein Beige entsteht (`tint`, `pure`). Nach etwa zwanzig Sekunden ist fast nichts mehr durchsichtig.
- **Mischen:** Frische Farbe ist schwerer als das Becken (`sink`). Sie sinkt in Schwaden bis zum Boden und rollt sich dort zu Wirbeln ein, wie Tinte im Wasser. Wo sich zwei Farben berühren, entsteht die Mischfarbe. Was braun würde, setzt sich ab, und die Farbe gewinnt dabei ihre ursprüngliche Stärke zurück. So bleiben auch nach anderthalb Minuten über 90 Prozent der Teilchen kräftig (`part`, `Tank.clear`).
- **Keine gepunkteten Spuren mehr:** Wo der Knopf gerade noch Wasser verdrängt hat, läuft die Farbe von nebenan zu (`heal`). Vorher galt dort die Farbe einzelner Teilchen.
- **Ruhiges Wasser ist ruhig:** Der Druck rechnet mit dem Ergebnis des letzten Schritts weiter (`warm`), und Lücken mitten im Wasser schließen sich (`suck`). Das Zappeln der Teilchen hat sich dadurch etwa halbiert, und das Wasser wird nicht mehr von selbst mehr oder weniger.
- **Strahlen:** Dicke Strahlen haben einen satten Kern und reißen später. Jeder Klumpen, der einschlägt, drückt eine Mulde, wirft eine kleine Krone und Tropfen in seiner Farbe hoch.
- **Knopf:** Er wippt nach dem Hineinfallen kurz und liegt dann ruhig, etwa zu 60 Prozent im Wasser. Am Handy hat er sich vorher mit dem Wasser aufgeschaukelt, weil es kaum an ihm vorbeikam (`Jelly.CALM`, `Jelly.GAP`).

## 51. Honig und Sand (Labor)

Auftrag: *„mach alles was sonst noch geht“*, hier Etappe 4 aus dem Plan der Engine.

- **Honig** ist zäh. Im Gitter nimmt jede Zelle ihre Nachbarn mit, an der Wand haftet er. Er türmt sich unter dem Strahl auf, läuft langsam breit und zieht Fäden über Kanten. Ein Stein sinkt darin etwa fünfmal so langsam wie im Wasser, ein Ball schwimmt.
- **Sand** besteht aus Körnern, die sich berühren und aneinander reiben. Wer nur auf einer Seite gestützt ist, rollt herunter. So entstehen Haufen mit rund 30 Grad Hang, gleich ob klein, groß, von weit oben oder von nahem geschüttet. Ein Aufprall schluckt fast allen Schwung, darum spritzt Sand nicht.
- **Sand und Wasser:** Wasser sickert hinein und wird dabei langsamer, nasser Sand wird dunkel. Starke Strömung nimmt lose Körner mit.
- **Körper:** Kisten, Steine und Kugeln liegen auf dem Sand und drücken ihn weg.
- **Szenen:** *Honig* (links Honig, rechts Wasser, derselbe Weg), *Sandburg* (eine Flut läuft gegen einen Sandhügel) und die *Sanduhr* jetzt mit echtem Sand.
- Alles steht in `src/grain.js`. Ohne Honig und Sand rechnet nichts davon mit, Startmenü und Spiele bleiben unverändert.

## 52. Wärme: Eis, Dampf, Lava und Luftblasen (Labor)

- **Temperatur:** Jedes Teilchen hat eine, sie gleicht sich über das Gitter mit den Nachbarn aus. Der Röntgenblick hat dafür die Ansicht *Wärme*.
- **Eis** ist ein Körper, der schwimmt. Warmes Wasser nimmt ihm Fläche weg, sie läuft als kaltes Wasser davon und kühlt den Rest. Neu in der Leiste *Körper*.
- **Dampf:** Wasser über 100 Grad sammelt weiter Wärme und verdampft dann. Tief unten entstehen Blasen, oben Wolken. Sie kühlen unter der Decke ab und tropfen zurück. Ein Test prüft, dass dabei kein Teilchen verloren geht. In kaltem Wasser fallen Dampfblasen wieder zusammen.
- **Lava** ist zäh, je kälter, desto zäher. Unter 680 Grad wird sie dort zu Stein, wo sie Halt hat. Stein ist fest wie eine gemalte Wand und lässt sich mit *Löschen* wegnehmen.
- **Luftblasen** zählen im Druckgitter als voll, wiegen aber nichts, der Auftrieb kommt allein daher. Berühren sich zwei, werden sie eine. Oben platzen sie.
- **Szenen:** *Lava*, *Kochtopf* (antippen schaltet die Platte aus), *Eiswürfel*, *Luftblasen*. Neu beim Gießen: *Lava* und *Luft*.
- Alles steht in `src/heat.js`. Ohne Wärme und Blasen rechnet nichts davon mit.

## 53. Schneller rechnen und Stresstest

- **Druck:** Zellen ohne Wand daneben brauchen keine Fallunterscheidung. Das sind die meisten, der Druck rechnet dadurch rund dreimal so schnell, auch mit Kisten und Booten.
- **Wände:** Wo keine gemalt sind, fragt auch kein Teilchen danach.
- **Speicher:** Alle 24 Schritte werden die Teilchen so geordnet, wie sie liegen (`tidy`). Beim Auseinanderschieben stehen ihre Orte dicht hintereinander.
- **Gemessen** am PC, gut durchgemischt, je Rechenschritt: 4 000 Teilchen 2,2 → 1,3 ms, 9 000 Teilchen 4,9 → 2,9 ms, 16 000 Teilchen 9,3 → 5,3 ms, 36 000 Teilchen 21,6 → 12,0 ms.
- **Stresstest** im Labor: Ein Regler stellt 2 000 bis 60 000 Teilchen ein. *Von selbst* nimmt immer mehr, bis es ruckelt, und sagt dann, wie viele das Gerät mit 60 Bildern je Sekunde schafft.

## 54. Weiche Körper: Kleckse und Oktopusse

- **Haut aus Punkten** (`src/gel.js`): Ein Ring aus 30 Punkten mit eigener Masse um die Mitte. Wird ein Klecks gebremst oder gezogen, schwingt die Haut nach. Vorher war es ein Bild, das nur breiter und schmaler wurde.
- **Innendruck:** Die Fläche bleibt gleich. Wer aufkommt, wird platt und breit und federt zurück.
- **Berührung:** Boden, Knopf, Wände, Finger und im Spiel *Klecks* auch der Klecks am Finger drücken die Haut an genau dieser Stelle ein. Eine Wand hält auf, sie schleudert nicht.
- **Verschmelzen:** Die neue Haut ist zuerst die Hülle um beide und zieht sich dann rund. Beide Farben zerlaufen dabei ineinander.
- **Oktopusse:** Ihr Kopf besteht aus demselben Gelee, das Gesicht geht mit.
- Regeln, Größen und Punkte in den Spielen bleiben gleich, nur die Bewegung ist neu.

## 55. Wackelpudding im Labor

- **Weiche Körper aus Teilchen** (`src/pudding.js`): Pudding, Stern und Gummibär bestehen aus denselben Teilchen wie das Wasser. Jedes merkt sich seinen Platz in der Form und wird sanft dorthin gezogen. Auftrieb, Druck und Wellen stimmen dadurch von selbst.
- **Haften und Stapeln:** Am Boden und aufeinander rutschen sie nicht weg. Wer im Umriss eines anderen steckt, wird hinausgeschoben, der andere im selben Maß zurück. Drei übereinander bleiben ein Stapel.
- **Packen und ziehen** mit *Rühren* oder *Körper*: Nur die gepackte Stelle folgt dem Finger, der Rest wackelt hinterher.
- **Stehen und Kippen:** Liegt der Schwerpunkt über den Füßen, bleibt er stehen, auch wenn die Füße weich sind. Über der Kante, am Kopf gezogen oder hart getroffen fällt er um.
- **Schmelzen:** Ab 58 Grad oder wenn mehr als die Hälfte fehlt, wird Saft in seiner Farbe daraus.
- **Bild:** Der Umriss folgt den Teilchen daneben, dazu Glanz auf allem, was nach oben links zeigt. Neu: die Szene *Wackelpudding* und *Pudding* in der Leiste *Körper*, höchstens acht auf einmal.

## 56. Engine zum Mitnehmen

- **Eine Datei:** `node build.js` schreibt neben dem Spiel auch `engine/platsch-engine.js`. Sie besteht aus denselben Quellen wie das Spiel, dazu die wenigen Helfer, die sie brauchen, und eine Hülle (`src/engine.js`). Verbesserungen am Spiel kommen so von selbst in die Engine.
- **Einfache Befehle:** `new Platsch.World(canvas)`, dann `fill`, `tap`, `add`, `wall`, `rope`, `stove`, `bubble`, `remove`, `touch`, `start`. Falsche Namen werden mit einer Liste der möglichen abgelehnt.
- **Auch ohne Bild:** Ohne Canvas rechnet sie nur, auch in Node.
- **Beispiel und Anleitung:** `engine/index.html` zeigt Wasser, einen Hahn, ein Boot und Knöpfe zum Hineinwerfen, `engine/README.md` erklärt jeden Befehl. Beides kommt mit auf die Webseite unter `/platsch/engine/`.
- **Umbenannt:** `ENGINE.md` heißt jetzt `SOLVER-API.md`, weil es dort um das Lösen der Rätsel geht.
- **Behoben:** Ein Seil vom Körper zu einer freien Stelle im Labor brachte die Rechnung zum Absturz.
- **Lizenz:** PolyForm Noncommercial, für die Engine im Ordner `engine`. Jeder darf sie benutzen, solange er damit kein Geld verdient. Der Text steht in `engine/LICENSE.md`, der Hinweis am Anfang der Engine-Datei.

## 57. Die Webseite mit den Augen eines Spielers

Geh die fertige Webseite wie ein Spieler durch, am Computer (100, 125 und 150 % Windows-Skalierung), am Handy hoch und quer. Spiel jedes Spiel mit echten Klicks und Fingern. Behebe alles, was unscharf, verdeckt oder kaputt aussieht.

- **Bildpunkt auf Bildpunkt:** Die Zeichenfläche hat genau so viele Punkte wie der Schirm, auch bei krummen Skalierungen. Jedes Becken wird so fein gerechnet, wie es angezeigt wird, auch wenn das Spielfeld vergrößert ist. Ein Budget je Leistungsstufe hält es flüssig.
- **Farben im Becken** behalten scharfe Ränder, sie lösen sich nur langsam auf.
- **Wasser vor den Bewohnern** liegt genau in ihrem Umriss, nie als Rechteck.
- **Strahlen** werden entlang der Strömung geglättet, damit einzelne Reihen von Teilchen nicht als Wellen am Rand zu sehen sind.
- **Tutorial-Karten** sind deckend und verdecken weder Gläser noch Töpfe noch Bewohner. Am Computer stehen sie neben dem Spielfeld. Wer im Labor oder in 3D selbst eine Szene öffnet, braucht das Tutorial nicht mehr.
- **Ein Tipp geht nie verloren:** Wer ein Glas antippt, das gerade noch gießt, bekommt es, sobald es frei ist.
- **Spieleliste und Shop** nutzen am Computer die ganze Breite. Bilder reichen bis an den Rand der Karte. Preise tragen eine Münze.
- **Farbige Knöpfe** behalten unter der Maus ihre Farbe. Ein Stern, den man noch hat, sieht nie verloren aus.

## 58. Die Engine kann mehr: Autos, Wucht und Explosionen

Erweitere `engine/platsch-engine.js`, damit man damit mehr bauen kann als Wasser. Alles Neue steht in `src/action.js` und kommt nur in die Engine, Platsch selbst bleibt so klein wie vorher.

- **Welten ohne Flüssigkeit** (`liquid: false`) rechnen nur feste Körper und dürfen beliebig lang sein. Der Boden ist eine Linie aus vielen Punkten, Räder bleiben an ihren Ecken nicht hängen.
- **Autos** mit gefederten Rädern, Motor und Reifen, die wirklich greifen. In der Luft kann man sie neigen.
- **Geschosse** (Kugel, Rakete, Bombe) fliegen auch bei 4000 Punkten je Sekunde nicht durch dünne Wände.
- **Zerbrechen:** Glas, Holz, Stein, Eis und Fässer haben eine Härte. Die Bruchstücke tragen das Bild des Ganzen und wiegen zusammen genauso viel.
- **Explosionen** schieben, zerbrechen und zünden weiter. Hinter einer Mauer ist man geschützt.
- **Laser** teilt alles auf dem Strich, auch Seile. **Schwarzes Loch** zieht alles an.
- **Gelenke mit Motor, Federn, Hängebrücken, Wasserwerfer.**
- Meldungen (`on`) für Töne und Punkte, eine Kamera (`look`) für große Welten.

## 59. Flitz, das Rennen

Platsch gehört der Farbe und dem Wasser. Darum bekommt das Rennen eine eigene Seite: `/platsch/rennen/`.

- Vier Wagen am Start, endlose Strecken aus Nummern: Hügel, Sprünge, Loopings, Wippen, Hängebrücken, Schluchten, Kisten und Fässer. Neue Teile kommen nach und nach dazu.
- Sechs Landschaften, auf dem Mond mit wenig Schwerkraft, im Winter mit rutschigem Boden.
- Zwei Tasten oder zwei Pedale: Gas und Bremse. In der Luft macht die Bremse einen Salto, Saltos füllen den Turbo.
- Fünf Wagen in der Garage, freigeschaltet mit Sternen. Sie fahren sich wirklich verschieden, weil Federn, Gewicht und Räder anders sind.
- Eine leere Wippe kippt von selbst zurück, damit niemand vor ihrem hohen Ende festhängt. Jede Strecke muss für alle Wagen schaffbar sein, das prüft ein Test.

## 60. Rumms, die Waffen

Eine zweite eigene Seite: `/platsch/waffen/`. Verspielt, nicht blutig: Ziel sind grimmige Dosen.

- Kanone, Rakete, Streuschuss, Laser, Bombe und schwarzes Loch. Jede kommt in einem eigenen Level dazu, mit einem Satz Erklärung.
- Man legt den Finger auf das Ziel, die Kanone rechnet die Bahn selbst aus und zeigt sie als Punkte.
- Endlose Burgen aus Nummern: Türme, Regale, Pyramiden, Bunker, schwebende Bretter und Kugeln am Seil. Jede steht von allein, das prüft ein Test für die ersten 60 Level in beiden Formaten.
- Sterne für übrige Munition. Wer mehrmals scheitert, bekommt Raketen dazu.
- **Spielplatz:** alle Waffen ohne Ende, dazu Wasserwerfer und eine Hand zum Packen und Werfen.

## 61. Weitersuchen: was ein Spieler noch findet

- Alle Seiten mit echten Eingaben durchspielen, in Computer-, Handy- und Tabletgröße, dazu ein „Affe“, der wild tippt, zieht und Tasten drückt. Kein Fehler darf eine Seite anhalten.
- Explosionen klar gezeichnet, mit scharfen Rauchwolken statt verschwommener Flecken.
- Im Rennen ist der eigene Wagen immer vorne, Namen verdecken sich nicht, und die Strecke bleibt auch beim höchsten Sprung im Bild. Schluchten werden nach unten dunkel.
- Jeder Körper, auch das Boot, lässt sich zerschlagen und danach zeichnen. Das prüft ein Test.
- Die Zeit läuft auf jedem Bildschirm gleich schnell, von 30 bis 360 Bildern je Sekunde.
- Rumms: Die Level 1 bis 120 hat ein Testschütze jeweils in einem Format gelöst. Fällt die letzte Dose erst nach dem letzten Schuss, zählt das als geschafft.

## 62. Dritte Fehlersuche: kaputte Daten, kleine Schirme, Monitorwechsel

- Kein kaputter Spielstand darf eine Seite lahmlegen. Flitz und Rumms prüfen ihn beim Laden, das offene Level folgt aus den Sternen. Zwei offene Tabs verlieren keine Sterne.
- Beim Wechsel auf einen Monitor mit anderer Skalierung und beim Zoomen bleibt alles scharf, auch Farbvorhang und Konfetti.
- Die Engine-Seite baut sich neu auf, wenn das Handy gedreht oder das Fenster vergrößert wird.
- Kleine Handys, hoch und quer (320 × 568, 568 × 320, 640 × 360, 667 × 375): kein Text und kein Knopf abgeschnitten, die Tutorialkarte verdeckt nichts Wichtiges.
- Wer in Flitz mit Gas feststeckt, wird zurückgesetzt. Wer in Rumms die Waffe wechselt, beendet damit, was gerade läuft.
- Ohne Internet gehen auch Adressen ohne Schrägstrich. Nach einem Update passen Seite und Engine immer zusammen.

## 63. Vierte Fehlersuche: alte, schwache und ungewöhnliche Geräte

- Die 3D-Welt und die Lösungssuche rechnen im Hintergrund (Web Worker). Im Code heißt eine Figur `Blob`, deshalb immer `window.Blob` schreiben, wenn der Baustein des Browsers gemeint ist. Ein Test prüft, dass der Hintergrund wirklich benutzt wird.
- Ohne schnelle Grafik (WebGL2 fehlt oder fällt aus) bleibt Wasser durchscheinend blau und Farbe weich gemischt. Kommt die Grafik zurück, geht es normal weiter.
- Ältere iPhones und Browser ohne `roundRect` bekommen einen Ersatz, geheime Kleckse bleiben auch ohne `ctx.filter` geheim.
- Zurück-Taste in Flitz und Rumms: vom Spiel in die Pause, dann zum Startbild, erst danach von der Seite.
- Ging die Uhr einmal vor, gibt es morgen wieder ein Geschenk. Bleibt das Spiel über Mitternacht offen, taucht das neue Geschenk von selbst auf.

## 64. Firefox und Safari

- Geprüft mit Firefox und mit WebKit, dem Kern von Safari: alle Bildschirme, alle vier Seiten, echte Klicks, Fingertipps und Tasten.
- In Firefox kostet jedes Kopieren von der Grafikkarte aufs Blatt Zeit, und zwar je Bildpunkt. Beim Start misst `Gpu.probe`, ob das so ist. Dann holt das Spiel nur den Ausschnitt, in dem Farbe ist, legt die Strahlen dafür dicht nebeneinander und holt jedes Bild nur einmal. Das Ergebnis muss gleich aussehen wie ohne diesen Weg.
- Ton darf erst nach einer anerkannten Geste starten: Loslassen des Fingers, Klick oder Taste, nicht schon beim Aufsetzen.
- Safari meldet einen eigenen Schritt zurück im Verlauf manchmal spät. Diese Meldung darf kein Spiel anhalten.
- Regler, Zahlenfelder und Rollbalken sind überall dunkel.

## 65. Rumms neu: ein Schießstand in 3D

Wunsch des Besitzers: Rumms und Flitz sollen echtes 3D sein, nicht von der Seite. Ersetzt Abschnitt 60.

- Man steht selbst am Stand und schaut über Kimme und Korn. Maus oder Finger zielt, die Waffe in der Hand bewegt sich mit, schießt mit Rückstoß, wirft Hülsen aus und wird nachgeladen.
- Ziele: Kisten, Wasserballons, Flaschen, Dosen, Melonen, Glasscheiben, Stahlplatten, Enten auf der Schiene, Tontauben, Wasserfässer und Fässer, die explodieren. Nie Menschen oder Tiere, die leiden.
- **Alles rechnet die eigene Engine:** Kisten zerfallen in Bretter, ein geplatzter Ballon wird zu echtem Wasser, ein Fass läuft aus jedem Einschussloch aus, bis der Wasserstand darunter liegt.
- Pistole, Schnellfeuer, Flinte, Fernrohr, Raketenwerfer, Farbkugeln, Wasserwerfer. Jede kommt in einem eigenen Level dazu.
- Endlose Level aus Nummern, Sterne nach Zeit. **Spielplatz:** alles frei, herumlaufen, Zeitlupe.

## 66. Flitz neu: Formelrennen in 3D

Ersetzt Abschnitt 59. Prompt: „Das Rennen soll wie F1 aussehen, mit guten Sounds, guter Physik, verschiedenen Autos, die man umbauen kann. Plane das alles und noch mehr, baue deine Ideen ein und schau dir immer alles aus Sicht der Spieler an.“ Eigene Teams, Namen und Strecken, keine fremden Marken.

**A. Das Rennen**
- Offene Rennwagen mit Halo, Flügeln und Federung. Reifen, Abtrieb, Gewicht, Windschatten und Motor mit acht Gängen rechnet die eigene Engine.
- Rundstrecken aus Nummern, jede geschlossen und fahrbar: Randsteine, Kies, Tribünen, Boxengebäude, Bäume, Hügel. Fünf Landschaften (Wald, Berge, Wüste, Küste, Stadt), dazu Sonne, Abend, Nacht und Regen.
- Fünf rote Lichter, Startaufstellung, Gegner, die Ideallinie fahren, bremsen und überholen. Rundenzeiten, Rangliste, Streckenkarte, Drehzahl, Gang, Batterie und Klappflügel im Bild.
- Kameras: hinter dem Wagen, über dem Fahrer, im Cockpit. Bunte Ideallinie, Bremshilfe und Lenkhilfe kann man abschalten.
- Tastatur, Gamepad, Handy und iPad.

**B. Autos und Werkstatt**
- Vier Bauarten, die anders aussehen, fahren und klingen: moderner Formelwagen, leichter Nachwuchswagen, alter V10-Renner und Elektro-Formel.
- Werkstatt mit drehbarem Wagen in 3D. **Aussehen:** Grundfarbe, zweite Farbe, Muster, Lack (glänzend, matt, Chrom), Felgen, Helm, Startnummer. **Technik:** Front- und Heckflügel, Motor, Getriebe, Fahrwerk, Bremsen, Reifen.
- Jeder Umbau hat zwei Seiten: Mehr Flügel hält in Kurven, kostet aber Tempo auf der Geraden. Balken zeigen Tempo, Kurven, Bremsen und Beschleunigung sofort.
- Teile bezahlt man mit Punkten aus Rennen. Kein Echtgeld, keine Glückskisten.

**C. Klang**
- Motor aus Zündfolge und Drehzahl gerechnet, je Bauart eigen: V6 mit Turbo, Vierzylinder, kreischender V10, surrender Elektromotor. Dazu Schalten, Fehlzündung beim Gaswegnehmen, Fahrtwind, quietschende Reifen, Randstein, Kies, Regen, Stoß, vorbeifahrende Gegner mit Dopplereffekt, Zuschauer am Ziel.

**D. Eigene Ideen dazu**
- Reifen nutzen sich ab; Boxenstopp mit Reifenwahl in längeren Rennen.
- Wetter kann im Rennen umschlagen: Es beginnt zu regnen, und Regenreifen lohnen sich.
- Zeitfahren gegen den eigenen Geist. Wiederholung mit Fernsehkameras nach dem Ziel. Fotomodus.
- Funkspruch vom Team in kurzen Sätzen. Abgebrochener Frontflügel nach hartem Stoß.
- Meisterschaft: mehrere Rennen, Punktetabelle, Pokal.

**Prüfen:** Jeder Teil wird erst fertig genannt, wenn ich ihn selbst wie ein Spieler gefahren bin: am Rechner, am Handy und am iPad, mit Blick auf Bild, Lesbarkeit, Steuerung und Tempo.

## 67. Gleichmäßiger Takt auf jedem Monitor

Prompt: „Das Mischen buggt: Statt sich glatt zu vermischen, sieht es aus, als würden die Bilder springen.“

- **Ursache:** Becken und Knopf rechneten in festen Schritten (60 und 120 je Sekunde). Ein Monitor mit 144 Bildern je Sekunde zeigte deshalb jedes sechste Bild unverändert, und andere sprangen doppelt so weit.
- **Lösung:** Wo Wasser fließt, bekommt jedes Bild gleich viele und gleich lange Schritte (`beat`). Zwischen zwei Schritten des Wassers zeigt das Bild genau den Zustand dazwischen: Das Wasser gleitet mit der Strömung (`ahead`, `GLIDE`), Körper stehen zwischen altem und neuem Ort (`Bodies.show`). Das gilt auch für Labor, Farbinsel, Klecks, Anleitungen und die Engine als einzelne Datei. Spiele mit Lösungen (Klassiker, Farbfluss) rechnen weiter in festen Schritten, damit jedes Level bei allen gleich ausgeht.
- **Gemessen** bei 144 Bildern je Sekunde: vorher 6 von 72 Bildern ohne Bewegung und starkes Zittern, jetzt keines, und die Bewegung ist mehr als fünfmal so gleichmäßig.

## 68. Der Knopf „Spielen“ ist ein echter Körper

Prompt: „Die Physik vom Spielen-Knopf ist fragwürdig. Er soll glaubwürdig fallen und verschoben werden können.“

- Er wird von derselben Engine gerechnet wie Kisten und Boote im Labor: mit Gewicht, Schwerpunkt, Drehung und dem Druck des Wassers rundum. Auftrieb, Wellen und Kippen entstehen daraus, statt vorgegeben zu sein.
- Sein Schwerpunkt liegt tief wie bei einem Boot mit Kiel. Darum richtet er sich nach jedem Wurf von selbst auf, und die Schrift bleibt lesbar.
- Man fasst ihn genau dort an, wo man hingreift: Er hängt und pendelt am Finger, zieht im Wasser eine Welle hinter sich her und fliegt beim Loslassen mit dem Schwung der Hand weiter.

## 69. Engine anschauen: 2D und 3D, mit schönerer Grafik

Prompt: „Mach einen Modus, in dem man sich die Engine in 2D und in 3D anschauen kann. Die Grafik soll bei allem besser werden, vor allem hier: 2D und 3D sollen super aussehen.“

- Ein Umschalter **2D | 3D** sitzt in Labor und 3D-Spielplatz an derselben Stelle oben in der Mitte, auf dem iPad in voller Fingergröße. Die Szene geht mit: Dammbruch bleibt Dammbruch. Gibt es eine Szene drüben nicht, kommt die ähnlichste (Treibgut wird Hafen).
- Wechseln ist kein neuer Schritt. „Zurück“ führt darum immer ins Menü. Die Links #labor und #3d gehen weiter. Spielauswahl, Startseiten und Engine-Seite nennen beides.
- **3D:** Sonne mit weichen Schatten, Himmel und Meer, die sich spiegeln, Wasser mit Brechung, Tiefenfarbe, Schaum und Lichtnetz am Boden. Holz, Lack, Metall, Gummi und Stein haben eigene Oberflächen. An der Scheibe ist das Wasser klar bis in die Ecken, Farbe und Öl haben scharfe Grenzen.
- **2D:** Holz mit Maserung, Eisen, Stein und Gummi mit Glanz (stoffe.js), geflieste Rückwand, Schatten, Sonnenstrahlen und Lichtnetz im Wasser. Der Röntgenblick bleibt ohne Licht. Die Engine kann das mit `light: true` auch.
- **Sparstufen:** Wird es zu langsam, werden zuerst Wasser, Kantenglättung und Spiegelungen einfacher, während Körper und Becken scharf bleiben. Erst in den letzten beiden Stufen wird das ganze Bild kleiner. Wenn Luft ist, geht es wieder hinauf. Ohne WebGL2 malt weiter der einfache Ersatz.
- Noch offen: dieselbe Sorgfalt für die anderen Spiele.

## 70. Klecks wird nicht mehr langweilig

Prompt: „Das Klecks Spiel wird sehr schnell langweilig.“

- **Ketten:** Was man zusammenführt, rollt von allein weiter, solange daneben der nächste Gleiche liegt. Beim Ziehen sieht man, wohin die Kette rollt und wie lang sie wird. Lange Ketten bringen Energie.
- **Räume:** Sind alle fünf Strahlen offen, führt jeder volle Balken in einen neuen Raum mit eigener Regel: Steine, Nest, Eis, Wolke, Strömung oder Tiefe. Erst jede Regel für sich, dann alle 15 Paare, danach auch drei Regeln zugleich.
- **Perlen:** Nach jedem Raum nimmt man eine von zwei Verbesserungen mit, zum Beispiel Glückstropfen, Sparhahn oder Kettenblitz. Jede wirkt für immer und hat mehrere Stufen.
- **Kunststücke:** Jeder Raum stellt eine Aufgabe. Dafür gibt es Münzen, einen Stern und einen Pokal in der Sammlung, erst Bronze, dann Silber und Gold. Ein Tipp auf die Aufgabe erklärt sie.
- **Großer Hunger:** Manche Gäste haben ein Geschenk dabei. Tippt man sie an, wollen sie ihren Klecks eine Nummer größer und geben es her.
- **Energie:** Den Finger auf dem Rohr halten lässt weiter tropfen, auch wenn die Energie leer ist. Mehr als das Doppelte passt nicht in den Speicher, der Rest wird zu Münzen.

## 71. Die Farbe springt nicht mehr

Prompt: „Ab und an, wenn man die Farben vermischt, lädt die Farbe neu und ist dann einfach vermischt. Von Bild 1 zu Bild 2 in einem Sprung.“

- **Ursache:** War das Spiel kurz zu langsam, stellte es auf gröbere Teilchen um. Dabei wurde das feine Farbbild weggeworfen und aus den Teilchen neu gemalt, die viel gröber gemischt sind.
- **Das Farbbild zieht mit um:** beim Umstellen der Güte und wenn sich das Fenster ändert, zum Beispiel weil am Handy die Adressleiste verschwindet. Auch die Strömung läuft weiter.
- **Ruhigere Regelung:** Ein kurzer Aussetzer ändert nichts mehr. Erst wenn es länger zu langsam ist, wird es sparsamer, und sobald wieder Luft ist, wird es wieder schöner. Vorher blieb es für immer grob.
- **Labor:** Wird es dort sparsamer, bleibt alles stehen, statt die Szene neu aufzubauen.

## 72. iPad

Prompt: „Wir brauchen auch einen iPad-Support.“

- **Eigene Aufteilung:** Hochkant stehen Leiste und Knöpfe über und unter dem Feld. Quer nutzt das Feld die ganze Höhe, alles andere steht links und rechts daneben. Im schmalen geteilten Bildschirm gilt die Aufteilung vom Handy.
- **Größe:** Knöpfe, Schrift und Bilder wachsen mit dem Gerät, vom iPad mini bis zum iPad Pro. Bilder werden in der größeren Feinheit neu gezeichnet statt gestreckt.
- **Drehen und Teilen mitten im Spiel:** Nichts beginnt von vorn. Im Labor läuft die Szene weiter und wird nur kleiner gezeigt.
- **Finger und Pencil:** Genau ein Zeiger führt. Ein zweiter Finger oder der Handballen reißt keinen Strich an sich, der Pencil geht vor.
- **Safari-Eigenheiten:** kein versehentliches Vergrößern der Seite, kein Zurückblättern beim Malen am Rand, Fenster rücken über die Bildschirmtastatur. Mit zwei Fingern auf dem Trackpad zoomt man im 3D-Spielplatz und im Bauplatz.
- **Handy und Computer** behalten ihre Aufteilung. Geprüft wird das in `tests/pad.test.js`.

## 73. Alle Spiele auf Schwierigkeit und Langeweile geprüft

Prompt: „Noch einen Subagent, um die Spiele auf Schwierigkeit und Langeweile zu überprüfen.“

Gemessen haben Bots: einer spielt blind, einer nimmt den nächstbesten Zug, einer denkt drei Züge voraus. In Rumms zielen drei Schützen unterschiedlich gut.

- **Rumms:** Ab Level 3 gibt es zwei, ab Level 15 drei Runden, jedes zehnte Level ab 20 eine mehr. Raketen sind knapp, am Rand der Explosion bleiben Platten stehen. Die Sterne richten sich nach der Zeit und stehen oben im Bild. Der Wasserstrahl trifft, worauf man zielt, und fliegt nicht mehr durch kleine Dinge hindurch.
- **Zeitrennen:** 90 Sekunden, 6 je Farbe, und es gießt schneller. Vorher ging die meiste Zeit fürs Zusehen drauf.
- **Flitz:** Der stärkste Gegner fährt denselben Wagen wie der Spieler, die anderen kaum schwächere. Nur Gas halten gewinnt 8 statt 16 von 24 Rennen.
- **Farbfluss:** Der Anstieg in Level 5 bis 10 ist gleichmäßiger. Der erste Tipp ist frei, ab dem zweiten gibt es höchstens zwei Sterne.
- **Sortieren, Fassung 5 der Level-Formel:** Die ersten Level wechseln öfter die Form, ab Level 101 wird es nicht mehr leichter. Die Sterne messen sich an der kürzesten Lösung, und Tipps zeigen genau die. Angefangene Level bleiben in ihrer Fassung.
- **Mischlabor:** Ab Level 10 fliegen Mischungen raus, die man mit blindem Gießen löst.
- **Tagesrätsel:** Montag und Dienstag haben je eine Farbe mehr, der Mittwoch auch.
- **Farbinsel:** Es ist immer ein Wunsch offen, zum Beispiel „2 Pilze in Lila“. Die ersten drei am Tag bringen je 15 Münzen.

## Stand

| Etappe | Stand |
|---|---|
| Engine-API, Menü, Levelübersicht, unendliche Level, Farben, Spezialgläser, Mischlabor | fertig |
| Münzen, Boni, tägliche Belohnung mit Fläschchen und Bildern, Shop, Skins | fertig |
| Generator, Editor, eigene Level, Teilen per Link | fertig |
| Glasformen, Shop mit Bildern, freies Mischlabor mit Rohr, Bau-Sandbox mit Korrektur, Startmenü nur mit Farbpool | fertig |
| Bessere Physik für Strahlen, Becken und Gläser, Spielmodi Zeitrennen, Blindmodus und Wenige Züge | fertig |
| Eigene Flüssigkeits-Engine, ruhiges Startmenü mit schwimmenden Blasen, Finger und Neigen | fertig |
| Platsch: neues Startmenü mit schwimmendem Knopf, Becken aus Teilchen, Farbfluss mit unendlich vielen Leveln | fertig |
| Kleckse und Oktopus im Startmenü | fertig |
| Spiel *Klecks*, Knopf als schwimmender Körper, Tutorials in allen Spielen | fertig |
| Farbinsel mit Farbbuch | fertig |
| Kleckse und Oktopus im Farbfluss, Becken ohne Braun | fertig |
| Klecks als Spiel zum Zusammenführen und Füttern, neue Sternanzeige, Oktopus mit kurzen Armen | fertig |
| Eigenes Menü und Levelübersicht für jedes Spiel, Zeitrennen ohne Uhr | fertig |
| Knopf zum Verschieben, mehr und dickere Strahlen auf großen Bildschirmen | fertig |
| Farbfluss mit steigender Schwierigkeit, Nebel, Magneten und Schwämmen; alle Levelreihen abwechslungsreich und ohne Ende | fertig |
| Klecks als ein Feld ohne Level, mit Sammlung; neue Adresse /platsch | fertig |
| Farbfluss viel schwerer, mit vorgerechneten und nachgespielten Leveln | fertig |
| Labor für die Physik: Szenen, Röntgenblick, Zeitlupe, eigener Link | fertig |
| Klecks mit Raster und Energie | fertig |
| Strahlen aus Klumpen | fertig |
| Labor mit Kisten, Bällen, Booten, Seilen, Wasserrad, Wippe und Hängebrücke | fertig |
| Nasses Aussehen für Strahlen und Becken | fertig |
| Fallen, Bewegen und Mischen wie in echt, mit Wasser und Öl | fertig |
| Farbfluss zum Nachdenken: Würfe, Mischungen von zwei Seiten, knappe Farbe | fertig |
| 3D-Spielplatz mit fliegender Kamera | fertig |
| Becken: steigt nur durch Zulauf, deckende Farben, echte Schwaden und Wirbel | fertig |
| Honig und Sand im Labor | fertig |
| Wärme im Labor: Eis, Dampf, Lava, Luftblasen | fertig |
| Fast doppelt so schnelle Physik, Stresstest mit Regler | fertig |
| Weiche Körper: Kleckse und Oktopusse aus Gelee | fertig |
| Wackelpudding im Labor | fertig |
| Engine als einzelne Datei mit Anleitung und Beispiel | fertig, nur nicht kommerziell nutzbar |
| Webseite aus Spielersicht: scharf auf jedem Schirm, nichts verdeckt, breite Spieleliste | fertig |
| Engine mit Autos, Geschossen, Explosionen, Zerbrechen, Laser und schwarzem Loch | fertig |
| Eigene Seite *Flitz*: Formelrennen in 3D | in Arbeit |
| Eigene Seite *Rumms*: Schießstand in 3D | fertig |
| Zweite, dritte und vierte Fehlersuche auf allen Seiten | fertig |
| Gleichmäßige Bewegung auf jedem Monitor, auch bei 144 Bildern je Sekunde | fertig |
| Knopf „Spielen“ als echter Körper: fällt, taucht, pendelt an der Hand | fertig |
| Klecks mit Ketten, Räumen, Perlen, Kunststücken und Geschenken | fertig |
| Engine anschauen: 2D und 3D, schönere Grafik | fertig |
| Farbsprung beim Mischen behoben, ruhigere Güte-Regelung | fertig |
| Prüfung in Firefox und Safari-Kern (WebKit) | fertig, auf einem echten iPhone noch offen |
| Duelle per Link, Tagesrätsel | fertig |
| GitHub Pages, installierbare App | fertig, online unter https://axsel1-eins.github.io/platsch/ |
| Live-Partien, Community-Level, Bestenlisten | offen, braucht ein Firebase-Projekt des Besitzers |
| iPad: eigene Aufteilung quer und hochkant, geteilter Bildschirm, Pencil und Handballen | fertig |
| Alle Spiele auf Schwierigkeit und Langeweile geprüft und nachgestellt | fertig |
