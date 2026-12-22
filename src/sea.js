/* =====================================================================
   MEER  –  die Physik-Engine in drei Richtungen: x rechts, y oben, z vorn
   Dasselbe Verfahren wie in tank.js, nur räumlich: Teilchen tragen Schwung
   und Farbe, ein Gitter macht das Wasser unzusammendrückbar. Körper
   (crew3.js) stehen im selben Druckgitter: Drückt eine Zelle, dann schiebt
   sie Wasser und Körper zugleich. Auftrieb, Strömung und ein volles Boot,
   das sinkt, kommen allein daher.
   Alles steckt in einer Funktion, damit es auch im Web Worker läuft.
   Eine Einheit ist etwa zehn Zentimeter, h ist die Zellgröße.
   ===================================================================== */
function seaModule(crewModule) {
  'use strict';
  const { Crew3, Body3, turnOf } = crewModule(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'r', 'ye', 'b', 'wat', 'foam', 'oil'];

  class Sea {
    /* W, H, D: Maße des Beckens; h: Zellgröße; cap: so viele Teilchen passen hinein */
    constructor(W, H, D, h, cap) {
      const nx = Math.round(W / h) + 2, ny = Math.round(H / h) + 2, nz = Math.round(D / h) + 2, N = nx * ny * nz, f = () => new Float32Array(cap), g = () => new Float32Array(N);
      Object.assign(this, { W: (nx - 2) * h, H: (ny - 2) * h, D: (nz - 2) * h, h, cap, n: 0, nx, ny, nz, N, sx: 1, sy: nx, sz: nx * ny, G: 98, gx: 0, gz: 0, time: 0, steps: 0, turns: 26, OVER: 1.75, FLIP: .97, SHRINK: .5, PUSH: .12, DEAD: 0, OIL: -.2, INK: .06, SOAK: .012, BLEND: .0006, THICK: .35, PULL: 34, vmax: 150, oily: 0, seed: 7, pushers: [], spill: [], rim: H });
      for (const k of FIELDS) this[k] = f(); this.cell = new Int32Array(cap); this.ids = new Int32Array(cap); this.swap = f(); this.first = new Int32Array(N + 1);
      for (const k of ['u', 'v', 'w', 'pu', 'pv', 'pw', 'wu', 'wv', 'ww', 'den', 'P', 'fu', 'fv', 'fw', 'diag', 'div', 'phi', 'sol']) this[k] = g(); this.wet = new Uint8Array(N); this.head = new Int32Array(N); this.near = new Int32Array(N);
      this.PER = 4; this.rest = this.PER; this.s = h * Math.cbrt(1 / this.PER); this.area = h * h * h / this.PER;      // area: Rauminhalt eines Teilchens
      this.tops = new Float32Array((nx - 2) * (nz - 2)); this.crew = new Crew3(this.W, this.H, this.D); this.E = { n: 0, b: [], next: new Int32Array(65536), j: new Float64Array(65536 * 6), m: new Float64Array(65536 * 6) }; this.L = { n: 0, b: [], next: new Int32Array(65536), c: new Int32Array(65536), d: new Float32Array(65536) };
    }
    rand() { this.seed = this.seed + 0x6D2B79F5 | 0; let t = Math.imul(this.seed ^ this.seed >>> 15, 1 | this.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

    /* ---- Teilchen ---- */
    add(x, y, z, vx, vy, vz, p) {                         // p: [rot, gelb, blau, Anteil Wasser, Öl]; ist alles voll, macht ein altes Platz
      let i = this.n; if (i >= this.cap) i = this.rand() * this.cap | 0; else this.n++;
      this.x[i] = clamp(x, .01, this.W - .01); this.y[i] = clamp(y, .01, this.H - .01); this.z[i] = clamp(z, .01, this.D - .01); this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.r[i] = p[0]; this.ye[i] = p[1]; this.b[i] = p[2]; this.wat[i] = p[3]; this.oil[i] = p[4]; this.foam[i] = 0; if (p[4]) this.oily = 1; return i;
    }
    drop(i) { const l = --this.n; if (i !== l) for (const k of FIELDS) this[k][i] = this[k][l]; }
    fill(x0, y0, z0, x1, y1, z1, p) {                     // Quader voll Flüssigkeit, gleichmäßig mit etwas Unordnung
      const s = this.s, a = Math.max(1, Math.round((x1 - x0) / s)), b = Math.max(1, Math.round((y1 - y0) / s)), c = Math.max(1, Math.round((z1 - z0) / s)), o = [0, 0, 0];
      for (let j = 0; j < b; j++) for (let k = 0; k < c; k++) for (let i = 0; i < a; i++) { if (this.n >= this.cap) return; const x = x0 + (i + .5 + (this.rand() - .5) * .6) / a * (x1 - x0), y = y0 + (j + .5 + (this.rand() - .5) * .6) / b * (y1 - y0), z = z0 + (k + .5 + (this.rand() - .5) * .6) / c * (z1 - z0); if (this.crew.list.some(q => q.gap(x, y, z, o) < s * .4)) continue; this.add(x, y, z, 0, 0, 0, p); }
    }
    jet(x, y, z, dx, dy, dz, v, r, p, dt, q) {            // runder Strahl aus einer Düse; q merkt sich, wie viel noch fehlt
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let ax = Math.abs(dy) > .9 ? 1 : 0, ay = ax ? 0 : 1, ex = ay * dz, ey = -ax * dz, ez = ax * dy - ay * dx; const m = Math.hypot(ex, ey, ez); ex /= m; ey /= m; ez /= m; const fx = dy * ez - dz * ey, fy = dz * ex - dx * ez, fz = dx * ey - dy * ex;
      q.due = Math.min((q.due || 0) + Math.PI * r * r * v * dt / this.area, 900); for (; q.due >= 1; q.due--) { const a = this.rand() * 6.2832, e = r * Math.sqrt(this.rand()), c = Math.cos(a) * e, s = Math.sin(a) * e, t = this.rand() * v * dt; this.add(x + ex * c + fx * s + dx * t, y + ey * c + fy * s + dy * t, z + ez * c + fz * s + dz * t, dx * v, dy * v, dz * v, p); }
    }
    at(x, y, z) { const e = 1 / this.h; return this.den[clamp(x * e + 1 | 0, 0, this.nx - 1) + clamp(y * e + 1 | 0, 0, this.ny - 1) * this.sy + clamp(z * e + 1 | 0, 0, this.nz - 1) * this.sz] / this.rest; }      // 0 trocken, 1 voll
    top(x, z) { const e = 1 / this.h; return this.tops[clamp(x * e | 0, 0, this.nx - 3) + clamp(z * e | 0, 0, this.nz - 3) * (this.nx - 2)]; }      // Wasserstand an dieser Stelle

    /* ---- Ein Schritt ---- */
    step(dt) {                                            // erst bewegen, dann Kräfte, dann Druck: So steht ruhiges Wasser wirklich still
      this.time += dt; this.steps++; const { x, y, z, vx, vy, vz, h, oil, spill: S } = this, crew = this.crew; this.dt = dt; crew.G = this.G; crew.gx = this.gx; crew.gz = this.gz; let fast = 0; for (let i = 0; i < this.n; i++) { const a = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]; if (a > fast) fast = a; } fast = Math.sqrt(fast);
      this.mark(dt); const parts = clamp(Math.ceil(Math.min(fast, this.vmax) * dt / (h * .7)), 1, 4), way = dt / parts;
      for (let k = 0; k < parts; k++) {
        for (let i = this.n - 1; i >= 0; i--) { x[i] += vx[i] * way; y[i] += vy[i] * way; z[i] += vz[i] * way; if (y[i] > this.rim && (x[i] < 0 || x[i] > this.W || z[i] < 0 || z[i] > this.D)) { if (S.length < 1500) S.push([x[i], y[i], z[i], vx[i], vy[i], vz[i], this.r[i], this.ye[i], this.b[i], this.wat[i], oil[i]]); this.drop(i); } } this.keep(); }      // über den Rand geschwappt
      for (let i = S.length - 1; i >= 0; i--) { const p = S[i]; p[4] -= this.G * dt; for (let k = 0; k < 3; k++) p[k] += p[3 + k] * dt; if (p[1] < .1) { S[i] = S[S.length - 1]; S.pop(); } }
      const n = this.n; this.sort(); this.apart(); this.keep(); this.force(dt); crew.kick(dt); if (crew.list.length) this.lift(dt); if (n) { this.toGrid(); this.rake(); this.solve(dt); this.toParts(dt); } crew.step(dt); this.shore();
      if (!(this.steps & 7) && this.oily) { let o = 0; for (let i = 0; i < n; i++) if (oil[i]) { o = 1; break; } this.oily = o; }
    }
    force(dt) {
      const { n, x, y, z, vx, vy, vz, oil, wat, den, sy, sz, phi, pushers } = this, e = 1 / this.h, top = this.vmax, G = this.G, slow = Math.exp(-.04 * dt), deep = this.rest * .75, S = this.oily;
      for (let i = 0; i < n; i++) {
        let ay = -G, ax = this.gx, az = this.gz; const o = oil[i], k = o ? this.OIL : this.INK * (1 - wat[i]);
        if (k) { const c = (x[i] * e + 1 | 0) + (y[i] * e + 1 | 0) * sy + (z[i] * e + 1 | 0) * sz; if (den[c] > deep) { ay -= G * k; if (S) { const q = o ? this.PULL : -this.PULL * .5; ax += (phi[c + 1] - phi[c - 1]) * q; ay += (phi[c + sy] - phi[c - sy]) * q; az += (phi[c + sz] - phi[c - sz]) * q; } } }      // Öl steigt auf und findet zu Öl, Farbe sinkt
        vx[i] = vx[i] * slow + ax * dt; vy[i] = vy[i] * slow + ay * dt; vz[i] = vz[i] * slow + az * dt;
        for (const m of pushers) { const dx = x[i] - m.x, dy = y[i] - m.y, dz = z[i] - m.z, d = dx * dx + dy * dy + dz * dz; if (d < m.r * m.r) { const q = (1 - Math.sqrt(d) / m.r) * m.k; vx[i] += (m.vx - vx[i]) * q; vy[i] += (m.vy - vy[i]) * q; vz[i] += (m.vz - vz[i]) * q; } }      // Hand oder Propeller nimmt Wasser mit
        const a = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]; if (a > top * top) { const q = top / Math.sqrt(a); vx[i] *= q; vy[i] *= q; vz[i] *= q; }
      }
    }
    mark(dt) {                                            // welche Körper sind in der Nähe dieser Zelle?
      const { near, L, h, nx, ny, nz, sy, sz } = this, e = 1 / h; const { sol } = this; near.fill(0); sol.fill(0); L.n = 0; L.b.length = 1; for (const b of this.crew.list) { b.first = 1; b.last = 0; }
      for (const b of this.crew.list) { const m = 1.3 * h, q = b.room(); b.first = L.n + 1; b.last = L.n; for (let k = Math.max(0, (q[4] - m) * e + 1 | 0); k <= Math.min(nz - 1, (q[5] + m) * e + 1); k++) for (let j = Math.max(0, (q[2] - m) * e + 1 | 0); j <= Math.min(ny - 1, (q[3] + m) * e + 1); j++) for (let i = Math.max(0, (q[0] - m) * e + 1 | 0); i <= Math.min(nx - 1, (q[1] + m) * e + 1); i++) { if (L.n >= 65000) return; const c = i + j * sy + k * sz; const d = b.gap((i - .5) * h, (j - .5) * h, (k - .5) * h, null) * e; if (d > 1.3) continue; if (d < 1) sol[c] += d > 0 ? .5 * (1 - d) * (1 - d) : d > -1 ? 1 - .5 * (1 + d) * (1 + d) : 1; L.b[++L.n] = b; L.next[L.n] = near[c]; L.c[L.n] = c; L.d[L.n] = d; b.last = near[c] = L.n; } }
    }
    keep() {                                              // im Becken bleiben, nicht in Körper hinein
      const { n, x, y, z, vx, vy, vz, W, H, D, h, near, L, nx, ny, nz, sy, sz } = this, p = this.s * .3, e = 1 / h, o = [0, 0, 0], up = H - p;
      for (let i = 0; i < n; i++) {
        let a = x[i], b = y[i], c = z[i]; if (a < p) { a = p; if (vx[i] < 0) vx[i] = 0; } else if (a > W - p) { a = W - p; if (vx[i] > 0) vx[i] = 0; } if (b < p) { b = p; if (vy[i] < 0) vy[i] = 0; } else if (b > up) { b = up; if (vy[i] > 0) vy[i] = 0; } if (c < p) { c = p; if (vz[i] < 0) vz[i] = 0; } else if (c > D - p) { c = D - p; if (vz[i] > 0) vz[i] = 0; }
        for (let q = near[(a * e + 1 | 0) + (b * e + 1 | 0) * sy + (c * e + 1 | 0) * sz]; q; q = L.next[q]) {
          const B = L.b[q], d = B.gap(a, b, c, o) - p; if (d >= 0) continue; a -= o[0] * d; b -= o[1] * d; c -= o[2] * d; const rx = a - B.x, ry = b - B.y, rz = c - B.z, m = (vx[i] - B.v[0] - B.w[1] * rz + B.w[2] * ry) * o[0] + (vy[i] - B.v[1] - B.w[2] * rx + B.w[0] * rz) * o[1] + (vz[i] - B.v[2] - B.w[0] * ry + B.w[1] * rx) * o[2]; if (m < 0) { vx[i] -= o[0] * m; vy[i] -= o[1] * m; vz[i] -= o[2] * m; }
        }
        x[i] = clamp(a, p, W - p); y[i] = clamp(b, p, up); z[i] = clamp(c, p, D - p);
      }
    }
    sort() {                                              // nach Zellen ordnen; alle paar Schritte auch im Speicher, dann geht alles schneller
      const { n, x, y, z, cell, ids, first, sy, sz, N } = this, e = 1 / this.h; first.fill(0); for (let i = 0; i < n; i++) { const c = cell[i] = (x[i] * e + 1 | 0) + (y[i] * e + 1 | 0) * sy + (z[i] * e + 1 | 0) * sz; first[c]++; } let a = 0; for (let c = 0; c <= N; c++) { const q = first[c]; first[c] = a; a += q; } for (let i = 0; i < n; i++) ids[first[cell[i]]++] = i; for (let c = N; c > 0; c--) first[c] = first[c - 1]; first[0] = 0;
      if (this.steps % 6 === 1) { for (const k of FIELDS) { const f = this[k], q = this.swap; for (let i = 0; i < n; i++) q[i] = f[ids[i]]; this[k] = q; this.swap = f; } const q = this.back || (this.back = new Int32Array(this.cap)); for (let i = 0; i < n; i++) q[i] = cell[ids[i]]; for (let i = 0; i < n; i++) { cell[i] = q[i]; ids[i] = i; } }
    }
    apart() {                                             // nie zwei am selben Fleck; wo sie sich drängen, geben sie Farbe ab. Je Schritt die halbe Arbeit
      const { n, x, y, z, r, ye, b, wat, oil, ids, cell, first, sy, sz, N } = this, s = this.s * .86, s2 = s * s, odd = this.steps & 1, near = [1, sy - 1, sy, sy + 1, sz - sy - 1, sz - sy, sz - sy + 1, sz - 1, sz, sz + 1, sz + sy - 1, sz + sy, sz + sy + 1], runs = [[sy - 1, sy + 2], [sz - sy - 1, sz - sy + 2], [sz - 1, sz + 2], [sz + sy - 1, sz + sy + 2]], soak = this.SOAK, m0 = this.BLEND;
      for (let a = 0; a < n; a++) {
        const i = ids[a], c = cell[i]; if (((c + (c / sy | 0) + (c / sz | 0)) & 1) !== odd) continue; let xi = x[i], yi = y[i], zi = z[i]; const oi = oil[i];
        for (let t = 0; t < 5; t++) {
          let k, e; if (t) { const q = runs[t - 1], lo = c + q[0], hi = c + q[1]; if (lo < 0 || lo >= N) continue; k = first[lo]; e = first[hi > N ? N : hi]; } else { k = a + 1; e = first[c + 2]; }
          for (; k < e; k++) {
            const j = ids[k], dx = x[j] - xi, dy = y[j] - yi, dz = z[j] - zi, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= s2) continue; if (d2 < 1e-8) { x[j] += .01 * s; y[j] += .007 * s; continue; }
            const d = Math.sqrt(d2), q = .42 * (s - d) / d; xi -= dx * q; yi -= dy * q; zi -= dz * q; x[j] += dx * q; y[j] += dy * q; z[j] += dz * q; if (oi || oil[j]) continue;
            const w = wat[j] - wat[i], t2 = wat[i] > wat[j] ? wat[i] : wat[j], m = m0 + soak * (w < 0 ? -w : w) * t2, a0 = (r[j] - r[i]) * m, a1 = (ye[j] - ye[i]) * m, a2 = (b[j] - b[i]) * m, a3 = w * m; r[i] += a0; r[j] -= a0; ye[i] += a1; ye[j] -= a1; b[i] += a2; b[j] -= a2; wat[i] += a3; wat[j] -= a3;
          }
        }
        x[i] = xi; y[i] = yi; z[i] = zi;
      }
    }
    toGrid() {                                            // Schwung der Teilchen auf die Wände der Zellen verteilen
      const { n, x, y, z, vx, vy, vz, u, v, w, wu, wv, ww, den, wet, sy, sz, nx, ny, nz, N, oil, phi } = this, e = 1 / this.h, S = this.oily; for (const f of [u, v, w, wu, wv, ww, den, wet]) f.fill(0); if (S) phi.fill(0);
      for (let i = 0; i < n; i++) {
        const a = x[i] * e + 1, b = y[i] * e + 1, c = z[i] * e + 1, ia = a | 0, ib = b | 0, ic = c | 0, a5 = a - .5, b5 = b - .5, c5 = c - .5, ja = a5 | 0, jb = b5 | 0, jc = c5 | 0, fa = a - ia, fb = b - ib, fc = c - ic, ha = a5 - ja, hb = b5 - jb, hc = c5 - jc, ga = 1 - ha, gb = 1 - hb, gc = 1 - hc, ea = 1 - fa, eb = 1 - fb, ec = 1 - fc, X = vx[i], Y = vy[i], Z = vz[i]; wet[ia + ib * sy + ic * sz] = 1;
        let t = gb * gc, o = ia + jb * sy + jc * sz, k = t * ea; u[o] += k * X; wu[o] += k; k = t * fa; u[o + 1] += k * X; wu[o + 1] += k; t = hb * gc; k = t * ea; u[o + sy] += k * X; wu[o + sy] += k; k = t * fa; u[o + sy + 1] += k * X; wu[o + sy + 1] += k; o += sz; t = gb * hc; k = t * ea; u[o] += k * X; wu[o] += k; k = t * fa; u[o + 1] += k * X; wu[o + 1] += k; t = hb * hc; k = t * ea; u[o + sy] += k * X; wu[o + sy] += k; k = t * fa; u[o + sy + 1] += k * X; wu[o + sy + 1] += k;
        t = eb * gc; o = ja + ib * sy + jc * sz; k = t * ga; v[o] += k * Y; wv[o] += k; k = t * ha; v[o + 1] += k * Y; wv[o + 1] += k; t = fb * gc; k = t * ga; v[o + sy] += k * Y; wv[o + sy] += k; k = t * ha; v[o + sy + 1] += k * Y; wv[o + sy + 1] += k; o += sz; t = eb * hc; k = t * ga; v[o] += k * Y; wv[o] += k; k = t * ha; v[o + 1] += k * Y; wv[o + 1] += k; t = fb * hc; k = t * ga; v[o + sy] += k * Y; wv[o + sy] += k; k = t * ha; v[o + sy + 1] += k * Y; wv[o + sy + 1] += k;
        t = gb * ec; o = ja + jb * sy + ic * sz; k = t * ga; w[o] += k * Z; ww[o] += k; k = t * ha; w[o + 1] += k * Z; ww[o + 1] += k; t = hb * ec; k = t * ga; w[o + sy] += k * Z; ww[o + sy] += k; k = t * ha; w[o + sy + 1] += k * Z; ww[o + sy + 1] += k; o += sz; t = gb * fc; k = t * ga; w[o] += k * Z; ww[o] += k; k = t * ha; w[o + 1] += k * Z; ww[o + 1] += k; t = hb * fc; k = t * ga; w[o + sy] += k * Z; ww[o + sy] += k; k = t * ha; w[o + sy + 1] += k * Z; ww[o + sy + 1] += k;
        const t0 = gb * gc, t1 = hb * gc, t2 = gb * hc, t3 = hb * hc; o = ja + jb * sy + jc * sz; const o2 = o + sz; den[o] += t0 * ga; den[o + 1] += t0 * ha; den[o + sy] += t1 * ga; den[o + sy + 1] += t1 * ha; den[o2] += t2 * ga; den[o2 + 1] += t2 * ha; den[o2 + sy] += t3 * ga; den[o2 + sy + 1] += t3 * ha;
        if (S && oil[i]) { phi[o] += t0 * ga; phi[o + 1] += t0 * ha; phi[o + sy] += t1 * ga; phi[o + sy + 1] += t1 * ha; phi[o2] += t2 * ga; phi[o2 + 1] += t2 * ha; phi[o2 + sy] += t3 * ga; phi[o2 + sy + 1] += t3 * ha; }
      }
      for (let c = 0; c < N; c++) { let q = wu[c]; if (q > 0) u[c] /= q; q = wv[c]; if (q > 0) v[c] /= q; q = ww[c]; if (q > 0) w[c] /= q; } if (S) for (let c = 0; c < N; c++) phi[c] = den[c] > .5 ? phi[c] / den[c] : 0;
      // an den Scheiben ist die Dichte halb so groß gezählt, weil draußen nichts ist: zurückspiegeln
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const c = j * sy + k * sz; den[c + 1] += den[c]; den[c + nx - 2] += den[c + nx - 1]; } for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) den[i + sy + k * sz] += den[i + k * sz]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy; den[c + sz] += den[c]; den[c + (nz - 2) * sz] += den[c + (nz - 1) * sz]; }
      const { near, sol } = this; if (this.L.n) for (let c = 0; c < N; c++) if (near[c] && sol[c] > 0) den[c] /= sol[c] < .75 ? 1 - sol[c] : .25;      // wo ein Körper steht, ist weniger Platz: voll ist die Zelle trotzdem
    }
    /* Liegt etwas dicht am Boden auf, kommt im Gitter kein Wasser darunter. In echt sickert es darunter und drückt von unten. */
    lift(dt) {                                            // Leichtes am Boden kommt wieder hoch, Schweres (sunk) drückt das letzte Wasser unter sich weg
      for (const b of this.crew.list) { if (!b.im) continue; const [lo, hi] = b.span(), r = b.far * .8 + this.h, l = Math.max(this.top(b.x + r, b.z), this.top(b.x - r, b.z), this.top(b.x, b.z + r), this.top(b.x, b.z - r)) - this.h * .1, d = clamp((l - lo) / (hi - lo), 0, 1); b.wet = b.inside && this.n ? d : 0; b.sunk = b.dens > 1.15 && lo < this.h * 1.1; const near = 1 - lo / (this.h * .6); if (near > 0 && b.wet > 0) b.v[1] += this.G * dt * Math.min(1, near) * Math.min(3, (l - lo) / (hi - lo) / b.dens); }
    }
    rake() {                                              // wie weit sind die Wände jeder Zelle offen, und welcher Körper verdeckt den Rest?
      const { fu, fv, fw, nx, ny, nz, sy, sz, h, head, E, crew, u, v, w } = this; fu.fill(1); fv.fill(1); fw.fill(1); head.fill(0); E.n = 0; E.b.length = 1;
      const shut = (c, i, j, k) => { if (i < 2 || i > nx - 2) fu[c] = 0; if (j < 2) fv[c] = 0; if (k < 2 || k > nz - 2) fw[c] = 0; };
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const c = j * sy + k * sz; shut(c, 0, 9, 9); shut(c + 1, 1, 9, 9); shut(c + nx - 1, nx - 1, 9, 9); } for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { fv[i + k * sz] = 0; fv[i + sy + k * sz] = 0; } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy; fw[c] = fw[c + sz] = 0; fw[c + (nz - 1) * sz] = 0; }
      this.pu.set(u); this.pv.set(v); this.pw.set(w);         // so war es vorher: Was Wände und Druck gleich ändern, bekommen die Teilchen zu spüren
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const c = j * sy + k * sz; if (u[c + 1] < 0) u[c + 1] = 0; if (u[c + nx - 1] > 0) u[c + nx - 1] = 0; } for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const c = i + sy + k * sz; if (v[c] < 0) v[c] = 0; } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy; if (w[c + sz] < 0) w[c + sz] = 0; if (w[c + (nz - 1) * sz] > 0) w[c + (nz - 1) * sz] = 0; }
      const e = 1 / h, seen = this.seen || (this.seen = new Int32Array(this.N)); seen.fill(0);
      for (const b of crew.list) {
        const base = E.n + 1, J = E.j, L = this.L;
        const hold = (c, ax, sg, q, px, py, pz) => { if (b.sunk && ax === 1 && sg > 0) return; let t = seen[c]; if (t < base) { if (E.n >= 65000) return; t = seen[c] = ++E.n; E.b[t] = b; E.next[t] = head[c]; head[c] = t; for (let i = 0; i < 6; i++) J[t * 6 + i] = 0; } const o = t * 6; q *= sg; J[o + ax] += q; const rx = px - b.x, ry = py - b.y, rz = pz - b.z; if (ax === 0) { J[o + 4] += rz * q; J[o + 5] -= ry * q; } else if (ax === 1) { J[o + 3] -= rz * q; J[o + 5] += rx * q; } else { J[o + 3] += ry * q; J[o + 4] -= rx * q; } };
        for (let t = b.first; t <= b.last; t++) {             // nur Zellen, die mark() nah an diesem Körper gefunden hat
          if (L.d[t] > .94) continue; const c = L.c[t], k = c / sz | 0, j = (c - k * sz) / sy | 0, i = c - k * sz - j * sy; if (i < 1 || j < 1 || k < 1) continue; const X = (i - 1) * h, Y = (j - 1) * h, Z = (k - 1) * h, H2 = h / 2; let d, q;
          if (fu[c] > 0) { d = b.gap(X, Y + H2, Z + H2, null); q = Math.min(fu[c], clamp(.5 - d * e * 1.15, 0, 1)); if (q > 0) { fu[c] -= q; if (fu[c] < .02) { fu[c] = 0; u[c] = b.v[0] + b.w[1] * (Z + H2 - b.z) - b.w[2] * (Y + H2 - b.y); } hold(c, 0, -1, q, X, Y + H2, Z + H2); hold(c - 1, 0, 1, q, X, Y + H2, Z + H2); } }
          if (fv[c] > 0) { d = b.gap(X + H2, Y, Z + H2, null); q = Math.min(fv[c], clamp(.5 - d * e * 1.15, 0, 1)); if (q > 0) { fv[c] -= q; if (fv[c] < .02) { fv[c] = 0; v[c] = b.v[1] + b.w[2] * (X + H2 - b.x) - b.w[0] * (Z + H2 - b.z); } hold(c, 1, -1, q, X + H2, Y, Z + H2); hold(c - sy, 1, 1, q, X + H2, Y, Z + H2); } }
          if (fw[c] > 0) { d = b.gap(X + H2, Y + H2, Z, null); q = Math.min(fw[c], clamp(.5 - d * e * 1.15, 0, 1)); if (q > 0) { fw[c] -= q; if (fw[c] < .02) { fw[c] = 0; w[c] = b.v[2] + b.w[0] * (Y + H2 - b.y) - b.w[1] * (X + H2 - b.x); } hold(c, 2, -1, q, X + H2, Y + H2, Z); hold(c - sz, 2, 1, q, X + H2, Y + H2, Z); } }
        }
      }
    }
    /* Druck: was in eine volle Zelle hineinfließt, muss wieder hinaus. Drei Sorten Zellen: ganz offene (die meisten, sehr schnell), solche an einer Wand und solche an einem Körper, der dabei mitgeschoben wird */
    solve(dt) {
      const { u, v, w, fu, fv, fw, den, wet, P, diag, list, head, E, sy, sz, nx, ny, nz, h, rest, div } = this, vol = h * h * h, push = this.PUSH * h / dt, dead = rest * this.DEAD, J = E.j, M = E.m; let m = 0;
      for (let t = 1; t <= E.n; t++) { const b = E.b[t], o = t * 6; M[o] = J[o] * b.im * vol; M[o + 1] = J[o + 1] * b.im * vol; M[o + 2] = J[o + 2] * b.im * vol; const I = b.I, a = J[o + 3], c = J[o + 4], d = J[o + 5]; M[o + 3] = (I[0] * a + I[1] * c + I[2] * d) * vol; M[o + 4] = (I[1] * a + I[3] * c + I[4] * d) * vol; M[o + 5] = (I[2] * a + I[4] * c + I[5] * d) * vol; }
      const half = rest * .5, air = (a, b) => (a - b) / Math.max(a - half, (a - b) * .2), N = this.N; for (let c = 0; c < N; c++) wet[c] = den[c] > half ? 1 : 0;
      const L = this.lots || (this.lots = [0, 1, 2, 3, 4, 5].map(() => new Int32Array(this.N))), n = [0, 0, 0, 0, 0, 0];
      for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = 1 + j * sy + k * sz; i < nx - 1; i++, c++) {
        if (!wet[c]) { P[c] = 0; continue; } let f = fu[c] + fu[c + 1] + fv[c] + fv[c + sy] + fw[c] + fw[c + sz], skin = 0; const t0 = head[c], D = den[c]; if (f < .12) { P[c] = wet[c] = 0; continue; }
        // An der Oberfläche steht das Wasser nicht genau auf einer Zellgrenze: Je näher sie ist, desto kräftiger wirkt der Druck dorthin. Sonst zappelt sie.
        if (!wet[c + 1]) { f += fu[c + 1] * (air(D, den[c + 1]) - 1); skin = 1; } if (!wet[c - 1]) { f += fu[c] * (air(D, den[c - 1]) - 1); skin = 1; } if (!wet[c + sy]) { f += fv[c + sy] * (air(D, den[c + sy]) - 1); skin = 1; } if (!wet[c - sy]) { f += fv[c] * (air(D, den[c - sy]) - 1); skin = 1; } if (!wet[c + sz]) { f += fw[c + sz] * (air(D, den[c + sz]) - 1); skin = 1; } if (!wet[c - sz]) { f += fw[c] * (air(D, den[c - sz]) - 1); skin = 1; }
        let d = fu[c + 1] * u[c + 1] - fu[c] * u[c] + fv[c + sy] * v[c + sy] - fv[c] * v[c] + fw[c + sz] * w[c + sz] - fw[c] * w[c]; const more = D - rest; if (t0) { if (more > rest * .3) d -= push * .3 * Math.min(1, more / rest - .3); } else if (more > dead) d -= push * ((more > rest ? rest : more) - dead) / rest; else if (!skin && more < -dead) d -= push * this.SHRINK * (more + dead) / rest; div[c] = d; diag[c] = f; const q = ((i + j + k) & 1) * 3 + (t0 ? 2 : skin || f < 5.999 ? 1 : 0); L[q][n[q]++] = c; m++;
      }
      this.cells = m; const shove = (t, p) => { for (; t; t = E.next[t]) { const b = E.b[t]; if (b.still) continue; const o = t * 6; b.v[0] += M[o] * p; b.v[1] += M[o + 1] * p; b.v[2] += M[o + 2] * p; b.w[0] += M[o + 3] * p; b.w[1] += M[o + 4] * p; b.w[2] += M[o + 5] * p; } };
      for (let q = 0; q < 6; q++) for (let z = 0; z < n[q]; z++) { const c = L[q][z]; P[c] *= .9; if (q % 3 === 2) { let g = 0; for (let t = head[c]; t; t = E.next[t]) { const o = t * 6; g += J[o] * M[o] + J[o + 1] * M[o + 1] + J[o + 2] * M[o + 2] + J[o + 3] * M[o + 3] + J[o + 4] * M[o + 4] + J[o + 5] * M[o + 5]; } diag[c] += g; if (P[c]) shove(head[c], P[c]); } }      // der Druck von vorhin ist ein guter Anfang
      const R = this.OVER, S = 1 - R, R6 = R / 6;
      for (let turn = 0; turn < this.turns; turn++) for (let q = 0; q < 6; q++) {
        const l = L[q], e = n[q], kind = q % 3; if (kind === 0) for (let z = 0; z < e; z++) { const c = l[z], p = S * P[c] + R6 * (P[c - 1] + P[c + 1] + P[c - sy] + P[c + sy] + P[c - sz] + P[c + sz] - div[c]); P[c] = p > 0 ? p : 0; }
        else if (kind === 1) for (let z = 0; z < e; z++) { const c = l[z], p = S * P[c] + R / diag[c] * (fu[c] * P[c - 1] + fu[c + 1] * P[c + 1] + fv[c] * P[c - sy] + fv[c + sy] * P[c + sy] + fw[c] * P[c - sz] + fw[c + sz] * P[c + sz] - div[c]); P[c] = p > 0 ? p : 0; }
        else for (let z = 0; z < e; z++) {
          const c = l[z], old = P[c], f0 = fu[c], f1 = fu[c + 1], f2 = fv[c], f3 = fv[c + sy], f4 = fw[c], f5 = fw[c + sz]; let d = div[c] + (f0 + f1 + f2 + f3 + f4 + f5) * old - f0 * P[c - 1] - f1 * P[c + 1] - f2 * P[c - sy] - f3 * P[c + sy] - f4 * P[c - sz] - f5 * P[c + sz];
          for (let t = head[c]; t; t = E.next[t]) { const b = E.b[t], o = t * 6, V = b.v, Q = b.w; d += J[o] * V[0] + J[o + 1] * V[1] + J[o + 2] * V[2] + J[o + 3] * Q[0] + J[o + 4] * Q[1] + J[o + 5] * Q[2]; } let p = old - d / diag[c] * R; if (p < 0) p = 0; if (p !== old) { P[c] = p; shove(head[c], p - old); }
        }
      }
      for (let q = 0; q < 6; q++) for (let z = 0; z < n[q]; z++) {
        const c = L[q][z], p = P[c]; if (!p) continue; if (q % 3) { const D = den[c]; if (fu[c] > 0) u[c] -= wet[c - 1] ? p : p * air(D, den[c - 1]); if (fu[c + 1] > 0) u[c + 1] += wet[c + 1] ? p : p * air(D, den[c + 1]); if (fv[c] > 0) v[c] -= wet[c - sy] ? p : p * air(D, den[c - sy]); if (fv[c + sy] > 0) v[c + sy] += wet[c + sy] ? p : p * air(D, den[c + sy]); if (fw[c] > 0) w[c] -= wet[c - sz] ? p : p * air(D, den[c - sz]); if (fw[c + sz] > 0) w[c + sz] += wet[c + sz] ? p : p * air(D, den[c + sz]); continue; } if (fu[c] > 0) u[c] -= p; if (fu[c + 1] > 0) u[c + 1] += p; if (fv[c] > 0) v[c] -= p; if (fv[c + sy] > 0) v[c + sy] += p; if (fw[c] > 0) w[c] -= p; if (fw[c + sz] > 0) w[c + sz] += p; }
    }
    toParts(dt) {                                         // neuer Schwung zurück an die Teilchen: fast nur die Änderung, so bleiben Wirbel und Spritzer lebendig
      const { n, x, y, z, vx, vy, vz, u, v, w, pu, pv, pw, sy, sz, N, oil, foam, den, rest } = this, e = 1 / this.h, thin = rest * .165, dry = Math.exp(-dt * .9), S = this.oily, thick = Math.exp(-this.THICK), F0 = this.FLIP; for (let c = 0; c < N; c++) { pu[c] = u[c] - F0 * pu[c]; pv[c] = v[c] - F0 * pv[c]; pw[c] = w[c] - F0 * pw[c]; }
      for (let i = 0; i < n; i++) {
        const a = x[i] * e + 1, b = y[i] * e + 1, c = z[i] * e + 1, ia = a | 0, ib = b | 0, ic = c | 0, a5 = a - .5, b5 = b - .5, c5 = c - .5, ja = a5 | 0, jb = b5 | 0, jc = c5 | 0, fa = a - ia, fb = b - ib, fc = c - ic, ha = a5 - ja, hb = b5 - jb, hc = c5 - jc, ga = 1 - ha, gb = 1 - hb, gc = 1 - hc, ea = 1 - fa, eb = 1 - fb, ec = 1 - fc, X = vx[i], Y = vy[i], Z = vz[i];      // jede Wand, die hier zählt, hat vorhin auch etwas von diesem Teilchen bekommen
        const o = ia + jb * sy + jc * sz, o2 = o + sz, q = ja + ib * sy + jc * sz, q2 = q + sz, s = ja + jb * sy + ic * sz, s2 = s + sz;
        let nx = gc * (gb * (ea * pu[o] + fa * pu[o + 1]) + hb * (ea * pu[o + sy] + fa * pu[o + sy + 1])) + hc * (gb * (ea * pu[o2] + fa * pu[o2 + 1]) + hb * (ea * pu[o2 + sy] + fa * pu[o2 + sy + 1])) + F0 * X, ny = gc * (eb * (ga * pv[q] + ha * pv[q + 1]) + fb * (ga * pv[q + sy] + ha * pv[q + sy + 1])) + hc * (eb * (ga * pv[q2] + ha * pv[q2 + 1]) + fb * (ga * pv[q2 + sy] + ha * pv[q2 + sy + 1])) + F0 * Y, nz = ec * (gb * (ga * pw[s] + ha * pw[s + 1]) + hb * (ga * pw[s + sy] + ha * pw[s + sy + 1])) + fc * (gb * (ga * pw[s2] + ha * pw[s2 + 1]) + hb * (ga * pw[s2 + sy] + ha * pw[s2 + sy + 1])) + F0 * Z;
        if (S && oil[i]) {                                // Öl ist zäh: mehr vom Mittel ringsum
          const mx = gc * (gb * (ea * u[o] + fa * u[o + 1]) + hb * (ea * u[o + sy] + fa * u[o + sy + 1])) + hc * (gb * (ea * u[o2] + fa * u[o2 + 1]) + hb * (ea * u[o2 + sy] + fa * u[o2 + sy + 1])), my = gc * (eb * (ga * v[q] + ha * v[q + 1]) + fb * (ga * v[q + sy] + ha * v[q + sy + 1])) + hc * (eb * (ga * v[q2] + ha * v[q2 + 1]) + fb * (ga * v[q2 + sy] + ha * v[q2 + sy + 1])), mz = ec * (gb * (ga * w[s] + ha * w[s + 1]) + hb * (ga * w[s + sy] + ha * w[s + sy + 1])) + fc * (gb * (ga * w[s2] + ha * w[s2 + 1]) + hb * (ga * w[s2 + sy] + ha * w[s2 + sy + 1])); nx = mx + (nx - mx) * thick; ny = my + (ny - my) * thick; nz = mz + (nz - mz) * thick; }
        vx[i] = nx; vy[i] = ny; vz[i] = nz; const D = den[ia + ib * sy + ic * sz]; let k = foam[i] * dry; if (D < rest * .9) { const g = Math.abs(nx - X) + Math.abs(ny - Y) + Math.abs(nz - Z); if (g > 7 && !oil[i]) k += (g - 7) * .02; if (D < thin) k *= dry; } foam[i] = k > 1 ? 1 : k;      // wo Wasser aufprallt und Luft dabei ist, wird es weiß
      }
    }
    shore() {                                             // Wasserstand jeder Säule, von oben gesucht
      const { nx, ny, nz, sy, sz, den, rest, h, tops } = this; for (let k = 0; k < nz - 2; k++) for (let i = 0; i < nx - 2; i++) { let j = ny - 2; const c = i + 1 + (k + 1) * sz; while (j > 0 && den[c + j * sy] < rest * .4) j--; tops[i + k * (nx - 2)] = j ? (j - 1 + clamp(den[c + j * sy] / rest, 0, 1)) * h : 0; }
    }
  }
  return { Sea, Crew3, Body3, turnOf };
}
