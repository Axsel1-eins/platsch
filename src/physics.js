/* =====================================================================
   GEOMETRIE  –  Glasinneres als Polygon, Volumen = Fläche
   Lokale Koordinaten: Ursprung Mitte der Öffnung, y nach unten.
   ===================================================================== */
const R = 20, CY = 150, DEPTH = CY + R, FULL_Y = 30;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
let PX, PY, PN, UNIT, BRIM, G;                            // Umriss, Fläche einer Einheit und Fassungsvermögen der gerade benutzten Form G

// Fläche des Polygons auf der Seite p·n >= c (n zeigt in die Flüssigkeit)
function areaBelow(nx, ny, c) {
  let sum = 0, first = true, fx = 0, fy = 0, lx = 0, ly = 0;
  let ax = PX[PN - 1], ay = PY[PN - 1], da = ax * nx + ay * ny - c;
  for (let i = 0; i < PN; i++) {
    const bx = PX[i], by = PY[i], db = bx * nx + by * ny - c;
    if ((da >= 0) !== (db >= 0)) {
      const k = da / (da - db), x = ax + (bx - ax) * k, y = ay + (by - ay) * k;
      if (first) { first = false; fx = x; fy = y; } else sum += lx * y - x * ly;
      lx = x; ly = y;
    }
    if (db >= 0) {
      if (first) { first = false; fx = bx; fy = by; } else sum += lx * by - bx * ly;
      lx = bx; ly = by;
    }
    ax = bx; ay = by; da = db;
  }
  if (first) return 0;
  return Math.abs(sum + lx * fy - fx * ly) / 2;
}

/* Glasformen. Jede hat oben dieselbe Öffnung und dieselbe Höhe, darunter eine eigene Wand. In jede passen genau vier Einheiten.
   Die Wand darf nach unten nur flach breiter werden, sonst bliebe beim Ausgießen Farbe in der Schulter liegen. */
const smooth = list => {                                  // Punkte [x, y, Radius] zu einer Wand mit runden Ecken
  const out = [];
  list.forEach((p, i) => {
    const a = list[i - 1], b = list[i + 1];
    if (!a || !b || !p[2]) { out.push([p[0], p[1]]); return; }
    const to = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(p[2], d * .49) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const u = to(a), v = to(b);
    for (let k = 0; k <= 6; k++) { const t = k / 6, m = 1 - t; out.push([m * m * u[0] + 2 * m * t * p[0] + t * t * v[0], m * m * u[1] + 2 * m * t * p[1] + t * t * v[1]]); }
  });
  return out;
};
const belly = (r, n) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(Math.PI / 2 * i / n), DEPTH - r + r * Math.sin(Math.PI / 2 * i / n)]);      // runder Boden
const WALLS = {
  klar: [[R, 0], ...belly(R, 9)],
  becher: smooth([[R, 0], [23, 14, 8], [23, DEPTH, 9], [0, DEPTH]]),
  kelch: smooth([[R, 0], [24, 30, 24], [22, 92, 40], [6, 163, 14], [6, DEPTH], [0, DEPTH]]),
  erlen: smooth([[R, 0], [14, 13, 8], [14, 58, 22], [27, 118, 20], [27, DEPTH, 11], [0, DEPTH]]),
  sanduhr: smooth([[R, 0], [23, 14, 10], [23, 42, 20], [10, 88, 18], [25, 136, 20], [25, DEPTH, 14], [0, DEPTH]]),
  tropfen: smooth([[R, 0], [12, 14, 9], [12, 44, 22], [26, 100, 26], ...belly(26, 9)]),
  welle: [...Array.from({ length: 29 }, (_, i) => [R + 2.6 - 2.6 * Math.cos(i * 5 * 2 * Math.PI / 46.67), i * 5]), ...smooth([[R, 141], [24, 156, 8], [16, DEPTH, 10], [0, DEPTH]])],
  diamant: smooth([[R, 0], [15, 12, 2], [15, 34, 2], [27, 74, 2], [27, 116, 2], [10, DEPTH, 2], [0, DEPTH]])
};
const SHAPES = {};
function pickShape(q) { if (q !== G) { G = q; PX = q.px; PY = q.py; PN = q.px.length; UNIT = q.unit; BRIM = q.brim; } return q; }
for (const key of Object.keys(WALLS)) {
  const wall = WALLS[key], both = [...wall.map(p => [-p[0], p[1]]), ...wall.slice(0, -1).reverse()];
  const q = SHAPES[key] = pickShape({ key, wall, px: both.map(p => p[0]), py: both.map(p => p[1]), unit: 1, brim: 1, tilt: 0, wide: Math.max(...wall.map(p => p[0])) });
  UNIT = q.unit = areaBelow(0, 1, FULL_Y) / CAP; BRIM = q.brim = areaBelow(0, 1, 1) / q.unit;
  let a = 90; while (a < 150 && areaBelow(Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180), R * Math.sin(a * Math.PI / 180)) > .01) a++;
  q.side = Array.from({ length: 25 }, (_, i) => halfAt(Math.min(DEPTH - .5, i * DEPTH / 24)));     // Wand in den Abschnitten des Films
  q.tilt = (a + 12) * Math.PI / 180;                      // so weit gekippt läuft alles heraus
}
pickShape(SHAPES.klar);
const use = g => pickShape(SHAPES[Look.of('glass', g)]);  // vor jeder Rechnung an einem Glas dessen Form einsetzen
function halfAt(y) {                                      // halbe innere Breite in Höhe y
  const wall = G.wall;
  for (let i = 1; i < wall.length; i++) if (wall[i][1] >= y) { const a = wall[i - 1], b = wall[i]; return b[1] - a[1] < 1e-9 ? b[0] : a[0] + (b[0] - a[0]) * clamp((y - a[1]) / (b[1] - a[1]), 0, 1); }
  return 0;
}

// Bisektion: Lage der Schnittlinie, unter der genau `area` liegt
function levelFor(nx, ny, area) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < PN; i++) { const d = PX[i] * nx + PY[i] * ny; if (d < lo) lo = d; if (d > hi) hi = d; }
  if (area <= 0) return hi;
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (areaBelow(nx, ny, m) > area) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// Endpunkte der Schnittlinie entlang u = (ny, -nx)
const chord = { a: 0, b: 0 };
function chordAt(nx, ny, c) {
  let a = Infinity, b = -Infinity;
  for (let i = 0, j = PN - 1; i < PN; j = i++) {
    const di = PX[i] * nx + PY[i] * ny - c, dj = PX[j] * nx + PY[j] * ny - c;
    if ((di >= 0) === (dj >= 0)) continue;
    const k = dj / (dj - di), x = PX[j] + (PX[i] - PX[j]) * k, y = PY[j] + (PY[i] - PY[j]) * k, t = x * ny - y * nx;
    if (t < a) a = t;
    if (t > b) b = t;
  }
  if (a > b) a = b = 0;
  chord.a = a; chord.b = b;
}

// Kippwinkel, bei dem der ruhende Pegel gerade die Ausgusskante erreicht
function spillAngle(area) {
  let lo = 0, hi = G.tilt;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (areaBelow(Math.sin(m), Math.cos(m), R * Math.sin(m)) > area) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}
function bottomY(x) {                                     // tiefste Stelle im Glas an der Stelle x
  const wall = G.wall; x = Math.abs(x);
  for (let i = wall.length - 1; i > 0; i--) { const a = wall[i - 1], b = wall[i], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (x >= lo && x <= hi && hi > lo) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return CY;
}

/* =====================================================================
   PHYSIK  –  stellt den Spielstand dar, entscheidet nichts
   ===================================================================== */
let DT = 1 / 120; const GRAV = 1600;                       // Zeitschritt; auf den Bildschirmen mit viel Wasser passt ihn beat (main.js) an den Monitor an
const COLS = 24, WAVE_K = Math.pow(130 / (2 * R / COLS), 2);
const SLOSH_Z = .1, FILM = 24;                            // Dämpfung des Schwappens; Abschnitte des Films an jeder Wand
const QMAX = 2900, WEIR = 150, Q_MIN = 130;              // Durchfluss in Fläche/s
const HOVER_X = 11, HOVER_Y = 24, REACH = 188, HEAD = 100;

const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
const rand = (a, b) => a + Math.random() * (b - a);

let glasses = [];        // Darstellung je Glas
let pours = [];          // laufende Gießvorgänge
let transfers = [];      // sanftes Zurückfließen bei Rückgängig
let sparks = [];         // Funkeln beim fertigen Glas (relativ zum Glas)
let stepNo = 0;

function layersOf(t) {   // gleiche Nachbarn verschmelzen zu einer Schicht
  const out = [];
  for (const c of t) {
    const l = out[out.length - 1];
    if (l && l.c === c) l.v++; else out.push({ c, v: 1 });
  }
  return out;
}

function newGlass(tube) {
  return {
    layers: layersOf(tube), hx: 0, hy: 0, x: 0, y: 0, th: 0, vx: 0, vy: 0, bx: 0, by: 0,
    ox: 0, oy: 0, oth: 0, ophe: 0,
    phi: 0, phiV: 0, phe: 0, qx: 0, qy: 0, qvx: 0, qvy: 0, ax: 0, ay: 0, fresh: 3,
    w: new Float64Array(COLS), wv: new Float64Array(COLS), wi: new Float64Array(COLS), psi: 0, psiV: 0,      // wi, psi: Wellen und Neigung der Farbgrenzen
    film: new Float32Array(2 * FILM), filmC: new Array(2 * FILM).fill(0), wet: false, fog: 0,
    nx: 0, ny: 1, c: DEPTH, t0: 0, t1: 0,
    lift: 0, wig: 0, pour: null, role: '', cork: Logic.done(tube) ? 1 : 0, corkY: Logic.done(tube) ? 0 : -46, corkV: 0,
    alpha: 1, delay: 0, bubbles: [], drops: []
  };
}
const volume = g => { let v = 0; for (const l of g.layers) v += l.v; return v; };

function waveAt(g, x, y) {
  const span = g.t1 - g.t0;
  if (span < 1) return 0;
  const s = clamp(((x * g.ny - y * g.nx) - g.t0) / span, 0, 1) * (COLS - 1), i = Math.min(COLS - 2, Math.floor(s));
  return lerp(g.w[i], g.w[i + 1], s - i);
}
// > 0: Punkt liegt unter der Oberfläche (oder am Glasboden)
function submerged(g, x, y) {
  return Math.max(x * g.nx + y * g.ny - g.c + waveAt(g, x, y), y - bottomY(x) + 1.5);
}
function surfaceY(g, x) { return Math.min((g.c - x * g.nx) / Math.max(.3, g.ny), bottomY(x) - 1.5); }

function kick(g, x, amount) {                            // Impuls auf die Oberfläche an lokaler Stelle x
  const span = g.t1 - g.t0;
  if (span < 1) return;
  const j = clamp(Math.round((x * g.ny - (surfaceY(g, x)) * g.nx - g.t0) / span * (COLS - 1)), 0, COLS - 1);
  g.wv[j] += amount;
  if (j > 0) g.wv[j - 1] += amount * .6;
  if (j < COLS - 1) g.wv[j + 1] += amount * .6;
}

function stepLiquid(g) {
  use(g);
  // Beschleunigung der Flüssigkeitsmitte; Drehung ist dadurch mit enthalten
  const qx = g.x - 105 * Math.sin(g.th), qy = g.y + 105 * Math.cos(g.th);
  const vx = (qx - g.qx) / DT, vy = (qy - g.qy) / DT;
  if (g.fresh > 0) { g.fresh--; g.ax = g.ay = 0; }
  else {
    g.ax += (clamp((vx - g.qvx) / DT, -9000, 9000) - g.ax) * .35;
    g.ay += (clamp((vy - g.qvy) / DT, -9000, 9000) - g.ay) * .35;
  }
  g.qx = qx; g.qy = qy; g.qvx = vx; g.qvy = vy;

  // Schwappen: gedämpfter Federschwinger um die scheinbare Schwerkraftrichtung
  const target = .42 * Math.tanh(Math.atan2(g.ax - (g.role === 'src' ? 0 : GRAV * Tilt.x), Math.max(500, GRAV - g.ay)) / .42);
  const z = g.role === 'src' && g.pour && g.pour.phase === 'pour' ? .4 : SLOSH_Z;
  const kw = Math.PI / (2 * Math.max(9, halfAt(clamp(g.c, 1, DEPTH - 6)))), om = clamp(Math.sqrt(GRAV * kw * Math.tanh(kw * Math.max(4, DEPTH - g.c))), 6, 15);      // Takt aus Breite und Tiefe: flach schwappt langsam
  g.phiV += (-om * om * (g.phi - target) - 2 * z * om * g.phiV) * DT;
  g.phi += g.phiV * DT;
  if (Math.abs(g.phi) > .46) { g.phi = .46 * Math.sign(g.phi); g.phiV *= -.2; }
  g.phe = g.phi * (.12 + .88 * Math.abs(Math.cos(g.th)));
  const oi = om * .5;                                     // Grenzen zwischen zwei Farben: fast gleich schwer, darum träge und lange in Bewegung
  g.psiV += (-oi * oi * (g.psi - target * .5) - .14 * oi * g.psiV - .8 * g.phiV) * DT;
  g.psi = clamp(g.psi + g.psiV * DT, -.3, .3);

  // Wellen: gekoppelte Säulen, reflektierende Wände
  const w = g.w, v = g.wv, shove = g.ay * DT * .16;
  let mw = 0, mv = 0;
  for (let i = 0; i < COLS; i++) {
    const l = i ? i - 1 : 0, r = i < COLS - 1 ? i + 1 : i;
    v[i] += (WAVE_K * (w[l] + w[r] - 2 * w[i]) - 30 * w[i]) * DT + shove * Math.cos(2 * Math.PI * i / (COLS - 1));
  }
  let pv = v[0];
  for (let i = 0; i < COLS; i++) {
    const cur = v[i], nx = i < COLS - 1 ? v[i + 1] : cur;
    v[i] = (cur + (pv + nx - 2 * cur) * .05) * .98;
    pv = cur;
    w[i] = clamp(w[i] + v[i] * DT, -7, 7);
    mw += w[i]; mv += v[i];
  }
  mw /= COLS; mv /= COLS;
  for (let i = 0; i < COLS; i++) { w[i] -= mw; v[i] -= mv; g.wi[i] += (w[i] * .55 - g.wi[i]) * .035; }

  // Aktuelle Oberfläche in Glaskoordinaten
  const be = g.th - g.phe;
  g.nx = Math.sin(be); g.ny = Math.cos(be);
  g.c = levelFor(g.nx, g.ny, volume(g) * UNIT);
  chordAt(g.nx, g.ny, g.c);
  g.t0 = chord.a; g.t1 = chord.b;
  if (stepNo % 3 === 0) stepFilm(g);

  // Spritzer
  for (let i = g.drops.length - 1; i >= 0; i--) {
    const d = g.drops[i];
    d.vy += GRAV * DT; d.x += d.vx * DT; d.y += d.vy * DT;
    const lim = Math.max(0, halfAt(d.y) - d.r);
    if (d.x > lim) { d.x = lim; d.vx = -Math.abs(d.vx) * .5; }
    if (d.x < -lim) { d.x = -lim; d.vx = Math.abs(d.vx) * .5; }
    if (d.y < 6) { d.y = 6; d.vy = Math.abs(d.vy) * .3; }
    if (d.vy > 0 && submerged(g, d.x, d.y) > 0) { kick(g, d.x, -d.r * 9); g.drops.splice(i, 1); }
  }
  // Luftblasen: erst mitgerissen, dann Auftrieb
  for (let i = g.bubbles.length - 1; i >= 0; i--) {
    const b = g.bubbles[i];
    b.t += DT;
    b.v += (-b.up - b.v) * 5 * DT;
    const side = Math.sin(b.t * 13 + b.f) * 9;
    b.x += (g.nx * b.v + g.ny * side) * DT; b.y += (g.ny * b.v - g.nx * side) * DT;
    b.y = Math.min(b.y, DEPTH - b.r - 1);
    const lim = Math.max(0, halfAt(b.y) - b.r - 1);
    b.x = clamp(b.x, -lim, lim);
    if (b.t > 2.5 || b.x * g.nx + b.y * g.ny - g.c + waveAt(g, b.x, b.y) < b.r) {
      if (b.t < 2.5) kick(g, b.x, b.r * 7);
      g.bubbles.splice(i, 1);
    }
  }
  // Korken fällt in die Öffnung und federt kurz nach
  if (g.cork) {
    g.corkV += 1500 * DT; g.corkY += g.corkV * DT;
    if (g.corkY > 0) { g.corkY = 0; g.corkV = Math.abs(g.corkV) > 60 ? -g.corkV * .28 : 0; }
  }
}

function stepFilm(g) {                                    // benetzte Wand: solange Farbe daran steht voll, danach läuft sie ab, oben zuerst
  const top = g.layers[g.layers.length - 1], c = top ? top.hex || top.c : 0, S = G.side;
  if (!top && !g.wet) return;
  let any = false;
  for (let k = 0; k < 2 * FILM; k++) {
    const i = k % FILM, y = (i + .5) * DEPTH / FILM, x = (k < FILM ? -1 : 1) * (S[i] + S[i + 1]) / 2;
    if (top && x * g.nx + y * g.ny > g.c + 2) { g.film[k] = 1; g.filmC[k] = c; }
    else if (g.film[k] > .02) g.film[k] *= 1 - 3 * DT * (2.2 - 1.3 * i / FILM); else g.film[k] = 0;
    if (g.film[k]) any = true;
  }
  g.wet = any;
}

function stepIdle(g) {
  if (g.delay > 0) { g.delay -= DT; return; }
  if (g.openT > 0) g.openT = Math.max(0, g.openT - DT);
  if (g.alpha < 1) g.alpha = Math.min(1, g.alpha + DT * 5);
  const k = 260, d = 24;
  g.vx += (k * (g.hx - g.bx) - d * g.vx) * DT;
  g.vy += (k * (g.hy - g.lift - g.by) - d * g.vy) * DT;
  g.bx += g.vx * DT; g.by += g.vy * DT;
  let ox = 0, th = 0;
  if (g.wig > 0) {
    g.wig = Math.max(0, g.wig - DT);
    const e = g.wig / .5, s = Math.sin((.5 - g.wig) * 40) * e;
    ox = 4.5 * s; th = .06 * s;
  }
  g.x = g.bx + ox; g.y = g.by; g.th = th;
}

// Anheben und Absetzen von Hand geschieht nie ganz gerade: kleiner seitlicher Ruck
function setLift(g, h) {
  if (g.lift === h) return;
  g.lift = h; g.phiV += (Math.random() < .5 ? -1 : 1) * rand(2.2, 3.2);
}

function pickDir(src, dst) {                             // +1: steht links vom Ziel und gießt nach rechts
  const left = dst.hx - REACH >= 0, right = dst.hx + REACH <= view.w;
  let dir = src.hx < dst.hx - 1 ? 1 : src.hx > dst.hx + 1 ? -1 : (dst.hx > view.w / 2 ? 1 : -1);
  if (dir === 1 && !left && dst.hx < view.w / 2) dir = -1;
  else if (dir === -1 && !right && dst.hx > view.w / 2) dir = 1;
  return dir;
}

function startPour(ai, bi, c, n, onDone, onEnd) {
  const A = glasses[ai], B = glasses[bi], dir = pickDir(A, B);
  use(A);
  A.lift = 0; A.wig = 0; B.wig = 0; B.lift = 0;
  A.alpha = B.alpha = 1; A.delay = B.delay = 0;           // Einblenden abbrechen, sonst bliebe das Glas unsichtbar
  const p = {
    A, B, c, n, dir, onDone, onEnd, phase: 'move', t: 0,
    T: .34 + Math.hypot(A.hx - B.hx, A.hy - B.hy) / 1700,
    sx: A.x + dir * R - A.hx, sy: A.y - A.hy,             // Startpunkt der Ausgusskante relativ zum Heimplatz
    ang: 0, om: 0, left: n, arrived: 0, vx: 36, flow: 0, h: 0,
    parcels: [], ended: false, tEnd: 0, filled: false, back0: 0, glug: 0
  };
  p.pre = Math.max(0, spillAngle(volume(A) * UNIT) - .1);
  A.pour = p; A.role = 'src'; B.pour = p; B.role = 'dst';
  pours.push(p);
}

// Glas so legen, dass seine Ausgusskante bei (px, py) sitzt
function placeByLip(g, dir, ang, px, py, bound) {
  g.th = dir * ang;
  g.x = px - dir * R * Math.cos(ang);
  g.y = py - R * Math.sin(ang);
  if (bound) {                                           // im Bild halten
    const s = Math.sin(g.th), c = Math.cos(g.th), bx = g.x - CY * s, by = g.y + CY * c, e = 27 * Math.abs(c) + 4 * Math.abs(s), wide = use(g).wide + 4;
    const x0 = Math.min(bx - wide, g.x - e), x1 = Math.max(bx + wide, g.x + e);
    if (x0 < 1) g.x += 1 - x0; else if (x1 > view.w - 1) g.x -= x1 - view.w + 1;
    const y0 = Math.min(by - 24, g.y - 27 * Math.abs(s) - 4);
    if (y0 < view.top + 1) g.y += view.top + 1 - y0;
  }
}

function stepPourPose(p) {
  const A = p.A, B = p.B, tx = B.x - p.dir * HOVER_X, ty = B.y - HOVER_Y;
  p.t += DT;
  if (p.phase === 'move') {
    const e = ease(p.t / p.T), x0 = A.hx + p.sx, y0 = A.hy + p.sy, cy = Math.min(y0, ty) - 26, cx = (x0 + tx) / 2, i = 1 - e;
    p.ang = p.pre * ease((p.t / p.T - .2) / .8);
    placeByLip(A, p.dir, p.ang, i * i * x0 + 2 * i * e * cx + e * e * tx, i * i * y0 + 2 * i * e * cy + e * e * ty, true);
    if (p.t >= p.T) { p.phase = 'pour'; p.t = 0; }
  } else if (p.phase === 'pour') {
    // Der Winkel wächst laufend; geregelt wird nur, wie schnell.
    const goal = 1.2 + 5.6 * clamp(p.left / .28, 0, 1);
    const want = p.h > 0 ? clamp((goal - p.h) * .28, .03, 1.5) : 2;
    p.om += (want - p.om) * .2;
    p.ang = Math.min(use(A).tilt, p.ang + p.om * DT);
    placeByLip(A, p.dir, p.ang, tx, ty, false);
  } else if (p.phase === 'back') {
    const T = .40 + Math.hypot(A.hx - B.hx, A.hy - B.hy) / 2000;
    const e = ease(p.t / T), x1 = A.hx + p.dir * R, y1 = A.hy, cy = Math.min(y1, ty) - 22, cx = (x1 + tx) / 2, i = 1 - e;
    p.ang = p.back0 * (1 - ease(p.t / T / .85));
    placeByLip(A, p.dir, p.ang, i * i * tx + 2 * i * e * cx + e * e * x1, i * i * ty + 2 * i * e * cy + e * e * y1, true);
    if (p.t >= T) {
      A.x = A.bx = A.hx; A.y = A.by = A.hy; A.th = 0; A.vx = A.vy = 0;
      A.pour = null; A.role = ''; p.phase = 'end';
    }
  }
}

function stepPourFlow(p) {
  const A = p.A, B = p.B, dir = p.dir;
  p.flow = 0; use(A);
  if (p.phase === 'pour') {
    p.h = dir * R * A.nx - A.c;                           // Überlaufhöhe über der Ausgusskante
    let q = p.h > 0 ? Math.min(QMAX, WEIR * Math.pow(p.h, 1.5) + Q_MIN) : 0;
    if (q) q *= 1 + .15 * Math.sin(p.t * 33) * Math.min(1, p.t * 2);      // Luft drängt stoßweise ins Glas, es gluckert
    if (p.t > 7) q = QMAX;                                // Notausgang, falls der Pegel die Kante nie erreichen sollte
    if (q > 0) {
      let dv = q * DT / UNIT;
      if (dv >= p.left - 1e-6) dv = p.left;                 // größer als die Grenze, ab der eine leere Schicht verschwindet
      const top = A.layers[A.layers.length - 1];
      top.v -= dv; p.left -= dv;
      if (top.v < 1e-7) A.layers.pop();
      use(B);
      const vy = 20, drop = Math.max(8, surfaceY(B, 0) + HOVER_Y), fall = (Math.sqrt(vy * vy + 2 * GRAV * drop) - vy) / GRAV;
      p.vx += (30 + 16 * q / QMAX - p.vx) * .03;             // träge, damit der Strahl nicht knickt
      p.parcels.push({
        x: -dir * HOVER_X, y: -HOVER_Y, vx: dir * Math.min((HOVER_X + 7) / fall, p.vx), vy,
        w: (3.4 + 8.6 * Math.sqrt(Math.min(1, q / QMAX))) * (1 + .07 * Math.sin(stepNo * .55) + .05 * Math.sin(stepNo * 1.27)), dv, s: stepNo, land: false, k: -1
      });
      p.flow = q;
      if (p.left <= 0) {
        p.left = 0; p.ended = true; p.tEnd = 0;
        const N = p.parcels.length;                       // das Strahlende zerfällt in Tropfen
        for (let k = 0; k < 20 && k < N; k++) p.parcels[N - 1 - k].k = k;
        p.phase = 'back'; p.t = 0; p.back0 = p.ang; p.h = 0;
      }
    }
  }
  if (p.ended) p.tEnd += DT;

  use(B);
  let inAir = false;
  for (let i = 0; i < p.parcels.length; i++) {
    const q = p.parcels[i];
    if (q.s !== stepNo) { q.x += q.vx * DT; q.y += q.vy * DT + GRAV * DT * DT / 2; q.vy += GRAV * DT; }
    if (!q.land) {
      if (submerged(B, q.x, q.y) >= 0) { q.land = true; land(p, q); }
      else inAir = true;
    } else {
      q.y = Math.min(q.y, bottomY(q.x) - 2);
      q.old = (q.old || 0) + 1;
    }
  }
  while (p.parcels.length && p.parcels[0].old > 2) p.parcels.shift();

  if (p.ended && !inAir && !p.filled) {
    p.filled = true;
    B.pour = null; B.role = '';
    p.onDone(p);
  }
}

function land(p, q) {
  const B = p.B;
  const c = p.mix ? p.mix[2] : p.c;
  let top = B.layers[B.layers.length - 1], dv = q.dv;
  if (!top || top.c !== c) { top = { c, v: 0 }; B.layers.push(top); }
  if (p.mix) {                                            // die Farbe darunter wird verbraucht, das Gemisch wächst doppelt so schnell
    const y = B.layers[B.layers.length - 2];
    if (y && y.c === p.mix[1]) { const used = Math.min(y.v, q.dv); y.v -= used; dv += used; if (y.v < 1e-7) B.layers.splice(B.layers.length - 2, 1); }
  }
  top.v += dv; p.arrived += q.dv;
  const f = q.dv * UNIT / (QMAX * DT);                    // 0..1 relative Stärke
  if (!p.hit) {                                           // erster Kontakt: Delle und Krone
    p.hit = true; kick(B, q.x, -70); const y = surfaceY(B, q.x);
    if (Prefs.effects) for (let i = 0; i < 9 && B.drops.length < 26; i++) { const s = i / 4 - 1; B.drops.push({ x: clamp(q.x + s * 4, -R + 3, R - 3), y: y - 2.5, vx: s * rand(40, 90), vy: -rand(110, 210) * (1.2 - .5 * Math.abs(s)) * Math.min(1, y / 60), r: rand(.8, 1.9), c: p.c }); }
  }
  kick(B, q.x, -rand(8, 32) * f);
  B.phiV += p.dir * rand(-.10, .16) * f;
  const y = surfaceY(B, q.x);
  const fx = Prefs.effects;
  if (fx && Math.random() < .34 * f + .04 && B.drops.length < 26) {
    const vmax = Math.sqrt(2 * GRAV * Math.max(1, y - 14));
    B.drops.push({ x: clamp(q.x + rand(-2, 2), -R + 3, R - 3), y: y - 2.5, vx: rand(-95, 95), vy: -Math.min(vmax, rand(70, 300)), r: rand(.8, 2), c: p.c });
  }
  if (fx && Math.random() < .2 * f && B.bubbles.length < 16 && volume(B) > .15)
    B.bubbles.push({ x: q.x + rand(-4, 4), y: y + 5, v: rand(70, 210), up: rand(38, 75), r: rand(.8, 2.3), t: 0, f: rand(0, 6) });
  p.glug += q.dv;
  if (p.glug > .085) { p.glug = rand(-.02, .02); Sound.glug(volume(B) / CAP); }
}

function stepTransfers() {
  for (let i = transfers.length - 1; i >= 0; i--) {
    const m = transfers[i];
    if (m.spin) {                                         // Zentrifuge: auf halbem Weg liegt der Inhalt andersherum
      m.spin.whirl = m.t -= DT;
      if (m.t < .35 && !m.turned) { m.turned = true; m.done(); m.spin.phiV += 6; }
      if (m.t <= 0) transfers.splice(i, 1);
      continue;
    }
    const dv = Math.min(m.left, DT * 6);
    m.left -= dv;
    const s = m.from.layers[m.from.layers.length - 1];
    if (s) { s.v -= dv; if (s.v < 1e-7) m.from.layers.pop(); }
    let d = m.to.layers[m.to.layers.length - 1];
    if (!d || d.c !== m.c) { d = { c: m.c, v: 0 }; m.to.layers.push(d); }
    d.v += dv;
    if (m.left <= 1e-9) { m.done(); transfers.splice(i, 1); }
  }
}
function finishTransfers() { for (const m of transfers) { m.done(); if (m.spin) m.spin.whirl = 0; } transfers = []; }

function physicsStep() {
  stepNo++;
  if (Screens.seen === 'menu') Menu.step();
  if (Screens.seen === 'river') River.step();
  if (Screens.seen === 'klecks') Klecks.step();
  if (Screens.seen === 'isle') Isle.step();
  if (Screens.seen === 'rig') Rig.step();
  if (Screens.seen === 'mixer') Mixer.step();
  if (Screens.seen === 'edit') Editor.step();
  Coach.tick(DT);
  Look.step(); Look.stepFx(DT);
  for (const g of glasses) { g.ox = g.x; g.oy = g.y; g.oth = g.th; g.ophe = g.phe; }
  for (const g of glasses) if (g.role !== 'src') stepIdle(g);
  for (const p of pours) stepPourPose(p);
  stepTransfers();
  for (const g of glasses) stepLiquid(g);
  for (const p of pours) stepPourFlow(p);
  const ended = pours.filter(p => p.phase === 'end' && p.filled);
  if (ended.length) {
    pours = pours.filter(p => !ended.includes(p));
    for (const p of ended) p.onEnd();
    if (!pours.length) Game.onIdle();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.t += DT; s.vy += 420 * DT; s.x += s.vx * DT; s.y += s.vy * DT;
    if (s.t > s.life) sparks.splice(i, 1);
  }
}
