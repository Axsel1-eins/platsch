/* =====================================================================
   STOFFE  –  Holz, Stein, Metall und Gummi für die Körper in 2D
   Die Maserung wird einmal ausgerechnet und danach nur noch aufgelegt.
   Das Licht steht dagegen fest im Raum und kommt von links oben: Dreht
   sich eine Kiste, wandert der helle Rand auf die nächste Seite.
   Die Umrisse zeichnet weiter die Leinwand selbst, darum bleibt jede
   Kante scharf, egal wie fein der Schirm ist.
   ===================================================================== */
const Stoff = {
  L: [-.504, -.864], kept: new Map(),
  rnd(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; },
  noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = this.rnd(i, j), b = this.rnd(i, j + 1); return (a + (this.rnd(i + 1, j) - a) * u) * (1 - v) + (b + (this.rnd(i + 1, j + 1) - b) * u) * v; },
  get fine() { const d = typeof view === 'object' && view.dpr || 1; return Math.min(4, Math.max(2, Math.ceil(d * 1.5))); },      // Bildpunkte je Einheit: feiner als der Schirm, dann bleibt es auch gedreht scharf
  keep(key, make) { let v = this.kept.get(key); if (!v) { if (this.kept.size > 160) this.kept.clear(); v = make(); this.kept.set(key, v); } return v; },
  /* Zeichenfläche: in einer Seite die gewohnte, im Hintergrundprogramm (Worker) die ohne Seite. Gibt es beides nicht, bleiben die Körper schlicht */
  get able() { return typeof document === 'object' && !!document || typeof OffscreenCanvas === 'function'; },
  cloth() { return typeof document === 'object' && document ? document.createElement('canvas') : new OffscreenCanvas(1, 1); },
  /* Bild aus einer Rechnung: dot(x, y, o) füllt Rot, Grün, Blau und Deckkraft */
  sheet(key, w, h, dot) { return this.keep(key, () => { const v = this.cloth(), g = v.getContext('2d'); v.width = w; v.height = h; const img = g.createImageData(w, h), d = img.data, o = [0, 0, 0, 255]; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { dot(x, y, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3]; } g.putImageData(img, 0, 0); return v; }); },

  /* ---- Holz ---- Fasern laufen nach rechts, dazu Jahresringe und ein paar Astlöcher, um die sie herumfließen */
  grain() {
    if (this.fibre) return this.fibre; const W = 512, H = 256, o = this.fibre = new Float32Array(W * H), knots = [[58, 22, 6], [171, 61, 8], [96, 101, 5], [226, 108, 6]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let u = x / 2, v = y / 2, ast = 0; for (const [a, b, r] of knots) { const p = (u - a) / (r * 3), q = (v - b) / r, e = p * p + q * q; if (e < 9) { const k = Math.exp(-e); v += (q < 0 ? 1 : -1) * k * r * .8; ast = Math.max(ast, Math.exp(-(p * p * 6 + q * q * 2.4))); } }
      const f = this.noise(u * .034, v * .62) * .46 + this.noise(u * .1 + 7, v * 1.7 + 9) * .33 + this.noise(u * .3 + 3, v * 3.9) * .21, w = this.noise(u * .011 + 3, v * .06 + 1) * 5 + v * .15, ring = .5 + .5 * Math.sin(w * 6.283); o[y * W + x] = clamp((f - .22) * 1.35 * .78 + ring * ring * .24 + ast * .75, 0, 1); } return o;
  },
  wood(a, b) { const g = this.grain(), p = channels(a), q = channels(b); return this.sheet('holz' + a + b, 512, 256, (x, y, o) => { const k = g[y * 512 + x]; for (let i = 0; i < 3; i++) o[i] = p[i] + (q[i] - p[i]) * k; }); },
  /* ein Brett aus der Tafel schneiden; up: Fasern laufen von oben nach unten */
  board(c, tex, x, y, w, h, seed, up) {
    const l = up ? h : w, b = up ? w : h, sw = Math.min(510, l * 2), sh = Math.min(120, b * 2), sx = this.rnd(seed, 3) * (511 - sw), sy = this.rnd(seed, 8) * (255 - sh); if (!up) { c.drawImage(tex, sx, sy, sw, sh, x, y, w, h); return; } c.save(); c.translate(x + w, y); c.rotate(Math.PI / 2); c.drawImage(tex, sx, sy, sw, sh, 0, 0, l, b); c.restore();
  },
  nail(c, x, y, r) { c.fillStyle = 'rgba(24, 8, 0, .55)'; c.beginPath(); c.arc(x, y, r * 1.45, 0, 7); c.fill(); c.fillStyle = '#7b7f8e'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#e8ebf4'; c.beginPath(); c.arc(x - r * .25, y - r * .3, r * .42, 0, 7); c.fill(); },
  crate(W, H, n, v) {
    const q = this.fine; return this.keep(['kiste', W.toFixed(1), H.toFixed(1), n, v, q].join(), () => {
      const s = this.cloth(), c = s.getContext('2d'), tex = this.wood(...[['#edb673', '#b06a2c'], ['#dfa262', '#9c5a24'], ['#f2c386', '#bd7836']][n]), low = this.wood(...[['#c88b4c', '#7f4719'], ['#b97b40', '#713d14'], ['#d1954f', '#8a4f1e']][n]), t = Math.max(4, W * .155), a = -W / 2, b = -H / 2; s.width = Math.ceil((W + 2) * q); s.height = Math.ceil((H + 2) * q); c.setTransform(q, 0, 0, q, (W / 2 + 1) * q, (H / 2 + 1) * q);
      c.fillStyle = '#2e1505'; c.beginPath(); c.roundRect(a, b, W, H, 2.2); c.fill(); c.save(); c.beginPath(); c.rect(a + t * .8, b + t * .8, W - t * 1.6, H - t * 1.6); c.clip();
      const k = (W - 2 * t) / 4; for (let i = 0; i < 4; i++) { this.board(c, low, a + t + i * k + .45, b + t * .8, k - .9, H - t * 1.6, i * 7 + v * 31, true); c.fillStyle = 'rgba(40, 14, 0, ' + (.16 * this.rnd(i, v + 5)).toFixed(3) + ')'; c.fillRect(a + t + i * k, b, k, H); }
      const dark = (w, path) => { c.strokeStyle = 'rgba(30, 10, 0, .13)'; for (let i = 1; i < 6; i++) { c.lineWidth = w + i * t * .16; path(); } }, rod = () => { c.beginPath(); c.moveTo(a + t, -b - t); c.lineTo(-a - t, b + t); c.stroke(); }; dark(0, () => c.strokeRect(a + t, b + t, W - 2 * t, H - 2 * t)); dark(t * .9, rod);
      c.save(); const l = Math.hypot(W - 2 * t, H - 2 * t) + t * 2; c.rotate(Math.atan2(-(H - 2 * t), W - 2 * t)); this.board(c, tex, -l / 2, -t * .46, l, t * .92, v + 50); c.fillStyle = 'rgba(255, 240, 210, .34)'; c.fillRect(-l / 2, -t * .46, l, .8); c.fillStyle = 'rgba(40, 14, 0, .5)'; c.fillRect(-l / 2, t * .46 - .9, l, .9); c.restore(); c.restore();
      for (const [x, y, w, h, up, i] of [[a, b + t, t, H - 2 * t, true, 1], [-a - t, b + t, t, H - 2 * t, true, 2], [a, b, W, t, false, 3], [a, -b - t, W, t, false, 4]]) { this.board(c, tex, x + .3, y + .3, w - .6, h - .6, i * 13 + v * 5, up); c.lineWidth = .9; c.strokeStyle = 'rgba(46, 18, 2, .8)'; c.strokeRect(x + .3, y + .3, w - .6, h - .6); c.lineWidth = .7; c.strokeStyle = 'rgba(255, 238, 205, .28)'; c.strokeRect(x + 1.1, y + 1.1, w - 2.2, h - 2.2); }
      for (const x of [-1, 1]) for (const y of [-1, 1]) { this.nail(c, x * (W / 2 - t * .5), y * (H / 2 - t * .5), Math.max(1, t * .15)); } return s; });
  },
  stone() { return this.sheet('stein', 256, 256, (x, y, o) => { const n = (a, b) => this.noise(x * a + b, y * a + b * 2), k = n(.018, 4) * .5 + n(.05, 9) * .3 + n(.13, 1) * .2, f = this.rnd(x >> 1, y >> 1), g = this.rnd(x, y + 700), crack = Math.max(0, 1 - Math.abs(n(.022, 60) - .5) * 34) * clamp((n(.014, 90) - .46) * 8, 0, 1), v = (108 + 92 * k) * (f > .93 ? 1.24 : f < .1 ? .74 : 1) * (.94 + .12 * g) * (1 - .55 * crack); o[0] = v * .97; o[1] = v; o[2] = v * 1.1; }); },

  /* ---- Kugeln ---- je Bildpunkt gerechnet: n zeigt aus der Kugel heraus */
  ball(key, dot) { const R = 126; return this.sheet(key, 256, 256, (x, y, o) => { const a = (x - 127.5) / R, b = (y - 127.5) / R, d = Math.hypot(a, b); if (d >= 1 + 1 / R) { o[3] = 0; return; } const e = d > .9995 ? .9995 / d : 1, nx = a * e, ny = b * e; o[3] = 255; dot(nx, ny, Math.sqrt(1 - nx * nx - ny * ny), o); o[3] *= clamp((1 - d) * R + .5, 0, 1); }); },
  lamp(x, y, z) { const X = 2 * z * x, Y = 2 * z * y, s = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return s(-.78, -.66, X) * s(-.3, -.42, X) * s(-.93, -.8, Y) * s(.2, 0, Y); },      // Fenster, das sich spiegelt
  shine() { return this.ball('glanz', (x, y, z, o) => { const d = Math.max(0, -.395 * x - .677 * y + .621 * z), rim = (1 - z) ** 3, s = .34 + .82 * d + .14 * Math.max(0, y) * (1 - z), k = clamp(1 - s, 0, 1) * .8, w = clamp(Math.max(0, s - 1) * .5 + .82 * this.lamp(x, y, z) + rim * .34 * clamp(.4 - y, 0, 1), 0, 1), a = 1 - (1 - k) * (1 - w); o[0] = o[1] = o[2] = a ? 255 * w / a : 0; if (w < .02) o[2] = 34; o[3] = a * 255; }); },      // Licht und Schatten eines Balls, zum Darüberlegen
  beach(n) { const ink = channels(['#f5304f', '#1f6cf0', '#ff9f12'][n]); return this.ball('ball' + n, (x, y, z, o) => { const h = y * .82 + z * .57, v = y * -.57 + z * .82, a = Math.atan2(x, h) / 1.0472 + 6, f = a - Math.floor(a), r = Math.hypot(x, h), cap = clamp((.3 - r) * 60 + .5, 0, 1), e = Math.min(f, 1 - f) * r * 1.05, side = clamp((e) * 60, 0, 1), on = Math.floor(a) % 2 ? 1 : 0, k = v > 0 ? Math.max(cap, on ? .5 + .5 * side : .5 - .5 * side) : on, seam = 1 - .2 * Math.max(0, 1 - e * 32) * (1 - cap); for (let i = 0; i < 3; i++) o[i] = (248 + (ink[i] - 248) * k) * seam; }); },
  iron() { return this.ball('eisen', (x, y, z, o) => { const m = .05 * (this.noise(x * 9 + 20, y * 9 + 20) - .5), X = 2 * z * (x + m), Y = 2 * z * (y + m), Z = 2 * z * z - 1, up = clamp(-Y * 1.1 + .1, 0, 1), sky = [70 + 150 * up, 92 + 142 * up, 140 + 112 * up], low = clamp(Y * 1.6, 0, 1), k = clamp((Y + .06) * 9, 0, 1), d = Math.max(0, -.395 * x - .677 * y + .621 * z), rim = (1 - z) ** 4; for (let i = 0; i < 3; i++) { const g = [44, 42, 58][i] + low * [34, 28, 30][i]; let v = (sky[i] + (g - sky[i]) * k) * (.56 + .5 * d) * (.9 + .1 * Z); o[i] = v + (235 - v) * rim * .35; } }); },
  rust() { return this.ball('rost', (x, y, z, o) => { const k = this.noise(x * 5 + 30, y * 5 + 30) * .6 + this.noise(x * 17 + 9, y * 17 + 9) * .4; o[0] = 96; o[1] = 58; o[2] = 40; o[3] = 130 * clamp((k - .56) * 6, 0, 1) * z; }); },

  /* ---- Licht auf Kanten ---- Umriss P in den Maßen des Körpers, a: seine Drehung, d: Breite der gebrochenen Kante */
  relief(c, P, a, d, k, dark = '20, 6, 34') {
    let x = 0, y = 0; const n = P.length; for (const p of P) { x += p[0] / n; y += p[1] / n; } const inn = P.map(p => { const u = x - p[0], v = y - p[1], l = Math.hypot(u, v) || 1, e = Math.min(.5, d * 1.35 / l); return [p[0] + u * e, p[1] + v * e]; }), C = Math.cos(a), S = Math.sin(a);
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; let u = q[1] - p[1], v = p[0] - q[0]; const l = Math.hypot(u, v) || 1; if (u * (p[0] - x) + v * (p[1] - y) < 0) { u = -u; v = -v; } const s = ((u * C - v * S) * this.L[0] + (u * S + v * C) * this.L[1]) / l; c.fillStyle = s > 0 ? 'rgba(255, 247, 228, ' + (s * k).toFixed(3) + ')' : 'rgba(' + dark + ', ' + (-s * k * 1.15).toFixed(3) + ')'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(...inn[(i + 1) % n]); c.lineTo(...inn[i]); c.closePath(); c.fill(); }
  },
  /* oben links heller, unten rechts dunkler; füllt den Umriss, der gerade offen ist */
  light(c, a, R, k = 1) { const C = Math.cos(a), S = Math.sin(a), [x, y] = this.L, u = (x * C + y * S) * R, v = (-x * S + y * C) * R, g = c.createLinearGradient(u, v, -u, -v); g.addColorStop(0, 'rgba(255, 250, 235, ' + .24 * k + ')'); g.addColorStop(.42, 'rgba(255, 250, 235, 0)'); g.addColorStop(.5, 'rgba(22, 8, 50, 0)'); g.addColorStop(1, 'rgba(22, 8, 50, ' + .42 * k + ')'); c.fillStyle = g; c.fill(); },

  /* Eine kleine Karte mit allem, was Schatten wirft: die Körper und line, eine Liste aus [Punkte, Breite] */
  card(host, w, h, crew, line) {
    const q = .2, v = host.dark || (host.dark = this.cloth()), W = Math.ceil(w * q), H = Math.ceil(h * q), g = v.getContext('2d'); if (v.width !== W || v.height !== H) { v.width = W; v.height = H; } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(W / w, 0, 0, H / h, 0, 0); Wood.shadow(g, crew); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000';
    for (const j of crew.tank && crew.tank.jells || []) if (j.skin) { g.beginPath(); j.skin.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.fill(); } for (const [p, b] of line) { g.lineWidth = b; g.beginPath(); p.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.stroke(); } return { wall: this.tiles(w, h), shade: v };
  },
  back(c, host, w, h, crew, line) { if (!this.able) return null; const s = this.card(host, w, h, crew, line); c.drawImage(s.wall, 0, 0, w, h); c.save(); c.imageSmoothingEnabled = true; for (const [x, y, a] of [[7, 12, .2], [10, 17, .13], [13, 21, .08]]) { c.globalAlpha = a; c.drawImage(s.shade, x, y, w, h); } c.restore(); return s; },

  /* ---- Rückwand ---- helle Fliesen, von links oben beleuchtet. So sieht man Schatten und Licht im Wasser */
  tiles(w, h) {
    const q = Math.min(2, (typeof view === 'object' && view.dpr) || 1, Math.sqrt(4e6 / (w * h))); return this.keep(['wand', w, h, q.toFixed(3)].join(), () => {
      for (const k of this.kept.keys()) if (k.startsWith('wand')) this.kept.delete(k); const v = this.cloth(), c = v.getContext('2d'); v.width = Math.round(w * q); v.height = Math.round(h * q); c.setTransform(v.width / w, 0, 0, v.height / h, 0, 0); let g = c.createLinearGradient(0, 0, w * .25, h); g.addColorStop(0, '#8ea9cf'); g.addColorStop(.5, '#6079ae'); g.addColorStop(1, '#3d4f88'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const nx = Math.max(4, Math.round(w / clamp(w / 20, 34, 62))), T = w / nx, ny = Math.ceil(h / T), top = h - ny * T; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * T, y = top + j * T, r = this.rnd(i, j + 40); c.fillStyle = r < .5 ? 'rgba(18, 22, 74, ' + (.13 * (1 - 2 * r)).toFixed(3) + ')' : 'rgba(225, 240, 255, ' + (.12 * (2 * r - 1)).toFixed(3) + ')'; c.fillRect(x, y, T, T); g = c.createLinearGradient(x, y, x + T * .6, y + T); g.addColorStop(0, 'rgba(255, 255, 255, .09)'); g.addColorStop(.5, 'rgba(255, 255, 255, 0)'); g.addColorStop(1, 'rgba(14, 14, 60, .1)'); c.fillStyle = g; c.fillRect(x, y, T, T); }
      const line = (dx, dy, wide, col) => { c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); for (let i = 1; i < nx; i++) { c.moveTo(i * T + dx, 0); c.lineTo(i * T + dx, h); } for (let j = 0; j < ny; j++) { const y = top + j * T + dy; if (y > 0) { c.moveTo(0, y); c.lineTo(w, y); } } c.stroke(); }; line(1.3, 1.3, 1, 'rgba(235, 244, 255, .26)'); line(0, 0, 1.6, 'rgba(28, 34, 92, .5)');
      const m = Math.max(w, h); g = c.createRadialGradient(w * .3, -h * .1, m * .08, w * .45, h * .3, m * .95); g.addColorStop(0, 'rgba(255, 250, 230, .22)'); g.addColorStop(.4, 'rgba(90, 100, 170, 0)'); g.addColorStop(1, 'rgba(8, 6, 44, .55)'); c.fillStyle = g; c.fillRect(0, 0, w, h); return v; });
  }
};
