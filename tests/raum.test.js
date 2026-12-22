'use strict';
// 3D-Ansicht: Kamera, Finger, Ersatz ohne Grafikkarte, Bausteine für die Grafikkarte
const test = require('node:test'), assert = require('node:assert');
const bench = require('./rig');

test('Der Finger trifft in jeder Drehung den Punkt, der darunter liegt; das Becken bleibt im Bild', () => {
  for (const [w, h] of [[375, 760], [1280, 800], [812, 375]]) {
    const g = bench(w, h), { Rig: R } = g, { Room } = g.T; for (const [yaw, pitch] of [[0, 0], [-.5, .24], [0, .06], [-1.35, .16], [-.3, .95], [2.6, .3], [.9, -.3]]) for (const zoom of [1, 2]) {
      Room.enter(); Object.assign(Room, { yaw, pitch, zoom }); Room.aim(R); for (const [u, v] of [[.1, .2], [.5, .5], [.9, .8]]) { const p = Room.dot(u * R.w, v * R.h), q = Room.pick(...p); assert.ok(q && Math.hypot(q[0] - u * R.w, q[1] - v * R.h) < .5, 'Punkt ' + [u, v] + ' bei ' + [yaw, pitch, zoom] + ': ' + q); }
      if (zoom === 1) for (const x of [0, R.w]) for (const y of [0, R.h]) for (const z of [-Room.deep, Room.deep]) { const p = Room.dot(x, y, z); assert.ok(p[0] > R.x - 12 && p[0] < R.x + R.w + 12 && p[1] > R.y - 12 && p[1] < R.y + R.h + 12, 'Ecke im Bild: ' + [yaw, pitch, p]); }
    }
  }
});

test('Von vorn deckt sich die 3D-Ansicht mit der flachen', () => { const g = bench(), { Rig: R } = g, { Room } = g.T; Room.enter(); Room.aim(R); for (const [u, v] of [[0, 0], [.3, .7], [1, 1]]) { const p = Room.dot(u * R.w, v * R.h); assert.ok(Math.hypot(p[0] - R.x - u * R.w, p[1] - R.y - v * R.h) < .5); } });

test('Ohne Grafikkarte bleibt es flach, und alles läuft weiter', () => {
  const g = bench(), { Rig: R } = g; assert.equal(g.T.Room.init(), false); R.solid(); assert.equal(R.deep, false); g.run(.5); g.T.render(1);
  R.deep = true; R.tank.deep = true; g.T.render(1); assert.equal(R.deep, false, 'fällt von selbst zurück');
  R.deep = R.tank.deep = true; R.panel = R.tool = 'turn'; g.T.Room.lost(); assert.equal(R.deep, false); assert.equal(R.tool, 'pour', 'auch wenn die Grafikkarte mittendrin aussteigt'); g.run(.5); g.T.render(1);
});

test('In 3D: ziehen dreht, zwei Finger holen heran, Werkzeuge gehen weiter', () => {
  const g = bench(), { Rig: R } = g, { Room } = g.T; R.load('leer'); Room.enter(); Object.assign(Room, Room.to); Room.aim(R); R.deep = true; const e = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y }), yaw = Room.to.yaw; R.tool = 'turn';
  R.down(e(1, 150, 300)); R.move(e(1, 210, 300)); assert.ok(Room.to.yaw > yaw + .3, 'gedreht'); const z = Room.to.zoom; R.down(e(2, 210, 400)); R.move(e(2, 210, 500)); assert.ok(Room.to.zoom > z * 1.5, 'herangeholt: ' + Room.to.zoom); R.up(e(2)); R.up(e(1)); assert.equal(R.fingers.size, 0); assert.ok(!R.orbit);
  R.use('body'); R.thing = 'ball'; const p = Room.dot(R.w * .4, R.h * .3); R.down(e(1, ...p)); const b = R.crew.list[0]; assert.ok(b && Math.hypot(b.x - R.w * .4, b.y - R.h * .3) < 1, 'der Ball liegt unter dem Finger'); R.up(e(1)); assert.equal(R.grab, null);
});

test('Bausteine für die Grafikkarte: kein Kommentar verschluckt die nächste Zeile, jede Klammer geht zu', () => {
  const { Room, Wet, Gpu } = bench().T, all = { netz: Room.CAM + Room.VERT, form: Room.CAM + Room.FRAG, wasser: Room.CAM + Room.WATER, dicke: Room.THICK, farbe: Gpu.LIGHT + Room.TINT, nass: Gpu.LIGHT + Wet.LOOK, punkt: Wet.VERT, kern: Wet.FRAG, bild: Gpu.LIGHT + Gpu.LOOK, ruhe: Gpu.CALM };
  for (const k in all) { assert.ok(!/undefined|NaN/.test(all[k]), k); const s = all[k].replace(/\/\/.*$/gm, ''); assert.equal(s.split('void main()').length, 2, k + ': genau ein main'); for (const [a, b] of ['{}', '()', '[]']) assert.equal(s.split(a).length, s.split(b).length, k + ': ' + a + b); }
  assert.ok(!/\btexture\(/.test(Room.WATER), 'im Wasser nur textureLod: Manche Grafiktreiber stürzen sonst in der Schleife ab');
});
