'use strict';
// 3D-Spielplatz: Kamera, Finger, Tasten, Leisten, Tutorial, Link
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const open = (o = {}) => { const g = start({ width: 1280, height: 800, ...o }); g.stop(); const { T } = g; let shots = 0; T.Look3.init = () => true; T.Look3.size = () => {}; T.Look3.draw = () => { shots++; }; T.Yard.h = 1.5; T.Yard.fences = 1; if (!o.teach) T.Store.data.taught.push('yard'); T.Screens.go('yard'); T.Screens.reveal(); return { ...g, Y: T.Yard, get shots() { return shots; }, run: s => { for (let i = 0; i < s * 60; i++) { T.Pace.level = 2; g.T.Yard.last = 0; T.advance(1 / 60); } } }; };
const ev = (id, x, y, more = {}) => ({ pointerId: id, clientX: x, clientY: y, pointerType: 'mouse', button: 0, ...more }), mul = (m, v) => [0, 1, 2, 3].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i] * v[3]);

test('Kamera: Der Strahl durch einen Bildpunkt trifft genau dort wieder auf, auch hochkant', () => {
  for (const [w, h] of [[1280, 800], [375, 760], [812, 375]]) { const g = open({ width: w, height: h }), { Y } = g; for (const k of ['ecke', 'vorne', 'oben', 'tief']) { Y.stand(k, true); const cam = Y.eye(); for (const [x, y] of [[.5, .5], [.1, .3], [.9, .8]]) {
    const [o, d] = Y.ray(x * w, y * h), p = mul(cam.proj, mul(cam.view, [...o.map((v, i) => v + d[i] * 30), 1])); assert.ok(Math.abs((p[0] / p[3] + 1) / 2 - x) < 1e-6 && Math.abs((1 - p[1] / p[3]) / 2 - y) < 1e-6, k); const q = mul(cam.back, [p[0] / p[3], p[1] / p[3], p[2] / p[3], 1]); o.forEach((v, i) => assert.ok(Math.abs(q[i] / q[3] - v - d[i] * 30) < 1e-3, 'zurück in die Welt')); } } }
});

test('Fliegen mit Tasten, Steuerkreuz und Mausrad, umsehen mit rechts, und nie aus der Halle hinaus', () => {
  const g = open(), { Y } = g, key = (code, on) => Y.key({ code, preventDefault() {} }, on); g.run(.2); assert.ok(Y.tour, 'Rundflug zum Empfang'); Y.stand('vorne', true); const z = Y.cam.z; key('KeyW', true); g.run(1); key('KeyW', false); assert.ok(Y.cam.z < z - 12, 'vorwärts'); assert.equal(Y.tour, false); g.run(1);
  const y = Y.cam.y; key('KeyE', true); g.run(.5); key('KeyE', false); assert.ok(Y.cam.y > y + 5); const x = Y.cam.x; Y.stick = [1, 0]; g.run(.5); Y.stick = [0, 0]; assert.ok(Y.cam.x > x + 4, 'Steuerkreuz'); g.run(1);
  const yaw = Y.cam.yaw; Y.down(ev(1, 600, 300, { button: 2 })); Y.move(ev(1, 700, 300)); assert.ok(Y.cam.yaw > yaw + .2); Y.up(ev(1)); Y.stand('vorne', true); const d = Y.cam.z; Y.wheel({ deltaY: -100 }); assert.ok(Y.cam.z < d); for (let i = 0; i < 400; i++) Y.wheel({ deltaY: 200 }); assert.ok(Y.cam.z <= 99); key('KeyS', true); g.run(3); assert.ok(Y.cam.y >= .8); key('KeyS', false);
});

test('Hand, Rohr, Strahl, Dinge und Weg wirken in der Welt; zwei Finger bewegen die Kamera', () => {
  const g = open(), { Y } = g; g.el('yd-clear').onclick(); Y.load('leer'); Y.stand('vorne', true); g.run(.2); g.el('yd-thing').onclick(); Y.thing = 'kiste'; Y.down(ev(1, 640, 500)); g.run(.3); assert.ok(Y.s.held, 'neue Kiste hängt an der Hand'); Y.move(ev(1, 640, 300)); g.run(.8); const b = () => [...Y.s.bodies].slice(4, 7); assert.ok(b()[1] > 6, 'gehoben ' + b()[1]); Y.up(ev(1)); g.run(1.5); assert.ok(b()[1] < 2.6); assert.equal(Y.s.count, 1);
  g.el('yd-pour').onclick(); Y.down(ev(1, 500, 500)); g.run(.6); assert.ok(Y.s.jet); Y.up(ev(1)); g.run(.1); const n = Y.s.n; assert.ok(n > 20 && !Y.s.jet); g.el('yd-hose').onclick(); Y.down(ev(1, 640, 400)); g.run(.5); Y.up(ev(1)); g.run(.1); assert.ok(Y.s.n > n);
  g.el('yd-rub').onclick(); const c = Y.eye(), p = mul(c.proj, mul(c.view, [...b(), 1])); Y.down(ev(1, (p[0] / p[3] + 1) * 640, (1 - p[1] / p[3]) * 400)); Y.up(ev(1)); g.run(.1); assert.equal(Y.s.count, 0);
  const t = { pointerType: 'touch' }, z = Y.cam.z; g.el('yd-hand').onclick(); Y.down(ev(1, 600, 200, t)); Y.down(ev(2, 700, 200, t)); Y.move(ev(2, 900, 200, t)); assert.ok(Y.cam.z < z - 5, 'näher heran'); Y.up(ev(1)); Y.up(ev(2)); assert.equal(Y.fingers.size, 0);
});

test('Anhalten, Zeitlupe, Schritt; Szenen wechseln; beim Verlassen ruht alles', () => {
  const g = open(), { Y } = g, { Screens } = g.T; g.run(.5); assert.equal(Y.s.scene, 'damm'); g.el('ydPause').onclick(); g.run(.2); const a = Y.s.steps; g.run(.5); assert.equal(Y.s.steps, a); g.el('ydStep').onclick(); g.run(.1); assert.equal(Y.s.steps, a + 1); g.el('ydPause').onclick(); g.el('ydSlow').onclick(); const t = Y.s.time; g.run(1); assert.ok(Y.s.time - t < .4, 'Zeitlupe'); g.el('ydSlow').onclick();
  for (const id of Object.keys(g.T.World3.SCENES)) { Y.load(id); g.run(.1); assert.equal(Y.s.scene, id); } const n = g.shots; assert.ok(n > 60); Screens.back(); Screens.reveal(); assert.equal(Y.open, false); g.run(.5); assert.ok(g.shots <= n + 1);
});

test('Wird es zu langsam, rechnet die nächste Szene gröber, ohne die laufende zu zerstören', () => { const g = open(), { Y } = g; Y.h = 1; Y.load('leer'); g.run(.2); Y.poked = true; Y.heavy = 200; Y.got({ ...Y.s, ms: 30, hits: [] }); assert.equal(Y.next, 1.2); assert.equal(Y.h, 1, 'läuft weiter'); assert.equal(Y.s.scene, 'leer'); Y.load('leer'); assert.equal(Y.h, 1.2); });

test('Ohne Grafikkarte geht es höflich zurück; Labor-Knopf und Link führen hin; das Tutorial zeigt sich einmal', () => {
  const g = start(); g.stop(); g.T.Screens.go('yard'); g.T.Screens.reveal(); assert.equal(g.T.Yard.open, false); assert.equal(g.T.Screens.now, 'menu'); assert.match(g.el('toast').textContent, /3D/);
  const h = open(); h.T.Screens.back(); h.T.Screens.go('rig'); h.T.Screens.reveal(); h.T.Rig.load('oel'); h.el('dim3').onclick(); assert.equal(h.T.Screens.now, 'yard'); h.run(.1); assert.equal(h.Y.s.scene, 'oel', 'dieselbe Szene');
  const k = open({ teach: true }); k.run(1); assert.equal(k.T.Coach.id, 'yard'); assert.match(k.el('coText').textContent, /Willkommen in 3D/); k.Y.look(200, 0); k.run(.2); const say = k.el('coText').textContent; assert.doesNotMatch(say, /Willkommen/); k.Y.flown = 20; k.run(.2); assert.match(k.el('coText').textContent, /pack etwas/); k.el('coNext').onclick(); k.run(.2); assert.ok(k.T.Store.data.taught.includes('yard'));
});

test('Bausteine für die Grafikkarte: kein Kommentar verschluckt die nächste Zeile, jede Klammer geht zu', () => {
  const g = start(); g.stop(); const L = g.T.Look3; for (const k of ['CAM', 'LIT', 'BODYV', 'BODYF', 'FLOORF', 'AIR', 'ENVF', 'SKYF', 'DUSKF', 'NEARF', 'NOOKF', 'EASEF', 'LEANF', 'DROP', 'SKINV', 'SKINF', 'EVEN', 'MISTV', 'MISTF', 'TONEV', 'TONEF', 'MIX', 'BALLV', 'BALLF', 'PANEV', 'PANEF', 'LAST']) { const s = L[k].replace(/\/\/.*$/gm, ''); for (const [a, b] of ['{}', '()', '[]']) assert.equal(s.split(a).length, s.split(b).length, k + ' ' + a + b); }
});

test('Die 3D-Welt und die Lösungssuche rechnen wirklich im Hintergrund, wenn der Browser das kann', () => {
  const da = []; class W { constructor(url) { this.url = url; this.post = []; da.push(this); } postMessage(m) { this.post.push(m); } terminate() { this.weg = true; } } const g = start({ worker: W }), { Yard } = g.T; g.stop(); const vor = da.length; assert.ok(vor >= 1, 'Lösungssuche'); assert.ok(da.every(w => !w.weg && /^blob:/.test(w.url))); Yard.link = null; Yard.wire(); assert.equal(da.length, vor + 1); Yard.tell('load', 'damm'); assert.deepEqual(da[vor].post, [{ a: 'load', v: ['damm'] }]);
});

test('Wo das Kopieren von der Grafikkarte teuer ist, wird nur der nasse Ausschnitt geholt', () => {
  const g = start(), { Gpu, Dye } = g.T; g.stop(); const war = { gl: Gpu.gl, cv: Gpu.cv, slow: Gpu.slow }; let sicht = null; Gpu.gl = { bindFramebuffer() {}, viewport: (...a) => { sicht = a; } }; Gpu.cv = { width: 16, height: 16 };
  Gpu.slow = false; let a = Gpu.area(1000, 700, 100, 500, 300, 150); assert.deepEqual([Gpu.cv.width, Gpu.cv.height, sicht, a.from.slice(1), a.off], [1000, 700, [0, 0, 1000, 700], [100, 500, 300, 150], [0, 0]]);
  Gpu.slow = true; a = Gpu.area(1000, 700, 100, 500, 300, 150); assert.deepEqual([Gpu.cv.width, Gpu.cv.height, sicht, a.from.slice(1), a.off], [320, 160, [-100, -50, 1000, 700], [0, 10, 300, 150], [100, 50]]); Object.assign(Gpu, war);
  const nass = t => Dye.prototype.wet.call({ t: { X: 10, Y: 20, w: 400, h: 200, s: 5, ...t } }, 800, 400); assert.deepEqual(nass({ n: 0, x: [], y: [] }), [0, 0, 0, 0]); const [x, y, w, h] = nass({ n: 2, x: [110, 210], y: [170, 219] }); assert.deepEqual([x, y, w, h], [168, 268, 264, 132], 'mit Rand für die Haut, aber nie über das Becken hinaus');
});

test('Schalter 2D | 3D: nimmt die Szene mit, Zurück führt ins Menü statt im Kreis, und wer nur kurz hinüberschaut, verliert nichts', () => {
  const g = open(), { Screens, Rig, Dims, World3 } = g.T, { Y } = g; const on = {}; for (const k of ['dim2', 'dim3']) g.el(k).setAttribute = (n, v) => { on[k] = v; }; g.run(.3); assert.equal(Y.s.scene, 'damm'); const depth = Screens.stack.length;
  g.el('dim2').onclick(); assert.equal(Screens.now, 'rig'); assert.equal(Screens.seen, 'rig', 'ohne Vorhang'); assert.ok(Rig.open && !Y.open); assert.equal(Rig.scene, 'damm', 'Dammbruch bleibt Dammbruch'); assert.deepEqual(on, { dim2: 'true', dim3: 'false' }); assert.equal(Screens.stack.length, depth, 'kein neuer Schritt im Verlauf');
  Rig.load('honig'); Rig.time = 77; g.el('dim3').onclick(); g.run(.1); assert.equal(Y.s.scene, 'oel', 'Honig gibt es in 3D nicht, Öl ist am ähnlichsten'); g.el('dim2').onclick(); assert.equal(Rig.scene, 'honig'); assert.ok(Rig.time >= 77, 'alles steht noch da'); g.el('dim3').onclick(); const t = Y.s.time; g.run(.2); assert.equal(Y.s.scene, 'oel'); assert.ok(Y.s.time > t, 'läuft weiter, statt neu anzufangen');
  Y.load('hafen'); Y.slow = true; g.run(.1); g.el('dim2').onclick(); assert.equal(Rig.scene, 'gut'); assert.ok(Rig.slow, 'die Zeitlupe bleibt an'); g.el('dim2').onclick(); assert.equal(Screens.now, 'rig', 'noch einmal tippen tut nichts');
  for (let i = 0; i < 5; i++) g.el(i % 2 ? 'dim2' : 'dim3').onclick(); assert.equal(Screens.now, 'yard'); assert.equal(Screens.stack.length, depth); g.el('ydBack').onclick(); Screens.reveal(); assert.equal(Screens.now, 'menu', 'einmal Zurück genügt'); assert.ok(!Y.open && !Rig.open);
  for (const id of Object.keys(g.T.RIG_SCENES)) assert.ok(World3.SCENES[Dims.twin('yard', id)], id); for (const id of Object.keys(World3.SCENES)) assert.ok(g.T.RIG_SCENES[Dims.twin('rig', id)], id); for (const id in Dims.yard) assert.ok(g.T.RIG_SCENES[id] && Dims.twin('yard', id) !== 'leer', id);
});

test('Schalter aus der Spielauswahl und über die Links: Zurück führt dorthin, wo man vorher war; ohne Grafikkarte bleibt 2D stehen', () => {
  const g = open(), { Screens, Rig } = g.T; Screens.back(); Screens.reveal(); Screens.go('modes'); Screens.reveal(); g.el('gaRig').onclick(); Screens.reveal(); assert.equal(Screens.now, 'rig'); g.el('dim3').onclick(); assert.equal(Screens.now, 'yard'); Screens.back(); Screens.reveal(); assert.equal(Screens.now, 'modes');
  for (const [hash, name, other] of [['#labor', 'rig', 'dim3'], ['#3d', 'yard', 'dim2']]) { const l = start({ width: 390, height: 844, location: { hash, pathname: '/platsch/', search: '' } }); l.stop(); assert.equal(l.T.Screens.now, name); l.T.Look3.init = () => true; l.T.Look3.draw = l.T.Look3.size = l.T.Look3.pace = () => {}; l.T.Screens.reveal(); l.el(other).onclick(); assert.notEqual(l.T.Screens.now, name); l.T.Screens.back(); l.T.Screens.reveal(); assert.equal(l.T.Screens.now, 'menu'); }
  const n = start(); n.stop(); n.T.Screens.go('rig'); n.T.Screens.reveal(); n.T.Rig.load('turm'); n.el('dim3').onclick(); assert.equal(n.T.Screens.now, 'rig'); assert.equal(n.T.Rig.scene, 'turm'); assert.ok(n.T.Rig.open); assert.match(n.el('toast').textContent, /2D geht alles/);
});
