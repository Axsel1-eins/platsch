/* =====================================================================
   KLECKS  –  ein Raster, Energie und hungrige Oktopusse
   Ein einziges Spielfeld ohne Level und ohne Ende. Ein Tipp auf ein Rohr
   kostet eine Energie und bringt einen Klecks auf ein freies Feld. Zwei
   gleiche werden zusammen einer mit der nächsten Zahl, zwei gleich große
   Grundfarben mischen sich. Unten warten Oktopusse, jeder will einen
   bestimmten Klecks. Satte Gäste füllen den Balken: Ist er voll, geht ein
   neuer Strahl auf oder einer wird stärker, dazu kommen neue Felder und
   Energie. Energie gibt es für Ketten, Geschenke und mit der Zeit. Ist sie
   leer, pumpt man von Hand, niemand muss warten. Ohne den Finger
   verschmilzt nichts, aber was er anstößt, rollt als Kette weiter.
   Ketten, Räume, Perlen und Kunststücke stehen in raum.js.
   ===================================================================== */
const HUES = {                                            // jede Farbe als Mischung aus Grundfarben
  gelb: ['gelb'], blau: ['blau'], rot: ['rot'], weiß: ['weiß'], bunt: ['gelb', 'rot', 'blau'], grün: ['blau', 'gelb'], orange: ['gelb', 'rot'], lila: ['blau', 'rot'], rosa: ['rot', 'weiß'], himmelblau: ['blau', 'weiß'], vanille: ['gelb', 'weiß'], stern: ['gelb']
};
const OPENS = ['gelb', 'blau', 'rot', 'weiß', 'bunt'];      // in dieser Reihenfolge gehen die Strahlen auf
const KINDS = ['gelb', 'blau', 'rot', 'weiß', 'grün', 'orange', 'lila', 'rosa', 'himmelblau', 'vanille'];      // alle Farben für die Sammlung
const PAIRS = { 'blau+gelb': 'grün', 'gelb+rot': 'orange', 'blau+rot': 'lila', 'rot+weiß': 'rosa', 'blau+weiß': 'himmelblau', 'gelb+weiß': 'vanille' };
const PIECES = [13, 14.6, 16.2, 17.6, 18.8, 19.8, 20.6, 21.2];      // so groß ist ein Klecks je Stufe über der kleinsten, alle passen auf ein Feld
const SEAS = [[['blau'], ['blau', 'weiß', 'weiß']], [['blau', 'blau', 'gelb'], ['blau', 'gelb', 'weiß', 'weiß']], [['blau', 'rot'], ['rot', 'weiß', 'weiß']], [['blau', 'blau', 'rot'], ['blau', 'weiß', 'weiß']], [['rot', 'gelb'], ['gelb', 'weiß']], [['rot', 'rot', 'blau'], ['gelb', 'rot', 'weiß']]];      // Wasser je Welt: unten, oben
const RAINBOW = ['#ff4d6d', '#ff9f2e', '#ffe14d', '#4be38a', '#3fb6ff', '#a76bff'];
const big = s => s[0].toUpperCase() + s.slice(1);
const GRID = { cols: 7, rows: 6, size: 47, x: 15.5, y: 58 };         // das Raster im Feld
const POWER = { max: 100, every: 30, pack: 50, price: 100, gift: 30, royal: 10, hand: 2 };      // Energie: höchstens, Sekunden je Stück, Nachschub für Münzen, Geschenk für einen vollen Balken und vom königlichen Gast; hand: so oft pumpt man, wenn sie leer ist
const NAMES = [['Frau', 'Herr', 'Oma', 'Opa', 'Kapitän', 'Doktor', 'Prinzessin', 'Koch', 'Tante', 'Onkel', 'Baby'], ['Blubb', 'Tinto', 'Schwapp', 'Glitsch', 'Plansch', 'Koralla', 'Saugnapf', 'Muschel', 'Wabbel', 'Perle', 'Schlürf', 'Kringel', 'Achtarm']];
const SKINS = ['#9b5cff', '#ff7ab8', '#2ec4b6', '#ff8c42', '#5b8cff', '#e0559b', '#58c76b', '#b07cff', '#ff6b6b', '#3fa7d6'];

/* ---- Ein Klecks mit Farbe und Zahl ---- */
class Piece extends Blob {
  constructor(den, x, y, hue, stage) {
    const m = den.paint(hue); super(x, y, den.size(stage), m.want); this.den = den; this.hue = hue; this.stage = stage; this.top = m.top; this.cell = -1; this.ice = 0; this.fly = null; this.gulp = null; this.sunk = false; this.gel = new Gel(hue === 'stern' ? Piece.STAR : Piece.SHAPE, this.r); this.age = 2; this.tone();
  }
  get loose() { return !this.fly && !this.gulp && !this.sunk; }
  tone() { if (this.hue !== 'bunt') { super.tone(); return; } const c = channels(RAINBOW[(this.time * 1.2 | 0) % RAINBOW.length]); this.rgb = c; this.c = c.slice(); }
  live(dt) {
    const D = this.den; this.eye = D.touch; Drop.prototype.step.call(this, dt); this.lift = this.v = this.s = 0;
    this.age += dt; const goal = D.size(this.stage); this.area = goal * goal; this.r += (goal - this.r) * Math.min(1, dt * 11); if (this.hue === 'bunt') this.tone();
    for (const m of this.meals) m.t += dt * 2.8; if (this.meals.length) this.meals = this.meals.filter(m => m.t < 1);
    if (this.fly) {                                       // im Bogen aus dem Rohr auf sein Feld
      const q = this.fly, [x, y] = D.rest(this); q.t += dt * 2.5; if (q.t < 0) { this.r = 1; return; } const e = Math.min(1, q.t), f = e * e * (3 - 2 * e); this.x = lerp(q.x, x, f); this.y = lerp(q.y, y, e * e) - Math.sin(e * Math.PI) * 9; this.r = goal * lerp(.45, 1, Math.min(1, e * 1.6)); this.blink = e < .7 ? -.05 : this.blink; this.sit = 0; if (q.y0 !== undefined && dt) { this.vx = clamp((this.x - q.x0) / dt, -700, 700); this.vy = clamp((this.y - q.y0) / dt, -700, 700); } q.x0 = this.x; q.y0 = this.y;
      if (q.t >= 1) { this.fly = null; this.r = goal; this.blink = 2; this.joy = .5; this.vx = 0; this.vy = 120;  this.tv = rand(-1.5, 1.5); Sound.glug(.85); } return;
    }
    if (this.gulp) {                                      // auf dem Weg in den Mund
      const q = this.gulp, g = q.to; q.t += dt * 3.2; const e = Math.min(1, q.t), f = e * e * (3 - 2 * e); this.x = lerp(q.x, g.x, f); this.y = lerp(q.y, g.mouth, f) - Math.sin(e * Math.PI) * 26; this.r = goal * (1 - .72 * f); if (q.t >= 1) D.eaten(this, g); return;
    }
    if (this.sunk) { this.vy = Math.min(420, this.vy + 900 * dt); this.y += this.vy * dt; this.x = clamp(this.x + this.vx * dt * .3, this.r, D.w - this.r); if (this.y > D.tank.surface(clamp(this.x, 4, D.w - 4)) + this.r * .4) D.dissolve(this); return; }
    if (this === D.grip) {                                // am Finger
      const p = D.touch, x = clamp(p.x, this.r, D.w - this.r), y = clamp(p.y - this.r * .3, this.r + 2, D.h - this.r * .5), f = Math.min(1, dt * 24), dx = (x - this.x) * f, dy = (y - this.y) * f; this.x += dx; this.y += dy; this.vx = lerp(this.vx, dx / dt, .2); this.vy = lerp(this.vy, dy / dt, .2);
      this.a = lerp(this.a, clamp(this.vx * .0008, -.6, .6), .2); this.sit += -this.sit * Math.min(1, dt * 14); return;
    }
    let [x, y] = D.rest(this); const g = D.grip; x += clamp(Tilt.gx, -1, 1) * 5; if (g) { const dx = this.x - g.x, dy = this.y - g.y, l = Math.hypot(dx, dy) || 1, m = 1 - l / (this.r + g.r + 6); if (m > 0 && !D.both(g, this)) { x += dx / l * m * 13; y += dy / l * m * 5; } }      // auf seinem Feld: Es federt, neigt sich mit und macht dem Finger Platz
    this.vx += ((x - this.x) * 300 - this.vx * 19 + Tilt.px * .5) * dt; this.vy += ((y - this.y) * 300 - this.vy * 19 + Tilt.py * .5) * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    this.a += (clamp(this.vx * .0011, -.4, .4) - this.a) * Math.min(1, dt * 9); this.sit += ((Math.abs(this.y - y) < 5 ? 1 : 0) - this.sit) * Math.min(1, dt * 14);
    if ((this.think -= dt) <= 0) { this.think = rand(4, 13); this.vy -= 110; this.ov += 3; this.joy = .8; }      // ein kleiner Hüpfer
  }
  walls() {                                               // sein Feld trägt ihn, der Rand hält ihn, und wer am Finger vorbeikommt, drückt die anderen ein
    const D = this.den, l = [], R = this.R; if (this.fly || this.gulp || this.sunk) return l; const g = D.grip, near = (b, k) => { const x = b.x - this.x, y = b.y - this.y; if (Math.hypot(x, y) < R + b.R + 4) l.push((G, i) => Blob.ball(G, i, x, y, b.R * k)); };
    if (this === g) { this.edges(l); for (const b of D.list) if (b !== this && b.loose && !D.both(this, b)) near(b, .8); return l; }
    const home = D.homes[this.cell]; if (home) { const y0 = home[1] - 4 - this.y; l.push((G, i) => G.y[i] > y0 && (G.y[i] = y0, true)); } if (g && g.loose && !D.both(g, this)) near(g, .9); return l;
  }
  skin(c, r) { if (this.hue === 'stern') { const g = c.createLinearGradient(-r * .4, -r, r * .4, r); g.addColorStop(0, '#fff6c2'); g.addColorStop(.45, '#ffd23e'); g.addColorStop(1, '#ff9d1f'); return g; } if (this.hue !== 'bunt') return super.skin(c, r); const g = c.createLinearGradient(-r, -r, r, r); RAINBOW.forEach((q, i) => g.addColorStop((i + .5) / RAINBOW.length, q)); return g; }
  wear(c, r) {                                            // jede Stufe trägt etwas anderes auf dem Kopf
    const k = (this.stage - 1) % 8, y = -r * 1.02, s = r / 20 * (k > 4 ? .8 : .92); if (k < 1) return; c.save(); c.translate(0, y); c.scale(s, s); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(30,12,70,.75)'; c.lineWidth = 1.5; const fill = q => { c.fillStyle = q; c.fill(); c.stroke(); };
    if (k === 1) { c.beginPath(); c.moveTo(0, 3); c.quadraticCurveTo(-1, -3, 0, -6); c.stroke(); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(d * 4, -13, d * 11, -9); c.quadraticCurveTo(d * 8, -2, 0, -5); fill(d < 0 ? '#5fd46a' : '#8cf07f'); } }
    if (k === 2) { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(d * 9, -10, d * 13, -2); c.quadraticCurveTo(d * 9, 7, 0, 0); fill('#ff5f9e'); } c.beginPath(); c.arc(0, 0, 3, 0, 7); fill('#ffd1e4'); }
    if (k === 3) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 4, 3); c.quadraticCurveTo(d * 8, -5, d * 14, -9); c.quadraticCurveTo(d * 15, 1, d * 11, 6); c.closePath(); fill('#fff3d6'); }
    if (k === 4) { c.beginPath(); c.moveTo(-10, 4); c.lineTo(-12, -9); c.lineTo(-5, -3); c.lineTo(0, -12); c.lineTo(5, -3); c.lineTo(12, -9); c.lineTo(10, 4); c.closePath(); fill('#ffd23e'); c.beginPath(); c.arc(0, -1, 1.8, 0, 7); c.fillStyle = '#ff4d6d'; c.fill(); }
    if (k === 5) { c.beginPath(); c.moveTo(-11, 4); c.quadraticCurveTo(-10, -8, 0, -8); c.quadraticCurveTo(10, -8, 11, 4); c.closePath(); fill('#ff6b4a'); const w = 13 * Math.cos(this.time * 9); c.beginPath(); c.ellipse(0, -10, Math.max(1.5, Math.abs(w)), 2.2, 0, 0, 7); fill('#58d0ff'); }
    if (k === 6) { c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(3, -7, 0, -10); c.stroke(); c.save(); c.translate(0, -14); c.scale(.95, .95); River.star(c, 0, 0, 8); fill('#ffe04a'); c.restore(); }
    if (k === 7) { c.beginPath(); c.roundRect(-8, -16, 16, 17, 2); fill('#3b2a78'); c.fillStyle = '#ff5f7e'; c.fillRect(-7.2, -5, 14.4, 4); c.beginPath(); c.roundRect(-14, 0, 28, 4, 2); fill('#3b2a78'); }
    c.restore();
  }
  badge(c) {                                              // seine Zahl
    const star = this.hue === 'stern', t = star ? '+1' : String(this.stage), r = Math.max(7.6, this.r * .27), w = Math.max(r * 2, t.length * r * 1.15 + r * .7), x = this.x + this.r * .74, y = this.y - this.r * .6 + this.r * .1 * this.sit; c.fillStyle = star ? '#ffe27a' : '#fff'; c.beginPath(); c.roundRect(x - w / 2, y - r, w, r * 2, r); c.fill(); c.lineWidth = 1.3; c.strokeStyle = 'rgba(30,12,70,.3)'; c.stroke();
    c.font = '900 ' + (r * 1.5).toFixed(1) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#24134f'; c.fillText(t, x, y + r * .08);
  }
}

Piece.SHAPE = Gel.drop(.16); Piece.STAR = Array.from({ length: 30 }, (_, i) => { const t = i / 30 * Math.PI * 2, k = .98 + .2 * Math.cos(5 * t); return [Math.sin(t) * k, -Math.cos(t) * k]; });

/* ---- Ein Oktopus mit einem Wunsch ---- */
class Guest extends Octo {
  constructor(den) { super(den); den.octo = null; Object.assign(this, { wish: null, home0: 180, gape: 0, chew: 0, no: 0, off: -1, hat: 0, name: '' }); }
  get mouth() { return this.y + this.r * .3; }
  come(x, wish) {                                         // taucht mit seinem Wunsch auf
    const w = wish.who; this.p = paintOf(SKINS[w % SKINS.length]); this.hat = w % 7; this.name = NAMES[0][w % NAMES[0].length] + ' ' + NAMES[1][w % NAMES[1].length]; this.enter(); this.r = 25; this.home0 = this.x = this.gx = x; this.y = this.den.h + 26; for (const a of this.arms) for (const q of a.pts) { q[0] = q[2] = x; q[1] = q[3] = this.y; }
    Object.assign(this, { wish, off: -1, gape: 0, chew: 0, no: 0, joy: 1, fear: 0 }); this.tone();
  }
  bye() { this.off = 0; this.wish = null; this.joy = 9; }
  choose() { this.act = Math.random() < .4 ? 'up' : 'peek'; this.left = rand(2.5, 5); this.gx = this.home0 + rand(-5, 5); }
  fright() { this.fear = .8; }
  live(dt) { if (!this.home) return; for (this.clock = Math.min(.05, this.clock + dt); this.clock >= 1 / 60; this.clock -= 1 / 60) this.tick(1 / 60); }
  tick(dt) {
    const D = this.den, g = D.grip, want = g && D.wants(this, g); this.sample = 9; super.tick(dt); if (!this.home) return; this.chew = Math.max(0, this.chew - dt); this.no = Math.max(0, this.no - dt); const eats = D.list.some(b => b.gulp && b.gulp.to === this);
    this.gape += ((want || eats ? 1 : 0) - this.gape) * Math.min(1, dt * 14); if (want) this.joy = .2;
    if (this.off >= 0) { this.off += dt; if (this.off > .5) this.y += (this.off - .5) * 420 * dt; if (this.y > D.h + this.r * 1.8) this.leave(); }
  }
  work() {                                                // streckt die Arme nach dem aus, was er haben will, aber erst, wenn es nah bei ihm ist
    const A = this.arms, r = this.r, g = this.den.grip; for (const a of A) a.goal = null; this.movers = []; const wave = [this.x + r * 1.6 + Math.sin(this.time * 9) * 5, this.y - r * 1.2];
    if (g && this.den.wants(this, g) && Math.hypot(g.x - this.x, g.y - this.y) < r * 4.4) for (const [i, d] of [[1, -1], [this.LEGS - 2, 1]]) { const dx = g.x + d * g.r * .7 - this.x, dy = g.y - this.y, l = Math.hypot(dx, dy) || 1, R = Math.min(l, r * 2.4); A[i].goal = [this.x + dx / l * R, this.y + dy / l * R]; } else if (this.off >= 0 && this.off < 1) A[this.LEGS - 2].goal = wave;
  }
  show(c) {
    if (!this.home) return; const r = this.r, shake = this.no ? Math.sin(this.no * 46) * 3 : 0; c.save(); c.translate(shake, 0); super.show(c); c.translate(this.x, this.y); c.rotate(this.a); c.lineCap = c.lineJoin = 'round';
    if (this.gape > .05 || this.chew) { const k = this.chew ? .3 + .3 * Math.abs(Math.sin(this.chew * 16)) : this.gape, y = r * .34, lx = this.look[0] * r * .16; c.fillStyle = '#35102f'; c.beginPath(); c.ellipse(lx, y, r * (.2 + .16 * k), r * .38 * k + .6, 0, 0, 7); c.fill(); c.fillStyle = '#ff7f9f'; c.beginPath(); c.ellipse(lx, y + r * .2 * k, r * .2 * k, r * .13 * k, 0, 0, 7); c.fill(); }
    this.dress(c, r / 25); c.restore();
  }
  dress(c, s) {                                           // was er auf dem Kopf hat
    if (!this.hat) return; c.translate(0, -this.r * 1.32); c.scale(s, s); c.strokeStyle = 'rgba(30,12,70,.7)'; c.lineWidth = 1.6; const fill = q => { c.fillStyle = q; c.fill(); c.stroke(); };
    if (this.hat === 1) { c.beginPath(); c.moveTo(-12, 3); c.lineTo(-14, -10); c.lineTo(-6, -3); c.lineTo(0, -13); c.lineTo(6, -3); c.lineTo(14, -10); c.lineTo(12, 3); c.closePath(); fill('#ffd23e'); }
    if (this.hat === 2) { c.beginPath(); c.roundRect(-10, -20, 20, 20, 2); fill('#2b1f5e'); c.fillStyle = '#ff5f7e'; c.fillRect(-9, -7, 18, 5); c.beginPath(); c.roundRect(-17, -2, 34, 5, 2.5); fill('#2b1f5e'); }
    if (this.hat === 3) { c.beginPath(); c.moveTo(-11, 2); c.lineTo(-11, -7); c.bezierCurveTo(-22, -12, -12, -24, -4, -18); c.bezierCurveTo(0, -26, 12, -24, 10, -16); c.bezierCurveTo(20, -14, 16, -7, 11, -7); c.lineTo(11, 2); c.closePath(); fill('#fff'); }
    if (this.hat === 4) { c.translate(9, 2); for (let i = 0; i < 5; i++) { const a = i * 1.257; c.beginPath(); c.arc(Math.cos(a) * 5, Math.sin(a) * 5, 4.2, 0, 7); fill('#ff9ccb'); } c.beginPath(); c.arc(0, 0, 3.4, 0, 7); fill('#ffe04a'); }
    if (this.hat === 5) { c.beginPath(); c.moveTo(-14, 2); c.quadraticCurveTo(-13, -11, 0, -11); c.quadraticCurveTo(13, -11, 14, 2); c.closePath(); fill('#f5f7ff'); c.beginPath(); c.moveTo(-14, 1); c.quadraticCurveTo(0, 8, 15, 1); c.quadraticCurveTo(0, 4, -14, 1); fill('#1f3f8f'); c.beginPath(); c.arc(0, -5, 2.6, 0, 7); c.fillStyle = '#ffd23e'; c.fill(); }
    if (this.hat === 6) { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(d * 11, -12, d * 16, -2); c.quadraticCurveTo(d * 11, 8, 0, 0); fill('#ff5f9e'); } c.beginPath(); c.arc(0, 0, 3.6, 0, 7); fill('#ffd1e4'); }
  }
}

const Klecks = new (class extends Flock {
  constructor() {
    super(); Object.assign(this, { exact: true, tank: new Tank(), W: 360, H: 545, SEA: 449, pipes: [], jetsOn: [], notes: [], clouds: [], guests: [], lids: [], time: 0, wait: 0, open: false, k: 1, ox: 0, oy: 0, runs: 0, from: null, flowing: null, aim: null, rocks: [], sparks: [], run: null, lesson: false, quake: 0, deal: 0, from0: null, paints: {}, icons: {} });
    this.hand = { on: false, x: 0, y: 0, vx: 0, vy: 0, down: false, still: 1, finger: null }; const { cols, rows, x, y, size } = GRID;
    this.homes = Array.from({ length: cols * rows }, (_, i) => [x + (i % cols + .5) * size, y + ((i / cols | 0) + 1) * size]);      // je Feld: Mitte und unterer Rand
    this.order = this.homes.map((_, i) => { const u = i % cols - 3, v = (i / cols | 0) - 2.5; return [i, Math.max(Math.abs(u), Math.abs(v) * 1.25) * 100 + Math.abs(u) + Math.abs(v)]; }).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(q => q[0]);      // in dieser Reihenfolge gehen die Felder auf, von der Mitte nach außen
    this.guests = [new Guest(this), new Guest(this), new Guest(this)]; this.octo = null; this.trial = null; this.mood = 0;
  }
  get w() { return this.W; }
  get h() { return this.H; }
  get water() { return this.tank; }
  get walls() { return []; }
  get touch() { return this.hand; }
  get deep() { return true; }
  get data() { return this.trial || Store.data.klecks; }      // trial: ein Probefeld nur für das Tutorial
  get n() { return this.data.n; }                         // so oft ist schon etwas aufgegangen
  get movers() { return this.guests.flatMap(g => g.home ? g.movers : []); }
  get base() { return GRID.y + GRID.rows * GRID.size; }      // Unterkante des Rasters
  mid(i) { return [this.homes[i][0], this.homes[i][1] - GRID.size / 2]; }

  /* ---- Spielstand ---- */
  fresh() { return { v: 5, n: 1, hearts: 0, fed: 0, merged: 0, drips: 0, turn: 0, e: POWER.max, at: 0, best: {}, wishes: [], board: [], ...Raum.fresh() }; }
  clean(s) {                                              // v: 5 kennt Räume und Perlen, v: 4 ist das Raster davor. Ein Klecks steht darin als [Feld, Farbe, Zahl], gefroren mit einer 1 dahinter. v: 3 war das freie Feld ohne Level, v: 2 die Fassung mit Leveln
    const d = this.fresh(), int = (v, a, b, c) => Number.isInteger(v) ? clamp(v, a, b) : c; if (s && s.v === 2) { d.n = clamp(int(s.max, 1, 5, 1), 1, 5); d.fed = Math.min(999, Object.keys(s.stars || {}).length * 3); return d; }
    if (!s || ![3, 4, 5].includes(s.v)) return d; d.n = int(s.n, 1, 1e6, 1); d.hearts = int(s.hearts, 0, this.need(d.n) - 1, 0); for (const k of ['fed', 'merged', 'turn', 'drips']) d[k] = int(s[k], 0, 1e9, 0);
    if (s.v > 3) { d.e = int(s.e, 0, 999, POWER.max); d.at = Number.isFinite(s.at) && s.at > 0 ? s.at : 0; }
    const low = this.low(d.n), top = low + PIECES.length - 1, fits = q => q && KINDS.includes(q.c) && Number.isInteger(q.s) && q.s >= low && q.s <= top, real = q => fits(q) && q.s > low + (d.n > OPENS.length ? 1 : 0) && HUES[q.c].every(c => OPENS.indexOf(c) < d.n); for (const c of KINDS) if (s.best && Number.isInteger(s.best[c]) && s.best[c] > 0) d.best[c] = Math.min(s.best[c], 1e6);
    if (Array.isArray(s.wishes)) d.wishes = s.wishes.slice(0, 3).map(q => real(q) ? { c: q.c, s: q.s, n: int(q.n, 1, 3, 1), got: int(q.got, 0, int(q.n, 1, 3, 1) - 1, 0), who: int(q.who, 0, 9999, 0), vip: q.vip === true, gift: Object.keys(GIFTS).includes(q.gift) ? q.gift : '', big: q.big === true && Object.keys(GIFTS).includes(q.gift) } : null);
    const cells = this.order.slice(0, this.cells(d.n)); if (!Array.isArray(s.board)) { Raum.clean(d, s, int, cells); return d; } const free = cells.slice(), old = s.v === 3; let l = s.board.filter(q => Array.isArray(q)).map(q => old ? [-1, q[0], q[1]] : q.slice(0, q[3] === 1 ? 4 : 3)).filter(q => Object.keys(HUES).includes(q[1]) && Number.isInteger(q[2]) && (q[1] === 'stern' ? q[2] === 0 : q[2] >= low && q[2] <= top)); if (old) l.sort((a, b) => b[2] - a[2]);      // passt nicht alles hinein, bleiben die größten
    const used = new Set(l.map(q => q[0])); for (const q of l) { let i = free.indexOf(q[0]); if (i < 0) i = free.findIndex(k => !used.has(k)); if (i < 0) continue; d.board.push([free[i], ...q.slice(1)]); free.splice(i, 1); } Raum.clean(d, s, int, cells); return d;
  }
  save() {
    if (!this.open) return; const d = this.data; d.board = this.list.filter(b => b.cell >= 0).map(b => b.ice ? [b.cell, b.hue, b.stage, 1] : [b.cell, b.hue, b.stage]); Raum.save(); d.wishes = this.guests.map(g => { const w = g.home && g.off < 0 && g.wish; return w ? { c: w.c, s: w.s, n: w.n, got: w.got, who: w.who, vip: w.vip, gift: w.gift || '', big: !!w.big } : null; }); if (!this.trial) Store.flush();
  }
  leave() { if (!this.open) return; this.grip = null; this.save(); this.open = false; this.trial = null; }

  /* ---- Energie ---- */
  clock() { return Date.now(); }
  get beat() { return POWER.every * 1000; }
  pump() {                                                // rechnet nach, was seit dem letzten Mal dazugekommen ist, auch über Nacht
    const d = this.data, now = this.clock(), max = Raum.max; if (!d.at || d.at > now || d.e >= max) d.at = now; const k = Math.floor((now - d.at) / this.beat); if (k > 0) { d.e = Math.min(max, d.e + k); d.at = d.e >= max ? now : d.at + k * this.beat; }
    const left = d.e >= max ? 0 : Math.ceil((this.beat - (now - d.at)) / 1000), key = d.e + '|' + left; if (key === this.said) return; this.said = key; $('klE').textContent = num(d.e); $('klWait').textContent = left ? '+1 in ' + (left / 60 | 0) + ':' + String(left % 60).padStart(2, '0') : d.e >= this.brim ? 'Randvoll' : d.e > max ? 'Extra' : 'Voll'; $('klPow').dataset.low = String(d.e < 6); $('klPow').style.setProperty('--f', (100 * Math.min(1, d.e / max)).toFixed(0) + '%');
  }
  energy() { const d = this.data; if (!this.map) this.map = this.plan(d.n); this.pump(); return d.e; }
  get brim() { return 2 * Raum.max; }                     // mehr als das Doppelte passt nicht in den Speicher
  charge(k) {                                             // geschenkte Energie. Was nicht mehr hineinpasst, wird zu Münzen
    const d = this.data, more = clamp(this.brim - d.e, 0, k), coins = Math.ceil((k - more) / 4); d.e += more; this.pump(); if (!coins || this.trial) return; Wallet.earn(coins); this.say('Speicher randvoll: +' + coins + ' ●', this.W / 2, 92, false, 1.5, 'voll');
  }
  async refill() {                                        // mehr Energie für Münzen
    Sound.pick(); this.pump(); const d = this.data, have = Wallet.data.coins, q = POWER, text = 'Jeder Klecks aus dem Rohr kostet eine Energie. Du bekommst sie für Ketten, für Geschenke der Gäste, für alles, was du ins Wasser wirfst, und alle ' + this.beat / 1000 + ' Sekunden von selbst. Ist sie leer, pumpst du von Hand: Halt einfach das Rohr gedrückt. Ist der Speicher randvoll, werden aus geschenkter Energie Münzen.';
    if (this.trial || have < q.price) { await Ask.open('Energie', text + (this.trial ? '' : ' ' + q.pack + ' Energie kosten ' + coinText(q.price) + ', du hast ' + num(have) + '.'), 'Alles klar', null); return; }
    if (!await Ask.open('Energie', text + ' Du hast ' + coinText(have) + '.', q.pack + ' Energie für ' + q.price + ' Münzen', 'Abbrechen') || !Wallet.pay(q.price)) return; d.e = Math.min(999, d.e + q.pack); this.pump(); Sound.cling(); Store.flush();
  }

  /* ---- Wie es weitergeht ---- */
  title(q) { return BLENDS[q.slice().sort().join('+')] || big(q[0]); }
  recipe(q) { const c = {}; q.mix.forEach(k => { c[k] = (c[k] || 0) + 1; }); const l = Object.keys(c).sort((a, b) => c[b] - c[a]); return l.length < 2 ? 'nur ' + big(l[0]) : l.map(k => (c[k] > 1 ? c[k] + ' × ' : '') + big(k)).join(' + '); }
  world(w) { const a = ['Tropfen', 'Blubber', 'Klecks', 'Glibber', 'Schmatz', 'Quatsch', 'Wabbel', 'Prust', 'Schlürf', 'Kicher', 'Gluck'], b = ['tal', 'bucht', 'heim', 'grund', 'riff', 'quelle', 'hafen', 'teich', 'grotte', 'lagune']; return { name: a[w * 3 % a.length] + b[(w * 7 + (w / 110 | 0)) % b.length], hue: (250 + w * 47) % 360 }; }
  need(n) { return Math.min(10, n > OPENS.length ? 7 + (n - OPENS.length >> 1) : n + 1); }                 // so viele Herzen, bis wieder etwas aufgeht
  low(n) { return 1 + Math.floor(Math.max(0, n - OPENS.length) / OPENS.length); }      // sind alle Strahlen offen, wird reihum einer stärker
  power(c, n) { return this.low(n) + (n > OPENS.length && OPENS.indexOf(c) < (n - OPENS.length) % OPENS.length ? 1 : 0); }      // mit dieser Zahl tropft es aus dem Rohr
  gift(n) { return n < OPENS.length ? { c: OPENS[n], fresh: true } : { c: OPENS[(n - OPENS.length) % OPENS.length], fresh: false }; }      // was als Nächstes aufgeht
  cells(n) { return Math.min(this.order.length, 18 + 2 * n); }      // so viele Felder sind offen
  both(a, b) {                                            // was wird aus zweien? Leer, wenn sie nicht zusammenpassen
    if ((a.hue === 'stern') !== (b.hue === 'stern')) { const q = a.hue === 'stern' ? b : a; return q.stage < this.map.low + PIECES.length - 1 ? q.hue : ''; }      // ein Stern macht jeden größer
    if (a.hue === 'stern' || a.stage !== b.stage || a.stage >= this.map.low + PIECES.length - 1) return ''; if (a.hue === b.hue) return a.hue; if (a.hue === 'bunt') return b.hue; if (b.hue === 'bunt') return a.hue; return PAIRS[[a.hue, b.hue].sort().join('+')] || '';
  }
  plan(n) {                                               // Rohre, Felder und Raum, bis der Balken wieder voll ist
    const on = OPENS.slice(0, n), prime = on.filter(c => c !== 'bunt'), reach = prime.slice(); for (const a of prime) for (const b of prime) if (a < b) { const c = PAIRS[[a, b].sort().join('+')]; if (c) reach.push(c); }
    const room = this.W / on.length, more = Raum.plan(n, this.order), open = this.homes.map(() => false); for (const i of this.order.slice(0, this.cells(n))) open[i] = true;
    return { n, low: this.low(n), on, reach, ...more, open, pipes: on.map((c, i) => [Math.round((i + .5) * room), c]), slots: n === 1 ? [180] : n < 4 ? [100, 260] : [62, 180, 298], say: this.words(n, more) };
  }
  wish(i, n, others = []) {                               // was der nächste Gast haben will; je mehr schon offen ist, desto mehr verlangt er
    const R = rng(i * 7919 + n * 131 + 7), m = this.map && this.map.n === n ? this.map : this.plan(n), pick = a => a[R() * a.length | 0], who = R() * 9999 | 0; if (n === 1) return { c: 'gelb', s: 2 + i % 2, n: 1, got: 0, who, vip: false, gift: '', big: false };
    const each = Raum.perl('krone', 10), vip = i % each === each - 1, mixed = m.reach.filter(c => HUES[c].length > 1), free = m.reach.filter(c => !others.some(w => w.c === c)), most = 1 + (n > 1) + (n > 3) + (n > 6) + (n > 14), least = n > OPENS.length ? 2 : 1; let c = R() < .5 ? pick(mixed) : pick(free.length ? free : m.reach); if (others.some(w => w.c === c)) c = pick(free.length ? free : m.reach);
    const k = clamp(least + Math.floor(R() * (most - least + 1)) + (vip ? 1 : 0), HUES[c].length > 1 ? Math.max(least, 1) : least, 5), many = !vip && k < 3 && n > 3 ? R() : 1; return { c, s: m.low + k, n: many < .08 ? 3 : many < .35 ? 2 : 1, got: 0, who, vip, gift: n < 4 ? '' : Raum.bait(R, { s: m.low + k, vip }, m.low), big: false };
  }
  words(n, more) {
    const say = ['Gleiche Kleckse werden zusammen größer.', 'Neu: Blau! Gleich großes Blau und Gelb ergeben zusammen Grün.', 'Neu: Rot! Mit Gelb wird es Orange, mit Blau Lila.', 'Neu: Weiß! Es macht Farben zart. Rot und Weiß ergeben Rosa.', 'Neu: der Regenbogen-Klecks. Er passt zu jeder Farbe.'][n - 1]; if (say) return say;
    return Raum.words(more);
  }
  paint(hue) { return this.paints[hue] || (this.paints[hue] = mixture(HUES[hue])); }
  size(stage) { return !stage ? 16 : PIECES[clamp(stage - (this.map ? this.map.low : 1), 0, PIECES.length - 1)]; }
  hex(q) { return q === 'bunt' ? '#ffffff' : 'rgb(' + this.paint(q).rgb.join() + ')'; }

  /* ---- Raster ---- */
  rest(b) { const [x, y] = this.homes[b.cell] || [b.x, b.y]; return [x, y - 4 - this.size(b.stage) * .9]; }      // hier steht ein Klecks auf seinem Feld
  cellAt(x, y) { const c = Math.floor((x - GRID.x) / GRID.size), r = Math.floor((y - GRID.y) / GRID.size); return c < 0 || r < 0 || c >= GRID.cols || r >= GRID.rows ? -1 : r * GRID.cols + c; }
  on(i) { return this.list.find(b => b.cell === i); }
  get spare() { const n = this.map.open.filter(Boolean).length; return n - this.rocks.length - this.list.filter(b => b.cell >= 0).length; }      // so viele Felder sind noch frei
  room(x, y) { let best = -1, near = 1e9; this.homes.forEach((h, i) => { if (!this.map.open[i] || this.on(i) || Raum.rock(i)) return; const d = Math.hypot(h[0] - x, h[1] - y); if (d < near) { near = d; best = i; } }); return best; }
  put(hue, stage, cell) { const b = new Piece(this, 0, 0, hue, stage); b.cell = cell; [b.x, b.y] = this.rest(b); b.sit = 1; b.think = rand(2, 12); return this.add(b); }

  start() {
    this.runs++; const d = this.data, m = this.map = this.plan(d.n), t = this.tank; if (!t.cap) { t.fit(0, 0, this.W, this.H, 4.6, 2300, 2); Object.assign(t, { drag: .9, blend: .00004, vivid: .6, part: .07, smear: .02 }); } t.ground(); this.icons = {};
    this.pipes = m.pipes.map(([x, c]) => ({ x, to: x, c, s: this.power(c, d.n), hex: this.hex(c), p: this.paint(c).want, idle: 9, slide: 0, press: 0, glow: 0 })); this.flood(94, SEAS[this.zone(d.n) % SEAS.length].map(q => mixture(q).want));
    Object.assign(this, { list: [], grip: null, splats: [], ring: null, jetsOn: [], notes: [], clouds: [], lids: [], time: 0, wait: 0, saved: 0, tock: 0, said: '', rocks: [], run: null, from: null, flowing: null, aim: null, open: true, mood: this.tint(d.n) });
    if (!d.board.length && !d.merged && !d.drips) d.board = [16, 25].map(i => [i, 'gelb', this.power('gelb', d.n)]); for (const [i, hue, stage, ice] of d.board) this.put(hue, stage, i).ice = ice || 0;
    Raum.load(); for (const g of this.guests) { g.leave(); g.wish = null; } this.seat(true); this.layout(); this.show();
  }
  practice() { this.trial = this.fresh(); }               // Tutorial noch einmal, ohne das eigene Feld anzurühren
  zone(n) { return Math.floor((n - 1) / 4); }
  tint(n) { return n > OPENS.length ? Raum.hue(n) : this.world(this.zone(n)).hue + (n - 1) % 4 * 11; }
  /* Der Balken ist voll: neuer Strahl oder stärkerer Strahl, dazu neue Felder, Energie und danach ein neuer Raum. Was auf dem Raster liegt, bleibt */
  advance() {
    const d = this.data, low = this.low(d.n), q = this.gift(d.n), was = this.map.open; d.n++; d.hearts = 0; if (this.trial) { this.trial = null; Object.assign(this, { list: [], open: false }); this.start(); this.say('Das war’s schon! Weiter auf deinem Feld.', this.W / 2, 150, true, 3); Sound.win(); return; }
    this.pump(); const m = this.map = this.plan(d.n), up = this.low(d.n) > low; for (const [x, c] of m.pipes) { const p = this.pipes.find(p => p.c === c), s = this.power(c, d.n); if (p) { p.to = x; if (s > p.s) p.glow = 2.5; p.s = s; } else this.pipes.push({ x, to: x, c, s, hex: this.hex(c), p: this.paint(c).want, idle: 9, slide: 1, press: 0, glow: 2.5 }); }
    for (const b of this.list) { if (b.hue === 'stern') continue; const least = HUES[b.hue].length > 1 && b.hue !== 'bunt' ? m.low + (up ? 1 : 0) : this.power(b.hue, d.n); if (!b.gulp && b.stage < least) { b.stage = least; b.joy = 1.5; b.ov += 4; } }      // was zu klein würde, wächst mit
    for (const g of this.guests) { const w = g.wish; if (w && g.off < 0) w.s = Math.max(w.s, m.low + 1 + (d.n > OPENS.length ? 1 : 0)); }
    this.lids = m.open.map((v, i) => v && !was[i] ? { i, t: 0 } : null).filter(Boolean); this.icons = {}; m.slots.forEach((x, i) => { this.guests[i].home0 = x; this.guests[i].gx = x; }); this.wake = -1; Raum.enter(); this.lesson = d.n === 2; if (d.n > OPENS.length) { d.owed++; this.deal = 0; } const name = q.c === 'bunt' ? 'Regenbogen' : big(q.c); this.say(q.fresh ? 'Neuer Strahl: ' + name + '!' : name + ' tropft jetzt als ' + this.power(q.c, d.n) + '!', this.W / 2, 150, true, 3); this.say('+' + POWER.gift + ' Energie' + (this.lids.length ? ', ' + this.lids.length + ' neue Felder' : ''), this.W / 2, 184, false, 3); Sound.win(); if (!Prefs.calm) burstConfetti();
    this.charge(POWER.gift); Wallet.earn(20 + 5 * Math.min(16, d.n)); this.show(); this.save();
  }
  seat(quick) {                                           // wer satt ist, macht einem neuen Gast Platz
    const d = this.data; this.wake = 0; this.map.slots.forEach((x, i) => { const g = this.guests[i]; if (g.home) return; const old = quick && d.wishes[i], w = old ? { ...old } : this.wish(d.turn++, d.n, this.guests.filter(q => q.home && q.wish).map(q => q.wish)); g.come(x, w); if (quick) g.y = this.SEA + 30; });
  }
  flood(level, ps) {                                      // ruhiges Wasser, oben hell, unten satt; bunt wird es erst durch das, was hineinkommt
    const t = this.tank, s = t.s, m = Math.min(t.cap, Math.floor(level * t.w / t.area)), row = Math.floor((t.w - s) / (s * .98)); t.n = 0; t.fresh = true; t.most = m;
    for (let i = 0; i < m; i++) { const u = (i % row + .5) / row, k = clamp(i / m * 1.3 - .15 + .12 * Math.sin(u * 9), 0, 1); t.add(s * .5 + u * (t.w - s), t.h - s * .5 - Math.floor(i / row) * s * .97, 0, 0, ps[0].map((v, q) => lerp(v, ps[1][q], k))); } t.most = t.cap; this.full = m; t.tops.fill(t.h - level);
  }
  layout() {                                              // quer stehen Text und Knöpfe neben dem Feld
    const short = view.ch < 480 && view.cw > view.ch, flat = view.ch <= 480 && !short, [top, low] = Pad.room('klInfo', 'klTools', short ? 12 : flat ? 104 : 124, short ? 8 : flat ? 58 : 84, 30), h = view.ch - top - low; this.k = Math.min((view.cw - 12) / this.W, h / this.H); this.ox = (view.cw - this.W * this.k) / 2; this.oy = top + (h - this.H * this.k) / 2;
  }

  /* ---- Ablauf ---- */
  step() {
    if (!this.open || $('vShelf').classList.contains('on') || $('vPerl').classList.contains('on')) return;
    this.time += DT; const t = Touch, h = this.hand, k = this.k; Object.assign(h, { on: t.on, down: t.down, still: t.still, x: (t.x - this.ox) / k, y: (t.y - this.oy) / k, vx: t.vx / k, vy: t.vy / k }); if (this.grip && !t.down) this.grip = null;
    if ((this.tock += DT) > .2) { this.tock = 0; this.pump(); Raum.serve(); } this.mood += (this.tint(this.n) - this.mood) * Math.min(1, DT * 1.2);
    for (const q of this.jetsOn) { q.step(DT); if ((q.time0 = (q.time0 || 0) + DT) > .16) q.on = false; } this.jetsOn = this.jetsOn.filter(q => !q.gone); this.hold(); for (const p of this.pipes) { p.idle += DT; p.x += (p.to - p.x) * Math.min(1, DT * 4); p.glow = Math.max(0, p.glow - DT); p.slide = Math.max(0, p.slide - DT * 1.3); p.press = Math.max(0, p.press - DT * 5); }
    for (const b of this.list.slice()) { b.live(DT); b.flex(DT); } this.fade(DT); Raum.step(DT); for (const q of this.lids) q.t += DT * 1.4; if (this.lids.length) this.lids = this.lids.filter(q => q.t < 1);
    for (const g of this.guests) g.live(DT); if ((this.wake += DT) > .8) this.seat();
    for (const q of this.notes) { q.t += DT; q.y -= (q.life > 2 ? 6 : 26) * DT; } if (this.notes.length) this.notes = this.notes.filter(q => q.t < q.life);
    if (this.aim && ((this.aim.t -= DT) <= 0 || !this.list.includes(this.aim.a) || this.aim.b && !this.list.includes(this.aim.b) || this.grip)) this.aim = null;
    if ((this.wait += DT) >= 1 / 60 - 1e-6) { this.wait = Math.min(1 / 60, this.wait - 1 / 60); const w = this.tank; w.movers = this.movers; for (let i = 0; i < 12 && w.n > this.full; i++) { let q = Math.random() * w.n | 0; for (let m = 0; m < 5; m++) { const j = Math.random() * w.n | 0; if (w.y[j] > w.y[q]) q = j; } w.drop(q); } if (this.clouds.length) this.stain(1 / 60); w.step(1 / 60, 1000 * Tilt.gx + Tilt.px, 1000 * Tilt.gy + Tilt.py, Math.min(.01, Tilt.shake * .008)); }
    if ((this.saved += DT) > 6) { this.saved = 0; this.save(); }
  }

  /* Teilt jedem Wunsch die Kleckse zu, aus denen er entstehen kann: wer am wenigsten will zuerst.
     Gerechnet wird in kleinsten Klecksen, lack sagt, was dafür je Strahl noch fehlt. Alles Übrige braucht gerade niemand. */
  share() {
    const m = this.map, u = b => 2 ** (b.stage - m.low), free = this.list.filter(b => !b.gulp && !b.ice && b.hue !== 'bunt' && b.hue !== 'stern').sort((a, b) => b.stage - a.stage), jobs = [];
    const take = (hue, left, set) => { for (const b of free.slice()) if (b.hue === hue && u(b) <= left) { left -= u(b); set.push(b); free.splice(free.indexOf(b), 1); } return left; };
    const open = this.guests.filter(g => g.home && g.wish && g.off < 0).map(g => ({ g, w: g.wish, n: g.wish.n - g.wish.got - this.list.filter(b => b.gulp && b.gulp.to === g).length })).filter(q => q.n > 0).sort((a, b) => a.w.s - b.w.s);
    for (const q of open) for (let k = 0; k < q.n; k++) { const mine = [], lack = {}, left = take(q.w.c, 2 ** (q.w.s - m.low), mine); if (left && m.on.includes(q.w.c)) lack[q.w.c] = left; else if (left) for (const c of HUES[q.w.c]) { const l = take(c, left / 2, mine); if (l) lack[c] = l; } jobs.push({ w: q.w, g: q.g, mine, lack }); }
    return { jobs, free };
  }
  pipe() {                                                // aus diesem Rohr fehlt den Gästen gerade am meisten
    const need = {}; for (const j of this.share().jobs) for (const c in j.lack) need[c] = (need[c] || 0) + j.lack[c]; return this.pipes.filter(p => need[p.c] > 0).sort((a, b) => need[b.c] / 2 ** b.s - need[a.c] / 2 ** a.s)[0] || null;
  }
  drip(p) {                                               // ein Tipp auf das Rohr: eine Energie, ein Klecks. Ohne Energie pumpt man von Hand
    if (p.idle < .1) return false; const d = this.data, free = Raum.nth('spar'), two = Raum.nth('zwei'), at = () => this.room(p.x, GRID.y); this.pump();
    if (at() < 0) { this.say('Kein Platz! Führ erst etwas zusammen.', this.W / 2, 110); Sound.bad(); return false; }
    const hand = !free && d.e < 1; if (hand && (p.hand = (p.hand || 0) + 1) < POWER.hand) { p.idle = 0; if (p.hand < 2 && !this.flowing) this.say('Von Hand: Rohr gedrückt halten', p.x, 78, false, 1.6, 'hand'); Sound.tone(170 + p.hand * 50, 260 + p.hand * 70, .12, .16); return false; }
    p.idle = 0; p.hand = 0; d.drips++; if (free) this.say('Gratis!', p.x, 78); else if (!hand) { if (d.e >= Raum.max) d.at = this.clock(); d.e--; }
    Raum.tact(); const b = this.spit(p, at(), 0); if (two && at() >= 0) { this.spit(p, at(), .3); this.say('Doppelt!', p.x, 78); } Raum.settle(); this.pump(); return b;
  }
  spit(p, cell, late) {
    const luck = this.n > 1 && Math.random() < .06 + Raum.perl('luck'), ice = !late && Raum.frozen(this.data.room.tact), b = this.put(p.c, p.s + (luck ? 1 : 0), cell), q = new Stream(p.x, 33, 60, 9, p.hex, 420); b.ice = ice ? 1 : 0; b.fly = { x: p.x, y: 44, t: -late }; b.x = p.x; b.y = 44; b.r = 1; b.age = 0; this.jetsOn.push(q); if (luck) this.say('Glück! Gleich ein ' + b.stage + 'er', p.x, 84); return b;
  }

  hold() {                                                // bleibt der Finger auf dem Rohr, tropft es weiter
    const q = this.flowing, h = this.hand; if (!q) return; if (!h.down || h.y > GRID.y + 4 || Math.abs(h.x - q.p.x) > 42 || this.run) { if (!this.run || !h.down) this.flowing = null; return; } if ((q.t += DT) < .16) return; q.t = 0; q.p.press = 1; if (this.drip(q.p)) Sound.pick(); else if (this.room(q.p.x, GRID.y) < 0) this.flowing = null;
  }
  gap(x) { const l = [6].concat(this.map.slots, this.W - 6), at = l.slice(1).map((v, i) => (v + l[i]) / 2).filter(v => !this.map.slots.some(s => Math.abs(s - v) < 47)); return (at.length ? at : [18]).reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); }      // wo man zwischen den Oktopussen ins Wasser wirft
  loved(b) { return this.guests.some(g => g.home && g.off < 0 && g.wish && g.wish.c === b.hue && g.wish.s === b.stage); }
  fuse(a, b) {                                            // a bleibt auf seinem Feld, schluckt b und bekommt die nächste Zahl
    const hue = this.both(a, b); if (!hue) return false; const m = this.paint(hue), links = this.run ? this.links : 1, base = a.hue === 'stern' ? b : a; if (a.hue === 'stern' || b.hue === 'stern') { this.data.used++; if (a.hue === 'stern') { a.gel = new Gel(Piece.SHAPE, a.R); } }
    const kb = b.r * b.r / (a.r * a.r + b.r * b.r), dx = b.x - a.x, dy = b.y - a.y; a.gel.r = a.R; a.gel.join(dx, dy, b.R, dx * kb, dy * kb, a.vx, a.vy); a.x += dx * kb; a.y += dy * kb;      // die Haut umschließt beide und zieht sich dann rund
    a.meals.push({ x: dx * (1 - kb), y: dy * (1 - kb), r: b.r, c: b.c.slice(), t: 0 }, { x: -dx * kb, y: -dy * kb, r: a.r, c: a.c.slice(), t: 0 }); a.hue = hue; a.stage = base.stage + 1; a.ice = 0; a.p = m.want.slice(); a.top = m.top; a.tone(); a.vy -= 170; a.ov += 4.5; a.tv += 2; a.joy = 1.4; a.awake = 0; this.remove(b); this.data.merged++; this.aim = null; this.record(a);
    if (!Prefs.calm) { this.ring = { x: a.x, y: a.y, r: a.r * .7, c: a.c.slice(), t: .12 }; } const f = 262 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, links - 1)] / 12) * 1.04 ** Math.min(8, a.stage - this.map.low); Sound.tone(f, f * 1.9, .17, .12); if (links > 1) Sound.tone(f * 2, f * 2, .3, .07, 'triangle', .03); Sound.glug(clamp(.7 - a.r / 90, .1, 1)); return a;
  }

  /* ---- Füttern ---- */
  wants(g, b) { return !b.ice && ( !!g.wish && g.off < 0 && g.wish.c === b.hue && g.wish.s === b.stage || !!g.wish && g.off < 0 && b.hue === 'bunt' && g.wish.s === b.stage); }
  give(g, b) {
    b.joy = 1; if (!g.wish || g.off >= 0) return; const w = g.wish;
    if (b.hue === 'stern') { this.say('Der Stern gehört auf einen Klecks!', g.x, g.y - 118); g.no = .3; return; }
    if (!this.wants(g, b) || w.got + this.list.filter(q => q.gulp && q.gulp.to === g).length >= w.n) { g.no = .55; g.fear = .5; this.say(b.hue !== w.c && b.hue !== 'bunt' ? 'Ich mag ' + big(w.c) + '!' : b.stage < w.s ? 'Zu klein!' : 'Zu groß!', g.x, g.y - 118, false, 1.5, 'gast'); Sound.bad(); return; }
    b.gulp = { to: g, x: b.x, y: b.y, t: 0 }; Sound.pick();
  }
  eaten(b, g) {
    this.remove(b); Raum.settle(); const w = g.wish, d = this.data; if (!w) return; w.got++; g.chew = .7; g.joy = 1.6; g.vy += 90; Sound.glug(.1); Sound.cling(); this.tank.splash(g.x, 150, 26); this.clouds.push({ x: g.x, y: g.y + 12, r: 26 + b.r * .8, p: b.hue === 'bunt' ? OPENS.slice(0, 3).map(q => this.paint(q).want) : [b.p], t: 0 });
    if (w.got < w.n) { this.say('Mehr davon!', g.x, g.y - 118); this.save(); return; }
    const coins = Math.round((w.s - this.map.low + w.n) * (w.vip || w.big && w.gift === 'münzen' ? 5 : 1) * (1 + Raum.perl('gold'))), hearts = Raum.thanks(g, w) + (w.vip ? 2 : 0); Wallet.earn(coins); this.say((w.vip ? 'Königlich! +' : 'Mjam! +') + coins + ' ●', g.x, g.y - 62, w.vip); if (w.vip) { this.charge(POWER.royal); this.say('+' + POWER.royal + ' Energie', g.x, g.y - 34); } g.bye(); this.wake = -.5; d.fed++; d.hearts += hearts; if (d.hearts >= this.need(d.n)) this.advance(); else { this.show(); this.save(); }
  }
  record(b) {                                             // so groß war diese Farbe noch nie
    const d = this.data, old = d.best[b.hue] || 0; if (!KINDS.includes(b.hue) || b.stage <= old) return; d.best[b.hue] = b.stage; if (b.stage < this.map.low + 3) return; const all = Math.max(...Object.values(d.best)) === b.stage && Object.values(d.best).filter(v => v === b.stage).length < 2; Wallet.earn(2 * (b.stage - this.map.low)); const text = all ? 'Dein Größter: ' + big(b.hue) + ' ' + b.stage + '!' : 'Rekord für ' + big(b.hue) + '!'; if (this.run) this.run.pride = text; else this.say(text, b.x, b.y - b.r - 20, all, 1.9, 'stolz');      // rollt gerade eine Kette, wird es erst am Ende gesagt
  }
  stain(dt) {                                             // die Farbe breitet sich als Wolke im Wasser aus
    const w = this.tank; for (const q of this.clouds) { q.t += dt * 2.4; const R = q.r * Math.min(1, q.t); for (let i = 0; i < w.n; i++) { const dx = w.x[i] - q.x, dy = (w.y[i] - q.y) * 1.25, a = Math.atan2(dy, dx), l = R * (1 + .16 * Math.sin(a * 3 + q.x) + .1 * Math.sin(a * 5 - q.r)); if (dx * dx + dy * dy > l * l) continue; const p = q.p[Math.floor((a + 3.15) * 3 / 6.3) % q.p.length]; w.r[i] = p[0]; w.ye[i] = p[1]; w.b[i] = p[2]; w.top[i] = Math.max(...p); w.age[i] = w.time; } } this.clouds = this.clouds.filter(q => q.t < 1);
  }
  dissolve(b) {
    const t = this.tank, n = Math.min(90, Math.round(b.area * Math.PI / t.area)); t.splash(b.x, Math.min(380, 120 + b.r * 5), b.r); for (let i = 0; i < n; i++) t.add1(b.x + rand(-1, 1) * b.r, b.y + rand(-.4, 1) * b.r, rand(-120, 120), rand(-120, 60), b.hue === 'bunt' ? this.paint(OPENS[i % 3]).want : b.p); const e = Raum.back(b); if (e > 0) { this.charge(e); this.say('+' + e + ' Energie', b.x, this.SEA - 6); } this.remove(b); Sound.glug(.2);
  }

  /* ---- Finger ---- */
  spot(e) { return [(e.clientX - this.ox) / this.k, (e.clientY - this.oy) / this.k]; }
  down(e) {
    if (!this.open) return; const [x, y] = this.spot(e), i = this.cellAt(x, y), b = i < 0 ? null : this.on(i), p = i < 0 && this.pipes.find(p => y < GRID.y + 4 && Math.abs(p.x - x) < Math.min(42, this.W / this.pipes.length / 2)); this.from = [x, y, Touch.now()];
    if (p) { p.press = 1; if (this.drip(p)) Sound.pick(); this.flowing = { p, t: -.25 }; return; }
    if (b && b.ice) { this.say('Gefroren! Führ daneben etwas zusammen.', b.x, b.y - b.r - 16); b.tv += 2; Sound.bad(); return; } if (b && b.loose) { this.grip = b; b.awake = 0; Sound.pick(); return; } if (i >= 0) { if (!this.map.open[i] || Raum.rock(i)) this.locked(i); return; }
    const g = this.guests.find(g => g.over(x, y) || g.home && g.wish && Math.abs(x - g.x) < 36 && y > g.y - 98 && y < g.y); if (g) { if (Raum.raise(g)) return; g.vy -= 60; g.joy = .6; Sound.glug(.3); if (g.wish) this.say(g.name + ': ' + big(g.wish.c) + ' ' + g.wish.s + (g.wish.n - g.wish.got > 1 ? ', ' + (g.wish.n - g.wish.got) + ' Stück' : ''), g.x, g.y - 118, false, 1.5, 'gast'); }
  }
  locked(i) { const r = Raum.rock(i); if (r) r.shake = .3; this.say(r ? 'Führ daneben etwas zusammen, dann zerbricht er.' : 'Dieses Feld geht später auf.', this.W / 2, this.homes[i][1] - 30); Sound.bad(); }
  up(e) {
    this.flowing = null; const f = this.from, b = this.grip; this.from = null; if (!b) return; if (!e || e.type === 'pointercancel' || !f) { this.grip = null; return; } const [x, y] = this.spot(e);
    if (Math.hypot(x - f[0], y - f[1]) < 9 && Touch.now() - f[2] < 350) { this.grip = null; b.joy = 1; b.vy = -170; b.ov = 3; const h = HUES[b.hue]; this.say(b.hue === 'stern' ? 'Stern: macht einen Klecks eine Nummer größer' : b.hue === 'bunt' ? 'Regenbogen ' + b.stage + ': passt zu jeder Farbe' : big(b.hue) + ' ' + b.stage + (h.length > 1 ? ' = ' + h.map(big).join(' + ') : ''), b.x, b.y - b.r - 14); return; } this.drop(b, x, y);
  }
  drop(b, x, y) {                                         // losgelassen: auf einem Feld, beim Oktopus oder im Wasser. Sonst federt er dorthin zurück, wo er war
    this.grip = null; b.vx = clamp(b.vx, -420, 420); b.vy = clamp(b.vy, -420, 420); const i = this.cellAt(x, y);
    if (i >= 0) {
      if (!this.map.open[i] || Raum.rock(i)) { this.locked(i); return; } const to = this.on(i); if (to === b) return; if (!to) b.cell = i; else if (!to.loose) return; else if (this.both(b, to)) { if (this.run) { this.run = null; Raum.finish(to, 1); } this.fuse(to, b); Raum.begin(to); this.save(); return; } else if (to.ice) { this.say('Gefroren! Führ daneben etwas zusammen.', to.x, to.y - to.r - 16); Sound.bad(); return; } else { to.cell = b.cell; to.ov += 2; b.cell = i; }
      Raum.settle(); Sound.pick(); return;
    }
    if (y < this.base) return; const g = this.guests.find(g => g.home && g.wish && Math.abs(x - g.x) < 46 && y > g.y - 104); if (g) { this.give(g, b); return; }
    if (y > this.SEA - 18) { b.sunk = true; b.cell = -1; b.vy = Math.max(b.vy, 40); Raum.settle(); }
  }

  /* ---- Hilfe ---- */
  useful() {                                              // der nächste gute Zug
    if (this.run) return null; const L = this.list.filter(b => b.loose && !b.ice && b !== this.grip && b.age > .2), G = this.guests.filter(g => g.home && g.wish && g.off < 0), m = this.map; for (const g of G) { const a = L.find(b => b.hue !== 'bunt' && this.wants(g, b)); if (a) return { a, g }; }
    const { jobs, free } = this.share(), J = L.filter(b => b.hue === 'bunt'), S = L.find(b => b.hue === 'stern'), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), pairs = l => { let q = null, d = 1e9; for (const a of l) for (const b of l) if (a !== b && L.includes(a) && L.includes(b) && this.both(a, b)) { const w = far(a, b) - 400 * Raum.preview(a, b).way.length; if (w < d) { d = w; q = { a, b }; } } return q; };      // am liebsten eine lange Kette, sonst die nächsten beiden
    for (const q of jobs) { const p = pairs(q.mine); if (p) return p; for (const b of q.mine) if (L.includes(b) && b.stage < q.w.s) { const j = J.find(j => j.stage === b.stage) || S && b.stage > m.low + 1 && S; if (j && (q.lack[b.hue] || 0) >= 2 ** (b.stage - m.low)) return { a: j, b }; } }
    if (this.spare > 4) return null; const same = {}; for (const b of free.concat(J)) (same[b.hue] = same[b.hue] || []).push(b); for (const c in same) { const p = pairs(same[c]); if (p) return p; }      // Platz schaffen
    const x = this.spare < 1 && free.filter(b => L.includes(b)).pop(); return x ? { a: x, sea: true } : null;
  }
  tip() {
    Sound.pick(); const q = this.useful(); if (q) { this.aim = Object.assign(q, { t: 4 }); if (q.sea) this.say('Den braucht niemand: ab ins Wasser!', this.W / 2, 120, false, 2.4); return; }
    const p = this.pipe(); if (p) { this.say(this.data.e < 1 ? 'Halt das Rohr gedrückt!' : 'Tipp auf das Rohr!', clamp(p.x, 80, this.W - 80), 96, false, 2.4); p.press = 1; p.glow = 1.6; }
  }
  say(text, x, y, large, life = 1.5, tag = '') {          // eine große Zeile verdrängt, was darunter läge, eine kleine rückt tiefer; gleiches Zeichen (tag) ersetzt sich
    x = clamp(x, 70, this.W - 70); this.notes = this.notes.filter(q => !(tag && q.tag === tag) && !(large && Math.abs(q.y - y) < (q.big ? 32 : 24))).slice(-9);
    const under = q => Math.abs(q.y - y) < (q.big ? 25 : 18) && Math.abs(q.x - x) < q.text.length * (q.big ? 7.4 : 4.4) + text.length * 4.4; for (let i = 0; i < 4 && !large && this.notes.some(under); i++) y += 9; this.notes.push({ x, y, text, t: 0, big: !!large, life, tag });
  }
  show() {
    const d = this.data, need = this.need(d.n), left = need - d.hearts, q = this.gift(d.n); $('klTitle').textContent = this.trial ? 'Probefeld' : this.map.name || this.world(this.zone(d.n)).name; $('klInk').style.width = (100 * d.hearts / need).toFixed(1) + '%'; $('klLeft').textContent = left === 1 ? 'Noch ein Gast' : 'Noch ' + left + ' Gäste';
    $('klGift').textContent = q.fresh ? 'Neuer Strahl' : 'Dann: ' + Raum.at(d.n + 1).name; $('klNextDrop').style.background = q.c === 'bunt' ? 'conic-gradient(' + RAINBOW.concat(RAINBOW[0]).join() + ')' : this.hex(q.c); $('klSay').textContent = this.map.say; const f = !this.trial && Raum.feat(d.n), z = d.room; $('klFeat').hidden = !f; if (f) { $('klFeat').dataset.done = String(z.done); $('klFeatT').textContent = Raum.task(f); $('klFeatN').textContent = z.done ? 'Geschafft' : z.feat + ' / ' + f.n; } this.said = ''; this.pump();
  }
  shelf() {                                               // die Sammlung: der größte Klecks jeder Farbe
    const d = this.data, box = $('kcList'); box.textContent = ''; let got = 0; if (!this.map) this.map = this.plan(d.n); for (const k of KINDS) {
      const s = d.best[k] || 0, e = document.createElement('div'), cv = document.createElement('canvas'), n = document.createElement('b'), t = document.createElement('small'), c = cv.getContext && cv.getContext('2d'); cv.width = cv.height = 132; e.className = s ? 'got' : ''; n.textContent = s ? big(k) + ' ' + num(s) : 'Geheim'; t.textContent = HUES[k].length > 1 ? HUES[k].map(big).join(' + ') : 'Aus dem Rohr'; got += !!s;
      if (c) { c.setTransform(2, 0, 0, 2, 0, 0); const b = new Piece(this, 33, 42, k, s || 1); b.r = 20; b.blink = 1; b.look = [0, 0]; b.joy = s ? 1 : 0; b.sit = 0; b.show(c); if (!s) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = 'rgba(0, 0, 0, .35)'; c.fillRect(0, 0, 132, 132); } } e.append(cv, n, t); box.append(e);
    }
    const most = Math.max(0, ...Object.values(d.best)); $('kcCount').textContent = got + ' von ' + KINDS.length + ' Farben'; $('kcSay').textContent = most ? 'Größte Zahl: ' + num(most) + '. Schon ' + num(d.merged) + ' Mal zusammengeführt.' : 'Führ zwei gleiche Kleckse zusammen, dann landet der erste hier.'; Raum.album(); $('vShelf').classList.add('on'); $('kcDone').focus({ preventScroll: true });
  }
  async wipe() { if (!await Ask.open('Klecks neu anfangen?', 'Dein Feld, die offenen Strahlen, Perlen, Pokale und die Sammlung verschwinden. Münzen bleiben.', 'Neu anfangen', 'Abbrechen')) return; Store.data.klecks = this.fresh(); Store.flush(); if (Screens.seen === 'hub') Hub.show(); }

  /* ---- Bild ---- */
  icon(hue, stage, r) { const k = hue + stage, b = this.icons[k] || (this.icons[k] = new Piece(this, 0, 0, hue, stage)); b.r = r; b.blink = 1; b.look = [0, 0]; b.time = this.time; b.sit = 0; if (hue === 'bunt') b.tone(); return b; }
  back(c) {                                               // Hintergrund im Feld: Licht, sanfte Hügel, ein paar Blasen
    const hue = this.mood, W = this.W, H = this.H, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'hsl(' + hue + ' 48% 24%)'); g.addColorStop(.62, 'hsl(' + (hue + 16) + ' 56% 38%)'); g.addColorStop(1, 'hsl(' + (hue + 30) + ' 60% 30%)'); c.fillStyle = g; c.fillRect(-4, -16, W + 8, H + 20);
    const s = 1.7 + this.mood * .02; for (const [y, a, l, f] of [[250, 30, 30, .013], [300, 24, 24, .021]]) { c.fillStyle = 'hsla(' + (hue + 8) + ',50%,' + l + '%,.55)'; c.beginPath(); c.moveTo(-4, H); for (let x = -4; x <= W + 4; x += 12) c.lineTo(x, y + a * Math.sin(x * f + s) + a * .5 * Math.sin(x * f * 2.3 + s * 2)); c.lineTo(W + 4, H); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 7; i++) { const y = 420 - ((this.time * (7 + i * 2) + i * 71) % 400), x = (i * 97 + 40) % W + Math.sin(this.time * .6 + i) * 6; c.beginPath(); c.arc(x, y, 4 + i % 4 * 3, 0, 7); c.fill(); }
  }
  board(c) {                                              // das Raster: offene Felder hell, geschlossene mit Deckel und Schloss
    const { cols, rows, size: s, x: X, y: Y } = GRID, g = this.grip, at = g ? this.cellAt(this.hand.x, this.hand.y) : -1, m = this.map; c.fillStyle = 'rgba(14,5,42,.42)'; c.beginPath(); c.roundRect(X - 7, Y - 5, cols * s + 14, rows * s + 12, 17); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.22)'; c.stroke();
    this.homes.forEach(([x, y], i) => {
      const l = x - s / 2 + 1.5, t = y - s + 1.5, w = s - 3, b = this.on(i), dark = (i % cols + (i / cols | 0)) % 2; c.beginPath(); c.roundRect(l, t, w, w, 10);
      if (!m.open[i]) { c.fillStyle = 'rgba(255,255,255,.045)'; c.fill(); this.lock(c, x, y - s / 2, .32); return; }
      c.fillStyle = dark ? 'rgba(255,255,255,.17)' : 'rgba(255,255,255,.23)'; c.fill(); if (b && b !== g && b.loose && this.loved(b)) { c.fillStyle = 'rgba(56,210,122,.5)'; c.fill(); }
      if (i === at && g.cell !== i && !Raum.rock(i)) { c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    });
    Raum.under(c); for (const q of this.lids) { const [x, y] = this.homes[q.i], k = 1 + q.t * .7; c.save(); c.globalAlpha = 1 - q.t; c.translate(x, y - s / 2); c.scale(k, k); c.fillStyle = 'rgba(255,224,138,.75)'; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, 10); c.fill(); this.lock(c, 0, 0, 1); c.restore(); }
  }
  lock(c, x, y, k) { c.strokeStyle = c.fillStyle = 'rgba(255,255,255,' + k + ')'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y - 3, 4.6, Math.PI, 0); c.lineTo(x + 4.6, y); c.moveTo(x - 4.6, y - 3); c.lineTo(x - 4.6, y); c.stroke(); c.beginPath(); c.roundRect(x - 7.5, y - 1, 15, 11, 3); c.fill(); }
  bubble(c, g) {                                          // was er haben will
    const w = g.wish; if (!w || g.off >= 0 || g.y > this.SEA + 44) return; const left = w.n - w.got, hot = this.grip && this.wants(g, this.grip), have = this.list.some(b => b.loose && b.hue !== 'bunt' && this.wants(g, b)), mix = !this.map.on.includes(w.c), gift = w.gift ? 8 : 0, W = (left > 1 ? 78 : 56) + gift, H = 46, x = clamp(g.x, W / 2 + 5, this.W - W / 2 - 5), y = g.y - g.r * 1.4 - (g.hat === 2 ? 48 : g.hat ? 43 : 36) + Math.sin(this.time * 2 + g.home0) * 1.5, s = hot ? 1.12 : 1;
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = w.vip ? '#ffe9a3' : '#fff'; c.beginPath(); c.arc(0, H / 2 + 5, 4.5, 0, 7); c.fill(); c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, 16); c.fill(); if (w.vip) { c.lineWidth = 3; c.strokeStyle = '#ffb21f'; c.stroke(); } if (hot || have) { c.lineWidth = 3; c.strokeStyle = '#38d27a'; c.stroke(); }
    const q = this.icon(w.c, w.s, 13.5), at = (left > 1 ? -13 : -2) + gift / 2 + (gift ? 1 : 0); q.x = at; q.y = mix ? -2 : 3; q.show(c); q.badge(c); c.textAlign = 'center'; c.textBaseline = 'middle'; if (left > 1) { c.fillStyle = '#24134f'; c.font = '900 16px system-ui, sans-serif'; c.fillText('× ' + left, 22 + gift / 2, 1); }
    if (mix) HUES[w.c].forEach((k, i) => { c.fillStyle = 'rgb(' + this.paint(k).rgb.join() + ')'; c.beginPath(); c.arc(at + (i ? 6 : -6), H / 2 - 7, 4, 0, 7); c.fill(); c.lineWidth = .8; c.strokeStyle = 'rgba(30,12,70,.35)'; c.stroke(); }); Raum.chip(c, g, W, H); c.restore();
  }
  hints(c) {
    const g = this.grip, ring = (b, col, dash) => { c.save(); c.lineWidth = 3; c.strokeStyle = col; if (dash) { c.setLineDash([7, 6]); c.lineDashOffset = -this.time * 26; } c.beginPath(); c.arc(b.x, b.y, b.r * 1.1 + 5 + Math.sin(this.time * 7), 0, 7); c.stroke(); c.restore(); };
    if (g) for (const b of this.list) if (b !== g && b.loose) { const hue = this.both(g, b); if (hue && b.hue !== 'stern' && g.hue !== 'stern') ring(b, hue === 'bunt' ? '#fff' : 'rgb(' + this.paint(hue).rgb.join() + ')', hue !== g.hue); else if (hue) ring(b, '#ffe04a'); } if (g) Raum.trail(c, g);
    if (this.aim) { const a = this.aim.a, t = this.aim.b || (this.aim.g ? { x: this.aim.g.x, y: this.aim.g.y - 10, r: 26 } : { x: this.gap(a.x), y: this.SEA + 20, r: 20 }); ring(a, '#fff'); ring(t, '#fff'); const mx = (a.x + t.x) / 2, my = Math.min(a.y, t.y) - 62, n = 9, f = this.time * 1.4 % 1; for (let i = 0; i < n; i++) { const k = (i + f) / n, u = 1 - k; c.fillStyle = 'rgba(255,255,255,' + (.35 + .6 * k).toFixed(2) + ')'; c.beginPath(); c.arc(u * u * a.x + 2 * u * k * mx + k * k * t.x, u * u * a.y + 2 * u * k * my + k * k * t.y, 2.4 + 2 * k, 0, 7); c.fill(); } }
  }
  words2(c) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (const q of this.notes) { const coin = q.text.endsWith(' ●'), text = coin ? q.text.slice(0, -2) : q.text; let size = q.big ? 27 : 16; const k = clamp(q.t * 9, .6, 1); c.font = '900 ' + size + 'px system-ui, sans-serif'; size *= Math.min(1, (this.W - 30) / (c.measureText(text).width || 1)); c.globalAlpha = clamp((q.life - q.t) / .4, 0, 1); c.font = '900 ' + (size * k).toFixed(1) + 'px system-ui, sans-serif'; const w = c.measureText(text).width || text.length * size * .56, x = clamp(q.x, w / 2 + 8, this.W - w / 2 - 8); c.lineWidth = size * .3; c.strokeStyle = 'rgba(24,8,58,.88)'; const y = Math.max(44, q.y); c.strokeText(text, x, y); c.fillStyle = q.big ? '#ffe08a' : '#fff'; c.fillText(text, x, y); if (coin) { const r = size * k * .42, u = x + w / 2 + r * 1.5; c.lineWidth = size * .16; c.beginPath(); c.arc(u, y, r, 0, 7); c.stroke(); c.fillStyle = '#ffc62e'; c.fill(); c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(u - r * .25, y - r * .3, r * .38, 0, 7); c.fill(); } } c.globalAlpha = 1;
  }
  scene(c) {
    c.save(); c.lineCap = c.lineJoin = 'round'; this.back(c); this.tank.ahead = Math.min(0, this.wait - 1 / 60); this.tank.show(c, .97, { shade: .4, gx: Tilt.gx, gy: Tilt.gy, fine: 2 }, null); for (const g of this.guests) g.show(c); this.tank.veil(c, .3, this.guests.filter(g => g.home));
    this.board(c); Raum.over(c); Wet.batch(c, () => { for (const q of this.jetsOn) q.draw(c, this.time); }); const g = this.grip, L = this.list.filter(b => b !== g && !b.gulp).sort((a, b) => a.cell - b.cell); for (const b of L) if (!b.fly) { b.show(c); if (b.ice) Raum.frost(c, b); if (!b.sunk) b.badge(c); } for (const b of L) if (b.fly && b.fly.t >= 0) { b.show(c); if (b.ice) Raum.frost(c, b); }
    for (const p of this.pipes) { c.save(); c.translate(0, -70 * p.slide * p.slide + p.press * 3); River.taps(c, [p]); if (p.glow) { c.globalAlpha = Math.min(1, p.glow); c.lineWidth = 3; c.strokeStyle = '#ffe04a'; c.beginPath(); c.roundRect(p.x - 17, -2, 34, 40, 9); c.stroke(); c.globalAlpha = 1; } if (p.c === 'bunt') { RAINBOW.forEach((q, i) => { c.fillStyle = q; c.fillRect(p.x - 10 + i * 20 / 6, 12, 20 / 6 + .3, 7); }); } if (p.s > 1) { c.font = '900 13px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#24134f'; c.fillText(p.s, p.x, 28); } if (this.data.e < 1) for (let i = 0; i < POWER.hand; i++) { c.fillStyle = i < (p.hand || 0) ? '#ffe04a' : 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(p.x + (i - (POWER.hand - 1) / 2) * 9, 43, 3, 0, 7); c.fill(); } c.restore(); }
    for (const q of this.guests) this.bubble(c, q); this.hints(c); for (const b of this.list) if (b.gulp) b.show(c); if (g) { g.show(c); g.badge(c); } this.mess(c); this.words2(c); c.restore();
  }
  draw(c) {
    if (Screens.seen !== 'klecks' || !this.tank.cap || !this.map) return; River.sky(c, this.mood); const d = view.dpr * this.k; c.setTransform(d, 0, 0, d, Math.round(this.ox * view.dpr), Math.round(this.oy * view.dpr));
    c.save(); c.beginPath(); c.roundRect(0, -14, this.W, this.H + 14, 20); c.clip(); if (this.quake > .1 && !Prefs.calm) c.translate(Math.sin(this.time * 71) * this.quake, Math.cos(this.time * 83) * this.quake); this.scene(c); c.restore(); c.lineWidth = 2.5; c.strokeStyle = 'rgb(150,140,190)'; c.beginPath(); c.roundRect(-1, -15, this.W + 2, this.H + 16, 21); c.stroke(); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }
  poster(cv) {                                            // Bild für die Spielauswahl, einmal gezeichnet
    const f = !this.open && Pad.sheet(cv); if (!f) return; const c = cv.getContext('2d'), keep = Sound.on; Sound.on = false; this.trial = Object.assign(this.fresh(), { n: 12, board: [[23, 'gelb', 3], [24, 'rot', 4], [29, 'blau', 5], [30, 'grün', 7], [32, 'grün', 7], [33, 'gelb', 2], [36, 'rosa', 6], [38, 'blau', 3], [39, 'orange', 5]] }); this.start(); this.map.rules = []; this.map.nests = []; this.map.rows = []; this.rocks = []; this.mood = 262; this.notes = []; this.guests.forEach(g => { g.leave(); g.wish = null; });
    const o = this.guests[0]; o.come(180, { c: 'grün', s: 8, n: 1, got: 0, who: 1, vip: false, gift: 'stern', big: false }); o.y = this.SEA; for (let i = 0; i < 220; i++) { for (const b of this.list) { b.think = 9; b.live(DT); b.flex(DT); } if (i % 2) this.tank.step(1 / 60, 0, 1000); o.live(DT); } o.blink = 1; o.look = [.1, -.6]; for (const b of this.list) { b.blink = 1; b.look = [.1, .2]; b.joy = b.stage > 4 ? 1 : 0; }
    c.setTransform(1.8 * f, 0, 0, 1.8 * f, (220 - 180 * 1.8) * f, (500 - 528 * 1.8) * f); this.pipes = []; this.scene(c); c.setTransform(1, 0, 0, 1, 0, 0); this.list = []; this.tank.n = 0; this.tank.fresh = true; o.leave(); o.wish = null; this.map = null; this.trial = null; this.open = false; Sound.on = keep;
  }
})();
