/* =====================================================================
   WELTEN  –  unendlich viele Level für Farbfluss, jedes etwas schwerer
   Jedes Level entsteht rückwärts aus einer Lösung: Rohre setzen, Rampen
   legen, den Strahl als einzelnes Teilchen durchrechnen, und genau dort,
   wo er landet, steht das durstige Glas. Erst danach kommen Balken in den
   Weg, aber nie in den der Lösung. Gleiche Nummer, gleiches Level, auf
   jedem Gerät. Alle zehn Level beginnt eine neue Welt mit etwas Neuem.
   Ein Rezept legt fest, wie schwer ein Level wird und woraus es besteht:
   Je höher die Nummer, desto mehr Zutaten kommen hinein.
   ===================================================================== */
const TINTS = { gelb: '#ffd21f', blau: '#1f6bff', rot: '#ff2d45', weiß: '#ffffff' };
/* pipes: x und Farbe. drinks: x, Oberkante y, gewünschte Mischung. walls: feste Balken. fans: x, y, Richtung, Reichweite. jumps: Trampoline.
   gates: Eingang und Ausgang eines Sternentors. fogs: Nebel, x, y, Radius. pulls: Magnete, x, y, Reichweite. soaks: Schwämme als Strecke. ink: Farbe zum Malen als Länge. three, two: bis zu dieser Länge gibt es drei oder zwei Sterne. way: eine Lösung */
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
  { name: 'Zuckerberge', hue: 330, gift: 'white', say: 'Neu: Weiß macht Farben zart. Rot und Weiß ergeben Rosa.' },
  { name: 'Nebelwald', hue: 172, gift: 'fog', say: 'Neu: Im Nebel hält kein Strich. Mal außen herum.' },
  { name: 'Magnetberg', hue: 352, gift: 'pull', say: 'Neu: Magnete ziehen die Farbe zu sich.' },
  { name: 'Schwammriff', hue: 36, gift: 'soak', say: 'Neu: Schwämme saugen alles auf. Halt Abstand!' }
];

const Worlds = {
  SIZE: 10, cache: new Map(),
  of(n) { return Math.floor((n - 1) / this.SIZE); },
  realm(w) {                                              // nach den ersten acht Welten kommen Mischungen aus zwei Besonderheiten
    if (w < REALMS.length) return { ...REALMS[w], gifts: REALMS[w].gift ? [REALMS[w].gift] : [] };
    const R = rng(w * 48271 + 11), a = 1 + (w % 7), b = 1 + (a + (R() * 6 | 0)) % 7, one = ['Donner', 'Honig', 'Nebel', 'Feuer', 'Mond', 'Kristall', 'Drachen', 'Muschel', 'Zauber', 'Wolken', 'Kaktus', 'Pilz'], two = ['tal', 'berge', 'höhle', 'insel', 'wald', 'küste', 'schlucht', 'garten', 'wüste', 'see', 'bucht'], q = w - REALMS.length;
    return { name: one[q % one.length] + two[(q * 7 + (q / 77 | 0)) % two.length], hue: (w * 67 + 20) % 360, gifts: [REALMS[a].gift, REALMS[b].gift], say: '' };
  },
  get(n) {
    if (n <= HAND.length) { const m = HAND[n - 1]; return m.three ? m : this.finish(m); }
    let m = this.cache.get(n); if (m) return m;
    const L = rng(n * 97 + 3), far = n > this.LAST, base = far ? this.LAST - 249 + (L() * 250 | 0) : n;             // ganz weit oben kommen die schwersten wieder, gespiegelt und umgefärbt
    for (let go = this.SEEDS[base - 6] || 0, k = 0; k < 2500 && !m; go++, k++) m = this.sketch(base, rng(base * 7919 + go * 104729 + 17), go);
    if (!m) { const q = HAND[2]; m = { ...q, way: q.way.map(w => w.map(p => p.slice())), drinks: q.drinks.map(d => [d[0], d[1], d[2].slice()]) }; }
    if (far) this.turn(m, L() < .5, L() * 6 | 0);
    m.name = this.title(n); m.say = this.words(m, n); this.finish(m, this.push(n));
    if (this.cache.size > 30) this.cache.clear(); this.cache.set(n, m); return m;
  },
  LAST: 500,
  // Jedes Level bis 500 ist mit der echten Flüssigkeit nachgespielt: einmal ohne Rampen (niemand darf satt werden), einmal mit der Lösung (drei Sterne). Hier steht ab Level 6, welcher Entwurf es geworden ist.
  SEEDS: [1, 6, 10, 0, 7, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 3, 1, 0, 0, 17, 5, 19, 0, 1, 0, 11, 0, 0, 1, 6, 0, 3, 1, 0, 0, 4, 2, 1, 67, 0, 7, 16, 0, 0, 5, 1, 0, 0, 16, 0, 614, 0, 0, 5, 7, 1, 678, 0, 335, 2, 107, 0, 0, 83, 1, 9, 11, 14, 381, 1, 1, 13, 10, 334, 1018, 1, 76, 68, 1, 72, 861, 1000, 2, 1, 1, 4, 188, 170, 6, 1, 11, 0, 228, 492, 48, 13, 3003, 25, 43, 948, 1, 509, 0, 0, 0, 176, 1, 1019, 1104, 405, 1, 12, 8, 14, 0, 37, 32, 10, 45, 13, 54, 180, 2, 2, 492, 46, 41, 39, 1219, 274, 8, 69, 0, 18, 57, 749, 4, 26, 17, 150, 46, 1273, 15, 18, 1322, 78, 10, 837, 3, 1, 65, 301, 11, 1, 39, 1006, 21, 110, 2004, 3558, 715, 1610, 0, 0, 1, 118, 4, 4, 408, 7, 6, 1, 6, 6, 70, 1, 20, 28, 13, 59, 24, 22, 1009, 2001, 2, 2002, 2099, 179, 12, 2, 916, 355, 273, 3, 2, 2799, 11, 975, 0, 2000, 170, 38, 0, 24, 19, 3, 86, 412, 135, 1025, 37, 3041, 4, 1, 1110, 738, 1030, 99, 2867, 546, 457, 4727, 7, 813, 1017, 3249, 10, 1073, 1081, 72, 1068, 23, 794, 10, 54, 1585, 5048, 4001, 6, 2048, 3194, 7022, 0, 1039, 11, 1094, 251, 381, 1, 8, 4000, 4003, 8, 1002, 2000, 151, 1129, 14, 0, 13, 21, 2043, 2010, 198, 179, 1000, 1020, 6, 1001, 2000, 6, 2003, 465, 1010, 335, 2174, 26, 3046, 1071, 1121, 248, 3043, 1325, 20, 100, 175, 1000, 583, 1126, 2353, 1359, 2080, 1, 103, 6, 298, 14, 37, 37, 20, 95, 3004, 1, 70, 320, 48, 2347, 4129, 1605, 70, 0, 3122, 27, 162, 3, 1001, 26, 0, 0, 1006, 2000, 3727, 295, 511, 5, 1149, 2001, 13, 0, 744, 1371, 3002, 0, 11, 1002, 0, 2064, 70, 3, 12, 1893, 2420, 6, 0, 1012, 2035, 11, 1001, 2538, 3006, 2270, 2001, 77, 165, 1111, 1, 195, 730, 1015, 53, 2049, 3006, 12, 4, 54, 1457, 37, 134, 4261, 2513, 2009, 2046, 1, 865, 1032, 1259, 51, 5010, 2089, 6033, 5068, 2068, 2, 184, 389, 25, 2009, 3787, 2001, 2014, 2015, 2016, 0, 4, 311, 2102, 2002, 2001, 2003, 2074, 2135, 2475, 10, 21, 16, 2000, 2067, 2003, 2003, 2258, 2000, 2377, 223, 0, 9, 2000, 2002, 2035, 2660, 2023, 2006, 4000, 240, 340, 137, 2064, 2053, 2182, 2018, 3005, 3039, 2288, 1023, 103, 226, 2008, 2013, 2009, 3243, 4018, 5033, 2014, 2627, 128, 1117, 2511, 2001, 5000, 3000, 3630, 3132, 2090, 0, 3, 1000, 2035, 2003, 2000, 2010, 2418, 2038, 2179, 6, 3, 1342, 2024, 2028, 2001, 2002, 2001, 2213, 2004, 260, 1005, 2012, 2032, 2615, 2011, 2124, 4059, 2000, 2040, 19, 65, 2006, 2034, 2000, 2028, 2317, 2026, 2230, 2991],
  turn(m, flip, k) {                                      // spiegeln und die Grundfarben tauschen
    const c = ['gelb', 'blau', 'rot'], o = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][k], tint = q => q === 'weiß' ? q : c[o[c.indexOf(q)]];
    m.pipes = m.pipes.map(([x, q]) => [x, tint(q)]); m.drinks = m.drinks.map(([x, y, q]) => [x, y, q.map(tint)]); if (!flip) return m;
    const W = RIVER_W, bar = q => [W - q[2], q[3], W - q[0], q[1]]; for (const z of ['pipes', 'drinks', 'fogs', 'pulls']) m[z] = m[z].map(q => [W - q[0], ...q.slice(1)]);
    for (const z of ['walls', 'jumps', 'soaks']) m[z] = m[z].map(bar); m.fans = m.fans.map(([x, y, d, l]) => [W - x, y, -d, l]); m.gates = m.gates.map(q => [W - q[0], q[1], W - q[2], q[3]]); m.way = m.way.map(w => w.map(p => [W - p[0], p[1]])); return m;
  },
  finish(m, hard = 0) {                                   // je höher das Level, desto genauer muss man für drei Sterne malen
    const len = m.way.reduce((a, w) => a + w.reduce((b, p, i) => i ? b + Math.hypot(p[0] - w[i - 1][0], p[1] - w[i - 1][1]) : 0, 0), 0);
    for (const k of this.GEAR) m[k] = m[k] || [];
    m.three = Math.round(len * lerp(1.26, 1.07, hard) + 25); m.two = Math.round(len * lerp(1.75, 1.42, hard) + 55); m.ink = m.ink || Math.round(Math.max(520, len * lerp(2.6, 2, hard) + 210)); return m;
  },
  GEAR: ['walls', 'fans', 'jumps', 'gates', 'pulls', 'fogs', 'soaks'],

  /* ---- Rezept: wie schwer, und was kommt hinein ---- */
  push(n) { return 1 - Math.exp(-Math.max(0, n - 5) / 110); },                                                    // steigt immer weiter, nie sprunghaft
  goal(n) { const i = (n - 1) % this.SIZE; return this.push(n) * (.7 + .3 * i / 9) + (i === 9 ? .06 : 0); },       // in jeder Welt von leicht nach schwer
  recipe(n, less = 0) {
    const w = this.of(n), i = (n - 1) % this.SIZE, L = rng(n * 31 + 5), d = this.goal(n), all = this.realm(w).gifts, own = all.filter(q => q !== 'white'), known = REALMS.slice(1, Math.min(w, REALMS.length - 1) + 1).map(q => q.gift).filter(q => q !== 'white');
    const q = { sizes: [1], steps: 0, gifts: [], fogs: 0, soaks: 0, walls: 0, far: 0, white: all.includes('white') }; let left = 1.2 + 9.6 * d - less * 1.1;
    const give = g => { if (g === 'fog') { q.fogs++; left -= .9; } else if (g === 'soak') { q.soaks++; left -= .8; } else { q.gifts.push(g); left -= 1.5; } };
    if (i === 0 && w < REALMS.length && w) { if (own.length) give(own[0]); if (w > 3) q.sizes = [2]; if (w > 4) q.walls = 1; return q; }      // Neues zuerst allein
    for (const g of own) if (L() < .86) give(g);
    const taste = [3, 2.6, 2.2, 1.3, 1.2, 1.5, 1.6].map(v => v * (.25 + 1.75 * L()));      // jedes Level hat seine eigene Vorliebe, darum sieht keins aus wie das nächste
    for (let t = 0; t < 40 && left > .5; t++) {
      const total = q.sizes.reduce((a, b) => a + b, 0), N = q.sizes.length, full = N > 2 || q.sizes.includes(3), haze = q.fogs + q.soaks, g = known.length ? known[L() * known.length | 0] : '', can = [      // full: viele Strahlen brauchen Platz, dann kommt weniger dazu
        N < 2 || N < 3 && d > .28 && !full && !q.steps && !q.far && q.gifts.length < 2 && haze < 2 && total < 4, total < 4 && q.sizes.some(k => k < 2 || k < 3 && d > .22 && N < 3), q.walls < Math.min(full ? 3 : 5, 2 + d * 3.4), q.steps < (N > 2 ? 0 : full ? 1 : N) && n > 9, q.far < (N > 2 ? 0 : full ? 1 : N) && n > 7,
        d > .3 && !!g && (g === 'fog' ? q.fogs < 2 && haze < (full ? 1 : 3) : g === 'soak' ? q.soaks < 2 && haze < (full ? 1 : 3) : q.gifts.length < (full ? 1 : 3)), haze > 0 && haze < (full ? 1 : 3)];
      const sum = can.reduce((a, c, j) => a + (c ? taste[j] : 0), 0); if (!sum) break; let z = L() * sum, j = 0; for (; j < can.length; j++) if (can[j] && (z -= taste[j]) <= 0) break;
      if (j === 0) { q.sizes.push(1); left -= 1.5; } else if (j === 1) { const e = q.sizes.map((k, a) => k < 2 || k < 3 && d > .22 && N < 3 && !full ? a : -1).filter(a => a >= 0); if (!e.length) { left -= .3; continue; } q.sizes[e[L() * e.length | 0]]++; left -= 1.2; }
      else if (j === 2) { q.walls++; left -= .6; } else if (j === 3) { q.steps++; left -= .9; } else if (j === 4) { q.far++; left -= .7; } else if (j === 5) give(g); else { if (q.fogs && L() < .6) q.fogs++; else q.soaks ? q.soaks++ : q.fogs++; left -= .8; }
    }
    if (q.sizes.length === 1 && q.sizes[0] === 1 && n > 8) q.sizes = [2];
    return q;
  },
  weight(m) { return m.pipes.length * 1.1 + m.drinks.length * 1.4 + m.way.length * .8 + m.walls.length * .6 + (m.fans.length + m.jumps.length + m.gates.length + m.pulls.length) * 1.5 + m.fogs.length * .9 + m.soaks.length * .8; },      // so schwer ist ein fertiges Level ungefähr
  title(n) {
    const one = ['Wolken', 'Honig', 'Mond', 'Blitz', 'Zucker', 'Sumpf', 'Drachen', 'Funken', 'Seifen', 'Kometen', 'Murmel', 'Schaum', 'Kitzel'], two = ['rutsche', 'gasse', 'treppe', 'quelle', 'bucht', 'schlucht', 'kurve', 'brücke', 'mühle', 'pfütze', 'insel', 'schleuse', 'dusche', 'kanne', 'parade', 'wippe', 'schaukel'];
    return one[n * 5 % one.length] + two[(n * 7 + (n / 221 | 0)) % two.length];
  },
  words(m, n) {
    const w = this.of(n), first = (n - 1) % this.SIZE === 0, r = this.realm(w); if (first && r.say) return r.say; if (n % this.SIZE === 0) return 'Das letzte Level dieser Welt!';
    const l = m.drinks.filter(d => new Set(d[2]).size > 1).map(d => { const q = d[2].slice().sort(), c = {}; q.forEach(k => { c[k] = (c[k] || 0) + 1; }); return (BLENDS[q.join('+')] || 'Mischung') + ' = ' + Object.keys(c).sort((a, b) => c[b] - c[a]).map(k => (c[k] > 1 ? c[k] + ' × ' : '') + k[0].toUpperCase() + k.slice(1)).join(' + '); });
    return l.length ? l.join(', ') : m.drinks.length > 1 ? 'Jeder Klecks mag nur seine eigene Farbe.' : 'Bring die Farbe zum Klecks.';
  },

  near(x, y, a, b, c, d) { const ux = c - a, uy = d - b, t = clamp(((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy || 1), 0, 1); return Math.hypot(x - a - ux * t, y - b - uy * t); },
  /* Wind an einer Stelle, für das eine Teilchen hier und für alle im Tank */
  wind(f, x, y) { const d = (x - f[0]) * f[2], e = Math.abs(y - f[1]); return d < 0 || d > f[3] || e > 36 ? 0 : f[2] * 1500 * (1 - .55 * d / f[3]) * (1 - e / 36 * .4); },

  /* Magnet: zieht zur Mitte, je näher, desto stärker */
  tug(g, x, y, o) { const dx = g[0] - x, dy = g[1] - y, d = Math.hypot(dx, dy) || 1; if (d >= g[2]) return false; const a = 2300 * (1 - d / g[2]) / d; o[0] = dx * a; o[1] = dy * a; return true; },

  /* Der Weg eines Strahls ab Rohr x als Punkte; hits: wo er Rampen traf */
  trace(x0, m, ways, y0 = 33) {
    const out = [], dt = 1 / 120, bars = [...m.walls.map(q => [...q, 6, 0]), ...m.jumps.map(q => [...q, 5, 1]), ...m.pulls.map(q => [q[0], q[1], q[0], q[1], 10, 0]), ...ways.flatMap(w => w.slice(1).map((p, i) => [...w[i], ...p, 4.6, 2]))]; let x = x0, y = y0, vx = 0, vy = 290, on = null, gone = 0; const pull = [0, 0];
    for (let i = 0; i < 700 && y < RIVER_H - 6 && x > 4 && x < RIVER_W - 4; i++) {
      for (const f of m.fans) vx += this.wind(f, x, y) * dt;
      for (const g of m.pulls) if (this.tug(g, x, y, pull)) { vx += pull[0] * dt; vy += pull[1] * dt; }
      if (m.soaks.some(q => this.near(x, y, ...q) < 13)) break;                                                    // aufgesaugt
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

  /* Ein Entwurf nach dem Rezept; passt etwas nicht, gibt es null und der nächste Zufall ist dran */
  sketch(n, R, go) {
    const q = this.recipe(n, go / 1000 | 0), pick = a => a[R() * a.length | 0], span = (a, b) => a + R() * (b - a), mixed = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const m = { pipes: [], drinks: [], way: [] }; for (const k of this.GEAR) m[k] = [];
    // Gruppen: jede gehört zu einem Klecks
    const sizes = mixed(q.sizes), total = sizes.reduce((a, b) => a + b, 0), inner = span(44, total > 4 ? 50 : 62), tints = q.white ? ['gelb', 'blau', 'rot', 'weiß', 'weiß'] : ['gelb', 'blau', 'rot'], seen = new Set(), groups = [];
    for (const k of sizes) {
      let mix = null, key = ''; for (let t = 0; t < 40 && !mix; t++) { const a = pick(tints), b = pick(tints), z = k === 1 ? [a] : k === 2 ? [a, b] : [a, a, b]; key = z.slice().sort().join('+'); if (!(k > 1 && a === b || k === 3 && (a === 'weiß' || b === 'weiß') || k === 1 && a === 'weiß' || seen.has(key))) mix = z; }
      if (!mix) return null; seen.add(key);
      const g = { mix, xs: [], gifts: [], steps: 0, far: false, done: false, goal: null }; g.mix = mixed(mix); groups.push(g);
    }
    for (const z of q.gifts) pick(groups).gifts.push(z); mixed(groups).slice(0, q.steps).forEach(g => { g.steps = 1; }); mixed(groups).slice(0, q.far).forEach(g => { g.far = true; });
    // Jeder Klecks bekommt zuerst seinen Platz, seine Rohre stehen ein Stück daneben, und alle halten Abstand
    let ok = false; const N = groups.length;
    for (let t = 0; t < 400 && !ok; t++) {
      ok = true; let end = -99, last = -99; const free = 252 - 70 * (N - 1), off = groups.map(() => R() * free).sort((a, b) => a - b);
      for (let i = 0; i < N && ok; i++) { const g = groups[i], k = g.mix.length, goal = 54 + 70 * i + off[i], a = goal + pick([1, -1]) * (g.far ? span(84, 150) : span(34, 110)) - inner * (k - 1) / 2, b = a + inner * (k - 1); ok = a > 30 && b < 330 && a - end > 46 && goal - last > 69; g.goal = goal; g.xs = g.mix.map((_, j) => Math.round(a + inner * j)); end = b; last = goal; }
    }
    if (!ok) return null; for (const g of groups) { g.mix.forEach((c, j) => m.pipes.push([g.xs[j], c])); if (N === 1) g.goal = null; }
    // Eine Gruppe nach der anderen; klappt eine nicht neben den anderen, wird nur sie neu gelegt
    for (const g of mixed(groups)) { let ok = false; for (let t = 0; t < 22 && !ok; t++) ok = this.group(g, m, groups, R); if (!ok) return null; }
    for (const g of groups) { m.way.push(...g.ways); m.drinks.push([g.x, g.top, g.mix]); }
    // Besonderheiten dürfen nichts verdecken, und jede muss jemandem begegnen
    const all = groups.flatMap(g => g.paths), solid = [...m.jumps, ...m.pulls.map(p => [p[0], p[1], p[0], p[1]]), ...m.fans.map(f => [f[0], f[1] - 26, f[0], f[1] + 26])], touch = (x, y, r) => all.some(p => p.some(q => Math.hypot(q[0] - x, q[1] - y) < r));
    for (const f of m.fans) { if (all.some(p => p.some(q => this.near(q[0], q[1], f[0], f[1] - 26, f[0], f[1] + 26) < 22))) return null; if (!all.some(p => p.some(q => this.wind(f, q[0], q[1])))) return null; }
    for (const j of m.jumps) if (!all.some(p => p.some(q => this.near(q[0], q[1], ...j) < 12))) return null;
    for (const p of m.pulls) if (touch(p[0], p[1], 24) || !touch(p[0], p[1], p[2] * .8)) return null;
    for (const g of m.gates) if (!touch(g[0], g[1], 17)) return null;
    for (const s of solid) for (const d of m.drinks) if (Math.abs((s[0] + s[2]) / 2 - d[0]) < 66 && Math.max(s[1], s[3]) > d[1] - 30) return null;
    for (let i = 0; i < solid.length; i++) { for (let j = 0; j < i; j++) if (this.cross(solid[i].slice(0, 2), solid[i].slice(2), solid[j]) < 34) return null; for (const g of m.gates) if (this.near(g[0], g[1], ...solid[i]) < 34 || this.near(g[2], g[3], ...solid[i]) < 34) return null; }
    for (const v of m.way) { for (const s of solid) if (this.cross(v[0], v[1], s) < 16) return null; for (const g of m.gates) if (this.near(g[0], g[1], ...v[0], ...v[1]) < 32 || this.near(g[2], g[3], ...v[0], ...v[1]) < 26) return null; for (const d of m.drinks) if (v.some(p => Math.abs(p[0] - d[0]) < 34 && p[1] > d[1] - 18)) return null; }
    // Hindernisse: möglichst auf dem geraden Weg vom Rohr zum Klecks, nie auf dem der Lösung
    const ways = m.way.map(v => [...v[0], ...v[1]]), bar = (list, gap, long) => {
      let best = null, far = 1e9;
      for (let t = 0; t < 34; t++) {
        const g = pick(groups), k = span(.3, .84), x = lerp(pick(g.xs), g.x, k) + span(-50, 50), y = lerp(60, g.top, k), a = pick([0, 0, 1.57, 1.57, .6, -.6]), l = span(18, long), z = [x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l].map(Math.round), e = Math.abs(x - lerp(g.xs[0], g.x, k)); if (e >= far) continue;
        if (Math.min(z[0], z[2]) < 10 || Math.max(z[0], z[2]) > 350 || Math.min(z[1], z[3]) < 92 || Math.max(z[1], z[3]) > 520) continue;
        if ([...ways, ...solid, ...m.walls, ...m.soaks].some(v => this.cross(v.slice(0, 2), v.slice(2, 4), z) < 24) || all.some(p => p.some((o, j) => j % 2 === 0 && this.near(o[0], o[1], ...z) < gap))) continue;
        if (m.drinks.some(d => this.cross([d[0], d[1] - 8], [d[0], d[1] + 74], z) < 46) || m.gates.some(o => this.near(o[0], o[1], ...z) < 36 || this.near(o[2], o[3], ...z) < 36)) continue;
        far = e; best = z;
      }
      if (best) list.push(best); return !!best;
    };
    for (let i = 0; i < q.soaks; i++) if (!bar(m.soaks, 32, 34)) return null;
    for (let i = 0; i < q.walls; i++) if (!bar(m.walls, 26, 46)) return null;
    for (let i = 0; i < q.fogs; i++) {                    // Nebel hängt dicht neben der Lösung, dort, wo man gern malen würde
      let best = null, far = 1e9;
      for (let t = 0; t < 40; t++) {
        const g = pick(groups), k = span(.25, .8), rad = Math.round(span(30, 50)), x = Math.round(clamp(lerp(pick(g.xs), g.x, k) + span(-70, 70), rad + 4, RIVER_W - rad - 4)), y = Math.round(lerp(70, g.top - 20, k)), e = Math.min(...ways.map(v => this.near(x, y, ...v))) - rad;
        if (e < 12 || e >= far || y < rad + 44 || m.fogs.some(o => Math.hypot(o[0] - x, o[1] - y) < o[2] + rad - 12) || m.drinks.some(d => Math.hypot(d[0] - x, d[1] + 30 - y) < rad + 46)) continue; far = e; best = [x, y, rad];
      }
      if (!best) return null; m.fogs.push(best);
    }
    // Ist das Level für seine Nummer noch zu leicht, kommt dazu, was Platz hat
    if (n > 40 && (n % this.SIZE !== 1 || this.of(n) >= REALMS.length)) for (let t = 0; t < 14 && this.weight(m) < 6 + 6.5 * this.goal(n) + n / 125 && m.walls.length + m.soaks.length < 8; t++) if (this.of(n) >= REALMS.length && m.soaks.length < 3 && R() < .35) bar(m.soaks, 32, 34); else bar(m.walls, 26, R() < .5 ? 30 : 46);
    // Weder ohne Rampen noch durch Zufall an einem Balken darf etwas von allein gelingen
    for (const g of groups) if (g.xs.every(x => [-4, 0, 4].some(d => { const e = this.land(this.trace(x + d, m, []), g.top + 8); return e && Math.abs(e.x - g.x) < 34; }))) return null;
    // Zum Schluss mit allem noch einmal nachgerechnet
    for (const g of groups) for (const p of g.start ? [this.trace(g.start[0], m, m.way, g.start[1])] : g.xs.map(x => this.trace(x, m, m.way))) { const e = this.land(p, g.top); if (!e || Math.abs(e.x - g.x) > 11) return null; }
    return m;
  },
  /* Legt die Lösung einer Gruppe, Stück für Stück an den gerechneten Weg: erst vereinen, dann die Besonderheit in den Strahl, dann Rampen bis zum Klecks */
  group(g, m, groups, R) {
    const pick = a => a[R() * a.length | 0], span = (a, b) => a + R() * (b - a), k = g.xs.length, lo = Math.min(...g.xs), hi = Math.max(...g.xs), mid = (lo + hi) / 2, mine = g.gifts, high = mine.length ? [105, 150] : [140, 250], add = { fans: [], jumps: [], gates: [], pulls: [] }, M = { ...m }, done = groups.filter(o => o.done), later = groups.filter(o => !o.done && o !== g).flatMap(o => o.xs), LOW = 236;      // later: Rohre, die noch keinen Weg haben. Bis LOW bleibt ihre Spalte frei
    const blend = () => { for (const z of Object.keys(add)) M[z] = [...m[z], ...add[z]]; }; g.ways = []; g.fun = 0; g.start = null;
    const clash = (paths, ways) => done.some(o => {          // die Strahlen und Rampen zweier Gruppen kommen sich nie zu nahe
      for (const p of paths) for (let i = 0; i < p.length; i += 2) { const x = p[i][0], y = p[i][1]; if (Math.abs(x - o.x) < 42 && y > o.top - 26) return true; for (const v of o.ways) if (this.near(x, y, ...v[0], ...v[1]) < 22) return true; for (const q of o.paths) for (let j = 0; j < q.length; j += 3) if (Math.abs(q[j][0] - x) < 26 && Math.abs(q[j][1] - y) < 26) return true; }
      for (const v of ways) { if (v.some(p => Math.abs(p[0] - o.x) < 44 && p[1] > o.top - 24)) return true; for (const p of o.paths) for (let i = 0; i < p.length; i += 2) if (this.near(p[i][0], p[i][1], ...v[0], ...v[1]) < 22) return true; }
      return false;
    });
    const open = v => !v.some(p => p[0] < 8 || p[0] > 352 || p[1] < 60 || p[1] > 444) && !done.some(o => o.ways.some(z => this.cross(v[0], v[1], [...z[0], ...z[1]]) < 16) || o.paths.some(p => p.some((q, i) => i % 3 === 0 && this.near(q[0], q[1], ...v[0], ...v[1]) < 24)) || v.some(p => Math.abs(p[0] - o.x) < 44 && p[1] > o.top - 24)) && !later.some(x => this.cross(v[0], v[1], [x, 40, x, LOW]) < 20);      // Platz für diese Rampe?
    const old = done.flatMap(o => o.ways), run = ways => g.start ? [this.trace(g.start[0], M, ways, g.start[1])] : g.xs.map(x => this.trace(x, M, ways));
    if (k === 2 && hi - lo < 130 && R() < .5) {           // Trichter: beide laufen aufeinander zu und fallen gemeinsam weiter
      const y = span(...high), s = span(.5, .85), end = y + (mid - 14 - lo) * s; g.ways.push([[lo - 30, y - 30 * s], [mid - 14, end]], [[hi + 30, y - 30 * s], [mid + 14, end]]); g.fun = end; g.start = [mid, end + 10]; if (!g.ways.every(open)) return false;
    }
    const side = x => { const to = g.goal === null ? R() * RIVER_W : g.goal + span(-70, 70); return x < 60 ? 1 : x > 300 ? -1 : to > x ? 1 : -1; };      // ungefähr dorthin, wo der Klecks stehen soll
    const miss = ways => {                                // wie weit daneben? 0 heißt: alle landen beieinander, am richtigen Platz, und niemandem im Weg
      const t = run([...old, ...ways]), e = t.map(p => this.land(p, 440)); if (e.some(q => !q)) return 1e4;
      const xs = e.map(q => q.x), at = xs.reduce((a, b) => a + b, 0) / xs.length; let bad = Math.max(0, Math.max(...xs) - Math.min(...xs) - 12) * 4 + Math.max(0, 54 - at) * 2 + Math.max(0, at - 306) * 2; for (const q of e) bad += Math.max(0, Math.abs(q.vx) - 300) * .3;
      if (g.goal !== null) bad += Math.max(0, Math.abs(at - g.goal) - 16); if (g.far) bad += Math.max(0, 78 - Math.abs(at - mid)); for (const o of done) bad += Math.max(0, 68 - Math.abs(o.x - at)) * 1.5;
      if (bad < 45 && (t.some((p, i) => p.some((z, j) => j < e[i].i && z[1] < LOW && !z[2] && later.some(x => Math.abs(z[0] - x) < 28))) || clash(t.map((p, i) => p.slice(0, e[i].i)), ways))) bad += 45;
      return bad;
    };
    const climb = (dice, turn, make, first) => {          // erst würfeln, dann die beste Rampe so lange verschieben, bis sie trifft
      let best = null, m = 1e5; for (let z = 0; z < 34 && m > 0; z++) { const c = z < first || !best ? dice() : turn(best), v = make(c); if (!open(v)) continue; const q = miss([...g.ways, v]); if (q <= m) { m = q; best = c; } }
      return best && { v: make(best), hit: m <= 0 };
    };
    const good = ways => miss(ways) <= 0;
    if (k > 1 && !g.fun) {                                // eine Rampe unter allen Rohren
      const make = c => { const a = c.d > 0 ? lo - 32 : hi + 32, b = (c.d > 0 ? hi : lo) + c.d * c.e; return [[a, c.y], [b, c.y + Math.abs(b - a) * c.s]].map(p => p.map(Math.round)); }, dice = () => ({ d: side(mid), s: span(.34, .62), y: span(...high), e: span(36, 80) });
      if (mine.length || g.steps) { let v = null; for (let z = 0; z < 12 && !v; z++) { const c = make(dice()); if (open(c)) v = c; } if (!v) return false; g.ways.push(v); }
      else { const c = climb(dice, c => ({ d: c.d, s: clamp(c.s + span(-.1, .1), .3, .75), y: clamp(c.y + span(-26, 26), high[0], high[1] + 30), e: clamp(c.e + span(-20, 20), 26, 100) }), make, 10); if (!c) return false; g.ways.push(c.v); }
    }
    let since = 0;
    for (const q of mine) {
      const path = run(g.ways)[0], from = g.ways.length ? Math.max(...g.ways.flat().map(p => p[1])) + 26 : 130, spots = path.filter((p, i) => i > since && !p[2] && p[1] > from && p[1] < 340 && (p[4] || 0) > 150 && p[0] > (k > 1 ? 56 : 44) && p[0] < (k > 1 ? 304 : 316)); if (!spots.length) return false;
      const p = pick(spots), x = p[0], y = p[1]; since = path.indexOf(p) + 6;
      if (q === 'fan') { const d = x < 130 ? 1 : x > 230 ? -1 : pick([1, -1]), at = x - d * span(34, 58); if (at < 14 || at > 346) return false; add.fans.push([Math.round(at), Math.round(y + 12), d, Math.round(span(110, 170))]); since += 12; }
      if (q === 'jump') { const d = x < 130 ? 1 : x > 230 ? -1 : pick([1, -1]), t = span(.3, .62), c = k > 1 ? 38 : 28; add.jumps.push([x - c * Math.cos(t), y + 9 - d * c * Math.sin(t), x + c * Math.cos(t), y + 9 + d * c * Math.sin(t)].map(Math.round)); }
      if (q === 'gate') { let t = 0, ox, oy; do { ox = Math.round(span(40, 320)); oy = Math.round(span(84, 250)); } while (++t < 40 && (Math.hypot(ox - x, oy - y) < 90 || m.pipes.some(z => Math.abs(z[0] - ox) < 32))); if (t >= 40) return false; add.gates.push([Math.round(x), Math.round(y), ox, oy]); }
      if (q === 'pull') { const d = x < 120 ? 1 : x > 240 ? -1 : pick([1, -1]), at = Math.round(x + d * span(46, 76)); if (at < 24 || at > 336) return false; add.pulls.push([at, Math.round(y + span(8, 44)), Math.round(span(86, 108))]); since += 16; }
      blend();
    }
    const from = k > 1 ? 1 : 0, u = k > 1 ? 46 : 30; let rest = from ? g.steps : 1 + g.steps; if (!g.steps && R() < .3) rest++; if (from && !rest && !good(g.ways)) rest = 1;
    for (let t = from; rest > 0; t++, rest--) {           // die ersten Rampen lenken nur um, die letzte trifft genau
      const end = rest === 1, path = run(g.ways)[0], low = t && !mine.length || t > from ? g.ways[g.ways.length - 1][1][1] + 40 : 120, spots = path.filter((p, i) => i > since && !p[2] && p[1] > low && p[1] < (end ? 380 : 236) && (p[4] || 0) > 120 && p[0] > 34 && p[0] < 326), top = spots.length - 1; if (top < 0) return false;
      const make = c => { const p = spots[c.i]; return [[p[0] - c.d * u, p[1] - u * c.s + 8], [p[0] + c.d * c.l, p[1] + c.l * c.s + 8]].map(p => p.map(Math.round)); }, dice = () => { const i = R() * spots.length | 0, p = spots[i]; return { i, d: Math.abs(p[3]) > 90 && R() < .6 ? -Math.sign(p[3]) : side(p[0]), s: span(.34, .95), l: span(34, end ? 120 : 84) }; };
      if (!end) { let v = null; for (let z = 0; z < 14 && !v; z++) { const c = make(dice()); if (open(c) && miss([...g.ways, c]) < 9e3) v = c; } if (!v) return false; g.ways.push(v); since = 0; continue; }
      const c = climb(dice, c => ({ i: clamp(c.i + Math.round(span(-9, 9)), 0, top), d: R() < .08 ? -c.d : c.d, s: clamp(c.s + span(-.16, .16), .32, 1.1), l: clamp(c.l + span(-26, 26), 26, 130) }), make, 12);
      if (!c || !c.hit) return false; since = 0; g.ways.push(c.v);
    }
    for (const v of g.ways) for (const p of v) { p[0] = Math.round(p[0]); p[1] = Math.round(p[1]); if (p[0] < 8 || p[0] > 352 || p[1] < 60 || p[1] > 444) return false; }
    // Wo landen sie? Dort steht der Klecks
    const low = Math.max(...g.ways.flat().map(p => p[1])), top = Math.round(Math.max(low + 34, span(396, 474))), ways = [...old, ...g.ways]; if (top > 478) return false;
    const own = run(ways), e = own.map(p => this.land(p, top)); if (e.some(q => !q || Math.abs(q.vx) > 330)) return false; const xs = e.map(q => q.x); if (Math.max(...xs) - Math.min(...xs) > 14) return false; g.x = Math.round(xs.reduce((a, b) => a + b) / xs.length); g.top = top;
    g.paths = g.start ? [...g.xs.map(x => { const p = this.trace(x, M, ways), i = p.findIndex(q => q[1] > g.fun - 6); return i < 0 || Math.abs(p[i][0] - g.start[0]) > 34 ? null : p.slice(0, i); }), ...own] : own;
    if (g.paths.some(p => !p) || g.x < 50 || g.x > 310 || g.far && Math.abs(g.x - mid) < 70) return false;
    const free = g.xs.map(x => this.land(this.trace(x, M, []), top)); if (free.every(q => q && Math.abs(q.x - g.x) < 30)) return false;      // ohne Rampen darf nichts von allein gelingen
    for (const o of done) {
      if (Math.abs(o.x - g.x) < 62) return false;
      if (mine.length) for (const p of o.start ? [this.trace(o.start[0], M, ways, o.start[1])] : o.xs.map(x => this.trace(x, M, ways))) { const q = this.land(p, o.top); if (!q || Math.abs(q.x - o.x) > 9) return false; }
      if (g.paths.some(p => p.some((q, i) => i % 2 === 0 && Math.abs(q[0] - o.x) < 42 && q[1] > o.top - 26)) || o.paths.some(p => p.some((q, i) => i % 2 === 0 && Math.abs(q[0] - g.x) < 42 && q[1] > top - 26)) || o.ways.some(v => v.some(p => Math.abs(p[0] - g.x) < 44 && p[1] > top - 24))) return false;
    }
    if (clash(g.paths, g.ways)) return false;
    for (const z of Object.keys(add)) m[z].push(...add[z]); g.done = true; return true;
  },
  cross(a, b, q) {                                        // kleinster Abstand zweier Strecken
    let d = 1e9; for (let i = 0; i <= 8; i++) { const t = i / 8; d = Math.min(d, this.near(lerp(a[0], b[0], t), lerp(a[1], b[1], t), q[0], q[1], q[2], q[3]), this.near(lerp(q[0], q[2], t), lerp(q[1], q[3], t), ...a, ...b)); } return d;
  }
};
