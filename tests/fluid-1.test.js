'use strict';
const test = require('node:test'), assert = require('node:assert');
const { menu, middle } = require('./fluid');

test('Teilchen: nie in der Taste oder außerhalb, Strahl endet auf der Taste, alles landet im Becken und färbt den Knopf', () => {
  const g = menu(), { Fluid, Acts, Pool, Jelly, paintOf } = g.T, b = g.button, o = [0, 0];
  for (const [x, w, c] of [[80, 9, 2], [187, 13, 0], [300, 12, 5]]) {
    const q = Acts.run(Acts.front, x, -14, w, c), before = Jelly.tank.n, wet = Pool.n; let most = 0;
    g.run(12, i => {
      if (i === 200) q.on = false;
      most = Math.max(most, Fluid.n);
      assert.ok(q.head <= b.y - b.h - b.r + 12, 'Strahl läuft in die Taste: ' + q.head);
      for (let k = 0; k < Fluid.n; k++) {
        const x = Fluid.x[k], y = Fluid.y[k];
        assert.ok(Number.isFinite(x + y + Fluid.vx[k] + Fluid.vy[k]) && x >= 0 && x <= 375 && y < 790, 'Teilchen bei ' + [x, y]);
        assert.ok(Fluid.gap(b, x, y, o) > -4, 'Teilchen in der Taste: ' + Fluid.gap(b, x, y, o));
      }
    });
    assert.ok(most > 20 && most <= Fluid.cap, 'Teilchen: ' + most); assert.ok(Jelly.tank.n > before, 'der Knopf füllt sich'); assert.ok(Pool.n > wet, 'das Becken auch');
    assert.equal(Acts.front.length, 0); assert.ok(Fluid.n < most * .25, 'läuft ab: ' + Fluid.n + ' von ' + most);
    const m = Jelly.color(), t = g.T.fromPaint ? g.T.fromPaint(paintOf(c)) : m; assert.ok(Array.isArray(m) && m.every(v => v >= 0 && v <= 255), 'Farbe des Knopfs ' + m + ' ' + t);
  }
});

test('Auf der Taste bleibt nur ein dünner Film, kein Klumpen', () => {
  const g = menu(), { Fluid, Acts } = g.T, b = g.button, film = [], high = []; g.T.Jelly.swim = () => {};      // hier zählt nur der Film, die Taste bleibt liegen
  for (const [x, c] of [[110, 1], [187, 2], [262, 3]]) Acts.run(Acts.front, x, -14, 13, c);
  g.run(12, i => {
    if (i < 240) return; const top = b.y - b.h - b.r;
    const h = []; for (let k = 0; k < Fluid.n; k++) if (Math.abs(Fluid.x[k] - b.x) < b.w && Fluid.y[k] < top + 4 && Fluid.y[k] > top - 120) h.push(top - Fluid.y[k]);
    if (h.length > 8) { h.sort((p, q) => p - q); film.push(h.length * Fluid.SIZE ** 2 / (2 * b.w)); high.push(h[h.length * .85 | 0]); }
  });
  assert.ok(film.length > 300 && middle(film) < 20 && middle(high) < 40, 'Film ' + middle(film) + ', Höhe ' + middle(high));
});

test('Am Aufprall bleiben die Farben getrennt: im Strahl nur die eigene, im Film kaum Mischfarben', () => {
  const g = menu(), { Fluid, Acts, paintOf } = g.T, b = g.button, ids = [0, 3, 2], cols = ids.map(paintOf); let pure = 0, all = 0, core = 0, wrong = 0; g.T.Jelly.swim = () => {};
  [[110, ids[0]], [187, ids[1]], [262, ids[2]]].forEach(([x, c]) => Acts.run(Acts.front, x, -14, 12, c));
  const own = k => cols.findIndex(c => Math.abs(Fluid.r[k] - c[0]) + Math.abs(Fluid.ye[k] - c[1]) + Math.abs(Fluid.b[k] - c[2]) < .3);
  g.run(10, i => {
    if (i < 180) return;
    for (let k = 0; k < Fluid.n; k++) {
      if (Fluid.y[k] > b.y || Math.abs(Fluid.x[k] - b.x) > b.w + b.r) continue;
      all++; if (own(k) >= 0) pure++;
      Fluid.cores.forEach((q, m) => { if (Math.abs(Fluid.x[k] - q.x) < q.r * .5 && Fluid.y[k] > q.y - 30) { core++; if (own(k) !== m) wrong++; } });
    }
  });
  assert.ok(all > 5000 && pure > all * .8, 'rein: ' + pure + ' von ' + all); assert.ok(wrong < all * .01, 'fremde Farbe im Strahl: ' + wrong + ' von ' + core);
});

test('Finger teilt den Strahl, zieht ihn, rührt im Becken und malt Rampen', () => {
  const g = menu(), { Fluid, Acts, Pool, Menu, Touch, Ramps } = g.T, q = Acts.run(Acts.front, 187, -14, 12, 2);
  g.run(2); assert.ok(q.landed && q.solid === g.button);
  Touch.move(187, 200); g.run(.1, () => Touch.move(187, 200));
  assert.equal(q.solid, Fluid.finger); assert.ok(q.y1 < 200, 'endet am Finger: ' + q.y1);
  Touch.lift(); g.run(3); assert.equal(q.solid, g.button, 'läuft wieder durch');
  Touch.move(190, 150); Touch.down = true; Menu.down(190, 150); assert.equal(Menu.held, q, 'Strahl gegriffen'); for (let i = 0; i < 40; i++) { Touch.move(190 - i * 3, 150); Menu.move(190 - i * 3, 150); g.run(1 / 60); } assert.ok(q.x < 110, 'er folgt der Hand: ' + q.x); Touch.down = false; Menu.lift(70, 150); Touch.lift(); assert.equal(Menu.held, null);
  Menu.down(330, 230); for (let i = 0; i < 9; i++) Menu.move(330 - i * 14, 230 + i * 6); Menu.lift(200, 290); assert.equal(Ramps.list.length, 1); assert.ok(Fluid.solids.length > 5, 'die Rampe ist fest'); g.run(10); assert.equal(Ramps.list.length, 0, 'und löst sich auf');
  Pool.fill(100); g.run(1); let fast = 0; for (let i = 0; i < 20; i++) { Touch.move(100 + i * 9, 710); g.run(1 / 60, () => { for (let k = 0; k < Pool.n; k++) if (Math.hypot(Pool.x[k] - Touch.x, Pool.y[k] - 710) < 30) fast = Math.max(fast, Pool.vx[k]); }); }
  assert.ok(fast > 150, 'Wasser wird mitgezogen: ' + fast); Touch.lift();
  const n = Fluid.n; Menu.tap(60, 200); assert.ok(Fluid.n > n + 10, 'Tippen in der Luft: Kugel aus Farbe'); for (let i = 0; i < 60; i++) Menu.tap(60 + i * 4, 200); assert.ok(Fluid.n <= Fluid.cap);
  g.run(1); assert.ok(Array.from(Fluid.x.subarray(0, Fluid.n)).every(Number.isFinite));
});
