'use strict';
// Das Becken: Es steigt nur durch das, was hineinläuft, die Farben decken bald und mischen sich, und der Knopf kommt schnell zur Ruhe
const test = require('node:test'), assert = require('node:assert');
const { menu } = require('./fluid');
const share = P => { let w = 0; for (let i = 0; i < P.n; i++) w += P.wat[i]; return w / P.n; };

test('Becken: Ohne Strahl bleibt der Pegel stehen, mit Strahl steigt er so schnell, wie dieser dick ist', () => {
  const g = menu(1280, 800, true), { Pool, Acts, Jelly, Tinto, Blobs } = g.T; Tinto.leave(); Tinto.left = 1e9; Blobs.next = 1e9; const n = Pool.n; g.run(3); assert.equal(Pool.n, n, 'nichts quillt von selbst herein');
  const rise = w => { const q = Acts.run(Acts.front, 80, -14, w, 1); g.run(1.2); const a = Pool.n; g.run(5); const b = Pool.n - a; q.on = false; g.run(2); return b; }, thin = rise(10), fat = rise(30);
  assert.ok(thin > 5 && Math.abs(fat / thin - 3) < .8, 'dreimal so dick, dreimal so schnell: ' + [thin, fat]); const after = Pool.n; g.run(3); assert.equal(Pool.n, after, 'versiegt er, steigt nichts mehr');
  const mid = []; for (let k = 0; k < 60; k++) { g.run(1 / 20); let s = 0; for (let x = 20; x < 1270; x += 25) if (Math.abs(x - Jelly.cx) > Jelly.w / 2 + 30) s += (800 - Pool.surface(x)) / 38; mid.push(s); } assert.ok(Math.max(...mid) - Math.min(...mid) < 14, 'die Wasserlinie springt nicht: ' + [Math.min(...mid), Math.max(...mid)]);
});

test('Becken: Farbe deckt bald, statt durchsichtig zu bleiben, und Nachbarn mischen sich', () => {
  const g = menu(375, 760, true), { Pool, Acts } = g.T; Acts.drizzle = g.drizzle; assert.equal(share(Pool), 1); g.run(24); assert.ok(share(Pool) < .12, 'nach 24 Sekunden noch klar: ' + share(Pool));
  const h = menu(1280, 800), P = h.T.Pool; h.T.Jelly.gone = true; h.T.Jelly.leave(); h.T.Tinto.leave(); h.T.Tinto.left = 1e9; P.fill(300, ['#ff0000', '#0000ff']); const both = () => { let k = 0; for (let i = 0; i < P.n; i++) if (P.r[i] > .15 && P.b[i] > .15) k++; return k; }, none = both(); for (let t = 0; t < 8; t++) { P.splash(640, 420, 60); h.run(1); }
  assert.ok(both() > none + P.n * .015, 'an der Grenze wird es violett: ' + [none, both(), P.n]); let grey = 0; for (let i = 0; i < P.n; i++) if (Math.min(P.r[i], P.ye[i], P.b[i]) > .3) grey++; assert.ok(grey < P.n * .02, 'nicht braun');
});

test('Becken: Der Knopf wippt nach dem Hineinfallen nur ein paar Mal, auch am Handy', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = menu(w, h), { Jelly, Pool, Tinto } = g.T; Tinto.leave(); Tinto.left = 1e9; Pool.fill(h * .35); g.run(4); let lo = 1e9, hi = -1e9; g.run(3, () => { lo = Math.min(lo, Jelly.cy); hi = Math.max(hi, Jelly.cy); }); assert.ok(hi - lo < 24, w + ': nach vier Sekunden ruhig: ' + (hi - lo));
  }
});

test('Becken: Wer aus einem Spiel zurückkommt, findet es so hoch wie vorher und ruhig', () => {
  const g = menu(1280, 800), { Pool, Screens, Tinto } = g.T; Tinto.leave(); Tinto.left = 1e9; Pool.fill(360); g.run(1); const was = Pool.level; Screens.go('modes'); Screens.reveal && Screens.reveal(); g.run(6); assert.ok(Pool.level < 800 * .2, 'läuft ab: ' + Pool.level); Screens.home(); Screens.reveal && Screens.reveal(); g.run(.1);
  assert.ok(Math.abs(Pool.level - was) < 60, 'steht wieder: ' + [was, Pool.level]); const n = Pool.n; g.run(3); assert.ok(Math.abs(Pool.n - n) < 12, 'nichts quillt nach');
});
