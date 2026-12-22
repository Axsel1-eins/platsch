'use strict';
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness'), { wait, until, web, race } = require('./duel');

test('Tagesrätsel: für alle gleich, Münzen einmal, eigener Rekord als Gegner; Verlassen zählt nicht', async t => {
  const g = start(), h = start(), { Duel, Wallet, Store, Screens, Game } = g.T; t.after(() => { g.stop(); h.stop(); });
  for (const d of ['2030-01-07', '2030-01-12', '2030-01-13']) { const x = await Duel.find(Duel.dailySpec(d)); assert.ok(x); assert.equal(x, await h.T.Duel.find(h.T.Duel.dailySpec(d))); }
  Wallet.today = () => '2030-01-07'; Screens.go('duel'); await Duel.daily(); await race(g, 2000); assert.equal(Wallet.data.coins, 40); const best = Store.data.duel.daily.best; assert.ok(best);
  g.el('bDEnd').onclick(); await Duel.daily(); assert.equal(Duel.cur.runs[0].name, 'Dein Rekord'); await race(g, 5000); assert.equal(Wallet.data.coins, 40); assert.equal(Store.data.duel.daily.best, best, 'langsamer ersetzt den Rekord nicht'); assert.equal(g.el('uTitle').textContent, 'Platz 2 von 2');
  g.el('bDEnd').onclick(); await Duel.daily(); g.el('bBack').onclick(); assert.ok(g.T.Ask.cancel); g.el('bAskYes').onclick(); await wait(5); assert.equal(Duel.on, false); assert.equal(Game.free, ''); assert.equal(Screens.now, 'duel');
  await Duel.daily(); Screens.home(); assert.equal(Duel.on, false); assert.equal(Game.free, ''); g.WS.state();
});
