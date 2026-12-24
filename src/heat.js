/* =====================================================================
   WÄRME  –  Eis schmilzt, Wasser kocht, Lava wird zu Stein, dazu Luftblasen
   Jedes Teilchen hat eine Temperatur in Grad. Über das Gitter gleicht sie
   sich mit den Nachbarn aus. Daraus folgt alles Weitere:
   Eis      ein Körper (bodies.js). Warmes Wasser nimmt ihm Fläche weg, sie
            läuft als kaltes Wasser davon.
   Dampf    Wasser über 100 Grad sammelt weiter Wärme und verdampft dann.
            Tief unten wird es eine Blase, oben eine Wolke. Kühlt die Wolke
            ab, tropft es zurück: Kein Teilchen geht verloren.
   Lava     fließt zäh, je kälter, desto zäher. Unter 680 Grad wird sie
            dort zu Stein, wo sie Halt hat. Stein ist fest wie eine Wand.
   Blasen   zählen im Druckgitter als voll, wiegen aber nichts. Der Auftrieb
            kommt allein daher, wie bei den Körpern.
   Ohne Wärme und Blasen (heats ist 0) rechnet hier nichts.
   ===================================================================== */
const LAVA = Object.assign([.2, .5, .9], { wat: 0, oil: 0, gum: 5, heat: 1100 }), GAS = Object.assign([0, 0, 0], { air: true }), ROOM = 20;
MATTER.eis = { name: 'Eis', dens: .9, mu: .06, hop: .05 };
Object.assign(Tank.prototype, {
  airs: [], mist: [], rocks: [], stoves: [], heats: 0,    // Blasen, Dampf, Stein, Herdplatten; ab dem ersten Gebrauch gehören sie dem Becken selbst
  SPREAD: 4.5, BOIL: 160, HARD: 680, PUFF: 3.5, MISTS: 420, AIRS: 70, ROCKS: 3600,      // wie schnell Wärme wandert; so viel braucht Verdampfen; ab hier wird Lava fest; so viel mehr Platz braucht Dampf

  thaw() { if (!Object.hasOwn(this, 'mist')) { this.airs = []; this.mist = []; this.rocks = []; this.dew = {}; } this.heats = 1; this.calm = 0; },
  cool() { this.heats = 0; if (Object.hasOwn(this, 'mist')) { this.airs = []; this.mist = []; this.rocks = []; this.dew = {}; this.bake = 0; } this.stoves = []; },
  visc(i) { return this.gum[i] > 1.5 ? clamp(1 - (this.heat[i] - 640) / 260 * .7, .3, 1) : 1; },      // Lava: heiß fließt sie leichter
  cellAt(x, y) { return clamp((y - this.gy0) / this.C | 0, 0, this.H - 1) * this.W + clamp((x - this.gx0) / this.C | 0, 0, this.W - 1); },
  depth(x, y) { const c = this.cellAt(x, y), { W, den, rest } = this; let k = 0; for (let z = c; z > W && k < 4 && den[z] > rest * .5; z -= W) k++; return k; },      // wie viele nasse Zellen darüber sind, höchstens 4
  gapAt(x, y) { const L = this.land; let d = Math.min(x - this.X, this.X + this.w - x, this.Y + this.h - y); if (L && L.busy) d = Math.min(d, L.d[clamp(Math.round((y - this.Y) / L.G), 0, L.H - 1) * L.W + clamp(Math.round((x - this.X) / L.G), 0, L.W - 1)]); return d; },      // Abstand zum nächsten Festen

  /* ---- ein Schritt Wärme, nach step() ---- */
  warmth(dt) {
    if (!this.heats) return; const { n, x, y, heat, gum, oil, sand, W, H, C, gx0, gy0, den, rest, open, s } = this, N = W * H, k = 1 / C, own = a => a && a.length === N ? a.fill(0) : new Float32Array(N), A = this.hA = own(this.hA), B = this.hB = own(this.hB), T = this.hT && this.hT.length === N ? this.hT : (this.hT = new Float32Array(N).fill(ROOM)), crew = this.crew; let hot = 0, ice = false;
    for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ia = a | 0, ib = b | 0, p = a - ia, q = b - ib, c = ib * W + ia, h = gum[i] || oil[i] || sand[i] ? heat[i] : Math.min(100, heat[i]), w0 = (1 - p) * (1 - q), w1 = p * (1 - q), w2 = (1 - p) * q, w3 = p * q;
      A[c] += h * w0; B[c] += w0; A[c + 1] += h * w1; B[c + 1] += w1; A[c + W] += h * w2; B[c + W] += w2; A[c + W + 1] += h * w3; B[c + W + 1] += w3;
    }
    if (crew) for (const b of crew.list) if (b.kind === 'eis') { ice = true; this.melt1(b, T, dt); for (const [u, v] of b.spots) { const [p, q] = b.world(u, v), c = this.cellAt(p + this.X, q + this.Y); B[c] += .7; } }      // 0 Grad: kühlt das Wasser daneben
    for (let c = 0; c < N; c++) T[c] = B[c] > .05 ? A[c] / B[c] : ROOM;
    const near = 1 - Math.exp(-dt * this.SPREAD), L = this.land, dead = []; let fixed = 0;
    for (let i = 0; i < n; i++) {
      const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ia = a | 0, ib = b | 0, p = a - ia, q = b - ib, c = ib * W + ia; const w0 = (1 - p) * (1 - q) * (B[c] > .05), w1 = p * (1 - q) * (B[c + 1] > .05), w2 = (1 - p) * q * (B[c + W] > .05), w3 = p * q * (B[c + W + 1] > .05), w = w0 + w1 + w2 + w3, S = w ? (T[c] * w0 + T[c + 1] * w1 + T[c + W] * w2 + T[c + W + 1] * w3) / w : heat[i];
      const stiff = gum[i] || oil[i] || sand[i], me = stiff ? heat[i] : Math.min(100, heat[i]); let h = heat[i] + (S - me) * near; const m = this.cellAt(x[i], y[i]), air = den[m - W > 0 ? m - W : m] < rest * .4 || den[m] < rest * .5, lava = gum[i] > 1.5;
      if (lava) { const d = this.gapAt(x[i], y[i]); h -= (h - ROOM) * dt * ((air ? .05 : .006) + (d < s * 1.4 ? .05 : 0)); if (h < this.HARD && d < s * 1.35 && fixed < 40 && this.rocks.length < this.ROCKS) { dead.push(i); fixed++; heat[i] = h; continue; } }
      else { if (air) h -= (h - ROOM) * dt * .012; if (!stiff && h > 100) h -= (h - 100) * dt * .07; }
      for (const o of this.stoves) if (o.on && x[i] > o.x0 && x[i] < o.x1 && y[i] > o.y - s * 2.4 && y[i] < o.y + s) h += o.power * dt;
      heat[i] = h; const off = Math.abs(h - ROOM); if (off > hot) hot = off;
      if (!stiff && h > 100 + this.BOIL && dead.length < 60) dead.push(i);
    }
    for (let z = dead.length - 1; z >= 0; z--) { const i = dead[z]; if (gum[i]) this.rock(x[i], y[i], heat[i]); else this.steam(x[i], y[i], 1); this.drop(i); this.calm = 0; }
    this.rise(dt); this.fog(dt); for (const q of this.rocks) if (q.T > 60) q.T -= q.T * dt * .3; if (hot > 4 && n) this.fresh = true;
    if (hot < 2 && !ice && !this.airs.length && !this.mist.length && !this.stoves.some(o => o.on)) this.heats = 0;
  },

  /* ---- Stein ---- */
  rock(x, y, T) { this.rocks.push({ x, y, T, k: Math.random() }); this.block(x - this.X, y - this.Y, x - this.X, y - this.Y, this.s * .52); this.bake = 1; },
  relay() { for (const q of this.rocks) this.block(q.x - this.X, q.y - this.Y, q.x - this.X, q.y - this.Y, this.s * .52); this.bake = 1; },      // nach ground() steht der Stein wieder da

  /* ---- Eis ---- */
  melt1(b, T, dt) {
    let Q = 0; const l = b.spots, step = b.ring / l.length; for (const [u, v] of l) { const [p, q] = b.world(u, v), c = this.cellAt(p + this.X, q + this.Y), wet = this.den[c] > this.rest * .3; Q += wet ? Math.max(0, T[c]) : ROOM * .12; }
    const lost = Math.min(b.area * .2, Q * step * dt * .16); b.melt = (b.melt || 0) + lost; const area = b.area - lost; if (area < 90) { this.crew.drop(b); b.melt += area; } else b.shrink(Math.sqrt(area / b.area));
    while (b.melt > this.area) { b.melt -= this.area; const low = l[Math.random() * l.length | 0], [p, q] = b.world(low[0] * 1.06, low[1] * 1.06); this.add1(p + this.X, q + this.Y, b.vx, b.vy, Object.assign([0, 0, 0], { wat: 1, heat: 1 })); }
  },

  /* ---- Dampf und Blasen ---- */
  steam(x, y, w) {
    if (this.depth(x, y) > 2) { const a = this.area * this.PUFF; for (const b of this.airs) if (Math.hypot(b.x - x, b.y - y) < b.r + this.s * 2 && b.r < 30) { b.a += a; b.w += w; b.r = Math.sqrt(b.a / Math.PI); return; } if (this.airs.length < this.AIRS) { this.bubble(x, y, a, w); return; } }
    if (this.mist.length < this.MISTS) this.mist.push({ x, y, vx: rand(-14, 14), vy: rand(-80, -40), t: 0, life: rand(4, 7), k: Math.random(), w }); else for (let i = 0; i < w; i++) this.rain(x);
  },
  bubble(x, y, a, w = 0) { this.thaw(); this.airs.push({ x, y, a, w, r: Math.sqrt(a / Math.PI), vx: 0, vy: -20, k: Math.random() * 6, out: 0 }); },
  hollow() {                                              // vor dem Druck: Eine Blase füllt ihre Zellen, hat dort aber kein Gewicht
    const { W, H, C, gx0, gy0, u, v, wu, wv, den, wet, open, rest } = this;
    for (const b of this.airs) { b.cells = []; const R = b.r + C * .2, i0 = Math.max(1, (b.x - R - gx0) / C | 0), i1 = Math.min(W - 2, (b.x + R - gx0) / C | 0), j0 = Math.max(1, (b.y - R - gy0) / C | 0), j1 = Math.min(H - 2, (b.y + R - gy0) / C | 0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * W + i, d = Math.hypot(gx0 + (i + .5) * C - b.x, gy0 + (j + .5) * C - b.y); if (d > R || !open[c]) continue; wet[c] = 1; if (den[c] < rest) den[c] = rest; b.cells.push(c); const k = clamp(1.3 - d / R, 0, 1); u[c] += (b.vx - u[c]) * k; u[c + 1] += (b.vx - u[c + 1]) * k; v[c] += (b.vy - v[c]) * k; v[c + W] += (b.vy - v[c + W]) * k; } }
  },
  rise(dt) {
    const { airs, W, H, C, gx0, gy0, u, v, x, y, vx, vy, first, ids, s, hT, den, rest, syr } = this, G = Math.hypot(this.gx, this.gy) || 1; if (!airs.length) return; this.calm = 0;
    for (const b of airs) {
      let a = 0, e = 0; for (const c of b.cells || []) { a += (u[c] + u[c + 1]) / 2; e += (v[c] + v[c + W]) / 2; } const m = b.cells && b.cells.length, c = this.cellAt(b.x, b.y), thick = this.gooey && syr ? clamp(syr[c] * 1.5, 0, 1) : 0, top = 1.25 * Math.sqrt(G * b.r) * (1 - .86 * thick), k = Math.min(1, dt * 9), lift = -this.gy / G * top, side = -this.gx / G * top;
      b.vx += ((m ? a / m : b.vx) * .4 + side + Math.sin(this.time * 7 + b.k) * top * .22 - b.vx) * k; b.vy += ((m ? e / m : 0) * .4 + lift - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt; b.x = clamp(b.x, this.X + b.r, this.X + this.w - b.r); b.y = clamp(b.y, this.Y + b.r, this.Y + this.h - b.r);
      const L = this.land; if (L && L.busy) { const d = this.gapAt(b.x, b.y); if (d < b.r) { const e = this.gapAt(b.x + 4, b.y) - this.gapAt(b.x - 4, b.y), f = this.gapAt(b.x, b.y + 4) - this.gapAt(b.x, b.y - 4), l = Math.hypot(e, f) || 1; b.x += e / l * Math.min(3, b.r - d); b.y += f / l * Math.min(3, b.r - d); } }      // an Wänden entlang
      if (b.w && hT && b.r < 34) { const cold = Math.max(0, 92 - hT[c]); b.cold = (b.cold || 0) + cold * dt * .05 * b.r; while (b.cold > 1 && b.w > 0) { b.cold -= 1; b.w--; b.a -= this.area * this.PUFF; const h = Object.assign([0, 0, 0], { wat: 1, heat: 98 }); this.add1(b.x + rand(-2, 2), b.y + rand(-2, 2), b.vx, b.vy, h); } if (b.a < this.area) { b.gone = 1; for (; b.w > 0; b.w--) this.add1(b.x, b.y, 0, 0, Object.assign([0, 0, 0], { wat: 1, heat: 98 })); } b.r = Math.sqrt(Math.max(1, b.a) / Math.PI); }      // in kaltem Wasser fällt eine Dampfblase wieder zusammen
      const R = b.r + s * .45, far = b.r * 1.7 + s, i0 = clamp((b.x - far - gx0) / C | 0, 0, W - 1), i1 = clamp((b.x + far - gx0) / C | 0, 0, W - 1), j0 = clamp((b.y - far - gy0) / C | 0, 0, H - 1), j1 = clamp((b.y + far - gy0) / C | 0, 0, H - 1);
      for (let j = j0; j <= j1; j++) for (let z = first[j * W + i0], e = first[j * W + i1 + 1]; z < e; z++) { const i = ids[z]; if (i >= this.n) continue; const dx = x[i] - b.x, dy = y[i] - b.y, d = Math.hypot(dx, dy) || 1; if (d > far) continue; if (d < R) { const p = Math.min(R - d, 3); x[i] += dx / d * p; y[i] += dy / d * p; const q = (vx[i] - b.vx) * dx / d + (vy[i] - b.vy) * dy / d; if (q < 0) { vx[i] -= dx / d * q; vy[i] -= dy / d * q; } } const f = .05 * (1 - d / far); vx[i] += (b.vx - vx[i]) * f; vy[i] += (b.vy - vy[i]) * f; }
      const up = this.cellAt(b.x - this.gx / G * (b.r + C * .7), b.y - this.gy / G * (b.r + C * .7)); if (den[up] < rest * .35 || b.y < this.Y + b.r + 1) b.out += dt; else b.out = 0;
      if (b.out > .05) { b.gone = 1; this.pop = Math.max(this.pop || 0, b.r); for (; b.w > 0; b.w--) this.steam(b.x + rand(-b.r, b.r), b.y - b.r, 1); const n = Math.min(6, b.r / 3 | 0); for (let q = 0; q < n; q++) { const i = this.near(b.x + rand(-b.r, b.r) * 1.2, b.y - b.r); if (i >= 0) { vy[i] = -rand(80, 200) * Math.min(1.4, b.r / 11); vx[i] += rand(-50, 50); } } }
    }
    for (let i = 0; i < airs.length; i++) for (let j = i + 1; j < airs.length; j++) { const a = airs[i], b = airs[j]; if (a.gone || b.gone || a.a + b.a > 3600) continue; if (Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * .92) { const m = a.a + b.a, k = b.a / m; for (const q of ['x', 'y', 'vx', 'vy']) a[q] += (b[q] - a[q]) * k; a.a = m; a.w += b.w; a.r = Math.sqrt(m / Math.PI); a.out = 0; b.gone = 1; } }      // zwei werden eine
    if (airs.some(b => b.gone)) this.airs = airs.filter(b => !b.gone);
  },
  near(px, py) { const { W, H, C, first, ids } = this, i = clamp((px - this.gx0) / C | 0, 0, W - 1), j = clamp((py - this.gy0) / C | 0, 0, H - 1), c = j * W + i, a = first[c], e = first[c + 1]; if (e <= a) return -1; const q = ids[a + (Math.random() * (e - a) | 0)]; return q < this.n ? q : -1; },
  fog(dt) {                                               // Wolken steigen, breiten sich unter der Decke aus und tropfen zurück
    const t = this.time, G = Math.hypot(this.gx, this.gy) || 1, ux = -this.gx / G, uy = -this.gy / G, l = this.mist;
    for (const q of l) {
      q.t += dt; const e = q.t / q.life, lift = 95 * (1 - .75 * e), a = Math.sin(q.y * .021 + t * .9 + q.k * 6) * 26 + Math.sin(q.x * .013 - t * .6) * 16; q.vx += (ux * lift + a - q.vx) * dt * 1.6; q.vy += (uy * lift - q.vy) * dt * 1.6; q.x += q.vx * dt; q.y += q.vy * dt; const m = 10;
      if (q.y < this.Y + m) { q.y = this.Y + m; q.vy = 0; q.vx += Math.sign(q.vx || q.k - .5) * 60 * dt; } if (q.x < this.X + m) { q.x = this.X + m; q.vx = 12; } if (q.x > this.X + this.w - m) { q.x = this.X + this.w - m; q.vx = -12; }
      if (this.land && this.land.busy && this.gapAt(q.x, q.y) < 4) { q.vy = Math.max(q.vy, 0); q.vx += (q.k - .5) * 300 * dt; q.y += 1; }
    }
    if (l.some(q => q.t > q.life)) this.mist = l.filter(q => { if (q.t <= q.life) return true; for (let i = 0; i < q.w; i++) this.rain(q.x); return false; });
  },
  rain(x) { const d = this.dew, m = 46, k = Math.floor((x - this.X) / m); d[k] = (d[k] || 0) + 1; if (d[k] < 5) return; d[k] = 0; const a = clamp(this.X + (k + rand(.2, .8)) * m, this.X + 12, this.X + this.w - 12), s = this.s * .8, warm = Object.assign([0, 0, 0], { wat: 1, heat: 45 }); for (const [p, q] of [[0, 0], [-1, .5], [1, .5], [-.5, 1.4], [.5, 1.4]]) this.add1(a + p * s, this.Y + 6 + q * s, 0, 20, warm); },

  /* ---- Bild: Stein unter dem Wasser, Glut, Blasen und Dampf darüber ---- */
  crag(c) {
    const l = this.rocks; if (!l.length) return; const s = this.s, key = l.length, now = performance.now(), q = 1.5; let v = this.cragged;
    if (!v || this.bake && now - (this.baked || 0) > 220 || v.key !== key && now - (this.baked || 0) > 220) {
      v = this.cragged = v || document.createElement('canvas'); this.bake = 0; this.baked = now; v.key = key; v.width = Math.ceil(this.w * q); v.height = Math.ceil(this.h * q); const g = v.getContext('2d'); g.setTransform(q, 0, 0, q, -this.X * q, -this.Y * q);
      const all = (r, dx, dy, col, f) => { g.fillStyle = col; g.beginPath(); for (const p of l) if (!f || f(p)) { g.moveTo(p.x + dx + r, p.y + dy); g.arc(p.x + dx, p.y + dy, r * (.86 + .3 * p.k), 0, 7); } g.fill(); };
      const chip = (r, col, f) => { g.fillStyle = col; g.beginPath(); for (const p of l) if (f(p.k)) { for (let i = 0; i < 5; i++) { const a = i * 1.257 + p.k * 90, e = r * (.7 + .5 * Math.abs(Math.sin(p.k * 700 + i * 2.1))); g[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * e, p.y + Math.sin(a) * e); } g.closePath(); } g.fill(); };      // eckige Flächen statt einzelner Kugeln
      all(s * 1, 0, 0, '#17111f'); all(s * .84, 0, -.6, '#5b5064'); g.globalCompositeOperation = 'source-atop'; all(s * 1.02, .5, 2.2, '#3a3143'); chip(s * 1.9, 'rgba(94, 82, 104, .5)', k => k > .84); chip(s * 1.6, 'rgba(28, 21, 38, .5)', k => k < .13); chip(s * .8, 'rgba(126, 112, 136, .45)', k => k > .5 && k < .56); g.globalCompositeOperation = 'source-over';
    }
    c.drawImage(v, this.X, this.Y, this.w, this.h); c.save(); c.globalCompositeOperation = 'lighter'; for (const p of l) if (p.T > 130) { const k = clamp((p.T - 130) / 480, 0, 1); c.fillStyle = 'rgba(255, ' + (40 + 80 * k | 0) + ', 10, ' + (k * k * .85).toFixed(2) + ')'; c.beginPath(); c.arc(p.x, p.y, s * .8, 0, 7); c.fill(); } c.restore();
  },
  glow(c, f = 1) {                                               // Schein um die Lava
    const { hT, hB, W, H, C, gx0, gy0 } = this; if (!hT || !this.gooey || !this.heats) return; const v = this.soft1 = this.soft1 || Tank.sprite([[0, 'rgba(255, 120, 20, 1)'], [.4, 'rgba(255, 70, 10, .35)'], [1, 'rgba(255, 40, 0, 0)']]), m = 4; c.save(); c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < H; j += m) for (let i = 0; i < W; i += m) { let a = 0; for (let q = j; q < Math.min(H, j + m); q++) for (let p = i; p < Math.min(W, i + m); p++) { const z = q * W + p; if (hB[z] > .5 && hT[z] > 500) a += hT[z] - 500; } if (a < 200) continue; c.globalAlpha = f * Math.min(.3, a / m / m / 1500); const r = C * m * 2.6; c.drawImage(v, gx0 + (i + m / 2) * C - r, gy0 + (j + m / 2) * C - r, r * 2, r * 2); } c.restore();
  },
  haze(c) {
    for (const b of this.airs) { const r = b.r, sq = clamp(Math.abs(b.vy) / 900, 0, .16); c.save(); c.translate(b.x, b.y); c.scale(1 + sq, 1 - sq); c.fillStyle = 'rgba(190, 225, 255, .16)'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.lineWidth = Math.max(1, r * .09); c.strokeStyle = 'rgba(225, 243, 255, .6)'; c.stroke(); c.strokeStyle = 'rgba(255, 255, 255, .95)'; c.lineCap = 'round'; c.lineWidth = Math.max(1.1, r * .14); c.beginPath(); c.arc(0, 0, r * .68, 3.5, 4.6); c.stroke(); c.restore(); }
    if (!this.mist.length) return; const v = this.soft2 = this.soft2 || Tank.sprite([[0, 'rgba(238, 244, 255, .9)'], [.45, 'rgba(225, 235, 255, .42)'], [1, 'rgba(210, 225, 255, 0)']]);
    for (const q of this.mist) { const e = q.t / q.life, r = 13 + 30 * Math.min(1, e * 1.6) + 10 * q.k; c.globalAlpha = .34 * Math.min(1, q.t * 3) * (1 - e * e); c.drawImage(v, q.x - r, q.y - r, r * 2, r * 2); } c.globalAlpha = 1;
  }
});
Tank.sprite = stops => { const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [a, col] of stops) k.addColorStop(a, col); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return v; };

Body.prototype.shrink = function (k) {                    // alles wird um diesen Faktor kleiner
  for (const q of this.parts) if (q.r) { q.r *= k; q.lx *= k; q.ly *= k; } else for (const v of q.L) { v[0] *= k; v[1] *= k; }
  this.bw *= k; this.bh *= k; this.ring *= k; this.far *= k; this.area *= k * k; this.m *= k * k; this.I *= k ** 4; this.im = 1 / this.m; this.ii = 1 / this.I; this.edge = null; this.place();
};
Bodies.prototype.ice = function (x, y, s, o) { const a = s / 2, e = s * .16, p = [[-a + e, -a], [a - e, -a], [a, -a + e], [a, a - e], [a - e, a], [-a + e, a], [-a, a - e], [-a, -a + e]]; return this.add(new Body('eis', x, y, [{ p }], { bw: s, bh: s, ring: s * 3.6, melt: 0, ...o })); };
