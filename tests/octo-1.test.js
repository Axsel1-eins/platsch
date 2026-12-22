'use strict';
const test = require('node:test'), assert = require('node:assert');
const { menu } = require('./fluid');

const put = (g, x, y, r, p, more) => { const b = new g.T.Blob(x, y, r, p); b.age = 2; b.think = 99; Object.assign(b, more); return g.T.Blobs.add(b); };

test('Tinto taucht erst bei genug Wasser auf, nimmt dessen Farbe an, erschrickt beim Antippen und geht, wenn es leer wird', () => {
  const g = menu(), { Tinto, Pool, Menu } = g.T; g.run(2); assert.equal(Tinto.home, false); Pool.fill(230, ['#ff2020']); g.run(6); assert.ok(Tinto.home && Math.abs(Tinto.y - Pool.surface(Tinto.x)) < Tinto.r * 4.5, 'im Wasser: ' + [Tinto.y, Pool.surface(Tinto.x)]);
  const p = Tinto.p.slice(); g.run(6); assert.ok(Tinto.p[0] > p[0] - .02 && Tinto.p[2] < p[2], 'wird röter: ' + [p, Tinto.p]); const n = Pool.n; Menu.down(Tinto.x, Tinto.y); assert.equal(Tinto.act, 'dive'); assert.ok(Tinto.fear > 1 && Pool.n > n, 'Tinte'); Menu.lift();
  for (const act of ['peek', 'up', 'dive', 'stir', 'hold', 'grab', 'throw']) { Tinto.drop(); Tinto.act = act; Tinto.left = 1.2; g.run(1.5); assert.ok(Tinto.x > 0 && Tinto.x < 375 && Tinto.y < 860 && Tinto.arms.every(a => a.pts.every(q => isFinite(q[0] + q[1]))), act); }
  Pool.empty ? Pool.empty() : Pool.n = 0; g.run(11); assert.equal(Tinto.home, false);
});

test('Tinto wirft einen Klecks aus dem Wasser, ohne Knopf und neben dem Knopf, aber nie von unten dagegen', () => {
  for (const button of [false, true]) {
    const g = menu(), { Tinto, Pool, Blobs, Jelly } = g.T; if (!button) Jelly.leave(); Pool.fill(230, ['#2060ff']); g.run(6); const left = Jelly.cx - Jelly.w / 2, right = 375 - left - Jelly.w, x = !button ? Math.min(330, Tinto.x + 50) : left > right ? left / 2 : 375 - right / 2, b = put(g, x, Pool.surface(x), button ? 14 : 18, [0, 1, 0]); let up = false;
    if (button) { const under = put(g, Jelly.cx, Pool.surface(Jelly.cx) + 20, 14, [1, 0, 0]); assert.ok(!Tinto.sky(under) && Tinto.sky(b)); for (let i = 0; i < 200; i++) { Tinto.x = under.x + 20; Tinto.choose(); assert.notEqual(Tinto.prey, under, 'über ihm liegt der Knopf'); } Blobs.remove(under); Tinto.x = Math.min(340, Math.max(35, x + (left > right ? 40 : -40))); }
    for (let turn = 0; turn < 6 && !up; turn++) { Tinto.drop(); Tinto.act = 'throw'; Tinto.left = 3.4; Tinto.prey = b; for (let i = 0; i < 40 && !up; i++) { g.run(.1); up = !b.wet && !b.held && b.y < Pool.surface(b.x) - 40; } } assert.ok(up, 'fliegt: ' + [button, b.x, b.y, Pool.surface(b.x)]); assert.equal(Blobs.list.length, 1);
  }
});
