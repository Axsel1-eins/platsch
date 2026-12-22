'use strict';
// Das Spiel „Klecks“: zusammenführen, füttern, Strahlen freischalten
const test = require('node:test'), assert = require('node:assert');
const { game, plain, dry, put, px, hand, pull } = require('./klecks');

test('Von selbst verschmilzt nichts und keiner wird satt: 60 Sekunden zusehen ändert nichts', () => {
  for (const n of [1, 4, 11, 24]) { const g = game(n), { K } = g; g.run(60); assert.ok(K.list.length > 3 && K.list.length <= K.CAP); assert.ok(K.list.every(b => b.stage === K.map.low), n + ': ' + K.list.map(b => b.stage)); assert.ok(K.fed.every(v => v === 0) && K.waste === 0 && !K.won); for (const b of K.list) if (!b.on) assert.ok(b.x > 5 && b.x < 355 && b.y > 0 && b.y < K.floor(b.x) + 4, n + ' liegt auf dem Steg: ' + [b.x, b.y]); }
});

for (const levels of [[1, 2, 5], [8, 13], [21, 60]]) test('Mit dem Finger durchgespielt: Level ' + levels.join(', '), () => {
  for (const n of levels) {
    const g = game(n), { K } = g, { Store, Wallet, Finish } = g.T; Store.data.klecks.max = n; const coins = Wallet.data.coins; g.run(2);
    for (let turn = 0; turn < 420 && !K.won; turn++) { const q = K.useful(); if (!q) { g.run(.4); continue; } const t = q.b || q.g || { x: K.gap(q.a.x), y: K.SEA + 20 }; pull(g, q.a, t.x, t.y, 34); g.run(.45); }
    clearTimeout(K.timer); assert.ok(K.won, n + ': ' + K.fed + ' von ' + K.map.wishes.map(w => w.c + w.s)); assert.equal(Store.data.klecks.max, n + 1); assert.equal(Store.data.klecks.stars[n], K.stars); assert.ok(Wallet.data.coins >= coins + 30); assert.equal(Store.data.klecks.run, null);
    Finish.show(K, { title: 'Alle sind satt!', stars: K.stars, text: '', coins: 40, next: 'Nächstes Level' }); g.el('rvNext').onclick(); assert.equal(K.level, n + 1); assert.ok(!K.won && K.fed.every(v => !v)); g.T.render(1);
  }
});
