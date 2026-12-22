'use strict';
// Das Spiel „Klecks“: zusammenführen, füttern, Strahlen freischalten
const test = require('node:test'), assert = require('node:assert');
const { game, play } = require('./klecks');

test('Von selbst verschmilzt nichts und keiner wird satt: 60 Sekunden zusehen ändert nichts', () => {
  for (const n of [1, 4, 11, 24]) { const g = game(n), { K } = g; g.run(60); assert.ok(K.list.length > 3 && K.list.length <= K.CAP); assert.ok(K.list.every(b => b.stage === K.power(b.hue, n)), n + ': ' + K.list.map(b => b.hue + b.stage)); assert.ok(K.data.fed === 0 && K.data.merged === 0 && K.n === n); for (const b of K.list) if (!b.on) assert.ok(b.x > 5 && b.x < 355 && b.y > 0 && b.y < K.floor(b.x) + 4, n + ' liegt auf dem Steg: ' + [b.x, b.y]); }
});

for (const [from, to] of [[1, 5], [5, 8], [10, 12], [26, 28], [61, 62], [500, 501]]) test('Mit dem Finger durchgespielt: von ' + from + ' bis ' + to + ', das Feld bleibt dabei liegen', () => {
  const g = game(from), { K } = g, { Wallet, OPENS } = g.T, coins = Wallet.data.coins; g.run(2);
  for (let n = from; n < to; n++) {
    const gift = K.gift(n), fed = K.data.fed, q = play(g, () => K.n > n); assert.ok(q.ok, n + ' hängt: ' + K.guests.map(o => o.wish && o.wish.c + o.wish.s) + ' / ' + K.list.map(b => b.hue + b.stage)); assert.ok(q.idle < 60, n + ': ' + q.idle + ' Mal nichts zu tun'); assert.ok(K.data.fed > fed); assert.ok(K.list.length > 0 || n < 3, 'das Feld bleibt');
    assert.ok(K.pipes.some(p => p.c === gift.c && p.s === K.power(gift.c, n + 1)), 'der neue Strahl ist da'); assert.equal(K.pipes.length, Math.min(OPENS.length, n + 1)); assert.ok(K.list.every(b => b.on || b.stage >= K.map.low), 'nichts bleibt zu klein zurück'); for (const o of K.guests) if (o.home && o.wish && o.off < 0) assert.ok(o.wish.s > K.map.low); g.T.render(1);
  }
  assert.ok(Wallet.data.coins >= coins + 25 * (to - from)); assert.ok(Object.keys(K.data.best).length > 0);
});
