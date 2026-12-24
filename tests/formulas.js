'use strict';
// Prüft einen Bereich der Level-Formel; auf mehrere Testdateien verteilt, damit sie gleichzeitig laufen.
const test = require('node:test'), assert = require('node:assert');
const { start, timed } = require('./harness');
module.exports = (from, to, extra = []) => test('Level ' + from + ' bis ' + to + ': lösbar, passend zur Formel, schnell', () => {
  const g = start(), { buildLevel, levelSpec, solve, shortest, Logic, Position } = g.T; g.stop();
  const seen = new Set(), levels = [];
  for (let L = from; L <= to; L++) levels.push(L);
  for (const L of [...levels, ...extra]) {
    const spec = levelSpec(L), [r, ms] = timed(() => buildLevel(L, 5), 1500);
    const T = Logic.copy(r.tubes), s = solve(T, 12000);
    for (const m of s.path) { assert.ok(Logic.legal(T, m.a, m.b)); assert.equal(Logic.amount(T, m.a, m.b), m.n); Logic.move(T, m.a, m.b, m.n); }
    assert.ok(s.ok && Logic.won(T), 'Level ' + L); assert.ok(r.par > 0 && r.par <= s.path.length, 'Level ' + L); if (spec.colors > 12 || spec.specials.length) assert.equal(s.path.length, r.par); else if (L % 10 === 7) assert.equal(shortest(r.tubes, 40000).path.length, r.par);
    assert.ok(ms < 1500, 'Level ' + L + ' brauchte ' + ms);
    assert.ok(spec.colors >= 3 && spec.colors <= 24 && (L > 40 || spec.colors <= 10));
    assert.equal(new Set(r.tubes.flat()).size, spec.colors); assert.ok(r.tubes.length >= spec.colors + spec.empty && (spec.specials.length || r.tubes.length === spec.colors + spec.empty) && r.tubes.length < Position.MAX_GLASSES);
    if (spec.colors <= 10) assert.ok(r.tubes.flat().every(c => c < 10), 'Muster erst ab 11 Farben');
    assert.equal(r.boss, L % 10 === 0);
    assert.deepEqual((r.tubes.kinds || []).filter(Boolean).map(k => k[0]).sort(), spec.specials.slice().sort());
    assert.ok(spec.specials.length <= 3 && new Set(spec.specials).size <= 2 && (L >= 15 || !spec.specials.length));
    const text = Position.write(r.tubes);
    assert.deepEqual(Position.read(text), r.tubes); assert.ok(!seen.has(text)); seen.add(text);
    if (extra.includes(L)) assert.deepEqual(buildLevel(L, 5), r);
  }
});
