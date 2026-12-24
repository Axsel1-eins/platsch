'use strict';
// Der Knopf „Spielen“ lässt sich mit Finger und Maus verschieben
const test = require('node:test'), assert = require('node:assert');
const { menu, middle } = require('./fluid');
const down = (g, x, y) => { g.T.Touch.move(x, y); g.T.Jelly.press(x, y); };
const to = (g, x, y) => { g.T.Touch.move(x, y); g.T.Jelly.drag(x, y); }, up = g => { g.T.Jelly.free(); g.el('bPlay').onclick({ detail: 1 }); };

test('Greifen, ziehen, loslassen: er folgt der Hand, schwimmt dort weiter, und das Spiel startet nicht', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = menu(w, h), { Jelly: J, Pool, Screens, Menu } = g.T; g.T.Tinto.leave(); g.T.Tinto.left = 1e9; Pool.fill(h * .35); g.run(4);
    const goal = [J.w / 2 + 12, h * .2], sx = J.cx + 40, sy = J.cy + 5; down(g, sx, sy); g.run(.05); assert.equal(J.grip, null, 'noch nur gedrückt');
    for (let i = 1; i <= 12; i++) { to(g, sx + (goal[0] + 40 - sx) * i / 12, sy + (goal[1] + 5 - sy) * i / 12); g.run(1 / 30); }
    g.run(.8); const [px, py] = J.body.world(...J.grip.joint.q); assert.ok(Math.hypot(px - goal[0] - 40, py - goal[1] - 5) < 9, 'hängt genau dort, wo man ihn gepackt hat: ' + [px, py]); assert.ok(J.a < -.03 && J.a > -1.2, 'und die längere Seite hängt hinunter: ' + J.a); assert.ok(Menu.rect.top < J.cy && Menu.rect.bottom > J.cy + J.h / 2 - 1, 'Strahlen treffen ihn dort');
    up(g); assert.equal(Screens.now, 'menu', 'verschoben ist nicht gedrückt'); g.run(5);
    const x = J.cx, wet = [], own = []; g.run(1, () => { own.push(J.cy); for (const s of [-1, 1]) wet.push(Pool.surface(clampx(J.cx + s * (J.w / 2 + 16), w))); }); const line = middle(wet), cy = middle(own);      // es schwappt, darum der mittlere Stand einer Sekunde
    assert.ok(Math.abs(x - goal[0]) < 90, 'bleibt in der Nähe: ' + x); assert.ok(cy + J.h / 2 > line - 14 && cy - J.h / 2 < line + 6, 'schwimmt wieder: ' + [cy, line]);
    down(g, J.cx, J.cy); to(g, J.cx + 3, J.cy + 2); g.run(.05); up(g); assert.equal(Screens.now, 'modes', 'kurz angetippt startet er');
  }
});
const clampx = (x, w) => Math.min(w - 6, Math.max(6, x));

test('Wild durch das Wasser gezogen und an den Rand: nichts fliegt hinaus, Tastatur geht weiter', () => {
  const g = menu(375, 760), { Jelly: J, Pool, Screens } = g.T; g.T.Tinto.leave(); g.T.Tinto.left = 1e9; Pool.fill(420); g.run(2); const n = Pool.n; down(g, J.cx, J.cy);
  for (let i = 0; i < 90; i++) { to(g, i % 20 < 10 ? -200 : 600, i % 14 < 7 ? 900 : 200); g.run(1 / 30); assert.ok(J.cx > J.h * .4 && J.cx < 376 - J.h * .4 && J.cy > -J.w / 2 && J.cy < 761 - J.h * .4, 'im Bild: ' + [J.cx, J.cy, J.a]); }
  J.free(); g.run(4); assert.ok(Pool.n > n * .97 && Pool.y.subarray(0, Pool.n).every(y => y > -400 && y < 761) && Pool.x.subarray(0, Pool.n).every(x => x > -1 && x < 376), 'das Wasser bleibt im Becken'); assert.ok(!J.gone && Math.abs(J.fx) < 200);
  g.el('bPlay').onclick({ detail: 0 }); assert.equal(Screens.now, 'modes', 'mit der Eingabetaste startet er immer');
});
