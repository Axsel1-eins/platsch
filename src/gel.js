/* =====================================================================
   GELEE-KÖRPER  –  weiche Haut mit Innendruck
   Ein Ring aus Punkten um die Mitte. Jeder Punkt hat eigene Masse: Wird
   die Mitte schneller oder langsamer, bleibt die Haut zurück und schwingt
   nach. Die Fläche bleibt gleich: Wer unten platt sitzt, wird breiter. An
   Wänden, am Finger und aneinander wird die Haut wirklich eingedrückt.
   Verschmelzen zwei, ist die neue Haut die Hülle um beide, die sich dann
   rund zieht. Kleckse und Oktopusse bestehen daraus.
   ===================================================================== */
class Gel {
  constructor(rest, r) {                                  // rest: Umriss in Ruhe für Radius 1, der erste Punkt ist oben
    const n = this.n = rest.length, f = () => new Float32Array(n); this.rest = rest; this.unit = Gel.area(rest.map(p => p[0]), rest.map(p => p[1])); this.x = f(); this.y = f(); this.vx = f(); this.vy = f(); this.ox = f(); this.oy = f(); this.settle(r, 0);
  }
  static area(x, y) { let s = 0; for (let i = 0, n = x.length, j = n - 1; i < n; j = i++) s += x[j] * y[i] - x[i] * y[j]; return s / 2; }
  static drop(tip, n = 30) { return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, u = Math.atan2(Math.sin(t), Math.cos(t)), k = 1 + tip * Math.exp(-u * u * 9); return [Math.sin(t) * k, -Math.cos(t) * k]; }); }      // Tropfen mit kleiner Spitze
  settle(r, a) { const c = Math.cos(a), s = Math.sin(a); this.r = r; this.a = a; this.size = this.unit * r * r; this.lx = this.ly = null; this.rest.forEach((p, i) => { this.x[i] = (p[0] * c - p[1] * s) * r; this.y[i] = (p[0] * s + p[1] * c) * r; this.vx[i] = this.vy[i] = 0; }); }
  kick(v) { const c = Math.cos(this.a), s = Math.sin(this.a); for (let i = 0; i < this.n; i++) { const p = this.x[i] * c + this.y[i] * s, q = this.y[i] * c - this.x[i] * s; this.vx[i] += (-p * c - q * s) * v; this.vy[i] += (-p * s + q * c) * v; } }      // positiv: hoch und schmal, negativ: platt und breit
  wave(v) { for (let i = 0; i < this.n; i++) { const k = v * Math.cos(i / this.n * Math.PI * 6); this.vx[i] += this.x[i] * k; this.vy[i] += this.y[i] * k; } }
  poke(x, y, v, R) { for (let i = 0; i < this.n; i++) { const dx = this.x[i] - x, dy = this.y[i] - y, d = Math.hypot(dx, dy) + .01, k = v * Math.exp(-((d / R) ** 2)); this.vx[i] -= this.x[i] / this.r * k; this.vy[i] -= this.y[i] / this.r * k; } }      // eine Delle

  /* vx, vy: Tempo der Mitte; gx, gy: Gewicht der Haut; walls: Funktionen, die einen Punkt nach außen schieben, wenn er in etwas steckt */
  step(dt, r, a, vx, vy, gx, gy, walls) {
    const { n, x, y, ox, oy, rest } = this, U = this.vx, V = this.vy; if (this.lx === null) { this.lx = vx; this.ly = vy; }
    if (Math.abs(r - this.r) > this.r * .6) this.settle(r, a); else if (r !== this.r) { const k = r / this.r; for (let i = 0; i < n; i++) { x[i] *= k; y[i] *= k; } this.size *= k * k; }
    this.r = r; this.a = a; const want = this.unit * r * r; this.size += (want - this.size) * Math.min(1, dt * 7);
    const lim = 110 / dt, ax = clamp((vx - this.lx) / dt, -lim, lim), ay = clamp((vy - this.ly) / dt, -lim, lim); this.lx = vx; this.ly = vy;
    const m = Math.max(1, Math.ceil(dt * 235)), h = dt / m, soft = 30 / (14 + r), K = 210 * soft, S = 2600 * soft, rub = Math.exp(-(6.5 * soft + 1) * h), c = Math.cos(a) * r, s = Math.sin(a) * r, far = r * 1.9, fast = r * 60; this.held = 0;
    for (let k = 0; k < m; k++) {
      for (let i = 0; i < n; i++) {
        const j = i ? i - 1 : n - 1, l = i < n - 1 ? i + 1 : 0, tx = rest[i][0] * c - rest[i][1] * s, ty = rest[i][0] * s + rest[i][1] * c, bx = ((rest[j][0] + rest[l][0]) / 2 - rest[i][0]), by = ((rest[j][1] + rest[l][1]) / 2 - rest[i][1]);
        ox[i] = x[i]; oy[i] = y[i];
        U[i] += (K * (tx - x[i]) + S * ((x[j] + x[l]) / 2 - x[i] - bx * c + by * s) + gx - ax) * h; V[i] += (K * (ty - y[i]) + S * ((y[j] + y[l]) / 2 - y[i] - bx * s - by * c) + gy - ay) * h;
      }
      for (let i = 0; i < n; i++) { U[i] = clamp(U[i] * rub, -fast, fast); V[i] = clamp(V[i] * rub, -fast, fast); x[i] += U[i] * h; y[i] += V[i] * h; }
      for (let turn = 0; turn < 2; turn++) {
        let all = 0; for (let i = 0, j = n - 1; i < n; j = i++) all += Math.hypot(x[i] - x[j], y[i] - y[j]); const grow = clamp((this.size - Gel.area(x, y)) / (all || 1), -r * .1, r * .1) * .7;      // Innendruck: hält die Fläche
        if (grow) { let px = x[n - 1], py = y[n - 1]; const x0 = x[0], y0 = y[0]; for (let i = 0; i < n; i++) { const qx = i < n - 1 ? x[i + 1] : x0, qy = i < n - 1 ? y[i + 1] : y0, nx = qy - py, ny = px - qx, d = Math.hypot(nx, ny) || 1; px = x[i]; py = y[i]; x[i] += nx / d * grow; y[i] += ny / d * grow; } }
        if (walls) for (const w of walls) for (let i = 0; i < n; i++) {
          const x0 = x[i], y0 = y[i]; if (!w(this, i)) continue; this.held++; const cx = x[i] - x0, cy = y[i] - y0, d = Math.hypot(cx, cy); if (d < 1e-6) continue;
          const go = ((x0 - ox[i]) * cx + (y0 - oy[i]) * cy) / d, k = go < 0 ? Math.max(0, go + d) : d; ox[i] += cx / d * k; oy[i] += cy / d * k;      // eine Wand hält auf, sie schleudert nicht zurück
        }
      }
      for (let i = 0; i < n; i++) { const d = Math.hypot(x[i], y[i]); if (d > far) { x[i] *= far / d; y[i] *= far / d; } U[i] = (x[i] - ox[i]) / h; V[i] = (y[i] - oy[i]) / h; }
    }
  }
  /* zwei werden einer: die Haut springt nicht, sie umschließt genau beide. (x, y) ist die Mitte des anderen, (cx, cy) die neue Mitte, beide von hier aus */
  join(x, y, R, cx, cy, vx, vy) {
    const r = this.r, hit = (dx, dy, ax, ay, q) => { const b = dx * ax + dy * ay, e = b * b - ax * ax - ay * ay + q * q; return e < 0 ? 0 : b + Math.sqrt(e); };
    for (let i = 0; i < this.n; i++) { const c = Math.cos(this.a), s = Math.sin(this.a), p = this.rest[i], l = Math.hypot(p[0], p[1]) || 1, dx = (p[0] * c - p[1] * s) / l, dy = (p[0] * s + p[1] * c) / l, d = Math.max(hit(dx, dy, -cx, -cy, r), hit(dx, dy, x - cx, y - cy, R), Math.min(r, R) * .45); this.x[i] = dx * d; this.y[i] = dy * d; this.vx[i] *= .4; this.vy[i] *= .4; }
    this.size = Gel.area(this.x, this.y); this.lx = vx; this.ly = vy;
  }
  path(c, k = 1, u = 0, v = 0) { c.beginPath(); this.trace(c, k, u, v); }
  trace(c, k = 1, u = 0, v = 0) {                          // hängt den Umriss an den laufenden Pfad an, verschoben um u, v
    const { n, x, y } = this; c.moveTo((x[0] + x[n - 1]) / 2 * k + u, (y[0] + y[n - 1]) / 2 * k + v); for (let i = 0; i < n; i++) { const j = i < n - 1 ? i + 1 : 0; c.quadraticCurveTo(x[i] * k + u, y[i] * k + v, (x[i] + x[j]) / 2 * k + u, (y[i] + y[j]) / 2 * k + v); } c.closePath();
  }
  /* wie weit die Haut im Mittel verschoben und gedrückt ist, damit das Gesicht mitgeht: [x, y, Breite, Höhe] */
  pose() {
    const { n, x, y, r } = this, c = Math.cos(this.a), s = Math.sin(this.a); let mx = 0, my = 0, rx = 0, ry = 0, w = 0, h = 0, W = 0, H = 0; for (let i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n; rx += this.rest[i][0] / n; ry += this.rest[i][1] / n; }
    for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; w += Math.abs(dx * c + dy * s); h += Math.abs(dy * c - dx * s); W += Math.abs(this.rest[i][0] - rx); H += Math.abs(this.rest[i][1] - ry); }
    return [mx - (rx * c - ry * s) * r, my - (rx * s + ry * c) * r, w / W / r, h / H / r];
  }
}
