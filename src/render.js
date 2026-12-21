/* =====================================================================
   ANZEIGE
   ===================================================================== */
const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d', { alpha: false });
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
const FILL = COLORS.map(c => {
  const g = ctx.createLinearGradient(-R, 0, R, 0);
  g.addColorStop(0, mix(c, '#12062e', .2)); g.addColorStop(.24, mix(c, '#ffffff', .13));
  g.addColorStop(.6, c); g.addColorStop(1, mix(c, '#12062e', .24));
  return g;
});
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
const tubePath = off => {
  const p = new Path2D(), r = R + off;
  p.moveTo(-r, 0); p.lineTo(-r, CY); p.arc(0, CY, r, Math.PI, 0, true); p.lineTo(r, 0);
  return p;
};
const INNER = tubePath(1.6), OUTER = tubePath(2.2);
INNER.closePath();
const pill = (c, x, y, w, h) => {
  const r = Math.min(w, h) / 2;
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  if (h > w) { c.beginPath(); c.arc(x + r, y + r, r, Math.PI, 0); c.lineTo(x + w, y + h - r); c.arc(x + r, y + h - r, r, 0, Math.PI); c.closePath(); return; }
  c.lineTo(x + r, y + h); c.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); c.closePath();
};

/* Anordnung in 1 bis 5 Reihen. Es wird immer Platz für das Extra-Glas
   mitgerechnet, damit sich die Größe beim Hinzufügen nicht ändert. */
function layout(snap) {
  view.cw = Math.max(1, window.innerWidth); view.ch = Math.max(1, window.innerHeight);
  view.dpr = clamp(window.devicePixelRatio || 1, 1, 3);
  const pw = Math.round(view.cw * view.dpr), ph = Math.round(view.ch * view.dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw; canvas.height = ph;
    confCanvas.width = Math.round(view.cw); confCanvas.height = Math.round(view.ch);
    paintBackground(pw, ph);
  }
  const topPx = document.querySelector('header').offsetHeight, botPx = document.querySelector('footer').offsetHeight;
  const n = glasses.length, plan = n + (Game.extra ? 0 : 1), aw = view.cw, ah = Math.max(80, view.ch - topPx - botPx);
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
      if (snap) {
        g.fresh = 3;
        if (g.role !== 'src') { g.bx = g.x = g.ox = g.hx; g.by = g.y = g.oy = g.hy - g.lift; g.vx = g.vy = 0; }
      }
    }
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
  const c = bg.getContext('2d'), rnd = rng(4711), m = Math.max(w, h);
  let g = c.createLinearGradient(0, 0, w * .25, h);
  g.addColorStop(0, '#3a1a72'); g.addColorStop(.45, '#24134f'); g.addColorStop(1, '#0b0f30');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  g = c.createRadialGradient(w * .5, h * .42, 0, w * .5, h * .42, m * .5);
  g.addColorStop(0, 'rgba(112,72,205,.30)'); g.addColorStop(1, 'rgba(112,72,205,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w, y = rnd() * h, r = (.5 + rnd() * 1.1) * w / view.cw;
    c.fillStyle = 'rgba(214,204,255,' + (.10 + rnd() * .28) + ')';
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  motes = [];
  for (let i = 0; i < 16; i++) motes.push({ x: rnd(), y: rnd(), r: 1 + rnd() * 2, f: rnd() * 6.28, v: .4 + rnd() * .7 });
}

const lvls = [];
const NX = (nx, ny) => { let m = -Infinity; for (let i = 0; i < PN; i++) m = Math.max(m, PX[i] * nx + PY[i] * ny); return m; };   // tiefster Punkt
function drawLiquid(g, nx, ny) {
  const n = g.layers.length;
  if (!n) return;
  const ux = ny, uy = -nx, marks = Prefs.marks, labels = marks.labels;
  let sum = 0;
  for (let i = 0; i < n; i++) { sum += g.layers[i].v; lvls[i] = levelFor(nx, ny, sum * UNIT); }
  const top = lvls[n - 1];
  chordAt(nx, ny, top);
  const t0 = chord.a, t1 = chord.b, amp = Math.min(1, sum / .3);
  const pt = (t, d, move) => { const x = ux * t + nx * d, y = uy * t + ny * d; if (move) ctx.moveTo(x, y); else ctx.lineTo(x, y); };
  const crest = off => {
    pt(-260, top - g.w[0] * amp + off, true);
    for (let i = 0; i < COLS; i++) pt(lerp(t0, t1, i / (COLS - 1)), top - g.w[i] * amp + off);
    pt(260, top - g.w[COLS - 1] * amp + off);
  };
  // von oben nach unten, jede Schicht greift etwas unter die nächste: keine Fugen
  for (let i = n - 1; i >= 0; i--) {
    ctx.beginPath();
    if (i === n - 1) crest(0); else { pt(-260, lvls[i], true); pt(260, lvls[i]); }
    const low = i ? lvls[i - 1] + 1.5 : 400;
    pt(260, low); pt(-260, low); ctx.closePath();
    ctx.fillStyle = FILL[g.layers[i].c]; ctx.fill();
    const pat = marks.pattern && g.layers[i].c >= PLAIN ? patternOf(g.layers[i].c, ctx) : null;
    if (pat) {                                            // Muster liegt waagrecht wie die Flüssigkeit
      ctx.save(); ctx.rotate(Math.atan2(uy, ux)); ctx.scale(1 / TILE_K, 1 / TILE_K);
      ctx.fillStyle = pat; ctx.fill(); ctx.restore();
    }
  }
  // helle Oberfläche
  ctx.lineJoin = 'round';
  const thick = Math.min(3.2, sum * 20);
  if (labels !== 'off') {
    for (let i = 0; i < n; i++) {
      const lo = i ? lvls[i - 1] : NX(nx, ny), hi = lvls[i], v = g.layers[i].v, k = Math.max(1, Math.round(v)), size = Math.min(1, v * 1.3);
      if (size < .3 || g.layers[i].c < marks.from) continue;
      for (let j = 0; j < k; j++) {
        const d = lerp(hi, lo, (j + .5) / k);
        chordAt(nx, ny, d);
        const t = (chord.a + chord.b) / 2;
        ctx.save(); ctx.translate(ux * t + nx * d, uy * t + ny * d); ctx.rotate(Math.atan2(uy, ux)); ctx.scale(size, size);
        ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(20,8,45,.85)'; ctx.fillStyle = '#fff';
        const c = g.layers[i].c;
        if (labels === 'letters') {
          ctx.font = '800 17px "Segoe UI", Roboto, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3.6;
          ctx.strokeText(LETTERS[c], 0, .8); ctx.fillText(LETTERS[c], 0, .8);
        } else { ctx.stroke(SYMBOLS[c]); ctx.fill(SYMBOLS[c], 'evenodd'); }
        ctx.restore();
      }
    }
  }
  ctx.beginPath(); crest(thick / 2); ctx.strokeStyle = LIGHT[g.layers[n - 1].c]; ctx.lineWidth = thick; ctx.stroke();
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
      ctx.closePath(); ctx.fillStyle = COLORS[p.c]; ctx.fill();
      const e = run[n - 1], f = run[0];                   // runde Enden
      ctx.beginPath(); ctx.arc(e.x, e.y, e.w / 2, 0, 7); ctx.arc(f.x, f.y, f.w / 2, 0, 7); ctx.fill();
      ctx.beginPath(); run.forEach((s, i) => i ? ctx.lineTo(s.x - s.w * .16, s.y) : ctx.moveTo(s.x - s.w * .16, s.y));
      ctx.strokeStyle = LIGHT[p.c]; ctx.globalAlpha = .55; ctx.lineWidth = 1.1; ctx.stroke(); ctx.globalAlpha = 1;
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
    ctx.fillStyle = COLORS[p.c]; ctx.beginPath(); ctx.arc(m.x / m.n, m.y / m.n, Math.max(1.5, m.w * .36) * pinch, 0, 7); ctx.fill();
  }
}

function drawGlass(g, a, idx) {
  const x = lerp(g.ox, g.x, a), y = lerp(g.oy, g.y, a), th = lerp(g.oth, g.th, a), be = th - lerp(g.ophe, g.phe, a);
  const nx = Math.sin(be), ny = Math.cos(be), sel = Game.sel === idx, hint = Game.hint && (Game.hint.a === idx || Game.hint.b === idx);
  ctx.save();
  ctx.globalAlpha = g.alpha;
  ctx.translate(x, y); ctx.rotate(th);
  if (sel || hint) {                                      // Hervorhebung
    ctx.strokeStyle = hint ? 'rgba(255,214,70,' + (.35 + .25 * Math.sin(clock * 6)) + ')' : 'rgba(190,170,255,.32)';
    ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke(OUTER);
  }
  ctx.fillStyle = GLASS_BACK; ctx.fill(OUTER);
  if (g.role === 'dst' && g.pour) drawStream(g.pour, a, g);

  ctx.save(); ctx.clip(INNER);
  drawLiquid(g, nx, ny);
  for (const b of g.bubbles) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7);
    ctx.fillStyle = 'rgba(255,255,255,.26)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = .5; ctx.stroke();
  }
  for (const d of g.drops) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fillStyle = COLORS[d.c]; ctx.fill(); }
  ctx.restore();

  if (g.cork) {
    ctx.save(); ctx.translate(0, g.corkY); ctx.globalAlpha = g.alpha * clamp(1 + g.corkY / 46, 0, 1);
    ctx.beginPath(); ctx.moveTo(-21.5, -15); ctx.quadraticCurveTo(0, -18, 21.5, -15); ctx.lineTo(18.5, 14); ctx.quadraticCurveTo(0, 17, -18.5, 14); ctx.closePath();
    ctx.fillStyle = CORK; ctx.fill();
    ctx.fillStyle = 'rgba(90,50,15,.45)';
    for (const s of [[-11, -9, 1.3], [5, -4, 1.6], [12, -11, 1], [-4, 5, 1.2], [10, 7, 1.3], [-13, 2, .9]]) { ctx.beginPath(); ctx.arc(s[0], s[1], s[2], 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // Vorderseite: Rand, Lippe, Glanzlichter
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(226,232,255,.80)'; ctx.lineWidth = 1.7; ctx.stroke(OUTER);
  pill(ctx, -14.5, 14, 4.6, 128); ctx.fillStyle = 'rgba(255,255,255,.34)'; ctx.fill();
  pill(ctx, -8, 20, 1.6, 74); ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill();
  pill(ctx, 14, 12, 2, 138); ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, CY, 15.5, 2.1, 2.75); ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = 2.4; ctx.stroke();
  pill(ctx, -26, -3.6, 52, 7.2);
  ctx.fillStyle = 'rgba(200,210,255,.26)'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,243,255,.94)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-20, -1.2); ctx.lineTo(-4, -1.2); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.restore();
}

function drawHint() {
  const h = Game.hint;
  if (!h) return;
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
    if (Screens.seen !== 'menu') return;
    Menu.drawStreams(ctx);
    const m = view.dpr * Menu.s;
    ctx.setTransform(m, 0, 0, m, 0, 0);
    for (const g of Menu.glasses) if (!g.off) drawGlass(g, a, -2);
    return;
  }
  const k = view.dpr * view.s;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  // ruhende Gläser, dann Ziele mit Strahl, dann das ausgewählte, zuletzt die kippenden
  glasses.forEach((g, i) => { if (!g.role && Game.sel !== i) drawGlass(g, a, i); });
  glasses.forEach((g, i) => { if (g.role === 'dst') drawGlass(g, a, i); });
  glasses.forEach((g, i) => { if (!g.role && Game.sel === i) drawGlass(g, a, i); });
  for (const p of pours) if (p.A.role === 'src' && p.A.pour === p) drawGlass(p.A, a, glasses.indexOf(p.A));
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
  const n = Prefs.calm || !Prefs.effects ? 0 : 150;
  for (let i = 0; i < n; i++) {
    const side = i % 2, sp = rand(.55, 1.25) * Math.sqrt(view.ch) * 34;
    const w = side ? rand(-2.2, -1.75) : rand(-1.4, -.95);
    confetti.push({ x: side ? view.cw + 8 : -8, y: view.ch * .82, vx: Math.cos(w) * sp * .9, vy: Math.sin(w) * sp, a: rand(0, 6), va: rand(-9, 9), f: rand(0, 6), s: rand(5, 10), c: COLORS[i % COLORS.length], t: 0 });
  }
}
let confDirty = false;
function stepConfetti(dt) {
  if (!confetti.length && !confDirty && !Curtain.on) return;
  cctx.setTransform(1, 0, 0, 1, 0, 0);
  cctx.clearRect(0, 0, confCanvas.width, confCanvas.height);
  confDirty = confetti.length > 0 || Curtain.on;
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i], drag = Math.exp(-1.5 * dt);
    c.t += dt; c.vx *= drag; c.vy = c.vy * drag + 620 * dt; c.x += (c.vx + Math.sin(c.t * 5 + c.f) * 32) * dt; c.y += c.vy * dt; c.a += c.va * dt;
    if (c.y > view.ch + 20 && c.vy > 0) { confetti.splice(i, 1); continue; }
    const co = Math.cos(c.a), si = Math.sin(c.a);
    cctx.setTransform(co, si, -si, co, c.x, c.y);
    cctx.fillStyle = c.c;
    const h = c.s * .62 * Math.cos(c.t * 7 + c.f);
    cctx.fillRect(-c.s / 2, -h / 2, c.s, h);
  }
  cctx.setTransform(1, 0, 0, 1, 0, 0);
  Curtain.draw(cctx, dt);
}
