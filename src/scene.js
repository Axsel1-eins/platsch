/* =====================================================================
   STARTMENÜ  –  wenig Elemente, viel Flüssigkeit.
   Farbe strömt von oben auf die eine große Taste. Dort wird sie zu
   Teilchen (fluid.js), läuft über die Kante und fällt ins Becken (pool.js).
   Das Becken beginnt leer, färbt sich und steigt. Alles lässt sich
   anfassen: Strahlen ziehen, Rampen malen, Kleckse werfen, im Becken rühren.
   ===================================================================== */
const SPRING = -14;                                       // hier oben, außerhalb des Bildes, beginnt jeder Strahl

/* Strahl, der auf dem ersten festen Körper unter ihm landet und dort zu Teilchen wird, sonst im Becken. */
class Jet extends Stream {
  constructor(x, y0, w, c, v0) { super(x, y0, y0, w, c, v0); this.debt = 0; this.side = 1; this.solid = null; this.y1 = this.aim(); }
  aim() { const q = Ledges.under(this); this.solid = q && q.o; return q ? q.y : Pool.surface(this.foot) + 5; }
  edge(y) {                                               // am Aufprall wird der Strahl breit und geht in den Film über
    const e = super.edge(y), d = this.y1 - y;
    if (this.solid && this.landed && d < 15) e[1] *= 1 + 1.1 * (1 - d / 15) ** 2.4;
    return e;
  }
  step(dt) {
    if (this.goal !== undefined) this.drag(clamp(this.x + clamp((this.goal - this.x) * dt * 16, -1500 * dt, 1500 * dt), 4, view.cw - 4), dt); else if (this.past) this.drag(this.x, dt);
    const y = this.aim();
    if (y < this.y1 - 9 && this.head > y + 9) {           // etwas ist dazwischengekommen: der untere Teil reißt ab und fällt weiter
      const q = new Stream(this.x, this.y0, this.head, this.w, this.c, this.v0);
      Object.assign(q, { past: this.past && this.past.slice(), pi: this.pi, pt: this.pt, on: false, tail: y + 6, vt: this.speed(y), head: this.head, vh: this.vh, f: this.f, far: this.far, wet: this.wet }); Acts.rest.push(q);
      this.head = y; this.wet = false;
    }
    this.y1 = y; super.step(dt);
    if (this.landed) this.vh = this.speed(this.y1);
    if (!this.landed || this.tail >= this.y1) return;
    if (!this.solid) { Pool.hit(this, dt); return; }
    const o = this.solid, r = Fluid.SIZE, v = Math.min(420, this.speed(this.y1)), half = this.wide / 2;
    this.debt = Math.min(9, this.debt + this.w * this.v0 * .44 * dt * this.pulse / (r * r));
    if (o.ink) o.ink(this.c, this.w * this.v0 * .13 * dt, this.foot);
    if (o.push) o.push(this.w * dt * 9 * this.pulse, this.foot);
    for (; this.debt >= 1; this.debt--) {                 // der Aufprall lenkt den Strahl nach beiden Seiten um
      const s = this.side = -this.side, up = Math.random() < .045;           // ab und zu springt ein Tropfen hoch
      if (up) Fluid.add(this.foot + s * (half + 4), this.y1 - r * 2.4, s * rand(50, 150), -rand(130, 270), this.c);
      else Fluid.add(this.foot + s * half * rand(.75, 1.15), this.y1 - r * rand(.55, 1.2), s * (v * .5 + 45) * rand(.85, 1.15), v * .1, this.c);
    }
  }
}

const Acts = {
  front: [], rain: [], side: [], back: [], rest: [],                // einzelne Strahlen, freie auf die Taste, ferne dahinter, abgerissene Stücke
  next: 1, nextBack: .3, nextSide: .6, RISE: .0052,       // so viel vom Bildschirm füllt sich je Sekunde, wenn gleich viele Strahlen laufen wie im Mittel
  get size() { return Math.max(1, view.cw * view.ch / 3e5); },             // Fläche gegenüber einem Handy: so viel mehr muss herunterkommen, damit das Becken gleich schnell steigt
  get thick() { return clamp(Math.sqrt(this.size), 1, 2); },
  get flow() { return Screens.seen !== 'menu' ? 31 : this.RISE * view.cw * view.ch / (.56 * this.most * 15 * Math.min(1.65, this.thick) + (.85 * this.mostSide * 16 + .74 * Math.min(1, 1.4 - 434 / view.cw) * this.mostBack * 7) * this.thick); },      // Farbe je Sekunde und Bildpunkt Breite: gleich für alle Strahlen, darum steigt es nur, wenn etwas hineinläuft
  get mostSide() { return view.cw < 640 ? 0 : clamp(Math.round((view.cw - 300) / 190), 2, 9) - (Pace.level > 1 ? 1 : 0); },      // kräftige Strahlen neben dem Knopf, wo Platz ist
  get most() { return clamp(Math.round(view.cw / 150), 2, 4) - (Pace.level > 1 ? 1 : 0); },       // so viele freie Strahlen zugleich
  get mostBack() { return clamp(Math.round(view.cw / 110), 3, 14); },   // so viele ferne Strahlen zugleich

  reset() { this.front = []; this.rain = []; this.side = []; this.back = []; this.rest = []; this.next = .5; this.nextBack = .3; this.nextSide = .4; Fluid.clear(); Blobs.reset(); },      // nach einer Größenänderung ruhig neu beginnen
  step() {
    this.drizzle();
    for (const name of ['back', 'side', 'front', 'rain']) { for (const q of this[name]) q.step(DT); this[name] = this[name].filter(q => !q.gone); }
    for (const q of this.rest) { q.y1 = Pool.surface(q.foot) + 5; if (q.landed && !q.gone) Pool.hit(q, DT); q.step(DT); }
    this.rest = this.rest.filter(q => !q.gone);
    Fluid.cores = []; for (const list of [this.front, this.rain, this.side, this.back]) for (const q of list) if (q.solid && q.landed && q.tail < q.y1 - 12) { const d = q.foot - q.solid.x; Fluid.cores.push({ x: q.foot, y: q.y1, r: q.wide * .5, dir: q.solid.bx !== undefined ? 0 : Math.abs(d) < 14 ? 0 : Math.sign(d) }); }
    Fluid.step(DT);
  },
  drizzle() {                                             // Strahlen auf die Taste und dünne, dunklere ganz hinten
    for (const list of [this.rain, this.side, this.back]) for (const q of list) if (q.on && (q.left -= DT) <= 0) q.on = false;
    const b = Menu.rect;
    if (!b) return;
    if ((this.next -= DT) <= 0) { this.next = rand(.6, 1.6); this.pour(this.rain, this.most, b.left + 30, b.right - 30, rand(12, 18) * Math.min(1.65, this.thick), 60, rand(3, 6)); }
    if ((this.nextSide -= DT) <= 0) { this.nextSide = rand(.3, .9); this.pour(this.side, this.mostSide, 20, view.cw - 20, rand(12, 20) * this.thick, 70, rand(4, 9)); }
    if ((this.nextBack -= DT) <= 0) { this.nextBack = rand(.25, .8); this.pour(this.back, this.mostBack, 6, view.cw - 6, rand(5, 9) * this.thick, 30, rand(3.5, 8)); }
  },
  pour(list, most, from, to, w, gap, left) {              // neuer Strahl an einer freien Stelle, sonst später noch einmal
    if (list.length >= most || Fluid.n > Fluid.cap * .82) return;
    for (let i = 0; i < 9; i++) {
      const x = rand(from, to);
      if (!Ledges.clear(x, w) || list.some(q => Math.abs(q.x - x) < gap)) continue;
      if (list !== this.rain && x + w > Menu.rect.left && x - w < Menu.rect.right) continue;      // ferne nur neben der Taste, sonst wird der Film dort trüb
      const q = this.run(list, x, SPRING, w, Paint.strong()); q.left = left; q.far = list === this.back;
      return;
    }
  },
  run(list, x, y0, w, c) { const q = new Jet(x, y0, w, c); list.push(q); return q; }
};

/* Von der Seite gesehen: Farbe kann weder vor noch hinter einem Körper vorbei. */
const Ledges = {
  tops: [],                                               // Tasten und Münzen am oberen Rand
  layout() { this.tops = ['tCoinBox', 'bSettings', 'bGift'].filter(id => !$(id).hidden).map(id => $(id).getBoundingClientRect()); },
  height(o, x) {                                          // Oberkante eines Körpers an der Stelle x oder null
    if (o.bx !== undefined) {                             // Rampe
      const [x0, y0, x1, y1] = o.ax < o.bx ? [o.ax, o.ay, o.bx, o.by] : [o.bx, o.by, o.ax, o.ay]; if (x < x0 - o.r * .8 || x > x1 + o.r * .8) return null;
      const k = clamp((x - x0) / (x1 - x0 || 1), 0, 1), long = Math.hypot(x1 - x0, y1 - y0) || 1; return lerp(y0, y1, k) - o.r * Math.min(2, long / Math.max(1, x1 - x0));
    }
    if (o.a) {                                            // gekipptes Rechteck: zwei runde Ecken und die Kante dazwischen
      const c = Math.cos(o.a), s = Math.sin(o.a), at = [-1, 1].map(e => [o.x + e * o.w * c + o.h * s, o.y + e * o.w * s - o.h * c]); let best = null;
      for (const [px, py] of at) { const d = Math.abs(x - px); if (d < o.r) best = Math.min(best === null ? 1e9 : best, py - Math.sqrt(o.r * o.r - d * d)); }
      const x0 = at[0][0] + o.r * s, x1 = at[1][0] + o.r * s; if (x >= x0 && x <= x1) best = Math.min(best === null ? 1e9 : best, lerp(at[0][1], at[1][1], (x - x0) / (x1 - x0 || 1)) - o.r * c);
      return best;
    }
    const w = o.w || 0, d = Math.max(0, Math.abs(x - o.x) - w);
    return d < o.r ? o.y - (o.h || 0) - Math.sqrt(o.r * o.r - d * d) : null;
  },
  under(q) {                                              // erster Körper unter einem Strahl
    let best = null;
    for (const o of Fluid.finger ? [...Fluid.solids, Fluid.finger] : Fluid.solids) {
      const y = o.bx !== undefined ? (o.ay + o.by) / 2 : o.y - (o.h || 0), x = q.at(y), t = this.height(o, x);
      if (t !== null && t > q.y0 + 4 && (!best || t < best.y) && t < Pool.surface(clamp(x, 0, view.cw))) best = { o, y: t };
    }
    return best;
  },
  clear(x, w) {                                           // frei von den Tasten oben und nicht halb neben der großen Taste
    const near = r => x + w / 2 + 3 > r.left && x - w / 2 - 3 < r.right, b = Menu.rect;
    return !this.tops.some(near) && !(b && near(b) && (x < b.left + 8 || x > b.right - 8));
  }
};

/* Mit dem Finger in die Luft gemalt: Rampen aus Glas, über die die Farbe läuft. Nach einer Weile lösen sie sich auf. */
const Ramps = {
  list: [], cur: null, LIFE: 9, R: 5, MOST: 46,
  begin(x, y) { this.cur = { pts: [[x, y]], bits: [], t: 0 }; this.list.push(this.cur); if (this.list.length > 4) this.list.shift(); },
  to(x, y) {
    const q = this.cur, l = q && q.pts[q.pts.length - 1]; if (!q || Math.hypot(x - l[0], y - l[1]) < 12 || this.list.reduce((n, a) => n + a.bits.length, 0) >= this.MOST) return;
    q.pts.push([x, y]); q.bits.push({ ax: l[0], ay: l[1], bx: x, by: y, x: (l[0] + x) / 2, y: (l[1] + y) / 2, r: this.R, vx: 0, vy: 0 }); this.sync();
  },
  end() { if (this.cur && !this.cur.bits.length) this.list = this.list.filter(q => q !== this.cur); this.cur = null; },
  sync() { Fluid.solids = [Jelly.solid, ...this.list.flatMap(q => q.bits), ...Blobs.solids]; },
  clear() { this.list = []; this.cur = null; this.sync(); },
  step(dt) { let gone = false; for (const q of this.list) if (q !== this.cur && (q.t += dt) > this.LIFE) gone = true; if (gone) { this.list = this.list.filter(q => q === this.cur || q.t <= this.LIFE); this.sync(); } },
  draw(c) {
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (const q of this.list) {
      const k = Math.min(1, (this.LIFE - q.t) / 1.2); if (q.pts.length < 2 || k <= 0) continue;
      const line = (dy = 0) => { c.beginPath(); q.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1] + dy) : c.moveTo(p[0], p[1] + dy)); };
      c.globalAlpha = k; line(); c.lineWidth = this.R * 2; c.strokeStyle = '#e9e4ff'; c.stroke(); line(1.2); c.lineWidth = this.R * 2 - 3; c.strokeStyle = '#8f7fd6'; c.stroke(); line(-1.6); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
    }
    c.restore();
  }
};

const Menu = {
  rect: null, tint: -1, held: null, from: null,           // Taste „Spielen“, letzte Farbe darauf, gehaltener Strahl, Ort des Drückens
  show() { Pool.back(); this.layout(); },
  layout() {
    $('sMenu').classList.toggle('wide', view.cw >= 700);
    $('bPlay').style.transform = ''; Jelly.shown = ''; const q = $('bPlay').getBoundingClientRect(), b = this.rect = { left: q.left, right: q.right, top: q.top, bottom: q.bottom, width: q.width, height: q.height }; Jelly.title = $('title').getBoundingClientRect();
    Pool.fit(); Ledges.layout(); Jelly.layout(b); this.lift(); Ramps.clear(); Acts.reset();
    if (Prefs.calm || !Prefs.effects) { Jelly.still(); Blobs.still(); Tinto.still(); }
  },
  step() {
    if (Prefs.calm || !Prefs.effects) return;
    const t = Touch; if (this.held && this.held.gone) this.held = null;
    if (this.held) { this.held.goal = t.x; this.held.left = Math.max(this.held.left || 0, 2.5); }
    Fluid.finger = t.on && !this.held && !Blobs.grip && !Ramps.cur && t.y > -50 && !this.onButton(t.x, t.y) ? Object.assign(Fluid.finger || {}, { x: t.x, y: t.y, vx: t.vx, vy: t.vy, r: 20 }) : null;
    Ramps.step(DT); Acts.step(); Jelly.step(DT); Blobs.step(DT); Tinto.live(DT);
  },
  onButton(x, y) { const b = this.rect; return !!b && x > b.left - 14 && x < b.right + 14 && y > b.top - 14 && y < b.bottom + 14; },
  draw(c) {
    c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (!Prefs.effects) { Jelly.draw(c); return; }
    const all = [...Acts.back, ...Acts.rest, ...Acts.side, ...Acts.rain, ...Acts.front], free = q => !q.solid || !q.landed; for (const far of [true, false]) Wet.batch(c, () => { for (const q of all) if (free(q) && !!q.far === far) q.draw(c, Flows.time); });
    Blobs.riders(c); Blobs.far(c); Pool.draw(c, .97);
    Blobs.bathe(c);
    Jelly.draw(c); Ramps.draw(c); Wet.batch(c, () => { Fluid.draw(c); for (const q of all) if (!free(q)) q.draw(c, Flows.time); });                 // über der Haut: der Strahl schlägt durch den Film bis auf die Taste
    Blobs.over(c); Blobs.mess(c);
  },

  /* ---- Finger und Maus: Strahl greifen, Kleckse werfen, Tinto ärgern, Rampe malen, im Becken rühren ---- */
  grab(x, y) {
    let best = null, near = 26; for (const list of [Acts.rain, Acts.side, Acts.front, Acts.back]) for (const q of list) { const d = Math.abs(q.at(y) - x) - q.w / 2; if (q.on && d < near && y > q.tail && y < q.head + 20) { near = d; best = q; } }
    return best;
  },
  down(x, y) {
    if (Prefs.calm || !Prefs.effects) return;
    this.from = [x, y, Touch.now()];
    const b = Blobs.at(x, y); if (b) { b.held = null; Blobs.grip = b; b.awake = 0; Sound.pick(); return; }
    if (Tinto.over(x, y)) { Tinto.poke(); this.from = null; return; }
    if (this.held = this.grab(x, y)) { Sound.pick(); return; }
    if (y < Pool.surface(x) - 10) Ramps.begin(x, y);
  },
  move(x, y) {
    const h = this.last, was = h && h[1] < Pool.surface(h[0]), now = y < Pool.surface(x); this.last = [x, y]; if (Prefs.calm || !Prefs.effects) return;
    if (Ramps.cur) Ramps.to(x, y);
    if (h && was !== now && Math.abs(Touch.vy) > 240 && !this.held && !Blobs.grip) { Pool.splash(x, Math.min(330, Math.abs(Touch.vy) * .4) * (now ? -1 : 1), 14); Sound.glug(.3); }
  },
  lift(x, y) {
    const f = this.from; if (f && x !== undefined && Blobs.grip && Math.hypot(x - f[0], y - f[1]) < 8 && Touch.now() - f[2] < 400) { const b = Blobs.grip; Blobs.grip = null; b.joy = 1; b.hop(330); Sound.glug(.8); } else if (f && x !== undefined && !this.held && !Blobs.grip && Math.hypot(x - f[0], y - f[1]) < 8 && Touch.now() - f[2] < 400) this.tap(x, y);
    this.from = this.last = this.held = null; Blobs.grip = null; Ramps.end();
  },
  tap(x, y) {
    const c = Paint.strong();
    if (y < Pool.surface(x) - 6) { Fluid.burst(x, Math.max(20, y - 46), c); Sound.pick(); return; }      // in der Luft entsteht eine Kugel Farbe
    Pool.splash(x, 330, 16); Pool.spray(x, Pool.surface(x) - 3, paintOf(c), 22, 380); Sound.glug(.4);
  },
  play() {                                                // der Knopf platzt auf, genau seine Farbe überspült den Bildschirm
    const q = Jelly.color(), rgb = q || channels(COLORS[Paint.strong()]);
    Modes.tone = rgb; Curtain.from = [Jelly.cx, Jelly.cy, rgb, Math.min(Jelly.w, Jelly.h) / 2]; Jelly.free(); Blobs.hop(520); Screens.go('modes');
  }
};
