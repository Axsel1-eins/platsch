/* =====================================================================
   BILDER  –  kleine Vorschau zu allem, was es im Shop gibt.
   Gezeichnet wird mit denselben Funktionen wie im Spiel.
   ===================================================================== */
const Pics = {
  BONUS: {                                                // zwei Farben der Scheibe und das Zeichen darauf
    undo: ['#5b8cff', '#1c2fb0', 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3'],
    hint: ['#ffb62e', '#b34a00', 'M9 18h6M10 21h4M8.500 15c0-2-2.500-3-2.500-6.500a6 6 0 0 1 12 0C18 12 15.500 13 15.500 15z'],
    restart: ['#3ddc84', '#0a6b4a', 'M4 12a8 8 0 1 0 2.600-5.900M4 3v5h5']
  },
  make(id, w, h, jar) { const cv = make('canvas', 'pic'); cv.setAttribute('aria-hidden', 'true'); this.draw(cv, id, w, h, jar); return cv; },
  draw(cv, id, w, h, jar) {                                    // id: 'bonus.undo' oder ein Teil wie 'glass.kelch'
    const c = cv.getContext('2d'), z = Pad.z, d = view.dpr * z, [slot, key] = id.split('.');
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = +(w * z).toFixed(1) + 'px'; cv.style.height = +(h * z).toFixed(1) + 'px';
    c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = c.lineJoin = 'round';
    if (slot === 'bonus') this.bonus(c, key, w, h); else this[slot](c, key || jar, w, h);
  },
  // Ein stehendes Glas mit einem anderen Teil an einem Platz; x, y: Mitte der Öffnung
  tube(c, look, x, y, k, tubes, cork, layer, fog) {
    const main = ctx, shape = G, g = newGlass(tubes);
    Look.force = Object.assign(Look.fresh(), look); ctx = c;
    g.cork = cork ? 1 : 0; g.corkY = 0; g.phi = .09; if (layer) g.layers = [layer]; g.fog = fog || 0;
    c.save(); c.translate(x, y); c.scale(k, k);
    try { stepLiquid(g); g.phiV = 0; drawGlass(g, 1, -2); } finally { c.restore(); ctx = main; Look.force = null; pickShape(shape); }
  },
  mode(c, key, w, h) {                                    // Spielmodi: ein Glas und rechts unten, worum es geht
    const k = (h - 6) / 182, x = w * .68, y = h * .66, r = h * .2;
    if (key === 'duel') { this.tube(c, {}, w * .3, 7 * k + 3, k, [2, 2, 0, 5]); this.tube(c, {}, w * .72, 7 * k + 3, k, [5, 5, 5]); return; }
    if (key === 'classic') { this.tube(c, {}, w * .3, 7 * k + 3, k, [0, 3, 3]); this.tube(c, {}, w * .72, 7 * k + 3, k, [2, 2, 2, 2]); return; }
    if (key === 'mix') {
      const hex = '#ff8a1f'; this.tube(c, {}, w * .5, 7 * k + 3, k, [], false, { c: -1, v: 2.6, hex, fill: shaded(hex), light: glow(hex) });
      for (const [d, col] of [[-1, '#ff2f45'], [1, '#ffd21f']]) { c.fillStyle = col; c.beginPath(); c.arc(w * .5 + d * w * .3, h * .34, h * .1, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.stroke(); }
      return;
    }
    this.tube(c, {}, w * .36, 7 * k + 3, k, key === 'blind' ? [1, 1, 1, 0] : key === 'race' ? [4, 7, 7, 3] : [2, 2, 2], false, null, key === 'blind' ? 3 : 0);
    if (key === 'blind') return;
    const g = c.createRadialGradient(x - r * .4, y - r * .5, r * .1, x, y, r * 1.1); g.addColorStop(0, key === 'race' ? '#ffffff' : '#ff9d5c'); g.addColorStop(1, key === 'race' ? '#c9c2ea' : '#c4310a');
    c.fillStyle = 'rgba(8,2,30,.45)'; c.beginPath(); c.arc(x, y + 2, r + 1, 0, 7); c.fill();
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = key === 'race' ? '#ff5470' : '#fff'; c.lineWidth = 3; c.stroke();
    if (key === 'race') {
      c.strokeStyle = '#ff5470'; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y - r - 4.5); c.moveTo(x - 4, y - r - 5.5); c.lineTo(x + 4, y - r - 5.5); c.stroke();
      c.strokeStyle = '#2a1658'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(x, y - r * .6); c.lineTo(x, y); c.lineTo(x + r * .42, y + r * .2); c.stroke();
    } else { c.fillStyle = '#fff'; c.font = '900 ' + Math.round(r * 1.25) + 'px "Segoe UI", Roboto, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('7', x, y + 1); }
  },
  glass(c, key, w, h) { const k = (h - 6) / 182; this.tube(c, { glass: key }, w / 2, 7 * k + 3, k, [0, 3, 2, 1]); },
  jar(c, q, w, h) { const k = (h - 4) / 182, hex = Mixer.hex(q.parts); this.tube(c, { glass: q.shape }, w / 2, 7 * k + 2, k, [], false, { c: -1, v: Mixer.sum(q.parts) / q.ml * CAP, hex, fill: shaded(hex), light: glow(hex) }); },
  rim(c, key, w, h) { const k = w / 66; this.tube(c, { rim: key }, w / 2, 17 * k, k, [0, 0, 0, 0]); },
  cap(c, key, w, h) { const k = w / 66; this.tube(c, { cap: key }, w / 2, 26 * k, k, [6, 6, 6, 6], true); },
  liquid(c, key, w, h) { const k = w / 62; this.tube(c, { liquid: key }, w / 2, -48 * k, k, key === 'lava' ? [3, 3, 6, 6] : [4, 4, 7, 7]); },
  palette(c, key, w, h) {
    const n = 4, m = 3, s = Math.min(w / (n + .4), h / (m + .4));
    for (let i = 0; i < n * m; i++) { c.beginPath(); c.arc(w / 2 + (i % n - (n - 1) / 2) * s, h / 2 + (Math.floor(i / n) - (m - 1) / 2) * s, s * .42, 0, 7); c.fillStyle = Look.tint(key, BASE_COLORS[i]); c.fill(); }
  },
  pour(c, key, w, h) {
    const k = w / 92;
    c.fillStyle = COLORS[1]; pill(c, w / 2 - 4 * k, -12, 8 * k, h * .75); c.fill();
    this.tube(c, {}, w / 2, h * .44, k, [1, 1, 1, 1]);
    if (key === 'ohne') return;
    c.save(); c.scale(k, k);
    Look.drawFx(c, [[-25, -6], [20, -14], [-14, -23], [31, 0], [-34, 9], [10, -30]].map(([x, y], i) => ({ kind: key, x: w / 2 / k + x, y: h * .44 / k + y, t: .1 + i * .06, c: ['#fff3a0', LIGHT[1], '#ffffff'][i % 3], n: i % 2 ? '♪' : '♫' })));
    c.restore();
  },
  win(c, key, w, h) {
    const rnd = rng(9);
    if (key === 'feuer') for (const [x, y, z, col] of [[.32, .4, .3, 2], [.72, .3, .2, 0], [.68, .74, .19, 1]]) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, q = h * z * (i % 2 ? 1.25 : .75); c.fillStyle = i % 4 ? COLORS[col] : '#fff'; Look.star(c, w * x + Math.cos(a) * q, h * y + Math.sin(a) * q, 5); }
    else for (let i = 0; i < 24; i++) {
      c.fillStyle = COLORS[i % 9];
      if (key === 'regen') { pill(c, (i * .618 % 1) * (w - 6), rnd() * h * .9 - 6, 4 + rnd() * 2, 22); c.fill(); }
      else { c.save(); c.translate(rnd() * w, rnd() * h); c.rotate(rnd() * 6); c.fillRect(-4, -2.2, 8, 4.4); c.restore(); }
    }
  },
  back(c, key, w, h) { c.save(); this.frame(c, w, h); paintScene(c, w, h, key, .42, rng(4711)); c.restore(); },
  pool(c, key, w, h) {
    c.save(); this.frame(c, w, h); c.fillStyle = '#24134f'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, w, 0), d = h * .66;
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, 'rgb(' + Look.tide(channels(COLORS[[0, 5, 2, 3, 1, 7, 4][i]]), i / 6, key).map(Math.round).join() + ')');
    c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) c.lineTo(x, h - d - 4 * Math.sin(x / w * 9)); c.lineTo(w, h); c.closePath(); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h - d - 4 * Math.sin(x / w * 9); if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    Look.inPool(c, key, w, h, d * .9); c.restore();
  },
  frame(c, w, h) { c.beginPath(); c.moveTo(9, 0); c.arcTo(w, 0, w, h, 9); c.arcTo(w, h, 0, h, 9); c.arcTo(0, h, 0, 0, 9); c.arcTo(0, 0, w, 0, 9); c.closePath(); c.clip(); },
  coins(c, key, w, h) {                                   // je mehr Münzen, desto höher die Stapel
    const n = Number(key), all = clamp(Math.round(n / 12), 2, 14), k = Math.min(w / 46, h / 40), piles = all < 4 ? [[0, all]] : all < 8 ? [[-9, all >> 1], [10, all - (all >> 1)]] : [[-13, all * .3 | 0], [13, all * .3 | 0], [0, all - 2 * (all * .3 | 0)]];
    c.save(); c.translate(w / 2, h / 2 + 15 * k); c.scale(k, k);
    for (const [x, m] of piles) for (let i = 0; i < m; i++) {
      const y = -i * 4.6 - (x ? 0 : -2) * (piles.length > 2 ? 1 : 0), top = i === m - 1; c.fillStyle = '#a85c00'; c.beginPath(); c.ellipse(x, y + 2.4, 11, 4.8, 0, 0, 7); c.fill();
      const g = c.createLinearGradient(x - 11, 0, x + 11, 0); g.addColorStop(0, '#fff0a0'); g.addColorStop(.45, '#ffc62e'); g.addColorStop(1, '#e08a00'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 11, 4.8, 0, 0, 7); c.fill(); c.strokeStyle = '#8f4c00'; c.lineWidth = .8; c.stroke();
      if (top) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x, y, 7.4, 2.9, 0, 0, 7); c.stroke(); }
    }
    c.restore();
  },
  bonus(c, key, w, h) {
    const r = Math.min(w, h) / 2 - 3, x = w / 2, y = h / 2;
    if (key === 'extra') {
      const k = (h - 4) / 182; this.tube(c, {}, x - 9, 7 * k + 2, k, [0, 0]);
      c.fillStyle = '#35c46b'; c.beginPath(); c.arc(x + 15, y + 8, 12, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x + 9, y + 8); c.lineTo(x + 21, y + 8); c.moveTo(x + 15, y + 2); c.lineTo(x + 15, y + 14); c.stroke();
      return;
    }
    const [light, dark, path] = this.BONUS[key], g = c.createRadialGradient(x - r * .4, y - r * .5, r * .1, x, y, r * 1.1), p = new Path2D(path);
    g.addColorStop(0, light); g.addColorStop(1, dark);
    c.fillStyle = 'rgba(8,2,30,.45)'; c.beginPath(); c.arc(x, y + 2, r, 0, 7); c.fill();
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(x, y); c.scale(r / 15.5, r / 15.5); c.translate(-12, -12);
    c.strokeStyle = 'rgba(20,6,50,.45)'; c.lineWidth = 5.4; c.stroke(p);
    if (key === 'hint') { c.fillStyle = '#fff6b8'; c.fill(p); }
    c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.stroke(p); c.restore();
  }
};
