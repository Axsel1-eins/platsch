# Plan: Die Physik-Engine von Platsch herzeigen

Ziel: Wer die Engine sehen will, kommt mit einem Link direkt in ein Labor, in dem man alles ausprobieren kann. Die Spiele zeigen, was man mit ihr bauen kann. Der Start mit dem Farbbecken und dem schwimmenden Knopf bleibt genau so, wie er ist.

## Was die Engine heute kann

- **Wasser im Becken** (`src/tank.js`): Tausende Teilchen und ein Gitter, das Druck ausrechnet (FLIP-Verfahren). Neigen, Schütteln, Umrühren, Balken und Rampen gehen schon.
- **Strahlen auf Tasten** (`src/fluid.js`): ein zweites, eigenes Verfahren (SPH) für höchstens 1100 Teilchen.
- **Feste Körper** (`src/bodies.js`): Kisten, Steine, Bälle, Bretter und Boote fallen, kippen, stapeln sich und schwimmen. Dazu Gelenke und Seile.
- **Farben mischen** wie Malfarben, gezeichnet auf der Grafikkarte (`src/dye.js`).
- **Nasses Aussehen** (`src/wet.js`, `src/dye.js`): Strahlen, Tropfen und Becken haben Rundung, Schatten und Glanz. Berühren sich zwei Tropfen, fließen sie zusammen.
- **Honig und Sand** (`src/grain.js`): Honig fließt zäh, Sand bildet Haufen mit echtem Hang, Wasser sickert hindurch.
- **Wärme** (`src/heat.js`): Eis schmilzt, Wasser kocht und tropft zurück, Lava wird zu Stein, Luftblasen steigen auf.
- **Weiche Körper**: Kleckse und Oktopusse haben eine Haut aus Punkten mit Innendruck (`src/gel.js`), Wackelpudding im Labor besteht aus Teilchen, die ihre Form behalten (`src/pudding.js`).
- **Wasser, Öl und Farbe**: Öl schwimmt auf dem Wasser und mischt sich nicht, Farbe löst sich nur im Wasser.
- **Echtes 3D** (`src/sea.js`, `src/crew3.js`, `src/world3.js`, gezeichnet von `src/look3.js`): bis zu 24 000 Teilchen und 60 Körper im Raum, auf einem zweiten Kern gerechnet. Zu sehen auf dem 3D-Spielplatz mit fliegender Kamera, https://axsel1-eins.github.io/platsch/#3d .
- **Autos und Wucht** (`src/action.js`, nur in der Engine): Federung, Geschosse, Explosionen, Zerbrechen, Laser, schwarze Löcher.
- **Weiche Körper**: der Knopf „Spielen“ (`src/jelly.js`) und die Kleckse (`src/blobs.js`).

## Was ihr fehlt

- **Knopf und Kleckse** in den Spielen nutzen noch ihre eigene, ältere Rechnung und nicht die neuen Körper aus dem Labor.
- **Mehrere Verfahren nebeneinander** (flach, auf Tasten und in 3D), das macht jede Neuerung aufwendiger.
- **Das flache Becken rechnet auf einem einzigen Kern.** Bei sehr vielen Teilchen warten Bedienung und Bild auf die Physik. In 3D ist das schon gelöst.

Gemessen am PC, je Rechenschritt (für 60 Bilder je Sekunde sind 16,7 ms Platz, samt Zeichnen):

| Teilchen | vorher | heute |
|---|---|---|
| 4 000 | 2,2 ms | 1,3 ms |
| 9 000 | 4,9 ms | 2,9 ms |
| 16 000 | 9,3 ms | 5,3 ms |
| 36 000 | 21,6 ms | 12,0 ms |

Rund die Hälfte der Zeit kostet es, Teilchen auseinanderzuschieben (`mingle`), rund 12 % der Druck (`solve`).

## Etappen

### 1. Neue Adresse und Labor (klein) – erledigt
- **Neue Adresse:** erledigt. Die Seite steht unter https://axsel1-eins.github.io/platsch/ , die alte Adresse schickt Besucher dorthin.
- Das **Labor** steht in der Spielauswahl ganz oben und hat den direkten Link https://axsel1-eins.github.io/platsch/#labor . Darin ist ein großes Becken, unten eine schmale Leiste mit Werkzeugen (gießen, Wand malen, rühren, leeren).
- **Röntgenblick**: umschalten zwischen Farbe, einzelnen Teilchen, Tempo, Druck und Gitter.
- **Zeit**: anhalten, Zeitlupe, ein Schritt weiter.
- **Fertige Szenen** zum Antippen: Dammbruch, Wasserfall, Mischwirbel, Sanduhr, Schleuse.
- **Live-Zahlen**: Teilchen, Rechenzeit, Bilder je Sekunde.

### 2. Echte Körper (groß) – erledigt
- Kisten, Bälle, Bretter und Boote: fallen, kippen, rutschen, stapeln.
- Beliebig viele gleichzeitig im Wasser. Sie schwimmen oder sinken je nach Gewicht, der Auftrieb kommt aus dem Wasserdruck.
- Gelenke und Seile: Wasserrad, Wippe, Hängebrücke.
- Prüfstein: Ein Turm aus zehn Kisten steht still und zittert nicht. Das prüft ein Test, auf Handy- und Computergröße.
- Szenen dazu: Treibgut, Kistenturm, Wasserrad, Hängebrücke, Wippe.
- Zusätzlich gebaut: das nasse Aussehen.

### Vorgezogen: 3D-Spielplatz (sehr groß) – erledigt
- Wasser, Öl, Farbe und Körper bewegen sich in alle Richtungen, die Kamera fliegt frei.
- Gerechnet wird auf einem zweiten Kern, Bedienung und Bild warten also nie auf die Physik.
- Am PC gemessen, je Rechenschritt in Ruhe: Hafen mit 24 000 Teilchen 10 ms, Dammbruch mit 19 000 Teilchen 9 ms, Öl und Wasser mit 23 000 Teilchen 7 ms.

### 3. Schneller (mittel) – bis auf den zweiten Kern erledigt
- Speicher geordnet, Druck und Wände schneller (Zahlen oben).
- Der Stresstest im Labor zeigt, wie viele Teilchen das eigene Gerät schafft.
- Offen: auch das flache Becken auf einem zweiten Kern rechnen, damit Bedienung und Zeichnen nie warten.

### 4. Mehr Stoffe – erledigt
- Öl (schwimmt auf Wasser), Honig (zäh), Sand (bildet Haufen) und Luftblasen.
- Wärme: Eis schmilzt, Wasser verdampft, Lava wird fest.

### 5. Engine zum Mitnehmen – bis auf einen Punkt erledigt
- Eine einzelne Datei `engine/platsch-engine.js` mit [Anleitung](engine/README.md) und [Beispiel](https://axsel1-eins.github.io/platsch/engine/). Sie entsteht bei jedem Bauen neu aus den Quellen des Spiels.
- Die Schnittstelle zum Lösen der Rätsel heißt jetzt `SOLVER-API.md`.
- Die Engine steht unter der Lizenz PolyForm Noncommercial (`engine/LICENSE.md`): frei für alles, womit kein Geld verdient wird.
- Offen: Strahlen und Becken nutzen dasselbe Verfahren.

### Dazugekommen: Autos und Wucht – erledigt
- Autos, Geschosse, Explosionen, Zerbrechen, Laser, schwarze Löcher, Federn, Motoren und Hängebrücken (`src/action.js`).
- Zwei eigene Seiten zeigen sie: [Flitz](https://axsel1-eins.github.io/platsch/rennen/), ein Autorennen, und [Rumms](https://axsel1-eins.github.io/platsch/waffen/), Burgen einreißen. Ihr Code liegt in `src/seiten/`.

### 6. Rechnen auf der Grafikkarte (sehr groß, Kür)
- Ziel sind deutlich über 100 000 Teilchen. Braucht WebGPU, das nicht jeder Browser hat. Die jetzige Fassung bleibt als Ersatz.

## Bewusst nicht
- Startmenü und Spiele in 3D: Der flache Blick ist dort schneller zu verstehen. Echtes 3D gibt es auf dem Spielplatz.
- Spiele ohne Farbe und Wasser in Platsch selbst: Sie bekommen eigene Seiten.

## Umzug auf /platsch (erledigt am 22. Dezember 2026)
- Links auf den Code führen über eine kleine Hinweisseite im Projekt `water-sort-puzzle` weiter, Besucher der alten Webseite landen automatisch auf der neuen.
- Spielstände bleiben im selben Browser erhalten, denn sie hängen an `axsel1-eins.github.io`. Wer das Spiel als App installiert hat, muss sie einmal neu installieren.
