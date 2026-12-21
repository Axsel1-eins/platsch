// Beispiel-Engine für Water Sort Puzzle.
// Ganzen Inhalt in die Browserkonsole des Spiels einfügen und Enter drücken.
// Sie benutzt nur den übergebenen Zustand und rechnet ihre Lösung selbst aus.
(() => {
  const top = t => t[t.length - 1];
  const run = t => { let n = 0; while (n < t.length && t[t.length - 1 - n] === top(t)) n++; return n; };

  // rules: Spezialgläser aus state.specials, nach Glasnummer. Umdrehen ist der Zug von einem Glas auf sich selbst.
  const turn = (T, m) => { if (m.from === m.to) T[m.from].reverse(); else for (let i = 0; i < m.amount; i++) T[m.to].push(T[m.from].pop()); };
  function findPath(start, capacity, limit, rules) {
    const T = start.map(t => t.slice()), seen = new Set(), path = [], spun = new Set();
    const type = i => rules[i] ? rules[i].type : '', already = T.filter(t => t.length === capacity && run(t) === capacity).length;
    const locked = i => type(i) === 'lock' && T.filter(done).length - already < rules[i].missing;
    const done = t => t.length === capacity && run(t) === capacity;
    let nodes = 0;
    const search = () => {
      if (T.every(t => !t.length || done(t))) return true;
      const key = T.map((t, i) => (locked(i) || ['filter', 'valve'].includes(type(i)) || (type(i) === 'spin' && !spun.has(i)) ? i + ':' : '') + t.join(',')).sort().join('|');
      if (seen.has(key) || ++nodes > limit) return false;
      seen.add(key);
      const moves = [];
      T.forEach((a, from) => {
        if (!a.length || done(a) || locked(from) || type(from) === 'valve') return;
        if (type(from) === 'spin' && !spun.has(from) && run(a) < a.length) moves.push({ from, to: from, amount: 0, good: 0 });
        T.forEach((b, to) => {
          if (from === to || b.length >= capacity || (b.length && top(b) !== top(a)) || locked(to)) return;
          if (type(to) === 'filter' && rules[to].color !== top(a)) return;
          if (!b.length && run(a) === a.length && !type(from) && !type(to)) return;            // bringt nichts
          moves.push({ from, to, amount: Math.min(run(a), capacity - b.length), good: b.length ? 1 : 0 });
        });
      });
      moves.sort((x, y) => y.good - x.good || y.amount - x.amount);
      for (const m of moves) {
        turn(T, m); if (m.from === m.to) spun.add(m.from);
        path.push(m);
        if (search()) return true;
        path.pop();
        turn(T, { from: m.to, to: m.from, amount: m.amount }); if (m.from === m.to) spun.delete(m.from);
      }
      return false;
    };
    return search() ? path : null;
  }

  let plan = [], expected = '';
  const text = tubes => JSON.stringify(tubes);
  const engine = {
    name: 'Beispiel-Engine',
    nextMove(state) {
      if (!plan.length || text(state.tubes) !== expected) plan = findPath(state.tubes, state.capacity, 100000, Object.fromEntries((state.specials || []).map(x => [x.tube, x]))) || [];
      const m = plan.shift();
      if (!m) return null;                                         // kein Zug gefunden
      const T = state.tubes.map(t => t.slice());
      turn(T, m);
      expected = text(T);
      return { from: m.from, to: m.to };
    }
  };
  return window.WaterSort.attachEngine(engine);
})();
