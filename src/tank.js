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
