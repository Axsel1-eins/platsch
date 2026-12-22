'use strict';
const test = require('node:test'), assert = require('node:assert');
const { menu } = require('./fluid');

const put = (g, x, y, r, p, more) => { const b = new g.T.Blob(x, y, r, p); b.age = 2; b.think = 99; Object.assign(b, more); return g.T.Blobs.add(b); };

test('Es bleibt ruhig: höchstens drei Kleckse, auch bei Größenwechsel, und mit „Weniger Bewegung“ steht alles', () => {
  const g = menu(1280, 800), { Blobs, Tinto, Acts, Store, Menu, Pool } = g.T; Acts.drizzle = g.drizzle; Pool.fill(180); Blobs.next = .1; for (let i = 0; i < 40; i++) { if (Blobs.next > 1) Blobs.next = 1; g.run(.5); assert.ok(Blobs.list.filter(b => !b.crumb).length <= 3); }
  g.window.innerWidth = 700; Menu.layout(); g.run(1); Store.data.settings.calm = true; Menu.layout(); assert.equal(Blobs.list.length, 1); const at = () => JSON.stringify([Blobs.list.map(b => [b.x, b.y, b.r]), Tinto.x, Tinto.y, Tinto.arms.map(a => a.pts)]), was = at(); g.run(2); assert.equal(at(), was);
  Store.data.settings.calm = false; Menu.layout(); g.run(2); assert.notEqual(at(), was);
});

test('Tinto greift nur nach Dingen direkt neben sich, seine Arme reichen nie quer durch das Becken', () => {
  const g = menu(1280, 800), { Tinto, Pool, Blobs, Acts } = g.T; Pool.fill(240, ['#2060ff']); g.run(6); assert.ok(Tinto.home); Blobs.list.slice().forEach(b => Blobs.remove(b)); Tinto.x = Tinto.gx = 300; const y = Pool.surface(900), far = put(g, 900, y, 18, [0, 1, 0]); for (let i = 0; i < 300; i++) { Tinto.choose(); assert.notEqual(Tinto.prey, far); if (Tinto.jet) assert.ok(Math.abs(Tinto.jet.foot - Tinto.x) < Tinto.r * 4); }
  Tinto.drop(); Tinto.act = 'throw'; Tinto.left = 3; Tinto.prey = far; g.run(.4); assert.ok(!far.held && Tinto.act !== 'throw' || !Tinto.prey, 'gibt auf'); let long = 0; for (let i = 0; i < 160; i++) { g.run(.1); for (const a of Tinto.arms) for (const p of a.pts) long = Math.max(long, Math.hypot(p[0] - Tinto.x, p[1] - Tinto.y) / Tinto.r); } assert.ok(long < 4.4, 'längster Arm: ' + long);
});
