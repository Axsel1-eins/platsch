'use strict';
// Prüft einen Bereich der Level-Formel; auf mehrere Testdateien verteilt, damit sie gleichzeitig laufen.
const test = require('node:test'), assert = require('node:assert');
const { start } = require('./harness');
module.exports = (from, to, extra = []) => test('Level ' + from + ' bis ' + to + ': lösbar, passend zur Formel, schnell', () => {
  const g = start(), { buildLevel, levelSpec, solve, Logic, Position } = g.T; g.stop();
  const seen = new Set(), levels = [];
  for (let L = from; L <= to; L++) levels.push(L);
  for (const L of [...levels, ...extra]) {
    const spec = levelSpec(L), t = performance.now(), r = buildLevel(L, 3), ms = performance.now() - t;
    const T = r.tubes.map(x => x.slice()), s = solve(T, 12000);
    for (const m of s.path) { assert.equal(Logic.amount(T, m.a, m.b), m.n); Logic.move(T, m.a, m.b, m.n); }
    assert.ok(s.ok && Logic.won(T), 'Level ' + L); assert.equal(s.path.length, r.par);
    assert.ok(ms < 1500, 'Level ' + L + ' brauchte ' + ms);
    assert.ok(spec.colors >= 3 && spec.colors <= 24 && (L > 40 || spec.colors <= 10));
    assert.equal(new Set(r.tubes.flat()).size, spec.colors); assert.ok(r.tubes.length >= spec.colors + spec.empty && r.tubes.length < Position.MAX_GLASSES);
    if (spec.colors <= 10) assert.ok(r.tubes.flat().every(c => c < 10), 'Muster erst ab 11 Farben');
    assert.equal(r.boss, L % 10 === 0);
    const text = Position.write(r.tubes);
    assert.deepEqual(Position.read(text), r.tubes); assert.ok(!seen.has(text)); seen.add(text);
    if (extra.includes(L)) assert.deepEqual(buildLevel(L, 3), r);
  }
});
