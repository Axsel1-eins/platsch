# Platsch-Engine

Die Physik aus [Platsch](https://axsel1-eins.github.io/platsch/) in einer einzigen Datei: Wasser, Öl, Farben, die sich wie beim Malen mischen, Honig, Sand, Lava, Eis, Dampf, Luftblasen, Wackelpudding und feste Körper. Dazu Autos mit Federung, Geschosse, Explosionen, Laser und schwarze Löcher. Ohne weitere Bibliotheken.

[Beispiel ansehen](https://axsel1-eins.github.io/platsch/engine/) · Was man damit bauen kann: [Flitz, ein Autorennen](https://axsel1-eins.github.io/platsch/rennen/) und [Rumms, Burgen einreißen](https://axsel1-eins.github.io/platsch/waffen/)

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
| `liquid` | `false` rechnet nur feste Körper. Das ist viel schneller, und die Welt darf beliebig lang sein |
| `breakable` | `true` lässt Kisten, Bretter, Steine und Eis zerbrechen, wenn der Stoß stark genug ist |
| `sky` | `true` nimmt die Decke weg, Körper dürfen oben hinausfliegen |
| `light` | `true` zeigt dahinter eine geflieste Wand, dazu Schatten, Sonnenstrahlen und ein Lichtnetz im Wasser. Ohne `light` bleibt der Hintergrund durchsichtig |

## Flüssigkeiten

| Befehl | Wirkung |
|---|---|
| `fill(x0, y0, x1, y1, stoff, {heat})` | füllt ein Rechteck, auf Wunsch mit einer Temperatur |
| `tap(x, y, stoff, {width, speed, on, heat, angle})` | ein Hahn. Mit `.on` schalten, mit `.what` den Stoff wechseln. Mit `angle` wird er ein Wasserwerfer |
| `bubble(x, y, radius)` | eine Luftblase im Wasser |
| `stove(x0, x1, y, grad)` | eine Herdplatte, `grad` je Sekunde. Mit `.on` schalten |

Stoffe: `water`, `oil`, `honey`, `sand`, `lava` oder jede Farbe als `#rrggbb`.

## Körper und Wände

| Befehl | Wirkung |
|---|---|
| `add(art, x, y, größe, {angle, height, fixed, tough, paint})` | ein Körper. Lage in `.x`, `.y`, `.a`. `fixed` hält ihn fest, `tough` sagt, wie viel er aushält, `paint(context, körper)` zeichnet ihn selbst |
| `rope(a, b)` | ein Seil zwischen zwei Körpern oder einem Körper und einem Punkt `[x, y]` |
| `wall([x, y], [x, y], …)` | eine Wand aus beliebig vielen Punkten |
| `ground(punkte, {grip, bounce})` | Boden aus vielen Punkten von links nach rechts. Er hält nur von oben, gezeichnet wird er von dir. Ohne Flüssigkeit wird die Welt so lang wie er |
| `pin(a, b, x, y, {motor, force, min, max})` | ein Gelenk, auf Wunsch mit Motor (Bogenmaß je Sekunde) oder Anschlag. `a` darf `null` sein, dann hängt es an der Wand |
| `spring(a, b, {length, stiff, damp})` | eine Feder |
| `bridge([x, y], [x, y], {parts, slack})` | eine Hängebrücke aus Brettern |
| `remove(ding)` | nimmt Körper, Wand, Hahn oder Herdplatte wieder weg |

Arten: `box`, `stone`, `ball`, `iron`, `plank`, `boat`, `ice`, `glass`, `barrel` (explodiert, wenn es bricht), `can`, `post` (Pfosten), `bomb` (geht nach drei Sekunden hoch), dazu die weichen `pudding`, `star` und `bear`. Weiche Körper haben ihre Lage in `.X`, `.Y` und `.a`.

## Autos

```js
const world = new Platsch.World(canvas, { liquid: false, sky: true });
world.ground([[0, 400], [800, 400], [1200, 330], [2000, 400], [9000, 400]]);
const car = world.car(100, 340);
car.gas = 1;                         // -1 bremst und fährt rückwärts
```

| Befehl | Wirkung |
|---|---|
| `car(x, y, {size, power, top, grip, hz, damp, shape, wheels, paint})` | ein Auto mit gefederten Rädern. `hz` ist die Härte der Federn |

Steuern mit `.gas` und `.lean` (neigen, von -1 bis 1), ablesen mit `.x`, `.y`, `.speed`, `.ground` (Räder am Boden), `.air` (Sekunden in der Luft) und `.roof` (liegt auf dem Dach). Ein Auto mit `.front = 1` wird vor den anderen gezeichnet.

## Wucht

| Befehl | Wirkung |
|---|---|
| `shoot(art, x, y, winkel, tempo, {size, boom, fuse})` | ein Geschoss: `'ball'`, `'rocket'` oder `'bomb'` |
| `blast(x, y, {r, power})` | eine Explosion. Was hinter einer Mauer steht, bekommt weniger ab |
| `cut(x0, y0, x1, y1)` | ein Laser. Er teilt alles auf dem Strich, auch Seile, und meldet, wie viel er getroffen hat |
| `hole(x, y, {r, power, time})` | ein schwarzes Loch. Mit negativem `power` stößt es ab |
| `ray(x0, y0, x1, y1)` | das Erste auf der Linie: `{x, y, body}` oder nichts |
| `on(name, tun)` | meldet `hit`, `break`, `cut` und `blast`, zum Beispiel für Töne und Punkte |

## Ablauf

| Befehl | Wirkung |
|---|---|
| `start()`, `stop()` | von selbst laufen oder anhalten |
| `step(sekunden)` | ein einzelner Schritt, normal 1/60 |
| `draw(context)` | zeichnen, ohne Angabe auf das eigene Canvas |
| `look(x, y, zoom)` | Kamera für Welten, die größer sind als das Bild |
| `level(x)` | `y` der Oberfläche an dieser Stelle |
| `temperature(x, y)` | Grad an dieser Stelle, ohne Flüssigkeit `null` |
| `count` | Zahl der Teilchen |
| `clear()`, `resize(breite, höhe)` | leeren, Größe ändern. `resize` nimmt weiche Körper heraus. Ändert sich nur die Punktdichte, zum Beispiel auf einem anderen Monitor, passt sich das eigene Canvas von selbst an |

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
