/* =====================================================================
   OKTOPUS  –  er wohnt im Wasser. Der im Startmenü heißt Tinto.
   Meistens schauen nur seine Augen aus dem Wasser. Er nimmt langsam
   dessen Farbe an, greift nach Strahlen, rührt um, hält sich am Knopf
   fest und wirft Kleckse einander zu. Seine Arme sind kurz: Er greift nur,
   was direkt neben ihm ist, sonst schwimmt er erst hin. Zittert ein Riese, taucht er weg.
   Erschrickt er, spritzt er Tinte in seiner Farbe. Seine Welt (den) ist dieselbe wie die der Kleckse (blobs.js).
   ===================================================================== */
class Octo extends Drop {
  constructor(den) { super(28); this.gel = new Gel(Octo.HEAD, 28); Object.assign(this, { LEGS: 6, JOINTS: 8, ARM: 2.9, den, home: false, p: null, rgb: [155, 92, 255], vx: 0, vy: 0, a: 0, gx: 0, gy: 0, act: 'peek', left: 3, prey: null, jet: null, clock: 0, arms: [], movers: [], sample: 0, inked: 0 }); den.octo = this; }

  hop(v) { if (this.home && this.act !== 'hide') this.vy -= v * .3; }
  over(x, y) { return this.home && Math.hypot(x - this.x, y - this.y) < this.r * 1.35; }
  enter() {                                               // taucht auf, sobald genug Wasser da ist
    this.r = clamp(Math.min(this.den.w, this.den.h) * .075, 23, 34); this.home = true; this.x = rand(.2, .8) * this.den.w; this.y = this.den.h + this.r * 3; this.vx = this.vy = 0; this.act = 'peek'; this.left = 4; this.gx = this.x; if (!this.p) this.p = paintOf('#9b5cff');
    this.arms = Array.from({ length: this.LEGS }, (_, i) => ({ side: (i - (this.LEGS - 1) / 2) / (this.LEGS / 2), goal: null, pts: Array.from({ length: this.JOINTS }, (_, k) => [this.x, this.y + k * 4, this.x, this.y + k * 4]) }));
  }
  still() {                                               // „Weniger Bewegung“: er sitzt ruhig im Wasser und schaut heraus
    this.leave(); if (!this.den.deep || Tilt.gy < .5) return; this.enter(); this.x = this.den.w * .2; this.y = this.den.water.surface(this.x) + this.r * .2; this.fear = this.joy = 0; this.look = [.3, 0]; this.blink = 2; this.tone(); for (const a of this.arms) a.pts = a.pts.map((_, k) => { const x = this.x + a.side * this.r * (.74 + k * .16), y = this.y + this.r * (.6 + k * .3); return [x, y, x, y]; }); for (let i = 0; i < 40; i++) this.swimArms(1 / 60, this.y);
  }
  reach(a, x, y) { const ok = Math.hypot(x - this.x, y - this.y) <= this.r * this.ARM; a.goal = ok ? [x, y] : null; return ok; }      // nur, was der Arm wirklich erreicht
  drop() { if (this.prey) this.prey.held = null; this.prey = null; this.jet = null; for (const a of this.arms) a.goal = null; }
  leave() { this.drop(); this.home = false; this.movers = []; }
  fright(x, y) {                                          // Schreck: Tinte und weg
    if (!this.home) return; const d = Math.hypot(this.x - x, this.y - y); this.drop(); this.fear = 1.8; if (d < 330) this.ink(); this.vx += Math.sign(this.x - x || 1) * 260; this.act = 'dive'; this.left = rand(2.5, 4); this.gx = clamp(this.x + Math.sign(this.x - x || 1) * 160, this.r, this.den.w - this.r);
  }
  poke() { Sound.glug(.2); this.fright(this.x + rand(-1, 1), this.y - 30); }
  ink() {
    if (this.inked > 0) return; this.inked = 1.6; const p = this.p, dark = p.map(v => Math.min(1, v * .9 + .1));
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.3), v = rand(40, 260); this.den.water.add1(this.x + Math.cos(a) * this.r * .7, Math.max(this.y, this.den.water.surface(this.x) + 4) + Math.sin(a) * this.r * .7, Math.cos(a) * v, Math.sin(a) * v, i % 3 ? p : dark); } Sound.tone(260, 90, .22, .14);
  }

  sky(q) {                                                // ist über diesem Klecks frei, oder liegt der Knopf darüber?
    const b = this.den.seat; if (!b) return true; const right = q.x > b.cx, edge = b.cx + (right ? b.w : -b.w) / 2; return (right ? q.x - edge : edge - q.x) > q.r * .5 && (right ? this.den.w - edge : edge) > q.r * 1.8;
  }
  choose() {                                              // was als Nächstes?
    this.drop(); const D = this.den, s = D.water.surface(this.x), r = this.r, b = D.seat, dice = Math.random(), reach = r * 3.6;
    const jets = D.jets.filter(q => q.on && !q.solid && q.landed && q !== D.held && (q.left === undefined || q.left > 1.5) && Math.abs(q.foot - this.x) < reach), prey = this.den.list.filter(q => q.loose && !q.held && q !== this.den.grip && !q.swell && Math.abs(q.x - this.x) < reach && Math.abs(q.y - s) < r * 2.2 && q.r < r * 1.3 && this.sky(q));
    if (prey.length && dice < .5) { this.act = 'throw'; this.left = 3.4; this.prey = prey[Math.random() * prey.length | 0]; return; }
    if (jets.length && dice < .75) { this.act = 'grab'; this.left = rand(3, 4.5); this.jet = jets[Math.random() * jets.length | 0]; this.dir = Math.random() < .5 ? -1 : 1; return; }
    if (b && b.cy + b.h / 2 > s - 12 && b.cy < s + b.h && Math.abs(b.cx - this.x) < b.w / 2 + reach && dice < .87) { this.act = 'hold'; this.left = rand(3.5, 6); this.gx = this.x < b.cx ? b.cx - b.w * .36 : b.cx + b.w * .36; return; }
    if (dice < .6) { this.act = 'stir'; this.left = 2.6; Sound.glug(.15); return; }
    this.act = dice < .8 ? 'peek' : dice < .9 ? 'up' : 'dive'; this.left = this.act === 'dive' ? rand(1.6, 3) : rand(3, 6.5); this.gx = clamp(this.x + rand(-1, 1) * this.den.w * .4, r * 1.3, this.den.w - r * 1.3);
  }
  live(dt) {
    if (!this.home) { if (this.den.deep) this.enter(); return; }
    for (this.clock = Math.min(.05, this.clock + dt); this.clock >= 1 / 60; this.clock -= 1 / 60) this.tick(1 / 60);
  }
  /* sein Kopf ist auch weich: Er schwingt nach, der Knopf und der Finger drücken ihn ein, über Wasser sackt er ein wenig zusammen */
  flex(dt, wet) {
    const l = [], b = this.den.seat && this.den.seat.solid, o = Blob.o, p = this.den.touch.finger, r = this.r, { x, y } = this; if (b && Fluid.gap(b, x, y, o) < r * 2) l.push((g, i) => { const d = Fluid.gap(b, x + g.x[i], y + g.y[i], o); if (d >= 0) return false; g.x[i] -= o[0] * d; g.y[i] -= o[1] * d; return true; });
    if (p && Math.hypot(p.x - x, p.y - y) < p.r + r * 1.6) l.push((g, i) => Blob.ball(g, i, p.x - x, p.y - y, p.r)); const k = 420 * (1 - wet * .75); this.gel.step(dt, r, this.a, this.vx, this.vy, Tilt.gx * k, Tilt.gy * k, l); this.gel.kick(Math.sin(this.time * 2.2) * dt * 3);
  }
  tick(dt) {
    this.eye = this.den.touch; super.step(dt); this.lift = this.v = this.s = 0; this.inked -= dt; const r = this.r, s = this.den.water.surface(clamp(this.x, 4, this.den.w - 4)), giant = this.den.list.find(b => b.swell), upright = Tilt.gy > .5 && Math.abs(Tilt.gx) < .55;
    if (!this.den.deep && this.act !== 'gone') { this.drop(); this.act = 'gone'; this.left = 9; } else if (this.act === 'gone' && this.den.deep) this.left = 0;
    if (giant && this.act !== 'hide') { this.drop(); this.act = 'hide'; this.left = 3; } if (giant) this.fear = .4;
    if (this.prey && (!this.den.list.includes(this.prey) || this.prey === this.den.grip || this.prey.swell || !this.sky(this.prey) || Math.abs(this.prey.x - this.x) > this.r * 5) || this.jet && (this.jet.gone || !this.jet.on || this.jet.solid || this.den.held === this.jet || Math.abs(this.jet.foot - this.x) > this.r * 5)) this.left = 0;
    if ((this.left -= dt) <= 0) { if (this.act === 'gone') { this.leave(); return; } this.choose(); }
    // Wohin? Mittelpunkt des Kopfs, bezogen auf den Wasserspiegel
    let gy = s + r * .2; if (this.act === 'up' || this.act === 'throw' || this.act === 'grab') gy = s - r * .3; else if (this.act === 'dive') gy = Math.min(this.den.h - r, s + r * 3.4); else if (this.act === 'hide') { gy = Math.min(this.den.h - r, s + r * 5); if (giant) this.gx = giant.x < this.den.w / 2 ? this.den.w - r * 1.4 : r * 1.4; } else if (this.act === 'gone') gy = this.den.h + r * 4;
    if (this.act === 'grab' && this.jet) this.gx = this.jet.foot - this.dir * r * 2.1; if (this.act === 'throw' && this.prey) this.gx = this.prey.x + (this.prey.x < this.x ? 1 : -1) * r * 1.9;
    let gx = clamp(this.gx, r * 1.1, this.den.w - r * 1.1); if (this.act !== 'gone') gy = Math.max(gy, r * 2);
    if (!upright) { let x = 0, y = 0; for (let i = 0; i < 24; i++) { const k = Math.random() * this.den.water.n | 0; x += this.den.water.x[k] / 24; y += this.den.water.y[k] / 24; } gx = x; gy = y; }      // Handy gekippt: dorthin, wo das Wasser ist
    const wet = this.y + r * .4 > this.den.h - 6 ? 1 : Math.min(1, this.den.water.at(this.x, this.y + r * .4)), swim = Math.sin(this.time * 2.2), k = this.fear > .3 ? 2.6 : 1, over = !this.jelly(gx, gy);
    this.vx += (clamp((gx - this.x) * 5, -170, 170) * k * wet - this.vx * 2.4 * wet + Tilt.px * .5) * dt; this.vy += (clamp((gy - this.y) * 9, -300, 300) * k * wet - this.vy * 3 * wet + (1 - wet) * 900 + swim * 26 * wet + Tilt.py * .5) * dt;
    this.vx = clamp(this.vx, -900, 900); this.vy = clamp(this.vy, -900, 900); this.x += this.vx * dt; this.y += this.vy * dt; this.x = clamp(this.x, r, this.den.w - r); if (this.act !== 'gone') this.y = Math.min(Math.max(this.y, r * 1.5), this.den.h + r * 3);
    if (over) { const o = [0, 0], d = Fluid.gap(this.den.seat.solid, this.x, this.y, o) - r * 1.05; if (d < 0) { this.x -= o[0] * d; this.y -= o[1] * d; const m = this.vx * o[0] + this.vy * o[1]; if (m < 0) { this.vx -= m * o[0]; this.vy -= m * o[1]; } } }
    this.a += (clamp(this.vx * .0022, -.4, .4) - this.a) * Math.min(1, dt * 5);
    if ((this.sample -= dt) <= 0) { this.sample = .4; const q = this.den.taste(this.x, this.y + r * .5, r + 22); if (q) { this.p = blend(this.p, q, .05); } this.tone(); }
    const q = this.prey || giant || this.den.near(this); if (!this.eye.on && q) { const dx = q.x - this.x, dy = q.y - this.y, l = Math.hypot(dx, dy) || 1; this.look[0] += (dx / l - this.look[0]) * dt * 8; this.look[1] += (dy / l - this.look[1]) * dt * 8; } this.awake = 0;
    this.flex(dt, wet); this.work(dt, s); this.swimArms(dt, s);
  }
  jelly(x, y) { const q = this.den.seat, b = q && q.solid; return !b || Math.abs(x - b.x) > b.w + b.r + this.r * 3 && Math.abs(y - b.y) > 200; }
  tone() { const p = this.p; paintRgb(p[0], p[1], p[2], Math.max(p[0], p[1], p[2]), this.rgb); vividRgb(this.rgb, .92); this.c = this.rgb.map(v => lerp(v, 255, .14)); }
  work(dt, s) {                                           // die Arme bekommen zu tun
    const r = this.r, A = this.arms, tip = a => a.pts[this.JOINTS - 1], near = x => A.reduce((b, a) => Math.abs(this.x + a.side * r - x) < Math.abs(this.x + b.side * r - x) ? a : b, A[0]); for (const a of A) a.goal = null; this.movers = [];
    if (this.act === 'grab' && this.jet) {
      const q = this.jet, y = Math.max(q.y0 + 20, s - r * 1.7), a = near(q.at(y)), e = tip(a), x = q.at(y), home = this.jet.foot0 === undefined ? (this.jet.foot0 = x) : this.jet.foot0; this.joy = .2;
      if (this.reach(a, x, y) && Math.hypot(e[0] - x, e[1] - y) < 24) { q.goal = clamp(clamp(x + this.dir * 70 * dt * 9, home - r * 2.4, home + r * 2.4) + Math.sin(this.time * 3) * 3, 6, this.den.w - 6); q.left = Math.max(q.left || 0, .5); }
    } else if (this.act === 'stir') {
      for (const [i, k] of [[1, 1], [this.LEGS - 2, -1]]) { const t = this.time * 8 * k; A[i].goal = [this.x + k * -r * 1.9 + Math.cos(t) * r * .9, this.y + r * 1.5 + Math.sin(t) * r * .8]; const e = tip(A[i]); this.movers.push({ x: e[0], y: e[1], vx: -Math.sin(t) * 260 * k, vy: Math.cos(t) * 260 * k, r: 30, k: .5 }); }
    } else if (this.act === 'hold' && this.den.seat) {
      const b = this.den.seat, side = this.x < b.cx ? -1 : 1; let held = 0; for (const [i, d] of [[1, -1], [this.LEGS - 2, 1]]) held += this.reach(A[i], clamp(this.x + d * r * 1.1, b.cx - b.w * .42, b.cx + b.w * .42), b.cy + b.h / 2 - 5); if (held) { b.fy += 26 * dt; b.va += side * .05 * dt; }
    } else if (this.act === 'throw' && this.prey) {
      const q = this.prey, a = near(q.x), e = tip(a); if (!q.held) { if (this.reach(a, q.x, q.y + q.r * .4) && Math.hypot(e[0] - q.x, e[1] - q.y) < q.r + 16) { q.held = [q.x, q.y]; q.fear = .5; this.left = 1; Sound.glug(.6); } }
      else { const back = 1 - clamp(this.left - .35, 0, .65) / .65, pal = this.den.near(q), way = pal ? Math.sign(pal.x - q.x) || 1 : this.x > this.den.w / 2 ? -1 : 1; q.held = [this.x - way * r * 1.7 * back + way * r * .5 * (1 - back), s - r * (1.5 + back * .7)]; const J = this.den.seat; if (J) { const right = q.x > J.cx, e = J.cx + (right ? J.w / 2 + q.r : -J.w / 2 - q.r); q.held[0] = clamp(right ? Math.max(q.held[0], e) : Math.min(q.held[0], e), q.r * .9, this.den.w - q.r * .9); } a.goal = [q.x, q.y + q.r * .5];
        if (this.left < .12) { q.held = null; const far = pal ? clamp(Math.abs(pal.x - q.x), 60, 190) : rand(90, 180), up = 420, t = 2 * up / 1000; q.vx = way * far / t; q.vy = -up; q.joy = 1.2; q.ov = 4; q.think = 2.5; this.prey = null; this.joy = 1.4; this.act = 'peek'; this.left = rand(2.5, 5); Sound.tone(260, 560, .14, .12); } }
    }
  }
  swimArms(dt, s) {
    const r = this.r, n = this.JOINTS, L = r * .36, cos = Math.cos(this.a), sin = Math.sin(this.a);
    this.arms.forEach((a, i) => {
      const P = a.pts, far = a.goal ? Math.hypot(a.goal[0] - this.x, a.goal[1] - this.y) : 0, len = Math.max(L, Math.min(L * 1.35, far / (n - 1.6))), bx = a.side * r * .74, by = r * (.62 - .16 * a.side * a.side);
      P[0][0] = this.x + bx * cos - by * sin; P[0][1] = this.y + bx * sin + by * cos;
      for (let k = 1; k < n; k++) {
        const q = P[k], under = q[1] > s, drag = under ? .86 : .97, x = q[0], y = q[1], sway = Math.sin(this.time * 2.6 + i * 1.3 - k * .75) * (under ? 210 : 60);
        q[0] += (x - q[2]) * drag + (sway + a.side * (under ? 230 : 40)) * dt * dt; q[1] += (y - q[3]) * drag + (under ? 130 + 90 * Math.cos(this.time * 2.2 + k * .5) : 800) * dt * dt; q[2] = x; q[3] = y;
      }
      if (a.goal) { const e = P[n - 1]; e[0] += (a.goal[0] - e[0]) * .22; e[1] += (a.goal[1] - e[1]) * .22; }
      for (let m = 0; m < 5; m++) for (let k = 1; k < n; k++) { const p = P[k - 1], q = P[k], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, e = (d - len) / d; if (k === 1) { q[0] -= dx * e; q[1] -= dy * e; } else { const w = a.goal && k === n - 1 ? .12 : .5; p[0] += dx * e * (1 - w); p[1] += dy * e * (1 - w); q[0] -= dx * e * w; q[1] -= dy * e * w; } }
    });
  }

  outline(c) {                                            // Kopf und Arme als ein Umriss
    const r = this.r, n = this.JOINTS; this.gel.trace(c, r / this.gel.r, this.x, this.y);
    for (const { pts: P } of this.arms) for (let k = 0; k < n - 1; k++) { const p = P[k], q = P[k + 1], w = r * lerp(.4, .13, k / (n - 1)) / 2 + 1, m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (w * .6))); for (let i = 0; i < m; i++) { const x = lerp(p[0], q[0], i / m), y = lerp(p[1], q[1], i / m); c.moveTo(x + w, y); c.arc(x, y, w, 0, 6.2832); } }
  }
  show(c) {
    if (!this.home) return; const r = this.r, css = (q, k) => 'rgb(' + q.map(v => Math.round(lerp(v, k < 0 ? 18 : 255, Math.abs(k)))).join() + ')', n = this.JOINTS, col = css(this.c, 0), dark = css(this.c, -.42), light = css(this.c, .45);
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (const a of this.arms.slice().sort((p, q) => Math.abs(q.side) - Math.abs(p.side))) {
      const P = a.pts, w = k => r * lerp(.4, .13, k / (n - 1)), mid = k => [(P[k][0] + P[k + 1][0]) / 2, (P[k][1] + P[k + 1][1]) / 2];
      for (const [style, more] of [[dark, 2.6], [col, 0]]) { c.strokeStyle = style; for (let k = 0; k < n - 1; k++) { const p = k ? mid(k - 1) : P[0], q = k === n - 2 ? P[n - 1] : mid(k); c.lineWidth = w(k) + more; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(P[k][0], P[k][1], q[0], q[1]); c.stroke(); } }
      c.fillStyle = light; for (let k = 1; k < n - 1; k++) { c.beginPath(); c.arc(P[k][0], P[k][1], w(k) * .2, 0, 7); c.fill(); }
    }
    const [mx, my, wide, high] = this.gel.pose(); c.translate(this.x, this.y); this.gel.path(c, r / this.gel.r); c.fillStyle = col; c.fill(); c.translate(mx, my); c.rotate(this.a); c.scale(lerp(1, wide, .7), lerp(1, high, .7));
    const g = c.createRadialGradient(-r * .4, -r * .75, r * .1, 0, -r * .2, r * 1.5); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.35, 'rgba(255,255,255,.05)'); g.addColorStop(.65, 'rgba(20,4,50,0)'); g.addColorStop(1, 'rgba(20,4,50,.4)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = light; c.globalAlpha *= .55; for (const [x, y, q] of [[.42, -.98, .13], [.68, -.68, .09], [.2, -1.18, .07], [-.72, -.5, .07]]) { c.beginPath(); c.arc(x * r, y * r, q * r, 0, 7); c.fill(); } c.globalAlpha /= .55;
    c.translate(0, r * .74); this.face(c); c.restore();
  }
}
Octo.HEAD = (() => {                                       // Umriss des Kopfs, oben angefangen, mit gleichen Abständen
  const at = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); }, l = [], add = (...p) => { for (let i = 0; i < 40; i++) l.push(at(...p, i / 40)); };
  add([0, -1.4], [1.2, -1.36], [1.12, .1], [.86, .5]); add([.86, .5], [.6, .92], [-.6, .92], [-.86, .5]); add([-.86, .5], [-1.12, .1], [-1.2, -1.36], [0, -1.4]);
  const far = [0]; for (let i = 0; i < l.length; i++) { const q = l[(i + 1) % l.length]; far.push(far[i] + Math.hypot(q[0] - l[i][0], q[1] - l[i][1])); } return Array.from({ length: 30 }, (_, k) => { const want = far[l.length] * k / 30; let i = 0; while (far[i + 1] < want) i++; return l[i]; });
})();
const Tinto = new Octo(Blobs);
