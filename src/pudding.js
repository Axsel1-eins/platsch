/* =====================================================================
   WACKELPUDDING  –  weiche Körper aus denselben Teilchen wie das Wasser
   Jedes Teilchen merkt sich seinen Platz in der Form (qx, qy). In jedem
   Schritt wird gesucht, wie die Form gerade liegt und gedreht ist, und jedes
   Teilchen wird sanft an seinen Platz gezogen. Auftrieb, Druck, Stöße und
   Gewicht muss hier niemand rechnen, das macht der Tank wie für Wasser.
   Wird er zu heiß oder fehlt zu viel, wird Saft daraus.
   ===================================================================== */
const MOLDS = {                                           // Formen, etwa 1 breit und hoch, y nach unten
  pudding: () => Mold.even(Mold.cut([[-.3, -.4], [.3, -.4], [.5, .38], [-.5, .38]], 3)),
  stern: () => Mold.even(Mold.cut(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? .31 : .6; return [Math.sin(a) * r, -Math.cos(a) * r]; }), 2)),
  baer: () => { const B = [[0, -.33, .27], [-.22, -.53, .11], [.22, -.53, .11], [0, .12, .31], [-.34, .0, .12], [.34, .0, .12], [-.2, .45, .16], [.2, .45, .16]], f = (x, y) => { let s = 0; for (const [a, b, r] of B) s += Math.exp(-14 * (Math.hypot(x - a, y - b) - r)); return -Math.log(s) / 14; }; return Mold.even(Array.from({ length: 150 }, (_, i) => { const a = i / 150 * Math.PI * 2, x = Math.sin(a), y = -Math.cos(a); let r = .85; while (r > .05 && f(x * r, y * r) > 0) r -= .008; return [x * r, y * r]; })); }
};
const Mold = {
  cut(p, turns) { for (; turns--;) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[lerp(a[0], b[0], .25), lerp(a[1], b[1], .25)], [lerp(a[0], b[0], .75), lerp(a[1], b[1], .75)]]; }); return p; },      // Ecken abrunden
  even(p, n = 56) { const far = [0]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; far.push(far[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }); return Array.from({ length: n }, (_, k) => { const want = far[p.length] * k / n; let i = 0; while (far[i + 1] < want) i++; const a = p[i], b = p[(i + 1) % p.length], t = (want - far[i]) / (far[i + 1] - far[i] || 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }); },      // Punkte mit gleichem Abstand
  inside(p, x, y) { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; },
  shapes: {}, get(k) { return this.shapes[k] || (this.shapes[k] = MOLDS[k]()); }
};
const JELLOS = [['#ff3355', 2], ['#4fd13c', 1], ['#ffc21a', 0], ['#ff7ac8', 2], ['#3aa8ff', 1]];

Object.assign(Tank.prototype, {
  jells: [], tug: null, BOB: -.13, WOB: 2100, LOOSE: .3, STEADY: 2.6, GLUE: 45, MELT: 58,      // BOB: leichter als Wasser; WOB: so fest zieht die Form; LOOSE: so weit darf sie sich im Ganzen verbiegen; STEADY: wie schnell das Wackeln nachlässt; GLUE: Reibung an Festem; ab MELT Grad schmilzt er

  /* einen Pudding hineinsetzen: kind ist die Form, k seine Größe in Bildpunkten */
  jello(kind, x, y, k, hue = this.jells.length) {
    if (!Object.prototype.hasOwnProperty.call(this, 'jells')) this.jells = []; const s = this.s, out = Mold.get(kind).map(p => [p[0] * k, p[1] * k]), tight = out.map(p => { const l = Math.hypot(p[0], p[1]) || 1, m = Math.max(0, l - s * .42) / l; return [p[0] * m, p[1] * m]; }), id = this.jells.reduce((a, g) => Math.max(a, g.id), 0) + 1, css = JELLOS[hue % JELLOS.length][0], p = paintOf(css);
    x = clamp(x, this.X + k * .52, this.X + this.w - k * .52); y = clamp(y, this.Y + k * .62, this.Y + this.h - k * .5);
    for (let i = 0; i < this.n; i++) if (!this.gel[i] && Mold.inside(out, this.x[i] - x, this.y[i] - y)) { this.y[i] = Math.max(this.Y + 2, Math.min(this.surface(this.x[i]), y - k * .5) - rand(.3, 1.4) * s); this.vx[i] = this.vy[i] = 0; }      // was hier war, weicht nach oben aus
    const g = { id, kind, k, css, c: channels(css), out, x, y, a: 0, n0: 0, m: 0, hot: 20, born: this.time }; let odd = 0; for (let v = -k * .7; v < k * .7; v += s * .97, odd++) for (let u = -k * .7 + (odd % 2) * s * .25; u < k * .7; u += s * .99) if (Mold.inside(tight, u, v)) { const i = this.add(x + u, y + v, 0, 0, p); this.gel[i] = id; this.qx[i] = u; this.qy[i] = v; this.age[i] = this.time + 1e6; g.n0++; }
    g.m = g.n0; this.jells.push(g); this.calm = 0; return g;
  },
  /* die Form suchen und jedes Teilchen zu seinem Platz ziehen */
  wobble(dt) {
    const { n, gel, qx, qy, x, y, vx, vy, heat } = this, at = [], L = this.jells; for (const g of L) { at[g.id] = g; g.m = g.X = g.Y = g.U = g.V = g.QX = g.QY = g.H = g.xx = g.xy = g.yx = g.yy = g.pp = g.pq = g.qq = g.w = g.I = 0; }
    for (let i = 0; i < n; i++) if (gel[i]) { const g = at[gel[i]]; if (!g) { gel[i] = 0; continue; } g.m++; g.X += x[i]; g.Y += y[i]; g.U += vx[i]; g.V += vy[i]; g.QX += qx[i]; g.QY += qy[i]; g.H += heat[i]; }
    let gone = false; for (const g of L) { if (g.m < g.n0 * .5 || g.H / g.m > this.MELT) { g.gone = gone = true; continue; } for (const k of ['X', 'Y', 'U', 'V', 'QX', 'QY']) g[k] /= g.m; g.hot = g.H / g.m; }
    if (gone) { for (let i = 0; i < n; i++) if (gel[i] && at[gel[i]] && at[gel[i]].gone) { gel[i] = 0; this.age[i] = this.time; } this.jells = L.filter(g => !g.gone); this.melted = (this.melted || 0) + 1; }
    for (let i = 0; i < n; i++) if (gel[i]) { const g = at[gel[i]], p = qx[i] - g.QX, q = qy[i] - g.QY, dx = x[i] - g.X, dy = y[i] - g.Y; g.xx += dx * p; g.xy += dx * q; g.yx += dy * p; g.yy += dy * q; g.pp += p * p; g.pq += p * q; g.qq += q * q; g.w += dx * (vy[i] - g.V) - dy * (vx[i] - g.U); g.I += dx * dx + dy * dy; }
    for (const g of this.jells) {
      g.a = Math.atan2(g.yx - g.xy, g.xx + g.yy); const c = Math.cos(g.a), s = Math.sin(g.a), D = g.pp * g.qq - g.pq * g.pq || 1; let a = (g.xx * g.qq - g.xy * g.pq) / D, b = (g.xy * g.pp - g.xx * g.pq) / D, e = (g.yx * g.qq - g.yy * g.pq) / D, f = (g.yy * g.pp - g.yx * g.pq) / D; const V = a * f - b * e, k = V > .2 ? 1 / Math.sqrt(V) : 0, l = k ? this.LOOSE : 0;      // so weit, wie er sich im Ganzen verbogen hat, darf ein Teil bleiben, nur die Fläche nicht
      g.A = lerp(c, a * k, l); g.B = lerp(-s, b * k, l); g.C = lerp(s, e * k, l); g.D = lerp(c, f * k, l); g.w /= g.I || 1;
    }
    const T = this.tug, W = this.WOB * dt, still = 1 - Math.exp(-this.STEADY * dt), most = this.s * 5; for (let i = 0; i < n; i++) if (gel[i]) {
      const g = at[gel[i]], p = qx[i] - g.QX, q = qy[i] - g.QY; let fx = g.X + g.A * p + g.B * q - x[i], fy = g.Y + g.C * p + g.D * q - y[i]; const d = Math.hypot(fx, fy); if (d > most) { fx *= most / d; fy *= most / d; }
      vx[i] += fx * W + (g.U - g.w * (y[i] - g.Y) - vx[i]) * still; vy[i] += fy * W + (g.V + g.w * (x[i] - g.X) - vy[i]) * still;
      if (T && T.g === g) { const u = qx[i] - T.qx, v = qy[i] - T.qy, k = Math.exp(-(u * u + v * v) / (g.k * g.k * .05)), c = Math.cos(g.a), s = Math.sin(g.a); if (k > .02) { let ex = T.x + u * c - v * s - x[i], ey = T.y + u * s + v * c - y[i]; const l = Math.hypot(ex, ey), m = Math.min(1, 90 / (l || 1)) * k; vx[i] += (ex * m * 15 - vx[i] * k) * .4; vy[i] += (ey * m * 15 - vy[i] * k) * .4; } }      // am Finger
    }
    if (this.jells.length > 1) this.clash(dt, at); this.stick(dt, at);     if (T) this.calm = 0;
  },
  /* Zwei Puddings gehen nicht durcheinander: Jedes Teilchen, das im Umriss eines anderen steckt, wird zur nächsten Stelle des Rands geschoben, der andere im selben Maß zurück */
  clash(dt, at) {
    const { gel, x, y, vx, vy, s } = this, L = this.jells, lists = []; for (const g of L) lists[g.id] = []; for (let i = 0; i < this.n; i++) if (gel[i] && lists[gel[i]]) lists[gel[i]].push(i);
    for (const a of L) for (const b of L) {
      if (a === b || Math.hypot(a.X - b.X, a.Y - b.Y) > (a.k + b.k) * .68) continue; const D = b.A * b.D - b.B * b.C || 1, out = b.out;
      for (const i of lists[a.id]) {
        const dx = x[i] - b.X, dy = y[i] - b.Y; if (dx * dx + dy * dy > b.k * b.k * .5) continue; const u = (b.D * dx - b.B * dy) / D + b.QX, v = (b.A * dy - b.C * dx) / D + b.QY; if (!Mold.inside(out, u, v)) continue;
        let near = 1e9, k = 0; for (let j = 0; j < out.length; j++) { const d = (out[j][0] - u) ** 2 + (out[j][1] - v) ** 2; if (d < near) { near = d; k = j; } } const p = out[(k + out.length - 1) % out.length], q = out[(k + 1) % out.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nu = (q[1] - p[1]) / l, nv = (p[0] - q[0]) / l, deep = Math.min(s * 2, (out[k][0] - u) * nu + (out[k][1] - v) * nv + s * .35); if (deep <= 0) continue;
        const nx = b.A * nu + b.B * nv, ny = b.C * nu + b.D * nv; let W = 0; const by = []; for (const j of lists[b.id]) { const e = (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2; if (e < s * s * 5) { const w = 1 - e / (s * s * 5); by.push(j, w); W += w; } }
        const go = deep * .3, rel = (vx[i] - b.U) * nx + (vy[i] - b.V) * ny, kick = Math.min(420, deep * 24) * dt * 14 - Math.min(0, rel) * .35; x[i] += nx * go; y[i] += ny * go; vx[i] += nx * kick; vy[i] += ny * kick; for (let j = 0; j < by.length; j += 2) { const w = by[j + 1] / W; x[by[j]] -= nx * go * w; y[by[j]] -= ny * go * w; vx[by[j]] -= nx * kick * w; vy[by[j]] -= ny * kick * w; }
      }
    }
  },
  /* Haften: Am Boden, an Wänden und aufeinander rutscht er nicht wie auf Eis. Wer ruht, merkt sich seinen Platz und bleibt dort, bis ihn etwas weiter als ein paar Punkte schiebt. */
  stick(dt, at) {
    const { n, gel, x, y, vx, vy, W, H, C, gx0, gy0 } = this, hold = this.s * 1.05, bite = Math.exp(-this.GLUE * dt), M = this.where && this.where.length === W * H ? this.where.fill(0) : (this.where = new Uint8Array(W * H)), D = Math.sign(this.gy || 1), G = Math.hypot(this.gx, this.gy) || 1, ux = this.gy / G, uy = -this.gx / G, foot = (g, i) => { const c = x[i] * ux + y[i] * uy; if (c < g.lo) g.lo = c; if (c > g.hi) g.hi = c; }; for (const g of this.jells) { g.nx = g.ny = g.touch = 0; g.on = []; g.lo = 1e9; g.hi = -1e9; }
    for (let i = 0; i < n; i++) if (gel[i]) M[clamp((y[i] - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1)] = gel[i];
    for (let i = 0; i < n; i++) if (gel[i]) {
      const g = at[gel[i]], low = M[clamp((y[i] + D * C - gy0) / C | 0, 0, H - 1) * W + clamp((x[i] - gx0) / C | 0, 0, W - 1)]; if (low && low !== gel[i]) { g.on[low] = (g.on[low] || 0) + 1; foot(g, i); const o = at[low]; if (o) vx[i] += (o.U - o.w * (y[i] - o.Y) - vx[i]) * .25; }
      if (this.gapAt(x[i], y[i]) > hold) continue; let a = this.gapAt(x[i] + 2, y[i]) - this.gapAt(x[i] - 2, y[i]), b = this.gapAt(x[i], y[i] + 2) - this.gapAt(x[i], y[i] - 2); const l = Math.hypot(a, b); if (l < .5) continue; a /= l; b /= l; g.touch++; g.nx += a; g.ny += b; if (b * ux - a * uy < -.5) foot(g, i);
      const m = vx[i] * a + vy[i] * b; vx[i] = m * a + (vx[i] - m * a) * bite; vy[i] = m * b + (vy[i] - m * b) * bite;
    }
    for (const g of this.jells) {
      let o = null; if (g.touch < 3) g.on.forEach((k, id) => { if (k > 2 && (!o || k > g.on[o.id])) o = at[id]; }); const l = Math.hypot(g.nx, g.ny), tx = o ? 1 : l ? -g.ny / l : 0, ty = o ? 0 : l ? g.nx / l : 0, key = o ? o.id : l > 2 ? -1 : 0, X = g.X - (o ? o.X : 0), Y = g.Y - (o ? o.Y : 0), v = (g.U - (o ? o.U : 0)) * tx + (g.V - (o ? o.V : 0)) * ty; g.go = 0;
      if (!key || Math.abs(v) > 60 || this.tug && this.tug.g === g) { g.base = 0; continue; } if (g.base !== key) { g.base = key; g.hx = X; g.hy = Y; } let d = (g.hx - X) * tx + (g.hy - Y) * ty; if (Math.abs(d) > 4) { const e = d - Math.sign(d) * 4; g.hx -= tx * e; g.hy -= ty * e; d = Math.sign(d) * 4; } g.go = 1; g.px = tx * (d * 5 - v * .3); g.py = ty * (d * 5 - v * .3);
    }
    /* Stehen: Liegt der Schwerpunkt über den Füßen, kippt er nicht, auch wenn die Füße weich sind. Erst wer ihn weit genug schiebt, wirft ihn um. */
    for (const g of this.jells) {
      const c = g.X * ux + g.Y * uy; g.dw = 0; if (g.hi - g.lo < this.s * 2 || c < g.lo || c > g.hi || this.tug && this.tug.g === g) { g.ha = undefined; continue; } if (g.ha === undefined) g.ha = g.a; let e = Math.atan2(Math.sin(g.ha - g.a), Math.cos(g.ha - g.a));
      if (Math.abs(e) > .12) { g.ha = g.a + Math.sign(e) * .12; e = Math.sign(e) * .12; } if (Math.abs(g.ha) < .35 && ux > .98) g.ha *= Math.exp(-1.5 * dt); g.dw = clamp((e * 8 - g.w) * .3, -.3, .3);
    }
    for (let i = 0; i < n; i++) if (gel[i]) { const g = at[gel[i]]; if (g.go) { vx[i] += g.px; vy[i] += g.py; } if (g.dw) { vx[i] -= g.dw * (y[i] - g.Y); vy[i] += g.dw * (x[i] - g.X); } }
  },
  jellAt(px, py, more = 0) { let best = -1, near = (this.s * 1.1 + more) ** 2; for (let i = 0; i < this.n; i++) if (this.gel[i]) { const d = (this.x[i] - px) ** 2 + (this.y[i] - py) ** 2; if (d < near) { near = d; best = i; } } return best < 0 ? null : { g: this.jells.find(g => g.id === this.gel[best]), i: best }; },
  take(px, py) { const q = this.jells.length && this.jellAt(px, py, 6); return q && q.g ? this.tug = { g: q.g, qx: this.qx[q.i], qy: this.qy[q.i], x: px, y: py } : null; },
  spoon(g) { for (let i = this.n - 1; i >= 0; i--) if (this.gel[i] === g.id) this.drop(i); this.jells = this.jells.filter(q => q !== g); if (this.tug && this.tug.g === g) this.tug = null; this.calm = 0; },      // weglöffeln

  /* ---- Bild: Der Umriss folgt den Teilchen, die in Ruhe neben ihm liegen ---- */
  bend(g, l, pts) {
    const c = Math.cos(g.a), s = Math.sin(g.a), { x, y, qx, qy } = this, w0 = 1 / (this.s * this.s * 2.6), QX = g.QX || 0, QY = g.QY || 0, X = g.X || g.x, Y = g.Y || g.y;
    let mx = 0, my = 0; for (const i of l) { mx += x[i]; my += y[i]; } mx = l.length ? mx / l.length : X; my = l.length ? my / l.length : Y; const off = l.map(i => { const p = qx[i] - QX, q = qy[i] - QY; return [x[i] - mx - p * c + q * s, y[i] - my - p * s - q * c]; });
    return pts.map(([a, b]) => { let u = 0, v = 0, w = 1e-7; l.forEach((i, k) => { const e = Math.exp(-((qx[i] - a) ** 2 + (qy[i] - b) ** 2) * w0); u += off[k][0] * e; v += off[k][1] * e; w += e; }); const p = a - QX, q = b - QY; return [mx + p * c - q * s + u / w, my + p * s + q * c + v / w]; });
  },
  jelly(c) {
    if (!this.jells.length) return; const lists = {}; for (const g of this.jells) lists[g.id] = []; for (let i = 0; i < this.n; i++) if (this.gel[i] && lists[this.gel[i]]) lists[this.gel[i]].push(i);
    for (const g of this.jells) { const l = lists[g.id]; if (!l.length) continue; g.skin = this.bend(g, l, g.out); Mold.draw(c, g, q => this.bend(g, l, q)); }
  }
});
Object.assign(Mold, {
  trace(c, p) { const n = p.length; c.beginPath(); c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); } c.closePath(); },
  draw(c, g, bend) {
    const p = g.skin, k = g.k, tint = (q, m, a) => 'rgba(' + g.c.map((v, i) => Math.round(lerp(v, q[i], m))).join() + ',' + a + ')'; let mx = 0, my = 0, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { mx += x / p.length; my += y / p.length; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    c.save(); c.lineCap = c.lineJoin = 'round'; this.trace(c, p); let f = c.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, tint([255, 255, 255], .2, .9)); f.addColorStop(.35, tint([0, 0, 0], .02, .86)); f.addColorStop(1, tint([40, 0, 60], .34, .94)); c.fillStyle = f; c.fill(); c.save(); c.clip();
    f = c.createRadialGradient(mx + k * .1, my + k * .22, 0, mx + k * .06, my + k * .12, k * .55); f.addColorStop(0, tint([255, 255, 255], .5, .75)); f.addColorStop(.6, tint([255, 255, 255], .25, .2)); f.addColorStop(1, tint([255, 255, 255], .2, 0)); c.fillStyle = f; c.fillRect(mx - k, my - k, k * 2, k * 2);      // Licht, das hindurchgeht und sich unten sammelt
    c.strokeStyle = tint([30, 0, 60], .45, .55); c.lineWidth = k * .09; this.trace(c, p); c.stroke(); c.strokeStyle = tint([255, 255, 255], .45, .5); c.lineWidth = k * .035; c.stroke();
    if (g.kind === 'pudding') { c.strokeStyle = tint([40, 0, 60], .3, .35); c.lineWidth = k * .028; for (const u of [-.6, -.2, .2, .6]) { const q = bend([[u * .3, -.36], [u * .39, 0], [u * .48, .37]].map(([a, b]) => [a * k, b * k])); c.beginPath(); c.moveTo(...q[0]); c.quadraticCurveTo(q[1][0] * 2 - (q[0][0] + q[2][0]) / 2, q[1][1] * 2 - (q[0][1] + q[2][1]) / 2, ...q[2]); c.stroke(); } }
    c.restore(); const shine = []; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l, e = -nx * .55 - ny * .83; shine.push(e > .72 ? [p[i][0] - nx * k * .085, p[i][1] - ny * k * .085] : null); }      // Glanz auf allem, was nach links oben zeigt
    c.strokeStyle = 'rgba(255,255,255,.78)'; c.lineWidth = Math.max(1.6, k * .045); for (let i = 0, n = p.length; i < n; i++) { const a = shine[i], b = shine[(i + 1) % n]; if (a && b) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } }
    if (g.kind === 'baer') { const q = bend([[-.1, -.37], [.1, -.37], [0, -.28], [0, -.22]].map(([a, b]) => [a * k, b * k])); c.fillStyle = tint([20, 0, 40], .75, .9); for (const i of [0, 1]) { c.beginPath(); c.arc(q[i][0], q[i][1], k * .034, 0, 7); c.fill(); } c.beginPath(); c.ellipse(q[2][0], q[2][1], k * .045, k * .032, g.a, 0, 7); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = k * .02; c.beginPath(); c.arc(q[3][0], q[3][1] - k * .02, k * .05, g.a + .4, g.a + Math.PI - .4); c.stroke(); }
    c.restore();
  }
});
