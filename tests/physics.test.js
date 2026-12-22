'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

test('Zufällige Bedienung beschädigt den Spielstand nie', () => {
  const g = start(), { T } = g, { Game } = T;
  g.stop();
  Game.open({ level: 20 });
  const total = () => Game.tubes.flat().sort().join(''), want = total(), any = n => Math.floor(Math.random() * n);
  for (let i = 0; i < 20000; i++) {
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
