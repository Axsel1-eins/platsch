'use strict';
// Strahlen: Sie ziehen sich im Fallen zu Klumpen zusammen, ohne dass Farbe dazukommt oder verloren geht
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const DT = 1 / 120, g = start({ width: 375, height: 760 }), { Stream } = g.T; g.stop();

test('Strahlen: Unten kommt die Farbe stoßweise an, im Mittel genauso viel wie oben herausläuft', () => {
  for (const [w, v0, y1] of [[5, 300, 700], [12, 300, 560], [22, 280, 760], [38, 320, 900], [9, 420, 60]]) {
    let sum = 0, n = 0, low = 9, high = 0; for (let k = 0; k < 6; k++) { const q = new Stream(100, -14, y1, w, '#ff0000', v0); for (let t = 0; t < 14; t += DT) { q.step(DT); if (!q.landed || t < 3) continue; const p = q.pulse; assert.ok(p >= 0 && p < 8, w + ': ' + p); sum += p; n++; low = Math.min(low, p); high = Math.max(high, p); } }
    assert.ok(Math.abs(sum / n - 1) < .12, 'Breite ' + w + ': im Mittel ' + (sum / n).toFixed(2)); if (y1 > 300) assert.ok(low < .3 && high > 1.8, 'es platscht: ' + low + ' bis ' + high); else assert.ok(low > .5, 'ein kurzer Strahl bleibt glatt: ' + low);
  }
});

test('Strahlen: Klumpen fallen mit der Farbe, sind verschieden, bleiben am Strahl und verschwinden mit ihm', () => {
  const q = new Stream(100, -14, 760, 20, '#ff0000'), sizes = new Set(), was = {}; let most = 0; assert.equal(q.lumps.length, 0);
  for (let t = 0; t < 5; t += DT) { q.step(DT); if (t > 3) q.on = false; const l = q.lumps; most = Math.max(most, l.length); for (const p of l) { assert.ok(Math.abs(p.x - 100) < 20 && p.a > 2 && p.a < 22 && p.b < 40, JSON.stringify(p)); assert.ok(p.y > q.tail - 12 && p.y < q.head + 40, 'zwischen Anfang und Ende'); if (was[p.i]) assert.ok(p.y > was[p.i], 'fällt immer weiter'); was[p.i] = p.y; if (p.y > 400) sizes.add((p.a * p.b / 60).toFixed(0)); } for (let y = q.tail + 1; y < q.head; y += 40) { const [x, h] = q.edge(y); assert.ok(Number.isFinite(x) && h >= 0 && h < 20); } }
  assert.ok(most > 4 && most < 20, most + ' zugleich'); assert.ok(sizes.size > 3, 'verschieden groß'); assert.ok(q.gone); assert.equal(q.lumps.length, 0); const c = g.T.view && g.T.view.ctx; if (c) q.draw(c);
  const bottom = [.3, .9].map(y => new Stream(0, 0, 1000, 20, '#ff0000').edge(1000 * y)); assert.ok(bottom[1][1] < 2.5, 'weiter unten ist nur noch ein Faden dazwischen: ' + bottom[1][1]);
});
