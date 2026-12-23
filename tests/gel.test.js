// Weiche Körper: die Haut der Kleckse und Oktopusse
const test = require('node:test'), assert = require('node:assert'); const { start } = require('./harness'), { game, put } = require('./klecks');
const T = (() => { const g = start(); g.stop(); return g.T; })(), H = 1 / 120, { Gel } = T, shape = () => Gel.drop(.2), floor = y => (g, i) => g.y[i] > y && (g.y[i] = y, true);
const box = g => [Math.min(...g.x), Math.max(...g.x), Math.min(...g.y), Math.max(...g.y)];

test('In Ruhe bleibt die Haut, wie sie ist; nach einem Stoß schwingt sie und kommt zurück', () => {
  const g = new Gel(shape(), 20), a = box(g), size = Gel.area(g.x, g.y); for (let i = 0; i < 120; i++) g.step(H, 20, 0, 0, 0, 0, 0, null); box(g).forEach((v, i) => assert.ok(Math.abs(v - a[i]) < .4, 'still: ' + v + ' statt ' + a[i]));
  g.kick(6); let high = 0; for (let i = 0; i < 40; i++) { g.step(H, 20, 0, 0, 0, 0, 0, null); high = Math.max(high, box(g)[3] - box(g)[2]); assert.ok(Math.abs(Gel.area(g.x, g.y) / size - 1) < .06, 'die Fläche bleibt gleich'); } assert.ok(high > a[3] - a[2] + 3, 'wird hoch: ' + high);
  for (let i = 0; i < 400; i++) g.step(H, 20, 0, 0, 0, 0, 0, null); box(g).forEach((v, i) => assert.ok(Math.abs(v - a[i]) < .6, 'wieder rund'));
});

test('Aufprall: unten platt, breiter als vorher, keine Stelle klappt nach innen', () => {
  const g = new Gel(shape(), 20), w0 = box(g)[1] - box(g)[0]; for (let i = 0; i < 30; i++) g.step(H, 20, 0, 0, i * 1000 * H, 0, 550, null); let wide = 0;
  for (let i = 0; i < 90; i++) { g.step(H, 20, 0, 0, 0, 0, 550, [floor(18.6)]); const [x0, x1, , y1] = box(g); wide = Math.max(wide, x1 - x0); assert.ok(y1 < 18.61, 'nichts im Boden'); assert.ok(g.y[g.n / 2] > 10, 'unten bleibt unten: ' + g.y[g.n / 2]); }
  assert.ok(wide > w0 * 1.1, 'breiter: ' + wide + ' statt ' + w0); let flat = 0; for (let i = 0; i < 300; i++) g.step(H, 20, 0, 0, 0, 0, 550, [floor(18.6)]); for (const y of g.y) if (y > 18.3) flat++; assert.ok(flat >= 5, 'sitzt satt auf: ' + flat);
});

test('Ein Finger drückt nur dort eine Delle, wo er ist', () => {
  const g = new Gel(shape(), 20), x1 = box(g)[1]; for (let i = 0; i < 80; i++) g.step(H, 20, 0, 0, 0, 0, 0, [(q, k) => T.Blob.ball(q, k, -26, 0, 12)]);
  for (let i = 0; i < g.n; i++) assert.ok(Math.hypot(g.x[i] + 26, g.y[i]) > 11.9, 'nichts im Finger'); const left = Math.min(...[...g.x].filter((_, i) => Math.abs(g.y[i]) < 4)); assert.ok(left > -15, 'links eingedrückt: ' + left); assert.ok(box(g)[1] > x1 - .5, 'rechts nicht');
});

test('Verschmelzen: die Haut umschließt erst beide und ist dann rund, nichts wird ungültig', () => {
  const g = new Gel(shape(), 18); g.join(30, 0, 14, 11, 0, 0, 0); const [x0, x1] = box(g); assert.ok(x0 < -27 && x1 > 30, 'von ' + x0 + ' bis ' + x1); for (let i = 0; i < 500; i++) g.step(H, 22.8, 0, 0, 0, 0, 0, null); const b = box(g); assert.ok(Math.abs(b[1] + b[0]) < 1.5 && b[1] < 25, 'rund: ' + b);
  const wild = new Gel(shape(), 9); for (let i = 0; i < 3000; i++) { wild.step(i % 7 ? H : 1 / 40, i % 200 < 100 ? 9 : 60, Math.sin(i), Math.sin(i * 1.7) * 1500, Math.cos(i * 2.3) * 1500, 0, 900, [floor(5)]); if (i % 50 === 0) wild.kick(9); } assert.ok([...wild.x, ...wild.y].every(v => Number.isFinite(v) && Math.abs(v) < 130), 'bleibt auch bei wildem Rütteln beisammen');
});

test('Im Spiel: jeder Klecks sitzt auf seinem Feld auf, auch frisch aus dem Rohr und nach dem Verschmelzen', () => {
  const g = game(3), { K } = g, a = put(g, 16, 'gelb', 3), b = put(g, 17, 'gelb', 3); g.run(1); for (const q of [a, b]) { const y = q.y + Math.max(...q.gel.y), base = K.homes[q.cell][1] - 4; assert.ok(Math.abs(y - base) < 1, 'Boden: ' + y + ' statt ' + base); }
  K.fuse(a, b); assert.equal(a.stage, 4); let low = 9; for (let i = 0; i < 200; i++) { K.step(1 / 120); low = Math.min(low, a.gel.y[a.gel.n / 2] / a.gel.r); } assert.ok(low > .1, 'klappt nicht ein: ' + low); assert.ok(Math.hypot(a.x - K.rest(a)[0], a.y - K.rest(a)[1]) < 2, 'zurück auf seinem Feld');
});
