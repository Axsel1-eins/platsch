/* =====================================================================
   KÖRPER IM RAUM  –  Kisten, Bälle, Fässer, Boote, die in alle Richtungen
   kippen, rollen, sich stapeln und schwimmen. x rechts, y oben, z vorn.
   Ein Körper besteht aus Teilen: Kugel, Quader, Walze, Ring. Jedes Teil
   weiß, wie weit ein Punkt von ihm weg ist (gap). Damit stößt alles gegen
   alles, und dieselbe Zahl sagt dem Wasser, wo es nicht hindarf.
   Gelöst wird wie in bodies.js: viele kleine Schritte mit weichen Stößen.
   ===================================================================== */
function crewModule() {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, O = [0, 0, 0], O2 = [0, 0, 0];
  const mul3 = (a, b, o) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
  const turnOf = (ax, ay, az) => { const m = new Float64Array(9), a = Math.cos(ax), b = Math.sin(ax), c = Math.cos(ay), d = Math.sin(ay), e = Math.cos(az), f = Math.sin(az); return mul3(mul3([c, 0, d, 0, 1, 0, -d, 0, c], [1, 0, 0, 0, a, -b, 0, b, a], new Float64Array(9)), [e, -f, 0, f, e, 0, 0, 0, 1], m); };      // erst um z, dann um x, dann um y

  /* ---- Ein Teil: t ist ball, box, rod (Achse y) oder ring (liegt flach) ---- */
  class Part {
    constructor(q) { this.t = q.t; this.p = q.p || [0, 0, 0]; this.r = q.r || 0; this.e = q.e || [0, 0, 0]; this.L = q.turn ? turnOf(...q.turn) : null; this.dens = q.dens; this.M = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); this.X = this.Y = this.Z = 0; const e = this.e; this.far = q.t === 'ball' ? q.r : q.t === 'box' ? Math.hypot(...e) : q.t === 'rod' ? Math.hypot(q.r, e[1]) : e[0] + q.r; }
    volume() { const { t, e, r } = this; return t === 'ball' ? 4 / 3 * Math.PI * r ** 3 : t === 'box' ? 8 * e[0] * e[1] * e[2] : t === 'rod' ? 2 * Math.PI * r * r * e[1] : 2 * Math.PI ** 2 * e[0] * r * r; }
    inertia() { const { t, e, r } = this; if (t === 'ball') { const k = .4 * r * r; return [k, k, k]; } if (t === 'box') return [(e[1] ** 2 + e[2] ** 2) / 3, (e[0] ** 2 + e[2] ** 2) / 3, (e[0] ** 2 + e[1] ** 2) / 3]; if (t === 'rod') { const k = (3 * r * r + 4 * e[1] ** 2) / 12; return [k, r * r / 2, k]; } const k = (4 * e[0] ** 2 + 5 * r * r) / 8; return [k, e[0] ** 2 + .75 * r * r, k]; }
    /* Abstand eines Punktes von der Oberfläche, innen negativ; o bekommt die Richtung nach außen */
    gap(x, y, z, o) {
      const dx = x - this.X, dy = y - this.Y, dz = z - this.Z, M = this.M; if (this.t === 'ball') { const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (o) { if (l > 1e-6) { o[0] = dx / l; o[1] = dy / l; o[2] = dz / l; } else { o[0] = o[2] = 0; o[1] = 1; } } return l - this.r; }
      const a = M[0] * dx + M[3] * dy + M[6] * dz, b = M[1] * dx + M[4] * dy + M[7] * dz, c = M[2] * dx + M[5] * dy + M[8] * dz, e = this.e; let u = 0, v = 0, w = 0, d;
      if (this.t === 'box') {
        const p = (a < 0 ? -a : a) - e[0], q = (b < 0 ? -b : b) - e[1], s = (c < 0 ? -c : c) - e[2];
        if (p > 0 || q > 0 || s > 0) { const f = p > 0 ? p : 0, g = q > 0 ? q : 0, h = s > 0 ? s : 0; d = Math.sqrt(f * f + g * g + h * h); if (!o) return d; u = (a < 0 ? -f : f) / d; v = (b < 0 ? -g : g) / d; w = (c < 0 ? -h : h) / d; }
        else { d = p > q ? p > s ? p : s : q > s ? q : s; if (!o) return d; if (d === p) u = a < 0 ? -1 : 1; else if (d === q) v = b < 0 ? -1 : 1; else w = c < 0 ? -1 : 1; }
      } else {
        const l = Math.sqrt(a * a + c * c) || 1e-9; if (this.t === 'rod') { const p = l - this.r, q = (b < 0 ? -b : b) - e[1]; if (p > 0 && q > 0) { d = Math.sqrt(p * p + q * q); if (!o) return d; u = a / l * p / d; w = c / l * p / d; v = (b < 0 ? -q : q) / d; } else { d = p > q ? p : q; if (!o) return d; if (p > q) { u = a / l; w = c / l; } else v = b < 0 ? -1 : 1; } }
        else { const p = l - e[0], q = Math.sqrt(p * p + b * b) || 1e-9; d = q - this.r; if (!o) return d; u = a / l * p / q; w = c / l * p / q; v = b / q; }
      }
      o[0] = M[0] * u + M[1] * v + M[2] * w; o[1] = M[3] * u + M[4] * v + M[5] * w; o[2] = M[6] * u + M[7] * v + M[8] * w; return d;
    }
  }

  let IDS = 1;
  class Body3 {
    /* parts: Teile; o: dens (Wasser = 1), mu, bounce, still (steht fest), axis (dreht sich nur um diese Achse), low (Schwerpunkt tiefer) */
    constructor(kind, x, y, z, parts, o = {}) {
      Object.assign(this, { id: IDS++, kind, dens: o.dens || .5, mu: o.mu === undefined ? .5 : o.mu, bounce: o.bounce || 0, still: !!o.still, axis: o.axis || null, ink: o.ink || 0, size: o.size || 1, wet: 0, drag: o.drag || .1, tag: o.tag || 0 });
      this.parts = parts.map(q => new Part(q)); let m = 0; const c = [0, 0, 0]; for (const p of this.parts) { p.m = p.volume() * (p.dens || this.dens); m += p.m; for (let i = 0; i < 3; i++) c[i] += p.p[i] * p.m; } for (let i = 0; i < 3; i++) c[i] /= m; if (o.low) c[1] -= o.low; if (this.axis || o.at) c.fill(0); this.com = c; for (const p of this.parts) p.p = p.p.map((v, i) => v - c[i]);
      // Trägheit aller Teile um den gemeinsamen Schwerpunkt
      const J = [0, 0, 0, 0, 0, 0]; for (const p of this.parts) { const k = p.inertia(), L = p.L || [1, 0, 0, 0, 1, 0, 0, 0, 1], [a, b, d] = p.p, s = a * a + b * b + d * d, q = (i, j) => (L[i * 3] * k[0] * L[j * 3] + L[i * 3 + 1] * k[1] * L[j * 3 + 1] + L[i * 3 + 2] * k[2] * L[j * 3 + 2]) * p.m; J[0] += q(0, 0) + p.m * (s - a * a); J[1] += q(0, 1) - p.m * a * b; J[2] += q(0, 2) - p.m * a * d; J[3] += q(1, 1) + p.m * (s - b * b); J[4] += q(1, 2) - p.m * b * d; J[5] += q(2, 2) + p.m * (s - d * d); }
      const [a, b, d, e, f, g] = J, det = a * (e * g - f * f) - b * (b * g - f * d) + d * (b * f - e * d); this.J0 = [(e * g - f * f) / det, (d * f - b * g) / det, (b * f - d * e) / det, (a * g - d * d) / det, (b * d - a * f) / det, (a * e - b * b) / det];
      this.m = m; this.im = this.still || this.axis ? 0 : 1 / m; if (this.axis) { const [p, q, r] = this.axis, k = a * p * p + e * q * q + g * r * r + 2 * (b * p * q + d * p * r + f * q * r); this.J0 = [p * p / k, p * q / k, p * r / k, q * q / k, q * r / k, r * r / k]; } if (this.still) this.J0.fill(0);
      this.far = Math.max(...this.parts.map(p => Math.hypot(...p.p) + p.far)); this.R = new Float64Array(9); this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.I = [0, 0, 0, 0, 0, 0]; this.v0 = [0, 0, 0]; this.w0 = [0, 0, 0]; this.dp = [0, 0, 0]; this.dq = [0, 0, 0];
      if (o.turn) this.face(turnOf(...o.turn)); this.x = x; this.y = y; this.z = z; this.place(); const s = this.R; if (!o.at) { this.x += s[0] * c[0] + s[1] * c[1] + s[2] * c[2]; this.y += s[3] * c[0] + s[4] * c[1] + s[5] * c[2]; this.z += s[6] * c[0] + s[7] * c[1] + s[8] * c[2]; this.place(); }
    }
    face(M) { const t = M[0] + M[4] + M[8], q = this.q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q[3] = s / 4; q[0] = (M[7] - M[5]) / s; q[1] = (M[2] - M[6]) / s; q[2] = (M[3] - M[1]) / s; } else { const i = M[0] > M[4] && M[0] > M[8] ? 0 : M[4] > M[8] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + M[i * 4] - M[j * 4] - M[k * 4]) * 2; q[i] = s / 4; q[3] = (M[k * 3 + j] - M[j * 3 + k]) / s; q[j] = (M[j * 3 + i] + M[i * 3 + j]) / s; q[k] = (M[k * 3 + i] + M[i * 3 + k]) / s; } }
    place() {                                             // Drehung und Lage für alle Teile ausrechnen
      const [a, b, c, d] = this.q, R = this.R; R[0] = 1 - 2 * (b * b + c * c); R[1] = 2 * (a * b - c * d); R[2] = 2 * (a * c + b * d); R[3] = 2 * (a * b + c * d); R[4] = 1 - 2 * (a * a + c * c); R[5] = 2 * (b * c - a * d); R[6] = 2 * (a * c - b * d); R[7] = 2 * (b * c + a * d); R[8] = 1 - 2 * (a * a + b * b);
      for (const p of this.parts) { const [u, v, w] = p.p; p.X = this.x + R[0] * u + R[1] * v + R[2] * w; p.Y = this.y + R[3] * u + R[4] * v + R[5] * w; p.Z = this.z + R[6] * u + R[7] * v + R[8] * w; if (p.L) mul3(R, p.L, p.M); else p.M.set(R); } this.heft();
    }
    heft() { const R = this.R, J = this.J0, I = this.I, q = (i, a) => R[i * 3] * J[[0, 1, 2][a]] + R[i * 3 + 1] * J[[1, 3, 4][a]] + R[i * 3 + 2] * J[[2, 4, 5][a]]; if (this.axis) { for (let i = 0; i < 6; i++) I[i] = J[i]; return; } const x0 = q(0, 0), x1 = q(0, 1), x2 = q(0, 2), y0 = q(1, 0), y1 = q(1, 1), y2 = q(1, 2), z0 = q(2, 0), z1 = q(2, 1), z2 = q(2, 2); I[0] = x0 * R[0] + x1 * R[1] + x2 * R[2]; I[1] = x0 * R[3] + x1 * R[4] + x2 * R[5]; I[2] = x0 * R[6] + x1 * R[7] + x2 * R[8]; I[3] = y0 * R[3] + y1 * R[4] + y2 * R[5]; I[4] = y0 * R[6] + y1 * R[7] + y2 * R[8]; I[5] = z0 * R[6] + z1 * R[7] + z2 * R[8]; }
    gap(x, y, z, o) { const P = this.parts, n = P.length; if (n === 1) return P[0].gap(x, y, z, o); let best = 1e9, w = P[0]; for (let i = 0; i < n; i++) { const p = P[i], a = x - p.X, b = y - p.Y, c = z - p.Z, k = best + p.far; if (k > 0 && a * a + b * b + c * c >= k * k) continue; const d = p.gap(x, y, z, null); if (d < best) { best = d; w = p; } } if (o) w.gap(x, y, z, o); return best; }
    /* Kleinster Kasten entlang der Achsen: [x0, x1, y0, y1, z0, z1] */
    room() { const o = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const p of this.parts) for (let i = 0; i < 3; i++) { const M = p.M, e = p.e, m = M[i * 3 + 1], c = i === 0 ? p.X : i === 1 ? p.Y : p.Z, s = Math.sqrt(Math.max(0, 1 - m * m)), d = p.t === 'ball' ? p.r : p.t === 'box' ? Math.abs(M[i * 3]) * e[0] + Math.abs(m) * e[1] + Math.abs(M[i * 3 + 2]) * e[2] : p.t === 'rod' ? Math.abs(m) * e[1] + s * p.r : s * e[0] + p.r; if (c - d < o[i * 2]) o[i * 2] = c - d; if (c + d > o[i * 2 + 1]) o[i * 2 + 1] = c + d; } return o; }
    span() { let lo = 1e9, hi = -1e9; for (const p of this.parts) { const M = p.M, e = p.e, d = p.t === 'ball' ? p.r : p.t === 'box' ? Math.abs(M[3]) * e[0] + Math.abs(M[4]) * e[1] + Math.abs(M[5]) * e[2] : p.t === 'rod' ? Math.abs(M[4]) * e[1] + Math.sqrt(Math.max(0, 1 - M[4] * M[4])) * p.r : Math.sqrt(Math.max(0, 1 - M[4] * M[4])) * e[0] + p.r; if (p.Y - d < lo) lo = p.Y - d; if (p.Y + d > hi) hi = p.Y + d; } return [lo, hi]; }      // tiefster und höchster Punkt
    toLocal(x, y, z) { const R = this.R; x -= this.x; y -= this.y; z -= this.z; return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z]; }
    toWorld(a, b, c) { const R = this.R; return [this.x + R[0] * a + R[1] * b + R[2] * c, this.y + R[3] * a + R[4] * b + R[5] * c, this.z + R[6] * a + R[7] * b + R[8] * c]; }
    push(rx, ry, rz, x, y, z) { const v = this.v, w = this.w, I = this.I, k = this.im, a = ry * z - rz * y, b = rz * x - rx * z, c = rx * y - ry * x; v[0] += x * k; v[1] += y * k; v[2] += z * k; w[0] += I[0] * a + I[1] * b + I[2] * c; w[1] += I[1] * a + I[3] * b + I[4] * c; w[2] += I[2] * a + I[4] * b + I[5] * c; }      // Stoß an einem Punkt, r vom Schwerpunkt aus
    heavy(rx, ry, rz, x, y, z) { const I = this.I, a = ry * z - rz * y, b = rz * x - rx * z, c = rx * y - ry * x; return this.im + (I[0] * a + I[1] * b + I[2] * c) * a + (I[1] * a + I[3] * b + I[4] * c) * b + (I[2] * a + I[4] * b + I[5] * c) * c; }      // wie leicht er dort in diese Richtung nachgibt
  }

  class Crew3 {
    constructor(W, H, D) { Object.assign(this, { W, H, D, rim: H, side: 1, yard: 60, list: [], cons: [], ropes: [], hands: [], old: new Map(), SUB: 6, VMAX: 110, G: 98, gx: 0, gz: 0, hits: [], time: 0 }); this.ground = new Body3('boden', 0, 0, 0, [{ t: 'box', e: [1, 1, 1] }], { still: true, mu: .6 }); this.glass(); }
    glass() {                                             // vier Scheiben; wer drinnen ist, sieht sie als endlose Wand
      const { W, D, rim: h, side: s } = this, w = (x, z, a, b) => new Body3('glas', x, h / 2, z, [{ t: 'box', e: [a, h / 2, b] }], { still: true, mu: .15 }); this.panes = [w(-s / 2, D / 2, s / 2, D / 2 + s), w(W + s / 2, D / 2, s / 2, D / 2 + s), w(W / 2, -s / 2, W / 2 + s, s / 2), w(W / 2, D + s / 2, W / 2 + s, s / 2)];
      const plane = (nx, ny, nz, d) => ({ gap: (x, y, z, o) => { if (o) { o[0] = nx; o[1] = ny; o[2] = nz; } return nx * x + ny * y + nz * z - d; } }), Y = this.yard; this.floor = plane(0, 1, 0, 0); this.inner = [plane(1, 0, 0, 0), plane(-1, 0, 0, -W), plane(0, 0, 1, 0), plane(0, 0, -1, -D)]; this.outer = [plane(1, 0, 0, -Y), plane(-1, 0, 0, -W - Y), plane(0, 0, 1, -Y), plane(0, 0, -1, -D - Y)];
    }
    add(b) { this.list.push(b); return b; }
    remove(b) { this.list = this.list.filter(q => q !== b); this.ropes = this.ropes.filter(q => q.b !== b && q.a !== b); this.hands = this.hands.filter(q => q.b !== b); }
    rope(a, p, b, q, len) { const r = { a, p, b, q, len: len || 0, f: 0 }; if (!len) { const u = a ? a.toWorld(...p) : p, v = b.toWorld(...q); r.len = Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]); } this.ropes.push(r); return r; }      // a leer: am festen Punkt p angebunden
    hold(b, x, y, z) { const h = { b, q: b.toLocal(x, y, z), to: [x, y, z] }; this.hands.push(h); return h; }

    /* ---- Berührungen suchen ---- */
    touch(a, b, nx, ny, nz, px, py, pz, sep) {           // n zeigt von a nach b
      const c = { a, b, nx, ny, nz, px, py, pz, sep, pn: 0, p1: 0, p2: 0, top: 0 }; this.cons.push(c); return c;
    }
    probe(b, P, a, S, m) {                                // Teil P von Körper b gegen etwas mit Abstand S (Körper a)
      const see = (x, y, z, r) => { const d = S.gap(x, y, z, O) - r; if (d < m) this.touch(a, b, O[0], O[1], O[2], x - O[0] * (r + d * .5), y - O[1] * (r + d * .5), z - O[2] * (r + d * .5), d); }, M = P.M, e = P.e;
      if (P.t === 'ball') return see(P.X, P.Y, P.Z, P.r);
      if (P.t === 'box') { for (let i = 0; i < 8; i++) { const u = i & 1 ? e[0] : -e[0], v = i & 2 ? e[1] : -e[1], w = i & 4 ? e[2] : -e[2]; see(P.X + M[0] * u + M[1] * v + M[2] * w, P.Y + M[3] * u + M[4] * v + M[5] * w, P.Z + M[6] * u + M[7] * v + M[8] * w, 0); } return; }
      if (P.t === 'ring') { for (let i = 0; i < 14; i++) { const t = i / 14 * 6.28319, u = Math.cos(t) * e[0], w = Math.sin(t) * e[0]; see(P.X + M[0] * u + M[2] * w, P.Y + M[3] * u + M[5] * w, P.Z + M[6] * u + M[8] * w, P.r); } return; }
      // Walze: entlang der Achse und, wenn sie steht, der Rand
      const ax = M[1], ay = M[4], az = M[7]; for (let i = -2; i <= 2; i++) {
        const x = P.X + ax * e[1] * i / 2, y = P.Y + ay * e[1] * i / 2, z = P.Z + az * e[1] * i / 2; if (S.gap(x, y, z, O2) > P.r + P.e[1] + m) continue; const [nx, ny, nz] = O2, k = nx * ax + ny * ay + nz * az; let ux = nx - ax * k, uy = ny - ay * k, uz = nz - az * k; const l = Math.hypot(ux, uy, uz), end = (i === 2 || i === -2) && k * i < 0 && Math.abs(k) > .6; if (l > .05) { ux /= l; uy /= l; uz /= l; } else { ux = M[0]; uy = M[3]; uz = M[6]; }
        if (l > .05 || end) see(x - ux * P.r, y - uy * P.r, z - uz * P.r, 0); if (end) { const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux; for (const [f, g] of [[1, 0], [0, 1], [0, -1]]) see(x + (ux * f + vx * g) * P.r, y + (uy * f + vy * g) * P.r, z + (uz * f + vz * g) * P.r, 0); }
      }
    }
    parts(a, P, b, Q, m) {                                // zwei Teile gegeneinander
      const dx = Q.X - P.X, dy = Q.Y - P.Y, dz = Q.Z - P.Z, f = P.far + Q.far + m; if (dx * dx + dy * dy + dz * dz > f * f) return; if (P.t === 'box' && Q.t === 'box') return this.boxes(a, P, b, Q, m);
      if (P.t === 'ball') return this.probe(a, P, b, Q, m); if (Q.t === 'ball') return this.probe(b, Q, a, P, m); if (P.t === 'ring') return this.probe(a, P, b, Q, m); if (Q.t === 'ring') return this.probe(b, Q, a, P, m); this.probe(a, P, b, Q, m); this.probe(b, Q, a, P, m);
    }
    boxes(a, P, b, Q, m) {                                // zwei Quader: die Richtung, in der sie sich am wenigsten durchdringen
      const A = P.M, B = Q.M, ea = P.e, eb = Q.e, dx = Q.X - P.X, dy = Q.Y - P.Y, dz = Q.Z - P.Z; let best = -1e9, bx = 0, by = 0, bz = 0, code = -1;
      const test = (x, y, z, c) => {
        const l = Math.hypot(x, y, z); if (l < 1e-3) return true; x /= l; y /= l; z /= l; const d = dx * x + dy * y + dz * z, r = ea[0] * Math.abs(A[0] * x + A[3] * y + A[6] * z) + ea[1] * Math.abs(A[1] * x + A[4] * y + A[7] * z) + ea[2] * Math.abs(A[2] * x + A[5] * y + A[8] * z) + eb[0] * Math.abs(B[0] * x + B[3] * y + B[6] * z) + eb[1] * Math.abs(B[1] * x + B[4] * y + B[7] * z) + eb[2] * Math.abs(B[2] * x + B[5] * y + B[8] * z), s = Math.abs(d) - r;
        if (s > m) return false; if (s > best + (c > 5 ? .06 : c > 2 ? .004 : 0)) { best = s; code = c; const k = d < 0 ? -1 : 1; bx = x * k; by = y * k; bz = z * k; } return true;
      };
      for (let i = 0; i < 3; i++) if (!test(A[i], A[3 + i], A[6 + i], i)) return; for (let i = 0; i < 3; i++) if (!test(B[i], B[3 + i], B[6 + i], 3 + i)) return;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const ax = A[i], ay = A[3 + i], az = A[6 + i], cx = B[j], cy = B[3 + j], cz = B[6 + j]; if (!test(ay * cz - az * cy, az * cx - ax * cz, ax * cy - ay * cx, 6 + i * 3 + j)) return; }
      if (code > 5) {                                     // Kante auf Kante
        const i = (code - 6) / 3 | 0, j = (code - 6) % 3, end = (S, M, e, k, s) => { const p = [S.X, S.Y, S.Z]; for (let q = 0; q < 3; q++) if (q !== k) { const t = (M[q] * bx + M[3 + q] * by + M[6 + q] * bz) * s > 0 ? e[q] : -e[q]; p[0] += M[q] * t; p[1] += M[3 + q] * t; p[2] += M[6 + q] * t; } return p; }, p = end(P, A, ea, i, 1), q = end(Q, B, eb, j, -1);
        const ux = A[i], uy = A[3 + i], uz = A[6 + i], vx = B[j], vy = B[3 + j], vz = B[6 + j], rx = q[0] - p[0], ry = q[1] - p[1], rz = q[2] - p[2], c = ux * vx + uy * vy + uz * vz, d1 = rx * ux + ry * uy + rz * uz, d2 = rx * vx + ry * vy + rz * vz, k = 1 - c * c, s = k > 1e-5 ? clamp((d1 - c * d2) / k, -ea[i], ea[i]) : 0, t = k > 1e-5 ? clamp((c * d1 - d2) / k, -eb[j], eb[j]) : 0;
        this.touch(a, b, bx, by, bz, (p[0] + ux * s + q[0] + vx * t) / 2, (p[1] + uy * s + q[1] + vy * t) / 2, (p[2] + uz * s + q[2] + vz * t) / 2, best); return;
      }
      // Fläche: die gegenüberliegende Fläche auf den Rand zuschneiden
      const flip = code > 2, R = flip ? Q : P, S = flip ? P : Q, M = R.M, N = S.M, er = R.e, es = S.e, i = code % 3, sg = flip ? -1 : 1, nx = bx * sg, ny = by * sg, nz = bz * sg; let k = 0, top = 2; for (let j = 0; j < 3; j++) { const d = N[j] * nx + N[3 + j] * ny + N[6 + j] * nz; for (const s of [1, -1]) if (d * s < top) { top = d * s; k = j + (s < 0 ? 3 : 0); } }
      const kk = k % 3, ks = k > 2 ? -1 : 1, u = (kk + 1) % 3, w = (kk + 2) % 3, C = [S.X + N[kk] * es[kk] * ks, S.Y + N[3 + kk] * es[kk] * ks, S.Z + N[6 + kk] * es[kk] * ks]; let poly = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([f, g]) => [C[0] + N[u] * es[u] * f + N[w] * es[w] * g, C[1] + N[3 + u] * es[u] * f + N[3 + w] * es[w] * g, C[2] + N[6 + u] * es[u] * f + N[6 + w] * es[w] * g]);
      for (let j = 0; j < 3; j++) if (j !== i) for (const s of [1, -1]) { const ax = M[j] * s, ay = M[3 + j] * s, az = M[6 + j] * s, d = R.X * ax + R.Y * ay + R.Z * az + er[j], out = []; for (let q = 0; q < poly.length; q++) { const p = poly[q], n = poly[(q + 1) % poly.length], g = p[0] * ax + p[1] * ay + p[2] * az - d, h = n[0] * ax + n[1] * ay + n[2] * az - d; if (g <= 0) out.push(p); if (g < 0 !== h < 0 && g !== h) { const t = g / (g - h); if (t > 0 && t < 1) out.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t, p[2] + (n[2] - p[2]) * t]); } } poly = out; if (!poly.length) return; }
      const base = R.X * nx + R.Y * ny + R.Z * nz + er[i]; let pts = []; for (const p of poly) { const s = p[0] * nx + p[1] * ny + p[2] * nz - base; if (s < m) pts.push([p[0] - nx * s / 2, p[1] - ny * s / 2, p[2] - nz * s / 2, s]); }
      if (pts.length > 4) {                               // vier reichen: die tiefste, die fernste davon und die beiden äußersten links und rechts
        const p0 = pts.reduce((q, p) => p[3] < q[3] ? p : q), far = p => (p[0] - p0[0]) ** 2 + (p[1] - p0[1]) ** 2 + (p[2] - p0[2]) ** 2, p1 = pts.reduce((q, p) => far(p) > far(q) ? p : q), ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], cx = uy * nz - uz * ny, cy = uz * nx - ux * nz, cz = ux * ny - uy * nx, off = p => (p[0] - p0[0]) * cx + (p[1] - p0[1]) * cy + (p[2] - p0[2]) * cz; pts = [...new Set([p0, p1, pts.reduce((q, p) => off(p) > off(q) ? p : q), pts.reduce((q, p) => off(p) < off(q) ? p : q)])];
      }
      for (const p of pts) this.touch(a, b, bx, by, bz, p[0], p[1], p[2], p[3]);
    }
    find(dt) {
      const L = this.list, last = this.cons; this.cons = []; const { W, D, rim } = this, at = this.at || (this.at = new Map()); at.clear();
      const meet = (a, b, S, m) => { const from = this.cons.length; if (S) for (const P of b.parts) this.probe(b, P, a, S, m); else for (const P of a.parts) for (const Q of b.parts) this.parts(a, P, b, Q, m); if (this.cons.length === from) return; const key = a.id * 65536 + b.id + (S ? S.no * .1 : 0); const now = this.cons.slice(from); at.set(key, now); const was = this.old.get(key); if (was) for (const c of now) { let k = null, d = .35; for (const o of was) { const e = Math.abs(o.px - c.px) + Math.abs(o.py - c.py) + Math.abs(o.pz - c.pz); if (e < d && o.nx * c.nx + o.ny * c.ny + o.nz * c.nz > .9) { d = e; k = o; } } if (k) { c.pn = k.pn; const x = k.t1x * k.p1 + k.t2x * k.p2, y = k.t1y * k.p1 + k.t2y * k.p2, z = k.t1z * k.p1 + k.t2z * k.p2; c.fx = x; c.fy = y; c.fz = z; k.pn = 0; } } };
      this.floor.no = 1; this.inner.forEach((p, i) => { p.no = 2 + i; }); this.outer.forEach((p, i) => { p.no = 6 + i; });
      for (const b of L) { if (b.still || b.axis) continue; const v = Math.hypot(...b.v), m = .12 + v * dt * 1.2, g = this.ground, f = b.far + m; if (b.y < f) meet(g, b, this.floor, m);
        const inside = b.x > 0 && b.x < W && b.z > 0 && b.z < D; b.inside = inside && b.y < rim; if (inside && b.y + b.far * .6 < rim) { if (b.x < f) meet(g, b, this.inner[0], m); if (W - b.x < f) meet(g, b, this.inner[1], m); if (b.z < f) meet(g, b, this.inner[2], m); if (D - b.z < f) meet(g, b, this.inner[3], m); }
        else { if (b.y - f < rim) for (const p of this.panes) { const q = p.parts[0]; if (q.gap(b.x, b.y, b.z, null) < f) meet(p, b, null, m); } if (!inside) { const Y = this.yard; if (b.x + Y < f) meet(g, b, this.outer[0], m); if (W + Y - b.x < f) meet(g, b, this.outer[1], m); if (b.z + Y < f) meet(g, b, this.outer[2], m); if (D + Y - b.z < f) meet(g, b, this.outer[3], m); } }
      }
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (!a.im && !b.im) continue; const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, m = .12 + (Math.hypot(...a.v) + Math.hypot(...b.v)) * dt * 1.2, f = a.far + b.far + m; if (x * x + y * y + z * z < f * f) meet(a, b, null, m); }
      const t = this.old; this.old = at; this.at = t; return last;
    }

    /* ---- Bewegen ---- */
    static soft(hz, z, h) { const w = 2 * Math.PI * hz, a1 = 2 * z + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2); return { rate: w / a1, mass: a2 * a3, keep: a3 }; }
    kick(dt) { for (const b of this.list) { for (let i = 0; i < 3; i++) { b.v0[i] = b.v[i]; b.w0[i] = b.w[i]; } if (b.im) { b.v[0] += this.gx * dt; b.v[1] -= this.G * dt; b.v[2] += this.gz * dt; } } }      // Schwerkraft vorab, damit das Wasser dagegenhält
    step(dt) {
      const L = this.list, n = this.SUB, h = dt / n; this.time += dt; if (!L.length) return; this.find(dt); const C = this.cons, soft = Crew3.soft(Math.min(60, .25 / h), 10, h), firm = Crew3.soft(Math.min(120, .25 / h), 10, h);
      for (const b of L) { for (let i = 0; i < 3; i++) { b.dp[i] = b.dq[i] = 0; const v = b.v[i] - b.v0[i], w = b.w[i] - b.w0[i]; b.v[i] = b.v0[i]; b.w[i] = b.w0[i]; b.v0[i] = v / n; b.w0[i] = w / n; } }      // was Schwerkraft und Wasser wollen, kommt auf alle kleinen Schritte verteilt
      for (const c of C) {
        const { a, b, nx, ny, nz } = c; c.ax = c.px - a.x; c.ay = c.py - a.y; c.az = c.pz - a.z; c.bx = c.px - b.x; c.by = c.py - b.y; c.bz = c.pz - b.z; if (a === this.ground) c.ax = c.ay = c.az = 0; const k = Math.abs(nx) < .6; let tx = k ? 0 : nz, ty = k ? -nz : 0, tz = k ? ny : -nx; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const ux = ny * tz - nz * ty, uy = nz * tx - nx * tz, uz = nx * ty - ny * tx; c.t1x = tx; c.t1y = ty; c.t1z = tz; c.t2x = ux; c.t2y = uy; c.t2z = uz;
        const e = (x, y, z) => 1 / Math.max(1e-9, a.heavy(c.ax, c.ay, c.az, x, y, z) + b.heavy(c.bx, c.by, c.bz, x, y, z)); c.mn = e(nx, ny, nz); c.m1 = e(tx, ty, tz); c.m2 = e(ux, uy, uz); if (c.fx !== undefined) { c.p1 = c.fx * tx + c.fy * ty + c.fz * tz; c.p2 = c.fx * ux + c.fy * uy + c.fz * uz; } c.mu = Math.sqrt(a.mu * b.mu); c.e = Math.max(a.bounce, b.bounce); c.firm = !a.im || !b.im; c.v0 = this.speed(c, nx, ny, nz);
      }
      for (const j of this.ropes) { const u = j.a ? j.a.toWorld(...j.p) : j.p, v = j.b.toWorld(...j.q); j.rb = [v[0] - j.b.x, v[1] - j.b.y, v[2] - j.b.z]; j.ra = j.a ? [u[0] - j.a.x, u[1] - j.a.y, u[2] - j.a.z] : null; }
      for (let s = 0; s < n; s++) {
        for (const b of L) { const v = b.v, w = b.w; for (let i = 0; i < 3; i++) { v[i] += b.v0[i]; w[i] += b.w0[i]; } const q = Math.hypot(v[0], v[1], v[2]); if (q > this.VMAX) for (let i = 0; i < 3; i++) v[i] *= this.VMAX / q; const o = Math.hypot(w[0], w[1], w[2]), k = Math.max(0, 1 - (b.drag + b.wet * 1.1) * h) * (o > 32 ? 32 / o : 1); if (!b.still) for (let i = 0; i < 3; i++) w[i] *= k; }
        for (const c of C) { const x = c.nx * c.pn + c.t1x * c.p1 + c.t2x * c.p2, y = c.ny * c.pn + c.t1y * c.p1 + c.t2y * c.p2, z = c.nz * c.pn + c.t1z * c.p1 + c.t2z * c.p2; if (x || y || z) { c.a.push(c.ax, c.ay, c.az, -x, -y, -z); c.b.push(c.bx, c.by, c.bz, x, y, z); } }
        this.pull(h); this.press(h, soft, firm, true);
        for (const b of L) { const v = b.v, w = b.w, q = b.q; if (b.still && !v[0] && !v[1] && !v[2]) continue; if (!b.axis) { b.x += v[0] * h; b.y += v[1] * h; b.z += v[2] * h; for (let i = 0; i < 3; i++) b.dp[i] += v[i] * h; } else v.fill(0); for (let i = 0; i < 3; i++) b.dq[i] += w[i] * h; const [x, y, z, o] = q, a = w[0] * h / 2, d = w[1] * h / 2, e = w[2] * h / 2; q[0] = x + a * o + d * z - e * y; q[1] = y + d * o + e * x - a * z; q[2] = z + e * o + a * y - d * x; q[3] = o - a * x - d * y - e * z; const l = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= l; }
        this.press(h, soft, firm, false);
      }
      for (const c of C) if (c.e && c.v0 < -6 && c.top > 0) { const v = this.speed(c, c.nx, c.ny, c.nz), p = Math.max(-c.pn, -c.mn * (v + c.e * c.v0)); c.pn += p; c.a.push(c.ax, c.ay, c.az, -c.nx * p, -c.ny * p, -c.nz * p); c.b.push(c.bx, c.by, c.bz, c.nx * p, c.ny * p, c.nz * p); }      // zurückspringen
      this.hits.length = 0; for (const c of C) if (c.v0 < -14 && c.top > 0 && this.hits.length < 6) this.hits.push([c.px, c.py, c.pz, -c.v0, c.b.kind]); for (const b of L) b.place();
    }
    speed(c, x, y, z) { const v = c.a.v, w = c.a.w, V = c.b.v, W = c.b.w; return (V[0] + W[1] * c.bz - W[2] * c.by - v[0] - w[1] * c.az + w[2] * c.ay) * x + (V[1] + W[2] * c.bx - W[0] * c.bz - v[1] - w[2] * c.ax + w[0] * c.az) * y + (V[2] + W[0] * c.by - W[1] * c.bx - v[2] - w[0] * c.ay + w[1] * c.ax) * z; }
    press(h, soft, firm, push) {
      for (const c of this.cons) {
        const { a, b, nx, ny, nz } = c, A = a.dp, Q = a.dq, B = b.dp, P = b.dq, s = c.sep + (B[0] + P[1] * c.bz - P[2] * c.by - A[0] - Q[1] * c.az + Q[2] * c.ay) * nx + (B[1] + P[2] * c.bx - P[0] * c.bz - A[1] - Q[2] * c.ax + Q[0] * c.az) * ny + (B[2] + P[0] * c.by - P[1] * c.bx - A[2] - Q[0] * c.ay + Q[1] * c.ax) * nz;
        // Reibung zuerst, dann der Druck: der Druck ist wichtiger
        { const l = c.mu * c.pn; let p1 = c.p1 - this.speed(c, c.t1x, c.t1y, c.t1z) * c.m1, p2 = c.p2 - this.speed(c, c.t2x, c.t2y, c.t2z) * c.m2; const m = Math.hypot(p1, p2); if (m > l) { const k = m > 0 ? l / m : 0; p1 *= k; p2 *= k; } const d1 = p1 - c.p1, d2 = p2 - c.p2; c.p1 = p1; c.p2 = p2; if (d1 || d2) { const x = c.t1x * d1 + c.t2x * d2, y = c.t1y * d1 + c.t2y * d2, z = c.t1z * d1 + c.t2z * d2; a.push(c.ax, c.ay, c.az, -x, -y, -z); b.push(c.bx, c.by, c.bz, x, y, z); } }
        let bias = 0, mass = 1, keep = 0; if (s > 0) bias = s / h; else if (push) { const k = c.firm ? firm : soft; bias = Math.max(k.rate * (s + .02 > 0 ? 0 : s + .02), -26); mass = k.mass; keep = k.keep; }
        const v = this.speed(c, nx, ny, nz); let p = -c.mn * mass * (v + bias) - keep * c.pn; const now = Math.max(0, c.pn + p); p = now - c.pn; c.pn = now; if (now > c.top) c.top = now; if (p) { a.push(c.ax, c.ay, c.az, -nx * p, -ny * p, -nz * p); b.push(c.bx, c.by, c.bz, nx * p, ny * p, nz * p); }
      }
    }
    pull(h) {                                             // Seile und Hände
      for (const j of this.ropes) {
        const { a, b, rb, ra } = j, f = (B, r, i) => B.dq[(i + 1) % 3] * r[(i + 2) % 3] - B.dq[(i + 2) % 3] * r[(i + 1) % 3], v = [b.x + rb[0] + f(b, rb, 0), b.y + rb[1] + f(b, rb, 1), b.z + rb[2] + f(b, rb, 2)], u = a ? [a.x + ra[0] + f(a, ra, 0), a.y + ra[1] + f(a, ra, 1), a.z + ra[2] + f(a, ra, 2)] : j.p, x = v[0] - u[0], y = v[1] - u[1], z = v[2] - u[2], l = Math.hypot(x, y, z) || 1, nx = x / l, ny = y / l, nz = z / l, s = j.len - l;
        const V = b.v, W = b.w; let k = b.heavy(...rb, nx, ny, nz), d = (V[0] + W[1] * rb[2] - W[2] * rb[1]) * nx + (V[1] + W[2] * rb[0] - W[0] * rb[2]) * ny + (V[2] + W[0] * rb[1] - W[1] * rb[0]) * nz; if (a) { const q = a.v, w = a.w; k += a.heavy(...ra, nx, ny, nz); d -= (q[0] + w[1] * ra[2] - w[2] * ra[1]) * nx + (q[1] + w[2] * ra[0] - w[0] * ra[2]) * ny + (q[2] + w[0] * ra[1] - w[1] * ra[0]) * nz; } if (k < 1e-9) continue;
        const want = s > 0 ? s / h : Math.max(s * .2 / h, -40), p = Math.min(0, -(d - want) / k); j.f = p / h; if (p) { b.push(...rb, nx * p, ny * p, nz * p); if (a) a.push(...ra, -nx * p, -ny * p, -nz * p); }
      }
      for (const j of this.hands) {
        const b = j.b, [px, py, pz] = this.point(b, j.q), rx = px - b.x, ry = py - b.y, rz = pz - b.z, V = b.v, W = b.w, vx = V[0] + W[1] * rz - W[2] * ry, vy = V[1] + W[2] * rx - W[0] * rz, vz = V[2] + W[0] * ry - W[1] * rx; let wx = (j.to[0] - px) * 11, wy = (j.to[1] - py) * 11, wz = (j.to[2] - pz) * 11; const q = Math.hypot(wx, wy, wz); if (q > 90) { wx *= 90 / q; wy *= 90 / q; wz *= 90 / q; }
        const ex = wx - vx, ey = wy - vy, ez = wz - vz, l = Math.hypot(ex, ey, ez); if (l < 1e-5) continue; const k = b.heavy(rx, ry, rz, ex / l, ey / l, ez / l); if (k < 1e-9) continue; let p = l / k * Math.min(1, h * 60); const top = b.m * 900 * h; if (b.im && p > top) p = top; b.push(rx, ry, rz, ex / l * p, ey / l * p, ez / l * p); const c = 1 - Math.min(.9, 4 * h); if (b.im) for (let i = 0; i < 3; i++) W[i] *= c;
      }
    }
    point(b, q) { const [x, y, z, w] = b.q, [a, c, d] = q, tx = 2 * (y * d - z * c), ty = 2 * (z * a - x * d), tz = 2 * (x * c - y * a); return [b.x + a + w * tx + y * tz - z * ty, b.y + c + w * ty + z * tx - x * tz, b.z + d + w * tz + x * ty - y * tx]; }      // Punkt am Körper mit der neuesten Drehung
  }
  return { Crew3, Body3, turnOf };
}
