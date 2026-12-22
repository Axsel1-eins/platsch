/* =====================================================================
   BECKEN  –  ein Tank (tank.js) über den ganzen Bildschirm
   Am Anfang leer, dann quillt etwas Farbe herein, damit der Knopf schwimmen kann. Strahlen und Tropfen bringen mehr. Im Startmenü steigt
   der Pegel, bis der ganze Bildschirm voll ist und der Knopf oben hinaus
   schwimmt. Danach weichen die ältesten Farben den neuen. Auf den anderen Bildschirmen steht es niedrig: Was zu
   viel ist, läuft ab und kommt im Startmenü als Flut zurück.
   ===================================================================== */
class Basin extends Tank {
  constructor() { super(); Object.assign(this, { TICK: 1 / 60, START: .17, wait: 0, cw: 0, ch: 0, pace: -1, key: '', depot: [], wallAt: '', drag: .5, vmax: 1700, kinds: true, blend: .00004, vivid: .6, part: .12, SOAK: .0006 }); }
  get high() { return Screens.seen === 'menu' ? view.ch : view.ch * .17; }      // so hoch darf es stehen

  fit() {
    if (this.cw === view.cw && this.ch === view.ch && this.pace === Pace.grain) return;
    this.cw = view.cw; this.ch = view.ch; this.pace = Pace.grain; this.wallAt = '';
    const all = view.cw * view.ch, most = clamp(4200 * Math.sqrt(all / 3e5), 3400, 6600) * Pace.grain, s = Math.sqrt(all / most / .95), was = this.area;
    super.fit(0, 0, view.cw, view.ch, s, Math.floor(most), Math.min(1.5, Math.sqrt((Pace.level ? 5e5 : 1.1e6) / all)));
    if (!was) { this.depot = Array.from({ length: Math.floor(this.START * view.ch * view.cw / this.area) }, () => [0, 0, 0, 0, 1]); }      // am Anfang ist es klares Wasser
    if (was && was < this.area) this.depot.length = Math.floor(this.depot.length * was / this.area);
  }
  wetAt(x, y) { return this.at(x, y) > .55; }
  add(area) {                                             // so viel Farbe steht dem nächsten Strahl zu; negativ: abpumpen
    this.owed = Math.min(this.owed + area, this.area * 20);
    while (this.owed <= -this.area && this.n) { this.drop(Math.random() * this.n | 0); this.owed += this.area; }
  }
  hit(q, dt) {                                            // laufender Strahl: neue Teilchen mit seinem Schwung
    const p = paintOf(q.c), w = q.wide, x = q.foot, y = this.surface(x), v = Math.min(620, q.speed(y) * .6);
    if (!q.wet) { q.wet = true; this.splash(x, Math.min(300, 60 + w * 14), 6 + w * .6); }
    q.due = Math.min(4, (q.due || 0) + Math.min(this.owed / this.area, w * 26 * Acts.size * dt * q.pulse / this.area));
    for (; q.due >= 1 && this.owed >= this.area; q.due--) { this.owed -= this.area; this.add1(x + rand(-.45, .45) * w, y - rand(2, 8), rand(-20, 20), v, p); }
    if (Math.random() < dt * w * .35 * q.pulse) this.kick(x, y, w * 1.2, 90 + w * 6);
  }
  kick(x, y, r, force) {                                  // ein paar Tropfen springen hoch
    let left = 3; for (let k = 0; k < 40 && left; k++) { const i = Math.random() * this.n | 0; if (Math.abs(this.x[i] - x) < r * 2 && this.y[i] < y + 10) { this.vy[i] -= rand(.6, 1.2) * force * 1.6; this.vx[i] += rand(-.6, .6) * force; left--; } }
  }
  crown(x0, x1, v) {                                      // etwas Schweres fällt hinein: Links und rechts schießt eine Krone hoch
    const k = clamp((Math.abs(v) - 160) / 900, 0, 1); if (!k || !this.n) return; const r = lerp(16, 46, k), deep = lerp(10, 34, k);
    for (let i = 0; i < this.n; i++) { const x = this.x[i], s = x < x0 + 4 ? -1 : x > x1 - 4 ? 1 : 0, d = s < 0 ? x0 - x : x - x1; if (!s || d > r * 2.4) continue; const y = this.surface(x), q = (1 - Math.max(0, d) / (r * 2.4)) * (1 - (this.y[i] - y) / deep); if (this.y[i] < y + deep && q > 0) { const up = q * lerp(160, 760, k) * rand(.55, 1.15); this.vy[i] -= up; this.vx[i] += s * up * rand(.15, .55); } }
    this.calm = 0; Sound.glug(.35 + .5 * k);
  }
  take(x, y, p, vx, vy) { if (Math.random() < .5 * Fluid.SIZE ** 2 / this.area) this.add1(x, y, vx * .7, vy * .7, p); else if (this.n) this.splash(x, Math.min(vy, 500) * .03, 6); }      // ein Teilchen der Strahlen taucht ein
  fill(level, colors = [0, 2, 4]) {                       // für Vorschauen und Tests: ruhiges Becken in senkrechten Streifen
    this.fit(); this.n = 0; const s = this.s, m = Math.min(this.cap, Math.floor(level * view.cw / this.area)), row = Math.floor((view.cw - s) / (s * .98)), ps = colors.map(paintOf);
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
  back() { const k = Math.floor(this.cap * .55); if (!Jelly.gone && this.depot.length + this.n > k) this.depot.length = Math.max(0, k - this.n); }      // wer aus einem Spiel zurückkommt, soll den Knopf noch erwischen
  tide(menu) {                                            // zu viel läuft unten ab und wird aufgehoben, im Startmenü kommt es wieder
    const k = Math.ceil(this.cap / 130);
    if (this.n > this.most) for (let i = 0; i < k && this.n > this.most; i++) { let q = 0; for (let m = 0; m < 6; m++) { const j = Math.random() * this.n | 0; if (!m || this.y[j] > this.y[q]) q = j; } if (!menu) this.depot.push([this.r[q], this.ye[q], this.b[q], this.top[q], this.wat[q]]); this.drop(q); this.calm = 0; }
    else if (menu && this.depot.length) for (let i = 0; i < k && this.depot.length && this.n < this.most; i++) { const p = this.depot.pop(), j = this.add1(rand(4, view.cw - 4), view.ch - rand(2, this.s * 2), 0, -170, p); this.top[j] = p[3]; this.wat[j] = p[4]; }
  }
  draw(c, alpha) {
    if (!this.cap || !this.n && !this.box) return;
    const key = Look.of('pool'), W = view.cw, H = view.ch, own = key !== 'farbe', b = own && Look.tideOf(0, key);
    const tint = key === 'sterne' ? .8 : .62, look = { tint, shade: .42, gx: Tilt.gx, gy: Tilt.gy, base: b, amp: key === 'lava' ? [0, 55, 0, Flows.time * .7] : null }; if (key === 'lava') b[1] = 70;
    const tone = own ? (o, x) => { const q = Look.tideOf(x / W, key); for (let m = 0; m < 3; m++) o[m] = lerp(o[m], q[m], tint); } : null;
    if (!own) { this.show(c, alpha, look, null); return; }
    const p = this.sheet || (this.sheet = document.createElement('canvas')), g = p.getContext('2d'); if (p.width !== W || p.height !== H) { p.width = W; p.height = H; }      // Bewohner des Beckens nur dort, wo Wasser ist
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); this.show(g, 1, look, tone); g.save(); g.globalCompositeOperation = 'source-atop'; Look.inPool(g, key); g.restore();
    this.copy = [p, 0, 0, W, H]; c.save(); c.globalAlpha *= alpha; c.drawImage(p, 0, 0, W, H); c.restore();
  }
}
const Pool = new Basin();
