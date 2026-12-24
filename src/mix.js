/* =====================================================================
   MISCHEN  –  Rezepte und Level für das Mischlabor
   Eine Stellung mit tubes.mix hat Aufträge in tubes.orders: diese Farben
   müssen am Ende je ein volles Glas haben. Aus gleich vielen Einheiten
   zweier Grundfarben wird die doppelte Menge der gemischten Farbe.
   ===================================================================== */
const RECIPES = [[6, 2, 3], [2, 4, 5], [6, 4, 7], [6, 10, 8], [4, 10, 14]];       // Rot+Gelb=Orange, Gelb+Blau=Grün, Rot+Blau=Violett, Rot+Weiß=Pink, Blau+Weiß=Taubenblau
const mixOf = (a, b) => { const r = RECIPES.find(r => r[0] === a && r[1] === b || r[0] === b && r[1] === a); return r ? r[2] : -1; };
const partsOf = c => { const r = RECIPES.find(r => r[2] === c); return r ? [r[0], r[1]] : [c]; };
const MIX_COLORS = [6, 2, 4, 10, 3, 5, 7, 8, 14];

// So viele Einheiten jeder Grundfarbe stecken in einer Menge von Farben
function pigments(colors, each) {
  const sum = {};
  for (const c of colors) { const p = partsOf(c); for (const x of p) sum[x] = (sum[x] || 0) + each / p.length; }
  return MIX_COLORS.filter(c => sum[c]).map(c => c + 'x' + sum[c]).join();
}

function mixSpec(L) {
  const open = [[1, 0], [3, 1], [6, 2], [12, 3], [18, 4]].filter(x => L >= x[0]).map(x => RECIPES[x[1]]);
  return { open, orders: Math.min(10, 1 + Math.floor(1.5 * Math.log2(L + 1))) - (L > 22 ? [0, 3, 1, 4, 0, 2, 5, 1][Math.floor(rng(L * 101 + 9)() * 8)] : 0), share: L > 22 ? [.35, .62, .8, 1][Math.floor(rng(L * 57 + 3)() * 4)] : .62, same: L > 22 && L % 3 === 0 ? 3 : 2, fresh: [3, 6, 12, 18].includes(L) ? open[open.length - 1] : null, picks: L < 8 ? 2 : L < 10 ? 3 : 6 };
}

// Wie oft gewinnt, wer einfach irgendetwas gießt? 0 = nie, 1 = immer
function luck(tubes, rnd, runs = 16) {
  let won = 0; for (let r = 0; r < runs; r++) { const T = Logic.copy(tubes); for (let n = 0; n < 160; n++) { if (Logic.won(T)) { won++; break; } const m = candidateMoves(T); if (!m.length) break; const x = m[Math.floor(rnd() * m.length)]; Logic.move(T, x.a, x.b, x.n); } } return won / runs;
}

function mixLevel(L) {
  const spec = mixSpec(L);
  for (let empty = spec.orders > 8 ? 3 : 2; ; empty++) {
    let best = null, found = 0;
    for (let attempt = 0; attempt < 40 && found < spec.picks; attempt++) {
      const rnd = rng(Math.imul(L, 0x2C1B3C6D) ^ Math.imul(attempt + 1 + 100 * empty, 0x297A2D39)), any = a => a[Math.floor(rnd() * a.length)];
      const orders = [(spec.fresh || any(spec.open))[2]], bases = [...new Set(spec.open.flatMap(r => [r[0], r[1]]))];
      while (orders.length < spec.orders) {
        const c = rnd() < spec.share ? any(spec.open)[2] : any(bases);
        if (orders.filter(x => x === c).length < spec.same) orders.push(c);
      }
      const units = [];
      for (const c of orders) { const p = partsOf(c); for (let i = 0; i < CAP; i++) units.push(p[i % p.length]); }
      for (let i = units.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [units[i], units[j]] = [units[j], units[i]]; }
      const tubes = [];
      for (let i = 0; i < orders.length; i++) tubes.push(units.slice(i * CAP, i * CAP + CAP));
      if (tubes.some(Logic.done)) continue;
      for (let i = 0; i < empty; i++) tubes.push([]);
      tubes.mix = true; tubes.orders = orders.sort((a, b) => a - b);
      const r = solve(tubes, 3000);
      if (!r.ok) continue;
      found++;
      const lucky = L < 10 ? 0 : Math.max(0, luck(tubes, rng(L * 131 + attempt)) - .25), worth = r.path.length - 60 * lucky;      // ab Level 10 zählt Glück gegen eine Mischung
      if (!best || worth > best.worth) best = { tubes, par: r.path.length, boss: false, worth };
    }
    if (best) { delete best.worth; return best; }
  }
}
