/* =====================================================================
   GELEE  –  der Knopf „Spielen“ und das Gesicht der Bewohner
   Der Knopf ist ein weiches Glas und ein echter Körper der Engine
   (bodies.js), so wie Kisten und Boote im Labor: Er fällt, dreht sich,
   stößt an, verdrängt Wasser und schwimmt durch den Druck rundum. Ein
   gedachter Kiel richtet ihn wieder auf, damit man die Schrift lesen
   kann. Sein Rand ist eine Kette von Punkten, die einzeln federn. Innen ist ein eigener Tank: Jeder Strahl, der ihn
   trifft, füllt ihn ein Stück mit seiner Farbe, und die Farben mischen
   sich dort. So bestimmt man mit den Strahlen, welche Farbe er hat.
   ===================================================================== */
const Jelly = {
  N: 84, over: 0, gone: false, line: 1e4, lean: 0, base: [], d: new Float32Array(84), v: new Float32Array(84), f: new Float32Array(84), tank: new Tank(),
  cx: 0, cy: 0, w: 0, h: 0, r: 0, a: 0, va: 0, ax: 0, ay: 0, wait: 0, held: false, solid: null, tone: null, home: 0, homeX: 0, fx: 0, fy: 0, wet: 0, title: null, grip: null, moved: false, crew: new Bodies(), body: null, rest: .5, loose: false,

  layout(rect) {
    const w = rect.width, h = rect.height, r = this.r = Math.min(w, h) * .5 * .92;
    const at = rect.top + h / 2, mid = rect.left + w / 2; const fall = !this.gone && !(this.home && at === this.home && mid === this.homeX); if (fall) { this.cx = mid; this.cy = at; this.a = 0; this.rest = .5; } this.home = at; this.homeX = mid; this.hw = w / 2 - r; this.hh = h / 2 - r;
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
    if (!same || fall || !this.body) this.cast();
    if (!same) {
      const core = { x: 0, y: 0, w: this.hw, h: this.hh, r: r - 2 }, s = clamp(Math.sqrt(w * h * .66 / 1000), 3.4, 6);
      this.tank.core = core; this.tank.vivid = .6; this.tank.shape = (x, y, o) => Fluid.gap(core, x, y, o); this.tank.fit(-w / 2, -h / 2, w, h, s, Math.floor(w * h * .66 / (s * s * .95)), 2);
    }
  },
  /* Der Körper: ein rundes Rechteck, etwa halb so schwer wie Wasser */
  DENS: .5, KEEL: 12, FLIP: 95, HAND: 9,                    // KEEL richtet ihn sanft auf, FLIP zählt erst, wenn er weit gekippt ist
  cast() {
    const l = [], { hw, hh } = this, r = this.h / 2 - hh, C = this.crew; for (const [x, y, a0] of [[hw, -hh, -Math.PI / 2], [hw, hh, 0], [-hw, hh, Math.PI / 2], [-hw, -hh, Math.PI]]) for (let i = 0; i <= 5; i++) { const a = a0 + i / 5 * Math.PI / 2; l.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    C.clear(); C.DRAG = 2.4; C.w = view.cw; C.h = view.ch; C.open = true; const b = this.body = C.add(new Body('brett', this.cx, this.cy, [{ p: l }], { a: this.a, dens: this.DENS, hop: .22, mu: .3, spin: 7, top: 1900 })); b.vx = this.fx; b.vy = this.fy; b.w = this.va; this.grip = null; this.lost = 0;
  },
  get sunk() { const r = this.r; return this.DENS * (Math.PI * r * r + 4 * this.hw * r + 4 * this.hh * (this.hw + r)); },      // so viel Wasser verdrängt er
  get bodies() { if (this.gone || !this.body || this.rest > 0 && !this.grip || !this.loose && !this.grip && Pool.level < 26) return null; this.loose = true; return this.crew; },      // was das Becken bewegen soll; bis Wasser da ist, wartet er an seinem Platz
  put(x, y) { const b = this.body; b.x = x; b.y = y; b.vx = b.vy = b.w = 0; b.px = undefined; b.place(); this.crew.still = 0; Pool.calm = 0; this.follow(); },
  before(dt) {                                            // vor jedem Schritt des Beckens: Wo ist die Hand?
    const C = this.crew, b = this.body; C.w = view.cw; C.h = view.ch; C.open = Tilt.gy > .5; if (!C.open && b.y0 < -1) { b.y -= b.y0; b.vy = Math.max(0, b.vy); b.place(); }      // hochgeworfen darf er kurz oben hinaus, denn er fällt zurück; steht das Handy auf dem Kopf, ist dort zu
    this.was = [b.vx, b.vy];
    if (this.grip) { const g = this.grip, j = g.joint, m = 6; j.p[0] = clamp(g.x, m, view.cw - m); j.p[1] = clamp(g.y, m, view.ch - m); C.still = 0; Pool.calm = 0; }
    if (Tilt.gy > .55 && Pool.n >= Pool.most * .98 && Pool.n > Pool.cap * .85) this.lost += dt; if (this.lost) C.still = 0;
  },
  /* Danach kommen zum Druck des Wassers seine eigenen Kräfte: der Kiel, und ist der ganze Bildschirm voll, wird er leichter und treibt oben hinaus */
  move(gx, gy, dt) {
    const b = this.body, G = Math.hypot(gx, gy) || 1, up = (Math.cos(b.a) * gy - Math.sin(b.a) * gx) / G;
    b.aw -= (Math.sin(b.a) * gy + Math.cos(b.a) * gx) / G * (this.KEEL + this.FLIP * (1 - up) / 2) * Math.min(1, G / 1200) + b.w * (this.grip ? 9 : .6); if (this.lost && !this.grip) b.ay -= G * Math.min(1.12, this.lost / 7);
    this.crew.step(dt, gx, gy);
  },
  after(dt) {                                             // danach: Aufprall, Nässe, und wie es innen schwappt
    const b = this.body, wet = b.sub, v = this.was[1]; if (!Number.isFinite(b.x + b.y + b.a)) { this.cast(); return; } this.ax = lerp(this.ax, (b.vx - this.was[0]) / dt, .35); this.ay = lerp(this.ay, (b.vy - v) / dt, .35);
    if (wet < .02) this.air = true; else if (this.air && wet > .06) { this.air = false; if (v > 160 && Tilt.gy > 0) { Pool.crown(b.x0, b.x1, v); this.poke(b.x, b.y + this.h / 2, Math.min(330, v * .4), this.w * .3); } }
    const jolt = this.crew.loud; if (jolt > 90) { this.poke(b.x < view.cw / 2 ? b.x0 : b.x1, b.y, Math.min(260, jolt), 40); Sound.glug(.2); }
    this.wet = wet; if (b.y1 < -4 && this.lost > 1) this.leave(); else if (b.y < -view.ch * .6) { b.y = -view.ch * .6; b.vy = Math.max(0, b.vy); }
  },
  follow(k = 1) {                                         // wo er gerade zu sehen ist: zwischen dem letzten und dem jetzigen Schritt
    const b = this.body; if (!b || this.gone) return; if (b.px === undefined || k >= 1) k = 1; this.fx = b.vx; this.fy = b.vy; this.va = b.w;
    this.cx = k < 1 ? lerp(b.px, b.x, k) : b.x; this.cy = k < 1 ? lerp(b.py, b.y, k) : b.y; this.a = k < 1 ? lerp(b.pa, b.a, k) : b.a; this.box(); Object.assign(this.solid, { x: this.cx, y: this.cy, vx: b.vx, vy: b.vy, a: Math.atan(Math.tan(this.a)), va: b.w });
  },
  /* Mit Finger oder Maus gegriffen: Er hängt weich am Zeiger. Losgelassen fällt er und schwimmt dort weiter. */
  drag(x, y) {
    const q = this.from; if (!this.held || !q || this.gone || !this.body) return;
    if (!this.grip) { if (Math.hypot(x - q[0], y - q[1]) < 9) return; this.follow(); const joint = this.crew.hold(this.body, q[0], q[1]); joint.hz = this.HAND; this.grip = { joint, x, y }; this.rest = 0; this.moved = true; }
    this.grip.x = x; this.grip.y = y;
  },
  box() { const m = Menu.rect, b = this.body; if (m && b) { const c = Math.abs(Math.cos(this.a)), s = Math.abs(Math.sin(this.a)), R = this.h / 2 - this.hh, ex = this.hw * c + this.hh * s + R, ey = this.hw * s + this.hh * c + R; m.top = this.cy - ey; m.bottom = this.cy + ey; m.left = this.cx - ex; m.right = this.cx + ex; } },
  shove(vx, vy, x, y = this.cy) { const b = this.body; if (!b) return; b.vx += vx; b.vy += vy; b.w += ((x - b.x) * vy - (y - b.y) * vx) * b.m * b.ii; this.crew.still = 0; Pool.calm = 0; },      // ein Stoß an dieser Stelle
  load(area, x) { this.shove(0, GRAVITY * area / (this.body ? this.body.m : 1) * DT, x); },      // ein Klecks sitzt darauf und drückt ihn auf seiner Seite hinunter
  leave() {                                               // hinausgetrieben
    this.gone = true; this.held = false; this.cy = -this.h * 4; this.crew.clear(); this.body = null; Object.assign(this.solid, { y: this.cy, vx: 0, vy: 0 }); $('bPlay').style.visibility = 'hidden'; $('title').style.translate = ''; $('title').style.opacity = '1';
    setTimeout(() => { if (Screens.seen === 'menu') toast('Weg ist er! Lade die Seite neu, dann taucht „Spielen“ wieder auf.'); }, 1600);
  },
  still() { this.fx = this.fy = this.a = this.va = 0; this.d.fill(0); this.v.fill(0); this.cast(); this.words(); },
  push(f, x) { this.shove(0, f * .22, x); this.poke(x, this.cy - this.h / 2, f * 5, 16); },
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
    if (this.gone) return; if (this.rest > 0) this.rest -= dt;
    const p = Touch, near = p.on && !this.held ? p : null, { N, base, d, v, f } = this, cos = Math.cos(this.a), sin = Math.sin(this.a), px = (p.x - this.cx) * cos + (p.y - this.cy) * sin, py = (p.y - this.cy) * cos - (p.x - this.cx) * sin; let sum = 0;      // px, py: Zeiger in seiner eigenen Lage
    if (this.held && !this.grip) this.shove(0, 260 * dt, p.x);
    for (let i = 0; i < N; i++) {
      const b = base[i], l = d[(i + N - 1) % N], r = d[(i + 1) % N]; let e = -230 * d[i] + 2600 * (l + r - 2 * d[i]);
      if (near) { const q = Math.hypot(b[0] - px, b[1] - py); if (q < 74) e += (1 - q / 74) ** 2 * 2900; }       // wölbt sich dem Zeiger entgegen
      if (this.held) { const q = Math.hypot(b[0] - px, b[1] - py); e -= Math.exp(-q * q / 1600) * 2300; }
      f[i] = e; sum += e;
    }
    sum /= N; let mean = 0;
    for (let i = 0; i < N; i++) { v[i] = clamp((v[i] + (f[i] - sum) * dt) * Math.exp(-5.5 * dt), -420, 420); d[i] = clamp(d[i] + v[i] * dt, -13, 13); mean += d[i] / N; }
    for (let i = 0; i < N; i++) d[i] -= mean * .2;        // Gelee lässt sich nicht zusammendrücken
    this.wait += dt; if (this.wait >= 1 / 60 - 1e-6) {
      const t = this.tank, over = near && Math.abs(px) < this.w / 2 && Math.abs(py) < this.h / 2 && Touch.finger; this.wait = Math.min(this.wait - 1 / 60, 1 / 60);
      t.finger = over ? { x: px, y: py, vx: p.vx, vy: p.vy, r: 24 } : null;
      const gx = GRAVITY * Tilt.gx + Tilt.px - clamp(this.ax, -3000, 3000) * .9, gy = GRAVITY * Tilt.gy + Tilt.py - clamp(this.ay, -3000, 3000) * .9;
      t.step(1 / 60, gx * cos + gy * sin, gy * cos - gx * sin, .004 + Tilt.shake * .05 + (this.held ? .03 : 0));
    } this.tank.ahead = Math.min(0, this.wait - 1 / 60);
  },
  press(x, y) { this.held = true; this.moved = false; this.grip = null; this.from = x === undefined ? null : [x, y]; const X = Touch.x || this.cx, Y = Touch.y || this.cy; if (!this.rest || this.rest <= 0) this.shove(0, 90, X); this.poke(X, Y, 230, 34); Blobs.hop(330); },
  free() {
    this.held = false; if (!this.grip) return; const b = this.body, v = b ? Math.hypot(b.vx, b.vy) : 0;
    this.crew.free(this.grip.joint); this.grip = null; if (v > 1300) { b.vx *= 1300 / v; b.vy *= 1300 / v; } Sound.glug(.3);      // mit dem Schwung der Hand
  },
  top(x) {                                                // Oberkante an der Stelle x, für alles, was darauf sitzt
    let best = 1e9, y = -this.h / 2; for (let i = 0; i < this.N; i++) { const b = this.base[i], q = Math.abs(b[0] + this.cx - x); if (b[3] < -.2 && q < best) { best = q; y = b[1] - this.d[i]; } }
    return this.cy + y + Math.sin(this.a) * (x - this.cx);
  },
  path(c, grow = 0) {
    const { N, base, d } = this, cos = Math.cos(this.a), sin = Math.sin(this.a), at = i => { const b = base[(i + N) % N], k = d[(i + N) % N] + grow, x = b[0] + b[2] * k, y = b[1] + b[3] * k; return [this.cx + x * cos - y * sin, this.cy + x * sin + y * cos]; };
    c.beginPath(); let p = at(0), q = at(-1); c.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    for (let i = 0; i < N; i++) { const n = at(i + 1); c.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); p = n; }
    c.closePath();
  },
  draw(c) {
    if (!this.base.length || this.gone) return;
    const t = this.tank, x = this.cx, y = this.cy, w = this.w, h = this.h;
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
    s.transform = 'translate(0px,' + (-this.d[0] * .3).toFixed(1) + 'px) scale(' + (this.held ? .97 : 1) + ')';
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
