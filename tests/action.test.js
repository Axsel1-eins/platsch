// Wucht und Autos in der Engine: Geschosse, Zerbrechen, Laser, Explosionen, Gelenke mit Motor, Federn, Brücken
const test = require('node:test'), assert = require('node:assert'), { World } = require('../engine/platsch-engine.js');
const run = (w, s) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60); }, dry = (o = {}) => new World(null, { width: 900, height: 500, liquid: false, breakable: true, sky: true, ...o });

test('Ohne Flüssigkeit: Turm steht still, Befehle für Wasser werden verständlich abgelehnt', () => {
  const w = dry(), all = []; for (let i = 0; i < 6; i++) all.push(w.add('box', 450, 475 - i * 50, 50)); run(w, 3); for (const [i, b] of all.entries()) assert.ok(Math.abs(b.x - 450) < 3 && Math.abs(b.y - (475 - i * 50)) < 5, 'Kiste ' + i + ' bei ' + b.x + ', ' + b.y); assert.equal(w.count, 0); assert.throws(() => w.fill(0, 0, 9, 9), /liquid: false/); assert.equal(w.temperature(5, 5), null);
});
test('Schnelle Kugel fliegt nicht durch eine dünne Wand und zerbricht Glas', () => {
  const w = dry(), wall = w.add('post', 500, 420, 8, { height: 160, fixed: true }), b = w.shoot('ball', 100, 430, 0, 4000, { size: 16 }); let far = 0; for (let i = 0; i < 60; i++) { w.step(1 / 60); far = Math.max(far, b.x); } assert.ok(far < 505, 'bleibt davor: ' + far); w.remove(wall); const had = []; w.on('break', q => had.push(q.kind)); w.add('glass', 500, 440, 14, { height: 120 }); run(w, .5); w.shoot('ball', 100, 430, 0, 1800, { size: 24 }); run(w, 1); assert.ok(had.includes('glas'), 'Scherben'); assert.ok(w.crew.list.length > 4);
});
test('Explosion schiebt und zündet Fässer weiter; eine Mauer gibt Deckung; fixed bleibt, wo es ist', () => {
  const w = dry(), rock = w.add('stone', 200, 440, 40, { height: 120, fixed: true }), hid = w.add('stone', 140, 480, 40, { tough: 1e9 }), open = w.add('stone', 460, 480, 40, { tough: 1e9 }); run(w, .4); w.blast(300, 470, { r: 260 }); assert.ok(-hid.vx < open.vx * .6, 'hinter der Mauer weniger: ' + -hid.vx + ' gegen ' + open.vx); const box = w.add('box', 460, 380, 40, { tough: 1e9 }); run(w, .6); const x = box.x; w.blast(box.x - 60, box.y, { r: 200 }); run(w, .5); assert.ok(box.x > x + 60, 'fliegt weg: ' + (box.x - x)); assert.equal(rock.x, 200);
  const q = dry(); let n = 0; q.on('blast', () => n++); for (let i = 0; i < 4; i++) q.add('barrel', 300 + i * 70, 470, 40); run(q, .3); q.blast(260, 470, { r: 120 }); run(q, 1.5); assert.ok(n >= 5, 'Kette: ' + n);
});
test('Rakete fliegt gerade und explodiert beim Aufprall, Bombe nach ihrer Zeit', () => {
  const w = dry(); let at = null; w.on('blast', q => { at = [q.x, q.y, w.time]; }); w.add('post', 760, 380, 30, { height: 240, fixed: true }); w.shoot('rocket', 60, 360, 0, 600, { size: 20 }); run(w, 2); assert.ok(at && at[0] > 700 && Math.abs(at[1] - 360) < 14, 'getroffen: ' + at); at = null; const t = w.time; w.shoot('bomb', 200, 470, 0, 0, { fuse: 1 }); run(w, 1.6); assert.ok(at && Math.abs(at[2] - t - 1) < .1, 'nach einer Sekunde');
});
test('Laser teilt Kiste und Seil, schwarzes Loch zieht an', () => {
  const w = dry(), b = w.add('box', 300, 460, 80), hang = w.add('iron', 600, 200, 30); w.rope(hang, [600, 40]); run(w, .5); const m = b.m, n = w.cut(240, 460, 360, 465); assert.ok(n >= 1); run(w, .1); const parts = w.crew.list.filter(q => q.kind === 'kiste'); assert.equal(parts.length, 2); assert.ok(Math.abs(parts.reduce((s, q) => s + q.m, 0) / m - 1) < .02, 'nichts geht verloren'); const y = hang.y; w.cut(560, 110, 640, 110); run(w, .5); assert.ok(hang.y > y + 60, 'fällt');
  const q = dry(), all = [0, 1, 2, 3].map(i => q.add('box', 330 + i * 80, 480, 36)); run(q, .2); q.hole(450, 300, { r: 320, power: 3000, time: 2 }); run(q, 1.4); assert.ok(all.filter(b => Math.hypot(b.x - 450, b.y - 300) < 110).length >= 3, 'schwebt am Loch');
});
test('Motor, Feder, Hängebrücke', () => {
  const w = dry(), wheel = w.add('plank', 200, 200, 120); w.pin(null, wheel, 200, 200, { motor: 4 }); run(w, 2); assert.ok(Math.abs(wheel.w - 4) < .3, 'dreht mit ' + wheel.w); const b = w.add('box', 450, 150, 40); w.spring([450, 60], b, { length: 80 }); run(w, 6); assert.ok(b.y > 140 && b.y < 330 && Math.abs(b.vy) < 25, 'kommt zur Ruhe: ' + b.y); w.bridge([560, 250], [860, 250], { slack: 1.05 }); const c = w.add('box', 710, 200, 40); run(w, 4); assert.ok(c.y > 215 && c.y < 330, 'liegt auf der Brücke: ' + c.y);
});
test('Auto fährt über Hügel, bremst, fährt rückwärts und bleibt in der Luft steuerbar', () => {
  const w = new World(null, { width: 900, height: 500, liquid: false, sky: true }), p = []; for (let x = 0; x <= 6000; x += 40) p.push([x, 400 - 60 * Math.sin(x / 260) ** 2]); w.ground(p); const c = w.car(120, 330); run(w, .6); assert.equal(c.ground, 2, 'steht auf beiden Rädern'); c.gas = 1; run(w, 4); assert.ok(c.x > 1800 && !c.roof, 'kommt weiter als das Bild breit ist: ' + c.x); c.gas = 0; const far = c.x; run(w, 6); const v = Math.abs(c.speed); assert.ok(v < 260, 'rollt aus: ' + v); c.gas = -1; run(w, 3); assert.ok(c.speed < -40, 'rückwärts: ' + c.speed); assert.ok(c.x > far - 2500); c.move(1000, 0); c.lean = 1; const a = c.body.a; run(w, .4); assert.ok(c.body.a > a + .4, 'neigt sich in der Luft'); w.remove(c); assert.equal(w.crew.list.length, 0);
});
test('Zeichnet Autos, Geschosse, Scherben und Loch ohne Fehler', () => {
  const calls = {}, ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { calls[k] = (calls[k] || 0) + 1; return /Gradient|Pattern/.test(k) ? { addColorStop() {} } : undefined; }, set: (o, k, v) => (o[k] = v, true) }), had = global.Path2D; global.Path2D = class { moveTo() {} lineTo() {} closePath() {} arc() {} }; try {
    const w = dry(); w.car(200, 440); w.add('glass', 500, 440, 14, { height: 120 }); w.add('barrel', 600, 470, 40); w.add('can', 660, 480, 26); w.spring([450, 60], w.add('box', 450, 150, 40)); w.shoot('ball', 300, 430, 0, 1800); w.shoot('rocket', 300, 330, 0, 600); w.hole(700, 200); w.cut(430, 100, 470, 300); for (let i = 0; i < 60; i++) { w.step(1 / 60); w.draw(ctx); } assert.ok(calls.fill > 500);
  } finally { global.Path2D = had; }
});
test('Anderer Monitor: Das eigene Canvas passt sich beim nächsten Bild an die Punktdichte an', () => {
  const alt = globalThis.devicePixelRatio, c = new Proxy({}, { get: (o, k) => k in o ? o[k] : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : () => {}, set: (o, k, v) => { o[k] = v; return true; } }), cv = { width: 0, height: 0, clientWidth: 400, clientHeight: 300, getContext: () => c }; try { globalThis.devicePixelRatio = 1; const w = new World(cv, { liquid: false }); assert.deepEqual([cv.width, cv.height], [400, 300]); globalThis.devicePixelRatio = 1.5; w.draw(); assert.deepEqual([cv.width, cv.height], [600, 450]); } finally { globalThis.devicePixelRatio = alt; }
});
test('Jeder Körper lässt sich zerschneiden und sprengen, auch die Stücke noch einmal, und wird danach fehlerfrei gezeichnet', () => {
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : () => /Gradient|Pattern/.test(k) ? { addColorStop() {} } : undefined, set: (o, k, v) => (o[k] = v, true) }), had = global.Path2D; global.Path2D = class { moveTo() {} lineTo() {} closePath() {} arc() {} }; try {
    for (const k of ['box', 'stone', 'ball', 'iron', 'plank', 'boat', 'ice', 'glass', 'barrel', 'can', 'post', 'bomb']) for (const wie of ['cut', 'blast']) { const w = dry(); w.add(k, 450, 400, k === 'boat' ? 240 : 80, { tough: 5 }); let mehr = 0; const vor = w.crew.count; for (let r = 0; r < 3; r++) { if (wie === 'cut') w.cut(300, 380 + r * 30, 600, 470 - r * 30); else w.blast(430, 470, { r: 200, power: 2 }); for (let i = 0; i < 25; i++) { w.step(1 / 60); w.draw(ctx); mehr = Math.max(mehr, w.crew.count); } } if (k === 'boat') assert.ok(mehr > vor, 'das Boot zerbricht: ' + wie); }
  } finally { global.Path2D = had; }
});

test('Oberflächen ohne Webseite: im Worker aus OffscreenCanvas, sonst schlichte Körper; beides ohne Fehler', () => {
  const kinds = ['box', 'stone', 'ball', 'iron', 'plank', 'boat', 'ice'], had = [global.Path2D, global.OffscreenCanvas], fake = calls => new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { calls[k] = (calls[k] || 0) + 1; return /Gradient|Pattern/.test(k) ? { addColorStop() {} } : k === 'createImageData' ? { data: new Uint8ClampedArray(a[0] * a[1] * 4) } : undefined; }, set: (o, k, v) => (o[k] = v, true) }); global.Path2D = class { moveTo() {} lineTo() {} closePath() {} arc() {} }; try {
    const draw = () => { const calls = {}, w = dry(); kinds.forEach((k, i) => w.add(k, 100 + i * 110, 300, k === 'boat' ? 120 : 50)); w.step(1 / 60); w.draw(fake(calls)); return calls; };
    assert.equal(typeof document, 'undefined'); global.OffscreenCanvas = undefined; const plain = draw(); assert.ok(!plain.drawImage && plain.fill > kinds.length, 'schlicht, aber alle da'); let made = 0; global.OffscreenCanvas = class { constructor(w, h) { made++; this.width = w; this.height = h; } getContext() { return fake({}); } }; const full = draw(); assert.ok(made > 4 && full.drawImage > kinds.length - 2, 'mit Maserung: ' + made + ' / ' + full.drawImage);
  } finally { [global.Path2D, global.OffscreenCanvas] = had; }
});
