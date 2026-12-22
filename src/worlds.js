/* =====================================================================
   WELTEN  –  unendlich viele Level für Farbfluss
   Jedes Level entsteht rückwärts aus einer Lösung: Rohre setzen, Rampen
   legen, den Strahl als einzelnes Teilchen durchrechnen, und genau dort,
   wo er landet, steht das durstige Glas. Erst danach kommen Balken in den
   Weg, aber nie in den der Lösung. Gleiche Nummer, gleiches Level, auf
   jedem Gerät. Alle zehn Level beginnt eine neue Welt mit etwas Neuem.
   ===================================================================== */
const TINTS = { gelb: '#ffd21f', blau: '#1f6bff', rot: '#ff2d45', weiß: '#ffffff' };
/* pipes: x und Farbe. drinks: x, Oberkante y, gewünschte Mischung. walls: feste Balken. fans: x, y, Richtung, Reichweite. jumps: Trampoline.
   gates: Eingang und Ausgang eines Sternentors. ink: Farbe zum Malen als Länge. three, two: bis zu dieser Länge gibt es drei oder zwei Sterne. way: eine Lösung */
const HAND = [
  { name: 'Erster Schluck', pipes: [[90, 'gelb']], drinks: [[247, 430, ['gelb']]], walls: [], ink: 620, say: 'Mal mit dem Finger eine Rampe. Der Klecks hat Durst auf Gelb.', way: [[[56, 226], [140, 290]]] },
  { name: 'Um die Ecke', pipes: [[280, 'rot']], drinks: [[107, 450, ['rot']]], walls: [[120, 250, 200, 250], [120, 250, 120, 330]], ink: 720, say: 'Der Balken ist im Weg. Findest du einen Weg darum herum?', way: [[[314, 290], [210, 350]]] },
  { name: 'Zwei werden eins', pipes: [[90, 'gelb'], [270, 'blau']], drinks: [[180, 460, ['gelb', 'blau']]], walls: [], ink: 760, say: 'Gelb und Blau ergeben Grün. Lass die beiden sich treffen.', way: [[[58, 200], [166, 290]], [[302, 200], [194, 290]]] },
  { name: 'Der Umweg', pipes: [[60, 'blau'], [180, 'rot'], [300, 'gelb']], drinks: [[111, 460, ['blau']], [240, 470, ['rot', 'gelb']]], walls: [[170, 340, 170, 440]], ink: 820, say: 'Blau bleibt für sich. Rot und Gelb gehören zusammen.', way: [[[34, 330], [66, 372]], [[148, 210], [226, 290]], [[332, 210], [254, 290]]] },
  { name: 'Alle haben Durst', pipes: [[50, 'rot'], [135, 'blau'], [225, 'blau'], [310, 'gelb']], drinks: [[92, 470, ['rot', 'blau']], [268, 470, ['blau', 'gelb']]], walls: [[180, 120, 180, 400]], ink: 900, say: 'Lila für links, Grün für rechts.', way: [[[20, 226], [79, 300]], [[165, 226], [105, 300]], [[195, 226], [255, 300]], [[340, 226], [281, 300]]] }
];
const BLENDS = { 'blau+gelb': 'Grün', 'gelb+rot': 'Orange', 'blau+rot': 'Lila', 'rot+weiß': 'Rosa', 'blau+weiß': 'Himmelblau', 'gelb+weiß': 'Vanille', 'blau+gelb+gelb': 'Limette', 'blau+blau+gelb': 'Tanne', 'gelb+gelb+rot': 'Mandarine', 'gelb+rot+rot': 'Koralle', 'blau+blau+rot': 'Veilchen', 'blau+rot+rot': 'Himbeere' };
/* Was beim Mischen herauskommt: gesuchte Malfarbe, ihr Höchstwert und das Bild davon */
function mixture(mix) {
  const parts = mix.map(c => paintOf(TINTS[c])), want = [0, 1, 2].map(i => parts.reduce((n, p) => n + p[i], 0) / parts.length), top = parts.reduce((n, p) => n + Math.max(...p), 0) / parts.length, o = [0, 0, 0];
  paintRgb(want[0], want[1], want[2], top, o); return { parts, want, top, rgb: o.map(Math.round) };
}
const REALMS = [
  { name: 'Quelltal', hue: 262, gift: '', say: '' },
  { name: 'Windtal', hue: 200, gift: 'fan', say: 'Neu: Ventilatoren pusten die Farbe zur Seite.' },
  { name: 'Hüpfwiese', hue: 150, gift: 'jump', say: 'Neu: Vom Trampolin springt die Farbe wieder hoch.' },
  { name: 'Sternentor', hue: 290, gift: 'gate', say: 'Neu: Was ins blaue Tor fällt, kommt beim orangen heraus.' },
  { name: 'Zuckerberge', hue: 330, gift: 'white', say: 'Neu: Weiß macht Farben zart. Rot und Weiß ergeben Rosa.' }
];

const Worlds = {
  SIZE: 10, cache: new Map(),
  of(n) { return Math.floor((n - 1) / this.SIZE); },
  realm(w) {                                              // nach den ersten fünf Welten kommen Mischungen aus zwei Besonderheiten
    if (w < REALMS.length) return { ...REALMS[w], gifts: REALMS[w].gift ? [REALMS[w].gift] : [] };
    const R = rng(w * 48271 + 11), a = 1 + (w % 4), b = 1 + (a + 1 + (R() * 3 | 0) - 1) % 4, one = ['Donner', 'Honig', 'Nebel', 'Feuer', 'Mond', 'Kristall', 'Drachen', 'Muschel', 'Zauber', 'Wolken', 'Kaktus', 'Pilz'], two = ['tal', 'berge', 'höhle', 'insel', 'wald', 'küste', 'schlucht', 'garten', 'wüste', 'see', 'bucht'], q = w - REALMS.length;
    return { name: one[q % one.length] + two[(q * 7 + (q / 77 | 0)) % two.length], hue: (w * 67 + 20) % 360, gifts: [REALMS[a].gift, REALMS[b].gift], say: '' };
  },
  get(n) {
    if (n <= HAND.length) { const m = HAND[n - 1]; return m.three ? m : this.finish(m); }
    let m = this.cache.get(n); if (m) return m;
    for (let go = 0; go < 900 && !m; go++) m = this.sketch(n, rng(n * 7919 + (go + (this.SALT[n] || 0) * 1000) * 104729 + 17), go);
    if (!m) { const q = HAND[2]; m = { ...q, three: 0 }; }
    m.name = this.title(n); m.say = this.words(m, n); this.finish(m);
    if (this.cache.size > 30) this.cache.clear(); this.cache.set(n, m); return m;
  },
  // Bis Level 300 ist jedes Level mit der echten Flüssigkeit nachgespielt: einmal ohne Rampen (niemand darf satt werden), einmal mit der Lösung. Wo der erste Entwurf knapp danebenging, steht hier, welcher es geworden ist.
  SALT: { 11:1, 19:1, 20:1, 22:2, 30:1, 32:1, 52:2, 54:1, 57:6, 76:1, 84:1, 85:1, 88:1, 102:1, 105:3, 106:1, 108:1, 110:1, 117:1, 128:1, 146:2, 150:1, 160:1, 161:1, 163:3, 170:1, 171:3, 173:1, 174:4, 177:3, 182:2, 183:1, 184:4, 186:7, 191:1, 192:1, 212:1, 220:1, 237:1, 238:1, 241:1, 242:1, 251:4, 252:1, 254:2, 258:2, 259:3, 269:3, 291:3, 292:1, 298:1, 299:1 },
  finish(m) {
    const len = m.way.reduce((a, w) => a + w.reduce((b, p, i) => i ? b + Math.hypot(p[0] - w[i - 1][0], p[1] - w[i - 1][1]) : 0, 0), 0);
    for (const k of ['fans', 'jumps', 'gates']) m[k] = m[k] || [];
    m.three = Math.round(len * 1.15 + 25); m.two = Math.round(len * 1.6 + 60); m.ink = m.ink || Math.round(Math.max(520, len * 2.3 + 220)); return m;
  },
  title(n) {
    const one = ['Wolken', 'Honig', 'Mond', 'Blitz', 'Zucker', 'Sumpf', 'Drachen', 'Funken', 'Seifen', 'Kometen', 'Murmel', 'Schaum', 'Kitzel'], two = ['rutsche', 'gasse', 'treppe', 'quelle', 'bucht', 'schlucht', 'kurve', 'brücke', 'mühle', 'pfütze', 'insel', 'schleuse', 'dusche', 'kanne', 'parade', 'wippe', 'schaukel'];
    return one[n * 5 % one.length] + two[(n * 7 + (n / 221 | 0)) % two.length];
  },
  words(m, n) {
    const w = this.of(n), first = (n - 1) % this.SIZE === 0, r = this.realm(w); if (first && r.say) return r.say; if (n % this.SIZE === 0) return 'Das letzte Level hier. Danach wartet eine neue Welt!';
    const l = m.drinks.filter(d => new Set(d[2]).size > 1).map(d => { const q = d[2].slice().sort(), c = {}; q.forEach(k => { c[k] = (c[k] || 0) + 1; }); return (BLENDS[q.join('+')] || 'Mischung') + ' = ' + Object.keys(c).sort((a, b) => c[b] - c[a]).map(k => (c[k] > 1 ? c[k] + ' × ' : '') + k[0].toUpperCase() + k.slice(1)).join(' + '); });
    return l.length ? l.join(', ') : m.drinks.length > 1 ? 'Jeder Klecks mag nur seine eigene Farbe.' : 'Bring die Farbe zum Klecks.';
  },

  near(x, y, a, b, c, d) { const ux = c - a, uy = d - b, t = clamp(((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy || 1), 0, 1); return Math.hypot(x - a - ux * t, y - b - uy * t); },
  /* Wind an einer Stelle, für das eine Teilchen hier und für alle im Tank */
  wind(f, x, y) { const d = (x - f[0]) * f[2], e = Math.abs(y - f[1]); return d < 0 || d > f[3] || e > 36 ? 0 : f[2] * 1500 * (1 - .55 * d / f[3]) * (1 - e / 36 * .4); },

  /* Der Weg eines Strahls ab Rohr x als Punkte; hits: wo er Rampen traf */
  trace(x0, m, ways, y0 = 33) {
    const out = [], dt = 1 / 120, bars = [...m.walls.map(q => [...q, 6, 0]), ...m.jumps.map(q => [...q, 5, 1]), ...ways.flatMap(w => w.slice(1).map((p, i) => [...w[i], ...p, 4.6, 2]))]; let x = x0, y = y0, vx = 0, vy = 290, on = null, gone = 0;
    for (let i = 0; i < 700 && y < RIVER_H - 6 && x > 4 && x < RIVER_W - 4; i++) {
      for (const f of m.fans) vx += this.wind(f, x, y) * dt;
      vy += 900 * dt; const v = Math.hypot(vx, vy); if (v > 470) { vx *= 470 / v; vy *= 470 / v; } x += vx * dt; y += vy * dt;
      for (const b of bars) {
        const ux = b[2] - b[0], uy = b[3] - b[1], t = clamp(((x - b[0]) * ux + (y - b[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1), dx = x - b[0] - ux * t, dy = y - b[1] - uy * t, d = Math.hypot(dx, dy) || 1, g = d - b[4] - 4; if (g >= 0) continue;
        const nx = dx / d, ny = dy / d, vn = vx * nx + vy * ny; x -= nx * g; y -= ny * g; if (vn >= 0) continue;
        if (b[5] === 1) { const k = Math.max(230, -vn * .86); vx += nx * (k - vn); vy += ny * (k - vn); on = b; continue; }
        vx -= nx * vn; vy -= ny * vn;
        if (on !== b) { on = b; const l = Math.hypot(vx, vy), s = Math.abs(uy / (ux || 1)), e = l > 1 ? 1 + -vn * .22 * Math.max(0, .65 - s) / l : 1; vx *= e; vy *= e; }      // flache Rampen lenken auch den Aufprall um
      }
      for (const g of m.gates) if (!gone && Math.hypot(x - g[0], y - g[1]) < 17) { out.push([x, y, 1]); x += g[2] - g[0]; y += g[3] - g[1]; gone = 1; out.push([x, y, 1]); on = null; }
      out.push([x, y, 0, vx, vy]);
    }
    return out;
  },
  land(path, top) { for (let i = 1; i < path.length; i++) if (!path[i][2] && path[i - 1][1] < top && path[i][1] >= top) return { x: path[i][0], i, vx: path[i][3] }; return null; },

  /* Ein Entwurf; passt etwas nicht, gibt es null und der nächste Zufall ist dran */
  sketch(n, R, go) {
    const w = this.of(n), gifts = this.realm(w).gifts, pick = a => a[R() * a.length | 0], span = (a, b) => a + R() * (b - a), last = n % this.SIZE === 0, easy = go > 600, luck = rng(n * 31 + 5);
    const m = { pipes: [], drinks: [], walls: [], fans: [], jumps: [], gates: [], way: [] };
    const spare = gifts.filter((q, i) => (luck() < .8 || n % this.SIZE < 2 && !i) && q !== 'white');      // hängt nur von der Nummer ab, sonst gewännen immer die schlichten Entwürfe
    // Gruppen: jede gehört zu einem Glas
    const many = luck(); let left = spare.length && !easy ? (last ? 3 : many < .16 ? 1 : many < .62 ? 2 : 3) : last ? 4 : n < 9 ? 2 : pick([2, 3, 3, 4]); if (easy) left = Math.min(left, 2); const sizes = [];
    while (left > 0) { const k = Math.min(left, n > 12 && R() < .14 ? 3 : R() < .5 ? 2 : 1); sizes.push(k); left -= k; }
    if (sizes.length > 3) return null;
    const total = sizes.reduce((a, b) => a + b, 0), room = 292 / total, tints = gifts.includes('white') ? ['gelb', 'blau', 'rot', 'weiß', 'weiß'] : ['gelb', 'blau', 'rot'], seen = new Set(), groups = []; let slot = 0;
    for (const k of sizes) {
      let mix = null, key = ''; for (let t = 0; t < 30 && !mix; t++) { const a = pick(tints), b = pick(tints), q = k === 1 ? [a] : k === 2 ? [a, b] : [a, a, b]; key = q.slice().sort().join('+'); if (!(k > 1 && a === b || k === 3 && (a === 'weiß' || b === 'weiß') || k === 1 && a === 'weiß' || seen.has(key))) mix = q; }
      if (!mix) return null; seen.add(key);
      const g = { mix, xs: [], ways: [], paths: [] }; for (const c of mix.sort(() => R() - .5)) { const x = Math.round(34 + (slot++ + .5) * room + span(-1, 1) * Math.max(0, room - 62) / 2); g.xs.push(x); m.pipes.push([x, c]); } groups.push(g);
    }
    // Lösung legen, Stück für Stück an den gerechneten Weg: erst vereinen, dann die Besonderheit in den Strahl, dann Rampen bis zum Glas
    const gift = spare.map(q => [q, R() * groups.length | 0]), run = (g, ways) => g.start ? [this.trace(g.start[0], m, ways, g.start[1])] : g.xs.map(x => this.trace(x, m, ways));
    for (const g of groups) {
      const k = g.xs.length, lo = Math.min(...g.xs), hi = Math.max(...g.xs), mid = (lo + hi) / 2, mine = gift.filter(q => groups[q[1]] === g).map(q => q[0]), high = mine.length ? [105, 150] : [165, 250];
      if (k === 2 && R() < .5) {                            // Trichter: beide laufen aufeinander zu und fallen gemeinsam weiter
        const y = span(...high), s = span(.5, .85), end = y + (mid - 14 - lo) * s; g.ways.push([[lo - 30, y - 30 * s], [mid - 14, end]], [[hi + 30, y - 30 * s], [mid + 14, end]]); g.fun = end; g.start = [mid, end + 10];
      }
      const stages = n > 14 && R() < .3 ? 2 : 1, good = ways => {                                  // landen alle Strahlen der Gruppe nah beieinander und weit genug weg von den anderen Gläsern?
        const e = run(g, ways).map(p => this.land(p, 440)); if (e.some(q => !q || Math.abs(q.vx) > 320 || q.x < 52 || q.x > 308)) return false;
        const xs = e.map(q => q.x); if (Math.max(...xs) - Math.min(...xs) >= 14 || groups.some(o => o !== g && o.at && Math.abs(o.at - xs[0]) < 68)) return false; g.at = xs[0]; return true;
      };
      if (k > 1 && !g.fun) {                                // eine Rampe unter allen Rohren
        let v; for (let z = 0; z < 8; z++) { const d = mid < 150 ? 1 : mid > 210 ? -1 : pick([1, -1]), s = span(.34, .62), y = span(...high), a = d > 0 ? lo - 32 : hi + 32, b = (d > 0 ? hi : lo) + d * span(36, 80); v = [[a, y], [b, y + Math.abs(b - a) * s]].map(p => p.map(Math.round)); if (mine.length || good([v])) break; } g.ways.push(v);
      }
      let since = 0;
      for (const q of mine) {
        const path = run(g, g.ways)[0], from = g.ways.length ? Math.max(...g.ways.flat().map(p => p[1])) + 26 : 130, spots = path.filter((p, i) => i > since && !p[2] && p[1] > from && p[1] < 330 && (p[4] || 0) > 150 && p[0] > (k > 1 ? 56 : 44) && p[0] < (k > 1 ? 304 : 316)); if (!spots.length) return null;
        const p = pick(spots), x = p[0], y = p[1]; since = path.indexOf(p) + 6;
        if (q === 'fan') { const d = x < 130 ? 1 : x > 230 ? -1 : pick([1, -1]), at = x - d * span(34, 58); if (at < 14 || at > 346) return null; m.fans.push([Math.round(at), Math.round(y + 12), d, Math.round(span(110, 170))]); since += 12; }
        if (q === 'jump') { const d = x < 130 ? 1 : x > 230 ? -1 : pick([1, -1]), t = span(.3, .62), c = k > 1 ? 38 : 28; m.jumps.push([x - c * Math.cos(t), y + 9 - d * c * Math.sin(t), x + c * Math.cos(t), y + 9 + d * c * Math.sin(t)].map(Math.round)); }
        if (q === 'gate') { let t = 0, ox, oy; do { ox = Math.round(span(40, 320)); oy = Math.round(span(84, 250)); } while (++t < 40 && (Math.hypot(ox - x, oy - y) < 90 || m.pipes.some(z => Math.abs(z[0] - ox) < 32))); if (t >= 40) return null; m.gates.push([Math.round(x), Math.round(y), ox, oy]); }
      }
      for (let t = k > 1 ? 1 : 0; t < 3; t++) {
        const fine = good(g.ways); if (t >= stages && fine) break;
        const path = run(g, g.ways)[0], low = t && g.ways.length && !mine.length || t > (k > 1 ? 1 : 0) ? g.ways[g.ways.length - 1][1][1] + 40 : 120, spots = path.filter((p, i) => i > since && !p[2] && p[1] > low && p[1] < 380 && (p[4] || 0) > 120 && p[0] > 34 && p[0] < 326); if (!spots.length) { if (fine) break; return null; }
        let best = null; for (let z = 0; z < 12 && !best; z++) { const p = pick(spots), q = Math.abs(p[3]) > 90 && R() < .6 ? -Math.sign(p[3]) : p[0] < 110 ? 1 : p[0] > 250 ? -1 : pick([1, -1]), s = span(.34, .85), l = span(46, 120), u = k > 1 ? 46 : 33, v = [[p[0] - q * u, p[1] - u * s + 8], [p[0] + q * l, p[1] + l * s + 8]].map(p => p.map(Math.round)); if (good([...g.ways, v])) best = v; }
        if (!best) { if (fine) break; return null; } since = 0; g.ways.push(best);
      }
      for (const v of g.ways) for (const p of v) { p[0] = Math.round(p[0]); p[1] = Math.round(p[1]); if (p[0] < 8 || p[0] > 352 || p[1] < 60 || p[1] > 444) return null; }
      m.way.push(...g.ways);
    }
    // Wo landen sie? Dort steht das Glas
    for (const g of groups) {
      const low = Math.max(...g.ways.flat().map(p => p[1])), top = Math.round(Math.max(low + 34, span(400, 474))); if (top > 478) return null; g.top = top;
      const own = run(g, m.way), e = own.map(p => this.land(p, top)); if (e.some(q => !q || Math.abs(q.vx) > 330)) return null; const xs = e.map(q => q.x); if (Math.max(...xs) - Math.min(...xs) > 14) return null; g.x = Math.round(xs.reduce((a, b) => a + b) / xs.length);
      g.paths = g.start ? [...g.xs.map(x => { const p = this.trace(x, m, m.way), i = p.findIndex(q => q[1] > g.fun - 6); return i < 0 || Math.abs(p[i][0] - g.start[0]) > 34 ? null : p.slice(0, i); }), ...own] : own;
      if (g.paths.some(p => !p) || g.x < 50 || g.x > 310) return null;
      m.drinks.push([g.x, top, g.mix]);
    }
    for (const a of groups) for (const b of groups) {
      if (a === b) continue; if (Math.abs(a.x - b.x) < 62) return null;
      for (const p of a.paths) for (let i = 0; i < p.length; i += 2) { const [x, y] = p[i]; if (Math.abs(x - b.x) < 42 && y > b.top - 26) return null; for (const v of b.ways) if (this.near(x, y, ...v[0], ...v[1]) < 22) return null; for (const q of b.paths) for (let j = 0; j < q.length; j += 3) if (Math.abs(q[j][0] - x) < 26 && Math.abs(q[j][1] - y) < 26) return null; }
      for (const v of a.ways) for (const p of v) if (Math.abs(p[0] - b.x) < 44 && p[1] > b.top - 24) return null;
    }
    // Besonderheiten dürfen nichts verdecken, und jede muss jemandem begegnen
    const all = groups.flatMap(g => g.paths), solid = [...m.jumps, ...m.fans.map(f => [f[0], f[1] - 26, f[0], f[1] + 26])], touch = (x, y, r) => all.some(p => p.some(q => Math.hypot(q[0] - x, q[1] - y) < r));
    for (const f of m.fans) { if (all.some(p => p.some(q => this.near(q[0], q[1], f[0], f[1] - 26, f[0], f[1] + 26) < 22))) return null; if (!all.some(p => p.some(q => this.wind(f, q[0], q[1])))) return null; }
    for (const j of m.jumps) if (!all.some(p => p.some(q => this.near(q[0], q[1], ...j) < 12))) return null;
    for (const g of m.gates) { if (!touch(g[0], g[1], 17)) return null; if (m.pipes.some(p => Math.abs(p[0] - g[2]) < 30 && g[3] > 60) && false) return null; }
    for (const s of solid) for (const d of m.drinks) if (Math.abs((s[0] + s[2]) / 2 - d[0]) < 66 && Math.max(s[1], s[3]) > d[1] - 30) return null;
    for (const v of m.way) { for (const s of solid) if (this.cross(v[0], v[1], s) < 16) return null; for (const g of m.gates) if (this.near(g[0], g[1], ...v[0], ...v[1]) < 32 || this.near(g[2], g[3], ...v[0], ...v[1]) < 26) return null; for (const d of m.drinks) if (v.some(p => Math.abs(p[0] - d[0]) < 34 && p[1] > d[1] - 18)) return null; }
    // Ohne Rampen darf nichts von allein gelingen
    for (const g of groups) { const free = g.xs.map(x => this.land(this.trace(x, m, []), g.top)); if (free.every(q => q && Math.abs(q.x - g.x) < 30)) return null; }
    // Balken als Hindernis: möglichst auf dem geraden Weg vom Rohr zum Glas, nie auf dem der Lösung
    const want = Math.min(3, R() * (1.4 + Math.min(2, n / 25)) | 0);
    for (let i = 0; i < want; i++) {
      let best = null, far = 1e9;
      for (let t = 0; t < 26; t++) {
        const g = pick(groups), k = span(.35, .8), x = lerp(pick(g.xs), g.x, k) + span(-50, 50), y = lerp(60, g.top, k), a = pick([0, 0, 1.57, 1.57, .6, -.6]), l = span(18, 46), q = [x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l].map(Math.round);
        if (Math.min(q[0], q[2]) < 10 || Math.max(q[0], q[2]) > 350 || Math.min(q[1], q[3]) < 96 || Math.max(q[1], q[3]) > 520) continue;
        if (all.some(p => p.some((z, j) => j % 2 === 0 && this.near(z[0], z[1], ...q) < 26)) || [...m.way.map(v => [...v[0], ...v[1]]), ...solid, ...m.walls].some(v => this.cross(v.slice(0, 2), v.slice(2, 4), q) < 24)) continue;
        if (m.drinks.some(d => this.cross([d[0], d[1] - 8], [d[0], d[1] + 74], q) < 46) || m.gates.some(z => this.near(z[0], z[1], ...q) < 36 || this.near(z[2], z[3], ...q) < 36)) continue;
        const e = Math.abs(x - lerp(g.xs[0], g.x, k)); if (e < far) { far = e; best = q; }
      }
      if (best) m.walls.push(best);
    }
    // Auch die Balken dürfen niemandem die Farbe von allein bringen: weder einem, der nur eine will, noch einem alle seine
    for (const g of groups) if (g.xs.every(x => [-4, 0, 4].some(d => { const q = this.land(this.trace(x + d, m, []), g.top + 8); return q && Math.abs(q.x - g.x) < 34; }))) return null;
    // Zum Schluss mit allem noch einmal nachgerechnet
    for (const g of groups) for (const p of run(g, m.way)) { const q = this.land(p, g.top); if (!q || Math.abs(q.x - g.x) > 11) return null; }
    return m;
  },
  cross(a, b, q) {                                        // kleinster Abstand zweier Strecken
    let d = 1e9; for (let i = 0; i <= 8; i++) { const t = i / 8; d = Math.min(d, this.near(lerp(a[0], b[0], t), lerp(a[1], b[1], t), q[0], q[1], q[2], q[3]), this.near(lerp(q[0], q[2], t), lerp(q[1], q[3], t), ...a, ...b)); } return d;
  }
};
