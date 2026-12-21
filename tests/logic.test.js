'use strict';
const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const { start } = require('./harness');
const g = start(), { Logic, Position, solve, makeLevel, Solver } = g.T;
g.stop();

const replay = (tubes, path) => {
  const T = tubes.map(t => t.slice());
  for (const m of path) { const n = Logic.amount(T, m.a, m.b); assert.ok(n > 0); assert.equal(n, m.n); Logic.move(T, m.a, m.b, n); }
  return T;
};

test('Level 1 bis 300 sind lösbar und unverändert gegenüber der Ausgangsversion', () => {
  const lines = [];
  for (let l = 1; l <= 300; l++) {
    const tubes = makeLevel(l), r = solve(tubes, 40000);
    assert.ok(Logic.won(replay(tubes, r.path)), 'Level ' + l);
    lines.push(tubes.map(x => x.join('')).join('/') + '|' + r.path.map(m => m.a + '>' + m.b).join(','));
  }
  assert.equal(crypto.createHash('sha256').update(lines.join('\n')).digest('hex'), require('./level-golden.json').sha256);
});

test('Solver unterscheidet lösbar, unlösbar und nicht entschieden', async () => {
  assert.equal(solve(Position.read('4:0101/1010'), 1000).status, 'unsolvable');
  assert.equal(solve(Position.read('4:0101/1010/'), 1000).status, 'solvable');
  assert.equal(solve(makeLevel(40), 5).status, 'unknown');
  assert.deepEqual(solve(makeLevel(25), 40000), await Solver.solve(makeLevel(25), 40000));
});

test('„unlösbar“ stimmt mit einer vollständigen Suche ohne Abkürzungen überein', () => {
  const brute = first => {
    const seen = new Set(), todo = [first];
    while (todo.length) {
      const T = todo.pop(), k = T.map(t => t.join('')).join('/');
      if (seen.has(k)) continue;
      seen.add(k);
      if (Logic.won(T)) return true;
      for (let a = 0; a < T.length; a++) for (let b = 0; b < T.length; b++) {
        const n = Logic.amount(T, a, b);
        if (n) { const N = T.map(t => t.slice()); Logic.move(N, a, b, n); todo.push(N); }
      }
    }
    return false;
  };
  let seed = 7, yes = 0, no = 0;
  const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const u = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2];
    for (let k = u.length - 1; k > 0; k--) { const j = rnd(k + 1); [u[k], u[j]] = [u[j], u[k]]; }
    const tubes = [u.slice(0, 4), u.slice(4, 8), u.slice(8), []], ok = brute(tubes);
    assert.equal(solve(tubes, 100000).status, ok ? 'solvable' : 'unsolvable');
    if (ok) yes++; else no++;
  }
  assert.ok(yes > 20 && no > 20, yes + ' lösbar, ' + no + ' unlösbar');
});

test('Stellungstext: hin und zurück, Unsinn wird abgelehnt', () => {
  for (const l of [1, 9, 40]) assert.deepEqual(Position.read(Position.write(makeLevel(l))), makeLevel(l));
  assert.deepEqual(Position.read('4:anan/nana/'), [[10, 23, 10, 23], [23, 10, 23, 10], []]);
  for (const bad of ['', 'x', '5:0000/', '4:0000', '4:00000/000/', '4:001/', '4:00o0/', '4:00A0/', '4:L00000/', '4:F1000/0/', '4:VV0000/', null, {}, '4:' + '/'.repeat(30)]) assert.throws(() => Position.read(bad), undefined, String(bad));
});
