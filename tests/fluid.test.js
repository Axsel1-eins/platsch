'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

const box = (left, top, width, height) => () => ({ left, top, width, height, right: left + width, bottom: top + height });
function menu(width = 375, height = 760) {                 // Startmenü mit echten Maßen, ohne eigene Strahlen
  const g = start({ width, height }), { Menu, Acts, Fluid } = g.T; g.stop();
  g.el('tCoinBox').getBoundingClientRect = box(14, 10, 80, 38); g.el('bSettings').getBoundingClientRect = box(width - 110, 10, 46, 46); g.el('bGift').getBoundingClientRect = box(width - 60, 10, 46, 46);
  g.el('bPlay').getBoundingClientRect = box((width - 300) / 2, 320, 300, 84); Menu.layout();
  const drizzle = Acts.drizzle; Acts.drizzle = () => {};
  return Object.assign(g, { drizzle, button: Fluid.solids[0], run(s, each) { for (let i = 0; i < s * 60; i++) { g.T.advance(1 / 60); if (each) each(i); } } });
}

test('Teilchen: nie in der Taste oder außerhalb, Strahl endet auf der Taste, alles landet im Becken', () => {
  const g = menu(), { Fluid, Acts, Pool, Menu } = g.T, b = g.button, o = [0, 0]; Pool.level = Pool.want = 60;
  for (const [x, w, c] of [[80, 9, 2], [187, 13, 0], [300, 12, 5]]) {
    const q = Acts.run(Acts.front, x, -14, w, c); let most = 0;
    g.run(12, i => {
      if (i === 200) q.on = false;
      most = Math.max(most, Fluid.n);
      assert.ok(q.head <= b.y - b.h - b.r + 1, 'Strahl läuft in die Taste: ' + q.head);
      for (let k = 0; k < Fluid.n; k++) {
        const x = Fluid.x[k], y = Fluid.y[k];
        assert.ok(Number.isFinite(x + y + Fluid.vx[k] + Fluid.vy[k]) && x >= 0 && x <= 375 && y < 790, 'Teilchen bei ' + [x, y]);
        assert.ok(Fluid.gap(b, x, y, o) > -.01, 'Teilchen in der Taste: ' + Fluid.gap(b, x, y, o));
      }
    });
    assert.ok(most > 20 && most <= Fluid.cap, 'Teilchen: ' + most); assert.equal(Menu.tint, c, 'Taste nimmt die Farbe an');
    let under = 0; for (let k = 0; k < Fluid.n; k++) if (Math.abs(Fluid.x[k] - b.x) < b.w && Fluid.y[k] > b.y + b.h + b.r && Fluid.y[k] < b.y + b.h + b.r + 12) under++;
    assert.ok(under <= 3, 'unter der Taste bleibt nichts kleben: ' + under);
    assert.equal(Acts.front.length, 0); assert.ok(Fluid.n < most * .25, 'läuft ab: ' + Fluid.n + ' von ' + most);
  }
  assert.ok(Pool.ink > .02, 'die Farbe ist im Becken: ' + Pool.ink);
});

test('Auf der Taste bleibt nur ein dünner Film, kein Klumpen', () => {
  const g = menu(), { Fluid, Acts } = g.T, b = g.button, top = b.y - b.h - b.r, film = [], high = [];
  for (const [x, c] of [[110, 1], [187, 2], [262, 3]]) Acts.run(Acts.front, x, -14, 13, c);
  g.run(14, i => {
    if (i < 240) return;
    const h = []; for (let k = 0; k < Fluid.n; k++) if (Math.abs(Fluid.x[k] - b.x) < b.w && Fluid.y[k] < top + 4 && Fluid.y[k] > top - 120) h.push(top - Fluid.y[k]);
    if (h.length > 8) { h.sort((p, q) => p - q); film.push(h.length * Fluid.SIZE ** 2 / (2 * b.w)); high.push(h[h.length * .95 | 0]); }
  });
  const mid = a => a.sort((p, q) => p - q)[a.length >> 1];
  assert.ok(film.length > 300 && mid(film) < 20 && mid(high) < 40, 'Film ' + mid(film) + ', Höhe ' + mid(high));
});

test('Am Aufprall bleiben die Farben getrennt: im Strahl nur die eigene, im Film kaum Mischfarben', () => {
  const g = menu(), { Fluid, Acts, paintOf } = g.T, b = g.button, ids = [0, 3, 2], cols = ids.map(paintOf); let pure = 0, all = 0, core = 0, wrong = 0;
  [[110, ids[0]], [187, ids[1]], [262, ids[2]]].forEach(([x, c]) => Acts.run(Acts.front, x, -14, 12, c));
  const own = k => cols.findIndex(c => Math.abs(Fluid.r[k] - c[0]) + Math.abs(Fluid.ye[k] - c[1]) + Math.abs(Fluid.b[k] - c[2]) < .3);
  g.run(10, i => {
    if (i < 180) return;
    for (let k = 0; k < Fluid.n; k++) {
      if (Fluid.y[k] > b.y || Math.abs(Fluid.x[k] - b.x) > b.w + b.r) continue;
      all++; if (own(k) >= 0) pure++;
      Fluid.cores.forEach((q, m) => { if (Math.abs(Fluid.x[k] - q.x) < q.r * .5 && Fluid.y[k] > q.y - 30) { core++; if (own(k) !== m) wrong++; } });
    }
  });
  assert.ok(all > 5000 && pure > all * .8, 'rein: ' + pure + ' von ' + all); assert.ok(wrong < all * .01, 'fremde Farbe im Strahl: ' + wrong + ' von ' + core);
});

test('Finger teilt den Strahl, drückt Farbe weg und rührt im Becken', () => {
  const g = menu(), { Fluid, Acts, Pool, Menu } = g.T, q = Acts.run(Acts.front, 187, -14, 12, 2);
  g.run(2); assert.ok(q.landed && q.solid === g.button);
  Menu.move(187, 200); g.run(.1);
  assert.equal(q.solid, Fluid.finger); assert.ok(q.y1 < 200, 'endet am Finger: ' + q.y1); assert.equal(Acts.rest.length, 1, 'der untere Teil fällt weiter');
  const o = [0, 0]; g.run(2, () => { for (let k = 0; k < Fluid.n; k++) assert.ok(Fluid.gap(Fluid.finger, Fluid.x[k], Fluid.y[k], o) > -.01); });
  assert.equal(Acts.rest.length, 0); Menu.lift(); assert.equal(Fluid.finger, null); g.run(1.5); assert.equal(q.solid, g.button, 'läuft wieder durch');
  Pool.level = Pool.want = 100; Pool.ux.fill(0); Menu.move(100, 710); for (let i = 1; i < 12; i++) Pool.stir(100 + i * 8, 710, 400, 0);
  assert.ok(Math.max(...Pool.ux) > 150, 'Wasser wird mitgezogen');
  const n = Fluid.n, want = Pool.want; Menu.lift(); Menu.tap(60, 200); assert.equal(Fluid.n, n + 30, 'Tippen in der Luft: Kugel aus Farbe'); assert.ok(Pool.want >= want);
  for (let i = 0; i < 60; i++) Menu.tap(60 + i * 4, 200); assert.ok(Fluid.n <= Fluid.cap);
  g.run(1); assert.ok(Array.from(Fluid.x.subarray(0, Fluid.n)).every(Number.isFinite));
});

test('Blasen liegen am Boden, schwimmen auf, tauchen kurz ein und bleiben im Bild', () => {
  for (const [w, h] of [[320, 568], [375, 760], [812, 375], [1280, 800]]) {
    const g = menu(w, h), { Buoys, Pool, Fluid } = g.T; g.run(1);
    assert.equal(Buoys.list.length, 4); assert.equal(Fluid.solids.length, 5);
    assert.ok(Buoys.list.every(q => Math.abs(q.y - Buoys.floor) < 1), 'leeres Becken: am Boden');
    for (let i = 1; i < 4; i++) assert.ok(Buoys.list[i].home - Buoys.list[i - 1].home > 2 * Buoys.r + 3, 'überlappen nicht');
    Pool.want = Pool.high * .8; g.run(12);
    for (const q of Buoys.list) { const s = Pool.y(q.x); assert.ok(q.y < s && q.y + q.r > s, 'schwimmt: ' + [q.y, q.r, s]); assert.ok(q.x - q.r >= -4 && q.x + q.r <= w + 4 && q.y + q.r <= h); }
    const q = Buoys.list[1], y = q.y; let low = y; Buoys.dip('bLevels'); g.run(1, () => { low = Math.max(low, q.y); }); assert.ok(low > y + 4, 'taucht ein: ' + (low - y)); g.run(4); assert.ok(Math.abs(q.y - y) < 14, 'kommt wieder hoch');
  }
});

test('Neigen: zählt nur, wenn der Sensor Werte liefert, und lässt sich abschalten', async () => {
  const g = menu(), { Tilt, Pool, Settings, Store, Acts } = g.T; let answer = 'denied', asked = 0;
  g.window.DeviceOrientationEvent = Object.assign(function () {}, { requestPermission: async () => { asked++; return answer; } });       // auch Chrome kennt diese Frage inzwischen
  Tilt.read({ beta: null, gamma: null }); assert.equal(Tilt.live, false); Tilt.raw = .4; g.run(1); assert.equal(Tilt.now, 0, 'ohne Sensor bleibt alles gerade');
  Settings.toggle('tilt'); await new Promise(r => setTimeout(r, 5)); assert.equal(asked, 1); assert.equal(Store.data.settings.tilt, null, 'abgelehnt: nichts gespeichert');
  Tilt.read({ beta: 45, gamma: 40 }); assert.ok(Tilt.live && Tilt.raw > .3); Pool.level = Pool.want = 100; const q = Acts.run(Acts.front, 60, -14, 9, 1); g.run(4);
  assert.ok(Tilt.now > .3 && Pool.h[Pool.N - 1] > Pool.h[0] + 15, 'Becken steht schräg: ' + [Pool.h[0], Pool.h[Pool.N - 1]]); assert.ok(q.foot > q.x + 30, 'Strahl fällt schräg');
  Tilt.read({ beta: 45, gamma: -40 }); assert.ok(Tilt.raw < -.3); Tilt.read({ beta: 0, gamma: 90 }); assert.ok(Tilt.raw <= .6);
  Settings.toggle('tilt'); await new Promise(r => setTimeout(r, 5)); assert.equal(Store.data.settings.tilt, false); g.run(3); assert.ok(Math.abs(Tilt.now) < .01);
  answer = 'granted'; Tilt.live = false; Settings.toggle('tilt'); await new Promise(r => setTimeout(r, 5)); assert.equal(asked, 2); assert.equal(Store.data.settings.tilt, true);
});

test('Schlieren bleiben scharf: nach dem Rühren gibt es noch reine Farben', () => {
  const g = menu(), { Pool, paintOf } = g.T; Pool.level = Pool.want = 120;
  const { F, G } = Pool, red = paintOf('#ff0000'), blue = paintOf('#0000ff');
  for (let j = 0; j < G; j++) for (let i = 0; i < F; i++) Pool.dye1(j * F + i, i < F / 2 ? red : blue, 1, 1);
  for (let i = 0; i < 30; i++) { Pool.stir(140 + i * 3, 700, 350, 0); Pool.stir(240 - i * 3, 735, -350, 0); g.run(1 / 60); }
  g.run(4);
  let pure = 0, mixed = 0; for (let k = 0; k < F * G; k++) { const r = Pool.dye[0][k], b = Pool.dye[2][k]; assert.ok(r > -1e-4 && r < 1.0001 && b > -1e-4 && b < 1.0001); if (r > .9 || b > .9) pure++; else mixed++; }
  assert.ok(pure > mixed * 2, 'rein ' + pure + ', vermischt ' + mixed); assert.ok(mixed > 20, 'aber die Farben sind ineinander gelaufen');
});

test('Langsames Gerät: weniger Teilchen und gröberes Becken, die Farbe bleibt', () => {
  const g = menu(), { Pace, Fluid, Pool, Acts, paintOf } = g.T; Pace.level = 0; Pace.time = 0; Pool.fit(); const cap = Fluid.cap, most = Acts.most;
  assert.equal(Pool.S, 3); for (let k = 0; k < Pool.F * Pool.G; k++) Pool.dye1(k, paintOf('#ff0000'), 1, 1);
  for (let i = 0; i < 400; i++) Pace.note(30, .1);
  assert.equal(Pace.level, 2); assert.ok(Fluid.cap < cap && Acts.most < most + 1); Pool.fit(); assert.equal(Pool.S, 2); assert.ok(Pool.ink > .99);
  g.run(1);
});
