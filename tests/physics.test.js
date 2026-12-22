'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

test('Wer sofort nach dem Laden gießt, sieht das Glas trotzdem', () => {
  const g = start(), { T } = g;
  g.stop();
  T.Game.open({ level: 37 });
  const m = T.solve(T.Game.tubes, 40000).path[0];
  T.Game.tap(m.a); T.Game.tap(m.b);
  for (let i = 0; i < 30; i++) T.advance(1 / 60);
  assert.equal(T.pours[0].A.alpha, 1); assert.equal(T.pours[0].B.alpha, 1);
});

test('Winziger Rundungsrest beim letzten Tropfen lässt den Guss nicht abstürzen', () => {
  // Gesucht ist per Bisektion der Inhalt, bei dem nach einem Schritt genau 5e-8 Einheiten übrig wären.
  // Diese Schicht gilt schon als leer (unter 1e-7), der Guss darf dann nicht weiterlaufen.
  const random = Math.random;
  const run = want => {
    let x = 5; Math.random = () => (x = x * 16807 % 2147483647) / 2147483647;
    const g = start(), { T } = g; g.stop();
    g.WS.loadPosition('4:00/00/1110/0001/');                             // Glas 0 wird vollständig geleert
    T.Game.tap(0); T.Game.tap(4);
    const p = T.pours[0];
    while (p.phase !== 'pour' || p.left > .03) T.physicsStep();
    p.A.layers[0].v = p.left = want;
    T.physicsStep();
    const dv = p.flow ? p.parcels[p.parcels.length - 1].dv : 0;
    for (let i = 0; i < 900 && T.pours.length; i++) T.physicsStep();
    assert.equal(T.pours.length, 0);
    return want - dv;
  };
  try {
    let lo = 1e-5, hi = .03, near = 1;
    for (let i = 0; i < 45; i++) {
      const mid = (lo + hi) / 2, rest = run(mid);
      if (rest > 5e-8) hi = mid; else lo = mid;
      near = Math.min(near, hi - lo);
    }
    assert.ok(near < 1e-9 && hi < .029, 'Grenzfall eingekreist: ' + hi);
  } finally { Math.random = random; }
});

test('Beim Gießen fliegen Tropfen, und alle Gläser werden bis zum Schluss gezeichnet', () => {
  const g = start(), { T } = g; g.stop(); g.WS.loadPosition('4:0011/1122/2200////'); let drops = 0;      // fallen dabei Fehler an, bricht das Zeichnen mitten im Bild ab
  for (const [a, b] of [[0, 3], [1, 4], [2, 5]]) { T.Game.tap(a); T.Game.tap(b); }
  for (let i = 0; i < 400; i++) { T.advance(1 / 60); drops = Math.max(drops, ...T.glasses.map(q => q.drops.length)); }
  assert.ok(drops > 0, 'Tropfen: ' + drops); assert.equal(T.pours.length, 0);
});
