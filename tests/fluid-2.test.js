'use strict';
const test = require('node:test'), assert = require('node:assert');
const { menu, middle } = require('./fluid');
const { start } = require('./harness');

test('Der Knopf schwimmt wie Holz: kommt nach dem Untertauchen hoch, ein Teil schaut heraus, zuletzt treibt er hinaus', () => {
  for (const [w, h] of [[375, 760], [1280, 800]]) {
    const g = menu(w, h), { Jelly, Pool, Menu } = g.T, home = Jelly.cy; g.run(1); assert.ok(Math.abs(Jelly.cy - home) < 1, 'ohne Wasser bleibt er am Platz');
    Pool.fill(h * .7); g.run(8); const at = Jelly.cy, wet = []; assert.ok(at < home - 40, 'schwimmt auf: ' + [home, at]);
    g.run(1, () => { for (const s of [-1, 1]) wet.push(Pool.surface(Math.min(w - 6, Math.max(6, Jelly.cx + s * (Jelly.w / 2 + 14))))); }); const line = middle(wet); assert.ok(at - Jelly.h / 2 < line && at + Jelly.h / 2 > line - 6, 'halb im Wasser: ' + [at, line]);
    Jelly.put(Jelly.cx, Jelly.cy + 70); let low = Jelly.cy; g.run(.5); assert.ok(Jelly.cy < low - 20, 'untergetaucht schnellt er hoch: ' + (low - Jelly.cy)); g.run(5); assert.ok(Math.abs(Jelly.cy - at) < 40, 'und beruhigt sich bis auf sanfte Wellen: ' + [at, Jelly.cy]);
    Pool.fill(h * .97); for (let i = 0; i < 30 && !Jelly.gone; i++) g.run(1, () => { for (let k = 0; k < 6 && Pool.n < Pool.most; k++) Pool.add1(Math.random() * w, h * .5, 0, 0, [1, 0, 0]); });      // es läuft immer etwas nach
    assert.ok(Jelly.gone, 'treibt hinaus: ' + Jelly.cy); assert.equal(g.el('bPlay').style.visibility, 'hidden');
    Menu.layout(); g.run(1); assert.ok(Jelly.gone && Jelly.cy < -100, 'bleibt weg bis zum Neuladen');
  }
});

test('Neigen in jede Richtung und Schütteln: das ganze Becken läuft dorthin, die Strahlen fallen gerade', async () => {
  const g = menu(), { Tilt, Pool, Settings, Store, Acts } = g.T; let answer = 'denied', asked = 0;
  const heart = () => { let x = 0, y = 0; for (let k = 0; k < Pool.n; k++) { x += Pool.x[k]; y += Pool.y[k]; } return [x / Pool.n, y / Pool.n]; };
  g.window.DeviceOrientationEvent = Object.assign(function () {}, { requestPermission: async () => { asked++; return answer; } });       // auch Chrome kennt diese Frage inzwischen
  Tilt.read({ beta: null, gamma: null }); assert.equal(Tilt.live, false); g.run(1); assert.deepEqual([Tilt.gx, Tilt.gy], [0, 1], 'ohne Sensor bleibt alles gerade');
  Settings.toggle('tilt'); await new Promise(r => setTimeout(r, 5)); assert.equal(asked, 1); assert.equal(Store.data.settings.tilt, null, 'abgelehnt: nichts gespeichert');
  Pool.fill(200); g.run(1); const rest = heart(); assert.ok(Math.abs(rest[0] - 187) < 8);
  Tilt.read({ beta: 20, gamma: 60 }); assert.ok(Tilt.live); const q = Acts.run(Acts.front, 60, -14, 9, 1); g.run(3); assert.ok(heart()[0] > 235, 'läuft nach rechts: ' + heart()); assert.ok(Math.abs(q.foot - q.x) < 6, 'Strahl fällt gerade');
  Tilt.read({ beta: 20, gamma: -60 }); g.run(3); for (let i = 0; i < 6; i++) { g.run(1); assert.ok(heart()[0] < 125, 'nach links, und dort bleibt es: ' + [i, ...heart()]); }
  Tilt.read({ beta: -80, gamma: 0 }); g.run(4); assert.ok(heart()[1] < 330, 'auf dem Kopf nach oben: ' + heart());
  for (let k = 0; k < Pool.n; k++) assert.ok(Pool.x[k] >= 0 && Pool.x[k] <= 375 && Pool.y[k] >= 0 && Pool.y[k] <= 760, 'bleibt im Bild');
  Tilt.read({ beta: 80, gamma: 0 }); g.run(8); const speed = () => { let s = 0; for (let k = 0; k < Pool.n; k++) s += Math.hypot(Pool.vx[k], Pool.vy[k]); return s / Pool.n; }, calm = speed();
  for (let i = 0; i < 40; i++) { Tilt.move({ acceleration: { x: 26 * Math.sin(i * .45), y: 20 * Math.cos(i * .37) } }); g.run(1 / 60); } assert.ok(Tilt.shake > .4 && speed() > calm * 3, 'Schütteln wirbelt auf: ' + [calm, speed()]); g.run(5); assert.ok(Tilt.shake < .05 && speed() < 130, 'dann beruhigt es sich: ' + speed());
  Settings.toggle('tilt'); await new Promise(r => setTimeout(r, 5)); assert.equal(Store.data.settings.tilt, false); g.run(3); assert.ok(Math.abs(Tilt.gx) < .01);
  answer = 'granted'; Tilt.live = false; Settings.toggle('tilt'); await new Promise(r => setTimeout(r, 5)); assert.equal(asked, 2); assert.equal(Store.data.settings.tilt, true);
});

test('Das Wasser wird nicht mehr oder weniger, und die Farben mischen sich nur langsam', () => {
  const g = menu(), { Pool, Jelly } = g.T; Jelly.gone = true; Jelly.leave(); Pool.fill(260, ['#ff0000', '#0000ff']); g.run(4); const n = Pool.n;      // so lange braucht Klecks, bis er hineingeplumpst ist und gespritzt hat
  let pure = 0; g.run(6); assert.equal(Pool.n, n); for (let k = 0; k < n; k++) if (Math.max(Pool.r[k], Pool.b[k]) > .85) pure++; assert.ok(pure > n * .65, 'nach zehn Sekunden meist noch rein: ' + pure + ' von ' + n);
  const area = Pool.n * Pool.area / 375; let top = 0; for (let x = 20; x < 360; x += 20) top += (760 - Pool.surface(x)) / 17; assert.ok(Math.abs(top - area) < 26, 'Pegel passt zur Menge: ' + [top, area]);
});

test('Langsames Gerät: weniger Teilchen und gröberes Becken, die Farbe und der Pegel bleiben', () => {
  const g = menu(), { Pace, Fluid, Pool, Acts } = g.T; Pace.level = 0; Pace.time = 0; Pool.fit(); const cap = Fluid.cap, most = Acts.most, big = Pool.cap;
  Pool.fill(200, ['#ff0000']); const level = Pool.level;
  for (let i = 0; i < 400; i++) Pace.feel(30, .1);
  assert.equal(Pace.level, 2); assert.ok(Fluid.cap < cap && Acts.most < most + 1); Pool.fit(); assert.ok(Pool.cap < big * .5); assert.ok(Math.abs(Pool.level - level) < level * .25, 'Pegel ' + [level, Pool.level]); const m = Pool.mean(); assert.ok(m[0] > 200 && m[2] < 60, 'rot bleibt rot: ' + m);
  g.T.advance(1 / 60);
});

test('Zusammengequetscht: Auch in einer viel zu vollen Ecke wird kein Teilchen schneller als erlaubt', () => {
  const { T, stop } = start(); stop(); const t = new T.Tank(); t.fit(0, 0, 200, 200, 5, 900); for (let i = 0; i < 900; i++) t.add(3 + Math.random() * 22, 175 + Math.random() * 22, 0, 0, [1, 0, 0]);      // zwanzigmal so dicht wie Wasser
  let most = 0; for (let k = 0; k < 120; k++) { t.step(1 / 60, 0, 1000); for (let i = 0; i < t.n; i++) { most = Math.max(most, Math.hypot(t.vx[i], t.vy[i])); assert.ok(t.x[i] >= 0 && t.x[i] <= 200 && t.y[i] >= 0 && t.y[i] <= 200); } } assert.ok(most > 300 && most <= t.vmax + 1, 'schnellstes Teilchen: ' + most);
});

test('Güte: Ein kurzer Aussetzer ändert nichts, dauerhaft langsam schaltet zurück, danach erholt es sich, ohne hin und her zu springen', () => {
  const g = start(), { Pace } = g.T; g.stop(); const los = (ms, s) => { for (let i = 0; i < s * 60; i++) Pace.feel(ms, 1 / 60); }, neu = (best = 1.6) => Object.assign(Pace, { ms: 3, time: 10, level: 0, rich: best, best, slow: 0, wait: 12, rise: 1e9 }), wo = () => [Pace.rich, Pace.level];
  neu(); for (let k = 0; k < 8; k++) { los(40, .4); los(4.8, 4); } assert.deepEqual(wo(), [1.6, 0], 'acht Aussetzer von 0,4 Sekunden'); los(20, 40); assert.deepEqual(wo(), [1, 2], 'dauerhaft langsam');
  los(3, 5); assert.ok(Pace.level === 1, 'eine Stufe nach der anderen: ' + wo()); los(3, 30); assert.deepEqual(wo(), [1.6, 0], 'wieder volle Güte');
  neu(1); Pace.level = 1; let wechsel = 0, alt = 1; for (let i = 0; i < 300 * 60; i++) { Pace.feel(Pace.level ? 3.4 : 12, 1 / 60); if (Pace.level !== alt) { wechsel++; alt = Pace.level; } } assert.ok(wechsel <= 7, 'in fünf Minuten höchstens ein paar Versuche: ' + wechsel);
});

test('Umstellen der Güte: Das Becken strömt weiter, die Farbe zieht mit um, das Labor bleibt stehen', () => {
  const g = menu(1280, 800), { Pool, Pace } = g.T; Pace.rich = 1.6; Pool.fit(); Pool.fill(400, ['#ff0000', '#0000ff']); for (let i = 0; i < Pool.n; i++) { Pool.vx[i] = 120; Pool.vy[i] = -30; } const n = Pool.n; Pool.carry = false; Pace.rich = 1; Pool.fit(); assert.ok(Pool.n < n * .8 && Pool.n > n * .4); assert.ok(Pool.carry, 'das Farbbild darf mit'); let v = 0; for (let i = 0; i < Pool.n; i++) v += Pool.vx[i] / Pool.n; assert.ok(Math.abs(v - 120) < 1, 'strömt weiter: ' + v);
  const b = require('./rig')(1280, 800), { Rig } = b, P = b.T.Pace; P.rich = 1.6; Rig.step(); Rig.load('damm'); b.run(2.5); const zeit = Rig.time, kisten = Rig.crew.list.map(q => [q.x, q.y]); P.rich = 1; b.run(1 / 60); assert.ok(Rig.time >= zeit, 'beginnt nicht von vorn: ' + [zeit, Rig.time]); Rig.crew.list.forEach((q, i) => assert.ok(Math.hypot(q.x - kisten[i][0], q.y - kisten[i][1]) < 12)); assert.ok(b.t.n <= b.t.cap && b.t.n > 500); b.run(1); assert.ok(b.t.n > 500);
});
