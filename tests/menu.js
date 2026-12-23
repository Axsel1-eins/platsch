'use strict';
// Startmenü über zweieinhalb Minuten; aufgeteilt auf menu-1 bis menu-3, damit die Größen gleichzeitig laufen
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

// Alle Werte eines Feldes auf einmal prüfen; auch NaN fällt auf
const inside = (f, a, b, name) => { let ok = true, bad = 0; for (let k = 0; k < f.length; k++) if (!(f[k] > a && f[k] < b)) { ok = false; bad = f[k]; } assert.ok(ok, name + ' ' + bad); };

module.exports = (width, height) => test('Startmenü bei ' + width + '×' + height + ': keine Gläser, Becken beginnt klar, mischt sich, Pegel steigt', () => {
  const g = start({ width, height }), { Menu, Acts, Pool, Screens, Fluid, Pace, Jelly } = g.T; g.stop();
  for (const id of ['tCoinBox', 'bSettings', 'bGift']) g.el(id).getBoundingClientRect = () => ({ left: 0, right: 40, top: 5, bottom: 50, width: 40, height: 45 });
  g.el('bPlay').getBoundingClientRect = () => ({ left: width / 2 - 150, right: width / 2 + 150, top: height * .42, bottom: height * .42 + 80, width: 300, height: 80 });
  Menu.layout(); assert.equal(Screens.now, 'menu'); assert.equal(Menu.glasses, undefined, 'keine Gläser im Menü');
  assert.ok(Pool.n > 100 && Pool.wat.subarray(0, Pool.n).every(v => v === 1), 'am Anfang klar');
  let wet = 0, rain = 0, back = 0, sum = 0, last = 0, rise = 0;
  for (let i = 0; i < 15 * 150; i++) {
    g.T.advance(1 / 15);
    if (Fluid.n > 10) wet++;
    assert.ok(Fluid.n <= Fluid.cap); Pace.level = 0;
    assert.ok(Pool.n <= Pool.cap && Acts.rain.length <= Acts.most && Acts.back.length <= Acts.mostBack);
    rain = Math.max(rain, Acts.rain.length); back = Math.max(back, Acts.back.length); sum += Acts.rain.length;
    assert.ok(Acts.back.every(q => q.far) && Acts.rain.every(q => !q.far));
    assert.equal(Acts.front.length, 0);
    if (i % 15 === 0) {
      const part = (f, name, a, b) => inside(f.subarray(0, Pool.n), a, b, name);
      for (const k of ['r', 'ye', 'b']) part(Pool[k], 'Farbe', -1e-4, 1.0001); part(Pool.x, 'x', -.01, width + .01); part(Pool.y, 'y', -400, height + .01);      // platzt ein Riese, fliegen Tropfen kurz oben hinaus und fallen zurück
      part(Pool.vx, 'vx', -3000, 3000); part(Pool.vy, 'vy', -3000, 3000);
    }
    if (i % 150 === 149) { if (Pool.level > last + .5) rise++; last = Pool.level; }
  }
  assert.ok(rain === Acts.most && back >= (width < 500 ? 1 : 3) && sum / (15 * 150) > 1.2, 'mehrere Strahlen zugleich: ' + [rain, back, sum / 2250]);
  assert.ok(wet > 750, 'Farbe läuft über die Taste: ' + wet);
  assert.ok(rise >= 8 && Pool.level > height * .27, 'Pegel steigt immer weiter: ' + [rise, Pool.level]); assert.ok(Pool.level < height - Jelly.home || Jelly.gone || Jelly.cy < Jelly.home, 'der Knopf schwimmt mit');
  const hues = new Set(); let bright = 0, clear = 0; for (let k = 0; k < Pool.n; k++) { const q = [Pool.r[k], Pool.ye[k], Pool.b[k]]; hues.add(q.map(v => Math.round(v * 2)).join()); const ink = 1 - Pool.wat[k]; if (ink < .12) clear++; else if ((Math.max(...q) - Math.min(...q)) / ink > .3) bright++; }
  assert.ok(hues.size >= 5 && bright > (Pool.n - clear) * .62, 'bunt und nicht zu Braun vermischt: ' + [hues.size, bright, clear, Pool.n]);
  g.window.innerWidth = 700; g.window.innerHeight = 500; g.T.layout(true); Menu.layout(); for (let i = 0; i < 300; i++) g.T.advance(1 / 60);
  assert.ok(Pool.level <= 501 && Pool.y.subarray(0, Pool.n).every(y => y > -400 && y <= 500) && Pool.x.subarray(0, Pool.n).every(x => x >= 0 && x <= 700), 'kleineres Fenster, Becken passt: ' + [Pool.level, Pool.n, Pool.cap, Math.max(...Pool.y.subarray(0, Pool.n)), Math.max(...Pool.x.subarray(0, Pool.n)), Math.min(...Pool.y.subarray(0, Pool.n))]);
});
