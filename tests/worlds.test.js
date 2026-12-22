'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

const len = way => way.reduce((a, w) => a + w.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - w[i][0], p[1] - w[i][1]), 0), 0);
function game() { const g = start({ width: 375, height: 760 }), { River: R, Worlds: W, Touch, Screens, Coach } = g.T; g.stop(); Touch.on = false; Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); R.data.max = 1e6; return Object.assign(g, { R, W, e: (x, y) => ({ clientX: x * R.k + R.ox, clientY: y * R.k + R.oy }) }); }

test('Welten: Jedes Level bis 500 hat seinen geprüften Entwurf und steht in Sekundenbruchteilen bereit', () => {
  const g = game(), { W } = g; assert.equal(W.SEEDS.length, W.LAST - 5); let tries = 0; const sketch = W.sketch; W.sketch = function (...a) { tries++; return sketch.apply(this, a); };
  for (let n = 6; n <= 500; n++) { const m = W.get(n); assert.ok(m.pipes.length && m.drinks.length && m.way.length, 'Level ' + n); for (const [x, y] of [...m.pipes.map(p => [p[0], 60]), ...m.drinks, ...m.pulls, ...m.fogs, ...m.way.flat()]) assert.ok(x > -10 && x < 370 && y > 0 && y < 560, n + ' liegt im Feld: ' + [x, y]); }
  assert.equal(tries, 495, 'der erste Versuch sitzt immer');
});

test('Welten: Farbfluss wird immer schwerer, und kein Level gleicht dem anderen', () => {
  const g = game(), { W } = g, avg = (a, b, f) => { let s = 0; for (let n = a; n <= b; n++) s += f(W.get(n)); return s / (b - a + 1); }, w = m => W.weight(m), steps = [[1, 5], [6, 25], [26, 60], [61, 120], [121, 250], [251, 500]].map(([a, b]) => avg(a, b, w));
  for (let i = 2; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1] + .3, 'Stufe ' + i + ': ' + steps.map(x => x.toFixed(1))); assert.ok(steps[5] > steps[1] * 1.7, 'am Ende fast doppelt so viel: ' + steps.map(x => x.toFixed(1)));
  const tight = [10, 100, 400, 2000].map(n => { const m = W.get(n); return (m.three - 25) / len(m.way); }); for (let i = 1; i < 4; i++) assert.ok(tight[i] < tight[i - 1] - .001, 'drei Sterne werden strenger: ' + tight); assert.ok(tight[3] > 1.03, 'aber die Lösung reicht immer');
  const seen = new Set(), kinds = new Set(); for (let n = 1; n <= 500; n++) { const m = W.get(n), k = JSON.stringify([m.pipes, m.drinks]); assert.ok(!seen.has(k), n + ' gibt es schon'); seen.add(k); kinds.add([m.pipes.length, m.drinks.length, ...W.GEAR.map(q => m[q].length)].join()); } assert.ok(kinds.size > 170, 'verschiedene Bauarten: ' + kinds.size);
});

for (const [name, list] of [['Nebel, Magnet und Schwamm', [54, 61, 71, 100, 128, 178]], ['weit oben', [211, 254, 305, 372]], ['jenseits von 500, gespiegelt und umgefärbt', [501, 502, 640, 5000]]]) test('Welten: Die Lösung bringt mit echter Flüssigkeit drei Sterne, ohne Rampen wird niemand satt: ' + name, () => {
  const g = game(), { R, W } = g;
  for (const n of list) {
    const m = W.get(n); R.start(n); R.strokes = [[[0, 0]]]; for (let t = 0; t < 7 * 120; t++) R.step(); assert.ok(R.drinks.every(q => q.got <= q.need * .06), n + ' löst sich nicht selbst');
    R.start(n); R.strokes = m.way.map(w => w.map(p => p.slice())); R.used = len(m.way); R.lay(); for (let t = 0; t < 16 * 120 && !R.won; t++) R.step(); assert.ok(R.won, 'Level ' + n + ': ' + R.drinks.map(q => q.got | 0)); assert.equal(R.stars, 3); clearTimeout(R.timer);
  }
});

test('Welten: Im Nebel reißt der Strich ab, Magnete ziehen die Farbe an, Schwämme trinken sie weg', () => {
  const g = game(), { R, W, e } = g, map = o => { W.cache.set(7, W.finish({ name: '', say: '', pipes: [[90, 'gelb']], drinks: [[300, 470, ['gelb']]], walls: [], way: [[[60, 200], [160, 250]]], ...o })); R.start(7); };
  map({ fogs: [[180, 250, 40]] }); R.down(e(60, 250)); for (let x = 70; x <= 300; x += 10) R.move(e(x, 250)); R.up(e(300, 250)); assert.equal(R.strokes.length, 1); assert.ok(R.strokes[0].every(p => Math.hypot(p[0] - 180, p[1] - 250) >= 39), 'kein Punkt im Nebel'); assert.ok(R.used > 40 && R.used < 90, 'der Rest kostet nichts: ' + R.used); assert.match(R.octo.text, /Nebel/); g.T.render(1);
  const had = R.strokes.length; R.down(e(180, 250)); R.move(e(200, 260)); R.up(e(200, 260)); assert.equal(R.strokes.length, had, 'im Nebel beginnt kein Strich');
  const fall = o => { map(o); R.strokes = [[[0, 0]]]; for (let i = 0; i < 240; i++) R.step(); g.T.render(1); const t = R.tank; let s = 0, k = 0, low = 0; for (let i = 0; i < t.n; i++) { if (t.y[i] > 330 && t.y[i] < 400) { s += t.x[i]; k++; } if (t.y[i] > 330) low++; } return { x: k ? s / k : 0, low }; };
  const free = fall({}), pull = fall({ pulls: [[150, 240, 80]] }), dry = fall({ soaks: [[70, 260, 110, 260]] }); assert.ok(Math.abs(free.x - 90) < 8 && free.low > 30, 'gerade nach unten: ' + free.x); assert.ok(pull.x > free.x + 12, 'zum Magneten hin: ' + pull.x); assert.equal(dry.low, 0, 'nichts kommt am Schwamm vorbei'); assert.ok(R.wet[0] && R.wet[0].k > .3 && R.wet[0].c[2] < 150, 'er färbt sich gelb');
});

test('Welten: Keine Wunschblase verdeckt eine andere oder ragt aus dem Bild', () => {
  const g = game(), { R } = g; for (let n = 1; n <= 500; n++) { R.start(n); const p = R.drinks.map(q => [q.x + q.wish.x, q.top + q.wish.y]); p.forEach(([x, y], i) => { assert.ok(x > 18 && x < 342, n + ' im Bild: ' + x); p.slice(i + 1).forEach(q => assert.ok(Math.hypot(q[0] - x, q[1] - y) > 38, 'Level ' + n + ' verdeckt')); }); }
});
