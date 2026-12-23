// Wärme im Labor: Eis, Dampf, Lava und Luftblasen
const test = require('node:test'), assert = require('node:assert'), bench = require('./rig');
const mean = (t, f = () => true) => { let m = 0, k = 0; for (let i = 0; i < t.n; i++) if (f(i)) { m += t.heat[i]; k++; } return k ? m / k : 0; };
const water = t => t.n + t.mist.reduce((a, q) => a + q.w, 0) + t.airs.reduce((a, q) => a + q.w, 0) + Object.values(t.dew || {}).reduce((a, q) => a + q, 0);

test('Eis schwimmt, kühlt das Wasser und schmilzt ganz; aus seiner Fläche wird Wasser', () => {
  const g = bench(900, 700), { Rig: R, t } = g; R.load('leer'); R.fill(0, .5, 1, 1, 5, null, 75); const n = t.n, b = R.put('eis', R.w * .5, R.h * .4, 70), area = b.area, warm = mean(t); g.run(3);
  assert.ok(R.crew.list.includes(b) && b.bw < 70, 'es ist kleiner: ' + b.bw.toFixed(0)); assert.ok(b.y < R.h * .6 && b.y > R.h * .36, 'es schwimmt: ' + (b.y / R.h).toFixed(2)); g.run(45);
  assert.ok(!R.crew.list.includes(b), 'alles geschmolzen'); assert.ok(Math.abs((t.n - n) * t.area - area) < area * .12, 'Wasser dazu: ' + ((t.n - n) * t.area).toFixed(0) + ' aus ' + area.toFixed(0)); assert.ok(mean(t) < warm - 2, 'kälter als vorher'); g.stop();
});

test('Kochtopf: Blasen und Dampf entstehen, es tropft zurück, kein Teilchen geht verloren', () => {
  const g = bench(900, 700), { Rig: R, t } = g; R.load('kochen'); const n = t.n; let airs = 0, mist = 0; g.run(14, () => { airs = Math.max(airs, t.airs.length); mist = Math.max(mist, t.mist.length); });
  assert.ok(airs > 3 && mist > 20, 'Blasen ' + airs + ', Dampf ' + mist); assert.ok(Math.abs(water(t) - n) <= 2, 'Wasser ' + n + ' → ' + water(t)); let top = 0; g.run(6, () => { for (let i = 0; i < t.n; i += 7) if (t.y[i] < R.h * .3) top++; }); assert.ok(top > 0, 'von oben tropft es');
  R.plates[0].on = false; g.run(30); assert.ok(mean(t) < 101 && t.mist.length < 20, 'ohne Platte beruhigt es sich: ' + mean(t).toFixed(0) + ' Grad, Dampf ' + t.mist.length); assert.ok(Math.abs(water(t) - n) <= 2); g.stop();
});

test('Lava wird am Boden zu Stein; Stein hält Wasser und Kisten und lässt sich löschen', () => {
  const g = bench(900, 700), { Rig: R, t } = g; R.load('lava'); g.run(24); const k = t.rocks.length; assert.ok(k > 150, 'Stein: ' + k); assert.ok(t.rocks.every(q => q.x >= 0 && q.x <= R.w && q.y >= 0 && q.y <= R.h)); let mist = t.mist.length; assert.ok(mist > 0, 'es dampft');
  let deep = 0; for (let i = 0; i < t.n; i++) if (t.gapAt(t.x[i], t.y[i]) < -t.s * .5) deep++; assert.ok(deep < t.n * .02, 'im Stein steckt nichts: ' + deep);
  R.lay(); assert.equal(t.rocks.length, k); const q = t.rocks[k >> 1]; assert.ok(t.gapAt(q.x, q.y) < 0, 'auch neu aufgebaut ist er fest'); R.rub = true; R.tool = 'wall'; R.erase(q.x, q.y); assert.ok(t.rocks.length < k); R.load('leer'); assert.equal(t.rocks.length, 0); assert.equal(t.heats, 0); g.stop();
});

test('Luftblasen steigen auf, werden zu größeren und platzen oben; Wasser bleibt gleich viel', () => {
  const g = bench(900, 700), { Rig: R, t } = g; R.load('leer'); R.fill(0, .3, 1, 1, 5); g.run(1); const n = t.n; t.bubble(R.w * .5, R.h * .9, 500); t.bubble(R.w * .5 + 14, R.h * .9, 400); const b = t.airs[0]; g.run(.6); assert.ok(b.y < R.h * .84, 'sie steigt: ' + (b.y / R.h).toFixed(2)); assert.equal(t.airs.length, 1, 'aus zwei wird eine'); assert.ok(b.a > 890);
  g.run(6); assert.equal(t.airs.length, 0, 'oben geplatzt'); assert.equal(t.n, n); g.run(1); assert.equal(t.heats, 0, 'danach rechnet die Wärme nicht mehr'); R.ink = 10; R.use('pour'); R.down(g.e(.5, .8)); g.run(1); R.up(); assert.ok(t.airs.length > 2, 'mit dem Finger'); assert.equal(t.n, n); g.stop();
});

test('Neue Szenen laufen in Hoch- und Querformat, Drehen und jede Ansicht stören nicht', () => {
  const g = bench(375, 812), { Rig: R, t } = g; for (const id of ['eis', 'kochen', 'lava', 'blasen']) { R.load(id); g.run(4); assert.ok(g.all((x, y) => x >= -.001 && x <= 1.001 && y >= -.001 && y <= 1.002) === t.n, id); for (let i = 0; i < t.n; i++) assert.ok(Number.isFinite(t.heat[i]) && t.heat[i] > -5 && t.heat[i] < 1101, id + ' ' + t.heat[i]); for (const v of ['farbe', 'teile', 'waerme', 'druck']) { R.view = v; g.run(.05); g.T.render(1); } R.view = 'farbe'; }
  R.load('lava'); g.run(12); const k = t.rocks.length; g.window.innerWidth = 812; g.window.innerHeight = 375; g.T.layout(true); R.layout(); assert.equal(t.rocks.length, k); assert.ok(t.rocks.every(q => q.x <= R.w + 1 && q.y <= R.h + 1), 'der Stein dreht sich mit'); g.run(1); g.T.render(1); g.stop();
});
