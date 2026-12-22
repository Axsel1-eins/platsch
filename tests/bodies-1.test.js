'use strict';
// Feste Körper: Stapel, Haufen, Auftrieb
const test = require('node:test'), assert = require('node:assert');
const bench = require('./rig');
const { start } = require('./harness');
const boxes = (R, kind = 'kiste') => R.crew.list.filter(b => b.kind === kind), fast = L => Math.max(...L.map(b => Math.hypot(b.vx, b.vy)));

test('Prüfstein: Ein Turm aus zehn Kisten steht still und zittert nicht', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = bench(w, h), { Rig: R } = g; R.load('turm'); const L = boxes(R), from = L.map(b => [b.x, b.y]); assert.equal(L.length, 10); g.run(6);
    const at = L.map(b => [b.x, b.y, b.a]); let v = 0; g.run(6, () => { v = Math.max(v, fast(L)); });
    L.forEach((b, i) => { assert.ok(Math.hypot(b.x - at[i][0], b.y - at[i][1]) < .8, 'Kiste ' + i + ' rührt sich nicht: ' + [b.x - at[i][0], b.y - at[i][1]]); assert.ok(Math.abs(b.x - from[i][0]) < b.bw * .25 && Math.abs(b.a) < .05, 'und steht gerade'); }); assert.ok(v < 3, 'kein Zittern: ' + v);
  }
});

test('Die Eisenkugel am Seil wirft den Turm um, und das Seil hält', () => {
  const g = bench(1280, 800), { Rig: R } = g; R.load('turm'); g.run(1); const L = boxes(R), from = L.map(b => b.x), k = boxes(R, 'kugel')[0], rope = R.crew.joints.find(j => j.nodes); R.tool = 'body'; const at = (x, y) => ({ clientX: R.x + x, clientY: R.y + y });
  R.down(at(k.x, k.y)); assert.ok(R.grab, 'gepackt'); const x0 = k.x, y0 = k.y; for (let i = 0; i <= 30; i++) { R.move(at(Math.max(24, x0 - i * 5), y0 - i * 5)); g.run(.05); } R.up(); assert.equal(R.grab, null); let far = 0; g.run(4, () => { far = Math.max(far, Math.hypot(k.x - rope.p[0], k.y - rope.p[1])); });
  assert.ok(L.filter((b, i) => Math.abs(b.x - from[i]) > 15).length >= 3, 'umgeworfen'); assert.ok(far < rope.len * 1.12 + k.r * 1.2, 'das Seil dehnt sich kaum: ' + [far, rope.len]);
});

test('Dreißig Körper auf einem Haufen: alle bleiben im Becken, liegen ruhig und stecken nicht ineinander', () => {
  const g = bench(), { Rig: R } = g; R.load('leer'); const U = R.U; let n = 0; g.run(14, k => { if (k % 30 || n >= 30) return; const kind = ['kiste', 'ball', 'brett', 'stein', 'boot'][n % 5]; R.put(kind, 40 + n * 83 % (R.w - 80), 40, kind === 'brett' ? U * 2 : kind === 'boot' ? U * 2.4 : U * .8); n++; });
  const L = R.crew.list; assert.equal(L.length, 30); for (const b of L) assert.ok(b.x > 0 && b.x < R.w && b.y > 0 && b.y < R.h && Number.isFinite(b.a), b.kind + ' ist im Becken'); let v = 0; g.run(2, () => { v = Math.max(v, fast(L)); }); assert.ok(v < 12, 'ruhig: ' + v);
  for (const b of L) for (const q of L) if (q !== b && b.kind !== 'boot' && q.kind !== 'boot') assert.ok(!q.has(b.x, b.y), b.kind + ' steckt in ' + q.kind); assert.ok(R.ms < 6, 'schnell genug: ' + R.ms);
});

test('Auftrieb kommt aus dem Wasserdruck und ist so stark wie das verdrängte Wasser schwer', () => {
  const g = start({ width: 375, height: 760 }); g.stop(); const { Bodies, Tank } = g.T, W = 355, H = 536, S = 5.36, t = new Tank(), w = new Bodies(); Object.assign(t, { vmax: 720, drag: .25, twice: true }); t.fit(0, 0, W, H, S, 4300); t.ground(); Object.assign(w, { w: W, h: H, land: t.land, DRAG: 0 }); t.crew = w;
  for (let y = H - t.s * .5; y > H * .55; y -= t.s * .97) for (let x = t.s * .5; x < W; x += t.s * .99) t.add(x, y, 0, 0, [1, 0, 0]);
  const b = w.box('kiste', 177, 200, 44, 44); b.im /= 1e6; b.m *= 1e6; b.ii /= 1e6; b.I *= 1e6;                     // festgehalten: es zählt nur die Kraft des Wassers
  for (const y of [400, 450, 500]) { let f = 0, n = 0; for (let i = 0; i < 70; i++) { Object.assign(b, { x: 177, y, a: 0, vx: 0, vy: 0, w: 0, cx: 0, cy: -1000, cw: 0 }); b.place(); t.step(1 / 60, 0, 1000); if (i >= 30) { f -= b.ay * b.m; n++; } b.ax = b.ay = b.aw = 0; w.gy = 1000; w.time = 0; } const k = f / n / 1000 / (44 * 44); assert.ok(k > .9 && k < 1.2, 'in ' + y + ': ' + k); }
});

test('Schwimmen und sinken nach Gewicht: Ball obenauf, Kiste und Brett halb, Stein am Boden; kein Tropfen geht verloren', () => {
  const g = bench(), { Rig: R, t } = g; R.load('leer'); R.fill(0, .5, 1, 1, 1); const U = R.U, n = t.n, y = R.h * .4, q = { kiste: R.put('kiste', 60, y, U), ball: R.put('ball', 130, y, U), stein: R.put('stein', 200, y, U), brett: R.put('brett', 290, y, U * 2) }; g.run(8);
  const deep = {}; for (const k in q) deep[k] = 0; g.run(2, () => { const s = t.surface(R.w * .5); for (const k in q) deep[k] += (q[k].y - s) / 240; });      // Mitte unter dem Wasserspiegel
  assert.ok(R.h - q.stein.y < U * .6, 'der Stein liegt unten: ' + (R.h - q.stein.y)); for (const k of ['kiste', 'ball', 'brett']) assert.ok(Math.abs(deep[k]) < U * .85, k + ' schwimmt oben: ' + deep[k]); assert.ok(deep.ball < deep.kiste - 3, 'der Ball ist leichter: ' + [deep.ball, deep.kiste]); assert.equal(t.n, n);
  let inside = 0; for (let i = 0; i < t.n; i++) for (const k in q) if (q[k].has(t.x[i], t.y[i], -t.s)) inside++; assert.ok(inside < 4, 'kein Wasser im Holz: ' + inside);
});

test('Geflutet: Holz löst sich vom Boden und steigt auf, auch aus einem Stapel, der Stein bleibt liegen', () => {
  const g = bench(), { Rig: R, t } = g, U = R.U; R.load('leer'); const L = [R.put('kiste', 100, R.h - U / 2 - 1, U), R.put('kiste', 250, R.h - U / 2 - 1, U), R.put('kiste', 250, R.h - U * 1.5 - 2, U)], s = R.put('stein', 320, R.h - 20, U); g.run(1); for (const b of L) assert.ok(b.y > R.h - U * 2); R.fill(0, .6, 1, 1, 1); g.run(6);
  for (const b of L) assert.ok(b.y < t.surface(180) + U, 'oben: ' + [b.y, t.surface(180)]); assert.ok(R.h - s.y < U * .6, 'der Stein nicht');
});
