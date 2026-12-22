/* =====================================================================
   KLECKSE  –  lebendige Farbtropfen im Startmenü
   Sie rutschen als Beule einen Strahl herunter, lösen sich unten ab und
   hüpfen los. Ein Strahl färbt sie um. Berühren sich zwei, verschmelzen
   sie zu einem größeren in der Mischfarbe. Ist einer riesig, zittert er
   und platzt: Farbe spritzt über den Bildschirm, eine Welle läuft durchs
   Becken, und ein paar winzige bleiben übrig. Im Becken schwimmen sie,
   tauschen Farbe mit dem Wasser und lösen sich mit der Zeit darin auf.
   ===================================================================== */
class Blob extends Drop {
  constructor(x, y, r, p, far) {
    super(r); this.x = x; this.y = y; this.vx = this.vy = 0; this.a = 0; this.p = p.slice(); this.area = r * r; this.depth = far ? 1 : 0; this.coming = false;
    this.on = null; this.age = 0; this.think = far ? rand(5, 9) : rand(1.2, 3); this.wet = false; this.dip = 0; this.ground = false; this.crumb = false; this.held = null;
    this.oval = 0; this.ov = 0; this.sit = 0; this.tri = 0; this.tv = 0; this.lean = 0; this.meals = []; this.swell = 0; this.owed = 0; this.wait = 0; this.water = null; this.rgb = [0, 0, 0];
    this.solid = { x, y, r, vx: 0, vy: 0, ink: (c, area) => this.drink(c, area), push: f => { this.vy += f * .5; this.ov -= f * .002; } };
    this.tone();
  }
  get loose() { return !this.on && this.depth < .25; }     // greifbar: gelöst und vorne
  get R() { return this.r * (1 - .42 * this.depth); }
  tone() { const p = this.p; paintRgb(p[0], p[1], p[2], Math.max(p[0], p[1], p[2]), this.rgb); vividRgb(this.rgb, .85); this.c = this.rgb.map((v, i) => lerp(v, [38, 22, 84][i], .55 * this.depth)); }
  mixIn(p, k) {                                           // aus vielen Farben würde Braun: ein Klecks behält nur den reinen Farbton, auch wenn er ihn später ans Becken abgibt
    const q = blend(this.p, p, clamp(k, 0, 1)), lo = Math.min(...q) * .9, hi = Math.max(...q); this.p = hi - lo < .12 ? q : q.map(v => (v - lo) * hi / (hi - lo)); this.tone();
  }
  drink(c, area) { this.mixIn(paintOf(c), area * 1.5 / (Math.PI * this.r * this.r)); this.area += area * .1; this.joy = .25; this.ov += area * .0015; }      // Dusche: nimmt die Farbe des Strahls an und wächst ein wenig
  hop(v) { if (this.on || this.held || this === Blobs.grip) return; const l = Math.hypot(Tilt.gx, Tilt.gy) || 1, k = v / (1 + Math.max(0, this.r - 18) / 45); this.vx += -Tilt.gx / l * k + rand(-60, 60); this.vy += -Tilt.gy / l * k; this.ov += 3; this.awake = 0; }
  scare(v) { this.hop(v); this.fear = .6; }

  free() {                                                // löst sich vom Strahl, macht die Augen auf und hüpft los
    this.on = null; this.age = 0; this.blink = 2; this.joy = .8; const s = this.x < 40 ? 1 : this.x > view.cw - 40 ? -1 : Math.random() < .5 ? -1 : 1; this.vx = s * rand(60, 130); this.vy = -rand(150, 260); this.ov = 4; Sound.glug(.75); Blobs.sync();
  }
  ride(dt) {                                              // als Beule im Strahl
    const q = this.on, end = q.y1 - this.R * .8; this.age += dt; this.y += (120 + 90 * Math.min(1, this.age)) * dt; this.x = q.at(clamp(this.y, q.y0, q.y1)); this.blink = -.05; this.r = Math.sqrt(this.area) * clamp(.45 + this.age * .5, .45, 1);
    if (this.y >= end || !q.on && q.tail > this.y || q.gone) this.free();
  }

  live(dt) {
    super.step(dt); this.lift = 0; this.v = 0; this.s = 0; if (this.on) { this.ride(dt); return; }
    this.age += dt; const p = Touch, out = [0, 0], big = Blobs.most;
    this.r += (Math.sqrt(this.area) * (1 + .16 * Math.min(1, this.swell / 1.7)) - this.r) * Math.min(1, dt * 9); const R = this.R;
    this.ov += (-this.oval * 190 - this.ov * 5.5) * dt * (30 / (14 + this.r)); this.oval = clamp(this.oval + this.ov * dt, -.3, .34); this.tv += (-this.tri * 260 - this.tv * 6) * dt * (30 / (14 + this.r)); this.tri = clamp(this.tri + this.tv * dt, -.16, .16);
    for (const m of this.meals) m.t += dt * 3.2; if (this.meals.length) this.meals = this.meals.filter(m => m.t < 1);
    if (this.coming) { this.depth = Math.max(0, this.depth - dt * 1.5); this.tone(); if (!this.depth) { this.coming = false; Blobs.sync(); } }

    this.dip = (Pool.at(this.x, this.y - R * .5) + Pool.at(this.x, this.y) + Pool.at(this.x, this.y + R * .6)) / 3; const wet = Math.min(1, this.dip), gx = 1000 * Tilt.gx + Tilt.px, gy = 1000 * Tilt.gy + Tilt.py;
    if (wet > .35 && !this.wet) { if (Math.hypot(this.vx, this.vy) > 170 && this.depth < .5) { Pool.splash(this.x, Math.min(420, Math.abs(this.vy) * .7), R); Pool.spray(this.x, Pool.surface(this.x) - 3, this.p, 4, 210); Sound.glug(clamp(.7 - this.r / 90, 0, 1)); this.ov -= 3; } this.wet = true; } else if (wet < .12) this.wet = false;

    if (this === Blobs.grip) {
      this.fear = Math.max(this.fear, .1); const k = Math.min(1, dt * 22 * 20 / (10 + this.r * .55)), dx = p.x - this.x, dy = p.y - this.y;
      this.vx = lerp(this.vx, clamp(dx * 22, -1500, 1500), .4); this.vy = lerp(this.vy, clamp(dy * 22, -1500, 1500), .4); this.x += dx * k; this.y += dy * k; this.a = lerp(this.a, clamp(this.vx * .0009, -.7, .7), .2); this.ov += Math.hypot(this.vx, this.vy) * dt * .006;
      if (!p.down) Blobs.grip = null;
    } else if (this.held) { this.vx = lerp(this.vx, (this.held[0] - this.x) * 14, .3); this.vy = lerp(this.vy, (this.held[1] - this.y) * 14, .3); this.x += this.vx * dt; this.y += this.vy * dt; }
    else {
      this.vx += (gx - gx * 2 * wet) * dt; this.vy += (gy - gy * 2 * wet) * dt;                      // Auftrieb: die Hälfte schaut heraus
      const f = p.finger; if (f && this.loose) { const dx = this.x - f.x, dy = this.y - f.y, d = Math.hypot(dx, dy); if (d < f.r + R) { const k = 1 - Math.exp(-dt * 14 * 20 / (6 + R)); this.vx += (f.vx + dx / (d + 1) * 160 - this.vx) * k; this.vy += (f.vy + dy / (d + 1) * 160 - this.vy) * k; if (Math.hypot(f.vx, f.vy) > 500) this.fear = .5; } }
      const slow = Math.exp(-(wet * 3.2 + .05) * dt); this.vx = clamp(this.vx * slow, -1500, 1500); this.vy = clamp(this.vy * slow, -1500, 1500); this.x += this.vx * dt; this.y += this.vy * dt; this.mind(dt); this.soak(dt, wet);
    }
    this.ground = false; const flat = R * .93;
    const hit = (nx, ny, d, mvx, mvy) => {                // an der Wand, auf dem Knopf oder einer Rampe aufkommen
      this.x += nx * d; this.y += ny * d; if (ny * Tilt.gy + nx * Tilt.gx < -.4) this.ground = true; const m = (this.vx - mvx) * nx + (this.vy - mvy) * ny; if (m >= 0) return 0;
      const tx = this.vx - mvx - nx * m, ty = this.vy - mvy - ny * m, rub = Math.exp(-6 * dt), e = m < -90 ? -.36 * m : 0; this.vx = mvx + tx * rub + nx * e; this.vy = mvy + ty * rub + ny * e; if (m < -60) { this.ov += clamp(m * .012, -7, 0) * (Math.abs(ny) > .5 ? 1 : -1); this.tv += rand(-1, 1) * m * .004; } return -m;
    };
    if (this.depth < .1) for (const b of Fluid.solids) {
      if (b === this.solid || b.ink && b !== Jelly.solid || b === Jelly.solid && Jelly.gone) continue;
      const d = Fluid.gap(b, this.x, this.y, out) - flat; if (d >= 0) continue; const bang = hit(out[0], out[1], -d, b.vx || 0, b.vy || 0); if (b === Jelly.solid && this.ground && this.area < 1600) this.vx += (this.x < b.x ? -1 : 1) * 330 * dt;      // rutscht zur Kante, damit sich die Farbe nicht hinter ihm staut
      if (bang > 60 && b.push) b.push(Math.min(60, bang * .1) * -out[1] * Math.min(2, R / 20), this.x);
    }
    if (this.x < flat) hit(1, 0, flat - this.x, 0, 0); else if (this.x > view.cw - flat) hit(-1, 0, this.x - view.cw + flat, 0, 0);
    if (this.y > view.ch - flat) hit(0, -1, this.y - view.ch + flat, 0, 0); else if (this.y < R + 2 && (Tilt.gy < 0 || this.wet || this.vy < -900)) hit(0, 1, R + 2 - this.y, 0, 0);
    if (this === Blobs.grip) this.ground = false; this.sit += ((this.ground ? 1 : 0) - this.sit) * Math.min(1, dt * 14);
    let turn = Math.atan2(-Tilt.gx, Tilt.gy) + clamp(this.vx * .0006, -.5, .5) - this.a; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.a += turn * Math.min(1, dt * 7); this.lean += (clamp(-this.vx * .0012, -.6, .6) - this.lean) * Math.min(1, dt * 6);
    Object.assign(this.solid, { x: this.x, y: this.y, r: R * .92, vx: this.vx, vy: this.vy });
    if (this.area >= big * big || this.swell) { if (!this.swell) Sound.tone(90, 210, 1.6, .1, 'triangle'); this.swell += dt; this.fear = Math.max(this.fear, .2); this.ov += rand(-1, 1) * this.swell * 60 * dt; if (this.swell > 1.7) Blobs.boom(this); }
    else if (this.crumb && this.age > 12) { if (Blobs.list.length > Blobs.MOST) Blobs.melt(this); else this.crumb = false; }
  }

  mind(dt) {                                              // hüpft herum, am liebsten zu einem anderen
    if ((this.think -= dt) > 0 || this.swell) return; this.think = rand(2.4, 5.5) * (1 + this.r / 70);
    if (this.depth > .5) { this.coming = true; this.vy = -430; this.ov = 3; this.joy = 1; Sound.glug(.9); return; }      // aus dem Hintergrund nach vorn
    const q = Blobs.near(this), k = q && Math.random() < .75 ? Math.sign(q.x - this.x) || 1 : Math.random() < .5 ? -1 : 1, heavy = 1 + Math.max(0, this.r - 16) / 40;
    if (this.ground) { this.vx += k * rand(60, 150) / heavy; this.vy -= rand(180, 330) / heavy; this.ov = 3.4; if (this.r < 22) Sound.glug(.85); } else if (this.wet) { this.vx += k * rand(60, 120) / heavy; this.vy -= 50; this.ov += 1.5; }
  }
  soak(dt, wet) {                                         // im Wasser: Farbe hin und her, und langsam löst er sich auf
    if (wet < .2 || this.depth > .5) return;
    if ((this.wait -= dt) <= 0) { this.wait = .35; this.water = Blobs.water(this.x, this.y + this.r * .5, this.r + 16); }
    if (this.water) this.mixIn(this.water, dt * .012 * wet);
    const lost = (3.4 + this.area * .0028) * wet * dt; this.area -= lost; this.owed += lost * Math.PI;
    for (; this.owed >= Pool.area; this.owed -= Pool.area) Pool.add1(this.x + rand(-.6, .6) * this.r, this.y + this.r * rand(.3, .9), this.vx * .4 + rand(-14, 14), rand(5, 50), this.p);
    if (this.area < 38) Blobs.melt(this);
  }

  /* ---- Bild ---- */
  shape(c, r) {                                           // weicher Rand mit einer kleinen Tropfenspitze; gedrückt wird er breit und flach, unten sitzt er platt auf
    const N = 34, high = 1 + this.oval - .06 * this.sit * Math.min(1, r / 40), wide = 1 / high, floor = r * .6, at = i => {
      const t = i / N * Math.PI * 2, u = Math.atan2(Math.sin(t - this.lean), Math.cos(t - this.lean)), k = r * (1 + this.tri * Math.cos(3 * t) + .012 * Math.sin(this.time * 3 + 2 * t) + .36 * Math.exp(-u * u * 13)); let y = -Math.cos(t) * k * high; if (y > floor) y -= (y - floor) * .3 * this.sit;
      return [Math.sin(t) * k * wide, y];
    };
    c.beginPath(); let p = at(0), q = at(N - 1); c.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); for (let i = 0; i < N; i++) { const n = at(i + 1); c.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); p = n; } c.closePath();
  }
  show(c) {
    const r = this.R, css = q => 'rgb(' + q.map(Math.round).join() + ')', j = Math.min(1, this.swell / 1.7) * r * .06;
    c.save(); c.translate(this.x + rand(-j, j), this.y + rand(-j, j));
    for (const m of this.meals) {                         // was er gerade schluckt, hängt noch an ihm
      const k = m.t * m.t, x = m.x * (1 - k), y = m.y * (1 - k), q = m.r * (1 - k * .6), l = Math.hypot(x, y) || 1, nx = -y / l, ny = x / l, a = Math.min(r, q) * (.55 + .4 * m.t), g = c.createLinearGradient(0, 0, x, y); g.addColorStop(.3, css(this.c)); g.addColorStop(1, css(m.c)); c.fillStyle = g;
      c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); c.beginPath(); c.moveTo(nx * r * .9, ny * r * .9); c.quadraticCurveTo(x * .55 + nx * a, y * .55 + ny * a, x + nx * q, y + ny * q); c.lineTo(x - nx * q, y - ny * q); c.quadraticCurveTo(x * .55 - nx * a, y * .55 - ny * a, -nx * r * .9, -ny * r * .9); c.closePath(); c.fill();
    }
    c.rotate(this.a); c.translate(0, r * this.sit * (.93 - .6 - .7 * Math.max(0, 1 + this.oval - .06 * Math.min(1, r / 40) - .6))); this.shape(c, r); c.fillStyle = css(this.c); c.fill();
    const g = c.createRadialGradient(-r * .36, -r * .42, r * .08, 0, 0, r * 1.25); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.36, 'rgba(255,255,255,.04)'); g.addColorStop(.6, 'rgba(20,4,50,0)'); g.addColorStop(1, 'rgba(20,4,50,.4)'); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,' + (.6 - .45 * this.depth).toFixed(2) + ')'; c.lineWidth = 1.4; c.stroke();
    if (this.swell > .5) { c.fillStyle = 'rgba(255,255,255,' + (.3 * Math.max(0, Math.sin(this.swell * this.swell * 14))).toFixed(3) + ')'; c.fill(); }
    c.save(); const real = this.r; this.r = r * .92; c.translate(0, r * .74); this.face(c); this.r = real; c.restore(); c.restore();
  }
}

const Blobs = {
  MOST: 3, list: [], grip: null, next: 2.2, splats: [], ring: null,
  get most() { return clamp(Math.min(view.cw, view.ch) * .125, 40, 60); },              // so groß wird der Riese, bevor er platzt
  reset() { for (const b of this.list) if (b.on) { b.on = null; b.age = 0; b.r = Math.sqrt(b.area); } for (const b of this.list) { b.x = clamp(b.x, b.r, view.cw - b.r); b.y = Math.min(b.y, view.ch - b.r); } this.grip = null; this.sync(); },
  still() {                                               // „Weniger Bewegung“: einer sitzt ruhig auf dem Knopf
    const b = new Blob(Jelly.cx + Jelly.w * .27, 0, 17, paintOf(2)); b.y = Jelly.top(b.x) - 15; b.ground = true; this.list = [b]; this.splats = []; this.ring = null; this.grip = null; this.sync();
  },
  sync() { Ramps.sync(); },
  get solids() { return this.list.filter(b => b.loose).map(b => b.solid); },
  add(b) { this.list.push(b); this.sync(); return b; },
  remove(b) { this.list = this.list.filter(q => q !== b); if (this.grip === b) this.grip = null; this.sync(); },
  at(x, y) { let best = null, near = 1e9; for (const b of this.list) if (b.loose) { const d = Math.hypot(x - b.x, y - b.y) - b.R; if (d < 14 && d < near) { near = d; best = b; } } return best; },
  near(b) { let best = null, l = 1e9; for (const q of this.list) if (q !== b && q.loose) { const d = Math.hypot(q.x - b.x, q.y - b.y); if (d < l) { l = d; best = q; } } return best; },
  hop(v) { for (const b of this.list) if (b.loose && !b.wet) b.scare(v); },
  water(x, y, R) { let n = 0, a = 0, e = 0, d = 0; for (let i = 0; i < Pool.n; i++) { const dx = Pool.x[i] - x, dy = Pool.y[i] - y; if (dx * dx + dy * dy < R * R) { a += Pool.r[i]; e += Pool.ye[i]; d += Pool.b[i]; n++; } } return n > 3 ? [a / n, e / n, d / n] : null; },      // Farbe des Wassers an dieser Stelle

  birth() {
    const far = Math.random() < .35, list = (far ? Acts.back : [...Acts.rain, ...Acts.front]).filter(q => q.on && q.landed && (q.left === undefined || q.left > 1) && !this.list.some(b => b.on === q)); if (!list.length) return false;
    const q = list[Math.random() * list.length | 0], b = new Blob(q.x, q.y0, rand(17, 23), paintOf(q.c), far); b.on = q; if (q.left !== undefined) q.left = Math.max(q.left, 3); this.add(b); return true;
  },
  step(dt) {
    if (this.list.filter(b => !b.crumb).length < this.MOST && (this.next -= dt) <= 0) this.next = this.birth() ? rand(7, 14) : .6;
    for (const b of this.list.slice()) b.live(dt);
    for (const a of this.list) if (a.loose && a.age > (a.crumb ? 1.6 : .45)) for (const b of this.list) if (b !== a && b.loose && b.age > (b.crumb ? 1.6 : .45) && a.area >= b.area && Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * .95) { this.fuse(a, b); return; }
    for (const s of this.splats) { s.t += dt; s.y += (6 + s.r * .5) * dt * clamp(s.t - .3, 0, 1); } if (this.splats.length) this.splats = this.splats.filter(s => s.t < s.life);
    if (this.ring && (this.ring.t += dt) > .5) this.ring = null;
  },
  fuse(a, b) {                                            // der größere schluckt den kleineren
    const k = b.area / (a.area + b.area); a.meals.push({ x: b.x - a.x, y: b.y - a.y, r: b.r, c: b.c.slice(), t: 0 }); a.mixIn(b.p, k); a.area += b.area; a.vx = lerp(a.vx, b.vx, k); a.vy = lerp(a.vy, b.vy, k); a.ov += Math.abs(b.y - a.y) > Math.abs(b.x - a.x) ? 4 : -4; a.tv += 2; a.joy = 1.1; a.crumb = a.crumb && b.crumb; a.awake = 0;
    if (this.grip === b) this.grip = a; this.remove(b); Sound.glug(clamp(.55 - a.r / 100, 0, 1)); Sound.tone(300, 620, .16, .1);
  },
  melt(b) {                                               // geht im Becken auf oder zerfällt zu Tropfen
    const n = Math.max(2, Math.round(b.area * Math.PI / Pool.area)); for (let i = 0; i < n; i++) if (b.wet) Pool.add1(b.x + rand(-1, 1) * b.r, b.y + rand(-1, 1) * b.r, rand(-30, 30), rand(-20, 40), b.p); else Fluid.add(b.x + rand(-1, 1) * b.r, b.y + rand(-1, 1) * b.r, rand(-60, 60), rand(-120, 0), b.p);
    this.remove(b); Sound.glug(1);
  },
  rim() {                                                 // Umriss eines Farbkleckses: runde Mitte, verschieden lange Arme mit dicken Enden
    const arms = Array.from({ length: 7 + Math.random() * 4 | 0 }, (_, i, a) => [(i + rand(-.3, .3)) / 9 * Math.PI * 2, rand(.08, .75) * (Math.random() < .5 ? .5 : 1), rand(.13, .2)]);
    return { pts: Array.from({ length: 60 }, (_, i) => { const t = i / 60 * Math.PI * 2; let k = .8; for (const [at, long, wide] of arms) { const d = Math.atan2(Math.sin(t - at), Math.cos(t - at)); k += long * Math.exp(-((d / wide) ** 2)); } return [Math.cos(t) * k, Math.sin(t) * k]; }), drops: arms.filter(a => a[1] > .3).map(([t, long]) => [Math.cos(t) * (.8 + long * .93), Math.sin(t) * (.8 + long * .93), rand(.12, .19)]) };
  },
  boom(b) {
    this.remove(b); const { x, y, p } = b, R = b.r, all = Math.PI * b.area, wet = b.wet; Sound.boom();
    const n = Math.min(150, Fluid.cap - Fluid.n); for (let i = 0; i < n; i++) { const a = i * 2.4, d = R * Math.sqrt(i / n), v = rand(.35, 1) * 760; Fluid.add(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * v, Math.sin(a) * v - 180, p); }
    if (wet) for (let i = 0, m = all * .6 / Pool.area; i < m; i++) { const a = rand(0, 6.3), d = R * Math.sqrt(Math.random()); Pool.add1(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * 500, Math.sin(a) * 500, p); }
    for (let i = 0; i < Pool.n; i++) { const dx = Pool.x[i] - x, dy = Pool.y[i] - y, d = Math.hypot(dx, dy) + 1, k = 620 * Math.exp(-((d / (R * 3.2)) ** 2)); if (k > 5) { Pool.vx[i] += dx / d * k; Pool.vy[i] += dy / d * k; if (wet && d < R * 2) { Pool.r[i] = lerp(Pool.r[i], p[0], .7); Pool.ye[i] = lerp(Pool.ye[i], p[1], .7); Pool.b[i] = lerp(Pool.b[i], p[2], .7); } } } Pool.calm = 0; Pool.splash(x, 520, R * 1.6);
    for (let i = 0; i < 9; i++) { const a = i * .7 + rand(-.3, .3), d = i < 2 ? rand(0, R) : rand(R, Math.min(view.cw, view.ch) * .48), r = rand(9, i < 3 ? 34 : 22); this.splats.push({ x: clamp(x + Math.cos(a) * d, 0, view.cw), y: clamp(y + Math.sin(a) * d - 20, 0, view.ch), r, c: b.c.slice(), t: -d / 1500, life: rand(2.6, 4.4), rim: this.rim() }); }
    this.ring = { x, y, r: R, c: b.c.slice(), t: 0 };
    for (const q of this.list) if (q.loose) { const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) + 1, k = 520 * Math.exp(-d / 220); q.vx += dx / d * k; q.vy += dy / d * k - k * .5; q.fear = 1.4; }
    if (Jelly.solid && !Jelly.gone) { const d = Math.hypot(Jelly.cx - x, Jelly.cy - y), k = Math.exp(-d / 260); Jelly.vx += Math.sign(Jelly.cx - x || 1) * 300 * k; Jelly.fy += 200 * k * Math.sign(Jelly.cy - y || 1); Jelly.poke(clamp(x, Jelly.cx - Jelly.w / 2, Jelly.cx + Jelly.w / 2), y < Jelly.cy ? Jelly.cy - Jelly.h / 2 : Jelly.cy + Jelly.h / 2, 380 * k, 40); }
    for (let i = 0; i < 3; i++) { const q = new Blob(x + (i - 1) * 14, y - 6, rand(7, 9), p); q.crumb = true; q.vx = (i - 1) * rand(160, 280); q.vy = -rand(330, 520); q.fear = .8; q.think = rand(2, 5); this.add(q); }
    this.next = Math.max(this.next, 6); Tinto.fright(x, y);
  },

  far(c) { for (const b of this.list) if (b.depth > .3 && !b.on) b.show(c); },
  under(c) { for (const b of this.list) if (b.wet && b.depth <= .3 && !b.on) b.show(c); },
  over(c) { for (const b of this.list) if (b.on ? b.depth < .5 : !b.wet && b.depth <= .3) b.show(c); },
  riders(c) { for (const b of this.list) if (b.on && b.depth >= .5) b.show(c); },
  mess(c) {                                               // Druckwelle und Kleckse auf der Scheibe
    const q = this.ring, css = (k, a) => 'rgba(' + k.map(Math.round).join() + ',' + a.toFixed(3) + ')'; if (q) { const k = q.t / .5; c.strokeStyle = 'rgba(255,255,255,' + (.7 * (1 - k)).toFixed(3) + ')'; c.lineWidth = 14 * (1 - k) + 1; c.beginPath(); c.arc(q.x, q.y, q.r + 210 * (1 - (1 - k) ** 3), 0, 7); c.stroke(); }
    for (const s of this.splats) {
      if (s.t < 0) continue; const k = Math.min(1, s.t / .09), r = s.r * (.4 + .6 * k), fade = clamp((s.life - s.t) / .9, 0, 1), drip = Math.max(0, s.t - .3) * s.r * .55; c.save(); c.translate(s.x, s.y); c.fillStyle = css(s.c, .95 * fade);
      const P = s.rim.pts, n = P.length; c.beginPath(); c.moveTo((P[0][0] + P[n - 1][0]) / 2 * r, (P[0][1] + P[n - 1][1]) / 2 * r); for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; c.quadraticCurveTo(p[0] * r, p[1] * r, (p[0] + q[0]) / 2 * r, (p[1] + q[1]) / 2 * r); } c.closePath(); c.fill(); for (const [x, y, q] of s.rim.drops) { c.beginPath(); c.arc(x * r, y * r, q * r, 0, 7); c.fill(); }
      for (const [x, w, l] of [[-.32, .2, .8], [.28, .15, 1.25]]) { c.beginPath(); c.moveTo((x - w) * r, 0); c.lineTo((x - w * .7) * r, drip * l); c.arc(x * r, r * .4 + drip * l, w * r * .9, Math.PI, 0, true); c.lineTo((x + w) * r, 0); c.closePath(); c.fill(); }
      c.fillStyle = css([255, 255, 255], .5 * fade); c.beginPath(); c.ellipse(-r * .28, -r * .3, r * .2, r * .11, -.7, 0, 7); c.fill(); c.restore();
    }
  }
};
