// Die Physik zum Mitnehmen: engine/platsch-engine.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const Platsch = require('../engine/platsch-engine.js'), { World } = Platsch, pool = (o = {}) => { const w = new World(null, { width: 600, height: 400, detail: .6, ...o }); w.fill(0, 220, 600, 400, 'water'); return w; }, run = (w, s) => { for (let i = 0; i < s * 60; i++) w.step(); return w; };
const fine = w => { const t = w.tank; for (let i = 0; i < t.n; i++) if (!(t.x[i] >= 0 && t.x[i] <= w.width && t.y[i] >= -1 && t.y[i] <= w.height + 1)) return false; return true; };

test('Holz schwimmt, Eisen sinkt, Pudding schwimmt, und das Wasser bleibt vollzählig', () => {
  const w = pool(), n = w.count, box = w.add('box', 150, 80, 50), iron = w.add('iron', 330, 80, 36), jelly = w.add('pudding', 480, 80, 80); run(w, 5); assert.equal(w.count, n + jelly.n0); assert.ok(box.y < 260 && box.y > 150, 'Kiste ' + box.y); assert.ok(iron.y > 360, 'Eisen ' + iron.y); assert.ok(jelly.Y < 320, 'Pudding ' + jelly.Y); assert.ok(Math.abs(w.level(250) - 200) < 30, 'Spiegel ' + w.level(250)); assert.ok(fine(w));
});

test('Hahn, Wand, Herdplatte, Seil und Entfernen', () => {
  const w = pool(), tap = w.tap(100, 40, '#ff3355'), n = w.count; run(w, .5); assert.ok(w.count > n + 20); tap.on = false; const m = w.count; run(w, .3); assert.equal(w.count, m); tap.on = true; tap.what = 'oil'; run(w, .3); assert.ok([...w.tank.oil.subarray(0, w.count)].some(v => v === 1)); w.remove(tap); assert.equal(w.taps.length, 0);
  const wall = w.wall([300, 120], [500, 120]), ball = w.add('ball', 400, 60, 30); run(w, 1.5); assert.ok(ball.y < 115, 'liegt auf der Wand: ' + ball.y); w.remove(wall); run(w, 1); assert.ok(ball.y > 130, 'fällt danach'); w.remove(ball); assert.equal(w.crew.list.length, 0);
  const plate = w.stove(0, 600, 400, 200); run(w, 2); assert.ok(w.temperature(300, 380) > 35, 'warm: ' + w.temperature(300, 380)); w.remove(plate); assert.equal(w.temperature(300, 10), null); const a = w.add('box', 300, 60, 40); w.rope(a, [300, 5]); run(w, 1.5); assert.ok(a.y < 90, 'hängt am Seil: ' + a.y); assert.ok(fine(w)); w.clear(); assert.equal(w.count + w.crew.list.length + w.taps.length + w.walls.length, 0);
});

test('Alle Stoffe und Körper laufen; Falsches wird verständlich abgelehnt; Schwerkraft und Größe ändern', () => {
  for (const s of [...Platsch.materials, '#12ab34']) { const w = new World(null, { width: 300, height: 300, detail: .4 }); w.fill(60, 60, 240, 240, s); assert.ok(w.count > 100, s); run(w, .6); assert.ok(fine(w), s); }
  const w = pool(); for (const k of Platsch.bodies) assert.ok(w.add(k, 80 + Math.random() * 440, 80, 44), k); run(w, 1); assert.ok(fine(w)); assert.throws(() => w.add('auto', 1, 1), /Unbekannter Körper: auto.*box/); assert.throws(() => w.fill(0, 0, 9, 9, 'saft'), /Unbekannter Stoff: saft.*water/); assert.throws(() => w.tap(0, 0, 'rot'), /Unbekannter Stoff/);
  w.clear(); w.fill(0, 220, 600, 400); w.gravity = [0, -1000]; run(w, 2.5); let up = 0; for (let i = 0; i < w.count; i++) if (w.tank.y[i] < 230) up++; assert.ok(up > w.count * .9, 'fließt nach oben: ' + up); w.resize(400, 500); assert.equal(w.width, 400); assert.ok(w.count > 100); w.gravity = [0, 1000]; run(w, .5); assert.ok(fine(w));
});

test('Zeichnet alles, was es gibt, ohne dass ein Helfer aus dem Spiel fehlt', () => {
  const calls = {}, ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { calls[k] = (calls[k] || 0) + 1; return /Gradient|Pattern/.test(k) ? { addColorStop() {} } : k === 'createImageData' ? { data: new Uint8ClampedArray(a[0] * a[1] * 4) } : k === 'measureText' ? { width: 9 } : undefined; }, set: (o, k, v) => (o[k] = v, true) }), sheet = () => ({ width: 0, height: 0, style: {}, getContext: k => k === '2d' ? ctx : null, addEventListener() {} });
  const had = global.document; global.document = { createElement: sheet }; try {
    const w = pool(); for (const k of Platsch.bodies) w.add(k, 80 + Math.random() * 440, 80, 44); w.rope(w.add('ball', 200, 60, 20), [200, 5]); w.wall([20, 100], [90, 130]); w.tap(300, 30, 'honey'); w.stove(0, 200, 400); w.fill(500, 150, 590, 200, 'lava'); w.fill(20, 40, 80, 90, 'sand'); for (let i = 0; i < 90; i++) { w.step(); if (i % 6 === 0) { w.bubble(300, 380); w.draw(ctx); } } assert.ok(calls.stroke > 20 && calls.fill > 100 && calls.drawImage > 5, JSON.stringify(calls)); assert.ok(w.tank.mist.length + w.tank.airs.length + w.tank.rocks.length > 0, 'auch Dampf, Blasen oder Stein');
  } finally { global.document = had; }
});

test('Datei, Anleitung und Beispiel passen zusammen', () => {
  const read = f => fs.readFileSync(path.join(root, 'engine', f), 'utf8'), code = read('platsch-engine.js'), guide = read('README.md'), page = read('index.html'), w = new World(null, { width: 200, height: 200, detail: .2 }); assert.ok(code.length < 260e3, 'bleibt klein'); const terms = read('LICENSE.md'); assert.ok(/^Required Notice: Copyright 2026 Axsel1-eins/.test(terms) && /# PolyForm Noncommercial License 1\.0\.0/.test(terms)); for (const s of [terms.split(/\r?\n/)[0], 'https://polyformproject.org/licenses/noncommercial/1.0.0']) assert.ok(code.slice(0, 900).includes(s), 'der Hinweis steht am Anfang'); assert.ok(!/MIT License/.test(code + terms + guide)); assert.ok(!/Screens|Store\.|Wallet/.test(code), 'nichts vom Spiel darin'); assert.ok(code.includes(fs.readFileSync(path.join(root, 'src', 'pudding.js'), 'utf8').replace(/\r/g, '').trimEnd()), 'aus den heutigen Quellen gebaut');
  for (const [, name] of [...guide.matchAll(/^\| `([a-z]+)\(/gm), ...guide.matchAll(/world\.([a-z]+)\(/g), ...page.matchAll(/world\.([a-z]+)\(/g)]) assert.equal(typeof w[name], 'function', name + ' gibt es'); for (const k of [...Platsch.materials, ...Platsch.bodies]) assert.ok(guide.includes('`' + k + '`'), k + ' steht in der Anleitung');
});

test('Ältere Browser ohne runde Rechtecke bekommen einen Ersatz', () => {
  const kopf = require('fs').readFileSync(require('path').join(__dirname, '../src/bodies.js'), 'utf8'), m = kopf.match(/if \(typeof CanvasRenderingContext2D[\s\S]*?\n\};\n/); assert.ok(m); class C { constructor() { this.l = []; } moveTo(x, y) { this.l.push(['m', x, y]); } arcTo(...a) { this.l.push(['a', ...a]); } closePath() { this.l.push(['z']); } } new Function('CanvasRenderingContext2D', m[0])(C);
  const ecken = r => { const c = new C(); c.roundRect(10, 20, 100, 40, r); assert.deepEqual([c.l.length, c.l[0], c.l[5]], [6, ['m', 10 + c.l[4][5], 20], ['z']]); return [c.l[4], c.l[1], c.l[2], c.l[3]].map(q => q[5]); }; assert.deepEqual(ecken(6), [6, 6, 6, 6]); assert.deepEqual(ecken(99), [20, 20, 20, 20]); assert.deepEqual(ecken([1, 2, 3, 4]), [1, 2, 3, 4]); assert.deepEqual(ecken([5, 7]), [5, 7, 5, 7]); assert.deepEqual(ecken([1, 2, 3]), [1, 2, 3, 2]); assert.deepEqual(ecken(), [0, 0, 0, 0]);
  const eigen = C.prototype.roundRect; new Function('CanvasRenderingContext2D', m[0])(C); assert.equal(C.prototype.roundRect, eigen, 'was es schon gibt, bleibt');
});
