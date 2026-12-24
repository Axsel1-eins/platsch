'use strict';
// Labor: Werkzeuge, Zeit, Röntgenblick, Link
const test = require('node:test'), assert = require('node:assert');
const bench = require('./rig'), { start } = require('./harness');

test('Gießen, eine Schale malen, darin sammelt es sich; gelöscht läuft es aus', () => {
  const g = bench(), { Rig: R, t } = g; R.load('leer'); assert.equal(t.n, 0); R.use('wall'); g.line([.2, .5], [.25, .7], [.75, .7], [.8, .5]); assert.equal(R.walls.length, 1); assert.ok(R.walls[0].own);
  R.use('pour'); R.ink = 2; R.down(g.e(.5, .2)); g.run(2); R.up(); const n = t.n; assert.ok(n > 100, 'gegossen: ' + n); g.run(2); assert.equal(t.n, n, 'losgelassen kommt nichts mehr'); const held = () => g.all((x, y) => x > .2 && x < .8 && y > .45 && y < .7); assert.ok(held() > n * .85, 'in der Schale: ' + held() + ' von ' + n);
  R.use('wall'); R.rub = true; R.down(g.e(.5, .7)); R.up(); assert.equal(R.walls.length, 0); g.run(3); assert.ok(held() < n * .1); assert.ok(g.all((x, y) => y > .85) > n * .7, 'liegt am Boden');
  R.rub = false; R.down(g.e(.5, .5)); R.up(); assert.equal(R.walls.length, 0, 'nur getippt gibt keine Wand'); for (let i = 0; i < R.OWN + 5; i++) g.line([.1, .02 + i * .02], [.2, .02 + i * .02]); assert.equal(R.walls.length, R.OWN, 'irgendwann ist Schluss');
});

test('Anhalten, ein Schritt, Zeitlupe', () => {
  const g = bench(), { Rig: R, t } = g; g.run(1.5); R.pause(); const at = t.x.slice(0, t.n), k = R.steps; g.run(1); assert.deepEqual(t.x.slice(0, t.n), at, 'steht still'); g.T.render(1); g.el('rgStep').onclick(); assert.equal(R.steps, k + 1); assert.notDeepEqual(t.x.slice(0, t.n), at, 'einen Schritt weiter'); assert.ok(R.still); g.run(1); assert.equal(R.steps, k + 1);
  g.el('rgPause').onclick(); assert.ok(!R.still); let was = R.time; g.run(1); const fast = R.time - was; g.el('rgSlow').onclick(); was = R.time; g.run(1); assert.ok(Math.abs(fast - 1) < .03 && Math.abs(R.time - was - .25) < .02, 'ein Viertel so schnell: ' + [fast, R.time - was]); g.el('rgSlow').onclick(); assert.ok(!R.slow);
});

test('Röntgenblick: Der Druck wächst mit der Tiefe wie im echten Wasser, die Ansicht ändert nichts am Ablauf', () => {
  const g = bench(), { Rig: R, t } = g; R.load('leer'); R.fill(0, .5, 1, 1, 1); R.view = 'druck'; g.run(6); const deep = v => { let s = 0; for (let i = 1; i < 10; i++) s += R.press(i / 10 * R.w, v * R.h); return s / 9; }, sum = [0, 0, 0]; g.run(1, () => { [.6, .75, .9].forEach((v, i) => { sum[i] += deep(v) / 120; }); });
  assert.ok(sum[0] < sum[1] && sum[1] < sum[2], 'tiefer ist mehr: ' + sum); const should = (.9 - R.high(.5)) * R.h * g.T.GRAVITY; assert.ok(sum[2] > should * .6 && sum[2] < should * 1.5, 'Druck unten ' + sum[2] + ', erwartet etwa ' + should); assert.equal(R.press(R.w / 2, R.h * .1), 0, 'in der Luft keiner');
  assert.ok(R.heat(0)[2] > 150 && R.heat(1)[0] > 240);
});

test('Umrühren bringt Schwung, und nur mit dem Werkzeug dafür', () => {
  const g = bench(), { Rig: R, t } = g, { Touch } = g.T; const go = tool => { R.load('leer'); R.fill(0, .5, 1, 1, 0); R.use(tool); g.run(2); Touch.kind = 'touch'; let top = 0; for (let i = 0; i < 60; i++) { const a = i * .15, p = g.e(.5 + Math.cos(a) * .25, .75 + Math.sin(a) * .15); if (!i) R.down(p); R.move(p); Touch.move(p.clientX, p.clientY); Touch.step(1 / 60); g.run(1 / 60); } R.up(); for (let i = 0; i < t.n; i++) top += Math.hypot(t.vx[i], t.vy[i]); Touch.lift(); return top / t.n; };
  const stir = go('stir'), wall = go('wall'); assert.ok(stir > 60 && stir > wall * 1.5, 'gerührt ' + stir + ', sonst ' + wall);
});

test('Leeren: erst das Wasser, dann alles andere; Drehen des Handys behält Wasser und Wände', () => {
  const g = bench(), { Rig: R, t } = g; R.load('fall'); g.run(2); R.use('clear'); assert.equal(t.n, 0); assert.equal(R.walls.length, 3); g.run(1); assert.equal(t.n, 0, 'die Hähne sind zu'); R.down(g.e(.24, .02)); assert.ok(R.taps[1].on, 'antippen dreht einen wieder auf'); g.run(1); assert.ok(t.n > 20);
  const full = t.n * t.area / (R.w * R.h), p = JSON.stringify(R.walls[0].p); g.window.innerWidth = 812; g.window.innerHeight = 375; g.T.layout(true); R.layout(); assert.ok(R.w > R.h, 'quer'); assert.ok(Math.abs(t.n * t.area / (R.w * R.h) - full) < full * .1); assert.equal(JSON.stringify(R.walls[0].p), p); assert.ok(Math.abs(R.walls[0].px[2][0] - .58 * R.w) < 1); g.run(1); g.T.render(1);
  R.use('clear'); R.use('clear'); assert.equal(R.scene, 'leer'); assert.equal(R.walls.length + R.taps.length, 0);
});

test('Der Link #labor führt gleich ins Labor, zurück geht es ins Startmenü; in der Spielauswahl steht es auch', () => {
  const g = start({ width: 375, height: 760, location: { hash: '#labor', pathname: '/platsch/', search: '' } }), { Screens, Rig, Coach } = g.T; g.stop(); assert.equal(Screens.now, 'rig'); Screens.reveal(); assert.ok(Rig.open && Rig.tank.n > 100); assert.equal(Coach.find(), 'rig', 'beim ersten Besuch mit Tutorial'); g.fire('hashchange'); assert.equal(Screens.now, 'rig', 'der Link stört nicht, wenn man schon da ist');
  g.el('rgBack').onclick(); Screens.reveal(); assert.equal(Screens.now, 'menu'); assert.ok(!Rig.open); const n = Rig.time; g.T.advance(.1); assert.equal(Rig.time, n, 'verlassen ruht es'); Screens.go('modes'); Screens.reveal(); g.el('gaRig').onclick(); Screens.reveal(); assert.equal(Screens.now, 'rig');
  const m = start({ width: 375, height: 760 }); m.stop(); assert.equal(m.T.Screens.now, 'menu', 'ohne Link beginnt alles wie immer');
});

test('Ein Seil hält in beide Richtungen: vom Körper zur Wand und von der Wand zum Körper', () => {
  for (const back of [false, true]) {
    const g = bench(900, 600), { Rig: R } = g, c = R.crew; R.load('leer'); R.tool = 'body'; const b = R.put('kiste', R.w / 2, R.h * .4), at = (x, y) => ({ clientX: x + R.x, clientY: y + R.y }), ends = [at(b.x, b.y), at(R.w / 2, 20)]; if (back) ends.reverse(); R.thing = 'seil'; R.down(ends[0]); R.move(ends[1]); R.up();
    assert.equal(c.joints.filter(j => j.nodes).length, 1); g.run(2); assert.ok(b.y < R.h * .55, 'hängt: ' + b.y / R.h); g.T.render(1); g.stop();
  }
});

test('Licht im Labor: Rückwand und Schattenkarte nur in der Farbansicht, einmal gebacken, neu bei neuer Größe', () => {
  const g = bench(), { Rig: R, T, t } = g, { Stoff } = T, seen = [], show = t.show; t.show = function (c, a, look, tone) { seen.push(look.sun); return show.call(this, c, a, look, tone); };
  R.load('gut'); T.render(1); const a = seen.pop(); assert.ok(a.wall && a.shade); assert.equal(a.shade.width, Math.ceil(R.w * .2)); T.render(1); const b = seen.pop(); assert.ok(b.wall === a.wall, 'die Wand wird nicht jedes Mal neu gemalt'); assert.ok(b.shade === a.shade);
  R.view = 'tempo'; T.render(1); assert.equal(seen.length, 0, 'der Röntgenblick bleibt dunkel und ohne Licht'); R.view = 'farbe'; assert.ok(Stoff.tiles(R.w + 40, R.h) !== a.wall); assert.equal([...Stoff.kept.keys()].filter(k => k.startsWith('wand')).length, 1, 'alte Wände werden weggeworfen');
});

test('Stoffe: Holz, Stein und Kugeln sind jedes Mal gleich, liegen in ihren Grenzen und werden nur einmal gerechnet', () => {
  const g = start({ width: 400, height: 700 }), { Stoff } = g.T, h = Stoff.grain(); g.stop(); assert.equal(h.length, 512 * 256); assert.ok(h.every(v => v >= 0 && v <= 1)); const mid = h.reduce((a, v) => a + v, 0) / h.length; assert.ok(mid > .15 && mid < .75, 'weder glatt noch schwarz: ' + mid); assert.ok(Stoff.grain() === h);
  assert.ok(Stoff.wood('#efbf7f', '#a9682f') === Stoff.wood('#efbf7f', '#a9682f')); assert.ok(Stoff.crate(40, 40, 1, 2) === Stoff.crate(40, 40, 1, 2)); assert.ok(Stoff.crate(40, 40, 1, 2) !== Stoff.crate(40, 40, 2, 2)); for (const f of ['shine', 'iron', 'rust', 'stone']) assert.ok(Stoff[f]() === Stoff[f](), f); assert.ok(Stoff.beach(0) === Stoff.beach(0));
  for (let i = 0; i < 60; i++) { const v = Stoff.noise(i * 3.7 - 90, i * 1.3); assert.ok(v >= 0 && v <= 1); } for (let i = 0; i < 400; i++) Stoff.crate(20 + i, 30, 0, 0); assert.ok(Stoff.kept.size <= 162, 'der Vorrat wächst nicht endlos');
});
