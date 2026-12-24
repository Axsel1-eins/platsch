/* =====================================================================
   BECKEN  –  ein Tank (tank.js) über den ganzen Bildschirm
   Am Anfang steht darin ruhiges, klares Wasser, damit der Knopf schwimmen kann. Mehr wird es nur durch das, was
   hineinläuft: Jeder Strahl bringt so viel mit, wie er dick ist, und färbt, wo er eintaucht. Im Startmenü steigt
   der Pegel, bis der ganze Bildschirm voll ist und der Knopf oben hinaus
   schwimmt. Danach weichen die ältesten Farben den neuen. Auf den anderen Bildschirmen steht es niedrig: Was zu
   viel ist, läuft ab, und im Startmenü steht es wieder so hoch wie vorher.
   ===================================================================== */
class Basin extends Tank {
  constructor() { super(); Object.assign(this, { whole: true, TICK: 1 / 60, START: .13, wait: 0, cw: 0, ch: 0, pace: -1, key: '', depot: [], wallAt: '', drag: .35, vmax: 1700, kinds: true, blend: .0012, vivid: .6, part: .15, SOAK: .006, flip: .9, thick: .15, warm: 1, tint: .5, fuse: .25, smear: .012, pure: .8, lone: .08, quick: .14, relief: .2, heal: 1, sink: .45, push: .16, dent: 40, crumb: 1.2 }); }
  get high() { return Screens.seen === 'menu' ? view.ch : view.ch * .17; }      // so hoch darf es stehen

  fit() {
    if (this.cw === view.cw && this.ch === view.ch && this.pace === Pace.grain) return;
    this.cw = view.cw; this.ch = view.ch; this.pace = Pace.grain; this.wallAt = '';
    const all = view.cw * view.ch, most = clamp(4200 * Math.sqrt(all / 3e5), 3400, 6600) * Pace.grain, s = Math.sqrt(all / most / .95), was = this.area;
    super.fit(0, 0, view.cw, view.ch, s, Math.floor(most), Math.min(1.5, Math.sqrt((Pace.level ? 5e5 : 1.1e6) / all)));
    if (!was) this.fill(this.START * view.ch, null);      // am Anfang ist es klares Wasser
    if (was && was < this.area) this.depot.length = Math.floor(this.depot.length * was / this.area);
  }
  wetAt(x, y) { return this.at(x, y) > .55; }
  hit(q, dt) {                                            // laufender Strahl: bringt Farbe mit und drückt sie als Fahne hinunter
    const p = paintOf(q.c), w = q.wide, x = q.foot, y = this.surface(x), v = q.speed(y), f = q.pulse;
    if (!q.wet) { q.wet = true; this.splash(x, Math.min(300, 60 + w * 14), 6 + w * .6); }
    q.due = Math.min(4, (q.due || 0) + q.w * Acts.flow * dt * f / this.area);      // so viel, wie oben herauskommt: Dicke Strahlen füllen schneller als dünne
    for (; q.due >= 1; q.due--) this.add1(x + rand(-.45, .45) * w, y - rand(1, 5), rand(-20, 20), Math.min(480, v * .45), p);
    this.stain(x, y, Math.max(this.s * 1.3, w * .9), Math.min(150, 24 + w * 5), p, 0, Math.min(460, v * this.push), 1 - Math.exp(-dt * 13 * f));
    const last = q.plop; for (let i = q.plop = q.fallen; last !== undefined && i > last && i > q.plop - 3; i--) this.plop(x, y, q.lump(i), v, p);
  }
  /* Ein Klumpen schlägt ein: Er drückt eine Mulde, ihr Rand steigt als kleine Krone, und daraus reißen Tropfen in seiner Farbe ab */
  plop(x, y, a, v, p) {
    if (a < 2.5 || !this.n) return; const k = clamp(a / 14, .2, 1.3), wide = Math.max(this.s * 1.1, a * 1.5); this.splash(x, this.dent * k * (1 + v * .0005), wide); let left = Math.floor(this.crumb * a * a / this.area + Math.random()), n = 0;
    const { first, ids, W, H, C, gx0, gy0 } = this, a0 = clamp((x - wide * 2.4 - gx0) / C | 0, 0, W - 1), a1 = clamp((x + wide * 2.4 - gx0) / C | 0, 0, W - 1), b0 = clamp((y - this.s * 2 - gy0) / C | 0, 0, H - 1), b1 = clamp((y + this.s * 1.6 - gy0) / C | 0, 0, H - 1);
    for (let j = b0; j <= b1 && left; j++) for (let z = first[j * W + a0], e = first[j * W + a1 + 1]; z < e && left; z++) {
      const i = ids[z]; if (i >= this.n) continue; const d = (this.x[i] - x) / wide, m = Math.abs(d); if (m < .55 || m > 2.4 || this.y[i] > this.surface(this.x[i]) + this.s * .9 || Math.random() > .5) continue; left--;
      const up = rand(.55, 1.15) * Math.min(520, (150 + v * .2) * (.6 + .5 * k)); this.vy[i] = -up; this.vx[i] += Math.sign(d) * up * rand(.16, .5); if (n++ % 3 < 2) { this.r[i] = p[0]; this.ye[i] = p[1]; this.b[i] = p[2]; this.top[i] = Math.max(p[0], p[1], p[2]); this.wat[i] = 0; this.age[i] = this.time; }
    }
  }
  crown(x0, x1, v) {                                      // etwas Schweres fällt hinein: Links und rechts schießt eine Krone hoch
    const k = clamp((Math.abs(v) - 160) / 900, 0, 1); if (!k || !this.n) return; const r = lerp(16, 46, k), deep = lerp(10, 34, k);
    for (let i = 0; i < this.n; i++) { const x = this.x[i], s = x < x0 + 4 ? -1 : x > x1 - 4 ? 1 : 0, d = s < 0 ? x0 - x : x - x1; if (!s || d > r * 2.4) continue; const y = this.surface(x), q = (1 - Math.max(0, d) / (r * 2.4)) * (1 - (this.y[i] - y) / deep); if (this.y[i] < y + deep && q > 0) { const up = q * lerp(160, 760, k) * rand(.55, 1.15); this.vy[i] -= up; this.vx[i] += s * up * rand(.15, .55); } }
    this.calm = 0; Sound.glug(.35 + .5 * k);
  }
  take(x, y, p, vx, vy) {                                 // ein Teilchen vom Knopf herunter taucht ein: Es zählt so viel, wie der Strahl es wert war
    this.owed += Acts.flow * Fluid.SIZE ** 2 / 132; if (this.owed >= this.area) { this.owed -= this.area; this.add1(x, y, vx * .6, vy * .6, p); }
    this.stain(x, y, this.s * 1.25, this.s * 3, p, vx * .5, Math.min(vy, 600) * .5, .3, true);
  }
  fill(level, colors = [0, 2, 4]) {                       // ruhiges Becken in senkrechten Streifen; ohne Farben klares Wasser
    if (colors) this.fit(); this.n = 0; const s = this.s, m = Math.min(this.cap, Math.floor(level * view.cw / this.area)), row = Math.floor((view.cw - s) / (s * .98)), ps = colors ? colors.map(paintOf) : [WATER];
    for (let i = 0; i < m; i++) { const x = s * .5 + (i % row + .5) / row * (view.cw - s), y = view.ch - s * .5 - Math.floor(i / row) * s * .97; super.add(x, y, 0, 0, ps[Math.min(ps.length - 1, x / view.cw * ps.length | 0)]); }
  }

  step(dt) {
    this.fit(); this.wait = Math.min(this.wait + dt, .05);
    const at = Touch.finger;
    this.finger = at && !Prefs.calm ? { x: at.x, y: at.y, vx: at.vx, vy: at.vy, r: Math.max(34, 26 + Math.hypot(at.vx, at.vy) * .03) } : null;
    this.movers = Screens.seen === 'menu' && !Prefs.calm ? Blobs.movers : null;
    const menu = Screens.seen === 'menu', b = Jelly.solid, seat = menu && b && !Jelly.gone ? Math.round(b.x) + ' ' + Math.round(b.y) + ' ' + Math.round((b.a || 0) * 120) : ''; const room = menu && b && !Jelly.gone ? Jelly.sunk * clamp((Jelly.cy + Jelly.h / 2) / Jelly.h, 0, 1) : 0;
    this.most = Math.min(this.cap, Math.floor((this.high * view.cw - (this.high > view.ch * .4 ? room : 0)) / this.area));
    if (seat !== this.wallAt) { this.wallAt = seat; this.solids = seat ? [{ x: b.x, y: b.y, w: b.w, h: b.h, r: b.r - this.s * .8, a: b.a || 0, vx: 0, vy: 0, va: 0 }] : []; this.wall(); this.calm = 0; }      // im Startmenü schwimmt der Knopf darin
    if (seat) { const k = v => clamp(v * .4, -90, 90); Object.assign(this.solids[0], { vx: k(b.vx), vy: k(b.vy), va: clamp(b.va * .4, -.5, .5) }); }      // nur ein Teil seines Schwungs geht ins Wasser, sonst schaukeln sich beide auf
    while (this.wait >= this.TICK) {
      this.wait -= this.TICK; this.tide(menu);
      const m = Math.hypot(Tilt.px, Tilt.py) / 1000; this.whirl(Tilt.shake);
      super.step(this.TICK, Tilt.ax, Tilt.ay, Math.min(.01, Tilt.shake * .008 + m * .001));
    }
  }
  whirl(k) {                                              // beim Schütteln entstehen überall Wirbel, sie falten die Farben ineinander
    if (k < .04 || !this.n) { this.eddies = null; return; }
    const W = view.cw, H = view.ch, T = this.TICK; if (!this.eddies || (this.turn -= T) <= 0) { this.turn = .22; this.eddies = Array.from({ length: 7 }, (_, i) => { const j = Math.random() * this.n | 0; return [this.x[j], this.y[j], rand(.16, .34) * Math.min(W, H), (i % 2 ? 1 : -1) * rand(.6, 1.2)]; }); }
    for (let i = 0; i < this.n; i++) for (const e of this.eddies) { const dx = this.x[i] - e[0], dy = this.y[i] - e[1], q = (dx * dx + dy * dy) / (e[2] * e[2]); if (q < 1) { const a = 5200 * k * e[3] * (1 - q) * T / e[2]; this.vx[i] -= dy * a; this.vy[i] += dx * a; } }
  }
  /* Zurück im Startmenü: Hinter dem Farbvorhang kommt wieder herein, was abgelaufen war, in Reihen über dem Rest. So steht es gleich ruhig da */
  back() {
    const k = Math.floor(this.cap * .55), s = this.s; if (!Jelly.gone && this.depot.length + this.n > k) this.depot.length = Math.max(0, k - this.n);      // wer aus einem Spiel zurückkommt, soll den Knopf noch erwischen
    if (!this.depot.length) return; const row = Math.floor((view.cw - s) / (s * .98)), up = this.n * this.area / view.cw + s * .5; this.most = this.cap;
    this.depot.reverse().forEach((p, i) => { const j = this.add1(s * .5 + (i % row + .5) / row * (view.cw - s), view.ch - up - Math.floor(i / row) * s * .97, 0, 0, p); this.top[j] = p[3]; this.wat[j] = p[4]; }); this.depot = [];
  }
  tide(menu) {                                            // zu viel läuft unten ab und wird aufgehoben
    const k = Math.ceil(this.cap / 130);
    if (this.n > this.most) for (let i = 0; i < k && this.n > this.most; i++) { let q = 0; for (let m = 0; m < 6; m++) { const j = Math.random() * this.n | 0; if (!m || this.y[j] > this.y[q]) q = j; } if (!menu) this.depot.push([this.r[q], this.ye[q], this.b[q], this.top[q], this.wat[q]]); this.drop(q); this.calm = 0; }
  }
  draw(c, alpha) {
    if (!this.cap || !this.n && !this.box) return;
    const key = Look.of('pool'), W = view.cw, H = view.ch, own = key !== 'farbe', b = own && Look.tideOf(0, key);
    const tint = key === 'sterne' ? .8 : .62, look = { tint, shade: .42, gx: Tilt.gx, gy: Tilt.gy, base: b, amp: key === 'lava' ? [0, 55, 0, Flows.time * .7] : null }; if (key === 'lava') b[1] = 70;
    const tone = own ? (o, x) => { const q = Look.tideOf(x / W, key); for (let m = 0; m < 3; m++) o[m] = lerp(o[m], q[m], tint); } : null;
    if (!own) { this.show(c, alpha, look, null); return; }
    const p = this.sheet || (this.sheet = document.createElement('canvas')), g = p.getContext('2d'); if (p.width !== W || p.height !== H) { p.width = W; p.height = H; }      // Bewohner des Beckens nur dort, wo Wasser ist
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); this.show(g, 1, look, tone); g.save(); g.globalCompositeOperation = 'source-atop'; Look.inPool(g, key); g.restore();
    this.copy = [p, 0, 0, W, H]; this.lies = this.part4 = null; c.save(); c.globalAlpha *= alpha; c.drawImage(p, 0, 0, W, H); c.restore();
  }
}
const Pool = new Basin();
