'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));
const settle = async g => { while (g.T.pours.length || g.T.transfers.length) await wait(1); };

test('Mischregeln: gleich viel verbraucht, doppelt so viel Ergebnis, umkehrbar', () => {
  const g = start(), { Logic, Position, mixOf } = g.T; g.stop();
  const T = Position.read('4M35:6246/2224//'), before = Position.write(T);
  assert.equal(Logic.amount(T, 0, 1), 0, 'Rot auf Blau: ein Glas ist voll');
  Logic.move(T, 1, 2, 1); assert.deepEqual(T[2], [4]);
  const m = { a: 1, b: 2, n: Logic.amount(T, 1, 2), mix: Logic.mixes(T, 1, 2) }, mid = Position.write(T);
  assert.equal(m.n, 1, 'nur so viel, wie Partner da ist'); assert.deepEqual(m.mix, [2, 4, 5]);
  Logic.move(T, 1, 2, m.n); assert.deepEqual(T[2], [5, 5]); assert.deepEqual(T[1], [2, 2]);
  assert.equal(Logic.amount(T, 1, 2), 0, 'Gemischtes nimmt nichts mehr an'); Logic.back(T, m); assert.equal(Position.write(T), mid);
  assert.equal(mixOf(3, 5), -1); assert.ok(before.startsWith('4M35:')); assert.equal(Logic.mixes(Position.read('4:0011/1100//'), 0, 1), null);
  const S = Position.read('4M266:2222/666/6/6666/'); assert.ok(Logic.closed(S, 0) && Logic.closed(S, 3));
  for (const bad of ['4M35:2646/2244//', '4M3:6622/2/', '4M30:0000/6622/', '4M3:V6622/']) assert.throws(() => Position.read(bad), bad);
});

test('Mischlevel 1 bis 300: Aufträge gehen auf, Solver findet die Lösung, schnell', () => {
  const g = start(), { mixLevel, mixSpec, Logic, Position, solve } = g.T; g.stop();
  for (let L = 1; L <= 300; L++) {
    const t = performance.now(), r = mixLevel(L), ms = performance.now() - t, T = Logic.copy(r.tubes);
    assert.ok(ms < 1200, L + ': ' + ms); assert.equal(T.orders.length, mixSpec(L).orders); assert.ok(T.orders.some(c => [3, 5, 7, 8, 14].includes(c)), 'ohne Mischen ist es kein Mischlevel');
    const s = solve(T, 20000); assert.equal(s.path.length, r.par);
    for (const m of s.path) { assert.equal(Logic.amount(T, m.a, m.b), m.n); Logic.move(T, m.a, m.b, m.n); }
    assert.ok(Logic.won(T)); assert.deepEqual(Position.read(Position.write(r.tubes)), r.tubes);
  }
});

test('Solver im Mischlabor stimmt mit einer vollständigen Suche überein', () => {
  const g = start(), { Logic, Position, solve } = g.T; g.stop();
  const brute = first => { const seen = new Set(), todo = [first]; while (todo.length) { const T = todo.pop(), k = Position.write(T); if (seen.has(k)) continue; seen.add(k); if (Logic.won(T)) return true; for (let a = 0; a < T.length; a++) for (let b = 0; b < T.length; b++) if (Logic.legal(T, a, b)) { const N = Logic.copy(T); Logic.move(N, a, b, Logic.amount(T, a, b)); todo.push(N); } } return false; };
  let seed = 5, yes = 0, no = 0; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  const sets = [['3', '6622'], ['36', '66662266'], ['35', '66222244'], ['26', '22226666'], ['57', '22446644']];
  for (let i = 0; i < 300; i++) {
    const [orders, all] = sets[rnd(sets.length)], u = [...all]; for (let j = u.length - 1; j; j--) { const k = rnd(j + 1); [u[j], u[k]] = [u[k], u[j]]; }
    const n = rnd(2) ? 4 : 3, p = []; for (let j = 0; j < u.length; j += n) p.push(u.slice(j, j + n).join('')); if (rnd(2)) p.push(''); if (p.length < 2) p.push('');
    const text = '4M' + orders + ':' + p.join('/'), T = Position.read(text), want = brute(T), r = solve(T, 1e6);
    assert.equal(r.status, want ? 'solvable' : 'unsolvable', text); if (want) yes++; else no++;
  }
  assert.ok(yes > 40 && no > 20, yes + '/' + no);
});

test('Mischlabor spielen: Rezepttafel, Aufträge, rückgängig, eigener Fortschritt', async t => {
  let g = start(); let { Game, Screens, Store, Lab } = g.T;
  g.WS.speed(10); const own = JSON.stringify(Store.data.current);
  g.el('bMix').onclick(); g.el('huStart').onclick(); Screens.reveal(); assert.equal(Screens.now, 'mixer'); g.el('mxJobs').onclick(); Screens.reveal(); assert.equal(Game.free, 'mix'); assert.ok(g.el('vRecipes').classList.contains('on')); g.el('bRecipesOk').onclick();
  assert.equal(g.el('orders').hidden, false); assert.equal(Lab.chips.length, Game.tubes.orders.length);
  const path = g.T.solve(Game.tubes, 20000).path, i = path.findIndex(m => m.mix || 0), first = g.WS.exportPosition();
  let mixed = false;
  for (const m of path) {
    const mix = g.T.Logic.mixes(Game.tubes, m.a, m.b), was = g.WS.exportPosition();
    Game.tap(m.a); Game.tap(m.b); await settle(g);
    assert.ok(g.T.glasses.every((x, k) => Math.abs(g.T.volume(x) - Game.tubes[k].length) < 1e-6));
    if (mix && !mixed && !Game.won) { mixed = true; Game.undo(); await settle(g); assert.equal(g.WS.exportPosition(), was); Game.tap(m.a); Game.tap(m.b); await settle(g); }
    if (Game.hist.length === 2 && !Game.won) { const pos = g.WS.exportPosition(), h = start({ storage: { ...g.storage } }); h.T.Screens.playTrack('mix'); assert.equal(h.WS.exportPosition(), pos, 'nach dem Neuladen'); h.stop(); }
  }
  assert.ok(Game.won && i !== null && first); assert.ok(Lab.chips.every(c => c.textContent === '✓'));
  assert.equal(Store.data.mix.max, 2); assert.equal(Store.data.mix.results[1].stars, 3); assert.equal(JSON.stringify(Store.data.current), own); assert.equal(Store.data.max, 1);
  Game.next(); assert.equal(Game.free + Game.level, 'mix2'); assert.equal(g.WS.state().mode, 'mix');
  assert.equal((await g.WS.autoplay({ delay: 0 })).status, 'won');
  Screens.home(); g.el('bClassic').onclick(); g.el('huStart').onclick(); assert.equal(Game.free, ''); assert.equal(g.el('orders').hidden, true);
  const code = Store.write(); assert.deepEqual(Store.readCode(code), Store.data); g.stop();
  g = start({ storage: { 'reagenz-sortierer-v2': JSON.stringify({ v: 2, current: { level: 3 }, mix: { max: 'x', current: { level: -4, moves: [1, [9, 9], ['a']] }, results: { 1: 5 } } }) } }); t.after(() => g.stop());
  g.T.Screens.playTrack('mix'); assert.equal(g.T.Game.level, 1); assert.equal(g.T.Game.hist.length, 0);
});

test('Autoplay löst größere Mischlevel in der Anzeige ohne Volumenfehler', async t => {
  const g = start(), { WS, T } = g; t.after(() => g.stop()); WS.speed(10);
  for (const l of [6, 12, 18, 40]) { WS.loadPosition(T.Position.write(T.mixLevel(l).tubes)); assert.equal((await WS.autoplay({ delay: 0 })).status, 'won'); T.glasses.forEach((x, k) => assert.ok(Math.abs(T.volume(x) - T.Game.tubes[k].length) < 1e-6)); }
});
