# Platsch-Engine

Die Physik aus [Platsch](https://axsel1-eins.github.io/platsch/) in einer einzigen Datei: Wasser, Öl, Farben, die sich wie beim Malen mischen, Honig, Sand, Lava, Eis, Dampf, Luftblasen, Wackelpudding und feste Körper. Ohne weitere Bibliotheken.

[Beispiel ansehen](https://axsel1-eins.github.io/platsch/engine/)

## In fünf Zeilen

```html
<canvas id="see" style="width: 800px; height: 500px"></canvas>
<script src="platsch-engine.js"></script>
<script>
  const world = new Platsch.World(document.getElementById('see'));
  world.fill(0, 300, 800, 500, 'water');
  world.add('boat', 400, 250, 160);
  world.touch().start();
</script>
```

`touch()` lässt Finger und Maus rühren, packen und werfen. `start()` rechnet und zeichnet von selbst.

## Eine Welt anlegen

`new Platsch.World(canvas, optionen)`. Alle Maße sind Bildpunkte, `y` zeigt nach unten.

| Option | Bedeutung |
|---|---|
| `width`, `height` | Größe. Ohne Angabe die Größe des Canvas |
| `detail` | 1 ist normal, 2 rechnet mit doppelt so vielen Teilchen, 0.5 mit halb so vielen |
| `gravity` | Richtung und Stärke, normal `[0, 1000]` |
| `full` | so voll darf das Becken werden, normal `0.75` |

## Flüssigkeiten

| Befehl | Wirkung |
|---|---|
| `fill(x0, y0, x1, y1, stoff, {heat})` | füllt ein Rechteck, auf Wunsch mit einer Temperatur |
| `tap(x, y, stoff, {width, speed, on, heat})` | ein Hahn. Mit `.on` schalten, mit `.what` den Stoff wechseln |
| `bubble(x, y, radius)` | eine Luftblase im Wasser |
| `stove(x0, x1, y, grad)` | eine Herdplatte, `grad` je Sekunde. Mit `.on` schalten |

Stoffe: `water`, `oil`, `honey`, `sand`, `lava` oder jede Farbe als `#rrggbb`.

## Körper und Wände

| Befehl | Wirkung |
|---|---|
| `add(art, x, y, größe, {angle})` | ein Körper. Lage in `.x`, `.y`, `.a` |
| `rope(a, b)` | ein Seil zwischen zwei Körpern oder einem Körper und einem Punkt `[x, y]` |
| `wall([x, y], [x, y], …)` | eine Wand aus beliebig vielen Punkten |
| `remove(ding)` | nimmt Körper, Wand, Hahn oder Herdplatte wieder weg |

Arten: `box`, `stone`, `ball`, `iron`, `plank`, `boat`, `ice`, dazu die weichen `pudding`, `star` und `bear`. Weiche Körper haben ihre Lage in `.X`, `.Y` und `.a`.

## Ablauf

| Befehl | Wirkung |
|---|---|
| `start()`, `stop()` | von selbst laufen oder anhalten |
| `step(sekunden)` | ein einzelner Schritt, normal 1/60 |
| `draw(context)` | zeichnen, ohne Angabe auf das eigene Canvas |
| `level(x)` | `y` der Oberfläche an dieser Stelle |
| `temperature(x, y)` | Grad an dieser Stelle, ohne Flüssigkeit `null` |
| `count` | Zahl der Teilchen |
| `clear()`, `resize(breite, höhe)` | leeren, Größe ändern. `resize` nimmt weiche Körper heraus |

Ohne Canvas rechnet die Welt nur, auch in Node:

```js
const { World } = require('./platsch-engine.js');
const world = new World(null, { width: 600, height: 400 });
world.fill(0, 200, 600, 400, 'water');
const box = world.add('box', 300, 60, 50);
for (let i = 0; i < 180; i++) world.step();
console.log(box.y);      // sie schwimmt
```

## Gut zu wissen

- Gezeichnet wird mit WebGL2. Fehlt es, malt die Engine einfacher, rechnet aber gleich.
- Gemessen auf einem PC: rund 8500 Teilchen brauchen etwa 4,5 ms je Schritt, 15000 etwa 7 ms. Für 60 Bilder je Sekunde sind höchstens 16 ms Zeit.
- Die Datei entsteht mit `node build.js` aus `src/`. Änderungen gehören dorthin, nicht in `platsch-engine.js`.

## Lizenz

[PolyForm Noncommercial 1.0.0](LICENSE.md), © 2026 Axsel1-eins

- **Erlaubt:** benutzen, ändern und weitergeben für alles, womit kein Geld verdient wird, zum Beispiel zum Lernen, für Hobby-Projekte, in Schulen und Vereinen.
- **Nicht erlaubt:** damit Geld verdienen. Wer das möchte, fragt vorher über [GitHub](https://github.com/Axsel1-eins/platsch/issues).
- **Beim Weitergeben:** Der Hinweis am Anfang von `platsch-engine.js` muss stehen bleiben.

Maßgeblich ist der englische Lizenztext. Er gilt für die Engine in diesem Ordner, nicht für das ganze Spiel.
