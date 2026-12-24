/* =====================================================================
   FLÜSSIGKEITS-ENGINE  –  echte Teilchen (Smoothed Particle Hydrodynamics,
   ortsbasiert nach Clavet u. a. 2005). Jedes Teilchen trägt eine kleine
   Menge Farbe. Nachbarn halten zusammen, drängen sich aber nie dichter als
   Wasser. Sie prallen an Tasten, Blasen und am Finger ab, haften leicht an
   Oberflächen und mischen dabei ihre Farben. Im Becken übernimmt pool.js.
   Gezeichnet werden sie nicht einzeln, sondern als eine glatte Haut.
   ===================================================================== */

/* Ist ein Gerät zu langsam, wird die Flüssigkeit sparsamer, damit das Bild flüssig bleibt. */
const Pace = {
  ms: 3, time: 0, level: 0, rich: 1, best: 1, slow: 0, wait: 12, rise: 1e9,      // ms: Rechenzeit je Bild im Mittel; level: 0 volle Güte, 2 am sparsamsten; rich: so viel mal mehr Teilchen schafft ein schnelles Gerät
  get grain() { return this.level ? [1, .62, .4][this.level] : this.rich; },
  note(ms, dt) {
    this.ms += (Math.min(ms, 40) - this.ms) * (1 - Math.exp(-dt / 1.2)); this.time += dt; this.rise += dt; const top = this.rich > 1 ? 11 : 9; this.slow = this.ms > top ? this.slow + dt : 0;      // ein kurzer Aussetzer zählt nicht, erst wenn es länger zu langsam ist
    if (this.time > 3 && this.slow > 1.2) { if (this.level > 1) return; if (this.rich > 1) this.rich = 1; else this.level++; if (this.rise < 30) this.wait *= 4; this.time = this.slow = 0; this.ms = 5; return; }
    if (this.time < this.wait || !this.level && this.rich >= this.best) return;
    const more = this.level ? [1, .62, .4][this.level - 1] / this.grain : this.best; if (this.ms * (1 + (more - 1) * .5) < top * .75) {      // gemessen: Nur etwa die Hälfte der Zeit hängt an den Teilchen
      if (this.level) this.level--; else this.rich = this.best; this.time = this.rise = 0; }      // wieder Luft: eine Stufe schöner. War das zu viel, wird vor dem nächsten Versuch viel länger gewartet
  },
  /* einmal beim Start: ein kleines Becken schwappen lassen und die Zeit nehmen */
  test() {
    const t = new Tank(); Object.assign(t, { kinds: true, vmax: 1600, twice: true, swift: 9 }); t.fit(0, 0, 420, 300, 6.3, 2200); t.ground(); for (let y = 297; y > 110; y -= 6.1) for (let x = 3; x < 418; x += 6.2) if (t.n < 2200) t.add(x, y, 0, 0, y > 220 ? OIL : WATER);
    let best = 1e9; for (let k = 0; k < 7; k++) { const at = performance.now(); for (let i = 0; i < 6; i++) t.step(1 / 60, 400, GRAVITY); best = Math.min(best, (performance.now() - at) / 6); if (k > 2 && best > 2) break; } this.told = best; this.rich = clamp(1.55 / Math.max(.2, best), 1, 1.9); if (this.rich < 1.15) this.rich = 1; this.best = this.rich;
  }
};

const Fluid = {
  MAX: 1100, SIZE: 5.6, H: 12.5,                          // höchstens so viele Teilchen, ihr Abstand in Ruhe, Reichweite der Kräfte
  REST: 1.55, STIFF: 26000, NEAR: 46000, VISC: 9, STICK: 3600, MIX: .12, PASS: 300, FAST: 160,           // PASS und FAST: Tempo durch einen Strahl hindurch und Höchsttempo auf der Taste
 
  n: 0, solids: [], cores: [], finger: null, x: null,      // cores: Strahlen, die gerade auf etwas Festes treffen
  get cap() { return [this.MAX, 760, 480][Pace.level]; },

  fit() {
    if (this.x) return;
    const f = () => new Float32Array(this.MAX);
    for (const k of ['x', 'y', 'px', 'py', 'vx', 'vy', 'rho', 'near', 'r', 'ye', 'b', 'top']) this[k] = f();
    this.next = new Int32Array(this.MAX); this.pi = new Int32Array(this.MAX * 24); this.pj = new Int32Array(this.MAX * 24); this.pw = new Float32Array(this.MAX * 24); this.pnx = new Float32Array(this.MAX * 24); this.pny = new Float32Array(this.MAX * 24);
    this.heads = new Int32Array(1);
  },
  clear() { this.fit(); this.n = 0; },
  add(x, y, vx, vy, c) {
    this.fit();
    if (this.n >= this.cap) return false;
    const i = this.n++, q = typeof c === 'number' || typeof c === 'string' ? paintOf(c) : c;
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = q[0]; this.ye[i] = q[1]; this.b[i] = q[2]; this.top[i] = Math.max(q[0], q[1], q[2]);
    return true;
  },
  drop(i) { const l = --this.n; if (i !== l) for (const k of ['x', 'y', 'px', 'py', 'vx', 'vy', 'r', 'ye', 'b', 'top']) this[k][i] = this[k][l]; },
  burst(x, y, c, n = 30) {                                // eine Kugel Farbe an einer freien Stelle
    for (let i = 0; i < n; i++) { const a = i * 2.4, d = this.SIZE * .56 * Math.sqrt(i); this.add(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * d * 5, Math.sin(a) * d * 5 - 90, c); }
  },

  step(dt) {
    this.fit();
    const n = this.n, { x, y, px, py, vx, vy } = this, gx = Tilt.ax, gy = Tilt.ay;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      vx[i] += gx * dt; vy[i] += gy * dt;
      const v = Math.hypot(vx[i], vy[i]); if (v > 1600) { vx[i] *= 1600 / v; vy[i] *= 1600 / v; }
      px[i] = x[i]; py[i] = y[i]; x[i] += vx[i] * dt; y[i] += vy[i] * dt;
    }
    const m = this.pairs();
    this.relax(m, dt);
    for (const q of this.cores) for (let i = 0; i < n; i++) {               // im Strahl selbst ist kein Platz: er reißt mit nach außen, was von innen ankommt, sonst staut es sich zwischen zwei Strahlen
      const d = x[i] - q.x; if (y[i] < q.y + 2 && y[i] > q.y - 45 && d < q.r + 2 && d > -q.r - 2) { const m = (q.dir || (d < 0 ? -1 : 1)) * this.PASS * dt; x[i] += m; px[i] += m; }      // Weg, aber kein Schwung
    }
    this.collide(dt);
    for (let i = 0; i < n; i++) { vx[i] = (x[i] - px[i]) / dt; vy[i] = (y[i] - py[i]) / dt; }
    this.blend(m, dt);
    for (let i = this.n - 1; i >= 0; i--) {               // im Becken gehört die Farbe zur Strömung
      const e = this.SIZE, out = y[i] > view.ch - e || y[i] < e && gy < 0 && y[i] < -20 + e || (gx > 500 ? x[i] > view.cw - e : gx < -500 && x[i] < e);
      if (y[i] < -60 && gy >= 0) continue;
      if (out || Pool.wetAt(x[i], y[i])) { Pool.take(x[i], y[i], [this.r[i], this.ye[i], this.b[i]], vx[i], vy[i]); this.drop(i); }
    }
  },
  pairs() {                                               // alle Paare in Reichweite, gefunden über ein Suchgitter
    const n = this.n, h = this.H, W = Math.ceil(view.cw / h) + 3, T = Math.ceil(view.ch / h) + 6, { x, y, next, pi, pj, pw, pnx, pny } = this, most = pi.length;
    if (this.heads.length < W * T) this.heads = new Int32Array(W * T);
    const heads = this.heads; heads.fill(-1);
    let m = 0;
    for (let i = 0; i < n; i++) {
      const cx = clamp(Math.floor(x[i] / h) + 1, 1, W - 2), cy = clamp(Math.floor(y[i] / h) + 3, 1, T - 2);
      for (let b = cy - 1; b <= cy + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) for (let j = heads[b * W + a]; j >= 0; j = next[j]) {
        const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
        if (d2 >= h * h || m >= most) continue;
        const d = Math.sqrt(d2), w = 1 - d / h;
        pi[m] = i; pj[m] = j; pw[m] = w;
        if (d > 1e-4) { pnx[m] = dx / d; pny[m] = dy / d; } else { const a2 = i * 2.4; pnx[m] = Math.cos(a2); pny[m] = Math.sin(a2); }
        m++;
      }
      next[i] = heads[cy * W + cx]; heads[cy * W + cx] = i;
    }
    return m;
  },
  relax(m, dt) {                                          // zu dicht: auseinander, etwas zu locker: zusammen (Oberflächenspannung); verschiedene Farben halten kaum aneinander und bleiben darum getrennt
    const n = this.n, { x, y, r, ye, b, rho, near, pi, pj, pw, pnx, pny } = this, k = dt * dt;
    rho.fill(0, 0, n); near.fill(0, 0, n);
    for (let q = 0; q < m; q++) { const w = pw[q], a = w * w, b = a * w; rho[pi[q]] += a; rho[pj[q]] += a; near[pi[q]] += b; near[pj[q]] += b; }
    for (let q = 0; q < m; q++) {
      const i = pi[q], j = pj[q], w = pw[q], other = Math.min(1, (Math.abs(r[i] - r[j]) + Math.abs(ye[i] - ye[j]) + Math.abs(b[i] - b[j])) * 1.6), p = Math.max(-.9, rho[i] + rho[j] - 2 * this.REST);
      const P = p * this.STIFF * (p < 0 ? 1 - .9 * other : 1), N = (near[i] + near[j]) * this.NEAR * (1 + .5 * other);
      const d = clamp(k * (P * w + N * w * w) * .5, -1, 2.4), ax = d * pnx[q], ay = d * pny[q];
      x[i] -= ax; y[i] -= ay; x[j] += ax; y[j] += ay;
    }
  },
  blend(m, dt) {                                          // Zähigkeit gleicht Geschwindigkeiten an, Berührung die Farben
    const { vx, vy, r, ye, b, top, pi, pj, pw } = this, f = Math.min(.45, this.VISC * dt), g = Math.min(.45, this.MIX * dt);
    for (let q = 0; q < m; q++) {
      const i = pi[q], j = pj[q], w = pw[q], s = f * w, c = g * w;
      const dx = (vx[j] - vx[i]) * s, dy = (vy[j] - vy[i]) * s; vx[i] += dx; vy[i] += dy; vx[j] -= dx; vy[j] -= dy;
      const d0 = (r[j] - r[i]) * c, d1 = (ye[j] - ye[i]) * c, d2 = (b[j] - b[i]) * c, d3 = (top[j] - top[i]) * c;
      r[i] += d0; r[j] -= d0; ye[i] += d1; ye[j] -= d1; b[i] += d2; b[j] -= d2; top[i] += d3; top[j] -= d3;
    }
  },
  // Abstand eines Punktes von einem festen Körper (negativ = innen) und die Richtung nach außen
  gap(o, x, y, out) {
    let dx, dy; const R = o.r; if (o.a) {                 // gekippt: in seiner eigenen Lage rechnen
      const c = Math.cos(o.a), s = Math.sin(o.a), px = x - o.x, py = y - o.y, u = px * c + py * s, v = py * c - px * s, a = u - clamp(u, -o.w, o.w), b = v - clamp(v, -o.h, o.h), l = Math.sqrt(a * a + b * b);
      if (l < 1e-4) { out[0] = s; out[1] = -c; return -R - Math.min(v + o.h, R); } out[0] = (a * c - b * s) / l; out[1] = (a * s + b * c) / l; return l - R;
    }
    if (o.bx !== undefined) { const ux = o.bx - o.ax, uy = o.by - o.ay, t = clamp(((x - o.ax) * ux + (y - o.ay) * uy) / (ux * ux + uy * uy || 1), 0, 1); dx = x - o.ax - ux * t; dy = y - o.ay - uy * t; }       // Rampe: Strecke mit runden Enden
    else if (o.w === undefined) { dx = x - o.x; dy = y - o.y; } else { dx = x - clamp(x, o.x - o.w, o.x + o.w); dy = y - clamp(y, o.y - o.h, o.y + o.h); }        // Rechteck mit runden Ecken: Kern und Radius
    const d = Math.hypot(dx, dy);
    if (d < 1e-4) { out[0] = 0; out[1] = -1; return -R - Math.min(o.w !== undefined ? y - (o.y - o.h) : 0, R); }
    out[0] = dx / d; out[1] = dy / d;
    return d - R;
  },
  collide(dt) {
    const n = this.n, { x, y, px, py } = this, s = this.SIZE * .5, all = this.finger ? [...this.solids, this.finger] : this.solids, o = [0, 0], slip = Math.exp(-1.1 * dt);
    for (let i = 0; i < n; i++) {
      for (const b of all) {
        if (b.w !== undefined) { const m = b.w + b.h + b.r + s, u = x[i] - b.x, v = y[i] - b.y; if (u > m || u < -m || v > m || v < -m) continue; } const d = this.gap(b, x[i], y[i], o) - s;
        if (b.dome && d < 30 && o[1] < 0) { const q = x[i] - b.x; x[i] += b.dome * dt * dt * (Math.sign(q) * .4 + .6 * q / (b.w + b.r)); }      // fließt ab wie auf einer leichten Wölbung
        if (b.dome && d < 24 && o[1] < -.3) { const v = x[i] - px[i], most = this.FAST * dt; if (v > most) px[i] += (v - most) * .07; else if (v < -most) px[i] += (v + most) * .07; }      // auf der Taste bremst die Reibung, sonst schießt die Farbe seitlich davon
        if (d > 5) continue;
        if (d > 0) { const p = this.STICK * (o[1] > .35 ? .12 : 1) * dt * dt * (1 - d / 5); x[i] -= o[0] * p; y[i] -= o[1] * p; continue; }       // Haften: Wasser folgt der Rundung und tropft unten ab
        x[i] -= o[0] * d; y[i] -= o[1] * d;
        const ux = (b.vx || 0) * dt, uy = (b.vy || 0) * dt, mx = x[i] - px[i] - ux, my = y[i] - py[i] - uy, along = -mx * o[1] + my * o[0], away = mx * o[0] + my * o[1];
        const t = along * slip, e = Math.max(0, away) * .2;                   // kein Trampolin: vom Aufprall bleibt nur, was die Wand entlang geht
        px[i] = x[i] - ux - (-o[1] * t + o[0] * e); py[i] = y[i] - uy - (o[0] * t + o[1] * e);
        if (b.push) b.push(o[1] * d * .35, x[i]);      // der Film ist leicht
      }
      if (x[i] < s) x[i] = s; else if (x[i] > view.cw - s) x[i] = view.cw - s;
    }
  },

  /* ---- Bild: Dichte und Farbe auf einem feinen Gitter, daraus eine Haut mit Licht und Schatten.
     Gerechnet wird nur in den Kacheln, in denen etwas ist. Die Kante entsteht doppelt so fein wie das Gitter. ---- */
  G: 1.5, T: 32, R: 11.5, EDGE: .74, gw: 0, gh: 0,
  grid() {
    const W = Math.ceil(view.cw / this.G) + 4, H = Math.ceil(view.ch / this.G) + 4, T = this.T;
    if (this.gw === W && this.gh === H) return;
    this.gw = W; this.gh = H; this.tw = Math.ceil(W / T); this.th = Math.ceil(H / T);
    this.map = new Float32Array(W * H * 6);                 // je Punkt: Dichte, Farbgewicht, drei Malfarben, Höchstwert
    this.skin = new Uint8ClampedArray(W * H * 3); this.now = new Uint8Array(this.tw * this.th); this.was = new Uint8Array(this.tw * this.th);
    this.cv = document.createElement('canvas'); this.cv.width = this.tw * T * 2; this.cv.height = this.th * T * 2;
    this.img = this.cv.getContext('2d').createImageData(T * 2, T * 2);
  },
  draw(c) {
    if (Wet.on || Wet.init()) {
      const { n, x, y, vx, vy, r, ye, b, top, rho, SIZE } = this;
      Wet.batch(c, () => {                                // im dichten Strahl größer und weicher, damit man keine einzelnen Teilchen sieht; ein Tropfen allein bleibt klein
        for (let i = 0; i < n; i++) { const v = Math.hypot(vx[i], vy[i]), k = 1 + Math.min(1.4, v / 400), q = Math.min(1, rho[i] / 1.2), R = SIZE * lerp(1.6, 2.5, q); Wet.put(x[i], y[i], R / Math.pow(k, .3), R * k, v > 1 ? Math.atan2(-vx[i], vy[i]) : 0, [r[i], ye[i], b[i], top[i]], 0, lerp(1, .26, q)); }
      }, .7); return;
    }
    this.grid();
    const { n, x, y, G, T, R, EDGE, gw: W, gh: H, tw, th, now, was, skin, cv } = this, D = this.map, reach = R / G, k = 1 / (R * R), g = cv.getContext('2d'), o = [0, 0, 0];
    now.fill(0);
    for (let i = 0; i < n; i++) {
      const u = x[i] / G + 1, v = y[i] / G + 1, a0 = Math.max(0, Math.ceil(u - reach)), a1 = Math.min(W - 1, Math.floor(u + reach)), b0 = Math.max(0, Math.ceil(v - reach)), b1 = Math.min(H - 1, Math.floor(v + reach)), r = this.r[i], ye = this.ye[i], b = this.b[i], t = this.top[i];
      if (a1 < a0 || b1 < b0) continue;
      for (let q = b0 / T | 0; q <= (b1 / T | 0); q++) for (let p = a0 / T | 0; p <= (a1 / T | 0); p++) now[q * tw + p] = 1;
      for (let q = b0; q <= b1; q++) {
        const dy = (q - v) * G, e = 1 - dy * dy * k;
        if (e > 0) for (let p = a0; p <= a1; p++) {
          const dx = (p - u) * G, s = e - dx * dx * k; if (s <= 0) continue;
          const w = s * s, j = (q * W + p) * 6; D[j] += w;
          if (s > .25) { const h = w * w, m = h * h * h * h;                 // die Farbe zählt viel schärfer als die Dichte: das nächste Teilchen bestimmt sie, das gibt klare Kanten
            D[j + 1] += m; D[j + 2] += r * m; D[j + 3] += ye * m; D[j + 4] += b * m; D[j + 5] += t * m; }
        }
      }
    }
    const top = i => D[i] < 3.4 ? D[i] : 3.4, V = W * 6;
    for (let z = 0; z < tw * th; z++) if (now[z]) {       // erst Farbe und Licht an jedem Gitterpunkt
      const p0 = Math.max(2, z % tw * T), q0 = Math.max(2, (z / tw | 0) * T), p1 = Math.min(W - 2, z % tw * T + T), q1 = Math.min(H - 2, (z / tw | 0) * T + T);
      for (let q = q0; q < q1; q++) for (let p = p0; p < p1; p++) {
        const j = (q * W + p) * 6, m = D[j + 1]; if (D[j] < .2 || !m) continue;
        const nx = top(j - 12) - top(j + 12) + top(j - 6) - top(j + 6), ny = top(j - 2 * V) - top(j + 2 * V) + top(j - V) - top(j + V), up = -(nx * .5 + ny * .8);
        paintRgb(D[j + 2] / m, D[j + 3] / m, D[j + 4] / m, D[j + 5] / m, o);
        const lit = clamp(up * .11, -.34, .26) + .55 * clamp((up - 2.6) / 1.6, 0, 1), l = Math.abs(lit), a = lit > 0 ? 255 : 14, b = lit > 0 ? 255 : 4, d = lit > 0 ? 255 : 40;       // Licht von links oben, dazu ein Glanzstreifen
        const h = j / 2; skin[h] = o[0] + (a - o[0]) * l; skin[h + 1] = o[1] + (b - o[1]) * l; skin[h + 2] = o[2] + (d - o[2]) * l;
      }
    }
    const d = this.img.data, side = T * 2; let lo = th, hi = -1;
    for (let z = 0; z < tw * th; z++) {                   // dann je Gitterzelle vier Bildpunkte
      const tx = z % tw, ty = z / tw | 0;
      if (!now[z]) { if (was[z]) g.clearRect(tx * side, ty * side, side, side); continue; }
      lo = Math.min(lo, ty); hi = Math.max(hi, ty); d.fill(0);
      for (let q = 0; q < T && ty * T + q < H - 1; q++) for (let p = 0; p < T && tx * T + p < W - 1; p++) {
        const j = (ty * T + q) * W + tx * T + p, a = D[j * 6], b = D[j * 6 + 6], e = D[(j + W) * 6], f = D[(j + W) * 6 + 6];
        if (a < EDGE && b < EDGE && e < EDGE && f < EDGE) continue;
        for (let m = 0; m < 4; m++) {
          const u = m & 1 ? .75 : .25, v = m & 2 ? .75 : .25, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, s = w0 * a + w1 * b + w2 * e + w3 * f;
          if (s < EDGE) continue;
          const i = ((q * 2 + (m >> 1)) * side + p * 2 + (m & 1)) * 4, h = j * 3, l = h + W * 3;
          d[i] = w0 * skin[h] + w1 * skin[h + 3] + w2 * skin[l] + w3 * skin[l + 3]; d[i + 1] = w0 * skin[h + 1] + w1 * skin[h + 4] + w2 * skin[l + 1] + w3 * skin[l + 4]; d[i + 2] = w0 * skin[h + 2] + w1 * skin[h + 5] + w2 * skin[l + 2] + w3 * skin[l + 5];
          d[i + 3] = Math.min(1, (s - EDGE) / .1) * 255;
        }
      }
      g.putImageData(this.img, tx * side, ty * side);
    }
    for (let z = 0; z < tw * th; z++) if (now[z]) for (let q = (z / tw | 0) * T; q < Math.min(H, (z / tw | 0) * T + T); q++) D.fill(0, (q * W + z % tw * T) * 6, Math.min(q * W + W, q * W + z % tw * T + T) * 6);
    [this.now, this.was] = [was, now];
    if (hi < 0) return;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(cv, 0, lo * side, cv.width, (hi - lo + 1) * side, -G, (lo * T - 1) * G, cv.width / 2 * G, (hi - lo + 1) * T * G);
  }
};

// Malfarbe (rot, gelb, blau und ihr Höchstwert) als r, g, b; rechnet wie blend und fromPaint, aber ohne Zwischenlisten
function paintRgb(r, y, b, peak, out) {
  const lo = Math.min(r, y, b), hi = Math.max(r, y, b), up = hi - lo < 1e-5 ? 1 : Math.max(1, (peak - lo) / (hi - lo));
  r = (r - lo) * up; y = (y - lo) * up; b = (b - lo) * up;
  const top = Math.max(r, y, b), m = Math.min(y, b), c0 = r + y - m, c1 = y + m, c2 = 2 * (b - m), s = Math.max(c0, c1, c2) / (top || 1) || 1, white = 1 - Math.min(1, top + lo);
  out[0] = clamp((c0 / s + white) * 255, 0, 255); out[1] = clamp((c1 / s + white) * 255, 0, 255); out[2] = clamp((c2 / s + white) * 255, 0, 255);
}
/* Leuchten: Eine Mischung aus vielen Farben würde braun oder beige. Hier bleibt nur ihr Farbton, kräftig und hell. k: 0 gar nicht, 1 ganz */
function vividRgb(o, k) {
  const hi = Math.max(o[0], o[1], o[2]), lo = Math.min(o[0], o[1], o[2]) * .8, m = 246 / Math.max(12, hi - lo);
  for (let i = 0; i < 3; i++) o[i] = lerp(o[i], clamp((o[i] - lo) * m, 0, 255), k); return o;
}
