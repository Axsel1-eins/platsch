'use strict';
// Farbinsel und Farbbuch
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const plain = q => JSON.parse(JSON.stringify(q)), KEY = 'reagenz-sortierer-v2';
function isle(o = {}) {                                    // die Insel ist offen, der Oktopus schläft
  const g = start({ width: 375, height: 760, ...o }), T = g.T, I = T.Isle; g.stop(); T.Coach.tick = () => {}; I.poster = () => {}; T.Screens.go('isle'); T.Screens.reveal(); I.octo.left = 1e9;
  const at = (x, y) => ({ clientX: x * I.k + I.ox, clientY: y * I.k + I.oy }), hand = (x, y, down) => { const p = at(x, y); Object.assign(T.Touch, { on: down, down, x: p.clientX, y: p.clientY, vx: 0, vy: 0, still: 0 }); return p; };
  const run = (s, each) => { for (let i = 0; i < s * 120; i++) { I.step(); if (each && i % 10 === 0) each(); } };
  return Object.assign(g, { I, at, run, pour(x, c, s, y = 300) { I.tool = 'pour'; I.color = c; I.down(hand(x, y, true)); run(s); I.up(hand(x, y, false)); }, tap(x, y) { I.down(hand(x, y, true)); I.up(hand(x, y, false)); }, drag(ps) { I.down(hand(...ps[0], true)); for (const p of ps.slice(1)) I.move(hand(...p, true)); I.up(hand(...ps[ps.length - 1], false)); } });
}

test('Farbbuch: 24 Farben, jede eindeutig, keine zwei verwechselbar, jede mit eigenem Ton', () => {
  const { T } = isle(), { Book, PAGES } = T, all = Book.all; assert.equal(all.length, 24); assert.equal(PAGES.length, 24);
  for (const k of ['name', 'css']) assert.equal(new Set(all.map(q => q[k])).size, 24, k);
  for (const q of all) { const [n, d] = Book.near(q.p, q.top); assert.ok(n === q && d < 1e-9, q.name); assert.ok(q.rgb.every(v => v >= 0 && v <= 255)); for (const z of all) if (z !== q) { const e = q.p.reduce((n, v, i) => n + Math.abs(v - z.p[i]), 0) + Math.abs(q.top - z.top); assert.ok(e > Book.NEAR, q.name + ' und ' + z.name + ': ' + e); } }
  for (let i = 1; i < 24; i++) assert.ok(Book.pitch(i) > Book.pitch(i - 1)); assert.ok(Book.pitch(0) > 100 && Book.pitch(23) < 2500); assert.equal(Book.recipe(all[0]), 'Grundfarbe'); assert.ok(/Gelb/.test(Book.recipe(all[4])) && /Blau/.test(Book.recipe(all[4])));
});

test('Gießen: Die Pflanze trinkt, wächst aus und bekommt die Farbe; zwei Farben ergeben eine neue Mischung mit 10 Münzen', () => {
  const g = isle(), { I, T } = g, q = I.plants[0], coins = () => T.Store.data.wallet.coins; assert.equal(q.n, 0); g.pour(q.x, 0, .4); assert.ok(q.n > 5 && q.n < 60, 'getrunken: ' + q.n); assert.equal(T.Book.near(q.p, q.t)[0].name, 'Gelb');
  const before = coins(); g.run(1); q.n = 30; const y = T.Book.all[0], b = T.Book.all[1]; q.p = y.p.slice(); q.t = y.top; for (let i = 0; i < 12 && q.n < 60; i++) { g.pour(q.x, 1, .25); g.run(.4); } assert.equal(q.n, 60, 'ausgewachsen');
  assert.ok(q.p[2] > .3 && q.p[1] > .4, 'gemischt: ' + q.p); const found = T.Store.data.isle.book; assert.ok(found.length >= 5 && found.includes(4), 'Grün entdeckt: ' + found); assert.equal(coins() - before, 10 * (found.length - 4)); assert.ok(b.p[2] > .8);
  const n = coins(), l = found.length; assert.equal(I.find(T.Book.all[4].p, T.Book.all[4].top, 100, 100), false); assert.equal(I.find([.33, .33, .33], .2, 100, 100), false, 'Undeutliches zählt nicht'); assert.equal(coins(), n, 'jede Farbe zählt nur einmal'); assert.equal(T.Store.data.isle.book.length, l);
});

test('Alle Farben entdeckt: Schlussprämie genau einmal', () => {
  const g = isle(), { I, T } = g, n = T.Store.data.wallet.coins; for (const q of T.Book.all.slice(4)) assert.equal(I.find(q.p, q.top, 100, 100), true, q.name); assert.equal(T.Store.data.isle.book.length, 24); assert.equal(T.Store.data.wallet.coins - n, 19 * 10 + 210); I.book(); assert.equal(g.el('bkCount').textContent, '24 von 24 entdeckt');
});

test('Der Boden saugt sich voll, das Meer läuft nie über und nichts verschwindet in der Insel', () => {
  const g = isle(), { I } = g, w = I.tank, full = w.n; assert.ok(full > 700, 'Meer: ' + full); g.pour(200, 2, 2.5); assert.ok(I.soil.some(s => s.k > .1 && s.p[0] > .5), 'Rot im Boden'); I.soil.forEach(s => assert.ok(s.k >= 0 && s.k <= 1));
  for (const x of [80, 180, 300]) g.pour(x, x % 4, 2.5); g.run(1.5); assert.ok(w.n <= w.cap && w.n < full + 700, 'gefüllt: ' + w.n + ' von ' + w.cap); let inside = 0;
  for (let i = 0; i < w.n; i++) { assert.ok(Number.isFinite(w.x[i] + w.y[i]) && w.x[i] > -9 && w.x[i] < 369 && w.y[i] < 575); if (w.x[i] > 110 && w.x[i] < 280 && w.y[i] > I.top(w.x[i]) + 16 && w.y[i] < 470) inside++; } assert.ok(inside < 12, 'in der Insel: ' + inside);
});

test('Säen: nur auf der Insel, mit Abstand, höchstens 24; alle Arten wachsen und werden gezeichnet', () => {
  const g = isle(), { I, T } = g; I.tool = 'seed'; I.seed = 'baum'; g.tap(200, 380); assert.equal(I.plants.length, 2); g.tap(204, 380); assert.equal(I.plants.length, 2, 'zu nah'); g.tap(5, 380); assert.ok(I.plants[2].x >= 68, 'am Rand der Insel'); I.plants = [];
  for (const k in T.PLANTS) { I.plants = []; I.seed = k; assert.ok(I.sow(200)); const q = I.plants[0], c = T.Book.all[6]; for (const n of [0, 3, .3, .7, 1]) { q.n = n <= 1 && n ? T.PLANTS[k][1] * n : n; q.p = c.p.slice(); q.t = c.top; q.joy = n; T.render(); } }
  I.plants = []; for (let x = 60; x < 330; x += 4) I.sow(x); const full = I.plants.length; assert.ok(full >= 15 && full <= 24, full + ' Pflanzen'); for (const q of I.plants) assert.ok(I.top(q.x) > 380 && I.top(q.x) < 450); assert.equal(I.top(10), null); assert.equal(I.top(350), null);
});

test('Rampen malen, radieren und Kleckse aussetzen; höchstens fünf, Verschmelzen füllt das Farbbuch', () => {
  const g = isle(), { I, T } = g; I.tool = 'draw'; const bars = I.bars.length; g.drag([[60, 200], [100, 220], [140, 240], [180, 260]]); assert.equal(I.strokes.length, 1); assert.ok(I.bars.length === bars + 3, 'fest'); g.drag([[200, 100]]); assert.equal(I.strokes.length, 1, 'ein Tipp ist keine Rampe');
  I.tool = 'blob'; for (let i = 0; i < 7; i++) { I.color = 0; g.tap(40 + i * 45, 90); } assert.equal(I.list.length, 5); I.list = []; const y = T.Book.all[0], b = T.Book.all[1]; for (const [q, x] of [[y, 170], [b, 196]]) { const n = new T.Blob(x, 320, 22, q.p); n.top = q.top; n.age = 2; n.think = 1e9; I.add(n); }
  for (let i = 0; i < 40 && I.list.length > 1; i++) { const [p, q] = I.list; I.grip = p; Object.assign(T.Touch, { on: true, down: true, x: q.x * I.k + I.ox, y: q.y * I.k + I.oy }); g.run(.1); } T.Touch.down = false; I.grip = null; g.run(.7); assert.equal(I.list.filter(q => !q.crumb).length, 1, 'verschmolzen'); assert.ok(T.Store.data.isle.book.includes(4), 'Grün steht im Buch');
  I.tool = 'wipe'; g.drag([[100, 180], [100, 220]]); assert.equal(I.strokes.length, 0, 'wegradiert'); assert.equal(I.bars.length, bars); const n = I.plants.length; g.tap(I.plants[0].x, I.top(I.plants[0].x) - 8); assert.equal(I.plants.length, n - 1);
});

test('Gespeichert wird beim Verlassen; Unsinn im Spielstand schadet nicht; der Sicherungscode nimmt die Insel mit', () => {
  const g = isle(), { I, T } = g; I.tool = 'draw'; g.drag([[60, 200], [120, 230]]); I.seed = 'palme'; I.sow(250); I.plants[1].n = 50; I.plants[1].p = [.4, .4, 0]; I.plants[1].t = .5; const b = new T.Blob(180, 300, 24, [1, 0, 0]); b.age = 2; I.add(b); T.Store.data.isle.book.push(7); T.Screens.back(); T.Screens.reveal(); assert.equal(I.open, false);
  const code = T.Store.write(), again = isle({ storage: { [KEY]: g.storage[KEY] } }); assert.deepEqual(plain(again.I.plants.map(q => [q.k, q.x, q.n])), [['blume', 118, 0], ['palme', 250, 50]]); assert.equal(again.I.strokes.length, 1); assert.equal(again.I.list.length, 1); assert.deepEqual(plain(again.T.Store.data.isle.book), [0, 1, 2, 3, 7]); assert.deepEqual(plain(T.Store.readCode(code).isle), plain(T.Store.data.isle));
  for (const bad of [null, 7, [], 'x', { book: 'nein', plants: [null, { k: 'toString', x: 100, n: 1, p: [0, 0, 0], t: 0 }, { k: 'baum', x: 1e9, n: 1, p: [0, 0, 0], t: 0 }, { k: 'baum', x: 100, n: 1, p: [0, null, 0], t: 0 }], strokes: [[[1]], 'a', [[1, 1], [NaN, 2]]], blobs: [{ x: 1, y: 1, r: -5, p: [0, 0, 0], t: 0 }], soil: [5, { k: 9 }] }, { book: [99, -1, 2.5, 4, 4] }]) {
    const q = plain(I.clean(bad)); assert.ok(q.plants.every(p => p.k === 'blume' || p.k === 'baum') && q.plants.length <= 1 && !q.strokes.length && !q.blobs.length && q.soil.every(s => s === 0), JSON.stringify(bad)); assert.deepEqual(q.book.slice(0, 4), [0, 1, 2, 3]); assert.ok(q.book.length <= 5); I.start(q); g.T.render(); I.open = false;
  }
});

test('Passt auf jeden Bildschirm, zeichnet in jeder Größe und hält still, solange das Farbbuch offen ist', () => {
  for (const [w, h] of [[320, 568], [375, 760], [430, 932], [812, 375], [1280, 800]]) { const g = isle({ width: w, height: h }), { I, T } = g, right = I.ox + 360 * I.k; assert.ok(I.ox >= 0 && right <= w && I.oy - 14 * I.k >= -4 && I.oy + 560 * I.k <= h, w + 'x' + h + ': ' + [I.ox, I.oy, I.k]); assert.ok(h < 480 || I.oy + 560 * I.k < h - 150, 'Platz für die Werkzeuge'); for (const k of ['pour', 'seed', 'draw', 'blob', 'wipe']) { I.use(k); g.run(.05); T.render(); } }
  const g = isle(), { I } = g; g.pour(100, 0, .3); I.book(); assert.equal(g.el('bkList').children.length, 24); const t = I.time; g.run(.5); assert.equal(I.time, t); g.el('bkList').children[1].onclick(); assert.equal(I.color, 1); assert.equal(I.tool, 'pour'); g.el('bkDone').onclick(); g.run(.5); assert.ok(I.time > t);
});

test('Lange Zeit mit Schütteln, Neigen und wildem Tippen: alles bleibt im Rahmen', () => {
  const g = isle(), { I, T } = g, { Tilt } = T; I.octo.left = 0; let s = 7; const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s % 1000) / 1000; }, tools = ['pour', 'seed', 'draw', 'blob', 'wipe'];
  for (let i = 0; i < 40; i++) { I.tool = tools[i % 5]; I.color = i % 4; I.seed = Object.keys(T.PLANTS)[i % 4]; if (I.tool === 'pour') g.pour(r(20, 340), i % 4, .35, r(40, 300)); else g.drag([[r(0, 360), r(40, 500)], [r(0, 360), r(40, 500)]]); Tilt.gx = i % 8 < 4 ? 0 : .6; Tilt.gy = .8; Tilt.shake = i % 9 === 0 ? 1 : 0; g.run(.15); T.render(); assert.ok(I.list.every(b => Number.isFinite(b.x + b.y + b.r) && b.x > -90 && b.x < 450), 'Kleckse'); assert.ok(I.tank.n <= I.tank.cap && I.plants.length <= 24 && I.strokes.length <= 24); }
});

test('Wünsche: immer genau einer offen, drei am Tag bringen Münzen, er übersteht Neuladen und Aufräumen', async () => {
  const g = isle(), { I, T } = g, w = () => I.data.wish, coins = () => T.Store.data.wallet.coins; for (let n = 1; n < 400; n++) { const v = I.dream(n); assert.ok(v.i > 3 && v.many >= 1 && v.many <= 3 && v.text.length < 32, v.text); assert.notEqual(v.text, I.dream(n + 1).text); }
  assert.equal(g.el('isWant').textContent, 'Eine Palme in Himmelblau'); g.el('isWish').onclick(); assert.equal(I.tool, 'seed'); assert.equal(I.seed, 'palme');
  const bring = (k, i) => { const c = T.Book.all[i], q = { k, x: 200, n: 999, p: c.p.slice(), t: c.top, s: 0, v: 0, joy: 0 }; if (I.plants.length > 9) I.plants.length = 1; I.plants.push(q); I.bloom(q); }; I.data.book = T.Book.all.map(q => q.i); const start0 = coins();
  bring('pilz', 8); bring('palme', 4); assert.equal(w().n, 1, 'falsche Pflanze oder Farbe zählt nicht'); bring('palme', 8); assert.equal(w().n, 2); assert.equal(coins(), start0 + 15); bring('palme', 8); assert.equal(w().n, 2);
  for (let n = 2; n < 6; n++) { const v = I.dream(n); for (let i = 0; i < v.many; i++) { assert.equal(w().n, n); assert.equal(w().got, i); bring(v.k, v.i); } } assert.equal(w().n, 6); assert.equal(coins(), start0 + 45, 'höchstens drei am Tag');
  assert.deepEqual(plain(T.Store.readCode(T.Store.write())), plain(T.Store.data)); T.Ask.open = async () => true; await I.clear(); assert.equal(w().n, 6); assert.deepEqual(plain(I.clean({ wish: { n: -4, got: 7, day: 'x', paid: 99 } }).wish), { n: 1, got: 0, day: '', paid: 0 });
});
