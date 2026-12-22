'use strict';
// Körper im Labor: Rad, Wippe, Brücke, Werkzeug
const test = require('node:test'), assert = require('node:assert');
const bench = require('./rig');
const at = (R, x, y) => ({ clientX: R.x + x, clientY: R.y + y });

test('Das Wasser dreht das Rad von allein, und die Wippe kippt hin und her', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = bench(w, h), { Rig: R } = g; R.load('rad'); g.run(5); const q = R.crew.list[0], a = q.a, x = q.x; g.run(4); assert.ok((q.a - a) / 4 > 1, 'Umdrehung je Sekunde: ' + (q.a - a) / 4); assert.ok(Math.abs(q.x - x) < 1, 'die Achse hält');
    R.load('wippe'); const s = R.crew.list[0]; let side = 0, turns = 0; g.run(22, () => { const z = s.a > .1 ? 1 : s.a < -.1 ? -1 : side; if (z !== side) { side = z; turns++; } }); assert.ok(turns >= 3, 'gekippt: ' + turns); assert.ok(Math.abs(s.a) < .6, 'schlägt nicht über');
  }
});

test('Die Hängebrücke trägt zwei Kisten, ihre Gelenke halten auch, wenn man daran zieht', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = bench(w, h), { Rig: R } = g; R.load('bruecke'); const pins = R.crew.joints.filter(j => j.kind === 'pin' && j.a), gap = () => Math.max(...pins.map(j => { const p = j.a.world(...j.p), q = j.b.world(...j.q); return Math.hypot(p[0] - q[0], p[1] - q[1]); })); g.run(7);
    for (const b of R.crew.list.filter(b => b.kind === 'kiste')) assert.ok(b.y < R.h * .56, 'liegt oben: ' + b.y / R.h); assert.ok(gap() < 2, 'Spalt: ' + gap());
    const mid = R.crew.list.filter(b => b.kind === 'brett')[pins.length >> 1]; R.tool = 'body'; R.down(at(R, mid.x, mid.y)); assert.ok(R.grab, 'gepackt'); for (let i = 0; i < 20; i++) { R.move(at(R, mid.x, R.h * (.5 + i * .02))); g.run(.05); } assert.ok(gap() < 14, 'gezogen: ' + gap()); R.up(); g.run(3); assert.ok(gap() < 2);
  }
});

test('Werkzeug Körper: setzen, werfen, mit einem Seil verbinden, wegwischen; nicht mehr als erlaubt', () => {
  const g = bench(), { Rig: R } = g, C = R.crew; R.load('leer'); R.use('body');
  for (const [i, kind] of ['kiste', 'stein', 'ball', 'brett', 'boot'].entries()) { R.thing = kind; R.down(at(R, 60 + i * 60, 120 + (i % 2) * 160)); assert.equal(C.list.length, i + 1, kind); assert.equal(C.list[i].kind, kind); R.up(); }
  g.run(3); for (const b of C.list) assert.ok(b.y > R.h * .5, b.kind + ' ist gefallen'); R.load('leer'); R.thing = 'kiste'; R.down(at(R, 100, 300)); for (let i = 1; i <= 8; i++) { R.move(at(R, 100 + i * 14, 300 - i * 6)); g.run(.02); } R.up(); assert.ok(C.list[0].vx > 120, 'geworfen: ' + C.list[0].vx);
  R.load('leer'); const a = R.put('ball', 120, 200), b = R.put('ball', 240, 200); R.thing = 'seil'; R.down(at(R, a.x, a.y)); R.move(at(R, b.x, b.y)); R.up(); const rope = C.joints.find(j => j.nodes); assert.ok(rope, 'verbunden'); assert.equal(C.count, 2, 'das Seil zählt nicht als Körper'); g.run(4); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < rope.len * 1.15 + a.r * 2, 'bleibt zusammen');
  R.use('wall'); R.rub = true; R.erase(a.x, a.y); assert.ok(!C.list.includes(a) && C.list.includes(b)); assert.equal(C.joints.length, 0, 'mit dem Ball geht auch das Seil'); assert.equal(C.list.length, 1); R.rub = false;
  R.load('leer'); R.use('body'); R.thing = 'ball'; for (let i = 0; i < C.MOST - 1; i++) R.put('ball', 30 + i % 8 * 42, 120 + (i >> 3) * 60, 20); for (const x of [60, 160, 260]) { R.down(at(R, x, 40)); R.up(); } assert.equal(C.count, C.MOST, 'bei ' + C.MOST + ' ist Schluss'); g.run(1); for (const q of C.list) assert.ok(q.x > 0 && q.x < R.w && q.y < R.h);
});

test('Ein Boot läuft voll, wenn man hineingießt', () => {
  const g = bench(), { Rig: R, t } = g; R.load('leer'); R.fill(0, .5, 1, 1, 1); const b = R.put('boot', R.w / 2, R.h * .46, R.U * 3.4); g.run(5); const low = () => { let s = 0; g.run(1, () => { s += (b.y - t.surface(14)) / 120; }); return s; }, before = low(); assert.ok(before < 4, 'es schwimmt: ' + before);
  R.tool = 'pour'; for (let i = 0; i < 160; i++) { Object.assign(R.hand, { on: true, x: b.x, y: Math.max(10, b.y - 70) }); g.run(.05); } R.hand.on = false; g.run(2); const after = low(); assert.ok(after > before + 6 || Math.abs(b.a) > 1, 'es liegt tiefer oder ist gekentert: ' + [before, after, b.a]);
});

test('Szenen mit Körpern: Röntgenblick, Drehen des Handys, Sanduhr und Leeren', () => {
  const g = bench(), { Rig: R } = g, C = R.crew; R.load('gut'); g.run(1); const n = C.count; assert.ok(n >= 6); for (const v of ['farbe', 'teile', 'tempo', 'druck', 'gitter']) { R.view = v; g.run(.1); g.T.render(1); } R.view = 'farbe'; assert.equal(C.count, n);
  Object.assign(g.T.view, { cw: 760, ch: 375 }); R.layout(); g.run(1); assert.equal(C.count, n, 'alle noch da'); for (const b of C.list) assert.ok(b.x > 0 && b.x < R.w && b.y > 0 && b.y < R.h, b.kind + ' ist im neuen Becken'); Object.assign(g.T.view, { cw: 375, ch: 760 }); R.layout();
  R.empty(); assert.equal(g.t.n, 0); assert.equal(C.count, n, 'erst nur das Wasser'); R.empty(); assert.equal(C.count, 0); R.load('uhr'); const b = R.put('ball', R.w / 2, R.h * .3, 24), y = b.y; R.flip(); assert.ok(Math.abs(b.y - (R.h - y)) < 1, 'der Ball dreht sich mit'); g.run(1); g.T.render(1);
});
