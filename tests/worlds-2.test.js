'use strict';
// Farbfluss wird immer schwerer: gemessen an einem Spieler, der zielt, nachbessert und zählt, wie viele Rampen er malen muss
const test = require('node:test'), assert = require('node:assert');
const { Bau, game } = require('../tools/farbfluss'), { Worlds: W } = game.T;

test('Welten: Jeder Abschnitt ist schwerer als der davor, und schon ab Level 3 reicht die gerade Rampe nicht mehr', () => {
  const rate = n => { const m = W.get(n); return Bau.tries(m, m.ink, 6); }, at = (a, b, k = 10) => { let s = 0; for (let i = 0; i < k; i++) s += rate(Math.round(a + (b - a) * (i + .5) / k)); return s / k; }, steps = [[3, 10], [12, 20], [22, 40], [42, 90], [92, 500]].map(([a, b]) => at(a, b)), text = steps.map(v => v.toFixed(1)).join(' < ');
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1] + 1, text); assert.ok(steps[0] > 13 && steps[2] > 20 && steps[4] > 32, text);
  const far = Array.from({ length: 10 }, (_, i) => rate(501 + i * 13717)); assert.ok(far.reduce((a, v) => a + v, 0) / 10 > 32, 'auch weit oben bleibt es schwer: ' + far.map(Math.round).join(' '));
});
