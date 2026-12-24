'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

const KEY = 'reagenz-sortierer-v2';

test('Farbfluss: Level sind immer gleich, liegen im Bild und haben mit echter Flüssigkeit eine Lösung mit drei Sternen', () => {
  const g = start({ width: 375, height: 760 }), h = start({ width: 375, height: 760 }), { River, Worlds, Touch } = g.T; g.stop(); h.stop(); Touch.on = false;
  for (const n of [1, 5, 8, 14, 23, 36, 47, 58, 83, 146]) {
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
  for (const n of [2, 6, 11, 19, 42, 76, 160, 184, 191, 198, 219, 241]) { River.data.max = n; River.start(n); River.strokes = [[[0, 0]]]; for (let t = 0; t < 6 * 120; t++) River.step(); if (River.drinks.some(q => q.got > q.need * .06)) easy++; }
  const k = River.map; River.start(6); River.drinks = River.drinks.slice(0, 1); River.drinks[0].x = River.pipes[0].x; for (let t = 0; t < 3 * 120; t++) River.step(); assert.ok(!River.won && River.drinks[0].got === 0, 'ohne einen Strich zählt nichts, selbst wenn die Farbe in den Mund fällt'); assert.ok(k);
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
  run(.5); tap(o.home0, o.den.edge - 6); assert.equal(R.tips, 1); assert.equal(R.strokes.length, 0); assert.ok(o.talk > 3 && /entlang/.test(o.text) && o.goal); g.T.render(); run(4.5); assert.equal(o.talk, 0); assert.equal(o.goal, null); tap(o.home0, o.den.edge - 6); assert.ok(/höchstens 2 Sterne/.test(o.text)); assert.equal(R.stars, 2, 'der zweite Tipp kostet einen Stern'); for (let i = 0; i < 9; i++) R.tip(); assert.equal(R.tips, R.map.way.length); assert.ok(/braucht es nicht/.test(o.text)); g.T.render();
  R.start(7); let said = 0, was = ''; for (let i = 0; i < 60; i++) { run(.75); if (o.talk && o.text !== was) { was = o.text; said++; assert.ok(/Tipp mich an/.test(was), was); } } assert.equal(said, 1); R.start(1); run(18); assert.equal(o.talk, 0, 'im ersten Level erklärt das Tutorial');
  R.start(5); o.yuck(); assert.ok(/falsche Farbe/.test(o.text)); o.talk = 0; o.yuck(); assert.equal(o.talk, 0); R.demo = R.map; R.start(5); assert.equal(o.home, false, 'nicht im Vorschaubild'); R.demo = null;
});

test('Farbfluss: Ein satter Klecks macht den Mund zu, hungrige haben ihn offen, und jede Stimmung lässt sich zeichnen', () => {
  const g = start({ width: 375, height: 760 }), { River: R, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); R.start(3); R.strokes = [R.map.way[0].map(p => p.slice())]; R.lay(); const [a, b] = R.drinks;
  for (let i = 0; i < 40 * 120 && a.got < a.need; i++) { R.step(); if (i % 60 === 0) g.T.render(); assert.ok(a.got >= a.need || a.shut === 0); } assert.ok(a.got >= a.need, 'satt'); for (let i = 0; i < 90; i++) R.step(); assert.equal(a.shut, 1); assert.equal(b.shut, 0); for (const y of [0, .5]) for (const j of [0, 2]) for (const s of [0, .5, 1]) { Object.assign(b, { yuck: y, joy: j, shut: s, sip: .2 }); g.T.render(); }
});

function play(level, o = {}) {                             // Farbfluss mit echtem Finger
  const g = start({ width: 375, height: 760, ...o }), { River: R, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); R.start(level);
  const e = p => ({ clientX: p[0] * R.k + R.ox, clientY: p[1] * R.k + R.oy });
  return Object.assign(g, { R, run(s, until) { for (let i = 0; i < s * 120 && !(until && until()); i++) R.step(); }, draw(w) { R.down(e(w[0])); for (let i = 1; i < w.length; i++) for (let k = 1; k <= 8; k++) R.move(e([w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k / 8, w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k / 8])); R.up(e(w[w.length - 1])); }, tap(p) { R.down(e(p)); R.up(e(p)); } });
}

test('Farbfluss: Wer einen Strich löscht, verliert, was darüber getrunken wurde; auch gesammelte Farbe zählt dann nicht mehr', () => {
  for (const how of ['undo', 'wipe', 'tap']) {
    const g = play(1), { R } = g, q = R.drinks[0], w = R.map.way[0]; g.draw(w); g.run(12, () => q.got > q.need * .8); assert.ok(q.got > q.need * .8, 'gefüllt'); if (how === 'tap') g.tap([(w[0][0] + w[1][0]) / 2, (w[0][1] + w[1][1]) / 2]); else R[how]();
    assert.equal(R.strokes.length, 0, how); assert.equal(R.used, 0); assert.equal(q.got, 0, how + ': wieder leer'); assert.ok(q.seen > q.need * .5, 'der Bauch leert sich sichtbar'); g.T.render(1); g.run(4); assert.equal(q.got, 0, how + ': auch die Farbe von unterwegs zählt nicht'); assert.equal(q.seen, 0); assert.ok(!R.won && /wieder leer/.test(R.octo.text));
  }
  const g = play(1), { R } = g, q = R.drinks[0], w = R.map.way[0]; g.draw(w); g.draw([[190, 350], [215, 400], [268, 400], [290, 350]]); g.run(5); const held = [...R.tank.y.subarray(0, R.tank.n)].filter((y, i) => y > 340 && y < 404 && R.tank.x[i] > 185 && R.tank.x[i] < 295).length; assert.ok(held > 60, 'in der Schale: ' + held); R.erase(0); R.undo(); g.run(5); assert.equal(q.got, 0, 'der Trick mit der Schale geht nicht'); assert.ok(!R.won);
  g.draw(w); g.run(15, () => R.won); assert.ok(R.won, 'danach geht es ganz normal'); assert.equal(R.stars, 3);
});

test('Farbfluss: Ein falscher Strich lässt sich zurücknehmen, ohne dass die anderen Kleckse leer werden; ältere Stände gelten mit', () => {
  const g = play(3), { R } = g, [a, b] = R.drinks, way = R.map.way; g.draw(way[0]); g.run(20, () => a.got >= a.need); assert.ok(a.got >= a.need && b.got === 0); g.draw([[300, 440], [340, 445]]); g.run(.5); R.undo(); assert.equal(a.got, a.need, 'bleibt satt'); g.run(1); assert.equal(a.got, a.need);
  g.draw(way[1]); g.run(.5); R.erase(0); assert.equal(a.got, 0, 'ohne den ersten Strich hätte er nichts bekommen'); g.run(1); R.undo(); assert.equal(a.got, 0, 'und das Zurücknehmen des letzten holt es nicht wieder'); assert.equal(b.got, 0);
});

test('Farbfluss: Mit einem zweiten Finger beim Malen gelöscht: kein unsichtbarer Strich bleibt übrig', () => {
  for (const how of ['undo', 'wipe']) { const g = play(1), { R } = g, p = (x, y) => ({ clientX: x * R.k + R.ox, clientY: y * R.k + R.oy }); R.down(p(60, 250)); R.move(p(90, 260)); R.move(p(120, 270)); assert.ok(R.used > 50); R[how](); R.move(p(200, 300)); R.up(p(200, 300)); assert.equal(R.used, 0); assert.equal(R.strokes.length, 0); assert.equal(R.cur, null); }
});

test('Farbfluss: Man sieht, wie viel man bis zum nächsten verlorenen Stern malen darf', () => {
  for (const n of [1, 5, 8, 48, 333]) {
    const g = play(n), { R } = g, m = R.map, far = m.two - m.three; assert.ok(m.three > 60 && far > 10 && m.ink >= m.two + 18, n + ': ' + [m.three, m.two, m.ink]);
    for (const [used, stars, spare] of [[0, 3, 1], [m.three, 3, 0], [m.three + 1, 2, null], [m.two, 2, 0], [m.two + 1, 1, null], [m.ink, 1, 0]]) { R.used = used; R.show(); assert.equal(R.stars, stars); if (spare !== null) assert.equal(R.spare, spare); assert.equal(g.el('rvBar').dataset.stars, String(stars)); }
    R.used = 0; R.strokes = []; const e = p => ({ clientX: p[0] * R.k + R.ox, clientY: p[1] * R.k + R.oy }); let lost = 0, y = 60; R.down(e([10, y])); for (let i = 0, x = 10, d = 1; i < 900 && R.used < m.ink - 2; i++) { const s = R.stars; x += d * 12; if (x > 340 || x < 12) { d = -d; y += 9; } R.move(e([x, y])); if (R.stars < s) lost++; g.T.render(1); } assert.equal(lost, 2, 'zwei Sterne nacheinander'); assert.equal(R.fell.length, 2); R.up(e([10, y])); g.run(1.2); assert.equal(R.fell.length, 0); g.T.render(1); R.undo(); assert.equal(R.stars, 3); assert.equal(R.spare, 1);
  }
});

test('Sterne: Der vorderste läuft aus, die anderen bleiben voll; die Anzeige passt immer zum Spiel', () => {
  const g = start({ width: 375, height: 760 }), { River: R, Stars, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal(); R.start(5); const m = R.map, row = Stars.row, seen = []; Stars.row = (el, fill, say) => { seen.push([el === g.el('rvBar'), fill.slice()]); return row.call(Stars, el, fill, say); };
  for (const [used, n, check] of [[0, 3, f => f[2] === 1], [m.three * .5, 3, f => f[2] > .45 && f[2] < .55 && f[1] === 1], [m.three + 1, 2, f => f[2] === 0 && f[1] > .9 && f[0] === 1], [m.two + 1, 1, f => f[1] === 0 && f[2] === 0 && f[0] > .8], [m.three, 3, f => f[2] >= .2], [m.ink, 1, f => f[0] >= .2 && f[0] < .3]]) { R.used = used; R.show(); const [mine, f] = seen.pop(); assert.ok(mine && check(f), used + ': ' + f); assert.equal(R.stars, n); assert.equal(g.el('rvBar').dataset.stars, String(n)); }
  assert.match(g.el('rvLeft').textContent, /letzte[rn] Stern/); assert.equal(g.el('rvLeft').dataset.low, 'true'); R.used = 0; R.show(); assert.equal(g.el("rvLeft").textContent, "Noch 100 %", "am Handy kurz"); g.T.view.cw = 900; R.show(); assert.match(g.el("rvLeft").textContent, /100 % für 3 Sterne/); g.T.view.cw = 375; const d = Stars.path; assert.ok(/^M[\d. Q-]+/.test(d) && !/NaN|undefined/.test(d)); Stars.big(g.el('rvStars'), 0); assert.equal(g.el('rvStars').hidden, true);
});
