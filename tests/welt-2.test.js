'use strict';
// 3D-Rechenkern: Körper, Auftrieb, Szenen und der Draht zum zweiten Faden
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const g = start(); g.stop(); const T = g.T, { World3 } = T, W3 = World3.World3, { W, D } = World3.SIZE;
const run = (w, s) => { for (let i = 0; i < s * 60; i++) w.tick(1 / 60); };

test('Kisten stapeln sich zu einem Turm, der steht; ein Ball rollt, ein Stein bleibt liegen', () => {
  const w = new W3(1.5); w.load('leer'); const t = [0, 1, 2, 3, 4].map(i => w.put('kiste', W / 2, 2.05 + i * 4.05, D / 2)), ball = w.put('ball', 6, 2, 6), stone = w.put('stein', 34, 3, 18); ball.v[0] = 12; run(w, 4);
  t.forEach((b, i) => { assert.ok(Math.hypot(b.x - W / 2, b.z - D / 2) < .4, 'Kiste ' + i + ' steht'); assert.ok(Math.abs(b.y - 2 - i * 4) < .25); assert.ok(b.R[4] > .995); }); assert.ok(ball.x > 14, 'Ball rollt'); assert.ok(Math.hypot(...stone.v) < .3);
});

test('Schwimmen und Sinken: Holz taucht halb ein, der Ball kaum, der Stein liegt am Boden', () => {
  const w = new W3(1.2); w.load('leer'); w.fill(0, 0, 0, W, 8, D, 5); const box = w.put('kiste', 10, 10, 12), ball = w.put('ball', 22, 10, 12), stone = w.put('stein', 34, 10, 12); run(w, 6); const top = b => w.sea.top(b.x, b.z), foot = b => b.span()[0];
  assert.ok(foot(box) > 1.5 && foot(box) < top(box), 'Kiste schwimmt'); assert.ok(ball.y > top(ball) - .3, 'Ball liegt obenauf'); assert.ok(foot(stone) < .25, 'Stein am Boden: ' + foot(stone).toFixed(2)); assert.ok(box.wet > .2 && box.wet < .9);
});

test('Greifen: anfassen, hochheben, loslassen, löschen; neue Dinge entstehen in der Hand', () => {
  const w = new W3(1.5); w.load('leer'); const b = w.put('kiste', W / 2, 2, D / 2), o = [W / 2, 20, 60], to = y => { const d = [0, y - 20, D / 2 + 2 - 60], l = Math.hypot(...d); return d.map(v => v / l); };
  assert.equal(w.grab(o, [0, 1, 0]), 0); assert.equal(w.grab(o, to(2)), 1); for (let i = 0; i <= 30; i++) { w.aim(o, to(2 + i * .4)); run(w, .05); } run(w, .5); assert.ok(b.y > 9, 'gehoben: ' + b.y.toFixed(1)); assert.ok(w.pack(null, o).held); w.let(); run(w, 1.5); assert.ok(b.y < 2.3, 'gefallen');
  const id = w.make('ente', o, to(4)); assert.ok(id); w.let(); const far = w.make('ball', [W / 2, 14, 70], [.02, -.05, -1]), q = w.crew.list.find(c => c.id === far); assert.ok(q.z > 1 && q.z < D - 1, 'durch das Glas gezeigt: landet im Becken, z ' + q.z.toFixed(1)); w.let(); w.crew.remove(q); assert.equal(w.crew.list.filter(q => q.im).length, 2); assert.equal(w.kill(o, [0, 1, 0]), 0); run(w, 1); const n = w.crew.list.length; assert.equal(w.kill([b.x, 30, b.z], [0, -1, 0]), 1); assert.equal(w.crew.list.length, n - 1); for (let i = 0; i < 90; i++) { w.make('ball', o, to(4)); w.let(); } assert.ok(w.crew.list.length <= 60, 'höchstens 60');
});

test('Jede Szene läuft grob gerechnet ohne Ausreißer', () => {
  for (const id of Object.keys(World3.SCENES)) { const w = new W3(1.5); w.load(id); run(w, 2.5); const s = w.sea; for (let i = 0; i < s.n; i++) assert.ok(s.x[i] >= 0 && s.x[i] <= W && s.y[i] >= 0 && s.y[i] < 31 && s.z[i] >= 0 && s.z[i] <= D, id + ' Teilchen ' + i); for (const b of w.crew.list) assert.ok([b.x, b.y, b.z, ...b.q].every(Number.isFinite), id + ' ' + b.kind); assert.equal(World3.SCENES[id].say.length > 8, true); }
});

test('Der zweite Faden antwortet auf jeden Befehl und liefert Teilchen und Körper gepackt', () => {
  const out = [], tell = World3.serve(m => out.push(m)); tell({ a: 'new', h: 1.5 }); tell({ a: 'load', v: ['regen'] }); tell({ a: 'go', n: 3, dt: 1 / 60, buf: null, cam: [0, 20, 60] }); const m = out.pop();
  assert.equal(m.scene, 'regen'); assert.equal(m.buf.byteLength >= m.n * 24, true); assert.equal(m.bodies.length % 14, 0); assert.equal(m.taps.length, 3); assert.equal(m.steps, 3); const f = new Float32Array(m.buf), u = new Uint8Array(m.buf); let slim = 0; for (let i = 0; i < m.n; i++) { assert.ok(f[i * 6] >= 0 && f[i * 6] <= W); if (u[i * 24 + 23] < 40) slim++; } assert.ok(slim > 100, 'Plättchen an der Oberfläche: ' + slim);
  tell({ a: 'grab', v: [[W / 2, 20, 60], [0, 1, 0]], id: 7 }); assert.deepEqual({ ...out.pop() }, { id: 7, r: 0 }); tell({ a: 'go', n: 0, dt: 1 / 60, buf: m.buf, cam: [W / 2, 1, D / 2] }); const q = out.pop(); assert.equal(q.steps, 3, 'angehalten'); assert.ok(q.dive > 0, 'Kamera im Wasser'); assert.equal(q.buf, m.buf, 'Speicher wird wieder benutzt');
});
