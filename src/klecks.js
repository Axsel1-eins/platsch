/* =====================================================================
   KLECKS  –  zusammenführen, füttern, neue Strahlen freischalten
   Aus den Rohren tropfen Kleckse auf den Steg. Zwei gleiche werden
   zusammen einer mit der nächsten Zahl, zwei gleich große Grundfarben
   mischen sich. Unten warten Oktopusse, jeder will einen bestimmten
   Klecks. Sind alle satt, geht im nächsten Level ein neuer Strahl auf.
   Von selbst verschmilzt nichts, das macht immer der Finger.
   Alles hängt nur von der Levelnummer ab: Farben, Wünsche, Form des
   Stegs und die Besonderheit. Die Zahlen wachsen mit, ein Ende gibt es nicht.
   ===================================================================== */
const HUES = {                                            // jede Farbe als Mischung aus Grundfarben
  gelb: ['gelb'], blau: ['blau'], rot: ['rot'], weiß: ['weiß'], bunt: ['gelb', 'rot', 'blau'], grün: ['blau', 'gelb'], orange: ['gelb', 'rot'], lila: ['blau', 'rot'], rosa: ['rot', 'weiß'], himmelblau: ['blau', 'weiß'], vanille: ['gelb', 'weiß']
};
const OPENS = ['gelb', 'blau', 'rot', 'weiß', 'bunt', 'grün', 'orange', 'lila', 'rosa', 'himmelblau', 'vanille'];      // in dieser Reihenfolge gehen die Strahlen auf
const PAIRS = { 'blau+gelb': 'grün', 'gelb+rot': 'orange', 'blau+rot': 'lila', 'rot+weiß': 'rosa', 'blau+weiß': 'himmelblau', 'gelb+weiß': 'vanille' };
const PIECES = [15, 19, 23.5, 29, 35.5, 42, 48, 52];      // so groß ist ein Klecks je Stufe über der kleinsten
const SEAS = [[['blau'], ['blau', 'weiß', 'weiß']], [['blau', 'blau', 'gelb'], ['blau', 'gelb', 'weiß', 'weiß']], [['blau', 'rot'], ['rot', 'weiß', 'weiß']], [['blau', 'blau', 'rot'], ['blau', 'weiß', 'weiß']], [['rot', 'gelb'], ['gelb', 'weiß']], [['rot', 'rot', 'blau'], ['gelb', 'rot', 'weiß']]];      // Wasser je Welt: unten, oben
const RAINBOW = ['#ff4d6d', '#ff9f2e', '#ffe14d', '#4be38a', '#3fb6ff', '#a76bff'];
const big = s => s[0].toUpperCase() + s.slice(1);
/* Form des Stegs: Höhe über dem tiefsten Punkt, u läuft von 0 bis 1 */
const DECKS = [
  () => 0,
  u => 36 * (2 * u - 1) ** 2,
  u => 42 * Math.exp(-(((u - .5) / .1) ** 2)) + 26 * Math.max(0, Math.abs(2 * u - 1) - .7) / .3,
  u => 27 * (clamp((.68 - u) / .05, 0, 1) + clamp((.36 - u) / .05, 0, 1)),
  u => 48 * Math.exp(-(((u - .5) / .2) ** 2)),
  u => 17 * (1 + Math.cos(6 * Math.PI * u)),
  u => 52 * u,
  u => 40 * (Math.exp(-(((u - .32) / .08) ** 2)) + Math.exp(-(((u - .7) / .08) ** 2)))
];
const TWISTS = {
  '': '', moon: 'Mondluft: Hier schwebt alles ganz langsam.', wind: 'Windig: Eine Brise schiebt die Kleckse hin und her.', bounce: 'Gummisteg: Hier hüpft alles.', isle: 'Hier schwebt eine kleine Insel, auf der du etwas ablegen kannst.', rush: 'Regenzeit: Hier tropft es doppelt so schnell.', wave: 'Wackelsteg: Der Boden schaukelt.'
};
const NAMES = [['Frau', 'Herr', 'Oma', 'Opa', 'Kapitän', 'Doktor', 'Prinzessin', 'Koch', 'Tante', 'Onkel', 'Baby'], ['Blubb', 'Tinto', 'Schwapp', 'Glitsch', 'Plansch', 'Koralla', 'Saugnapf', 'Muschel', 'Wabbel', 'Perle', 'Schlürf', 'Kringel', 'Achtarm']];
const SKINS = ['#9b5cff', '#ff7ab8', '#2ec4b6', '#ff8c42', '#5b8cff', '#e0559b', '#58c76b', '#b07cff', '#ff6b6b', '#3fa7d6'];

/* ---- Ein Klecks mit Farbe und Zahl ---- */
class Piece extends Blob {
  constructor(den, x, y, hue, stage) {
    const m = den.paint(hue); super(x, y, den.size(stage), m.want); this.den = den; this.hue = hue; this.stage = stage; this.top = m.top; this.mine = -9; this.gulp = null; this.ghost = false; this.sunk = false; this.tip = .16; this.age = 2; this.tone();
  }
  get loose() { return !this.on && !this.gulp && !this.sunk; }
  tone() { if (this.hue !== 'bunt') { super.tone(); return; } const c = channels(RAINBOW[(this.time * 1.2 | 0) % RAINBOW.length]); this.rgb = c; this.c = c.slice(); }
  free() { this.on = null; this.age = 0; this.blink = 2; this.joy = .5; this.vx = rand(-22, 22); this.vy = 130; this.ov = 3; Sound.glug(.85); }
  ride(dt) {                                              // rutscht als Tropfen aus dem Rohr
    const q = this.on, r = Math.sqrt(this.area); this.age += dt; this.y += (170 + 620 * this.age) * dt; this.x = q.at(clamp(this.y, q.y0, q.y1)); this.blink = -.05; this.r = r * clamp(.5 + this.age * 1.6, .5, 1); if (this.y >= q.y1 - r || q.gone) { this.r = r; this.free(); }
  }
  live(dt) {
    const D = this.den; this.eye = D.touch; Drop.prototype.step.call(this, dt); this.lift = this.v = this.s = 0; if (this.on) { this.ride(dt); return; }
    this.age += dt; const goal = D.size(this.stage); this.area = goal * goal; this.r += (goal - this.r) * Math.min(1, dt * 11); if (this.hue === 'bunt') this.tone();
    const k = dt * (30 / (14 + this.r)); this.ov += (-this.oval * 190 - this.ov * 5.5) * k; this.oval = clamp(this.oval + this.ov * dt, -.26, .3); this.tv += (-this.tri * 260 - this.tv * 6) * k; this.tri = clamp(this.tri + this.tv * dt, -.14, .14);
    for (const m of this.meals) m.t += dt * 2.8; if (this.meals.length) this.meals = this.meals.filter(m => m.t < 1);
    if (this.gulp) {                                      // auf dem Weg in den Mund
      const q = this.gulp, g = q.to; q.t += dt * 3.2; const e = Math.min(1, q.t), f = e * e * (3 - 2 * e); this.x = lerp(q.x, g.x, f); this.y = lerp(q.y, g.mouth, f) - Math.sin(e * Math.PI) * 26; this.r = goal * (1 - .72 * f); if (q.t >= 1) D.eaten(this, g); return;
    }
    if (this === D.grip) {                                // am Finger
      const p = D.touch, x = clamp(p.x, this.r, D.w - this.r), y = clamp(p.y - D.over, this.r + 2, D.h - this.r * .5), f = Math.min(1, dt * 22), dx = (x - this.x) * f, dy = (y - this.y) * f; this.x += dx; this.y += dy; this.vx = lerp(this.vx, dx / dt, .2); this.vy = lerp(this.vy, dy / dt, .2);
      this.a = lerp(this.a, clamp(this.vx * .0008, -.6, .6), .2); this.ov += Math.hypot(this.vx, this.vy) * dt * .004; this.ground = false; this.sit += -this.sit * Math.min(1, dt * 14); this.mine = D.time; return;
    }
    let turn = clamp(this.vx * .0008, -.4, .4) - this.a; this.a += turn * Math.min(1, dt * 7); this.lean += (clamp(-this.vx * .001, -.5, .5) - this.lean) * Math.min(1, dt * 6); this.sit += ((this.ground ? 1 : 0) - this.sit) * Math.min(1, dt * 14);
    if (!this.sunk && this.ground && (this.think -= dt) <= 0) { this.think = rand(4, 11); if (Math.random() < .5) { this.vy -= 90; this.ov += 2.4; } this.joy = .8; }      // ein kleiner Hüpfer, sonst bleibt er, wo er liegt
  }
  skin(c, r) { if (this.hue !== 'bunt') return super.skin(c, r); const g = c.createLinearGradient(-r, -r, r, r); RAINBOW.forEach((q, i) => g.addColorStop((i + .5) / RAINBOW.length, q)); return g; }
  wear(c, r) {                                            // jede Stufe trägt etwas anderes auf dem Kopf
    const k = (this.stage - 1) % 8, y = -r * 1.02, s = r / 20; if (!k) return; c.save(); c.translate(0, y); c.scale(s, s); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(30,12,70,.75)'; c.lineWidth = 1.5; const fill = q => { c.fillStyle = q; c.fill(); c.stroke(); };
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
    const t = String(this.stage), r = Math.max(7.6, this.r * .27), w = Math.max(r * 2, t.length * r * 1.15 + r * .7), x = this.x + this.r * .74, y = this.y - this.r * .6 + this.r * .1 * this.sit; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - w / 2, y - r, w, r * 2, r); c.fill(); c.lineWidth = 1.3; c.strokeStyle = 'rgba(30,12,70,.3)'; c.stroke();
    c.font = '900 ' + (r * 1.5).toFixed(1) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#24134f'; c.fillText(t, x, y + r * .08);
  }
}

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
    super(); Object.assign(this, { exact: true, level: 1, tank: new Tank(), W: 360, H: 530, SEA: 434, FLOOR: 316, CAP: 20, pipes: [], jetsOn: [], notes: [], clouds: [], guests: [], time: 0, wait: 0, won: false, open: false, k: 1, ox: 0, oy: 0, runs: 0, from: null, aim: null, waste: 0, over: 0, merged: 0, paints: {}, icons: {}, fed: [] });
    this.hand = { on: false, x: 0, y: 0, vx: 0, vy: 0, down: false, still: 1, finger: null }; this.xs = Array.from({ length: 19 }, (_, i) => i * 20); this.ys = this.xs.map(() => this.FLOOR); this.bars = [];
    this.guests = [new Guest(this), new Guest(this), new Guest(this)]; this.octo = null;
  }
  get w() { return this.W; }
  get h() { return this.H; }
  get water() { return this.tank; }
  get walls() { return this.bars; }
  get touch() { return this.hand; }
  get deep() { return true; }
  get data() { return Store.data.klecks; }
  get movers() { return this.guests.flatMap(g => g.home ? g.movers : []); }

  /* ---- Spielstand ---- */
  fresh() { return { v: 2, max: 1, stars: {}, run: null }; }
  clean(s) {                                              // v: 2 ist das Spiel zum Zusammenführen, Stände des früheren Spiels passen nicht dazu
    if (!s || s.v !== 2) return this.fresh(); const d = Object.assign(this.fresh(), River.clean(s)), r = s.run, num = v => Number.isFinite(v); if (!r || !Number.isInteger(r.level) || r.level < 1 || r.level > d.max || !Array.isArray(r.fed) || !Array.isArray(r.board)) return d;
    const m = this.plan(r.level), fed = m.wishes.map((w, i) => Number.isInteger(r.fed[i]) ? clamp(r.fed[i], 0, w.n) : 0); if (fed.every((v, i) => v === m.wishes[i].n)) return d;
    d.run = { level: r.level, waste: Number.isInteger(r.waste) ? clamp(r.waste, 0, 999) : 0, fed, board: r.board.slice(0, 26).filter(q => Array.isArray(q) && HUES[q[0]] && Number.isInteger(q[1]) && q[1] >= m.low && q[1] < m.low + PIECES.length && num(q[2]) && num(q[3])).map(q => [q[0], q[1], clamp(Math.round(q[2]), 15, this.W - 15), clamp(Math.round(q[3]), 20, this.FLOOR - 70)]) }; return d;
  }
  save() {
    if (!this.open || this.won) return; this.data.run = this.merged || this.fed.some(v => v) ? { level: this.level, waste: this.waste, fed: this.fed.slice(), board: this.list.filter(b => b.loose).map(b => [b.hue, b.stage, Math.round(b.x), Math.round(b.y)]) } : null; Store.flush();
  }
  leave() { if (!this.open) return; this.save(); this.open = false; this.grip = null; clearTimeout(this.timer); }

  /* ---- Level ---- */
  title(q) { return BLENDS[q.slice().sort().join('+')] || big(q[0]); }
  recipe(q) { const c = {}; q.mix.forEach(k => { c[k] = (c[k] || 0) + 1; }); const l = Object.keys(c).sort((a, b) => c[b] - c[a]); return l.length < 2 ? 'nur ' + big(l[0]) : l.map(k => (c[k] > 1 ? c[k] + ' × ' : '') + big(k)).join(' + '); }
  world(w) { const a = ['Tropfen', 'Blubber', 'Klecks', 'Glibber', 'Schmatz', 'Quatsch', 'Wabbel', 'Prust', 'Schlürf', 'Kicher', 'Gluck'], b = ['tal', 'bucht', 'heim', 'grund', 'riff', 'quelle', 'hafen', 'teich', 'grotte', 'lagune']; return { name: a[w * 3 % a.length] + b[(w * 7 + (w / 110 | 0)) % b.length], hue: (250 + w * 47) % 360 }; }
  low(n) { return n < 13 ? 1 : 1 + Math.floor((n - 11) / 2); }      // sind alle Strahlen offen, tropfen immer größere Zahlen heraus
  opens(n) { return OPENS[n - 1] || ''; }
  both(a, b) {                                            // was wird aus zweien? Leer, wenn sie nicht zusammenpassen
    if (a.stage !== b.stage || a.stage >= this.map.low + PIECES.length - 1) return ''; if (a.hue === b.hue) return a.hue; if (a.hue === 'bunt') return b.hue; if (b.hue === 'bunt') return a.hue; return PAIRS[[a.hue, b.hue].sort().join('+')] || '';
  }
  plan(n) {
    const R = rng(n * 6007 + 13), pick = a => a[R() * a.length | 0], low = this.low(n), pool = OPENS.slice(0, n), base = pool.filter(c => HUES[c].length < 2), shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let on = pool.slice(); if (n > 4) { on = [this.opens(n) || pick(pool)]; for (const c of shuffle(base.slice()).slice(0, 2)) if (!on.includes(c)) on.push(c); const many = n < 7 ? 4 : 3 + (R() * 3 | 0); for (const c of shuffle(pool.slice())) if (on.length < many && !on.includes(c)) on.push(c); }
    const prime = on.filter(c => HUES[c].length < 2), reach = on.filter(c => c !== 'bunt'); for (const a of prime) for (const b of prime) if (a < b) { const c = PAIRS[[a, b].sort().join('+')]; if (c && !reach.includes(c)) reach.push(c); }
    const fresh = this.opens(n), first = fresh && fresh !== 'bunt' ? fresh : pick(reach), many = n === 1 ? 2 : Math.min(9, 2 + Math.round(n * .6)) + clamp(Math.floor(Math.log2(n / 15)), 0, 6), most = 1 + (n > 1) + (n > 5) + (n > 13) + (n > 29), wishes = [];
    for (let i = 0; i < many; i++) {
      let c = i ? pick(reach) : first; for (let t = 0; t < 6 && i && wishes[i - 1].c === c; t++) c = pick(reach); if (i === many - 1 && n > 1 && reach.length > on.length) c = pick(reach.filter(q => !on.includes(q)));      // am Schluss etwas Gemischtes
      const k = n === 1 ? 1 + i : clamp(1 + Math.round(R() * (most - 1) + i / many), 1, most); wishes.push({ c, s: low + k, n: k < 3 && n > 3 && R() < .35 ? 2 : 1, who: R() * 9999 | 0 });
    }
    const side = R() < .5, form = DECKS[(n * 3 + (n / 8 | 0) + 5) % 8], bend = .8 + R() * .3, also = DECKS[1 + R() * 7 | 0], less = n > 8 ? .12 + R() * .28 : 0, keys = Object.keys(TWISTS), first2 = n < 4 ? '' : keys[(n * 3 + (n / 7 | 0)) % keys.length], more = n > 19 && first2 && R() < .45 ? pick(keys.filter(k => k && k !== first2)) : '', twist = [first2, more].filter(Boolean), ys = this.xs.map(x => { const u = side ? x / this.W : 1 - x / this.W; return n === 1 ? this.FLOOR : this.FLOOR - Math.min(74, form(u) * bend + also(1 - u) * less); }), k = on.length;
    const room = this.W / k, order = shuffle(on.slice()), pipes = order.map((c, i) => [Math.round((i + .5) * room), c]), at = Math.round(80 + R() * 200);
    return { n, low, on, wishes, twist, ys, pipes, isle: twist.includes('isle') ? [at - 58, 176, at + 58, 176] : null, slots: n === 1 ? [180] : n < 5 ? [100, 260] : [62, 180, 298], every: Math.max(.55, (n === 1 ? 1.25 : 1.05 - n * .008) * (twist.includes('rush') ? .5 : 1)), pull: twist.includes('moon') ? .32 : 1, spring: twist.includes('bounce') ? .8 : .1, say: this.words(n, on, twist, wishes) };
  }
  words(n, on, twist, wishes) {
    const say = ['Gleiche Kleckse werden zusammen größer.', 'Neu: Blau! Gleich großes Blau und Gelb ergeben zusammen Grün.', 'Neu: Rot! Mit Gelb wird es Orange, mit Blau Lila.', 'Neu: Weiß! Es macht Farben zart. Rot und Weiß ergeben Rosa.', 'Neu: der Regenbogen-Klecks. Er passt zu jeder Farbe.'][n - 1]; if (say) return say;
    if (twist.length) return twist.map(k => TWISTS[k]).join(' '); if (n === 13) return 'Alle Strahlen sind offen! Ab jetzt tropfen immer größere Zahlen heraus.'; const w = wishes.find(q => !on.includes(q.c)); return w ? big(w.c) + ' = ' + HUES[w.c].map(big).join(' + ') + ', beide gleich groß.' : 'Was du nicht brauchst, wirfst du zwischen den Oktopussen ins Wasser.';
  }
  paint(hue) { return this.paints[hue] || (this.paints[hue] = mixture(HUES[hue])); }
  size(stage) { return PIECES[clamp(stage - (this.map ? this.map.low : 1), 0, PIECES.length - 1)]; }

  start(n = this.level) {
    clearTimeout(this.timer); this.runs++; this.level = clamp(n, 1, River.MOST); const m = this.map = this.plan(this.level), t = this.tank, run = this.data.run && this.data.run.level === this.level ? this.data.run : null, hexes = q => q === 'bunt' ? '#ffffff' : 'rgb(' + this.paint(q).rgb.join() + ')';
    if (!t.cap) { t.fit(0, 0, this.W, this.H, 4.6, 2300, 2); Object.assign(t, { drag: .9, blend: .00004, vivid: .6, part: .07 }); } t.ground(); this.icons = {};
    this.pipes = m.pipes.map(([x, c]) => ({ x, c, hex: hexes(c), p: this.paint(c).want, idle: 9, slide: c === this.opens(this.level) && this.level > 1 ? 1 : 0, press: 0 })); this.flood(94, SEAS[((this.level - 1) / 10 | 0) % SEAS.length].map(q => mixture(q).want));
    Object.assign(this, { list: [], grip: null, splats: [], ring: null, jetsOn: [], notes: [], clouds: [], fed: run ? run.fed.slice() : m.wishes.map(() => 0), waste: run ? run.waste : 0, merged: run ? 1 : 0, time: 0, due: .3, wait: 0, saved: 0, won: false, from: null, aim: null, open: true });
    this.ys = m.ys.slice(); this.build(); if (run) for (const [hue, stage, x, y] of run.board) this.add(new Piece(this, x, y, hue, stage));
    for (const g of this.guests) { g.leave(); g.wish = null; } this.seat(true); this.layout(); this.show(); if (this.level > 1 && this.opens(this.level)) this.say('Neuer Strahl: ' + big(this.opens(this.level)) + '!', this.W / 2, 150, true, 2.6);
  }
  build() { this.bars = []; for (let i = 1; i < this.xs.length; i++) this.bars.push({ ax: this.xs[i - 1], ay: this.ys[i - 1], bx: this.xs[i], by: this.ys[i], r: 0 }); }
  seat(quick) {                                           // wer noch hungrig ist, bekommt einen freien Platz
    const m = this.map, busy = this.guests.map(g => g.wish && g.wish.i); this.wake = 0;
    m.slots.forEach((x, i) => { const g = this.guests[i]; if (g.home) return; const j = m.wishes.findIndex((w, j) => this.fed[j] < w.n && !busy.includes(j)); if (j < 0) return; busy.push(j); g.come(x, Object.assign(m.wishes[j], { i: j })); if (quick) { g.y = this.SEA + 30; } });
  }
  flood(level, ps) {                                      // ruhiges Wasser, oben hell, unten satt; bunt wird es erst durch das, was hineinkommt
    const t = this.tank, s = t.s, m = Math.min(t.cap, Math.floor(level * t.w / t.area)), row = Math.floor((t.w - s) / (s * .98)); t.n = 0; t.fresh = true; t.most = m;
    for (let i = 0; i < m; i++) { const u = (i % row + .5) / row, k = clamp(i / m * 1.3 - .15 + .12 * Math.sin(u * 9), 0, 1); t.add(s * .5 + u * (t.w - s), t.h - s * .5 - Math.floor(i / row) * s * .97, 0, 0, ps[0].map((v, q) => lerp(v, ps[1][q], k))); } t.most = t.cap; this.full = m; t.tops.fill(t.h - level);
  }
  layout() {                                              // quer stehen Text und Knöpfe neben dem Feld
    const short = view.ch < 480, top = short ? 12 : 124, h = view.ch - top - (short ? 8 : 84); this.k = Math.min((view.cw - 12) / this.W, h / this.H); this.ox = (view.cw - this.W * this.k) / 2; this.oy = top + (h - this.H * this.k) / 2;
  }

  /* ---- Ablauf ---- */
  step() {
    if ($('vRiver').classList.contains('on') || $('vMap').classList.contains('on') || !this.open) return;
    this.time += DT; const t = Touch, h = this.hand, k = this.k; Object.assign(h, { on: t.on, down: t.down, still: t.still, x: (t.x - this.ox) / k, y: (t.y - this.oy) / k, vx: t.vx / k, vy: t.vy / k }); if (this.grip && !t.down) this.drop(this.grip, true);
    this.sway(DT); if (!this.won) this.rain(DT);
    for (const q of this.jetsOn) { q.step(DT); if (!this.list.some(b => b.on === q)) q.on = false; } this.jetsOn = this.jetsOn.filter(q => !q.gone); for (const p of this.pipes) { p.idle += DT; p.slide = Math.max(0, p.slide - DT * 1.3); p.press = Math.max(0, p.press - DT * 5); }
    for (const b of this.list.slice()) b.live(DT); this.solve(DT); this.meet(); this.fade(DT);
    for (const g of this.guests) g.live(DT); if ((this.wake += DT) > .8 && !this.won) this.seat();
    for (const q of this.notes) { q.t += DT; q.y -= (q.life > 2 ? 6 : 26) * DT; } if (this.notes.length) this.notes = this.notes.filter(q => q.t < q.life);
    if (this.aim && ((this.aim.t -= DT) <= 0 || !this.list.includes(this.aim.a) || this.aim.b && !this.list.includes(this.aim.b) || this.grip)) this.aim = null;
    if ((this.wait += DT) >= 1 / 60) { this.wait = 0; const w = this.tank; w.movers = this.movers; for (let i = 0; i < 12 && w.n > this.full; i++) { let q = Math.random() * w.n | 0; for (let m = 0; m < 5; m++) { const j = Math.random() * w.n | 0; if (w.y[j] > w.y[q]) q = j; } w.drop(q); } if (this.clouds.length) this.stain(1 / 60); w.step(1 / 60, 1000 * Tilt.gx + Tilt.px, 1000 * Tilt.gy + Tilt.py, Math.min(.01, Tilt.shake * .008)); }
    if ((this.saved += DT) > 6) { this.saved = 0; this.save(); }
  }
  sway(dt) {                                              // der Steg, beim Wackelsteg in Bewegung
    const m = this.map; if (!m.twist.includes('wave')) { this.lift = null; return; } this.lift = this.ys.slice(); this.ys = m.ys.map((y, i) => y - 13 - 13 * Math.sin(this.time * 1.5 + i * .42)); this.lift = this.ys.map((y, i) => (y - this.lift[i]) / dt); this.build();
  }
  floor(x) { const q = clamp(x / 20, 0, 17.999), i = q | 0; return lerp(this.ys[i], this.ys[i + 1], q - i); }
  roof(x) { let y = this.floor(x); if (this.map.isle && x > this.map.isle[0] - 8 && x < this.map.isle[2] + 8) y = this.map.isle[1] - 7; for (const b of this.list) if (b.loose && b !== this.grip && Math.abs(b.x - x) < b.r * .9) y = Math.min(y, b.y - b.r * .8); return Math.max(66, y); }      // worauf ein Tropfen hier landet
  get full20() { return this.list.filter(b => b.loose || b.on).length >= this.CAP; }

  /* Teilt jedem offenen Wunsch die Kleckse zu, aus denen er entstehen kann: wer schon da ist zuerst, dann der Reihe nach.
     Gerechnet wird in kleinsten Klecksen, lack sagt, was dafür je Strahl noch fehlt. Alles Übrige braucht gerade niemand. */
  share() {
    const m = this.map, u = b => 2 ** (b.stage - m.low), free = this.list.filter(b => !b.gulp && b.hue !== 'bunt').sort((a, b) => b.stage - a.stage), here = this.guests.map(g => g.home && g.wish ? g.wish.i : -1), eats = i => this.list.filter(b => b.gulp && b.gulp.to.wish && b.gulp.to.wish.i === i).length, jobs = [];
    const take = (hue, left, set) => { for (const b of free.slice()) if (b.hue === hue && u(b) <= left) { left -= u(b); set.push(b); free.splice(free.indexOf(b), 1); } return left; };
    const open = m.wishes.map((w, i) => ({ w, i, n: w.n - this.fed[i] - eats(i), here: here.includes(i) })).filter(q => q.n > 0).sort((a, b) => b.here - a.here || a.w.s - b.w.s);
    for (const q of open) for (let k = 0; k < q.n; k++) { const mine = [], lack = {}, left = take(q.w.c, 2 ** (q.w.s - m.low), mine); if (left && m.on.includes(q.w.c)) lack[q.w.c] = left; else if (left) for (const c of HUES[q.w.c]) lack[c] = take(c, left / 2, mine); jobs.push({ w: q.w, i: q.i, here: q.here, mine, lack }); }
    return { jobs, free };
  }
  rain(dt) {                                              // es tropft, was den Gästen fehlt, dazu ab und zu etwas anderes
    if ((this.due -= dt) > 0) return; this.due = this.map.every * (this.time < 3 ? .5 : 1); if (this.full20) return; const need = {}, likes = new Set(); for (const q of this.share().jobs) { likes.add(q.w.c); HUES[q.w.c].forEach(c => likes.add(c)); if (q.here) for (const c in q.lack) need[c] = (need[c] || 0) + q.lack[c]; }
    const l = this.pipes.map(p => [p, p.c === 'bunt' ? .4 : (need[p.c] || 0) + (likes.has(p.c) ? .14 : .03)]), all = l.reduce((a, q) => a + q[1], 0); if (!Object.values(need).some(v => v > 0) && this.list.length > 5) return;
    let z = Math.random() * all; for (const [p, v] of l) if ((z -= v) <= 0) { this.drip(p); return; }
  }
  drip(p) {
    if (this.full20 || p.idle < .22) return false; p.idle = 0; const q = new Stream(p.x, 33, this.roof(p.x), 9, p.hex, 420), b = new Piece(this, p.x, 34, p.c, this.map.low); b.on = q; b.age = 0; this.jetsOn.push(q); this.add(b); return b;
  }

  /* Feste Körper: fallen, stoßen, rollen, liegen bleiben */
  solve(dt) {
    const m = this.map, gx = (1000 * Tilt.gx + Tilt.px) * m.pull + (m.twist.includes('wind') ? 330 * Math.sin(this.time * .8) * Math.max(0, Math.sin(this.time * .31)) : 0), gy = (1000 * Tilt.gy + Tilt.py) * m.pull, L = this.list.filter(b => !b.on && !b.gulp && b !== this.grip), slow = Math.exp(-.5 * dt), o = [0, 0];
    for (const b of L) { b.vx = clamp((b.vx + gx * dt) * slow, -900, 900); b.vy = clamp((b.vy + gy * dt) * slow, -1000, 1000); b.x += b.vx * dt; b.y += b.vy * dt; b.ground = false; }
    const hit = (b, nx, ny, d, mvy, e = m.spring) => {
      b.x += nx * d; b.y += ny * d; if (ny < -.55) b.ground = true; const v = b.vx * nx + (b.vy - mvy) * ny; if (v >= 0) return; const tx = b.vx - nx * v, ty = b.vy - mvy - ny * v, rub = Math.exp(-5 * dt), k = v < -60 ? -v * e : 0; b.vx = tx * rub + nx * k; b.vy = mvy + ty * rub + ny * k; if (v < -110) { b.ov += clamp(v * .009, -6, 0) * (Math.abs(ny) > .5 ? 1 : -1); b.tv += rand(-1, 1) * v * .003; if (v < -330 && b.r > 22) Sound.glug(.4); }
    };
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * .95; if (a.sunk || b.sunk || dx > min || dx < -min || dy > min || dy < -min) continue; const d = Math.hypot(dx, dy) || .01; if (d >= min) continue;
        const nx = d < .02 ? 1 : dx / d, ny = d < .02 ? 0 : dy / d, w = b.area / (a.area + b.area), p = (min - d) * .6; a.x -= nx * p * w; a.y -= ny * p * w; b.x += nx * p * (1 - w); b.y += ny * p * (1 - w); const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v >= 0) continue; const J = -v * (1 + (v < -90 ? m.spring : 0)); a.vx -= nx * J * w; a.vy -= ny * J * w; b.vx += nx * J * (1 - w); b.vy += ny * J * (1 - w); if (v < -150) { a.ov += v * .004; b.ov += v * .004; }
      }
      for (const b of L) {
        const r = b.r * .97; if (b.ghost) { if (b.y < this.floor(b.x) - r && b.vy > -300) b.ghost = false; } else if (!b.sunk) {
          const f = this.floor(b.x), lift = this.lift ? this.lift[clamp(Math.round(b.x / 20), 0, 18)] : 0; if (b.y > f - 1) hit(b, 0, -1, b.y - f + r, lift); else for (let i = clamp((b.x - r) / 20 | 0, 0, 17), e = clamp((b.x + r) / 20 | 0, 0, 17); i <= e; i++) { const d = Fluid.gap(this.bars[i], b.x, b.y, o) - r; if (d < 0 && o[1] < 0) hit(b, o[0], o[1], -d, lift); }
          if (m.isle) { const q = m.isle, d = Fluid.gap({ ax: q[0], ay: q[1], bx: q[2], by: q[3], r: 7 }, b.x, b.y, o) - r; if (d < 0) hit(b, o[0], o[1], -d, 0); }
        }
        if (b.x < r) hit(b, 1, 0, r - b.x, 0); else if (b.x > this.W - r) hit(b, -1, 0, b.x - this.W + r, 0); if (b.y < r) hit(b, 0, 1, r - b.y, 0);
      }
    }
    for (const b of L) { if (b.sunk && b.y > this.tank.surface(clamp(b.x, 4, this.W - 4)) + b.r * .4) this.dissolve(b); else if (b.ground && Math.abs(b.vx) < 7 && !this.lift) b.vx *= Math.exp(-8 * dt); }
  }
  gap(x) { const l = [6].concat(this.map.slots, this.W - 6), at = l.slice(1).map((v, i) => (v + l[i]) / 2).filter(v => !this.map.slots.some(s => Math.abs(s - v) < 47)); return (at.length ? at : [18]).reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); }      // wo man zwischen den Oktopussen ins Wasser wirft
  loved(b) { return this.map.wishes.some((w, i) => this.fed[i] < w.n && w.c === b.hue && w.s === b.stage); }
  meet() {                                                // nur was gerade erst jemand bewegt hat, verschmilzt mit seinen Nachbarn, und nie, was gerade jemand haben will
    const near = (a, b, k) => Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * k; for (const a of this.list) if (a.loose && this.time - a.mine < 1.1 && a.r > this.size(a.stage) * .9 && !this.loved(a)) for (const b of this.list) if (b !== a && b.loose && b.age > .1 && (b.hue === a.hue && b.stage === a.stage) && this.both(a, b) && near(a, b, a === this.grip ? .8 : 1.03)) { this.fuse(a, b); return; }
  }
  fuse(a, b) {                                            // a schluckt b und bekommt die nächste Zahl
    const hue = this.both(a, b); if (!hue) return false; const m = this.paint(hue), k = .5, chain = this.time - (this.last || -9) < 1.15 && a !== this.grip; this.last = this.time; this.links = chain ? (this.links || 1) + 1 : 1;
    a.meals.push({ x: b.x - a.x, y: b.y - a.y, r: b.r, c: b.c.slice(), t: 0 }); if (a !== this.grip) { a.x = lerp(a.x, b.x, k); a.y = lerp(a.y, b.y, k); a.meals[a.meals.length - 1].x *= .5; a.meals[a.meals.length - 1].y *= .5; a.vx = (a.vx + b.vx) * .3; a.vy = Math.min(0, a.vy * .2) - 150; }
    a.hue = hue; a.stage++; a.p = m.want.slice(); a.top = m.top; a.tone(); a.mine = this.time; a.ov += 4.5; a.tv += 2; a.joy = 1.4; a.awake = 0; this.remove(b); this.merged++; this.aim = null;
    if (!Prefs.calm) { this.ring = { x: a.x, y: a.y, r: a.r * .7, c: a.c.slice(), t: .12 }; } const f = 260 * 1.12 ** Math.min(14, a.stage - this.map.low + this.links); Sound.tone(f, f * 1.9, .17, .12); Sound.glug(clamp(.7 - a.r / 90, .1, 1)); if (chain) this.say('Kette × ' + this.links, a.x, a.y - a.r - 16); return a;
  }

  /* ---- Füttern ---- */
  wants(g, b) { return !!g.wish && g.off < 0 && g.wish.c === b.hue && g.wish.s === b.stage || !!g.wish && g.off < 0 && b.hue === 'bunt' && g.wish.s === b.stage; }
  give(g, b) {
    b.joy = 1; if (!g.wish || g.off >= 0) { this.toss(b); return; } const w = g.wish;
    if (!this.wants(g, b) || this.fed[w.i] + this.list.filter(q => q.gulp && q.gulp.to === g).length >= w.n) { g.no = .55; g.fear = .5; this.say(b.hue !== w.c && b.hue !== 'bunt' ? 'Ich mag ' + big(w.c) + '!' : b.stage < w.s ? 'Zu klein!' : 'Zu groß!', g.x, g.y - 88); Sound.bad(); this.toss(b); return; }
    b.gulp = { to: g, x: b.x, y: b.y, t: 0 }; Sound.pick();
  }
  eaten(b, g) {
    this.remove(b); const w = g.wish; if (!w) return; this.fed[w.i]++; g.chew = .7; g.joy = 1.6; g.vy += 90; Sound.glug(.1); Sound.cling(); this.tank.splash(g.x, 150, 26); this.clouds.push({ x: g.x, y: g.y + 12, r: 26 + b.r * .8, p: b.hue === 'bunt' ? OPENS.slice(0, 3).map(q => this.paint(q).want) : [b.p], t: 0 });
    if (this.fed[w.i] >= w.n) { const coins = w.s - this.map.low + 1; Wallet.earn(coins); this.say('Mjam! +' + coins + ' ●', g.x, g.y - 62); g.bye(); this.wake = -.5; } else this.say('Mehr davon!', g.x, g.y - 88);
    this.show(); if (this.fed.every((v, i) => v >= this.map.wishes[i].n)) this.win(); else this.save();
  }
  stain(dt) {                                             // die Farbe breitet sich als Wolke im Wasser aus
    const w = this.tank; for (const q of this.clouds) { q.t += dt * 2.4; const R = q.r * Math.min(1, q.t); for (let i = 0; i < w.n; i++) { const dx = w.x[i] - q.x, dy = (w.y[i] - q.y) * 1.25, a = Math.atan2(dy, dx), l = R * (1 + .16 * Math.sin(a * 3 + q.x) + .1 * Math.sin(a * 5 - q.r)); if (dx * dx + dy * dy > l * l) continue; const p = q.p[Math.floor((a + 3.15) * 3 / 6.3) % q.p.length]; w.r[i] = p[0]; w.ye[i] = p[1]; w.b[i] = p[2]; w.top[i] = Math.max(...p); w.age[i] = w.time; } } this.clouds = this.clouds.filter(q => q.t < 1);
  }
  toss(b) { b.ghost = b.y > this.floor(b.x) - b.r; b.sunk = false; b.mine = -9; b.vy = -Math.sqrt(2 * 1000 * this.map.pull * Math.max(30, b.y - this.floor(b.x) + b.r + 62)); b.vx = clamp((this.W / 2 - b.x) * .7, -90, 90); b.fear = .5; b.ov = 4; }      // zurück auf den Steg
  dissolve(b) {
    const t = this.tank, n = Math.min(90, Math.round(b.area * Math.PI / t.area)); t.splash(b.x, Math.min(380, 120 + b.r * 5), b.r); for (let i = 0; i < n; i++) t.add1(b.x + rand(-1, 1) * b.r, b.y + rand(-.4, 1) * b.r, rand(-120, 120), rand(-120, 60), b.hue === 'bunt' ? this.paint(OPENS[i % 3]).want : b.p); this.remove(b); this.waste++; Sound.glug(.2); this.show();
  }
  get stars() { return this.waste < 1 ? 3 : this.waste < 4 ? 2 : 1; }
  win() {
    this.won = true; const n = this.stars, d = this.data, old = d.stars[this.level] || 0, coins = old ? Math.max(0, n - old) * 10 : 20 + 10 * n + (this.level % 10 ? 0 : 50), next = this.opens(this.level + 1), up = this.low(this.level + 1) > this.low(this.level); d.stars[this.level] = Math.max(old, n); d.max = Math.max(d.max, Math.min(this.level + 1, River.MOST)); d.run = null; if (coins) Wallet.earn(coins); else Store.flush();
    for (const b of this.list) b.joy = 9; this.timer = setTimeout(() => { if (Screens.seen === 'klecks') Finish.show(this, { title: 'Alle sind satt!', stars: n, text: next ? 'Freigeschaltet: ein neuer Strahl in ' + (next === 'bunt' ? 'Regenbogen' : big(next)) + '!' : up ? 'Die Strahlen werden stärker: Ab jetzt tropft gleich die ' + this.low(this.level + 1) + ' heraus.' : n === 3 ? 'Und kein Klecks ist im Wasser gelandet.' : 'Wer weniger ins Wasser wirft, bekommt mehr Sterne.', coins, next: 'Nächstes Level' }); }, 1500);
  }
  next() { this.start(this.level + 1); }
  again() { this.data.run = null; this.start(this.level); }
  restart() { Sound.pick(); this.again(); }

  /* ---- Finger ---- */
  spot(e) { return [(e.clientX - this.ox) / this.k, (e.clientY - this.oy) / this.k]; }
  down(e) {
    if (this.won || !this.open) return; const [x, y] = this.spot(e), b = this.at(x, y), p = this.pipes.find(p => y < 74 && Math.abs(p.x - x) < Math.min(38, this.W / this.pipes.length / 2)); this.from = [x, y, Touch.now()]; this.over = 0;
    if (p && !(b && b.y > 60)) { p.press = 1; if (this.drip(p)) Sound.pick(); else if (this.full20) this.say('Voll! Führ erst etwas zusammen.', this.W / 2, 110); return; }
    if (b) { this.grip = b; b.awake = 0; b.ghost = false; Sound.pick(); return; }
    const g = this.guests.find(g => g.over(x, y) || g.home && g.wish && Math.abs(x - g.x) < 36 && y > g.y - 98 && y < g.y); if (g) { g.vy -= 60; g.joy = .6; Sound.glug(.3); if (g.wish) this.say(g.name + ': ' + big(g.wish.c) + ' ' + g.wish.s + (g.wish.n - this.fed[g.wish.i] > 1 ? ', zwei Stück' : ''), g.x, g.y - 98); }
  }
  up(e) {
    const f = this.from, b = this.grip; this.from = null; if (!b) return; if (!e || e.type === 'pointercancel' || !f) { this.drop(b, true); return; } const [x, y] = this.spot(e);
    if (Math.hypot(x - f[0], y - f[1]) < 9 && Touch.now() - f[2] < 350) { this.grip = null; b.joy = 1; b.vy = -170; b.ov = 3; b.mine = -9; return; } this.drop(b);
  }
  drop(b, plain) {                                        // losgelassen: beim Oktopus, auf einem anderen Klecks, im Wasser oder einfach so
    this.grip = null; b.mine = this.time; b.vx = clamp(b.vx, -420, 420); b.vy = clamp(b.vy, -420, 420); if (plain || this.won) { if (b.y > this.floor(b.x) - b.r * .5) this.toss(b); return; }
    const g = this.guests.find(g => g.home && g.wish && Math.abs(b.x - g.x) < 46 && b.y > g.y - 100); if (g) { this.give(g, b); return; }
    let to = null, near = 1e9; for (const q of this.list) if (q !== b && q.loose && this.both(b, q)) { const d = Math.hypot(q.x - b.x, q.y - b.y) / (q.r + b.r); if (d < .95 && d < near) { near = d; to = q; } } if (to) { this.fuse(to, b); to.mine = this.time; return; }
    if (b.y > this.SEA - 18) { b.sunk = true; b.vy = Math.max(b.vy, 40); return; } if (b.y > this.floor(b.x) - b.r * .5) this.toss(b);
  }

  /* ---- Hilfe ---- */
  useful() {                                              // der nächste gute Zug
    const L = this.list.filter(b => b.loose && b !== this.grip && b.age > .2), G = this.guests.filter(g => g.home && g.wish && g.off < 0), m = this.map; for (const g of G) { const a = L.find(b => b.hue !== 'bunt' && this.wants(g, b)); if (a) return { a, g }; }
    const { jobs, free } = this.share(), J = L.filter(b => b.hue === 'bunt'), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), pairs = l => { let q = null, d = 1e9; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (L.includes(l[i]) && L.includes(l[j]) && this.both(l[i], l[j]) && far(l[i], l[j]) < d) { d = far(l[i], l[j]); q = { a: l[i], b: l[j] }; } return q; };
    for (const q of jobs) { const p = pairs(q.mine); if (p) return p; for (const b of q.mine) if (L.includes(b) && b.stage < q.w.s) { const j = J.find(j => j.stage === b.stage); if (j && (q.lack[b.hue] || 0) >= 2 ** (b.stage - m.low)) return { a: j, b }; } }
    if (L.length < 12) return null; const same = {}; for (const b of free.concat(J)) (same[b.hue] = same[b.hue] || []).push(b); for (const c in same) { const p = pairs(same[c]); if (p) return p; }      // Platz schaffen
    const x = this.full20 && free.find(b => L.includes(b)); return x ? { a: x, sea: true } : null;
  }
  tip() {
    if (this.won) return; Sound.pick(); const q = this.useful(); if (q) { this.aim = Object.assign(q, { t: 4 }); if (q.sea) this.say('Den braucht niemand: ab ins Wasser!', this.W / 2, 120, false, 2.4); return; } const need = {}; for (const j of this.share().jobs) if (j.here) for (const c in j.lack) need[c] = (need[c] || 0) + j.lack[c];
    const p = this.pipes.filter(p => need[p.c] > 0).sort((a, b) => need[b.c] - need[a.c])[0]; if (p) { this.say('Tipp auf das Rohr!', clamp(p.x, 80, this.W - 80), 96, false, 2.4); p.press = 1; }
  }
  say(text, x, y, large, life = 1.5) { this.notes.push({ x: clamp(x, 70, this.W - 70), y, text, t: 0, big: !!large, life }); }
  show() {
    const all = this.map.wishes.reduce((a, w) => a + w.n, 0), done = this.fed.reduce((a, b) => a + b, 0), next = this.opens(this.level + 1), left = all - done; $('klTitle').textContent = this.level.toLocaleString('de-DE') + '. ' + this.world((this.level - 1) / 10 | 0).name; $('klInk').style.width = (100 * done / all).toFixed(1) + '%';
    $('klLeft').textContent = left ? 'Noch ' + left + (left === 1 ? ' Wunsch' : ' Wünsche') : 'Alle satt!'; $('klGift').textContent = next ? 'Neuer Strahl' : this.low(this.level + 1) > this.map.low ? 'Stärkere Strahlen' : ''; $('klNextDrop').hidden = !next; if (next) $('klNextDrop').style.background = next === 'bunt' ? 'conic-gradient(' + RAINBOW.concat(RAINBOW[0]).join() + ')' : 'rgb(' + this.paint(next).rgb.join() + ')';
    const v = this.waste; Stars.row($('klStars'), [v < 4 ? 1 : .5, v < 1 ? 1 : v < 4 ? (4 - v) / 3 : 0, v < 1 ? 1 : 0]); $('klSay').textContent = this.map.say;
  }

  /* ---- Bild ---- */
  icon(hue, stage, r) { const k = hue + stage, b = this.icons[k] || (this.icons[k] = new Piece(this, 0, 0, hue, stage)); b.r = r; b.blink = 1; b.look = [0, 0]; b.time = this.time; b.sit = 0; if (hue === 'bunt') b.tone(); return b; }
  back(c) {                                               // Hintergrund im Feld: Licht, sanfte Hügel, ein paar Blasen
    const hue = this.world((this.level - 1) / 10 | 0).hue + (this.level % 10) * 5, W = this.W, H = this.H, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'hsl(' + hue + ' 48% 24%)'); g.addColorStop(.62, 'hsl(' + (hue + 16) + ' 56% 38%)'); g.addColorStop(1, 'hsl(' + (hue + 30) + ' 60% 30%)'); c.fillStyle = g; c.fillRect(-4, -16, W + 8, H + 20);
    if (this.map.twist.includes('moon')) { c.fillStyle = 'rgba(255,250,225,.85)'; c.beginPath(); c.arc(292, 116, 25, 0, 7); c.fill(); c.fillStyle = 'rgba(180,170,190,.35)'; for (const [x, y, r] of [[284, 110, 5], [300, 122, 7], [297, 104, 3]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
    const s = this.level * 1.7; for (const [y, a, l, f] of [[250, 30, 30, .013], [300, 24, 24, .021]]) { c.fillStyle = 'hsla(' + (hue + 8) + ',50%,' + l + '%,.55)'; c.beginPath(); c.moveTo(-4, H); for (let x = -4; x <= W + 4; x += 12) c.lineTo(x, y + a * Math.sin(x * f + s) + a * .5 * Math.sin(x * f * 2.3 + s * 2)); c.lineTo(W + 4, H); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 7; i++) { const y = 420 - ((this.time * (7 + i * 2) + i * 71) % 400), x = (i * 97 + 40) % W + Math.sin(this.time * .6 + i) * 6; c.beginPath(); c.arc(x, y, 4 + i % 4 * 3, 0, 7); c.fill(); }
    if (this.map.twist.includes('wind')) { const v = Math.sin(this.time * .8) * Math.max(0, Math.sin(this.time * .31)); if (Math.abs(v) > .06) { c.strokeStyle = 'rgba(255,255,255,' + (.3 * Math.abs(v)).toFixed(3) + ')'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const y = 90 + i * 36, x = ((this.time * 260 * Math.sign(v) + i * 83) % 440 + 440) % 440 - 40; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 22, y - 6, x + 46, y); c.stroke(); } } }
  }
  path(c, dy) { const n = this.xs.length, X = this.xs, Y = this.ys; c.moveTo(-6, Y[0] + dy); c.lineTo(0, Y[0] + dy); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(X[i], Y[i] + dy, (X[i] + X[i + 1]) / 2, (Y[i] + Y[i + 1]) / 2 + dy); c.lineTo(this.W, Y[n - 1] + dy); c.lineTo(this.W + 6, Y[n - 1] + dy); }
  deck(c) {                                               // der Steg: ein dickes, glänzendes Band
    const rubber = this.map.twist.includes('bounce'), low = Math.max(...this.ys); c.lineCap = c.lineJoin = 'round'; c.save(); c.beginPath(); this.path(c, 0); for (let i = this.xs.length - 1; i >= 0; i--) c.lineTo(this.xs[i], this.ys[i] + 15); c.closePath(); const g = c.createLinearGradient(0, low - 50, 0, low + 16); g.addColorStop(0, rubber ? '#ff9ac6' : '#b7a9ff'); g.addColorStop(1, rubber ? '#d8407f' : '#5d4bb8'); c.fillStyle = g; c.fill();
    c.beginPath(); this.path(c, 15); c.lineWidth = 3; c.strokeStyle = 'rgba(24,8,58,.35)'; c.stroke(); c.beginPath(); this.path(c, 1.5); c.lineWidth = 3.4; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); c.restore();
    if (this.map.isle) { const [a, y, b] = this.map.isle; River.tube(c, [[a, y], [b, y]], 7, '#5d4bb8', '#a596f5'); }
  }
  bubble(c, g) {                                          // was er haben will
    const w = g.wish; if (!w || g.off >= 0 || g.y > this.SEA + 44) return; const left = w.n - this.fed[w.i], hot = this.grip && this.wants(g, this.grip), have = this.list.some(b => b.loose && b.hue !== 'bunt' && this.wants(g, b)), mix = !this.map.on.includes(w.c), W = left > 1 ? 78 : 56, H = 46, x = clamp(g.x, W / 2 + 5, this.W - W / 2 - 5), y = g.y - g.r * 1.4 - (g.hat === 2 ? 48 : g.hat ? 43 : 36) + Math.sin(this.time * 2 + g.home0) * 1.5, s = hot ? 1.12 : 1;
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, H / 2 + 5, 4.5, 0, 7); c.fill(); c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, 16); c.fill(); if (hot || have) { c.lineWidth = 3; c.strokeStyle = '#38d27a'; c.stroke(); }
    const q = this.icon(w.c, w.s, 13.5), at = left > 1 ? -13 : -2; q.x = at; q.y = mix ? -2 : 3; q.show(c); q.badge(c); c.textAlign = 'center'; c.textBaseline = 'middle'; if (left > 1) { c.fillStyle = '#24134f'; c.font = '900 16px system-ui, sans-serif'; c.fillText('× ' + left, 22, 1); }
    if (mix) HUES[w.c].forEach((k, i) => { c.fillStyle = 'rgb(' + this.paint(k).rgb.join() + ')'; c.beginPath(); c.arc(at + (i ? 6 : -6), H / 2 - 7, 4, 0, 7); c.fill(); c.lineWidth = .8; c.strokeStyle = 'rgba(30,12,70,.35)'; c.stroke(); }); c.restore();
  }
  hints(c) {
    const g = this.grip, ring = (b, col, dash) => { c.save(); c.lineWidth = 3; c.strokeStyle = col; if (dash) { c.setLineDash([7, 6]); c.lineDashOffset = -this.time * 26; } c.beginPath(); c.arc(b.x, b.y, b.r * 1.1 + 5 + Math.sin(this.time * 7), 0, 7); c.stroke(); c.restore(); };
    if (g) for (const b of this.list) if (b !== g && b.loose) { const hue = this.both(g, b); if (hue) ring(b, hue === 'bunt' ? '#fff' : 'rgb(' + this.paint(hue).rgb.join() + ')', hue !== g.hue); }
    if (this.aim) { const a = this.aim.a, t = this.aim.b || (this.aim.g ? { x: this.aim.g.x, y: this.aim.g.y - 10, r: 26 } : { x: this.gap(a.x), y: this.SEA + 20, r: 20 }); ring(a, '#fff'); ring(t, '#fff'); const mx = (a.x + t.x) / 2, my = Math.min(a.y, t.y) - 62, n = 9, f = this.time * 1.4 % 1; for (let i = 0; i < n; i++) { const k = (i + f) / n, u = 1 - k; c.fillStyle = 'rgba(255,255,255,' + (.35 + .6 * k).toFixed(2) + ')'; c.beginPath(); c.arc(u * u * a.x + 2 * u * k * mx + k * k * t.x, u * u * a.y + 2 * u * k * my + k * k * t.y, 2.4 + 2 * k, 0, 7); c.fill(); } }
  }
  words2(c) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (const q of this.notes) { const size = q.big ? 27 : 16, k = clamp(q.t * 9, .6, 1); c.globalAlpha = clamp((q.life - q.t) / .4, 0, 1); c.font = '900 ' + (size * k).toFixed(1) + 'px system-ui, sans-serif'; const w = c.measureText(q.text).width || q.text.length * size * .56, x = clamp(q.x, w / 2 + 8, this.W - w / 2 - 8); c.lineWidth = size * .3; c.strokeStyle = 'rgba(24,8,58,.88)'; c.strokeText(q.text, x, Math.max(44, q.y)); c.fillStyle = q.big ? '#ffe08a' : '#fff'; c.fillText(q.text, x, Math.max(44, q.y)); } c.globalAlpha = 1;
  }
  scene(c) {
    c.save(); c.lineCap = c.lineJoin = 'round'; this.back(c); for (const q of this.jetsOn) q.draw(c, this.time);
    this.tank.show(c, .97, { shade: .4, gx: Tilt.gx, gy: Tilt.gy, fine: 2 }, null); for (const g of this.guests) g.show(c); this.tank.veil(c, .3, this.guests.flatMap(g => g.spot()));
    this.deck(c); const L = this.list, g = this.grip; for (const b of L) if (b.on) b.show(c); for (const b of L) if (!b.on && b !== g && !b.gulp) b.show(c); for (const b of L) if (!b.on && b !== g && !b.gulp && !b.sunk) b.badge(c);
    for (const p of this.pipes) { c.save(); c.translate(0, -70 * p.slide * p.slide + p.press * 3); River.taps(c, [p]); if (p.c === 'bunt') { RAINBOW.forEach((q, i) => { c.fillStyle = q; c.fillRect(p.x - 10 + i * 20 / 6, 12, 20 / 6 + .3, 7); }); } c.restore(); }
    for (const q of this.guests) this.bubble(c, q); this.hints(c); for (const b of L) if (b.gulp) b.show(c); if (g) { g.show(c); g.badge(c); } this.mess(c); this.words2(c); c.restore();
  }
  draw(c) {
    if (Screens.seen !== 'klecks' || !this.tank.cap || !this.map) return; const hue = this.world((this.level - 1) / 10 | 0).hue; River.sky(c, hue); const d = view.dpr * this.k; c.setTransform(d, 0, 0, d, this.ox * view.dpr, this.oy * view.dpr);
    c.save(); c.beginPath(); c.roundRect(-3, -14, this.W + 6, this.H + 17, 20); c.clip(); this.scene(c); c.restore(); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.roundRect(-3, -14, this.W + 6, this.H + 17, 20); c.stroke(); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }
  poster(cv) {                                            // Bild für die Spielauswahl, einmal gezeichnet
    if (cv.width === 440 || !cv.getContext || this.open) return; const c = cv.getContext('2d'), keep = Sound.on, level = this.level, run = this.data.run; cv.width = 440; cv.height = 500; Sound.on = false; this.data.run = null; this.start(3); this.notes = []; this.guests.forEach(g => g.leave());
    const m = this.map; Object.assign(m, { twist: [], isle: null, on: ['gelb', 'blau', 'rot'] }); this.ys = this.xs.map(x => this.FLOOR - 26 * (2 * x / this.W - 1) ** 2); this.build(); const put = (x, hue, s) => Object.assign(this.add(new Piece(this, x, 240, hue, s)), { blink: 1, look: [.1, .1] }); put(190, 'grün', 6); put(268, 'blau', 4); put(118, 'gelb', 3); put(316, 'rot', 2); put(84, 'blau', 1); const o = this.guests[0]; o.come(180, { c: 'grün', s: 6, n: 1, i: 0, who: 1 }); o.y = this.SEA; for (let i = 0; i < 220; i++) { for (const b of this.list) { b.live(DT); b.think = 9; } this.solve(DT); if (i % 2) this.tank.step(1 / 60, 0, 1000); o.live(DT); } o.blink = 1; o.look = [.1, -.6]; for (const b of this.list) { b.blink = 1; b.joy = b.stage > 3 ? 1 : 0; }
    c.setTransform(1.5, 0, 0, 1.5, 220 - 192 * 1.5, 500 - 516 * 1.5); this.pipes = []; this.scene(c); c.setTransform(1, 0, 0, 1, 0, 0); this.list = []; this.tank.n = 0; this.tank.fresh = true; o.leave(); this.map = null; this.level = level; this.open = false; this.data.run = run; Sound.on = keep;
  }
})();
