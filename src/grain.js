/* =====================================================================
   HONIG UND SAND  –  zwei Stoffe, die nicht wie Wasser fließen
   Honig ist zäh: Im Gitter nimmt jede Zelle ihre Nachbarn mit, und an
   der Wand haftet er. Darum türmt er sich auf und läuft langsam breit.
   Sand besteht aus Körnern, die sich berühren und aneinander reiben. Von
   unten nach oben schiebt jedes Korn das nächste weg, und solange die
   Reibung reicht, rutscht nichts: So entstehen Haufen mit einem Hang.
   Wasser sickert durch den Sand, wird dabei langsamer und nimmt lose
   Körner mit. Körper liegen auf Sand auf und spüren sein Gewicht.
   Ohne diese Stoffe kostet der Teil nichts (gooey und sandy sind dann 0).
   Das Sandverfahren folgt Macklin 2014 (Reibung über Verschiebungen).
   ===================================================================== */
const HONEY = Object.assign([.16, 1, 0], { wat: 0, oil: 0, gum: 1 }), SAND = Object.assign([.24, .6, .1], { wat: 0, oil: 0, sand: 1 });
Object.assign(Tank.prototype, {
  GUM: .4, GOO: 14, SLIP: .1,                                       // Honig wiegt mehr als Wasser; so oft gleicht er je Schritt sein Tempo aus
  GRIT: .92, RUB: .72, SLIDE: .56, TURNS: 7, ROLL: .1, DULL: .75, SOFT: 35, STILL: .3, LEAN: .033,              // Abstand der Körner, Haft- und Gleitreibung, Durchgänge
  DENSE: 2.1, WASH: 8, FILL: .5, HEAVY: 1.8,              // Gewicht gegen Wasser, wie stark Strömung mitnimmt, Anteil des Raums, den ein Korn füllt, sein Gewicht im Gitter

  /* ---- Honig ---- */
  goo() {
    const { n, x, y, gum, W, H, C, gx0, gy0, den, open, u, v, wu, wv } = this, N = W * H, k = 1 / C, A = this.syr && this.syr.length === N ? this.syr.fill(0) : (this.syr = new Float32Array(N)); let any = 0;
    for (let i = 0; i < n; i++) if (gum[i]) { any++; const a = clamp((x[i] - gx0) * k - .5, 0, W - 1.001), b = clamp((y[i] - gy0) * k - .5, 0, H - 1.001), ia = a | 0, ib = b | 0, p = a - ia, q = b - ib, c = ib * W + ia, m = this.visc(i); A[c] += (1 - p) * (1 - q) * m; A[c + 1] += p * (1 - q) * m; A[c + W] += (1 - p) * q * m; A[c + W + 1] += p * q * m; }
    this.gooey = any; if (!any) return; const near = this.team && this.team.near;      // um Körper herum gleitet er leichter, sonst bliebe ein Stein für immer hängen
    const L = this.gl0 && this.gl0.length === N ? this.gl0 : (this.gl0 = new Int32Array(N)); let m = 0; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const c = j * W + i; A[c] = den[c] > .02 ? Math.min(1, A[c] / den[c]) * (near && (near[c] || near[c - 1] || near[c + 1] || near[c - W] || near[c + W]) ? this.SLIP : 1) : 0; } for (let c = W + 1; c < N - W - 1; c++) if (open[c] && (A[c] > .04 || A[c - 1] > .04 || A[c - W] > .04)) L[m++] = c;
    for (let turn = 0; turn < this.GOO; turn++) for (let z = 0; z < m; z++) {      // abwechselnd vorwärts und rückwärts, sonst zieht es zu einer Seite
      const c = L[turn & 1 ? m - 1 - z : z], up = c - W, low = c + W;
      if (wu[c] > 0 && open[c - 1]) { const q = Math.max(A[c], A[c - 1]) * .97, me = u[c], a = wu[c - 1] > 0 || !open[c - 2] ? u[c - 1] : me, b = wu[c + 1] > 0 || !open[c + 1] ? u[c + 1] : me, d = !open[up] || !open[up - 1] ? 0 : wu[up] > 0 ? u[up] : me, e = !open[low] || !open[low - 1] ? 0 : wu[low] > 0 ? u[low] : me; u[c] += ((a + b + d + e) / 4 - me) * q; }
      if (wv[c] > 0 && open[up]) { const q = Math.max(A[c], A[up]) * .97, me = v[c], a = wv[up] > 0 || c > 2 * W && !open[up - W] ? v[up] : me, b = wv[low] > 0 || !open[low] ? v[low] : me, d = !open[c - 1] || !open[up - 1] ? 0 : wv[c - 1] > 0 ? v[c - 1] : me, e = !open[c + 1] || !open[up + 1] ? 0 : wv[c + 1] > 0 ? v[c + 1] : me; v[c] += ((a + b + d + e) / 4 - me) * q; }
    }
  },

  /* ---- Sand ---- */
  poise() {                                               // vor dem Schritt merken, wo jedes Korn liegt
    if (!this.hx || this.hx.length !== this.cap) { this.hx = new Float32Array(this.cap); this.hy = new Float32Array(this.cap); this.load = new Float32Array(this.cap); this.sup = new Uint8Array(this.cap); this.pi = new Int32Array(this.cap * 4); this.pj = new Int32Array(this.cap * 4); }
    this.hx.set(this.x.subarray(0, this.n)); this.hy.set(this.y.subarray(0, this.n));
  },
  heap(dt, gx, gy) {
    const { n, x, y, vx, vy, sand, W, H, C, first, ids, s, hx, hy, pi, pj, load, sup, gx0, gy0, X, Y, w, h } = this, D = s * this.GRIT, reach = 1.18 * 1.18, G = Math.hypot(gx, gy) || 1, ux = gx / G, uy = gy / G, most = pi.length; let m = 0, any = 0;
    this.sort(); const row = uy >= 0 ? 1 : -1;
    for (let j = 0; j < H; j++) { const jj = row > 0 ? H - 1 - j : j; for (let i = 0; i < W; i++) {      // Paare von unten nach oben
      const c = jj * W + i; for (let a = first[c], e = first[c + 1]; a < e; a++) {
        const p = ids[a]; if (!sand[p]) continue; any++; load[p] = 1; sup[p] = 0;
        const near = (b, z) => { for (; b < z; b++) { const q = ids[b]; if (!sand[q]) continue; const dx = x[q] - x[p], dy = y[q] - y[p], r = (sand[p] + sand[q]) * .5 * D; if (dx * dx + dy * dy < r * r * reach && m < most) { pi[m] = p; pj[m++] = q; } } };
        near(a + 1, i < W - 1 ? first[c + 2] : e); const up = c - W * row; if (up >= 0 && up < W * H) near(first[up - (i ? 1 : 0)], first[Math.min(W * H, up + (i < W - 1 ? 2 : 1))]);
      }
    } }
    this.sandy = any; if (!any) return; const crew = this.team, o = [0, 0], L = this.land, mass = this.area * this.DENSE, still = this.STILL * G * dt * dt, rub = this.RUB, slide = this.SLIDE;
    const hold = (i, nx, ny, pen, bx, by, mu) => {        // aus dem Festen heraus, und am Festen reibt es
      x[i] += nx * pen; y[i] += ny * pen; const rx = x[i] - hx[i] - bx, ry = y[i] - hy[i] - by, a = rx * nx + ry * ny, tx = rx - a * nx, ty = ry - a * ny, l = Math.hypot(tx, ty); sup[i] = 3; if (l < 1e-6) return; const k = l < mu * pen ? 1 : Math.min(1, mu * .75 * pen / l); x[i] -= tx * k; y[i] -= ty * k;
    };
    for (let z = m - 1; z >= 0; z--) {                    // wie viele Körner lasten auf jedem? Von oben nach unten weitergegeben
      let a = pi[z], b = pj[z]; const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.hypot(dx, dy) || 1; let up = -(dx * ux + dy * uy) / d; if (up < 0) { up = -up; [a, b] = [b, a]; } if (up > .2 && d < D * 1.12) { const side = (x[a] - x[b]) * uy - (y[a] - y[b]) * ux < 0 ? 1 : 2; if (!(sup[b] & side)) { sup[b] |= side; load[a] += load[b] * .5; } }
    }
    for (let turn = 0; turn < this.TURNS; turn++) {
      for (let i = 0; i < n; i++) if (sand[i]) {
        const p = D * .5 * sand[i]; if (x[i] < X + p) hold(i, 1, 0, X + p - x[i], 0, 0, rub); else if (x[i] > X + w - p) hold(i, -1, 0, x[i] - X - w + p, 0, 0, rub); if (y[i] > Y + h - p) hold(i, 0, -1, y[i] - Y - h + p, 0, 0, rub); else if (y[i] < Y + p) hold(i, 0, 1, Y + p - y[i], 0, 0, rub);
        if (L && L.busy) { const a = clamp((x[i] - X) / L.G, 0, L.W - 1.001), e = clamp((y[i] - Y) / L.G, 0, L.H - 1.001), ia = a | 0, ie = e | 0, fa = a - ia, fe = e - ie, c = ie * L.W + ia, d0 = L.d[c], d1 = L.d[c + 1], d2 = L.d[c + L.W], d3 = L.d[c + L.W + 1], d = (d0 + (d1 - d0) * fa) * (1 - fe) + (d2 + (d3 - d2) * fa) * fe - p; if (d < 0) { const nx = (d1 - d0) * (1 - fe) + (d3 - d2) * fe, ny = (d2 - d0) * (1 - fa) + (d3 - d1) * fa, l = Math.hypot(nx, ny); if (l > 1e-6) hold(i, nx / l, ny / l, -d, 0, 0, rub); } }
        if (crew) for (let z = crew.near[clamp((y[i] - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1)]; z; z = crew.nn[z]) {
          const b = crew.nb[z]; for (const q of b.parts) {
            const d = Bodies.skin(q, x[i] - X, y[i] - Y, p, o), pen = p - d; if (pen <= 0) continue; const nx = o[0], ny = o[1], rx = x[i] - X - b.x, ry = y[i] - Y - b.y; hold(i, nx, ny, Math.min(pen, s), (b.vx - b.w * ry) * dt, (b.vy + b.w * rx) * dt, Math.min(rub, b.mu + .1));
            if (!turn && !b.fixed) { const f = mass * (Math.min(pen, G * dt * dt * 3) / dt + (load[i] - 1) * G * dt * Math.max(0, -(nx * ux + ny * uy))); b.vx -= nx * f * b.im; b.vy -= ny * f * b.im; b.w -= (rx * ny - ry * nx) * f * b.ii; }      // was darauf liegt, lastet mit
          }
        }
      }
      for (let z = 0; z < m; z++) {
        const i = pi[z], j = pj[z], r = (sand[i] + sand[j]) * .5 * D; let dx = x[j] - x[i], dy = y[j] - y[i]; const d2 = dx * dx + dy * dy; if (d2 >= r * r) continue; const d = Math.sqrt(d2); if (d < 1e-3) { x[j] += .1 * s; continue; }
        dx /= d; dy /= d; const pen = r - d, up = -(dx * ux + dy * uy), a = .5 - this.LEAN * up, b = 1 - a;      // das untere Korn weicht kaum, so trägt auch ein hoher Haufen
        x[i] -= dx * pen * a; y[i] -= dy * pen * a; x[j] += dx * pen * b; y[j] += dy * pen * b;
        const rx = x[j] - hx[j] - x[i] + hx[i], ry = y[j] - hy[j] - y[i] + hy[i], e = rx * dx + ry * dy, tx = rx - e * dx, ty = ry - e * dy, l = Math.hypot(tx, ty); if (l < 1e-6) continue; const f = sup[up > 0 ? j : i] === 3 ? 1 : this.ROLL, k = l < rub * f * pen ? 1 : Math.min(1, slide * f * pen / l); x[i] += tx * k * a; y[i] += ty * k * a; x[j] -= tx * k * b; y[j] -= ty * k * b;      // wer nur auf einer Seite gestützt ist, rollt herunter
      }
    }
    for (let i = 0; i < n; i++) if (sand[i]) {
      const was = Math.hypot(vx[i], vy[i]); let dx = x[i] - hx[i], dy = y[i] - hy[i], l = Math.hypot(dx, dy); if (l < still) { x[i] = hx[i]; y[i] = hy[i]; vx[i] = vy[i] = 0; continue; }      // was sich kaum rührt, liegt still
      const v = l / dt, a = dx / dt, b = dy / dt, bump = Math.hypot(a - vx[i], b - vy[i]) - this.SOFT, k = Math.min((was + 70) / v, bump > 0 ? Math.max(0, 1 - this.DULL * bump / v) : 1, 1); vx[i] = a * k; vy[i] = b * k;      // ein Aufprall schluckt fast allen Schwung, darum spritzt Sand nicht
    }
  },
  grit() {                                                // Sand im Gitter: Er bremst das Wasser zwischen den Körnern und nimmt ihm Platz weg
    const { n, x, y, vx, vy, sand, u, v, wu, wv, den, W, H, C, gx0, gy0 } = this, k = 1 / C, N = W * H, M = this.HEAVY, F = this.FILL, S = this.sod && this.sod.length === N ? this.sod.fill(0) : (this.sod = new Float32Array(N));
    for (let i = 0; i < n; i++) if (sand[i]) {
      const a = clamp((x[i] - gx0) * k, 1, W - 1.001), b = clamp((y[i] - gy0) * k, 1, H - 1.001), ia = a | 0, ib = b | 0, a5 = a - .5, b5 = b - .5, ja = a5 | 0, jb = b5 | 0, fa = a - ia, fb = b - ib, ha = a5 - ja, hb = b5 - jb;
      let c = jb * W + ia, w0 = (1 - fa) * (1 - hb) * M, w1 = fa * (1 - hb) * M, w2 = (1 - fa) * hb * M, w3 = fa * hb * M, e = vx[i]; u[c] += e * w0; wu[c] += w0; u[c + 1] += e * w1; wu[c + 1] += w1; u[c + W] += e * w2; wu[c + W] += w2; u[c + W + 1] += e * w3; wu[c + W + 1] += w3;
      c = ib * W + ja; w0 = (1 - ha) * (1 - fb) * M; w1 = ha * (1 - fb) * M; w2 = (1 - ha) * fb * M; w3 = ha * fb * M; e = vy[i]; v[c] += e * w0; wv[c] += w0; v[c + 1] += e * w1; wv[c + 1] += w1; if (c + W + 1 < N) { v[c + W] += e * w2; wv[c + W] += w2; v[c + W + 1] += e * w3; wv[c + W + 1] += w3; }
      c = jb * W + ja; w0 = (1 - ha) * (1 - hb); w1 = ha * (1 - hb); w2 = (1 - ha) * hb; w3 = ha * hb; S[c] += w0; S[c + 1] += w1; S[c + W] += w2; S[c + W + 1] += w3; den[c] += w0 * F; den[c + 1] += w1 * F; den[c + W] += w2 * F; den[c + W + 1] += w3 * F;
    }
  },
  damp(c) { return clamp((this.den[c] - this.sod[c] * this.FILL) / (this.rest * .35), 0, 1); }      // 0 trocken, 1 im Wasser
});
