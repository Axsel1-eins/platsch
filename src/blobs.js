/* =====================================================================
   KLECKSE  –  lebendige Farbtropfen im Startmenü und in den Spielen
   Sie rutschen als Beule einen Strahl herunter, lösen sich unten ab und
   hüpfen los. Ein Strahl färbt sie um. Berühren sich zwei, verschmelzen
   sie zu einem größeren in der Mischfarbe. Ist einer riesig, zittert er
   und platzt: Farbe spritzt über den Bildschirm, eine Welle läuft durchs
   Becken, und ein paar winzige bleiben übrig. Im Becken schwimmen sie,
   tauschen Farbe mit dem Wasser und lösen sich mit der Zeit darin auf.
   Jeder lebt in einer Welt (den): Sie kennt Raum, Wasser, Wände und Finger.
   ===================================================================== */
class Blob extends Drop {
  constructor(x, y, r, p, far) {
    super(r); this.x = x; this.y = y; this.vx = this.vy = 0; this.a = 0; this.p = p.slice(); this.top = Math.max(...p); this.area = r * r; this.depth = far ? 1 : 0; this.coming = false;
    this.den = Blobs; this.on = null; this.age = 0; this.think = far ? rand(5, 9) : rand(1.2, 3); this.wet = false; this.dip = 0; this.ground = false; this.crumb = false; this.held = null;
    this.gel = new Gel(Blob.SHAPE, r); this.sit = 0; this.meals = []; this.swell = 0; this.owed = 0; this.wait = 0; this.water = null; this.rgb = [0, 0, 0];
    this.solid = { x, y, r, vx: 0, vy: 0, ink: (c, area) => this.drink(c, area), push: f => { this.vy += f * .5; this.ov -= f * .002; } };
    this.tone();
  }
  get ov() { return 0; } set ov(v) { this.gel.kick(v); }      // Stoß: hoch und schmal oder platt und breit
  get tv() { return 0; } set tv(v) { this.gel.wave(v); }
  get loose() { return !this.on && this.depth < .25; }     // greifbar: gelöst und vorne
  get R() { return this.r * (1 - .42 * this.depth); }
  tone() { const p = this.p; paintRgb(p[0], p[1], p[2], this.top, this.rgb); if (!this.den || !this.den.exact) vividRgb(this.rgb, .85); this.c = this.rgb.map((v, i) => lerp(v, [38, 22, 84][i], .55 * this.depth)); }
  get dye() { const p = this.p; if (!this.den.exact) return p; const lo = Math.min(...p), hi = Math.max(...p), up = hi - lo < 1e-5 ? 1 : Math.max(1, (this.top - lo) / (hi - lo)); return p.map(v => (v - lo) * up); }      // damit seine Tropfen genauso leuchten wie er
  mixIn(p, k, top = Math.max(...p)) {                                           // aus vielen Farben würde Braun: ein Klecks behält nur den reinen Farbton, auch wenn er ihn später ans Becken abgibt
    k = clamp(k, 0, 1); if (this.den.exact) { this.p = this.p.map((v, i) => lerp(v, p[i], k)); this.top = lerp(this.top, top, k); this.tone(); return; }      // im Spiel zählt die echte Mischung
    const q = blend(this.p, p, k), lo = Math.min(...q) * .9, hi = Math.max(...q); this.p = hi - lo < .12 ? q : q.map(v => (v - lo) * hi / (hi - lo)); this.top = Math.max(...this.p); this.tone();
  }
  drink(c, area) { this.mixIn(paintOf(c), area * 1.5 / (Math.PI * this.r * this.r)); this.area += area * .1; this.joy = .25; this.ov += area * .0015; }      // Dusche: nimmt die Farbe des Strahls an und wächst ein wenig
  hop(v) { if (this.on || this.held || this === this.den.grip) return; const l = Math.hypot(Tilt.gx, Tilt.gy) || 1, k = v / (1 + Math.max(0, this.r - 18) / 45); this.vx += -Tilt.gx / l * k + rand(-60, 60); this.vy += -Tilt.gy / l * k; this.ov += 3; this.awake = 0; }
  scare(v) { this.hop(v); this.fear = .6; }

  free() {                                                // löst sich vom Strahl, macht die Augen auf und hüpft los
    this.on = null; this.age = 0; this.blink = 2; this.joy = .8; const s = this.x < 40 ? 1 : this.x > this.den.w - 40 ? -1 : Math.random() < .5 ? -1 : 1; const k = this.den.leap; this.vx = s * rand(60, 130) * k; this.vy = -rand(150, 260) * k; this.ov = 4; Sound.glug(.75); this.den.sync();
  }
  ride(dt) {                                              // als Beule im Strahl
    const q = this.on, end = q.y1 - this.R * .8; this.age += dt; this.y += (120 + 90 * Math.min(1, this.age)) * dt; this.x = q.at(clamp(this.y, q.y0, q.y1)); this.blink = -.05; this.r = Math.sqrt(this.area) * clamp(.45 + this.age * .5, .45, 1);
    if (this.y >= end || !q.on && q.tail > this.y || q.gone) this.free();
  }

  live(dt) {
    const D = this.den, W = D.water; this.eye = D.touch; super.step(dt); this.lift = 0; this.v = 0; this.s = 0; if (this.on) { this.ride(dt); return; }
    this.age += dt; const p = D.touch, out = [0, 0], big = D.most;
    this.r += (Math.sqrt(this.area) * (1 + .16 * Math.min(1, this.swell / D.nerve)) - this.r) * Math.min(1, dt * 9); const R = this.R;
    for (const m of this.meals) m.t += dt * 3.2; if (this.meals.length) this.meals = this.meals.filter(m => m.t < 1);
    if (this.coming) { this.depth = Math.max(0, this.depth - dt * 1.5); this.tone(); if (!this.depth) { this.coming = false; D.sync(); } }

    this.dip = (D.dip(this.x, this.y - R * .5) + D.dip(this.x, this.y) + D.dip(this.x, this.y + R * .6)) / 3; const wet = Math.min(1, this.dip), gx = D.pull * Tilt.gx + Tilt.px, gy = D.pull * Tilt.gy + Tilt.py;
    if (wet > .35 && !this.wet) { if (Math.hypot(this.vx, this.vy) > 170 && this.depth < .5) { W.splash(this.x, Math.min(420, Math.abs(this.vy) * .7), R); W.spray(this.x, W.surface(this.x) - 3, this.dye, 4, 210); Sound.glug(clamp(.7 - this.r / 90, 0, 1)); this.ov -= 3; } this.wet = true; } else if (wet < .12) this.wet = false;

    if (this === D.grip) {
      this.fear = Math.max(this.fear, .1); const k = Math.min(1, dt * 22 * 20 / (10 + this.r * .55)), dx = p.x - this.x, dy = p.y - this.y;
      this.vx = lerp(this.vx, clamp(dx * 22, -1500, 1500), .4); this.vy = lerp(this.vy, clamp(dy * 22, -1500, 1500), .4); const far = Math.max(1, Math.hypot(dx, dy) * k / D.stride); this.x += dx * k / far; this.y += dy * k / far; this.a = lerp(this.a, clamp(this.vx * .0009, -.7, .7), .2);
      if (!p.down) D.grip = null;
    } else if (this.held) { this.vx = lerp(this.vx, (this.held[0] - this.x) * 14, .3); this.vy = lerp(this.vy, (this.held[1] - this.y) * 14, .3); this.x += this.vx * dt; this.y += this.vy * dt; }
    else {
      this.vx += (gx - gx * 2 * wet) * dt; this.vy += (gy - gy * 2 * wet) * dt;                      // Auftrieb: die Hälfte schaut heraus
      const f = p.finger; if (f && this.loose) { const dx = this.x - f.x, dy = this.y - f.y, d = Math.hypot(dx, dy); if (d < f.r + R) { const k = 1 - Math.exp(-dt * 14 * 20 / (6 + R)); this.vx += (f.vx + dx / (d + 1) * 160 - this.vx) * k; this.vy += (f.vy + dy / (d + 1) * 160 - this.vy) * k; if (Math.hypot(f.vx, f.vy) > 500) this.fear = .5; } }
      const slow = Math.exp(-(wet * 3.2 + .05) * dt); this.vx = clamp(this.vx * slow, -1500, 1500); this.vy = clamp(this.vy * slow, -1500, 1500); this.x += this.vx * dt; this.y += this.vy * dt; this.mind(dt); this.soak(dt, wet);
    }
    this.ground = false; const flat = R * .93;
    const hit = (nx, ny, d, mvx, mvy) => {                // an der Wand, auf dem Knopf oder einer Rampe aufkommen
      this.x += nx * d; this.y += ny * d; if (ny * Tilt.gy + nx * Tilt.gx < -.4) this.ground = true; const m = (this.vx - mvx) * nx + (this.vy - mvy) * ny; if (m >= 0) return 0;
      const tx = this.vx - mvx - nx * m, ty = this.vy - mvy - ny * m, rub = Math.exp(-6 * dt), e = m < -90 ? -.36 * m : 0; this.vx = mvx + tx * rub + nx * e; this.vy = mvy + ty * rub + ny * e; return -m;
    };
    if (this.depth < .1) for (const b of D.walls) {
      const d = Fluid.gap(b, this.x, this.y, out) - flat; if (d >= 0) continue; const bang = hit(out[0], out[1], -d, b.vx || 0, b.vy || 0); if (b.load && out[1] < -.3 && this !== D.grip) b.load(this.area, this.x); if (b.slip && this.ground && this.area < 1600) this.vx += (this.x < b.x ? -1 : 1) * 330 * dt;      // rutscht zur Kante, damit sich die Farbe nicht hinter ihm staut
      if (bang > 60 && b.push) b.push(Math.min(60, bang * .1) * -out[1] * Math.min(2, R / 20), this.x);
    }
    if (this.x < flat) hit(1, 0, flat - this.x, 0, 0); else if (this.x > D.w - flat) hit(-1, 0, this.x - D.w + flat, 0, 0);
    if (this.y > D.h - flat) hit(0, -1, this.y - D.h + flat, 0, 0); else if (this.y < R + 2 && (Tilt.gy < 0 || this.wet || this.vy < -900)) hit(0, 1, R + 2 - this.y, 0, 0);
    if (this === D.grip) this.ground = false; this.sit += ((this.ground ? 1 : 0) - this.sit) * Math.min(1, dt * 14);
    let turn = Math.atan2(-Tilt.gx, Tilt.gy) + clamp(this.vx * .0006, -.5, .5) - this.a; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.a += turn * Math.min(1, dt * 7);
    Object.assign(this.solid, { x: this.x, y: this.y, r: R * .92, vx: this.vx, vy: this.vy });
    if (this.area >= big * big || this.swell) { if (!this.swell) Sound.tone(90, 210, 1.6, .1, 'triangle'); this.swell += dt; this.fear = Math.max(this.fear, .2); this.ov += rand(-1, 1) * this.swell * 60 * dt; if (this.swell > D.nerve) D.boom(this); }
    else if (this.crumb && this.age > 12) { if (D.list.length > D.MOST) D.melt(this); else this.crumb = false; }
  }

  /* die Haut: Schwerkraft, soweit ihn das Wasser nicht trägt, Wände, Finger und die Ränder drücken sie ein */
  walls() {
    const D = this.den, R = this.R, l = [], o = Blob.o, bx = this.x, by = this.y; if (this.depth > .1 || this.on) return l;
    for (const b of D.walls) if (Fluid.gap(b, bx, by, o) < R * 1.5) l.push((g, i) => { const d = Fluid.gap(b, bx + g.x[i], by + g.y[i], o); if (d >= 0) return false; g.x[i] -= o[0] * d; g.y[i] -= o[1] * d; return true; });
    const p = D.touch.finger; if (p && this !== D.grip && Math.hypot(p.x - bx, p.y - by) < p.r + R * 1.4) l.push((g, i) => Blob.ball(g, i, p.x - bx, p.y - by, p.r)); this.edges(l); return l;
  }
  edges(l) {
    const D = this.den, R = this.R * 1.5, x0 = -this.x, x1 = D.w - this.x, y1 = D.h - this.y; if (x0 > -R) l.push((g, i) => g.x[i] < x0 && (g.x[i] = x0, true)); if (x1 < R) l.push((g, i) => g.x[i] > x1 && (g.x[i] = x1, true)); if (y1 < R) l.push((g, i) => g.y[i] > y1 && (g.y[i] = y1, true));
  }
  static ball(g, i, x, y, r) { const dx = g.x[i] - x, dy = g.y[i] - y, d = Math.hypot(dx, dy); if (d >= r) return false; g.x[i] = x + dx / (d || 1) * r; g.y[i] = y + dy / (d || 1) * r; return true; }
  flex(dt) { const k = this.HANG * (this.on ? 0 : 1 - Math.min(1, this.dip)); this.gel.step(dt, this.R, this.a, this.vx, this.vy, this.den.pull * Tilt.gx * k, this.den.pull * Tilt.gy * k, this.walls()); }

  mind(dt) {                                              // hüpft herum, am liebsten zu einem anderen
    if ((this.think -= dt * this.den.mood) > 0 || this.swell) return; this.think = rand(2.4, 5.5) * (1 + this.r / 70);
    if (this.depth > .5) { this.coming = true; this.vy = -430; this.ov = 3; this.joy = 1; Sound.glug(.9); return; }      // aus dem Hintergrund nach vorn
    const q = this.den.near(this), k = q && Math.random() < .75 ? Math.sign(q.x - this.x) || 1 : Math.random() < .5 ? -1 : 1, heavy = (1 + Math.max(0, this.r - 16) / 40) / this.den.leap;
    if (this.ground) { this.vx += k * rand(60, 150) / heavy; this.vy -= rand(180, 330) / heavy; this.ov = 3.4; if (this.r < 22) Sound.glug(.85); } else if (this.wet) { this.vx += k * rand(60, 120) / heavy; this.vy -= 50; this.ov += 1.5; }
  }
  soak(dt, wet) {                                         // im Wasser: Farbe hin und her, und langsam löst er sich auf
    const D = this.den, W = D.water; if (wet < .2 || this.depth > .5) return;
    if ((this.wait -= dt) <= 0) { this.wait = .35; this.water = D.taste(this.x, this.y + this.r * .5, this.r + 16); }
    if (this.water) this.mixIn(this.water, dt * .012 * wet);
    const lost = (3.4 + this.area * .0028) * wet * dt * D.melts; this.area -= lost; this.owed += lost * Math.PI;
    for (; this.owed >= W.area; this.owed -= W.area) W.add1(this.x + rand(-.6, .6) * this.r, this.y + this.r * rand(.3, .9), this.vx * .4 + rand(-14, 14), rand(5, 50), this.dye);
    if (this.area < 38) D.melt(this);
  }

  /* ---- Bild ---- */
  outline(c) { this.gel.trace(c, this.R / this.gel.r, this.x, this.y); }
  show(c) {
    const r = this.R, G = this.gel, z = r / G.r, css = q => 'rgb(' + q.map(Math.round).join() + ')', j = Prefs.calm ? 0 : Math.min(1, this.swell / this.den.nerve) * r * .06, near = 1 - .7 * this.depth, tint = (q, k) => this.c.map((v, i) => Math.round(lerp(v, q[i], k))).join();
    const [mx, my, wide, high] = G.pose().map((v, i) => i < 2 ? v * z : v); c.save(); c.translate(this.x + rand(-j, j), this.y + rand(-j, j));
    if (this.sit > .15 && this.depth < .1) { c.fillStyle = 'rgba(12,4,36,' + (.3 * this.sit).toFixed(3) + ')'; c.beginPath(); c.ellipse(mx, r * .95, r * .84 * wide, r * .13, 0, 0, 7); c.fill(); }      // Schatten, wo er aufsitzt
    G.path(c, z); c.save(); c.translate(mx, my); c.fillStyle = this.skin(c, r); c.fill();
    for (const m of this.meals) {                         // was er gerade geschluckt hat, zerläuft noch in ihm
      const q = m.r * (1.15 + .8 * m.t), x = m.x * (1 - m.t * .8) - mx, y = m.y * (1 - m.t * .8) - my, g = c.createRadialGradient(x, y, q * .25, x, y, q), t = m.c.map(Math.round).join(); g.addColorStop(0, 'rgba(' + t + ',' + (1 - m.t).toFixed(3) + ')'); g.addColorStop(.62, 'rgba(' + t + ',' + (.8 * (1 - m.t)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + t + ',0)'); c.fillStyle = g; c.fill();
    }
    const g = c.createRadialGradient(r * .16, r * .52, r * .05, r * .1, r * .3, r * 1.05); g.addColorStop(0, 'rgba(' + tint([255, 255, 255], .55) + ',' + (.6 * near).toFixed(3) + ')'); g.addColorStop(.6, 'rgba(' + tint([255, 255, 255], .3) + ',' + (.12 * near).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + tint([255, 255, 255], .2) + ',0)'); c.fillStyle = g; c.fill(); c.restore();      // Licht, das unten durch das Gelee scheint
    c.strokeStyle = 'rgba(' + tint([24, 6, 70], .62) + ',' + (.75 * near).toFixed(3) + ')'; c.lineWidth = clamp(r * .055, 1, 2.2); c.stroke();
    if (this.swell > .5) { c.fillStyle = 'rgba(255,255,255,' + (.3 * Math.max(0, Math.sin(this.swell * this.swell * 14))).toFixed(3) + ')'; c.fill(); }
    const at = (i, k) => [G.x[(i + G.n) % G.n] * z * k, G.y[(i + G.n) % G.n] * z * k], e = G.n / 30, p = at(Math.round(-3.4 * e), .7), q = at(Math.round(-1.6 * e), .7), s = at(Math.round(-5.4 * e), .74); c.fillStyle = c.strokeStyle = 'rgba(255,255,255,' + (.8 * near).toFixed(3) + ')';
    c.beginPath(); c.ellipse((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r * .2, r * .105, Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 7); c.fill(); c.beginPath(); c.arc(s[0], s[1], r * .055, 0, 7); c.fill();      // Glanzlichter liegen auf der Haut
    c.save(); c.translate(mx, my); c.rotate(this.a); c.scale(lerp(1, wide, .6), lerp(1, high, .6)); const real = this.r; this.r = r * .92; c.translate(0, r * .74); this.face(c); this.r = real; c.restore();
    c.translate(G.x[0] * z, G.y[0] * z); c.rotate(this.a); c.translate(0, -G.rest[0][1] * r); this.wear(c, r); c.restore();
  }
  skin(c, r) {                                            // Farbe mit Rundung: oben links hell, zum Rand hin satt und dunkler
    const tint = (q, k) => 'rgb(' + this.c.map((v, i) => Math.round(lerp(v, q[i], k))).join() + ')', g = c.createRadialGradient(-r * .34, -r * .46, r * .06, 0, -r * .04, r * 1.32); g.addColorStop(0, tint([255, 255, 255], .5 * (1 - .6 * this.depth))); g.addColorStop(.3, tint([255, 255, 255], .12)); g.addColorStop(.62, tint([0, 0, 0], 0)); g.addColorStop(1, tint([34, 8, 92], .5)); return g;
  }
  wear() {}                                               // Schmuck für besondere Kleckse
}
Blob.SHAPE = Gel.drop(.27); Blob.prototype.HANG = .55; Blob.o = [0, 0];      // HANG: so stark sackt die Haut unter ihrem Gewicht

/* Eine Welt voller Kleckse. Die Maße gelten in ihren eigenen Einheiten. */
class Flock {
  constructor() { this.MOST = 3; this.nerve = 1.7; this.stride = 1e9; this.mood = 1; this.leap = 1; this.pull = 1000; this.push = 1; this.exact = false; this.melts = 1; this.list = []; this.grip = null; this.splats = []; this.ring = null; this.octo = null; }
  // was eine Welt wissen muss: w, h, water (Tank), walls, touch, most (so groß wird der Riese), dazu für den Oktopus seat, jets, held
  get seat() { return null; }
  get jets() { return []; }
  get held() { return null; }
  sync() {}
  dip(x, y) { return this.water.at(x, y); }               // wie nass ist es hier
  spill(x, y, vx, vy, p) { this.water.add1(x, y, vx, vy, p); }      // ein Tropfen fliegt durch die Luft
  get room() { return 150; }                              // so viele Tropfen passen noch in die Luft
  add(b) { b.den = this; b.tone(); this.list.push(b); this.sync(); return b; }
  remove(b) { this.list = this.list.filter(q => q !== b); if (this.grip === b) this.grip = null; this.sync(); }
  at(x, y) { let best = null, near = 1e9; for (const b of this.list) if (b.loose) { const d = Math.hypot(x - b.x, y - b.y) - b.R; if (d < 14 && d < near) { near = d; best = b; } } return best; }
  near(b) { let best = null, l = 1e9; for (const q of this.list) if (q !== b && q.loose) { const d = Math.hypot(q.x - b.x, q.y - b.y); if (d < l) { l = d; best = q; } } return best; }
  hop(v) { for (const b of this.list) if (b.loose && !b.wet) b.scare(v); }
  taste(x, y, R) { const W = this.water; let n = 0, a = 0, e = 0, d = 0; for (let i = 0; i < W.n; i++) { const dx = W.x[i] - x, dy = W.y[i] - y; if (dx * dx + dy * dy < R * R) { a += W.r[i]; e += W.ye[i]; d += W.b[i]; n++; } } return n > 3 ? [a / n, e / n, d / n] : null; }      // Farbe des Wassers an dieser Stelle
  get movers() { return [...(this.octo ? this.octo.movers : []), ...this.list.filter(b => b.wet && b.loose && Math.hypot(b.vx, b.vy) > 45).map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.R + 9, k: .3 }))]; }      // nehmen Wasser mit

  step(dt) {
    for (const b of this.list.slice()) { b.live(dt); b.flex(dt); }
    for (const a of this.list) if (a.loose && a.age > (a.crumb ? 1.6 : .45)) for (const b of this.list) if (b !== a && b.loose && b.age > (b.crumb ? 1.6 : .45) && a.area >= b.area && Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * .95) { this.fuse(a, b); return; }
  }
  fade(dt) {
    for (const s of this.splats) { s.t += dt; s.y += (6 + s.r * .5) * dt * clamp(s.t - .3, 0, 1); } if (this.splats.length) this.splats = this.splats.filter(s => s.t < s.life);
    if (this.ring && (this.ring.t += dt) > .5) this.ring = null;
  }
  fuse(a, b) {                                            // der größere schluckt den kleineren
    const k = b.area / (a.area + b.area), dx = b.x - a.x, dy = b.y - a.y, was = a.r, old = a.c.slice(); a.gel.r = a.R; a.mixIn(b.p, k, b.top); a.area += b.area; a.vx = lerp(a.vx, b.vx, k); a.vy = lerp(a.vy, b.vy, k); a.r = Math.sqrt(a.area); a.gel.join(dx, dy, b.R, dx * k, dy * k, a.vx, a.vy); a.gel.r = a.R; a.x += dx * k; a.y += dy * k;
    a.meals.push({ x: dx * (1 - k), y: dy * (1 - k), r: b.r, c: b.c.slice(), t: 0 }, { x: -dx * k, y: -dy * k, r: was, c: old, t: 0 }); a.joy = 1.1; a.crumb = a.crumb && b.crumb; a.awake = 0;
    if (this.grip === b) this.grip = a; this.remove(b); Sound.glug(clamp(.55 - a.r / 100, 0, 1)); Sound.tone(300, 620, .16, .1);
  }
  melt(b) {                                               // geht im Becken auf oder zerfällt zu Tropfen
    const n = Math.max(2, Math.round(b.area * Math.PI / this.water.area)); for (let i = 0; i < n; i++) if (b.wet) this.water.add1(b.x + rand(-1, 1) * b.r, b.y + rand(-1, 1) * b.r, rand(-30, 30), rand(-20, 40), b.dye); else this.spill(b.x + rand(-1, 1) * b.r, b.y + rand(-1, 1) * b.r, rand(-60, 60), rand(-120, 0), b.dye);
    this.remove(b); Sound.glug(1); if (this.octo && b.wet) this.octo.joy = 1.2;
  }
  rim() {                                                 // Umriss eines Farbkleckses: runde Mitte, verschieden lange Arme mit dicken Enden
    const arms = Array.from({ length: 7 + Math.random() * 4 | 0 }, (_, i) => [(i + rand(-.3, .3)) / 9 * Math.PI * 2, rand(.08, .75) * (Math.random() < .5 ? .5 : 1), rand(.13, .2)]);
    return { pts: Array.from({ length: 60 }, (_, i) => { const t = i / 60 * Math.PI * 2; let k = .8; for (const [at, long, wide] of arms) { const d = Math.atan2(Math.sin(t - at), Math.cos(t - at)); k += long * Math.exp(-((d / wide) ** 2)); } return [Math.cos(t) * k, Math.sin(t) * k]; }), drops: arms.filter(a => a[1] > .3).map(([t, long]) => [Math.cos(t) * (.8 + long * .93), Math.sin(t) * (.8 + long * .93), rand(.12, .19)]) };
  }
  boom(b, crumbs = 3) {
    this.remove(b); const { x, y } = b, p = b.dye, R = b.r, all = Math.PI * b.area, wet = b.wet, W = this.water; Sound.boom();
    const n = Math.min(150, this.room); for (let i = 0; i < n; i++) { const a = i * 2.4, d = R * Math.sqrt(i / n), v = rand(.35, 1) * 760; this.spill(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * v, Math.sin(a) * v - 180, p); }
    if (wet) for (let i = 0, m = all * .6 / W.area; i < m; i++) { const a = rand(0, 6.3), d = R * Math.sqrt(Math.random()); W.add1(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * 500, Math.sin(a) * 500, p); }
    for (let i = 0; i < W.n; i++) { const dx = W.x[i] - x, dy = W.y[i] - y, d = Math.hypot(dx, dy) + 1, k = 620 * Math.exp(-((d / (R * 3.2)) ** 2)); if (k > 5) { W.vx[i] += dx / d * k; W.vy[i] += dy / d * k; if (wet && d < R * 2) { W.r[i] = lerp(W.r[i], p[0], .7); W.ye[i] = lerp(W.ye[i], p[1], .7); W.b[i] = lerp(W.b[i], p[2], .7); } } } W.calm = 0; W.splash(x, 520, R * 1.6);
    if (!Prefs.calm) for (let i = 0; i < 9; i++) { const a = i * .7 + rand(-.3, .3), d = i < 2 ? rand(0, R) : rand(R, Math.min(this.w, this.h) * .48), r = rand(9, i < 3 ? 34 : 22); this.splats.push({ x: clamp(x + Math.cos(a) * d, 0, this.w), y: clamp(y + Math.sin(a) * d - 20, 0, this.h), r, c: b.c.slice(), t: -d / 1500, life: rand(2.6, 4.4), rim: this.rim() }); }
    if (!Prefs.calm) this.ring = { x, y, r: R, c: b.c.slice(), t: 0 };
    for (const q of this.list) if (q.loose) { const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) + 1, k = 520 * this.push * Math.exp(-d / 220); q.vx += dx / d * k; q.vy += dy / d * k - k * .5; q.fear = 1.4; }
    const J = this.seat; if (J) { const d = Math.hypot(J.cx - x, J.cy - y), k = Math.exp(-d / 260); J.vx += Math.sign(J.cx - x || 1) * 300 * k; J.fy += 200 * k * Math.sign(J.cy - y || 1); J.poke(clamp(x, J.cx - J.w / 2, J.cx + J.w / 2), y < J.cy ? J.cy - J.h / 2 : J.cy + J.h / 2, 380 * k, 40); }
    for (let i = 0; i < crumbs; i++) { const q = new Blob(x + (i - 1) * 14, y - 6, rand(7, 9), b.p); q.top = b.top; q.tone(); q.crumb = true; q.vx = (i - 1) * rand(160, 280); q.vy = -rand(330, 520); q.fear = .8; q.think = rand(2, 5); this.add(q); }
    if (this.octo) this.octo.fright(x, y);
  }

  far(c) { for (const b of this.list) if (b.depth > .3 && !b.on) b.show(c); }
  under(c) { for (const b of this.list) if (b.wet && b.depth <= .3 && !b.on) b.show(c); }
  over(c) { for (const b of this.list) if (b.on ? b.depth < .5 : !b.wet && b.depth <= .3) b.show(c); }
  riders(c) { for (const b of this.list) if (b.on && b.depth >= .5) b.show(c); }
  bathe(c, look) {                                        // Oktopus und Kleckse im Wasser, darüber ein dünner Schleier davon
    if (this.octo) this.octo.show(c); this.under(c); this.water.veil(c, .24, [...(this.octo && this.octo.home ? [this.octo] : []), ...this.list.filter(b => b.wet && !b.on && b.depth <= .3)]);
  }
  mess(c) {                                               // Druckwelle und Kleckse auf der Scheibe
    const q = this.ring, css = (k, a) => 'rgba(' + k.map(Math.round).join() + ',' + a.toFixed(3) + ')'; if (q) { const k = q.t / .5; c.strokeStyle = 'rgba(255,255,255,' + (.7 * (1 - k)).toFixed(3) + ')'; c.lineWidth = 14 * (1 - k) + 1; c.beginPath(); c.arc(q.x, q.y, q.r + 210 * (1 - (1 - k) ** 3), 0, 7); c.stroke(); }
    for (const s of this.splats) {
      if (s.t < 0) continue; const k = Math.min(1, s.t / .09), r = s.r * (.4 + .6 * k), fade = clamp((s.life - s.t) / .9, 0, 1), drip = Math.max(0, s.t - .3) * s.r * .55; c.save(); c.translate(s.x, s.y); c.fillStyle = css(s.c, .95 * fade);
      const P = s.rim.pts, n = P.length; c.beginPath(); c.moveTo((P[0][0] + P[n - 1][0]) / 2 * r, (P[0][1] + P[n - 1][1]) / 2 * r); for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; c.quadraticCurveTo(p[0] * r, p[1] * r, (p[0] + q[0]) / 2 * r, (p[1] + q[1]) / 2 * r); } c.closePath(); c.fill(); for (const [x, y, q] of s.rim.drops) { c.beginPath(); c.arc(x * r, y * r, q * r, 0, 7); c.fill(); }
      for (const [x, w, l] of [[-.32, .2, .8], [.28, .15, 1.25]]) { c.beginPath(); c.moveTo((x - w) * r, 0); c.lineTo((x - w * .7) * r, drip * l); c.arc(x * r, r * .4 + drip * l, w * r * .9, Math.PI, 0, true); c.lineTo((x + w) * r, 0); c.closePath(); c.fill(); }
      c.fillStyle = css([255, 255, 255], .5 * fade); c.beginPath(); c.ellipse(-r * .28, -r * .3, r * .2, r * .11, -.7, 0, 7); c.fill(); c.restore();
    }
  }
}

/* Die Kleckse im Startmenü: Sie kommen aus den Strahlen und schwimmen im Becken. */
const Blobs = new (class extends Flock {
  constructor() { super(); this.next = 2.2; this.pull = GRAVITY; this.leap = 1.35; }
  get w() { return view.cw; }
  get h() { return view.ch; }
  get water() { return Pool; }
  get touch() { return Touch; }
  get walls() { return Fluid.solids.filter(b => b === Jelly.solid ? !Jelly.gone : !b.ink); }
  get seat() { return Jelly.solid && !Jelly.gone ? Jelly : null; }
  get jets() { return [...Acts.back, ...Acts.rain]; }
  get held() { return Menu.held; }
  get room() { return Fluid.cap - Fluid.n; }
  get deep() { return Pool.level > 84; }
  get most() { return clamp(Math.min(view.cw, view.ch) * .125, 40, 60); }              // so groß wird der Riese, bevor er platzt
  get solids() { return this.list.filter(b => b.loose).map(b => b.solid); }
  spill(x, y, vx, vy, p) { Fluid.add(x, y, vx, vy, p); }
  sync() { Ramps.sync(); }
  reset() { for (const b of this.list) if (b.on) { b.on = null; b.age = 0; b.r = Math.sqrt(b.area); } for (const b of this.list) { b.x = clamp(b.x, b.r, view.cw - b.r); b.y = Math.min(b.y, view.ch - b.r); } this.grip = null; this.sync(); }
  still() {                                               // „Weniger Bewegung“: einer sitzt ruhig auf dem Knopf
    const b = new Blob(Jelly.cx + Jelly.w * .27, 0, 17, paintOf(2)); b.y = Jelly.top(b.x) - 15; b.ground = true; b.den = this; for (let i = 0; i < 90; i++) b.flex(DT); this.list = []; this.splats = []; this.ring = null; this.grip = null; this.add(b);
  }
  birth() {
    const far = Math.random() < .35, list = (far ? Acts.back : [...Acts.rain, ...Acts.front]).filter(q => q.on && q.landed && (q.left === undefined || q.left > 1) && !this.list.some(b => b.on === q)); if (!list.length) return false;
    const q = list[Math.random() * list.length | 0], b = new Blob(q.x, q.y0, rand(17, 23), paintOf(q.c), far); b.on = q; if (q.left !== undefined) q.left = Math.max(q.left, 3); this.add(b); return true;
  }
  step(dt) {
    if (this.list.filter(b => !b.crumb).length < this.MOST && (this.next -= dt) <= 0) this.next = this.birth() ? rand(7, 14) : .6;
    super.step(dt); this.fade(dt);
  }
  boom(b, crumbs) { super.boom(b, crumbs); this.next = Math.max(this.next, 6); }
})();
