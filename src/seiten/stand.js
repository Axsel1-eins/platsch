/* =====================================================================
   STAND  –  die Physik des Schießstands: Dinge, Schüsse, Wasser, Level
   Gerechnet wird mit den Körpern aus src/crew3.js, in Dezimetern
   (10 = ein Meter). Der Schütze steht bei 0, die Ziele liegen bei
   negativem z. Die Datei braucht kein Bild und läuft auch im Test.
   ===================================================================== */
const { Crew3, Body3, turnOf } = crewModule();
const WAFFEN = {                                          // takt: Sekunden bis zum nächsten Schuss; laden: Sekunden; streu: Bogenmaß
  pistole: { name: 'Pistole', ab: 1, magazin: 12, takt: .17, laden: 1.25, schaden: 34, wucht: 70, streu: .003, text: 'Ziel mit der Maus und klick. Zerleg alle Kisten!' },
  gewehr: { name: 'Schnellfeuer', ab: 3, magazin: 30, takt: .085, laden: 1.8, schaden: 26, wucht: 60, streu: .005, auto: true, text: 'Neu: das Schnellfeuer. Halt gedrückt, dann schießt es immer weiter.' },
  flinte: { name: 'Flinte', ab: 5, magazin: 6, takt: .62, laden: 2.1, schaden: 17, wucht: 46, streu: .026, kugeln: 10, text: 'Neu: die Flinte. Viele kleine Kugeln, gut für alles, was fliegt.' },
  fern: { name: 'Fernrohr', ab: 8, magazin: 5, takt: 1.05, laden: 2.2, schaden: 150, wucht: 260, streu: 0, zoom: 7, text: 'Neu: das Fernrohr. Halt die rechte Maustaste und triff weit hinten.' },
  werfer: { name: 'Raketenwerfer', ab: 11, magazin: 1, takt: .4, laden: 1.35, flug: 'rakete', tempo: 330, streu: 0, text: 'Neu: der Raketenwerfer. Ein Schuss räumt den ganzen Stapel ab, aber Raketen sind knapp.' },
  farbe: { name: 'Farbkugeln', ab: 14, magazin: 60, takt: .1, laden: 1.5, schaden: 9, wucht: 22, flug: 'klecks', tempo: 620, streu: .006, auto: true, text: 'Neu: Farbkugeln. Alles wird bunt, vier Kleckse reichen für eine Kiste.' },
  wasser: { name: 'Wasserwerfer', ab: 17, magazin: 240, takt: .016, laden: 1.6, flug: 'strahl', tempo: 210, streu: .012, auto: true, text: 'Neu: der Wasserwerfer. Spül alles vom Tisch.' }
};
const ORDNUNG = Object.keys(WAFFEN), FARBEN3 = [[.93, .06, .10], [1, .55, .02], [1, .82, .04], [.10, .72, .18], [.04, .42, .95], [.52, .14, .88], [.98, .22, .60], [.02, .74, .78]];

/* ---- Dinge: teile (Maße in dm), Dichte (Wasser = 1), leben, wie viel ein Schuss dahinter noch kann (durch) ---- */
const box = (a, b, c) => [{ t: 'box', e: [a, b, c] }], rod = (r, h) => [{ t: 'rod', r, e: [0, h, 0] }], ball = r => [{ t: 'ball', r }];
const DINGE = {
  kiste: { k: 6, teile: k => box(k / 2, k / 2, k / 2), dens: .15, mu: .62, leben: k => k * 13, durch: .55, halt: true },
  ballon: { k: 1.25, teile: k => ball(k), dens: 1, mu: .5, bounce: .35, leben: 1, durch: .92, halt: true },
  flasche: { k: 1, teile: () => [{ t: 'rod', r: .37, e: [0, .78, 0], p: [0, -.36, 0] }, { t: 'rod', r: .15, e: [0, .42, 0], p: [0, .78, 0] }], dens: .55, mu: .45, leben: 1, durch: .95, halt: true },
  dose: { k: 1, teile: () => rod(.34, .6), dens: .22, mu: .45, bounce: .25, leben: 1e9, durch: .9, halt: true },
  melone: { k: 1.35, teile: k => [{ t: 'ball', r: k, p: [-.12, 0, 0] }, { t: 'ball', r: k, p: [.12, 0, 0] }], dens: .9, mu: .6, leben: 1, durch: .6, halt: true },
  fass: { k: 1, teile: () => rod(2.9, 4.3), dens: .12, mu: .55, leben: 1e9, durch: 0 },
  knall: { k: 1, teile: () => rod(2.9, 4.3), dens: .16, mu: .55, leben: 60, durch: 0 },
  platte: { k: 2, teile: k => box(k, k, .09), dens: 5, mu: .4, leben: 1e9, durch: 0, halt: true },
  glas: { k: 1, teile: () => box(3, 4, .07), dens: 1.6, mu: .5, leben: 1, durch: .97, halt: true },
  ente: { k: 1, teile: () => box(1.5, 1.35, .16), dens: 1, mu: .4, leben: 1e9, durch: 0, halt: true, still: true },
  ziel: { k: 4, teile: k => box(k, k, .12), dens: .3, mu: .5, leben: 1e9, durch: .9, halt: true, still: true },
  taube: { k: 1, teile: () => rod(.62, .13), dens: 1.4, mu: .5, leben: 1, durch: .97, halt: true },
  brett: { k: 1, teile: null, dens: .5, mu: .6, leben: 70, durch: .6 }, stueck: { k: 1, teile: null, dens: 1.4, mu: .5, leben: 1e9, durch: .9 }, wand: { k: 1, teile: null, dens: 1, mu: .6, leben: 1e9, durch: 0, still: true }, huelse: { k: 1, teile: () => rod(.05, .13), dens: 8, mu: .4, bounce: .35, leben: 1e9, durch: 1 }
};

/* ---- Wasser: Teilchen, die sich auf Abstand halten und aneinander kleben ---- */
class Nass {
  constructor(max = 2600) { this.max = max; this.n = 0; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'px', 'py', 'pz', 'alt', 'farbe', 'frei']) this[k] = new Float32Array(max); this.kopf = new Int32Array(8192); this.weiter = new Int32Array(max); this.H = .62; this.nah = new Int32Array(max * 40); this.nahD = new Float32Array(max * 40); }
  dazu(x, y, z, vx, vy, vz, farbe = -1, frei = 0) { let i = this.n; if (i >= this.max) { i = this.ring = ((this.ring || 0) + 1) % this.max; } else this.n++; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.alt[i] = 0; this.farbe[i] = farbe; this.frei[i] = frei; }      // farbe -1: klares Wasser
  weg(i) { const j = --this.n; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'px', 'py', 'pz', 'alt', 'farbe', 'frei']) this[k][i] = this[k][j]; }
  step(dt, dinge, melde) {
    const { x, y, z, vx, vy, vz, px, py, pz, H } = this, e = 1 / H, K = this.kopf, W = this.weiter, key = (a, b, c) => ((a * 73856093 ^ b * 19349663 ^ c * 83492791) >>> 0) & 8191; let n = this.n; if (!n) return;
    for (let i = 0; i < n; i++) { this.alt[i] += dt; vy[i] -= 98 * dt; const v = Math.hypot(vx[i], vy[i], vz[i]), w = Math.max(0, 1 - (.12 + v * .0028) * dt); vx[i] *= w; vy[i] *= w; vz[i] *= w; px[i] = x[i]; py[i] = y[i]; pz[i] = z[i]; x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt; }
    // Nachbarn: zu dicht heißt auseinander, zu locker heißt zusammen (doppelte Dichte nach Clavet)
    K.fill(-1); for (let i = 0; i < n; i++) { const k = key(Math.floor(x[i] * e), Math.floor(y[i] * e), Math.floor(z[i] * e)); W[i] = K[k]; K[k] = i; }
    const N = this.nah, Q = this.nahD; for (let i = 0; i < n; i++) {
      if (this.frei[i] > 0) { this.frei[i] -= dt; continue; } const a = Math.floor(x[i] * e), b = Math.floor(y[i] * e), c = Math.floor(z[i] * e); let m = 0, d1 = 0, d2 = 0;
      for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (let w = c - 1; w <= c + 1; w++) for (let j = K[key(u, v, w)]; j >= 0; j = W[j]) { if (j === i || m >= 40) continue; const dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i], q = dx * dx + dy * dy + dz * dz; if (q > H * H || q < 1e-9) continue; const l = Math.sqrt(q), t = 1 - l * e; N[m] = j; Q[m++] = l; d1 += t * t; d2 += t * t * t; }
      const s = dt * 60, p1 = .012 * (d1 - 2.6) * s, p2 = .055 * d2 * s; let fx = 0, fy = 0, fz = 0; for (let k = 0; k < m; k++) { const j = N[k], l = Q[k], t = 1 - l * e, g = Math.min(.05, p1 * t + p2 * t * t) / l * .5, dx = (x[j] - x[i]) * g, dy = (y[j] - y[i]) * g, dz = (z[j] - z[i]) * g; x[j] += dx; y[j] += dy; z[j] += dz; fx -= dx; fy -= dy; fz -= dz; } x[i] += fx; y[i] += fy; z[i] += fz;
    }
    const h = 1 / dt; for (let i = n - 1; i >= 0; i--) {
      vx[i] = (x[i] - px[i]) * h; vy[i] = (y[i] - py[i]) * h; vz[i] = (z[i] - pz[i]) * h; if (this.alt[i] > 5) { this.weg(i); continue; } let raus = false;
      const wx = x[i] - px[i], wy = y[i] - py[i], wz = z[i] - pz[i], ww = wx * wx + wy * wy + wz * wz;
      for (const b of dinge) {
        let a = x[i] - b.x, c = y[i] - b.y, d = z[i] - b.z, quer = false; const f = b.far + .1;
        if (ww > 1 && b.far < 2.2) {                       // schnelle Tropfen: den ganzen Weg prüfen, sonst springen sie durch kleine Dinge hindurch
          const t = Math.max(0, Math.min(1, 1 - (a * wx + c * wy + d * wz) / ww)), A = px[i] + wx * t, C = py[i] + wy * t, D = pz[i] + wz * t; if ((A - b.x) ** 2 + (C - b.y) ** 2 + (D - b.z) ** 2 > f * f || b.gap(A, C, D, Nass.o) > .12) continue; quer = true; x[i] = A; y[i] = C; z[i] = D; a = A - b.x; c = C - b.y; d = D - b.z;
        }
        if (a * a + c * c + d * d > f * f) continue; const g = quer ? .1 : b.gap(x[i], y[i], z[i], Nass.o); if (g > .1) continue; if (quer) { const l = 1 / Math.sqrt(ww); Nass.o[0] = -wx * l; Nass.o[1] = -wy * l; Nass.o[2] = -wz * l; } const [nx, ny, nz] = Nass.o, s = vx[i] * nx + vy[i] * ny + vz[i] * nz; x[i] += nx * (.1 - g); y[i] += ny * (.1 - g); z[i] += nz * (.1 - g); if (s < 0) { const p = -s * 1.12; vx[i] = (vx[i] + nx * p) * .86; vy[i] = (vy[i] + ny * p) * .92; vz[i] = (vz[i] + nz * p) * .86; if (melde) melde('nassAuf', { b, i, p, x: x[i], y: y[i], z: z[i], nx, ny, nz }); } if (melde && this.farbe[i] >= 0 && this.alt[i] > .02) { raus = true; break; } }
      if (raus) { this.weg(i); continue; } if (y[i] < .08) { const s = -vy[i]; if (melde && s > 0) melde('nassBoden', { x: x[i], z: z[i], farbe: this.farbe[i], s }); if (s > 24 && this.alt[i] < 3 && (i * 7 + (x[i] * 10 | 0)) % 5 < 3) { const a = i * 2.39996 + x[i] * 3, q = s * (.12 + (i * 37 % 17) / 17 * .34); y[i] = .1; vy[i] = s * (.08 + (i * 53 % 19) / 19 * .30); vx[i] = vx[i] * .5 + Math.cos(a) * q; vz[i] = vz[i] * .5 + Math.sin(a) * q; this.alt[i] += 1.1; this.frei[i] = 1; } else this.weg(i); }
    }
  }
}
Nass.o = [0, 0, 0];

class Stand {
  constructor(n, o = {}) {                                // o: frei (Spielplatz), melde (Nachrichten an Bild und Ton)
    this.n = n; this.o = o; this.zufall = Zufall(n * 77 + 5 + (o.saat || 0)); const c = this.crew = new Crew3(0, 0, 0); c.rim = -1e9; c.yard = 1600; c.VMAX = 420; c.ground.mu = .75; c.glass(); this.nass = new Nass(); this.fluege = []; this.ziele = []; this.t = 0; this.uhr = 0; this.schuesse = 0; this.treffer = 0; this.fertig = false; this.reihe = []; this.schienen = [];
    this.L = o.aufbau ? Aufbau.frei(o.aufbau, this.zufall) : Aufbau.bau(n); this.runde = 0; this.runden = this.L.runden || [this.L]; this.umbau = 0; this.raketen = this.L.raketen || 0; this.baue(this.L); this.rest = this.L.zeit; this.magazin = {}; for (const k of ORDNUNG) this.magazin[k] = WAFFEN[k].magazin;
  }
  melde(k, q) { if (this.o.melde) this.o.melde(k, q); }
  /* ein Ding hinstellen; y ist die Höhe der Unterkante */
  stelle(art, x, y, z, o = {}) {
    const D = DINGE[art], k = o.k || D.k, teile = o.teile || D.teile(k), b = new Body3(art, x, y, z, teile, { dens: o.dens || D.dens, mu: D.mu, bounce: D.bounce, still: o.still || D.still, turn: o.turn, size: k, ink: o.farbe || 0 }); if (!o.mitte) { const s = b.span(); b.y += y - s[0] + .02; b.place(); }
    b.leben = typeof D.leben === 'function' ? D.leben(k) : D.leben; b.halt = D.halt; b.ruh = 0; b.von = [b.x, b.y, b.z]; b.saat = this.zufall(); b.bunt = 0; if (art === 'fass') { b.voll = 1; b.loch = []; b.nass = o.nass === undefined ? -1 : o.nass; b.leer0 = b.m; } if (o.tag) b.tag = o.tag; this.crew.add(b); if (o.ziel) { b.ziel = true; this.ziele.push(b); } if (o.schlaf !== false && b.im) this.schlafe(b); return b;
  }
  get R() { return this.runden[this.runde]; }             // was gerade dasteht
  /* Alles getroffen und noch eine Runde übrig: abräumen und neu aufbauen, die Uhr steht so lange */
  weiter() { for (const b of [...this.crew.list]) if (b.tag !== 'theke' && b.kind !== 'huelse') { b.weg = true; this.crew.remove(b); } this.fluege = []; this.ziele = []; this.runde++; this.baue(this.R, true); this.melde('runde', this.runde); }
  haeng(b, x, y, z, laenge, versatz = 0, punkt) { this.wach(b); const p = punkt || [versatz, b.kind === 'platte' ? b.size : b.size * .96, 0], r = this.crew.rope(null, [x + versatz, y, z], b, p, laenge); b.seil = (b.seil || []).concat(r); b.haengt = true; return r; }
  baue(L, nochmal) { if (!nochmal) { this.stelle('wand', 0, 10.35, -8.25, { teile: box(62, .22, 2.6), mitte: true, tag: 'theke', still: true }); this.stelle('wand', 0, 5, -10.2, { teile: box(62, 5, .16), mitte: true, tag: 'theke', still: true }); } for (const q of L.waende || []) this.stelle('wand', q.x, q.y, q.z, { teile: box(q.a, q.b, q.c), mitte: true, tag: q.tag, turn: q.turn, still: true }); for (const q of L.dinge) { const b = this.stelle(q.art, q.x, q.y, q.z, q); if (q.seil) { if (q.art === 'platte') { for (const s of [-1, 1]) this.haeng(b, b.x, q.seil, b.z, 0, s * b.size * .8); } else this.haeng(b, b.x, q.seil, b.z, 0); } if (q.bahn) { b.bahn = { ...q.bahn, x0: b.x, p: q.bahn.p || 0 }; } if (q.umfall) b.umfall = 1; } if (L.tauben) this.reihe = L.tauben.map(q => ({ ...q })); }

  /* Ruhe spart Zeit: Was still liegt, schläft, bis etwas daran stößt */
  schlafe(b) { if (b.still || b.schlaf) return; b.schlaf = [b.im, b.J0]; b.im = 0; b.J0 = [0, 0, 0, 0, 0, 0]; b.still = true; b.v.fill(0); b.w.fill(0); b.I.fill(0); }
  wach(b, weit = true) { b.ruh = 0; if (!b.schlaf) return; [b.im, b.J0] = b.schlaf; b.schlaf = null; b.still = false; b.heft(); if (weit) for (const q of this.crew.list) if (q.schlaf && Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < q.far + b.far + .3 && q.y > b.y - .2) this.wach(q); }
  weck(x, y, z, r) { for (const q of this.crew.list) if (q.schlaf && Math.hypot(q.x - x, q.y - y, q.z - z) < q.far + r) this.wach(q); }
  entferne(b) { b.weg = true; this.crew.remove(b); this.weck(b.x, b.y, b.z, b.far + .5); }

  /* ---- Strahl gegen alles: [Körper, Weite, Normale] ---- */
  strahl(o, d, weit = 1500, ohne) {
    let best = weit, wer = null, N = null; for (const b of this.crew.list) { if (b === ohne || b.kind === 'huelse' || b.haengt && b.weg) continue; const x = b.x - o[0], y = b.y - o[1], z = b.z - o[2], m = x * d[0] + y * d[1] + z * d[2], q = x * x + y * y + z * z - m * m; if (b.kind === 'taube') { const R = 1.1 + m * .005; if (m > 0 && m < best && q < R * R) { best = m; wer = b; N = [-d[0], -d[1], -d[2]]; } continue; }      // fliegende Scheiben verzeihen knapp daneben
      if (q > b.far * b.far || m + b.far < 0 || m - b.far > best) continue; for (const P of b.parts) { const h = Stand.teil(P, o, d); if (h && h[0] > .001 && h[0] < best) { best = h[0]; wer = b; N = h[1]; } } }
    if (d[1] < -1e-6) { const t = -o[1] / d[1]; if (t < best) return [null, t, [0, 1, 0]]; } return wer ? [wer, best, N] : null;
  }
  static teil(P, o, d) {
    const x = o[0] - P.X, y = o[1] - P.Y, z = o[2] - P.Z, M = P.M; if (P.t === 'ball') { const b = x * d[0] + y * d[1] + z * d[2], c = x * x + y * y + z * z - P.r * P.r, h = b * b - c; if (h < 0) return null; const t = -b - Math.sqrt(h); return t < 0 ? null : [t, [(x + d[0] * t) / P.r, (y + d[1] * t) / P.r, (z + d[2] * t) / P.r]]; }
    const p = [M[0] * x + M[3] * y + M[6] * z, M[1] * x + M[4] * y + M[7] * z, M[2] * x + M[5] * y + M[8] * z], q = [M[0] * d[0] + M[3] * d[1] + M[6] * d[2], M[1] * d[0] + M[4] * d[1] + M[7] * d[2], M[2] * d[0] + M[5] * d[1] + M[8] * d[2]], raus = (t, n) => [t, [M[0] * n[0] + M[1] * n[1] + M[2] * n[2], M[3] * n[0] + M[4] * n[1] + M[5] * n[2], M[6] * n[0] + M[7] * n[1] + M[8] * n[2]]];
    if (P.t === 'box') { let a = -1e9, b = 1e9, ax = 0, s = 1; for (let i = 0; i < 3; i++) { const k = Math.abs(q[i]) < 1e-9 ? 1e-9 : q[i], u = (-P.e[i] - p[i]) / k, v = (P.e[i] - p[i]) / k, lo = Math.min(u, v), hi = Math.max(u, v); if (lo > a) { a = lo; ax = i; s = k > 0 ? -1 : 1; } if (hi < b) b = hi; } if (a > b || a < 0) return null; const n = [0, 0, 0]; n[ax] = s; return raus(a, n); }
    const A = q[0] * q[0] + q[2] * q[2], B = p[0] * q[0] + p[2] * q[2], C = p[0] * p[0] + p[2] * p[2] - P.r * P.r, e = P.e[1]; let best = null; if (A > 1e-9) { const h = B * B - A * C; if (h >= 0) { const t = (-B - Math.sqrt(h)) / A, y1 = p[1] + q[1] * t; if (t > 0 && Math.abs(y1) <= e) best = [t, [(p[0] + q[0] * t) / P.r, 0, (p[2] + q[2] * t) / P.r]]; } } if (Math.abs(q[1]) > 1e-9) for (const s of [-1, 1]) { const t = (s * e - p[1]) / q[1], u = p[0] + q[0] * t, v = p[2] + q[2] * t; if (t > 0 && u * u + v * v <= P.r * P.r && (!best || t < best[0])) best = [t, [0, s, 0]]; } return best && raus(...best);
  }

  /* ---- Schießen ---- */
  schuss(k, o, d) {                                       // o: Auge, d: Richtung (Länge 1)
    const w = WAFFEN[k]; if (this.fertig || this.umbau > 0 || this.magazin[k] <= 0) return false; if (k === 'werfer' && !this.o.frei) { if (this.raketen <= 0) return false; this.raketen--; } this.magazin[k]--; if (w.flug !== 'strahl') this.schuesse++; const quer = V.eins(V.kreuz(d, [0, 1, 0])), hoch = V.kreuz(quer, d), lenk = s => { const a = this.zufall() * TAU, r = Math.sqrt(this.zufall()) * s; return V.eins(V.plus(V.plus(d, quer, Math.cos(a) * r), hoch, Math.sin(a) * r)); }; let gut = 0;
    if (w.flug) { const e = lenk(w.streu), s = V.plus(V.plus(V.plus(o, d, 5), quer, 1.1), hoch, -.9), ziel = this.strahl(o, e, 900), p = ziel ? V.plus(o, e, Math.max(12, ziel[1])) : V.plus(o, e, 900), r = V.eins(V.minus(p, s)); if (w.flug === 'strahl') { const hub = 49 * Math.min(190, Math.hypot(...V.minus(p, s))) / w.tempo;      /* Bogen: so hoch gezielt, dass der Strahl das Fadenkreuz trifft */ for (let i = 0; i < 3; i++) { const q = lenk(w.streu * 1.4), v = w.tempo * (.96 + this.zufall() * .08), a = this.zufall() * .03 * v; this.nass.dazu(s[0] + r[0] * a + (this.zufall() - .5) * .3, s[1] + r[1] * a + (this.zufall() - .5) * .3, s[2] + r[2] * a, r[0] * v + (q[0] - d[0]) * v, r[1] * v + (q[1] - d[1]) * v + hub, r[2] * v + (q[2] - d[2]) * v, -1, .15); } } else this.fluege.push({ art: w.flug, x: s[0], y: s[1], z: s[2], v: V.mal(r, w.tempo), alt: 0, waffe: k, farbe: this.schuesse % FARBEN3.length, dreh: 0 }); return true; }
    for (let i = 0; i < (w.kugeln || 1); i++) gut |= this.kugel(o, lenk(w.streu), w); if (gut) this.treffer++; return true;
  }
  kugel(o, d, w) {
    let kraft = 1, von = o, gut = 0, ohne = null, weg = 0; for (let i = 0; i < 6 && kraft > .12; i++) { const h = this.strahl(von, d, 1600, ohne); if (!h) { this.melde('spur', { o, d, l: 900 }); break; } const [b, t, n] = h, p = V.plus(von, d, t); weg += t; if (!b) { this.melde('spur', { o, d, l: weg }); this.melde('boden', { p, n, d }); break; } if (b.ziel && !b.erledigt) gut = 1; const durch = DINGE[b.kind].durch; this.triff(b, p, n, d, w.schaden * kraft, w.wucht * kraft, w); kraft *= durch; if (kraft <= .12) { this.melde('spur', { o, d, l: weg }); break; } von = V.plus(p, d, .02); ohne = b; } return gut;
  }
  stoss(b, p, d, k) { this.wach(b); if (b.im) { const m = Math.min(k, 45 / b.im * .16 + k * .25); b.push(p[0] - b.x, p[1] - b.y, p[2] - b.z, d[0] * m, d[1] * m + m * .06, d[2] * m); } b.ruh = 0; }
  triff(b, p, n, d, schaden, wucht, w) {
    const k = b.kind; this.melde('treffer', { b, p, n, d, k, w }); if (b.weg) return; this.stoss(b, p, d, wucht);
    if (k === 'platte' || k === 'dose' || k === 'ente' || k === 'taube') { this.erledigt(b); if (k === 'ente') b.umfall = 1; }
    if (k === 'ziel') { const q = b.toLocal(...p), r = Math.hypot(q[0], q[1]) / (b.size * .9); this.melde('ringe', { b, r, p }); if (r < .72) this.erledigt(b); }
    if (k === 'fass') { if (b.loch.length < 14) { const q = b.toLocal(...p), m = V.minus(b.toLocal(...V.plus(p, n)), q); b.loch.push({ q, n: m, r: w && w.kugeln ? .10 : .16, rest: 0 }); } this.erledigt(b); }
    if (b.leben < 1e8) { b.leben -= schaden; if (b.leben <= 0) this.brich(b, p, d, wucht); }
  }
  erledigt(b) { if (!b.ziel || b.erledigt) return; b.erledigt = true; this.melde('ziel', b); }
  get da() { return this.ziele.reduce((a, b) => a + !b.erledigt, 0) + this.reihe.length; }      // noch offen in dieser Runde
  get offen() { let n = this.da; for (let i = this.runde + 1; i < this.runden.length; i++) n += this.runden[i].viele; return n; }

  /* ---- Kaputtgehen ---- */
  brich(b, p, d, wucht = 60) {
    if (b.weg) return; const z = this.zufall, k = b.kind; this.entferne(b); this.erledigt(b); this.melde('bruch', { b, p, d }); const v = (q, r) => [b.v[0] + b.w[1] * r[2] - b.w[2] * r[1] + q[0], b.v[1] + b.w[2] * r[0] - b.w[0] * r[2] + q[1], b.v[2] + b.w[0] * r[1] - b.w[1] * r[0] + q[2]];
    const teil = (art, L, e, o = {}) => { const m = b.toWorld(...L), t = this.stelle(art, ...m, { teile: o.t || box(...e), mitte: true, schlaf: false, farbe: o.farbe === undefined ? b.ink : o.farbe }); t.face(o.R || b.R); t.place(); const r = V.minus(m, [b.x, b.y, b.z]), l = V.eins(V.plus(V.minus(m, p), [0, .2, 0])), s = o.s === undefined ? 14 + z() * 22 : o.s * (.5 + z()); t.v = v(V.plus(V.mal(l, s), d, Math.min(40, wucht * .22) * (.4 + z())), r); t.w = [(z() - .5) * 24, (z() - .5) * 24, (z() - .5) * 24]; t.form = o.form || ''; t.ablauf = 9 + z() * 5; return t; };
    if (k === 'kiste') { const s = b.size / 2, w = s * .12; for (let f = 0; f < 6; f++) { const ax = f >> 1, sg = f & 1 ? 1 : -1, i = (ax + 1) % 3, j = (ax + 2) % 3; for (let q = 0; q < 2; q++) { const L = [0, 0, 0], e = [0, 0, 0]; L[ax] = sg * (s - w); L[j] = (q - .5) * s * .96; e[ax] = w * .8; e[i] = s * (.62 + z() * .34); e[j] = s * .40; teil('brett', L, e, { farbe: b.ink }); } } if (b.innen) this.schuett(b); }
    else if (k === 'brett') { const e = b.parts[0].e, a = e.indexOf(Math.max(...e)); if (e[a] > .8) for (const s of [-1, 1]) { const f = e.slice(), L = [0, 0, 0]; f[a] *= .48; L[a] = s * e[a] * .5; teil('brett', L, f).leben = 1e9; } }
    else if (k === 'ballon') this.platz(b, p, d);
    else if (k === 'flasche' || k === 'glas' || k === 'taube') { const viele = k === 'glas' ? 22 : k === 'taube' ? 7 : 9; for (let i = 0; i < viele; i++) { const r = k === 'glas' ? [(z() - .5) * 5.6, (z() - .5) * 7.4, 0] : [(z() - .5) * .5, (z() - .5) * 1.7, (z() - .5) * .5], g = k === 'glas' ? .22 + z() * .55 : k === 'taube' ? .16 + z() * .14 : .10 + z() * .16, t = teil('stueck', r, [g, g * (.6 + z() * .7), k === 'glas' ? .05 : .035], { form: k, s: k === 'glas' ? 5 : 18 }); t.ablauf = 6 + z() * 4; } }
    else if (k === 'melone') { for (let i = 0; i < 9; i++) teil('stueck', [(z() - .5) * 1.3, (z() - .5) * 1.3, (z() - .5) * 1.3], [.28 + z() * .3, .22 + z() * .22, .28 + z() * .3], { form: 'melone', s: 34 }); for (let i = 0; i < 70; i++) { const q = V.eins([z() - .5, z() - .5, z() - .5]); this.nass.dazu(b.x + q[0] * z(), b.y + q[1] * z(), b.z + q[2] * z(), b.v[0] + q[0] * 26 + d[0] * 24, b.v[1] + q[1] * 26 + 9, b.v[2] + q[2] * 26 + d[2] * 24, 0, .3); } }
    else if (k === 'knall') this.knall(b.x, b.y, b.z, 46, 1);
  }
  platz(b, p, d) {                                        // die Haut ist weg, das Wasser behält seine Form und seinen Schwung
    const z = this.zufall, r = b.size, viele = Math.min(330, Math.round(4.19 * r ** 3 / .030)), a = .335; let n = 0; const R = Math.ceil(r / a) + 1; for (let i = -R; i <= R && n < viele * 1.2; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) { const q = [(i + (j + k & 1) * .5) * a, j * a * .87, k * a * .87]; if (V.lang(q) > r * .97) continue; const w = [b.x + q[0], b.y + q[1], b.z + q[2]], l = V.lang(V.kreuz(V.minus(w, p), d)), schub = Math.max(0, 1 - l / (r * .55)), aus = V.eins(q), s = 3 + z() * 4, hin = V.punkt(V.minus(w, p), d); n++;
      this.nass.dazu(...w, b.v[0] + aus[0] * s + d[0] * schub * (30 + hin * 32) + (z() - .5) * 6 * schub, b.v[1] + aus[1] * s + d[1] * schub * (30 + hin * 32) + (z() - .5) * 14 * schub, b.v[2] + aus[2] * s + d[2] * schub * (30 + hin * 32), b.farbig ? b.ink : -1); }
    for (const q of this.crew.list) if (q.ziel && q.haengt && q !== b && Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < 9) this.stoss(q, [q.x, q.y, q.z], V.eins([q.x - b.x, 0, q.z - b.z]), q.m * 2);
  }
  schuett(b) { const z = this.zufall; if (b.innen === 'ballons') for (let i = 0; i < 4; i++) { const q = this.stelle('ballon', b.x + (i & 1 ? .9 : -.9), b.y + (z() - .5), b.z + (i & 2 ? .9 : -.9), { k: .95, farbe: (b.ink + i) % 8, mitte: true, schlaf: false }); q.v = [(z() - .5) * 16, 14 + z() * 14, (z() - .5) * 16]; } }
  knall(x, y, z, r, k = 1) {
    this.melde('knall', { x, y, z, r }); this.weck(x, y, z, r); for (const b of [...this.crew.list]) { if (b.weg || b.kind === 'wand' || b.kind === 'huelse') continue; const q = [b.x - x, b.y - y + 1.5, b.z - z], l = Math.max(1, V.lang(q)), f = 1 - (l - b.far * .5) / r; if (f <= 0) continue; const d = V.mal(q, 1 / l); if (b.kind === 'kiste' && f > .45 || f > .28 && ['ballon', 'flasche', 'glas', 'melone', 'taube'].includes(b.kind)) { this.brich(b, [x, y, z], d, 150 * f); continue; } if (b.kind === 'knall') { b.leben = 0; b.zuend = .08 + this.zufall() * .16; } if (f > .42 && ['platte', 'dose', 'ente', 'ziel'].includes(b.kind)) { this.erledigt(b); if (b.kind === 'ente') b.umfall = 1; } if (b.im) { b.push(b.im * 0 + (this.zufall() - .5) * b.far * .6, (this.zufall() - .5) * b.far * .6, (this.zufall() - .5) * b.far * .6, d[0] * b.m * 170 * f * k, (d[1] * .8 + .45) * b.m * 170 * f * k, d[2] * b.m * 170 * f * k); b.ruh = 0; } }
    const N = this.nass; for (let i = 0; i < N.n; i++) { const a = N.x[i] - x, b = N.y[i] - y, c = N.z[i] - z, l = Math.hypot(a, b, c) || 1, f = 1 - l / r; if (f > 0) { N.vx[i] += a / l * f * 160; N.vy[i] += b / l * f * 160; N.vz[i] += c / l * f * 160; } }
  }

  /* ---- Ein Schritt ---- */
  step(dt) {
    this.t += dt; const c = this.crew, z = this.zufall; if (this.los && !this.fertig && !this.o.frei && !(this.umbau > 0)) { this.uhr += dt; this.rest -= dt; }
    for (const b of c.list) {                             // Schienen, umfallende Enten, Zünder
      if (b.bahn) { const q = b.bahn; if (b.erledigt) b.v.fill(0); else { b.v[0] = q.v; if (q.weit && Math.abs(b.x - q.x0) > q.weit && (b.x - q.x0) * q.v > 0) q.v *= -1; if (q.rund && Math.abs(b.x) > q.rund) { b.x = -Math.sign(b.x) * q.rund; b.place(); } } }
      if (b.umfall && b.umfall < 2) { b.umfall = Math.min(2, b.umfall + dt * 5); b.face(turnOf(-(b.umfall - 1) * 1.5, 0, 0)); b.place(); } if (b.zuend) { b.zuend -= dt; if (b.zuend <= 0) { b.zuend = 0; this.brich(b, [b.x, b.y, b.z], [0, 1, 0]); } }
      if (b.kind === 'taube' && !b.schlaf) { const v = Math.hypot(...b.v); if (v > 40) { b.v[1] += 62 * dt; for (let i = 0; i < 3; i++) b.v[i] *= 1 - .22 * dt; } }
    }
    if (this.los || this.o.frei) for (const q of this.reihe) q.t -= dt; while (this.reihe.length && this.reihe[0].t <= 0) { const q = this.reihe.shift(), b = this.stelle('taube', q.x, 6, q.z, { mitte: true, schlaf: false, ziel: true, farbe: 1 }); b.v = q.v.slice(); b.w = [0, 26, 0]; b.fliegt = true; this.melde('taube', b); }
    // Kugeln, die man fliegen sieht
    for (const f of this.fluege) { f.alt += dt; if (f.art === 'klecks') f.v[1] -= 98 * dt * .6; const l = V.lang(f.v), d = V.mal(f.v, 1 / l), h = this.strahl([f.x, f.y, f.z], d, l * dt); if (h) { f.weg = true; const p = V.plus([f.x, f.y, f.z], d, h[1]); if (f.art === 'rakete') { if (h[0] && h[0].ziel) this.treffer++; this.knall(p[0] - d[0], p[1] - d[1], p[2] - d[2], 42); } else this.klecks(h[0], p, h[2], d, f); } else { f.x += d[0] * l * dt; f.y += d[1] * l * dt; f.z += d[2] * l * dt; if (f.art === 'rakete') { this.melde('schweif', f); if (f.alt > 3) { f.weg = true; this.knall(f.x, f.y, f.z, 42); } } else if (f.alt > 4) f.weg = true; } } this.fluege = this.fluege.filter(f => !f.weg);
    // Fässer laufen aus jedem Loch aus, das unter dem Wasserspiegel liegt
    for (const b of c.list) if (b.kind === 'fass' && b.loch.length && b.voll > .01) { const s = b.span(), H = s[1] - s[0], pegel = s[0] + H * b.voll; for (const q of b.loch) { const p = b.toWorld(...q.q), tief = pegel - p[1]; if (tief < .1) continue; const v = Math.sqrt(2 * 98 * tief) * .9, n = V.minus(b.toWorld(...V.plus(q.q, q.n)), p); q.rest += dt * v * q.r * q.r * PI / .034; b.voll = Math.max(0, b.voll - dt * v * q.r * q.r * PI / 226 * 1.6); while (q.rest > 1) { q.rest--; const e = z() * v * dt; this.nass.dazu(p[0] + n[0] * (.12 + e) + (z() - .5) * q.r, p[1] + n[1] * (.12 + e) + (z() - .5) * q.r, p[2] + n[2] * (.12 + e) + (z() - .5) * q.r, n[0] * v + b.v[0] + (z() - .5) * 2, n[1] * v + b.v[1] + (z() - .5) * 2, n[2] * v + b.v[2], b.nass, .05); } } }
    const N = this.nass; if (N.n) { const nah = c.list.filter(b => b.kind !== 'huelse' && b.kind !== 'stueck' && b.kind !== 'brett' && !(b.kind === 'fass' && b.loch.length && N.n > 1800)); N.step(dt, nah, (k, q) => this.nassMeldung(k, q)); }
    c.SUB = dt > .012 ? 6 : 4; c.kick(dt); c.step(dt);
    for (const q of c.cons) { const { a, b } = q; if (q.top <= 0) continue; const v = -q.v0; for (const [s, w] of [[a, b], [b, a]]) if (s.schlaf && !w.still && (v > 3 || Math.hypot(...w.v) > 2.5)) s.weckt = true; if (v > 12) this.aufprall(a, b, q, v); } for (const b of [...c.list]) { if (b.weckt) { b.weckt = false; this.wach(b); } }
    for (const b of [...c.list]) {
      if (b.still) { if (b.ablauf && (b.ablauf -= dt) < 0) this.entferne(b); continue; } const v = Math.hypot(...b.v), w = Math.hypot(...b.w); if (v < .7 && w < .5 && !b.haengt) { if ((b.ruh += dt) > .45) this.schlafe(b); } else b.ruh = 0; if (b.ablauf && (b.ablauf -= dt) < 0) { this.entferne(b); continue; } if (b.y < -20 || !(b.x === b.x) || Math.abs(b.x) > 1500 || Math.abs(b.z) > 1500) { this.erledigt(b); this.entferne(b); continue; }
      if (b.ziel && !b.erledigt && !b.haengt && b.kind !== 'taube' && Math.hypot(b.x - b.von[0], (b.y - b.von[1]) * 1.2, b.z - b.von[2]) > (b.kind === 'kiste' ? 6 : 3.2)) this.erledigt(b); if (b.fliegt && b.y < 1) { b.fliegt = false; if (!b.erledigt) { this.melde('vorbei', b); if (!this.o.frei) { const s = z() < .5 ? -1 : 1; this.reihe.push({ t: 1.2 + this.reihe.length * .8, ...Aufbau.taube(s, z) }); } this.ziele = this.ziele.filter(q => q !== b); } }
    }
    const viel = c.list.filter(b => b.ablauf); if (viel.length > 110) this.entferne(viel[0]);
    if (this.umbau > 0) { this.umbau -= dt; if (this.umbau <= 0) this.weiter(); return; }
    if (this.L.zeit && !this.fertig && !this.o.frei) { if (!this.da && this.runde + 1 < this.runden.length) { this.umbau = .75; this.melde('umbau', this.runde + 1); } else if (!this.offen) { this.fertig = true; this.melde('sieg', this.sterne()); } else if (this.rest <= 0) { this.fertig = true; this.melde('aus', this.offen); } }
  }
  sterne() { return this.uhr <= this.L.drei ? 3 : this.uhr <= this.L.zwei ? 2 : 1; }
  klecks(b, p, n, d, f) { this.melde('klecks', { b, p, n, farbe: f.farbe }); if (!b) return; if (b.ziel && !b.erledigt) this.treffer++; const k = b.kind; if (k === 'wand') return; if (['ballon', 'flasche', 'glas', 'melone', 'taube'].includes(k)) { if (k === 'ballon') b.farbig = false; this.brich(b, p, d, 30); return; } this.stoss(b, p, d, WAFFEN.farbe.wucht); if (++b.bunt >= (k === 'kiste' || k === 'ziel' || k === 'fass' ? 4 : 1)) { this.erledigt(b); if (k === 'ente') b.umfall = 1; } }
  nassMeldung(k, q) { if (k === 'nassAuf') { const b = q.b, m = .034 * 1.8; if (b.kind !== 'wand' && !b.still || b.schlaf) { if (b.schlaf && q.p > 14) { b.gespuelt = (b.gespuelt || 0) + q.p; if (b.gespuelt > 60 + b.schlaf[0] ** -1 * 14) { b.gespuelt = 0; this.wach(b); } } if (b.im) b.push(q.x - b.x, q.y - b.y, q.z - b.z, -q.nx * q.p * m, -q.ny * q.p * m, -q.nz * q.p * m); } if ((b.kind === 'ente' || b.kind === 'ziel' || b.kind === 'platte') && q.p > 40 && b.ziel && !b.erledigt) { b.gespuelt = (b.gespuelt || 0) + 1; if (b.gespuelt > 14) { this.erledigt(b); if (b.kind === 'ente') b.umfall = 1; } } } this.melde(k, q); }
  aufprall(a, b, q, v) { for (const [s, w] of [[a, b], [b, a]]) { if (s.weg || s === this.crew.ground) continue; const p = [q.px, q.py, q.pz]; if (s.kind === 'ballon' && v > 44 || s.kind === 'flasche' && v > 34 || s.kind === 'glas' && v > 22 || s.kind === 'taube' && v > 60 && !s.fliegt || s.kind === 'melone' && v > 58) this.brich(s, p, [0, -1, 0], 10); else if (s.kind === 'kiste' && v > 95) this.brich(s, p, [0, -1, 0], 20); else if (s.kind === 'knall' && v > 90) { s.zuend = s.zuend || .05; } else this.melde('stoss', { b: s, w, v, p }); } }
}

/* ---- Aufbauten aus Nummern ---- */
const Aufbau = {
  taube(s, z) { const v = 175 + z() * 30, a = .42 + z() * .16; return { x: -s * (150 + z() * 50), z: -190 - z() * 90, v: [s * Math.cos(a) * v, Math.sin(a) * v, -20 + z() * 34] }; },
  /* Bausteine: jeder legt Dinge und Möbel in L ab. t geht von 0 (leicht) bis 1 (schwer) */
  tisch(L, x, z, a = 9, h = 8) { L.waende.push({ x, y: h - .3, z, a, b: .3, c: 3.2, tag: 'tisch' }); for (const s of [-1, 1]) for (const t of [-1, 1]) L.waende.push({ x: x + s * (a - .8), y: (h - .6) / 2, z: z + t * 2.4, a: .35, b: (h - .6) / 2, c: .35, tag: 'bein' }); return h; },
  regal(L, x, z, a = 14, hoch = [7, 14, 21]) { for (const s of [-1, 1]) L.waende.push({ x: x + s * a, y: (hoch[hoch.length - 1] + 1) / 2, z, a: .35, b: (hoch[hoch.length - 1] + 1) / 2, c: 2, tag: 'pfosten' }); for (const h of hoch) L.waende.push({ x, y: h - .25, z, a, b: .25, c: 2, tag: 'brett' }); return hoch; },
  teile: {
    kisten(L, z, t, o = {}) { const k = 6, w = o.z || -(85 + t * 90), breit = o.breit || 1 + Math.floor(z() * 2 + t * 1.4), mitte = o.x || 0; for (let s = 0; s < breit; s++) { const x0 = mitte + (s - (breit - 1) / 2) * 32 + (z() - .5) * 6, hoch = 2 + Math.floor(z() * 2 + t * .8); for (let i = 0; i < hoch; i++) for (let j = 0; j < hoch - i; j++) L.dinge.push({ art: 'kiste', x: x0 + (j - (hoch - i - 1) / 2) * (k + .5), y: i * (k + .02), z: w - (s & 1) * 14, k, ziel: true, farbe: Math.floor(z() * 3), turn: [0, (z() - .5) * .12, 0] }); if (o.oben !== false) L.dinge.push({ art: z() < .5 ? 'melone' : 'ballon', x: x0, y: hoch * (k + .02), z: w - (s & 1) * 14, farbe: Math.floor(z() * 8), ziel: true }); } },
    ballons(L, z, t, o = {}) { const w = o.z || -(80 + t * 95), n = o.n || 5 + Math.round(t * 5), reihen = n > 7 ? 2 : 1, balken = 27; for (let r = 0; r < reihen; r++) { const zz = w - r * 26, m = r ? n >> 1 : n - (reihen > 1 ? n >> 1 : 0), breit = Math.min(46, m * 7.4); L.waende.push({ x: 0, y: balken + r * 7, z: zz, a: breit / 2 + 5, b: .45, c: .45, tag: 'balken' }); for (const s of [-1, 1]) L.waende.push({ x: s * (breit / 2 + 5), y: (balken + r * 7) / 2, z: zz, a: .5, b: (balken + r * 7) / 2, c: .5, tag: 'pfosten' }); for (let i = 0; i < m; i++) { const k = 1.15 + z() * .5 - t * .15; L.dinge.push({ art: 'ballon', x: m > 1 ? (i / (m - 1) - .5) * breit : 0, y: 9 + z() * 11 + r * 6, z: zz, k, farbe: (i + r * 3) % 8, ziel: true, seil: balken + r * 7 - .4 }); } } },
    regal(L, z, t, o = {}) { const w = o.z || -(75 + t * 75), hoch = Aufbau.regal(L, o.x || 0, w, 13, t > .35 ? [6, 12.5, 19] : [7, 14]), arten = ['flasche', 'dose', 'melone', 'ballon', 'flasche', 'dose']; for (const h of hoch) { const n = 3 + Math.floor(z() * 2 + t * 2); for (let i = 0; i < n; i++) { const art = arten[Math.floor(z() * arten.length)]; L.dinge.push({ art, x: (o.x || 0) + ((i + .5) / n - .5) * 24, y: h, z: w, farbe: Math.floor(z() * 8), k: art === 'ballon' ? 1.05 : undefined, ziel: true, turn: [0, z() * 6, 0] }); } } },
    enten(L, z, t, o = {}) { const w = o.z || -(95 + t * 70), reihen = t > .3 ? 3 : 2; for (let r = 0; r < reihen; r++) { const y = 6 + r * 7.5, zz = w - r * 9, v = (r & 1 ? -1 : 1) * (9 + t * 16 + z() * 5), n = 3 + Math.round(t * 1.5), rund = 34; L.waende.push({ x: 0, y: y - .9, z: zz + 1.2, a: rund + 1, b: 1.1, c: .3, tag: 'blende' }); for (const s of [-1, 1]) L.waende.push({ x: s * (rund + 1), y: (y + 5) / 2, z: zz + 1.2, a: 1.8, b: (y + 5) / 2, c: .5, tag: 'pfosten' }); for (let i = 0; i < n; i++) L.dinge.push({ art: 'ente', x: -rund + (i + .5) / n * rund * 2, y, z: zz, farbe: (r * 2 + 2) % 8, ziel: true, turn: [0, 0, 0], bahn: { v, rund } }); } },
    platten(L, z, t, o = {}) { const w = o.z || -(230 + t * 330), n = o.n || 4 + Math.round(t * 3); const platz = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [platz[i], platz[j]] = [platz[j], platz[i]]; } for (let i = 0; i < n; i++) { const zz = w - i * 28, x = ((platz[i] + .5) / n - .5 + (z() - .5) * .3 / n) * .30 * -zz, k = 1.7 + (1 - t) * .8 + i * .12, h = 13 + z() * 5; for (const s of [-1, 1]) L.waende.push({ x: x + s * (k + 1.4), y: h / 2, z: zz, a: .3, b: h / 2, c: .3, tag: 'bein' }); L.waende.push({ x, y: h, z: zz, a: k + 1.8, b: .3, c: .3, tag: 'balken' }); L.dinge.push({ art: 'platte', x, y: h - 3.2 - k * 2, z: zz, k, ziel: true, seil: h - .3 }); } },
    scheiben(L, z, t, o = {}) { const w = o.z || -(110 + t * 160), n = 3 + Math.round(t * 2); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 17, zz = w - (i % 2) * 40 * t, lauf = t > .3 && z() < .4 + t * .5; L.dinge.push({ art: 'ziel', x, y: 9 + z() * 4, z: zz, k: 4, ziel: true, bahn: lauf ? { v: (z() < .5 ? -1 : 1) * (8 + t * 14), weit: 7 } : undefined }); } },
    faesser(L, z, t, o = {}) { const w = o.z || -(100 + t * 70); L.dinge.push({ art: 'knall', x: (z() - .5) * 5, y: 0, z: w }); for (const s of [-1, 1]) { const n = 2 + Math.floor(z() * 2); for (let i = 0; i < n; i++) L.dinge.push({ art: 'kiste', x: s * 9.5, y: i * 6.02, z: w + (z() - .5) * 1.6, ziel: true, farbe: Math.floor(z() * 3) }); L.dinge.push({ art: z() < .5 ? 'ballon' : 'melone', x: s * 9.5, y: n * 6.02, z: w, farbe: Math.floor(z() * 8), ziel: true }); } for (const s of [-1, 1]) L.dinge.push({ art: 'fass', x: s * 23, y: 0, z: w + 8, farbe: s > 0 ? 4 : 7, ziel: true, nass: t > .4 && s > 0 ? Math.floor(z() * 8) : -1 }); },
    glas(L, z, t, o = {}) { const w = o.z || -(80 + t * 80), n = 5 + Math.round(t * 3); for (let i = 0; i < n; i++) L.dinge.push({ art: 'glas', x: (i - (n - 1) / 2) * 9, y: 0, z: w - i * 12, ziel: true, turn: [0, 0, 0] }); },
    tauben(L, z, t) { const n = 5 + Math.round(t * 5); L.tauben = []; for (let i = 0; i < n; i++) L.tauben.push({ t: 1 + i * (2.1 - t * .8) - (t > .4 && i % 3 === 2 ? 1 : 0), ...Aufbau.taube(i & 1 ? -1 : 1, z) }); L.fuss = 1; }
  },
  FEST: {      // die ersten Level, damit jede Waffe zu ihrem Ziel kommt
    1: ['kisten', .0, { breit: 1, z: -82, oben: true }], 2: ['ballons', 0, { n: 5, z: -80 }], 3: ['regal', .1], 4: ['enten', 0], 5: ['tauben', 0], 6: ['faesser', 0], 7: ['scheiben', 0], 8: ['platten', 0, { n: 4 }], 9: ['glas', 0], 10: ['ballons', .5], 11: ['kisten', .5, { breit: 3 }], 14: ['regal', .5], 17: ['regal', .3]
  },
  leer: () => ({ dinge: [], waende: [], tauben: null }),
  /* Ein Level: die ersten beiden aus einer Runde, dann zwei, ab 15 drei; jedes zehnte Level hat eine Runde mehr. Zeit, Sterne und Raketen gelten für alle zusammen; soll: so lange braucht jemand, der ruhig zielt */
  bau(n) {
    const viele = n < 3 ? 1 : (n < 15 ? 2 : 3) + (n >= 20 && n % 10 === 0 ? 1 : 0), L = this.einer(n, 0), R = [L]; for (let i = 1; i < viele; i++) R.push(this.einer(n, i, R)); const sum = k => R.reduce((s, q) => s + q[k], 0), eins = L.viele;
    L.runden = R.map((q, i) => i ? q : { ...q, viele: eins }); L.viele = sum('viele'); const soll = sum('soll'), eng = 1 - .3 * klemm((n - 5) / 80, 0, 1); L.zeit = Math.round((8 + soll * 2.6) * eng); L.drei = Math.round(soll * eng * (n < 10 ? 1.05 : .95)); L.zwei = Math.round(L.drei * 1.7); L.raketen = L.waffen.includes('werfer') ? (L.neu === 'werfer' ? 3 : viele - 1) : 0; return L;
  },
  einer(n, nr, R) {
    const z = Zufall(n * 31 + 7 + nr * 977), L = Aufbau.leer(), t = klemm((n - 6) / 70, 0, 1), F = nr ? null : Aufbau.FEST[n], T = Aufbau.teile, namen = Object.keys(T).slice(0, n < 9 ? Math.max(1, n - 1) : undefined); L.neu = ORDNUNG.find(k => WAFFEN[k].ab === n) || ''; L.waffen = ORDNUNG.filter(k => WAFFEN[k].ab <= n);
    let a = F ? F[0] : namen[(n * 5 + Math.floor(n / 9) + nr * 4) % namen.length]; if (nr) for (let i = 0; i < namen.length && R.some(q => q.art === a || q.dazu === a); i++) a = namen[(namen.indexOf(a) + 1) % namen.length]; T[a](L, z, F ? F[1] : klemm(t + (z() - .5) * .2, 0, 1), F ? F[2] : undefined); L.art = a; if (!F && !nr && n > 12 && a !== 'tauben' && a !== 'enten' && z() < .45 + t * .4) { const b = ['ballons', 'platten', 'kisten', 'faesser'].filter(k => k !== a)[Math.floor(z() * 3)], w = { ballons: -190, platten: -260, kisten: -200, faesser: -200 }[b]; T[b](L, z, t * .7, { z: w - t * 40, n: 4, breit: 2 }); L.dazu = b; }
    const viele = L.dinge.filter(d => d.ziel).length + (L.tauben || []).length, weit = L.dinge.reduce((s, d) => s + (d.ziel ? Math.max(0, -d.z - 90) : 0), 0) / 100, zaeh = L.dinge.filter(d => d.art === 'kiste').length; L.viele = viele; L.soll = (L.tauben ? L.tauben[L.tauben.length - 1].t + 3 : 1.5 + viele * .8 + zaeh * .3 + weit * .5) * (n < 3 ? 1.8 : 1); L.wetter = n < 3 ? 'mittag' : ['mittag', 'morgen', 'abend', 'mittag', 'trueb', 'nacht'][n % 6]; return L;
  },
  frei(nr, z) { const L = Aufbau.leer(), T = Aufbau.teile, plan = [[['kisten', .3, { x: -26, z: -90, breit: 1 }], ['faesser', .2, { z: -125 }], ['ballons', .1, { z: -78, n: 5 }], ['platten', .2, { z: -250, n: 4 }]], [['regal', .6, { x: -24, z: -80 }], ['regal', .4, { x: 24, z: -80 }], ['enten', .4, { z: -120 }], ['scheiben', .3, { z: -180 }]], [['glas', .6, { z: -80 }], ['kisten', .8, { z: -130, breit: 3 }], ['ballons', .8, { z: -170, n: 10 }], ['platten', .5, { z: -300 }]], [['faesser', .6, { z: -85 }], ['faesser', .6, { z: -130 }], ['enten', .6, { z: -160 }]]][(nr - 1) % 4]; for (const [k, t, o] of plan) T[k](L, z, t, o); L.zeit = 0; L.waffen = ORDNUNG; L.wetter = ['mittag', 'abend', 'morgen', 'nacht'][(nr - 1) % 4]; return L; }
};
