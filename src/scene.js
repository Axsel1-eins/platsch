/* =====================================================================
   STARTMENÜ  –  wenig Elemente, viel Flüssigkeit.
   Farbe strömt von oben auf die eine große Taste. Dort wird sie zu
   Teilchen (fluid.js), läuft über die Kante und fällt ins Becken (pool.js).
   Das Becken beginnt leer, färbt sich und steigt. Vier Blasen mit den
   übrigen Zielen schwimmen darauf.
   ===================================================================== */
const SPRING = -14;                                       // hier oben, außerhalb des Bildes, beginnt jeder Strahl

/* Strahl, der auf dem ersten festen Körper unter ihm landet und dort zu Teilchen wird, sonst im Becken. */
class Jet extends Stream {
  constructor(x, y0, w, c, v0) { super(x, y0, y0, w, c, v0); this.debt = 0; this.side = 1; this.solid = null; this.y1 = this.aim(); }
  aim() { const q = Ledges.under(this); this.solid = q && q.o; return q ? q.y : Pool.y(this.foot) + 5; }
  edge(y, time) {                                         // am Aufprall wird der Strahl breit und geht in den Film über
    const e = super.edge(y, time), d = this.y1 - y;
    if (this.solid && this.landed && d < 15) e[1] *= 1 + 1.1 * (1 - d / 15) ** 2.4;
    return e;
  }
  step(dt) {
    const y = this.aim();
    if (y < this.y1 - 9 && this.head > y + 9) {           // etwas ist dazwischengekommen: der untere Teil reißt ab und fällt weiter
      const q = new Stream(this.x, this.y0, this.head, this.w, this.c, this.v0);
      Object.assign(q, { on: false, tail: y + 6, vt: this.speed(y), head: this.head, vh: this.vh, f: this.f, far: this.far, wet: this.wet }); Acts.rest.push(q);
      this.head = y; this.wet = false;
    }
    this.y1 = y; super.step(dt);
    if (this.landed) this.vh = this.speed(this.y1);
    if (!this.landed || this.tail >= this.y1) return;
    if (!this.solid) { Pool.hit(this, dt); return; }
    const o = this.solid, r = Fluid.SIZE, v = Math.min(420, this.speed(this.y1)), half = this.wide / 2;
    this.debt = Math.min(6, this.debt + this.w * this.v0 * .44 * dt / (r * r));
    if (o.ink) o.ink(this.c);
    if (o.push) o.push(this.w * dt * 9);
    for (; this.debt >= 1; this.debt--) {                 // der Aufprall lenkt den Strahl nach beiden Seiten um
      const s = this.side = -this.side, up = Math.random() < .045;           // ab und zu springt ein Tropfen hoch
      if (up) Fluid.add(this.foot + s * (half + 4), this.y1 - r * 2.4, s * rand(50, 150), -rand(130, 270), this.c);
      else Fluid.add(this.foot + s * half * rand(.75, 1.15), this.y1 - r * rand(.55, 1.2), s * (v * .5 + 45) * rand(.85, 1.15), v * .1, this.c);
    }
  }
}

const Acts = {
  front: [], rain: [], back: [], rest: [],                // einzelne Strahlen, freie auf die Taste, ferne dahinter, abgerissene Stücke
  next: 1, nextBack: .3,
  get most() { return clamp(Math.round(view.cw / 150), 2, 4) - (Pace.level > 1 ? 1 : 0); },       // so viele freie Strahlen zugleich
  get mostBack() { return clamp(Math.round(view.cw / 110), 3, 9); },   // so viele ferne Strahlen zugleich

  reset() { this.front = []; this.rain = []; this.back = []; this.rest = []; this.next = .5; this.nextBack = .3; Fluid.clear(); },      // nach einer Größenänderung ruhig neu beginnen
  step() {
    this.drizzle();
    for (const name of ['back', 'front', 'rain']) { for (const q of this[name]) q.step(DT); this[name] = this[name].filter(q => !q.gone); }
    for (const q of this.rest) { q.y1 = Pool.y(q.foot) + 5; if (q.landed && !q.gone) Pool.hit(q, DT); q.step(DT); }
    this.rest = this.rest.filter(q => !q.gone);
    Fluid.cores = []; for (const list of [this.front, this.rain, this.back]) for (const q of list) if (q.solid && q.landed && q.tail < q.y1 - 12) { const d = q.foot - q.solid.x; Fluid.cores.push({ x: q.foot, y: q.y1, r: q.wide * .5, dir: Math.abs(d) < 14 ? 0 : Math.sign(d) }); }
    Fluid.step(DT);
  },
  drizzle() {                                             // Strahlen auf die Taste und dünne, dunklere ganz hinten
    for (const [list, flow] of [[this.rain, 34], [this.back, 12]]) for (const q of list) if (q.on) { q.left -= DT; Pool.add(q.w * flow * DT); if (q.left <= 0) q.on = false; }
    const b = Menu.rect;
    if (!b) return;
    if ((this.next -= DT) <= 0) { this.next = rand(.6, 1.6); this.pour(this.rain, this.most, b.left + 30, b.right - 30, rand(8, 13), 60, rand(3, 6)); }
    if ((this.nextBack -= DT) <= 0) { this.nextBack = rand(.25, .8); this.pour(this.back, this.mostBack, 6, view.cw - 6, rand(4, 8), 30, rand(3.5, 8)); }
  },
  pour(list, most, from, to, w, gap, left) {              // neuer Strahl an einer freien Stelle, sonst später noch einmal
    if (list.length >= most || Fluid.n > Fluid.cap * .82) return;
    for (let i = 0; i < 9; i++) {
      const x = rand(from, to);
      if (!Ledges.clear(x, w) || list.some(q => Math.abs(q.x - x) < gap)) continue;
      if (list === this.back && x > Menu.rect.left && x < Menu.rect.right) continue;      // ferne nur neben der Taste, sonst wird der Film dort trüb
      const q = this.run(list, x, SPRING, w, Paint.next()); q.left = left; q.far = list === this.back;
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
    const w = o.w || 0, d = Math.max(0, Math.abs(x - o.x) - w);
    return d < o.r ? o.y - (o.h || 0) - Math.sqrt(o.r * o.r - d * d) : null;
  },
  under(q) {                                              // erster Körper unter einem Strahl
    let best = null;
    for (const o of Fluid.finger ? [...Fluid.solids, Fluid.finger] : Fluid.solids) {
      const t = this.height(o, q.x + q.lean(o.y - (o.h || 0)));
      if (t !== null && t > q.y0 + 4 && (!best || t < best.y) && t < Pool.y(clamp(o.x, 0, view.cw))) best = { o, y: t };
    }
    return best;
  },
  clear(x, w) {                                           // frei von den Tasten oben und nicht halb neben der großen Taste
    const near = r => x + w / 2 + 3 > r.left && x - w / 2 - 3 < r.right, b = Menu.rect;
    return !this.tops.some(near) && !(b && near(b) && (x < b.left + 8 || x > b.right - 8));
  }
};

/* Schwimmende Blasen: Auftrieb wie bei einem Ball, der Seegang hebt und dreht sie, Treffer drücken sie hinein. */
const Buoys = {
  ids: ['bModes', 'bLevels', 'bBuild', 'bShop'], list: [], r: 38,
  layout() {
    const n = this.ids.length, wide = Math.min(view.cw, 560), r = this.r = Math.round(clamp(Math.min(wide / n * .42, view.ch * .1), 32, 46));
    this.list = this.ids.map((id, i) => {
      const old = this.list[i], q = old || { id, e: $(id), y: 0, vx: 0, vy: 0, a: 0, va: 0, push(f) { this.vy += f; } };
      q.home = view.cw / 2 + (i - (n - 1) / 2) * wide / n; q.x = q.home; q.r = r; if (!old) q.y = this.floor;
      q.y = Math.min(q.y, this.floor); q.e.style.width = q.e.style.height = 2 * r + 'px';
      return q;
    });
    this.place();
  },
  get floor() { return view.ch - this.r - 12; },          // im leeren Becken liegen sie am Boden
  step(dt) {
    for (const q of this.list) {
      const s = Pool.y(q.x), deep = clamp((q.y + q.r - s) / (2 * q.r), 0, 1), slope = (Pool.y(q.x + q.r * .7) - Pool.y(q.x - q.r * .7)) / (1.4 * q.r);
      if (Pool.level > 1) Pool.press(q.x, q.vy, q.r, deep, dt);
      q.vy += (900 - 900 / .2 * deep) * dt; q.vy *= Math.exp(-(deep ? 3.2 : .2) * dt); q.vy = clamp(q.vy, -500, 500);       // ein Fünftel taucht ein, die Schrift bleibt über dem Wasser
      q.vx += ((q.home - q.x) * 26 + slope * 260 * deep) * dt; q.vx *= Math.exp(-3 * dt);
      q.va += ((Math.atan(slope) * deep + q.vx * .002 - q.a) * 60 - q.va * 5) * dt; q.a = clamp(q.a + q.va * dt, -.5, .5);
      q.x = clamp(q.x + q.vx * dt, q.home - q.r * .3, q.home + q.r * .3); q.y += q.vy * dt;
      if (q.y > this.floor) { q.y = this.floor; q.vy = Math.min(0, -.25 * q.vy); }
    }
  },
  still() { for (const q of this.list) { q.x = q.home; q.y = Math.min(this.floor, view.ch - Pool.level - q.r * .6); q.a = 0; } this.place(); },
  dip(id) { const q = this.list.find(b => b.id === id); if (q && !Prefs.calm && Prefs.effects) { q.vy += 260; Pool.splash(q.x, 200, q.r * .7); } },
  place() { for (const q of this.list) q.e.style.transform = 'translate(' + (q.x - q.r).toFixed(1) + 'px,' + (q.y - q.r).toFixed(1) + 'px) rotate(' + q.a.toFixed(3) + 'rad)'; }
};

const Menu = {
  rect: null, tint: -1, hold: null,                       // Taste „Spielen“, ihre Farbe, letzter Punkt des Fingers
  show() {
    const d = Store.data, run = d.current.moves.length > 0;
    $('tPlay').textContent = d.current.level === 1 && !run ? 'Spielen' : 'Weiterspielen';
    $('tPlaySub').textContent = 'Level ' + d.current.level.toLocaleString('de-DE');
    this.layout();
  },
  layout() {
    $('sMenu').classList.toggle('wide', view.cw >= 700);
    const b = this.rect = $('bPlay').getBoundingClientRect(), r = Math.min(b.width, b.height) / 2;
    Pool.fit(); Ledges.layout(); Buoys.layout(); Acts.reset(); this.lift();
    Fluid.solids = [{ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: Math.max(0, b.width / 2 - r), h: Math.max(0, b.height / 2 - r), r, dome: 550, ink: c => this.ink(c) }, ...Buoys.list];
    if (Prefs.calm || !Prefs.effects) Buoys.still();
  },
  ink(c) { if (c !== this.tint) { this.tint = c; Paint.color($('bPlay'), c); } },         // die Taste nimmt die Farbe an, die auf sie trifft
  step() { if (Prefs.calm || !Prefs.effects) return; Acts.step(); Buoys.step(DT); },
  draw(c) {
    if (!Prefs.effects) return;
    if (!Prefs.calm) Buoys.place();
    c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    for (const list of [Acts.back, Acts.rest]) for (const q of list) q.draw(c, Flows.time);
    Fluid.draw(c);
    for (const list of [Acts.rain, Acts.front]) for (const q of list) q.draw(c, Flows.time);      // über der Haut: der Strahl schlägt durch den Film bis auf die Taste
    Pool.draw(c, .96);
  },

  /* ---- Finger und Maus greifen in die Flüssigkeit ---- */
  move(x, y) {
    const t = window.performance.now(), h = this.hold, dt = h ? Math.max(.004, (t - h.t) / 1000) : 1, f = Fluid.finger || { r: 24, vx: 0, vy: 0 };
    if (Prefs.calm || !Prefs.effects) return;
    f.vx = h ? lerp(f.vx, clamp((x - h.x) / dt, -900, 900), .5) : 0; f.vy = h ? lerp(f.vy, clamp((y - h.y) / dt, -900, 900), .5) : 0;
    const was = h && h.y < Pool.y(h.x), now = y < Pool.y(x);
    if (h && was !== now && Math.abs(f.vy) > 220) { Pool.splash(x, Math.min(360, Math.abs(f.vy) * .5) * (now ? -1 : 1), 14); Sound.glug(.3); }
    if (!now) Pool.stir(x, y, f.vx, f.vy);
    f.x = x; f.y = y; Fluid.finger = f; this.hold = { x, y, t };
  },
  lift() { Fluid.finger = null; this.hold = null; },
  tap(x, y) {
    if (Prefs.calm || !Prefs.effects) return;
    const c = Paint.next();
    if (y < Pool.y(x) - 6) { Fluid.burst(x, Math.max(20, y - 46), c); Pool.add(30 * Fluid.SIZE * Fluid.SIZE * .5); Sound.pick(); return; }      // in der Luft entsteht eine Kugel Farbe
    Pool.splash(x, 330, 16); Pool.crown(x, c, 16); Pool.tint(x, c, 14, .7); Sound.glug(.4);
  }
};
