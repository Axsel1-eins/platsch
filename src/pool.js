/* =====================================================================
   BECKEN  –  echte kleine Strömungsrechnung am unteren Bildrand
   Oberfläche: Flachwasserwellen, umso schneller, je tiefer das Wasser ist.
   Darunter: ein Gitter aus N × M Zellen mit Geschwindigkeit, Druck und
   Farbe. Strahlen drücken das Wasser nach unten, es weicht zur Seite aus,
   bildet Wirbel und nimmt die Farbe mit. So vermischt sie sich von selbst.
   Die Zeilen des Gitters sind Anteile der Tiefe: steigt der Pegel, wächst
   das Gitter mit.
   ===================================================================== */
const Pool = {
  M: 20, N: 0, TICK: 1 / 60,
  h: [], v: [],                                           // Oberfläche: Höhe über dem Pegel und ihre Geschwindigkeit
  a: null, dye: [], ux: null, uy: null, p: null, t: null, rot: null,       // a: Farbmenge 0 bis 1, dye: drei Malfarben und ihr Höchstwert, jeweils mal a
  drops: [], bubbles: [], level: 0, want: 0, cw: 0, ch: 0, wait: 0, img: null, cv: null, fresh: true,
  get low() { return clamp(view.ch * .055, 24, 54); },
  get high() { return view.ch * .19; },
  get amp() { return clamp(view.ch * .055, 18, 48); },    // höchste Welle

  fit() {
    if (this.cw === view.cw && this.ch === view.ch) return;
    const n = Math.round(clamp(view.cw / 6.5, 56, 170)), M = this.M, old = this.a ? { n: this.N, a: this.a, dye: this.dye } : null, field = () => new Float32Array(n * M);
    this.cw = view.cw; this.ch = view.ch; this.N = n;
    this.h = new Array(n).fill(0); this.v = new Array(n).fill(0); this.drops = []; this.bubbles = [];
    this.a = field(); this.dye = [0, 1, 2, 3].map(field); this.ux = field(); this.uy = field(); this.p = field(); this.rot = field(); this.t = [0, 1, 2, 3, 4, 5, 6].map(field);
    if (old) for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {        // nach einer Größenänderung bleibt die Farbe, wo sie war
      const k = j * n + i, o = j * old.n + Math.min(old.n - 1, Math.floor(i / n * old.n));
      this.a[k] = old.a[o]; this.dye.forEach((d, c) => { d[k] = old.dye[c][o]; });
    }
    this.cv = document.createElement('canvas'); this.cv.width = n; this.cv.height = M;
    this.img = this.cv.getContext('2d').createImageData(n, M); this.fresh = true;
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
  hit(q, dt) {                                            // laufender Strahl: färbt ein, reißt Wasser und Luft mit hinunter, spritzt
    const { x, c } = q, w = q.wide || q.w, n = this.N, M = this.M, dx = view.cw / n, rgb = paintOf(c), top = Math.max(...rgb), reach = Math.max(1, w * .7 / dx), i0 = x / view.cw * (n - 1);
    if (!q.wet) { q.wet = true; this.splash(x, Math.min(420, 70 + w * 15), 9 + w * .5); this.crown(x, c, w); }
    const push = w * dt * (150 + 190 * Math.sin(Flows.time * 11 + x) + rand(-120, 120)), deep = clamp((40 + w * 5) / Math.max(20, this.level), .15, .8) * M, down = 150 + w * 13;
    for (let i = Math.max(0, Math.floor(i0 - reach * 3)); i <= Math.min(n - 1, Math.ceil(i0 + reach * 3)); i++) {
      const e = (i - i0) / reach, f = Math.exp(-e * e);
      this.v[i] -= push * f;
      for (let j = 0; j < deep; j++) {
        const k = j * n + i, s = f * (1 - j / deep), g = Math.min(1, dt * w * 1.1 * s);
        this.uy[k] += (down * (1 + .3 * Math.sin(Flows.time * 7 + j)) - this.uy[k]) * Math.min(1, dt * 16 * s);
        this.a[k] += (1 - this.a[k]) * g;                 // der Strahl verdrängt das Wasser, das vorher hier war
        for (let m = 0; m < 3; m++) this.dye[m][k] += (rgb[m] - this.dye[m][k]) * g;
        this.dye[3][k] += (top - this.dye[3][k]) * g;
      }
    }
    if (Math.random() < dt * w * .5) this.spray(x, c, 1, 110 + w * 7);
    if (Math.random() < dt * w * 1.3 && this.bubbles.length < 70 && this.level > 14) this.bubbles.push({ x: x + rand(-w, w) * .5, d: rand(2, 10), r: rand(.8, 2.6), vy: rand(80, 240), up: rand(26, 70), f: rand(0, 6), t: 0 });
  },
  tint(x, c, r, f) {                                      // Tropfen fällt hinein
    const n = this.N, i = this.cell(x), rgb = paintOf(c), top = Math.max(...rgb), e = Math.max(1, Math.round(r / 5));
    for (let j = 0; j < 2; j++) for (let k = Math.max(0, i - e); k <= Math.min(n - 1, i + e); k++) {
      const q = j * n + k; this.a[q] += (1 - this.a[q]) * f; for (let m = 0; m < 3; m++) this.dye[m][q] += (rgb[m] - this.dye[m][q]) * f; this.dye[3][q] += (top - this.dye[3][q]) * f;
    }
  },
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
    this.fit();
    if (this.want > this.high * .85) this.want -= (this.want - this.high * .85) * dt * .07;     // ganz oben läuft es langsam ab, sonst wäre es bald randvoll
    this.level += (this.want - this.level) * Math.min(1, dt * 2.5);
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
    for (let left = dt; left > 1e-6; left -= DT) {
      const d = Math.min(DT, left), h = this.h, v = this.v;
      for (let i = 0; i < n; i++) v[i] += (K * (h[Math.max(0, i - 1)] + h[Math.min(n - 1, i + 1)] - 2 * h[i]) - 5 * h[i] - 1.3 * v[i]) * d;
      let last = v[0], mean = 0;
      for (let i = 0; i < n; i++) { const cur = v[i]; v[i] += (last + v[Math.min(n - 1, i + 1)] - 2 * cur) * .07; last = cur; }     // Zähigkeit glättet feine Zacken
      for (let i = 0; i < n; i++) { h[i] = clamp(h[i] + v[i] * d, -.7 * A, A); mean += h[i] / n; }
      for (let i = 0; i < n; i++) h[i] -= mean;
    }
  },
  flow(dt) {                                              // eine Runde Strömung: Kräfte, Druck, Mitnahme
    const n = this.N, M = this.M, { ux, uy, p, a, dye, t, rot, h } = this, dx = view.cw / n, dy = Math.max(this.level, 24) / M;
    if (this.level < 1) return;
    const drag = Math.exp(-.45 * dt);
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; rot[k] = (uy[k + 1] - uy[k - 1]) / (2 * dx) - (ux[k + n] - ux[k - n]) / (2 * dy); }
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < n - 1; i++) {        // kleine Wirbel, die das grobe Gitter verschluckt, wieder anfachen
      const k = j * n + i, gx = Math.abs(rot[k + 1]) - Math.abs(rot[k - 1]), gy = Math.abs(rot[k + n]) - Math.abs(rot[k - n]), l = Math.hypot(gx, gy) + 1e-5;
      ux[k] += 2.6 * gy / l * rot[k] * dt * dy; uy[k] -= 2.6 * gx / l * rot[k] * dt * dx;
    }
    for (let i = 1; i < n - 1; i++) {                     // unter einer schrägen Oberfläche fließt es bergab, oben stärker als unten
      const pull = -(h[i + 1] - h[i - 1]) / (2 * dx) * 620 * dt;
      for (let j = 0; j < M; j++) ux[j * n + i] += pull * (1 - .7 * j / M);
    }
    for (let k = 0; k < n * M; k++) { ux[k] = clamp(ux[k] * drag, -500, 500); uy[k] = clamp(uy[k] * drag, -500, 500); }
    // Druck so bestimmen, dass nirgends Wasser entsteht oder verschwindet
    const ax = 1 / (dx * dx), ay = 1 / (dy * dy), div = t[6];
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
    // Farbe und Geschwindigkeit wandern mit: jede Zelle holt sich, was vor einem Moment dort war, wo ihr Wasser herkommt
    const from = [ux, uy, a, dye[0], dye[1], dye[2], dye[3]], fx = dt / dx, fy = dt / dy, soft = .012;
    for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = clamp(i - ux[k] * fx, 0, n - 1.001), y = clamp(j - uy[k] * fy, 0, M - 1.001), i0 = x | 0, j0 = y | 0, s = x - i0, r = y - j0, o = j0 * n + i0;
      const w0 = (1 - s) * (1 - r), w1 = s * (1 - r), w2 = (1 - s) * r, w3 = s * r;
      for (let m = 0; m < 7; m++) { const f = from[m]; t[m][k] = w0 * f[o] + w1 * f[o + 1] + w2 * f[o + n] + w3 * f[o + n + 1]; }
    }
    for (let m = 0; m < 7; m++) {
      const f = from[m], g = t[m];
      if (m < 2) { f.set(g); continue; }
      for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) {               // Farbe breitet sich auch in ruhigem Wasser langsam aus
        const k = j * n + i, c = g[k]; f[k] = c + soft * ((i ? g[k - 1] : c) + (i < n - 1 ? g[k + 1] : c) + (j ? g[k - n] : c) + (j < M - 1 ? g[k + n] : c) - 4 * c);
      }
    }
    this.fresh = true;
  },
  walls() {
    const n = this.N, M = this.M, { ux, uy } = this;
    for (let j = 0; j < M; j++) { ux[j * n] = 0; ux[j * n + n - 1] = 0; }
    for (let i = 0; i < n; i++) { uy[i] = Math.max(0, uy[i]) * .5; uy[(M - 1) * n + i] = 0; }
  },

  /* ---- Bild ---- */
  color(k, out) {                                         // Mischfarbe einer Zelle als r, g, b und Deckkraft; rechnet wie blend und fromPaint, aber ohne Zwischenlisten
    const f = this.a[k];
    if (f < .004) { out[0] = out[1] = out[2] = 225; out[3] = .1; return out; }
    let r = this.dye[0][k] / f, y = this.dye[1][k] / f, b = this.dye[2][k] / f;
    const lo = Math.min(r, y, b), hi = Math.max(r, y, b), up = hi - lo < 1e-5 ? 1 : Math.max(1, (this.dye[3][k] / f - lo) / (hi - lo));
    r = (r - lo) * up; y = (y - lo) * up; b = (b - lo) * up;
    const top = Math.max(r, y, b), m = Math.min(y, b), c0 = r + y - m, c1 = y + m, c2 = 2 * (b - m), s = Math.max(c0, c1, c2) / (top || 1) || 1, white = 1 - Math.min(1, top + lo), thin = Math.min(1, f * 3);
    out[0] = lerp(225, clamp((c0 / s + white) * 255, 0, 255), thin); out[1] = lerp(225, clamp((c1 / s + white) * 255, 0, 255), thin); out[2] = lerp(225, clamp((c2 / s + white) * 255, 0, 255), thin);
    out[3] = .1 + .86 * Math.min(1, f * 1.5);
    return out;
  },
  render(key) {                                           // Gitter als kleines Bild, der Browser zeichnet es weich vergrößert
    const n = this.N, M = this.M, d = this.img.data, o = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const base = Look.tideOf(i / n, key);
      for (let j = 0; j < M; j++) {
        const k = j * n + i, q = k * 4; this.color(k, o);
        if (base) for (let m = 0; m < 3; m++) o[m] = lerp(o[m], base[m], .62);
        d[q] = o[0]; d[q + 1] = o[1]; d[q + 2] = o[2]; d[q + 3] = (base ? Math.max(.55, o[3]) : o[3]) * 255;
      }
    }
    this.cv.getContext('2d').putImageData(this.img, 0, 0); this.fresh = false; this.key = key;
  },
  draw(c, alpha) {
    const n = this.N, W = view.cw, H = view.ch, key = Look.of('pool');
    if (!n) return;
    const top = off => { for (let i = 0; i < n; i++) { const x = i / (n - 1) * W, y = H - this.level - this.h[i] - Math.sin(Flows.time * 1.6 + i * .2) * Math.min(1.4, this.level * .05) + off; if (i) c.lineTo(x, y); else c.moveTo(x, y); } };
    c.save(); c.globalAlpha = alpha; c.lineJoin = 'round';
    if (this.level >= .5) {
      if (this.fresh || this.key !== key || key !== 'farbe') this.render(key);
      const y = H - this.level, A = this.amp + 4;
      c.save(); c.beginPath(); top(0); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.clip();
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.drawImage(this.cv, 0, 0, n, 1, 0, y - A, W, A + 1);                   // Wellenberge bekommen die Farbe der obersten Zeile
      c.drawImage(this.cv, 0, y, W, this.level);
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
