'use strict';
// 3D-Rechenkern: Wasser, Öl und Farbe im Raum
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const g = start(); g.stop(); const T = g.T, { World3 } = T, W3 = World3.World3, { W, D } = World3.SIZE;
const run = (w, s) => { for (let i = 0; i < s * 60; i++) w.tick(1 / 60); };
const mean = a => { let s = 0; for (const v of a) s += v; return s / a.length; };

test('Wasser füllt das Becken eben auf, bleibt darin und verliert kein Teilchen', () => {
  const w = new W3(1.5); w.load('leer'); w.fill(0, 0, 0, W * .4, 12, D, 5); const s = w.sea, n = s.n; assert.ok(n > 1500, n + ' Teilchen'); run(w, 10); const t = [...s.tops].sort((a, b) => a - b), at = p => t[p * (t.length - 1) | 0];
  assert.equal(s.n + s.spill.length, n); const high = mean(s.tops); assert.ok(Math.abs(high - 4.8) < .9, 'Pegel ' + high.toFixed(2)); assert.ok(at(.95) - at(.05) < 3, 'eben: ' + at(.05) + ' bis ' + at(.95));
  for (let i = 0; i < s.n; i++) assert.ok(s.x[i] >= 0 && s.x[i] <= W && s.y[i] >= 0 && s.z[i] >= 0 && s.z[i] <= D);
});

test('Öl steigt durch das Wasser nach oben und bleibt dort', () => {
  const w = new W3(1.5); w.load('leer'); w.fill(0, 0, 0, W, 3, D, 6); w.fill(0, 3, 0, W, 6.4, D, 5); const s = w.sea, of = v => { let q = 0, k = 0; for (let i = 0; i < s.n; i++) if (!!s.oil[i] === v) { q += s.y[i]; k++; } return q / k; };
  assert.ok(of(true) < of(false), 'fängt unten an'); run(w, 7); assert.ok(of(true) > of(false) + 1, 'Öl ' + of(true).toFixed(1) + ', Wasser ' + of(false).toFixed(1));
});

test('Farbe geht nicht verloren, mischt sich mit Wasser, aber nie mit Öl', () => {
  const w = new W3(1.5); w.load('leer'); w.fill(0, 0, 0, W, 4, D, 5); w.fill(W * .3, 6, D * .3, W * .6, 10, D * .7, 1); w.fill(W * .7, 6, D * .3, W * .9, 9, D * .7, 6); const s = w.sea;
  const sum = k => { let q = 0; for (let i = 0; i < s.n; i++) q += s[k][i]; return q; }, before = ['r', 'ye', 'b', 'wat'].map(sum), oil = []; for (let i = 0; i < s.n; i++) if (s.oil[i]) oil.push(s.wat[i]); run(w, 4);
  ['r', 'ye', 'b', 'wat'].map(sum).forEach((v, i) => assert.ok(Math.abs(v - before[i]) < before[i] * .01 + .5, 'Menge ' + i)); let mixed = 0; for (let i = 0; i < s.n; i++) { if (s.oil[i]) assert.equal(s.wat[i], oil[0]); else if (s.wat[i] > .1 && s.wat[i] < .9) mixed++; } assert.ok(mixed > 200, mixed + ' gemischt');
});

test('Über den Rand geschwapptes Wasser ist weg, Rohr und Schlauch füllen nach, „Leeren“ räumt alles ab', () => {
  const w = new W3(1.5); w.load('leer'); w.flow(1, 0, [W / 2, 40, 60], [0, -.6, -.8]); run(w, 1.5); const s = w.sea, a = s.n; assert.ok(a > 80, 'Rohr ' + a); assert.ok(w.jetOn.at); w.flow(2, 2, [W / 2, 12, 60], [0, 0, -1]); run(w, 1); assert.ok(s.n > a + 60, 'Strahl'); w.flow(0); const n = s.n; run(w, .5); assert.equal(s.n + s.spill.length, n);
  let red = 0; for (let i = 0; i < s.n; i++) if (s.r[i] > .5) red++; assert.ok(red > 40, 'rot ' + red); w.dry(); assert.equal(s.n, 0); run(w, .1);
});
