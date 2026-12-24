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
    if (T.kinds && Logic.canSpin(T, a)) moves.push({ a, b: a, n: 0, score: 5 });
    for (let b = 0; b < T.length; b++) {
      const n = Logic.amount(T, a, b);
      if (!n) continue;
      let score = n;
      const mix = Logic.mixes(T, a, b);
      if (mix) {                                           // nur Gesuchtes mischen, alles andere führt nie zum Ziel
        if (T.orders.includes(mix[2])) moves.push({ a, b, n, mix, score: 12 + 3 * n + (n === run ? 3 : 0) });
        continue;
      }
      if (!T[b].length) {
        const plain = !T.kinds || !Logic.kind(T, b);
        if (pure && Logic.pointless(T, a, b) || plain && emptyTried) continue;             // leere normale Gläser sind gleichwertig
        if (plain) emptyTried = true;
      } else {
        score += 10 + (n === run ? 6 : -6) + (pure ? 5 : 0) + (Logic.run(T[b]) === T[b].length ? 4 : 0);
      }
      moves.push({ a, b, n, score });
    }
  }
  return moves.sort((p, q) => q.score - p.score || p.a - q.a || p.b - q.b);
}

function* solveSteps(start, limit) {
  const T = Logic.copy(start), seen = new Set(), path = [], stack = [];
  let nodes = 0;
  const result = status => ({
    ok: status === 'solvable', over: status === 'unknown', status, nodes,
    path: status === 'solvable' ? path.map(m => ({ a: m.a, b: m.b, n: m.n })) : []
  });
  for (;;) {
    if (Logic.won(T)) return result('solvable');
    if (++nodes > limit) return result('unknown');
    const k = T.map((t, i) => (T.kinds ? Logic.kind(T, i) + ':' : '') + String.fromCharCode(...t.map(c => 65 + c))).sort().join('|');
    if (!seen.has(k)) { seen.add(k); stack.push({ moves: candidateMoves(T), i: 0, m: null }); }
    let f;
    while ((f = stack[stack.length - 1])) {               // zurück bis zur nächsten offenen Möglichkeit
      if (f.m) { Logic.back(T, f.m); path.pop(); f.m = null; }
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

/* ---------------------------------------------------------------------
   Unendliche Level: alle Eigenschaften sind Funktionen der Levelnummer L.
   Fassung 1 (makeLevel) und 2 (höchstens 10 Farben) bleiben nur für
   angefangene alte Level. Fassung 3 geht nach Level 40 weiter bis 24 Farben,
   Fassung 4 bringt ab Level 15 Spezialgläser dazu.
   Fassung 5 mischt die ersten Level mehr durch, wird mit vielen Farben nicht mehr leichter
   und misst die Sterne an der kürzesten Lösung.
   --------------------------------------------------------------------- */
const LEVEL_FORMULA = 5, LEVEL_MAX = 2000000000;

const SPECIAL_START = [[15, 'L'], [22, 'F'], [29, 'V'], [36, 'Z']];

// Welche Spezialgläser ein Level bekommt: erst jede Art einzeln, später höchstens zwei Arten und drei Gläser
function levelSpecials(L) {
  const first = SPECIAL_START.find(x => x[0] === L);
  if (first) return [first[1]];
  const known = SPECIAL_START.filter(x => x[0] < L).map(x => x[1]);
  const boss = L >= 40 && L % 10 === 0;
  if (!known.length || L % 9 === 0 || !(boss || L % 5 === 1 || L % 5 === 3)) return [];
  const rnd = rng(Math.imul(L, 0x5BD1E995) + 77), pick = () => known[Math.floor(rnd() * known.length)];
  const list = [pick()];
  if (L > 60 && rnd() < .5 || boss) list.push(pick());
  if (boss && L > 100) list.push(list[Math.floor(rnd() * 2)]);
  return list;
}

function levelSpec(L, formula) {
  const late = formula === 2 ? 0 : Math.max(0, L - 40);
  const neu = formula === undefined || formula >= 5, tight = L >= 9 && L % 9 === 0 || neu && L === 6;                    // seltene Level mit nur einem leeren Glas
  const wave = (1.2 * Math.min(1, L / 10) + 3 * Math.min(1, late / 300)) * Math.sin(2 * Math.PI * (L % 10) / 10);
  let colors = Math.min(formula === 2 ? 10 : 24, Math.max(3, Math.round(3 + 7 * (1 - Math.exp(-(L - 1) / (neu ? 14 : 18))) + 14 * (1 - Math.exp(-late / 250)) + wave)));
  const specials = formula === undefined || formula >= 4 ? levelSpecials(L) : [];
  if (tight || SPECIAL_START.some(x => x[0] === L) && specials.length) colors = Math.min(colors, !neu ? 5 : L < 9 ? 4 : tight && L >= 100 ? 7 : tight && L >= 40 ? 6 : 5);
  return {
    colors, specials, empty: tight ? 1 : colors <= 13 ? 2 : colors <= 18 ? 3 : 4, boss: L % 10 === 0,
    picks: Math.min(12, 32 - Math.clz32(L)),              // 1 + floor(log2 L)
    target: neu ? .4 + .55 * (1 - Math.exp(-L / 25)) : 1 - 1 / (1 + L / 40), hard: neu && colors > 13, neu
  };
}

// Schwierigkeit 0..1 aus Sackgassen (zufälliges Spielen), Lösungslänge und Farbwechseln
function difficulty(tubes, length, rnd) {
  const filled = tubes.filter(t => t.length), units = filled.length * CAP, runs = 24, most = Math.max(80, units * 2);
  let changes = 0, lost = 0;
  for (const t of filled) for (let i = 1; i < t.length; i++) if (t[i] !== t[i - 1]) changes++;
  for (let r = 0; r < runs; r++) {
    const T = Logic.copy(tubes);
    let step = 0;
    while (!Logic.won(T)) {
      const m = step++ < most ? candidateMoves(T) : [];
      if (!m.length) { lost++; break; }
      const x = m[Math.floor(rnd() * m.length)];
      Logic.move(T, x.a, x.b, x.n);
    }
  }
  return .4 * lost / runs + .35 * Math.min(1, length / units) + .25 * changes / (units - filled.length);
}

// Macht aus normalen Gläsern Spezialgläser. Filter und Ventil ersetzen leere Gläser; klappt das lange nicht, kommt ein leeres dazu.
function decorate(tubes, spec, attempt, rnd) {
  const kinds = tubes.map(() => ''), full = spec.colors;
  const free = () => kinds.reduce((n, k, i) => n + (i >= full && !k), 0);          // normale leere Gläser, eines muss bleiben
  for (const k of spec.specials) {
    if (k === 'L' || k === 'Z') {
      let i; do i = Math.floor(rnd() * full); while (kinds[i]);
      kinds[i] = k === 'Z' ? k : 'L' + (full > 6 && rnd() < .5 ? 2 : 1);
    } else {
      if (free() < 2 || attempt >= 16) { tubes.push([]); kinds.push(''); }
      const color = tubes[Math.floor(rnd() * full)][0];
      kinds[kinds.lastIndexOf('')] = k === 'V' ? k : 'F' + Position.DIGITS[color];
    }
  }
  tubes.kinds = kinds; tubes.used = 0;
}

// Eine zufällige Mischung nach Wunsch, noch ohne Beweis der Lösbarkeit; null = unbrauchbar
function mixUp(spec, attempt) {
  const rnd = rng(Math.imul(spec.seed, 0x9E3779B1) ^ Math.imul(attempt + 1, 0x85EBCA6B) ^ Math.imul(spec.colors * 32 + spec.glasses, 0xC2B2AE35));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
  const palette = shuffle(Array.from({ length: Math.max(10, spec.colors) }, (_, i) => i)).slice(0, spec.colors), units = [], tubes = [];
  for (const c of palette) for (let i = 0; i < CAP; i++) units.push(c);
  shuffle(units);
  for (let i = 0; i < spec.colors; i++) tubes.push(units.slice(i * CAP, i * CAP + CAP));
  if (tubes.some(Logic.done)) return null;
  while (tubes.length < spec.glasses) tubes.push([]);
  if (spec.extras) {                                      // Filter und Ventil brauchen ein leeres Glas, eines bleibt immer normal
    const types = spec.glasses - spec.colors > 2 ? 'LZFV' : 'LZ', list = [];
    for (let n = spec.colors < 4 ? 1 : 2; n > 0; n--) list.push(types[Math.floor(rnd() * types.length)]);
    decorate(tubes, { colors: spec.colors, specials: list }, 0, rnd);
  }
  return tubes;
}

/* Kürzeste Lösung per A*. Ein Zug vereint höchstens zwei Farbblöcke, also braucht man mindestens
   so viele Züge, wie es Blöcke mehr als Farben gibt. Nur für normale Gläser ohne Mischen. */
function shortest(start, limit) {
  const S = start.map(t => t.map(c => String.fromCharCode(65 + c)).join('')), seen = new Map(), open = [];
  const blocks = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] !== s[i - 1]) n++; return n; };
  const push = q => { (open[q.g + q.h] = open[q.g + q.h] || []).push(q); };
  let nodes = 0;
  const end = (status, path) => ({ ok: status === 'solvable', over: status === 'unknown', status, path, nodes });
  push({ s: S, g: 0, h: S.reduce((n, s) => n + blocks(s), 0) - new Set(S.join('')).size, p: null, m: null });
  for (let f = 0; f < open.length; f++) while (open[f] && open[f].length) {
    const q = open[f].pop();
    if (!q.h) { const path = []; for (let x = q; x.p; x = x.p) path.unshift(x.m); return end('solvable', path); }
    const k = q.s.slice().sort().join('|');
    if (seen.get(k) <= q.g) continue;
    seen.set(k, q.g);
    if (++nodes > limit) return end('unknown', []);
    for (let a = 0; a < q.s.length; a++) {
      const A = q.s[a], c = A[A.length - 1];
      let n = 1, empty = false;
      while (n < A.length && A[A.length - 1 - n] === c) n++;
      if (!A || n === CAP) continue;
      for (let b = 0; b < q.s.length; b++) {
        const B = q.s[b];
        if (a === b || B.length >= CAP) continue;
        if (B ? B[B.length - 1] !== c : empty || n === A.length) continue;         // von mehreren leeren Gläsern genügt eines
        if (!B) empty = true;
        const u = Math.min(n, CAP - B.length), s = q.s.slice();
        s[a] = A.slice(0, -u); s[b] = B + c.repeat(u);
        push({ s, g: q.g + 1, h: q.h - (B && u === n ? 1 : 0), p: q, m: { a, b, n: u } });
      }
    }
  }
  return end('unsolvable', []);
}

// Für Tipps: die kürzeste Lösung, wo sie schnell zu finden ist, sonst irgendeine gute
function bestWay(tubes, limit) {
  if (!tubes.mix && !(tubes.kinds || []).some(Boolean) && new Set(tubes.flat()).size <= 12) { const r = shortest(tubes, 40000); if (r.ok) return r; }
  return solve(tubes, limit);
}

function buildLevel(L, formula) {
  if (formula === 1) { const tubes = makeLevel(L); return { tubes, par: solve(tubes, 40000).path.length, boss: false, score: 0 }; }
  const spec = levelSpec(L, formula), palette = Array.from({ length: Math.max(10, spec.colors) }, (_, i) => i);
  for (let empty = spec.empty; ; empty++) {
    let best = null, found = 0;
    for (let attempt = 0; (attempt < 60 || spec.neu && !best && attempt < 600) && found < spec.picks; attempt++) {      // knappe Level sind selten lösbar: dann länger suchen statt ein Glas dazustellen
      const rnd = rng(Math.imul(L, 0x9E3779B1) ^ Math.imul(attempt + 1 + 100 * empty, 0x85EBCA6B));
      const shuffle = a => {
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
        return a;
      };
      const units = [], tubes = [];
      for (const c of shuffle(palette.slice()).slice(0, spec.colors)) for (let i = 0; i < CAP; i++) units.push(c);
      shuffle(units);
      for (let i = 0; i < spec.colors; i++) tubes.push(units.slice(i * CAP, i * CAP + CAP));
      if (tubes.some(Logic.done)) continue;
      for (let i = 0; i < empty; i++) tubes.push([]);
      if (spec.specials.length) decorate(tubes, spec, attempt, rnd);
      const r = solve(tubes, 12000);
      if (!r.ok) continue;
      found++;
      const score = difficulty(tubes, r.path.length, rnd), miss = spec.boss || spec.hard ? -score : Math.abs(score - spec.target);
      if (!best || miss < best.miss) best = { tubes, par: r.path.length, boss: spec.boss, score, miss };
    }
    if (best) {
      delete best.miss; if (spec.neu && spec.colors <= 12 && !spec.specials.length) { const r = shortest(best.tubes, 40000); if (r.ok) best.par = r.path.length; }
      return best;
    }
  }
}

// Level als kurzer Text, so liegt es im Vorrat
function packLevel(L, formula) { const b = buildLevel(L, formula); return { text: Position.write(b.tubes), par: b.par }; }
