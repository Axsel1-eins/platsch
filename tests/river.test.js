'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

const KEY = 'reagenz-sortierer-v2';

test('Farbfluss: Level sind immer gleich, liegen im Bild und haben mit echter Flüssigkeit eine Lösung mit drei Sternen', () => {
  const g = start({ width: 375, height: 760 }), h = start({ width: 375, height: 760 }), { River, Worlds, Touch } = g.T; g.stop(); h.stop(); Touch.on = false;
  for (const n of [1, 5, 8, 14, 23, 36, 47, 58, 83, 146, 299]) {
    const m = Worlds.get(n); assert.equal(JSON.stringify(m), JSON.stringify(h.T.Worlds.get(n)), 'Level ' + n + ' ist überall gleich');
    assert.ok(m.pipes.length && m.drinks.length && m.way.length && m.three > 0 && m.two >= m.three);
    River.data.max = n; River.start(n); River.strokes = m.way.map(w => w.map(p => p.slice()));
    River.used = m.way.reduce((sum, w) => sum + w.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - w[i][0], p[1] - w[i][1]), 0), 0); River.lay();
    let t = 0; while (!River.won && t < 14 * 120) { River.step(); t++; }
    assert.ok(River.won, 'Level ' + n + ': ' + River.drinks.map(q => q.got | 0)); assert.equal(River.data.stars[n], 3); assert.equal(River.data.max, n + 1);
  }
});

test('Farbfluss: ohne Rampen gewinnt niemand, falsche Spielstände werden repariert', () => {
  const g = start({ width: 375, height: 760 }), { River, Touch } = g.T; g.stop(); Touch.on = false; let easy = 0;
  for (const n of [2, 6, 13, 27]) { River.data.max = n; River.start(n); for (let t = 0; t < 6 * 120 && !River.won; t++) River.step(); if (River.won) easy++; }
  assert.equal(easy, 0, 'geschenkte Level');
  assert.deepEqual(JSON.parse(JSON.stringify(River.clean({ max: 1e9, stars: { 3: 2, 4: 9, x: 1, '-1': 3 } }))), { max: River.MOST, stars: { 3: 2 } });
  for (const bad of [null, 7, 'x', { max: 'viel', stars: 5 }]) assert.deepEqual(JSON.parse(JSON.stringify(River.clean(bad))), { max: 1, stars: {} });
  assert.deepEqual(JSON.parse(JSON.stringify(River.clean({ max: 1, stars: { 6: 1 } }))), { max: 7, stars: { 6: 1 } });
  const old = start({ storage: { [KEY]: '{"max":4,"coins":77}' } }); old.stop(); assert.equal(old.T.Store.data.river.max, 1, 'alter Spielstand ohne Farbfluss');
});

test('Farbfluss: Zeichnen kostet Tinte, Rückgängig gibt sie zurück, der Tipp zeigt die Lösung', () => {
  const g = start({ width: 375, height: 760 }), { River, Screens } = g.T; g.stop(); Screens.go('river'); River.start(1);
  assert.equal(River.used, 0); const m = River.map; for (let i = 0; i < m.way.length; i++) River.tip(); assert.ok(River.tips >= 1 && !River.won);
  River.strokes.push([[60, 200], [160, 240]]); River.used = Math.hypot(100, 40); River.lay(); River.undo(); assert.equal(River.strokes.length, 0); assert.ok(Math.abs(River.used) < 1e-6);
});

test('Farbfluss: Der Oktopus sitzt nie auf einem Klecks, auf breiten Bildschirmen neben dem Feld, und bleibt im Bild', () => {
  for (const [w, h] of [[320, 568], [375, 760], [430, 932], [812, 375], [1280, 800]]) {
    const g = start({ width: w, height: h }), { River: R, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal();
    for (let n = 1; n <= 40; n += w === 375 ? 1 : 7) {
      R.start(n); const o = R.octo, x = o.home0, s = R.ox + x * R.k; assert.ok(o.home && Number.isFinite(o.x + o.y), n + ' ist da'); assert.ok(s - o.r * 1.5 * R.k > -2 && s + o.r * 1.5 * R.k < w + 2, w + ': Level ' + n + ' im Bild: ' + s);
      if (w > 800) assert.ok(x < -20, 'neben dem Feld'); else for (const q of R.drinks) assert.ok(Math.abs(q.x - x) > 24 + o.r, 'Level ' + n + ': zu nah an einem Klecks: ' + [x, q.x, o.r]);
      for (let i = 0; i < 30; i++) R.step(); g.T.render(); assert.ok(Math.abs(o.x - 400 - x) < 14 && Math.abs(o.y - o.den.edge) < o.r * 1.5, 'Level ' + n + ' bleibt im Brunnen: ' + [o.x, o.y]);
    }
  }
});

test('Farbfluss: Antippen gibt einen Tipp statt einer Linie; er meldet sich einmal von selbst; Mischfehler kommentiert er einmal', () => {
  const g = start({ width: 375, height: 760 }), { River: R, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); R.start(5); const o = R.octo, tap = (x, y) => { const e = { clientX: x * R.k + R.ox, clientY: y * R.k + R.oy }; R.down(e); R.up(e); }, run = s => { for (let i = 0; i < s * 120; i++) R.step(); };
  run(.5); tap(o.home0, o.den.edge - 6); assert.equal(R.tips, 1); assert.equal(R.strokes.length, 0); assert.ok(o.talk > 3 && /entlang/.test(o.text) && o.goal); g.T.render(); run(4.5); assert.equal(o.talk, 0); assert.equal(o.goal, null); tap(o.home0, o.den.edge - 6); assert.ok(/Und hier/.test(o.text)); for (let i = 0; i < 9; i++) R.tip(); assert.equal(R.tips, R.map.way.length); assert.ok(/braucht es nicht/.test(o.text)); g.T.render();
  R.start(7); let said = 0, was = ''; for (let i = 0; i < 60; i++) { run(.75); if (o.talk && o.text !== was) { was = o.text; said++; assert.ok(/Tipp mich an/.test(was), was); } } assert.equal(said, 1); R.start(1); run(18); assert.equal(o.talk, 0, 'im ersten Level erklärt das Tutorial');
  R.start(5); o.yuck(); assert.ok(/falsche Farbe/.test(o.text)); o.talk = 0; o.yuck(); assert.equal(o.talk, 0); R.demo = R.map; R.start(5); assert.equal(o.home, false, 'nicht im Vorschaubild'); R.demo = null;
});

test('Farbfluss: Ein satter Klecks macht den Mund zu, hungrige haben ihn offen, und jede Stimmung lässt sich zeichnen', () => {
  const g = start({ width: 375, height: 760 }), { River: R, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); R.start(5); R.strokes = [R.map.way[0], R.map.way[1]].map(w => w.map(p => p.slice())); R.lay(); const [a, b] = R.drinks;
  for (let i = 0; i < 40 * 120 && a.got < a.need; i++) { R.step(); if (i % 60 === 0) g.T.render(); assert.ok(a.got >= a.need || a.shut === 0); } assert.ok(a.got >= a.need, 'satt'); for (let i = 0; i < 90; i++) R.step(); assert.equal(a.shut, 1); assert.equal(b.shut, 0); for (const y of [0, .5]) for (const j of [0, 2]) for (const s of [0, .5, 1]) { Object.assign(b, { yuck: y, joy: j, shut: s, sip: .2 }); g.T.render(); }
});
