'use strict';
// Labor: Szenen
const test = require('node:test'), assert = require('node:assert');
const bench = require('./rig');

const sound = g => { const { t, Rig: R } = g; assert.ok(t.n <= t.cap); assert.equal(g.all((x, y, i) => !(x >= 0 && x <= 1 && y >= 0 && y <= 1 && Number.isFinite(t.vx[i] + t.vy[i] + t.r[i] + t.ye[i] + t.b[i]))), 0, R.scene + ': alles im Becken'); };

test('Dammbruch: erst hält die Wand, dann läuft es nach rechts, und am Ende steht es überall gleich hoch', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = bench(w, h), { Rig: R } = g; assert.equal(R.scene, 'damm', 'die erste Szene läuft von selbst'); const n = g.t.n, there = g.all(x => x > .5); g.run(.8); assert.ok(R.high(.8) > .9, 'noch trocken: ' + R.high(.8)); assert.ok(g.all(x => x > .5) <= there + 5, 'nichts sickert durch: ' + g.all(x => x > .5) + ' statt ' + there);
    g.run(2.2); assert.ok(g.all(x => x > .5) > n * .3, 'drüben angekommen'); sound(g); g.run(w > 800 ? 9 : 14); sound(g); assert.equal(g.t.n, n, 'nichts verschwindet'); assert.ok(R.crew.list.filter(b => b.kind === 'kiste').every(b => b.y < R.h * .9), 'die Kisten schwimmen auf'); R.crew.clear(); g.run(4); let a = 0, b = 0; g.run(4, () => { a += R.high(.15); b += R.high(.85); }); assert.ok(Math.abs(a - b) / 480 < .03, 'eben: ' + [a / 480, b / 480]);      // über eine ganze Welle gemittelt, das Wasser schwappt noch
  }
});

test('Sanduhr: läuft durch, dreht sich um und verliert keinen Tropfen', () => {
  const g = bench(), { Rig: R, t } = g; R.load('uhr'); const n = t.n, k = Math.min(R.w, R.h * .72) * .43 / R.w; let turns = 0, was = 0; assert.ok(g.all((x, y) => y < .5) === n);
  g.run(24, i => { if (was && !R.spin) { turns++; assert.ok(g.all((x, y) => y < .5) > n * .9, 'nach dem Drehen ist es wieder oben'); } was = R.spin; if (i % 240 === 0) g.T.render(1); }); assert.ok(turns >= 1, 'gedreht: ' + turns); assert.equal(t.n, n); assert.ok(g.all((x, y) => Math.abs(x - .5) > k + .02 || y > .98 || y < .02) < 6, 'dicht');
});

test('Schleuse: Ein offenes Tor gleicht die Höhen aus, ein geschlossenes hält sie', () => {
  const g = bench(), { Rig: R } = g; R.load('tor'); for (const q of R.gates) q.at = 0; g.run(3); assert.ok(R.high(.84) - R.high(.5) > .2 && R.high(.5) - R.high(.17) > .2, 'drei Höhen: ' + [R.high(.17), R.high(.5), R.high(.84)]); sound(g);
  R.down(g.e(.34, .5)); R.up(); assert.ok(R.gates[0].want, 'Antippen öffnet'); const n = g.t.n; g.run(5); let a = 0, b = 0; g.run(6, () => { a += R.high(.17) / 720; b += R.high(.5) / 720; }); assert.ok(Math.abs(a - b) < .05, 'es schaukelt um dieselbe Höhe: ' + [a, b]); assert.equal(g.t.n, n); assert.ok(R.high(.84) - R.high(.5) > .2, 'das zweite Tor hält');
  R.down(g.e(.34, .4)); R.up(); g.run(2); assert.ok(!R.gates[0].want && R.gates[0].k === 0, 'und wieder zu'); sound(g);
});

test('Wasserfall und Mischwirbel laufen ohne Ende weiter; die Rührer mischen wirklich', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = bench(w, h), { Rig: R, t } = g; R.load('fall'); g.run(12); sound(g); assert.ok(t.n > 300 && t.n <= R.most); assert.ok(g.all((x, y) => y > .85) > 60, 'kommt unten an');
    R.load('wirbel'); const n = t.n, spread = () => { let s = 0; const c = {}; for (let i = 0; i < t.n; i++) { const k = (t.x[i] / R.w * 6 | 0) + ',' + (t.y[i] / R.h * 6 | 0), q = c[k] || (c[k] = [0, 0, 0, 0]); q[0]++; q[1] += t.r[i]; q[2] += t.ye[i]; q[3] += t.b[i]; } for (const q of Object.values(c)) { const p = [q[1], q[2], q[3]].map(v => v / q[0]).sort((a, b) => a - b); s += p[1] * q[0]; } return s / t.n; }, before = spread();
    g.run(8); sound(g); assert.equal(t.n, n); assert.ok(spread() > before + .08, 'gemischt: ' + [before, spread()]);
  }
});

test('Jede Szene passt auf jeden Bildschirm und lässt sich in jeder Ansicht zeichnen', () => {
  for (const [w, h] of [[320, 568], [430, 932], [812, 375], [1920, 1080]]) {
    const g = bench(w, h), { Rig: R } = g; assert.ok(R.x >= 0 && R.x + R.w <= w && R.y > 40 && R.y + R.h <= h && R.w > 200 && R.h > 250, [w, h] + ' Becken: ' + [R.x, R.y, R.w, R.h]);
    for (const s of Object.keys(g.T.RIG_SCENES)) { R.load(s); g.run(.6); sound(g); for (const v of Object.keys(g.T.RIG_VIEWS)) { R.view = v; g.run(.05); g.T.render(1); } }
  }
});
