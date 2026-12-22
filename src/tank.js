/* =====================================================================
   TANK  –  Flüssigkeit aus Tausenden Teilchen (FLIP-Verfahren)
   Die Teilchen tragen Farbe und Schwung. Ein Gitter sorgt dafür, dass
   nirgends Wasser entsteht, verschwindet oder zusammengedrückt wird.
   Weil die Schwerkraft in jede Richtung zeigen darf, läuft es beim Neigen
   an die Seiten und bis nach oben, beim Schütteln fliegt es durcheinander.
   Benutzt vom Becken (pool.js) und vom Knopf „Spielen“ (scene.js).

   Gezeichnet wird auf der Grafikkarte (dye.js). Geht das nicht, bekommt
   jeder Bildpunkt die Farbe des nächsten Teilchens (paint).
   ===================================================================== */
class Tank {
  constructor() { this.n = 0; this.s = 4; this.cap = 0; this.solids = []; this.shape = null; this.finger = null; this.movers = null; this.land = null; this.crew = null; this.mirror = 0; this.vmax = 1300; this.drag = 0; this.loose = false; this.blend = .0022; this.vivid = 0; this.part = 0; this.fly = null; this.time = 0; this.fresh = true; this.owed = 0; this.calm = 0; this.sharp = 1; }

  // Raum x, y, w, h in Bildpunkten; s ist der Abstand der Teilchen, cap die Höchstzahl, shape(px, py, out) hält sie in einer Form
  fit(x, y, w, h, s, cap, sharp = 1) {
    const old = this.cap ? { x: this.x, y: this.y, vx: this.vx, vy: this.vy, r: this.r, ye: this.ye, b: this.b, top: this.top, age: this.age, X: this.X, Y: this.Y, w: this.w, h: this.h, n: this.n, area: this.area } : null, f = () => new Float32Array(cap);
    this.X = x; this.Y = y; this.w = w; this.h = h; this.s = s; this.cap = cap; this.sharp = sharp; this.area = s * s * .95;
    for (const k of ['x', 'y', 'vx', 'vy', 'r', 'ye', 'b', 'top', 'age']) this[k] = f();
    this.ink = new Uint32Array(cap);
    const C = this.C = w / Math.ceil(w / (1.7 * s)), W = this.W = Math.round(w / C) + 2, H = this.H = Math.ceil(h / C) + 2, g = () => new Float32Array(W * H);
    this.gx0 = x - C; this.gy0 = y + h - (H - 1) * C;      // ein Ring fester Zellen außen herum, unten genau am Boden
    this.u = g(); this.v = g(); this.pu = g(); this.pv = g(); this.wu = g(); this.wv = g(); this.den = g(); this.open = g(); this.wet = new Uint8Array(W * H); this.first = new Int32Array(W * H + 1); this.ids = new Int32Array(cap); this.cell = new Int32Array(cap);
    this.rest = C * C / this.area; this.tops = new Float32Array(W).fill(y + h);
    this.wall();
    const Q = this.Q = s, q = this.q = sharp; this.QW = Math.ceil(w / Q) + 2; this.QH = Math.ceil(h / Q) + 2; this.sum = new Float32Array(this.QW * this.QH);
    this.IW = Math.ceil(w * q); this.IH = Math.ceil(h * q); this.cv = null; this.box = null; this.fresh = true; this.most = cap;
    this.n = 0;
    const m = old ? Math.min(cap, Math.round(old.n * old.area / (old.w * old.h) * w * h / this.area)) : 0;      // nach einer Größenänderung ist der Raum gleich voll, auch mit gröberen Teilchen
    for (let j = 0; j < m; j++) {
      const i = Math.floor(j * old.n / m), k = this.n++, e = m > old.n ? s : 0; this.x[k] = clamp(x + (old.x[i] - old.X) / old.w * w + rand(-e, e), x + 1, x + w - 1); this.y[k] = clamp(y + h - Math.max(0, old.Y + old.h - old.y[i]) / old.h * h + rand(-e, e), y + 1, y + h - 1);
      for (const a of ['r', 'ye', 'b', 'top', 'age']) this[a][k] = old[a][i];
    }
  }
  wall() {                                                // feste Zellen: außen herum, in Hindernissen und außerhalb der Form
    const { W, H, C, open } = this, o = [0, 0]; open.fill(1); if (!this.skin || this.skin.length !== W * H) this.skin = new Uint8Array(W * H); else this.skin.fill(0);      // skin: Zellen eines Körpers, der sich bewegt
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const px = this.gx0 + (i + .5) * C, py = this.gy0 + (j + .5) * C;
      if (!i || !j || i === W - 1 || j === H - 1 || this.shape && this.shape(px, py, o) > 0) open[j * W + i] = 0; else if (this.solids.some(b => Fluid.gap(b, px, py, o) < 0)) { open[j * W + i] = 0; this.skin[j * W + i] = 1; }
    }
  }
  /* Feld der Abstände zu Balken und Rampen: ein Nachschlagen je Teilchen, egal wie viele es sind */
  ground(G = 3) { const W = Math.ceil(this.w / G) + 2, H = Math.ceil(this.h / G) + 2; this.land = { G, W, H, d: new Float32Array(W * H).fill(14) }; this.calm = 0; }
  block(ax, ay, bx, by, r) {
    this.land.busy = true;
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
    this.x[i] = px; this.y[i] = py; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = p[0]; this.ye[i] = p[1]; this.b[i] = p[2]; this.top[i] = Math.max(p[0], p[1], p[2]); this.age[i] = this.time; this.calm = 0;
    return i;
  }
  add1(x, y, vx, vy, p) { return Tank.prototype.add.call(this, clamp(x, this.X + 2, this.X + this.w - 2), clamp(y, this.Y + 2, this.Y + this.h - 2), vx, vy, p); }
  spray(x, y, p, n, force) { for (let i = 0; i < n; i++) { const a = rand(-2.9, -.24), v = force * rand(.35, 1); this.add1(x + Math.cos(a) * 4, y + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v, p); } }
  drop(i) { const l = --this.n; if (i !== l) for (const k of ['x', 'y', 'vx', 'vy', 'r', 'ye', 'b', 'top', 'age']) this[k][i] = this[k][l]; }
  at(px, py) { const i = clamp((px - this.gx0) / this.C | 0, 0, this.W - 1), j = clamp((py - this.gy0) / this.C | 0, 0, this.H - 1); return this.den[j * this.W + i] / this.rest; }      // 0 trocken, 1 mitten im Wasser

  step(dt, gx, gy, mix = 0) {
    this.time += dt; if (!this.crew || !this.crew.count) this.mirror = 0;
    const { n, x, y, vx, vy, s } = this, f = this.finger, o = [0, 0], top = this.vmax; let fast = 0;
    if (!n) { this.den.fill(0); this.tops.fill(this.Y + this.h); return; } const crew = this.crew && this.crew.count ? this.crew : null;      // Körper im Wasser (bodies.js)
    const movers = this.movers && this.movers.length ? this.movers : null; if (movers) this.calm = 0;
    if (this.calm > 40 && !f && this.gx === gx && this.gy === gy && !mix && (!crew || crew.still > 60)) return true;          // ruht völlig: nichts zu rechnen
    if (crew) crew.mark(this); this.team = crew; this.dt = dt;
    const slow = Math.exp(-this.drag * dt), way = this.twice ? dt / 2 : dt;
    for (let i = 0; i < n; i++) {
      vx[i] = vx[i] * slow + gx * dt; vy[i] = vy[i] * slow + gy * dt;
      if (f) {                                            // Finger oder Maus: schiebt weg und zieht mit
        const dx = x[i] - f.x, dy = y[i] - f.y, d = Math.hypot(dx, dy);
        if (d < f.r) { const e = 1 - d / f.r, k = Math.min(1, e * 1.6) * .6; vx[i] += (f.vx * 1.15 + dx / (d + 1) * 130 * e - vx[i]) * k; vy[i] += (f.vy * 1.15 + dy / (d + 1) * 130 * e - vy[i]) * k; }
      }
      if (movers) for (const m of movers) { const dx = x[i] - m.x, dy = y[i] - m.y, d = dx * dx + dy * dy; if (d < m.r * m.r) { const k = m.k * (1 - Math.sqrt(d) / m.r); vx[i] += (m.vx - vx[i]) * k; vy[i] += (m.vy - vy[i]) * k; } }      // Kleckse und Tintos Arme nehmen Wasser mit
      const v = Math.hypot(vx[i], vy[i]); if (v > top) { vx[i] *= top / v; vy[i] *= top / v; } if (v > fast) fast = v;
      x[i] += vx[i] * way; y[i] += vy[i] * way;
    }
    if (this.twice) { this.keep(o); for (let i = 0; i < n; i++) { x[i] += vx[i] * way; y[i] += vy[i] * way; } }      // in zwei Hälften, damit nichts durch eine dünne Wand springt
    this.melt = mix * 4; this.keep(o); if (this.twice) this.gently(mix); else this.apart(mix); this.keep(o); if (this.part) this.clear(dt);
    this.toGrid(); if (crew) crew.solve(this, dt); else this.solve(dt); this.toParts(); if (crew) crew.push(this, true); this.shore();
    this.calm = fast < 26 && gx === this.gx && gy === this.gy ? this.calm + 1 : 0; this.gx = gx; this.gy = gy; this.fresh = true;
  }
  keep(o) {                                               // im Raum bleiben, nicht in Hindernisse
    const { n, x, y, vx, vy, s } = this, p = s * .5, l = this.X + p, r = this.X + this.w - p, t = this.Y + p, b = this.Y + this.h - p;
    if (this.team) this.team.push(this, false);
    const m = this.land;                                  // Feld der Abstände zu gemalten Rampen (river.js)
    if (m) for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - this.X) / m.G, 0, m.W - 1.001), e = clamp((y[i] - this.Y) / m.G, 0, m.H - 1.001), ia = a | 0, ie = e | 0, fa = a - ia, fe = e - ie, c = ie * m.W + ia, d0 = m.d[c], d1 = m.d[c + 1], d2 = m.d[c + m.W], d3 = m.d[c + m.W + 1];
      const d = (d0 + (d1 - d0) * fa) * (1 - fe) + (d2 + (d3 - d2) * fa) * fe - p; if (d >= 0) continue;
      let nx = (d1 - d0) * (1 - fe) + (d3 - d2) * fe, ny = (d2 - d0) * (1 - fa) + (d3 - d1) * fa; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
      x[i] -= nx * d; y[i] -= ny * d; const q = vx[i] * nx + vy[i] * ny; if (q < 0) { vx[i] -= nx * q; vy[i] -= ny * q; }
    }
    for (let i = 0; i < n; i++) {
      if (x[i] < l) { x[i] = l; if (vx[i] < 0) vx[i] *= -.1; } else if (x[i] > r) { x[i] = r; if (vx[i] > 0) vx[i] *= -.1; }
      if (y[i] < t) { y[i] = t; if (vy[i] < 0) vy[i] *= -.1; } else if (y[i] > b) { y[i] = b; if (vy[i] > 0) vy[i] *= -.1; }
      for (const q of this.solids) {
        const d = Fluid.gap(q, x[i], y[i], o) - p; if (d >= 0) continue;
        const rx = x[i] - q.x, ry = y[i] - q.y, m = (vx[i] - (q.vx || 0) + (q.va || 0) * ry) * o[0] + (vy[i] - (q.vy || 0) - (q.va || 0) * rx) * o[1]; x[i] -= o[0] * d; y[i] -= o[1] * d; if (m < 0) { vx[i] -= o[0] * m * 1.15; vy[i] -= o[1] * m * 1.15; }
        x[i] = clamp(x[i], l, r); y[i] = clamp(y[i], t, b);      // zwischen Körper und Wand geht der Rand vor
      }
      if (this.shape) { const d = this.shape(x[i], y[i], o) + p; if (d > 0) { x[i] -= o[0] * d; y[i] -= o[1] * d; const m = vx[i] * o[0] + vy[i] * o[1]; if (m > 0) { vx[i] -= o[0] * m; vy[i] -= o[1] * m; } } }
    }
  }
  sort() {                                                // Teilchen nach Zellen ordnen
    const { n, x, y, C, W, H, first, ids, cell, gx0, gy0 } = this; first.fill(0);
    for (let i = 0; i < n; i++) { const c = clamp((y[i] - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1); cell[i] = c; first[c]++; }
    let sum = 0; for (let c = 0; c < W * H; c++) { sum += first[c]; first[c] = sum; } first[W * H] = sum;
    for (let i = n - 1; i >= 0; i--) ids[--first[cell[i]]] = i;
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
  gently(mix) {                                           // im Gedränge höchstens ein halbes Teilchen weit schieben, sonst drückt es sie durch die Wand
    const { n, x, y, s } = this, q = this.held && this.held[0].length === this.cap ? this.held : (this.held = [new Float32Array(this.cap), new Float32Array(this.cap)]), [a, b] = q, most = s * .5; a.set(x); b.set(y); this.apart(mix);
    for (let i = 0; i < n; i++) { const dx = x[i] - a[i], dy = y[i] - b[i], d = Math.hypot(dx, dy); if (d > most) { x[i] = a[i] + dx * most / d; y[i] = b[i] + dy * most / d; } }
  }
  clear(dt) {                                             // gegen Braun: was alle drei Malfarben gemeinsam haben, setzt sich langsam ab, der Farbton bleibt; je Schritt ein Achtel
    const { n, r, ye, b } = this, k = Math.min(1, this.part * dt * 8); this.turn = ((this.turn | 0) + 1) % 8;
    for (let i = this.turn; i < n; i += 8) { const lo = Math.min(r[i], ye[i], b[i]); if (lo < .01) continue; const hi = Math.max(r[i], ye[i], b[i]), q = lo * k, up = hi / (hi - q || 1); r[i] = (r[i] - q) * up; ye[i] = (ye[i] - q) * up; b[i] = (b[i] - q) * up; }
  }
  toGrid() {                                              // Schwung der Teilchen auf die Kanten der Zellen verteilen
    const { n, x, y, vx, vy, u, v, wu, wv, den, wet, open, skin, W, H, C, gx0, gy0 } = this, k = 1 / C, N = W * H, B = this.solids[0] && this.solids[0].va !== undefined ? this.solids[0] : null;
    u.fill(0); v.fill(0); wu.fill(0); wv.fill(0); den.fill(0); wet.fill(0);
    for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - gx0) * k, 1, W - 1.001), b = clamp((y[i] - gy0) * k, 1, H - 1.001), ia = a | 0, ib = b | 0; wet[ib * W + ia] = 1;
      const a5 = a - .5, b5 = b - .5, ja = a5 | 0, jb = b5 | 0, fa = a - ia, fb = b - ib, ha = a5 - ja, hb = b5 - jb;
      let c = jb * W + ia, w0 = (1 - fa) * (1 - hb), w1 = fa * (1 - hb), w2 = (1 - fa) * hb, w3 = fa * hb, q = vx[i];      // waagrecht: linke Kanten
      u[c] += q * w0; wu[c] += w0; u[c + 1] += q * w1; wu[c + 1] += w1; u[c + W] += q * w2; wu[c + W] += w2; u[c + W + 1] += q * w3; wu[c + W + 1] += w3;
      c = ib * W + ja; w0 = (1 - ha) * (1 - fb); w1 = ha * (1 - fb); w2 = (1 - ha) * fb; w3 = ha * fb; q = vy[i];            // senkrecht: obere Kanten
      v[c] += q * w0; wv[c] += w0; v[c + 1] += q * w1; wv[c + 1] += w1; if (c + W < N) { v[c + W] += q * w2; wv[c + W] += w2; } if (c + W + 1 < N) { v[c + W + 1] += q * w3; wv[c + W + 1] += w3; }
      c = jb * W + ja; den[c] += (1 - ha) * (1 - hb); den[c + 1] += ha * (1 - hb); den[c + W] += (1 - ha) * hb; den[c + W + 1] += ha * hb;
    }
    for (let c = 0; c < N; c++) {
      if (wu[c] > 0) u[c] /= wu[c]; if (wv[c] > 0) v[c] /= wv[c];
      if (!open[c] || c && !open[c - 1]) u[c] = B && (skin[c] || c && skin[c - 1]) ? B.vx - B.va * (gy0 + ((c / W | 0) + .5) * C - B.y) : 0;      // ein bewegter Körper schiebt das Wasser vor sich her
      if (!open[c] || c >= W && !open[c - W]) v[c] = B && (skin[c] || c >= W && skin[c - W]) ? B.vy + B.va * (gx0 + (c % W + .5) * C - B.x) : 0;
      if (!open[c]) wet[c] = 0;
    }
    if (this.team) this.team.rake(this, this.dt); this.pu.set(u); this.pv.set(v);
  }
  solve(dt) {                                             // Druck: was in eine volle Zelle hineinfließt, muss wieder hinaus
    const { u, v, den, wet, open, W, H, C, rest } = this, push = .12 * C / dt, S = this.probe ? this.sum1 && this.sum1.length === W * H ? this.sum1.fill(0) : (this.sum1 = new Float32Array(W * H)) : null; let m = 0;      // probe: den Druck mitschreiben, für den Röntgenblick im Labor
    if (!this.list || this.list.length < W * H) this.list = new Int32Array(W * H);
    for (let odd = 0; odd < 2; odd++) for (let c = W; c < W * (H - 1); c++) if (wet[c] && (c % W + (c / W | 0) & 1) === odd) this.list[m++] = c;      // Schachbrett: der Reihe nach gerechnet, würde das Wasser zu einer Seite gedrückt
    if (this.loose) {                                     // nur drücken, nie saugen: freie Strahlen fallen gerade und reißen sauber ab
      const P = this.press && this.press.length === W * H ? this.press.fill(0) : (this.press = new Float32Array(W * H));
      for (let turn = 0; turn < 26; turn++) for (let z = 0; z < m; z++) {
        const c = this.list[z], l = open[c - 1], r = open[c + 1], t = open[c - W], b = open[c + W], k = l + r + t + b; if (!k || this.fly && this.fly[c]) continue;
        let d = u[c + 1] - u[c] + v[c + W] - v[c]; const more = den[c] - rest; if (more > 0) d -= push * more;
        const q = Math.max(0, P[c] - d / k * 1.6), p = q - P[c]; P[c] = q; u[c] -= l * p; u[c + 1] += r * p; v[c] -= t * p; v[c + W] += b * p;
      }
      return;
    }
    for (let turn = 0; turn < 26; turn++) for (let z = 0; z < m; z++) {
      const c = this.list[z], l = open[c - 1], r = open[c + 1], t = open[c - W], b = open[c + W], k = l + r + t + b; if (!k) continue;
      let d = u[c + 1] - u[c] + v[c + W] - v[c]; const more = den[c] - rest; if (more > 0) d -= push * more;
      const p = -d / k * 1.85; u[c] -= l * p; u[c + 1] += r * p; v[c] -= t * p; v[c + W] += b * p; if (S) S[c] += p;
    }
    if (S) { const o = this.head && this.head.length === W * H ? this.head : (this.head = new Float32Array(W * H)), q = C / dt; for (let c = 0; c < W * H; c++) o[c] += (Math.max(0, S[c]) * q - o[c]) * .25; }
  }
  toParts() {                                             // neuer Schwung zurück an die Teilchen: fast nur die Änderung, so bleiben Wirbel und Spritzer lebendig
    const { n, x, y, vx, vy, u, v, pu, pv, wu, wv, W, H, C, gx0, gy0 } = this, k = 1 / C, N = W * H, F = .92, top = this.vmax;
    for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - gx0) * k, 1, W - 1.001), b = clamp((y[i] - gy0) * k, 1, H - 1.001), ia = a | 0, ib = b | 0, a5 = a - .5, b5 = b - .5, ja = a5 | 0, jb = b5 | 0, fa = a - ia, fb = b - ib, ha = a5 - ja, hb = b5 - jb;
      if (this.fly && this.fly[ib * W + ia]) continue;      // hier fliegt jedes Teilchen für sich (am Trampolin kreuzen sich hin und zurück)
      for (let e = 0; e < 2; e++) {
        const c = e ? ib * W + ja : jb * W + ia, s = e ? ha : fa, t = e ? fb : hb, g = e ? v : u, h = e ? pv : pu, w = e ? wv : wu, d = c + W < N ? c + W : c, w0 = w[c] > 0 ? (1 - s) * (1 - t) : 0, w1 = w[c + 1] > 0 ? s * (1 - t) : 0, w2 = w[d] > 0 ? (1 - s) * t : 0, w3 = w[d + 1] > 0 ? s * t : 0, all = w0 + w1 + w2 + w3;
        if (all <= 0) continue;
        const now = (w0 * g[c] + w1 * g[c + 1] + w2 * g[d] + w3 * g[d + 1]) / all, was = (w0 * h[c] + w1 * h[c + 1] + w2 * h[d] + w3 * h[d + 1]) / all, q = e ? vy : vx;
        q[i] = now * (1 - F) + (q[i] + now - was) * F;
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
  splash(px, force, wide = 12) {                          // etwas fällt hinein: in der Mitte hinunter, daneben hinauf
    const y0 = this.surface(px);
    for (let i = 0; i < this.n; i++) { const e = (this.x[i] - px) / wide, d = this.y[i] - y0; if (e < 3 && e > -3 && d < 30 && d > -12) { const k = force * (1 - e * e) * Math.exp(-e * e / 2) * (1 - Math.max(0, d) / 30); this.vy[i] += k > 0 ? k : k * 2.2; this.vx[i] += e * force * .3 * Math.exp(-e * e); } }
    this.calm = 0;
  }
  mean(young = 0) {                                       // mittlere Farbe; young: neue Farbe zählt mehr
    let a = 0, b = 0, c = 0, t = 0, w = 1e-9;
    for (let i = 0; i < this.n; i++) { const k = young ? Math.exp((this.age[i] - this.time) / young) + 1e-4 : 1; a += this.r[i] * k; b += this.ye[i] * k; c += this.b[i] * k; t += this.top[i] * k; w += k; }
    const o = [0, 0, 0]; paintRgb(a / w, b / w, c / w, t / w, o); return vividRgb(o, this.vivid);
  }

  /* ---- Bild ---- */
  show(c, alpha, look, tone) {
    if (Gpu.init()) { (this.dye || (this.dye = new Dye(this))).draw(c, alpha, look); return; }
    if (this.fresh || tone) this.paint(tone);
    this.copy = [this.cv, 0, 0, this.cv.width, this.cv.height]; c.save(); c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(this.cv, this.X, this.Y, this.w, this.h); c.restore();
  }
  veil(c, alpha, spots) {                                  // dasselbe Wasser noch einmal zart über die Bewohner; nur gleich nach draw möglich
    if (!this.copy || !spots.length) return; c.save(); c.beginPath(); for (const [x, y, r] of spots) c.rect(x - r, y - r, 2 * r, 2 * r); c.clip(); c.globalAlpha *= alpha; c.drawImage(...this.copy, this.X, this.Y, this.w, this.h); c.restore();
  }
  paint(tone) {
    if (!this.cv) { this.best = new Float32Array(this.IW * this.IH).fill(1e9); this.cv = document.createElement('canvas'); this.cv.width = this.IW; this.cv.height = this.IH; this.g2 = this.cv.getContext('2d'); this.img = this.g2.createImageData(this.IW, this.IH); this.pix = new Uint32Array(this.img.data.buffer); }
    const { x, y, s, q, Q, QW, QH, IW, IH, best, pix, sum, X, Y, w, h } = this, n = this.n && this.n + this.mirror, o = [0, 0, 0]; this.fresh = false;
    if (this.box) { const [a, b, c, d] = this.box; for (let j = b; j <= d; j++) { best.fill(1e9, j * IW + a, j * IW + c + 1); pix.fill(0, j * IW + a, j * IW + c + 1); } }
    const last = this.box; this.box = null;
    if (!n) { if (last) this.g2.clearRect(0, 0, IW, IH); return; }
    sum.fill(0);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const R = 2.2 * s / Q, k = 1 / (R * R), rc = 1.4 * s * q, rc2 = rc * rc;
    for (let i = 0; i < n; i++) {
      const u = (x[i] - X) / Q, v = (y[i] - Y) / Q;
      for (let j = Math.ceil(v - R); j <= v + R; j++) { const dy = j - v, e = 1 - dy * dy * k, jj = j < 0 ? -j : j * Q > h ? Math.max(0, Math.floor(2 * h / Q - j)) : j; if (jj >= QH) continue; for (let p = Math.ceil(u - R); p <= u + R; p++) { const dx = p - u, a = e - dx * dx * k; if (a <= 0) continue; const pp = p < 0 ? -p : p * Q > w ? Math.max(0, Math.floor(2 * w / Q - p)) : p; if (pp < QW) sum[jj * QW + pp] += a * a; } }      // am Rand gespiegelt, sonst wirkt es dort dünn
      paintRgb(this.r[i], this.ye[i], this.b[i], this.top[i], o); if (this.vivid) vividRgb(o, this.vivid); if (tone) tone(o, x[i]);
      const col = (255 << 24 | o[2] << 16 | o[1] << 8 | o[0]) >>> 0, cx = (x[i] - X) * q - .5, cy = (y[i] - Y) * q - .5; this.ink[i] = col;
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
          pix[z] = (A << 24 | B0 + (255 - B0) * hi << 16 | G0 + (255 - G0) * hi << 8 | R0 + (255 - R0) * hi) >>> 0;
        }
      }
    }
    const [a, b, c, d] = last ? [Math.min(last[0], x0), Math.min(last[1], y0), Math.max(last[2], x1), Math.max(last[3], y1)] : this.box;
    this.g2.globalCompositeOperation = 'source-over'; this.g2.putImageData(this.img, 0, 0, a, b, c - a + 1, d - b + 1);
  }
}
