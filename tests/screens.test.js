'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
const wait = ms => new Promise(r => setTimeout(r, ms));

const solveLevel = async g => {                            // spielt das offene Level mit Tippen durch
  const { Game } = g.T;
  for (const m of g.T.solve(Game.tubes, 60000).path) { Game.tap(m.a); Game.tap(m.b); while (g.T.pours.length) await wait(1); }
  assert.ok(Game.won);
};

test('Level-Formeln: 1 bis 1000 und sehr große Nummern lösbar, wiederholbar, passend zur Formel', () => {
  const g = start(), { buildLevel, levelSpec, solve, Logic } = g.T; g.stop();
  const seen = new Set(), mean = [];
  const check = L => {
    const spec = levelSpec(L), r = buildLevel(L, 2), T = r.tubes.map(t => t.slice()), s = solve(T, 12000);
    for (const m of s.path) Logic.move(T, m.a, m.b, m.n);
    assert.ok(s.ok && Logic.won(T), 'Level ' + L); assert.equal(s.path.length, r.par);
    assert.ok(spec.colors >= 3 && spec.colors <= 10);
    assert.equal(r.tubes.length, spec.colors + spec.empty); assert.equal(new Set(r.tubes.flat()).size, spec.colors);
    assert.equal(r.boss, L % 10 === 0);
    seen.add(JSON.stringify(r.tubes));
    return r.score;
  };
  for (let L = 1; L <= 1000; L++) { const i = Math.floor((L - 1) / 100); mean[i] = (mean[i] || 0) + check(L) / 100; }
  assert.equal(seen.size, 1000);
  for (let i = 1; i < 6; i++) assert.ok(mean[i] > mean[i - 1], 'Schwierigkeit steigt: ' + mean);
  for (const L of [10000, 1000000, 1000000000, 1999999999]) { check(L); assert.deepEqual(buildLevel(L, 2), buildLevel(L, 2)); }
  assert.equal(levelSpec(1).colors, 3);
});

test('Navigation: Menü, Übersicht, Spiel, Einstellungen und Zurück', async t => {
  const g = start(), { Screens, Game } = g.T; t.after(() => g.stop());
  assert.equal(Screens.now, 'menu');
  g.el('bLevels').onclick(); assert.equal(Screens.now, 'levels');
  Screens.playLevel(1); assert.equal(Screens.now, 'game');
  g.el('bPause').onclick(); assert.ok(g.el('vPause').classList.contains('on'));
  g.el('bPauseSettings').onclick(); assert.equal(Screens.now, 'settings'); assert.ok(!g.el('vPause').classList.contains('on'));
  g.history.back(); assert.equal(Screens.now, 'game');
  g.history.back(); assert.equal(Screens.now, 'levels');
  g.history.back(); assert.equal(Screens.now, 'menu');
  g.el('bPlay').onclick(); Screens.go('settings'); Screens.home(); assert.equal(Screens.now, 'menu');
  Screens.playLevel(5); assert.equal(Screens.now, 'menu', 'gesperrte Level öffnen sich nicht'); assert.equal(Game.level, 1);
});

test('Ohne Browserverlauf funktioniert die Navigation trotzdem', () => {
  const g = start({ noHistory: true }), { Screens } = g.T; g.stop();
  Screens.go('levels'); Screens.playLevel(1); Screens.go('settings'); Screens.back(); assert.equal(Screens.now, 'game'); Screens.home(); assert.equal(Screens.now, 'menu');
});

test('Lösen schaltet frei, Wiederholen und Aufgeben verlieren keinen Fortschritt', async t => {
  const g = start(), { Screens, Game, Store } = g.T; t.after(() => g.stop());
  g.WS.speed(10);
  g.el('bPlay').onclick(); await solveLevel(g);
  assert.equal(Store.data.max, 2); assert.equal(Store.data.results[1].stars, 3);
  Game.next(); assert.equal(Game.level, 2);
  await solveLevel(g); Game.next(); assert.equal(Game.level, 3);
  const m = g.WS.legalMoves()[0]; Game.tap(m.from); Game.tap(m.to); while (g.T.pours.length) await wait(1);
  const mine = g.WS.exportPosition();
  Screens.playLevel(1); assert.equal(g.WS.state().mode, 'replay'); await solveLevel(g);
  Game.next(); assert.equal(Game.level, 2); assert.equal(g.WS.state().mode, 'replay');
  await solveLevel(g); Game.next();
  assert.equal(Game.level, 3); assert.equal(g.WS.state().mode, 'campaign'); assert.equal(g.WS.exportPosition(), mine);
  assert.equal(Store.data.max, 3);
  Game.giveUp(); assert.equal(Screens.now, 'levels'); assert.equal(Game.level, 3); assert.equal(Game.hist.length, 0); assert.deepEqual(Store.data.current.moves, []);
});

test('Sieg, während man ins Menü geht: Weiterspielen öffnet das nächste Level', async t => {
  const g = start(), { Screens, Game } = g.T; t.after(() => g.stop());
  g.WS.speed(10); g.el('bPlay').onclick(); await solveLevel(g);
  Screens.home(); await wait(750);
  assert.ok(!g.el('vWin').classList.contains('on'), 'kein Gewinnfenster über dem Menü');
  g.el('bPlay').onclick(); assert.equal(Game.level, 2); assert.equal(Game.won, false);
});

test('Verlassen des Spielfelds stoppt die Engine, die API holt es zurück', async t => {
  const g = start(), { Screens } = g.T, { WS } = g; t.after(() => g.stop());
  assert.equal(Screens.now, 'menu');
  const a = WS.autoplay({ delay: 5000 }); assert.equal(Screens.now, 'game');
  Screens.home(); assert.equal((await a).status, 'stopped');
  const m = WS.legalMoves()[0]; await WS.move(m.from, m.to); assert.equal(Screens.now, 'game');
});

test('Einstellungen bleiben gespeichert, Sichern und Laden, Löschen fragt nach', async t => {
  let g = start(); const { Store, Settings } = g.T;
  Settings.toggle('symbols'); Settings.toggle('calm'); Settings.toggle('effects'); Settings.toggle('sound');
  Store.data.max = 12; Store.data.current = Store.begin(12); Store.data.results[4] = { moves: 9, stars: 2, engine: false }; Store.flush();
  const code = Store.write(); g.stop();
  g = start({ storage: g.storage }); t.after(() => g.stop());
  assert.deepEqual(g.T.Store.data.settings, { effects: false, calm: true, symbols: true }); assert.equal(g.T.Store.data.sound, false); assert.equal(g.WS.state().level, 12);
  let w = g.T.Settings.wipe(); g.el('bAskNo').onclick(); await w; assert.equal(g.T.Store.data.max, 12);
  w = g.T.Settings.wipe(); g.el('bAskYes').onclick(); await w; assert.equal(g.T.Store.data.max, 1); assert.equal(g.WS.state().level, 1);
  for (const bad of ['', 'WSP2:', 'WSP2:%%%', 'quatsch', 'WSP2:' + btoa('[]'), 'WSP2:' + btoa('{"v":1}')]) { g.T.Settings.restore(bad); assert.equal(g.T.Store.data.max, 1); }
  g.T.Settings.restore(' ' + code.slice(0, 30) + '\n' + code.slice(30)); assert.equal(g.T.Store.data.max, 12); assert.deepEqual(g.T.Store.data.results[4], { moves: 9, stars: 2, engine: false });
});

test('Angefangenes Level der alten Fassung wird unverändert zu Ende gespielt', async t => {
  const probe = start(); const old = probe.T.makeLevel(7), m = probe.T.solve(old, 40000).path[0]; probe.stop();
  let g = start({ storage: { 'reagenz-sortierer-v2': JSON.stringify({ v: 2, sound: true, current: { level: 7, extra: false, moves: [[m.a, m.b]], engine: false }, results: { 1: { moves: 6, engine: false } } }) } });
  t.after(() => g.stop());
  assert.deepEqual(g.T.Game.start, old); assert.equal(g.T.Game.hist.length, 1); assert.equal(g.T.Store.data.results[1].stars, 1);
  g.WS.speed(10); g.T.Screens.go('game'); await solveLevel(g); g.T.Game.next();
  assert.equal(g.T.Game.level, 8); assert.equal(g.T.Game.formula, 2); assert.deepEqual(g.T.Game.start, g.T.buildLevel(8, 2).tubes);
});

test('Levelübersicht zeigt nur sichtbare Zellen, auch bei Level 5000', () => {
  const g = start(), { Overview, Screens, Store } = g.T; g.stop();
  Store.data.max = 5000; Store.data.current = Store.begin(5000);
  Screens.go('levels');
  assert.ok(Overview.cells.size > 0 && Overview.cells.size < 200, Overview.cells.size + ' Zellen'); assert.ok(Overview.cells.has(5000));
  g.el('lvList').scrollTop = 0; Overview.draw(); assert.ok(Overview.cells.has(1)); assert.ok(!Overview.cells.has(5000));
  assert.equal(Overview.cells.get(1).disabled, false);
});
