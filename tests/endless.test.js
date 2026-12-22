'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');

const KEY = 'reagenz-sortierer-v2', FAR = [1e3, 12345, 1e6, 1999999999];

test('Endlos: Blindmodus, Wenige Züge, Aufträge und Zeitrennen ohne Uhr haben auch ganz weit oben lösbare Level', () => {
  const g = start(), { Modes, mixLevel, Logic, solve } = g.T; g.stop();
  const play = (T, path, what) => { T = Logic.copy(T); for (const m of path) { assert.ok(Logic.legal(T, m.a, m.b), what); Logic.move(T, m.a, m.b, Logic.amount(T, m.a, m.b)); } assert.ok(Logic.won(T), what); };
  for (const n of FAR) {
    for (const mode of ['blind', 'few']) { const q = Modes.level(mode, n), r = solve(q.tubes, 60000); assert.ok(r.ok, mode + n); play(q.tubes, r.path, mode + n); if (mode === 'few') assert.ok(q.limit > q.par && q.par <= r.path.length, 'die Züge reichen'); }
    const m = mixLevel(n), a = solve(m.tubes, 60000); assert.ok(a.ok); play(m.tubes, a.path, 'mix' + n);
  }
  for (let n = 0; n < 60; n++) { const q = Modes.mixed(Modes.shape('calm', n), 77 + n); play(q.tubes, q.path, 'ohne Uhr ' + n); }
});

test('Endlos: Nach Level 22 gleicht kein Stück der Reihe dem anderen, davor bleibt alles wie gewohnt', () => {
  const g = start(), { Modes, mixSpec } = g.T; g.stop();
  for (let n = 1; n <= 22; n++) for (const m of ['blind', 'few']) assert.deepEqual(JSON.parse(JSON.stringify(Modes.shape(m, n))), { colors: Modes.colors(m, n), empty: 2, specials: [] });
  const forms = (a, b, f) => new Set(Array.from({ length: b - a }, (_, i) => f(a + i))).size, text = m => n => JSON.stringify(Modes.shape(m, n)), avg = (m, a, k) => { let s = 0; for (let n = a; n < a + k; n++) s += Modes.shape(m, n).colors; return s / k; };
  for (let a = 23; a < 4000; a += 397) { assert.ok(forms(a, a + 40, text('blind')) > 14, 'Blindmodus ab ' + a); assert.ok(forms(a, a + 40, text('few')) > 4, 'Wenige Züge ab ' + a); assert.ok(forms(a, a + 40, n => { const q = mixSpec(n); return [q.orders, q.share, q.same].join(); }) > 14, 'Aufträge ab ' + a); }
  for (const m of ['blind', 'few']) assert.ok(avg(m, 1000, 300) > avg(m, 23, 60) + 1, m + ' wird im Schnitt schwerer');
  assert.ok([...'LFVZ'].every(k => Array.from({ length: 80 }, (_, i) => Modes.shape('blind', 30 + i)).some(q => q.specials.includes(k))), 'alle Spezialgläser kommen vor');
});

test('Endlos: Farbfluss und Klecks gehen nach jedem Level weiter, auch weit jenseits von 500', () => {
  const g = start({ width: 375, height: 760 }), { River: R, Worlds: W, Klecks: K, Screens, Coach } = g.T; g.stop(); Coach.tick = () => {}; Screens.go('river'); Screens.reveal();
  const seen = new Set(); for (const n of [501, 502, 777, 5000, 123456, 9999998]) { const m = W.get(n); assert.ok(m.pipes.length > 1 && m.drinks.length && m.way.length && m.three > 0, 'Level ' + n); seen.add(JSON.stringify([m.pipes, m.drinks, m.walls])); R.data.max = Math.max(R.data.max, n); R.start(n); assert.equal(R.level, n); for (let i = 0; i < 120; i++) R.step(); g.T.render(1); }
  assert.equal(seen.size, 6); for (const n of [100, 5000, 1e6]) { const m = K.plan(n); assert.ok(m.wishes.length && m.pipes.length && m.wishes.every(w => w.n > 0), 'Klecks ' + n); }
});

test('Endlos: Ein angefangenes Level aus einer älteren Fassung beginnt neu, statt falsch weiterzulaufen', () => {
  const run = (level, form) => start({ storage: { [KEY]: JSON.stringify({ v: 2, current: { level: 3 }, modes: { blind: { max: level, current: { level, moves: [[0, 9], [1, 9]], ...(form ? { form } : {}) }, results: { 1: { moves: 9, stars: 3 } } } } }) } });
  let g = run(40); g.stop(); let b = g.T.Store.data.modes.blind; assert.equal(b.current.level, 40); assert.equal(b.current.moves.length, 0); assert.equal(b.max, 40); assert.equal(b.results[1].stars, 3, 'Sterne bleiben');
  g = run(40, 2); g.stop(); assert.equal(g.T.Store.data.modes.blind.current.moves.length, 2); g = run(12); g.stop(); assert.equal(g.T.Store.data.modes.blind.current.moves.length, 2, 'die ersten Level sind unverändert');
});
