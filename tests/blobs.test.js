'use strict';
const test = require('node:test'), assert = require('node:assert');
const { menu } = require('./fluid');

const put = (g, x, y, r, p, more) => { const b = new g.T.Blob(x, y, r, p); b.age = 2; b.think = 99; Object.assign(b, more); return g.T.Blobs.add(b); };

test('Geburt: eine Beule rutscht den Strahl herunter, unten hüpft ein Klecks in seiner Farbe los', () => {
  const g = menu(), { Acts, Blobs } = g.T, q = Acts.run(Acts.rain, 187, -14, 10, 1); q.left = 20; g.run(1.5); assert.ok(q.landed);
  const born = () => { for (let i = 0; i < 60; i++) if (Blobs.birth()) return true; return false; };       // manchmal sucht er einen fernen Strahl, hier gibt es keinen
  assert.ok(born()); const b = Blobs.list[0], y = b.y; assert.equal(b.on, q); assert.equal(Blobs.at(b.x, b.y), null, 'im Strahl nicht greifbar');
  g.run(.8); assert.ok(b.y > y + 60 && Math.abs(b.x - 187) < 12, 'rutscht: ' + b.y); g.run(2.5); assert.equal(b.on, null); assert.ok(b.loose && b.r > 15);
  Acts.rain = []; assert.equal(born(), false, 'ohne Strahl keine Geburt');
});

test('Ein ferner Klecks ist klein und dunkel, springt später nach vorn und ist erst dann greifbar', () => {
  const g = menu(), { Blob, Blobs } = g.T, b = new Blob(40, 500, 20, [1, 0, 0], true); b.think = 1; Blobs.add(b); g.run(.3);
  const small = b.R, dark = b.c[0]; assert.ok(small < 13 && dark < 160); assert.equal(Blobs.at(b.x, b.y), null); g.run(2); assert.equal(b.depth, 0); assert.ok(b.R > small * 1.5 && b.c[0] > dark + 60); assert.equal(Blobs.at(b.x, b.y), b);
});

test('Ein Strahl färbt um: Gelb unter Blau wird grün', () => {
  const g = menu(), { Acts, Jelly } = g.T, b = put(g, 187, Jelly.cy - Jelly.h / 2 - 20, 20, [0, 1, 0]); g.run(.5); assert.ok(b.c[0] > 200 && b.c[2] < 90, 'gelb: ' + b.c);
  const q = Acts.run(Acts.rain, b.x, -14, 11, '#0066ff'); q.left = 99; let green = false; for (let i = 0; i < 40 && !green; i++) { q.goal = b.x; g.run(.1); green = b.c[1] > b.c[0] + 40 && b.c[1] > b.c[2] + 40; } assert.ok(green, 'grün: ' + b.c.map(Math.round));
});

test('Zwei verschmelzen: Fläche und Farbe bleiben erhalten, und wer am Finger hängt, bleibt dort', () => {
  const g = menu(), { Blobs, Touch } = g.T, a = put(g, 100, 200, 24, [1, 0, 0]), b = put(g, 128, 200, 16, [0, 0, 1]); Blobs.grip = b; Touch.move(128, 200); Touch.down = true; const sum = a.area + b.area; Blobs.step(1 / 120);
  assert.deepEqual(Blobs.list, [a]); assert.ok(Math.abs(a.area - sum) < 1); assert.ok(a.p[0] > .5 && a.p[2] > .2, 'violett: ' + a.p); assert.equal(Blobs.grip, a); assert.equal(a.meals.length, 1); g.run(.6); assert.ok(a.r > 27 && !a.meals.length);
});

test('Der Riese zittert, platzt und lässt drei winzige übrig; im Wasser färbt er das Becken um', () => {
  const g = menu(), { Blobs, Pool, Fluid, Tinto } = g.T; Pool.fill(240, ['#ffffff']); g.run(1); const b = put(g, 187, 560, Blobs.most * 1.04, [1, 0, 0]), red = () => { let n = 0; for (let i = 0; i < Pool.n; i++) if (Pool.r[i] > .5 && Pool.ye[i] < .3) n++; return n; };
  g.run(1); assert.ok(b.swell > .5 && b.fear > 0 && Blobs.list.includes(b), 'zittert zuerst'); if (Tinto.home) assert.equal(Tinto.act, 'hide'); g.run(1.2);
  assert.ok(!Blobs.list.includes(b)); assert.ok(Blobs.list.length <= 3 && Blobs.list.every(q => q.crumb && q.r < 14)); assert.ok(Blobs.splats.length > 5); assert.ok(red() > 60, 'umgefärbt: ' + red()); assert.ok(Fluid.n <= Fluid.cap); g.run(6); assert.equal(Blobs.splats.length, 0, 'Spritzer verschwinden wieder');
});

test('Im Becken schwimmt er, färbt sich langsam um, löst sich auf und lässt sich vorher herausfischen', () => {
  const g = menu(), { Blobs, Pool, Touch, Menu } = g.T; Pool.fill(240, ['#0066ff']); g.run(1); const b = put(g, 90, 560, 20, [0, 1, 0]); g.run(3); const s = Pool.surface(b.x); assert.ok(b.wet && Math.abs(b.y - s) < b.r * 1.4, 'schwimmt oben: ' + [b.y, s]); assert.ok(b.p[2] > .01, 'nimmt Blau an');
  Touch.move(b.x, b.y); Touch.down = true; Menu.down(b.x, b.y); assert.equal(Blobs.grip, b); for (let i = 0; i < 30; i++) { Touch.move(90, 460); g.run(1 / 60); } assert.ok(b.y < 475 && !b.wet, 'herausgefischt: ' + b.y); Touch.down = false; Menu.lift(90, 460); assert.equal(Blobs.grip, null); Touch.lift();
  g.T.Jelly.leave(); g.run(2); b.area = 60; const n = Pool.n;      // ohne Knopf, auf dem er trocken sitzen bliebe
  for (let i = 0; i < 45 && Blobs.list.includes(b); i++) g.run(1); assert.ok(!Blobs.list.includes(b), 'aufgelöst: ' + b.area); assert.ok(Pool.n >= n, 'das Becken wird nicht weniger');
});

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

test('Es bleibt ruhig: höchstens drei Kleckse, auch bei Größenwechsel, und mit „Weniger Bewegung“ steht alles', () => {
  const g = menu(1280, 800), { Blobs, Tinto, Acts, Store, Menu, Pool } = g.T; Acts.drizzle = g.drizzle; Pool.fill(180); Blobs.next = .1; for (let i = 0; i < 40; i++) { if (Blobs.next > 1) Blobs.next = 1; g.run(.5); assert.ok(Blobs.list.filter(b => !b.crumb).length <= 3); }
  g.window.innerWidth = 700; Menu.layout(); g.run(1); Store.data.settings.calm = true; Menu.layout(); assert.equal(Blobs.list.length, 1); const at = () => JSON.stringify([Blobs.list.map(b => [b.x, b.y, b.r]), Tinto.x, Tinto.y, Tinto.arms.map(a => a.pts)]), was = at(); g.run(2); assert.equal(at(), was);
  Store.data.settings.calm = false; Menu.layout(); g.run(2); assert.notEqual(at(), was);
});
