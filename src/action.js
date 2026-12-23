/* =====================================================================
   WUCHT  –  Räder, Federn, Strecken, Geschosse, Explosionen und Bruch
   Nur für engine/platsch-engine.js. Platsch selbst braucht das nicht,
   aber die Seiten rennen/ und waffen/. Baut auf bodies.js auf:
   Rad       sitzt an einer Feder, die nur in eine Richtung nachgibt. Der
             Motor dreht es, den Vortrieb macht allein die Reibung.
   Strecke   eine Linie aus vielen Stücken, beliebig lang, auch als Looping.
             Fest ist nur die Seite, von der man kommt.
   Geschoss  Wer in einem Schritt weiter fliegt, als er groß ist, tastet
             seinen Weg vorher ab. So geht keine Kugel durch eine Wand.
   Bruch     Ein Aufprall überträgt Schwung. Ist er größer, als der Körper
             aushält, zerfällt er um die getroffene Stelle in Splitter.
             Ein Schnitt teilt genau an einer Geraden.
   Explosion schiebt weg, was sie sieht. Hinter einer Mauer ist Schutz.
   ===================================================================== */
Object.assign(MATTER, {                                   // tough: so viel Schwung je Fläche hält es aus
  glas: { name: 'Glas', dens: 1.1, mu: .4, hop: .03, tough: 170 }, fass: { name: 'Fass', dens: .8, mu: .5, hop: .1, tough: 420 }, dose: { name: 'Dose', dens: .4, mu: .5, hop: .15 },
  reifen: { name: 'Reifen', dens: .5, mu: 1.6, hop: .05 }, wagen: { name: 'Wagen', dens: .55, mu: .3, hop: .05 }, rakete: { name: 'Rakete', dens: 1.6, mu: .4, hop: 0 }, bombe: { name: 'Bombe', dens: 2, mu: .6, hop: .15 }, pfosten: { name: 'Pfosten', dens: 1, mu: .6, hop: 0 }
});
for (const [k, tough] of [['kiste', 330], ['brett', 300], ['stein', 1500], ['eis', 260], ['boot', 420]]) if (MATTER[k]) MATTER[k].tough = tough;

const Shape = {
  area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a) / 2; },
  half(p, x, y, nx, ny) {                                 // was von einem Vieleck auf der Seite liegt, in die n zeigt
    const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], d = (a[0] - x) * nx + (a[1] - y) * ny, e = (b[0] - x) * nx + (b[1] - y) * ny; if (d >= 0) out.push(a); if (d >= 0 !== e >= 0) { const t = d / (d - e); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out;
  },
  outline(q) { if (!q.r) return q.L.map(v => v.slice()); const n = Math.max(12, Math.min(24, q.r | 0)); return Array.from({ length: n }, (_, i) => [q.lx + Math.cos(i / n * 2 * Math.PI) * q.r, q.ly + Math.sin(i / n * 2 * Math.PI) * q.r]); },
  cross(x0, y0, x1, y1, x2, y2, x3, y3) { const a = x1 - x0, b = y1 - y0, c = x3 - x2, d = y3 - y2, k = a * d - b * c; if (Math.abs(k) < 1e-9) return -1; const t = ((x2 - x0) * d - (y2 - y0) * c) / k, u = ((x2 - x0) * b - (y2 - y0) * a) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1; }      // wo schneidet die erste Strecke die zweite?
};

/* ---- Strecke: viele kurze Stücke, nach x in Fächer sortiert ---- */
class Track {
  constructor() { this.segs = []; this.tips = []; this.lines = []; this.box = new Map(); this.B = 96; }
  add(points, { mu = .6, hop = 0, layer = 0, both = false } = {}) {      // Die feste Seite liegt rechts vom Weg: Von links nach rechts gezeichnet, steht man oben drauf
    const line = { points, layer, both, on: true, rock: { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, mu, hop, id: 0, dx: 0, dy: 0, dc: 1, ds: 0 } }; this.lines.push(line);
    let last = null; const far = 34, join = (p, s) => { if (both) { p.next = s; s.prev = p; return; } const up = s.tx * p.nx + s.ty * p.ny; if (!p.next) { p.next = s; p.over = up > 1e-4 ? far : 0; } if (!s.prev) { s.prev = p; s.early = up > 1e-4 ? far : 0; } }, same = (x, y, u, v) => Math.abs(x - u) + Math.abs(y - v) < .5;
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1], l = Math.hypot(x1 - x0, y1 - y0); if (l < .01) continue; const s = { x0, y0, x1, y1, l, tx: (x1 - x0) / l, ty: (y1 - y0) / l, nx: (y1 - y0) / l, ny: -(x1 - x0) / l, line, id: this.segs.length, prev: null, next: null, early: 0, over: 0 }; this.segs.push(s); if (last) join(last, s); else if (!both) for (const q of this.segs) if (q !== s && !q.line.both && same(q.x1, q.y1, x0, y0)) join(q, s); last = s;      // early, over: Steigt der Nachbar an, gilt die Gerade schon ein Stück davor. An einer Kuppe nicht, sonst bliebe ein Rad an der Naht hängen
     
      for (let k = Math.floor((Math.min(x0, x1) - 40) / this.B); k <= Math.floor((Math.max(x0, x1) + 40) / this.B); k++) { if (!this.box.has(k)) this.box.set(k, []); this.box.get(k).push(s); }
    } if (last && !both) for (const q of this.segs) if (q !== last && !q.line.both && same(q.x0, q.y0, last.x1, last.y1)) join(last, q); return line;
  }
  drop(line) { this.lines = this.lines.filter(q => q !== line); const old = this.lines; Object.assign(this, new Track()); for (const q of old) { const l = this.add(q.points, { layer: q.layer, both: q.both }); this.lines.pop(); this.lines.push(Object.assign(q, { rock: q.rock })); for (const s of this.segs) if (s.line === l) s.line = q; } }
  near(x0, x1, y0, y1, layer, out) {                      // Stücke in diesem Rechteck
    const a = Math.floor(x0 / this.B), b = Math.floor(x1 / this.B), mark = this.mark = (this.mark || 0) + 1; out.length = 0;
    for (let k = a; k <= b; k++) for (const s of this.box.get(k) || []) if (s.seen !== mark && s.line.on && (!s.line.layer || s.line.layer === layer) && Math.min(s.x0, s.x1) <= x1 && Math.max(s.x0, s.x1) >= x0 && Math.min(s.y0, s.y1) - 40 <= y1 && Math.max(s.y0, s.y1) >= y0) { s.seen = mark; out.push(s); } return out;
  }
}

/* ---- Rad an einer Feder ---- */
class Wheel {
  constructor(a, b, axis, { hz = 4, damp = .7, up = 16, down = 12 } = {}) { const [x, y] = [b.x, b.y]; Object.assign(this, { kind: 'wheel', a, b, p: a.local(x, y), q: [0, 0], axis, hz, damp, up, down, speed: 0, force: 0, ix: 0, iy: 0, is: 0, il: 0, ih: 0, im: 0, gone: 0 }); }
  arms() { const { a } = this, c = Math.cos(a.a), s = Math.sin(a.a), ax = this.ux = this.axis[0] * c - this.axis[1] * s, ay = this.uy = this.axis[0] * s + this.axis[1] * c; this.s1 = (this.sx + this.rax) * ay - (this.sy + this.ray) * ax; this.s2 = this.rbx * ay - this.rby * ax; this.a1 = (this.sx + this.rax) * ax + (this.sy + this.ray) * ay; this.a2 = this.rbx * ax + this.rby * ay; }
  warm(w) { w.ends(this); this.arms(); this.push(this.is + this.il - this.ih, this.ix); this.a.w -= this.im * this.a.ii; this.b.w += this.im * this.b.ii; }
  push(along, side) { const { a, b, ux, uy } = this, x = along * ux - side * uy, y = along * uy + side * ux; a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (along * this.s1 + side * this.a1) * a.ii; b.vx += x * b.im; b.vy += y * b.im; b.w += (along * this.s2 + side * this.a2) * b.ii; }
  tie(w, soft, h, bias) {
    w.ends(this); this.arms(); const { a, b, ux, uy } = this, m = a.im + b.im, C = this.gone = this.sx * ux + this.sy * uy, k = 1 / (m + a.ii * this.s1 ** 2 + b.ii * this.s2 ** 2), rate = () => ux * (b.vx - a.vx) + uy * (b.vy - a.vy) + this.s2 * b.w - this.s1 * a.w;
    const most = this.force * h, was = this.im; this.im = clamp(was - (b.w - a.w - this.speed) / (a.ii + b.ii), -most, most); a.w -= (this.im - was) * a.ii; b.w += (this.im - was) * b.ii;
    const f = Bodies.soft(this.hz, this.damp, h); let p = -k * f.mass * (rate() + f.rate * C) - f.keep * this.is; this.is += p; this.push(p, 0);      // die Feder
    const end = (d, v, i) => { let go = 0, mass = 1, keep = 0; if (d > 0) go = d / h; else if (bias) { go = soft.rate * d; mass = soft.mass; keep = soft.keep; } return Math.max(0, i - k * mass * (v + go) - keep * i); };      // Anschläge: weiter gibt sie nicht nach
    p = end(C + this.up, rate(), this.il); this.push(p - this.il, 0); this.il = p; p = end(this.down - C, -rate(), this.ih); this.push(this.ih - p, 0); this.ih = p;
    const e = -this.sx * uy + this.sy * ux, v = -uy * (b.vx - a.vx) + ux * (b.vy - a.vy) + this.a2 * b.w - this.a1 * a.w, q = 1 / (m + a.ii * this.a1 ** 2 + b.ii * this.a2 ** 2); p = bias ? -q * soft.mass * (v + soft.rate * e) - soft.keep * this.ix : -q * v; this.ix += p; this.push(0, p);      // quer dazu bleibt es, wo es ist
  }
}
/* ---- Feder zwischen zwei Punkten: zieht und drückt ---- */
class Spring {
  constructor(w, a, b, p, q, { length, hz = 2.5, damp = .15 } = {}) { Object.assign(this, { kind: 'spring', a, b, p, q, hz, damp, ix: 0, iy: 0 }); w.ends(this); this.len = length || Math.hypot(this.sx, this.sy); }
  dir(w) { w.ends(this); const l = this.l = Math.hypot(this.sx, this.sy) || 1; this.nx = this.sx / l; this.ny = this.sy / l; return this.a || w.rock; }
  push(a, p) { const { b, nx, ny } = this; a.vx -= nx * p * a.im; a.vy -= ny * p * a.im; a.w -= (this.rax * ny - this.ray * nx) * p * a.ii; b.vx += nx * p * b.im; b.vy += ny * p * b.im; b.w += (this.rbx * ny - this.rby * nx) * p * b.ii; }
  warm(w) { this.push(this.dir(w), this.ix); }
  tie(w, soft, h) { const a = this.dir(w), { b, nx, ny, rax, ray, rbx, rby } = this, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, k = 1 / (a.im + b.im + a.ii * ca * ca + b.ii * cb * cb), v = (b.vx - b.w * rby - a.vx + a.w * ray) * nx + (b.vy + b.w * rbx - a.vy - a.w * rax) * ny, f = Bodies.soft(this.hz, this.damp, h), p = -k * f.mass * (v + f.rate * (this.l - this.len)) - f.keep * this.ix; this.ix += p; this.push(a, p); }
}

Object.assign(Bodies.prototype, {
  /* ---- Strecke unter einem Körper ---- */
  ride(b) {
    if (!b.im) return; const T = this.track, m = Math.min(36, b.reach), L = T.near(b.x0 - m, b.x1 + m, b.y0 - m, b.y1 + m, b.layer || 1, this.under || (this.under = [])), deep = 26, K = b.id + '|t'; if (!L.length) return;
    for (let k = 0; k < b.parts.length; k++) {
      const q = b.parts[k]; for (const s of L) {
        const R = s.line.rock; if (q.r) {                 // Kreis: nächster Punkt auf dem Stück
          const u = q.x - s.x0, v = q.y - s.y0, t = u * s.tx + v * s.ty, d = u * s.nx + v * s.ny, both = s.line.both;
          if (t >= -s.early && t <= s.l + s.over) { const n = both && d < 0 ? -1 : 1, e = d * n; if (e > -deep && e < q.r + m) this.hit(R, b, K + s.id + ',' + k, s.nx * n, s.ny * n, q.x - s.nx * n * q.r, q.y - s.ny * n * q.r, e - q.r); continue; }
          if (d < 0 && !both) continue; const p = s.prev; if (t < 0) { if (p && (q.x - p.x0) * p.tx + (q.y - p.y0) * p.ty < p.l) continue; const l = Math.hypot(u, v) || 1; if (l < q.r + m) this.hit(R, b, K + s.id + 'a' + k, u / l, v / l, s.x0, s.y0, l - q.r); continue; }
          if (s.next) continue; const x = q.x - s.x1, y = q.y - s.y1, l = Math.hypot(x, y) || 1; if (l < q.r + m) this.hit(R, b, K + s.id + 'e' + k, x / l, y / l, s.x1, s.y1, l - q.r); continue;
        }
        for (let i = 0; i < q.n; i++) { const u = q.X[i] - s.x0, v = q.Y[i] - s.y0, t = u * s.tx + v * s.ty, d = u * s.nx + v * s.ny, n = s.line.both && (b.x - s.x0) * s.nx + (b.y - s.y0) * s.ny < 0 ? -1 : 1; if (t >= -s.early && t <= s.l + s.over && d * n < m && d * n > -deep) this.hit(R, b, K + s.id + ',' + k + ',' + i, s.nx * n, s.ny * n, q.X[i], q.Y[i], d * n); }
        if (s.early) continue; const o = this.tip || (this.tip = [0, 0]), d = Bodies.skin(q, s.x0, s.y0, m, o); if (d < m && d > -deep && (-o[0] * s.nx - o[1] * s.ny > .3 || s.line.both)) this.hit(R, b, K + s.id + 'v' + k, -o[0], -o[1], s.x0, s.y0, d);      // eine Kuppe unter einer geraden Kante
      }
    }
  },
  /* ---- schnelle Körper tasten ihren Weg ab ---- */
  rush(dt) {
    for (const b of this.list) {
      if (!b.swift) continue; const v = Math.hypot(b.vx, b.vy), far = v * dt, r = b.r || Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2; if (far < Math.max(6, r * .5)) continue; const ux = b.vx / v, uy = b.vy / v; let best = 1e9;
      for (const e of [0, -.85, .85]) { const h = this.ray(b.x - uy * e * r, b.y + ux * e * r, b.x + ux * (far + r) - uy * e * r, b.y + uy * (far + r) + ux * e * r, b); if (h) best = Math.min(best, h.t * (far + r) - r * (e ? .5 : 1)); }
      if (best < far) { const go = Math.max(0, best - .5); b.x += ux * go; b.y += uy * go; b.place(); }
    }
  },
  /* ---- Strahl: der erste Treffer zwischen zwei Punkten ---- */
  ray(x0, y0, x1, y1, skip, solid) {
    const lx = Math.min(x0, x1), hx = Math.max(x0, x1), ly = Math.min(y0, y1), hy = Math.max(y0, y1), dx = x1 - x0, dy = y1 - y0; let t = 1.0001, hit = null; const take = (k, nx, ny, body) => { if (k >= 0 && k < t) { t = k; hit = { t: k, x: x0 + dx * k, y: y0 + dy * k, nx, ny, body }; } };
    for (const b of this.list) {
      if (b === skip || b.thin || b.x1 < lx || b.x0 > hx || b.y1 < ly || b.y0 > hy || skip && (this.apart.has(this.key(skip, b)) || skip.group & b.group) || solid && b.im && b.m < solid) continue;
      for (const q of b.parts) {
        if (q.r) { const u = x0 - q.x, v = y0 - q.y, A = dx * dx + dy * dy, B = u * dx + v * dy, C = u * u + v * v - q.r * q.r, D = B * B - A * C; if (D < 0 || C < 0) continue; const k = (-B - Math.sqrt(D)) / A; take(k, (u + dx * k) / q.r, (v + dy * k) / q.r, b); continue; }
        let a = 0, e = 1, at = -1, ok = true; for (let i = 0; i < q.n && ok; i++) { const d = (x0 - q.X[i]) * q.NX[i] + (y0 - q.Y[i]) * q.NY[i], g = dx * q.NX[i] + dy * q.NY[i]; if (Math.abs(g) < 1e-9) { if (d > 0) ok = false; } else { const k = -d / g; if (g < 0) { if (k > a) { a = k; at = i; } } else if (k < e) e = k; if (a > e) ok = false; } } if (ok && at >= 0) take(a, q.NX[at], q.NY[at], b);
      }
    }
    if (this.track) for (const s of this.track.near(lx, hx, ly, hy, skip && skip.layer || 1, this.over || (this.over = []))) { if (!s.line.both && dx * s.nx + dy * s.ny > 0) continue; const k = Shape.cross(x0, y0, x1, y1, s.x0, s.y0, s.x1, s.y1), n = dx * s.nx + dy * s.ny > 0 ? -1 : 1; take(k, s.nx * n, s.ny * n, null); }
    if (dx < 0) take(-x0 / dx, 1, 0, null); if (dx > 0) take((this.w - x0) / dx, -1, 0, null); if (dy > 0) take((this.h - y0) / dy, 0, -1, null); if (dy < 0 && !this.open) take(-y0 / dy, 0, 1, null);
    const L = this.land; if (L && L.busy) { const l = Math.hypot(dx, dy), o = [0, 0]; for (let d = 0, i = 0; d < l * Math.min(1, t) && i < 90; i++) { const e = this.dist(x0 + dx * d / l, y0 + dy * d / l, o); if (e < 1.2) { take(d / l, o[0], o[1], null); break; } d += Math.max(2, e * .9); } }
    return hit;
  },

  /* ---- Bruch ---- */
  LIMIT: 110, DUST: 230,
  after(dt) {
    const hurt = new Map(), bang = new Set(); for (const q of this.cons) {
      if (!q.fresh || !(q.top > 0) || q.was > -45) continue; const { a, b } = q, J = -q.was * q.mn; if (a.thin || b.thin) continue; if (this.tell && J > 9e3) this.tell('hit', { a: a.id ? a : null, b, x: q.x, y: q.y, force: J, speed: -q.was });
      for (const [k, o] of [[a, b], [b, a]]) { if (!k.id || !k.im) continue; k.shock = Math.max(k.shock || 0, J); if (k.touch && k.boom && !(o.group & k.group)) bang.add(k); if (k.tough && J > k.tough * k.area && (!hurt.has(k) || hurt.get(k).J < J)) hurt.set(k, { J, x: q.x, y: q.y, by: o }); }
    }
    for (const [b, q] of hurt) { if (bang.has(b)) continue; if (b.boom) { b.fuse = Math.min(b.fuse || 9, .03); continue; } const o = q.by, gone = this.shatter(b, q.x, q.y, clamp(3 + q.J / (b.tough * b.area) * 1.2 | 0, 4, 8), q.J); if (gone && o.swift && o.im) { o.vx = lerp(o.vx, o.sx, .62); o.vy = lerp(o.vy, o.sy, .62); } }
    for (const b of this.list) { if (b.fuse > 0 && (b.fuse -= dt) <= 0) bang.add(b); if (b.life !== undefined && (b.life -= dt) <= 0) b.out = true; if (b.push) { const c = Math.cos(b.a), s = Math.sin(b.a), e = Math.atan2(b.vy, b.vx) - b.a; b.vx += (c * b.push - this.gx) * dt; b.vy += (s * b.push - this.gy) * dt; b.w = Math.atan2(Math.sin(e), Math.cos(e)) * 9; if (this.tell) this.tell('trail', b); } }
    for (const b of bang) if (this.list.includes(b)) { this.drop(b); if (this.burst) this.burst(b); }
    if (this.list.some(b => b.out)) for (const b of this.list.filter(q => q.out)) this.drop(b);
    if (this.list.length > this.LIMIT) { const old = this.list.filter(b => b.look && b.life === undefined && b.area < 900).slice(0, this.list.length - this.LIMIT); for (const b of old) b.life = .4 + Math.random(); }
  },
  piece(b, p) {                                           // ein Stück aus einem Körper, mit seinem Bild und seinem Schwung
    const k = new Body(b.kind, b.x, b.y, [{ p }], { a: b.a, mu: b.mu, hop: b.hop * .5, dens: b.dens, layer: b.layer, look: b.look ? { ...b.look } : { kind: b.kind, bw: b.bw, bh: b.bh, r: b.r, rad: b.rad, id: b.id, u: 0, v: 0, paint: b.paint, ...(b.parts.length > 1 ? { parts: b.parts, off: b.off, len: b.len, wall: b.wall } : {}) } }); k.look.u += k.off[0]; k.look.v += k.off[1]; if (b.tough && k.area > 1100) k.tough = b.tough * 1.5; if (k.area < 620) k.life = 2.2 + Math.random() * 2.6; k.vx = b.vx - b.w * (k.y - b.y); k.vy = b.vy + b.w * (k.x - b.x); k.w = b.w; if (b.shards) Object.assign(k, b.shards); return k;      // shards: was für alle Bruchstücke gelten soll
  },
  shatter(b, x, y, n = 5, force = 0) {
    const [u, v] = b.local(x, y), out = [], seeds = []; for (let i = 0; i < n; i++) { const a = (i + Math.random() * .8) / n * 2 * Math.PI, d = b.far * (i % 2 ? .3 + Math.random() * .2 : .65 + Math.random() * .4); seeds.push([u * .55 + Math.cos(a) * d, v * .55 + Math.sin(a) * d]); }
    for (const q of b.parts) { const p = Shape.outline(q); for (const s of seeds) { let z = p; for (const t of seeds) if (t !== s && z.length > 2) z = Shape.half(z, (s[0] + t[0]) / 2, (s[1] + t[1]) / 2, s[0] - t[0], s[1] - t[1]); if (z.length > 2) out.push(z); } }
    this.drop(b); const kick = Math.min(260, force * b.im * .35), all = []; for (const p of out) { if (Shape.area(p) < this.DUST || this.list.length > this.LIMIT * 1.15) { if (Shape.area(p) > 40 && this.tell) { const c = Math.cos(b.a), s = Math.sin(b.a), q = p[0]; this.tell('chip', { kind: b.kind, x: b.x + q[0] * c - q[1] * s, y: b.y + q[0] * s + q[1] * c, vx: b.vx, vy: b.vy }); } continue; } const k = this.piece(b, p), dx = k.x - x, dy = k.y - y, l = Math.hypot(dx, dy) || 1; k.vx += dx / l * kick; k.vy += dy / l * kick; k.w += (Math.random() - .5) * kick * .04; this.add(k); all.push(k); }
    if (this.tell) this.tell('break', { body: b, kind: b.kind, x, y, pieces: all }); return all;
  },
  slice(x0, y0, x1, y1) {                                 // ein Schnitt: teilt alles, was die Gerade ganz durchquert, auch Seile
    let n = 0; const nx = y1 - y0, ny = x0 - x1; for (const b of this.list.slice()) {
      if (b.thin || b.whole || !b.im) continue; const c = Math.cos(b.a), s = Math.sin(b.a), [ax, ay] = b.local(x0, y0), [ex, ey] = b.local(x1, y1), mx = nx * c + ny * s, my = ny * c - nx * s, dx = ex - ax, dy = ey - ay, L2 = dx * dx + dy * dy; let hit = false;
      for (const q of b.parts) { const p = Shape.outline(q); let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i++) { const e = p[i], f = p[(i + 1) % p.length], d = (e[0] - ax) * mx + (e[1] - ay) * my, g = (f[0] - ax) * mx + (f[1] - ay) * my; if (d >= 0 === g >= 0) continue; const t = d / (d - g), k = ((e[0] + (f[0] - e[0]) * t - ax) * dx + (e[1] + (f[1] - e[1]) * t - ay) * dy) / L2; lo = Math.min(lo, k); hi = Math.max(hi, k); } if (hi > lo && lo > -.04 && hi < 1.04) hit = true; } if (!hit) continue;
      if (b.boom) { b.fuse = .05; n++; continue; } const halves = [[], []]; for (const q of b.parts) { const p = Shape.outline(q); for (const e of [0, 1]) { const z = Shape.half(p, ax, ay, e ? mx : -mx, e ? my : -my); if (z.length > 2 && Shape.area(z) > 30) halves[e].push(z); } } if (!halves[0].length || !halves[1].length) continue;
      const loose = this.drop(b), pair = halves.map(l => { const k = this.piece(b, l[0]); if (l.length === 1) return this.add(k); const w = new Body(b.kind, b.x, b.y, l.map(p => ({ p })), { a: b.a, mu: b.mu, hop: b.hop, dens: b.dens, layer: b.layer, look: { ...k.look, u: 0, v: 0 } }); if (b.look) { w.look.u = b.look.u; w.look.v = b.look.v; } w.look.u += w.off[0]; w.look.v += w.off[1]; w.vx = k.vx; w.vy = k.vy; w.w = b.w; return this.add(w); });
      const l = Math.hypot(nx, ny) || 1; pair.forEach((k, i) => { const e = i ? 1 : -1; k.vx += nx / l * e * 16; k.vy += ny / l * e * 16; }); n++; if (this.tell) this.tell('cut', { body: b, kind: b.kind, x: b.x, y: b.y, pieces: pair }); this.tieBack(loose, b, pair);
    }
    for (const r of this.joints.filter(j => j.nodes)) { const p = [r.a ? r.a.world(...r.p) : r.p, ...r.nodes.map(b => [b.x, b.y]), r.b ? r.b.world(...r.q) : r.q]; for (let i = 0; i + 1 < p.length; i++) if (Shape.cross(x0, y0, x1, y1, ...p[i], ...p[i + 1]) >= 0) { this.snip(r, i); n++; break; } }
    return n;
  },
  tieBack(loose, b, pair) {                               // Hing der Körper an einem Gelenk, hängt danach das Stück daran, an dem es saß
    for (const j of loose) { if (j.kind === 'hand' || j.nodes) continue; const mine = j.b === b ? 'b' : 'a', c = Math.cos(b.a), s = Math.sin(b.a), l = mine === 'b' ? j.q : j.p, x = b.x + l[0] * c - l[1] * s, y = b.y + l[0] * s + l[1] * c, k = pair.find(q => q.has(x, y, 3)); if (!k) continue; if (mine === 'b') { j.b = k; j.q = k.local(x, y); } else { j.a = k; j.p = k.local(x, y); } this.joints.push(j); }
    for (const j of loose) if (j.nodes) { const end = j.b === b ? 'b' : 'a', near = end === 'b' ? j.nodes[j.nodes.length - 1] : j.nodes[0], l = this.joints.find(q => !q.nodes && q.kind === 'rope' && (q.a === near && pair.includes(q.b) || q.b === near && pair.includes(q.a))); if (!l) { (this.loose = this.loose || []).push(j.nodes); continue; } const k = pair.includes(l.a) ? l.a : l.b; j[end] = k; j[end === 'b' ? 'q' : 'p'] = (l.a === k ? l.p : l.q).slice(); this.joints.push(j); for (const e of j.nodes) this.apart.add(this.key(k, e)); }
  },
  snip(r, i) {                                            // ein Seil zwischen zwei Gliedern durchtrennen
    const a = i ? r.nodes[i - 1] : r.a, b = i < r.nodes.length ? r.nodes[i] : r.b, head = r.nodes.slice(0, i), tail = r.nodes.slice(i); this.joints = this.joints.filter(j => j !== r && !(j.kind === 'rope' && !j.nodes && (j.a === a && j.b === b || j.a === b && j.b === a || !a && !j.a && j.b === b || !b && !j.a && j.b === a)));
    this.loose = this.loose || []; if (head.length) this.loose.push(Object.assign(head, { a: r.a, p: r.p })); if (tail.length) this.loose.push(Object.assign(tail, { b: r.b, q: r.q })); for (const k of r.nodes) k.life = 6 + Math.random() * 2; this.still = 0;
  },

  /* ---- Explosion ---- */
  seen(x, y, b) {                                         // welcher Teil des Körpers liegt offen da?
    const P = [[b.x, b.y]]; for (const q of b.parts) if (q.r) for (let i = 0; i < 4; i++) P.push([q.x + Math.cos(i * 1.57) * q.r * .9, q.y + Math.sin(i * 1.57) * q.r * .9]); else for (let i = 0; i < q.n && P.length < 9; i++) P.push([lerp(q.X[i], b.x, .1), lerp(q.Y[i], b.y, .1)]);
    let n = 0; for (const [u, v] of P) { const h = this.ray(x, y, u, v, null, 500); if (!h || h.body === b) n++; } return n / P.length;
  },
  blast(x, y, r = 160, power = 1, skip) {
    const all = []; for (const b of this.list) { if (!b.im || b === skip) continue; const px = clamp(x, b.x0, b.x1), py = clamp(y, b.y0, b.y1), d = Math.hypot(px - x, py - y); if (d < r) all.push([b, 1 - d / r, .2 + .8 * (b.thin ? 1 : this.seen(x, y, b)), px, py]); }      // erst alle ansehen, dann schieben
    for (const [b, k, open, px, py] of all) {
      let dx = b.x - x, dy = b.y - y; const l = Math.hypot(dx, dy) || 1, f = k * open * power; dx /= l; dy = dy / l - .18; const v = Math.min(1250, 23000 * f * Math.sqrt(b.area) * b.im) * (b.thin ? .3 : 1) * (b.brace || 1);      // brace: so viel vom Druck kommt an
      b.vx += dx * v; b.vy += dy * v; b.w = clamp(b.w + ((px - b.x) * dy - (py - b.y) * dx) * v * b.m * b.ii * .5, -16, 16); b.shock = Math.max(b.shock || 0, 900 * f * b.area);
      if (b.boom) { if (f > .12) b.fuse = Math.min(b.fuse || 9, .05 + Math.random() * .1); } else if (b.tough && 900 * f > b.tough) this.shatter(b, clamp(x, b.x0, b.x1), clamp(y, b.y0, b.y1), clamp(3 + f * 5 | 0, 4, 8), 0);
    }
    const t = this.tank; if (t && t.n) { t.calm = 0; for (let i = 0; i < t.n; i++) { const dx = t.x[i] - t.X - x, dy = t.y[i] - t.Y - y, l = Math.hypot(dx, dy); if (l < r) { const v = 1300 * power * (1 - l / r) / (l || 1); t.vx[i] += dx * v; t.vy[i] += (dy - l * .3) * v; } } } this.still = 0;
  }
});

/* ---- Fahrzeug ---- */
class Car {
  constructor(crew, x, y, { size = 1, shape, wheels, power = 1, top = 900, grip = 1.6, hz = 4.2, damp = .75, group = 1, dens = .55, layer = 1, travel = 13, low = 9, steady = .8, drive = 'all', paint } = {}) {
    const S = p => p.map(([u, v]) => [u * size, v * size]); this.crew = crew; this.size = size; this.top = top; this.power = power; this.gas = 0; this.lean = 0; this.ground = 0; this.air = 0;
    this.body = crew.add(new Body('wagen', x, y, (shape || [[[-40, -8], [38, -8], [44, 4], [40, 12], [-42, 12]], [[-22, -24], [10, -24], [20, -8], [-26, -8]]]).map(p => ({ p: S(p) })), { group, dens, layer, top: 2600, whole: true, car: this, paint })); const o = this.body.off, k = this.body, d = low * size; k.y += d; o[1] += d; for (const q of k.parts) for (const v of q.L) v[1] -= d; k.far += d; k.place();      // schwerer Boden: Der Schwerpunkt liegt tief, so kippt er nicht so leicht
    this.wheels = (wheels || [[-27, 16, 15], [27, 16, 15]]).map(([u, v, r]) => { const b = crew.add(new Body('reifen', x + u * size, y + v * size, [{ r: r * size }], { r: r * size, group, layer, mu: grip, spin: 110, top: 2600, whole: true, car: this })); const j = new Wheel(this.body, b, [0, 1], { hz, damp, up: travel * size, down: travel * size * .8 }); crew.joints.push(j); return j; }); this.off = o;
    this.m = this.body.m + this.wheels.reduce((s, j) => s + j.b.m, 0); this.drive = drive; this.steady = steady;
  }
  get x() { return this.body.x; } get y() { return this.body.y; } get speed() { return this.body.vx * Math.cos(this.body.a) + this.body.vy * Math.sin(this.body.a); }
  get list() { return [this.body, ...this.wheels.map(j => j.b)]; }
  step(dt) {                                              // gas: -1 bis 1, lean: neigen in der Luft
    const on = new Set(); for (const q of this.crew.cons) if (q.pn > 0 && q.b.car === this) on.add(q.b); else if (q.pn > 0 && q.a.car === this) on.add(q.a); let n = 0; for (const j of this.wheels) if (j.on = on.has(j.b)) n++; this.ground = n; this.roof = on.has(this.body); this.air = n ? 0 : this.air + dt;
    const v = this.speed, back = this.gas && v * this.gas < -40; this.wheels.forEach((j, i) => { const r = j.b.r, own = this.drive === 'all' || this.drive === 'back' && !i || this.drive === 'front' && i; if (back) { j.speed = 0; j.force = this.m * 1500 * r; } else if (this.gas && own) { j.speed = this.gas * (this.gas > 0 ? this.top : this.top * .45) / r; j.force = Math.abs(this.gas) * this.power * this.m * 880 * r / (this.drive === 'all' ? this.wheels.length : 1); } else { j.speed = 0; j.force = this.gas ? 0 : this.m * 28 * r; } });
    if (this.lean) this.body.w += this.lean * (n ? 7 : 19) * dt; if (!n) this.body.w *= 1 - 1.1 * dt; let turn = 0; for (const j of this.wheels) turn += j.im; this.body.aw += turn * this.crew.SUB / dt * this.steady * this.body.ii;      // Der Motor drückt den Wagen nach hinten. steady: so viel davon fängt er selbst ab, damit er nicht steigt
  }
  move(x, y, a = 0) { const b = this.body, c = Math.cos(a), s = Math.sin(a); b.x = x; b.y = y; b.a = a; b.vx = b.vy = b.w = 0; b.place(); for (const j of this.wheels) { const k = j.b; k.x = x + j.p[0] * c - j.p[1] * s; k.y = y + j.p[0] * s + j.p[1] * c; k.vx = k.vy = k.w = 0; j.ix = j.is = j.il = j.ih = j.im = 0; k.place(); } }
}

/* ---- Funken, Rauch, Feuer ---- */
class Sparks {
  constructor() { this.list = []; this.rings = []; this.beams = []; this.shake = 0; }
  add(kind, x, y, vx, vy, life, r, col) { if (this.list.length > 420) this.list.shift(); this.list.push({ kind, x, y, vx, vy, life, all: life, r, col, a: Math.random() * 6.28, w: (Math.random() - .5) * 9 }); }
  static CHIP = { kiste: '#d8974f', brett: '#e2ab66', stein: '#a7adc4', glas: '#cdf1ff', eis: '#dff5ff', fass: '#ff6b5a', dose: '#ffd766', boot: '#ff7a80' };
  chips(kind, x, y, n, vx = 0, vy = 0, v = 190) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (.3 + Math.random()); this.add('chip', x, y, vx * .5 + Math.cos(a) * s, vy * .5 + Math.sin(a) * s - 60, .4 + Math.random() * .5, 1.6 + Math.random() * 3, Sparks.CHIP[kind] || '#fff'); } }
  boom(x, y, r) {
    this.rings.push({ x, y, r, t: 0 }); this.shake = Math.min(1, this.shake + r / 260); const n = Math.round(clamp(r / 7, 12, 30)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = r * (.5 + Math.random() * 1.9); this.add('smoke', x + Math.cos(a) * r * .15, y + Math.sin(a) * r * .15, Math.cos(a) * s, Math.sin(a) * s - 30, .7 + Math.random() * .8, r * (.13 + Math.random() * .12)); this.add('fire', x, y, Math.cos(a) * s * 1.5, Math.sin(a) * s * 1.5, .22 + Math.random() * .3, r * (.13 + Math.random() * .14)); }
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = r * (3 + Math.random() * 4); this.add('spark', x, y, Math.cos(a) * s, Math.sin(a) * s, .25 + Math.random() * .4, 2); }
  }
  step(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.4); for (const q of this.list) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; const k = q.kind === 'smoke' ? 4.5 : q.kind === 'fire' ? 6 : q.kind === 'spark' ? 3 : .6; q.vx *= 1 - k * dt; q.vy *= 1 - k * dt; if (q.kind === 'chip') q.vy += 900 * dt; else if (q.kind === 'smoke') q.vy -= 60 * dt; q.a += q.w * dt; } this.list = this.list.filter(q => q.life > 0);
    for (const q of this.rings) q.t += dt / .38; this.rings = this.rings.filter(q => q.t < 1); for (const q of this.beams) q.t += dt / .45; this.beams = this.beams.filter(q => q.t < 1);
  }
  draw(c) {
    c.save(); c.lineCap = 'round'; const disc = (x, y, r, f) => { if (r < .4) return; c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, puff = (x, y, r, a, b, f) => { if (r < .5) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(.55, a); g.addColorStop(1, b); c.globalAlpha = f; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const wolke = this.list.filter(q => q.kind === 'smoke'), glut = this.list.filter(q => q.kind === 'fire'), dick = q => { const t = 1 - q.life / q.all; return q.r * (.7 + 1.15 * Math.min(1, t * 2.6)) * Math.min(1, (1 - t) * 2.1); };      // wächst schnell und schrumpft dann weg: Der Rand bleibt immer scharf
    for (const [k, u, f] of [[1, 0, '#5a5474'], [.84, -.1, '#8b86a6'], [.5, -.3, '#b9b5cf']]) for (const q of wolke) { const r = dick(q); disc(q.x + r * u, q.y + r * u, r * k, k === .84 && q.col || f); }
    for (const [k, f] of [[1, '#ff5a1f'], [.72, '#ffab2b'], [.42, '#fff3b4']]) for (const q of glut) { const t = 1 - q.life / q.all; disc(q.x, q.y, q.r * (1.25 - t * 1.1) * k, f); }
    for (const q of this.list) if (q.kind === 'spark') { c.globalAlpha = Math.min(1, q.life / q.all * 1.6); c.strokeStyle = q.col || '#ffdf7e'; c.lineWidth = q.r; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * .022, q.y - q.vy * .022); c.stroke(); } else if (q.kind === 'chip') { c.globalAlpha = Math.min(1, q.life / q.all * 2); c.fillStyle = q.col; c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillRect(-q.r, -q.r * .6, q.r * 2, q.r * 1.2); c.restore(); }
    for (const q of this.rings) { const e = 1 - (1 - q.t) ** 3; c.globalAlpha = (1 - q.t) * .8; c.strokeStyle = '#fff3cf'; c.lineWidth = Math.max(1, q.r * .1 * (1 - q.t)); c.beginPath(); c.arc(q.x, q.y, q.r * e, 0, 7); c.stroke(); if (q.t < .25) puff(q.x, q.y, q.r * .6, '#fffbe8', 'rgba(255, 240, 180, 0)', 1 - q.t * 4); }
    for (const q of this.beams) { const l = (w, col, f) => { c.globalAlpha = f * (1 - q.t); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke(); }; l(16 * (1 - q.t), '#ff2d8a', .35); l(7 * (1 - q.t), '#ff6fb2', .8); l(2.6, '#fff', 1); } c.restore();
  }
}

/* ---- Bild der neuen Körper und der Bruchstücke ---- */
Object.assign(Wood, {
  special(c, b) {
    if (b.look && !b.fake) {                              // Bruchstück: das alte Bild, ausgeschnitten auf die neue Form
      c.save(); c.translate(b.x, b.y); c.rotate(b.a); if (b.life < .35) c.globalAlpha = Math.max(0, b.life / .35); c.save(); this.path(c, b); c.clip(); const q = b.look; this.body(c, { ...q, look: null, x: -q.u, y: -q.v, a: 0, parts: q.parts || [q.r ? { r: q.r, lx: 0, ly: 0 } : { L: [[-q.bw / 2, -q.bh / 2], [q.bw / 2, -q.bh / 2], [q.bw / 2, q.bh / 2], [-q.bw / 2, q.bh / 2]] }], off: q.off || [0, 0] }); c.restore(); this.path(c, b); c.lineJoin = 'round'; c.lineWidth = 1.5; c.strokeStyle = { stein: '#424867', glas: 'rgba(225, 248, 255, .95)', eis: 'rgba(235, 249, 255, .95)', fass: '#5c1420', dose: '#8a5a10' }[b.kind] || '#5a3312'; c.stroke(); c.restore(); return true;
    }
    if (b.paint) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); b.paint(c, b); c.restore(); return true; } const f = this.kinds[b.kind]; if (!f) return false; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.lineJoin = 'round'; f.call(this, c, b, b.bw, b.bh); c.restore(); return true;
  },
  kinds: {
    glas(c, b, W, H) { const g = c.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2); g.addColorStop(0, 'rgba(214, 244, 255, .62)'); g.addColorStop(.5, 'rgba(140, 208, 245, .34)'); g.addColorStop(1, 'rgba(170, 225, 255, .55)'); c.fillStyle = g; c.fillRect(-W / 2, -H / 2, W, H); c.save(); c.beginPath(); c.rect(-W / 2, -H / 2, W, H); c.clip(); c.fillStyle = 'rgba(255, 255, 255, .4)'; const s = Math.max(W, H), k = Math.min(W, H); for (const [o, w] of [[-.18, .1], [.02, .04]]) { c.beginPath(); c.moveTo(s * o, -s); c.lineTo(s * (o + w), -s); c.lineTo(s * (o + w) - s * .8, s); c.lineTo(s * o - s * .8, s); c.fill(); } c.restore(); c.lineWidth = Math.min(2.4, k * .16); c.strokeStyle = 'rgba(228, 249, 255, .95)'; c.strokeRect(-W / 2 + 1, -H / 2 + 1, W - 2, H - 2); },
    fass(c, b, W, H) {
      const g = c.createLinearGradient(-W / 2, 0, W / 2, 0); g.addColorStop(0, '#b8202f'); g.addColorStop(.28, '#ff6a5c'); g.addColorStop(.6, '#e23440'); g.addColorStop(1, '#8c1526'); c.fillStyle = g; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, W * .12); c.fill(); c.lineWidth = 2; c.strokeStyle = '#5c1420'; c.stroke(); c.fillStyle = 'rgba(92, 20, 32, .55)'; for (const y of [-.3, .3]) c.fillRect(-W / 2 + 1, H * y - 1.5, W - 2, 3);
      c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(0, -H * .21); c.lineTo(W * .27, H * .17); c.lineTo(-W * .27, H * .17); c.closePath(); c.fill(); c.lineWidth = 1.4; c.stroke(); c.fillStyle = '#5c1420'; c.beginPath(); c.roundRect(-W * .035, -H * .08, W * .07, H * .13, 1); c.fill(); c.beginPath(); c.arc(0, H * .11, W * .042, 0, 7); c.fill(); if (b.fuse > 0) { c.globalAlpha = .5 + .5 * Math.sin(b.fuse * 60); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, W * .12); c.fill(); c.globalAlpha = 1; }
    },
    dose(c, b, W, H) {
      const g = c.createLinearGradient(-W / 2, 0, W / 2, 0), hit = b.hit; g.addColorStop(0, hit ? '#8b8fa6' : '#c97f10'); g.addColorStop(.3, hit ? '#e2e5f0' : '#ffe07a'); g.addColorStop(.62, hit ? '#b4b8cb' : '#ffb82e'); g.addColorStop(1, hit ? '#6d7189' : '#a3600a'); c.fillStyle = g; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, W * .1); c.fill(); c.lineWidth = 1.8; c.strokeStyle = hit ? '#4a4e66' : '#6d3f05'; c.stroke(); c.fillStyle = hit ? 'rgba(74, 78, 102, .5)' : 'rgba(120, 70, 5, .45)'; for (const y of [-H / 2 + 3, H / 2 - 5]) c.fillRect(-W / 2 + 1, y, W - 2, 2);
      const e = W * .19, y = -H * .06; c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * e, y, W * .15, 0, 7); c.fill(); } c.strokeStyle = c.fillStyle = '#33210a'; c.lineCap = 'round'; c.lineWidth = Math.max(1.4, W * .055); if (hit) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * e - 2.4, y - 2.4); c.lineTo(s * e + 2.4, y + 2.4); c.moveTo(s * e + 2.4, y - 2.4); c.lineTo(s * e - 2.4, y + 2.4); c.stroke(); } else for (const s of [-1, 1]) { c.beginPath(); c.arc(s * e - W * .03, y + W * .02, W * .07, 0, 7); c.fill(); c.beginPath(); c.moveTo(s * W * .36, y - W * .27); c.lineTo(s * W * .08, y - W * .15); c.stroke(); } c.beginPath(); if (hit) c.arc(0, H * .24, W * .1, 0, 7); else c.arc(0, H * .31, W * .15, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
    },
    reifen(c, b) { const R = b.r; c.fillStyle = '#23223a'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.strokeStyle = '#3c3a5a'; c.lineWidth = R * .13; c.setLineDash([R * .22, R * .197]); c.beginPath(); c.arc(0, 0, R * .93, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = '#e9ecf8'; c.beginPath(); c.arc(0, 0, R * .58, 0, 7); c.fill(); c.strokeStyle = '#8b90ad'; c.lineWidth = R * .13; for (let i = 0; i < 5; i++) { const a = i * 1.2566; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R * .52, Math.sin(a) * R * .52); c.stroke(); } c.fillStyle = '#565b7c'; c.beginPath(); c.arc(0, 0, R * .17, 0, 7); c.fill(); },
    wagen(c, b) { this.path(c, b); c.lineWidth = 3; c.strokeStyle = '#3a1030'; c.stroke(); c.fillStyle = '#ff4d6d'; c.fill(); },
    pfosten(c, b, W, H) { this.path(c, b); const g = c.createLinearGradient(-W / 2, 0, W / 2, 0); g.addColorStop(0, '#7b6fb5'); g.addColorStop(.35, '#b3a6ea'); g.addColorStop(1, '#5b4f94'); c.fillStyle = g; c.fill(); c.lineWidth = 2; c.strokeStyle = '#352a68'; c.stroke(); },
    rakete(c, b, W, H) { c.fillStyle = '#ff9d2e'; c.beginPath(); c.moveTo(-W / 2, -H * .3); c.lineTo(-W / 2 - H * (.8 + Math.random() * .8), 0); c.lineTo(-W / 2, H * .3); c.fill(); c.fillStyle = '#d6303f'; c.beginPath(); c.moveTo(-W * .5, -H * .85); c.lineTo(-W * .18, -H * .4); c.lineTo(-W * .18, H * .4); c.lineTo(-W * .5, H * .85); c.closePath(); c.fill(); const g = c.createLinearGradient(0, -H / 2, 0, H / 2); g.addColorStop(0, '#fff'); g.addColorStop(1, '#b9bfd9'); c.fillStyle = g; c.beginPath(); c.roundRect(-W / 2, -H / 2, W * .72, H, H * .2); c.fill(); c.fillStyle = '#ff4d5e'; c.beginPath(); c.moveTo(W * .2, -H / 2); c.quadraticCurveTo(W * .46, -H * .3, W / 2, 0); c.quadraticCurveTo(W * .46, H * .3, W * .2, H / 2); c.closePath(); c.fill(); c.fillStyle = '#3fa7ff'; c.beginPath(); c.arc(-W * .04, 0, H * .2, 0, 7); c.fill(); },
    bombe(c, b) { const R = b.r; c.save(); c.rotate(.6); c.fillStyle = '#5a5f7c'; c.fillRect(-R * .26, -R * 1.16, R * .52, R * .34); c.strokeStyle = '#e8c48a'; c.lineWidth = R * .13; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -R * 1.14); c.quadraticCurveTo(R * .1, -R * 1.5, R * .5, -R * 1.55); c.stroke(); if (b.fuse > 0) { const s = R * (.24 + .14 * Math.random()); c.fillStyle = '#ffd84a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .628, q = i % 2 ? s * .45 : s; c.lineTo(R * .5 + Math.cos(a) * q, -R * 1.55 + Math.sin(a) * q); } c.fill(); } c.restore(); const g = c.createRadialGradient(-R * .35, -R * .4, R * .1, 0, 0, R); g.addColorStop(0, '#7d84a6'); g.addColorStop(.5, '#3a3f5c'); g.addColorStop(1, '#171a2e'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); if (b.fuse > 0 && b.fuse < 1.2) { c.globalAlpha = .5 + .5 * Math.sin(b.fuse * 34); c.fillStyle = '#ff5a4a'; c.fill(); c.globalAlpha = 1; } c.rotate(-b.a); c.fillStyle = 'rgba(255, 255, 255, .7)'; c.beginPath(); c.ellipse(-R * .38, -R * .42, R * .2, R * .12, -.6, 0, 7); c.fill(); }
  },
  spring(c, w, j) { w.ends(j); const x1 = j.b.x + j.rbx, y1 = j.b.y + j.rby, x0 = x1 - j.sx, y0 = y1 - j.sy, l = Math.hypot(j.sx, j.sy) || 1, ux = j.sx / l, uy = j.sy / l, n = Math.max(5, Math.round(j.len / 8)); for (const [k, col] of [[4.5, '#3b3166'], [2.4, '#c9c2f2']]) { c.lineWidth = k; c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); for (let i = 0; i < n; i++) { const t = (i + .5) / n * l, s = i % 2 ? 7 : -7; c.lineTo(x0 + ux * t - uy * s, y0 + uy * t + ux * s); } c.lineTo(x1, y1); c.stroke(); } }
});
