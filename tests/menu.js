'use strict';
// Startmenü über zweieinhalb Minuten; aufgeteilt auf menu-1 bis menu-3, damit die Größen gleichzeitig laufen
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

// Alle Werte eines Feldes auf einmal prüfen; auch NaN fällt auf
const inside = (f, a, b, name) => { let ok = true, bad = 0; for (let k = 0; k < f.length; k++) if (!(f[k] > a && f[k] < b)) { ok = false; bad = f[k]; } assert.ok(ok, name + ' ' + bad); };

module.exports = (width, height) => test('Startmenü bei ' + width + '×' + height + ': keine Gläser, Becken beginnt klar, mischt sich, Pegel steigt', () => {
  const g = start({ width, height }), { Menu, Acts, Pool, Screens, Fluid, Pace } = g.T; g.stop();
  for (const id of ['tCoinBox', 'bSettings', 'bGift']) g.el(id).getBoundingClientRect = () => ({ left: 0, right: 40, top: 5, bottom: 50, width: 40, height: 45 });
  g.el('bPlay').getBoundingClientRect = () => ({ left: width / 2 - 150, right: width / 2 + 150, top: height * .42, bottom: height * .42 + 80, width: 300, height: 80 });
  Menu.layout(); assert.equal(Screens.now, 'menu'); assert.equal(Menu.glasses, undefined, 'keine Gläser im Menü');
  assert.equal(Pool.level, 0); assert.equal(Pool.ink, 0, 'am Anfang klar');
  let wet = 0, rain = 0, back = 0, sum = 0, last = 0, rise = 0;
  for (let i = 0; i < 15 * 150; i++) {
    g.T.advance(1 / 15);
    if (Fluid.n > 10) wet++;
    assert.ok(Fluid.n <= Fluid.cap); Pace.level = 0;
    assert.ok(Pool.drops.length <= 90 && Pool.bubbles.length <= 70 && Acts.rain.length <= Acts.most && Acts.back.length <= Acts.mostBack);
    rain = Math.max(rain, Acts.rain.length); back = Math.max(back, Acts.back.length); sum += Acts.rain.length;
    assert.ok(Acts.back.every(q => q.far) && Acts.rain.every(q => !q.far));
    assert.equal(Acts.front.length, 0);
    assert.ok(Pool.level >= 0 && Pool.level <= height * .19 + 1 && Pool.h.every(Number.isFinite));
    if (i % 15 === 0) { for (const f of [Pool.a, ...Pool.dye]) inside(f, -1e-4, 1.0001, 'Farbmenge'); for (const f of [Pool.ux, Pool.uy]) inside(f, -2000, 2000, 'Strömung'); }
    if (i % 150 === 149) { if (Pool.level > last + .5) rise++; last = Pool.level; }
  }
  assert.ok(rain === Acts.most && back >= Math.min(Acts.mostBack, 2) && sum / (15 * 150) > 1.2, 'mehrere Strahlen zugleich: ' + [rain, back, sum / 2250]);
  assert.ok(wet > 750, 'Farbe läuft über die Taste: ' + wet);
  assert.ok(rise >= 3 && Pool.level > height * .19 * .8, 'Pegel steigt: ' + [rise, Pool.level]);
  const ink = Pool.ink, hues = new Set(Array.from(Pool.a, (_, k) => Pool.color(k, [0, 0, 0, 0]).slice(0, 3).map(v => Math.round(v / 60)).join()));
  assert.ok(ink > .3 && hues.size >= 3, 'gefärbt und gemischt: ' + [ink, hues.size]);
  g.window.innerWidth = 700; g.window.innerHeight = 500; g.T.layout(true); Menu.layout(); for (let i = 0; i < 300; i++) g.T.advance(1 / 60);
  assert.ok(Pool.level <= 500 * .19 + 1, 'kleineres Fenster, Becken passt');
});
