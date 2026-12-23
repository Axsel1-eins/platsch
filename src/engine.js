/* =====================================================================
   WELT  –  die Physik von Platsch zum Mitnehmen
   Nur für engine/platsch-engine.js, das Spiel braucht diese Datei nicht.
   Eine Welt ist ein Becken mit Flüssigkeiten, Körpern, Wänden und Wärme.
   Alle Maße sind Bildpunkte, y zeigt nach unten.
   ===================================================================== */
const STUFFS = { water: WATER, oil: OIL, honey: HONEY, sand: SAND, lava: LAVA };
const SOLIDS = { box: 'kiste', stone: 'stein', ball: 'ball', iron: 'kugel', plank: 'brett', boat: 'boot', ice: 'eis' }, SOFTS = { pudding: 'pudding', star: 'stern', bear: 'baer' };
const RIM = 24;

class World {
  /* canvas darf fehlen, dann wird nur gerechnet. detail: 1 ist normal, 2 rechnet mit doppelt so vielen Teilchen */
  constructor(canvas, { width, height, detail = 1, gravity = [0, 1000], full = .75 } = {}) {
    this.canvas = canvas || null; this.detail = detail; this.gravity = gravity; this.full = full; this.time = 0; this.running = false; this.walls = []; this.taps = []; this.stoves = []; this.grab = null; this.finger = null; this.STEP = 1 / 60;
    this.crew = new Bodies(); this.tank = new Tank(); Object.assign(this.tank, { crew: this.crew, vmax: 1600, swift: 9, kinds: true, drag: .1, blend: .0004, vivid: .6, part: .03, twice: true }); this.crew.tank = this.tank;
    this.resize(width || canvas && canvas.clientWidth || 600, height || canvas && canvas.clientHeight || 400);
  }
  resize(width, height) {
    const w = this.width = Math.max(80, width), h = this.height = Math.max(80, height), cap = Math.floor(clamp(5400 * Math.sqrt(w * h / 3e5), 1200, 7600) * clamp(this.detail, .2, 8)), s = Math.sqrt(w * h * .62 / cap / .95); this.thick = clamp(s * .9, 5, 8);
    if (this.canvas) { const d = this.dpr = view.dpr; this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); } this.tank.jells = []; this.crew.fit(w, h); this.tank.fit(0, 0, w, h, s, Math.ceil(cap * 1.25), Math.min(1.6, Math.sqrt(1.1e6 / (w * h)))); this.tank.most = Math.min(this.tank.cap, Math.floor(this.full * w * h / this.tank.area)); this.build(); return this;
  }
  build() { const t = this.tank; t.ground(); this.crew.land = t.land; this.crew.still = 0; for (const q of this.walls) for (let i = 0; i < q.points.length; i++) t.block(...q.points[Math.max(0, i - 1)], ...q.points[i], this.thick); if (t.rocks.length) t.relay(); return this; }
  clear() { this.crew.clear(); this.tank.cool(); this.tank.jells = []; this.tank.tug = null; this.tank.n = 0; this.tank.calm = 0; this.walls = []; this.taps = []; this.stoves = []; this.grab = null; if (this.tank.dye) this.tank.dye.clear(); return this.build(); }

  /* ---- Stoffe ---- */
  stuff(what, heat) { const p = STUFFS[what] || (/^#[0-9a-f]{6}$/i.test(what) ? paintOf(what) : null); if (!p) throw new Error('Unbekannter Stoff: ' + what + '. Möglich: ' + Object.keys(STUFFS).join(', ') + ' oder eine Farbe wie #ff3355.'); if (heat === undefined) return p; this.tank.thaw(); return Object.assign([], p, { heat }); }
  room(x, y) { const L = this.tank.land; return L.d[clamp(Math.round(y / L.G), 0, L.H - 1) * L.W + clamp(Math.round(x / L.G), 0, L.W - 1)]; }      // Abstand zur nächsten Wand
  fill(x0, y0, x1, y1, what = 'water', { heat } = {}) { const t = this.tank, s = t.s, p = this.stuff(what, heat); for (let y = Math.min(y1, this.height) - s * .5; y > y0; y -= s * .97) for (let x = Math.max(0, x0) + s * .5; x < Math.min(x1, this.width) - s * .3; x += s * .99) if (t.n < t.cap && this.room(x, y) > s * .45) t.add(x, y, 0, 0, p); return this; }
  tap(x, y, what = 'water', { width = 24, speed = 300, on = true, heat } = {}) { this.stuff(what, heat); const q = { x, y, what, width, speed, on, heat, due: 0 }; this.taps.push(q); return q; }      // Hahn; q.on schaltet ihn
  pour(q, dt) {
    const t = this.tank, s = t.s, p = this.stuff(q.what, q.heat), m = Math.max(1, Math.round(q.width / 2 / s)); q.due = Math.min(3, q.due + q.speed * dt / s);
    for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const a = q.x + i * s * .98, b = q.y + (q.due - 1) * s; if (a > 1 && a < this.width - 1 && b < this.height - 2 && this.room(a, b) > s * .3) t.add(a, b, rand(-3, 3), q.speed, p); }
  }
  bubble(x, y, r = 8) { this.tank.thaw(); if (this.tank.at(x, y) > .5) this.tank.bubble(x, y, Math.PI * r * r); return this; }
  stove(x0, x1, y, power = 130) { const q = { x0, x1, y, power, on: true }; this.stoves.push(q); this.tank.thaw(); return q; }      // Herdplatte, Grad je Sekunde; q.on schaltet sie

  /* ---- Festes und Weiches ---- */
  wall(...points) { const q = { points }; this.walls.push(q); this.build(); return q; }
  add(kind, x, y, size = 50, { angle = 0 } = {}) {
    if (SOFTS[kind]) return this.tank.jello(SOFTS[kind], x, y, size); const k = SOLIDS[kind], c = this.crew; if (!k) throw new Error('Unbekannter Körper: ' + kind + '. Möglich: ' + Object.keys({ ...SOLIDS, ...SOFTS }).join(', ') + '.');
    const b = k === 'ball' || k === 'kugel' ? c.ball(k, x, y, size / 2) : k === 'eis' ? (this.tank.thaw(), c.ice(x, y, size)) : k === 'boot' ? c.boat(x, y, size) : c.box(k, x, y, size, k === 'brett' ? Math.max(11, size * .12) : k === 'stein' ? size * .78 : size); if (angle) b.a = angle; return b;
  }
  rope(a, b) { const p = q => Array.isArray(q) ? [null, q[0], q[1]] : [q, q.x, q.y]; return this.crew.rope(...p(a), ...p(b)); }      // zwischen zwei Körpern oder einem Körper und einem Punkt [x, y]
  remove(q) { const t = this.tank; if (t.jells.includes(q)) t.spoon(q); else if (this.crew.list.includes(q)) this.crew.away(q); else for (const k of ['walls', 'taps', 'stoves']) if (this[k].includes(q)) { this[k] = this[k].filter(e => e !== q); if (k === 'walls') this.build(); } return this; }

  /* ---- Ablauf ---- */
  get count() { return this.tank.n; }
  level(x) { return this.tank.surface(clamp(x, 0, this.width)); }      // y der Oberfläche an dieser Stelle
  temperature(x, y) { let s = 0, n = 0; const t = this.tank, R = t.s * 2.5; for (let i = 0; i < t.n; i++) if ((t.x[i] - x) ** 2 + (t.y[i] - y) ** 2 < R * R) { s += t.heat[i]; n++; } return n ? s / n : null; }
  step(dt = this.STEP) {
    const t = this.tank, c = this.crew, [gx, gy] = this.gravity; this.time += dt; for (const q of this.taps) if (q.on) this.pour(q, dt); if (this.stoves.length) t.stoves = this.stoves.map(q => ({ ...q, y: q.y - this.thick }));
    const f = this.finger; t.finger = f && !this.grab && !t.tug ? f : null; c.gx = gx; c.gy = gy; if (!t.step(dt, gx, gy, 0)) c.step(dt, gx, gy); t.gx = gx; t.gy = gy; t.warmth(dt); t.pop = 0; if (f) { f.vx *= .8; f.vy *= .8; } return this;
  }
  start() { if (this.running) return this; this.running = true; let last = 0, wait = 0; const turn = at => { if (!this.running) return; wait = Math.min(.05, wait + (last ? (at - last) / 1000 : 0)); last = at; while (wait >= this.STEP - .002) { this.step(); wait = Math.max(0, wait - this.STEP); } this.draw(); requestAnimationFrame(turn); }; requestAnimationFrame(turn); return this; }
  stop() { this.running = false; return this; }

  /* Finger und Maus: Körper packen und werfen, sonst durch das Wasser rühren */
  touch() {
    const v = this.canvas, spot = e => { const b = v.getBoundingClientRect(); return [(e.clientX - b.left) * this.width / b.width, (e.clientY - b.top) * this.height / b.height]; }; let at = 0; v.style.touchAction = 'none';
    v.addEventListener('pointerdown', e => { const [x, y] = spot(e), b = this.crew.at(x, y, 10); v.setPointerCapture(e.pointerId); if (b) this.grab = this.crew.hold(b, x, y); else if (!this.tank.take(x, y)) this.finger = { x, y, vx: 0, vy: 0, r: Math.max(30, Math.min(this.width, this.height) * .09) }; at = e.timeStamp; });
    v.addEventListener('pointermove', e => { const [x, y] = spot(e), f = this.finger, d = Math.max(.004, (e.timeStamp - at) / 1000); at = e.timeStamp; if (this.grab) this.grab.p = [x, y]; else if (this.tank.tug) Object.assign(this.tank.tug, { x, y }); else if (f) { f.vx = lerp(f.vx, (x - f.x) / d, .5); f.vy = lerp(f.vy, (y - f.y) / d, .5); f.x = x; f.y = y; } });
    for (const k of ['pointerup', 'pointercancel']) v.addEventListener(k, () => { if (this.grab) this.crew.free(this.grab); this.grab = this.finger = this.tank.tug = null; }); return this;
  }

  /* ---- Bild ---- */
  draw(c = this.canvas && this.canvas.getContext('2d')) {
    if (!c) return this; const t = this.tank, d = this.dpr || 1, [gx, gy] = this.gravity, line = (p, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (p.length === 1) c.lineTo(p[0][0] + .01, p[0][1]); c.stroke(); }; if (this.canvas) { c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.width, this.height); }
    c.save(); c.lineCap = c.lineJoin = 'round'; t.crag(c); for (const q of this.stoves) { line([[q.x0, q.y + 11], [q.x1, q.y + 11]], 13, '#2b2440'); line([[q.x0 + 4, q.y + 10], [q.x1 - 4, q.y + 10]], 4, q.on ? '#ff7a2e' : '#6a5f86'); }
    t.show(c, .98, { shade: .3, gx: gx || 0, gy: gx || gy ? gy : 1, fine: 2 }, null); if (t.heats) t.glow(c); t.jelly(c); Wood.draw(c, this.crew); if (t.heats) t.haze(c);
    for (const q of this.walls) { const R = this.thick; line(q.points, R * 2, '#a99be0'); line(q.points.map(([x, y]) => [x, y - R * .25]), R * 1.1, '#f4f0ff'); }
    for (const q of this.taps) { const x = q.x, r = q.width / 2 + 6; c.globalAlpha = q.on ? 1 : .5; line([[x, q.y - RIM], [x, q.y - 6]], r * 2, '#a99be0'); line([[x, q.y - RIM], [x, q.y - 8]], r, '#f4f0ff'); c.globalAlpha = 1; } c.restore(); return this;
  }
}
