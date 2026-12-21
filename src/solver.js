/* =====================================================================
   SOLVER UND LEVEL  –  läuft im Hauptthread und im Web Worker
   Tiefensuche; besuchte Zustände unabhängig von der Gläserreihenfolge.
   Als Generator geschrieben, damit die Suche portionsweise laufen kann.
   ===================================================================== */
function candidateMoves(T) {
  const moves = [];
  for (let a = 0; a < T.length; a++) {
    if (!T[a].length) continue;
    const run = Logic.run(T[a]), pure = run === T[a].length;
    let emptyTried = false;
    for (let b = 0; b < T.length; b++) {
      const n = Logic.amount(T, a, b);
      if (!n) continue;
      let score = n;
      if (!T[b].length) {
        if (pure || emptyTried) continue;                 // leere Gläser sind gleichwertig
        emptyTried = true;
      } else {
        score += 10 + (n === run ? 6 : -6) + (pure ? 5 : 0) + (Logic.run(T[b]) === T[b].length ? 4 : 0);
      }
      moves.push({ a, b, n, score });
    }
  }
  return moves.sort((p, q) => q.score - p.score || p.a - q.a || p.b - q.b);
}

function* solveSteps(start, limit) {
  const T = start.map(t => t.slice()), seen = new Set(), path = [], stack = [];
  let nodes = 0;
  const result = status => ({
    ok: status === 'solvable', over: status === 'unknown', status, nodes,
    path: status === 'solvable' ? path.map(m => ({ a: m.a, b: m.b, n: m.n })) : []
  });
  for (;;) {
    if (Logic.won(T)) return result('solvable');
    if (++nodes > limit) return result('unknown');
    const k = T.map(t => t.join('')).sort().join('|');
    if (!seen.has(k)) { seen.add(k); stack.push({ moves: candidateMoves(T), i: 0, m: null }); }
    let f;
    while ((f = stack[stack.length - 1])) {               // zurück bis zur nächsten offenen Möglichkeit
      if (f.m) { Logic.move(T, f.m.b, f.m.a, f.m.n); path.pop(); f.m = null; }
      if (f.i < f.moves.length) break;
      stack.pop();
    }
    if (!f) return result('unsolvable');
    f.m = f.moves[f.i++];
    Logic.move(T, f.m.a, f.m.b, f.m.n); path.push(f.m);
    if (nodes % 200 === 0) yield nodes;
  }
}
function solve(start, limit) {
  const it = solveSteps(start, limit);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

function rng(seed) {                         // mulberry32
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLevel(level) {
  const steps = [1, 2, 4, 7, 11, 16, 23, 32];          // ab diesen Leveln 3, 4, … 10 Farben
  let colors = 2;
  for (const s of steps) if (level >= s) colors++;
  const knapp = level > 8 && level % 9 === 0;          // ab und zu nur ein leeres Glas, dafür weniger Farben
  for (let attempt = 0; ; attempt++) {
    const tight = knapp && attempt < 80;
    const count = tight ? Math.min(colors, 5) : colors;
    const rnd = rng(Math.imul(level, 7919) + Math.imul(attempt, 104729) + 17);
    const shuffle = a => {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
      return a;
    };
    const palette = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, count);
    const units = [];
    for (const c of palette) for (let i = 0; i < CAP; i++) units.push(c);
    shuffle(units);
    const tubes = [];
    for (let i = 0; i < count; i++) tubes.push(units.slice(i * CAP, i * CAP + CAP));
    if (tubes.some(Logic.done)) continue;
    tubes.push([]);
    if (!tight) tubes.push([]);
    if (solve(tubes, 12000).ok) return tubes;
  }
}
