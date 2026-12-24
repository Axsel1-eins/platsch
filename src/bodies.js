/* =====================================================================
   KÖRPER  –  Kisten, Steine, Bälle, Bretter, Boote, Räder und Seile
   Zwei Teile, beide selbst gerechnet:
   1. Feste Körper: fallen, kippen, rutschen, stapeln. Jeder Schritt wird
      in kleine Teilschritte zerlegt. In jedem werden Berührungen und
      Gelenke erst weich gelöst, dann noch einmal hart nachgezogen. So
      steht auch ein hoher Turm still.
   2. Wasser und Körper: Die Körper stehen im Druckgitter des Wassers
      (tank.js) mit drin. Jede Zelle weiß, welcher Teil ihrer Kanten von
      welchem Körper verdeckt ist. Drückt eine Zelle, dann schiebt sie das
      Wasser und den Körper zugleich. Auftrieb, Strömung und ein volles
      Boot, das sinkt, kommen allein daher. Eingestellt ist nur das Gewicht.
   Der Entwurf folgt bekannten Verfahren: Teilschritte mit weichen
   Berührungen wie in Box2D 3, Druck mit festen Körpern nach Batty 2007.
   ===================================================================== */
if (typeof CanvasRenderingContext2D === 'function' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {      // ältere iPhones und Browser kennen das nicht
  const q = [0, 1, 2, 3].map(i => { const l = Array.isArray(r) ? r : [r || 0]; return Math.max(0, Math.min(l[l.length === 2 ? i % 2 : l.length === 3 && i === 3 ? 1 : Math.min(i, l.length - 1)], Math.abs(w) / 2, Math.abs(h) / 2)); });
  this.moveTo(x + q[0], y); this.arcTo(x + w, y, x + w, y + h, q[1]); this.arcTo(x + w, y + h, x, y + h, q[2]); this.arcTo(x, y + h, x, y, q[3]); this.arcTo(x, y, x + w, y, q[0]); this.closePath();
};
const MATTER = {                                          // dens: Gewicht je Fläche, Wasser hat 1; mu: Reibung; hop: wie stark es zurückspringt
  kiste: { name: 'Kiste', dens: .45, mu: .55, hop: .05 }, stein: { name: 'Stein', dens: 2.4, mu: .65, hop: .02 }, ball: { name: 'Ball', dens: .2, mu: .5, hop: .55 }, brett: { name: 'Brett', dens: .5, mu: .5, hop: .05 },
  boot: { name: 'Boot', dens: .62, mu: .35, hop: .05 }, kugel: { name: 'Kugel', dens: 5, mu: .4, hop: .1 }, rad: { name: 'Rad', dens: .5, mu: .3, hop: 0 }, wippe: { name: 'Wippe', dens: .5, mu: .6, hop: 0 }, seil: { name: 'Seil', dens: 3, mu: .3, hop: 0 }
};

class Body {
  /* parts: [{ p: [[x, y], …] }] nach außen gewölbte Vielecke oder [{ r, x, y }] Kreise, um den Punkt x, y herum */
  constructor(kind, x, y, parts, o) {
    const q = MATTER[kind]; Object.assign(this, { kind, x, y, a: 0, vx: 0, vy: 0, w: 0, ax: 0, ay: 0, aw: 0, cx: 0, cy: 0, cw: 0, sub: 0, wet: 0, mu: q.mu, hop: q.hop, dens: q.dens, fixed: false, thin: false, own: false, id: Body.next = (Body.next || 0) + 1 }, o);
    let A = 0, cx = 0, cy = 0, I = 0;
    this.parts = parts.map(s => {
      if (s.r) { const a = Math.PI * s.r * s.r, u = s.x || 0, v = s.y || 0; A += a; cx += a * u; cy += a * v; I += a * (s.r * s.r / 2 + u * u + v * v); return { r: s.r, lx: u, ly: v, x: 0, y: 0 }; }
      let p = s.p, a = 0; const n = p.length; for (let i = 0; i < n; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % n]; a += (x0 * y1 - x1 * y0) / 2; } if (a < 0) { p = p.slice().reverse(); a = -a; }
      for (let i = 0; i < n; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % n], c = x0 * y1 - x1 * y0; A += c / 2; cx += (x0 + x1) * c / 6; cy += (y0 + y1) * c / 6; I += c * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12; }
      const f = () => new Float64Array(n); return { n, L: p.map(v => v.slice()), X: f(), Y: f(), NX: f(), NY: f() };
    });
    cx /= A; cy /= A; I -= A * (cx * cx + cy * cy); this.area = A; this.off = [cx, cy]; this.m = A * this.dens; this.I = I * this.dens; this.im = 1 / this.m; this.ii = 1 / this.I;
    for (const s of this.parts) if (s.r) { s.lx -= cx; s.ly -= cy; } else for (const v of s.L) { v[0] -= cx; v[1] -= cy; }
    const c = Math.cos(this.a), n = Math.sin(this.a); this.x += cx * c - cy * n; this.y += cx * n + cy * c;
    this.round = parts.length === 1 && !!parts[0].r; this.far = Math.max(...this.parts.map(s => s.r ? Math.hypot(s.lx, s.ly) + s.r : Math.max(...s.L.map(v => Math.hypot(...v))))); this.place();
  }
  place() {                                               // Ecken und Kanten dorthin, wo der Körper gerade ist
    const c = Math.cos(this.a), s = Math.sin(this.a); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of this.parts) {
      if (q.r) { q.x = this.x + q.lx * c - q.ly * s; q.y = this.y + q.lx * s + q.ly * c; x0 = Math.min(x0, q.x - q.r); x1 = Math.max(x1, q.x + q.r); y0 = Math.min(y0, q.y - q.r); y1 = Math.max(y1, q.y + q.r); continue; }
      const { n, L, X, Y, NX, NY } = q; for (let i = 0; i < n; i++) { const [u, v] = L[i], x = X[i] = this.x + u * c - v * s, y = Y[i] = this.y + u * s + v * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      for (let i = 0; i < n; i++) { const j = i + 1 < n ? i + 1 : 0, dx = X[j] - X[i], dy = Y[j] - Y[i], l = Math.hypot(dx, dy) || 1; NX[i] = dy / l; NY[i] = -dx / l; }      // zeigt nach außen
    }
    this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
  }
  has(x, y, more = 0) {                                   // liegt der Punkt im Körper oder höchstens so weit daneben?
    return this.parts.some(q => { if (q.r) return Math.hypot(x - q.x, y - q.y) < q.r + more; for (let i = 0; i < q.n; i++) if ((x - q.X[i]) * q.NX[i] + (y - q.Y[i]) * q.NY[i] > more) return false; return true; });
  }
  local(x, y) { const c = Math.cos(this.a), s = Math.sin(this.a), u = x - this.x, v = y - this.y; return [u * c + v * s, v * c - u * s]; }
  world(u, v) { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + u * c - v * s, this.y + u * s + v * c]; }
  get spots() {                                           // Punkte am Rand, die gemalte Wände abtasten; alle neun Bildpunkte einer
    if (this.edge) return this.edge; const l = this.edge = [];
    for (const q of this.parts) if (!q.r) for (let i = 0; i < q.n; i++) { const a = q.L[i], b = q.L[(i + 1) % q.n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let j = 0; j < k; j++) l.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); }
    return l;
  }
}

class Bodies {
  constructor() { Object.assign(this, { w: 0, h: 0, land: null, list: [], joints: [], cons: [], old: new Map(), apart: new Set(), gx: 0, gy: 1000, time: 0, loud: 0, still: 0, SUB: 6, VMAX: 1900, MOST: 48 }); this.rock = { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, mu: .6, hop: 0, id: 0, dx: 0, dy: 0, dc: 1, ds: 0 }; }
  clear() { this.list = []; this.joints = []; this.cons = []; this.old.clear(); this.apart.clear(); this.still = 0; }
  add(b) { this.list.push(b); this.still = 0; return b; }
  drop(b) { this.list = this.list.filter(q => q !== b); const gone = this.joints.filter(j => j.a === b || j.b === b); this.joints = this.joints.filter(j => !gone.includes(j)); this.still = 0; return gone; }
  at(x, y, more = 6) { for (let i = this.list.length - 1; i >= 0; i--) if (!this.list[i].thin && this.list[i].has(x, y)) return this.list[i]; for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].has(x, y, more)) return this.list[i]; return null; }
  get count() { let n = 0; for (const b of this.list) if (!b.thin) n++; return n; }

  /* ---- Fertige Körper; s ist die Größe ---- */
  box(kind, x, y, w, h, o) { return this.add(new Body(kind, x, y, [{ p: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] }], { bw: w, bh: h, ...o })); }
  ball(kind, x, y, r, o) { return this.add(new Body(kind, x, y, [{ r }], { r, ...o })); }
  boat(x, y, l, o) {                                      // hohler Rumpf aus drei Teilen: Regen oder ein Strahl füllt ihn, dann sinkt er
    const d = l * .3, t = Math.max(8, l * .085), b = l * .3, e = l / 2, s = t * 1.25;
    return this.add(new Body('boot', x, y, [{ p: [[-b, d - t], [b, d - t], [b - t * .3, d], [-b + t * .3, d]] }, { p: [[-e, 0], [-e + s, 0], [-b + t * .75, d], [-b, d]] }, { p: [[e - s, 0], [e, 0], [b, d], [b - t * .75, d]] }], { len: l, deep: d, wall: t, ...o }));
  }
  wheel(x, y, r, o) {                                     // Wasserrad: acht Schaufeln mit kleinen Bechern
    const parts = [{ r: r * .24 }], t = Math.max(7, r * .085), turn = (p, a) => p.map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; parts.push({ p: turn([[r * .15, -t / 2], [r, -t / 2], [r, t / 2], [r * .15, t / 2]], a) }, { p: turn([[r - t, -t * .4], [r, -t * .4], [r + t * .2, -r * .27], [r - t * .8, -r * .27]], a) }); }
    const b = this.add(new Body('rad', x, y, parts, { rad: r, fixed: true, ...o })); this.pin(null, b, x, y, { rub: .25 }); return b;
  }
  scale(x, y, l, o) {                                     // Wippe: ein Balken mit einer Wanne an jedem Ende
    const t = Math.max(8, l * .022), k = l * .15, m = l / 2 - k * 2, e = l / 2, parts = [{ p: [[-e, -t / 2], [e, -t / 2], [e, t / 2], [-e, t / 2]] }];
    for (const s of [-1, 1]) for (const u of [m, e - t]) parts.push({ p: [[s * u, -k * .95], [s * (u + t), -k * .95], [s * (u + t), 0], [s * u, 0]] });
    const b = this.add(new Body('wippe', x, y, parts, { fixed: true, len: l, wall: t, deep: k, ...o })); this.pin(null, b, x, y, { lo: -.34, hi: .34, rub: .6 }); return b;
  }
  /* Gelenk an der Stelle x, y; a null: an der Wand. lo, hi: so weit darf es sich drehen; rub: bremst die Drehung */
  pin(a, b, x, y, o) { const j = { kind: 'pin', a, b, p: a ? a.local(x, y) : [x, y], q: b.local(x, y), ix: 0, iy: 0, iw: 0, a0: b.a - (a ? a.a : 0), ...o }; this.joints.push(j); if (a) this.apart.add(this.key(a, b)); return j; }
  key(a, b) { return a.id < b.id ? a.id * 65536 + b.id : b.id * 65536 + a.id; }
  /* Seil von Punkt zu Punkt; a und b: Körper oder null für einen Nagel in der Wand */
  rope(a, x0, y0, b, x1, y1, slack = 1.04, o) {
    if (a && !b) return this.rope(null, x1, y1, a, x0, y0, slack, o);      // der Nagel kommt immer zuerst
    const l = Math.hypot(x1 - x0, y1 - y0) * slack, n = Math.max(2, Math.round(l / 13)), nodes = []; let last = a, px = x0, py = y0;
    for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n), k = this.add(new Body('seil', x, y, [{ r: 3.4 }], { thin: true, ...o })); nodes.push(k); this.link(last, k, last === a ? [px, py] : null, null, l / n); last = k; px = x; py = y; }
    this.link(last, b, null, [x1, y1], l / n); const r = { kind: 'rope', a, b, p: a ? a.local(x0, y0) : [x0, y0], q: b ? b.local(x1, y1) : [x1, y1], len: l * 1.01, ix: 0, nodes, far: true }; if (b || a) this.joints.push(r);
    for (const k of nodes) for (const e of [a, b]) if (e) this.apart.add(this.key(k, e)); return r;
  }
  link(a, b, p, q, len) { if (!b) { [a, b] = [b, a]; [p, q] = [q, p]; } this.joints.push({ kind: 'rope', a, b, p: a ? p ? a.local(...p) : [0, 0] : p, q: q ? b.local(...q) : [0, 0], len, ix: 0 }); }
  hold(b, x, y) { const j = { kind: 'hand', a: null, b, p: [x, y], q: b.local(x, y), ix: 0, iy: 0 }; this.joints.push(j); return j; }      // vom Finger gehalten
  free(j) { this.joints = this.joints.filter(q => q !== j); }

  away(b) {                                               // Körper samt seinen Seilen wegnehmen; ein Stück Seil nimmt das ganze Seil mit
    const ropes = this.joints.filter(j => j.nodes && (j.a === b || j.b === b || j.nodes.includes(b))), gone = new Set(ropes.flatMap(j => j.nodes)); if (!b.thin) gone.add(b);
    this.list = this.list.filter(q => !gone.has(q)); this.joints = this.joints.filter(j => !gone.has(j.a) && !gone.has(j.b) && !ropes.includes(j)); this.still = 0;
  }
  turn() { const { w, h } = this; for (const b of this.list) { b.x = w - b.x; b.y = h - b.y; b.a += Math.PI; b.vx = b.vy = b.w = b.cx = b.cy = b.cw = 0; b.px = undefined; b.place(); } this.cons = []; this.still = 0; }      // die Sanduhr dreht sich um
  fit(w, h) {                                             // anderes Fenster: alles rückt mit, die Größen bleiben
    const u = this.w ? w / this.w : 1, v = this.h ? h / this.h : 1; this.w = w; this.h = h; if (u === 1 && v === 1) return; for (const b of this.list) { b.x *= u; b.y *= v; b.vx = b.vy = b.w = 0; b.place(); }
    for (const j of this.joints) { if (!j.a && j.kind !== 'hand') j.p = [j.p[0] * u, j.p[1] * v]; } for (const j of this.joints) if (j.kind === 'rope') { this.ends(j); if (!j.nodes) j.len = Math.hypot(j.sx, j.sy); } for (const j of this.joints) if (j.nodes) { let l = 0; for (const q of this.joints) if (!q.nodes && q.kind === 'rope' && (j.nodes.includes(q.a) || j.nodes.includes(q.b))) l += q.len; j.len = l; } this.cons = []; this.still = 0;
  }

  /* ---- Berührungen finden ---- */
  hit(a, b, key, nx, ny, x, y, s) {                       // Punkt x, y; Richtung von a nach b; s: Abstand, unter null stecken sie ineinander
    const rax = x - a.x, ray = y - a.y, rbx = x - b.x, rby = y - b.y, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, ta = rax * nx + ray * ny, tb = rbx * nx + rby * ny, kn = a.im + b.im + a.ii * ca * ca + b.ii * cb * cb, kt = a.im + b.im + a.ii * ta * ta + b.ii * tb * tb, was = this.old.get(key);
    const q = { a, b, key, nx, ny, x, y, rax, ray, rbx, rby, s: s - ((rbx - rax) * nx + (rby - ray) * ny), mn: 1 / kn, mt: 1 / kt, pn: was ? was.pn : 0, pt: was ? was.pt : 0, top: 0, mu: Math.sqrt(a.mu * b.mu), hop: Math.max(a.hop, b.hop), was: 0, age: was ? was.age + 1 : 0, fresh: !was || !(was.top > 0) };      // fresh: berühren sich in diesem Schritt zum ersten Mal wirklich
    q.was = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny; this.cons.push(q);
  }
  find(dt) {
    const L = this.list, near = 3; this.old = new Map(this.cons.map(q => [q.key, q])); this.cons = []; for (const b of L) { b.place(); b.reach = near + Math.hypot(b.vx, b.vy) * dt + Math.abs(b.w) * b.far * dt; }
    const S = L.slice().sort((p, q) => p.x0 - q.x0);
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      let a = S[i], b = S[j]; const m = Math.min(a.reach + b.reach, 26); if (b.x0 > a.x1 + 60) break; if (b.x0 > a.x1 + m || a.y0 > b.y1 + m || b.y0 > a.y1 + m || a.thin && b.thin || a.group & b.group || !a.im && !b.im) continue; const pair = this.key(a, b); if (this.apart.has(pair)) continue; if (a.id > b.id) [a, b] = [b, a];
      for (let p = 0; p < a.parts.length; p++) for (let q = 0; q < b.parts.length; q++) this.meet(a, b, a.parts[p], b.parts[q], pair + ':' + (p * 32 + q) + ':', m);
    }
    for (const b of L) if (b.im) this.bound(b); const t = this.tank; if (t && t.sandy) for (const b of L) if (!b.thin && !b.fixed) this.bed(t, b);
  }
  bed(t, b) {                                             // ruhender Sand trägt: Jedes Korn an der Haut ist ein Stück Boden
    const { W, H, C, gx0, gy0, first, ids, sand, x, y, vx, vy, X, Y, s } = t, o = [0, 0], m = Math.min(12, b.reach) + s, i0 = clamp((b.x0 - m + X - gx0) / C | 0, 0, W - 1), i1 = clamp((b.x1 + m + X - gx0) / C | 0, 0, W - 1), j0 = clamp((b.y0 - m + Y - gy0) / C | 0, 0, H - 1), j1 = clamp((b.y1 + m + Y - gy0) / C | 0, 0, H - 1);
    for (let j = j0; j <= j1; j++) for (let z = first[j * W + i0], e = first[j * W + i1 + 1]; z < e; z++) {
      const i = ids[z]; if (i >= t.n || !sand[i] || !t.sup || !t.sup[i] && y[i] - Y < this.h - s || Math.abs(vx[i]) + Math.abs(vy[i]) > 90) continue; const r = s * t.GRIT * .5 * sand[i], u = x[i] - X, v = y[i] - Y;
      for (const q of b.parts) { const d = Bodies.skin(q, u, v, m, o) - r; if (d < m - s && d > -r * 2) this.hit(this.rock, b, b.id + 's' + i, -o[0], -o[1], u - o[0] * (r + d / 2), v - o[1] * (r + d / 2), d + 1); }      // ein Bildpunkt darf es einsinken
    }
  }
  meet(a, b, p, q, key, m) {
    if (p.r && q.r) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), s = d - p.r - q.r; if (s < m) { const nx = d ? dx / d : 0, ny = d ? dy / d : 1; this.hit(a, b, key, nx, ny, p.x + nx * (p.r + s / 2), p.y + ny * (p.r + s / 2), s); } return; }
    if (p.r || q.r) {                                     // Vieleck und Kreis: nächste Kante oder Ecke
      const P = p.r ? q : p, k = p.r ? p : q, { n, X, Y, NX, NY } = P; let top = -1e9, i = 0; for (let e = 0; e < n; e++) { const s = (k.x - X[e]) * NX[e] + (k.y - Y[e]) * NY[e]; if (s > top) { top = s; i = e; } } if (top > k.r + m) return;
      const j = (i + 1) % n, ex = X[j] - X[i], ey = Y[j] - Y[i], t = ((k.x - X[i]) * ex + (k.y - Y[i]) * ey) / (ex * ex + ey * ey); let nx = NX[i], ny = NY[i], s = top - k.r;
      if (top > 0 && (t < 0 || t > 1)) { const v = t < 0 ? i : j, dx = k.x - X[v], dy = k.y - Y[v], d = Math.hypot(dx, dy) || 1; nx = dx / d; ny = dy / d; s = d - k.r; if (s > m) return; }
      const x = k.x - nx * (k.r + s / 2), y = k.y - ny * (k.r + s / 2); if (p.r) this.hit(a, b, key, -nx, -ny, x, y, s); else this.hit(a, b, key, nx, ny, x, y, s); return;
    }
    const best = (P, Q) => { let top = -1e9, at = 0; for (let i = 0; i < P.n; i++) { let lo = 1e9; for (let j = 0; j < Q.n; j++) { const s = (Q.X[j] - P.X[i]) * P.NX[i] + (Q.Y[j] - P.Y[i]) * P.NY[i]; if (s < lo) lo = s; } if (lo > top) { top = lo; at = i; } } return [top, at]; };
    const [s1, e1] = best(p, q); if (s1 > m) return; const [s2, e2] = best(q, p); if (s2 > m) return;
    const turn = s2 > s1 + .6, P = turn ? q : p, Q = turn ? p : q, i = turn ? e2 : e1, nx = P.NX[i], ny = P.NY[i]; let lo = 1e9, k = 0; for (let j = 0; j < Q.n; j++) { const d = Q.NX[j] * nx + Q.NY[j] * ny; if (d < lo) { lo = d; k = j; } }      // die Kante, die am meisten gegen die andere zeigt
    const j = (i + 1) % P.n, l = (k + 1) % Q.n, tx = -ny, ty = nx, x0 = P.X[i], y0 = P.Y[i], len = (P.X[j] - x0) * tx + (P.Y[j] - y0) * ty, A = [Q.X[k], Q.Y[k]], B = [Q.X[l], Q.Y[l]], ua = (A[0] - x0) * tx + (A[1] - y0) * ty, ub = (B[0] - x0) * tx + (B[1] - y0) * ty, lo1 = Math.min(0, len), hi1 = Math.max(0, len), du = ub - ua;
    for (const [e, u] of [[0, ua], [1, ub]]) { const v = clamp(u, lo1, hi1), t = Math.abs(du) < 1e-6 ? e : clamp((v - ua) / du, 0, 1), x = lerp(A[0], B[0], t), y = lerp(A[1], B[1], t), s = (x - x0) * nx + (y - y0) * ny; if (s > m) continue; const id = key + (turn ? 't' : 'n') + i + ',' + k + ',' + e, cx = x - nx * s / 2, cy = y - ny * s / 2; if (turn) this.hit(a, b, id, -nx, -ny, cx, cy, s); else this.hit(a, b, id, nx, ny, cx, cy, s); }
  }
  bound(b) {                                              // Beckenrand und gemalte Wände
    const { w, h } = this, m = Math.min(24, b.reach), R = this.rock, K = b.id + '|';
    if (b.x0 < m || b.x1 > w - m || b.y0 < m || b.y1 > h - m) b.parts.forEach((q, k) => {
      const wall = (e, x, y, nx, ny, s) => { if (s < m) this.hit(R, b, K + k + ',' + e, nx, ny, x, y, s); };
      if (q.r) { wall('l', q.x - q.r, q.y, 1, 0, q.x - q.r); wall('r', q.x + q.r, q.y, -1, 0, w - q.x - q.r); if (!this.open) wall('t', q.x, q.y - q.r, 0, 1, q.y - q.r); wall('b', q.x, q.y + q.r, 0, -1, h - q.y - q.r); return; }
      for (let i = 0; i < q.n; i++) { const x = q.X[i], y = q.Y[i]; wall('l' + i, x, y, 1, 0, x); wall('r' + i, x, y, -1, 0, w - x); if (!this.open) wall('t' + i, x, y, 0, 1, y); wall('b' + i, x, y, 0, -1, h - y); }
    });
    if (this.track) this.ride(b); const L = this.land; if (!L || !L.busy) return; const g = Math.min(12, m), c = Math.cos(b.a), s = Math.sin(b.a), o = this.o || (this.o = [0, 0]);
    b.spots.forEach(([u, v], i) => { const x = b.x + u * c - v * s, y = b.y + u * s + v * c, d = this.dist(x, y, o); if (d < g) this.hit(R, b, K + 'w' + i, o[0], o[1], x, y, d); });
    b.parts.forEach((q, k) => {                           // Kreise: rundherum tasten, dann genau den Punkt nehmen, der hinzeigt
      if (!q.r) return; const n = Math.max(6, Math.ceil(q.r * .75)), seen = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, d = this.dist(q.x + Math.cos(t) * q.r, q.y + Math.sin(t) * q.r, o); if (d >= g) continue; const nx = o[0], ny = o[1], x = q.x - nx * q.r, y = q.y - ny * q.r, e = this.dist(x, y, o); if (e >= g || seen.some(z => z[0] * o[0] + z[1] * o[1] > .94)) continue; seen.push([o[0], o[1]]); this.hit(R, b, K + 'c' + k + ',' + seen.length, o[0], o[1], x, y, e); }
    });
  }
  dist(x, y, o) {                                         // Abstand zur nächsten Wand und Richtung von ihr weg, aus dem Feld in tank.js
    const L = this.land, a = clamp(x / L.G, 0, L.W - 1.001), e = clamp(y / L.G, 0, L.H - 1.001), i = a | 0, j = e | 0, f = a - i, g = e - j, c = j * L.W + i, d0 = L.d[c], d1 = L.d[c + 1], d2 = L.d[c + L.W], d3 = L.d[c + L.W + 1], nx = (d1 - d0) * (1 - g) + (d3 - d2) * g, ny = (d2 - d0) * (1 - f) + (d3 - d1) * f, l = Math.hypot(nx, ny);
    if (l < 1e-6) { o[0] = 0; o[1] = -1; } else { o[0] = nx / l; o[1] = ny / l; } return (d0 + (d1 - d0) * f) * (1 - g) + (d2 + (d3 - d2) * f) * g;
  }

  /* Fürs Bild: Auf schnellen Monitoren kommen mehrere Bilder auf einen Schritt. show stellt alles zwischen den letzten und den jetzigen Ort (k von 0 bis 1), hide wieder zurück. */
  show(k) { if (k >= 1 || this.shown) return; this.shown = true; for (const b of this.list) { b.tx = b.x; b.ty = b.y; b.ta = b.a; if (b.px === undefined || Math.abs(b.px - b.x) + Math.abs(b.py - b.y) > 90) continue; b.x = lerp(b.px, b.x, k); b.y = lerp(b.py, b.y, k); b.a = lerp(b.pa, b.a, k); b.place(); } }
  hide() { if (!this.shown) return; this.shown = false; for (const b of this.list) if (b.tx !== undefined) { b.x = b.tx; b.y = b.ty; b.a = b.ta; b.place(); } }

  /* ---- Bewegen ---- */
  static soft(hz, z, h) { const w = 2 * Math.PI * hz, a1 = 2 * z + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2); return { rate: w / a1, mass: a2 * a3, keep: a3 }; }      // Feder und Dämpfer, die auch bei großen Schritten ruhig bleiben
  step(dt, gx = this.gx, gy = this.gy) {
    const L = this.list, h = dt / this.SUB; this.time += dt; this.gx = gx; this.gy = gy; if (!L.length || dt <= 0) return; if (this.rush) this.rush(dt); this.find(dt);
    const soft = Bodies.soft(Math.min(60, .25 / h), 10, h), firm = Bodies.soft(Math.min(120, .25 / h), 10, h), tie = Bodies.soft(Math.min(60, .25 / h), 2, h), hand = Bodies.soft(5, .9, h); let fast = 0; for (const j of this.joints) if (j.hz) j.own = Bodies.soft(j.hz, 1, h);
    for (const b of L) { b.px = b.x; b.py = b.y; b.pa = b.a; b.dx = b.dy = b.da = 0; b.dc = 1; b.ds = 0; b.sx = b.vx; b.sy = b.vy; b.sw = b.w; }
    for (const j of this.joints) this.ready(j);
    for (let k = 0; k < this.SUB; k++) {
      for (const b of L) { if (!b.im) continue; const top = b.top || this.VMAX, spin = b.spin || 30; b.vx += (gx + b.ax) * h; b.vy += (gy + b.ay) * h; b.w += b.aw * h; const v = Math.hypot(b.vx, b.vy); if (v > top) { b.vx *= top / v; b.vy *= top / v; } b.w = clamp(b.w * (1 - .12 * h), -spin, spin); }
      for (const j of this.joints) this.warm(j); for (const q of this.cons) { const { a, b } = q, x = q.nx * q.pn - q.ny * q.pt, y = q.ny * q.pn + q.nx * q.pt; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (q.rax * y - q.ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (q.rbx * y - q.rby * x) * b.ii; }
      for (const j of this.joints) this.tie(j, j.own || (j.kind === 'hand' ? hand : tie), h, true); for (const q of this.cons) this.press(q, q.a.im ? soft : firm, h, true);
      for (const b of L) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; b.dx += b.vx * h; b.dy += b.vy * h; b.da += b.w * h; b.dc = Math.cos(b.da); b.ds = Math.sin(b.da); }
      for (const j of this.joints) this.tie(j, j.own || (j.kind === 'hand' ? hand : tie), h, false); for (const q of this.cons) this.press(q, soft, h, false);
    }
    for (const q of this.cons) if (q.hop && q.was < -70 && q.top > 0) {      // zurückspringen, erst ganz zum Schluss
      const { a, b, nx, ny, rax, ray, rbx, rby } = q, v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny, p = Math.max(-q.pn, -q.mn * (v + q.hop * q.was)); q.pn += p; a.vx -= nx * p * a.im; a.vy -= ny * p * a.im; a.w -= (rax * ny - ray * nx) * p * a.ii; b.vx += nx * p * b.im; b.vy += ny * p * b.im; b.w += (rbx * ny - rby * nx) * p * b.ii;
    }
    this.loud = 0; for (const q of this.cons) if (q.age === 0 && q.top > 0 && -q.was > this.loud && !q.b.thin && !q.a.thin) this.loud = -q.was;
    for (const b of L) { b.cx = (b.vx - b.sx) / dt - gx - b.ax; b.cy = (b.vy - b.sy) / dt - gy - b.ay; b.cw = (b.w - b.sw) / dt - b.aw; b.lift = [b.ax, b.ay]; b.ax = b.ay = b.aw = 0; b.place();      // c: was Boden, Nachbarn und Gelenke getragen haben, damit das Wasser im nächsten Schritt davon weiß
      fast = Math.max(fast, Math.hypot(b.vx, b.vy) + Math.abs(b.w) * b.far); if (!Number.isFinite(b.x + b.y + b.a)) this.drop(b); } this.still = fast < 5 ? this.still + 1 : 0; if (this.after) this.after(dt);
  }
  press(q, soft, h, bias) {
    const { a, b, nx, ny, rax, ray, rbx, rby } = q; let vx = b.vx - b.w * rby - a.vx + a.w * ray, vy = b.vy + b.w * rbx - a.vy - a.w * rax;
    const ax = a.round ? rax : rax * a.dc - ray * a.ds, ay = a.round ? ray : rax * a.ds + ray * a.dc, bx = b.round ? rbx : rbx * b.dc - rby * b.ds, by = b.round ? rby : rbx * b.ds + rby * b.dc, s = q.s + (b.dx - a.dx + bx - ax) * nx + (b.dy - a.dy + by - ay) * ny; let go = 0, mass = 1, keep = 0;
    if (s > 0) go = s / h; else if (bias) { go = Math.max(soft.rate * Math.min(0, s + .25), -170); mass = soft.mass; keep = soft.keep; }      // ein Viertel Bildpunkt darf es einsinken, dann bleibt die Berührung bestehen
    let p = Math.max(0, q.pn - q.mn * mass * (vx * nx + vy * ny + go) - keep * q.pn) - q.pn; q.pn += p; if (q.pn > q.top) q.top = q.pn;
    let x = nx * p, y = ny * p; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (rax * y - ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (rbx * y - rby * x) * b.ii;
    vx = b.vx - b.w * rby - a.vx + a.w * ray; vy = b.vy + b.w * rbx - a.vy - a.w * rax; const m = q.mu * q.pn; p = clamp(q.pt - q.mt * (vy * nx - vx * ny), -m, m) - q.pt; q.pt += p;
    x = -ny * p; y = nx * p; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (rax * y - ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (rbx * y - rby * x) * b.ii;
  }
  ends(j) {                                               // beide Enden: Hebel vom Schwerpunkt aus und Abstand voneinander
    const a = j.a || this.rock, b = j.b; let c = Math.cos(b.a), s = Math.sin(b.a); j.rbx = j.q[0] * c - j.q[1] * s; j.rby = j.q[0] * s + j.q[1] * c;
    if (j.a) { c = Math.cos(a.a); s = Math.sin(a.a); j.rax = j.p[0] * c - j.p[1] * s; j.ray = j.p[0] * s + j.p[1] * c; j.sx = b.x + j.rbx - a.x - j.rax; j.sy = b.y + j.rby - a.y - j.ray; } else { j.rax = j.ray = 0; j.sx = b.x + j.rbx - j.p[0]; j.sy = b.y + j.rby - j.p[1]; } return a;
  }
  ready(j) { if (j.ready) j.ready(); if (j.kind === 'hand') { j.ix *= .8; j.iy *= .8; } }
  warm(j) {                                               // Räder und Federn (action.js) bringen ihre eigenen Regeln mit
    if (j.warm) return j.warm(this);
    const a = this.ends(j), b = j.b; let x = j.ix, y = j.iy || 0; if (j.kind === 'rope') { const l = Math.hypot(j.sx, j.sy) || 1; j.nx = j.sx / l; j.ny = j.sy / l; x = j.nx * j.ix; y = j.ny * j.ix; }
    a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (j.rax * y - j.ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (j.rbx * y - j.rby * x) * b.ii; if (j.iw) { a.w -= j.iw * a.ii; b.w += j.iw * b.ii; } if (j.motor && j.motor.i) { a.w -= j.motor.i * a.ii; b.w += j.motor.i * b.ii; }
  }
  tie(j, soft, h, bias) {
    if (j.tie) return j.tie(this, soft, h, bias);
    const a = this.ends(j), b = j.b, { rax, ray, rbx, rby } = j;
    if (j.kind === 'rope') {                              // ein Seil zieht nur, es schiebt nie
      const l = Math.hypot(j.sx, j.sy) || 1, nx = j.nx = j.sx / l, ny = j.ny = j.sy / l, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, k = 1 / (a.im + b.im + a.ii * ca * ca + b.ii * cb * cb), s = l - j.len, v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny; let go = 0, mass = 1, keep = 0; if (s < 0) go = s / h; else if (bias) { go = soft.rate * s; mass = soft.mass; keep = soft.keep; }
      const p = Math.min(0, j.ix - k * mass * (v + go) - keep * j.ix) - j.ix; j.ix += p; a.vx -= nx * p * a.im; a.vy -= ny * p * a.im; a.w -= ca * p * a.ii; b.vx += nx * p * b.im; b.vy += ny * p * b.im; b.w += cb * p * b.ii; return;
    }
    if (j.motor) { const q = j.motor, most = q.force * h, was = q.i || 0; q.i = clamp(was - (b.w - a.w - q.speed) / (a.ii + b.ii), -most, most); a.w -= (q.i - was) * a.ii; b.w += (q.i - was) * b.ii; }      // Motor: speed in Bogenmaß je Sekunde, force: so stark darf er drehen
    if (j.rub) { const p = -(b.w - a.w) * Math.min(1, j.rub * h) / (a.ii + b.ii) * .5; a.w -= p * a.ii; b.w += p * b.ii; }
    if (j.hi !== undefined) { const t = b.a - a.a - j.a0, e = t > j.hi ? t - j.hi : t < j.lo ? t - j.lo : 0; if (e) { let p = -(b.w - a.w + soft.rate * .3 * e) / (a.ii + b.ii); if (e > 0 ? p < 0 : p > 0) { a.w -= p * a.ii; b.w += p * b.ii; } } }
    const vx = b.vx - b.w * rby - a.vx + a.w * ray, vy = b.vy + b.w * rbx - a.vy - a.w * rax, on = bias || j.kind === 'hand', go = on ? soft.rate : 0, mass = on ? soft.mass : 1, keep = on ? soft.keep : 0, cx = vx + go * j.sx, cy = vy + go * j.sy;
    const k11 = a.im + b.im + a.ii * ray * ray + b.ii * rby * rby, k12 = -a.ii * rax * ray - b.ii * rbx * rby, k22 = a.im + b.im + a.ii * rax * rax + b.ii * rbx * rbx, det = 1 / (k11 * k22 - k12 * k12); let x = -mass * det * (k22 * cx - k12 * cy) - keep * j.ix, y = -mass * det * (k11 * cy - k12 * cx) - keep * j.iy;
    if (j.kind === 'hand') { const most = 9000 * b.m * h, l = Math.hypot(j.ix + x, j.iy + y); if (l > most) { x = (j.ix + x) * most / l - j.ix; y = (j.iy + y) * most / l - j.iy; } }      // so stark ist der Finger höchstens
    j.ix += x; j.iy += y; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (rax * y - ray * x) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (rbx * y - rby * x) * b.ii;
  }

  /* ---- Wasser: aufgerufen von tank.js ---- */
  mark(t) {                                               // welche Körper liegen in der Nähe welcher Zelle?
    const { W, H, C, gx0, gy0, X, Y } = t, N = W * H, m = t.s; if (!this.near || this.near.length !== N) { this.near = new Int32Array(N); this.head = new Int32Array(N); this.bu = new Float32Array(N); this.bv = new Float32Array(N); this.slot = new Int32Array(N); this.P = new Float32Array(N); } this.near.fill(0); this.nb = [null]; this.nn = [0];
    for (const b of this.list) if (!b.thin) { const i0 = clamp((b.x0 - m + X - gx0) / C | 0, 0, W - 1), i1 = clamp((b.x1 + m + X - gx0) / C | 0, 0, W - 1), j0 = clamp((b.y0 - m + Y - gy0) / C | 0, 0, H - 1), j1 = clamp((b.y1 + m + Y - gy0) / C | 0, 0, H - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { this.nb.push(b); this.nn.push(this.near[j * W + i]); this.near[j * W + i] = this.nb.length - 1; } }
  }
  static skin(q, u, v, far, o) {                          // Abstand eines Punkts zur Haut dieses Teils und Richtung nach außen
    if (q.r) { const dx = u - q.x, dy = v - q.y, l = Math.hypot(dx, dy) || 1; o[0] = dx / l; o[1] = dy / l; return l - q.r; }
    let d = -1e9; for (let j = 0; j < q.n; j++) { const s = (u - q.X[j]) * q.NX[j] + (v - q.Y[j]) * q.NY[j]; if (s > d) { d = s; o[0] = q.NX[j]; o[1] = q.NY[j]; if (d > far) break; } } return d;
  }
  push(t, speed) {                                        // Teilchen aus den Körpern schieben; speed: auch nicht weiter hineinströmen lassen
    const { n, x, y, vx, vy, W, H, C, gx0, gy0, X, Y } = t, k = 1 / C, near = this.near, p = t.s * .42, skin = t.s * 2.2, most = 2; if (speed) { t.mirror = 0; if (most > 2) for (const b of this.list) { const a = b.x0 - t.s * 1.5, e = b.x1 + t.s * 1.5, l = t.surface(X + (a > 4 ? a : e)) - Y, q = t.surface(X + (e < this.w - 4 ? e : a)) - Y; b.sea = [a, l, (q - l) / (e - a)]; } }
    for (let i = 0; i < n; i++) {
      if (t.sandy && t.sand[i]) continue; let z = near[clamp((y[i] - gy0) * k | 0, 0, H - 1) * W + clamp((x[i] - gx0) * k | 0, 0, W - 1)]; if (!z) continue;
      for (; z; z = this.nn[z]) {
        const b = this.nb[z]; for (let e = 0; e < b.parts.length; e++) {
          const q = b.parts[e], u = x[i] - X, v = y[i] - Y; let d = -1e9, nx = 0, ny = 0;
          if (q.r) { const dx = u - q.x, dy = v - q.y, l = Math.hypot(dx, dy) || 1; d = l - q.r; nx = dx / l; ny = dy / l; } else for (let j = 0; j < q.n; j++) { const s = (u - q.X[j]) * q.NX[j] + (v - q.Y[j]) * q.NY[j]; if (s > d) { d = s; nx = q.NX[j]; ny = q.NY[j]; if (d > (speed ? skin : p)) break; } }
          if (speed && d < skin && d > -p && n + t.mirror < t.cap) for (let l = 0; l < most && n + t.mirror < t.cap; l++) { const o = d + p + l * t.s * .9, a = x[i] - nx * o, e = y[i] - ny * o; if (l > 1 && e - Y < b.sea[1] + (a - X - b.sea[0]) * b.sea[2] + t.s) break; const m = n + t.mirror++; x[m] = a; y[m] = e; vx[m] = vy[m] = 0; t.r[m] = t.r[i]; t.ye[m] = t.ye[i]; t.b[m] = t.b[i]; t.top[m] = t.top[i]; t.age[m] = t.age[i]; t.wat[m] = t.wat[i]; t.oil[m] = t.oil[i]; t.gum[m] = t.gum[i]; t.sand[m] = 0; t.heat[m] = t.heat[i]; t.seed[m] = t.seed[i]; t.gel[m] = t.gel[i]; }      // nur fürs Bild: Punkte unter der Haut, damit das Wasser bis an den Körper reicht. In 3D sind die Körper schmaler als das Becken, da füllen sie ihn bis zur Wasserlinie aus.
          if (d >= (speed ? p + 1 : p)) continue; if (!speed) { x[i] += nx * (p - d); y[i] += ny * (p - d); continue; }
          const m = (vx[i] - b.vx + b.w * (v - b.y)) * nx + (vy[i] - b.vy - b.w * (u - b.x)) * ny; if (m < 0) { vx[i] -= nx * m; vy[i] -= ny * m; }
        }
      }
    }
  }
  rake(t, dt) {                                           // wie viel von jeder Zellkante ist verdeckt, und von wem?
    const { W, H, C, gx0, gy0, X, Y, u, v, den, wet, open, rest } = t, N = W * H, { bu, bv, head, slot, near } = this, ox = gx0 - X, oy = gy0 - Y; bu.fill(0); bv.fill(0); head.fill(0); slot.fill(0); const E = this.E = { b: [null], x: [0], y: [0], w: [0], fx: [0], fy: [0], in: [0], next: [0] }, live = this.live = this.list.filter(b => !b.thin); let at = null, base = 1;
    const cell = c => { let e = slot[c]; if (e < base) { e = slot[c] = E.b.length; E.b.push(at); E.x.push(0); E.y.push(0); E.w.push(0); E.fx.push(0); E.fy.push(0); E.in.push(0); E.next.push(head[c]); head[c] = e; } return e; };
    for (const b of live) {
      at = b; base = E.b.length; b.ux = b.vx + (b.fixed ? 0 : (this.gx + b.cx) * dt); b.uy = b.vy + (b.fixed ? 0 : (this.gy + b.cy) * dt); b.uw = b.w + b.cw * dt; b.sx = b.ux; b.sy = b.uy; b.sw = b.uw; b.fi = b.fixed ? 0 : b.im * C * C; b.fw = b.ii * C * C;
      for (const q of b.parts) {
        const lx = q.r ? q.x - q.r : Math.min(...q.X), hx = q.r ? q.x + q.r : Math.max(...q.X), ly = q.r ? q.y - q.r : Math.min(...q.Y), hy = q.r ? q.y + q.r : Math.max(...q.Y);
        for (let i = Math.max(1, Math.ceil((lx - ox) / C)); i <= Math.min(W - 1, Math.floor((hx - ox) / C)); i++) {      // senkrechte Kanten an der Linie x
          const x = ox + i * C, [a, e] = this.cut(q, x, true); if (e <= a) continue; for (let j = Math.max(0, Math.floor((a - oy) / C)); j <= Math.min(H - 1, Math.floor((e - oy) / C)); j++) { const y0 = oy + j * C, p0 = Math.max(a, y0), p1 = Math.min(e, y0 + C), c = j * W + i, k = Math.min(1 - bu[c], (p1 - p0) / C); if (k <= 0) continue; bu[c] += k; const mid = (p0 + p1) / 2, arm = k * (mid - b.y), tilt = this.gy * (mid - y0 - C / 2); let z = cell(c); E.x[z] -= k; E.w[z] += arm; E.fx[z] += k * C * (this.gx * C / 2 - tilt); z = cell(c - 1); E.x[z] += k; E.w[z] -= arm; E.fx[z] += k * C * (this.gx * C / 2 + tilt); }
        }
        for (let j = Math.max(1, Math.ceil((ly - oy) / C)); j <= Math.min(H - 1, Math.floor((hy - oy) / C)); j++) {      // waagrechte Kanten auf der Höhe y
          const y = oy + j * C, [a, e] = this.cut(q, y, false); if (e <= a) continue; for (let i = Math.max(0, Math.floor((a - ox) / C)); i <= Math.min(W - 1, Math.floor((e - ox) / C)); i++) { const x0 = ox + i * C, p0 = Math.max(a, x0), p1 = Math.min(e, x0 + C), c = j * W + i, k = Math.min(1 - bv[c], (p1 - p0) / C); if (k <= 0) continue; bv[c] += k; const mid = (p0 + p1) / 2, arm = k * (mid - b.x), tilt = this.gx * (mid - x0 - C / 2); let z = cell(c); E.y[z] -= k; E.w[z] -= arm; E.fy[z] += k * C * (this.gy * C / 2 - tilt); z = cell(c - W); E.y[z] += k; E.w[z] += arm; E.fy[z] += k * C * (this.gy * C / 2 + tilt); }
        }
        for (let i = Math.max(1, Math.floor((lx - ox) / C)); i <= Math.min(W - 2, Math.floor((hx - ox) / C)); i++) for (let e = 0; e < 3; e++) {      // wie viel Fläche jeder Zelle liegt im Körper
          const [a, d] = this.cut(q, ox + (i + (e + .5) / 3) * C, true); if (d > a) for (let j = Math.max(0, Math.floor((a - oy) / C)); j <= Math.min(H - 1, Math.floor((d - oy) / C)); j++) { const y0 = oy + j * C; E.in[cell(j * W + i)] += (Math.min(d, y0 + C) - Math.max(a, y0)) * C / 3; }
        }
      }
    }
    for (let c = W; c < N - W; c++) {
      if (!head[c]) continue; const b = E.b[head[c]]; let room = 1; for (let e = head[c]; e; e = E.next[e]) room -= E.in[e] / (C * C); if (bu[c] + bu[c + 1] + bv[c] + bv[c + W] > 3.98) wet[c] = 0; else if (!wet[c] && open[c] && den[c] > rest * this.WET * Math.max(.02, room)) wet[c] = 1;      // neben einem Körper bleibt oft kein Platz für ein ganzes Teilchen, nass ist es dort trotzdem
      if (bu[c] > .95) u[c] = b.vx - b.w * (oy + ((c / W | 0) + .5) * C - b.y); if (bv[c] > .95) v[c] = b.vy + b.w * (ox + (c % W + .5) * C - b.x);
    }
    const G = Math.hypot(this.gx, this.gy); for (let c = W; c < N - W; c++) {
      if (!head[c]) continue; let high = 0; if (wet[c] && (open[c - 1] && !wet[c - 1] || open[c + 1] && !wet[c + 1] || open[c - W] && !wet[c - W] || open[c + W] && !wet[c + W])) { let room = 1; for (let e = head[c]; e; e = E.next[e]) room -= E.in[e] / (C * C); high = clamp((den[c] / (rest * Math.max(.25, room)) - .5) * 1.33, -.67, 1); if (!high) high = 1e-6; }      // Wasserlinie über der Mitte dieser Zelle, in Zellen
      if (wet[c]) for (let e = head[c]; e; e = E.next[e]) {      // Der Druck gilt für die Mitte der Zelle, die Haut des Körpers liegt daneben: Unterschied nach dem Satz von Gauß
        const q = E.b[e], A = Math.min(E.in[e], C * C), fx = (E.fx[e] - this.gx * A) * dt, fy = (E.fy[e] - this.gy * A) * dt, at = Math.max(high, this.EDGE), full = high ? C * C * G * dt : 0, ex = E.x[e] * full, ey = E.y[e] * full, now = high ? (ex * high + fx) * ex + (ey * high + fy) * ey : 1, gx = now < 0 ? -ex * at : fx + ex * (high && high - at), gy = now < 0 ? -ey * at : fy + ey * (high && high - at), x = ox + (c % W + .5) * C - q.x, y = oy + ((c / W | 0) + .5) * C - q.y; if (!q.fixed) { q.ux += gx * q.im; q.uy += gy * q.im; } q.uw += (x * gy - y * gx) * q.ii;
      }
    }
  }
  cut(q, at, tall) {                                      // von wo bis wo geht eine Gerade durch dieses Teil?
    if (q.r) { const d = at - (tall ? q.x : q.y), k = q.r * q.r - d * d, m = tall ? q.y : q.x; if (k <= 0) return [0, 0]; const s = Math.sqrt(k); return [m - s, m + s]; }
    const A = tall ? q.X : q.Y, B = tall ? q.Y : q.X; let lo = 1e9, hi = -1e9; for (let i = 0; i < q.n; i++) { const j = i + 1 < q.n ? i + 1 : 0, a = A[i] - at, b = A[j] - at; if (a < 0 === b < 0) continue; const s = B[i] + (B[j] - B[i]) * a / (a - b); if (s < lo) lo = s; if (s > hi) hi = s; } return lo < hi ? [lo, hi] : [0, 0];
  }
  seep(t, b) {                                            // Liegt ein Körper auf dem Boden oder auf einem anderen, passt kein Teilchen darunter. Echtes Wasser sickert hinein und hebt ihn trotzdem.
    const dry = 1 - b.down * t.C / Math.max(1, b.x1 - b.x0), g = this.gy; if (dry < .25 || g < 300) return; const m = t.s * 1.5, a = b.x0 - m, e = b.x1 + m, l = a > 2 ? t.surface(t.X + a) - t.Y : 1e9, q = e < this.w - 2 ? t.surface(t.X + e) - t.Y : 1e9, L = l > 1e8 ? q : l, Q = q > 1e8 ? l : q; if (Math.min(L, Q) > 1e8) return;
    const n = 6, k = (b.x1 - b.x0) / n; let A = 0, M = 0; for (let i = 0; i < n; i++) { const x = b.x0 + (i + .5) * k, y = lerp(L, Q, (x - a) / (e - a)); for (const p of b.parts) { const [o, u] = this.cut(p, x, true), d = (u - Math.max(o, y)) * k; if (d > 0) { A += d; M += d * (x - b.x); } } }
    const F = A * g, less = F + b.ay / b.im, part = Math.min(1, dry * 1.3) * Math.min(1, b.side / Math.max(1e-6, b.flank) * 2); if (A <= 0 || less <= 0) return; b.ay -= less * part * b.im; b.aw -= M / A * less * part * b.ii;
  }
  solve(t, dt) {                                          // wie Tank.solve, nur dass der Druck auch die Körper bewegt
    const { u, v, den, wet, open, fu, fv, W, H, C, rest } = t, push = this.PUSH * C / dt, S = t.probe ? t.sum1 && t.sum1.length === W * H ? t.sum1.fill(0) : (t.sum1 = new Float32Array(W * H)) : null, { bu, bv, head, E, P } = this, { b: eb, x: ex, y: ey, w: ew, next } = E; let m = 0;
    if (!t.list || t.list.length < W * H) t.list = new Int32Array(W * H); const L = t.list, K = this.K && this.K.length === W * H ? this.K : (this.K = new Float32Array(W * H)), Z = this.Z && this.Z.length === W * H ? this.Z : (this.Z = new Float32Array(W * H));
    for (let odd = 0; odd < 2; odd++) for (let c = W; c < W * (H - 1); c++) if (wet[c] && (c % W + (c / W | 0) & 1) === odd) {
      L[m++] = c; const l = open[c - 1] * fu[c], r = open[c + 1] * fu[c + 1], o = open[c - W] * fv[c], a = open[c + W] * fv[c + W], top = l && !wet[c - 1] || r && !wet[c + 1] || o && !wet[c - W] || a && !wet[c + W], my = head[c]; let fill = 1; for (let e = my; e; e = next[e]) fill -= E.in[e] / (C * C); fill = Math.max(.25, fill);
      const g = Z[c] = top ? 1 / clamp((den[c] / (rest * fill) - .5) * 1.33, this.EDGE, 1) : 1;      // an der Wasserlinie: wie weit ist es von der Mitte der Zelle bis zur Luft? So schwimmt alles auf den Bildpunkt genau
      if (!top && !my) { K[c] = l + r + o + a; continue; } let k = l * (1 - bu[c]) * (wet[c - 1] ? 1 : g) + r * (1 - bu[c + 1]) * (wet[c + 1] ? 1 : g) + o * (1 - bv[c]) * (wet[c - W] ? 1 : g) + a * (1 - bv[c + W]) * (wet[c + W] ? 1 : g);
      for (let e = my; e; e = next[e]) { const b = eb[e]; k += b.fi * (ex[e] * ex[e] + ey[e] * ey[e]) + b.fw * ew[e] * ew[e]; } K[c] = my ? -k : k;
    }
    const press = (c, p, my) => {                         // p mehr Druck in dieser Zelle: Wasser und Körper weichen aus
      const g = Z[c], l = open[c - 1] * fu[c], r = open[c + 1] * fu[c + 1], o = open[c - W] * fv[c], a = open[c + W] * fv[c + W];
      if (!my) { if (g === 1) { u[c] -= l * p; u[c + 1] += r * p; v[c] -= o * p; v[c + W] += a * p; } else { u[c] -= l * p * (wet[c - 1] ? 1 : g); u[c + 1] += r * p * (wet[c + 1] ? 1 : g); v[c] -= o * p * (wet[c - W] ? 1 : g); v[c + W] += a * p * (wet[c + W] ? 1 : g); } return; }
      if (l && bu[c] < 1) u[c] -= p * (wet[c - 1] ? 1 : g); if (r && bu[c + 1] < 1) u[c + 1] += p * (wet[c + 1] ? 1 : g); if (o && bv[c] < 1) v[c] -= p * (wet[c - W] ? 1 : g); if (a && bv[c + W] < 1) v[c + W] += p * (wet[c + W] ? 1 : g);
      for (let e = my; e; e = next[e]) { const b = eb[e], i = p * b.fi; b.ux += ex[e] * i; b.uy += ey[e] * i; b.uw += ew[e] * p * b.fw; }
    };
    for (let c = 0; c < W * H; c++) { if (!wet[c] || !K[c]) P[c] = 0; else if (P[c] > 0) press(c, P[c] *= this.KEEP, head[c]); else P[c] = 0; }      // der Druck von eben ist fast schon richtig: damit anfangen
    const F = t.rand && t.rand.length >= W * H ? t.rand : (t.rand = new Int32Array(W * H)), D = t.need && t.need.length >= W * H ? t.need : (t.need = new Float64Array(W * H)), cut = [0, 0, 0, 0]; let full = 0, edge = 0;      // Zellen mitten im Wasser brauchen keine Fallunterscheidung, das sind die meisten
    for (let odd = 0, z = 0; odd < 2; odd++) { for (; z < m; z++) { const c = L[z]; if ((c % W + (c / W | 0) & 1) !== odd) break; const more = den[c] - rest; D[c] = more > 0 ? push * more : 0; if (K[c] === 4 && Z[c] === 1) L[full++] = c; else F[edge++] = c; } cut[odd * 2] = full; cut[odd * 2 + 1] = edge; }
    for (let turn = 0; turn < this.TURNS; turn++) for (let odd = 0; odd < 2; odd++) { for (let z = odd ? cut[0] : 0, e = cut[odd * 2]; z < e; z++) { const c = L[z], p = (D[c] - u[c + 1] + u[c] - v[c + W] + v[c]) * .4625; P[c] += p; u[c] -= p; u[c + 1] += p; v[c] -= p; v[c + W] += p; } for (let z = odd ? cut[1] : 0, last = cut[odd * 2 + 1]; z < last; z++) {
      const c = F[z], more = den[c] - rest, k = K[c];
      if (k >= 0) { if (!k) continue; const p = (D[c] - u[c + 1] + u[c] - v[c + W] + v[c]) / k * 1.85; P[c] += p; press(c, p, 0); continue; }
      if (k > -.04) continue; let d = open[c + 1] * fu[c + 1] * (1 - bu[c + 1]) * u[c + 1] - open[c - 1] * fu[c] * (1 - bu[c]) * u[c] + open[c + W] * fv[c + W] * (1 - bv[c + W]) * v[c + W] - open[c - W] * fv[c] * (1 - bv[c]) * v[c]; if (more > 0) d -= push * more;
      for (let e = head[c]; e; e = next[e]) { const b = eb[e]; d += ex[e] * b.ux + ey[e] * b.uy + ew[e] * b.uw; }
      const q = Math.max(0, P[c] + d / k * 1.7), p = q - P[c]; P[c] = q; if (p) press(c, p, head[c]);
    } }
    if (S) S.set(P);
    if (S) { const o = t.head && t.head.length === W * H ? t.head : (t.head = new Float32Array(W * H)), q = C / dt; for (let c = 0; c < W * H; c++) o[c] += (Math.max(0, S[c]) * q - o[c]) * .25; }
    for (const b of this.live) { b.ax = (b.ux - b.sx) / dt; b.ay = (b.uy - b.sy) / dt; b.aw = (b.uw - b.sw) / dt; b.wa = b.wx = b.wy = b.ws = b.down = b.side = b.flank = 0; }
    for (let c = W; c < W * (H - 1); c++) for (let e = head[c]; e; e = next[e]) { const b = eb[e], k = Math.abs(ex[e]) + Math.abs(ey[e]); if (!k) continue; b.wa += k; if (wet[c]) { b.ws += k; b.wx += k * (u[c] + u[c + 1]) / 2; b.wy += k * (v[c] + v[c + W]) / 2; } }
    for (let c = W; c < W * H; c++) for (let e = head[c]; e; e = next[e]) { const b = eb[e]; b.flank += Math.abs(ex[e]); if (wet[c]) { b.side += Math.abs(ex[e]); if (ey[e] < 0) b.down -= ey[e]; } }
    for (const b of this.live) if (!b.fixed && b.side) this.seep(t, b);
    for (const b of this.live) { b.sub = b.wa ? b.ws / b.wa : 0; if (!b.ws) continue; const k = this.DRAG * b.sub / Math.max(.35, b.dens); b.ax += (b.wx / b.ws - b.vx) * k; b.ay += (b.wy / b.ws - b.vy) * k; b.aw -= b.w * k * 1.5; }      // Reibung am Wasser: nimmt mit und beruhigt
  }
}
Object.assign(Bodies.prototype, { WET: .15, TURNS: 26, DRAG: .8, EDGE: .05, KEEP: .9, PUSH: .05 });

/* ---- Bild ---- */
const Wood = {                                            // zeichnet Körper; x-Ray: nur der Umriss, dazu Kräfte und Berührungen
  path(c, b) { c.beginPath(); for (const q of b.parts) { if (q.r) { c.moveTo(q.lx + q.r, q.ly); c.arc(q.lx, q.ly, q.r, 0, 7); } else { q.L.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } } },
  rope(c, w, j) {
    const p = [j.a ? j.a.world(...j.p) : j.p, ...j.nodes.map(b => [b.x, b.y]), j.b ? j.b.world(...j.q) : j.q], line = () => { c.beginPath(); c.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); c.lineTo(...p[p.length - 1]); c.stroke(); };
    c.save(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#4a2a0e'; c.lineWidth = 6; line(); c.strokeStyle = '#b98547'; c.lineWidth = 4.4; line(); c.beginPath(); let rest = 2;      // gedrehte Stränge: kurze schräge Striche quer übers Seil
    for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1], u = p[i][0] - x, v = p[i][1] - y, l = Math.hypot(u, v); if (l < .01) continue; const a = u / l, b = v / l; for (; rest < l; rest += 4.4) { const m = x + a * rest, n = y + b * rest; c.moveTo(m - a * 1.5 + b * 1.7, n - b * 1.5 - a * 1.7); c.lineTo(m + a * 1.5 - b * 1.7, n + b * 1.5 + a * 1.7); } rest -= l; }
    c.lineWidth = 1.5; c.strokeStyle = '#f0cf98'; c.stroke(); c.restore();
    for (const [e, q] of [[j.a, p[0]], [j.b, p[p.length - 1]]]) { c.fillStyle = e ? '#6b4320' : '#f4f0ff'; c.beginPath(); c.arc(q[0], q[1], e ? 3.6 : 6, 0, 7); c.fill(); if (!e) { c.fillStyle = '#6d59b8'; c.beginPath(); c.arc(q[0], q[1], 2.6, 0, 7); c.fill(); } }
  },
  body(c, b) {                                            // Maserung und Rundungen kommen aus stoffe.js, das Licht steht fest im Raum
    if (this.special && this.special(c, b)) return; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.lineJoin = 'round'; const n = b.id % 3, W = b.bw, H = b.bh, S = Stoff, line = (w, col) => { c.lineWidth = w; c.strokeStyle = col; c.stroke(); }, inside = fill => { c.save(); c.clip(); fill(); c.restore(); };
    if (!S.able && b.kind !== 'eis') { this.path(c, b); c.fillStyle = { stein: '#969db6', kugel: '#4a5068', ball: ['#f5304f', '#1f6cf0', '#ff9f12'][n], boot: ['#ea3640', '#2272ea', '#12a273'][n] }[b.kind] || '#d09a58'; c.fill(); S.light(c, b.a, Math.max(W || 0, H || 0, b.r || 0, b.rad || 0, b.len || 0) * .6 || 20); line(1.2, 'rgba(40, 18, 20, .75)'); c.restore(); return; }
    if (b.kind === 'kiste') {
      c.drawImage(S.crate(W, H, n, b.id % 4), -W / 2 - 1, -H / 2 - 1, W + 2, H + 2); this.path(c, b); S.light(c, b.a, Math.max(W, H) * .6); S.relief(c, b.parts[0].L || [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]], b.a, Math.max(1.6, W * .035), .75);
    } else if (b.kind === 'stein') {
      const m = Math.max(W, H) * 1.1, L = b.parts[0].L; this.path(c, b); inside(() => c.drawImage(S.stone(), (b.id * 37) % 90, (b.id * 53) % 90, Math.min(160, m * 2), Math.min(160, m * 2), -m / 2, -m / 2, m, m)); if (L) S.relief(c, L, b.a, Math.min(W, H) * .2, .42); this.path(c, b); S.light(c, b.a, m * .55, 1.15); line(1.2, 'rgba(28, 28, 48, .75)');
    } else if (b.kind === 'eis') {                       // durchsichtig: innen schimmert es hell, die Kanten brechen das Licht
      const g = c.createLinearGradient(-W * .4, -H / 2, W * .4, H / 2), L = b.parts[0].L; g.addColorStop(0, 'rgba(236, 251, 255, .78)'); g.addColorStop(.5, 'rgba(158, 220, 250, .42)'); g.addColorStop(1, 'rgba(120, 196, 246, .62)'); this.path(c, b); c.fillStyle = g; c.fill(); if (L) { S.relief(c, L, b.a, Math.min(W, H) * .13, .62, '6, 74, 150'); this.path(c, b); c.save(); c.clip(); c.lineWidth = Math.min(W, H) * .3; c.strokeStyle = 'rgba(226, 249, 255, .2)'; c.stroke(); c.restore(); } this.path(c, b); line(1.3, 'rgba(240, 252, 255, .95)');
      c.strokeStyle = 'rgba(255, 255, 255, .75)'; c.lineWidth = 1.1; c.beginPath(); const a = n - 1; c.moveTo(-W * .26, H * (.1 + .08 * a)); c.lineTo(-W * .05, -H * .02); c.lineTo(W * .08, H * .18); c.moveTo(-W * .05, -H * .02); c.lineTo(W * .12, -H * (.2 + .05 * a)); c.stroke(); c.fillStyle = 'rgba(255, 255, 255, .7)'; for (let i = 0; i < 6; i++) { const q = i * 2.4 + b.id, e = .1 + .05 * i; c.beginPath(); c.arc(Math.cos(q) * W * e, Math.sin(q) * H * e, Math.max(.6, W * (.012 + .008 * (i % 3))), 0, 7); c.fill(); } c.rotate(-b.a); c.fillStyle = 'rgba(255, 255, 255, .8)'; c.beginPath(); c.ellipse(-W * .2, -H * .24, W * .12, H * .045, -.5, 0, 7); c.fill();
    } else if (b.kind === 'ball' || b.kind === 'kugel') {
      const R = b.r, k = R * 256 / 252, on = b.kind === 'ball'; if (on) c.drawImage(S.beach(n), -k, -k, k * 2, k * 2); else { c.rotate(-b.a); c.drawImage(S.iron(), -k, -k, k * 2, k * 2); c.rotate(b.a); c.drawImage(S.rust(), -k, -k, k * 2, k * 2); } c.rotate(-b.a); c.drawImage(S.shine(), -k, -k, k * 2, k * 2); c.beginPath(); c.arc(0, 0, R - .4, 0, 7); line(.9, on ? 'rgba(52, 14, 60, .5)' : 'rgba(10, 10, 24, .7)');
    } else if (b.kind === 'brett') { S.board(c, S.wood('#efbf7f', '#a9682f'), -W / 2, -H / 2, W, H, b.id); this.path(c, b); S.light(c, b.a, H * .6, .9); if (b.parts[0].L) S.relief(c, b.parts[0].L, b.a, Math.max(1.4, H * .14), .7); this.path(c, b); line(.9, 'rgba(58, 26, 8, .75)'); for (const x of [-1, 1]) S.nail(c, x * (W / 2 - Math.min(8, W * .1)), 0, Math.max(1, Math.min(1.8, H * .12))); }
    else if (b.kind === 'boot') {
      const [o, l, r] = b.parts.map(q => q.L), ink = ['#ea3640', '#2272ea', '#12a273'][n], t = b.wall, y0 = l[0][1], y1 = Math.max(...o.map(q => q[1])), tall = y1 - y0, k = (o[0][1] - y0) / (tall || 1), hull = [l[0], l[1], [lerp(l[1][0], l[2][0], k), o[0][1]], [lerp(r[0][0], r[3][0], k), o[0][1]], r[0], r[1], r[2], l[3]], rim = () => { c.beginPath(); hull.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }; rim(); c.fillStyle = ink; c.fill();
      inside(() => { const w = b.len, band = (y, h, col) => { c.fillStyle = col; c.fillRect(-w, y, w * 2, h); }; band(y1 - tall * .3, tall * .4, 'rgba(24, 6, 40, .5)'); band(y1 - tall * .3 - 1.4, 1.4, 'rgba(255, 255, 255, .75)'); for (let i = 1; i < 5; i++) { const y = y0 + t * .55 + i * tall * .155; band(y, 1, 'rgba(20, 4, 40, .3)'); band(y + 1, .8, 'rgba(255, 255, 255, .2)'); } c.drawImage(S.wood('#f3cd92', '#b9793a'), 0, 0, Math.min(510, w * 2), 30, -w / 2, y0 - 1, w, t * .55 + 1); band(y0 + t * .55, 1.1, 'rgba(40, 10, 10, .6)'); });
      rim(); S.light(c, b.a, b.len * .42, .95); inside(() => { c.lineWidth = 3; c.strokeStyle = 'rgba(255, 246, 228, .5)'; c.beginPath(); c.moveTo(...l[3]); c.lineTo(...l[0]); c.moveTo(...hull[2]); c.lineTo(...hull[3]); c.stroke(); c.lineWidth = 4; c.strokeStyle = 'rgba(24, 6, 40, .35)'; c.beginPath(); c.moveTo(...l[3]); c.lineTo(...r[2]); c.lineTo(...r[1]); c.stroke(); }); rim(); line(1, 'rgba(36, 8, 34, .7)');
    } else if (b.kind === 'rad') {
      const R = b.rad, w = R * .11, tex = S.wood('#eab673', '#a5632b'), ring = (r, u, col) => { c.beginPath(); c.arc(0, 0, r, 0, 7); line(u, col); }; ring(R * .66, w, '#5b3010'); ring(R * .66, w - 2, '#c98a48'); ring(R * .66 + w * .2, w * .16, 'rgba(255, 232, 190, .35)'); ring(R * .66 - w * .25, w * .2, 'rgba(50, 20, 0, .3)');
      for (const q of b.parts.slice(1)) { const p = q.L, a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), h = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) * 1.25; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); inside(() => { c.translate(...p[0]); c.rotate(a); c.drawImage(tex, 20, 40, Math.min(480, l * 2 + 20), Math.min(200, h * 2), -5, -h * .1, l + 10, h); }); S.relief(c, p, b.a, 1.8, .7); c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); line(1, 'rgba(58, 26, 8, .8)'); }
      c.beginPath(); c.arc(0, 0, R * .24, 0, 7); inside(() => c.drawImage(tex, 60, 30, R, R, -R * .25, -R * .25, R * .5, R * .5)); S.light(c, b.a, R * .24); line(1.4, 'rgba(58, 26, 8, .85)'); c.rotate(-b.a); c.drawImage(S.iron(), -R * .11, -R * .11, R * .22, R * .22); c.drawImage(S.shine(), -R * .11, -R * .11, R * .22, R * .22);
    } else if (b.kind === 'wippe') { const tex = S.wood('#efc07f', '#ab6a30'), l = b.len; this.path(c, b); inside(() => c.drawImage(tex, 0, 10, 510, 240, -l / 2, -b.deep, l, l * .47)); for (const q of b.parts) S.relief(c, q.L, b.a, 1.8, .7); this.path(c, b); line(1, 'rgba(58, 26, 8, .8)'); c.translate(-b.off[0], -b.off[1]); c.rotate(-b.a); c.drawImage(S.iron(), -9, -9, 18, 18); c.drawImage(S.shine(), -9, -9, 18, 18); }
    c.restore();
  },
  shadow(c, w) { c.fillStyle = '#000'; for (const b of w.list) if (!b.thin) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); this.path(c, b); c.fill(); c.restore(); } },      // nur die Umrisse, für die Schattenkarte
  draw(c, w) { for (const j of w.joints) if (j.nodes) this.rope(c, w, j); for (const b of w.list) if (!b.thin) this.body(c, b); },
  xray(c, w, force) {                                     // gelb: wo sie sich berühren; Pfeile: so stark drückt das Wasser (hell) gegen das Gewicht (rot)
    for (const j of w.joints) if (j.nodes) this.rope(c, w, j); for (const b of w.list) if (!b.thin) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); this.path(c, b); c.fillStyle = 'rgba(255, 255, 255, .12)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ffffff'; c.stroke(); c.restore(); }
    c.fillStyle = '#ffe14a'; c.beginPath(); for (const q of w.cons) if (q.pn > 0 && !q.b.thin) { const x = q.b.x + q.rbx, y = q.b.y + q.rby; c.moveTo(x + 3, y); c.arc(x, y, 3, 0, 7); } c.fill(); if (!force) return;
    const G = Math.hypot(w.gx, w.gy) || 1, arrow = (x, y, u, v, col) => { const l = Math.hypot(u, v); if (l < 4) return; const e = Math.min(9, l * .5), a = u / l, b = v / l; c.strokeStyle = c.fillStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u - a * e, y + v - b * e); c.stroke(); c.beginPath(); c.moveTo(x + u, y + v); c.lineTo(x + u - a * e - b * e * .6, y + v - b * e + a * e * .6); c.lineTo(x + u - a * e + b * e * .6, y + v - b * e - a * e * .6); c.fill(); };
    for (const b of w.list) if (!b.thin && !b.fixed) { const k = clamp(Math.sqrt(b.m) * .9, 12, 70) / G, q = b.show = b.show || [0, 0], l = b.lift || q; for (const i of [0, 1]) q[i] += (l[i] - q[i]) * .1; const m = Math.min(1, 90 / (Math.hypot(...q) * k + 1)); arrow(b.x, b.y, w.gx * k, w.gy * k, '#ff6b7d'); arrow(b.x, b.y, q[0] * k * m, q[1] * k * m, '#7df0ff'); }
  }
};
