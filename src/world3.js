/* =====================================================================
   WELT IN 3D  –  das Becken, seine Szenen und alles, was man darin tut
   Diese Datei läuft im Web Worker: Sie bekommt Befehle (Szene laden,
   greifen, gießen, einen Schritt rechnen) und schickt nach jedem Schritt
   zurück, wo alles ist. Gibt es keinen Worker, läuft sie im Spiel selbst.
   Gerechnet wird in sea.js (Wasser) und crew3.js (Körper).
   ===================================================================== */
function worldModule(seaModule, crewModule) {
  'use strict';
  const { Sea, Body3, turnOf } = seaModule(crewModule), clamp = (v, a, b) => v < a ? a : v > b ? b : v, PI = Math.PI;
  const SIZE = { W: 42, H: 30, D: 24, RIM: 20 };           // das Becken; über dem Rand dürfen Spritzer noch weiter hinauf
  // Farben: rot, gelb, blau, Anteil klares Wasser, Öl
  const INKS = [[0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [1, 0, 0, 0, 0], [1, .05, .75, 0, 0], [0, .8, .75, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 1, 1]];

  /* ---- Körper: Teile je Sorte; k ist die Größe, w die kleinste Wandstärke, die das Wassergitter sieht ---- */
  const FORMS = {
    kiste: k => [[{ t: 'box', e: [k / 2, k / 2, k / 2] }], { dens: .5, mu: .55 }],
    stein: k => [[{ t: 'box', e: [k * .5, k * .36, k * .42] }], { dens: 2.4, mu: .7 }],
    ball: k => [[{ t: 'ball', r: k / 2 }], { dens: .1, mu: .5, bounce: .72 }],
    kugel: k => [[{ t: 'ball', r: k / 2 }], { dens: 6, mu: .4 }],
    fass: k => [[{ t: 'rod', r: k * .42, e: [0, k * .58, 0] }], { dens: .42, mu: .4 }],
    brett: k => [[{ t: 'box', e: [k * 1.5, k * .13, k * .42] }], { dens: .55, mu: .55 }],
    ring: k => [[{ t: 'ring', r: k * .2, e: [k * .56, 0, 0] }], { dens: .12, mu: .5, bounce: .3 }],
    ente: k => [[{ t: 'ball', r: k * .36, p: [-k * .16, 0, 0] }, { t: 'ball', r: k * .37, p: [k * .14, 0, 0] }, { t: 'ball', r: k * .25, p: [k * .3, k * .47, 0] }], { dens: .16, mu: .5, bounce: .35, low: k * .16 }],
    boot: (k, w) => { const L = k * 3.4, B = k * 1.75, H = k * .95, x0 = L * .18, bz = B * .5 - w / 2, fz = B * .17, fx = L / 2 - w / 2, dx = fx - x0, dz = fz - bz, l = Math.hypot(dx, dz), P = [], box = (x, y, z, a, b, c, ay = 0) => P.push({ t: 'box', p: [x, y, z], e: [a, b, c], turn: ay ? [0, ay, 0] : null });
      box((x0 - L / 2) / 2, w / 2, 0, (x0 + L / 2) / 2, w / 2, B / 2); for (let i = 0; i < 4; i++) { const a = x0 + (L / 2 - x0) * i / 4, b = x0 + (L / 2 - x0) * (i + 1) / 4; box((a + b) / 2, w / 2, 0, (b - a) / 2, w / 2, bz + dz * (i + .5) / 4 + w * .3); }
      for (const s of [-1, 1]) { box((x0 - L / 2) / 2, H / 2, s * bz, (x0 + L / 2) / 2, H / 2, w / 2); box((x0 + fx) / 2, H / 2, s * (bz + fz) / 2, l / 2 + w * .25, H / 2, w / 2, Math.atan2(-s * dz, dx)); } box(-L / 2 + w / 2, H / 2, 0, w / 2, H / 2, B / 2); box(fx, H / 2, 0, w / 2, H / 2, fz + w * .4); return [P, { dens: .4, mu: .45, low: k * .1 }]; },
    rad: (k, w) => { const P = [{ t: 'rod', r: k * .2, e: [0, k * .42, 0], turn: [PI / 2, 0, 0] }], n = 8; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, c = Math.cos(a), s = Math.sin(a); P.push({ t: 'box', p: [c * k * .58, s * k * .58, 0], e: [k * .42, w / 2, k * .4], turn: [0, 0, a] }); } return [P, { dens: .5, mu: .4, axis: [0, 0, 1], drag: .35 }]; }
  };
  const KINDS = Object.keys(FORMS).concat('tor', 'wand', 'schieber'), SIZES = { kiste: 4, stein: 4, ball: 4, kugel: 5, fass: 4.4, brett: 4, ring: 4.6, ente: 4.2, boot: 4.2, rad: 7.5 };

  const SCENES = {
    damm: { name: 'Dammbruch', say: 'Gleich gibt die Wand nach.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W * .32, 15, D, 5); w.gate(W * .32 + .7, 16, .9); for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) for (const z of [.36, .64]) w.put('kiste', W * .66 + (j - (3 - i) / 2) * 4.1, 2 + i * 4.02, D * z); w.put('ball', W * .5, 2, D * .2); w.put('ente', W * .88, 2, D * .75, 4.2, { turn: [0, 2.4, 0] }); } },
    hafen: { name: 'Hafen', say: 'Zieh an den Booten, stell etwas hinein oder mach Wellen.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W, 6.2, D, 5); w.put('boot', W * .36, 6.2, D * .3, 4.2, { turn: [0, .3, 0] }); w.put('boot', W * .62, 6.2, D * .72, 4.2, { turn: [0, 3.6, 0], ink: 1 }); w.put('kiste', W * .32, 9.4, D * .3 + .4, 2.8); w.put('ente', W * .8, 7.5, D * .3, 4.2, { turn: [0, 1, 0] }); w.put('ente', W * .16, 7, D * .72, 3, { turn: [0, -1, 0] }); w.put('fass', W * .9, 8, D * .62, 4.2, { turn: [PI / 2, .4, 0] }); w.put('ring', W * .5, 7.4, D * .16, 4.6); w.waves(); } },
    oel: { name: 'Öl und Wasser', say: 'Rühr kräftig um: Das Öl findet immer wieder nach oben.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W, 4.6, D, 5); w.fill(W * .5, 8, D * .22, W * .86, 14.5, D * .78, 6); w.put('kiste', W * .24, 6.5, D * .5); w.put('ball', W * .1, 7, D * .3, 3.4); w.put('stein', W * .4, 6, D * .3, 3.6); } },
    regen: { name: 'Farbregen', say: 'Tipp auf ein Rohr, dann geht es auf oder zu.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W, 3.6, D, 5); w.tap(W * .2, D * .32, 2, .8); w.tap(W * .5, D * .68, 0, .8); w.tap(W * .8, D * .32, 1, .8); w.put('kiste', W * .35, 5, D * .6, 3.6, { turn: [.2, .5, 0] }); w.put('ring', W * .5, 5, D * .68, 5.4); w.put('ente', W * .7, 5, D * .7, 4.4, { turn: [0, .6, 0] }); } },
    turm: { name: 'Abrissbirne', say: 'Zieh die Eisenkugel zurück und lass sie los.', build(w) {
      const { W, D } = w, x = W * .68, z = D / 2; w.fill(0, 0, 0, W, 1.3, D, 5); for (let y = 0; y < 5; y++) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.put('kiste', x + a * 1.92, 1.9 + y * 3.82, z + b * 1.92, 3.8); const b = w.put('kugel', W * .3, 7, z, 5); w.crew.rope(null, [W * .3 + 4, 31, z], b, [0, 2.5, 0], 21.8); } },
    rampe: { name: 'Rollbahn', say: 'Fässer und Bälle rollen von selbst hinunter.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W, 4, D, 5); w.wall(W * .2, 11.4, D * .5, 8.4, .6, 5, [0, 0, -.3]); w.wall(W * .57, 6.6, D * .5, 7.4, .6, 5, [0, 0, .24]); w.drop({ every: 1.5, at: [3.4, 17, D * .5], wide: 3.4, kinds: ['fass', 'ball', 'fass', 'ente', 'ring'], most: 16 }); w.put('fass', W * .12, 16, D * .5, 4.2, { turn: [PI / 2, 0, 0] }); } },
    rad: { name: 'Wasserrad', say: 'Nur das Gewicht des Wassers dreht das Rad.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W, 2.6, D, 5); w.put('rad', W * .5, 10, D * .5, 7.5); w.tap(W * .5 + 5.4, D * .5, 5, 1.25); w.wall(W * .5, 4.6, D * .5 - 5, .7, 5, .7); w.wall(W * .5, 4.6, D * .5 + 5, .7, 5, .7); w.put('ente', W * .16, 4, D * .3, 4.2, { turn: [0, 2, 0] }); w.put('ball', W * .85, 4, D * .75, 3.6); } },
    baelle: { name: 'Bällebad', say: 'Greif hinein oder spritz mit dem Schlauch.', build(w) {
      const { W, D } = w; w.fill(0, 0, 0, W, 4, D, 5); for (let i = 0; i < 44; i++) w.put('ball', 4 + i * 7.3 % (W - 8), 7 + (i / 7 | 0) * 3.4, 3.5 + i * 5.1 % (D - 7), 3 + i % 3 * .4); } },
    leer: { name: 'Leeres Becken', say: 'Alles leer. Gieß etwas hinein.', build() { } }
  };

  class World3 {
    constructor(h = 1) { this.size(h); }
    size(h) { this.h = h; const { W, H, D, RIM } = SIZE, k = Math.round(W / h), m = Math.round(D / h), n = Math.round(H / h); this.W = W; this.H = H; this.D = D; this.sea = new Sea(W, H, D, h, Math.round(W * D * 8.4 / h ** 3 * 4)); Object.assign(this.sea, { rim: RIM }); this.crew = this.sea.crew; this.crew.rim = RIM; this.crew.side = .5; this.crew.yard = 26; this.crew.glass(); this.scene = ''; this.reset(); return [k, n, m]; }
    reset() { const s = this.sea, c = this.crew; s.n = 0; s.spill.length = 0; s.P.fill(0); s.pushers.length = 0; s.oily = 0; c.list = []; c.ropes = []; c.hands = []; c.cons = []; c.old.clear(); this.taps = []; this.time = 0; this.steps = 0; this.gone = []; this.chute = null; this.pump = null; this.hand = null; this.jetOn = null; this.count = 0; s.gx = s.gz = 0; }
    load(id) { this.reset(); this.scene = id; this.later = []; SCENES[id].build(this); for (const a of this.later) this.sea.fill(...a); this.later = null; }      // das Wasser kommt zuletzt, damit keins in den Körpern steckt
    /* Bausteine der Szenen */
    fill(x0, y0, z0, x1, y1, z1, ink) { const a = [x0, y0, z0, x1, y1, z1, INKS[ink]]; if (this.later) this.later.push(a); else this.sea.fill(...a); }
    put(kind, x, y, z, k = SIZES[kind], o = {}) { const [parts, q] = FORMS[kind](k, Math.max(kind === 'boot' ? 1.05 : .9, this.h * 1.1)), b = new Body3(kind, x, y, z, parts, { ...q, size: k, ink: this.count++ % 3, ...o }); return this.crew.add(b); }
    wall(x, y, z, a, b, c, turn) { return this.crew.add(new Body3('wand', x, y, z, [{ t: 'box', e: [a, b, c] }], { still: true, turn, mu: .5, box: 1 })); }
    gate(x, high, at) { const b = this.crew.add(new Body3('tor', x, high / 2, this.D / 2, [{ t: 'box', e: [.7, high / 2, this.D / 2] }], { still: true, mu: .2 })); this.gone.push({ b, at }); }
    tap(x, z, ink, r) { this.taps.push({ x, z, ink, r, on: 1, q: {} }); }
    drop(o) { this.chute = { next: 1, i: 0, ...o }; }
    waves() { this.pump = this.crew.add(new Body3('schieber', 1, 5.5, this.D / 2, [{ t: 'box', e: [.7, 5.5, this.D / 2] }], { still: true, mu: .1 })); this.pump.tag = 1; }

    /* ---- Greifen, gießen, spritzen: o und d sind Auge und Blickrichtung ---- */
    seek(o, d, far = 220) {                               // welcher Körper liegt auf diesem Strahl?
      let best = far, hit = null; for (const b of this.crew.list) { const x = b.x - o[0], y = b.y - o[1], z = b.z - o[2], m = x * d[0] + y * d[1] + z * d[2], q = x * x + y * y + z * z - m * m; if (q > b.far * b.far || m + b.far < 0) continue; let t = Math.max(0, m - b.far); const end = Math.min(best, m + b.far); for (let i = 0; i < 60 && t < end; i++) { const g = b.gap(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, null); if (g < .03) { best = t; hit = b; break; } t += Math.max(g, .04); } } return hit && [hit, best];
    }
    wetAt(o, d, far = 220) { const s = this.sea; for (let t = 0; t < far; t += this.h * .4) { const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t; if (y < 0) return null; if (x > 0 && x < this.W && z > 0 && z < this.D && y < this.H && s.at(x, y, z) > .5) return t; } return null; }
    grab(o, d) {                                          // 1 Körper gepackt, 2 Wasser, 3 Rohr, 0 nichts
      const near = this.seek(o, d), tap = this.taps.find(p => { const x = p.x - o[0], y = this.H - 2 - o[1], z = p.z - o[2], m = x * d[0] + y * d[1] + z * d[2]; return m > 0 && x * x + y * y + z * z - m * m < 6 && (!near || m < near[1]); }); if (tap) { tap.on = 1 - tap.on; return 3; }
      if (near && near[0].im) { const [b, t] = near; this.hand = { t, h: this.crew.hold(b, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) }; return 1; } if (near && near[0].axis) { const [b, t] = near; this.hand = { t, h: this.crew.hold(b, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) }; return 1; }
      const t = this.wetAt(o, d); if (t !== null) { this.hand = { t: t + 1.5, stir: 1 }; this.aim(o, d); return 2; } return 0;
    }
    make(kind, o, d) {                                    // ein neuer Körper dort, wo man hinzeigt, gleich in der Hand
      if (this.crew.list.length >= 60) return 0; const near = this.seek(o, d), w = this.wetAt(o, d), k = SIZES[kind]; let t = d[1] < -.02 ? -o[1] / d[1] : 60; if (near) t = Math.min(t, near[1]); if (w !== null) t = Math.min(t, w);
      let t0 = 0, t1 = 400; [this.W, this.H, this.D].forEach((s, i) => { const q = d[i] || 1e-9, a = -o[i] / q, b = (s - o[i]) / q; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }); if (!near && w === null && t1 > t0 && t > t1) t = (t0 + t1) / 2 + k * .8;      // durch das leere Becken gezeigt: hinein damit, nicht dahinter
      t = Math.max(6, t - k * .8); let [x, y, z] = [0, 1, 2].map(i => o[i] + d[i] * t); y = Math.max(y + (kind === 'boot' ? 1 : k * .6), k * .6); const Y = 24; x = clamp(x, -Y, this.W + Y); z = clamp(z, -Y, this.D + Y); const m = k * .9; if (x > -m && x < this.W + m && z > -m && z < this.D + m) { x = clamp(x, m, this.W - m); z = clamp(z, m, this.D - m); }
      const b = this.put(kind, x, y, z, k, { turn: kind === 'fass' ? [PI / 2, .3, 0] : [0, Math.atan2(-d[2], d[0]) + PI / 2, 0] }); this.hand = { t: Math.hypot(b.x - o[0], b.y - o[1], b.z - o[2]), h: this.crew.hold(b, b.x, b.y, b.z) }; return b.id;
    }
    aim(o, d, pull = 0) {                                 // der Finger hat sich bewegt
      const g = this.hand; if (!g) return; g.t = clamp(g.t + pull, 4, 160); const p = [0, 1, 2].map(i => o[i] + d[i] * g.t); if (g.h) { p[1] = clamp(p[1], .4, 44); p[0] = clamp(p[0], -24, this.W + 24); p[2] = clamp(p[2], -24, this.D + 24); g.h.to = p; return; } g.p = p;
    }
    let() { if (this.hand && this.hand.h) this.crew.hands = this.crew.hands.filter(q => q !== this.hand.h); this.hand = null; this.sea.pushers.length = 0; }
    flow(mode, ink, o, d) { this.jetOn = mode ? { mode, ink, o, d, q: this.jetOn ? this.jetOn.q : {} } : null; }      // mode 1: Rohr von oben, 2: Schlauch aus der Kamera
    kill(o, d) { const n = this.seek(o, d); if (!n || n[0].kind === 'schieber') return 0; this.crew.remove(n[0]); this.gone = this.gone.filter(g => g.b !== n[0]); return 1; }
    dry() { this.sea.n = 0; this.sea.spill.length = 0; this.sea.P.fill(0); for (const p of this.taps) p.on = 0; }
    swing(k) { if (this.pump) this.pump.tag = k; else if (k) this.waves(); return this.pump ? this.pump.tag : 0; }

    /* ---- Ein Schritt ---- */
    tick(dt) {
      const s = this.sea, c = this.crew, W = this.W, D = this.D; this.time += dt; this.steps++;
      for (const g of this.gone) if (this.time > g.at) { g.b.v[1] = 60; if (g.b.y > this.H) { c.remove(g.b); g.end = 1; } } if (this.gone.length) this.gone = this.gone.filter(g => !g.end);
      if (this.pump) { const b = this.pump, w = 2.3, a = b.tag ? 2.6 : 0, x = 1.2 + a * (1 - Math.cos(this.time * w)); b.v[0] = clamp((x - b.x) / dt, -14, 14); }
      for (const p of this.taps) if (p.on) s.jet(p.x, this.H - 5, p.z, 0, -1, 0, 26, p.r, INKS[p.ink], dt, p.q);
      const q = this.chute; if (q && this.time > q.next) { q.next = this.time + q.every; const kind = q.kinds[q.i++ % q.kinds.length], old = c.list.filter(b => b.tag === 7); if (old.length >= q.most) c.remove(old[0]); this.put(kind, q.at[0], q.at[1], q.at[2] + (s.rand() - .5) * q.wide, SIZES[kind] * .85, { tag: 7, turn: kind === 'fass' ? [PI / 2, 0, 0] : [0, s.rand() * 6, 0] }); }
      const j = this.jetOn; if (j) this.spray(j, dt); const g = this.hand; if (g && g.stir && g.p) { const l = g.l || g.p, k = 1 / dt, v = [0, 1, 2].map(i => clamp((g.p[i] - l[i]) * k, -60, 60)); g.l = g.p; g.v = g.v ? g.v.map((a, i) => a + (v[i] - a) * .4) : v; s.pushers[0] = { x: g.p[0], y: g.p[1], z: g.p[2], vx: g.v[0], vy: g.v[1], vz: g.v[2], r: 4.2, k: .5 }; }
      s.step(dt); for (const b of c.list) if (!b.still && (b.y < -5 || !(b.x === b.x))) c.remove(b);
    }
    spray(j, dt) {
      const { W, D, H } = this, s = this.sea, { o, d } = j; if (j.mode === 1) { const w = this.wetAt(o, d); let t = d[1] < -.02 ? -o[1] / d[1] : 60; const n = this.seek(o, d); if (n) t = Math.min(t, n[1]); if (w !== null) t = Math.min(t, w); const x = clamp(o[0] + d[0] * t, 2, W - 2), z = clamp(o[2] + d[2] * t, 2, D - 2); j.at = [x, H - 5, z]; s.jet(x, H - 6, z, 0, -1, 0, 24, 1.5, INKS[j.ink], dt, j.q); return; }
      // Schlauch: beginnt dort, wo der Strahl ins Becken eintritt
      let t0 = 1.5, t1 = 200; const lo = [.6, .3, .6], hi = [W - .6, H - .6, D - .6]; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-5) { if (o[i] < lo[i] || o[i] > hi[i]) return; continue; } const a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 >= t1) return; const p = [0, 1, 2].map(i => o[i] + d[i] * t0); if (this.crew.list.some(b => b.gap(...p, null) < .2)) return; s.jet(...p, ...d, 62, .95, INKS[j.ink], dt, j.q);
    }

    /* ---- Was das Bild braucht: 24 Bytes je Teilchen (Ort, Farbe, Zustand, Flugrichtung), 14 Zahlen je Körper ---- */
    pack(buf, cam) {
      const s = this.sea, S = s.spill, n = s.n, m = n + S.length, L = this.crew.list, need = (m * 6 + 16) * 4; if (!buf || buf.byteLength < need) buf = new ArrayBuffer(Math.max(need, (Math.min(s.cap, m * 1.3 | 0) * 6 + 4000) * 4)); const f = new Float32Array(buf), u = new Uint8Array(buf), { x, y, z, vx, vy, vz, r, ye, b, wat, oil, foam, den, sol, nx, ny, nz, sy, sz } = s, e = 1 / s.h, k = 200 / s.rest;
      for (let i = 0, o = 0; i < n; i++, o += 6) { f[o] = x[i]; f[o + 1] = y[i]; f[o + 2] = z[i]; const q = o * 4 + 12, ci = x[i] * e + 1 | 0, cj = y[i] * e + 1 | 0, ck = z[i] * e + 1 | 0, c = ci + cj * sy + ck * sz, d0 = den[c], d = d0 * k, l = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]), v = l * 4; u[q] = r[i] * 255; u[q + 1] = ye[i] * 255; u[q + 2] = b[i] * 255; u[q + 3] = wat[i] * 255; u[q + 4] = foam[i] * 255; u[q + 5] = oil[i] ? 255 : 0; u[q + 6] = v > 255 ? 255 : v; u[q + 7] = d > 255 ? 255 : d; 
        // Strahl: lang in Flugrichtung. Oberfläche: flach, quer zu der Richtung, in der das Wasser aufhört. Wände und Körper zählen nicht als Oberfläche
        const fly = Math.min(1, Math.max(0, (v - 56) / 122)) * Math.min(1, Math.max(0, (158 - d) / 82)); let ax, ay, az, S = 1; if (fly > .02) { ax = vx[i]; ay = vy[i]; az = vz[i]; S = 1 + 2.6 * fly; } else { const g = (n, wall) => wall || sol[n] > .4 ? d0 : den[n]; ax = g(c - 1, ci < 2) - g(c + 1, ci > nx - 3); ay = g(c - sy, cj < 2) - g(c + sy, cj > ny - 3); az = g(c - sz, ck < 2) - g(c + sz, ck > nz - 3); S = 1 - .66 * Math.min(1, Math.max(0, Math.hypot(ax, ay, az) / s.rest * 1.9 - .25)); }
        const a = 127 / (Math.sqrt(ax * ax + ay * ay + az * az) + 1e-4); u[q + 8] = 127.5 + ax * a; u[q + 9] = 127.5 + ay * a; u[q + 10] = 127.5 + az * a; u[q + 11] = (S - .3) * 72.8;
      }
      for (let i = 0, o = n * 6; i < S.length; i++, o += 6) { const p = S[i], q = o * 4 + 12; f[o] = p[0]; f[o + 1] = p[1]; f[o + 2] = p[2]; for (let a = 0; a < 4; a++) u[q + a] = p[6 + a] * 255; u[q + 4] = 0; u[q + 5] = p[10] ? 255 : 0; u[q + 6] = 60; u[q + 7] = 20; u[q + 8] = u[q + 9] = u[q + 10] = 127; u[q + 11] = 51; }
      const B = new Float32Array(L.length * 14); L.forEach((q, i) => { const p = q.toWorld(-q.com[0], -q.com[1], -q.com[2]), e = q.parts[0].e; B.set([q.id, KINDS.indexOf(q.kind), q.ink, q.size, ...p, ...q.q, ...e], i * 14); });
      let level = 0; for (const v of s.tops) level += v; const c = cam || [0, 99, 0], dive = c[0] > 0 && c[0] < this.W && c[2] > 0 && c[2] < this.D ? s.top(c[0], c[2]) - c[1] : -9, g = this.hand;
      return { buf, n: m, bodies: B, level: level / s.tops.length, dive, taps: this.taps.map(p => [p.x, p.z, p.r, p.ink, p.on]), ropes: this.crew.ropes.map(q => [...(q.a ? q.a.toWorld(...q.p) : q.p), ...q.b.toWorld(...q.q), q.len]), jet: this.jetOn && this.jetOn.at || null, held: g && g.h ? [...g.h.b.toWorld(...g.h.q), ...g.h.to] : null, hits: this.crew.hits.map(q => q.slice()), time: this.time, steps: this.steps, count: L.filter(q => !q.still).length, pump: this.pump ? this.pump.tag : -1 };
    }
  }
  /* Der Worker selbst: führt Befehle aus und antwortet nach „go“ mit einem Bild */
  const serve = post => { let w = null, ms = 0; return d => { if (d.a === 'new') { w = new World3(d.h); return; } if (d.a !== 'go') { const r = w[d.a](...d.v || []); if (d.id) post({ id: d.id, r }); return; } const t = performance.now(); for (let i = 0; i < d.n; i++) w.tick(d.dt); if (d.n) ms += ((performance.now() - t) / d.n - ms) * .1; const p = w.pack(d.buf, d.cam); p.ms = ms; p.scene = w.scene; post(p, [p.buf, p.bodies.buffer]); }; };
  return { World3, serve, SIZE, INKS, FORMS, KINDS, SIZES, SCENES };
}
