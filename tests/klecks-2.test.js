'use strict';
// Das Spiel „Klecks“: mit dem Finger durchgespielt
const test = require('node:test'), assert = require('node:assert');
const { game, play } = require('./klecks');

test('Von selbst verschmilzt nichts, tropft nichts und wird keiner satt: 60 Sekunden zusehen ändert nur die Energie', () => {
  for (const n of [1, 4, 11, 24]) { const g = game(n, {}, { e: 10 }), { K } = g; K.order.slice(0, 12).forEach((i, k) => K.put(k % 2 && n > 1 ? 'blau' : 'gelb', K.map.low + k % 3, i)); const was = JSON.stringify(K.list.map(b => [b.cell, b.hue, b.stage])); g.run(61); assert.equal(JSON.stringify(K.list.map(b => [b.cell, b.hue, b.stage])), was); assert.ok(K.data.fed === 0 && K.data.merged === 0 && K.n === n); assert.equal(K.data.e, K.map.time === 'fast' ? 14 : 12); for (const b of K.list) assert.ok(Math.hypot(b.x - K.rest(b)[0], b.y - K.rest(b)[1]) < 12, 'bleibt auf seinem Feld'); }
});

for (const [from, to] of [[1, 6], [6, 9], [10, 12], [26, 28], [61, 62], [500, 501]]) test('Mit dem Finger durchgespielt: von ' + from + ' bis ' + to + ', das Feld bleibt dabei liegen', () => {
  const g = game(from, {}, from > 1 ? { e: 900 } : {}), { K } = g, { Wallet, OPENS } = g.T, coins = Wallet.data.coins; g.run(1);
  for (let n = from; n < to; n++) {
    const gift = K.gift(n), fed = K.data.fed, e = K.data.e, q = play(g, () => K.n > n); assert.ok(q.ok, n + ' hängt: ' + K.guests.map(o => o.wish && o.wish.c + o.wish.s) + ' / ' + K.list.map(b => b.hue + b.stage) + ' / Energie ' + K.data.e); assert.ok(q.idle < 20, n + ': ' + q.idle + ' Mal nichts zu tun'); assert.ok(K.data.fed > fed); console.log('# Balken ' + n + ': ' + (e + 15 - K.data.e) + ' Energie, übrig ' + K.data.e);
    assert.ok(K.pipes.some(p => p.c === gift.c && p.s === K.power(gift.c, n + 1)), 'der neue Strahl ist da'); assert.equal(K.pipes.length, Math.min(OPENS.length, n + 1)); assert.ok(K.list.every(b => b.hue === 'stern' || b.stage >= K.map.low), 'nichts bleibt zu klein zurück'); for (const o of K.guests) if (o.home && o.wish && o.off < 0) assert.ok(o.wish.s > K.map.low); g.T.render(1);
  }
  if (from === 1) assert.ok(K.data.e > 20, 'die ersten Strahlen gehen ohne Warten auf: ' + K.data.e); assert.ok(Wallet.data.coins >= coins + 25 * (to - from)); assert.ok(Object.keys(K.data.best).length > 0);
});
