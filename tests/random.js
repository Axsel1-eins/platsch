'use strict';
// Wildes Tippen auf alles; aufgeteilt auf random-1 und random-2, damit beide gleichzeitig laufen
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

module.exports = steps => test('Zufällige Bedienung beschädigt den Spielstand nie: ' + steps + ' Schritte', () => {
  const g = start(), { T } = g, { Game } = T;
  g.stop();
  Game.open({ level: 20 });
  const total = () => Game.tubes.flat().sort().join(''), want = total(), any = n => Math.floor(Math.random() * n);
  for (let i = 0; i < steps; i++) {
    const r = Math.random();
    if (r < .25) Game.tap(any(T.glasses.length)); else if (r < .27) Game.undo(); else if (r < .272) Game.restart(); else if (r < .28) Game.tip(); else if (r < .2805) Game.addGlass();
    else if (r < .285) { g.window.innerWidth = 320 + any(1500); g.window.innerHeight = 350 + any(800); T.layout(true); }
    T.advance(Math.random() < .01 ? 9999 : Math.random() * .05);
    assert.equal(total(), want);
    for (const x of T.glasses) assert.ok(isFinite(x.x + x.th + x.phi));
    if (!T.pours.length && !T.transfers.length) T.glasses.forEach((x, j) => assert.ok(Math.abs(T.volume(x) - Game.tubes[j].length) < 1e-6));
    if (Game.won) Game.open({ level: 20 });
  }
});
