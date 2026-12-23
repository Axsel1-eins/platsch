/* =====================================================================
   GELEE  –  der Knopf „Spielen“ und das Gesicht der Bewohner
   Der Knopf ist ein weiches Glas und schwimmt wie ein Stück Holz auf
   dem Becken: Er kippt mit den Wellen, treibt mit der Strömung und schiebt
   selbst Wasser vor sich her. Sein Rand ist eine Kette von Punkten,
   die einzeln federn. Innen ist ein eigener Tank: Jeder Strahl, der ihn
   trifft, füllt ihn ein Stück mit seiner Farbe, und die Farben mischen
   sich dort. So bestimmt man mit den Strahlen, welche Farbe er hat.
   ===================================================================== */
const Jelly = {
  N: 84, over: 0, gone: false, line: 1e4, lean: 0, base: [], d: new Float32Array(84), v: new Float32Array(84), f: new Float32Array(84), tank: new Tank(),
  cx: 0, cy: 0, w: 0, h: 0, r: 0, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, ax: 0, ay: 0, wait: 0, held: false, solid: null, tone: null, home: 0, homeX: 0, fx: 0, fy: 0, afloat: false, wet: 0, flow: [0, 0, 0], title: null, grip: null, moved: false,

  layout(rect) {
    const w = rect.width, h = rect.height, r = this.r = Math.min(w, h) * .5 * .92;
    const at = rect.top + h / 2, mid = rect.left + w / 2; if (!this.gone && !(this.home && at === this.home && mid === this.homeX)) { this.cx = mid; this.cy = at; this.a = 0; } this.home = at; this.homeX = mid; this.fx = this.fy = this.va = 0; this.hw = w / 2 - r; this.hh = h / 2 - r;
    const same = this.w === w && this.h === h; this.w = w; this.h = h;
    const straight = [2 * this.hw, 2 * this.hh], arc = Math.PI / 2 * r, all = 2 * (straight[0] + straight[1]) + 4 * arc;
    this.base = Array.from({ length: this.N }, (_, i) => {                 // gleichmäßig um das runde Rechteck, dazu die Richtung nach außen
      let t = i / this.N * all; const at = [[-this.hw, -this.hh - r, 1, 0, straight[0]], [this.hw + r, -this.hh, 0, 1, straight[1]], [this.hw, this.hh + r, -1, 0, straight[0]], [-this.hw - r, this.hh, 0, -1, straight[1]]], mid = [[this.hw, -this.hh, -Math.PI / 2], [this.hw, this.hh, 0], [-this.hw, this.hh, Math.PI / 2], [-this.hw, -this.hh, Math.PI]];
      for (let k = 0; k < 4; k++) {
        const [x, y, dx, dy, len] = at[k]; if (t < len) return [x + dx * t, y + dy * t, dy, -dx]; t -= len;
        const [mx, my, a0] = mid[k]; if (t < arc) { const a = a0 + t / r; return [mx + Math.cos(a) * r, my + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; } t -= arc;
      }
      return [-this.hw, -this.hh - r, 0, -1];
    });
    this.solid = Object.assign(this.solid || {}, { x: this.cx, y: this.cy, w: this.hw, h: this.hh, r, vx: 0, vy: 0, dome: 550, slip: true, a: this.a, va: 0, push: (f, x) => this.push(f, x), load: (area, x) => this.load(area, x), ink: (c, area, x) => this.fill(c, area, x) });
    if (!same) {
      const core = { x: 0, y: 0, w: this.hw, h: this.hh, r: r - 2 }, s = clamp(Math.sqrt(w * h * .66 / 1000), 3.4, 6);
      this.tank.core = core; this.tank.vivid = .6; this.tank.shape = (x, y, o) => Fluid.gap(core, x, y, o); this.tank.fit(-w / 2, -h / 2, w, h, s, Math.floor(w * h * .66 / (s * s * .95)), 2);
    }
  },
  dip: 1, CALM: .85, GAP: 14, give: 0, YIELD: .4,
  get sunk() { const r = this.r; return .6 * (Math.PI * r * r + 4 * this.hw * r + 4 * this.hh * (this.hw + r)); },      // so viel Wasser verdrängt er
  /* Er schwimmt immer auf dem Becken. In neun Spalten wird gerechnet, wie tief er im Wasser steckt: Daraus folgen Auftrieb und Kippen.
     Ist der ganze Bildschirm voll, treibt er oben hinaus und ist weg, bis jemand die Seite neu lädt. */
  swim(dt) {
    if (this.gone) return;
    if (this.grip) { this.carry(dt); return; }
    if (!this.afloat) { if (Pool.level < 26) return; this.afloat = true; }                                   // bis Wasser da ist, wartet er an seinem Platz
    const { w, h, hw, hh, r } = this, G = GRAVITY, gx = Tilt.gx + Tilt.px / 2600, gy = Tilt.gy + Tilt.py / 2600, down = Tilt.gy >= 0, cos = Math.cos(this.a), sin = Math.sin(this.a), ex = Math.abs(hw * cos) + Math.abs(hh * sin) + r, ey = Math.abs(hw * sin) + Math.abs(hh * cos) + r;
    const side = k => { let sum = 0, n = 0; for (let i = 0; i < 6; i++) { const x = this.cx + k * (ex + 5 + i * 8); if (x > 3 && x < view.cw - 3) { sum += Pool.line(x, down); n++; } } return n > 1 ? sum / n : null; };
    let L = side(-1), R = side(1); const mass = (Pool.n * Pool.area + this.sunk * this.dip) / view.cw, mean = down ? view.ch - mass : mass; if (L === null) L = R; if (R === null) R = L; if (L === null) L = R = mean; if (Math.abs(Tilt.gy) > .8) { const u = down ? 46 : 30, d = 76 - u; L = clamp(L, mean - u, mean + d); R = clamp(R, mean - u, mean + d); }      // hohe Spritzer tragen nicht
    const near = Math.min(1, dt * 7); this.line = this.line > 9e3 ? (L + R) / 2 : this.line + ((L + R) / 2 - this.line) * near; this.lean += ((R - L) / (2 * ex + 50) - this.lean) * near;
    this.give += (clamp(this.line - mean, 0, 40) - this.give) * Math.min(1, dt * this.YIELD);      // steht das Wasser neben ihm tiefer als gerechnet, sinkt er langsam nach, bis er wirklich darin liegt
    const lean = clamp(this.lean, -.6, .6), level = (Tilt.gy > .8 ? Math.min(mean + this.give, this.line) : this.line) - this.over; let sub = 0, turn = 0;
    for (let i = -4; i <= 4; i++) {
      const t = i / 4 * (w / 2 - h * .2), px = t * cos, py = t * sin, y = this.cy + py, k = clamp((down ? y + h / 2 - level - lean * px : level + lean * px - y + h / 2) / h, 0, 1.15) / .4; sub += k / 9;
      turn -= k * (px * gy - py * gx) / 9;                                                                   // Auftrieb wirkt gegen die Schwerkraft
    }
    const tip = clamp((Math.abs(gx) - .45) / .3, 0, 1), fast = lerp(1500, 110, tip);                            // liegt das Handy auf der Seite, gibt es keine waagrechte Wasserlinie: er fühlt rundum, wo Wasser ist, und drückt es nicht wie ein Kolben vor sich her
    if (tip) { let n = 0, m = 0; for (let i = -2; i <= 2; i++) for (const k of i === 2 || i === -2 ? [-1, 0, 1] : [-1, 1]) { const px = this.cx + i / 2 * (hw + (k ? 0 : r + 9)) * cos - k * (hh + r + 9) * sin, py = this.cy + i / 2 * (hw + (k ? 0 : r + 9)) * sin + k * (hh + r + 9) * cos; if (px < 3 || px > view.cw - 3 || py < 3 || py > view.ch - 3) continue; n++; m += Math.min(1, Pool.at(px, py)); } this.feel = lerp(this.feel || 0, n ? m / n : 0, Math.min(1, near * 3)); const slow = Math.exp(-5 * tip * dt); this.fx *= slow; this.fy *= slow; sub = lerp(sub, this.feel * 2.8, tip); turn *= 1 - tip; this.va -= (this.a * 14 + this.va * 3) * tip * dt; }
    if (sub < .02) this.air = true; else if (this.air && sub > .1) { this.air = false; if (down && this.fy > 160) { Pool.crown(this.cx - ex, this.cx + ex, this.fy); this.poke(this.cx, this.cy + h / 2, Math.min(330, this.fy * .4), w * .3); this.fy *= .8; } }      // Aufprall
    this.dip += (clamp(sub * .667, 0, 1) - this.dip) * near;      // so tief liegt er wirklich drin, gemessen an sunk
    const wet = this.wet = Math.min(1, sub), q = this.flow, K = w * w / 10;
    this.fx += (G * gx * (1 - sub) + G * lean * wet * gy * .8 * (1 - tip)) * dt; this.fy += G * gy * (1 - sub) * dt; this.va += G * turn / K * dt;
    this.fx += (q[0] - this.fx) * (wet * 2.8 + .15) * dt; const snug = down ? clamp((w / view.cw - .3) / .45, 0, 1) * wet * (1 - tip) : 0; this.fy += (clamp(q[1], -120, 120) * (1 - snug * this.CALM) - this.fy) * (wet * 7 + .15 + snug * this.GAP) * dt;      // ist rundum wenig Platz, muss das Wasser durch enge Spalten an ihm vorbei: Das bremst ihn, statt dass sich beide aufschaukeln
    this.va += (q[2] - this.va) * (wet * 5 + .6) * dt; if (!wet) this.va -= this.a * 9 * dt;      // die Strömung nimmt ihn mit
    this.fy -= this.fy * Math.abs(this.fy) * wet * .0032 * dt; this.fx = clamp(this.fx, -fast, fast); this.fy = clamp(this.fy, -fast, fast); this.va = clamp(this.va, -2.6, 2.6);
    this.cx += this.fx * dt; this.cy += this.fy * dt; this.a += this.va * dt;
    if (Math.abs(this.a) > .34) { this.a = clamp(this.a, -.34, .34); this.va *= -.3; }
    const l = ex + 2, b = view.ch - ey - 2, bump = v => { if (Math.abs(v) > 90) { this.poke(this.cx + (v < 0 ? -w / 2 : w / 2), this.cy, Math.min(260, Math.abs(v)), 40); Sound.glug(.2); } };
    if (view.cw < 2 * l) this.cx = view.cw / 2; else if (this.cx < l) { bump(this.fx); this.cx = l; this.fx = Math.abs(this.fx) * .4; } else if (this.cx > view.cw - l) { bump(this.fx); this.cx = view.cw - l; this.fx = -Math.abs(this.fx) * .4; }
    if (this.cy > b) { this.cy = b; this.fy *= -.25; this.va -= (this.a * 60 + this.va * 6) * dt; } if (!this.over && this.cy < ey + 2) { this.cy = ey + 2; this.fy *= -.25; } this.cy = Math.max(this.cy, -h);
    if (Tilt.gy > .55 && Pool.n >= Pool.most * .98 && Pool.n > Pool.cap * .85) this.over += dt * 11;
    if (this.cy < -h * .62) this.leave();
    this.box();
  },
  /* Mit Finger oder Maus gegriffen: Er hängt weich am Zeiger. Losgelassen fällt er und schwimmt dort weiter. */
  drag(x, y) {
    const q = this.from; if (!this.held || !q || this.gone) return;
    if (!this.grip) { if (Math.hypot(x - q[0], y - q[1]) < 9) return; this.grip = { dx: this.cx - q[0], dy: this.cy - q[1], x, y }; this.moved = true; }
    this.grip.x = x; this.grip.y = y;
  },
  carry(dt) {
    const g = this.grip, k = Math.min(1, dt * 26), top = 1700, l = Math.min(view.cw / 2, this.w / 2 + 4), u = this.h / 2 + 4, x = clamp(g.x + g.dx, l, view.cw - l), y = clamp(g.y + g.dy, u, view.ch - u);
    this.fx += (clamp((x - this.cx) * 15, -top, top) - this.fx) * k; this.fy += (clamp((y - this.cy) * 15, -top, top) - this.fy) * k;
    this.va += ((clamp(this.fx * .00022, -.24, .24) - this.a) * 90 - this.va * 13) * dt; this.a = clamp(this.a + this.va * dt, -.34, .34);
    this.cx = clamp(this.cx + this.fx * dt, l, view.cw - l); this.cy = clamp(this.cy + this.fy * dt, u, view.ch - u); this.wet = Math.min(1, Pool.at(this.cx, this.cy + this.h / 2 + 6)); this.line = 1e4; this.lean = 0; this.box();
  },
  box() { const m = Menu.rect; if (m) { m.top = this.cy - this.h / 2; m.bottom = this.cy + this.h / 2; m.left = this.cx - this.w / 2; m.right = this.cx + this.w / 2; } },
  drift() {                                               // wie schnell und in welche Drehung das Wasser rund um ihn fließt
    const b = this.solid, o = [0, 0], X = this.w / 2 + 34, q = this.flow; let n = 0, u = 0, v = 0, z = 0, zz = 1; if (!this.afloat || this.gone) return;
    for (let i = 0; i < Pool.n; i++) { const dx = Pool.x[i] - b.x, dy = Pool.y[i] - b.y; if (dx > X || dx < -X || dy > X || dy < -X || Fluid.gap(b, Pool.x[i], Pool.y[i], o) > 34) continue; n++; u += Pool.vx[i]; v += Pool.vy[i]; z += dx * Pool.vy[i] - dy * Pool.vx[i]; zz += dx * dx + dy * dy; }
    const k = .3, e = n > 6 ? 1 : 0; q[0] += (e * u / Math.max(1, n) - q[0]) * k; q[1] += (e * v / Math.max(1, n) - q[1]) * k; q[2] += (e * clamp(z / zz, -2, 2) - q[2]) * k;
  },
  load(area, x) { const m = area * Math.PI / (this.w * this.h * .4); this.fy += GRAVITY * m * DT; this.va += GRAVITY * m * (x - this.cx) / (this.w * this.w / 10) * DT; },      // ein Klecks sitzt darauf und drückt ihn auf seiner Seite hinunter
  leave() {                                               // hinausgetrieben
    this.gone = true; this.held = false; this.cy = -this.h * 4; Object.assign(this.solid, { y: this.cy, vx: 0, vy: 0 }); $('bPlay').style.visibility = 'hidden'; $('title').style.translate = ''; $('title').style.opacity = '1';
    setTimeout(() => { if (Screens.seen === 'menu') toast('Weg ist er! Lade die Seite neu, dann taucht „Spielen“ wieder auf.'); }, 1600);
  },
  still() { this.x = this.y = this.vx = this.vy = this.fx = this.fy = this.a = this.va = 0; this.d.fill(0); this.v.fill(0); this.words(); },
  push(f, x) { this.vy += f * 1.4; if (this.afloat) { this.fy += f * .2; this.va += f * clamp((x - this.cx) / (this.w / 2), -1, 1) * .006; } this.poke(x, this.cy - this.h / 2, f * 5, 16); },
  poke(x, y, force, wide) {                               // Druck auf den Rand: hier hinein, ringsum etwas hinaus
    for (let i = 0; i < this.N; i++) { const b = this.base[i], q = Math.hypot(b[0] + this.cx - x, b[1] + this.cy - y) / wide; if (q < 3) this.v[i] -= force * Math.exp(-q * q); }
  },
  fill(c, area, x) {                                      // Farbe dringt durch das Glas
    const t = this.tank, y = -this.h / 2 + 8; t.owed += area;
    while (t.owed >= t.area) { t.owed -= t.area; t.add(clamp(x - this.cx + rand(-5, 5), -this.hw, this.hw), y, rand(-30, 30), 160, paintOf(c)); }
  },
  get full() { return this.tank.n / Math.max(1, this.tank.cap); },
  color() { return this.tank.n > 12 ? this.tank.mean(6) : null; },

  step(dt) {
    if (this.gone) return;
    const p = Touch, near = p.on && !this.held ? p : null, { N, base, d, v, f } = this; let sum = 0;
    // als Ganzes: federt an seinen Platz zurück, rutscht beim Neigen ein kleines Stück
    const goalX = Tilt.gx * 7 + clamp(Tilt.px * .004, -6, 6), goalY = (Tilt.gy - 1) * 4 + clamp(Tilt.py * .004, -6, 6) + (this.held ? 5 : 0); const wx = this.vx + this.fx, wy = this.vy + this.fy; this.swim(dt); if (this.gone) return;
    if (this.held && !this.grip) this.va += clamp((p.x - this.cx) / this.w, -.5, .5) * 5 * dt;
    this.vx += ((goalX - this.x) * 190 - this.vx * 7) * dt; this.vy += ((goalY - this.y) * 190 - this.vy * 7) * dt;
    this.x = clamp(this.x + this.vx * dt, -10, 10); this.y = clamp(this.y + this.vy * dt, -10, 10);
    this.ax = lerp(this.ax, (this.vx + this.fx - wx) / dt, .2); this.ay = lerp(this.ay, (this.vy + this.fy - wy) / dt, .2);
    for (let i = 0; i < N; i++) {
      const b = base[i], l = d[(i + N - 1) % N], r = d[(i + 1) % N]; let e = -230 * d[i] + 2600 * (l + r - 2 * d[i]);
      if (near) { const q = Math.hypot(b[0] + this.cx + this.x - p.x, b[1] + this.cy + this.y - p.y); if (q < 74) e += (1 - q / 74) ** 2 * 2900; }       // wölbt sich dem Zeiger entgegen
      if (this.held) { const q = Math.hypot(b[0] + this.cx - p.x, b[1] + this.cy - p.y); e -= Math.exp(-q * q / 1600) * 2300; }
      f[i] = e; sum += e;
    }
    sum /= N; let mean = 0;
    for (let i = 0; i < N; i++) { v[i] = clamp((v[i] + (f[i] - sum) * dt) * Math.exp(-5.5 * dt), -420, 420); d[i] = clamp(d[i] + v[i] * dt, -13, 13); mean += d[i] / N; }
    for (let i = 0; i < N; i++) d[i] -= mean * .2;        // Gelee lässt sich nicht zusammendrücken
    Object.assign(this.solid, { x: this.cx + this.x, y: this.cy + this.y, vx: this.vx + this.fx, vy: this.vy + this.fy, a: this.a, va: this.va });
    if ((this.wait += dt) >= 1 / 60) {
      const t = this.tank, over = near && Math.abs(p.x - this.cx) < this.w / 2 && Math.abs(p.y - this.cy) < this.h / 2 && Touch.finger; this.wait = 0;
      t.finger = over ? { x: p.x - this.cx, y: p.y - this.cy, vx: p.vx, vy: p.vy, r: 24 } : null;
      const gx = GRAVITY * Tilt.gx + Tilt.px - clamp(this.ax, -3000, 3000) * .9, gy = GRAVITY * Tilt.gy + Tilt.py - clamp(this.ay, -3000, 3000) * .9, cos = Math.cos(this.a), sin = Math.sin(this.a); this.drift();
      t.step(1 / 60, gx * cos + gy * sin, gy * cos - gx * sin, .004 + Tilt.shake * .05 + (this.held ? .03 : 0));
    }
  },
  press(x, y) { this.held = true; this.moved = false; this.grip = null; this.from = x === undefined ? null : [x, y]; this.vy += 150; this.fy += 150; if (this.afloat) this.va += clamp(((Touch.x || this.cx) - this.cx) / this.w, -.5, .5) * 1.6; this.poke(Touch.x || this.cx, Touch.y || this.cy, 230, 34); Blobs.hop(330); },
  free() {
    if (this.held) { this.held = false; if (!this.grip) this.vy -= 120; }
    if (this.grip) { this.grip = null; this.afloat = true; this.fx = clamp(this.fx, -900, 900); this.fy = clamp(this.fy, -900, 900); Sound.glug(.3); }      // mit dem Schwung der Hand
  },
  top(x) {                                                // Oberkante an der Stelle x, für alles, was darauf sitzt
    let best = 1e9, y = -this.h / 2; for (let i = 0; i < this.N; i++) { const b = this.base[i], q = Math.abs(b[0] + this.cx - x); if (b[3] < -.2 && q < best) { best = q; y = b[1] - this.d[i]; } }
    return this.cy + this.y + y + Math.sin(this.a) * (x - this.cx);
  },
  path(c, grow = 0) {
    const { N, base, d } = this, cos = Math.cos(this.a), sin = Math.sin(this.a), at = i => { const b = base[(i + N) % N], k = d[(i + N) % N] + grow, x = b[0] + b[2] * k, y = b[1] + b[3] * k; return [this.cx + this.x + x * cos - y * sin, this.cy + this.y + x * sin + y * cos]; };
    c.beginPath(); let p = at(0), q = at(-1); c.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    for (let i = 0; i < N; i++) { const n = at(i + 1); c.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); p = n; }
    c.closePath();
  },
  draw(c) {
    if (!this.base.length || this.gone) return;
    const t = this.tank, x = this.cx + this.x, y = this.cy + this.y, w = this.w, h = this.h;
    c.save();
    this.path(c); c.fillStyle = 'rgba(26,12,64,.62)'; c.fill();
    c.save(); this.path(c, -1.5); c.clip(); c.translate(x, y); c.rotate(this.a); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.save(); c.scale(1.02, 1.02); t.show(c, 1, { shade: 0, gx: Tilt.gx, gy: Tilt.gy, fine: 2, cut: 1.7 }, null); c.restore();
    let g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.3, 'rgba(255,255,255,.05)'); g.addColorStop(.62, 'rgba(20,4,50,0)'); g.addColorStop(1, 'rgba(20,4,50,.36)'); c.fillStyle = g; c.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28);
    if (Touch.on && !Prefs.calm) { const px = Touch.x - x, py = Touch.y - y; if (Math.abs(px) < w && Math.abs(py) < h * 1.6) { g = c.createRadialGradient(px, py, 0, px, py, 80); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28); } }      // Licht folgt dem Zeiger
    c.restore();
    this.path(c, -1); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.82)'; c.stroke();
    this.path(c, -7); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.2)'; c.stroke();
    c.translate(x, y); c.rotate(this.a); c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.72)'; c.beginPath(); c.arc(-this.hw, -this.hh, this.r - 11, Math.PI * 1.12, Math.PI * 1.42); c.stroke(); c.beginPath(); c.arc(-this.hw, -this.hh, this.r - 11, Math.PI * 1.47, Math.PI * 1.485); c.stroke();
    c.restore(); this.words();
  },
  words() {                                               // die Schrift ist immer weiß und wackelt mit; ihr dunkler Rand hält sie auf jeder Farbe lesbar
    const s = $('plText').style;
    if (this.gone) return; const at = this.cx - this.homeX + ' ' + this.cy + ' ' + this.a;
    if (at !== this.shown) {     // die echte Taste wandert mit, der Titel macht Platz
      this.shown = at; $('bPlay').style.transform = 'translate(' + (this.cx - this.homeX).toFixed(1) + 'px,' + (this.cy - this.home).toFixed(1) + 'px) rotate(' + this.a.toFixed(4) + 'rad)';
      const q = this.title; if (q) { const free = Math.max(this.cy - this.h / 2 - q.bottom, q.top + 44 - this.cy - this.h / 2); $('title').style.opacity = clamp(.05 + free / 26, .05, 1).toFixed(2); $('title').style.translate = this.cy < q.top + 8 ? '0 44px' : ''; }
    }
    s.transform = 'translate(' + this.x.toFixed(1) + 'px,' + (this.y - this.d[0] * .3).toFixed(1) + 'px) scale(' + (1 - clamp(this.vy, -200, 200) * .0003).toFixed(3) + ')';
  }
};

/* Ein lebendiger Farbtropfen: schaut dem Finger nach, erschrickt und freut sich. Grundlage der Kleckse (blobs.js) und von Tinto (octo.js). */
class Drop {
  constructor(size) { this.r = size; this.x = this.y = 0; this.lift = 0; this.v = 0; this.s = 0; this.sv = 0; this.look = [0, 0]; this.blink = 2; this.awake = 0; this.c = [255, 92, 138]; this.fear = 0; this.time = rand(0, 9); this.joy = 0; }
  hop(v) { if (this.lift < 2) { this.v = v; this.sv -= 4; } this.awake = 0; this.fear = .5; }
  tint(rgb, k) { for (let i = 0; i < 3; i++) this.c[i] = lerp(this.c[i], rgb[i], k); }
  get asleep() { return this.awake > 24; }
  step(dt) {
    this.time += dt; this.awake += dt; this.fear = Math.max(0, this.fear - dt); this.joy = Math.max(0, this.joy - dt);
    this.v -= 1500 * dt; this.lift += this.v * dt; if (this.lift <= 0) { if (this.v < -90) this.sv += Math.min(9, -this.v * .018); this.lift = 0; this.v = 0; }
    this.sv += (-this.s * 260 - this.sv * 9) * dt; this.s = clamp(this.s + this.sv * dt, -.4, .5);          // 0 rund, positiv breit gedrückt
    const p = this.eye || Touch, dx = p.x - this.x, dy = p.y - (this.y - this.r - this.lift), l = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 9);
    const goal = p.on ? [dx / l * Math.min(1, l / 60), dy / l * Math.min(1, l / 60)] : [Math.sin(this.time * .7) * .6, .2 + .3 * Math.sin(this.time * .43)];
    this.look[0] += (goal[0] - this.look[0]) * k; this.look[1] += (goal[1] - this.look[1]) * k;
    if (p.on && p.still < .1) { if (this.asleep) this.fear = .7; this.awake = 0; if (l < 60 && Math.hypot(p.vx, p.vy) > 700 && !this.lift) this.hop(260); }
    if ((this.blink -= dt) < -.13) this.blink = rand(1.6, 5);
  }
  draw(c) {
    const r = this.r, wide = 1 + this.s * .8 + (this.asleep ? .08 + .03 * Math.sin(this.time * 2) : .015 * Math.sin(this.time * 3)), high = 1 / wide, col = 'rgb(' + this.c.map(Math.round).join() + ')';
    c.save(); c.translate(this.x, this.y - this.lift); c.scale(wide, high);
    c.beginPath(); c.moveTo(0, -r * 2.05); c.bezierCurveTo(r * .3, -r * 1.62, r * 1.02, -r * 1.35, r * 1.05, -r * .62); c.bezierCurveTo(r * 1.08, -r * .06, r * .6, r * .06, 0, r * .06); c.bezierCurveTo(-r * .6, r * .06, -r * 1.08, -r * .06, -r * 1.05, -r * .62); c.bezierCurveTo(-r * 1.02, -r * 1.35, -r * .3, -r * 1.62, 0, -r * 2.05); c.closePath();
    const g = c.createRadialGradient(-r * .35, -r * 1.05, r * .1, 0, -r * .7, r * 1.4); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,4,50,.38)');
    c.fillStyle = col; c.fill(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.stroke();
    this.face(c); c.restore();
    if (this.asleep) { c.save(); c.fillStyle = 'rgba(255,255,255,.75)'; c.textAlign = 'center'; for (let i = 0; i < 2; i++) { const t = (this.time * .4 + i * .5) % 1; c.globalAlpha = 1 - t; c.font = '800 ' + (9 + t * 7).toFixed(1) + 'px system-ui, sans-serif'; c.fillText('z', this.x + r + 4 + t * 12, this.y - r * 1.6 - t * 20); } c.restore(); }
  }
  face(c) {                                               // Augen, Mund und Wangen; der Ursprung liegt unten in der Mitte
    const r = this.r, lx = this.look[0] * r * .16, ly = this.look[1] * r * .14, shut = this.asleep || this.blink < 0, big = this.fear > 0 ? 1.22 : 1;
    for (const k of [-1, 1]) {
      const x = k * r * .38 + lx, y = -r * .82 + ly;
      if (shut) { c.strokeStyle = '#1c0f3e'; c.lineWidth = r * .1; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - r * .05, r * .2, .25, Math.PI - .25); c.stroke(); continue; }
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, r * .27 * big, r * .32 * big, 0, 0, 7); c.fill();
      c.fillStyle = '#1c0f3e'; c.beginPath(); c.arc(x + this.look[0] * r * .1, y + this.look[1] * r * .12, r * .15 / (this.fear > 0 ? 1.3 : 1), 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + this.look[0] * r * .1 - r * .05, y + this.look[1] * r * .12 - r * .06, r * .05, 0, 7); c.fill();
    }
    c.strokeStyle = c.fillStyle = '#1c0f3e'; c.lineWidth = r * .09; c.lineCap = 'round'; c.beginPath();
    if (this.fear > 0) { c.ellipse(lx, -r * .36 + ly, r * .1, r * .14, 0, 0, 7); c.fill(); } else if (this.joy > 0) { c.arc(lx, -r * .46 + ly, r * .24, 0, Math.PI); c.fill(); } else { c.arc(lx, -r * .5 + ly, r * .19, .5, Math.PI - .5); c.stroke(); }
    c.fillStyle = 'rgba(255,120,150,.45)'; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * r * .72 + lx * .6, -r * .5 + ly * .6, r * .14, r * .09, 0, 0, 7); c.fill(); }
  }
}
