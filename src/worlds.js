/* =====================================================================
   WELTEN  –  unendlich viele Level für Farbfluss, jedes etwas schwerer
   Die Level 6 bis 500 sind vorgerechnet und liegen fertig in flows.js.
   Der Baukasten dazu steht in tools/farbfluss.js: Er setzt gelöste Stücke
   zusammen, versperrt Abkürzungen, misst, wie schwer es wird, und spielt
   alles mit echter Flüssigkeit nach. Danach kommen die schwersten wieder,
   gespiegelt und umgefärbt. Gleiche Nummer, gleiches Level, auf jedem
   Gerät. Alle zehn Level beginnt eine neue Welt mit etwas Neuem.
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
    m = this.unpack(FLOWS[base - 6]);
    if (far) { const fine = parseInt(TURNS.substr((base - this.LAST + 249) * 3, 3), 16); let v = L() * 12 | 0; while (!(fine >> v & 1)) v = (v + 1) % 12; this.turn(m, v > 5, v % 6); }      // nicht jede Farbe mischt sich gleich gut, also nur Fassungen, die sicher gehen
    m.name = this.title(n); m.say = this.words(m, n); this.finish(m, this.push(n));
    if (this.cache.size > 30) this.cache.clear(); this.cache.set(n, m); return m;
  },
  LAST: 500,
  /* Kurzschrift: jede Zahl zwei Zeichen, jede Farbe ein Buchstabe */
  KINDS: [['way', 4], ['walls', 4], ['fans', 4], ['jumps', 4], ['gates', 4], ['pulls', 3], ['fogs', 3], ['soaks', 4]],
  pack(m) {
    const z = v => (Math.round(v) + 40).toString(36).padStart(2, '0'); return [m.pipes.map(p => z(p[0]) + p[1][0]).join(''), m.drinks.map(d => z(d[0]) + z(d[1]) + d[2].map(c => c[0]).join('')).join(','), ...this.KINDS.map(([k]) => m[k].map(q => q.flat().map(z).join('')).join(''))].join('|');
  },
  unpack(line) {
    const [pipes, drinks, ...rest] = line.split('|'), name = { g: 'gelb', b: 'blau', r: 'rot', w: 'weiß' }, all = t => (t.match(/../g) || []).map(v => parseInt(v, 36) - 40), m = { pipes: pipes.match(/.../g).map(q => [all(q.slice(0, 2))[0], name[q[2]]]), drinks: drinks.split(',').map(q => [...all(q.slice(0, 4)), [...q.slice(4)].map(c => name[c])]) };
    this.KINDS.forEach(([k, n], i) => { const v = all(rest[i]); m[k] = []; for (let j = 0; j < v.length; j += n) m[k].push(k === 'way' ? [[v[j], v[j + 1]], [v[j + 2], v[j + 3]]] : v.slice(j, j + n)); }); return m;
  },
  turn(m, flip, k) {                                      // spiegeln und die Grundfarben tauschen
    const c = ['gelb', 'blau', 'rot'], o = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][k], tint = q => q === 'weiß' ? q : c[o[c.indexOf(q)]];
    m.pipes = m.pipes.map(([x, q]) => [x, tint(q)]); m.drinks = m.drinks.map(([x, y, q]) => [x, y, q.map(tint)]); if (!flip) return m;
    const W = RIVER_W, bar = q => [W - q[2], q[3], W - q[0], q[1]]; for (const z of ['pipes', 'drinks', 'fogs', 'pulls']) m[z] = m[z].map(q => [W - q[0], ...q.slice(1)]);
    for (const z of ['walls', 'jumps', 'soaks']) m[z] = m[z].map(bar); m.fans = m.fans.map(([x, y, d, l]) => [W - x, y, -d, l]); m.gates = m.gates.map(q => [W - q[0], q[1], W - q[2], q[3]]); m.way = m.way.map(w => w.map(p => [W - p[0], p[1]])); return m;
  },
  finish(m, hard = 0) {                                   // je höher das Level, desto genauer muss man für drei Sterne malen
    const len = m.way.reduce((a, w) => a + w.reduce((b, p, i) => i ? b + Math.hypot(p[0] - w[i - 1][0], p[1] - w[i - 1][1]) : 0, 0), 0);
    for (const k of this.GEAR) m[k] = m[k] || [];
    m.three = Math.round(len * lerp(1.26, 1.07, hard) + 25); m.two = Math.round(len * lerp(1.7, 1.24, hard) + 50); m.ink = m.ink || Math.round(Math.max(lerp(480, 210, hard), len * lerp(2.3, 1.42, hard) + lerp(180, 70, hard))); return m;
  },
  GEAR: ['walls', 'fans', 'jumps', 'gates', 'pulls', 'fogs', 'soaks'],

  push(n) { return 1 - Math.exp(-Math.max(0, n - 5) / 45); },                                                     // wie knapp die Farbe zum Malen ist: wird immer weniger, nie sprunghaft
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
  tug(g, x, y, o) { const dx = g[0] - x, dy = g[1] - y, d = Math.hypot(dx, dy) || 1; if (d >= g[2]) return false; const a = 2300 * (1 - d / g[2]) / d; o[0] = dx * a; o[1] = dy * a; return true; }
};
