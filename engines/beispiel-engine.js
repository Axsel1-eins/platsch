// Beispiel-Engine für Water Sort Puzzle.
// Ganzen Inhalt in die Browserkonsole des Spiels einfügen und Enter drücken.
// Sie benutzt nur den übergebenen Zustand und rechnet ihre Lösung selbst aus.
(() => {
  const top = t => t[t.length - 1];
  const run = t => { let n = 0; while (n < t.length && t[t.length - 1 - n] === top(t)) n++; return n; };

  function findPath(start, capacity, limit) {
    const T = start.map(t => t.slice()), seen = new Set(), path = [];
    const done = t => t.length === capacity && run(t) === capacity;
    let nodes = 0;
    const search = () => {
      if (T.every(t => !t.length || done(t))) return true;
      const key = T.map(t => t.join(',')).sort().join('|');
      if (seen.has(key) || ++nodes > limit) return false;
      seen.add(key);
      const moves = [];
      T.forEach((a, from) => {
        if (!a.length || done(a)) return;
        T.forEach((b, to) => {
          if (from === to || b.length >= capacity || (b.length && top(b) !== top(a))) return;
          if (!b.length && run(a) === a.length) return;            // bringt nichts
          moves.push({ from, to, amount: Math.min(run(a), capacity - b.length), good: b.length ? 1 : 0 });
        });
      });
      moves.sort((x, y) => y.good - x.good || y.amount - x.amount);
      for (const m of moves) {
        for (let i = 0; i < m.amount; i++) T[m.to].push(T[m.from].pop());
        path.push(m);
        if (search()) return true;
        path.pop();
        for (let i = 0; i < m.amount; i++) T[m.from].push(T[m.to].pop());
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
      if (!plan.length || text(state.tubes) !== expected) plan = findPath(state.tubes, state.capacity, 100000) || [];
      const m = plan.shift();
      if (!m) return null;                                         // kein Zug gefunden
      const T = state.tubes.map(t => t.slice());
      for (let i = 0; i < m.amount; i++) T[m.to].push(T[m.from].pop());
      expected = text(T);
      return { from: m.from, to: m.to };
    }
  };
  return window.WaterSort.attachEngine(engine);
})();
