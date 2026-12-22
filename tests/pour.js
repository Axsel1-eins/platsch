// Gießen auf verschiedenen Bildgrößen, auf mehrere Dateien verteilt, damit sie nebeneinander laufen
'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

module.exports = sizes => { for (const [width, height] of sizes) {
  test(`Gießen bei ${width}×${height}: Volumen, Bildrand, Glaswand`, () => {
    const g = start({ width, height }), { T } = g, { Game } = T;
    g.stop();
    let left = 0, right = 0, empty = 0;
    const check = () => {
      const sum = {};
      for (const x of T.glasses) for (const l of x.layers) sum[l.c] = (sum[l.c] || 0) + l.v;
      for (const p of T.pours) sum[p.c] = (sum[p.c] || 0) + p.n - p.left - p.arrived;
      for (const c in sum) assert.ok(Math.abs(sum[c] - 4) < 1e-9, 'Volumen ' + sum[c]);
      for (const x of T.glasses) {
        const s = Math.sin(x.th), c = Math.cos(x.th), bx = x.x - 150 * s, by = x.y + 150 * c;
        for (const e of [-26, 26]) assert.ok(x.x + e * c >= 0 && x.x + e * c <= T.view.w && x.y + e * s >= T.view.top, 'Lippe außerhalb');
        assert.ok(bx >= 22 && bx <= T.view.w - 22 && by >= T.view.top + 22 && by <= T.view.h - 22, 'Boden außerhalb');
        for (const d of x.drops) assert.ok(Math.abs(d.x) <= 20 && d.y >= 0 && d.y <= T.bottomY(d.x) + 1);
        for (const d of x.bubbles) assert.ok(Math.abs(d.x) <= 20 && d.y <= T.bottomY(d.x) + 1);
      }
      for (const p of T.pours) for (const q of p.parcels) if (q.y > 0) assert.ok(Math.abs(q.x) < 17, 'Strahl trifft daneben');
    };
    for (const level of [1, 8, 14, 40, 802]) {              // 802 hat 24 Farben
      Game.open({ level });
      for (const m of T.solve(Game.tubes, 40000).path.slice(0, level > 40 ? 45 : 999)) {
        if (!Game.tubes[m.b].length) empty++;
        if (m.a === m.b) { Game.spin(m.a); while (T.transfers.length) { T.physicsStep(); check(); } continue; }
        Game.tap(m.a); for (let i = 0; i < 20; i++) T.advance(1 / 60);
        Game.tap(m.b);
        if (T.pours[0].dir > 0) right++; else left++;
        let k = 0;
        while (T.pours.length) { T.physicsStep(); check(); assert.ok(++k < 1200, 'hängt'); }
        T.glasses.forEach((x, i) => assert.ok(Math.abs(T.volume(x) - Game.tubes[i].length) < 1e-9));
      }
      assert.ok(Game.won || level > 40);
    }
    assert.ok(left > 5 && right > 5 && empty > 5, [left, right, empty].join());
  });
} };
