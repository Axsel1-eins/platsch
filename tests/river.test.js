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
