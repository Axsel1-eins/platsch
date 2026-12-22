# Plan: Die Physik-Engine von Platsch herzeigen

Ziel: Wer die Engine sehen will, kommt mit einem Link direkt in ein Labor, in dem man alles ausprobieren kann. Die Spiele zeigen, was man mit ihr bauen kann. Der Start mit dem Farbbecken und dem schwimmenden Knopf bleibt genau so, wie er ist.

## Was die Engine heute kann

- **Wasser im Becken** (`src/tank.js`): Tausende Teilchen und ein Gitter, das Druck ausrechnet (FLIP-Verfahren). Neigen, Schütteln, Umrühren, Balken und Rampen gehen schon.
- **Strahlen auf Tasten** (`src/fluid.js`): ein zweites, eigenes Verfahren (SPH) für höchstens 1100 Teilchen.
- **Feste Körper** (`src/bodies.js`): Kisten, Steine, Bälle, Bretter und Boote fallen, kippen, stapeln sich und schwimmen. Dazu Gelenke und Seile.
- **Farben mischen** wie Malfarben, gezeichnet auf der Grafikkarte (`src/dye.js`).
- **Nasses Aussehen** (`src/wet.js`, `src/dye.js`): Strahlen, Tropfen und Becken haben Rundung, Schatten und Glanz. Berühren sich zwei Tropfen, fließen sie zusammen.
- **3D-Ansicht im Labor** (`src/raum.js`): alles von allen Seiten, auch das Wasser. Gerechnet wird weiter in der Ebene.
- **Weiche Körper**: der Knopf „Spielen“ (`src/jelly.js`) und die Kleckse (`src/blobs.js`).

## Was ihr fehlt

- **Knopf und Kleckse** in den Spielen nutzen noch ihre eigene, ältere Rechnung und nicht die neuen Körper aus dem Labor.
- **Keine Bewegung nach vorne oder hinten.** Das Becken ist im Bild tief, die Physik darin aber flach.
- **Nur eine Sorte Flüssigkeit.** Honig, Öl oder Sand gehen nicht.
- **Zwei Verfahren nebeneinander**, das macht jede Neuerung doppelt so aufwendig.
- **Alles rechnet auf einem einzigen Kern.** Im Becken sind deshalb höchstens 6600 Teilchen.

Gemessen am PC, je Rechenschritt (für 60 Bilder je Sekunde sind 16,7 ms Platz, samt Zeichnen):

| Teilchen | heute | mit besser geordnetem Speicher (Versuch) |
|---|---|---|
| 4 160 | 2,2 ms | 1,8 ms |
| 9 312 | 5,5 ms | 3,9 ms |
| 16 640 | 9,6 ms | 7,1 ms |
| 37 440 | 22,5 ms | 13,4 ms |

Rund 60 % der Zeit kostet es, Teilchen auseinanderzuschieben (`apart`), rund 20 % der Druck (`solve`).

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
- Zusätzlich gebaut: das nasse Aussehen und die 3D-Ansicht (siehe oben).

### 3. Schneller (mittel)
- Speicher besser ordnen (Zahlen oben).
- Rechnen auf einem zweiten Kern, damit Bedienung und Zeichnen nie warten.
- Ein Stresstest-Regler zeigt, wie viele Teilchen das eigene Gerät schafft.

### 4. Mehr Stoffe (mittel, je Stoff ein eigener Schritt)
- Honig (zäh), Öl (schwimmt auf Wasser), Sand (bildet Haufen), Schaum und Luftblasen.
- Wärme: Eis schmilzt, Wasser verdampft, Lava wird fest.

### 5. Engine zum Mitnehmen (mittel)
- Strahlen und Becken nutzen dasselbe Verfahren.
- Eine einzelne Datei `platsch-engine.js`, dazu eine Anleitung, ein Beispiel mit wenigen Zeilen und eine Lizenz, damit andere sie benutzen dürfen. Der Code selbst ist schon jetzt öffentlich.
- `ENGINE.md` beschreibt bisher nur die Schnittstelle zum Lösen der Rätsel und bekommt einen eindeutigen Namen.

### 6. Rechnen auf der Grafikkarte (sehr groß, Kür)
- Ziel sind deutlich über 100 000 Teilchen. Braucht WebGPU, das nicht jeder Browser hat. Die jetzige Fassung bleibt als Ersatz.

## Bewusst nicht
- Physik in echtem 3D: Wasser, das auch nach vorne und hinten fließt, wäre eine andere, viel größere Engine. Die 3D-Ansicht zeigt die flache Rechnung als Becken mit Tiefe.
- Weitere Spiele oder Level, bis die Vorführung steht.

## Umzug auf /platsch (erledigt am 22. Dezember 2026)
- Links auf den Code führen über eine kleine Hinweisseite im Projekt `water-sort-puzzle` weiter, Besucher der alten Webseite landen automatisch auf der neuen.
- Spielstände bleiben im selben Browser erhalten, denn sie hängen an `axsel1-eins.github.io`. Wer das Spiel als App installiert hat, muss sie einmal neu installieren.
