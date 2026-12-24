/* Platsch-Engine: Wasser, Öl, Farbe, Honig, Sand, Lava, Eis, Pudding und feste Körper in einer Datei. Anleitung: engine/README.md. Gebaut von build.js, nicht von Hand ändern.

   PolyForm Noncommercial License 1.0.0, https://polyformproject.org/licenses/noncommercial/1.0.0
   Required Notice: Copyright 2026 Axsel1-eins (https://github.com/Axsel1-eins/platsch)
   Frei für alles, womit kein Geld verdient wird. Alles andere nur mit Erlaubnis. */

(function (root) {

'use strict';

const view = { get dpr() { return Math.min(3, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1); } }, ink = c => c;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toPaint = ([r, g, b]) => {
  const w = Math.min(r, g, b); r -= w; g -= w; b -= w;
  const y = Math.min(r, g), p = [r - y, (g + y) / 2, (b + g - y) / 2], k = Math.max(...p) / (Math.max(r, g, b) || 1) || 1;
  const dark = 1 - Math.max(r, g, b) - w;
  return p.map(v => v / k + dark);
};
const fromPaint = ([r, y, b]) => {
  const d = Math.min(r, y, b); r -= d; y -= d; b -= d;
  const m = Math.min(y, b), c = [r + y - m, y + m, 2 * (b - m)], top = Math.max(r, y, b), k = Math.max(...c) / (top || 1) || 1;
  const white = 1 - top - d;
  return c.map(v => clamp((v / k + white) * 255, 0, 255));
};
const blend = (a, b, t) => {
  const p = a.map((v, i) => lerp(v, b[i], t)), low = Math.min(...p), top = Math.max(...p);
  if (top - low < 1e-6) return p;
  const k = Math.max(1, (lerp(Math.max(...a), Math.max(...b), t) - low) / (top - low));
  return p.map(v => Math.min(1, low + (v - low) * k));
};
const paintOf = c => toPaint(channels(ink(c)).map(v => v / 255));

function mix(hex, to, k) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = s => Math.round(lerp((a >> s) & 255, (b >> s) & 255, k));
  return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
}

function paintRgb(r, y, b, peak, out) {
  const lo = Math.min(r, y, b), hi = Math.max(r, y, b), up = hi - lo < 1e-5 ? 1 : Math.max(1, (peak - lo) / (hi - lo));
  r = (r - lo) * up; y = (y - lo) * up; b = (b - lo) * up;
  const top = Math.max(r, y, b), m = Math.min(y, b), c0 = r + y - m, c1 = y + m, c2 = 2 * (b - m), s = Math.max(c0, c1, c2) / (top || 1) || 1, white = 1 - Math.min(1, top + lo);
  out[0] = clamp((c0 / s + white) * 255, 0, 255); out[1] = clamp((c1 / s + white) * 255, 0, 255); out[2] = clamp((c2 / s + white) * 255, 0, 255);
}
function vividRgb(o, k) {
  const hi = Math.max(o[0], o[1], o[2]), lo = Math.min(o[0], o[1], o[2]) * .8, m = 246 / Math.max(12, hi - lo);
  for (let i = 0; i < 3; i++) o[i] = lerp(o[i], clamp((o[i] - lo) * m, 0, 255), k); return o;
}

const Fluid = {
  gap(o, x, y, out) {
    let dx, dy; const R = o.r; if (o.a) {                 // gekippt: in seiner eigenen Lage rechnen
      const c = Math.cos(o.a), s = Math.sin(o.a), px = x - o.x, py = y - o.y, u = px * c + py * s, v = py * c - px * s, a = u - clamp(u, -o.w, o.w), b = v - clamp(v, -o.h, o.h), l = Math.sqrt(a * a + b * b);
      if (l < 1e-4) { out[0] = s; out[1] = -c; return -R - Math.min(v + o.h, R); } out[0] = (a * c - b * s) / l; out[1] = (a * s + b * c) / l; return l - R;
    }
    if (o.bx !== undefined) { const ux = o.bx - o.ax, uy = o.by - o.ay, t = clamp(((x - o.ax) * ux + (y - o.ay) * uy) / (ux * ux + uy * uy || 1), 0, 1); dx = x - o.ax - ux * t; dy = y - o.ay - uy * t; }       // Rampe: Strecke mit runden Enden
    else if (o.w === undefined) { dx = x - o.x; dy = y - o.y; } else { dx = x - clamp(x, o.x - o.w, o.x + o.w); dy = y - clamp(y, o.y - o.h, o.y + o.h); }        // Rechteck mit runden Ecken: Kern und Radius
    const d = Math.hypot(dx, dy);
    if (d < 1e-4) { out[0] = 0; out[1] = -1; return -R - Math.min(o.w !== undefined ? y - (o.y - o.h) : 0, R); }
    out[0] = dx / d; out[1] = dy / d;
    return d - R;
  }
};

/* =====================================================================
   TANK  –  Flüssigkeit aus Tausenden Teilchen (FLIP-Verfahren)
   Die Teilchen tragen Farbe und Schwung. Ein Gitter sorgt dafür, dass
   nirgends Wasser entsteht, verschwindet oder zusammengedrückt wird.
   Weil die Schwerkraft in jede Richtung zeigen darf, läuft es beim Neigen
   an die Seiten und bis nach oben, beim Schütteln fliegt es durcheinander.
   Benutzt vom Becken (pool.js) und vom Knopf „Spielen“ (scene.js).

   Stoffe (kinds): Wasser ist klar und nimmt Farbe auf, Öl ist leichter,
   zäher und mischt sich mit beidem nicht. Farbe ist etwas schwerer als
   Wasser und sinkt darin in Schleiern hinunter. Wo Öl an Wasser grenzt,
   zieht die Grenzflächenspannung die Tropfen rund und wieder zusammen.

   Gezeichnet wird auf der Grafikkarte (dye.js). Geht das nicht, bekommt
   jeder Bildpunkt die Farbe des nächsten Teilchens (paint).
   ===================================================================== */
const WATER = Object.assign([0, 0, 0], { wat: 1, oil: 0 }), OIL = Object.assign([.2, 1, 0], { wat: 0, oil: 1 });      // Malfarbe rot, gelb, blau; wat: Anteil klares Wasser
const GRAINS = ['x', 'y', 'vx', 'vy', 'r', 'ye', 'b', 'top', 'age', 'wat', 'oil', 'gum', 'sand', 'heat', 'seed', 'gel', 'qx', 'qy'];      // was jedes Teilchen bei sich trägt
class Tank {
  constructor() { this.kinds = false; this.swift = 0; this.oily = 0; this.n = 0; this.s = 4; this.cap = 0; this.solids = []; this.shape = null; this.finger = null; this.movers = null; this.land = null; this.crew = null; this.mirror = 0; this.vmax = 1300; this.drag = 0; this.loose = false; this.blend = .0022; this.vivid = 0; this.part = 0; this.flip = 0; this.thick = 0; this.tint = 0; this.fuse = 0; this.quick = .55; this.relief = 1; this.heal = 0; this.pure = 0; this.lone = .2; this.sink = 0; this.gooey = 0; this.sandy = 0; this.LIFE = 3; this.warm = 0; this.suck = 1; this.fly = null; this.time = 0; this.fresh = true; this.owed = 0; this.calm = 0; this.sharp = 1; }

  // Raum x, y, w, h in Bildpunkten; s ist der Abstand der Teilchen, cap die Höchstzahl, shape(px, py, out) hält sie in einer Form
  fit(x, y, w, h, s, cap, sharp = 1) {
    const old = this.cap ? { ...Object.fromEntries(GRAINS.map(k => [k, this[k]])), X: this.X, Y: this.Y, w: this.w, h: this.h, n: this.n, area: this.area } : null, f = () => new Float32Array(cap);
    this.X = x; this.Y = y; this.w = w; this.h = h; this.s = s; this.cap = cap; this.sharp = sharp; this.area = s * s * .95;
    for (const k of GRAINS) this[k] = f();
    this.ink = new Uint32Array(cap);
    const C = this.C = w / Math.ceil(w / (1.7 * s)), W = this.W = Math.round(w / C) + 2, H = this.H = Math.ceil(h / C) + 2, g = () => new Float32Array(W * H);
    this.gx0 = x - C; this.gy0 = y + h - (H - 1) * C;      // ein Ring fester Zellen außen herum, unten genau am Boden
    this.u = g(); this.v = g(); this.pu = g(); this.pv = g(); this.wu = g(); this.wv = g(); this.den = g(); this.open = g(); this.wet = new Uint8Array(W * H); this.first = new Int32Array(W * H + 1); this.ids = new Int32Array(cap); this.cell = new Int32Array(cap);
    this.rest = C * C / this.area; this.tops = new Float32Array(W).fill(y + h);
    this.wall();
    const Q = this.Q = s, q = this.q = sharp; this.QW = Math.ceil(w / Q) + 2; this.QH = Math.ceil(h / Q) + 2; this.sum = new Float32Array(this.QW * this.QH);
    this.IW = Math.ceil(w * q); this.IH = Math.ceil(h * q); this.cv = null; this.box = null; this.fresh = true; this.most = cap;
    this.n = 0; if (old && this.rocks.length) for (const q of this.rocks) { q.x = x + (q.x - old.X) / old.w * w; q.y = y + (q.y - old.Y) / old.h * h; } if (old && this.heats) { this.airs = []; this.mist = []; }
    const m = old ? Math.min(cap, Math.round(old.n * old.area / (old.w * old.h) * w * h / this.area)) : 0;      // nach einer Größenänderung ist der Raum gleich voll, auch mit gröberen Teilchen
    const same = old && old.w === w && old.h === h;      // gleicher Raum, nur andere Teilchen: Dann strömt es auch weiter
    for (let j = 0; j < m; j++) {
      const i = Math.floor(j * old.n / m), k = this.n++, e = m > old.n ? s : 0; this.x[k] = clamp(x + (old.x[i] - old.X) / old.w * w + rand(-e, e), x + 1, x + w - 1); this.y[k] = clamp(y + h - Math.max(0, old.Y + old.h - old.y[i]) / old.h * h + rand(-e, e), y + 1, y + h - 1);
      for (const a of GRAINS) if ((same || a[0] !== 'v') && a !== 'x' && a !== 'y') this[a][k] = old[a][i];
    }
    this.carry = m > 0;      // das Farbbild zieht mit um (dye.js)
  }
  wall() {                                                // feste Zellen: außen herum, in Hindernissen und außerhalb der Form
    const { W, H, C, open } = this, o = [0, 0]; open.fill(1); if (!this.skin || this.skin.length !== W * H) this.skin = new Uint8Array(W * H); else this.skin.fill(0);      // skin: Zellen eines Körpers, der sich bewegt
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const px = this.gx0 + (i + .5) * C, py = this.gy0 + (j + .5) * C;
      if (!i || !j || i === W - 1 || j === H - 1 || this.shape && this.shape(px, py, o) > 0) open[j * W + i] = 0; else if (this.solids.some(b => Fluid.gap(b, px, py, o) < 0)) { open[j * W + i] = 0; this.skin[j * W + i] = 1; }
    }
    this.doors();
  }
  doors() {                                               // Kanten zwischen zwei Zellen, die eine gemalte Wand zumacht: Dort geht auch kein Druck hindurch
    const { W, H, C, land: L } = this, N = W * H; if (!this.fu || this.fu.length !== N) { this.fu = new Uint8Array(N); this.fv = new Uint8Array(N); } const { fu, fv } = this; fu.fill(1); fv.fill(1); if (!L) return; L.new = false; if (!this.twice || !L.busy) return;
    const shut = (x, y, dx, dy) => { for (let k = -2; k <= 2; k++) if (L.d[clamp(Math.round((y + dy * k - this.Y) / L.G), 0, L.H - 1) * L.W + clamp(Math.round((x + dx * k - this.X) / L.G), 0, L.W - 1)] < 0) return 0; return 1; };
    for (let j = 1; j < H; j++) for (let i = 1; i < W; i++) { const c = j * W + i, x = this.gx0 + i * C, y = this.gy0 + j * C; fu[c] = shut(x, y + C / 2, C / 4, 0); fv[c] = shut(x + C / 2, y, 0, C / 4); }
  }
  /* Feld der Abstände zu Balken und Rampen: ein Nachschlagen je Teilchen, egal wie viele es sind */
  ground(G = 3) { const W = Math.ceil(this.w / G) + 2, H = Math.ceil(this.h / G) + 2; this.land = { G, W, H, d: new Float32Array(W * H).fill(14), new: true }; this.calm = 0; if (this.rocks.length) this.relay(); }
  block(ax, ay, bx, by, r) {
    this.land.busy = this.land.new = true;
    const { G, W, H, d } = this.land, m = r + 14, ux = bx - ax, uy = by - ay, l = ux * ux + uy * uy || 1;
    for (let j = Math.max(0, Math.floor((Math.min(ay, by) - m) / G)); j <= Math.min(H - 1, (Math.max(ay, by) + m) / G); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - m) / G)); i <= Math.min(W - 1, (Math.max(ax, bx) + m) / G); i++) {
      const x = i * G, y = j * G, t = clamp(((x - ax) * ux + (y - ay) * uy) / l, 0, 1), q = Math.hypot(x - ax - ux * t, y - ay - uy * t) - r; if (q < d[j * W + i]) d[j * W + i] = q;
    }
    this.calm = 0;
  }
  get level() { return this.n * this.area / this.w; }
  get full() { return this.n >= this.most; }
  add(px, py, vx, vy, p) {                                // ist kein Platz mehr, macht das älteste von einigen Teilchen Platz: neue Farben zählen am meisten
    let i;
    if (this.n < this.most) i = this.n++;
    else { i = Math.random() * this.n | 0; for (let k = 0; k < 14; k++) { const j = Math.random() * this.n | 0; if (this.age[j] < this.age[i]) i = j; } }
    this.x[i] = px; this.y[i] = py; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = p[0]; this.ye[i] = p[1]; this.b[i] = p[2]; this.top[i] = Math.max(p[0], p[1], p[2]); this.age[i] = this.time; this.wat[i] = p.wat || 0; this.oil[i] = p.oil || 0; this.gum[i] = p.gum || 0; this.heat[i] = p.heat === undefined ? 20 : p.heat; this.seed[i] = Math.random(); this.gel[i] = 0; if (p.heat > 100) this.thaw(); this.sand[i] = p.sand ? rand(.84, 1.12) : 0; if (p.gum) this.gooey = 1; if (p.sand) this.sandy = 1; this.calm = 0;      // die Zahl bei sand ist die Größe des Korns
    return i;
  }
  add1(x, y, vx, vy, p) { return Tank.prototype.add.call(this, clamp(x, this.X + 2, this.X + this.w - 2), clamp(y, this.Y + 2, this.Y + this.h - 2), vx, vy, p); }
  spray(x, y, p, n, force) { for (let i = 0; i < n; i++) { const a = rand(-2.9, -.24), v = force * rand(.35, 1); this.add1(x + Math.cos(a) * 4, y + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v, p); } }
  drop(i) { const l = --this.n; if (i !== l) for (const k of GRAINS) this[k][i] = this[k][l]; }
  at(px, py) { const i = clamp((px - this.gx0) / this.C | 0, 0, this.W - 1), j = clamp((py - this.gy0) / this.C | 0, 0, this.H - 1); return this.den[j * this.W + i] / this.rest; }      // 0 trocken, 1 mitten im Wasser

  step(dt, gx, gy, mix = 0) {
    this.time += dt; if (!this.crew || !this.crew.count) this.mirror = 0;
    const { n, x, y, vx, vy, s } = this, f = this.finger, o = [0, 0], top = this.vmax; let fast = 0;
    if (!n) { this.den.fill(0); this.tops.fill(this.Y + this.h); return; } const crew = this.crew && this.crew.count ? this.crew : null;      // Körper im Wasser (bodies.js)
    const movers = this.movers && this.movers.length ? this.movers : null; if (movers) this.calm = 0;
    if (this.calm > 40 && !f && this.gx === gx && this.gy === gy && !mix && (!crew || crew.still > 60)) return true;          // ruht völlig: nichts zu rechnen
    if (n > 700 && (this.tidied = (this.tidied | 0) + 1) % 24 === 0) this.tidy();
    if (this.land && this.land.new) this.doors(); if (crew) crew.mark(this); this.team = crew; this.dt = dt;
    const slow = Math.exp(-this.drag * dt), K = this.kinds, { wat, oil, gum, sand, den, W, H, C, gx0, gy0 } = this, grit = K && this.sandy, J = K && this.jells.length, gel = this.gel, pull = Math.hypot(gx, gy) * dt, deep = this.rest * .7, S = K && this.oily ? this.pull : null, inv = 1 / C, fall = this.sink;
    for (let i = 0; i < n; i++) {
      let ax = gx, ay = gy;
      if (K) {                                            // im Wasser zählt, was leichter und was schwerer ist: Öl steigt auf, Farbe sinkt, frische am schnellsten
        const o = oil[i], e = o ? this.OIL : J && gel[i] ? this.BOB : gum[i] ? this.GUM * gum[i] : grit && sand[i] ? 0 : (this.INK + (fall ? fall * Math.max(0, 1 - (this.time - this.age[i]) / this.LIFE) : 0)) * (1 - wat[i]), c = clamp((y[i] - gy0) * inv | 0, 0, H - 1) * W + clamp((x[i] - gx0) * inv | 0, 0, W - 1);
        if (e && den[c] > deep) { ax += gx * e; ay += gy * e; } if (grit && sand[i] && this.sod) { const k = 1 - this.damp(c) / this.DENSE; ax *= k; ay *= k; } if (S) { const q = o ? this.MEET : -this.MEET; ax += S[2 * c] * q; ay += S[2 * c + 1] * q; }      // Öl findet zu Öl
      }
      vx[i] = vx[i] * slow + ax * dt; vy[i] = vy[i] * slow + ay * dt;
      if (f) {                                            // Finger oder Maus: schiebt weg und zieht mit
        const dx = x[i] - f.x, dy = y[i] - f.y, d = Math.hypot(dx, dy);
        if (d < f.r) { const e = 1 - d / f.r, k = Math.min(1, e * 1.6) * .6; vx[i] += (f.vx * 1.15 + dx / (d + 1) * 130 * e - vx[i]) * k; vy[i] += (f.vy * 1.15 + dy / (d + 1) * 130 * e - vy[i]) * k; }
      }
      if (movers) for (const m of movers) { const dx = x[i] - m.x, dy = y[i] - m.y, d = dx * dx + dy * dy; if (d < m.r * m.r) { const k = m.k * (1 - Math.sqrt(d) / m.r); vx[i] += (m.vx - vx[i]) * k; vy[i] += (m.vy - vy[i]) * k; } }      // Kleckse und Tintos Arme nehmen Wasser mit
      const v = Math.hypot(vx[i], vy[i]); if (v > top) { vx[i] *= top / v; vy[i] *= top / v; } const go = grit && sand[i] ? v - pull : v; if (go > fast) fast = go;
    } if (grit) this.poise(); if (J) this.wobble(dt);
    const parts = this.swift ? clamp(Math.ceil(Math.min(fast, top) * dt / this.swift), 2, 5) : this.twice ? 2 : 1, way = dt / parts;      // in kleinen Schritten, damit nichts durch eine dünne Wand springt
    for (let k = 0; k < parts; k++) { for (let i = 0; i < n; i++) { x[i] += vx[i] * way; y[i] += vy[i] * way; } this.keep(o); }
    this.melt = mix * 4; if (this.twice) this.gently(mix); else this.part2(mix); this.keep(o); if (grit) this.heap(dt, gx, gy); if (this.part) this.clear(dt);
    this.toGrid(); if (crew) crew.solve(this, dt); else this.solve(dt); this.toParts(); if (crew) crew.push(this, true); this.shore();
    this.calm = fast < 26 && gx === this.gx && gy === this.gy ? this.calm + 1 : 0; this.gx = gx; this.gy = gy; this.fresh = true;
  }
  keep(o) {                                               // im Raum bleiben, nicht in Hindernisse
    const { n, x, y, vx, vy, s } = this, p = s * .5, l = this.X + p, r = this.X + this.w - p, t = this.Y + p, b = this.Y + this.h - p;
    if (this.team) this.team.push(this, false);
    const m = this.land;                                  // Feld der Abstände zu gemalten Rampen (river.js)
    if (m && m.busy) for (let i = 0, { d: D, W: w, H: h, G } = m, { X, Y } = this, g = 1 / G, far = p + G * 1.5; i < n; i++) {
      const a = clamp((x[i] - X) * g, 0, w - 1.001), e = clamp((y[i] - Y) * g, 0, h - 1.001), ia = a | 0, ie = e | 0, c = ie * w + ia, d0 = D[c]; if (d0 > far) continue;      // weit weg von jeder Wand
      const fa = a - ia, fe = e - ie, d1 = D[c + 1], d2 = D[c + w], d3 = D[c + w + 1];
      const d = (d0 + (d1 - d0) * fa) * (1 - fe) + (d2 + (d3 - d2) * fa) * fe - p; if (d >= 0) continue;
      let nx = (d1 - d0) * (1 - fe) + (d3 - d2) * fe, ny = (d2 - d0) * (1 - fa) + (d3 - d1) * fa; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
      x[i] -= nx * d; y[i] -= ny * d; const q = vx[i] * nx + vy[i] * ny; if (q < 0) { vx[i] -= nx * q; vy[i] -= ny * q; }
    }
    const S = this.solids.length ? this.solids : null, F = this.shape; for (let i = 0; i < n; i++) {
      if (x[i] < l) { x[i] = l; if (vx[i] < 0) vx[i] *= -.1; } else if (x[i] > r) { x[i] = r; if (vx[i] > 0) vx[i] *= -.1; }
      if (y[i] < t) { y[i] = t; if (vy[i] < 0) vy[i] *= -.1; } else if (y[i] > b) { y[i] = b; if (vy[i] > 0) vy[i] *= -.1; }
      if (S) for (const q of S) {
        if (q.w !== undefined) { const m = q.w + q.h + q.r + p, u = x[i] - q.x, v = y[i] - q.y; if (u > m || u < -m || v > m || v < -m) continue; } const d = Fluid.gap(q, x[i], y[i], o) - p; if (d >= 0) continue;
        const rx = x[i] - q.x, ry = y[i] - q.y, m = (vx[i] - (q.vx || 0) + (q.va || 0) * ry) * o[0] + (vy[i] - (q.vy || 0) - (q.va || 0) * rx) * o[1]; x[i] -= o[0] * d; y[i] -= o[1] * d; if (m < 0) { vx[i] -= o[0] * m * 1.15; vy[i] -= o[1] * m * 1.15; }
        x[i] = clamp(x[i], l, r); y[i] = clamp(y[i], t, b);      // zwischen Körper und Wand geht der Rand vor
      }
      if (F) { const d = this.shape(x[i], y[i], o) + p; if (d > 0) { x[i] -= o[0] * d; y[i] -= o[1] * d; const m = vx[i] * o[0] + vy[i] * o[1]; if (m > 0) { vx[i] -= o[0] * m; vy[i] -= o[1] * m; } } }
    }
  }
  sort() {                                                // Teilchen nach Zellen ordnen
    const { n, x, y, C, W, H, first, ids, cell, gx0, gy0 } = this; first.fill(0);
    for (let i = 0; i < n; i++) { const c = clamp((y[i] - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1); cell[i] = c; first[c]++; }
    let sum = 0; for (let c = 0; c < W * H; c++) { sum += first[c]; first[c] = sum; } first[W * H] = sum;
    for (let i = n - 1; i >= 0; i--) ids[--first[cell[i]]] = i;
  }
  tidy() {                                                // Speicher so ordnen, wie die Teilchen liegen: Nachbarn stehen dann nebeneinander, und das Rechnen geht deutlich schneller
    const { n, ids } = this, t = this.spare && this.spare.length === this.cap ? this.spare : (this.spare = new Float32Array(this.cap)); this.sort();
    for (const k of GRAINS) { const a = this[k]; for (let i = 0; i < n; i++) t[i] = a[ids[i]]; a.set(n === this.cap ? t : t.subarray(0, n)); }
  }
  apart(mix) {                                            // nie zwei Teilchen am selben Fleck; wo sie sich drängen, geben sie Farbe ab
    const { n, x, y, r, ye, b, top, W, first, ids, cell, s } = this, s2 = s * s, m = Math.min(.5, this.blend + mix);
    this.sort();
    for (let turn = 0; turn < 2; turn++) for (let i = 0; i < n; i++) {
      const c = cell[i];
      for (let row = c - W - 1; row <= c + W - 1; row += W) for (let k = first[Math.max(0, row)], e = first[Math.max(0, Math.min(row + 3, W * this.H))]; k < e; k++) {
        const j = ids[k]; if (j <= i) continue;
        const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
        if (d2 >= s2) continue;
        if (d2 < 1e-6) { x[j] += .02 * s; y[i] += .013 * s; continue; }
        const d = Math.sqrt(d2), q = .5 * (s - d) / d; x[i] -= dx * q; y[i] -= dy * q; x[j] += dx * q; y[j] += dy * q;
        const a0 = (r[j] - r[i]) * m, a1 = (ye[j] - ye[i]) * m, a2 = (b[j] - b[i]) * m, a3 = (top[j] - top[i]) * m;
        r[i] += a0; r[j] -= a0; ye[i] += a1; ye[j] -= a1; b[i] += a2; b[j] -= a2; top[i] += a3; top[j] -= a3;
      }
    }
  }
  part2(mix) { if (this.kinds) this.mingle(mix); else this.apart(mix); }
  mingle(mix) {                                           // wie apart, für verschiedene Stoffe: Wasser löst Farbe auf, Öl gibt an beide nichts ab
    const { n, x, y, r, ye, b, top, wat, oil, gum, sand, W, H, first, ids, cell, s } = this, Z = this.sandy, J = this.jells.length ? this.gel : null, s2 = s * s, m0 = Math.min(.5, this.blend + mix), soak = this.SOAK, last = first.length - 1, own = this.px && this.px.length === this.cap ? this : Object.assign(this, { px: new Float32Array(this.cap), py: new Float32Array(this.cap) }), { px, py } = own; this.sort(); for (let a = 0; a < n; a++) { const i = ids[a]; px[a] = x[i]; py[a] = y[i]; }      // px, py: Orte in der Reihenfolge der Zellen, so liest der Rechner sie in einem Zug
    for (let turn = 0; turn < 2; turn++) for (let a = 0; a < n; a++) {
      const i = ids[a], c = cell[i], low = c + W; let xa = px[a], ya = py[a];
      for (let half = 0; half < 2; half++) {              // jedes Paar nur einmal: rechts daneben und die Reihe darunter
        let k = half ? low >= last ? n : first[low - 1] : a + 1; const e = half ? first[Math.min(last, low + 2)] : first[Math.min(last, c + 2)];
        for (; k < e; k++) {
          const dx = px[k] - xa, dy = py[k] - ya, d2 = dx * dx + dy * dy; if (d2 >= s2) continue; const j = ids[k]; if (Z && (sand[i] || sand[j])) continue;
          if (d2 < 1e-6) { px[k] += .02 * s; ya += .013 * s; continue; }
          const d = Math.sqrt(d2), q = .5 * (s - d) / d; xa -= dx * q; ya -= dy * q; px[k] += dx * q; py[k] += dy * q; if (oil[i] !== oil[j] || gum[i] !== gum[j] || J && (J[i] || J[j])) continue;
          const w = wat[j] - wat[i], top2 = Math.max(wat[i], wat[j]), m = m0 + soak * Math.abs(w) * 2 * top2 * top2; if (oil[i] || m < 1e-6) continue; const a0 = (r[j] - r[i]) * m, a1 = (ye[j] - ye[i]) * m, a2 = (b[j] - b[i]) * m, a3 = (top[j] - top[i]) * m, a4 = w * m;
          r[i] += a0; r[j] -= a0; ye[i] += a1; ye[j] -= a1; b[i] += a2; b[j] -= a2; top[i] += a3; top[j] -= a3; wat[i] += a4; wat[j] -= a4;
        }
      }
      px[a] = xa; py[a] = ya;
    }
    for (let a = 0; a < n; a++) { const i = ids[a]; x[i] = px[a]; y[i] = py[a]; }
  }
  /* Öl und Wasser: Anteil Öl je Zelle, geglättet. Seine Krümmung gibt die Kraft der Grenzfläche, sein Gefälle zieht Gleiches zu Gleichem. */
  film(dt) {
    const { W, H, C, u, v, den, rest, open, oil, n, cell, x, y, gx0, gy0 } = this, N = W * H, f = k => this[k] && this[k].length === N * (k === 'pull' ? 2 : 1) ? this[k].fill(0) : (this[k] = new Float32Array(N * (k === 'pull' ? 2 : 1))), A = f('part0'), B = f('part1'), G = f('pull'), nx = f('nx'), ny = f('ny'), k = 1 / C; let any = 0;
    for (let i = 0; i < n; i++) if (oil[i]) { any++; const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ja = a | 0, jb = b | 0, p = a - ja, q = b - jb, c = jb * W + ja; A[c] += (1 - p) * (1 - q); A[c + 1] += p * (1 - q); A[c + W] += (1 - p) * q; A[c + W + 1] += p * q; }
    this.oily = any; if (!any || any === n) { this.oily = any ? any : 0; if (!any) return; }
    for (let turn = 0; turn < 2; turn++) {                // glätten; Luft zählt nicht mit
      const from = turn ? B : A, to = turn ? A : B, w = turn ? 1 : 0;
      for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const c = j * W + i; let a = 0, b = 1e-6; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const z = c + q * W + p, d = den[z] * (q ? 1 : 2) * (p ? 1 : 2); a += w ? from[z] * d : from[z] * (q ? 1 : 2) * (p ? 1 : 2); b += d; } to[c] = a / b; }
    }
    const thin = rest * .3; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const c = j * W + i; if (den[c] < thin) continue; const at = z => den[z] < thin ? A[c] : A[z], a = (at(c + 1) - at(c - 1)) / 2, b = (at(c + W) - at(c - W)) / 2, l = Math.hypot(a, b); G[2 * c] = a; G[2 * c + 1] = b; if (l > .02) { nx[c] = a / l; ny[c] = b / l; }
    }
    const pull = this.SKIN * dt / (C * C), most = .5; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const c = j * W + i; if (!nx[c] && !ny[c]) continue; const bend = clamp(-(nx[c + 1] - nx[c - 1] + ny[c + W] - ny[c - W]) / 2, -most, most) * pull;      // Krümmung mal Gefälle
      if (open[c - 1]) u[c] += bend * (A[c] - A[c - 1]) * .5; if (open[c + 1]) u[c + 1] += bend * (A[c + 1] - A[c]) * .5; if (open[c - W]) v[c] += bend * (A[c] - A[c - W]) * .5; if (open[c + W]) v[c + W] += bend * (A[c + W] - A[c]) * .5;
    }
    const thick = this.THICK * Math.min(1, dt * 60); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {      // Öl ist zäh: Nachbarn nehmen einander mit
      const c = j * W + i, q = A[c] * thick; if (q < .02) continue; const mean = (g, m) => { let a = 0, b = 0; for (const z of [c - 1, c + 1, c - W, c + W]) if (m[z] > 0) { a += g[z]; b++; } return b ? a / b : g[c]; };
      if (this.wu[c] > 0 && open[c] && open[c - 1]) u[c] += (mean(u, this.wu) - u[c]) * q; if (this.wv[c] > 0 && open[c] && open[c - W]) v[c] += (mean(v, this.wv) - v[c]) * q;
    }
  }
  gently(mix) {                                           // im Gedränge höchstens ein halbes Teilchen weit schieben, sonst drückt es sie durch die Wand
    const { n, x, y, s } = this, q = this.held && this.held[0].length === this.cap ? this.held : (this.held = [new Float32Array(this.cap), new Float32Array(this.cap)]), [a, b] = q, most = s * .5; a.set(x); b.set(y); this.part2(mix);
    for (let i = 0; i < n; i++) { const dx = x[i] - a[i], dy = y[i] - b[i], d = Math.hypot(dx, dy); if (d > most) { x[i] = a[i] + dx * most / d; y[i] = b[i] + dy * most / d; } }
  }
  clear(dt) {                                             // gegen Braun: was alle drei Malfarben gemeinsam haben, setzt sich langsam ab, der Farbton bleibt; je Schritt ein Achtel
    const { n, r, ye, b, top, wat } = this, k = Math.min(1, this.part * dt * 8), g = this.tint * dt * 8; this.turn = ((this.turn | 0) + 1) % 8;
    if (g) for (let i = this.turn; i < n; i += 8) { const w = wat[i]; if (w < .01 || w > .985) continue; const q = 1 + w * g; wat[i] = 1 - (1 - w) * q; if (this.heal) { const t = Math.max(r[i], ye[i], b[i]) || 1, e = q - 1, m = v => v * (1 + e * (v / t) ** 2); r[i] = m(r[i]); ye[i] = m(ye[i]); b[i] = m(b[i]); } else { r[i] *= q; ye[i] *= q; b[i] *= q; } top[i] *= q; }      // ein wenig Farbe färbt viel Wasser: Wo sie hinkommt, wird es bald ganz bunt
    for (let i = this.turn; i < n; i += 8) { const lo = Math.min(r[i], ye[i], b[i]), hi = Math.max(r[i], ye[i], b[i]); if (lo < .01 && !(this.heal && hi > .02 && hi < top[i] - .02)) continue; const q = lo * k, up = (this.heal ? Math.min(1, hi + Math.max(0, top[i] - hi) * k) : hi) / (hi - q || 1); r[i] = (r[i] - q) * up; ye[i] = (ye[i] - q) * up; b[i] = (b[i] - q) * up; }
  }
  toGrid() {                                              // Schwung der Teilchen auf die Kanten der Zellen verteilen
    const { n, x, y, vx, vy, u, v, wu, wv, den, wet, open, skin, fu, fv, W, H, C, gx0, gy0, sand } = this, Z = this.sandy, k = 1 / C, N = W * H, B = this.solids[0] && this.solids[0].va !== undefined ? this.solids[0] : null;
    u.fill(0); v.fill(0); wu.fill(0); wv.fill(0); den.fill(0); wet.fill(0);
    for (let i = 0; i < n; i++) {
      if (Z && sand[i]) continue;
      const a = clamp((x[i] - gx0) * k, 1, W - 1.001), b = clamp((y[i] - gy0) * k, 1, H - 1.001), ia = a | 0, ib = b | 0; wet[ib * W + ia] = 1;
      const a5 = a - .5, b5 = b - .5, ja = a5 | 0, jb = b5 | 0, fa = a - ia, fb = b - ib, ha = a5 - ja, hb = b5 - jb;
      let c = jb * W + ia, w0 = (1 - fa) * (1 - hb), w1 = fa * (1 - hb), w2 = (1 - fa) * hb, w3 = fa * hb, q = vx[i];      // waagrecht: linke Kanten
      u[c] += q * w0; wu[c] += w0; u[c + 1] += q * w1; wu[c + 1] += w1; u[c + W] += q * w2; wu[c + W] += w2; u[c + W + 1] += q * w3; wu[c + W + 1] += w3;
      c = ib * W + ja; w0 = (1 - ha) * (1 - fb); w1 = ha * (1 - fb); w2 = (1 - ha) * fb; w3 = ha * fb; q = vy[i];            // senkrecht: obere Kanten
      v[c] += q * w0; wv[c] += w0; v[c + 1] += q * w1; wv[c + 1] += w1; if (c + W < N) { v[c + W] += q * w2; wv[c + W] += w2; } if (c + W + 1 < N) { v[c + W + 1] += q * w3; wv[c + W + 1] += w3; }
      c = jb * W + ja; den[c] += (1 - ha) * (1 - hb); den[c + 1] += ha * (1 - hb); den[c + W] += (1 - ha) * hb; den[c + W + 1] += ha * hb;
    }
    if (Z) this.grit();
    for (let c = 0; c < N; c++) {
      if (wu[c] > 0) u[c] /= wu[c]; if (wv[c] > 0) v[c] /= wv[c];
      if (!open[c] || !fu[c] || c && !open[c - 1]) u[c] = B && (skin[c] || c && skin[c - 1]) ? B.vx - B.va * (gy0 + ((c / W | 0) + .5) * C - B.y) : 0;      // ein bewegter Körper schiebt das Wasser vor sich her
      if (!open[c] || !fv[c] || c >= W && !open[c - W]) v[c] = B && (skin[c] || c >= W && skin[c - W]) ? B.vy + B.va * (gx0 + (c % W + .5) * C - B.x) : 0;
      if (!open[c]) wet[c] = 0;
    }
    if (this.airs.length) this.hollow(); if (this.team) this.team.rake(this, this.dt); this.pu.set(u); this.pv.set(v); if (this.kinds) { this.film(this.dt); if (this.gooey) this.goo(); } if (this.thick) this.syrup(this.thick);
  }
  syrup(q) {                                              // Farbe ist etwas dicker als Wasser: Nachbarn nehmen einander mit, darum gibt es runde Wellen statt Gezappel
    const { u, v, wu, wv, pu, pv, open, W, H } = this;     // pu und pv sind hier noch der Schwung von vorher, so hängt nichts von der Reihenfolge ab
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const c = j * W + i; if (!open[c]) continue;
      if (wu[c] > 0 && open[c - 1]) { const a = wu[c - 1] > 0 ? pu[c - 1] : pu[c], b = wu[c + 1] > 0 ? pu[c + 1] : pu[c], d = wu[c - W] > 0 ? pu[c - W] : pu[c], e = wu[c + W] > 0 ? pu[c + W] : pu[c]; u[c] += ((a + b + d + e) / 4 - pu[c]) * q; }
      if (wv[c] > 0 && open[c - W]) { const a = wv[c - 1] > 0 ? pv[c - 1] : pv[c], b = wv[c + 1] > 0 ? pv[c + 1] : pv[c], d = wv[c - W] > 0 ? pv[c - W] : pv[c], e = wv[c + W] > 0 ? pv[c + W] : pv[c]; v[c] += ((a + b + d + e) / 4 - pv[c]) * q; }
    }
  }
  solve(dt) {                                             // Druck: was in eine volle Zelle hineinfließt, muss wieder hinaus
    const { u, v, den, wet, open, fu, fv, W, H, C, rest } = this, push = .12 * C / dt, S = this.probe ? this.sum1 && this.sum1.length === W * H ? this.sum1.fill(0) : (this.sum1 = new Float32Array(W * H)) : null; let m = 0;      // probe: den Druck mitschreiben, für den Röntgenblick im Labor
    if (!this.list || this.list.length < W * H) this.list = new Int32Array(W * H);
    for (let odd = 0; odd < 2; odd++) for (let c = W; c < W * (H - 1); c++) if (wet[c] && (c % W + (c / W | 0) & 1) === odd) this.list[m++] = c;      // Schachbrett: der Reihe nach gerechnet, würde das Wasser zu einer Seite gedrückt
    if (this.loose) {                                     // nur drücken, nie saugen: freie Strahlen fallen gerade und reißen sauber ab
      const P = this.press && this.press.length === W * H ? this.press.fill(0) : (this.press = new Float32Array(W * H));
      for (let turn = 0; turn < 26; turn++) for (let z = 0; z < m; z++) {
        const c = this.list[z], l = open[c - 1] * fu[c], r = open[c + 1] * fu[c + 1], t = open[c - W] * fv[c], b = open[c + W] * fv[c + W], k = l + r + t + b; if (!k || this.fly && this.fly[c]) continue;
        let d = u[c + 1] - u[c] + v[c + W] - v[c]; const more = den[c] - rest; if (more > 0) d -= push * more;
        const q = Math.max(0, P[c] - d / k * 1.6), p = q - P[c]; P[c] = q; u[c] -= l * p; u[c + 1] += r * p; v[c] -= t * p; v[c + W] += b * p;
      }
      return;
    }
    const D = this.need && this.need.length >= W * H ? this.need : (this.need = new Float64Array(W * H)), Q = this.sum2 && this.sum2.length === W * H ? this.sum2 : (this.sum2 = new Float32Array(W * H)), list = this.list; let P = null, F = null; if (this.warm) {
      F = this.mid && this.mid.length === W * H ? this.mid : (this.mid = new Uint8Array(W * H)); for (let z = 0; z < m; z++) { const c = list[z], low = rest * .6, ok = q => !open[q] || den[q] > low; F[c] = ok(c - 1) && ok(c + 1) && ok(c - W) && ok(c + W) ? 1 : 0; }      // mitten im Wasser: Ist es dort zu locker, zieht es sich zusammen, sonst würde es mit der Zeit mehr
      const A = this.old && this.old.length === W * H ? this.old : (this.old = new Float32Array(W * H)); P = this.now && this.now.length === W * H ? this.now.fill(0) : (this.now = new Float32Array(W * H)); this.old = P; this.now = A;      // der Druck vom letzten Schritt ist fast schon der richtige: Von dort weiterzurechnen macht ruhiges Wasser wirklich ruhig
      for (let z = 0; z < m; z++) { const c = this.list[z], p = A[c] * this.warm; if (!p) continue; P[c] = p; u[c] -= open[c - 1] * fu[c] * p; u[c + 1] += open[c + 1] * fu[c + 1] * p; v[c] -= open[c - W] * fv[c] * p; v[c + W] += open[c + W] * fv[c + W] * p; }
    }
    let full = 0, edge = 0; const E = this.rand && this.rand.length >= W * H ? this.rand : (this.rand = new Int32Array(W * H)), cut = [0, 0, 0, 0]; for (let odd = 0, z = 0; odd < 2; odd++) {      // Zellen ohne Wand daneben sind die meisten: Sie brauchen keine Fallunterscheidung
      for (; z < m; z++) { const c = list[z]; if ((c % W + (c / W | 0) & 1) !== odd) break; Q[c] = 0; const more = den[c] - rest; D[c] = more > 0 ? push * more : P && F[c] ? push * this.suck * more : 0; if (open[c - 1] * fu[c] + open[c + 1] * fu[c + 1] + open[c - W] * fv[c] + open[c + W] * fv[c + W] === 4) list[full++] = c; else E[edge++] = c; } cut[odd * 2] = full; cut[odd * 2 + 1] = edge;
    }
    for (let turn = 0; turn < 26; turn++) for (let odd = 0; odd < 2; odd++) {
      for (let z = odd ? cut[0] : 0, e = cut[odd * 2]; z < e; z++) { const c = list[z], p = (D[c] - u[c + 1] + u[c] - v[c + W] + v[c]) * .4625; u[c] -= p; u[c + 1] += p; v[c] -= p; v[c + W] += p; Q[c] += p; }
      for (let z = odd ? cut[1] : 0, e = cut[odd * 2 + 1]; z < e; z++) { const c = E[z], l = open[c - 1] * fu[c], r = open[c + 1] * fu[c + 1], t = open[c - W] * fv[c], b = open[c + W] * fv[c + W], k = l + r + t + b; if (!k) continue; const p = (D[c] - u[c + 1] + u[c] - v[c + W] + v[c]) / k * 1.85; u[c] -= l * p; u[c + 1] += r * p; v[c] -= t * p; v[c + W] += b * p; Q[c] += p; }
    }
    if (P || S) for (let z = 0; z < full + edge; z++) { const c = z < full ? list[z] : E[z - full]; if (S) S[c] = Q[c]; if (P) P[c] += Q[c]; }
    if (S) { const o = this.head && this.head.length === W * H ? this.head : (this.head = new Float32Array(W * H)), q = C / dt; for (let c = 0; c < W * H; c++) o[c] += (Math.max(0, S[c]) * q - o[c]) * .25; }
  }
  toParts() {                                             // neuer Schwung zurück an die Teilchen: fast nur die Änderung, so bleiben Wirbel und Spritzer lebendig
    const { n, x, y, vx, vy, u, v, pu, pv, wu, wv, W, H, C, gx0, gy0, oil, gum, sand, sod } = this, k = 1 / C, N = W * H, K = this.kinds, Z = K && this.sandy && sod, top = this.vmax, wash = Z && 1 - Math.exp(-this.dt * this.WASH), full = 1 / (this.rest * .7);
    for (let i = 0; i < n; i++) {
      let F = K ? oil[i] ? .84 : gum[i] ? 0 : this.flip || .95 : .92, k0 = 1;
      const a = clamp((x[i] - gx0) * k, 1, W - 1.001), b = clamp((y[i] - gy0) * k, 1, H - 1.001), ia = a | 0, ib = b | 0, a5 = a - .5, b5 = b - .5, ja = a5 | 0, jb = b5 | 0, fa = a - ia, fb = b - ib, ha = a5 - ja, hb = b5 - jb;
      if (Z) { const c = ib * W + ia; if (sand[i]) { k0 = wash * this.damp(c); if (k0 < .001) continue; F = 0; } else F *= Math.max(0, 1 - sod[c] * full); }      // Sand folgt der Strömung nur ein Stück, Wasser zwischen Körnern wird langsam
      if (this.fly && this.fly[ib * W + ia]) continue;      // hier fliegt jedes Teilchen für sich (am Trampolin kreuzen sich hin und zurück)
      for (let e = 0; e < 2; e++) {
        const c = e ? ib * W + ja : jb * W + ia, s = e ? ha : fa, t = e ? fb : hb, g = e ? v : u, h = e ? pv : pu, w = e ? wv : wu, d = c + W < N ? c + W : c, w0 = w[c] > 0 ? (1 - s) * (1 - t) : 0, w1 = w[c + 1] > 0 ? s * (1 - t) : 0, w2 = w[d] > 0 ? (1 - s) * t : 0, w3 = w[d + 1] > 0 ? s * t : 0, all = w0 + w1 + w2 + w3;
        if (all <= 0) continue;
        const now = (w0 * g[c] + w1 * g[c + 1] + w2 * g[d] + w3 * g[d + 1]) / all, was = (w0 * h[c] + w1 * h[c + 1] + w2 * h[d] + w3 * h[d + 1]) / all, q = e ? vy : vx;
        q[i] = k0 < 1 ? q[i] + (now - q[i]) * k0 : now * (1 - F) + (q[i] + now - was) * F;
      }
      const s = vx[i] * vx[i] + vy[i] * vy[i]; if (s > top * top) { const e = top / Math.sqrt(s); vx[i] *= e; vy[i] *= e; }      // wo es eng wird, kann der Druck übertreiben
    }
  }
  shore() {                                               // höchster nasser Punkt jeder Spalte, von oben gesucht
    const { den, W, H, C, rest, gy0, tops } = this;
    for (let i = 1; i < W - 1; i++) {
      let y = this.Y + this.h;
      for (let j = 1; j < H - 1; j++) { const a = den[j * W + i] / rest; if (a > .5 && (j === H - 2 || den[(j + 1) * W + i] / rest > .5)) { y = gy0 + (j + 1 - Math.min(1, a)) * C; break; } }
      tops[i] += (y - tops[i]) * .5;
    }
    tops[0] = tops[1]; tops[W - 1] = tops[W - 2];
  }
  surface(px) { const a = clamp((px - this.gx0) / this.C - .5, 0, this.W - 1.001), i = a | 0; return lerp(this.tops[i], this.tops[i + 1], a - i); }
  line(px, down = true) {                                 // Wasserlinie an dieser Stelle; steht das Handy auf dem Kopf, von unten gesucht
    if (down) return this.surface(px); const { W, H, C, den, rest } = this, i = clamp((px - this.gx0) / C | 0, 1, W - 2); for (let j = H - 2; j > 0; j--) if (den[j * W + i] / rest > .5) return this.gy0 + (j + 1) * C; return this.Y;
  }
  /* Etwas mit Farbe und Schwung dringt ein: Was dort ist, nimmt beides an. k: wie stark, 0 bis 1; deep: so weit nach unten */
  stain(px, py, r, deep, p, vx, vy, k, swap = false) {      // swap: einzelne Teilchen ganz umfärben statt alle ein wenig, sonst wird aus vielen Farben sofort eine
    const { x, y, first, ids, W, H, C, gx0, gy0 } = this, a0 = clamp((px - r - gx0) / C | 0, 0, W - 1), a1 = clamp((px + r - gx0) / C | 0, 0, W - 1), b0 = clamp((py - r - gy0) / C | 0, 0, H - 1), b1 = clamp((py + deep - gy0) / C | 0, 0, H - 1), t = Math.max(p[0], p[1], p[2]);
    for (let j = b0; j <= b1; j++) for (let z = first[j * W + a0], e = first[j * W + a1 + 1]; z < e; z++) {
      const i = ids[z]; if (i >= this.n) continue; const d = (x[i] - px) / r, h = y[i] - py, m = h < 0 ? 1 + h / r : 1 - h / deep; if (d > 1 || d < -1 || m <= 0) continue;
      const e2 = (1 - d * d) * m, f = Math.min(1, k * e2); this.vx[i] += (vx - this.vx[i]) * f * .5; if (this.vy[i] < vy) this.vy[i] += (vy * m - this.vy[i]) * f;
      const all = Math.min(1, k * e2 * 1.6); if (this.oil[i] || this.gum[i] || this.sand[i] || swap && Math.random() > all) continue; const c = swap ? 1 : all; this.r[i] += (p[0] - this.r[i]) * c; this.ye[i] += (p[1] - this.ye[i]) * c; this.b[i] += (p[2] - this.b[i]) * c; this.top[i] += (t - this.top[i]) * c; this.wat[i] += ((p.wat || 0) - this.wat[i]) * c; if (c > .03) this.age[i] = Math.max(this.age[i], this.time - .3 * (1 - Math.min(1, c * 6)));
    }
    this.calm = 0;
  }
  splash(px, force, wide = 12) {                          // etwas fällt hinein: in der Mitte hinunter, daneben hinauf
    const y0 = this.surface(px);
    for (let i = 0; i < this.n; i++) { const e = (this.x[i] - px) / wide, d = this.y[i] - y0; if (e < 3 && e > -3 && d < 30 && d > -12) { const k = force * (1 - e * e) * Math.exp(-e * e / 2) * (1 - Math.max(0, d) / 30); this.vy[i] += k > 0 ? k : k * 2.2; this.vx[i] += e * force * .3 * Math.exp(-e * e); } }
    this.calm = 0;
  }
  mean(young = 0) {                                       // mittlere Farbe; young: neue Farbe zählt mehr
    let a = 0, b = 0, c = 0, t = 0, w = 1e-9;
    for (let i = 0; i < this.n; i++) { const k = young ? Math.exp((this.age[i] - this.time) / young) + 1e-4 : 1; a += this.r[i] * k; b += this.ye[i] * k; c += this.b[i] * k; t += this.top[i] * k; w += k * (this.kinds ? Math.max(.02, 1 - this.wat[i]) : 1); }      // klares Wasser hat keine Farbe
    const o = [0, 0, 0]; paintRgb(a / w, b / w, c / w, t / w, o); return vividRgb(o, this.vivid);
  }

  /* ---- Bild ---- */
  show(c, alpha, look, tone) {
    if (Gpu.init()) { (this.dye || (this.dye = new Dye(this))).draw(c, alpha, look); return; }
    if (this.fresh || tone || !this.cv) this.paint(tone);
    this.copy = [this.cv, 0, 0, this.cv.width, this.cv.height]; this.lies = this.part4 = null; this.stamp(c, alpha);
  }
  stamp(c, alpha) {                                       // das fertige Bild hinlegen; lies: genau auf diese Bildpunkte
    c.save(); c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; if (this.lies) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(...this.copy, ...this.lies); } else c.drawImage(...this.copy, ...(this.part4 || [this.X, this.Y, this.w, this.h])); c.restore();
  }
  veil(c, alpha, who) {                                    // dasselbe Wasser noch einmal zart über die Bewohner, genau in ihrem Umriss; nur gleich nach draw möglich
    if (!this.copy || !who.length) return; c.save(); c.beginPath(); for (const b of who) b.outline(c); c.clip(); this.stamp(c, alpha); c.restore();
  }
  paint(tone) {
    if (!this.cv) { this.best = new Float32Array(this.IW * this.IH).fill(1e9); this.cv = document.createElement('canvas'); this.cv.width = this.IW; this.cv.height = this.IH; this.g2 = this.cv.getContext('2d'); this.img = this.g2.createImageData(this.IW, this.IH); this.pix = new Uint32Array(this.img.data.buffer); if (this.kinds) this.tint2(); }
    const { x, y, s, q, Q, QW, QH, IW, IH, best, pix, sum, X, Y, w, h } = this, n = this.n && this.n + this.mirror, o = [0, 0, 0], soft = this.soft; this.fresh = false; if (soft) soft.hue.fill(0);
    if (this.box) { const [a, b, c, d] = this.box; for (let j = b; j <= d; j++) { best.fill(1e9, j * IW + a, j * IW + c + 1); pix.fill(0, j * IW + a, j * IW + c + 1); if (soft) soft.pix.fill(0, j * IW + a, j * IW + c + 1); } }
    const last = this.box; this.box = null;
    if (!n) { if (last) this.g2.clearRect(0, 0, IW, IH); return; }
    sum.fill(0);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const R = 2.2 * s / Q, k = 1 / (R * R), rc = 1.4 * s * q, rc2 = rc * rc;
    for (let i = 0; i < n; i++) {
      const u = (x[i] - X) / Q, v = (y[i] - Y) / Q; let W = 0, A = 1; if (soft) { W = Math.min(1, this.wat[i]); const t = Math.max(.03, 1 - W); paintRgb(Math.min(1, this.r[i] / t), Math.min(1, this.ye[i] / t), Math.min(1, this.b[i] / t), Math.min(1, this.top[i] / t), o); } else paintRgb(this.r[i], this.ye[i], this.b[i], this.top[i], o); if (this.vivid) vividRgb(o, this.vivid); if (tone) tone(o, x[i]);
      if (W) { const k = 1 - W; A = .5 + .5 * Math.sqrt(k); for (let e = 0; e < 3; e++) o[e] = lerp([52, 116, 204][e], o[e], Math.min(1, k * 1.6)); }      // klares Wasser: durchscheinend blau
      for (let j = Math.ceil(v - R); j <= v + R; j++) { const dy = j - v, e = 1 - dy * dy * k, jj = j < 0 ? -j : j * Q > h ? Math.max(0, Math.floor(2 * h / Q - j)) : j; if (jj >= QH) continue; for (let p = Math.ceil(u - R); p <= u + R; p++) { const dx = p - u, a = e - dx * dx * k; if (a <= 0) continue; const pp = p < 0 ? -p : p * Q > w ? Math.max(0, Math.floor(2 * w / Q - p)) : p; if (pp < QW) { const c = jj * QW + pp, g = a * a; sum[c] += g; if (soft) { const H = soft.hue, z = c * 4, m = g * A; H[z] += o[0] * m; H[z + 1] += o[1] * m; H[z + 2] += o[2] * m; H[z + 3] += m; } } } }      // am Rand gespiegelt, sonst wirkt es dort dünn
      const col = soft ? 0xffffffff : (255 << 24 | o[2] << 16 | o[1] << 8 | o[0]) >>> 0, cx = (x[i] - X) * q - .5, cy = (y[i] - Y) * q - .5; this.ink[i] = col;
      const a0 = Math.max(0, Math.ceil(cx - rc)), a1 = Math.min(IW - 1, Math.floor(cx + rc)), b0 = Math.max(0, Math.ceil(cy - rc)), b1 = Math.min(IH - 1, Math.floor(cy + rc));
      if (a0 < x0) x0 = a0; if (a1 > x1) x1 = a1; if (b0 < y0) y0 = b0; if (b1 > y1) y1 = b1;
      for (let j = b0; j <= b1; j++) { const dy = j - cy, m = rc2 - dy * dy; for (let p = a0, z = j * IW + a0; p <= a1; p++, z++) { const dx = p - cx, d = dx * dx; if (d < m && d + dy * dy < best[z]) { best[z] = d + dy * dy; pix[z] = col; } } }
    }
    this.box = [x0, y0, x1, y1];
    // Umriss: glatte Dichte statt einzelner Kugeln, dazu eine helle Linie an der Oberfläche. Mitten im Wasser ist nichts zu tun.
    const cut = 1.75, deep = cut + 1.5, r0 = .72 * s * q, step = 1 / (q * Q);
    for (let gj = Math.max(0, Math.floor(y0 * step) - 1); gj < QH - 1 && gj * Q * q <= y1; gj++) for (let gi = Math.max(0, Math.floor(x0 * step) - 1); gi < QW - 1 && gi * Q * q <= x1; gi++) {
      const c = gj * QW + gi, a = sum[c], b = sum[c + 1], d = sum[c + QW], e = sum[c + QW + 1];
      if (a > deep && b > deep && d > deep && e > deep) continue;
      for (let j = Math.max(y0, Math.ceil(gj * Q * q - .5)), je = Math.min(y1, Math.ceil((gj + 1) * Q * q - .5) - 1); j <= je; j++) {
        const fy = (j + .5) * step - gj, l = a + (d - a) * fy, r = b + (e - b) * fy;
        for (let p = Math.max(x0, Math.ceil(gi * Q * q - .5)), pe = Math.min(x1, Math.ceil((gi + 1) * Q * q - .5) - 1); p <= pe; p++) {
          const z = j * IW + p, col = pix[z]; if (!col) continue;
          const f = l + (r - l) * ((p + .5) * step - gi), m = (f - cut) / .3 * (1 / q), ball = r0 + .5 - Math.sqrt(best[z]), al = m > ball ? m : ball;
          if (al <= 0) { pix[z] = 0; continue; }
          const hi = f > cut ? .8 * (1 - Math.min(1, (f - cut) / 1.5)) : ball > 0 ? .28 : 0, A = al >= 1 ? 255 : al * 255 | 0, R0 = col & 255, G0 = col >> 8 & 255, B0 = col >> 16 & 255;
          if (soft) { pix[z] = (A << 24 | 0xffffff) >>> 0; soft.pix[z] = (A * hi << 24 | 0xffffff) >>> 0; continue; }
          pix[z] = (A << 24 | B0 + (255 - B0) * hi << 16 | G0 + (255 - G0) * hi << 8 | R0 + (255 - R0) * hi) >>> 0;
        }
      }
    }
    const [a, b, c, d] = last ? [Math.min(last[0], x0), Math.min(last[1], y0), Math.max(last[2], x1), Math.max(last[3], y1)] : this.box;
    this.g2.globalCompositeOperation = 'source-over'; this.g2.putImageData(this.img, 0, 0, a, b, c - a + 1, d - b + 1); if (!soft) return;
    const H = soft.hue, F = soft.small.data; for (let z = 0; z < H.length; z += 4) { const m = H[z + 3], g = sum[z >> 2]; if (m > 0) { F[z] = H[z] / m; F[z + 1] = H[z + 1] / m; F[z + 2] = H[z + 2] / m; F[z + 3] = 255 * m / g; } else F[z + 3] = 0; } soft.sc.putImageData(soft.small, 0, 0); soft.hc.putImageData(soft.img, 0, 0, a, b, c - a + 1, d - b + 1);
    const g = this.g2, e = Q * q; g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'source-in'; g.drawImage(soft.scv, -e / 2, -e / 2, QW * e, QH * e); g.globalCompositeOperation = 'source-over'; g.drawImage(soft.hcv, 0, 0);
  }
  tint2() {                                               // ohne schnelle Grafik: Farbe auf einem groben Netz mitteln und weich über den scharfen Umriss legen
    const { IW, IH, QW, QH } = this, neu = (w, h) => { const v = document.createElement('canvas'); v.width = w; v.height = h; return v; }, scv = neu(QW, QH), hcv = neu(IW, IH), sc = scv.getContext('2d'), hc = hcv.getContext('2d'), img = hc.createImageData(IW, IH); this.soft = { hue: new Float32Array(QW * QH * 4), scv, sc, small: sc.createImageData(QW, QH), hcv, hc, img, pix: new Uint32Array(img.data.buffer) };
  }
}
Object.assign(Tank.prototype, {                           // Kennzahlen der Stoffe
  OIL: -.17, INK: .05,                                    // Öl wiegt weniger als Wasser, Farbe etwas mehr
  SKIN: 6.5e5, MEET: 1300, THICK: .5,                     // Grenzfläche zwischen Öl und Wasser, Anziehung von Öl zu Öl, Zähigkeit von Öl
  smear: .1,                                              // wie stark dünne Farbe im Wasser je Bild verschwimmt
  SOAK: .0025                                             // so schnell löst sich Farbe in Wasser
});

/* =====================================================================
   HONIG UND SAND  –  zwei Stoffe, die nicht wie Wasser fließen
   Honig ist zäh: Im Gitter nimmt jede Zelle ihre Nachbarn mit, und an
   der Wand haftet er. Darum türmt er sich auf und läuft langsam breit.
   Sand besteht aus Körnern, die sich berühren und aneinander reiben. Von
   unten nach oben schiebt jedes Korn das nächste weg, und solange die
   Reibung reicht, rutscht nichts: So entstehen Haufen mit einem Hang.
   Wasser sickert durch den Sand, wird dabei langsamer und nimmt lose
   Körner mit. Körper liegen auf Sand auf und spüren sein Gewicht.
   Ohne diese Stoffe kostet der Teil nichts (gooey und sandy sind dann 0).
   Das Sandverfahren folgt Macklin 2014 (Reibung über Verschiebungen).
   ===================================================================== */
const HONEY = Object.assign([.16, 1, 0], { wat: 0, oil: 0, gum: 1 }), SAND = Object.assign([.24, .6, .1], { wat: 0, oil: 0, sand: 1 });
Object.assign(Tank.prototype, {
  GUM: .4, GOO: 14, SLIP: .1,                                       // Honig wiegt mehr als Wasser; so oft gleicht er je Schritt sein Tempo aus
  GRIT: .92, RUB: .72, SLIDE: .56, TURNS: 7, ROLL: .1, DULL: .75, SOFT: 35, STILL: .3, LEAN: .033,              // Abstand der Körner, Haft- und Gleitreibung, Durchgänge
  DENSE: 2.1, WASH: 8, FILL: .5, HEAVY: 1.8,              // Gewicht gegen Wasser, wie stark Strömung mitnimmt, Anteil des Raums, den ein Korn füllt, sein Gewicht im Gitter

  /* ---- Honig ---- */
  goo() {
    const { n, x, y, gum, W, H, C, gx0, gy0, den, open, u, v, wu, wv } = this, N = W * H, k = 1 / C, A = this.syr && this.syr.length === N ? this.syr.fill(0) : (this.syr = new Float32Array(N)); let any = 0;
    for (let i = 0; i < n; i++) if (gum[i]) { any++; const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ia = a | 0, ib = b | 0, p = a - ia, q = b - ib, c = ib * W + ia, m = this.visc(i); A[c] += (1 - p) * (1 - q) * m; A[c + 1] += p * (1 - q) * m; A[c + W] += (1 - p) * q * m; A[c + W + 1] += p * q * m; }
    this.gooey = any; if (!any) return; const near = this.team && this.team.near;      // um Körper herum gleitet er leichter, sonst bliebe ein Stein für immer hängen
    const L = this.gl0 && this.gl0.length === N ? this.gl0 : (this.gl0 = new Int32Array(N)); let m = 0; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const c = j * W + i; A[c] = den[c] > .02 ? Math.min(1, A[c] / den[c]) * (near && (near[c] || near[c - 1] || near[c + 1] || near[c - W] || near[c + W]) ? this.SLIP : 1) : 0; } for (let c = W + 1; c < N - W - 1; c++) if (open[c] && (A[c] > .04 || A[c - 1] > .04 || A[c - W] > .04)) L[m++] = c;
    for (let turn = 0; turn < this.GOO; turn++) for (let z = 0; z < m; z++) {      // abwechselnd vorwärts und rückwärts, sonst zieht es zu einer Seite
      const c = L[turn & 1 ? m - 1 - z : z], up = c - W, low = c + W;
      if (wu[c] > 0 && open[c - 1]) { const q = Math.max(A[c], A[c - 1]) * .97, me = u[c], a = wu[c - 1] > 0 || !open[c - 2] ? u[c - 1] : me, b = wu[c + 1] > 0 || !open[c + 1] ? u[c + 1] : me, d = !open[up] || !open[up - 1] ? 0 : wu[up] > 0 ? u[up] : me, e = !open[low] || !open[low - 1] ? 0 : wu[low] > 0 ? u[low] : me; u[c] += ((a + b + d + e) / 4 - me) * q; }
      if (wv[c] > 0 && open[up]) { const q = Math.max(A[c], A[up]) * .97, me = v[c], a = wv[up] > 0 || c > 2 * W && !open[up - W] ? v[up] : me, b = wv[low] > 0 || !open[low] ? v[low] : me, d = !open[c - 1] || !open[up - 1] ? 0 : wv[c - 1] > 0 ? v[c - 1] : me, e = !open[c + 1] || !open[up + 1] ? 0 : wv[c + 1] > 0 ? v[c + 1] : me; v[c] += ((a + b + d + e) / 4 - me) * q; }
    }
  },

  /* ---- Sand ---- */
  poise() {                                               // vor dem Schritt merken, wo jedes Korn liegt
    if (!this.hx || this.hx.length !== this.cap) { this.hx = new Float32Array(this.cap); this.hy = new Float32Array(this.cap); this.load = new Float32Array(this.cap); this.sup = new Uint8Array(this.cap); this.pi = new Int32Array(this.cap * 4); this.pj = new Int32Array(this.cap * 4); }
    this.hx.set(this.x.subarray(0, this.n)); this.hy.set(this.y.subarray(0, this.n));
  },
  heap(dt, gx, gy) {
    const { n, x, y, vx, vy, sand, W, H, C, first, ids, s, hx, hy, pi, pj, load, sup, gx0, gy0, X, Y, w, h } = this, D = s * this.GRIT, reach = 1.18 * 1.18, G = Math.hypot(gx, gy) || 1, ux = gx / G, uy = gy / G, most = pi.length; let m = 0, any = 0;
    this.sort(); const row = uy >= 0 ? 1 : -1;
    for (let j = 0; j < H; j++) { const jj = row > 0 ? H - 1 - j : j; for (let i = 0; i < W; i++) {      // Paare von unten nach oben
      const c = jj * W + i; for (let a = first[c], e = first[c + 1]; a < e; a++) {
        const p = ids[a]; if (!sand[p]) continue; any++; load[p] = 1; sup[p] = 0;
        const near = (b, z) => { for (; b < z; b++) { const q = ids[b]; if (!sand[q]) continue; const dx = x[q] - x[p], dy = y[q] - y[p], r = (sand[p] + sand[q]) * .5 * D; if (dx * dx + dy * dy < r * r * reach && m < most) { pi[m] = p; pj[m++] = q; } } };
        near(a + 1, i < W - 1 ? first[c + 2] : e); const up = c - W * row; if (up >= 0 && up < W * H) near(first[up - (i ? 1 : 0)], first[Math.min(W * H, up + (i < W - 1 ? 2 : 1))]);
      }
    } }
    this.sandy = any; if (!any) return; const crew = this.team, o = [0, 0], L = this.land, mass = this.area * this.DENSE, still = this.STILL * G * dt * dt, rub = this.RUB, slide = this.SLIDE;
    const hold = (i, nx, ny, pen, bx, by, mu) => {        // aus dem Festen heraus, und am Festen reibt es
      x[i] += nx * pen; y[i] += ny * pen; const rx = x[i] - hx[i] - bx, ry = y[i] - hy[i] - by, a = rx * nx + ry * ny, tx = rx - a * nx, ty = ry - a * ny, l = Math.hypot(tx, ty); sup[i] = 3; if (l < 1e-6) return; const k = l < mu * pen ? 1 : Math.min(1, mu * .75 * pen / l); x[i] -= tx * k; y[i] -= ty * k;
    };
    for (let z = m - 1; z >= 0; z--) {                    // wie viele Körner lasten auf jedem? Von oben nach unten weitergegeben
      let a = pi[z], b = pj[z]; const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.hypot(dx, dy) || 1; let up = -(dx * ux + dy * uy) / d; if (up < 0) { up = -up; [a, b] = [b, a]; } if (up > .2 && d < D * 1.12) { const side = (x[a] - x[b]) * uy - (y[a] - y[b]) * ux < 0 ? 1 : 2; if (!(sup[b] & side)) { sup[b] |= side; load[a] += load[b] * .5; } }
    }
    for (let turn = 0; turn < this.TURNS; turn++) {
      for (let i = 0; i < n; i++) if (sand[i]) {
        const p = D * .5 * sand[i]; if (x[i] < X + p) hold(i, 1, 0, X + p - x[i], 0, 0, rub); else if (x[i] > X + w - p) hold(i, -1, 0, x[i] - X - w + p, 0, 0, rub); if (y[i] > Y + h - p) hold(i, 0, -1, y[i] - Y - h + p, 0, 0, rub); else if (y[i] < Y + p) hold(i, 0, 1, Y + p - y[i], 0, 0, rub);
        if (L && L.busy) { const a = clamp((x[i] - X) / L.G, 0, L.W - 1.001), e = clamp((y[i] - Y) / L.G, 0, L.H - 1.001), ia = a | 0, ie = e | 0, fa = a - ia, fe = e - ie, c = ie * L.W + ia, d0 = L.d[c], d1 = L.d[c + 1], d2 = L.d[c + L.W], d3 = L.d[c + L.W + 1], d = (d0 + (d1 - d0) * fa) * (1 - fe) + (d2 + (d3 - d2) * fa) * fe - p; if (d < 0) { const nx = (d1 - d0) * (1 - fe) + (d3 - d2) * fe, ny = (d2 - d0) * (1 - fa) + (d3 - d1) * fa, l = Math.hypot(nx, ny); if (l > 1e-6) hold(i, nx / l, ny / l, -d, 0, 0, rub); } }
        if (crew) for (let z = crew.near[clamp((y[i] - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1)]; z; z = crew.nn[z]) {
          const b = crew.nb[z]; for (const q of b.parts) {
            const d = Bodies.skin(q, x[i] - X, y[i] - Y, p, o), pen = p - d; if (pen <= 0) continue; const nx = o[0], ny = o[1], rx = x[i] - X - b.x, ry = y[i] - Y - b.y; hold(i, nx, ny, Math.min(pen, s), (b.vx - b.w * ry) * dt, (b.vy + b.w * rx) * dt, Math.min(rub, b.mu + .1));
            if (!turn && !b.fixed) { const f = mass * (Math.min(pen, G * dt * dt * 3) / dt + (load[i] - 1) * G * dt * Math.max(0, -(nx * ux + ny * uy))); b.vx -= nx * f * b.im; b.vy -= ny * f * b.im; b.w -= (rx * ny - ry * nx) * f * b.ii; }      // was darauf liegt, lastet mit
          }
        }
      }
      for (let z = 0; z < m; z++) {
        const i = pi[z], j = pj[z], r = (sand[i] + sand[j]) * .5 * D; let dx = x[j] - x[i], dy = y[j] - y[i]; const d2 = dx * dx + dy * dy; if (d2 >= r * r) continue; const d = Math.sqrt(d2); if (d < 1e-3) { x[j] += .1 * s; continue; }
        dx /= d; dy /= d; const pen = r - d, up = -(dx * ux + dy * uy), a = .5 - this.LEAN * up, b = 1 - a;      // das untere Korn weicht kaum, so trägt auch ein hoher Haufen
        x[i] -= dx * pen * a; y[i] -= dy * pen * a; x[j] += dx * pen * b; y[j] += dy * pen * b;
        const rx = x[j] - hx[j] - x[i] + hx[i], ry = y[j] - hy[j] - y[i] + hy[i], e = rx * dx + ry * dy, tx = rx - e * dx, ty = ry - e * dy, l = Math.hypot(tx, ty); if (l < 1e-6) continue; const f = sup[up > 0 ? j : i] === 3 ? 1 : this.ROLL, k = l < rub * f * pen ? 1 : Math.min(1, slide * f * pen / l); x[i] += tx * k * a; y[i] += ty * k * a; x[j] -= tx * k * b; y[j] -= ty * k * b;      // wer nur auf einer Seite gestützt ist, rollt herunter
      }
    }
    for (let i = 0; i < n; i++) if (sand[i]) {
      const was = Math.hypot(vx[i], vy[i]); let dx = x[i] - hx[i], dy = y[i] - hy[i], l = Math.hypot(dx, dy); if (l < still) { x[i] = hx[i]; y[i] = hy[i]; vx[i] = vy[i] = 0; continue; }      // was sich kaum rührt, liegt still
      const v = l / dt, a = dx / dt, b = dy / dt, bump = Math.hypot(a - vx[i], b - vy[i]) - this.SOFT, k = Math.min((was + 70) / v, bump > 0 ? Math.max(0, 1 - this.DULL * bump / v) : 1, 1); vx[i] = a * k; vy[i] = b * k;      // ein Aufprall schluckt fast allen Schwung, darum spritzt Sand nicht
    }
  },
  grit() {                                                // Sand im Gitter: Er bremst das Wasser zwischen den Körnern und nimmt ihm Platz weg
    const { n, x, y, vx, vy, sand, u, v, wu, wv, den, W, H, C, gx0, gy0 } = this, k = 1 / C, N = W * H, M = this.HEAVY, F = this.FILL, S = this.sod && this.sod.length === N ? this.sod.fill(0) : (this.sod = new Float32Array(N));
    for (let i = 0; i < n; i++) if (sand[i]) {
      const a = clamp((x[i] - gx0) * k, 1, W - 1.001), b = clamp((y[i] - gy0) * k, 1, H - 1.001), ia = a | 0, ib = b | 0, a5 = a - .5, b5 = b - .5, ja = a5 | 0, jb = b5 | 0, fa = a - ia, fb = b - ib, ha = a5 - ja, hb = b5 - jb;
      let c = jb * W + ia, w0 = (1 - fa) * (1 - hb) * M, w1 = fa * (1 - hb) * M, w2 = (1 - fa) * hb * M, w3 = fa * hb * M, e = vx[i]; u[c] += e * w0; wu[c] += w0; u[c + 1] += e * w1; wu[c + 1] += w1; u[c + W] += e * w2; wu[c + W] += w2; u[c + W + 1] += e * w3; wu[c + W + 1] += w3;
      c = ib * W + ja; w0 = (1 - ha) * (1 - fb) * M; w1 = ha * (1 - fb) * M; w2 = (1 - ha) * fb * M; w3 = ha * fb * M; e = vy[i]; v[c] += e * w0; wv[c] += w0; v[c + 1] += e * w1; wv[c + 1] += w1; if (c + W + 1 < N) { v[c + W] += e * w2; wv[c + W] += w2; v[c + W + 1] += e * w3; wv[c + W + 1] += w3; }
      c = jb * W + ja; w0 = (1 - ha) * (1 - hb); w1 = ha * (1 - hb); w2 = (1 - ha) * hb; w3 = ha * hb; S[c] += w0; S[c + 1] += w1; S[c + W] += w2; S[c + W + 1] += w3; den[c] += w0 * F; den[c + 1] += w1 * F; den[c + W] += w2 * F; den[c + W + 1] += w3 * F;
    }
  },
  damp(c) { return clamp((this.den[c] - this.sod[c] * this.FILL) / (this.rest * .35), 0, 1); }      // 0 trocken, 1 im Wasser
});

/* =====================================================================
   KÖRPER  –  Kisten, Steine, Bälle, Bretter, Boote, Räder und Seile
   Zwei Teile, beide selbst gerechnet:
   1. Feste Körper: fallen, kippen, rutschen, stapeln. Jeder Schritt wird
      in kleine Teilschritte zerlegt. In jedem werden Berührungen und
      Gelenke erst weich gelöst, dann noch einmal hart nachgezogen. So
      steht auch ein hoher Turm still.
   2. Wasser und Körper: Die Körper stehen im Druckgitter des Wassers
      (tank.js) mit drin. Jede Zelle weiß, welcher Teil ihrer Kanten von
      welchem Körper verdeckt ist. Drückt eine Zelle, dann schiebt sie das
      Wasser und den Körper zugleich. Auftrieb, Strömung und ein volles
      Boot, das sinkt, kommen allein daher. Eingestellt ist nur das Gewicht.
   Der Entwurf folgt bekannten Verfahren: Teilschritte mit weichen
   Berührungen wie in Box2D 3, Druck mit festen Körpern nach Batty 2007.
   ===================================================================== */
if (typeof CanvasRenderingContext2D === 'function' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {      // ältere iPhones und Browser kennen das nicht
  const q = [0, 1, 2, 3].map(i => { const l = Array.isArray(r) ? r : [r || 0]; return Math.max(0, Math.min(l[l.length === 2 ? i % 2 : l.length === 3 && i === 3 ? 1 : Math.min(i, l.length - 1)], Math.abs(w) / 2, Math.abs(h) / 2)); });
  this.moveTo(x + q[0], y); this.arcTo(x + w, y, x + w, y + h, q[1]); this.arcTo(x + w, y + h, x, y + h, q[2]); this.arcTo(x, y + h, x, y, q[3]); this.arcTo(x, y, x + w, y, q[0]); this.closePath();
};
const MATTER = {                                          // dens: Gewicht je Fläche, Wasser hat 1; mu: Reibung; hop: wie stark es zurückspringt
  kiste: { name: 'Kiste', dens: .45, mu: .55, hop: .05 }, stein: { name: 'Stein', dens: 2.4, mu: .65, hop: .02 }, ball: { name: 'Ball', dens: .2, mu: .5, hop: .55 }, brett: { name: 'Brett', dens: .5, mu: .5, hop: .05 },
  boot: { name: 'Boot', dens: .62, mu: .35, hop: .05 }, kugel: { name: 'Kugel', dens: 5, mu: .4, hop: .1 }, rad: { name: 'Rad', dens: .5, mu: .3, hop: 0 }, wippe: { name: 'Wippe', dens: .5, mu: .6, hop: 0 }, seil: { name: 'Seil', dens: 3, mu: .3, hop: 0 }
};

class Body {
  /* parts: [{ p: [[x, y], …] }] nach außen gewölbte Vielecke oder [{ r, x, y }] Kreise, um den Punkt x, y herum */
  constructor(kind, x, y, parts, o) {
    const q = MATTER[kind]; Object.assign(this, { kind, x, y, a: 0, vx: 0, vy: 0, w: 0, ax: 0, ay: 0, aw: 0, cx: 0, cy: 0, cw: 0, sub: 0, wet: 0, mu: q.mu, hop: q.hop, dens: q.dens, fixed: false, thin: false, own: false, id: Body.next = (Body.next || 0) + 1 }, o);
    let A = 0, cx = 0, cy = 0, I = 0;
    this.parts = parts.map(s => {
      if (s.r) { const a = Math.PI * s.r * s.r, u = s.x || 0, v = s.y || 0; A += a; cx += a * u; cy += a * v; I += a * (s.r * s.r / 2 + u * u + v * v); return { r: s.r, lx: u, ly: v, x: 0, y: 0 }; }
      let p = s.p, a = 0; const n = p.length; for (let i = 0; i < n; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % n]; a += (x0 * y1 - x1 * y0) / 2; } if (a < 0) { p = p.slice().reverse(); a = -a; }
      for (let i = 0; i < n; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % n], c = x0 * y1 - x1 * y0; A += c / 2; cx += (x0 + x1) * c / 6; cy += (y0 + y1) * c / 6; I += c * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12; }
      const f = () => new Float64Array(n); return { n, L: p.map(v => v.slice()), X: f(), Y: f(), NX: f(), NY: f() };
    });
    cx /= A; cy /= A; I -= A * (cx * cx + cy * cy); this.area = A; this.off = [cx, cy]; this.m = A * this.dens; this.I = I * this.dens; this.im = 1 / this.m; this.ii = 1 / this.I;
    for (const s of this.parts) if (s.r) { s.lx -= cx; s.ly -= cy; } else for (const v of s.L) { v[0] -= cx; v[1] -= cy; }
    const c = Math.cos(this.a), n = Math.sin(this.a); this.x += cx * c - cy * n; this.y += cx * n + cy * c;
    this.round = parts.length === 1 && !!parts[0].r; this.far = Math.max(...this.parts.map(s => s.r ? Math.hypot(s.lx, s.ly) + s.r : Math.max(...s.L.map(v => Math.hypot(...v))))); this.place();
  }
  place() {                                               // Ecken und Kanten dorthin, wo der Körper gerade ist
    const c = Math.cos(this.a), s = Math.sin(this.a); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of this.parts) {
      if (q.r) { q.x = this.x + q.lx * c - q.ly * s; q.y = this.y + q.lx * s + q.ly * c; x0 = Math.min(x0, q.x - q.r); x1 = Math.max(x1, q.x + q.r); y0 = Math.min(y0, q.y - q.r); y1 = Math.max(y1, q.y + q.r); continue; }
      const { n, L, X, Y, NX, NY } = q; for (let i = 0; i < n; i++) { const [u, v] = L[i], x = X[i] = this.x + u * c - v * s, y = Y[i] = this.y + u * s + v * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      for (let i = 0; i < n; i++) { const j = i + 1 < n ? i + 1 : 0, dx = X[j] - X[i], dy = Y[j] - Y[i], l = Math.hypot(dx, dy) || 1; NX[i] = dy / l; NY[i] = -dx / l; }      // zeigt nach außen
    }
    this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
  }
  has(x, y, more = 0) {                                   // liegt der Punkt im Körper oder höchstens so weit daneben?
    return this.parts.some(q => { if (q.r) return Math.hypot(x - q.x, y - q.y) < q.r + more; for (let i = 0; i < q.n; i++) if ((x - q.X[i]) * q.NX[i] + (y - q.Y[i]) * q.NY[i] > more) return false; return true; });
  }
  local(x, y) { const c = Math.cos(this.a), s = Math.sin(this.a), u = x - this.x, v = y - this.y; return [u * c + v * s, v * c - u * s]; }
  world(u, v) { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + u * c - v * s, this.y + u * s + v * c]; }
  get spots() {                                           // Punkte am Rand, die gemalte Wände abtasten; alle neun Bildpunkte einer
    if (this.edge) return this.edge; const l = this.edge = [];
    for (const q of this.parts) if (!q.r) for (let i = 0; i < q.n; i++) { const a = q.L[i], b = q.L[(i + 1) % q.n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let j = 0; j < k; j++) l.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); }
    return l;
  }
}

class Bodies {
  constructor() { Object.assign(this, { w: 0, h: 0, land: null, list: [], joints: [], cons: [], old: new Map(), apart: new Set(), gx: 0, gy: 1000, time: 0, loud: 0, still: 0, SUB: 6, VMAX: 1900, MOST: 48 }); this.rock = { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, mu: .6, hop: 0, id: 0, dx: 0, dy: 0, dc: 1, ds: 0 }; }
  clear() { this.list = []; this.joints = []; this.cons = []; this.old.clear(); this.apart.clear(); this.still = 0; }
  add(b) { this.list.push(b); this.still = 0; return b; }
  drop(b) { this.list = this.list.filter(q => q !== b); const gone = this.joints.filter(j => j.a === b || j.b === b); this.joints = this.joints.filter(j => !gone.includes(j)); this.still = 0; return gone; }
  at(x, y, more = 6) { for (let i = this.list.length - 1; i >= 0; i--) if (!this.list[i].thin && this.list[i].has(x, y)) return this.list[i]; for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].has(x, y, more)) return this.list[i]; return null; }
  get count() { let n = 0; for (const b of this.list) if (!b.thin) n++; return n; }

  /* ---- Fertige Körper; s ist die Größe ---- */
  box(kind, x, y, w, h, o) { return this.add(new Body(kind, x, y, [{ p: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] }], { bw: w, bh: h, ...o })); }
  ball(kind, x, y, r, o) { return this.add(new Body(kind, x, y, [{ r }], { r, ...o })); }
  boat(x, y, l, o) {                                      // hohler Rumpf aus drei Teilen: Regen oder ein Strahl füllt ihn, dann sinkt er
    const d = l * .3, t = Math.max(8, l * .085), b = l * .3, e = l / 2, s = t * 1.25;
    return this.add(new Body('boot', x, y, [{ p: [[-b, d - t], [b, d - t], [b - t * .3, d], [-b + t * .3, d]] }, { p: [[-e, 0], [-e + s, 0], [-b + t * .75, d], [-b, d]] }, { p: [[e - s, 0], [e, 0], [b, d], [b - t * .75, d]] }], { len: l, deep: d, wall: t, ...o }));
  }
  wheel(x, y, r, o) {                                     // Wasserrad: acht Schaufeln mit kleinen Bechern
    const parts = [{ r: r * .24 }], t = Math.max(7, r * .085), turn = (p, a) => p.map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; parts.push({ p: turn([[r * .15, -t / 2], [r, -t / 2], [r, t / 2], [r * .15, t / 2]], a) }, { p: turn([[r - t, -t * .4], [r, -t * .4], [r + t * .2, -r * .27], [r - t * .8, -r * .27]], a) }); }
    const b = this.add(new Body('rad', x, y, parts, { rad: r, fixed: true, ...o })); this.pin(null, b, x, y, { rub: .25 }); return b;
  }
  scale(x, y, l, o) {                                     // Wippe: ein Balken mit einer Wanne an jedem Ende
    const t = Math.max(8, l * .022), k = l * .15, m = l / 2 - k * 2, e = l / 2, parts = [{ p: [[-e, -t / 2], [e, -t / 2], [e, t / 2], [-e, t / 2]] }];
    for (const s of [-1, 1]) for (const u of [m, e - t]) parts.push({ p: [[s * u, -k * .95], [s * (u + t), -k * .95], [s * (u + t), 0], [s * u, 0]] });
    const b = this.add(new Body('wippe', x, y, parts, { fixed: true, len: l, wall: t, deep: k, ...o })); this.pin(null, b, x, y, { lo: -.34, hi: .34, rub: .6 }); return b;
  }
  /* Gelenk an der Stelle x, y; a null: an der Wand. lo, hi: so weit darf es sich drehen; rub: bremst die Drehung */
  pin(a, b, x, y, o) { const j = { kind: 'pin', a, b, p: a ? a.local(x, y) : [x, y], q: b.local(x, y), ix: 0, iy: 0, iw: 0, a0: b.a - (a ? a.a : 0), ...o }; this.joints.push(j); if (a) this.apart.add(this.key(a, b)); return j; }
  key(a, b) { return a.id < b.id ? a.id * 65536 + b.id : b.id * 65536 + a.id; }
  /* Seil von Punkt zu Punkt; a und b: Körper oder null für einen Nagel in der Wand */
  rope(a, x0, y0, b, x1, y1, slack = 1.04, o) {
    if (a && !b) return this.rope(null, x1, y1, a, x0, y0, slack, o);      // der Nagel kommt immer zuerst
    const l = Math.hypot(x1 - x0, y1 - y0) * slack, n = Math.max(2, Math.round(l / 13)), nodes = []; let last = a, px = x0, py = y0;
    for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n), k = this.add(new Body('seil', x, y, [{ r: 3.4 }], { thin: true, ...o })); nodes.push(k); this.link(last, k, last === a ? [px, py] : null, null, l / n); last = k; px = x; py = y; }
    this.link(last, b, null, [x1, y1], l / n); const r = { kind: 'rope', a, b, p: a ? a.local(x0, y0) : [x0, y0], q: b ? b.local(x1, y1) : [x1, y1], len: l * 1.01, ix: 0, nodes, far: true }; if (b || a) this.joints.push(r);
    for (const k of nodes) for (const e of [a, b]) if (e) this.apart.add(this.key(k, e)); return r;
  }
  link(a, b, p, q, len) { if (!b) { [a, b] = [b, a]; [p, q] = [q, p]; } this.joints.push({ kind: 'rope', a, b, p: a ? p ? a.local(...p) : [0, 0] : p, q: q ? b.local(...q) : [0, 0], len, ix: 0 }); }
  hold(b, x, y) { const j = { kind: 'hand', a: null, b, p: [x, y], q: b.local(x, y), ix: 0, iy: 0 }; this.joints.push(j); return j; }      // vom Finger gehalten
  free(j) { this.joints = this.joints.filter(q => q !== j); }

  away(b) {                                               // Körper samt seinen Seilen wegnehmen; ein Stück Seil nimmt das ganze Seil mit
    const ropes = this.joints.filter(j => j.nodes && (j.a === b || j.b === b || j.nodes.includes(b))), gone = new Set(ropes.flatMap(j => j.nodes)); if (!b.thin) gone.add(b);
    this.list = this.list.filter(q => !gone.has(q)); this.joints = this.joints.filter(j => !gone.has(j.a) && !gone.has(j.b) && !ropes.includes(j)); this.still = 0;
  }
  turn() { const { w, h } = this; for (const b of this.list) { b.x = w - b.x; b.y = h - b.y; b.a += Math.PI; b.vx = b.vy = b.w = b.cx = b.cy = b.cw = 0; b.px = undefined; b.place(); } this.cons = []; this.still = 0; }      // die Sanduhr dreht sich um
  fit(w, h) {                                             // anderes Fenster: alles rückt mit, die Größen bleiben
    const u = this.w ? w / this.w : 1, v = this.h ? h / this.h : 1; this.w = w; this.h = h; if (u === 1 && v === 1) return; for (const b of this.list) { b.x *= u; b.y *= v; b.vx = b.vy = b.w = 0; b.place(); }
    for (const j of this.joints) { if (!j.a && j.kind !== 'hand') j.p = [j.p[0] * u, j.p[1] * v]; } for (const j of this.joints) if (j.kind === 'rope') { this.ends(j); if (!j.nodes) j.len = Math.hypot(j.sx, j.sy); } for (const j of this.joints) if (j.nodes) { let l = 0; for (const q of this.joints) if (!q.nodes && q.kind === 'rope' && (j.nodes.includes(q.a) || j.nodes.includes(q.b))) l += q.len; j.len = l; } this.cons = []; this.still = 0;
  }

  /* ---- Berührungen finden ---- */
  hit(a, b, key, nx, ny, x, y, s) {                       // Punkt x, y; Richtung von a nach b; s: Abstand, unter null stecken sie ineinander
    const rax = x - a.x, ray = y - a.y, rbx = x - b.x, rby = y - b.y, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, ta = rax * nx + ray * ny, tb = rbx * nx + rby * ny, kn = a.im + b.im + a.ii * ca * ca + b.ii * cb * cb, kt = a.im + b.im + a.ii * ta * ta + b.ii * tb * tb, was = this.old.get(key);
    const q = { a, b, key, nx, ny, x, y, rax, ray, rbx, rby, s: s - ((rbx - rax) * nx + (rby - ray) * ny), mn: 1 / kn, mt: 1 / kt, pn: was ? was.pn : 0, pt: was ? was.pt : 0, top: 0, mu: Math.sqrt(a.mu * b.mu), hop: Math.max(a.hop, b.hop), was: 0, age: was ? was.age + 1 : 0, fresh: !was || !(was.top > 0) };      // fresh: berühren sich in diesem Schritt zum ersten Mal wirklich
    q.was = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny; this.cons.push(q);
  }
  find(dt) {
    const L = this.list, near = 3; this.old = new Map(this.cons.map(q => [q.key, q])); this.cons = []; for (const b of L) { b.place(); b.reach = near + Math.hypot(b.vx, b.vy) * dt + Math.abs(b.w) * b.far * dt; }
    const S = L.slice().sort((p, q) => p.x0 - q.x0);
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      let a = S[i], b = S[j]; const m = Math.min(a.reach + b.reach, 26); if (b.x0 > a.x1 + 60) break; if (b.x0 > a.x1 + m || a.y0 > b.y1 + m || b.y0 > a.y1 + m || a.thin && b.thin || a.group & b.group || !a.im && !b.im) continue; const pair = this.key(a, b); if (this.apart.has(pair)) continue; if (a.id > b.id) [a, b] = [b, a];
      for (let p = 0; p < a.parts.length; p++) for (let q = 0; q < b.parts.length; q++) this.meet(a, b, a.parts[p], b.parts[q], pair + ':' + (p * 32 + q) + ':', m);
    }
    for (const b of L) if (b.im) this.bound(b); const t = this.tank; if (t && t.sandy) for (const b of L) if (!b.thin && !b.fixed) this.bed(t, b);
  }
  bed(t, b) {                                             // ruhender Sand trägt: Jedes Korn an der Haut ist ein Stück Boden
    const { W, H, C, gx0, gy0, first, ids, sand, x, y, vx, vy, X, Y, s } = t, o = [0, 0], m = Math.min(12, b.reach) + s, i0 = clamp((b.x0 - m + X - gx0) / C | 0, 0, W - 1), i1 = clamp((b.x1 + m + X - gx0) / C | 0, 0, W - 1), j0 = clamp((b.y0 - m + Y - gy0) / C | 0, 0, H - 1), j1 = clamp((b.y1 + m + Y - gy0) / C | 0, 0, H - 1);
    for (let j = j0; j <= j1; j++) for (let z = first[j * W + i0], e = first[j * W + i1 + 1]; z < e; z++) {
      const i = ids[z]; if (i >= t.n || !sand[i] || !t.sup || !t.sup[i] && y[i] - Y < this.h - s || Math.abs(vx[i]) + Math.abs(vy[i]) > 90) continue; const r = s * t.GRIT * .5 * sand[i], u = x[i] - X, v = y[i] - Y;
      for (const q of b.parts) { const d = Bodies.skin(q, u, v, m, o) - r; if (d < m - s && d > -r * 2) this.hit(this.rock, b, b.id + 's' + i, -o[0], -o[1], u - o[0] * (r + d / 2), v - o[1] * (r + d / 2), d + 1); }      // ein Bildpunkt darf es einsinken
    }
  }
  meet(a, b, p, q, key, m) {
    if (p.r && q.r) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), s = d - p.r - q.r; if (s < m) { const nx = d ? dx / d : 0, ny = d ? dy / d : 1; this.hit(a, b, key, nx, ny, p.x + nx * (p.r + s / 2), p.y + ny * (p.r + s / 2), s); } return; }
    if (p.r || q.r) {                                     // Vieleck und Kreis: nächste Kante oder Ecke
      const P = p.r ? q : p, k = p.r ? p : q, { n, X, Y, NX, NY } = P; let top = -1e9, i = 0; for (let e = 0; e < n; e++) { const s = (k.x - X[e]) * NX[e] + (k.y - Y[e]) * NY[e]; if (s > top) { top = s; i = e; } } if (top > k.r + m) return;
      const j = (i + 1) % n, ex = X[j] - X[i], ey = Y[j] - Y[i], t = ((k.x - X[i]) * ex + (k.y - Y[i]) * ey) / (ex * ex + ey * ey); let nx = NX[i], ny = NY[i], s = top - k.r;
      if (top > 0 && (t < 0 || t > 1)) { const v = t < 0 ? i : j, dx = k.x - X[v], dy = k.y - Y[v], d = Math.hypot(dx, dy) || 1; nx = dx / d; ny = dy / d; s = d - k.r; if (s > m) return; }
      const x = k.x - nx * (k.r + s / 2), y = k.y - ny * (k.r + s / 2); if (p.r) this.hit(a, b, key, -nx, -ny, x, y, s); else this.hit(a, b, key, nx, ny, x, y, s); return;
    }
    const best = (P, Q) => { let top = -1e9, at = 0; for (let i = 0; i < P.n; i++) { let lo = 1e9; for (let j = 0; j < Q.n; j++) { const s = (Q.X[j] - P.X[i]) * P.NX[i] + (Q.Y[j] - P.Y[i]) * P.NY[i]; if (s < lo) lo = s; } if (lo > top) { top = lo; at = i; } } return [top, at]; };
    const [s1, e1] = best(p, q); if (s1 > m) return; const [s2, e2] = best(q, p); if (s2 > m) return;
    const turn = s2 > s1 + .6, P = turn ? q : p, Q = turn ? p : q, i = turn ? e2 : e1, nx = P.NX[i], ny = P.NY[i]; let lo = 1e9, k = 0; for (let j = 0; j < Q.n; j++) { const d = Q.NX[j] * nx + Q.NY[j] * ny; if (d < lo) { lo = d; k = j; } }      // die Kante, die am meisten gegen die andere zeigt
    const j = (i + 1) % P.n, l = (k + 1) % Q.n, tx = -ny, ty = nx, x0 = P.X[i], y0 = P.Y[i], len = (P.X[j] - x0) * tx + (P.Y[j] - y0) * ty, A = [Q.X[k], Q.Y[k]], B = [Q.X[l], Q.Y[l]], ua = (A[0] - x0) * tx + (A[1] - y0) * ty, ub = (B[0] - x0) * tx + (B[1] - y0) * ty, lo1 = Math.min(0, len), hi1 = Math.max(0, len), du = ub - ua;
    for (const [e, u] of [[0, ua], [1, ub]]) { const v = clamp(u, lo1, hi1), t = Math.abs(du) < 1e-6 ? e : clamp((v - ua) / du, 0, 1), x = lerp(A[0], B[0], t), y = lerp(A[1], B[1], t), s = (x - x0) * nx + (y - y0) * ny; if (s > m) continue; const id = key + (turn ? 't' : 'n') + i + ',' + k + ',' + e, cx = x - nx * s / 2, cy = y - ny * s / 2; if (turn) this.hit(a, b, id, -nx, -ny, cx, cy, s); else this.hit(a, b, id, nx, ny, cx, cy, s); }
  }
  bound(b) {                                              // Beckenrand und gemalte Wände
    const { w, h } = this, m = Math.min(24, b.reach), R = this.rock, K = b.id + '|';
    if (b.x0 < m || b.x1 > w - m || b.y0 < m || b.y1 > h - m) b.parts.forEach((q, k) => {
      const wall = (e, x, y, nx, ny, s) => { if (s < m) this.hit(R, b, K + k + ',' + e, nx, ny, x, y, s); };
      if (q.r) { wall('l', q.x - q.r, q.y, 1, 0, q.x - q.r); wall('r', q.x + q.r, q.y, -1, 0, w - q.x - q.r); if (!this.open) wall('t', q.x, q.y - q.r, 0, 1, q.y - q.r); wall('b', q.x, q.y + q.r, 0, -1, h - q.y - q.r); return; }
      for (let i = 0; i < q.n; i++) { const x = q.X[i], y = q.Y[i]; wall('l' + i, x, y, 1, 0, x); wall('r' + i, x, y, -1, 0, w - x); if (!this.open) wall('t' + i, x, y, 0, 1, y); wall('b' + i, x, y, 0, -1, h - y); }
    });
    if (this.track) this.ride(b); const L = this.land; if (!L || !L.busy) return; const g = Math.min(12, m), c = Math.cos(b.a), s = Math.sin(b.a), o = this.o || (this.o = [0, 0]);
    b.spots.forEach(([u, v], i) => { const x = b.x + u * c - v * s, y = b.y + u * s + v * c, d = this.dist(x, y, o); if (d < g) this.hit(R, b, K + 'w' + i, o[0], o[1], x, y, d); });
    b.parts.forEach((q, k) => {                           // Kreise: rundherum tasten, dann genau den Punkt nehmen, der hinzeigt
      if (!q.r) return; const n = Math.max(6, Math.ceil(q.r * .75)), seen = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, d = this.dist(q.x + Math.cos(t) * q.r, q.y + Math.sin(t) * q.r, o); if (d >= g) continue; const nx = o[0], ny = o[1], x = q.x - nx * q.r, y = q.y - ny * q.r, e = this.dist(x, y, o); if (e >= g || seen.some(z => z[0] * o[0] + z[1] * o[1] > .94)) continue; seen.push([o[0], o[1]]); this.hit(R, b, K + 'c' + k + ',' + seen.length, o[0], o[1], x, y, e); }
    });
  }
  dist(x, y, o) {                                         // Abstand zur nächsten Wand und Richtung von ihr weg, aus dem Feld in tank.js
    const L = this.land, a = clamp(x / L.G, 0, L.W - 1.001), e = clamp(y / L.G, 0, L.H - 1.001), i = a | 0, j = e | 0, f = a - i, g = e - j, c = j * L.W + i, d0 = L.d[c], d1 = L.d[c + 1], d2 = L.d[c + L.W], d3 = L.d[c + L.W + 1], nx = (d1 - d0) * (1 - g) + (d3 - d2) * g, ny = (d2 - d0) * (1 - f) + (d3 - d1) * f, l = Math.hypot(nx, ny);
    if (l < 1e-6) { o[0] = 0; o[1] = -1; } else { o[0] = nx / l; o[1] = ny / l; } return (d0 + (d1 - d0) * f) * (1 - g) + (d2 + (d3 - d2) * f) * g;
  }

  /* Fürs Bild: Auf schnellen Monitoren kommen mehrere Bilder auf einen Schritt. show stellt alles zwischen den letzten und den jetzigen Ort (k von 0 bis 1), hide wieder zurück. */
  show(k) { if (k >= 1 || this.shown) return; this.shown = true; for (const b of this.list) { b.tx = b.x; b.ty = b.y; b.ta = b.a; if (b.px === undefined || Math.abs(b.px - b.x) + Math.abs(b.py - b.y) > 90) continue; b.x = lerp(b.px, b.x, k); b.y = lerp(b.py, b.y, k); b.a = lerp(b.pa, b.a, k); b.place(); } }
  hide() { if (!this.shown) return; this.shown = false; for (const b of this.list) if (b.tx !== undefined) { b.x = b.tx; b.y = b.ty; b.a = b.ta; b.place(); } }

  /* ---- Bewegen ---- */
  static soft(hz, z, h) { const w = 2 * Math.PI * hz, a1 = 2 * z + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2); return { rate: w / a1, mass: a2 * a3, keep: a3 }; }      // Feder und Dämpfer, die auch bei großen Schritten ruhig bleiben
  step(dt, gx = this.gx, gy = this.gy) {
    const L = this.list, h = dt / this.SUB; this.time += dt; this.gx = gx; this.gy = gy; if (!L.length || dt <= 0) return; if (this.rush) this.rush(dt); this.find(dt);
    const soft = Bodies.soft(Math.min(60, .25 / h), 10, h), firm = Bodies.soft(Math.min(120, .25 / h), 10, h), tie = Bodies.soft(Math.min(60, .25 / h), 2, h), hand = Bodies.soft(5, .9, h); let fast = 0; for (const j of this.joints) if (j.hz) j.own = Bodies.soft(j.hz, 1, h);
    for (const b of L) { b.px = b.x; b.py = b.y; b.pa = b.a; b.dx = b.dy = b.da = 0; b.dc = 1; b.ds = 0; b.sx = b.vx; b.sy = b.vy; b.sw = b.w; }
    for (const j of this.joints) this.ready(j);
    for (let k = 0; k < this.SUB; k++) {
      for (const b of L) { if (!b.im) continue; const top = b.top || this.VMAX, spin = b.spin || 30; b.vx += (gx + b.ax) * h; b.vy += (gy + b.ay) * h; b.w += b.aw * h; const v = Math.hypot(b.vx, b.vy); if (v > top) { b.vx *= top / v; b.vy *= top / v; } b.w = clamp(b.w * (1 - .12 * h), -spin, spin); }
      for (const j of this.joints) this.warm(j); for (const q of this.cons) { const { a, b } = q, x = q.nx * q.pn - q.ny * q.pt, y = q.ny * q.pn + q.nx * q.pt; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (q.rax * y - q.ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (q.rbx * y - q.rby * x) * b.ii; }
      for (const j of this.joints) this.tie(j, j.own || (j.kind === 'hand' ? hand : tie), h, true); for (const q of this.cons) this.press(q, q.a.im ? soft : firm, h, true);
      for (const b of L) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; b.dx += b.vx * h; b.dy += b.vy * h; b.da += b.w * h; b.dc = Math.cos(b.da); b.ds = Math.sin(b.da); }
      for (const j of this.joints) this.tie(j, j.own || (j.kind === 'hand' ? hand : tie), h, false); for (const q of this.cons) this.press(q, soft, h, false);
    }
    for (const q of this.cons) if (q.hop && q.was < -70 && q.top > 0) {      // zurückspringen, erst ganz zum Schluss
      const { a, b, nx, ny, rax, ray, rbx, rby } = q, v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny, p = Math.max(-q.pn, -q.mn * (v + q.hop * q.was)); q.pn += p; a.vx -= nx * p * a.im; a.vy -= ny * p * a.im; a.w -= (rax * ny - ray * nx) * p * a.ii; b.vx += nx * p * b.im; b.vy += ny * p * b.im; b.w += (rbx * ny - rby * nx) * p * b.ii;
    }
    this.loud = 0; for (const q of this.cons) if (q.age === 0 && q.top > 0 && -q.was > this.loud && !q.b.thin && !q.a.thin) this.loud = -q.was;
    for (const b of L) { b.cx = (b.vx - b.sx) / dt - gx - b.ax; b.cy = (b.vy - b.sy) / dt - gy - b.ay; b.cw = (b.w - b.sw) / dt - b.aw; b.lift = [b.ax, b.ay]; b.ax = b.ay = b.aw = 0; b.place();      // c: was Boden, Nachbarn und Gelenke getragen haben, damit das Wasser im nächsten Schritt davon weiß
      fast = Math.max(fast, Math.hypot(b.vx, b.vy) + Math.abs(b.w) * b.far); if (!Number.isFinite(b.x + b.y + b.a)) this.drop(b); } this.still = fast < 5 ? this.still + 1 : 0; if (this.after) this.after(dt);
  }
  press(q, soft, h, bias) {
    const { a, b, nx, ny, rax, ray, rbx, rby } = q; let vx = b.vx - b.w * rby - a.vx + a.w * ray, vy = b.vy + b.w * rbx - a.vy - a.w * rax;
    const ax = a.round ? rax : rax * a.dc - ray * a.ds, ay = a.round ? ray : rax * a.ds + ray * a.dc, bx = b.round ? rbx : rbx * b.dc - rby * b.ds, by = b.round ? rby : rbx * b.ds + rby * b.dc, s = q.s + (b.dx - a.dx + bx - ax) * nx + (b.dy - a.dy + by - ay) * ny; let go = 0, mass = 1, keep = 0;
    if (s > 0) go = s / h; else if (bias) { go = Math.max(soft.rate * Math.min(0, s + .25), -170); mass = soft.mass; keep = soft.keep; }      // ein Viertel Bildpunkt darf es einsinken, dann bleibt die Berührung bestehen
    let p = Math.max(0, q.pn - q.mn * mass * (vx * nx + vy * ny + go) - keep * q.pn) - q.pn; q.pn += p; if (q.pn > q.top) q.top = q.pn;
    let x = nx * p, y = ny * p; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (rax * y - ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (rbx * y - rby * x) * b.ii;
    vx = b.vx - b.w * rby - a.vx + a.w * ray; vy = b.vy + b.w * rbx - a.vy - a.w * rax; const m = q.mu * q.pn; p = clamp(q.pt - q.mt * (vy * nx - vx * ny), -m, m) - q.pt; q.pt += p;
    x = -ny * p; y = nx * p; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (rax * y - ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (rbx * y - rby * x) * b.ii;
  }
  ends(j) {                                               // beide Enden: Hebel vom Schwerpunkt aus und Abstand voneinander
    const a = j.a || this.rock, b = j.b; let c = Math.cos(b.a), s = Math.sin(b.a); j.rbx = j.q[0] * c - j.q[1] * s; j.rby = j.q[0] * s + j.q[1] * c;
    if (j.a) { c = Math.cos(a.a); s = Math.sin(a.a); j.rax = j.p[0] * c - j.p[1] * s; j.ray = j.p[0] * s + j.p[1] * c; j.sx = b.x + j.rbx - a.x - j.rax; j.sy = b.y + j.rby - a.y - j.ray; } else { j.rax = j.ray = 0; j.sx = b.x + j.rbx - j.p[0]; j.sy = b.y + j.rby - j.p[1]; } return a;
  }
  ready(j) { if (j.ready) j.ready(); if (j.kind === 'hand') { j.ix *= .8; j.iy *= .8; } }
  warm(j) {                                               // Räder und Federn (action.js) bringen ihre eigenen Regeln mit
    if (j.warm) return j.warm(this);
    const a = this.ends(j), b = j.b; let x = j.ix, y = j.iy || 0; if (j.kind === 'rope') { const l = Math.hypot(j.sx, j.sy) || 1; j.nx = j.sx / l; j.ny = j.sy / l; x = j.nx * j.ix; y = j.ny * j.ix; }
    a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (j.rax * y - j.ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (j.rbx * y - j.rby * x) * b.ii; if (j.iw) { a.w -= j.iw * a.ii; b.w += j.iw * b.ii; } if (j.motor && j.motor.i) { a.w -= j.motor.i * a.ii; b.w += j.motor.i * b.ii; }
  }
  tie(j, soft, h, bias) {
    if (j.tie) return j.tie(this, soft, h, bias);
    const a = this.ends(j), b = j.b, { rax, ray, rbx, rby } = j;
    if (j.kind === 'rope') {                              // ein Seil zieht nur, es schiebt nie
      const l = Math.hypot(j.sx, j.sy) || 1, nx = j.nx = j.sx / l, ny = j.ny = j.sy / l, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, k = 1 / (a.im + b.im + a.ii * ca * ca + b.ii * cb * cb), s = l - j.len, v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny; let go = 0, mass = 1, keep = 0; if (s < 0) go = s / h; else if (bias) { go = soft.rate * s; mass = soft.mass; keep = soft.keep; }
      const p = Math.min(0, j.ix - k * mass * (v + go) - keep * j.ix) - j.ix; j.ix += p; a.vx -= nx * p * a.im; a.vy -= ny * p * a.im; a.w -= ca * p * a.ii; b.vx += nx * p * b.im; b.vy += ny * p * b.im; b.w += cb * p * b.ii; return;
    }
    if (j.motor) { const q = j.motor, most = q.force * h, was = q.i || 0; q.i = clamp(was - (b.w - a.w - q.speed) / (a.ii + b.ii), -most, most); a.w -= (q.i - was) * a.ii; b.w += (q.i - was) * b.ii; }      // Motor: speed in Bogenmaß je Sekunde, force: so stark darf er drehen
    if (j.rub) { const p = -(b.w - a.w) * Math.min(1, j.rub * h) / (a.ii + b.ii) * .5; a.w -= p * a.ii; b.w += p * b.ii; }
    if (j.hi !== undefined) { const t = b.a - a.a - j.a0, e = t > j.hi ? t - j.hi : t < j.lo ? t - j.lo : 0; if (e) { let p = -(b.w - a.w + soft.rate * .3 * e) / (a.ii + b.ii); if (e > 0 ? p < 0 : p > 0) { a.w -= p * a.ii; b.w += p * b.ii; } } }
    const vx = b.vx - b.w * rby - a.vx + a.w * ray, vy = b.vy + b.w * rbx - a.vy - a.w * rax, on = bias || j.kind === 'hand', go = on ? soft.rate : 0, mass = on ? soft.mass : 1, keep = on ? soft.keep : 0, cx = vx + go * j.sx, cy = vy + go * j.sy;
    const k11 = a.im + b.im + a.ii * ray * ray + b.ii * rby * rby, k12 = -a.ii * rax * ray - b.ii * rbx * rby, k22 = a.im + b.im + a.ii * rax * rax + b.ii * rbx * rbx, det = 1 / (k11 * k22 - k12 * k12); let x = -mass * det * (k22 * cx - k12 * cy) - keep * j.ix, y = -mass * det * (k11 * cy - k12 * cx) - keep * j.iy;
    if (j.kind === 'hand') { const most = 9000 * b.m * h, l = Math.hypot(j.ix + x, j.iy + y); if (l > most) { x = (j.ix + x) * most / l - j.ix; y = (j.iy + y) * most / l - j.iy; } }      // so stark ist der Finger höchstens
    j.ix += x; j.iy += y; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (rax * y - ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (rbx * y - rby * x) * b.ii;
  }

  /* ---- Wasser: aufgerufen von tank.js ---- */
  mark(t) {                                               // welche Körper liegen in der Nähe welcher Zelle?
    const { W, H, C, gx0, gy0, X, Y } = t, N = W * H, m = t.s; if (!this.near || this.near.length !== N) { this.near = new Int32Array(N); this.head = new Int32Array(N); this.bu = new Float32Array(N); this.bv = new Float32Array(N); this.slot = new Int32Array(N); this.P = new Float32Array(N); } this.near.fill(0); this.nb = [null]; this.nn = [0];
    for (const b of this.list) if (!b.thin) { const i0 = clamp((b.x0 - m + X - gx0) / C | 0, 0, W - 1), i1 = clamp((b.x1 + m + X - gx0) / C | 0, 0, W - 1), j0 = clamp((b.y0 - m + Y - gy0) / C | 0, 0, H - 1), j1 = clamp((b.y1 + m + Y - gy0) / C | 0, 0, H - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { this.nb.push(b); this.nn.push(this.near[j * W + i]); this.near[j * W + i] = this.nb.length - 1; } }
  }
  static skin(q, u, v, far, o) {                          // Abstand eines Punkts zur Haut dieses Teils und Richtung nach außen
    if (q.r) { const dx = u - q.x, dy = v - q.y, l = Math.hypot(dx, dy) || 1; o[0] = dx / l; o[1] = dy / l; return l - q.r; }
    let d = -1e9; for (let j = 0; j < q.n; j++) { const s = (u - q.X[j]) * q.NX[j] + (v - q.Y[j]) * q.NY[j]; if (s > d) { d = s; o[0] = q.NX[j]; o[1] = q.NY[j]; if (d > far) break; } } return d;
  }
  push(t, speed) {                                        // Teilchen aus den Körpern schieben; speed: auch nicht weiter hineinströmen lassen
    const { n, x, y, vx, vy, W, H, C, gx0, gy0, X, Y } = t, k = 1 / C, near = this.near, p = t.s * .42, skin = t.s * 2.2, most = 2; if (speed) { t.mirror = 0; if (most > 2) for (const b of this.list) { const a = b.x0 - t.s * 1.5, e = b.x1 + t.s * 1.5, l = t.surface(X + (a > 4 ? a : e)) - Y, q = t.surface(X + (e < this.w - 4 ? e : a)) - Y; b.sea = [a, l, (q - l) / (e - a)]; } }
    for (let i = 0; i < n; i++) {
      if (t.sandy && t.sand[i]) continue; let z = near[clamp((y[i] - gy0) * k | 0, 0, H - 1) * W + clamp((x[i] - gx0) * k | 0, 0, W - 1)]; if (!z) continue;
      for (; z; z = this.nn[z]) {
        const b = this.nb[z]; for (let e = 0; e < b.parts.length; e++) {
          const q = b.parts[e], u = x[i] - X, v = y[i] - Y; let d = -1e9, nx = 0, ny = 0;
          if (q.r) { const dx = u - q.x, dy = v - q.y, l = Math.hypot(dx, dy) || 1; d = l - q.r; nx = dx / l; ny = dy / l; } else for (let j = 0; j < q.n; j++) { const s = (u - q.X[j]) * q.NX[j] + (v - q.Y[j]) * q.NY[j]; if (s > d) { d = s; nx = q.NX[j]; ny = q.NY[j]; if (d > (speed ? skin : p)) break; } }
          if (speed && d < skin && d > -p && n + t.mirror < t.cap) for (let l = 0; l < most && n + t.mirror < t.cap; l++) { const o = d + p + l * t.s * .9, a = x[i] - nx * o, e = y[i] - ny * o; if (l > 1 && e - Y < b.sea[1] + (a - X - b.sea[0]) * b.sea[2] + t.s) break; const m = n + t.mirror++; x[m] = a; y[m] = e; vx[m] = vy[m] = 0; t.r[m] = t.r[i]; t.ye[m] = t.ye[i]; t.b[m] = t.b[i]; t.top[m] = t.top[i]; t.age[m] = t.age[i]; t.wat[m] = t.wat[i]; t.oil[m] = t.oil[i]; t.gum[m] = t.gum[i]; t.sand[m] = 0; t.heat[m] = t.heat[i]; t.seed[m] = t.seed[i]; t.gel[m] = t.gel[i]; }      // nur fürs Bild: Punkte unter der Haut, damit das Wasser bis an den Körper reicht. In 3D sind die Körper schmaler als das Becken, da füllen sie ihn bis zur Wasserlinie aus.
          if (d >= (speed ? p + 1 : p)) continue; if (!speed) { x[i] += nx * (p - d); y[i] += ny * (p - d); continue; }
          const m = (vx[i] - b.vx + b.w * (v - b.y)) * nx + (vy[i] - b.vy - b.w * (u - b.x)) * ny; if (m < 0) { vx[i] -= nx * m; vy[i] -= ny * m; }
        }
      }
    }
  }
  rake(t, dt) {                                           // wie viel von jeder Zellkante ist verdeckt, und von wem?
    const { W, H, C, gx0, gy0, X, Y, u, v, den, wet, open, rest } = t, N = W * H, { bu, bv, head, slot, near } = this, ox = gx0 - X, oy = gy0 - Y; bu.fill(0); bv.fill(0); head.fill(0); slot.fill(0); const E = this.E = { b: [null], x: [0], y: [0], w: [0], fx: [0], fy: [0], in: [0], next: [0] }, live = this.live = this.list.filter(b => !b.thin); let at = null, base = 1;
    const cell = c => { let e = slot[c]; if (e < base) { e = slot[c] = E.b.length; E.b.push(at); E.x.push(0); E.y.push(0); E.w.push(0); E.fx.push(0); E.fy.push(0); E.in.push(0); E.next.push(head[c]); head[c] = e; } return e; };
    for (const b of live) {
      at = b; base = E.b.length; b.ux = b.vx + (b.fixed ? 0 : (this.gx + b.cx) * dt); b.uy = b.vy + (b.fixed ? 0 : (this.gy + b.cy) * dt); b.uw = b.w + b.cw * dt; b.sx = b.ux; b.sy = b.uy; b.sw = b.uw; b.fi = b.fixed ? 0 : b.im * C * C; b.fw = b.ii * C * C;
      for (const q of b.parts) {
        const lx = q.r ? q.x - q.r : Math.min(...q.X), hx = q.r ? q.x + q.r : Math.max(...q.X), ly = q.r ? q.y - q.r : Math.min(...q.Y), hy = q.r ? q.y + q.r : Math.max(...q.Y);
        for (let i = Math.max(1, Math.ceil((lx - ox) / C)); i <= Math.min(W - 1, Math.floor((hx - ox) / C)); i++) {      // senkrechte Kanten an der Linie x
          const x = ox + i * C, [a, e] = this.cut(q, x, true); if (e <= a) continue; for (let j = Math.max(0, Math.floor((a - oy) / C)); j <= Math.min(H - 1, Math.floor((e - oy) / C)); j++) { const y0 = oy + j * C, p0 = Math.max(a, y0), p1 = Math.min(e, y0 + C), c = j * W + i, k = Math.min(1 - bu[c], (p1 - p0) / C); if (k <= 0) continue; bu[c] += k; const mid = (p0 + p1) / 2, arm = k * (mid - b.y), tilt = this.gy * (mid - y0 - C / 2); let z = cell(c); E.x[z] -= k; E.w[z] += arm; E.fx[z] += k * C * (this.gx * C / 2 - tilt); z = cell(c - 1); E.x[z] += k; E.w[z] -= arm; E.fx[z] += k * C * (this.gx * C / 2 + tilt); }
        }
        for (let j = Math.max(1, Math.ceil((ly - oy) / C)); j <= Math.min(H - 1, Math.floor((hy - oy) / C)); j++) {      // waagrechte Kanten auf der Höhe y
          const y = oy + j * C, [a, e] = this.cut(q, y, false); if (e <= a) continue; for (let i = Math.max(0, Math.floor((a - ox) / C)); i <= Math.min(W - 1, Math.floor((e - ox) / C)); i++) { const x0 = ox + i * C, p0 = Math.max(a, x0), p1 = Math.min(e, x0 + C), c = j * W + i, k = Math.min(1 - bv[c], (p1 - p0) / C); if (k <= 0) continue; bv[c] += k; const mid = (p0 + p1) / 2, arm = k * (mid - b.x), tilt = this.gx * (mid - x0 - C / 2); let z = cell(c); E.y[z] -= k; E.w[z] -= arm; E.fy[z] += k * C * (this.gy * C / 2 - tilt); z = cell(c - W); E.y[z] += k; E.w[z] += arm; E.fy[z] += k * C * (this.gy * C / 2 + tilt); }
        }
        for (let i = Math.max(1, Math.floor((lx - ox) / C)); i <= Math.min(W - 2, Math.floor((hx - ox) / C)); i++) for (let e = 0; e < 3; e++) {      // wie viel Fläche jeder Zelle liegt im Körper
          const [a, d] = this.cut(q, ox + (i + (e + .5) / 3) * C, true); if (d > a) for (let j = Math.max(0, Math.floor((a - oy) / C)); j <= Math.min(H - 1, Math.floor((d - oy) / C)); j++) { const y0 = oy + j * C; E.in[cell(j * W + i)] += (Math.min(d, y0 + C) - Math.max(a, y0)) * C / 3; }
        }
      }
    }
    for (let c = W; c < N - W; c++) {
      if (!head[c]) continue; const b = E.b[head[c]]; let room = 1; for (let e = head[c]; e; e = E.next[e]) room -= E.in[e] / (C * C); if (bu[c] + bu[c + 1] + bv[c] + bv[c + W] > 3.98) wet[c] = 0; else if (!wet[c] && open[c] && den[c] > rest * this.WET * Math.max(.02, room)) wet[c] = 1;      // neben einem Körper bleibt oft kein Platz für ein ganzes Teilchen, nass ist es dort trotzdem
      if (bu[c] > .95) u[c] = b.vx - b.w * (oy + ((c / W | 0) + .5) * C - b.y); if (bv[c] > .95) v[c] = b.vy + b.w * (ox + (c % W + .5) * C - b.x);
    }
    const G = Math.hypot(this.gx, this.gy); for (let c = W; c < N - W; c++) {
      if (!head[c]) continue; let high = 0; if (wet[c] && (open[c - 1] && !wet[c - 1] || open[c + 1] && !wet[c + 1] || open[c - W] && !wet[c - W] || open[c + W] && !wet[c + W])) { let room = 1; for (let e = head[c]; e; e = E.next[e]) room -= E.in[e] / (C * C); high = clamp((den[c] / (rest * Math.max(.25, room)) - .5) * 1.33, -.67, 1); if (!high) high = 1e-6; }      // Wasserlinie über der Mitte dieser Zelle, in Zellen
      if (wet[c]) for (let e = head[c]; e; e = E.next[e]) {      // Der Druck gilt für die Mitte der Zelle, die Haut des Körpers liegt daneben: Unterschied nach dem Satz von Gauß
        const q = E.b[e], A = Math.min(E.in[e], C * C), fx = (E.fx[e] - this.gx * A) * dt, fy = (E.fy[e] - this.gy * A) * dt, at = Math.max(high, this.EDGE), full = high ? C * C * G * dt : 0, ex = E.x[e] * full, ey = E.y[e] * full, now = high ? (ex * high + fx) * ex + (ey * high + fy) * ey : 1, gx = now < 0 ? -ex * at : fx + ex * (high && high - at), gy = now < 0 ? -ey * at : fy + ey * (high && high - at), x = ox + (c % W + .5) * C - q.x, y = oy + ((c / W | 0) + .5) * C - q.y; if (!q.fixed) { q.ux += gx * q.im; q.uy += gy * q.im; } q.uw += (x * gy - y * gx) * q.ii;
      }
    }
  }
  cut(q, at, tall) {                                      // von wo bis wo geht eine Gerade durch dieses Teil?
    if (q.r) { const d = at - (tall ? q.x : q.y), k = q.r * q.r - d * d, m = tall ? q.y : q.x; if (k <= 0) return [0, 0]; const s = Math.sqrt(k); return [m - s, m + s]; }
    const A = tall ? q.X : q.Y, B = tall ? q.Y : q.X; let lo = 1e9, hi = -1e9; for (let i = 0; i < q.n; i++) { const j = i + 1 < q.n ? i + 1 : 0, a = A[i] - at, b = A[j] - at; if (a < 0 === b < 0) continue; const s = B[i] + (B[j] - B[i]) * a / (a - b); if (s < lo) lo = s; if (s > hi) hi = s; } return lo < hi ? [lo, hi] : [0, 0];
  }
  seep(t, b) {                                            // Liegt ein Körper auf dem Boden oder auf einem anderen, passt kein Teilchen darunter. Echtes Wasser sickert hinein und hebt ihn trotzdem.
    const dry = 1 - b.down * t.C / Math.max(1, b.x1 - b.x0), g = this.gy; if (dry < .25 || g < 300) return; const m = t.s * 1.5, a = b.x0 - m, e = b.x1 + m, l = a > 2 ? t.surface(t.X + a) - t.Y : 1e9, q = e < this.w - 2 ? t.surface(t.X + e) - t.Y : 1e9, L = l > 1e8 ? q : l, Q = q > 1e8 ? l : q; if (Math.min(L, Q) > 1e8) return;
    const n = 6, k = (b.x1 - b.x0) / n; let A = 0, M = 0; for (let i = 0; i < n; i++) { const x = b.x0 + (i + .5) * k, y = lerp(L, Q, (x - a) / (e - a)); for (const p of b.parts) { const [o, u] = this.cut(p, x, true), d = (u - Math.max(o, y)) * k; if (d > 0) { A += d; M += d * (x - b.x); } } }
    const F = A * g, less = F + b.ay / b.im, part = Math.min(1, dry * 1.3) * Math.min(1, b.side / Math.max(1e-6, b.flank) * 2); if (A <= 0 || less <= 0) return; b.ay -= less * part * b.im; b.aw -= M / A * less * part * b.ii;
  }
  solve(t, dt) {                                          // wie Tank.solve, nur dass der Druck auch die Körper bewegt
    const { u, v, den, wet, open, fu, fv, W, H, C, rest } = t, push = this.PUSH * C / dt, S = t.probe ? t.sum1 && t.sum1.length === W * H ? t.sum1.fill(0) : (t.sum1 = new Float32Array(W * H)) : null, { bu, bv, head, E, P } = this, { b: eb, x: ex, y: ey, w: ew, next } = E; let m = 0;
    if (!t.list || t.list.length < W * H) t.list = new Int32Array(W * H); const L = t.list, K = this.K && this.K.length === W * H ? this.K : (this.K = new Float32Array(W * H)), Z = this.Z && this.Z.length === W * H ? this.Z : (this.Z = new Float32Array(W * H));
    for (let odd = 0; odd < 2; odd++) for (let c = W; c < W * (H - 1); c++) if (wet[c] && (c % W + (c / W | 0) & 1) === odd) {
      L[m++] = c; const l = open[c - 1] * fu[c], r = open[c + 1] * fu[c + 1], o = open[c - W] * fv[c], a = open[c + W] * fv[c + W], top = l && !wet[c - 1] || r && !wet[c + 1] || o && !wet[c - W] || a && !wet[c + W], my = head[c]; let fill = 1; for (let e = my; e; e = next[e]) fill -= E.in[e] / (C * C); fill = Math.max(.25, fill);
      const g = Z[c] = top ? 1 / clamp((den[c] / (rest * fill) - .5) * 1.33, this.EDGE, 1) : 1;      // an der Wasserlinie: wie weit ist es von der Mitte der Zelle bis zur Luft? So schwimmt alles auf den Bildpunkt genau
      if (!top && !my) { K[c] = l + r + o + a; continue; } let k = l * (1 - bu[c]) * (wet[c - 1] ? 1 : g) + r * (1 - bu[c + 1]) * (wet[c + 1] ? 1 : g) + o * (1 - bv[c]) * (wet[c - W] ? 1 : g) + a * (1 - bv[c + W]) * (wet[c + W] ? 1 : g);
      for (let e = my; e; e = next[e]) { const b = eb[e]; k += b.fi * (ex[e] * ex[e] + ey[e] * ey[e]) + b.fw * ew[e] * ew[e]; } K[c] = my ? -k : k;
    }
    const press = (c, p, my) => {                         // p mehr Druck in dieser Zelle: Wasser und Körper weichen aus
      const g = Z[c], l = open[c - 1] * fu[c], r = open[c + 1] * fu[c + 1], o = open[c - W] * fv[c], a = open[c + W] * fv[c + W];
      if (!my) { if (g === 1) { u[c] -= l * p; u[c + 1] += r * p; v[c] -= o * p; v[c + W] += a * p; } else { u[c] -= l * p * (wet[c - 1] ? 1 : g); u[c + 1] += r * p * (wet[c + 1] ? 1 : g); v[c] -= o * p * (wet[c - W] ? 1 : g); v[c + W] += a * p * (wet[c + W] ? 1 : g); } return; }
      if (l && bu[c] < 1) u[c] -= p * (wet[c - 1] ? 1 : g); if (r && bu[c + 1] < 1) u[c + 1] += p * (wet[c + 1] ? 1 : g); if (o && bv[c] < 1) v[c] -= p * (wet[c - W] ? 1 : g); if (a && bv[c + W] < 1) v[c + W] += p * (wet[c + W] ? 1 : g);
      for (let e = my; e; e = next[e]) { const b = eb[e], i = p * b.fi; b.ux += ex[e] * i; b.uy += ey[e] * i; b.uw += ew[e] * p * b.fw; }
    };
    for (let c = 0; c < W * H; c++) { if (!wet[c] || !K[c]) P[c] = 0; else if (P[c] > 0) press(c, P[c] *= this.KEEP, head[c]); else P[c] = 0; }      // der Druck von eben ist fast schon richtig: damit anfangen
    const F = t.rand && t.rand.length >= W * H ? t.rand : (t.rand = new Int32Array(W * H)), D = t.need && t.need.length >= W * H ? t.need : (t.need = new Float64Array(W * H)), cut = [0, 0, 0, 0]; let full = 0, edge = 0;      // Zellen mitten im Wasser brauchen keine Fallunterscheidung, das sind die meisten
    for (let odd = 0, z = 0; odd < 2; odd++) { for (; z < m; z++) { const c = L[z]; if ((c % W + (c / W | 0) & 1) !== odd) break; const more = den[c] - rest; D[c] = more > 0 ? push * more : 0; if (K[c] === 4 && Z[c] === 1) L[full++] = c; else F[edge++] = c; } cut[odd * 2] = full; cut[odd * 2 + 1] = edge; }
    for (let turn = 0; turn < this.TURNS; turn++) for (let odd = 0; odd < 2; odd++) { for (let z = odd ? cut[0] : 0, e = cut[odd * 2]; z < e; z++) { const c = L[z], p = (D[c] - u[c + 1] + u[c] - v[c + W] + v[c]) * .4625; P[c] += p; u[c] -= p; u[c + 1] += p; v[c] -= p; v[c + W] += p; } for (let z = odd ? cut[1] : 0, last = cut[odd * 2 + 1]; z < last; z++) {
      const c = F[z], more = den[c] - rest, k = K[c];
      if (k >= 0) { if (!k) continue; const p = (D[c] - u[c + 1] + u[c] - v[c + W] + v[c]) / k * 1.85; P[c] += p; press(c, p, 0); continue; }
      if (k > -.04) continue; let d = open[c + 1] * fu[c + 1] * (1 - bu[c + 1]) * u[c + 1] - open[c - 1] * fu[c] * (1 - bu[c]) * u[c] + open[c + W] * fv[c + W] * (1 - bv[c + W]) * v[c + W] - open[c - W] * fv[c] * (1 - bv[c]) * v[c]; if (more > 0) d -= push * more;
      for (let e = head[c]; e; e = next[e]) { const b = eb[e]; d += ex[e] * b.ux + ey[e] * b.uy + ew[e] * b.uw; }
      const q = Math.max(0, P[c] + d / k * 1.7), p = q - P[c]; P[c] = q; if (p) press(c, p, head[c]);
    } }
    if (S) S.set(P);
    if (S) { const o = t.head && t.head.length === W * H ? t.head : (t.head = new Float32Array(W * H)), q = C / dt; for (let c = 0; c < W * H; c++) o[c] += (Math.max(0, S[c]) * q - o[c]) * .25; }
    for (const b of this.live) { b.ax = (b.ux - b.sx) / dt; b.ay = (b.uy - b.sy) / dt; b.aw = (b.uw - b.sw) / dt; b.wa = b.wx = b.wy = b.ws = b.down = b.side = b.flank = 0; }
    for (let c = W; c < W * (H - 1); c++) for (let e = head[c]; e; e = next[e]) { const b = eb[e], k = Math.abs(ex[e]) + Math.abs(ey[e]); if (!k) continue; b.wa += k; if (wet[c]) { b.ws += k; b.wx += k * (u[c] + u[c + 1]) / 2; b.wy += k * (v[c] + v[c + W]) / 2; } }
    for (let c = W; c < W * H; c++) for (let e = head[c]; e; e = next[e]) { const b = eb[e]; b.flank += Math.abs(ex[e]); if (wet[c]) { b.side += Math.abs(ex[e]); if (ey[e] < 0) b.down -= ey[e]; } }
    for (const b of this.live) if (!b.fixed && b.side) this.seep(t, b);
    for (const b of this.live) { b.sub = b.wa ? b.ws / b.wa : 0; if (!b.ws) continue; const k = this.DRAG * b.sub / Math.max(.35, b.dens); b.ax += (b.wx / b.ws - b.vx) * k; b.ay += (b.wy / b.ws - b.vy) * k; b.aw -= b.w * k * 1.5; }      // Reibung am Wasser: nimmt mit und beruhigt
  }
}
Object.assign(Bodies.prototype, { WET: .15, TURNS: 26, DRAG: .8, EDGE: .05, KEEP: .9, PUSH: .05 });

/* ---- Bild ---- */
const Wood = {                                            // zeichnet Körper; x-Ray: nur der Umriss, dazu Kräfte und Berührungen
  path(c, b) { c.beginPath(); for (const q of b.parts) { if (q.r) { c.moveTo(q.lx + q.r, q.ly); c.arc(q.lx, q.ly, q.r, 0, 7); } else { q.L.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } } },
  rope(c, w, j) {
    const p = [j.a ? j.a.world(...j.p) : j.p, ...j.nodes.map(b => [b.x, b.y]), j.b ? j.b.world(...j.q) : j.q], line = () => { c.beginPath(); c.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); c.lineTo(...p[p.length - 1]); c.stroke(); };
    c.save(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#4a2a0e'; c.lineWidth = 6; line(); c.strokeStyle = '#b98547'; c.lineWidth = 4.4; line(); c.beginPath(); let rest = 2;      // gedrehte Stränge: kurze schräge Striche quer übers Seil
    for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1], u = p[i][0] - x, v = p[i][1] - y, l = Math.hypot(u, v); if (l < .01) continue; const a = u / l, b = v / l; for (; rest < l; rest += 4.4) { const m = x + a * rest, n = y + b * rest; c.moveTo(m - a * 1.5 + b * 1.7, n - b * 1.5 - a * 1.7); c.lineTo(m + a * 1.5 - b * 1.7, n + b * 1.5 + a * 1.7); } rest -= l; }
    c.lineWidth = 1.5; c.strokeStyle = '#f0cf98'; c.stroke(); c.restore();
    for (const [e, q] of [[j.a, p[0]], [j.b, p[p.length - 1]]]) { c.fillStyle = e ? '#6b4320' : '#f4f0ff'; c.beginPath(); c.arc(q[0], q[1], e ? 3.6 : 6, 0, 7); c.fill(); if (!e) { c.fillStyle = '#6d59b8'; c.beginPath(); c.arc(q[0], q[1], 2.6, 0, 7); c.fill(); } }
  },
  body(c, b) {                                            // Maserung und Rundungen kommen aus stoffe.js, das Licht steht fest im Raum
    if (this.special && this.special(c, b)) return; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.lineJoin = 'round'; const n = b.id % 3, W = b.bw, H = b.bh, S = Stoff, line = (w, col) => { c.lineWidth = w; c.strokeStyle = col; c.stroke(); }, inside = fill => { c.save(); c.clip(); fill(); c.restore(); };
    if (!S.able && b.kind !== 'eis') { this.path(c, b); c.fillStyle = { stein: '#969db6', kugel: '#4a5068', ball: ['#f5304f', '#1f6cf0', '#ff9f12'][n], boot: ['#ea3640', '#2272ea', '#12a273'][n] }[b.kind] || '#d09a58'; c.fill(); S.light(c, b.a, Math.max(W || 0, H || 0, b.r || 0, b.rad || 0, b.len || 0) * .6 || 20); line(1.2, 'rgba(40, 18, 20, .75)'); c.restore(); return; }
    if (b.kind === 'kiste') {
      c.drawImage(S.crate(W, H, n, b.id % 4), -W / 2 - 1, -H / 2 - 1, W + 2, H + 2); this.path(c, b); S.light(c, b.a, Math.max(W, H) * .6); S.relief(c, b.parts[0].L || [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]], b.a, Math.max(1.6, W * .035), .75);
    } else if (b.kind === 'stein') {
      const m = Math.max(W, H) * 1.1, L = b.parts[0].L; this.path(c, b); inside(() => c.drawImage(S.stone(), (b.id * 37) % 90, (b.id * 53) % 90, Math.min(160, m * 2), Math.min(160, m * 2), -m / 2, -m / 2, m, m)); if (L) S.relief(c, L, b.a, Math.min(W, H) * .2, .42); this.path(c, b); S.light(c, b.a, m * .55, 1.15); line(1.2, 'rgba(28, 28, 48, .75)');
    } else if (b.kind === 'eis') {                       // durchsichtig: innen schimmert es hell, die Kanten brechen das Licht
      const g = c.createLinearGradient(-W * .4, -H / 2, W * .4, H / 2), L = b.parts[0].L; g.addColorStop(0, 'rgba(236, 251, 255, .78)'); g.addColorStop(.5, 'rgba(158, 220, 250, .42)'); g.addColorStop(1, 'rgba(120, 196, 246, .62)'); this.path(c, b); c.fillStyle = g; c.fill(); if (L) { S.relief(c, L, b.a, Math.min(W, H) * .13, .62, '6, 74, 150'); this.path(c, b); c.save(); c.clip(); c.lineWidth = Math.min(W, H) * .3; c.strokeStyle = 'rgba(226, 249, 255, .2)'; c.stroke(); c.restore(); } this.path(c, b); line(1.3, 'rgba(240, 252, 255, .95)');
      c.strokeStyle = 'rgba(255, 255, 255, .75)'; c.lineWidth = 1.1; c.beginPath(); const a = n - 1; c.moveTo(-W * .26, H * (.1 + .08 * a)); c.lineTo(-W * .05, -H * .02); c.lineTo(W * .08, H * .18); c.moveTo(-W * .05, -H * .02); c.lineTo(W * .12, -H * (.2 + .05 * a)); c.stroke(); c.fillStyle = 'rgba(255, 255, 255, .7)'; for (let i = 0; i < 6; i++) { const q = i * 2.4 + b.id, e = .1 + .05 * i; c.beginPath(); c.arc(Math.cos(q) * W * e, Math.sin(q) * H * e, Math.max(.6, W * (.012 + .008 * (i % 3))), 0, 7); c.fill(); } c.rotate(-b.a); c.fillStyle = 'rgba(255, 255, 255, .8)'; c.beginPath(); c.ellipse(-W * .2, -H * .24, W * .12, H * .045, -.5, 0, 7); c.fill();
    } else if (b.kind === 'ball' || b.kind === 'kugel') {
      const R = b.r, k = R * 256 / 252, on = b.kind === 'ball'; if (on) c.drawImage(S.beach(n), -k, -k, k * 2, k * 2); else { c.rotate(-b.a); c.drawImage(S.iron(), -k, -k, k * 2, k * 2); c.rotate(b.a); c.drawImage(S.rust(), -k, -k, k * 2, k * 2); } c.rotate(-b.a); c.drawImage(S.shine(), -k, -k, k * 2, k * 2); c.beginPath(); c.arc(0, 0, R - .4, 0, 7); line(.9, on ? 'rgba(52, 14, 60, .5)' : 'rgba(10, 10, 24, .7)');
    } else if (b.kind === 'brett') { S.board(c, S.wood('#efbf7f', '#a9682f'), -W / 2, -H / 2, W, H, b.id); this.path(c, b); S.light(c, b.a, H * .6, .9); if (b.parts[0].L) S.relief(c, b.parts[0].L, b.a, Math.max(1.4, H * .14), .7); this.path(c, b); line(.9, 'rgba(58, 26, 8, .75)'); for (const x of [-1, 1]) S.nail(c, x * (W / 2 - Math.min(8, W * .1)), 0, Math.max(1, Math.min(1.8, H * .12))); }
    else if (b.kind === 'boot') {
      const [o, l, r] = b.parts.map(q => q.L), ink = ['#ea3640', '#2272ea', '#12a273'][n], t = b.wall, y0 = l[0][1], y1 = Math.max(...o.map(q => q[1])), tall = y1 - y0, k = (o[0][1] - y0) / (tall || 1), hull = [l[0], l[1], [lerp(l[1][0], l[2][0], k), o[0][1]], [lerp(r[0][0], r[3][0], k), o[0][1]], r[0], r[1], r[2], l[3]], rim = () => { c.beginPath(); hull.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }; rim(); c.fillStyle = ink; c.fill();
      inside(() => { const w = b.len, band = (y, h, col) => { c.fillStyle = col; c.fillRect(-w, y, w * 2, h); }; band(y1 - tall * .3, tall * .4, 'rgba(24, 6, 40, .5)'); band(y1 - tall * .3 - 1.4, 1.4, 'rgba(255, 255, 255, .75)'); for (let i = 1; i < 5; i++) { const y = y0 + t * .55 + i * tall * .155; band(y, 1, 'rgba(20, 4, 40, .3)'); band(y + 1, .8, 'rgba(255, 255, 255, .2)'); } c.drawImage(S.wood('#f3cd92', '#b9793a'), 0, 0, Math.min(510, w * 2), 30, -w / 2, y0 - 1, w, t * .55 + 1); band(y0 + t * .55, 1.1, 'rgba(40, 10, 10, .6)'); });
      rim(); S.light(c, b.a, b.len * .42, .95); inside(() => { c.lineWidth = 3; c.strokeStyle = 'rgba(255, 246, 228, .5)'; c.beginPath(); c.moveTo(...l[3]); c.lineTo(...l[0]); c.moveTo(...hull[2]); c.lineTo(...hull[3]); c.stroke(); c.lineWidth = 4; c.strokeStyle = 'rgba(24, 6, 40, .35)'; c.beginPath(); c.moveTo(...l[3]); c.lineTo(...r[2]); c.lineTo(...r[1]); c.stroke(); }); rim(); line(1, 'rgba(36, 8, 34, .7)');
    } else if (b.kind === 'rad') {
      const R = b.rad, w = R * .11, tex = S.wood('#eab673', '#a5632b'), ring = (r, u, col) => { c.beginPath(); c.arc(0, 0, r, 0, 7); line(u, col); }; ring(R * .66, w, '#5b3010'); ring(R * .66, w - 2, '#c98a48'); ring(R * .66 + w * .2, w * .16, 'rgba(255, 232, 190, .35)'); ring(R * .66 - w * .25, w * .2, 'rgba(50, 20, 0, .3)');
      for (const q of b.parts.slice(1)) { const p = q.L, a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), h = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) * 1.25; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); inside(() => { c.translate(...p[0]); c.rotate(a); c.drawImage(tex, 20, 40, Math.min(480, l * 2 + 20), Math.min(200, h * 2), -5, -h * .1, l + 10, h); }); S.relief(c, p, b.a, 1.8, .7); c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); line(1, 'rgba(58, 26, 8, .8)'); }
      c.beginPath(); c.arc(0, 0, R * .24, 0, 7); inside(() => c.drawImage(tex, 60, 30, R, R, -R * .25, -R * .25, R * .5, R * .5)); S.light(c, b.a, R * .24); line(1.4, 'rgba(58, 26, 8, .85)'); c.rotate(-b.a); c.drawImage(S.iron(), -R * .11, -R * .11, R * .22, R * .22); c.drawImage(S.shine(), -R * .11, -R * .11, R * .22, R * .22);
    } else if (b.kind === 'wippe') { const tex = S.wood('#efc07f', '#ab6a30'), l = b.len; this.path(c, b); inside(() => c.drawImage(tex, 0, 10, 510, 240, -l / 2, -b.deep, l, l * .47)); for (const q of b.parts) S.relief(c, q.L, b.a, 1.8, .7); this.path(c, b); line(1, 'rgba(58, 26, 8, .8)'); c.translate(-b.off[0], -b.off[1]); c.rotate(-b.a); c.drawImage(S.iron(), -9, -9, 18, 18); c.drawImage(S.shine(), -9, -9, 18, 18); }
    c.restore();
  },
  shadow(c, w) { c.fillStyle = '#000'; for (const b of w.list) if (!b.thin) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); this.path(c, b); c.fill(); c.restore(); } },      // nur die Umrisse, für die Schattenkarte
  draw(c, w) { for (const j of w.joints) if (j.nodes) this.rope(c, w, j); for (const b of w.list) if (!b.thin) this.body(c, b); },
  xray(c, w, force) {                                     // gelb: wo sie sich berühren; Pfeile: so stark drückt das Wasser (hell) gegen das Gewicht (rot)
    for (const j of w.joints) if (j.nodes) this.rope(c, w, j); for (const b of w.list) if (!b.thin) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); this.path(c, b); c.fillStyle = 'rgba(255, 255, 255, .12)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ffffff'; c.stroke(); c.restore(); }
    c.fillStyle = '#ffe14a'; c.beginPath(); for (const q of w.cons) if (q.pn > 0 && !q.b.thin) { const x = q.b.x + q.rbx, y = q.b.y + q.rby; c.moveTo(x + 3, y); c.arc(x, y, 3, 0, 7); } c.fill(); if (!force) return;
    const G = Math.hypot(w.gx, w.gy) || 1, arrow = (x, y, u, v, col) => { const l = Math.hypot(u, v); if (l < 4) return; const e = Math.min(9, l * .5), a = u / l, b = v / l; c.strokeStyle = c.fillStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u - a * e, y + v - b * e); c.stroke(); c.beginPath(); c.moveTo(x + u, y + v); c.lineTo(x + u - a * e - b * e * .6, y + v - b * e + a * e * .6); c.lineTo(x + u - a * e + b * e * .6, y + v - b * e - a * e * .6); c.fill(); };
    for (const b of w.list) if (!b.thin && !b.fixed) { const k = clamp(Math.sqrt(b.m) * .9, 12, 70) / G, q = b.show = b.show || [0, 0], l = b.lift || q; for (const i of [0, 1]) q[i] += (l[i] - q[i]) * .1; const m = Math.min(1, 90 / (Math.hypot(...q) * k + 1)); arrow(b.x, b.y, w.gx * k, w.gy * k, '#ff6b7d'); arrow(b.x, b.y, q[0] * k * m, q[1] * k * m, '#7df0ff'); }
  }
};

/* =====================================================================
   STOFFE  –  Holz, Stein, Metall und Gummi für die Körper in 2D
   Die Maserung wird einmal ausgerechnet und danach nur noch aufgelegt.
   Das Licht steht dagegen fest im Raum und kommt von links oben: Dreht
   sich eine Kiste, wandert der helle Rand auf die nächste Seite.
   Die Umrisse zeichnet weiter die Leinwand selbst, darum bleibt jede
   Kante scharf, egal wie fein der Schirm ist.
   ===================================================================== */
const Stoff = {
  L: [-.504, -.864], kept: new Map(),
  rnd(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; },
  noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = this.rnd(i, j), b = this.rnd(i, j + 1); return (a + (this.rnd(i + 1, j) - a) * u) * (1 - v) + (b + (this.rnd(i + 1, j + 1) - b) * u) * v; },
  get fine() { const d = typeof view === 'object' && view.dpr || 1; return Math.min(4, Math.max(2, Math.ceil(d * 1.5))); },      // Bildpunkte je Einheit: feiner als der Schirm, dann bleibt es auch gedreht scharf
  keep(key, make) { let v = this.kept.get(key); if (!v) { if (this.kept.size > 160) this.kept.clear(); v = make(); this.kept.set(key, v); } return v; },
  /* Zeichenfläche: in einer Seite die gewohnte, im Hintergrundprogramm (Worker) die ohne Seite. Gibt es beides nicht, bleiben die Körper schlicht */
  get able() { return typeof document === 'object' && !!document || typeof OffscreenCanvas === 'function'; },
  cloth() { return typeof document === 'object' && document ? document.createElement('canvas') : new OffscreenCanvas(1, 1); },
  /* Bild aus einer Rechnung: dot(x, y, o) füllt Rot, Grün, Blau und Deckkraft */
  sheet(key, w, h, dot) { return this.keep(key, () => { const v = this.cloth(), g = v.getContext('2d'); v.width = w; v.height = h; const img = g.createImageData(w, h), d = img.data, o = [0, 0, 0, 255]; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { dot(x, y, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3]; } g.putImageData(img, 0, 0); return v; }); },

  /* ---- Holz ---- Fasern laufen nach rechts, dazu Jahresringe und ein paar Astlöcher, um die sie herumfließen */
  grain() {
    if (this.fibre) return this.fibre; const W = 512, H = 256, o = this.fibre = new Float32Array(W * H), knots = [[58, 22, 6], [171, 61, 8], [96, 101, 5], [226, 108, 6]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let u = x / 2, v = y / 2, ast = 0; for (const [a, b, r] of knots) { const p = (u - a) / (r * 3), q = (v - b) / r, e = p * p + q * q; if (e < 9) { const k = Math.exp(-e); v += (q < 0 ? 1 : -1) * k * r * .8; ast = Math.max(ast, Math.exp(-(p * p * 6 + q * q * 2.4))); } }
      const f = this.noise(u * .034, v * .62) * .46 + this.noise(u * .1 + 7, v * 1.7 + 9) * .33 + this.noise(u * .3 + 3, v * 3.9) * .21, w = this.noise(u * .011 + 3, v * .06 + 1) * 5 + v * .15, ring = .5 + .5 * Math.sin(w * 6.283); o[y * W + x] = clamp((f - .22) * 1.35 * .78 + ring * ring * .24 + ast * .75, 0, 1); } return o;
  },
  wood(a, b) { const g = this.grain(), p = channels(a), q = channels(b); return this.sheet('holz' + a + b, 512, 256, (x, y, o) => { const k = g[y * 512 + x]; for (let i = 0; i < 3; i++) o[i] = p[i] + (q[i] - p[i]) * k; }); },
  /* ein Brett aus der Tafel schneiden; up: Fasern laufen von oben nach unten */
  board(c, tex, x, y, w, h, seed, up) {
    const l = up ? h : w, b = up ? w : h, sw = Math.min(510, l * 2), sh = Math.min(120, b * 2), sx = this.rnd(seed, 3) * (511 - sw), sy = this.rnd(seed, 8) * (255 - sh); if (!up) { c.drawImage(tex, sx, sy, sw, sh, x, y, w, h); return; } c.save(); c.translate(x + w, y); c.rotate(Math.PI / 2); c.drawImage(tex, sx, sy, sw, sh, 0, 0, l, b); c.restore();
  },
  nail(c, x, y, r) { c.fillStyle = 'rgba(24, 8, 0, .55)'; c.beginPath(); c.arc(x, y, r * 1.45, 0, 7); c.fill(); c.fillStyle = '#7b7f8e'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#e8ebf4'; c.beginPath(); c.arc(x - r * .25, y - r * .3, r * .42, 0, 7); c.fill(); },
  crate(W, H, n, v) {
    const q = this.fine; return this.keep(['kiste', W.toFixed(1), H.toFixed(1), n, v, q].join(), () => {
      const s = this.cloth(), c = s.getContext('2d'), tex = this.wood(...[['#edb673', '#b06a2c'], ['#dfa262', '#9c5a24'], ['#f2c386', '#bd7836']][n]), low = this.wood(...[['#c88b4c', '#7f4719'], ['#b97b40', '#713d14'], ['#d1954f', '#8a4f1e']][n]), t = Math.max(4, W * .155), a = -W / 2, b = -H / 2; s.width = Math.ceil((W + 2) * q); s.height = Math.ceil((H + 2) * q); c.setTransform(q, 0, 0, q, (W / 2 + 1) * q, (H / 2 + 1) * q);
      c.fillStyle = '#2e1505'; c.beginPath(); c.roundRect(a, b, W, H, 2.2); c.fill(); c.save(); c.beginPath(); c.rect(a + t * .8, b + t * .8, W - t * 1.6, H - t * 1.6); c.clip();
      const k = (W - 2 * t) / 4; for (let i = 0; i < 4; i++) { this.board(c, low, a + t + i * k + .45, b + t * .8, k - .9, H - t * 1.6, i * 7 + v * 31, true); c.fillStyle = 'rgba(40, 14, 0, ' + (.16 * this.rnd(i, v + 5)).toFixed(3) + ')'; c.fillRect(a + t + i * k, b, k, H); }
      const dark = (w, path) => { c.strokeStyle = 'rgba(30, 10, 0, .13)'; for (let i = 1; i < 6; i++) { c.lineWidth = w + i * t * .16; path(); } }, rod = () => { c.beginPath(); c.moveTo(a + t, -b - t); c.lineTo(-a - t, b + t); c.stroke(); }; dark(0, () => c.strokeRect(a + t, b + t, W - 2 * t, H - 2 * t)); dark(t * .9, rod);
      c.save(); const l = Math.hypot(W - 2 * t, H - 2 * t) + t * 2; c.rotate(Math.atan2(-(H - 2 * t), W - 2 * t)); this.board(c, tex, -l / 2, -t * .46, l, t * .92, v + 50); c.fillStyle = 'rgba(255, 240, 210, .34)'; c.fillRect(-l / 2, -t * .46, l, .8); c.fillStyle = 'rgba(40, 14, 0, .5)'; c.fillRect(-l / 2, t * .46 - .9, l, .9); c.restore(); c.restore();
      for (const [x, y, w, h, up, i] of [[a, b + t, t, H - 2 * t, true, 1], [-a - t, b + t, t, H - 2 * t, true, 2], [a, b, W, t, false, 3], [a, -b - t, W, t, false, 4]]) { this.board(c, tex, x + .3, y + .3, w - .6, h - .6, i * 13 + v * 5, up); c.lineWidth = .9; c.strokeStyle = 'rgba(46, 18, 2, .8)'; c.strokeRect(x + .3, y + .3, w - .6, h - .6); c.lineWidth = .7; c.strokeStyle = 'rgba(255, 238, 205, .28)'; c.strokeRect(x + 1.1, y + 1.1, w - 2.2, h - 2.2); }
      for (const x of [-1, 1]) for (const y of [-1, 1]) { this.nail(c, x * (W / 2 - t * .5), y * (H / 2 - t * .5), Math.max(1, t * .15)); } return s; });
  },
  stone() { return this.sheet('stein', 256, 256, (x, y, o) => { const n = (a, b) => this.noise(x * a + b, y * a + b * 2), k = n(.018, 4) * .5 + n(.05, 9) * .3 + n(.13, 1) * .2, f = this.rnd(x >> 1, y >> 1), g = this.rnd(x, y + 700), crack = Math.max(0, 1 - Math.abs(n(.022, 60) - .5) * 34) * clamp((n(.014, 90) - .46) * 8, 0, 1), v = (108 + 92 * k) * (f > .93 ? 1.24 : f < .1 ? .74 : 1) * (.94 + .12 * g) * (1 - .55 * crack); o[0] = v * .97; o[1] = v; o[2] = v * 1.1; }); },

  /* ---- Kugeln ---- je Bildpunkt gerechnet: n zeigt aus der Kugel heraus */
  ball(key, dot) { const R = 126; return this.sheet(key, 256, 256, (x, y, o) => { const a = (x - 127.5) / R, b = (y - 127.5) / R, d = Math.hypot(a, b); if (d >= 1 + 1 / R) { o[3] = 0; return; } const e = d > .9995 ? .9995 / d : 1, nx = a * e, ny = b * e; o[3] = 255; dot(nx, ny, Math.sqrt(1 - nx * nx - ny * ny), o); o[3] *= clamp((1 - d) * R + .5, 0, 1); }); },
  lamp(x, y, z) { const X = 2 * z * x, Y = 2 * z * y, s = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return s(-.78, -.66, X) * s(-.3, -.42, X) * s(-.93, -.8, Y) * s(.2, 0, Y); },      // Fenster, das sich spiegelt
  shine() { return this.ball('glanz', (x, y, z, o) => { const d = Math.max(0, -.395 * x - .677 * y + .621 * z), rim = (1 - z) ** 3, s = .34 + .82 * d + .14 * Math.max(0, y) * (1 - z), k = clamp(1 - s, 0, 1) * .8, w = clamp(Math.max(0, s - 1) * .5 + .82 * this.lamp(x, y, z) + rim * .34 * clamp(.4 - y, 0, 1), 0, 1), a = 1 - (1 - k) * (1 - w); o[0] = o[1] = o[2] = a ? 255 * w / a : 0; if (w < .02) o[2] = 34; o[3] = a * 255; }); },      // Licht und Schatten eines Balls, zum Darüberlegen
  beach(n) { const ink = channels(['#f5304f', '#1f6cf0', '#ff9f12'][n]); return this.ball('ball' + n, (x, y, z, o) => { const h = y * .82 + z * .57, v = y * -.57 + z * .82, a = Math.atan2(x, h) / 1.0472 + 6, f = a - Math.floor(a), r = Math.hypot(x, h), cap = clamp((.3 - r) * 60 + .5, 0, 1), e = Math.min(f, 1 - f) * r * 1.05, side = clamp((e) * 60, 0, 1), on = Math.floor(a) % 2 ? 1 : 0, k = v > 0 ? Math.max(cap, on ? .5 + .5 * side : .5 - .5 * side) : on, seam = 1 - .2 * Math.max(0, 1 - e * 32) * (1 - cap); for (let i = 0; i < 3; i++) o[i] = (248 + (ink[i] - 248) * k) * seam; }); },
  iron() { return this.ball('eisen', (x, y, z, o) => { const m = .05 * (this.noise(x * 9 + 20, y * 9 + 20) - .5), X = 2 * z * (x + m), Y = 2 * z * (y + m), Z = 2 * z * z - 1, up = clamp(-Y * 1.1 + .1, 0, 1), sky = [70 + 150 * up, 92 + 142 * up, 140 + 112 * up], low = clamp(Y * 1.6, 0, 1), k = clamp((Y + .06) * 9, 0, 1), d = Math.max(0, -.395 * x - .677 * y + .621 * z), rim = (1 - z) ** 4; for (let i = 0; i < 3; i++) { const g = [44, 42, 58][i] + low * [34, 28, 30][i]; let v = (sky[i] + (g - sky[i]) * k) * (.56 + .5 * d) * (.9 + .1 * Z); o[i] = v + (235 - v) * rim * .35; } }); },
  rust() { return this.ball('rost', (x, y, z, o) => { const k = this.noise(x * 5 + 30, y * 5 + 30) * .6 + this.noise(x * 17 + 9, y * 17 + 9) * .4; o[0] = 96; o[1] = 58; o[2] = 40; o[3] = 130 * clamp((k - .56) * 6, 0, 1) * z; }); },

  /* ---- Licht auf Kanten ---- Umriss P in den Maßen des Körpers, a: seine Drehung, d: Breite der gebrochenen Kante */
  relief(c, P, a, d, k, dark = '20, 6, 34') {
    let x = 0, y = 0; const n = P.length; for (const p of P) { x += p[0] / n; y += p[1] / n; } const inn = P.map(p => { const u = x - p[0], v = y - p[1], l = Math.hypot(u, v) || 1, e = Math.min(.5, d * 1.35 / l); return [p[0] + u * e, p[1] + v * e]; }), C = Math.cos(a), S = Math.sin(a);
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; let u = q[1] - p[1], v = p[0] - q[0]; const l = Math.hypot(u, v) || 1; if (u * (p[0] - x) + v * (p[1] - y) < 0) { u = -u; v = -v; } const s = ((u * C - v * S) * this.L[0] + (u * S + v * C) * this.L[1]) / l; c.fillStyle = s > 0 ? 'rgba(255, 247, 228, ' + (s * k).toFixed(3) + ')' : 'rgba(' + dark + ', ' + (-s * k * 1.15).toFixed(3) + ')'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(...inn[(i + 1) % n]); c.lineTo(...inn[i]); c.closePath(); c.fill(); }
  },
  /* oben links heller, unten rechts dunkler; füllt den Umriss, der gerade offen ist */
  light(c, a, R, k = 1) { const C = Math.cos(a), S = Math.sin(a), [x, y] = this.L, u = (x * C + y * S) * R, v = (-x * S + y * C) * R, g = c.createLinearGradient(u, v, -u, -v); g.addColorStop(0, 'rgba(255, 250, 235, ' + .24 * k + ')'); g.addColorStop(.42, 'rgba(255, 250, 235, 0)'); g.addColorStop(.5, 'rgba(22, 8, 50, 0)'); g.addColorStop(1, 'rgba(22, 8, 50, ' + .42 * k + ')'); c.fillStyle = g; c.fill(); },

  /* Eine kleine Karte mit allem, was Schatten wirft: die Körper und line, eine Liste aus [Punkte, Breite] */
  card(host, w, h, crew, line) {
    const q = .2, v = host.dark || (host.dark = this.cloth()), W = Math.ceil(w * q), H = Math.ceil(h * q), g = v.getContext('2d'); if (v.width !== W || v.height !== H) { v.width = W; v.height = H; } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(W / w, 0, 0, H / h, 0, 0); Wood.shadow(g, crew); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000';
    for (const j of crew.tank && crew.tank.jells || []) if (j.skin) { g.beginPath(); j.skin.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.fill(); } for (const [p, b] of line) { g.lineWidth = b; g.beginPath(); p.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.stroke(); } return { wall: this.tiles(w, h), shade: v };
  },
  back(c, host, w, h, crew, line) { if (!this.able) return null; const s = this.card(host, w, h, crew, line); c.drawImage(s.wall, 0, 0, w, h); c.save(); c.imageSmoothingEnabled = true; for (const [x, y, a] of [[7, 12, .2], [10, 17, .13], [13, 21, .08]]) { c.globalAlpha = a; c.drawImage(s.shade, x, y, w, h); } c.restore(); return s; },

  /* ---- Rückwand ---- helle Fliesen, von links oben beleuchtet. So sieht man Schatten und Licht im Wasser */
  tiles(w, h) {
    const q = Math.min(2, (typeof view === 'object' && view.dpr) || 1, Math.sqrt(4e6 / (w * h))); return this.keep(['wand', w, h, q.toFixed(3)].join(), () => {
      for (const k of this.kept.keys()) if (k.startsWith('wand')) this.kept.delete(k); const v = this.cloth(), c = v.getContext('2d'); v.width = Math.round(w * q); v.height = Math.round(h * q); c.setTransform(v.width / w, 0, 0, v.height / h, 0, 0); let g = c.createLinearGradient(0, 0, w * .25, h); g.addColorStop(0, '#8ea9cf'); g.addColorStop(.5, '#6079ae'); g.addColorStop(1, '#3d4f88'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const nx = Math.max(4, Math.round(w / clamp(w / 20, 34, 62))), T = w / nx, ny = Math.ceil(h / T), top = h - ny * T; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * T, y = top + j * T, r = this.rnd(i, j + 40); c.fillStyle = r < .5 ? 'rgba(18, 22, 74, ' + (.13 * (1 - 2 * r)).toFixed(3) + ')' : 'rgba(225, 240, 255, ' + (.12 * (2 * r - 1)).toFixed(3) + ')'; c.fillRect(x, y, T, T); g = c.createLinearGradient(x, y, x + T * .6, y + T); g.addColorStop(0, 'rgba(255, 255, 255, .09)'); g.addColorStop(.5, 'rgba(255, 255, 255, 0)'); g.addColorStop(1, 'rgba(14, 14, 60, .1)'); c.fillStyle = g; c.fillRect(x, y, T, T); }
      const line = (dx, dy, wide, col) => { c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); for (let i = 1; i < nx; i++) { c.moveTo(i * T + dx, 0); c.lineTo(i * T + dx, h); } for (let j = 0; j < ny; j++) { const y = top + j * T + dy; if (y > 0) { c.moveTo(0, y); c.lineTo(w, y); } } c.stroke(); }; line(1.3, 1.3, 1, 'rgba(235, 244, 255, .26)'); line(0, 0, 1.6, 'rgba(28, 34, 92, .5)');
      const m = Math.max(w, h); g = c.createRadialGradient(w * .3, -h * .1, m * .08, w * .45, h * .3, m * .95); g.addColorStop(0, 'rgba(255, 250, 230, .22)'); g.addColorStop(.4, 'rgba(90, 100, 170, 0)'); g.addColorStop(1, 'rgba(8, 6, 44, .55)'); c.fillStyle = g; c.fillRect(0, 0, w, h); return v; });
  }
};

/* =====================================================================
   WÄRME  –  Eis schmilzt, Wasser kocht, Lava wird zu Stein, dazu Luftblasen
   Jedes Teilchen hat eine Temperatur in Grad. Über das Gitter gleicht sie
   sich mit den Nachbarn aus. Daraus folgt alles Weitere:
   Eis      ein Körper (bodies.js). Warmes Wasser nimmt ihm Fläche weg, sie
            läuft als kaltes Wasser davon.
   Dampf    Wasser über 100 Grad sammelt weiter Wärme und verdampft dann.
            Tief unten wird es eine Blase, oben eine Wolke. Kühlt die Wolke
            ab, tropft es zurück: Kein Teilchen geht verloren.
   Lava     fließt zäh, je kälter, desto zäher. Unter 680 Grad wird sie
            dort zu Stein, wo sie Halt hat. Stein ist fest wie eine Wand.
   Blasen   zählen im Druckgitter als voll, wiegen aber nichts. Der Auftrieb
            kommt allein daher, wie bei den Körpern.
   Ohne Wärme und Blasen (heats ist 0) rechnet hier nichts.
   ===================================================================== */
const LAVA = Object.assign([.2, .5, .9], { wat: 0, oil: 0, gum: 5, heat: 1100 }), GAS = Object.assign([0, 0, 0], { air: true }), ROOM = 20;
MATTER.eis = { name: 'Eis', dens: .9, mu: .06, hop: .05 };
Object.assign(Tank.prototype, {
  airs: [], mist: [], rocks: [], stoves: [], heats: 0,    // Blasen, Dampf, Stein, Herdplatten; ab dem ersten Gebrauch gehören sie dem Becken selbst
  SPREAD: 4.5, BOIL: 160, HARD: 680, PUFF: 3.5, MISTS: 420, AIRS: 70, ROCKS: 3600,      // wie schnell Wärme wandert; so viel braucht Verdampfen; ab hier wird Lava fest; so viel mehr Platz braucht Dampf

  thaw() { if (!Object.hasOwn(this, 'mist')) { this.airs = []; this.mist = []; this.rocks = []; this.dew = {}; } this.heats = 1; this.calm = 0; },
  cool() { this.heats = 0; if (Object.hasOwn(this, 'mist')) { this.airs = []; this.mist = []; this.rocks = []; this.dew = {}; this.bake = 0; } this.stoves = []; },
  visc(i) { return this.gum[i] > 1.5 ? clamp(1 - (this.heat[i] - 640) / 260 * .7, .3, 1) : 1; },      // Lava: heiß fließt sie leichter
  cellAt(x, y) { return clamp((y - this.gy0) / this.C | 0, 0, this.H - 1) * this.W + clamp((x - this.gx0) / this.C | 0, 0, this.W - 1); },
  depth(x, y) { const c = this.cellAt(x, y), { W, den, rest } = this; let k = 0; for (let z = c; z > W && k < 4 && den[z] > rest * .5; z -= W) k++; return k; },      // wie viele nasse Zellen darüber sind, höchstens 4
  gapAt(x, y) { const L = this.land; let d = Math.min(x - this.X, this.X + this.w - x, this.Y + this.h - y); if (L && L.busy) d = Math.min(d, L.d[clamp(Math.round((y - this.Y) / L.G), 0, L.H - 1) * L.W + clamp(Math.round((x - this.X) / L.G), 0, L.W - 1)]); return d; },      // Abstand zum nächsten Festen

  /* ---- ein Schritt Wärme, nach step() ---- */
  warmth(dt) {
    if (!this.heats) return; const { n, x, y, heat, gum, oil, sand, W, H, C, gx0, gy0, den, rest, open, s } = this, N = W * H, k = 1 / C, own = a => a && a.length === N ? a.fill(0) : new Float32Array(N), A = this.hA = own(this.hA), B = this.hB = own(this.hB), T = this.hT && this.hT.length === N ? this.hT : (this.hT = new Float32Array(N).fill(ROOM)), crew = this.crew; let hot = 0, ice = false;
    for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ia = a | 0, ib = b | 0, p = a - ia, q = b - ib, c = ib * W + ia, h = gum[i] || oil[i] || sand[i] ? heat[i] : Math.min(100, heat[i]), w0 = (1 - p) * (1 - q), w1 = p * (1 - q), w2 = (1 - p) * q, w3 = p * q;
      A[c] += h * w0; B[c] += w0; A[c + 1] += h * w1; B[c + 1] += w1; A[c + W] += h * w2; B[c + W] += w2; A[c + W + 1] += h * w3; B[c + W + 1] += w3;
    }
    if (crew) for (const b of crew.list) if (b.kind === 'eis') { ice = true; this.melt1(b, T, dt); for (const [u, v] of b.spots) { const [p, q] = b.world(u, v), c = this.cellAt(p + this.X, q + this.Y); B[c] += .7; } }      // 0 Grad: kühlt das Wasser daneben
    for (let c = 0; c < N; c++) T[c] = B[c] > .05 ? A[c] / B[c] : ROOM;
    const near = 1 - Math.exp(-dt * this.SPREAD), L = this.land, dead = []; let fixed = 0;
    for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ia = a | 0, ib = b | 0, p = a - ia, q = b - ib, c = ib * W + ia; const w0 = (1 - p) * (1 - q) * (B[c] > .05), w1 = p * (1 - q) * (B[c + 1] > .05), w2 = (1 - p) * q * (B[c + W] > .05), w3 = p * q * (B[c + W + 1] > .05), w = w0 + w1 + w2 + w3, S = w ? (T[c] * w0 + T[c + 1] * w1 + T[c + W] * w2 + T[c + W + 1] * w3) / w : heat[i];
      const stiff = gum[i] || oil[i] || sand[i], me = stiff ? heat[i] : Math.min(100, heat[i]); let h = heat[i] + (S - me) * near; const m = this.cellAt(x[i], y[i]), air = den[m - W > 0 ? m - W : m] < rest * .4 || den[m] < rest * .5, lava = gum[i] > 1.5;
      if (lava) { const d = this.gapAt(x[i], y[i]); h -= (h - ROOM) * dt * ((air ? .05 : .006) + (d < s * 1.4 ? .05 : 0)); if (h < this.HARD && d < s * 1.35 && fixed < 40 && this.rocks.length < this.ROCKS) { dead.push(i); fixed++; heat[i] = h; continue; } }
      else { if (air) h -= (h - ROOM) * dt * .012; if (!stiff && h > 100) h -= (h - 100) * dt * .07; }
      for (const o of this.stoves) if (o.on && x[i] > o.x0 && x[i] < o.x1 && y[i] > o.y - s * 2.4 && y[i] < o.y + s) h += o.power * dt;
      heat[i] = h; const off = Math.abs(h - ROOM); if (off > hot) hot = off;
      if (!stiff && h > 100 + this.BOIL && dead.length < 60) dead.push(i);
    }
    for (let z = dead.length - 1; z >= 0; z--) { const i = dead[z]; if (gum[i]) this.rock(x[i], y[i], heat[i]); else this.steam(x[i], y[i], 1); this.drop(i); this.calm = 0; }
    this.rise(dt); this.fog(dt); for (const q of this.rocks) if (q.T > 60) q.T -= q.T * dt * .3; if (hot > 4 && n) this.fresh = true;
    if (hot < 2 && !ice && !this.airs.length && !this.mist.length && !this.stoves.some(o => o.on)) this.heats = 0;
  },

  /* ---- Stein ---- */
  rock(x, y, T) { this.rocks.push({ x, y, T, k: Math.random() }); this.block(x - this.X, y - this.Y, x - this.X, y - this.Y, this.s * .52); this.bake = 1; },
  relay() { for (const q of this.rocks) this.block(q.x - this.X, q.y - this.Y, q.x - this.X, q.y - this.Y, this.s * .52); this.bake = 1; },      // nach ground() steht der Stein wieder da

  /* ---- Eis ---- */
  melt1(b, T, dt) {
    let Q = 0; const l = b.spots, step = b.ring / l.length; for (const [u, v] of l) { const [p, q] = b.world(u, v), c = this.cellAt(p + this.X, q + this.Y), wet = this.den[c] > this.rest * .3; Q += wet ? Math.max(0, T[c]) : ROOM * .12; }
    const lost = Math.min(b.area * .2, Q * step * dt * .16); b.melt = (b.melt || 0) + lost; const area = b.area - lost; if (area < 90) { this.crew.drop(b); b.melt += area; } else b.shrink(Math.sqrt(area / b.area));
    while (b.melt > this.area) { b.melt -= this.area; const low = l[Math.random() * l.length | 0], [p, q] = b.world(low[0] * 1.06, low[1] * 1.06); this.add1(p + this.X, q + this.Y, b.vx, b.vy, Object.assign([0, 0, 0], { wat: 1, heat: 1 })); }
  },

  /* ---- Dampf und Blasen ---- */
  steam(x, y, w) {
    if (this.depth(x, y) > 2) { const a = this.area * this.PUFF; for (const b of this.airs) if (Math.hypot(b.x - x, b.y - y) < b.r + this.s * 2 && b.r < 30) { b.a += a; b.w += w; b.r = Math.sqrt(b.a / Math.PI); return; } if (this.airs.length < this.AIRS) { this.bubble(x, y, a, w); return; } }
    if (this.mist.length < this.MISTS) this.mist.push({ x, y, vx: rand(-14, 14), vy: rand(-80, -40), t: 0, life: rand(4, 7), k: Math.random(), w }); else for (let i = 0; i < w; i++) this.rain(x);
  },
  bubble(x, y, a, w = 0) { this.thaw(); this.airs.push({ x, y, a, w, r: Math.sqrt(a / Math.PI), vx: 0, vy: -20, k: Math.random() * 6, out: 0 }); },
  hollow() {                                              // vor dem Druck: Eine Blase füllt ihre Zellen, hat dort aber kein Gewicht
    const { W, H, C, gx0, gy0, u, v, wu, wv, den, wet, open, rest } = this;
    for (const b of this.airs) { b.cells = []; const R = b.r + C * .2, i0 = Math.max(1, (b.x - R - gx0) / C | 0), i1 = Math.min(W - 2, (b.x + R - gx0) / C | 0), j0 = Math.max(1, (b.y - R - gy0) / C | 0), j1 = Math.min(H - 2, (b.y + R - gy0) / C | 0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * W + i, d = Math.hypot(gx0 + (i + .5) * C - b.x, gy0 + (j + .5) * C - b.y); if (d > R || !open[c]) continue; wet[c] = 1; if (den[c] < rest) den[c] = rest; b.cells.push(c); const k = clamp(1.3 - d / R, 0, 1); u[c] += (b.vx - u[c]) * k; u[c + 1] += (b.vx - u[c + 1]) * k; v[c] += (b.vy - v[c]) * k; v[c + W] += (b.vy - v[c + W]) * k; } }
  },
  rise(dt) {
    const { airs, W, H, C, gx0, gy0, u, v, x, y, vx, vy, first, ids, s, hT, den, rest, syr } = this, G = Math.hypot(this.gx, this.gy) || 1; if (!airs.length) return; this.calm = 0;
    for (const b of airs) {
      let a = 0, e = 0; for (const c of b.cells || []) { a += (u[c] + u[c + 1]) / 2; e += (v[c] + v[c + W]) / 2; } const m = b.cells && b.cells.length, c = this.cellAt(b.x, b.y), thick = this.gooey && syr ? clamp(syr[c] * 1.5, 0, 1) : 0, top = 1.25 * Math.sqrt(G * b.r) * (1 - .86 * thick), k = Math.min(1, dt * 9), lift = -this.gy / G * top, side = -this.gx / G * top;
      b.vx += ((m ? a / m : b.vx) * .4 + side + Math.sin(this.time * 7 + b.k) * top * .22 - b.vx) * k; b.vy += ((m ? e / m : 0) * .4 + lift - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt; b.x = clamp(b.x, this.X + b.r, this.X + this.w - b.r); b.y = clamp(b.y, this.Y + b.r, this.Y + this.h - b.r);
      const L = this.land; if (L && L.busy) { const d = this.gapAt(b.x, b.y); if (d < b.r) { const e = this.gapAt(b.x + 4, b.y) - this.gapAt(b.x - 4, b.y), f = this.gapAt(b.x, b.y + 4) - this.gapAt(b.x, b.y - 4), l = Math.hypot(e, f) || 1; b.x += e / l * Math.min(3, b.r - d); b.y += f / l * Math.min(3, b.r - d); } }      // an Wänden entlang
      if (b.w && hT && b.r < 34) { const cold = Math.max(0, 92 - hT[c]); b.cold = (b.cold || 0) + cold * dt * .05 * b.r; while (b.cold > 1 && b.w > 0) { b.cold -= 1; b.w--; b.a -= this.area * this.PUFF; const h = Object.assign([0, 0, 0], { wat: 1, heat: 98 }); this.add1(b.x + rand(-2, 2), b.y + rand(-2, 2), b.vx, b.vy, h); } if (b.a < this.area) { b.gone = 1; for (; b.w > 0; b.w--) this.add1(b.x, b.y, 0, 0, Object.assign([0, 0, 0], { wat: 1, heat: 98 })); } b.r = Math.sqrt(Math.max(1, b.a) / Math.PI); }      // in kaltem Wasser fällt eine Dampfblase wieder zusammen
      const R = b.r + s * .45, far = b.r * 1.7 + s, i0 = clamp((b.x - far - gx0) / C | 0, 0, W - 1), i1 = clamp((b.x + far - gx0) / C | 0, 0, W - 1), j0 = clamp((b.y - far - gy0) / C | 0, 0, H - 1), j1 = clamp((b.y + far - gy0) / C | 0, 0, H - 1);
      for (let j = j0; j <= j1; j++) for (let z = first[j * W + i0], e = first[j * W + i1 + 1]; z < e; z++) { const i = ids[z]; if (i >= this.n) continue; const dx = x[i] - b.x, dy = y[i] - b.y, d = Math.hypot(dx, dy) || 1; if (d > far) continue; if (d < R) { const p = Math.min(R - d, 3); x[i] += dx / d * p; y[i] += dy / d * p; const q = (vx[i] - b.vx) * dx / d + (vy[i] - b.vy) * dy / d; if (q < 0) { vx[i] -= dx / d * q; vy[i] -= dy / d * q; } } const f = .05 * (1 - d / far); vx[i] += (b.vx - vx[i]) * f; vy[i] += (b.vy - vy[i]) * f; }
      const up = this.cellAt(b.x - this.gx / G * (b.r + C * .7), b.y - this.gy / G * (b.r + C * .7)); if (den[up] < rest * .35 || b.y < this.Y + b.r + 1) b.out += dt; else b.out = 0;
      if (b.out > .05) { b.gone = 1; this.pop = Math.max(this.pop || 0, b.r); for (; b.w > 0; b.w--) this.steam(b.x + rand(-b.r, b.r), b.y - b.r, 1); const n = Math.min(6, b.r / 3 | 0); for (let q = 0; q < n; q++) { const i = this.near(b.x + rand(-b.r, b.r) * 1.2, b.y - b.r); if (i >= 0) { vy[i] = -rand(80, 200) * Math.min(1.4, b.r / 11); vx[i] += rand(-50, 50); } } }
    }
    for (let i = 0; i < airs.length; i++) for (let j = i + 1; j < airs.length; j++) { const a = airs[i], b = airs[j]; if (a.gone || b.gone || a.a + b.a > 3600) continue; if (Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * .92) { const m = a.a + b.a, k = b.a / m; for (const q of ['x', 'y', 'vx', 'vy']) a[q] += (b[q] - a[q]) * k; a.a = m; a.w += b.w; a.r = Math.sqrt(m / Math.PI); a.out = 0; b.gone = 1; } }      // zwei werden eine
    if (airs.some(b => b.gone)) this.airs = airs.filter(b => !b.gone);
  },
  near(px, py) { const { W, H, C, first, ids } = this, i = clamp((px - this.gx0) / C | 0, 0, W - 1), j = clamp((py - this.gy0) / C | 0, 0, H - 1), c = j * W + i, a = first[c], e = first[c + 1]; if (e <= a) return -1; const q = ids[a + (Math.random() * (e - a) | 0)]; return q < this.n ? q : -1; },
  fog(dt) {                                               // Wolken steigen, breiten sich unter der Decke aus und tropfen zurück
    const t = this.time, G = Math.hypot(this.gx, this.gy) || 1, ux = -this.gx / G, uy = -this.gy / G, l = this.mist;
    for (const q of l) {
      q.t += dt; const e = q.t / q.life, lift = 95 * (1 - .75 * e), a = Math.sin(q.y * .021 + t * .9 + q.k * 6) * 26 + Math.sin(q.x * .013 - t * .6) * 16; q.vx += (ux * lift + a - q.vx) * dt * 1.6; q.vy += (uy * lift - q.vy) * dt * 1.6; q.x += q.vx * dt; q.y += q.vy * dt; const m = 10;
      if (q.y < this.Y + m) { q.y = this.Y + m; q.vy = 0; q.vx += Math.sign(q.vx || q.k - .5) * 60 * dt; } if (q.x < this.X + m) { q.x = this.X + m; q.vx = 12; } if (q.x > this.X + this.w - m) { q.x = this.X + this.w - m; q.vx = -12; }
      if (this.land && this.land.busy && this.gapAt(q.x, q.y) < 4) { q.vy = Math.max(q.vy, 0); q.vx += (q.k - .5) * 300 * dt; q.y += 1; }
    }
    if (l.some(q => q.t > q.life)) this.mist = l.filter(q => { if (q.t <= q.life) return true; for (let i = 0; i < q.w; i++) this.rain(q.x); return false; });
  },
  rain(x) { const d = this.dew, m = 46, k = Math.floor((x - this.X) / m); d[k] = (d[k] || 0) + 1; if (d[k] < 5) return; d[k] = 0; const a = clamp(this.X + (k + rand(.2, .8)) * m, this.X + 12, this.X + this.w - 12), s = this.s * .8, warm = Object.assign([0, 0, 0], { wat: 1, heat: 45 }); for (const [p, q] of [[0, 0], [-1, .5], [1, .5], [-.5, 1.4], [.5, 1.4]]) this.add1(a + p * s, this.Y + 6 + q * s, 0, 20, warm); },

  /* ---- Bild: Stein unter dem Wasser, Glut, Blasen und Dampf darüber ---- */
  crag(c) {
    const l = this.rocks; if (!l.length) return; const s = this.s, key = l.length, now = performance.now(), q = 1.5; let v = this.cragged;
    if (!v || this.bake && now - (this.baked || 0) > 220 || v.key !== key && now - (this.baked || 0) > 220) {
      v = this.cragged = v || document.createElement('canvas'); this.bake = 0; this.baked = now; v.key = key; v.width = Math.ceil(this.w * q); v.height = Math.ceil(this.h * q); const g = v.getContext('2d'); g.setTransform(q, 0, 0, q, -this.X * q, -this.Y * q);
      const all = (r, dx, dy, col, f) => { g.fillStyle = col; g.beginPath(); for (const p of l) if (!f || f(p)) { g.moveTo(p.x + dx + r, p.y + dy); g.arc(p.x + dx, p.y + dy, r * (.86 + .3 * p.k), 0, 7); } g.fill(); };
      const chip = (r, col, f) => { g.fillStyle = col; g.beginPath(); for (const p of l) if (f(p.k)) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + p.k * 90, e = r * (.7 + .5 * Math.abs(Math.sin(p.k * 700 + i * 2.1))); g[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * e, p.y + Math.sin(a) * e); } g.closePath(); } g.fill(); };      // eckige Flächen statt einzelner Kugeln
      all(s * 1, 0, 0, '#17111f'); all(s * .84, 0, -.6, '#5b5064'); g.globalCompositeOperation = 'source-atop'; all(s * 1.02, .5, 2.2, '#3a3143'); chip(s * 1.9, 'rgba(94, 82, 104, .5)', k => k > .84); chip(s * 1.6, 'rgba(28, 21, 38, .5)', k => k < .13); chip(s * .8, 'rgba(126, 112, 136, .45)', k => k > .5 && k < .56); g.globalCompositeOperation = 'source-over';
    }
    c.drawImage(v, this.X, this.Y, this.w, this.h); c.save(); c.globalCompositeOperation = 'lighter'; for (const p of l) if (p.T > 130) { const k = clamp((p.T - 130) / 480, 0, 1); c.fillStyle = 'rgba(255, ' + (40 + 80 * k | 0) + ', 10, ' + (k * k * .85).toFixed(2) + ')'; c.beginPath(); c.arc(p.x, p.y, s * .8, 0, 7); c.fill(); } c.restore();
  },
  glow(c, f = 1) {                                               // Schein um die Lava
    const { hT, hB, W, H, C, gx0, gy0 } = this; if (!hT || !this.gooey || !this.heats) return; const v = this.soft1 = this.soft1 || Tank.sprite([[0, 'rgba(255, 120, 20, 1)'], [.4, 'rgba(255, 70, 10, .35)'], [1, 'rgba(255, 40, 0, 0)']]), m = 4; c.save(); c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < H; j += m) for (let i = 0; i < W; i += m) { let a = 0; for (let q = j; q < Math.min(H, j + m); q++) for (let p = i; p < Math.min(W, i + m); p++) { const z = q * W + p; if (hB[z] > .5 && hT[z] > 500) a += hT[z] - 500; } if (a < 200) continue; c.globalAlpha = f * Math.min(.3, a / m / m / 1500); const r = C * m * 2.6; c.drawImage(v, gx0 + (i + m / 2) * C - r, gy0 + (j + m / 2) * C - r, r * 2, r * 2); } c.restore();
  },
  haze(c) {
    for (const b of this.airs) { const r = b.r, sq = clamp(Math.abs(b.vy) / 900, 0, .16); c.save(); c.translate(b.x, b.y); c.scale(1 + sq, 1 - sq); c.fillStyle = 'rgba(190, 225, 255, .16)'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.lineWidth = Math.max(1, r * .09); c.strokeStyle = 'rgba(225, 243, 255, .6)'; c.stroke(); c.strokeStyle = 'rgba(255, 255, 255, .95)'; c.lineCap = 'round'; c.lineWidth = Math.max(1.1, r * .14); c.beginPath(); c.arc(0, 0, r * .68, 3.5, 4.6); c.stroke(); c.restore(); }
    if (!this.mist.length) return; const v = this.soft2 = this.soft2 || Tank.sprite([[0, 'rgba(238, 244, 255, .9)'], [.45, 'rgba(225, 235, 255, .42)'], [1, 'rgba(210, 225, 255, 0)']]);
    for (const q of this.mist) { const e = q.t / q.life, r = 13 + 30 * Math.min(1, e * 1.6) + 10 * q.k; c.globalAlpha = .34 * Math.min(1, q.t * 3) * (1 - e * e); c.drawImage(v, q.x - r, q.y - r, r * 2, r * 2); } c.globalAlpha = 1;
  }
});
Tank.sprite = stops => { const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [a, col] of stops) k.addColorStop(a, col); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return v; };

Body.prototype.shrink = function (k) {                    // alles wird um diesen Faktor kleiner
  for (const q of this.parts) if (q.r) { q.r *= k; q.lx *= k; q.ly *= k; } else for (const v of q.L) { v[0] *= k; v[1] *= k; }
  this.bw *= k; this.bh *= k; this.ring *= k; this.far *= k; this.area *= k * k; this.m *= k * k; this.I *= k ** 4; this.im = 1 / this.m; this.ii = 1 / this.I; this.edge = null; this.place();
};
Bodies.prototype.ice = function (x, y, s, o) { const a = s / 2, e = s * .16, p = [[-a + e, -a], [a - e, -a], [a, -a + e], [a, a - e], [a - e, a], [-a + e, a], [-a, a - e], [-a, -a + e]]; return this.add(new Body('eis', x, y, [{ p }], { bw: s, bh: s, ring: s * 3.6, melt: 0, ...o })); };

/* =====================================================================
   WACKELPUDDING  –  weiche Körper aus denselben Teilchen wie das Wasser
   Jedes Teilchen merkt sich seinen Platz in der Form (qx, qy). In jedem
   Schritt wird gesucht, wie die Form gerade liegt und gedreht ist, und jedes
   Teilchen wird sanft an seinen Platz gezogen. Auftrieb, Druck, Stöße und
   Gewicht muss hier niemand rechnen, das macht der Tank wie für Wasser.
   Wird er zu heiß oder fehlt zu viel, wird Saft daraus.
   ===================================================================== */
const MOLDS = {                                           // Formen, etwa 1 breit und hoch, y nach unten
  pudding: () => Mold.even(Mold.cut([[-.3, -.4], [.3, -.4], [.5, .38], [-.5, .38]], 3)),
  stern: () => Mold.even(Mold.cut(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? .31 : .6; return [Math.sin(a) * r, -Math.cos(a) * r]; }), 2)),
  baer: () => { const B = [[0, -.33, .27], [-.22, -.53, .11], [.22, -.53, .11], [0, .12, .31], [-.34, .0, .12], [.34, .0, .12], [-.2, .45, .16], [.2, .45, .16]], f = (x, y) => { let s = 0; for (const [a, b, r] of B) s += Math.exp(-14 * (Math.hypot(x - a, y - b) - r)); return -Math.log(s) / 14; }; return Mold.even(Array.from({ length: 150 }, (_, i) => { const a = i / 150 * Math.PI * 2, x = Math.sin(a), y = -Math.cos(a); let r = .85; while (r > .05 && f(x * r, y * r) > 0) r -= .008; return [x * r, y * r]; })); }
};
const Mold = {
  cut(p, turns) { for (; turns--;) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)], [lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]]; }); return p; },      // Ecken abrunden
  even(p, n = 56) { const far = [0]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; far.push(far[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }); return Array.from({ length: n }, (_, k) => { const want = far[p.length] * k / n; let i = 0; while (far[i + 1] < want) i++; const a = p[i], b = p[(i + 1) % p.length], t = (want - far[i]) / (far[i + 1] - far[i] || 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }); },      // Punkte mit gleichem Abstand
  inside(p, x, y) { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; },
  shapes: {}, get(k) { return this.shapes[k] || (this.shapes[k] = MOLDS[k]()); }
};
const JELLOS = [['#ff3355', 2], ['#4fd13c', 1], ['#ffc21a', 0], ['#ff7ac8', 2], ['#3aa8ff', 1]];

Object.assign(Tank.prototype, {
  jells: [], tug: null, BOB: -.13, WOB: 2100, LOOSE: .3, STEADY: 2.6, GLUE: 45, MELT: 58,      // BOB: leichter als Wasser; WOB: so fest zieht die Form; LOOSE: so weit darf sie sich im Ganzen verbiegen; STEADY: wie schnell das Wackeln nachlässt; GLUE: Reibung an Festem; ab MELT Grad schmilzt er

  /* einen Pudding hineinsetzen: kind ist die Form, k seine Größe in Bildpunkten */
  jello(kind, x, y, k, hue = this.jells.length) {
    if (!Object.prototype.hasOwnProperty.call(this, 'jells')) this.jells = []; const s = this.s, out = Mold.get(kind).map(p => [p[0] * k, p[1] * k]), tight = out.map(p => { const l = Math.hypot(p[0], p[1]) || 1, m = Math.max(0, l - s * .42) / l; return [p[0] * m, p[1] * m]; }), id = this.jells.reduce((a, g) => Math.max(a, g.id), 0) + 1, css = JELLOS[hue % JELLOS.length][0], p = paintOf(css);
    x = clamp(x, this.X + k * .52, this.X + this.w - k * .52); y = clamp(y, this.Y + k * .62, this.Y + this.h - k * .5);
    for (let i = 0; i < this.n; i++) if (!this.gel[i] && Mold.inside(out, this.x[i] - x, this.y[i] - y)) { this.y[i] = Math.max(this.Y + 2, Math.min(this.surface(this.x[i]), y - k * .5) - rand(.3, 1.4) * s); this.vx[i] = this.vy[i] = 0; }      // was hier war, weicht nach oben aus
    const g = { id, kind, k, css, c: channels(css), out, x, y, a: 0, n0: 0, m: 0, hot: 20, born: this.time }; let odd = 0; for (let v = -k * .7; v < k * .7; v += s * .97, odd++) for (let u = -k * .7 + (odd % 2) * s * .25; u < k * .7; u += s * .99) if (Mold.inside(tight, u, v)) { const i = this.add(x + u, y + v, 0, 0, p); this.gel[i] = id; this.qx[i] = u; this.qy[i] = v; this.age[i] = this.time + 1e6; g.n0++; }
    g.m = g.n0; this.jells.push(g); this.calm = 0; return g;
  },
  /* die Form suchen und jedes Teilchen zu seinem Platz ziehen */
  wobble(dt) {
    const { n, gel, qx, qy, x, y, vx, vy, heat } = this, at = [], L = this.jells; for (const g of L) { at[g.id] = g; g.m = g.X = g.Y = g.U = g.V = g.QX = g.QY = g.H = g.xx = g.xy = g.yx = g.yy = g.pp = g.pq = g.qq = g.w = g.I = 0; }
    for (let i = 0; i < n; i++) if (gel[i]) { const g = at[gel[i]]; if (!g) { gel[i] = 0; continue; } g.m++; g.X += x[i]; g.Y += y[i]; g.U += vx[i]; g.V += vy[i]; g.QX += qx[i]; g.QY += qy[i]; g.H += heat[i]; }
    let gone = false; for (const g of L) { if (g.m < g.n0 * .5 || g.H / g.m > this.MELT) { g.gone = gone = true; continue; } for (const k of ['X', 'Y', 'U', 'V', 'QX', 'QY']) g[k] /= g.m; g.hot = g.H / g.m; }
    if (gone) { for (let i = 0; i < n; i++) if (gel[i] && at[gel[i]] && at[gel[i]].gone) { gel[i] = 0; this.age[i] = this.time; } this.jells = L.filter(g => !g.gone); this.melted = (this.melted || 0) + 1; }
    for (let i = 0; i < n; i++) if (gel[i]) { const g = at[gel[i]], p = qx[i] - g.QX, q = qy[i] - g.QY, dx = x[i] - g.X, dy = y[i] - g.Y; g.xx += dx * p; g.xy += dx * q; g.yx += dy * p; g.yy += dy * q; g.pp += p * p; g.pq += p * q; g.qq += q * q; g.w += dx * (vy[i] - g.V) - dy * (vx[i] - g.U); g.I += dx * dx + dy * dy; }
    for (const g of this.jells) {
      g.a = Math.atan2(g.yx - g.xy, g.xx + g.yy); const c = Math.cos(g.a), s = Math.sin(g.a), D = g.pp * g.qq - g.pq * g.pq || 1; let a = (g.xx * g.qq - g.xy * g.pq) / D, b = (g.xy * g.pp - g.xx * g.pq) / D, e = (g.yx * g.qq - g.yy * g.pq) / D, f = (g.yy * g.pp - g.yx * g.pq) / D; const V = a * f - b * e, k = V > .2 ? 1 / Math.sqrt(V) : 0, l = k ? this.LOOSE : 0;      // so weit, wie er sich im Ganzen verbogen hat, darf ein Teil bleiben, nur die Fläche nicht
      g.A = lerp(c, a * k, l); g.B = lerp(-s, b * k, l); g.C = lerp(s, e * k, l); g.D = lerp(c, f * k, l); g.w /= g.I || 1;
    }
    const T = this.tug, W = this.WOB * dt, still = 1 - Math.exp(-this.STEADY * dt), most = this.s * 5; for (let i = 0; i < n; i++) if (gel[i]) {
      const g = at[gel[i]], p = qx[i] - g.QX, q = qy[i] - g.QY; let fx = g.X + g.A * p + g.B * q - x[i], fy = g.Y + g.C * p + g.D * q - y[i]; const d = Math.hypot(fx, fy); if (d > most) { fx *= most / d; fy *= most / d; }
      vx[i] += fx * W + (g.U - g.w * (y[i] - g.Y) - vx[i]) * still; vy[i] += fy * W + (g.V + g.w * (x[i] - g.X) - vy[i]) * still;
      if (T && T.g === g) { const u = qx[i] - T.qx, v = qy[i] - T.qy, k = Math.exp(-(u * u + v * v) / (g.k * g.k * .05)), c = Math.cos(g.a), s = Math.sin(g.a); if (k > .02) { let ex = T.x + u * c - v * s - x[i], ey = T.y + u * s + v * c - y[i]; const l = Math.hypot(ex, ey), m = Math.min(1, 90 / (l || 1)) * k; vx[i] += (ex * m * 15 - vx[i] * k) * .4; vy[i] += (ey * m * 15 - vy[i] * k) * .4; } }      // am Finger
    }
    if (this.jells.length > 1) this.clash(dt, at); this.stick(dt, at);     if (T) this.calm = 0;
  },
  /* Zwei Puddings gehen nicht durcheinander: Jedes Teilchen, das im Umriss eines anderen steckt, wird zur nächsten Stelle des Rands geschoben, der andere im selben Maß zurück */
  clash(dt, at) {
    const { gel, x, y, vx, vy, s } = this, L = this.jells, lists = []; for (const g of L) lists[g.id] = []; for (let i = 0; i < this.n; i++) if (gel[i] && lists[gel[i]]) lists[gel[i]].push(i);
    for (const a of L) for (const b of L) {
      if (a === b || Math.hypot(a.X - b.X, a.Y - b.Y) > (a.k + b.k) * .68) continue; const D = b.A * b.D - b.B * b.C || 1, out = b.out;
      for (const i of lists[a.id]) {
        const dx = x[i] - b.X, dy = y[i] - b.Y; if (dx * dx + dy * dy > b.k * b.k * .5) continue; const u = (b.D * dx - b.B * dy) / D + b.QX, v = (b.A * dy - b.C * dx) / D + b.QY; if (!Mold.inside(out, u, v)) continue;
        let near = 1e9, k = 0; for (let j = 0; j < out.length; j++) { const d = (out[j][0] - u) ** 2 + (out[j][1] - v) ** 2; if (d < near) { near = d; k = j; } } const p = out[(k + out.length - 1) % out.length], q = out[(k + 1) % out.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nu = (q[1] - p[1]) / l, nv = (p[0] - q[0]) / l, deep = Math.min(s * 2, (out[k][0] - u) * nu + (out[k][1] - v) * nv + s * .35); if (deep <= 0) continue;
        const nx = b.A * nu + b.B * nv, ny = b.C * nu + b.D * nv; let W = 0; const by = []; for (const j of lists[b.id]) { const e = (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2; if (e < s * s * 5) { const w = 1 - e / (s * s * 5); by.push(j, w); W += w; } }
        const go = deep * .3, rel = (vx[i] - b.U) * nx + (vy[i] - b.V) * ny, kick = Math.min(420, deep * 24) * dt * 14 - Math.min(0, rel) * .35; x[i] += nx * go; y[i] += ny * go; vx[i] += nx * kick; vy[i] += ny * kick; for (let j = 0; j < by.length; j += 2) { const w = by[j + 1] / W; x[by[j]] -= nx * go * w; y[by[j]] -= ny * go * w; vx[by[j]] -= nx * kick * w; vy[by[j]] -= ny * kick * w; }
      }
    }
  },
  /* Haften: Am Boden, an Wänden und aufeinander rutscht er nicht wie auf Eis. Wer ruht, merkt sich seinen Platz und bleibt dort, bis ihn etwas weiter als ein paar Punkte schiebt. */
  stick(dt, at) {
    const { n, gel, x, y, vx, vy, W, H, C, gx0, gy0 } = this, hold = this.s * 1.05, bite = Math.exp(-this.GLUE * dt), M = this.where && this.where.length === W * H ? this.where.fill(0) : (this.where = new Uint8Array(W * H)), D = Math.sign(this.gy || 1), G = Math.hypot(this.gx, this.gy) || 1, ux = this.gy / G, uy = -this.gx / G, foot = (g, i) => { const c = x[i] * ux + y[i] * uy; if (c < g.lo) g.lo = c; if (c > g.hi) g.hi = c; }; for (const g of this.jells) { g.nx = g.ny = g.touch = 0; g.on = []; g.lo = 1e9; g.hi = -1e9; }
    for (let i = 0; i < n; i++) if (gel[i]) M[clamp((y[i] - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1)] = gel[i];
    for (let i = 0; i < n; i++) if (gel[i]) {
      const g = at[gel[i]], low = M[clamp((y[i] + D * C - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1)]; if (low && low !== gel[i]) { g.on[low] = (g.on[low] || 0) + 1; foot(g, i); const o = at[low]; if (o) vx[i] += (o.U - o.w * (y[i] - o.Y) - vx[i]) * .25; }
      if (this.gapAt(x[i], y[i]) > hold) continue; let a = this.gapAt(x[i] + 2, y[i]) - this.gapAt(x[i] - 2, y[i]), b = this.gapAt(x[i], y[i] + 2) - this.gapAt(x[i], y[i] - 2); const l = Math.hypot(a, b); if (l < .5) continue; a /= l; b /= l; g.touch++; g.nx += a; g.ny += b; if (b * ux - a * uy < -.5) foot(g, i);
      const m = vx[i] * a + vy[i] * b; vx[i] = m * a + (vx[i] - m * a) * bite; vy[i] = m * b + (vy[i] - m * b) * bite;
    }
    for (const g of this.jells) {
      let o = null; if (g.touch < 3) g.on.forEach((k, id) => { if (k > 2 && (!o || k > g.on[o.id])) o = at[id]; }); const l = Math.hypot(g.nx, g.ny), tx = o ? 1 : l ? -g.ny / l : 0, ty = o ? 0 : l ? g.nx / l : 0, key = o ? o.id : l > 2 ? -1 : 0, X = g.X - (o ? o.X : 0), Y = g.Y - (o ? o.Y : 0), v = (g.U - (o ? o.U : 0)) * tx + (g.V - (o ? o.V : 0)) * ty; g.go = 0;
      if (!key || Math.abs(v) > 60 || this.tug && this.tug.g === g) { g.base = 0; continue; } if (g.base !== key) { g.base = key; g.hx = X; g.hy = Y; } let d = (g.hx - X) * tx + (g.hy - Y) * ty; if (Math.abs(d) > 4) { const e = d - Math.sign(d) * 4; g.hx -= tx * e; g.hy -= ty * e; d = Math.sign(d) * 4; } g.go = 1; g.px = tx * (d * 5 - v * .3); g.py = ty * (d * 5 - v * .3);
    }
    /* Stehen: Liegt der Schwerpunkt über den Füßen, kippt er nicht, auch wenn die Füße weich sind. Erst wer ihn weit genug schiebt, wirft ihn um. */
    for (const g of this.jells) {
      const c = g.X * ux + g.Y * uy; g.dw = 0; if (g.hi - g.lo < this.s * 2 || c < g.lo || c > g.hi || this.tug && this.tug.g === g) { g.ha = undefined; continue; } if (g.ha === undefined) g.ha = g.a; let e = Math.atan2(Math.sin(g.ha - g.a), Math.cos(g.ha - g.a));
      if (Math.abs(e) > .12) { g.ha = g.a + Math.sign(e) * .12; e = Math.sign(e) * .12; } if (Math.abs(g.ha) < .35 && ux > .98) g.ha *= Math.exp(-1.5 * dt); g.dw = clamp((e * 8 - g.w) * .3, -.3, .3);
    }
    for (let i = 0; i < n; i++) if (gel[i]) { const g = at[gel[i]]; if (g.go) { vx[i] += g.px; vy[i] += g.py; } if (g.dw) { vx[i] -= g.dw * (y[i] - g.Y); vy[i] += g.dw * (x[i] - g.X); } }
  },
  jellAt(px, py, more = 0) { let best = -1, near = (this.s * 1.1 + more) ** 2; for (let i = 0; i < this.n; i++) if (this.gel[i]) { const d = (this.x[i] - px) ** 2 + (this.y[i] - py) ** 2; if (d < near) { near = d; best = i; } } return best < 0 ? null : { g: this.jells.find(g => g.id === this.gel[best]), i: best }; },
  take(px, py) { const q = this.jells.length && this.jellAt(px, py, 6); return q && q.g ? this.tug = { g: q.g, qx: this.qx[q.i], qy: this.qy[q.i], x: px, y: py } : null; },
  spoon(g) { for (let i = this.n - 1; i >= 0; i--) if (this.gel[i] === g.id) this.drop(i); this.jells = this.jells.filter(q => q !== g); if (this.tug && this.tug.g === g) this.tug = null; this.calm = 0; },      // weglöffeln

  /* ---- Bild: Der Umriss folgt den Teilchen, die in Ruhe neben ihm liegen ---- */
  bend(g, l, pts) {
    const c = Math.cos(g.a), s = Math.sin(g.a), { x, y, qx, qy } = this, w0 = 1 / (this.s * this.s * 2.6), QX = g.QX || 0, QY = g.QY || 0, X = g.X || g.x, Y = g.Y || g.y;
    let mx = 0, my = 0; for (const i of l) { mx += x[i]; my += y[i]; } mx = l.length ? mx / l.length : X; my = l.length ? my / l.length : Y; const off = l.map(i => { const p = qx[i] - QX, q = qy[i] - QY; return [x[i] - mx - p * c + q * s, y[i] - my - p * s - q * c]; });
    return pts.map(([a, b]) => { let u = 0, v = 0, w = 1e-7; l.forEach((i, k) => { const e = Math.exp(-((qx[i] - a) ** 2 + (qy[i] - b) ** 2) * w0); u += off[k][0] * e; v += off[k][1] * e; w += e; }); const p = a - QX, q = b - QY; return [mx + p * c - q * s + u / w, my + p * s + q * c + v / w]; });
  },
  jelly(c) {
    if (!this.jells.length) return; const lists = {}; for (const g of this.jells) lists[g.id] = []; for (let i = 0; i < this.n; i++) if (this.gel[i] && lists[this.gel[i]]) lists[this.gel[i]].push(i);
    for (const g of this.jells) { const l = lists[g.id]; if (!l.length) continue; g.skin = this.bend(g, l, g.out); Mold.draw(c, g, q => this.bend(g, l, q)); }
  }
});
Object.assign(Mold, {
  trace(c, p) { const n = p.length; c.beginPath(); c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); } c.closePath(); },
  draw(c, g, bend) {
    const p = g.skin, k = g.k, tint = (q, m, a) => 'rgba(' + g.c.map((v, i) => Math.round(lerp(v, q[i], m))).join() + ',' + a + ')'; let mx = 0, my = 0, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { mx += x / p.length; my += y / p.length; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    c.save(); c.lineCap = c.lineJoin = 'round'; this.trace(c, p); let f = c.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, tint([255, 255, 255], .2, .9)); f.addColorStop(.35, tint([0, 0, 0], .02, .86)); f.addColorStop(1, tint([40, 0, 60], .34, .94)); c.fillStyle = f; c.fill(); c.save(); c.clip();
    f = c.createRadialGradient(mx + k * .1, my + k * .22, 0, mx + k * .06, my + k * .12, k * .55); f.addColorStop(0, tint([255, 255, 255], .5, .75)); f.addColorStop(.6, tint([255, 255, 255], .25, .2)); f.addColorStop(1, tint([255, 255, 255], .2, 0)); c.fillStyle = f; c.fillRect(mx - k, my - k, k * 2, k * 2);      // Licht, das hindurchgeht und sich unten sammelt
    c.strokeStyle = tint([30, 0, 60], .45, .55); c.lineWidth = k * .09; this.trace(c, p); c.stroke(); c.strokeStyle = tint([255, 255, 255], .45, .5); c.lineWidth = k * .035; c.stroke();
    if (g.kind === 'pudding') { c.strokeStyle = tint([40, 0, 60], .3, .35); c.lineWidth = k * .028; for (const u of [-.6, -.2, .2, .6]) { const q = bend([[u * .3, -.36], [u * .39, 0], [u * .48, .37]].map(([a, b]) => [a * k, b * k])); c.beginPath(); c.moveTo(...q[0]); c.quadraticCurveTo(q[1][0] * 2 - (q[0][0] + q[2][0]) / 2, q[1][1] * 2 - (q[0][1] + q[2][1]) / 2, ...q[2]); c.stroke(); } }
    c.restore(); const shine = []; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l, e = -nx * .55 - ny * .83; shine.push(e > .72 ? [p[i][0] - nx * k * .085, p[i][1] - ny * k * .085] : null); }      // Glanz auf allem, was nach links oben zeigt
    c.strokeStyle = 'rgba(255,255,255,.78)'; c.lineWidth = Math.max(1.6, k * .045); for (let i = 0, n = p.length; i < n; i++) { const a = shine[i], b = shine[(i + 1) % n]; if (a && b) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } }
    if (g.kind === 'baer') { const q = bend([[-.1, -.37], [.1, -.37], [0, -.28], [0, -.22]].map(([a, b]) => [a * k, b * k])); c.fillStyle = tint([20, 0, 40], .75, .9); for (const i of [0, 1]) { c.beginPath(); c.arc(q[i][0], q[i][1], k * .034, 0, 7); c.fill(); } c.beginPath(); c.ellipse(q[2][0], q[2][1], k * .045, k * .032, g.a, 0, 7); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = k * .02; c.beginPath(); c.arc(q[3][0], q[3][1] - k * .02, k * .05, g.a + .4, g.a + Math.PI - .4); c.stroke(); }
    c.restore();
  }
});

/* =====================================================================
   FARBE AUF DER GRAFIKKARTE  –  zeichnet einen Tank (tank.js)
   Die Teilchen sagen nur, wo Wasser ist und wohin es strömt. Die Farbe
   selbst liegt als feines Bild darüber und wird von der Strömung
   mitgezogen. So entstehen lange, glatte Schlieren mit klaren Kanten,
   egal wie groß die Teilchen sind. Gemischt wird in Malfarben (rot, gelb,
   blau und ihr Höchstwert), erst zum Schluss wird daraus Licht.
   Tanks mit mehreren Stoffen (kinds) haben ein zweites Bild: wie viel Farbe
   im Wasser gelöst ist und wo es schäumt. Wasser lässt Licht durch, Öl ist
   golden und wölbt sich, wo es an Wasser grenzt.
   Kann ein Gerät das nicht, zeichnet Tank.paint auf herkömmliche Weise.
   ===================================================================== */
const Gpu = {
  ok: null, gl: null, cv: null, gen: 0,
  HEAD: '#version 300 es\nprecision highp float; precision highp sampler2D;\n',
  QUAD: 'out vec2 uv; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; uv = q; gl_Position = vec4(q * 2. - 1., 0, 1); }',
  /* Lichtnetz: Wellen biegen das Licht. Ein feines Gitter wird so verschoben, wie sie es ablenken; je enger es zusammenrückt, desto heller wird es dort. Das Bild lässt sich nahtlos kacheln */
  NET: 512,
  NETV: `uniform float time, power; uniform int N; out vec2 a;
    void main() { int c = gl_VertexID / 6, k = gl_VertexID % 6; vec2 g = vec2(c % N, c / N) + vec2(k == 1 || k == 2 || k == 4, k == 2 || k == 4 || k == 5), p = g / float(N) * 1.5 - .25, d = vec2(0); a = p;
      vec2 w[10] = vec2[10](vec2(1, 2), vec2(2, -1), vec2(-2, 2), vec2(3, 1), vec2(-1, 3), vec2(3, -2), vec2(1, -4), vec2(4, 2), vec2(-3, -3), vec2(0, 5));
      for (int i = 0; i < 10; i++) { float f = float(i), l = length(w[i]); d += w[i] / (l * l) * cos(6.2831853 * dot(w[i], p) + time * (.55 + .28 * l) * (i % 2 > 0 ? 1. : -1.) + f * 2.1); } gl_Position = vec4((p + d * power) * 2. - 1., 0, 1); }`,
  NETF: `in vec2 a; uniform float dim; out vec4 o; void main() { vec2 x = dFdx(a), y = dFdy(a); o = vec4(min(abs(x.x * y.y - x.y * y.x) * dim * dim, 14.) * .25); }`,
  // Gemeinsames Licht für alles Flüssige: light macht aus Malfarbe Licht, lively hält sie leuchtend, wet gibt ihr Rundung und Glanz (n zeigt aus der Haut heraus, flach = 0, 0, 1)
  LIGHT: `vec3 light(vec4 c) {
      float lo = min(c.x, min(c.y, c.z)), hi = max(c.x, max(c.y, c.z)), up = hi - lo < 1e-4 ? 1. : max(1., (c.w - lo) / (hi - lo)); vec3 q = (c.xyz - lo) * up;
      float top = max(q.x, max(q.y, q.z)), m = min(q.y, q.z); vec3 l = vec3(q.x + q.y - m, q.y + m, 2. * (q.z - m)); float s = max(l.x, max(l.y, l.z)) / max(top, 1e-5); s = s > 0. ? s : 1.; return clamp(l / s + 1. - min(1., top + lo), 0., 1.);
    }
    vec3 lively(vec3 c, float k) { float lo = .8 * min(c.r, min(c.g, c.b)), hi = max(c.r, max(c.g, c.b)); return mix(c, clamp((c - lo) * .965 / max(.05, hi - lo), 0., 1.), k); }
    float shine(vec3 n) {                                  // Fenster und Leuchte, die sich in einer gewölbten Haut spiegeln
      vec3 r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.); float w1 = smoothstep(-.78, -.66, r.x) * smoothstep(-.3, -.42, r.x) * smoothstep(-.93, -.8, r.y) * smoothstep(.34, .1, r.y), w3 = smoothstep(-.86, -.74, r.y) * smoothstep(-.46, -.6, r.y) * smoothstep(.5, .2, abs(r.x)); return (.9 * w1 + .5 * w3 * (1. - w1)) * smoothstep(-.1, .15, r.z);
    }
    vec3 wet(vec3 c, vec3 n, float k) {
      float l = dot(n, vec3(-.395, -.677, .621)), rim = 1. - n.z; vec3 deep = c * c * .5 + c * .13 + vec3(.012, 0., .035);
      vec3 o = l < .621 ? mix(deep, c, smoothstep(-.5, .621, l)) : c + (1. - c) * .2 * (l - .621) / .379;
      o += c * (.62 * k) * smoothstep(.2, .85, rim) * smoothstep(.25, .95, dot(n.xy, vec2(.5, .866)));            // Licht geht hindurch und sammelt sich auf der Rückseite
      vec3 r = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.), room = mix(vec3(.12, .06, .3), vec3(.87, .91, 1.), smoothstep(.35, -.95, r.y)); o = mix(o, room, (.05 + .7 * pow(rim, 3.)) * smoothstep(.01, .2, rim));
      float w1 = smoothstep(-.78, -.66, r.x) * smoothstep(-.3, -.42, r.x) * smoothstep(-.93, -.8, r.y) * smoothstep(.34, .1, r.y), w2 = smoothstep(.62, .72, r.x) * smoothstep(.9, .8, r.x) * smoothstep(-.6, -.3, r.y) * smoothstep(.6, .3, r.y), w3 = smoothstep(-.86, -.74, r.y) * smoothstep(-.46, -.6, r.y) * smoothstep(.5, .2, abs(r.x));
      return mix(o, vec3(1.), (.86 * w1 + .22 * w2 + .5 * w3 * (1. - w1)) * smoothstep(-.1, .15, r.z) * (.55 + .45 * k));
    }
  `,
  // Jedes Teilchen streut seine Farbe weich in die Umgebung: a = Farbe mal Gewicht, b = Gewicht, Anteil frischer Farbe, enger Kern für einzelne Tropfen (egg: verschieden groß und in Flugrichtung gestreckt)
  DOTS: `layout(location=0) in float ax; layout(location=1) in float ay; layout(location=2) in float ar; layout(location=3) in float ag; layout(location=4) in float ab; layout(location=5) in float at; layout(location=6) in float aa; layout(location=7) in float au; layout(location=8) in float av; layout(location=14) in float ax0;
    
    #ifdef STUFF
    layout(location=9) in float aw; layout(location=10) in float ao; layout(location=11) in float am; layout(location=12) in float as; layout(location=13) in float ah; layout(location=15) in float aj; out vec4 kind;
    #endif
    uniform vec4 box; uniform vec3 dot3; out vec4 col; out float fresh; flat out vec4 egg;
    void main() { vec2 q = (vec2(ax, ay) - box.xy) / box.zw; gl_Position = vec4(q * 2. - 1., 0, 1); gl_PointSize = dot3.x; col = vec4(ar, ag, ab, at); fresh = clamp(1. - (dot3.y - aa) / .3, 0., 1.);
      float v = length(vec2(au, av)), k = 1. + min(1.1, v / 420.), r = .62 + .75 * pow(ax0, 2.); 
      #ifdef STUFF
      kind = vec4(aw, ao, min(am, 1.), am > 1.5 ? clamp(ah / 1100., .3, 1.) : 0.); if (as > 0. || aj > 0.) { gl_Position = vec4(3, 3, 3, 1); gl_PointSize = 1.; }                  // Sand (GRITF) und Pudding (Mold) werden für sich gezeichnet
      #endif
      egg = vec4(v > 1. ? vec2(au, av) / v : vec2(0, 1), 1. / (r * k), sqrt(k) / r); }`,
  DOTF: `uniform vec3 dot3; in vec4 col; in float fresh; flat in vec4 egg; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
    #ifdef STUFF
    in vec4 kind; layout(location=2) out vec4 k;
    #endif
    void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float w = (1. - d) * (1. - d), u = dot(q, egg.xy) * egg.z, z = dot(q, vec2(-egg.y, egg.x)) * egg.w, e = max(0., 1. - (u * u + z * z) * dot3.z); float m = w * w; 
      #ifdef STUFF
      m *= (1. - kind.y) * (1. - kind.z); k = vec4(w * kind.y, kind.x * m, w * kind.z, w * kind.w);                  // Öl und Honig: wie viel hier ist; Wasser: wie klar es ist; w: Hitze der Lava
      #endif
      a = col * m; b = vec4(w, fresh * m, e * e, m); }`,
  // Strömung zieht die Farbe mit; geschärfte Abtastung (Catmull-Rom), begrenzt auf die Nachbarn, damit nichts überschwingt
  FLOW: `uniform sampler2D D, V, A, B; uniform vec2 dim, texel; uniform vec4 box, grid; uniform float dt, melt, part, soak, tint, quick, heal, pure, lone0; in vec2 uv; layout(location=0) out vec4 o;
    #ifdef STUFF
    uniform sampler2D E, K; layout(location=1) out vec4 o2;      // E: wie viel Farbe gelöst ist, Schaum
    #endif
    vec2 vel(vec2 p) { return texture(V, (p - grid.xy) / grid.zw).xy; }
    vec4 fine(sampler2D D, vec2 u) {
      vec2 s = u / texel, c = floor(s - .5) + .5, f = s - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, p0 = (c - 1.) * texel, p3 = (c + 2.) * texel, pm = (c + w2 / w12) * texel;
      vec4 r = texture(D, vec2(pm.x, p0.y)) * w12.x * w0.y + texture(D, vec2(p0.x, pm.y)) * w0.x * w12.y + texture(D, pm) * w12.x * w12.y + texture(D, vec2(p3.x, pm.y)) * w3.x * w12.y + texture(D, vec2(pm.x, p3.y)) * w12.x * w3.y;
      r /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
      ivec2 i = ivec2(c - .5), m = textureSize(D, 0) - 1; vec4 a = texelFetch(D, clamp(i, ivec2(0), m), 0), b = texelFetch(D, clamp(i + ivec2(1, 0), ivec2(0), m), 0), e = texelFetch(D, clamp(i + ivec2(0, 1), ivec2(0), m), 0), g = texelFetch(D, clamp(i + 1, ivec2(0), m), 0);
      if (min(min(a.w, b.w), min(e.w, g.w)) < .99) return vec4(0);                                    // ein Nachbar ohne Farbe: nicht verdünnen, sondern neu holen
      return clamp(r, min(min(a, b), min(e, g)), max(max(a, b), max(e, g)));
    }
    void main() {
      vec2 p = uv * dim, h = p - vel(p) * dt * .5, q = clamp((p - vel(h) * dt) / dim, texel * .5, 1. - texel * .5); vec4 d = fine(D, q);
      #ifdef STUFF
      vec4 e2 = fine(E, q); if (d.w > .5 && e2.w > .5) {     // Farbe löst sich im Wasser: je dünner sie schon ist, desto schneller verschwimmt sie
        vec2 k = texel * 1.5, i = vec2(k.x, 0), j = vec2(0, k.y); vec4 a1 = texture(D, q + i), a2 = texture(D, q - i), a3 = texture(D, q + j), a4 = texture(D, q - j); if (min(min(a1.w, a2.w), min(a3.w, a4.w)) > .99) { vec4 b1 = .25 * (texture(E, q + i) + texture(E, q - i) + texture(E, q + j) + texture(E, q - j)); float h = clamp(soak * (1.1 - b1.x) + melt, 0., .9); d = mix(d, .25 * (a1 + a2 + a3 + a4), h); e2 = mix(e2, b1, h); }
        float g = 1. + tint * dt * (1. - e2.x) * smoothstep(.01, .03, e2.x); if (heal > 0.) { float t = max(d.x, max(d.y, d.z)); if (t > 1e-4) { vec3 w = d.xyz / t; d.xyz *= 1. + (g - 1.) * w * w; } } else d.xyz *= g; d.w = 1. + (d.w - 1.) * g; e2.x *= g;      // ein wenig Farbe färbt viel Wasser, und dabei setzt sich die kräftigste durch
        if (heal > 0.) { float lo = min(d.x, min(d.y, d.z)), hi = max(d.x, max(d.y, d.z)); if (hi > .01) { float k = min(1., pure * dt), t = lo * k; d.xyz = min(vec3(1.), (d.xyz - t) * (hi + max(0., d.w - 1. - hi) * k) / max(hi - t, 1e-4)); } }      // gegen Braun und gegen Blässe, wie Tank.clear
      }
      #else
      if (melt > 0. && d.w > .5) { vec2 k = texel * 1.6; vec4 e = .25 * (texture(D, q + vec2(k.x, 0)) + texture(D, q - vec2(k.x, 0)) + texture(D, q + vec2(0, k.y)) + texture(D, q - vec2(0, k.y))); if (min(min(texture(D, q + k * 1.5).w, texture(D, q - k * 1.5).w), min(texture(D, q + vec2(k.x, -k.y) * 1.5).w, texture(D, q + vec2(-k.x, k.y) * 1.5).w)) > .99) d = mix(d, e, melt); }
      #endif
      if (part > 0. && d.w > .99) {                        // wie Öl und Wasser: Fein vermischt es sich, aber breite, blass gewordene Schlieren werden wieder kräftig. So wird das Becken nie einfarbig.
        vec2 k = 3. / dim, g = 26. / dim, x = vec2(.7071, -.7071); vec4 n = vec4(0), m = vec4(0);
        n += texture(D, q + vec2(k.x, 0)) + texture(D, q - vec2(k.x, 0)) + texture(D, q + vec2(0, k.y)) + texture(D, q - vec2(0, k.y));
        m += texture(D, q + vec2(g.x, 0)) + texture(D, q - vec2(g.x, 0)) + texture(D, q + vec2(0, g.y)) + texture(D, q - vec2(0, g.y)) + texture(D, q + g * x.xx) + texture(D, q - g * x.xx) + texture(D, q + g * x.xy) + texture(D, q - g * x.xy);
        if (n.w > 3.96 && m.w > 7.92) { vec3 e = n.xyz * .25 - m.xyz * .125; e -= (e.x + e.y + e.z) / 3.; float h = length(e); d.xyz = clamp(d.xyz + e * smoothstep(.004, .02, h) * (1. - smoothstep(.1, .22, h)) * part * dt
          #ifdef STUFF
          * e2.x * e2.x
          #endif
          , 0., 1.); }
      }
      vec2 c = (p - box.xy) / box.zw; vec4 b = texture(B, c), a = texture(A, c) / max(b.w, 1e-5); a.w += 1.; float have = step(1e-4, b.w);
      float good = step(.99, d.w), young = b.w > 1e-4 ? b.y / b.w : 0.;                    // d.w unter 1: hier war noch nie Farbe
      float lone = heal > 0. ? smoothstep(lone0, lone0 + .4, young) : smoothstep(.12, .8, young);      // ein einzelnes frisches Teilchen malt keinen Punkt, erst viele zusammen färben
      o = have > .5 ? mix(a, d, good * (1. - quick * lone)) : d * good;
      #ifdef STUFF
      vec4 k = texture(K, c); float all = texture(B, c).x, sat = have > .5 ? 1. - clamp(k.y / b.w, 0., 1.) : e2.x, v = length(vel(p)), wild = smoothstep(420., 1300., v) * smoothstep(4.6, 2.4, all) * (1. - .9 * smoothstep(.1, .6, e2.x));      // wo schnelles Wasser an Luft kommt, wird es weiß; Farbe schäumt kaum
      good *= step(.99, e2.w); o2 = vec4(have > .5 ? mix(sat, e2.x, good * (1. - quick * lone)) : e2.x * good, min(1., e2.y * exp(-dt * 1.5) * good + wild * dt * 5.), 0., step(.5, o.w)); if (good < .5 && have > .5) {                // hier war gerade noch kein Wasser (etwa unter dem Knopf): Es läuft von nebenan zu, darum gilt die Farbe daneben, nicht die eines einzelnen Teilchens
        o = a; if (heal > 0.) { vec4 m = vec4(0); float x = 0., z = 0.; ivec2 top = textureSize(D, 0) - 1; for (int i = 0; i < 16; i++) { float w = float(i) * 2.3999; vec2 g = q + vec2(cos(w), sin(w)) * heal * (.35 + .11 * float(i)) / dim; ivec2 t = clamp(ivec2(g / texel), ivec2(0), top); vec4 n = texelFetch(D, t, 0); if (n.w > .99) { float s = 1. / (1. + float(i) * .4); m += n * s; x += texelFetch(E, t, 0).x * s; z += s; } }
          if (z > 0.) { float h = 1. - smoothstep(.4, .9, young); o = mix(a, m / z, h); o2.x = mix(o2.x, x / z, h); } }
      }
      if (k.x + k.z > .72 * all) { o = vec4(0); o2 = vec4(0); }                                     // unter Öl und Honig ist keine Farbe
      #endif
    }`,
  // Neues Raster, gleiches Bild: Stellt das Spiel auf gröbere oder feinere Teilchen um, zieht das feine Farbbild mit um. Sonst müssten die Teilchen es neu malen, und alle Schlieren wären auf einen Schlag vermischt.
  MOVE: `uniform sampler2D D; in vec2 uv; layout(location=0) out vec4 o;
    #ifdef STUFF
    uniform sampler2D E; layout(location=1) out vec4 o2;
    #endif
    void main() { vec4 d = texture(D, uv); bool ok = d.w > .99; ivec2 m = textureSize(D, 0), i = min(ivec2(uv * vec2(m)), m - 1); o = ok ? d : texelFetch(D, i, 0);
      #ifdef STUFF
      o2 = ok ? texture(E, uv) : texelFetch(E, i, 0);
      #endif
    }`,
  // glättet die Dichte: Aus ihr kommt die Rundung, sonst glitzert jedes Teilchen einzeln
  /* Die Oberfläche entlang der Strömung glätten: Ein Strahl aus einzelnen Reihen bekommt so einen glatten Rand, ruhendes Wasser bleibt, wie es ist */
  COMB: `uniform sampler2D S, V; uniform vec2 dim; uniform vec4 box, grid; uniform float size; in vec2 uv; out vec4 o;
    void main() { vec2 p = box.xy + uv * box.zw, v = texture(V, (p - grid.xy) / grid.zw).xy; float l = length(v), k = smoothstep(60., 260., l); vec4 a = texture(S, uv); if (k <= 0.) { o = a; return; } vec2 e = v / l * size * 1.05 * k / box.zw; o = a * .28 + (texture(S, uv + e * .5) + texture(S, uv - e * .5)) * .22 + (texture(S, uv + e) + texture(S, uv - e)) * .14; }`,
  CALM: `uniform sampler2D B; uniform vec2 dim, way; uniform vec4 box; uniform float size, first; in vec2 uv; out vec4 o;
    #ifdef STUFF
    #define VEC vec4
    uniform sampler2D K; vec4 G(vec2 q) { return first < .5 ? texture(B, q) : vec4(texture(B, q).x, texture(K, q).xzw); }
    #else
    #define VEC float
    float G(vec2 q) { return texture(B, q).x; }
    #endif
    VEC at(vec2 p) {
      p = abs(p); p = dim - abs(dim - p); vec2 k = 1. / box.zw; VEC w = G((p - box.xy) * k); if (first < .5) return w; float r = 2.2 * size;             // an der Wand gespiegelt, sonst wirkt das Wasser dort dünn
      if (p.x < r) w += G((vec2(-p.x, p.y) - box.xy) * k); if (p.x > dim.x - r) w += G((vec2(2. * dim.x - p.x, p.y) - box.xy) * k); if (p.y < r) w += G((vec2(p.x, -p.y) - box.xy) * k); if (p.y > dim.y - r) w += G((vec2(p.x, 2. * dim.y - p.y) - box.xy) * k); return w;
    }
    void main() { vec2 p = box.xy + uv * box.zw; VEC s = at(p) * .268; for (int i = 1; i < 5; i++) { float k = float(i) * .5; s += (at(p + way * size * k) + at(p - way * size * k)) * .268 * exp(-k * k * .9); } 
      #ifdef STUFF
      o = s;
      #else
      o = vec4(s);
      #endif
    }`,
  /* Zwischen zwei Rechenschritten (60 je Sekunde) fließt das Bild mit der Strömung weiter. ahead: wie weit das Bild vom letzten Schritt entfernt ist, unter null heißt: noch auf dem Weg dorthin */
  GLIDE: `uniform sampler2D V; uniform vec4 grid; uniform float ahead;
    vec2 glide(vec2 p, vec2 dim) { if (ahead == 0.) return p; vec2 v = texture(V, (p - grid.xy) / grid.zw).xy; v = texture(V, (p - v * ahead * .5 - grid.xy) / grid.zw).xy; return clamp(p - v * ahead, vec2(.5), dim - .5); }
  `,
  LOOK: `uniform sampler2D S, D, A, B; uniform vec2 dim, down; uniform vec4 box, core, base, amp; uniform vec3 deep; uniform float size, cut, vivid, soft; in vec2 uv; out vec4 o;
    vec4 B1(vec2 p) { return texture(B, (p - box.xy) / box.zw); }
    float gap(vec2 p) { vec2 q = abs(p - core.xy) - vec2(core.z, 0.); return length(max(q, 0.)) - core.w; }
    vec2 F(vec2 p) {                                       // Dichte und einzelne Tropfen; an der Wand gespiegelt, sonst wirkt das Wasser dort dünn
      vec4 b = B1(p); float w = b.x, r = 2.2 * size;
      if (p.x < r) w += B1(vec2(-p.x, p.y)).x; if (p.x > dim.x - r) w += B1(vec2(2. * dim.x - p.x, p.y)).x; if (p.y < r) w += B1(vec2(p.x, -p.y)).x; if (p.y > dim.y - r) w += B1(vec2(p.x, 2. * dim.y - p.y)).x;
      if (core.w > 0.) w *= 1. + 1.2 * smoothstep(-r * .8, 0., gap(p)); return vec2(w, b.z);
    }
    float high(vec2 p) { vec2 q = (p - box.xy) / box.zw; float s = texture(S, q).x; return clamp(max((s - .7) / 2.8, (texture(B, q).z - .42) * 1.5 * (1. - smoothstep(.5, 1.5, s))), 0., 1.); }      // 0 am Rand, 1 mitten im Wasser; ein einzelner Tropfen zählt nur, wo er allein ist
    void main() {
      vec2 p = glide(vec2(uv.x, 1. - uv.y) * dim, dim), w = F(p); float s = texture(S, (p - box.xy) / box.zw).x, f = max((mix(w.x, s, soft) - cut) / 1.4, max((w.y - .42) * .9 * (1. - .7 * smoothstep(.6, 1.6, s)), (s - 1.15) * .8)), px = f / max(fwidth(f), 1e-5), al = clamp(px + .5, 0., 1.); if (al <= 0.) { o = vec4(0); return; }
      vec4 d = texture(D, p / dim), a = texture(A, (p - box.xy) / box.zw) / max(B1(p).w, 1e-5); d = d.w > .97 ? vec4(d.xyz, d.w - 1.) : a;
      vec3 c = lively(light(d), vivid);                                       // leuchtend statt braun oder beige
      if (base.w > 0.) c = mix(c, base.xyz + amp.xyz * sin(p.x / dim.x * 9. + amp.w), base.w);
      float t = high(p), e = size * .5, in1 = dot(p - dim * .5, down); vec3 n = vec3(0, 0, 1);
      if (t < 1.) { vec2 g = vec2(high(p + vec2(e, 0)) - high(p - vec2(e, 0)), high(p + vec2(0, e)) - high(p - vec2(0, e))) / (2. * e); n = normalize(vec3(-g * size * 2.4 * (1. - t), sqrt(1. - (1. - t) * (1. - t)) + .05)); }
      c = mix(c, vec3(.06, .015, .17), deep.z * smoothstep(deep.x, deep.y, in1)); o = vec4(wet(c, n, 1.) * al, al);
    }`,
  // Wasser, Öl und Farbe: durchsichtig, golden, deckend
  WEB: `float web(vec2 p, float t) {                       // Lichtnetz, das die Wellen ins Wasser werfen
      vec2 q = p * .017; float s = 0.; for (int i = 0; i < 3; i++) { q = mat2(.8, .6, -.6, .8) * q * 1.22 + vec2(t * .19, -t * .15); q += .6 * vec2(sin(q.y * 1.3 + t * .5), sin(q.x * 1.2 - t * .4)); s += abs(sin(q.x) + sin(q.y)); } return pow(clamp(1. - s * .3, 0., 1.), 2.6); }
  `,
  BODY: `vec4 lake = vec4(0); uniform sampler2D S, D, E, A, B, K;      // lake: was man durch klares Wasser sieht, falls die Rückwand bekannt ist
    uniform vec2 dim; uniform vec4 box; uniform float size, vivid, time, relief; in vec2 uv; out vec4 o;
    vec2 B1(vec2 p) { return texture(B, (p - box.xy) / box.zw).xz; }
    vec2 F(vec2 p) { vec2 b = B1(p); float w = b.x, r = 2.2 * size;
      if (p.x < r) w += B1(vec2(-p.x, p.y)).x; if (p.x > dim.x - r) w += B1(vec2(2. * dim.x - p.x, p.y)).x; if (p.y < r) w += B1(vec2(p.x, -p.y)).x; if (p.y > dim.y - r) w += B1(vec2(p.x, 2. * dim.y - p.y)).x; return vec2(w, b.y); }
    float high(vec2 p) { vec2 q = (p - box.xy) / box.zw; float s = texture(S, q).x; return clamp(max((s - .7) / 2.8, (texture(B, q).z - .42) * 1.5 * (1. - smoothstep(.5, 1.5, s))), 0., 1.); }
    float oily(vec2 p) { vec2 s = texture(S, (p - box.xy) / box.zw).xy; return s.y / max(s.x, 1e-3); }
    float gummy(vec2 p) { vec3 s = texture(S, (p - box.xy) / box.zw).xyz; return s.z / max(s.x, 1e-3); }
    float dense(vec2 p) { vec4 e = texture(E, p / dim); return e.w > .97 ? e.x : 0.; }
    /* Farbe und Deckkraft an der Stelle p; z: 0 oben, 1 unten; full: wie sehr es deckende Farbe ist; glint: Glanz auf dem Öl */
    vec4 stuff(vec2 p, float z, vec4 base, vec4 amp, out float full, out float glint) {
      vec2 at = (p - box.xy) / box.zw; glint = 0.;
      vec4 d = texture(D, p / dim), b = texture(B, at), a = texture(A, at) / max(b.w, 1e-5), x = texture(E, p / dim); float have = step(1e-4, b.w); bool ok = d.w > .97 && x.w > .97; float ink = ok ? x.x : have * (1. - clamp(texture(K, at).y / max(b.w, 1e-5), 0., 1.)); d = ok ? vec4(d.xyz, d.w - 1.) : a;
      vec3 hue = lively(light(min(d / max(ink, .02), 1.)), vivid), sea = mix(vec3(.36, .68, .96), vec3(.07, .2, .5), z); float net = web(p, time) * (1. - .75 * z), clear = mix(.3, .58, z);
      full = 1. - exp(-4.6 * ink); vec2 h = vec2(3.5, 0); vec2 gi = vec2(dense(p + h) - dense(p - h), dense(p + h.yx) - dense(p - h.yx)); float lit = clamp(dot(gi, vec2(.5, .86)) * 1.1, -.3, .3) * relief;      // Schleier haben eine helle und eine dunkle Seite
      vec3 c = mix(lake.a > 0. ? lake.rgb : sea * (.92 + .5 * net), hue * (1. + lit), full); float cover = lake.a > 0. ? 1. : mix(clear + .22 * net, 1., full);
      if (base.w > 0.) { c = mix(c, base.xyz + amp.xyz * sin(p.x / dim.x * 9. + amp.w), base.w); cover = mix(cover, 1., base.w); }
      // Öl
      #ifdef WATERY
      float oil = 0.;
      #else
      float phi = oily(p), fw = max(fwidth(phi), 1e-4), oil = clamp((phi - .5) / fw + .5, 0., 1.);
      if (phi > .04 && phi < .999 || oil > 0.) {
        float r = size * .7; vec2 g = vec2(oily(p + vec2(r, 0)) - oily(p - vec2(r, 0)), oily(p + vec2(0, r)) - oily(p - vec2(0, r))) / (2. * r); float k = clamp((phi - .5) / .46, 0., 1.), up = sqrt(1. - (1. - k) * (1. - k)); vec3 m = normalize(vec3(-g * size * 2.6 * (1. - k), up + .08));
        vec3 gold = mix(vec3(1., .79, .2), vec3(.93, .55, .06), clamp(z * .6 + .25 * (1. - up), 0., 1.)); gold *= .62 + .38 * up + .16 * dot(m, vec3(-.395, -.677, .621)); gold += vec3(1., .72, .2) * .55 * (1. - up) * smoothstep(.1, .9, dot(m.xy, vec2(.5, .866))) + .1 * net * vec3(1., .9, .5);      // gebündeltes Licht auf der Rückseite
        c = mix(c * (1. - .35 * smoothstep(.12, .5, phi) * (1. - oil)), gold, oil); cover = mix(max(cover, .5 * smoothstep(.2, .5, phi)), .84, oil); glint = shine(m) * oil * (1. - k) * 1.1; full *= 1. - oil;
      }
      // Honig: dicht und bernsteinfarben, das Licht glüht unten in ihm nach
      float psi = gummy(p), gw = max(fwidth(psi), 1e-4), gum = clamp((psi - .5) / gw + .5, 0., 1.);
      if (gum > 0.) {
        float r = size * .7; vec2 g = vec2(gummy(p + vec2(r, 0)) - gummy(p - vec2(r, 0)), gummy(p + vec2(0, r)) - gummy(p - vec2(0, r))) / (2. * r); float k = clamp((psi - .5) / .46, 0., 1.), up = sqrt(1. - (1. - k) * (1. - k)), body = high(p); vec3 m = normalize(vec3(-g * size * 2.6 * (1. - k), up + .08));
        vec3 amber = mix(vec3(1., .70, .10), vec3(.80, .34, .02), smoothstep(.1, 1., body * .75 + z * .35)); amber *= .78 + .22 * up + .14 * dot(m, vec3(-.395, -.677, .621)); amber += vec3(1., .62, .12) * (.38 * (1. - body) + .1 * net * (1. - body));
        vec4 s4 = texture(S, (p - box.xy) / box.zw); float hot = s4.w / max(s4.z, 1e-3), lava = smoothstep(.02, .12, hot);
        if (lava > 0.) {                                   // Lava: innen gelb, außen rot, dunkle Haut, wo sie abkühlt
          vec2 q = p * .055 + vec2(time * .12, -time * .07); q += .8 * vec2(sin(q.y * 1.7 + time * .3), sin(q.x * 1.4)); float n = abs(sin(q.x) + sin(q.y * 1.3 + 1.)) * .5, t = hot + .16 * (body - .7) - .2 * n * (1. - .5 * smoothstep(.8, 1., hot));
          vec3 fire = mix(vec3(.13, .06, .08), vec3(.62, .07, .02), smoothstep(.42, .58, t)); fire = mix(fire, vec3(1., .33, .02), smoothstep(.56, .74, t)); fire = mix(fire, vec3(1., .82, .3), smoothstep(.76, 1.02, t)); amber = mix(amber, fire * (.9 + .1 * up), lava); }
        c = mix(c, amber, gum); cover = mix(cover, mix(.95, 1., lava), gum); glint = max(glint, shine(m) * gum * (1. - k) * (1. - .8 * lava)); full *= 1. - gum; oil = max(oil, gum);
      }
      #endif
      float foam = ok ? smoothstep(.03, .7, x.y) * (1. - oil) : 0.; c = mix(c, vec3(.94, .98, 1.), foam * .8); cover = max(cover, foam * .85);
      return vec4(c, cover);
    }
`,
  /* Licht im Becken: sun = an, Richtung, in die es fällt, sparsam. wall: Rückwand, shade: was Schatten wirft, net: Lichtnetz */
  STUFF: `uniform vec2 down; uniform vec4 base, amp, sun; uniform vec3 deep; uniform float cut, soft; uniform sampler2D wall, shade, net; float bright = 1., shaft = 0.;
    vec3 look(vec2 p, vec3 n) {
      float d = max(0., dot(p - dim * .5, down) - deep.x); vec2 L = sun.yz, side = vec2(-L.y, L.x), wave = vec2(sin(p.y * .043 + time * 1.4) + .5 * sin(p.y * .11 - time * 2.1), sin(p.x * .037 - time * 1.1) + .5 * sin(p.x * .09 + time * 1.7)) * 1.3 * smoothstep(0., 60., d), q = clamp(p + wave - n.xy * size * 2.4 * (1. - n.z), vec2(1), dim - 1.);
      vec3 back = pow(texture(wall, q / dim).rgb, vec3(2.2)); float near = textureLod(shade, (q - vec2(9., 15.)) / dim, 1.).a, far = clamp(d / 190., 0., 3.); vec2 m = q + side * d * .1 + 46. * vec2(sin(q.y * .0113 + .6 * sin(q.x * .0041)), sin(q.x * .0091 + 1.7 + .8 * sin(q.y * .0057)));      // verbogen, damit sich das Netz nicht sichtbar wiederholt
      float ca = textureLod(net, m / 270., far).x * 2.7 + textureLod(net, vec2(m.x * .62 - m.y * .78, m.x * .78 + m.y * .62) / 410. + .31, far).x * 1.5, u = dot(p, side) / 460., fade = exp(-d * .0021);
      float ray = textureLod(net, vec2(u + time * .008, time * .012), 3.).x * 2.5 + textureLod(net, vec2(u * 2.3 - time * .014, .37 + time * .019), 2.6).x * 1.5, open = 1., s = 6., k = sun.w > 0. ? 1.6 : 1.3;
      for (int i = 0; i < 17; i++) { vec2 r = p - L * s; if (s > 420.) break; open *= 1. - (sun.w > 0. ? .62 : .42) * textureLod(shade, r / dim, clamp(log2(s * .2 * (k - 1.) * 1.3), 0., 5.)).a * (1. - s / 430.); s *= k; }      // zur Sonne hin tasten: Steht etwas im Weg? Je weiter weg, desto weicher
      bright = mix(.2, 1., open); ray = smoothstep(.7, 1.9, ray); shaft = .13 * ray * bright * fade * smoothstep(0., 60., d); back *= (1. - .5 * near) * mix(.42, 1., bright) * (.62 + .5 * min(ca, 5.) * fade * bright); vec3 c = back * exp(-(.30 + d * .0021) * vec3(1.5, .34, .13)) * 1.35;
      c += mix(vec3(.02, .24, .38), vec3(.006, .06, .19), smoothstep(0., 420., d)) * (1. - exp(-.30 - d * .0024)) * (.4 + .6 * bright) + vec3(.13, .38, .50) * ray * bright * fade * smoothstep(0., 40., d) * .30; return pow(c, vec3(1. / 2.2));
    }
    void main() {
      vec2 p = glide(vec2(uv.x, 1. - uv.y) * dim, dim), w = F(p), at = (p - box.xy) / box.zw; float s = texture(S, at).x, f = max((mix(w.x, s, soft) - cut) / 1.4, max((w.y - .42) * .9 * (1. - .7 * smoothstep(.6, 1.6, s)), (s - 1.15) * .8)), al = clamp(f / max(fwidth(f), 1e-5) + .5, 0., 1.); if (al <= 0.) { o = vec4(0); return; }
      float z = smoothstep(deep.x, deep.y, dot(p - dim * .5, down)), t = high(p), e = size * .5, full, glint; vec3 n = vec3(0, 0, 1);
      if (t < 1.) { vec2 g = vec2(high(p + vec2(e, 0)) - high(p - vec2(e, 0)), high(p + vec2(0, e)) - high(p - vec2(0, e))) / (2. * e); n = normalize(vec3(-g * size * 2.4 * (1. - t), sqrt(1. - (1. - t) * (1. - t)) + .05)); }
      if (sun.x > .5) lake = vec4(look(p, n), 1); vec4 m = stuff(p, z, base, amp, full, glint); vec3 c = m.rgb; float cover = m.a; if (sun.x > .5) c *= mix(1., mix(.72, 1., bright) * (1.05 - .3 * smoothstep(0., 460., dot(p - dim * .5, down) - deep.x) + shaft), full); c = mix(c, vec3(.06, .015, .17), deep.z * z * max(full, base.w));
      // Haut: deckende Farbe glänzt wie Lack, klares Wasser spiegelt am Rand
      float rim = 1. - n.z, fres = (.04 + .8 * pow(rim, 2.6)) * smoothstep(.01, .2, rim), sh = shine(n); vec3 r = vec3(2. * n.z * n.xy, 0.), room = mix(vec3(.16, .16, .42), vec3(.9, .96, 1.), smoothstep(.4, -.9, r.y));
      vec3 glass = mix(c * (.82 + .3 * dot(n, vec3(-.395, -.677, .621))), room, fres) + c * .5 * smoothstep(.2, .85, rim) * smoothstep(.25, .95, dot(n.xy, vec2(.5, .866))); glass = mix(glass, vec3(1), .85 * sh); float ga = clamp(max(cover, fres) + .85 * sh, 0., 1.);
      float solid = max(full, base.w); vec3 q = mix(glass, wet(c, n, 1.), solid); float qa = mix(ga, 1., solid); q = mix(q, vec3(1., .98, .9), clamp(glint, 0., 1.)); qa = max(qa, glint); o = vec4(q * qa * al, qa * al);
    }`,
  // Sand: jedes Teilchen ein Häufchen aus einzelnen Körnern, zuerst (layer 0) der dunkle Grund, damit nichts durchscheint
  GRITV: `layout(location=0) in float ax; layout(location=1) in float ay; layout(location=12) in float as; uniform sampler2D S; uniform vec4 box; uniform vec2 dim, shift; uniform float size, zoom, layer; flat out float seed, damp; flat out vec2 turn;
    void main() { vec2 p = vec2(ax, ay) - shift; float k = fract(sin(as * 9871.37) * 43758.5453); gl_Position = as > 0. ? vec4(p.x / dim.x * 2. - 1., 1. - p.y / dim.y * 2., 0, 1) : vec4(3, 3, 3, 1); gl_PointSize = as * size * (layer < .5 ? 1.7 : 2.3) * zoom + 1.;
      seed = k; float a = k * 6.2831; turn = vec2(cos(a), sin(a)); damp = smoothstep(.5, 1.6, texture(S, (p - box.xy) / box.zw).x); }`,
  GRITF: `uniform float layer, zoom, size; flat in float seed, damp; flat in vec2 turn; out vec4 o;
    void main() { vec2 q = gl_PointCoord * 2. - 1.; float px = 1.7 / (size * zoom); vec3 c;
      if (layer < .5) { float d = length(q), al = clamp((1. - d) / (px * 1.4) , 0., 1.); if (al <= 0.) discard; c = mix(vec3(.66, .47, .25), vec3(.80, .61, .35), seed); c *= mix(1., .55, damp); o = vec4(c * al, al); return; }
      q = vec2(q.x * turn.x - q.y * turn.y, q.x * turn.y + q.y * turn.x); o = vec4(0);
      for (int i = 0; i < 6; i++) { float f = float(i), a = f * 2.39996 + seed * 3., h = fract(seed * (17.3 + f * 7.1)), d = sqrt((f + .4) / 6.) * .74, r = .23 + .11 * h; vec2 e = (q - vec2(cos(a), sin(a)) * d) / r; float l = dot(e, e), al = clamp((1. - sqrt(l)) * r / px, 0., 1.); if (al <= 0.) continue;
        vec2 w = vec2(e.x * turn.x + e.y * turn.y, -e.x * turn.y + e.y * turn.x); vec3 g = h < .1 ? vec3(.99, .95, .84) : h < .2 ? vec3(.63, .44, .25) : mix(vec3(.84, .65, .38), vec3(.98, .85, .57), fract(h * 5.7)); float t = .84 + .3 * dot(w, vec2(-.4, -.75)); g *= t; g *= mix(1., .58, damp); o = vec4(mix(o.rgb, g, al), max(o.a, al)); }
      if (o.a <= 0.) discard; o.rgb *= o.a; }`,
  init() {
    if (this.ok !== null) return this.ok;
    this.ok = false;
    try {
      const old = this.cv, cv = this.cv = old || document.createElement('canvas'), gl = this.gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return false;
      if (!old) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; }); if (!old) cv.addEventListener('webglcontextrestored', () => { this.gen++; this.ok = null; });         // so lange übernimmt die einfache Zeichnung, danach wird alles neu angelegt
      const make = (v, f, more = '') => {
        const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, this.HEAD + more + text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; at[u] = gl.getUniformLocation(p, u); } return { p, at };
      };
      this.dots = make(this.DOTS, this.DOTF); this.flow = make(this.QUAD, this.FLOW); this.calm = make(this.QUAD, this.CALM); this.comb = make(this.QUAD, this.COMB); this.look = make(this.QUAD, this.LIGHT + this.GLIDE + this.LOOK); this.make = make; const K = '#define STUFF\n'; this.dots2 = make(this.DOTS, this.DOTF, K); this.flow2 = make(this.QUAD, this.FLOW, K); this.move = make(this.QUAD, this.MOVE); this.move2 = make(this.QUAD, this.MOVE, K); this.calm2 = make(this.QUAD, this.CALM, K); this.look2 = make(this.QUAD, this.LIGHT + this.GLIDE + this.WEB + this.BODY + this.STUFF); this.sandy = make(this.GRITV, this.GRITF);
      this.none = gl.createVertexArray(); this.ok = gl.getError() === gl.NO_ERROR;
      const t = this.texture(8, 8), f = this.frame([t]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.ok = false; gl.deleteFramebuffer(f); gl.deleteTexture(t);
      this.slow = this.ok && this.probe();
    } catch (e) { this.ok = false; console.warn('Ohne Grafikkarte: ' + e.message); }
    return this.ok;
  },
  /* In Firefox kostet jeder Weg von der Grafikkarte aufs Blatt Zeit, und zwar je Bildpunkt. Dort wird nur der Ausschnitt geholt, in dem etwas ist, und jedes Bild nur einmal. */
  probe() {
    const v = document.createElement('canvas'), c = v.getContext('2d'), gl = this.gl, cv = this.cv; v.width = v.height = cv.width = cv.height = 512; let best = 1e9;
    for (let k = 0; k < 3 && best > 2.5; k++) { const at = performance.now(); for (let i = 0; i < 4; i++) { gl.clearColor(0, 0, 0, i / 9); gl.clear(gl.COLOR_BUFFER_BIT); c.drawImage(cv, 0, 0); } best = Math.min(best, performance.now() - at); } return best > 2.5;
  },
  /* Ziel für den Ausschnitt x, y, w, h (von oben gezählt) eines Bildes W × H. Zurück: woher man ihn danach nimmt, und um wie viel er verschoben ist */
  area(W, H, x, y, w, h) {
    const gl = this.gl, cv = this.cv, low = H - y - h, S = this.slow; if (S) { const a = w + 31 & ~31, b = h + 31 & ~31; if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } } else if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(S ? -x : 0, S ? -low : 0, W, H); return { from: S ? [cv, 0, cv.height - h, w, h] : [cv, x, cv.height - H + y, w, h], off: S ? [x, low] : [0, 0], at: S ? [0, 0, w, h] : [x, low, w, h] };
  },
  texture(w, h, two) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, two ? gl.RG16F : gl.RGBA16F, w, h, 0, two ? gl.RG : gl.RGBA, gl.FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  },
  frame(list) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); list.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; },
  pyramid(wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; },      // mit kleineren Fassungen für weiche Schatten
  /* das Lichtnetz dieses Augenblicks, höchstens einmal je Bild */
  netting(time) {
    const gl = this.gl; if (!this.netT || this.netGen !== this.gen) { this.netGen = this.gen; this.webs = this.make(this.NETV, this.NETF); this.netT = this.pyramid(gl.REPEAT); gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA16F, this.NET, this.NET); this.netF = this.frame([this.netT]); this.netAt = -1; } if (this.netAt === time) return this.netT; this.netAt = time;
    const N = typeof Pace === 'object' && Pace.level ? 90 : 140, { p, at } = this.webs; gl.bindFramebuffer(gl.FRAMEBUFFER, this.netF); gl.viewport(0, 0, this.NET, this.NET); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(p); gl.uniform1f(at.time, time * .9); gl.uniform1f(at.power, .052); gl.uniform1i(at.N, N); gl.uniform1f(at.dim, this.NET); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, N * N * 6); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.netT); gl.generateMipmap(gl.TEXTURE_2D); return this.netT;
  },
  /* Bildpunkte je Einheit: möglichst wie auf dem Schirm (z), aber nur so viele, wie das Gerät flüssig schafft; least darf es immer sein */
  zoom(z, w, h, least = 2) { const most = [2.6e6, 1.3e6, 7e5][typeof Pace === 'object' ? Pace.level : 0] * (view.dpr > 2 ? .6 : 1); return Math.min(z, Math.max(Math.min(view.dpr, least), Math.sqrt(most / (w * h)))); },
  rim(x, y, w, h) {                                      // leerer Rand um das fertige Bild, sonst schimmern beim Verkleinern Reste vom Bild davor herein
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); for (const q of [[x - 4, y - 4, w + 8, 4], [x - 4, y + h, w + 8, 4], [x - 4, y, 4, h], [x + w, y, 4, h]]) { gl.scissor(...q); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST);
  },
  use(q, set) { const gl = this.gl; gl.useProgram(q.p); let unit = 0; for (const k of Object.keys(set)) { const v = set[k], at = q.at[k]; if (at === undefined) continue; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(at, unit++); } else if (typeof v === 'number') gl.uniform1f(at, v); else gl['uniform' + v.length + 'fv'](at, v); } }
};

/* Das Farbbild eines Tanks */
class Dye {
  constructor(tank) { this.t = tank; this.key = ''; this.at = 0; }
  fit() {
    const t = this.t, gl = Gpu.gl, key = [t.w, t.h, t.s, t.cap, t.W, t.H, t.sharp, t.kinds, Gpu.gen].join(); const K = this.kinds = t.kinds;
    if (key === this.key) return; this.key = key; const alive = this.gen === Gpu.gen && this.d, was = alive && t.carry && !!this.e[0] === !!K ? [this.d[0], this.e[0]] : null; if (alive) this.free(was); this.gen = Gpu.gen; t.carry = false;
    this.M = t.s * 2.4; this.k = Math.min(1, 3.4 / t.s); this.CW = Math.ceil((t.w + 2 * this.M) * this.k); this.CH = Math.ceil((t.h + 2 * this.M) * this.k);
    this.FW = Math.ceil(t.w * t.sharp); this.FH = Math.ceil(t.h * t.sharp);
    this.a = Gpu.texture(this.CW, this.CH); this.b = Gpu.texture(this.CW, this.CH); this.mixed = K ? Gpu.texture(this.CW, this.CH) : null; this.coat = Gpu.frame(K ? [this.a, this.b, this.mixed] : [this.a, this.b]); this.s = [0, 1].map(() => Gpu.texture(this.CW, this.CH, !K)); this.fs = this.s.map(q => Gpu.frame([q])); this.v = Gpu.texture(t.W, t.H, true); this.vel = new Float32Array(t.W * t.H * 2);
    this.d = [0, 1].map(() => Gpu.texture(this.FW, this.FH)); this.e = K ? [0, 1].map(() => Gpu.texture(this.FW, this.FH)) : []; this.fd = this.d.map((q, i) => { const f = Gpu.frame(K ? [q, this.e[i]] : [q]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return f; });
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.buf = ['x', 'y', 'r', 'ye', 'b', 'top', 'age', 'vx', 'vy', ...K ? ['wat', 'oil', 'gum', 'sand', 'heat'] : [], 'seed', ...K ? ['gel'] : []].map((name, k) => { const i = name === 'seed' ? 14 : name === 'gel' ? 15 : k, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, t.cap * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 1, gl.FLOAT, false, 0, 0); return [name, b]; });
    gl.bindVertexArray(null); if (!was) return;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(Gpu.none); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fd[0]); gl.viewport(0, 0, this.FW, this.FH); Gpu.use(K ? Gpu.move2 : Gpu.move, K ? { D: was[0], E: was[1] } : { D: was[0] }); gl.drawArrays(gl.TRIANGLES, 0, 3); for (const q of was) if (q) gl.deleteTexture(q);
  }
  free(save) { const gl = Gpu.gl; if (!this.d) return; for (const q of [this.a, this.b, this.v, ...this.mixed ? [this.mixed] : [], ...this.s, ...this.d, ...this.e]) if (!save || !save.includes(q)) gl.deleteTexture(q); for (const q of [this.coat, ...this.fs, ...this.fd]) gl.deleteFramebuffer(q); for (const q of this.buf) gl.deleteBuffer(q[1]); gl.deleteVertexArray(this.vao); this.d = null; }
  clear() { if (!this.d) return; const gl = Gpu.gl; for (const f of this.fd) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  stream() {                                              // Geschwindigkeit je Zelle, über den Rand des Wassers hinaus fortgesetzt
    const { W, H, u, v, wu, wv } = this.t, o = this.vel, N = W * H, ok = this.ok && this.ok.length === N ? this.ok : (this.ok = new Uint8Array(N)); ok.fill(0);
    for (let c = 0; c < N; c++) { const r = c % W < W - 1 ? c + 1 : c, d = c + W < N ? c + W : c, a = wu[c] > 0, b = wu[r] > 0, e = wv[c] > 0, f = wv[d] > 0; o[2 * c] = a && b ? (u[c] + u[r]) / 2 : a ? u[c] : b ? u[r] : 0; o[2 * c + 1] = e && f ? (v[c] + v[d]) / 2 : e ? v[c] : f ? v[d] : 0; if (a || b || e || f) ok[c] = 1; }
    for (let turn = 2; turn < 4; turn++) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const c = j * W + i; if (ok[c]) continue; let n = 0, x = 0, y = 0; for (const q of [c - 1, c + 1, c - W, c + W]) if (ok[q] && ok[q] < turn) { n++; x += o[2 * q]; y += o[2 * q + 1]; }
      if (n) { o[2 * c] = x / n; o[2 * c + 1] = y / n; ok[c] = turn; }
    }
  }
  refresh() {                                             // Dichte, Strömung und Farbe auf den neuesten Stand bringen
    const t = this.t, gl = Gpu.gl, dt = Math.min(.05, t.time - this.at), n = t.n && Math.min(t.cap, t.n + t.mirror); this.fit();
    const box = this.box = [-this.M, -this.M, t.w + 2 * this.M, t.h + 2 * this.M], dim = [t.w, t.h]; gl.disable(gl.DEPTH_TEST);
    if (dt > 0 || t.fresh) {
      this.at = t.time; t.fresh = false; gl.bindVertexArray(this.vao);
      for (const [k, b] of this.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, t[k], 0, n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.coat); gl.viewport(0, 0, this.CW, this.CH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const K = this.kinds; Gpu.use(K ? Gpu.dots2 : Gpu.dots, { box: [t.X + box[0], t.Y + box[1], box[2], box[3]], dot3: [4.4 * t.s * this.k, t.time, 4.84] }); if (n) gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND); gl.bindVertexArray(Gpu.none); this.stream();
      for (const i of [0, 1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs[i]); Gpu.use(K ? Gpu.calm2 : Gpu.calm, { B: i ? this.s[0] : this.b, K: this.mixed, dim, box, way: i ? [0, 1] : [1, 0], size: t.s, first: 1 - i }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.W, t.H, gl.RG, gl.FLOAT, this.vel);
      const grid = [t.gx0 - t.X, t.gy0 - t.Y, t.W * t.C, t.H * t.C]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs[0]); Gpu.use(Gpu.comb, { S: this.s[1], V: this.v, dim, box, grid, size: t.s }); gl.drawArrays(gl.TRIANGLES, 0, 3); this.s.reverse(); this.fs.reverse();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fd[1]); gl.viewport(0, 0, this.FW, this.FH);
      Gpu.use(K ? Gpu.flow2 : Gpu.flow, { E: this.e[0], K: this.mixed, soak: t.smear, heal: t.heal * t.s, pure: t.pure, lone0: t.lone, D: this.d[0], V: this.v, A: this.a, B: this.b, dim, texel: [1 / this.FW, 1 / this.FH], box, grid, dt, melt: clamp((t.melt || 0) + 1 - Math.exp(-t.fuse * dt), 0, .8), part: t.part, tint: t.tint, quick: 1 - Math.pow(1 - t.quick, dt * 60) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.d.reverse(); this.e.reverse(); this.fd.reverse();
    }
  }
  /* Rückwand und Schattenkarte auf die Grafikkarte bringen; ohne sie zeichnet das Wasser wie immer */
  sun(s) {
    if (!s || !this.kinds) return { sun: [0, 0, 1, 0] }; const gl = Gpu.gl, put = (t, cv) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); };
    if (!this.wallT || this.lit !== Gpu.gen) { this.lit = Gpu.gen; this.wallT = Gpu.pyramid(gl.CLAMP_TO_EDGE); this.shadeT = Gpu.pyramid(gl.CLAMP_TO_EDGE); this.wallOf = null; } gl.activeTexture(gl.TEXTURE0); if (this.wallOf !== s.wall) { put(this.wallT, s.wall); this.wallOf = s.wall; } put(this.shadeT, s.shade); return { sun: [1, .35, .937, typeof Pace === 'object' && Pace.level ? 1 : 0], wall: this.wallT, shade: this.shadeT, net: Gpu.netting(this.t.time) };
  }
  /* c: Zeichenfläche in Bildpunkten. look: shade 0–1 Tiefe, gx und gy Richtung nach unten, base Grundfarbe eines Skins */
  draw(c, alpha, look) {
    this.refresh(); const t = this.t, gl = Gpu.gl, box = this.box, dim = [t.w, t.h], sun = this.sun(look.sun);
    /* Bildpunkt auf Bildpunkt: Das Becken wird genau so fein gerechnet, wie es auf dem Schirm steht, auch wenn das Spielfeld vergrößert ist. Sonst wird es beim Vergrößern weich. */
    const M = c.getTransform(), z = Math.hypot(M.a, M.b) || 1, flat = M.a > 0 && Math.abs(M.b) < 1e-6, q = Gpu.zoom(z, t.w, t.h, look.fine), px = Math.round(M.a * t.X + M.e), py = Math.round(M.d * t.Y + M.f), pw = Math.max(1, (t.whole ? c.canvas.width : Math.round(M.a * (t.X + t.w) + M.e)) - px), ph = Math.max(1, (t.whole ? c.canvas.height : Math.round(M.d * (t.Y + t.h) + M.f)) - py);
    const w = Math.max(1, Math.round(flat ? pw * q / z : t.w * q)), h = Math.max(1, Math.round(flat ? ph * q / z : t.h * q)), l = Math.hypot(look.gx, look.gy) || 1, ux = look.gx / l, uy = look.gy / l, far = (Math.abs(ux) * t.w + Math.abs(uy) * t.h) / 2, span = Math.max(20, t.n * t.area / (Math.abs(uy) * t.w + Math.abs(ux) * t.h + 1));
    const [bx, by, bw, bh] = Gpu.slow ? this.wet(w, h) : [0, 0, w, h]; if (bw < 1 || bh < 1) { t.copy = null; return; } const to = Gpu.area(w, h, bx, by, bw, bh); gl.bindVertexArray(Gpu.none);
    const base = look.base || [0, 0, 0], amp = look.amp || [0, 0, 0, 0], r = t.core;
    Gpu.use(this.kinds ? Gpu.look2 : Gpu.look, { E: this.e[0], K: this.mixed, V: this.v, grid: [t.gx0 - t.X, t.gy0 - t.Y, t.W * t.C, t.H * t.C], ahead: t.calm > 40 ? 0 : clamp(t.ahead || 0, -.025, .025), time: t.time + (t.ahead || 0), relief: t.relief, S: this.s[1], soft: look.soft === undefined ? .55 : look.soft, D: this.d[0], A: this.a, B: this.b, dim, down: [ux, uy], box, core: r ? [r.x - t.X, r.y - t.Y, r.w, r.r] : [0, 0, 0, 0], base: [...base.map(v => v / 255), look.base ? look.tint || .62 : 0], amp: [amp[0] / 255, amp[1] / 255, amp[2] / 255, amp[3]], deep: [far - span, far, look.shade || 0], size: t.s, cut: look.cut || 1.9, vivid: look.base ? 0 : t.vivid, ...sun }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.kinds && t.sandy && t.n) { gl.bindVertexArray(this.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const layer of [0, 1]) { Gpu.use(Gpu.sandy, { S: this.s[1], box, dim, shift: [t.X, t.Y], size: t.s, zoom: q, layer }); gl.drawArrays(gl.POINTS, 0, t.n); } gl.disable(gl.BLEND); gl.bindVertexArray(Gpu.none); }
    Gpu.rim(...to.at); t.copy = to.from;
    if (Gpu.slow) { const v = this.keep || (this.keep = document.createElement('canvas')), g = v.getContext('2d'); if (v.width < bw || v.height < bh) { v.width = Math.max(v.width, bw); v.height = Math.max(v.height, bh); } g.clearRect(0, 0, bw, bh); g.drawImage(...to.from, 0, 0, bw, bh); t.copy = [v, 0, 0, bw, bh]; }
    const kx = pw / w, ky = ph / h; t.lies = flat ? [px + bx * kx, py + by * ky, bw * kx, bh * ky] : null; t.part4 = [t.X + bx / w * t.w, t.Y + by / h * t.h, bw / w * t.w, bh / h * t.h]; t.stamp(c, alpha);
  }
  wet(w, h) {                                             // der Ausschnitt in Bildpunkten, in dem überhaupt Flüssigkeit ist
    const { n, x, y, X, Y, s } = this.t; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const a = x[i], b = y[i]; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; } if (!n) return [0, 0, 0, 0];
    const m = 3.2 * s, kx = w / this.t.w, ky = h / this.t.h, a = Math.max(0, Math.floor((x0 - X - m) * kx)), b = Math.max(0, Math.floor((y0 - Y - m) * ky)); return [a, b, Math.min(w, Math.ceil((x1 - X + m) * kx)) - a, Math.min(h, Math.ceil((y1 - Y + m) * ky)) - b];
  }
}

/* =====================================================================
   WUCHT  –  Räder, Federn, Strecken, Geschosse, Explosionen und Bruch
   Nur für engine/platsch-engine.js. Platsch selbst braucht das nicht,
   aber die Seiten rennen/ und waffen/. Baut auf bodies.js auf:
   Rad       sitzt an einer Feder, die nur in eine Richtung nachgibt. Der
             Motor dreht es, den Vortrieb macht allein die Reibung.
   Strecke   eine Linie aus vielen Stücken, beliebig lang, auch als Looping.
             Fest ist nur die Seite, von der man kommt.
   Geschoss  Wer in einem Schritt weiter fliegt, als er groß ist, tastet
             seinen Weg vorher ab. So geht keine Kugel durch eine Wand.
   Bruch     Ein Aufprall überträgt Schwung. Ist er größer, als der Körper
             aushält, zerfällt er um die getroffene Stelle in Splitter.
             Ein Schnitt teilt genau an einer Geraden.
   Explosion schiebt weg, was sie sieht. Hinter einer Mauer ist Schutz.
   ===================================================================== */
Object.assign(MATTER, {                                   // tough: so viel Schwung je Fläche hält es aus
  glas: { name: 'Glas', dens: 1.1, mu: .4, hop: .03, tough: 170 }, fass: { name: 'Fass', dens: .8, mu: .5, hop: .1, tough: 420 }, dose: { name: 'Dose', dens: .4, mu: .5, hop: .15 },
  reifen: { name: 'Reifen', dens: .5, mu: 1.6, hop: .05 }, wagen: { name: 'Wagen', dens: .55, mu: .3, hop: .05 }, rakete: { name: 'Rakete', dens: 1.6, mu: .4, hop: 0 }, bombe: { name: 'Bombe', dens: 2, mu: .6, hop: .15 }, pfosten: { name: 'Pfosten', dens: 1, mu: .6, hop: 0 }
});
for (const [k, tough] of [['kiste', 330], ['brett', 300], ['stein', 1500], ['eis', 260], ['boot', 420]]) if (MATTER[k]) MATTER[k].tough = tough;

const Shape = {
  area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a) / 2; },
  half(p, x, y, nx, ny) {                                 // was von einem Vieleck auf der Seite liegt, in die n zeigt
    const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], d = (a[0] - x) * nx + (a[1] - y) * ny, e = (b[0] - x) * nx + (b[1] - y) * ny; if (d >= 0) out.push(a); if (d >= 0 !== e >= 0) { const t = d / (d - e); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out;
  },
  outline(q) { if (!q.r) return q.L.map(v => v.slice()); const n = Math.max(12, Math.min(24, q.r | 0)); return Array.from({ length: n }, (_, i) => [q.lx + Math.cos(i / n * 2 * Math.PI) * q.r, q.ly + Math.sin(i / n * 2 * Math.PI) * q.r]); },
  cross(x0, y0, x1, y1, x2, y2, x3, y3) { const a = x1 - x0, b = y1 - y0, c = x3 - x2, d = y3 - y2, k = a * d - b * c; if (Math.abs(k) < 1e-9) return -1; const t = ((x2 - x0) * d - (y2 - y0) * c) / k, u = ((x2 - x0) * b - (y2 - y0) * a) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1; }      // wo schneidet die erste Strecke die zweite?
};

/* ---- Strecke: viele kurze Stücke, nach x in Fächer sortiert ---- */
class Track {
  constructor() { this.segs = []; this.tips = []; this.lines = []; this.box = new Map(); this.B = 96; }
  add(points, { mu = .6, hop = 0, layer = 0, both = false } = {}) {      // Die feste Seite liegt rechts vom Weg: Von links nach rechts gezeichnet, steht man oben drauf
    const line = { points, layer, both, on: true, rock: { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, mu, hop, id: 0, dx: 0, dy: 0, dc: 1, ds: 0 } }; this.lines.push(line);
    let last = null; const far = 34, join = (p, s) => { if (both) { p.next = s; s.prev = p; return; } const up = s.tx * p.nx + s.ty * p.ny; if (!p.next) { p.next = s; p.over = up > 1e-4 ? far : 0; } if (!s.prev) { s.prev = p; s.early = up > 1e-4 ? far : 0; } }, same = (x, y, u, v) => Math.abs(x - u) + Math.abs(y - v) < .5;
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1], l = Math.hypot(x1 - x0, y1 - y0); if (l < .01) continue; const s = { x0, y0, x1, y1, l, tx: (x1 - x0) / l, ty: (y1 - y0) / l, nx: (y1 - y0) / l, ny: -(x1 - x0) / l, line, id: this.segs.length, prev: null, next: null, early: 0, over: 0 }; this.segs.push(s); if (last) join(last, s); else if (!both) for (const q of this.segs) if (q !== s && !q.line.both && same(q.x1, q.y1, x0, y0)) join(q, s); last = s;      // early, over: Steigt der Nachbar an, gilt die Gerade schon ein Stück davor. An einer Kuppe nicht, sonst bliebe ein Rad an der Naht hängen
     
      for (let k = Math.floor((Math.min(x0, x1) - 40) / this.B); k <= Math.floor((Math.max(x0, x1) + 40) / this.B); k++) { if (!this.box.has(k)) this.box.set(k, []); this.box.get(k).push(s); }
    } if (last && !both) for (const q of this.segs) if (q !== last && !q.line.both && same(q.x0, q.y0, last.x1, last.y1)) join(last, q); return line;
  }
  drop(line) { this.lines = this.lines.filter(q => q !== line); const old = this.lines; Object.assign(this, new Track()); for (const q of old) { const l = this.add(q.points, { layer: q.layer, both: q.both }); this.lines.pop(); this.lines.push(Object.assign(q, { rock: q.rock })); for (const s of this.segs) if (s.line === l) s.line = q; } }
  near(x0, x1, y0, y1, layer, out) {                      // Stücke in diesem Rechteck
    const a = Math.floor(x0 / this.B), b = Math.floor(x1 / this.B), mark = this.mark = (this.mark || 0) + 1; out.length = 0;
    for (let k = a; k <= b; k++) for (const s of this.box.get(k) || []) if (s.seen !== mark && s.line.on && (!s.line.layer || s.line.layer === layer) && Math.min(s.x0, s.x1) <= x1 && Math.max(s.x0, s.x1) >= x0 && Math.min(s.y0, s.y1) - 40 <= y1 && Math.max(s.y0, s.y1) >= y0) { s.seen = mark; out.push(s); } return out;
  }
}

/* ---- Rad an einer Feder ---- */
class Wheel {
  constructor(a, b, axis, { hz = 4, damp = .7, up = 16, down = 12 } = {}) { const [x, y] = [b.x, b.y]; Object.assign(this, { kind: 'wheel', a, b, p: a.local(x, y), q: [0, 0], axis, hz, damp, up, down, speed: 0, force: 0, ix: 0, iy: 0, is: 0, il: 0, ih: 0, im: 0, gone: 0 }); }
  arms() { const { a } = this, c = Math.cos(a.a), s = Math.sin(a.a), ax = this.ux = this.axis[0] * c - this.axis[1] * s, ay = this.uy = this.axis[0] * s + this.axis[1] * c; this.s1 = (this.sx + this.rax) * ay - (this.sy + this.ray) * ax; this.s2 = this.rbx * ay - this.rby * ax; this.a1 = (this.sx + this.rax) * ax + (this.sy + this.ray) * ay; this.a2 = this.rbx * ax + this.rby * ay; }
  warm(w) { w.ends(this); this.arms(); this.push(this.is + this.il - this.ih, this.ix); this.a.w -= this.im * this.a.ii; this.b.w += this.im * this.b.ii; }
  push(along, side) { const { a, b, ux, uy } = this, x = along * ux - side * uy, y = along * uy + side * ux; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (along * this.s1 + side * this.a1) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (along * this.s2 + side * this.a2) * b.ii; }
  tie(w, soft, h, bias) {
    w.ends(this); this.arms(); const { a, b, ux, uy } = this, m = a.im + b.im, C = this.gone = this.sx * ux + this.sy * uy, k = 1 / (m + a.ii * this.s1 ** 2 + b.ii * this.s2 ** 2), rate = () => ux * (b.vx - a.vx) + uy * (b.vy - a.vy) + this.s2 * b.w - this.s1 * a.w;
    const most = this.force * h, was = this.im; this.im = clamp(was - (b.w - a.w - this.speed) / (a.ii + b.ii), -most, most); a.w -= (this.im - was) * a.ii; b.w += (this.im - was) * b.ii;
    const f = Bodies.soft(this.hz, this.damp, h); let p = -k * f.mass * (rate() + f.rate * C) - f.keep * this.is; this.is += p; this.push(p, 0);      // die Feder
    const end = (d, v, i) => { let go = 0, mass = 1, keep = 0; if (d > 0) go = d / h; else if (bias) { go = soft.rate * d; mass = soft.mass; keep = soft.keep; } return Math.max(0, i - k * mass * (v + go) - keep * i); };      // Anschläge: weiter gibt sie nicht nach
    p = end(C + this.up, rate(), this.il); this.push(p - this.il, 0); this.il = p; p = end(this.down - C, -rate(), this.ih); this.push(this.ih - p, 0); this.ih = p;
    const e = -this.sx * uy + this.sy * ux, v = -uy * (b.vx - a.vx) + ux * (b.vy - a.vy) + this.a2 * b.w - this.a1 * a.w, q = 1 / (m + a.ii * this.a1 ** 2 + b.ii * this.a2 ** 2); p = bias ? -q * soft.mass * (v + soft.rate * e) - soft.keep * this.ix : -q * v; this.ix += p; this.push(0, p);      // quer dazu bleibt es, wo es ist
  }
}
/* ---- Feder zwischen zwei Punkten: zieht und drückt ---- */
class Spring {
  constructor(w, a, b, p, q, { length, hz = 2.5, damp = .15 } = {}) { Object.assign(this, { kind: 'spring', a, b, p, q, hz, damp, ix: 0, iy: 0 }); w.ends(this); this.len = length || Math.hypot(this.sx, this.sy); }
  dir(w) { w.ends(this); const l = this.l = Math.hypot(this.sx, this.sy) || 1; this.nx = this.sx / l; this.ny = this.sy / l; return this.a || w.rock; }
  push(a, p) { const { b, nx, ny } = this; a.vx -= nx * p * a.im; a.vy -= ny * p * a.im; a.w -= (this.rax * ny - this.ray * nx) * p * a.ii; b.vx += nx * p * b.im; b.vy += ny * p * b.im; b.w += (this.rbx * ny - this.rby * nx) * p * b.ii; }
  warm(w) { this.push(this.dir(w), this.ix); }
  tie(w, soft, h) { const a = this.dir(w), { b, nx, ny, rax, ray, rbx, rby } = this, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, k = 1 / (a.im + b.im + a.ii * ca * ca + b.ii * cb * cb), v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny, f = Bodies.soft(this.hz, this.damp, h), p = -k * f.mass * (v + f.rate * (this.l - this.len)) - f.keep * this.ix; this.ix += p; this.push(a, p); }
}

Object.assign(Bodies.prototype, {
  /* ---- Strecke unter einem Körper ---- */
  ride(b) {
    if (!b.im) return; const T = this.track, m = Math.min(36, b.reach), L = T.near(b.x0 - m, b.x1 + m, b.y0 - m, b.y1 + m, b.layer || 1, this.under || (this.under = [])), deep = 26, K = b.id + '|t'; if (!L.length) return;
    for (let k = 0; k < b.parts.length; k++) {
      const q = b.parts[k]; for (const s of L) {
        const R = s.line.rock; if (q.r) {                 // Kreis: nächster Punkt auf dem Stück
          const u = q.x - s.x0, v = q.y - s.y0, t = u * s.tx + v * s.ty, d = u * s.nx + v * s.ny, both = s.line.both;
          if (t >= -s.early && t <= s.l + s.over) { const n = both && d < 0 ? -1 : 1, e = d * n; if (e > -deep && e < q.r + m) this.hit(R, b, K + s.id + ',' + k, s.nx * n, s.ny * n, q.x - s.nx * n * q.r, q.y - s.ny * n * q.r, e - q.r); continue; }
          if (d < 0 && !both) continue; const p = s.prev; if (t < 0) { if (p && (q.x - p.x0) * p.tx + (q.y - p.y0) * p.ty < p.l) continue; const l = Math.hypot(u, v) || 1; if (l < q.r + m) this.hit(R, b, K + s.id + 'a' + k, u / l, v / l, s.x0, s.y0, l - q.r); continue; }
          if (s.next) continue; const x = q.x - s.x1, y = q.y - s.y1, l = Math.hypot(x, y) || 1; if (l < q.r + m) this.hit(R, b, K + s.id + 'e' + k, x / l, y / l, s.x1, s.y1, l - q.r); continue;
        }
        for (let i = 0; i < q.n; i++) { const u = q.X[i] - s.x0, v = q.Y[i] - s.y0, t = u * s.tx + v * s.ty, d = u * s.nx + v * s.ny, n = s.line.both && (b.x - s.x0) * s.nx + (b.y - s.y0) * s.ny < 0 ? -1 : 1; if (t >= -s.early && t <= s.l + s.over && d * n < m && d * n > -deep) this.hit(R, b, K + s.id + ',' + k + ',' + i, s.nx * n, s.ny * n, q.X[i], q.Y[i], d * n); }
        if (s.early) continue; const o = this.tip || (this.tip = [0, 0]), d = Bodies.skin(q, s.x0, s.y0, m, o); if (d < m && d > -deep && (-o[0] * s.nx - o[1] * s.ny > .3 || s.line.both)) this.hit(R, b, K + s.id + 'v' + k, -o[0], -o[1], s.x0, s.y0, d);      // eine Kuppe unter einer geraden Kante
      }
    }
  },
  /* ---- schnelle Körper tasten ihren Weg ab ---- */
  rush(dt) {
    for (const b of this.list) {
      if (!b.swift) continue; const v = Math.hypot(b.vx, b.vy), far = v * dt, r = b.r || Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2; if (far < Math.max(6, r * .5)) continue; const ux = b.vx / v, uy = b.vy / v; let best = 1e9;
      for (const e of [0, -.85, .85]) { const h = this.ray(b.x - uy * e * r, b.y + ux * e * r, b.x + ux * (far + r) - uy * e * r, b.y + uy * (far + r) + ux * e * r, b); if (h) best = Math.min(best, h.t * (far + r) - r * (e ? .5 : 1)); }
      if (best < far) { const go = Math.max(0, best - .5); b.x += ux * go; b.y += uy * go; b.place(); }
    }
  },
  /* ---- Strahl: der erste Treffer zwischen zwei Punkten ---- */
  ray(x0, y0, x1, y1, skip, solid) {
    const lx = Math.min(x0, x1), hx = Math.max(x0, x1), ly = Math.min(y0, y1), hy = Math.max(y0, y1), dx = x1 - x0, dy = y1 - y0; let t = 1.0001, hit = null; const take = (k, nx, ny, body) => { if (k >= 0 && k < t) { t = k; hit = { t: k, x: x0 + dx * k, y: y0 + dy * k, nx, ny, body }; } };
    for (const b of this.list) {
      if (b === skip || b.thin || b.x1 < lx || b.x0 > hx || b.y1 < ly || b.y0 > hy || skip && (this.apart.has(this.key(skip, b)) || skip.group & b.group) || solid && b.im && b.m < solid) continue;
      for (const q of b.parts) {
        if (q.r) { const u = x0 - q.x, v = y0 - q.y, A = dx * dx + dy * dy, B = u * dx + v * dy, C = u * u + v * v - q.r * q.r, D = B * B - A * C; if (D < 0 || C < 0) continue; const k = (-B - Math.sqrt(D)) / A; take(k, (u + dx * k) / q.r, (v + dy * k) / q.r, b); continue; }
        let a = 0, e = 1, at = -1, ok = true; for (let i = 0; i < q.n && ok; i++) { const d = (x0 - q.X[i]) * q.NX[i] + (y0 - q.Y[i]) * q.NY[i], g = dx * q.NX[i] + dy * q.NY[i]; if (Math.abs(g) < 1e-9) { if (d > 0) ok = false; } else { const k = -d / g; if (g < 0) { if (k > a) { a = k; at = i; } } else if (k < e) e = k; if (a > e) ok = false; } } if (ok && at >= 0) take(a, q.NX[at], q.NY[at], b);
      }
    }
    if (this.track) for (const s of this.track.near(lx, hx, ly, hy, skip && skip.layer || 1, this.over || (this.over = []))) { if (!s.line.both && dx * s.nx + dy * s.ny > 0) continue; const k = Shape.cross(x0, y0, x1, y1, s.x0, s.y0, s.x1, s.y1), n = dx * s.nx + dy * s.ny > 0 ? -1 : 1; take(k, s.nx * n, s.ny * n, null); }
    if (dx < 0) take(-x0 / dx, 1, 0, null); if (dx > 0) take((this.w - x0) / dx, -1, 0, null); if (dy > 0) take((this.h - y0) / dy, 0, -1, null); if (dy < 0 && !this.open) take(-y0 / dy, 0, 1, null);
    const L = this.land; if (L && L.busy) { const l = Math.hypot(dx, dy), o = [0, 0]; for (let d = 0, i = 0; d < l * Math.min(1, t) && i < 90; i++) { const e = this.dist(x0 + dx * d / l, y0 + dy * d / l, o); if (e < 1.2) { take(d / l, o[0], o[1], null); break; } d += Math.max(2, e * .9); } }
    return hit;
  },

  /* ---- Bruch ---- */
  LIMIT: 110, DUST: 230,
  after(dt) {
    const hurt = new Map(), bang = new Set(); for (const q of this.cons) {
      if (!q.fresh || !(q.top > 0) || q.was > -45) continue; const { a, b } = q, J = -q.was * q.mn; if (a.thin || b.thin) continue; if (this.tell && J > 9e3) this.tell('hit', { a: a.id ? a : null, b, x: q.x, y: q.y, force: J, speed: -q.was });
      for (const [k, o] of [[a, b], [b, a]]) { if (!k.id || !k.im) continue; k.shock = Math.max(k.shock || 0, J); if (k.touch && k.boom && !(o.group & k.group)) bang.add(k); if (k.tough && J > k.tough * k.area && (!hurt.has(k) || hurt.get(k).J < J)) hurt.set(k, { J, x: q.x, y: q.y, by: o }); }
    }
    for (const [b, q] of hurt) { if (bang.has(b)) continue; if (b.boom) { b.fuse = Math.min(b.fuse || 9, .03); continue; } const o = q.by, gone = this.shatter(b, q.x, q.y, clamp(3 + q.J / (b.tough * b.area) * 1.2 | 0, 4, 8), q.J); if (gone && o.swift && o.im) { o.vx = lerp(o.vx, o.sx, .62); o.vy = lerp(o.vy, o.sy, .62); } }
    for (const b of this.list) { if (b.fuse > 0 && (b.fuse -= dt) <= 0) bang.add(b); if (b.life !== undefined && (b.life -= dt) <= 0) b.out = true; if (b.push) { const c = Math.cos(b.a), s = Math.sin(b.a), e = Math.atan2(b.vy, b.vx) - b.a; b.vx += (c * b.push - this.gx) * dt; b.vy += (s * b.push - this.gy) * dt; b.w = Math.atan2(Math.sin(e), Math.cos(e)) * 9; if (this.tell) this.tell('trail', b); } }
    for (const b of bang) if (this.list.includes(b)) { this.drop(b); if (this.burst) this.burst(b); }
    if (this.list.some(b => b.out)) for (const b of this.list.filter(q => q.out)) this.drop(b);
    if (this.list.length > this.LIMIT) { const old = this.list.filter(b => b.look && b.life === undefined && b.area < 900).slice(0, this.list.length - this.LIMIT); for (const b of old) b.life = .4 + Math.random(); }
  },
  piece(b, p) {                                           // ein Stück aus einem Körper, mit seinem Bild und seinem Schwung
    const k = new Body(b.kind, b.x, b.y, [{ p }], { a: b.a, mu: b.mu, hop: b.hop * .5, dens: b.dens, layer: b.layer, look: b.look ? { ...b.look } : { kind: b.kind, bw: b.bw, bh: b.bh, r: b.r, rad: b.rad, id: b.id, u: 0, v: 0, paint: b.paint, ...(b.parts.length > 1 ? { parts: b.parts, off: b.off, len: b.len, wall: b.wall } : {}) } }); k.look.u += k.off[0]; k.look.v += k.off[1]; if (b.tough && k.area > 1100) k.tough = b.tough * 1.5; if (k.area < 620) k.life = 2.2 + Math.random() * 2.6; k.vx = b.vx - b.w * (k.y - b.y); k.vy = b.vy + b.w * (k.x - b.x); k.w = b.w; if (b.shards) Object.assign(k, b.shards); return k;      // shards: was für alle Bruchstücke gelten soll
  },
  shatter(b, x, y, n = 5, force = 0) {
    const [u, v] = b.local(x, y), out = [], seeds = []; for (let i = 0; i < n; i++) { const a = (i + Math.random() * .8) / n * 2 * Math.PI, d = b.far * (i % 2 ? .3 + Math.random() * .2 : .65 + Math.random() * .4); seeds.push([u * .55 + Math.cos(a) * d, v * .55 + Math.sin(a) * d]); }
    for (const q of b.parts) { const p = Shape.outline(q); for (const s of seeds) { let z = p; for (const t of seeds) if (t !== s && z.length > 2) z = Shape.half(z, (s[0] + t[0]) / 2, (s[1] + t[1]) / 2, s[0] - t[0], s[1] - t[1]); if (z.length > 2) out.push(z); } }
    this.drop(b); const kick = Math.min(260, force * b.im * .35), all = []; for (const p of out) { if (Shape.area(p) < this.DUST || this.list.length > this.LIMIT * 1.15) { if (Shape.area(p) > 40 && this.tell) { const c = Math.cos(b.a), s = Math.sin(b.a), q = p[0]; this.tell('chip', { kind: b.kind, x: b.x + q[0] * c - q[1] * s, y: b.y + q[0] * s + q[1] * c, vx: b.vx, vy: b.vy }); } continue; } const k = this.piece(b, p), dx = k.x - x, dy = k.y - y, l = Math.hypot(dx, dy) || 1; k.vx += dx / l * kick; k.vy += dy / l * kick; k.w += (Math.random() - .5) * kick * .04; this.add(k); all.push(k); }
    if (this.tell) this.tell('break', { body: b, kind: b.kind, x, y, pieces: all }); return all;
  },
  slice(x0, y0, x1, y1) {                                 // ein Schnitt: teilt alles, was die Gerade ganz durchquert, auch Seile
    let n = 0; const nx = y1 - y0, ny = x0 - x1; for (const b of this.list.slice()) {
      if (b.thin || b.whole || !b.im) continue; const c = Math.cos(b.a), s = Math.sin(b.a), [ax, ay] = b.local(x0, y0), [ex, ey] = b.local(x1, y1), mx = nx * c + ny * s, my = ny * c - nx * s, dx = ex - ax, dy = ey - ay, L2 = dx * dx + dy * dy; let hit = false;
      for (const q of b.parts) { const p = Shape.outline(q); let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i++) { const e = p[i], f = p[(i + 1) % p.length], d = (e[0] - ax) * mx + (e[1] - ay) * my, g = (f[0] - ax) * mx + (f[1] - ay) * my; if (d >= 0 === g >= 0) continue; const t = d / (d - g), k = ((e[0] + (f[0] - e[0]) * t - ax) * dx + (e[1] + (f[1] - e[1]) * t - ay) * dy) / L2; lo = Math.min(lo, k); hi = Math.max(hi, k); } if (hi > lo && lo > -.04 && hi < 1.04) hit = true; } if (!hit) continue;
      if (b.boom) { b.fuse = .05; n++; continue; } const halves = [[], []]; for (const q of b.parts) { const p = Shape.outline(q); for (const e of [0, 1]) { const z = Shape.half(p, ax, ay, e ? mx : -mx, e ? my : -my); if (z.length > 2 && Shape.area(z) > 30) halves[e].push(z); } } if (!halves[0].length || !halves[1].length) continue;
      const loose = this.drop(b), pair = halves.map(l => { const k = this.piece(b, l[0]); if (l.length === 1) return this.add(k); const w = new Body(b.kind, b.x, b.y, l.map(p => ({ p })), { a: b.a, mu: b.mu, hop: b.hop, dens: b.dens, layer: b.layer, look: { ...k.look, u: 0, v: 0 } }); if (b.look) { w.look.u = b.look.u; w.look.v = b.look.v; } w.look.u += w.off[0]; w.look.v += w.off[1]; w.vx = k.vx; w.vy = k.vy; w.w = b.w; return this.add(w); });
      const l = Math.hypot(nx, ny) || 1; pair.forEach((k, i) => { const e = i ? 1 : -1; k.vx += nx / l * e * 16; k.vy += ny / l * e * 16; }); n++; if (this.tell) this.tell('cut', { body: b, kind: b.kind, x: b.x, y: b.y, pieces: pair }); this.tieBack(loose, b, pair);
    }
    for (const r of this.joints.filter(j => j.nodes)) { const p = [r.a ? r.a.world(...r.p) : r.p, ...r.nodes.map(b => [b.x, b.y]), r.b ? r.b.world(...r.q) : r.q]; for (let i = 0; i + 1 < p.length; i++) if (Shape.cross(x0, y0, x1, y1, ...p[i], ...p[i + 1]) >= 0) { this.snip(r, i); n++; break; } }
    return n;
  },
  tieBack(loose, b, pair) {                               // Hing der Körper an einem Gelenk, hängt danach das Stück daran, an dem es saß
    for (const j of loose) { if (j.kind === 'hand' || j.nodes) continue; const mine = j.b === b ? 'b' : 'a', c = Math.cos(b.a), s = Math.sin(b.a), l = mine === 'b' ? j.q : j.p, x = b.x + l[0] * c - l[1] * s, y = b.y + l[0] * s + l[1] * c, k = pair.find(q => q.has(x, y, 3)); if (!k) continue; if (mine === 'b') { j.b = k; j.q = k.local(x, y); } else { j.a = k; j.p = k.local(x, y); } this.joints.push(j); }
    for (const j of loose) if (j.nodes) { const end = j.b === b ? 'b' : 'a', near = end === 'b' ? j.nodes[j.nodes.length - 1] : j.nodes[0], l = this.joints.find(q => !q.nodes && q.kind === 'rope' && (q.a === near && pair.includes(q.b) || q.b === near && pair.includes(q.a))); if (!l) { (this.loose = this.loose || []).push(j.nodes); continue; } const k = pair.includes(l.a) ? l.a : l.b; j[end] = k; j[end === 'b' ? 'q' : 'p'] = (l.a === k ? l.p : l.q).slice(); this.joints.push(j); for (const e of j.nodes) this.apart.add(this.key(k, e)); }
  },
  snip(r, i) {                                            // ein Seil zwischen zwei Gliedern durchtrennen
    const a = i ? r.nodes[i - 1] : r.a, b = i < r.nodes.length ? r.nodes[i] : r.b, head = r.nodes.slice(0, i), tail = r.nodes.slice(i); this.joints = this.joints.filter(j => j !== r && !(j.kind === 'rope' && !j.nodes && (j.a === a && j.b === b || j.a === b && j.b === a || !a && !j.a && j.b === b || !b && !j.a && j.b === a)));
    this.loose = this.loose || []; if (head.length) this.loose.push(Object.assign(head, { a: r.a, p: r.p })); if (tail.length) this.loose.push(Object.assign(tail, { b: r.b, q: r.q })); for (const k of r.nodes) k.life = 6 + Math.random() * 2; this.still = 0;
  },

  /* ---- Explosion ---- */
  seen(x, y, b) {                                         // welcher Teil des Körpers liegt offen da?
    const P = [[b.x, b.y]]; for (const q of b.parts) if (q.r) for (let i = 0; i < 4; i++) P.push([q.x + Math.cos(i * 1.57) * q.r * .9, q.y + Math.sin(i * 1.57) * q.r * .9]); else for (let i = 0; i < q.n && P.length < 9; i++) P.push([lerp(q.X[i], b.x, .1), lerp(q.Y[i], b.y, .1)]);
    let n = 0; for (const [u, v] of P) { const h = this.ray(x, y, u, v, null, 500); if (!h || h.body === b) n++; } return n / P.length;
  },
  blast(x, y, r = 160, power = 1, skip) {
    const all = []; for (const b of this.list) { if (!b.im || b === skip) continue; const px = clamp(x, b.x0, b.x1), py = clamp(y, b.y0, b.y1), d = Math.hypot(px - x, py - y); if (d < r) all.push([b, 1 - d / r, .2 + .8 * (b.thin ? 1 : this.seen(x, y, b)), px, py]); }      // erst alle ansehen, dann schieben
    for (const [b, k, open, px, py] of all) {
      let dx = b.x - x, dy = b.y - y; const l = Math.hypot(dx, dy) || 1, f = k * open * power; dx /= l; dy = dy / l - .18; const v = Math.min(1250, 23000 * f * Math.sqrt(b.area) * b.im) * (b.thin ? .3 : 1) * (b.brace || 1);      // brace: so viel vom Druck kommt an
      b.vx += dx * v; b.vy += dy * v; b.w = clamp(b.w + ((px - b.x) * dy - (py - b.y) * dx) * v * b.m * b.ii * .5, -16, 16); b.shock = Math.max(b.shock || 0, 900 * f * b.area);
      if (b.boom) { if (f > .12) b.fuse = Math.min(b.fuse || 9, .05 + Math.random() * .1); } else if (b.tough && 900 * f > b.tough) this.shatter(b, clamp(x, b.x0, b.x1), clamp(y, b.y0, b.y1), clamp(3 + f * 5 | 0, 4, 8), 0);
    }
    const t = this.tank; if (t && t.n) { t.calm = 0; for (let i = 0; i < t.n; i++) { const dx = t.x[i] - t.X - x, dy = t.y[i] - t.Y - y, l = Math.hypot(dx, dy); if (l < r) { const v = 1300 * power * (1 - l / r) / (l || 1); t.vx[i] += dx * v; t.vy[i] += (dy - l * .3) * v; } } } this.still = 0;
  }
});

/* ---- Fahrzeug ---- */
class Car {
  constructor(crew, x, y, { size = 1, shape, wheels, power = 1, top = 900, grip = 1.6, hz = 4.2, damp = .75, group = 1, dens = .55, layer = 1, travel = 13, low = 9, steady = .8, drive = 'all', paint } = {}) {
    const S = p => p.map(([u, v]) => [u * size, v * size]); this.crew = crew; this.size = size; this.top = top; this.power = power; this.gas = 0; this.lean = 0; this.ground = 0; this.air = 0;
    this.body = crew.add(new Body('wagen', x, y, (shape || [[[-40, -8], [38, -8], [44, 4], [40, 12], [-42, 12]], [[-22, -24], [10, -24], [20, -8], [-26, -8]]]).map(p => ({ p: S(p) })), { group, dens, layer, top: 2600, whole: true, car: this, paint })); const o = this.body.off, k = this.body, d = low * size; k.y += d; o[1] += d; for (const q of k.parts) for (const v of q.L) v[1] -= d; k.far += d; k.place();      // schwerer Boden: Der Schwerpunkt liegt tief, so kippt er nicht so leicht
    this.wheels = (wheels || [[-27, 16, 15], [27, 16, 15]]).map(([u, v, r]) => { const b = crew.add(new Body('reifen', x + u * size, y + v * size, [{ r: r * size }], { r: r * size, group, layer, mu: grip, spin: 110, top: 2600, whole: true, car: this })); const j = new Wheel(this.body, b, [0, 1], { hz, damp, up: travel * size, down: travel * size * .8 }); crew.joints.push(j); return j; }); this.off = o;
    this.m = this.body.m + this.wheels.reduce((s, j) => s + j.b.m, 0); this.drive = drive; this.steady = steady;
  }
  get x() { return this.body.x; } get y() { return this.body.y; } get speed() { return this.body.vx * Math.cos(this.body.a) + this.body.vy * Math.sin(this.body.a); }
  get list() { return [this.body, ...this.wheels.map(j => j.b)]; }
  step(dt) {                                              // gas: -1 bis 1, lean: neigen in der Luft
    const on = new Set(); for (const q of this.crew.cons) if (q.pn > 0 && q.b.car === this) on.add(q.b); else if (q.pn > 0 && q.a.car === this) on.add(q.a); let n = 0; for (const j of this.wheels) if (j.on = on.has(j.b)) n++; this.ground = n; this.roof = on.has(this.body); this.air = n ? 0 : this.air + dt;
    const v = this.speed, back = this.gas && v * this.gas < -40; this.wheels.forEach((j, i) => { const r = j.b.r, own = this.drive === 'all' || this.drive === 'back' && !i || this.drive === 'front' && i; if (back) { j.speed = 0; j.force = this.m * 1500 * r; } else if (this.gas && own) { j.speed = this.gas * (this.gas > 0 ? this.top : this.top * .45) / r; j.force = Math.abs(this.gas) * this.power * this.m * 880 * r / (this.drive === 'all' ? this.wheels.length : 1); } else { j.speed = 0; j.force = this.gas ? 0 : this.m * 28 * r; } });
    if (this.lean) this.body.w += this.lean * (n ? 7 : 19) * dt; if (!n) this.body.w *= 1 - 1.1 * dt; let turn = 0; for (const j of this.wheels) turn += j.im; this.body.aw += turn * this.crew.SUB / dt * this.steady * this.body.ii;      // Der Motor drückt den Wagen nach hinten. steady: so viel davon fängt er selbst ab, damit er nicht steigt
  }
  move(x, y, a = 0) { const b = this.body, c = Math.cos(a), s = Math.sin(a); b.x = x; b.y = y; b.a = a; b.vx = b.vy = b.w = 0; b.place(); for (const j of this.wheels) { const k = j.b; k.x = x + j.p[0] * c - j.p[1] * s; k.y = y + j.p[0] * s + j.p[1] * c; k.vx = k.vy = k.w = 0; j.ix = j.is = j.il = j.ih = j.im = 0; k.place(); } }
}

/* ---- Funken, Rauch, Feuer ---- */
class Sparks {
  constructor() { this.list = []; this.rings = []; this.beams = []; this.shake = 0; }
  add(kind, x, y, vx, vy, life, r, col) { if (this.list.length > 420) this.list.shift(); this.list.push({ kind, x, y, vx, vy, life, all: life, r, col, a: Math.random() * 6.28, w: (Math.random() - .5) * 9 }); }
  static CHIP = { kiste: '#d8974f', brett: '#e2ab66', stein: '#a7adc4', glas: '#cdf1ff', eis: '#dff5ff', fass: '#ff6b5a', dose: '#ffd766', boot: '#ff7a80' };
  chips(kind, x, y, n, vx = 0, vy = 0, v = 190) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (.3 + Math.random()); this.add('chip', x, y, vx * .5 + Math.cos(a) * s, vy * .5 + Math.sin(a) * s - 60, .4 + Math.random() * .5, 1.6 + Math.random() * 3, Sparks.CHIP[kind] || '#fff'); } }
  boom(x, y, r) {
    this.rings.push({ x, y, r, t: 0 }); this.shake = Math.min(1, this.shake + r / 260); const n = Math.round(clamp(r / 7, 12, 30)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = r * (.5 + Math.random() * 1.9); this.add('smoke', x + Math.cos(a) * r * .15, y + Math.sin(a) * r * .15, Math.cos(a) * s, Math.sin(a) * s - 30, .7 + Math.random() * .8, r * (.13 + Math.random() * .12)); this.add('fire', x, y, Math.cos(a) * s * 1.5, Math.sin(a) * s * 1.5, .22 + Math.random() * .3, r * (.13 + Math.random() * .14)); }
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = r * (3 + Math.random() * 4); this.add('spark', x, y, Math.cos(a) * s, Math.sin(a) * s, .25 + Math.random() * .4, 2); }
  }
  step(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.4); for (const q of this.list) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; const k = q.kind === 'smoke' ? 4.5 : q.kind === 'fire' ? 6 : q.kind === 'spark' ? 3 : .6; q.vx *= 1 - k * dt; q.vy *= 1 - k * dt; if (q.kind === 'chip') q.vy += 900 * dt; else if (q.kind === 'smoke') q.vy -= 60 * dt; q.a += q.w * dt; } this.list = this.list.filter(q => q.life > 0);
    for (const q of this.rings) q.t += dt / .38; this.rings = this.rings.filter(q => q.t < 1); for (const q of this.beams) q.t += dt / .45; this.beams = this.beams.filter(q => q.t < 1);
  }
  draw(c) {
    c.save(); c.lineCap = 'round'; const disc = (x, y, r, f) => { if (r < .4) return; c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, puff = (x, y, r, a, b, f) => { if (r < .5) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(.55, a); g.addColorStop(1, b); c.globalAlpha = f; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const wolke = this.list.filter(q => q.kind === 'smoke'), glut = this.list.filter(q => q.kind === 'fire'), dick = q => { const t = 1 - q.life / q.all; return q.r * (.7 + 1.15 * Math.min(1, t * 2.6)) * Math.min(1, (1 - t) * 2.1); };      // wächst schnell und schrumpft dann weg: Der Rand bleibt immer scharf
    for (const [k, u, f] of [[1, 0, '#5a5474'], [.84, -.1, '#8b86a6'], [.5, -.3, '#b9b5cf']]) for (const q of wolke) { const r = dick(q); disc(q.x + r * u, q.y + r * u, r * k, k === .84 && q.col || f); }
    for (const [k, f] of [[1, '#ff5a1f'], [.72, '#ffab2b'], [.42, '#fff3b4']]) for (const q of glut) { const t = 1 - q.life / q.all; disc(q.x, q.y, q.r * (1.25 - t * 1.1) * k, f); }
    for (const q of this.list) if (q.kind === 'spark') { c.globalAlpha = Math.min(1, q.life / q.all * 1.6); c.strokeStyle = q.col || '#ffdf7e'; c.lineWidth = q.r; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * .022, q.y - q.vy * .022); c.stroke(); } else if (q.kind === 'chip') { c.globalAlpha = Math.min(1, q.life / q.all * 2); c.fillStyle = q.col; c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillRect(-q.r, -q.r * .6, q.r * 2, q.r * 1.2); c.restore(); }
    for (const q of this.rings) { const e = 1 - (1 - q.t) ** 3; c.globalAlpha = (1 - q.t) * .8; c.strokeStyle = '#fff3cf'; c.lineWidth = Math.max(1, q.r * .1 * (1 - q.t)); c.beginPath(); c.arc(q.x, q.y, q.r * e, 0, 7); c.stroke(); if (q.t < .25) puff(q.x, q.y, q.r * .6, '#fffbe8', 'rgba(255, 240, 180, 0)', 1 - q.t * 4); }
    for (const q of this.beams) { const l = (w, col, f) => { c.globalAlpha = f * (1 - q.t); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke(); }; l(16 * (1 - q.t), '#ff2d8a', .35); l(7 * (1 - q.t), '#ff6fb2', .8); l(2.6, '#fff', 1); } c.restore();
  }
}

/* ---- Bild der neuen Körper und der Bruchstücke ---- */
Object.assign(Wood, {
  special(c, b) {
    if (b.look && !b.fake) {                              // Bruchstück: das alte Bild, ausgeschnitten auf die neue Form
      c.save(); c.translate(b.x, b.y); c.rotate(b.a); if (b.life < .35) c.globalAlpha = Math.max(0, b.life / .35); c.save(); this.path(c, b); c.clip(); const q = b.look; this.body(c, { ...q, look: null, x: -q.u, y: -q.v, a: 0, parts: q.parts || [q.r ? { r: q.r, lx: 0, ly: 0 } : { L: [[-q.bw / 2, -q.bh / 2], [q.bw / 2, -q.bh / 2], [q.bw / 2, q.bh / 2], [-q.bw / 2, q.bh / 2]] }], off: q.off || [0, 0] }); c.restore(); this.path(c, b); c.lineJoin = 'round'; c.lineWidth = 1.5; c.strokeStyle = { stein: '#424867', glas: 'rgba(225, 248, 255, .95)', eis: 'rgba(235, 249, 255, .95)', fass: '#5c1420', dose: '#8a5a10' }[b.kind] || '#5a3312'; c.stroke(); c.restore(); return true;
    }
    if (b.paint) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); b.paint(c, b); c.restore(); return true; } const f = this.kinds[b.kind]; if (!f) return false; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.lineJoin = 'round'; f.call(this, c, b, b.bw, b.bh); c.restore(); return true;
  },
  kinds: {
    glas(c, b, W, H) { const g = c.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2); g.addColorStop(0, 'rgba(214, 244, 255, .62)'); g.addColorStop(.5, 'rgba(140, 208, 245, .34)'); g.addColorStop(1, 'rgba(170, 225, 255, .55)'); c.fillStyle = g; c.fillRect(-W / 2, -H / 2, W, H); c.save(); c.beginPath(); c.rect(-W / 2, -H / 2, W, H); c.clip(); c.fillStyle = 'rgba(255, 255, 255, .4)'; const s = Math.max(W, H), k = Math.min(W, H); for (const [o, w] of [[-.18, .1], [.02, .04]]) { c.beginPath(); c.moveTo(s * o, -s); c.lineTo(s * (o + w), -s); c.lineTo(s * (o + w) - s * .8, s); c.lineTo(s * o - s * .8, s); c.fill(); } c.restore(); c.lineWidth = Math.min(2.4, k * .16); c.strokeStyle = 'rgba(228, 249, 255, .95)'; c.strokeRect(-W / 2 + 1, -H / 2 + 1, W - 2, H - 2); },
    fass(c, b, W, H) {
      const g = c.createLinearGradient(-W / 2, 0, W / 2, 0); g.addColorStop(0, '#b8202f'); g.addColorStop(.28, '#ff6a5c'); g.addColorStop(.6, '#e23440'); g.addColorStop(1, '#8c1526'); c.fillStyle = g; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, W * .12); c.fill(); c.lineWidth = 2; c.strokeStyle = '#5c1420'; c.stroke(); c.fillStyle = 'rgba(92, 20, 32, .55)'; for (const y of [-.3, .3]) c.fillRect(-W / 2 + 1, H * y - 1.5, W - 2, 3);
      c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(0, -H * .21); c.lineTo(W * .27, H * .17); c.lineTo(-W * .27, H * .17); c.closePath(); c.fill(); c.lineWidth = 1.4; c.stroke(); c.fillStyle = '#5c1420'; c.beginPath(); c.roundRect(-W * .035, -H * .08, W * .07, H * .13, 1); c.fill(); c.beginPath(); c.arc(0, H * .11, W * .042, 0, 7); c.fill(); if (b.fuse > 0) { c.globalAlpha = .5 + .5 * Math.sin(b.fuse * 60); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, W * .12); c.fill(); c.globalAlpha = 1; }
    },
    dose(c, b, W, H) {
      const g = c.createLinearGradient(-W / 2, 0, W / 2, 0), hit = b.hit; g.addColorStop(0, hit ? '#8b8fa6' : '#c97f10'); g.addColorStop(.3, hit ? '#e2e5f0' : '#ffe07a'); g.addColorStop(.62, hit ? '#b4b8cb' : '#ffb82e'); g.addColorStop(1, hit ? '#6d7189' : '#a3600a'); c.fillStyle = g; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, W * .1); c.fill(); c.lineWidth = 1.8; c.strokeStyle = hit ? '#4a4e66' : '#6d3f05'; c.stroke(); c.fillStyle = hit ? 'rgba(74, 78, 102, .5)' : 'rgba(120, 70, 5, .45)'; for (const y of [-H / 2 + 3, H / 2 - 5]) c.fillRect(-W / 2 + 1, y, W - 2, 2);
      const e = W * .19, y = -H * .06; c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * e, y, W * .15, 0, 7); c.fill(); } c.strokeStyle = c.fillStyle = '#33210a'; c.lineCap = 'round'; c.lineWidth = Math.max(1.4, W * .055); if (hit) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * e - 2.4, y - 2.4); c.lineTo(s * e + 2.4, y + 2.4); c.moveTo(s * e + 2.4, y - 2.4); c.lineTo(s * e - 2.4, y + 2.4); c.stroke(); } else for (const s of [-1, 1]) { c.beginPath(); c.arc(s * e - W * .03, y + W * .02, W * .07, 0, 7); c.fill(); c.beginPath(); c.moveTo(s * W * .36, y - W * .27); c.lineTo(s * W * .08, y - W * .15); c.stroke(); } c.beginPath(); if (hit) c.arc(0, H * .24, W * .1, 0, 7); else c.arc(0, H * .31, W * .15, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
    },
    reifen(c, b) { const R = b.r; c.fillStyle = '#23223a'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.strokeStyle = '#3c3a5a'; c.lineWidth = R * .13; c.setLineDash([R * .22, R * .197]); c.beginPath(); c.arc(0, 0, R * .93, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = '#e9ecf8'; c.beginPath(); c.arc(0, 0, R * .58, 0, 7); c.fill(); c.strokeStyle = '#8b90ad'; c.lineWidth = R * .13; for (let i = 0; i < 5; i++) { const a = i * 1.2566; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R * .52, Math.sin(a) * R * .52); c.stroke(); } c.fillStyle = '#565b7c'; c.beginPath(); c.arc(0, 0, R * .17, 0, 7); c.fill(); },
    wagen(c, b) { this.path(c, b); c.lineWidth = 3; c.strokeStyle = '#3a1030'; c.stroke(); c.fillStyle = '#ff4d6d'; c.fill(); },
    pfosten(c, b, W, H) { this.path(c, b); const g = c.createLinearGradient(-W / 2, 0, W / 2, 0); g.addColorStop(0, '#7b6fb5'); g.addColorStop(.35, '#b3a6ea'); g.addColorStop(1, '#5b4f94'); c.fillStyle = g; c.fill(); c.lineWidth = 2; c.strokeStyle = '#352a68'; c.stroke(); },
    rakete(c, b, W, H) { c.fillStyle = '#ff9d2e'; c.beginPath(); c.moveTo(-W / 2, -H * .3); c.lineTo(-W / 2 - H * (.8 + Math.random() * .8), 0); c.lineTo(-W / 2, H * .3); c.fill(); c.fillStyle = '#d6303f'; c.beginPath(); c.moveTo(-W * .5, -H * .85); c.lineTo(-W * .18, -H * .4); c.lineTo(-W * .18, H * .4); c.lineTo(-W * .5, H * .85); c.closePath(); c.fill(); const g = c.createLinearGradient(0, -H / 2, 0, H / 2); g.addColorStop(0, '#fff'); g.addColorStop(1, '#b9bfd9'); c.fillStyle = g; c.beginPath(); c.roundRect(-W / 2, -H / 2, W * .72, H, H * .2); c.fill(); c.fillStyle = '#ff4d5e'; c.beginPath(); c.moveTo(W * .2, -H / 2); c.quadraticCurveTo(W * .46, -H * .3, W / 2, 0); c.quadraticCurveTo(W * .46, H * .3, W * .2, H / 2); c.closePath(); c.fill(); c.fillStyle = '#3fa7ff'; c.beginPath(); c.arc(-W * .04, 0, H * .2, 0, 7); c.fill(); },
    bombe(c, b) { const R = b.r; c.save(); c.rotate(.6); c.fillStyle = '#5a5f7c'; c.fillRect(-R * .26, -R * 1.16, R * .52, R * .34); c.strokeStyle = '#e8c48a'; c.lineWidth = R * .13; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -R * 1.14); c.quadraticCurveTo(R * .1, -R * 1.5, R * .5, -R * 1.55); c.stroke(); if (b.fuse > 0) { const s = R * (.24 + .14 * Math.random()); c.fillStyle = '#ffd84a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .628, q = i % 2 ? s * .45 : s; c.lineTo(R * .5 + Math.cos(a) * q, -R * 1.55 + Math.sin(a) * q); } c.fill(); } c.restore(); const g = c.createRadialGradient(-R * .35, -R * .4, R * .1, 0, 0, R); g.addColorStop(0, '#7d84a6'); g.addColorStop(.5, '#3a3f5c'); g.addColorStop(1, '#171a2e'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); if (b.fuse > 0 && b.fuse < 1.2) { c.globalAlpha = .5 + .5 * Math.sin(b.fuse * 34); c.fillStyle = '#ff5a4a'; c.fill(); c.globalAlpha = 1; } c.rotate(-b.a); c.fillStyle = 'rgba(255, 255, 255, .7)'; c.beginPath(); c.ellipse(-R * .38, -R * .42, R * .2, R * .12, -.6, 0, 7); c.fill(); }
  },
  spring(c, w, j) { w.ends(j); const x1 = j.b.x + j.rbx, y1 = j.b.y + j.rby, x0 = x1 - j.sx, y0 = y1 - j.sy, l = Math.hypot(j.sx, j.sy) || 1, ux = j.sx / l, uy = j.sy / l, n = Math.max(5, Math.round(j.len / 8)); for (const [k, col] of [[4.5, '#3b3166'], [2.4, '#c9c2f2']]) { c.lineWidth = k; c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); for (let i = 0; i < n; i++) { const t = (i + .5) / n * l, s = i % 2 ? 7 : -7; c.lineTo(x0 + ux * t - uy * s, y0 + uy * t + ux * s); } c.lineTo(x1, y1); c.stroke(); } }
});

/* =====================================================================
   WELT  –  die Physik von Platsch zum Mitnehmen
   Nur für engine/platsch-engine.js, das Spiel braucht diese Datei nicht.
   Eine Welt ist ein Becken mit Flüssigkeiten, Körpern, Wänden und Wärme.
   Mit liquid: false rechnet sie nur feste Körper und darf beliebig lang sein.
   Alle Maße sind Bildpunkte, y zeigt nach unten.
   ===================================================================== */
const STUFFS = { water: WATER, oil: OIL, honey: HONEY, sand: SAND, lava: LAVA };
const SOLIDS = { box: 'kiste', stone: 'stein', ball: 'ball', iron: 'kugel', plank: 'brett', boat: 'boot', ice: 'eis', glass: 'glas', barrel: 'fass', can: 'dose', post: 'pfosten', bomb: 'bombe' }, SOFTS = { pudding: 'pudding', star: 'stern', bear: 'baer' };
const RIM = 24;

class World {
  /* canvas darf fehlen, dann wird nur gerechnet. light: true zeigt eine geflieste Rückwand mit Schatten und Licht im Wasser. detail: 1 ist normal, 2 rechnet mit doppelt so vielen Teilchen */
  constructor(canvas, { width, height, detail = 1, gravity = [0, 1000], full = .75, liquid = true, breakable = false, sky = false, light = false } = {}) {
    this.canvas = canvas || null; this.detail = detail; this.gravity = gravity; this.full = full; this.time = 0; this.running = false; this.walls = []; this.taps = []; this.stoves = []; this.grab = null; this.finger = null; this.STEP = 1 / 60; this.breakable = breakable; this.light = light; this.holes = []; this.cars = []; this.fx = new Sparks(); this.ears = {}; this.camera = null; this.far = [0, 0];
    const c = this.crew = new Bodies(); c.track = new Track(); c.open = sky; c.burst = b => this.blast(b.x, b.y, b.boom); c.tell = (name, q) => { if (name === 'break') this.fx.chips(q.kind, q.x, q.y, 9, q.body.vx, q.body.vy); else if (name === 'chip') this.fx.chips(q.kind, q.x, q.y, 2, q.vx, q.vy, 90); else if (name === 'trail') { const l = q.bw / 2; this.fx.add('smoke', q.x - Math.cos(q.a) * l, q.y - Math.sin(q.a) * l, -q.vx * .1, -q.vy * .1, .5, 6); } for (const f of this.ears[name] || []) f(q); };
    this.tank = liquid ? new Tank() : null; if (liquid) Object.assign(this.tank, { crew: this.crew, vmax: 1600, swift: 9, kinds: true, drag: .1, blend: .0004, vivid: .6, part: .03, twice: true }); c.tank = this.tank;
    this.resize(width || canvas && canvas.clientWidth || 600, height || canvas && canvas.clientHeight || 400);
  }
  resize(width, height) {
    const w = this.width = Math.max(80, width), h = this.height = Math.max(80, height), cap = Math.floor(clamp(5400 * Math.sqrt(w * h / 3e5), 1200, 7600) * clamp(this.detail, .2, 8)), s = Math.sqrt(w * h * .62 / cap / .95); this.thick = clamp(s * .9, 5, 8);
    if (this.canvas) { const d = this.dpr = view.dpr; this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); } if (!this.tank) { this.crew.w = Math.max(w, this.far[0]); this.crew.h = Math.max(h, this.far[1]); return this; } this.tank.jells = []; this.crew.fit(w, h); this.tank.fit(0, 0, w, h, s, Math.ceil(cap * 1.25), Math.min(1.6, Math.sqrt(1.1e6 / (w * h)))); this.tank.most = Math.min(this.tank.cap, Math.floor(this.full * w * h / this.tank.area)); this.build(); return this;
  }
  wet() { if (!this.tank) throw new Error('Diese Welt hat keine Flüssigkeiten, sie wurde mit liquid: false angelegt.'); return this.tank; }
  build() { const t = this.tank; if (!t) return this; t.ground(); this.crew.land = t.land; this.crew.still = 0; for (const q of this.walls) for (let i = 0; i < q.points.length; i++) t.block(...q.points[Math.max(0, i - 1)], ...q.points[i], this.thick); if (t.rocks.length) t.relay(); return this; }
  clear() { this.crew.clear(); this.crew.track = new Track(); this.crew.loose = []; this.holes = []; this.cars = []; this.fx = new Sparks(); if (!this.tank) { this.walls = []; this.grab = null; this.far = [0, 0]; return this.resize(this.width, this.height); } this.tank.cool(); this.tank.jells = []; this.tank.tug = null; this.tank.n = 0; this.tank.calm = 0; this.walls = []; this.taps = []; this.stoves = []; this.grab = null; if (this.tank.dye) this.tank.dye.clear(); return this.build(); }

  /* ---- Stoffe ---- */
  stuff(what, heat) { this.wet(); const p = STUFFS[what] || (/^#[0-9a-f]{6}$/i.test(what) ? paintOf(what) : null); if (!p) throw new Error('Unbekannter Stoff: ' + what + '. Möglich: ' + Object.keys(STUFFS).join(', ') + ' oder eine Farbe wie #ff3355.'); if (heat === undefined) return p; this.tank.thaw(); return Object.assign([], p, { heat }); }
  room(x, y) { if (!this.tank) return 1e3; const L = this.tank.land; return L.d[clamp(Math.round(y / L.G), 0, L.H - 1) * L.W + clamp(Math.round(x / L.G), 0, L.W - 1)]; }      // Abstand zur nächsten Wand
  fill(x0, y0, x1, y1, what = 'water', { heat } = {}) { const t = this.wet(), s = t.s, p = this.stuff(what, heat); for (let y = Math.min(y1, this.height) - s * .5; y > y0; y -= s * .97) for (let x = Math.max(0, x0) + s * .5; x < Math.min(x1, this.width) - s * .3; x += s * .99) if (t.n < t.cap && this.room(x, y) > s * .45) t.add(x, y, 0, 0, p); return this; }
  tap(x, y, what = 'water', { width = 24, speed = 300, on = true, heat, angle } = {}) { this.stuff(what, heat); const q = { x, y, what, width, speed, on, heat, angle, due: 0 }; this.taps.push(q); return q; }      // Hahn; q.on schaltet ihn, mit angle wird er ein Wasserwerfer
  pour(q, dt) {
    const t = this.tank, s = t.s, p = this.stuff(q.what, q.heat), m = Math.max(1, Math.round(q.width / 2 / s)); q.due = Math.min(3, q.due + q.speed * dt / s);
    if (q.angle !== undefined) { const c = Math.cos(q.angle), e = Math.sin(q.angle); for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const o = i * s * .98, l = (q.due - 1) * s, a = q.x + c * l - e * o, b = q.y + e * l + c * o; if (a > 1 && a < this.width - 1 && b > 1 && b < this.height - 2 && this.room(a, b) > s * .3) t.add(a, b, c * q.speed + rand(-6, 6), e * q.speed + rand(-6, 6), p); } return; }
    for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const a = q.x + i * s * .98, b = q.y + (q.due - 1) * s; if (a > 1 && a < this.width - 1 && b < this.height - 2 && this.room(a, b) > s * .3) t.add(a, b, rand(-3, 3), q.speed, p); }
  }
  bubble(x, y, r = 8) { this.wet().thaw(); if (this.tank.at(x, y) > .5) this.tank.bubble(x, y, Math.PI * r * r); return this; }
  stove(x0, x1, y, power = 130) { const q = { x0, x1, y, power, on: true }; this.wet().thaw(); this.stoves.push(q); return q; }      // Herdplatte, Grad je Sekunde; q.on schaltet sie

  /* ---- Festes und Weiches ---- */
  wall(...points) { const q = { points }; if (!this.tank) { q.line = this.crew.track.add(points, { both: true }); this.thick = this.thick || 5; } this.walls.push(q); this.build(); return q; }
  ground(points, { grip = 1, bounce = 0, layer = 0 } = {}) {      // Boden aus vielen Punkten von links nach rechts; ohne Flüssigkeit wird die Welt so lang wie er. Gezeichnet wird er von dir
    if (!this.tank) { for (const [x, y] of points) { this.far[0] = Math.max(this.far[0], x); this.far[1] = Math.max(this.far[1], y + 400); } this.crew.w = Math.max(this.crew.w, this.far[0]); this.crew.h = Math.max(this.crew.h, this.far[1]); }
    return this.crew.track.add(points, { mu: .6 * grip * grip, hop: bounce, layer });
  }
  add(kind, x, y, size = 50, { angle = 0, height, fixed = false, tough, paint, ...more } = {}) {
    if (SOFTS[kind]) return this.wet().jello(SOFTS[kind], x, y, size); const k = SOLIDS[kind], c = this.crew; if (!k) throw new Error('Unbekannter Körper: ' + kind + '. Möglich: ' + Object.keys({ ...SOLIDS, ...SOFTS }).join(', ') + '.');
    const b = k === 'ball' || k === 'kugel' || k === 'bombe' ? c.ball(k, x, y, size / 2) : k === 'eis' ? (this.tank && this.tank.thaw(), c.ice(x, y, size)) : k === 'boot' ? c.boat(x, y, size) : c.box(k, x, y, size, height || (k === 'brett' ? Math.max(11, size * .12) : k === 'stein' ? size * .78 : k === 'fass' || k === 'dose' ? size * 1.25 : size)); if (angle) { b.a = angle; b.place(); }
    if (fixed) { b.im = b.ii = 0; b.fixed = true; } else if (tough !== undefined) b.tough = tough; else if (this.breakable || k === 'glas' || k === 'fass') b.tough = MATTER[k].tough; if (k === 'fass') b.boom = { r: size * 4.2, power: 1 }; if (k === 'bombe') Object.assign(b, { boom: { r: size * 5, power: 1.2 }, fuse: 3 }); if (paint) b.paint = paint; return Object.assign(b, more);
  }
  rope(a, b) { const p = q => Array.isArray(q) ? [null, q[0], q[1]] : [q, q.x, q.y]; return this.crew.rope(...p(a), ...p(b)); }      // zwischen zwei Körpern oder einem Körper und einem Punkt [x, y]
  pin(a, b, x, y, { motor, force = 3e6, min, max, rub = .3 } = {}) { const o = { rub }; if (motor !== undefined) o.motor = { speed: motor, force: force * 100 }; if (min !== undefined || max !== undefined) { o.lo = min === undefined ? -1e9 : min; o.hi = max === undefined ? 1e9 : max; } return this.crew.pin(a, b, x, y, o); }      // Gelenk, auf Wunsch mit Motor; a darf null sein: an der Wand
  spring(a, b, { length, stiff = 2.5, damp = .15 } = {}) { const p = q => Array.isArray(q) ? [null, q] : [q, [0, 0]]; let [[A, u], [B, v]] = [p(a), p(b)]; if (!B) [A, u, B, v] = [B, v, A, u]; const j = new Spring(this.crew, A, B, u, v, { length, hz: stiff, damp }); this.crew.joints.push(j); return j; }
  bridge(a, b, { parts, size = 9, slack = 1.02, bend } = {}) {   // Hängebrücke aus Brettern zwischen zwei Punkten
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = parts || Math.max(3, Math.round(l / 34)), w = l / n * slack, all = [], t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const e = (i + .5) / n, k = this.crew.box('brett', lerp(a[0], b[0], e), lerp(a[1], b[1], e), w, size, { mu: .9 }); k.a = t; k.place(); this.crew.pin(i ? all[i - 1] : null, k, lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), i && bend ? { rub: 3, lo: -bend, hi: bend } : { rub: 3 }); all.push(k); } const e = all[n - 1]; this.crew.pin(null, e, b[0], b[1], { rub: 3 }); return all;
  }
  car(x, y, o) { const q = new Car(this.crew, x, y, o); this.cars.push(q); return q; }      // q.gas und q.lean von -1 bis 1 steuern es

  /* ---- Wucht ---- */
  on(name, act) { (this.ears[name] = this.ears[name] || []).push(act); return this; }      // hit, break, cut, blast
  ray(x0, y0, x1, y1) { return this.crew.ray(x0, y0, x1, y1); }
  shoot(kind, x, y, angle, speed = 1400, { size = 20, boom, fuse } = {}) {
    const c = this.crew, k = { ball: 'kugel', rocket: 'rakete', bomb: 'bombe' }[kind]; if (!k) throw new Error('Unbekanntes Geschoss: ' + kind + '. Möglich: ball, rocket, bomb.'); const b = k === 'rakete' ? c.box(k, x, y, size * 1.9, size * .62) : c.ball(k, x, y, size / 2); Object.assign(b, { a: angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, swift: true, top: 4200, whole: true, spin: 60 }); b.place();
    if (k === 'rakete') Object.assign(b, { push: 900, touch: true, boom: { r: size * 6.5, power: 1.25, ...boom }, life: 6 }); if (k === 'bombe') Object.assign(b, { boom: { r: size * 6, power: 1.3, ...boom }, fuse: fuse === undefined ? 2 : fuse }); c.still = 0; return b;
  }
  blast(x, y, { r = 150, power = 1 } = {}) { this.fx.boom(x, y, r); this.crew.blast(x, y, r, power); this.crew.tell('blast', { x, y, r, power }); return this; }
  cut(x0, y0, x1, y1) { this.fx.beams.push({ x0, y0, x1, y1, t: 0 }); return this.crew.slice(x0, y0, x1, y1); }      // wie viele Dinge der Schnitt geteilt hat
  hole(x, y, { r = 230, power = 2600, time = 3 } = {}) { const q = { x, y, r, power, time, age: 0 }; this.holes.push(q); return q; }      // zieht alles an, mit negativem power stößt es ab
  suck(q, dt) {
    q.age += dt; const k = Math.min(1, q.age * 3, (q.time - q.age) * 4) * q.power, t = this.tank, pull = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return l > q.r ? 0 : k * (1 - l / q.r * .75) * Math.min(1, l / 18) / l; };
    for (const b of this.crew.list) { if (!b.im || b.car) continue; const dx = q.x - b.x, dy = q.y - b.y, f = pull(dx, dy) * dt; if (!f) continue; b.vx += (dx - dy * .35) * f; b.vy += (dy + dx * .35) * f - this.gravity[1] * dt * .8; b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.6 * dt; b.w += f * 4 * dt; }
    if (t && t.n) { t.calm = 0; for (let i = 0; i < t.n; i++) { const dx = q.x - t.x[i], dy = q.y - t.y[i], f = pull(dx, dy) * dt; if (f) { t.vx[i] += (dx - dy * .35) * f; t.vy[i] += (dy + dx * .35) * f; } } } this.crew.still = 0;
  }
  remove(q) { const t = this.tank; if (this.cars.includes(q)) { this.cars = this.cars.filter(e => e !== q); for (const b of q.list) this.crew.drop(b); return this; } if (this.crew.track.lines.includes(q)) { this.crew.track.drop(q); return this; } if (this.crew.joints.includes(q)) { this.crew.joints = this.crew.joints.filter(j => j !== q); return this; } if (!t && this.walls.includes(q)) this.crew.track.drop(q.line); if (t && t.jells.includes(q)) t.spoon(q); else if (this.crew.list.includes(q)) this.crew.away(q); else for (const k of ['walls', 'taps', 'stoves']) if (this[k].includes(q)) { this[k] = this[k].filter(e => e !== q); if (k === 'walls') this.build(); } return this; }

  /* ---- Ablauf ---- */
  get count() { return this.tank ? this.tank.n : 0; }
  level(x) { return this.wet().surface(clamp(x, 0, this.width)); }      // y der Oberfläche an dieser Stelle
  temperature(x, y) { if (!this.tank) return null; let s = 0, n = 0; const t = this.wet(), R = t.s * 2.5; for (let i = 0; i < t.n; i++) if ((t.x[i] - x) ** 2 + (t.y[i] - y) ** 2 < R * R) { s += t.heat[i]; n++; } return n ? s / n : null; }
  step(dt = this.STEP) {
    const t = this.tank, c = this.crew, [gx, gy] = this.gravity; this.time += dt; this.fx.step(dt); for (const q of this.cars) q.step(dt); if (this.holes.length) { for (const q of this.holes) this.suck(q, dt); this.holes = this.holes.filter(q => q.age < q.time); } if (!t) { c.step(dt, gx, gy); return this; } for (const q of this.taps) if (q.on) this.pour(q, dt); if (this.stoves.length) t.stoves = this.stoves.map(q => ({ ...q, y: q.y - this.thick }));
    const f = this.finger; t.finger = f && !this.grab && !t.tug ? f : null; c.gx = gx; c.gy = gy; if (!t.step(dt, gx, gy, 0)) c.step(dt, gx, gy); t.gx = gx; t.gy = gy; t.warmth(dt); t.pop = 0; if (f) { f.vx *= .8; f.vy *= .8; } return this;
  }
  start() { if (this.running) return this; this.running = true; let last = 0, wait = 0; const turn = at => { if (!this.running) return; requestAnimationFrame(turn); wait = Math.min(.05, wait + (last ? (at - last) / 1000 : 0)); last = at; while (wait >= this.STEP - .002) { this.step(); wait = Math.max(0, wait - this.STEP); } this.between = Math.min(1, wait / this.STEP); this.draw(); this.between = 1; }; requestAnimationFrame(turn); return this; }      // erst das nächste Bild bestellen: So hält ein einzelner Fehler nie alles an
  stop() { this.running = false; return this; }

  /* Finger und Maus: Körper packen und werfen, sonst durch das Wasser rühren */
  touch() {
    const v = this.canvas, spot = e => { const b = v.getBoundingClientRect(), q = this.camera, x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; return q ? [q.x + (x - .5) * b.width / q.zoom, q.y + (y - .5) * b.height / q.zoom] : [x * this.width, y * this.height]; }; let at = 0; v.style.touchAction = 'none';
    v.addEventListener('pointerdown', e => { const [x, y] = spot(e), b = this.crew.at(x, y, 10); v.setPointerCapture(e.pointerId); if (b) this.grab = this.crew.hold(b, x, y); else if (!this.tank || !this.tank.take(x, y)) this.finger = { x, y, vx: 0, vy: 0, r: Math.max(30, Math.min(this.width, this.height) * .09) }; at = e.timeStamp; });
    v.addEventListener('pointermove', e => { const [x, y] = spot(e), f = this.finger, d = Math.max(.004, (e.timeStamp - at) / 1000); at = e.timeStamp; if (this.grab) this.grab.p = [x, y]; else if (this.tank && this.tank.tug) Object.assign(this.tank.tug, { x, y }); else if (f) { f.vx = lerp(f.vx, (x - f.x) / d, .5); f.vy = lerp(f.vy, (y - f.y) / d, .5); f.x = x; f.y = y; } });
    for (const k of ['pointerup', 'pointercancel']) v.addEventListener(k, () => { if (this.grab) this.crew.free(this.grab); this.grab = this.finger = null; if (this.tank) this.tank.tug = null; }); return this;
  }

  /* ---- Bild ---- */
  look(x, y, zoom = 1) { this.camera = { x, y, zoom }; return this; }      // Kamera für Welten, die größer sind als das Bild
  draw(c = this.canvas && this.canvas.getContext('2d'), box) {      // box: nur, was in [x0, y0, x1, y1] liegt
    if (!c) return this; if (this.canvas && this.dpr !== view.dpr) { const d = this.dpr = view.dpr; this.canvas.width = Math.round(this.width * d); this.canvas.height = Math.round(this.height * d); }      // anderer Monitor oder Zoom: gleich wieder scharf
    const k = this.between === undefined ? 1 : this.between; this.crew.show(k); if (this.tank) this.tank.ahead = (k - 1) * this.STEP;      // zwischen zwei Schritten weich weiter
    const t = this.tank, d = this.dpr || 1, [gx, gy] = this.gravity, line = (p, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (p.length === 1) c.lineTo(p[0][0] + .01, p[0][1]); c.stroke(); }; if (this.canvas) { c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.width, this.height); const q = this.camera; if (q) { const w = this.canvas.width / d, h = this.canvas.height / d; c.translate(w / 2, h / 2); c.scale(q.zoom, q.zoom); c.translate(-q.x, -q.y); } }
    c.save(); c.lineCap = c.lineJoin = 'round'; const sun = t && this.light && !this.camera ? Stoff.back(c, this, this.width, this.height, this.crew, this.walls.map(q => [q.points, this.thick * 2])) : null; if (t) { t.crag(c); for (const q of this.stoves) { line([[q.x0, q.y + 11], [q.x1, q.y + 11]], 13, '#2b2440'); line([[q.x0 + 4, q.y + 10], [q.x1 - 4, q.y + 10]], 4, q.on ? '#ff7a2e' : '#6a5f86'); }
    t.show(c, sun ? 1 : .98, { shade: .3, gx: gx || 0, gy: gx || gy ? gy : 1, fine: 2, sun }, null); if (t.heats) t.glow(c, sun ? .5 : 1); t.jelly(c); } for (const q of this.holes) this.swirl(c, q); this.solids(c, box); if (sun && t.n && this.crew.list.length) t.stamp(c, .2); if (t && t.heats) t.haze(c);
    for (const q of this.walls) { const R = this.thick; line(q.points, R * 2, '#a99be0'); line(q.points.map(([x, y]) => [x, y - R * .25]), R * 1.1, '#f4f0ff'); }
    for (const q of this.taps) { const x = q.x, r = q.width / 2 + 6; c.globalAlpha = q.on ? 1 : .5; line([[x, q.y - RIM], [x, q.y - 6]], r * 2, '#a99be0'); line([[x, q.y - RIM], [x, q.y - 8]], r, '#f4f0ff'); c.globalAlpha = 1; } this.fx.draw(c); c.restore(); this.crew.hide(); return this;
  }
  solids(c, box) {
    const w = this.crew, inside = b => !box || b.x1 > box[0] && b.x0 < box[2] && b.y1 > box[1] && b.y0 < box[3]; for (const j of w.joints) if (j.nodes) Wood.rope(c, w, j); else if (j.kind === 'spring') Wood.spring(c, w, j);
    if (w.loose && w.loose.length) { const has = new Set(w.list); w.loose = w.loose.filter(l => l.some(b => has.has(b))); for (const l of w.loose) { const n = l.filter(b => has.has(b)); if (n.length > 1) Wood.rope(c, w, { a: l.a && has.has(l.a) ? l.a : n[0], b: l.b && has.has(l.b) ? l.b : n[n.length - 1], p: l.a && has.has(l.a) ? l.p : l.p && !l.a ? n[0].local(...l.p) : [0, 0], q: l.b && has.has(l.b) ? l.q : l.q && !l.b ? n[n.length - 1].local(...l.q) : [0, 0], nodes: n }); } }
    for (const b of w.list) if (!b.thin && !b.car && inside(b)) Wood.body(c, b); for (const q of this.cars.some(q => q.front) ? this.cars.slice().sort((a, b) => (a.front || 0) - (b.front || 0)) : this.cars) if (inside(q.body)) { for (const j of q.wheels) Wood.body(c, j.b); Wood.body(c, q.body); }
  }
  swirl(c, q) {                                           // ein schwarzes Loch, oder heller Wind, wenn es abstößt
    const k = Math.max(0, Math.min(1, q.age * 4, (q.time - q.age) * 5)), R = q.r * .17 * k, dark = q.power > 0; if (R < .5) return; let g = c.createRadialGradient(q.x, q.y, R * .6, q.x, q.y, q.r * k); g.addColorStop(0, dark ? 'rgba(150, 70, 255, .55)' : 'rgba(120, 230, 255, .5)'); g.addColorStop(.35, dark ? 'rgba(90, 40, 200, .2)' : 'rgba(120, 220, 255, .18)'); g.addColorStop(1, 'rgba(90, 40, 200, 0)'); c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, q.r * k, 0, 7); c.fill();
    c.save(); c.translate(q.x, q.y); c.lineCap = 'round'; for (let i = 0; i < 14; i++) { const t = (i * .618 + q.age * .9) % 1, e = dark ? 1 - t : t, a = i * 2.4 + (dark ? 1 : -1) * t * 3.2, l = R + (q.r * .85 - R) * e; c.globalAlpha = Math.sin(t * Math.PI) * .75 * k; c.strokeStyle = i % 3 ? '#c9a2ff' : '#7df0ff'; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, Math.max(1, l), a, a + .5 + .5 * (1 - e)); c.stroke(); } c.globalAlpha = 1;
    g = c.createRadialGradient(0, 0, R * .5, 0, 0, R * 1.25); if (dark) { g.addColorStop(0, '#08031a'); g.addColorStop(.72, '#12062e'); g.addColorStop(.84, '#d9b3ff'); g.addColorStop(1, 'rgba(160, 90, 255, 0)'); } else { g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(160, 240, 255, 0)'); } c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.25, 0, 7); c.fill(); c.restore();
  }
}

const Platsch = { World, Shape, paint: Wood.kinds, materials: Object.keys(STUFFS), bodies: Object.keys({ ...SOLIDS, ...SOFTS }) };

if (typeof module === 'object' && module.exports) module.exports = Platsch; else root.Platsch = Platsch;

})(typeof globalThis === 'object' ? globalThis : this);
