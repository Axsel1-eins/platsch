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
- Lege eine Beispiel-Engine in Python (nur Standardbibliothek) und eine in JavaScript bei, dazu `ENGINE.md` mit dem Protokoll.

**Fairness:** Rückgabewerte sind Kopien, die API kann den Zustand nur über gültige Züge ändern. Von Engine, `solve` oder `autoplay` unterstützte Level zählen als „mit Engine gelöst“ und geben keine Münzen. In Online-Partien ist die API gesperrt, außer im eigenen Modus „Engine gegen Engine“.

## 4. Menü und Bildschirme

- **Startmenü:** Weiterspielen, Levelübersicht, Tagesrätsel, Online, Editor, Shop, Einstellungen. Oben Münzstand und tägliche Belohnung. Im Hintergrund schwappen echte Gläser aus der bestehenden Physik.
- **Levelübersicht:** Raster mit gesperrt, offen, geschafft, 1 bis 3 Sternen und Bestwert. Sterne nach Zügen im Verhältnis zur Lösungslänge des Solvers. Endlos nachladend. Geschaffte Level sind wiederholbar.
- **Pausenmenü:** Fortsetzen, Aufgeben, Einstellungen, Startmenü.
- **Einstellungen:** Ton, Effekte, reduzierte Bewegung, Farbsymbole für Farbenblinde, Spielstand exportieren, importieren und löschen (mit Rückfrage).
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
- **Skins:** Glasformen als reine Optik (Klassisch, Laborkolben-Rand, Kristall, Neon), Farbpaletten (Standard, Pastell, Kontrast), Hintergründe (Nacht, Labor, Unterwasser, Weltraum), Korken, Gieß-Effekte (Funken, Dampf), Siegeffekte. Mit Vorschau vor dem Kauf. In jeder Palette bleiben alle Farben klar unterscheidbar.
- Kein Echtgeld, keine Werbung, keine Zufallskisten.

## 6. Editor und Generator

**Generator**
- Regler für Farben (2 bis 10) und Gläser (Farben + 1 bis 14), dazu Seed und Schwierigkeit. Der Gläserregler passt seine Untergrenze an die Farben an.
- Mischt neu, bis der Solver eine Lösung beweist, mit Fortschritt und Abbrechen. Findet er in 10 Sekunden nichts, erklärt er das und schlägt ein Glas mehr vor. Nie ein ungeprüftes Level ausgeben.

**Editor**
- Farbe wählen und in Gläser tippen, Gläser hinzufügen und entfernen, Rückgängig im Editor kostenlos, Probespielen.
- Zeigt laufend, was fehlt, z. B. „Rot: noch 2 Einheiten“. Jede Farbe braucht genau 4 Einheiten.
- Lösbarkeit mit drei klaren Ergebnissen: **lösbar** (mit Zugzahl), **unlösbar**, **nicht entschieden** (Suchlimit erreicht). Nur bewiesen lösbare Level dürfen gespeichert als „fertig“, geteilt oder veröffentlicht werden. Entwürfe lassen sich immer speichern.
- Teilen als Link, der das ganze Level enthält. Eingelesene Links streng prüfen und erneut lösen.

**Unendlich viele Level aus Formeln**

Jede Levelnummer `L` ab 1 ergibt immer dasselbe Level, ohne gespeicherte Liste und ohne feste Tabelle. Alle Eigenschaften kommen aus Funktionen von `L`:

| Eigenschaft | Formel | Wirkung |
|---|---|---|
| Farben `F` | `begrenze(runde(3 + 7·(1 − e^(−(L−1)/18)) + 1,2·min(1, L/10)·sin(2πL/10)), 3, 10)` | steigt schnell, dann langsam, mit leichteren und schwereren Phasen |
| Leere Gläser `E` | 2; ab Level 9 nur 1, wenn `L mod 9 = 0`, dann höchstens 5 Farben | seltene knappe Level |
| Gläser `G` | `F + E` | ergibt sich immer passend |
| Auswahl `K` | `min(12, 1 + ⌊log2(L)⌋)` | so viele lösbare Mischungen werden verglichen |
| Zielschwierigkeit `Z` | `1 − 1/(1 + L/40)` | wächst immer weiter und nähert sich 1 |
| Farbauswahl und Mischung | Zufallszahlen mit Seed aus `L` und Versuch | jedes Level sieht anders aus |

- Schwierigkeit einer Mischung aus Lösungslänge, Anteil der Sackgassen und Zahl der Farbwechsel berechnen und auf 0 bis 1 bringen. Von `K` lösbaren Mischungen gewinnt die, die `Z` am nächsten liegt.
- Jede zehnte Nummer ist ein Boss-Level mit eigenem Rahmen und der schwersten der `K` Mischungen.
- 10 Farben und 14 Gläser bleiben die Obergrenze, damit alles unterscheidbar und am Handy lesbar ist. Danach steigt die Schwierigkeit über die Mischung statt über die Menge.
- Der Solver beweist die Lösbarkeit jedes Levels. Findet sich in 60 Versuchen nichts, kommt ein leeres Glas dazu.
- Rechnen im Web Worker, das nächste Level im Voraus. Nur Such- und Versuchslimits verwenden, keine Zeitlimits, damit jedes Gerät dasselbe Level erhält.
- Formeln als `LEVEL_FORMEL = 2` kennzeichnen und die Version mitspeichern. Ein angefangenes Level aus der alten Fassung wird noch in der alten Fassung zu Ende gespielt.
- Prüfen: Level 1 bis 1000 sowie Stichproben um 10.000, 1 Million und 1 Milliarde sind lösbar, bei jedem Aufruf gleich und in unter 1 Sekunde fertig. Die mittlere Schwierigkeit steigt über je 100 Level.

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

- Repo `water-sort-puzzle` mit Readme, `ENGINE.md` und einer GitHub Action, die testet, baut und auf Pages veröffentlicht. Alle Pfade relativ.
- Als App installierbar (Manifest, Service Worker), offline spielbar, neue Versionen kommen zuverlässig an.
- Vor dem ersten Push prüfen: keine Schlüssel, Mailadressen oder lokalen Pfade in Dateien und Commits. Die Commit-Mail ist die `noreply`-Adresse von GitHub.
- Vor dem Anlegen des öffentlichen Repos einmal Konto, Name und Sichtbarkeit bestätigen lassen.

## 9. Reihenfolge

Jede Etappe endet spielbar, getestet und mit eigenem Commit.

1. Code aufteilen, Build, Tests, Engine-API mit Beispiel-Engines
2. Unendliche Level aus Formeln, Startmenü, Levelübersicht, Pausenmenü, Einstellungen
3. Münzen, Boni, tägliche Belohnung, Shop, Skins
4. Generator, Editor, Teilen per Link
5. GitHub Pages und installierbare App
6. Online: Räume und Partien, danach Community-Level, Tagesrätsel, Bestenlisten

**Nur der Besitzer kann das erledigen:** ein Firebase-Projekt im eigenen Google-Konto anlegen und die Web-Konfiguration bereitstellen. Vor Etappe 6 mit einer genauen Klick-Anleitung darum bitten. Bis dahin gegen den lokalen Emulator entwickeln.

## 10. Vor der Abgabe jeder Etappe prüfen

- Bestehende Tests weiter grün: Volumen je Farbe, Level 1 bis 120 lösbar, Zufallsklicks, Größenänderung beim Gießen, Tabwechsel.
- 200 erzeugte Level über alle Reglerstellungen: jedes gelieferte ist nachweislich lösbar.
- Unlösbare und falsch gefüllte Editor-Level lassen sich nicht veröffentlichen.
- Eine Engine löst 20 Level nur über die API. Ungültige Züge und eine hängende Engine schaden dem Spiel nicht.
- Boni, Käufe und Belohnungen: kein doppeltes Abziehen oder Auszahlen bei schnellem Klicken, Neuladen oder zwei offenen Tabs.
- Online mit 2, 3 und 8 gleichzeitigen Clients: gleicher Start, Abbruch, Wiederkommen, Gleichstand.
- Handy-Hochformat, Querformat und Desktop im Browser angesehen, keine Fehler in der Konsole.

Berichte am Ende jeder Etappe kurz, was geht, was geprüft wurde und was offen ist. Keine Platzhalter und keine Knöpfe ohne Funktion. Bei kleinen Unklarheiten selbst sinnvoll entscheiden.
