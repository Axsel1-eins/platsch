'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { start } = require('./harness');

test('Jedes Spiel öffnet zuerst sein eigenes Menü und startet von dort', () => {
  const g = start(), { Screens, Hub, HUBS, Game, Race } = g.T; g.stop(); Screens.go('modes'); Screens.reveal();
  for (const [id, mode, to] of [['bClassic', 'classic', 'game'], ['gaRiver', 'river', 'river'], ['gaKlecks', 'klecks', 'klecks'], ['gaIsle', 'isle', 'isle'], ['mo-race', 'race', 'game'], ['mo-blind', 'blind', 'game'], ['mo-few', 'few', 'game'], ['bMix', 'mix', 'mixer']]) {
    g.el(id).onclick(); Screens.reveal(); assert.equal(Screens.now, 'hub', mode); assert.equal(Hub.mode, mode);
    assert.equal(g.el('huTitle').textContent, HUBS[mode].name); assert.ok(g.el('huAt').textContent && g.el('huN0').textContent && g.el('huL1').textContent, mode);
    assert.equal(g.el('huLevels').hidden, mode === 'isle' || mode === 'race' || mode === 'klecks', mode + ': Levelübersicht');
    g.el('huStart').onclick(); Screens.reveal(); assert.equal(Screens.now, to, mode); if (to === 'game') assert.equal(Game.free, mode === 'classic' ? '' : mode);
    if (Race.on) Race.stop(); Screens.back(); Screens.reveal(); assert.equal(Screens.now, 'hub', mode + ' führt zurück in sein Menü'); g.el('huBack').onclick(); Screens.reveal(); assert.equal(Screens.now, 'modes');
  }
});

test('Levelübersicht: jede Levelreihe hat ihre eigene, offene Level starten im richtigen Spiel', () => {
  const g = start(), { Screens, Hub, Overview, Store, Game, River } = g.T; g.stop(); Store.data.settings.calm = true;
  Store.data.river.max = 12; Store.data.river.stars[4] = 2; Store.data.modes.blind.max = 6; Store.data.modes.blind.results[3] = { moves: 20, stars: 3, engine: false }; Store.data.mix.max = 5; Store.data.modes.few.max = 4; Store.data.max = 7;
  for (const [mode, max, n, to] of [['river', 12, 4, 'river'], ['blind', 6, 3, 'game'], ['few', 4, 2, 'game'], ['mix', 5, 4, 'game'], ['classic', 7, 3, 'game']]) {
    Hub.open(mode); g.el('huLevels').onclick(); assert.equal(Screens.now, 'levels'); assert.equal(Overview.mode, mode);
    assert.equal(Overview.cells.get(max).disabled, false, mode); assert.equal(Overview.cells.get(max + 1).disabled, true, mode + ': das nächste ist gesperrt');
    Overview.cells.get(max + 1).onclick(); assert.equal(Screens.now, 'levels');
    Overview.cells.get(n).onclick(); assert.equal(Screens.now, to, mode);
    const at = mode === 'river' ? River.level : Game.level; assert.equal(at, n, mode); if (to === 'game') assert.equal(Game.free, mode === 'classic' ? 'replay' : mode);
    Screens.back(); assert.equal(Screens.now, 'levels', 'zurück in die Übersicht'); Screens.back(); assert.equal(Screens.now, 'hub'); Screens.back();
  }
  Hub.open('blind'); assert.equal(Hub.due('blind'), 6, 'nach einem alten Level geht es beim neuesten weiter'); g.el('huStart').onclick(); assert.equal(Game.level, 6);
});

test('Tutorial noch einmal, Zufallslevel und Farbbuch aus dem Menü', () => {
  const g = start(), { Screens, Hub, Store, Game, River, Coach } = g.T; g.stop(); Store.data.settings.calm = true;
  Store.data.river.max = 30; Store.data.max = 9; Store.data.current = Store.begin(9);
  Hub.open('river'); g.el('huTeach').onclick(); assert.equal(River.level, 1); Coach.tick(1); assert.equal(Coach.id, 'river'); Screens.back();
  Hub.open('classic'); g.el('huTeach').onclick(); assert.equal(Game.level, 1); Coach.tick(1); assert.equal(Coach.id, 'sort'); assert.equal(Store.data.current.level, 9, 'der Fortschritt bleibt'); Screens.back();
  Store.data.taught = ['race', 'duel']; Hub.open('race'); g.el('huTeach').onclick(); Coach.tick(1); assert.equal(Coach.id, 'race'); assert.deepEqual([...Store.data.taught], ['duel']); Screens.back();
  Hub.open('river'); for (let i = 0; i < 12; i++) { g.el('huLuck').onclick(); assert.ok(River.level >= 1 && River.level <= 30); Screens.back(); }
  Hub.open('isle'); g.el('huMore0').onclick(); assert.ok(g.el('vBook').classList.contains('on')); Hub.open('klecks'); g.el('huMore0').onclick(); assert.ok(g.el('vShelf').classList.contains('on'), 'die Sammlung');
});

test('Zeitrennen ohne Uhr: endlos, ohne Rekord und Münzen, auch nach Ablauf der Zeit', async t => {
  const g = start(), { Screens, Hub, Race, Game, Store, Modes } = g.T; t.after(() => g.stop()); Store.data.settings.calm = true; const coins = Store.data.wallet.coins;
  Hub.open('race'); g.el('huMore0').onclick(); assert.equal(Race.calm, true); Race.running = true; for (let i = 0; i < 100; i++) Race.step(1); assert.equal(Race.on, true, 'keine Zeit läuft ab');
  Race.solved(); Race.solved(); assert.equal(Race.score, 2); assert.match(g.el('tMoves').textContent, /ohne Uhr/);
  Race.finish(); assert.equal(Store.data.modes.race.best, 0); assert.equal(Store.data.wallet.coins, coins); assert.equal(g.el('bRaCalm').hidden, true); Race.done();
  g.el('huStart').onclick(); assert.equal(Race.calm, false); Race.score = 3; Race.running = true; Race.left = .5; Race.step(1); assert.equal(Race.on, false); assert.equal(Store.data.modes.race.best, 3); assert.equal(g.el('bRaCalm').hidden, false);
  const paid = Store.data.wallet.coins; g.el('bRaCalm').onclick(); assert.equal(Race.on, true); assert.equal(Race.calm, true); assert.ok(!g.el('vRace').classList.contains('on')); Race.score = 9; Screens.back();
  assert.equal(Store.data.modes.race.best, 3, 'ohne Uhr zählt nichts für den Rekord'); assert.equal(Store.data.wallet.coins, paid);
});
