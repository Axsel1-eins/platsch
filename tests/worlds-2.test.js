'use strict';
// Farbfluss wird immer schwerer: gemessen an einem Spieler, der nur herumprobiert
const test = require('node:test'), assert = require('node:assert');
const { Bau, game } = require('../tools/farbfluss'), { Worlds: W } = game.T;

test('Welten: Jeder Abschnitt ist schwerer als der davor, und schon ab Level 3 hilft bloßes Probieren kaum noch', () => {
  const at = (a, b, k = 9) => { let s = 0; for (let i = 0; i < k; i++) s += Bau.hard(W.get(Math.round(a + (b - a) * (i + .5) / k)), 500, 5); return s / k; }, steps = [[6, 10], [12, 20], [22, 40], [42, 90], [92, 500]].map(([a, b]) => at(a, b)), text = steps.map(v => v.toFixed(1)).join(' < ');
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1] + .3, text); assert.ok(at(3, 5, 3) > 16 && steps[0] > 19 && steps[4] > 25, text);
  for (const n of [5000, 123456]) assert.ok(Bau.hard(W.get(n), 500, 5) > 20, 'auch weit oben: ' + n);
});
