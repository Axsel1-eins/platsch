/* =====================================================================
   ANZEIGE
   ===================================================================== */
const $ = id => document.getElementById(id);
const canvas = $('game');
let ctx = canvas.getContext('2d', { alpha: false });
const confCanvas = $('confetti'), cctx = confCanvas.getContext('2d');
const view = { w: 400, h: 700, s: 1, dpr: 1, cw: 0, ch: 0, top: 0 };
const bg = document.createElement('canvas');
let motes = [], confetti = [], clock = 0;

function mix(hex, to, k) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = s => Math.round(lerp((a >> s) & 255, (b >> s) & 255, k));
  return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
}
const LIGHT = COLORS.map(c => mix(c, '#ffffff', .5));
const shaded = c => {
  const g = ctx.createLinearGradient(-R, 0, R, 0);
  g.addColorStop(0, mix(c, '#12062e', .2)); g.addColorStop(.24, mix(c, '#ffffff', .13));
  g.addColorStop(.6, c); g.addColorStop(1, mix(c, '#12062e', .24));
  return g;
};
const FILL = COLORS.map(shaded);
const GLASS_BACK = (() => {
  const g = ctx.createLinearGradient(-R, 0, R, 0);
  g.addColorStop(0, 'rgba(205,215,255,.20)'); g.addColorStop(.3, 'rgba(190,200,255,.07)');
  g.addColorStop(.75, 'rgba(190,200,255,.05)'); g.addColorStop(1, 'rgba(205,215,255,.16)');
  return g;
})();
const CORK = (() => {
  const g = ctx.createLinearGradient(-R, 0, R, 0);
  g.addColorStop(0, '#94602f'); g.addColorStop(.35, '#dda768'); g.addColorStop(1, '#8c5829');
  return g;
})();
// Umriss einer Form, um off nach außen versetzt; mit cut unterhalb von y = cut
function outline(shape, off, cut) {
  const p = new Path2D(), wall = shape.wall, n = wall.length, side = [];
  for (let i = 0; i < n; i++) {
    const a = wall[Math.max(0, i - 1)], b = wall[Math.min(n - 1, i + 1)], dx = i === n - 1 ? -1 : b[0] - a[0], dy = i === n - 1 ? 0 : b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    if (!cut || wall[i][1] >= cut) side.push([Math.max(0, wall[i][0] + dy / d * off), i ? wall[i][1] - dx / d * off : 0]);
  }
  if (cut) side.unshift([(() => { const old = G; pickShape(shape); const v = halfAt(cut); pickShape(old); return v; })() + off, cut]);
  side.forEach((q, i) => i ? p.lineTo(-q[0], q[1]) : p.moveTo(-q[0], q[1]));
  for (let i = side.length - 2; i >= 0; i--) p.lineTo(side[i][0], side[i][1]);
  return p;
}
for (const q of Object.values(SHAPES)) {
  q.inner = outline(q, 1.6); q.inner.closePath(); q.outer = outline(q, 2.2); q.band = outline(q, 3.5, 8);
  pickShape(q);
  const streak = (d, gap, y0, y1) => { const p = new Path2D(); for (let y = y0; y <= y1; y += 4) { const x = d * (halfAt(y) - gap); if (y === y0) p.moveTo(x, y); else p.lineTo(x, y); } return p; };
  q.shine = [[streak(-1, 7.8, 18, 138), 4.6, .34], [streak(-1, 12.8, 22, 92), 1.6, .2], [streak(1, 5, 14, 146), 2, .2]];   // Glanzlichter folgen der Wand
}
pickShape(SHAPES.klar);
// Farbe aus der Tabelle oder, im Mischlabor, frei gemischt als #rrggbb
const ink = c => typeof c === 'string' ? c : COLORS[c], glow = c => typeof c === 'string' ? mix(c, '#ffffff', .5) : LIGHT[c];
const pill = (c, x, y, w, h) => {
  const r = Math.min(w, h) / 2;
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  if (h > w) { c.beginPath(); c.arc(x + r, y + r, r, Math.PI, 0); c.lineTo(x + w, y + h - r); c.arc(x + r, y + h - r, r, 0, Math.PI); c.closePath(); return; }
  c.lineTo(x + r, y + h); c.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); c.closePath();
};

function placeRows(n, plan, topPx, aw, ah) {
  let best = null;
  for (let r = 1; r <= 5; r++) {
    const cols = Math.ceil(plan / r), s = Math.min(aw / Math.max(2 * REACH + 4, cols * 64 + 14), ah / (HEAD + r * 174 + (r - 1) * 40 + 16), 2);
    if (!best || s > best.s * 1.04) best = { s, r, cols };
  }
  view.s = best.s; view.w = aw / view.s; view.h = view.ch / view.s; view.top = topPx / view.s;
  const rows = Math.min(best.r, Math.max(1, n)), Hu = ah / view.s, gapX = Math.min((view.w - 14) / best.cols, 84);
  const gapY = rows > 1 ? clamp((Hu - HEAD - rows * 174 - 16) / (rows - 1), 24, 70) : 0;
  const total = rows * 174 + (rows - 1) * gapY, y0 = view.top + Math.max(HEAD, (Hu - total) / 2);
  let i = 0;
  for (let r = 0; r < rows; r++) {
    const cnt = Math.floor(n / rows) + (r < n % rows ? 1 : 0);
    for (let k = 0; k < cnt; k++, i++) {
      const g = glasses[i];
      g.hx = view.w / 2 + (k - (cnt - 1) / 2) * gapX;
      g.hy = y0 + r * (174 + gapY);
    }
  }
}
function placeSpots(n, topPx, aw, ah) {                   // selbst gebaute Level: die Gläser stehen, wo sie hingestellt wurden
  const at = Game.spots;
  while (at.length < n) at.push(Spots.free(at, 9, 6));
  const xs = at.map(p => p[0]), ys = at.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = (x1 - x0) * Spots.DX, H = (y1 - y0) * Spots.DY;
  view.s = Math.min(aw / Math.max(2 * REACH + 4, W + 78), ah / (HEAD + H + 190), 2);
  view.w = aw / view.s; view.h = view.ch / view.s; view.top = topPx / view.s;
  const top = view.top + Math.max(HEAD, (ah / view.s - H - 174) / 2);
  glasses.forEach((g, i) => { g.hx = view.w / 2 + (at[i][0] - (x0 + x1) / 2) * Spots.DX; g.hy = top + (at[i][1] - y0) * Spots.DY; });
}
/* Anordnung in 1 bis 5 Reihen. Es wird immer Platz für das Extra-Glas
   mitgerechnet, damit sich die Größe beim Hinzufügen nicht ändert. */
function layout(snap) {
  view.cw = Math.max(1, window.innerWidth); view.ch = Math.max(1, window.innerHeight); Pad.fit(view.cw, view.ch);
  view.raw = window.devicePixelRatio; view.dpr = clamp(view.raw || 1, 1, 3);
  /* Genau so viele Bildpunkte, wie der Schirm hat. Bei 125 oder 150 % Windows-Skalierung ist das Fenster eine krumme Zahl von CSS-Punkten groß; wer da rundet, bekommt ein minimal gestrecktes und damit weiches Bild */
  const root = document.documentElement, box = root && root.getBoundingClientRect ? root.getBoundingClientRect() : { width: view.cw, height: view.ch }, exact = (v, w) => Math.abs(v - w) < 1.5 ? v : w, pw = Math.ceil(exact(box.width, view.cw) * view.dpr - .02), ph = Math.ceil(exact(box.height, view.ch) * view.dpr - .02);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw; canvas.height = ph; canvas.style.width = pw / view.dpr + 'px'; canvas.style.height = ph / view.dpr + 'px';
    view.cs = Math.min(view.dpr, 2); confCanvas.width = Math.round(view.cw * view.cs); confCanvas.height = Math.round(view.ch * view.cs);
    paintBackground(pw, ph);
  }
  const topPx = document.querySelector('header').offsetHeight + Coach.room(), botPx = document.querySelector('footer').offsetHeight;
  const n = glasses.length, plan = n + (Game.extra ? 0 : 1), aw = view.cw, ah = Math.max(80, view.ch - topPx - botPx);
  if (Game.spots) placeSpots(n, topPx, aw, ah);
  else placeRows(n, plan, topPx, aw, ah);
  if (snap) for (const g of glasses) {
    g.fresh = 3;
    if (g.role !== 'src') { g.bx = g.x = g.ox = g.hx; g.by = g.y = g.oy = g.hy - g.lift; g.vx = g.vy = 0; }
  }
  if (snap) for (const p of pours) {                      // laufende Güsse an die neue Anordnung anpassen
    if (p.phase === 'end') continue;
    const dir = pickDir(p.A, p.B);
    if (dir !== p.dir) {
      p.dir = dir; p.sx = -p.sx;
      for (const q of p.parcels) { q.x = -q.x; q.vx = -q.vx; }
      p.A.phi = -p.A.phi; p.A.phiV = -p.A.phiV; p.A.phe = -p.A.phe;
    }
    p.t -= DT; stepPourPose(p);
    p.A.ox = p.A.x; p.A.oy = p.A.y; p.A.oth = p.A.th; p.A.ophe = p.A.phe;
  }
}

function paintBackground(w, h) {
  bg.width = w; bg.height = h;
  const rnd = rng(4711);
  paintScene(bg.getContext('2d'), w, h, Look.of('back'), w / view.cw, rnd);
  motes = [];
  for (let i = 0; i < 16; i++) motes.push({ x: rnd(), y: rnd(), r: 1 + rnd() * 2, f: rnd() * 6.28, v: .4 + rnd() * .7 });
}
function paintScene(c, w, h, key, u, rnd) {               // u: Gerätepixel je Einheit, für kleine Bilder kleiner
  const m = Math.max(w, h), sky = Look.sky[key];
  let g = c.createLinearGradient(0, 0, w * .25, h);
  g.addColorStop(0, sky[0]); g.addColorStop(.45, sky[1]); g.addColorStop(1, sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  g = c.createRadialGradient(w * .5, h * .42, 0, w * .5, h * .42, m * .5);
  g.addColorStop(0, 'rgba(' + sky[3] + ',.30)'); g.addColorStop(1, 'rgba(' + sky[3] + ',0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w, y = rnd() * h, r = (.5 + rnd() * 1.1) * u;
    c.fillStyle = 'rgba(214,204,255,' + (.10 + rnd() * .28) + ')';
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  Look.scenery(c, w, h, rnd, key, u);
}

const lvls = [];
const NX = (nx, ny) => { let m = -Infinity; for (let i = 0; i < PN; i++) m = Math.max(m, PX[i] * nx + PY[i] * ny); return m; };   // tiefster Punkt
const HIDDEN = { c: -1, hex: '#4b3f7d', light: '#8f83c4', fill: shaded('#4b3f7d') };         // Verdecktes im Blindmodus
function shownLayers(g) {                                 // unten Verdecktes zu einer einzigen grauen Schicht zusammenfassen
  if (!g.fog) return g.layers;
  let v = 0, i = 0;
  while (i < g.layers.length && v < g.fog - 1e-6) v += g.layers[i++].v;
  return [Object.assign({ v, hid: true }, HIDDEN), ...g.layers.slice(i)];
}
function drawLiquid(g, nx, ny) {
  const S = shownLayers(g), n = g.layers.length && S.length;
  if (!n) return;
  const ux = ny, uy = -nx, marks = Prefs.marks, labels = marks.labels;
  let sum = 0;
  for (let i = 0; i < n; i++) { sum += S[i].v; lvls[i] = levelFor(nx, ny, sum * UNIT); }
  const top = lvls[n - 1];
  chordAt(nx, ny, top);
  const t0 = chord.a, t1 = chord.b, amp = Math.min(1, sum / .3);
  const pt = (t, d, move) => { const x = ux * t + nx * d, y = uy * t + ny * d; if (move) ctx.moveTo(x, y); else ctx.lineTo(x, y); };
  const crest = off => {
    pt(-260, top - g.w[0] * amp + off, true);
    for (let i = 0; i < COLS; i++) pt(lerp(t0, t1, i / (COLS - 1)), top - g.w[i] * amp + off);
    pt(260, top - g.w[COLS - 1] * amp + off);
  };
  // Von oben nach unten, jede Schicht deckt die darüber zu: keine Fugen. Grenzen zwischen Farben schwappen träger als die Oberfläche und eigene Wellen laufen darauf nach.
  ctx.save(); ctx.beginPath(); crest(0); pt(260, 400); pt(-260, 400); ctx.closePath(); ctx.clip();
  for (let i = n - 1; i >= 0; i--) {
    ctx.beginPath();
    if (i === n - 1) { pt(-260, top - 20, true); pt(260, top - 20); } else {
      const gap = (lvls[i] - top) / 26, slant = clamp((g.phe - g.psi) * (.4 + .6 * (i + 1) / n), -gap, gap), swing = Math.min(1, gap);
      chordAt(nx, ny, lvls[i]); const a = chord.a, b = chord.b, m = (a + b) / 2;
      for (let k = 0; k < COLS; k += 1) { const t = lerp(a, b, k / (COLS - 1)), d = lvls[i] + (t - m) * slant - g.wi[k] * swing * ((n - i) % 2 ? 1 : -1); if (!k) pt(-260, lvls[i] + (a - m) * slant, true); pt(t, d); }
      pt(260, lvls[i] + (b - m) * slant);
    }
    pt(260, 400); pt(-260, 400); ctx.closePath();
    ctx.fillStyle = S[i].fill || FILL[S[i].c]; ctx.fill();
    const pat = marks.pattern && S[i].c >= PLAIN ? patternOf(S[i].c, ctx) : null;
    if (pat) {                                            // Muster liegt waagrecht wie die Flüssigkeit
      ctx.save(); ctx.rotate(Math.atan2(uy, ux)); ctx.scale(1 / TILE_K, 1 / TILE_K);
      ctx.fillStyle = pat; ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
  // helle Oberfläche
  ctx.lineJoin = 'round';
  const thick = Math.min(3.2, sum * 20);
  if (labels !== 'off' || g.fog) {
    for (let i = 0; i < n; i++) {
      const lo = i ? lvls[i - 1] : NX(nx, ny), hi = lvls[i], v = S[i].v, k = Math.max(1, Math.round(v)), size = Math.min(1, v * 1.3);
      if (size < .3 || !S[i].hid && (labels === 'off' || S[i].c < marks.from)) continue;
      for (let j = 0; j < k; j++) {
        const d = lerp(hi, lo, (j + .5) / k);
        chordAt(nx, ny, d);
        const t = (chord.a + chord.b) / 2;
        ctx.save(); ctx.translate(ux * t + nx * d, uy * t + ny * d); ctx.rotate(Math.atan2(uy, ux)); ctx.scale(size, size);
        ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(20,8,45,.85)'; ctx.fillStyle = '#fff';
        const c = S[i].c;
        if (labels === 'letters' || S[i].hid) {
          ctx.font = '800 17px "Segoe UI", Roboto, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3.6;
          const text = S[i].hid ? '?' : LETTERS[c]; ctx.strokeText(text, 0, .8); ctx.fillText(text, 0, .8);
        } else { ctx.stroke(SYMBOLS[c]); ctx.fill(SYMBOLS[c], 'evenodd'); }
        ctx.restore();
      }
    }
  }
  ctx.beginPath(); crest(thick / 2); ctx.strokeStyle = S[n - 1].light || LIGHT[S[n - 1].c]; ctx.lineWidth = thick; ctx.stroke();
}

// Dünner Rest an der Wand, der nach dem Ausgießen hinunterläuft
function drawFilm(g) {
  const S = G.side, dy = DEPTH / FILM;
  if (!g.wet) return;
  ctx.lineCap = 'butt';
  for (let k = 0; k < 2 * FILM; k++) {
    const f = g.film[k]; if (f < .03 || g.film[k] === 1) continue;
    const i = k % FILM, d = k < FILM ? -1 : 1, w = .8 + 2.6 * f;
    ctx.globalAlpha = g.alpha * Math.min(.7, f * .9); ctx.strokeStyle = ink(g.filmC[k]); ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(d * (S[i] - w / 2), i * dy); ctx.lineTo(d * (S[i + 1] - w / 2), (i + 1) * dy + .4); ctx.stroke();
  }
  ctx.globalAlpha = g.alpha;
}

function drawStream(p, a, B) {
  const P = p.parcels, back = (1 - a) * DT;
  if (!P.length) return;
  const pinch = p.ended ? clamp(p.tEnd / .15, 0, 1) : 0, BEAD = [0, .95, 1.3, .95, 0];
  const mid = [];
  if (pinch) for (const q of P) if (q.k >= 0) {
    const m = mid[q.k / 5 | 0] || (mid[q.k / 5 | 0] = { x: 0, y: 0, n: 0, w: 0 });
    m.x += q.x; m.y += q.y; m.n++; m.w = Math.max(m.w, q.w);
  }
  let run = [];
  const flush = () => {
    const n = run.length;
    if (n > 1) {
      const L = [], Q = [];
      for (let i = 0; i < n; i++) {
        const u = run[Math.max(0, i - 1)], v = run[Math.min(n - 1, i + 1)];
        let dx = v.x - u.x, dy = v.y - u.y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
        L.push([run[i].x - dy * run[i].w / 2, run[i].y + dx * run[i].w / 2]); Q.push([run[i].x + dy * run[i].w / 2, run[i].y - dx * run[i].w / 2]);
      }
      ctx.beginPath(); L.forEach((s, i) => i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]));
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(Q[i][0], Q[i][1]);
      ctx.closePath(); ctx.fillStyle = ink(p.c); ctx.fill();
      const e = run[n - 1], f = run[0];                   // runde Enden
      ctx.beginPath(); ctx.arc(e.x, e.y, e.w / 2, 0, 7); ctx.arc(f.x, f.y, f.w / 2, 0, 7); ctx.fill();
      const band = (u, v, col, al) => {                    // Licht links, Schatten rechts: der Strahl wirkt rund
        ctx.beginPath(); run.forEach((s, i) => i ? ctx.lineTo(s.x + s.w * u, s.y) : ctx.moveTo(s.x + s.w * u, s.y));
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(run[i].x + run[i].w * v, run[i].y);
        ctx.closePath(); ctx.fillStyle = col; ctx.globalAlpha = al; ctx.fill(); ctx.globalAlpha = 1;
      };
      band(.18, .5, mix(ink(p.c), '#12062e', .5), .4); band(-.34, -.1, glow(p.c), .75);
    }
    run = [];
  };
  let last = null;
  if (p.flow > 0) run.push({ x: -p.dir * (HOVER_X + 2), y: -HOVER_Y - Math.min(3, p.h * .4), w: Math.min(P[P.length - 1].w, 3 + p.h) });
  for (let i = P.length - 1; i >= 0; i--) {
    const q = P[i];
    if (last && last.s - q.s > 1) flush();
    last = q;
    let x = q.x - q.vx * back, y = q.y - q.vy * back;
    let w = q.w * Math.pow(60 / Math.max(60, q.vy), .34);
    if (pinch && q.k >= 0) {
      const m = mid[q.k / 5 | 0];
      x = lerp(x, m.x / m.n, .6 * pinch); y = lerp(y, m.y / m.n, .6 * pinch);
      w *= lerp(1, BEAD[q.k % 5], pinch);
    } else if (run.length && Math.abs(y - run[run.length - 1].y) < 1.2 && i) continue;
    run.push({ x, y, w });
    if (pinch === 1 && q.k >= 0 && q.k % 5 === 4) flush();
  }
  flush();
  if (pinch > .5) for (const m of mid) if (m) {
    ctx.fillStyle = ink(p.c); ctx.beginPath(); ctx.arc(m.x / m.n, m.y / m.n, Math.max(1.5, m.w * .36) * pinch, 0, 7); ctx.fill();
  }
}

// Fliegender Tropfen: rund, bei Tempo in Flugrichtung gestreckt, mit Lichtpunkt
function drawDrop(c, x, y, vx, vy, r, col) {
  const s = Math.min(1.7, 1 + Math.hypot(vx, vy) / 700);
  c.save(); c.translate(x, y); c.rotate(Math.atan2(vy, vx || 1e-3)); c.scale(s, 1 / Math.sqrt(s));
  c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.restore();
  if (r > 1.5) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x - r * .3, y - r * .35, r * .28, 0, 7); c.fill(); }
}

function drawGlass(g, a, idx) {
  const x = lerp(g.ox, g.x, a), y = lerp(g.oy, g.y, a), th = lerp(g.oth, g.th, a), be = th - lerp(g.ophe, g.phe, a);
  const nx = Math.sin(be), ny = Math.cos(be), sel = Game.sel === idx || g.mark, S = use(g), hint = Game.hint && (Game.hint.a === idx || Game.hint.b === idx);
  ctx.save();
  ctx.globalAlpha = g.alpha;
  ctx.translate(x, y); ctx.rotate(th);
  if (sel || hint) {                                      // Hervorhebung
    ctx.strokeStyle = hint ? 'rgba(255,214,70,' + (.35 + .25 * Math.sin(clock * 6)) + ')' : 'rgba(190,170,255,.32)';
    ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke(S.outer);
  }
  ctx.fillStyle = GLASS_BACK; ctx.fill(S.outer);
  if (g.role === 'dst' && g.pour) drawStream(g.pour, a, g);

  ctx.save(); ctx.clip(S.inner);
  drawFilm(g);
  drawLiquid(g, nx, ny);
  Look.liquid(ctx, g, nx, ny);
  for (const b of g.bubbles) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7);
    ctx.fillStyle = 'rgba(255,255,255,.26)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = .5; ctx.stroke();
  }
  Special.whirl(g);
  for (const d of g.drops) drawDrop(ctx, d.x, d.y, d.vx, d.vy, d.r, ink(d.c));
  ctx.restore();

  if (g.cork) {
    ctx.save(); ctx.translate(0, g.corkY); ctx.globalAlpha = g.alpha * clamp(1 + g.corkY / 46, 0, 1);
    Look.cap(ctx, g);
    ctx.restore();
  }

  Look.front(ctx, g);                                     // Vorderseite: Wand, Glanzlichter, Rand
  Special.draw(g);
  ctx.restore();
}

function drawHint() {
  const h = Game.hint;
  if (!h || h.a === h.b) return;
  const A = glasses[h.a], B = glasses[h.b], d = Math.sign(B.x - A.x) || 1;
  const x0 = A.x, y0 = A.y - 12, x1 = B.x, y1 = B.y - 14, cx = (x0 + x1) / 2, cy = Math.max(view.top + 4, Math.min(y0, y1) - 44);
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = '#ffd646'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.setLineDash([1, 7]); ctx.lineDashOffset = -clock * 26;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1 - 4); ctx.stroke(); ctx.setLineDash([]);
  ctx.translate(x1, y1 + 2); ctx.rotate(Math.atan2(y1 - cy, (x1 - cx) || d * .01));
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-7, -6); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function render(a) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  for (const m of motes) {
    const clock = Prefs.calm ? 0 : window.performance.now() / 1000, y = ((m.y - clock * .006 * m.v) % 1 + 1) % 1;
    ctx.fillStyle = 'rgba(205,190,255,' + (.10 + .09 * Math.sin(clock * m.v + m.f)) + ')';
    ctx.beginPath(); ctx.arc((m.x + .01 * Math.sin(clock * .3 * m.v + m.f)) * view.cw, y * view.ch, m.r * 1.6, 0, 7); ctx.fill();
  }
  Flows.draw(ctx);
  if (Screens.seen !== 'game') {
    Look.draw(a); Editor.draw(a); Mixer.draw(ctx, a); River.draw(ctx); Klecks.draw(ctx); Isle.draw(ctx); Rig.draw(ctx); Yard.frame();
    if (Screens.seen !== 'menu') return;
    Menu.draw(ctx);
    return;
  }
  const k = view.dpr * view.s;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  // ruhende Gläser, dann Ziele mit Strahl, dann das ausgewählte, zuletzt die kippenden
  glasses.forEach((g, i) => { if (!g.role && Game.sel !== i) drawGlass(g, a, i); });
  glasses.forEach((g, i) => { if (g.role === 'dst') drawGlass(g, a, i); });
  glasses.forEach((g, i) => { if (!g.role && Game.sel === i) drawGlass(g, a, i); });
  for (const p of pours) if (p.A.role === 'src' && p.A.pour === p) drawGlass(p.A, a, glasses.indexOf(p.A));
  Look.drawFx(ctx);
  drawHint();
  for (const s of sparks) {
    const f = 1 - s.t / s.life, x = s.g.x + s.x, y = s.g.y + s.y, r = s.r * f;
    ctx.fillStyle = s.col; ctx.globalAlpha = Math.min(1, f * 1.6);
    ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.quadraticCurveTo(x, y, x + r * 2, y); ctx.quadraticCurveTo(x, y, x, y + r * 2);
    ctx.quadraticCurveTo(x, y, x - r * 2, y); ctx.quadraticCurveTo(x, y, x, y - r * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function burstConfetti() {
  confetti = [];
  const quiet = Prefs.calm || !Prefs.effects, own = !quiet && Look.party();
  if (own) { confetti = own; return; }
  const n = quiet ? 0 : 150;
  for (let i = 0; i < n; i++) {
    const side = i % 2, sp = rand(.55, 1.25) * Math.sqrt(view.ch) * 34;
    const w = side ? rand(-2.2, -1.75) : rand(-1.4, -.95);
    confetti.push({ x: side ? view.cw + 8 : -8, y: view.ch * .82, vx: Math.cos(w) * sp * .9, vy: Math.sin(w) * sp, a: rand(0, 6), va: rand(-9, 9), f: rand(0, 6), s: rand(5, 10), c: COLORS[i % COLORS.length], t: 0 });
  }
}
let confDirty = false;
function stepConfetti(dt) {
  if (!confetti.length && !confDirty && !Curtain.on) return;
  const z = view.cs || 1; cctx.setTransform(1, 0, 0, 1, 0, 0);
  cctx.clearRect(0, 0, confCanvas.width, confCanvas.height);
  confDirty = confetti.length > 0 || Curtain.on;
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    if (c.t < 0) { c.t += dt; continue; }                 // Rakete wartet noch
    if (c.rain) { c.y += c.vy * dt; if (c.y > view.ch + 30) { confetti.splice(i, 1); continue; } cctx.setTransform(z, 0, 0, z, c.x * z, c.y * z); cctx.fillStyle = c.c; pill(cctx, -c.s / 2, -26, c.s, 34); cctx.fill(); continue; }
    if (c.end && c.t > c.end) { confetti.splice(i, 1); continue; }
    const drag = Math.exp(-1.5 * dt);
    c.t += dt; c.vx *= drag; c.vy = c.vy * drag + 620 * dt; c.x += (c.vx + Math.sin(c.t * 5 + c.f) * 32) * dt; c.y += c.vy * dt; c.a += c.va * dt;
    if (c.y > view.ch + 20 && c.vy > 0) { confetti.splice(i, 1); continue; }
    const co = Math.cos(c.a), si = Math.sin(c.a);
    cctx.setTransform(co * z, si * z, -si * z, co * z, c.x * z, c.y * z);
    cctx.fillStyle = c.c;
    if (c.star) { cctx.globalAlpha = clamp(2.2 * (1 - c.t / c.end), 0, 1); Look.star(cctx, 0, 0, c.s * 1.6); cctx.globalAlpha = 1; continue; }
    const h = c.s * .62 * Math.cos(c.t * 7 + c.f);
    cctx.fillRect(-c.s / 2, -h / 2, c.s, h);
  }
  cctx.setTransform(z, 0, 0, z, 0, 0);
  Curtain.draw(cctx, dt);
}
