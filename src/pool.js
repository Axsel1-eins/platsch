/* =====================================================================
   BECKEN  –  echte kleine Strömungsrechnung am unteren Bildrand
   Oberfläche: Flachwasserwellen, umso schneller, je tiefer das Wasser ist.
   Darunter: ein Gitter aus N × M Zellen mit Geschwindigkeit, Druck und
   Farbe. Strahlen drücken das Wasser nach unten, es weicht zur Seite aus,
   bildet Wirbel und nimmt die Farbe mit. So vermischt sie sich von selbst.
   Die Zeilen des Gitters sind Anteile der Tiefe: steigt der Pegel, wächst
   das Gitter mit. Die Farbe liegt auf einem eigenen, dreimal feineren
   Gitter und wandert nach MacCormack: hin, zurück, Fehler abziehen. So
   bleiben Schlieren scharf, statt bei jedem Schritt etwas zu verwischen.
   ===================================================================== */
const Pool = {
  M: 20, N: 0, TICK: 1 / 60,
  h: [], v: [],                                           // Oberfläche: Höhe über dem Pegel und ihre Geschwindigkeit
  ux: null, uy: null, p: null, t: null, rot: null,        // grobes Gitter: Strömung und Druck
  S: 3, F: 0, G: 0, a: null, dye: [], way: null,          // feines Gitter, F × G: a ist die Farbmenge 0 bis 1, dye drei Malfarben und ihr Höchstwert, jeweils mal a
  drops: [], bubbles: [], slope: 0, moved: true, level: 0, want: 0, cw: 0, ch: 0, wait: 0, img: null, cv: null, fresh: true,
  get low() { return clamp(view.ch * .055, 24, 54); },
  get high() { return view.ch * .19; },
  get amp() { return clamp(view.ch * .055, 18, 48); },    // höchste Welle

  fit() {
    const S = Pace.level ? 2 : 3;
    if (this.cw === view.cw && this.ch === view.ch && this.S === S) return;
    const n = Math.round(clamp(view.cw / 6.5, 56, 170)), M = this.M, F = n * S, G = M * S, old = this.a ? { F: this.F, G: this.G, a: this.a, dye: this.dye } : null, field = () => new Float32Array(n * M), fine = () => new Float32Array(F * G);
    this.cw = view.cw; this.ch = view.ch; this.N = n; this.S = S; this.F = F; this.G = G;
    this.h = new Array(n).fill(0); this.v = new Array(n).fill(0); this.drops = []; this.bubbles = [];
    this.ux = field(); this.uy = field(); this.p = field(); this.rot = field(); this.t = [field(), field(), field()];
    this.a = fine(); this.dye = [0, 1, 2, 3].map(fine);
    this.way = { from: new Int32Array(F * G), to: new Int32Array(F * G), fx: fine(), fy: fine(), tx: fine(), ty: fine(), one: fine(), two: fine() };
    if (old) for (let j = 0; j < G; j++) for (let i = 0; i < F; i++) {        // nach einer Größenänderung bleibt die Farbe, wo sie war
      const k = j * F + i, o = Math.floor(j / G * old.G) * old.F + Math.floor(i / F * old.F);
      this.a[k] = old.a[o]; this.dye.forEach((d, c) => { d[k] = old.dye[c][o]; });
    }
    this.cv = document.createElement('canvas'); this.cv.width = F; this.cv.height = this.R = Math.ceil(G * 1.4);
    this.img = this.cv.getContext('2d').createImageData(F, this.R); this.pix = new Uint8ClampedArray(F * G * 4); this.fresh = true;
    this.want = Math.min(this.want, this.high); this.level = Math.min(this.level, this.high);
  },
  cell(x) { return clamp(Math.round(x / view.cw * (this.N - 1)), 0, this.N - 1); },
  y(x) {
    const s = clamp(x / view.cw, 0, 1) * (this.N - 1), i = Math.min(this.N - 2, Math.floor(s));
    return view.ch - this.level - (lerp(this.h[i], this.h[i + 1], s - i) || 0);
  },
  add(area) { this.want = clamp(this.want + area / view.cw, 0, this.high); },          // Fläche in Pixeln, negativ = abgepumpt
  get ink() { let s = 0; for (const v of this.a) s += v; return s / this.a.length; },   // wie viel Farbe im Mittel im Wasser ist

  /* ---- Einwirkungen ---- */
  dye1(k, rgb, top, g) {                                  // eine feine Zelle zum Anteil g mit neuer Farbe füllen
    const [r, y, b, t] = this.dye;
    this.a[k] += (1 - this.a[k]) * g; r[k] += (rgb[0] - r[k]) * g; y[k] += (rgb[1] - y[k]) * g; b[k] += (rgb[2] - b[k]) * g; t[k] += (top - t[k]) * g;
  },
  dab(x, d, rad, rgb, f) {                                // Farbtupfer mit klarem Rand, d Pixel unter der Oberfläche
    const { F, G } = this, dx = view.cw / F, dy = Math.max(this.level, 24) / G, top = Math.max(rgb[0], rgb[1], rgb[2]);
    for (let j = Math.max(0, Math.floor((d - rad) / dy)); j <= Math.min(G - 1, (d + rad) / dy); j++) for (let i = Math.max(0, Math.floor((x - rad) / dx)); i <= Math.min(F - 1, (x + rad) / dx); i++) {
      const e = rad - Math.hypot((i + .5) * dx - x, (j + .5) * dy - d);
      if (e > 0) this.dye1(j * F + i, rgb, top, f * Math.min(1, e / 1.5));
    }
  },
  hit(q, dt) {                                            // laufender Strahl: färbt ein, reißt Wasser und Luft mit hinunter, spritzt
    const x = q.foot, c = q.c, w = q.wide, n = this.N, M = this.M, dx = view.cw / n, rgb = paintOf(c), top = Math.max(...rgb), reach = Math.max(1, w * .7 / dx), i0 = x / view.cw * (n - 1);
    if (!q.wet) { q.wet = true; this.splash(x, Math.min(420, 70 + w * 15), 9 + w * .5); this.crown(x, c, w); }
    const push = w * dt * (150 + 190 * Math.sin(Flows.time * 11 + x) + rand(-120, 120)), deep = clamp((40 + w * 5) / Math.max(20, this.level), .15, .8) * M, down = 150 + w * 13;
    for (let i = Math.max(0, Math.floor(i0 - reach * 3)); i <= Math.min(n - 1, Math.ceil(i0 + reach * 3)); i++) {
      const e = (i - i0) / reach, f = Math.exp(-e * e);
      this.v[i] -= push * f;
      for (let j = 0; j < deep; j++) { const k = j * n + i, s = f * (1 - j / deep); this.uy[k] += (down * (1 + .3 * Math.sin(Flows.time * 7 + j)) - this.uy[k]) * Math.min(1, dt * 16 * s); }
    }
    const { F, G, S } = this, fx = view.cw / F, half = w * .55 + 1;
    for (let j = 0; j < deep * S * .8; j++) {             // der Strahl verdrängt das Wasser, das vorher hier war: ein klarer Faden, der sich nach unten windet
      const at = x + Math.sin(Flows.time * 6 - j * .16) * Math.min(w * .5, j * .22), s = dt * w * 2.4 * (1 - j / (deep * S * .8));
      for (let i = Math.max(0, Math.floor((at - half) / fx)); i <= Math.min(F - 1, (at + half) / fx); i++) { const e = half - Math.abs((i + .5) * fx - at); if (e > 0) this.dye1(j * F + i, rgb, top, Math.min(1, s * Math.min(1, e / 2))); }
    }
    if (Math.random() < dt * w * .5) this.spray(x, c, 1, 110 + w * 7);
    if (Math.random() < dt * w * 1.3 && this.bubbles.length < 70 && this.level > 14) this.bubbles.push({ x: x + rand(-w, w) * .5, d: rand(2, 10), r: rand(.8, 2.6), vy: rand(80, 240), up: rand(26, 70), f: rand(0, 6), t: 0 });
  },
  take(x, rgb, vx, vy, size) {                            // ein Teilchen der Engine taucht ein: Farbe, Schwung und Welle gehen auf das Becken über
    const n = this.N, i = this.cell(x);
    this.splash(x, Math.min(vy, 700) * .035, size); this.dab(x, 3, size * .85, rgb, .8);
    if (Math.random() < .03) this.drops.length < 90 && this.drops.push({ x, y: this.y(x) - 2, vx: rand(-60, 60) + vx * .2, vy: -rand(60, 170), r: rand(1, 2.4), c: hexOf(fromPaint(rgb)) });
    for (let j = 0; j < 4; j++) for (let e = Math.max(0, i - 1); e <= Math.min(n - 1, i + 1); e++) {
      const k = j * n + e, g = .13 * (1 - j / 4) * (e === i ? 1 : .5);
      this.uy[k] += (Math.min(vy, 500) * .5 - this.uy[k]) * g; this.ux[k] += (clamp(vx, -300, 300) * .5 - this.ux[k]) * g;
    }
  },
  press(x, vy, r, deep, dt) {                             // schwimmender Körper drückt das Wasser unter sich weg
    const s = r / (view.cw / this.N), i0 = x / view.cw * (this.N - 1);
    for (let i = Math.max(0, Math.floor(i0 - 3 * s)); i <= Math.min(this.N - 1, i0 + 3 * s); i++) { const e = (i - i0) / s; this.v[i] -= vy * deep * 5 * dt * (1 - e * e) * Math.exp(-e * e / 2); }
  },
  stir(x, y, vx, vy) {                                    // Finger im Wasser: zieht es mit und schiebt eine Bugwelle vor sich her
    const n = this.N, M = this.M, dx = view.cw / n, dy = Math.max(this.level, 24) / M, d = y - this.y(x), i0 = x / view.cw * (n - 1), j0 = d / dy, R = 24;
    if (this.level < 2) return;
    for (let i = Math.max(0, Math.floor(i0 - 2 * R / dx)); i <= Math.min(n - 1, i0 + 2 * R / dx); i++) {
      const e = (i - i0) * dx / R;
      if (d < 40) this.v[i] += (clamp(vx, -600, 600) * .22 * e - clamp(vy, -600, 600) * .05 * (1 - e * e)) * Math.exp(-e * e);
      for (let j = Math.max(0, Math.floor(j0 - 2 * R / dy)); j <= Math.min(M - 1, j0 + 2 * R / dy); j++) {
        const q = (j - j0) * dy / R, g = .5 * Math.exp(-e * e - q * q), k = j * n + i;
        this.ux[k] += (vx - this.ux[k]) * g; this.uy[k] += (vy - this.uy[k]) * g;
      }
    }
  },
  tint(x, c, r, f) { this.dab(x, 2, r + 3, paintOf(c), Math.min(1, f * 2.4)); },          // Tropfen fällt hinein
  spray(x, c, n, force) {
    for (let i = 0; i < n && this.drops.length < 90; i++) this.drops.push({ x: x + rand(-5, 5), y: this.y(x) - 2, vx: rand(-.5, .5) * force, vy: -rand(.45, 1) * force, r: rand(1.2, 3.6), c });
  },
  crown(x, c, w) {                                        // beim ersten Auftreffen: Krone aus Tropfen, außen flacher und langsamer
    const n = Math.min(22, Math.round(6 + w * .6)), force = Math.min(430, 170 + w * 8);
    for (let i = 0; i < n && this.drops.length < 90; i++) {
      const s = (i / (n - 1) - .5) * 2, k = force * rand(.65, 1);
      this.drops.push({ x: x + s * w * .7, y: this.y(x) - 2, vx: s * k * .55, vy: -k * (1 - .45 * Math.abs(s)), r: rand(1.2, 3.4), c });
    }
  },
  splash(x, force, wide = 12) {                           // Delle in der Mitte, Wulst daneben: das verdrängte Wasser geht nicht verloren
    const dx = view.cw / this.N, s = Math.max(1.2, wide / dx), i0 = x / view.cw * (this.N - 1);
    for (let i = Math.max(0, Math.floor(i0 - 4 * s)); i <= Math.min(this.N - 1, i0 + 4 * s); i++) { const e = (i - i0) / s; this.v[i] -= force * (1 - e * e) * Math.exp(-e * e / 2); }
  },

  /* ---- Ablauf ---- */
  step(dt) {
    this.fit(); this.moved = true;
    if (this.want > this.high * .85) this.want -= (this.want - this.high * .85) * dt * .07;     // ganz oben läuft es langsam ab, sonst wäre es bald randvoll
    this.level += (this.want - this.level) * Math.min(1, dt * 2.5);
    this.slope = clamp(Tilt.x * .6 * view.cw / 2, -.65 * Math.min(this.amp, this.level * .9), .65 * Math.min(this.amp, this.level * .9)) * 2 / (this.N - 1);      // geneigt: Anstieg je Spalte
    this.waves(dt);
    this.wait = Math.min(this.wait + dt, .05);
    const tick = Screens.seen === 'game' ? 2 * this.TICK : this.TICK;       // hinter dem Spielfeld genügt halb so oft
    while (this.wait >= tick) { this.wait -= tick; this.flow(tick); }
    for (const p of this.drops) {
      p.vy += 1000 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vy > 0 && p.y > this.y(p.x)) { p.done = true; this.splash(p.x, 7 * p.r, 4 + p.r); if (this.level > 3) this.tint(p.x, p.c, p.r, .25); }
    }
    this.drops = this.drops.filter(p => !p.done);
    for (const b of this.bubbles) {                       // Luft: erst mitgerissen, dann Auftrieb, dazu die Strömung an ihrer Stelle
      const k = clamp(Math.floor(b.d / Math.max(1, this.level) * this.M), 0, this.M - 1) * this.N + this.cell(b.x);
      b.t += dt; b.vy += (-b.up - b.vy) * Math.min(1, 4 * dt);
      b.x += (this.ux[k] * .8 + 9 * Math.sin(b.t * 9 + b.f)) * dt; b.d = Math.min(this.level - 2, b.d + (b.vy + this.uy[k] * .5) * dt);
      if (b.d < 1 || b.t > 6) { b.done = true; if (b.d < 1) this.splash(b.x, b.r * 5, 4); }
    }
    this.bubbles = this.bubbles.filter(b => !b.done);
  },
  waves(dt) {
    const n = this.N, dx = view.cw / n, A = Math.min(this.amp, this.level * .9), K = clamp(1000 * this.level, 6000, 130000) / (dx * dx);     // Wellentempo² = Schwere × Tiefe
    for (let left = dt, s = this.slope; left > 1e-6; left -= DT) {
      const d = Math.min(DT, left), h = this.h, v = this.v;
      for (let i = 0; i < n; i++) {                       // gerechnet wird gegen die Ruhelage, die bei geneigtem Handy schräg ist
        const l = i ? h[i - 1] + s : h[i], q = i < n - 1 ? h[i + 1] - s : h[i];
        v[i] += (K * (l + q - 2 * h[i]) - 5 * (h[i] - s * (i - (n - 1) / 2)) - 1.3 * v[i]) * d;
      }
      let last = v[0], mean = 0;
      for (let i = 0; i < n; i++) { const cur = v[i]; v[i] += (last + v[Math.min(n - 1, i + 1)] - 2 * cur) * .07; last = cur; }     // Zähigkeit glättet feine Zacken
      for (let i = 0; i < n; i++) { h[i] = clamp(h[i] + v[i] * d, -.7 * A, A); mean += h[i] / n; }
      for (let i = 0; i < n; i++) h[i] -= mean;
    }
  },
  flow(dt) {                                              // eine Runde Strömung: Kräfte, Druck, Mitnahme
    const n = this.N, M = this.M, { ux, uy, p, t, rot, h } = this, dx = view.cw / n, dy = Math.max(this.level, 24) / M;
    if (this.level < 1) return;
    const drag = Math.exp(-.45 * dt);
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; rot[k] = (uy[k + 1] - uy[k - 1]) / (2 * dx) - (ux[k + n] - ux[k - n]) / (2 * dy); }
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < n - 1; i++) {        // kleine Wirbel, die das grobe Gitter verschluckt, wieder anfachen
      const k = j * n + i, gx = Math.abs(rot[k + 1]) - Math.abs(rot[k - 1]), gy = Math.abs(rot[k + n]) - Math.abs(rot[k - n]), l = Math.hypot(gx, gy) + 1e-5;
      ux[k] += 2.6 * gy / l * rot[k] * dt * dy; uy[k] -= 2.6 * gx / l * rot[k] * dt * dx;
    }
    for (let i = 1; i < n - 1; i++) {                     // unter einer schrägen Oberfläche fließt es bergab, oben stärker als unten
      const pull = -(h[i + 1] - h[i - 1] - 2 * this.slope) / (2 * dx) * 620 * dt;
      for (let j = 0; j < M; j++) ux[j * n + i] += pull * (1 - .7 * j / M);
    }
    for (let k = 0; k < n * M; k++) { ux[k] = clamp(ux[k] * drag, -500, 500); uy[k] = clamp(uy[k] * drag, -500, 500); }
    // Druck so bestimmen, dass nirgends Wasser entsteht oder verschwindet
    const ax = 1 / (dx * dx), ay = 1 / (dy * dy), div = t[2];
    this.walls();
    for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      div[k] = ((i < n - 1 ? ux[k + 1] : -ux[k]) - (i ? ux[k - 1] : -ux[k])) / (2 * dx) + ((j < M - 1 ? uy[k + n] : -uy[k]) - (j ? uy[k - n] : -uy[k])) / (2 * dy);
    }
    for (let r = 0; r < 16; r++) for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, l = i ? p[k - 1] : p[k], q = i < n - 1 ? p[k + 1] : p[k], u = j ? p[k - n] : p[k], d = j < M - 1 ? p[k + n] : p[k];
      p[k] = (ax * (l + q) + ay * (u + d) - div[k]) / (2 * ax + 2 * ay);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      ux[k] -= ((i < n - 1 ? p[k + 1] : p[k]) - (i ? p[k - 1] : p[k])) / (2 * dx); uy[k] -= ((j < M - 1 ? p[k + n] : p[k]) - (j ? p[k - n] : p[k])) / (2 * dy);
    }
    this.walls();
    // Das Wasser nimmt seinen Schwung mit: jede Zelle holt sich, was vor einem Moment dort war, wo ihr Wasser herkommt
    const fx = dt / dx, fy = dt / dy;
    for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = clamp(i - ux[k] * fx, 0, n - 1.001), y = clamp(j - uy[k] * fy, 0, M - 1.001), i0 = x | 0, j0 = y | 0, s = x - i0, r = y - j0, o = j0 * n + i0;
      const w0 = (1 - s) * (1 - r), w1 = s * (1 - r), w2 = (1 - s) * r, w3 = s * r;
      t[0][k] = w0 * ux[o] + w1 * ux[o + 1] + w2 * ux[o + n] + w3 * ux[o + n + 1]; t[1][k] = w0 * uy[o] + w1 * uy[o + 1] + w2 * uy[o + n] + w3 * uy[o + n + 1];
    }
    ux.set(t[0]); uy.set(t[1]);
    this.carry(dt); this.fresh = true;
  },
  carry(dt) {                                             // Farbe wandert auf dem feinen Gitter mit
    const { N: n, M, S, F, G, ux, uy } = this, { from, to, fx, fy, tx, ty, one, two } = this.way, sx = dt / (view.cw / F), sy = dt / (Math.max(this.level, 24) / G), all = F * G, X = F - 1.001, Y = G - 1.001, plain = Screens.seen === 'game';      // hinter dem Spielfeld genügt der einfache Weg, das schont den Akku
    for (let j = 0; j < G; j++) {
      const cy = clamp((j + .5) / S - .5, 0, M - 1.001), jc = cy | 0, r = cy - jc;
      for (let i = 0; i < F; i++) {
        const cx = clamp((i + .5) / S - .5, 0, n - 1.001), ic = cx | 0, s = cx - ic, o = jc * n + ic, k = j * F + i, w0 = (1 - s) * (1 - r), w1 = s * (1 - r), w2 = (1 - s) * r, w3 = s * r;
        const u = (w0 * ux[o] + w1 * ux[o + 1] + w2 * ux[o + n] + w3 * ux[o + n + 1]) * sx, v = (w0 * uy[o] + w1 * uy[o + 1] + w2 * uy[o + n] + w3 * uy[o + n + 1]) * sy;
        if (u < .02 && u > -.02 && v < .02 && v > -.02) { from[k] = -1; continue; }                 // fast still: gar nicht anfassen, dann verwischt auch nichts
        let x = i - u, y = j - v; x = x < 0 ? 0 : x > X ? X : x; y = y < 0 ? 0 : y > Y ? Y : y; let a = x | 0, b = y | 0; from[k] = b * F + a; fx[k] = x - a; fy[k] = y - b;
        if (plain) continue;
        x = i + u; y = j + v; x = x < 0 ? 0 : x > X ? X : x; y = y < 0 ? 0 : y > Y ? Y : y; a = x | 0; b = y | 0; to[k] = b * F + a; tx[k] = x - a; ty[k] = y - b;
      }
    }
    for (const f of [this.a, ...this.dye]) {
      for (let k = 0; k < all; k++) { const o = from[k]; if (o < 0) { one[k] = f[k]; continue; } const s = fx[k], r = fy[k]; one[k] = (1 - r) * ((1 - s) * f[o] + s * f[o + 1]) + r * ((1 - s) * f[o + F] + s * f[o + F + 1]); }
      if (plain) { f.set(one); continue; }
      for (let k = 0; k < all; k++) {
        const o = from[k]; if (o < 0) { two[k] = f[k]; continue; }
        const q = to[k], s = tx[k], r = ty[k], back = (1 - r) * ((1 - s) * one[q] + s * one[q + 1]) + r * ((1 - s) * one[q + F] + s * one[q + F + 1]);
        const c = one[k] + .5 * (f[k] - back), a = f[o], b = f[o + 1], d = f[o + F], e = f[o + F + 1], lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e);
        two[k] = c < lo ? lo : c > hi ? hi : c;           // nie heller oder dunkler als die Zellen, aus denen die Farbe kam
      }
      f.set(two);
    }
  },
  walls() {
    const n = this.N, M = this.M, { ux, uy } = this;
    for (let j = 0; j < M; j++) { ux[j * n] = 0; ux[j * n + n - 1] = 0; }
    for (let i = 0; i < n; i++) { uy[i] = Math.max(0, uy[i]) * .5; uy[(M - 1) * n + i] = 0; }
  },

  /* ---- Bild ---- */
  color(k, out) {                                         // Mischfarbe einer Zelle als r, g, b und Deckkraft; gerechnet in paintRgb
    const f = this.a[k];
    if (f < .004) { out[0] = out[1] = out[2] = 225; out[3] = .1; return out; }
    paintRgb(this.dye[0][k] / f, this.dye[1][k] / f, this.dye[2][k] / f, this.dye[3][k] / f, out);
    const thin = Math.min(1, f * 3); for (let m = 0; m < 3; m++) out[m] = lerp(225, out[m], thin);
    out[3] = .1 + .86 * Math.min(1, f * 1.5);
    return out;
  },
  render(key) {                                           // Farbe jeder Zelle
    const n = this.F, M = this.G, d = this.pix, o = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const base = Look.tideOf(i / n, key);
      for (let j = 0; j < M; j++) {
        const k = j * n + i, q = k * 4; this.color(k, o);
        if (base) for (let m = 0; m < 3; m++) o[m] = lerp(o[m], base[m], .62);
        d[q] = o[0]; d[q + 1] = o[1]; d[q + 2] = o[2]; d[q + 3] = (base ? Math.max(.55, o[3]) : o[3]) * 255;
      }
    }
    this.fresh = false; this.moved = true; this.key = key;
  },
  shape() {                                               // Gitter als Bild; jede Spalte beginnt an der Welle, so folgen die Schlieren der Oberfläche
    const { F, G, R, N: n, h, pix, level } = this, d = this.img.data, A = this.amp + 4, row = (level + A) / R;
    for (let i = 0; i < F; i++) {
      const c = i / (F - 1) * (n - 1), a = Math.min(n - 2, c | 0), up = lerp(h[a], h[a + 1], c - a), k = G / Math.max(1, level + up);
      for (let q = 0; q < R; q++) {
        const y = clamp(((q + .5) * row - A + up) * k - .5, 0, G - 1.001), j = y | 0, e = y - j, z = (q * F + i) * 4, u = (j * F + i) * 4, v = u + F * 4;
        d[z] = pix[u] + (pix[v] - pix[u]) * e; d[z + 1] = pix[u + 1] + (pix[v + 1] - pix[u + 1]) * e; d[z + 2] = pix[u + 2] + (pix[v + 2] - pix[u + 2]) * e; d[z + 3] = pix[u + 3] + (pix[v + 3] - pix[u + 3]) * e;
      }
    }
    this.cv.getContext('2d').putImageData(this.img, 0, 0); this.moved = false;
  },
  draw(c, alpha) {
    const n = this.N, W = view.cw, H = view.ch, key = Look.of('pool');
    if (!n) return;
    const top = off => { for (let i = 0; i < n; i++) { const x = i / (n - 1) * W, y = H - this.level - this.h[i] - Math.sin(Flows.time * 1.6 + i * .2) * Math.min(1.4, this.level * .05) + off; if (i) c.lineTo(x, y); else c.moveTo(x, y); } };
    c.save(); c.globalAlpha = alpha; c.lineJoin = 'round';
    if (this.level >= .5) {
      if (this.fresh || this.key !== key || key !== 'farbe') this.render(key);
      if (this.moved) this.shape();
      const y = H - this.level, A = this.amp + 4;
      c.save(); c.beginPath(); top(0); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.clip();
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.drawImage(this.cv, 0, y - A, W, this.level + A);
      Look.inPool(c, key);
      const deep = c.createLinearGradient(0, y - 6, 0, H), full = .05 + .5 * Math.min(1, this.ink * 1.4);
      deep.addColorStop(0, 'rgba(255,255,255,.2)'); deep.addColorStop(Math.min(.5, 12 / (this.level + 6)), 'rgba(255,255,255,0)'); deep.addColorStop(1, 'rgba(16,4,44,' + full.toFixed(3) + ')');
      c.fillStyle = deep; c.fillRect(0, y - A, W, this.level + A);
      for (const b of this.bubbles) {
        const by = this.y(b.x) + b.d;
        c.beginPath(); c.arc(b.x, by, b.r, 0, 7); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = .7; c.stroke();
        c.beginPath(); c.arc(b.x - b.r * .3, by - b.r * .35, b.r * .25, 0, 7); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill();
      }
      c.restore();
      c.beginPath(); top(3.5); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 6; c.stroke();
      c.beginPath(); top(.8); c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = 1.7; c.stroke();
    }
    for (const p of this.drops) drawDrop(c, p.x, p.y, p.vx, p.vy, p.r, ink(p.c));
    c.restore();
  }
};

// Fliegender Tropfen: rund, bei Tempo in Flugrichtung gestreckt, mit Lichtpunkt
function drawDrop(c, x, y, vx, vy, r, col) {
  const s = Math.min(1.7, 1 + Math.hypot(vx, vy) / 700);
  c.save(); c.translate(x, y); c.rotate(Math.atan2(vy, vx || 1e-3)); c.scale(s, 1 / Math.sqrt(s));
  c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.restore();
  if (r > 1.5) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x - r * .3, y - r * .35, r * .28, 0, 7); c.fill(); }
}
