'use strict';
// Das Becken steigt am Handy, am Tablet und am Rechner gleich schnell; große Bildschirme haben mehr und dickere Strahlen
const test = require('node:test'), assert = require('node:assert');
const { menu } = require('./fluid');

test('Gleicher Anstieg auf jedem Bildschirm, mit mehr und dickeren Strahlen am Rechner', () => {
  const all = [[375, 760], [1280, 800], [1920, 1080]].map(([w, h]) => {
    const g = menu(w, h, true), { Pool, Acts } = g.T; Acts.drizzle = g.drizzle; g.run(5); const from = Pool.n / Pool.cap; let count = 0, wide = 0, n = 0;
    g.run(24, () => { const l = [...Acts.rain, ...Acts.side, ...Acts.back]; count += l.length; for (const q of Acts.rain) { wide += q.w; n++; } assert.ok(Acts.side.length <= Acts.mostSide); assert.ok(Acts.side.every(q => !q.far)); });
    return { w, rise: Pool.n / Pool.cap - from, count: count / 24 / 60, wide: wide / n };
  }), [phone, desk, big] = all, say = JSON.stringify(all);
  assert.ok(all.every(q => q.rise > .05 && q.rise < .2), 'steigt: ' + say); assert.ok(desk.rise > phone.rise * .7 && big.rise > phone.rise * .7 && desk.rise < phone.rise * 1.7 && big.rise < phone.rise * 1.7, 'überall gleich schnell: ' + say);
  assert.ok(desk.count > phone.count * 3.5 && big.count > desk.count * 1.15, 'mehr Strahlen: ' + say); assert.ok(desk.wide > phone.wide * 1.3, 'vorne dicker: ' + say);
});
