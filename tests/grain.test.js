// Honig und Sand im Labor: Haufen mit echtem Hang, zähes Fließen, Sickern, Körper darauf
const test = require('node:test'), assert = require('node:assert'), bench = require('./rig');

const pour = (g, ink, u, v, s) => { g.Rig.ink = ink; g.Rig.use('pour'); g.Rig.down(g.e(u, v)); g.run(s); g.Rig.up(); };
const pile = ({ Rig: R, t }) => {                          // Hang und Breite des zusammenhängenden Haufens
  const B = R.w / (t.s * 2) | 0, w = R.w / B, c = new Float32Array(B); for (let i = 0; i < t.n; i++) { const j = Math.min(B - 1, t.x[i] / w | 0); c[j] = Math.max(c[j], R.h - t.y[i] + t.s / 2); }
  const top = Math.max(...c); let a = c.indexOf(top), b = a, A = 0; while (a > 0 && c[a - 1] > t.s * 2) a--; while (b < B - 1 && c[b + 1] > t.s * 2) b++; for (let j = a; j <= b; j++) A += c[j] * w; const W = (b - a + 1) * w; return { hang: Math.atan(4 * A / W / W) * 57.3, W, top };
};

const wide = t => { let m = 0, q = 0; for (let i = 0; i < t.n; i++) m += t.x[i]; m /= t.n; for (let i = 0; i < t.n; i++) q += (t.x[i] - m) ** 2; return Math.sqrt(q / t.n); };      // wie weit alles verstreut ist

test('Sand bleibt als Haufen liegen, Wasser nicht; der Hang passt zu echtem Sand', () => {
  const g = bench(1100, 700), { Rig: R, t } = g; R.load('leer'); pour(g, 8, .5, .4, 3); g.run(5); const p = pile(g), n = t.n;
  assert.ok(p.hang > 22 && p.hang < 42, 'Hang ' + p.hang.toFixed(0)); let v = 0; for (let i = 0; i < n; i++) v += Math.hypot(t.vx[i], t.vy[i]); assert.ok(v / n < 6, 'liegt still: ' + v / n);
  g.run(6); const q = pile(g); assert.ok(q.hang > p.hang - 7, 'er kriecht nicht auseinander: ' + p.hang.toFixed(0) + ' → ' + q.hang.toFixed(0)); assert.equal(t.n, n); assert.ok(g.all((x, y) => x >= 0 && x <= 1 && y >= 0 && y <= 1.002) === n);
  R.load('leer'); pour(g, 5, .5, .4, 3); g.run(3); assert.ok(wide(t) > R.w * .2, 'Wasser läuft breit: ' + wide(t).toFixed(0)); g.stop();
});

test('Honig läuft viel langsamer als Wasser und wird am Ende trotzdem flach', () => {
  const g = bench(1100, 700), { Rig: R, t } = g, W = {}; for (const ink of [5, 7]) { R.load('leer'); pour(g, ink, .5, .5, 2); g.run(.6); W[ink] = wide(t); } assert.ok(W[7] < W[5] * .5, 'Honig ' + W[7].toFixed(0) + ' gegen ' + W[5].toFixed(0));
  const a = pile(g).top; g.run(10); const b = pile(g).top; assert.ok(b < a * .75 && wide(t) > W[7] * 1.4, 'er läuft weiter: ' + a.toFixed(0) + ' → ' + b.toFixed(0)); g.stop();
});

test('Steine sinken im Honig langsam, Holz und Bälle schwimmen, auf Sand bleibt alles oben', () => {
  const g = bench(1100, 700), { Rig: R } = g, fall = ink => { R.load('leer'); R.fill(0, .4, 1, 1, ink); g.run(1); const b = R.put('stein', R.w * .5, R.h * .5, 46), y = b.y; g.run(.6); return b.y - y; }; const a = fall(5), b = fall(7); assert.ok(b > 4 && b < a * .5, 'Honig ' + b.toFixed(0) + ' gegen Wasser ' + a.toFixed(0));
  R.load('leer'); R.fill(0, .7, .5, 1, 8); R.fill(.5, .7, 1, 1, 7); const q = ['kiste', 'stein', 'kugel', 'ball', 'ball', 'kugel'].map((k, i) => R.put(k, R.w * (.08 + i * .1 + (i > 3 ? .15 : 0)), R.h * .5, 46)); g.run(5);
  for (const b of q.slice(0, 4)) assert.ok(b.y < R.h * .84, b.kind + ' liegt auf dem Sand: ' + (b.y / R.h).toFixed(2)); assert.ok(q[4].y < R.h * .8, 'der Ball schwimmt auf Honig'); assert.ok(q[5].y > R.h * .85, 'die Eisenkugel sinkt'); g.stop();
});

test('Wasser sickert durch den Sand, der Sand bleibt unten; Stoffe färben sich nicht', () => {
  const g = bench(1100, 700), { Rig: R, t } = g; R.load('leer'); R.fill(0, .6, 1, 1, 8); g.run(1.5); const n = t.n; R.fill(0, .3, .4, .56, 1); assert.ok(t.n > n); g.run(9); let deep = 0, up = 0; for (let i = 0; i < t.n; i++) if (t.sand[i]) { if (t.y[i] < R.h * .5) up++; } else if (t.y[i] > R.h * .75) deep++;
  assert.ok(deep > 40, 'Wasser unten im Sand: ' + deep); assert.ok(up < n * .02, 'Sand oben: ' + up); let c = 0; for (let i = 0; i < n; i++) if (t.sand[i] && t.b[i] > .11) c++; assert.equal(c, 0, 'Sand bleibt Sand'); g.stop();
});

test('Szenen Honig, Sandburg und Sanduhr laufen im Hoch- und Querformat', () => {
  for (const [w, h] of [[375, 812], [1280, 800]]) { const g = bench(w, h), { Rig: R, t } = g; for (const id of ['honig', 'strand', 'uhr']) { R.load(id); g.run(5); assert.ok(t.n > 200, id); assert.ok(g.all((x, y) => x >= -.001 && x <= 1.001 && y >= -.001 && y <= 1.002) === t.n, id + ': alles bleibt im Becken'); assert.ok(R.crew.list.every(b => Number.isFinite(b.x + b.y + b.a))); }
    R.load('uhr'); let turns = 0, was = 0; for (let k = 0; k < 400 && !turns; k++) { g.run(.1); if (was && !R.spin) turns++; was = R.spin; } assert.ok(turns, 'die Sanduhr läuft durch und dreht sich um'); g.stop(); }
});
