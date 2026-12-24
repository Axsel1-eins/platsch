/* =====================================================================
   WELT  –  die Physik von Platsch zum Mitnehmen
   Nur für engine/platsch-engine.js, das Spiel braucht diese Datei nicht.
   Eine Welt ist ein Becken mit Flüssigkeiten, Körpern, Wänden und Wärme.
   Mit liquid: false rechnet sie nur feste Körper und darf beliebig lang sein.
   Alle Maße sind Bildpunkte, y zeigt nach unten.
   ===================================================================== */
const STUFFS = { water: WATER, oil: OIL, honey: HONEY, sand: SAND, lava: LAVA };
const SOLIDS = { box: 'kiste', stone: 'stein', ball: 'ball', iron: 'kugel', plank: 'brett', boat: 'boot', ice: 'eis', glass: 'glas', barrel: 'fass', can: 'dose', post: 'pfosten', bomb: 'bombe' }, SOFTS = { pudding: 'pudding', star: 'stern', bear: 'baer' };
const RIM = 24;

class World {
  /* canvas darf fehlen, dann wird nur gerechnet. light: true zeigt eine geflieste Rückwand mit Schatten und Licht im Wasser. detail: 1 ist normal, 2 rechnet mit doppelt so vielen Teilchen */
  constructor(canvas, { width, height, detail = 1, gravity = [0, 1000], full = .75, liquid = true, breakable = false, sky = false, light = false } = {}) {
    this.canvas = canvas || null; this.detail = detail; this.gravity = gravity; this.full = full; this.time = 0; this.running = false; this.walls = []; this.taps = []; this.stoves = []; this.grab = null; this.finger = null; this.STEP = 1 / 60; this.breakable = breakable; this.light = light; this.holes = []; this.cars = []; this.fx = new Sparks(); this.ears = {}; this.camera = null; this.far = [0, 0];
    const c = this.crew = new Bodies(); c.track = new Track(); c.open = sky; c.burst = b => this.blast(b.x, b.y, b.boom); c.tell = (name, q) => { if (name === 'break') this.fx.chips(q.kind, q.x, q.y, 9, q.body.vx, q.body.vy); else if (name === 'chip') this.fx.chips(q.kind, q.x, q.y, 2, q.vx, q.vy, 90); else if (name === 'trail') { const l = q.bw / 2; this.fx.add('smoke', q.x - Math.cos(q.a) * l, q.y - Math.sin(q.a) * l, -q.vx * .1, -q.vy * .1, .5, 6); } for (const f of this.ears[name] || []) f(q); };
    this.tank = liquid ? new Tank() : null; if (liquid) Object.assign(this.tank, { crew: this.crew, vmax: 1600, swift: 9, kinds: true, drag: .1, blend: .0004, vivid: .6, part: .03, twice: true }); c.tank = this.tank;
    this.resize(width || canvas && canvas.clientWidth || 600, height || canvas && canvas.clientHeight || 400);
  }
  resize(width, height) {
    const w = this.width = Math.max(80, width), h = this.height = Math.max(80, height), cap = Math.floor(clamp(5400 * Math.sqrt(w * h / 3e5), 1200, 7600) * clamp(this.detail, .2, 8)), s = Math.sqrt(w * h * .62 / cap / .95); this.thick = clamp(s * .9, 5, 8);
    if (this.canvas) { const d = this.dpr = view.dpr; this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); } if (!this.tank) { this.crew.w = Math.max(w, this.far[0]); this.crew.h = Math.max(h, this.far[1]); return this; } this.tank.jells = []; this.crew.fit(w, h); this.tank.fit(0, 0, w, h, s, Math.ceil(cap * 1.25), Math.min(1.6, Math.sqrt(1.1e6 / (w * h)))); this.tank.most = Math.min(this.tank.cap, Math.floor(this.full * w * h / this.tank.area)); this.build(); return this;
  }
  wet() { if (!this.tank) throw new Error('Diese Welt hat keine Flüssigkeiten, sie wurde mit liquid: false angelegt.'); return this.tank; }
  build() { const t = this.tank; if (!t) return this; t.ground(); this.crew.land = t.land; this.crew.still = 0; for (const q of this.walls) for (let i = 0; i < q.points.length; i++) t.block(...q.points[Math.max(0, i - 1)], ...q.points[i], this.thick); if (t.rocks.length) t.relay(); return this; }
  clear() { this.crew.clear(); this.crew.track = new Track(); this.crew.loose = []; this.holes = []; this.cars = []; this.fx = new Sparks(); if (!this.tank) { this.walls = []; this.grab = null; this.far = [0, 0]; return this.resize(this.width, this.height); } this.tank.cool(); this.tank.jells = []; this.tank.tug = null; this.tank.n = 0; this.tank.calm = 0; this.walls = []; this.taps = []; this.stoves = []; this.grab = null; if (this.tank.dye) this.tank.dye.clear(); return this.build(); }

  /* ---- Stoffe ---- */
  stuff(what, heat) { this.wet(); const p = STUFFS[what] || (/^#[0-9a-f]{6}$/i.test(what) ? paintOf(what) : null); if (!p) throw new Error('Unbekannter Stoff: ' + what + '. Möglich: ' + Object.keys(STUFFS).join(', ') + ' oder eine Farbe wie #ff3355.'); if (heat === undefined) return p; this.tank.thaw(); return Object.assign([], p, { heat }); }
  room(x, y) { if (!this.tank) return 1e3; const L = this.tank.land; return L.d[clamp(Math.round(y / L.G), 0, L.H - 1) * L.W + clamp(Math.round(x / L.G), 0, L.W - 1)]; }      // Abstand zur nächsten Wand
  fill(x0, y0, x1, y1, what = 'water', { heat } = {}) { const t = this.wet(), s = t.s, p = this.stuff(what, heat); for (let y = Math.min(y1, this.height) - s * .5; y > y0; y -= s * .97) for (let x = Math.max(0, x0) + s * .5; x < Math.min(x1, this.width) - s * .3; x += s * .99) if (t.n < t.cap && this.room(x, y) > s * .45) t.add(x, y, 0, 0, p); return this; }
  tap(x, y, what = 'water', { width = 24, speed = 300, on = true, heat, angle } = {}) { this.stuff(what, heat); const q = { x, y, what, width, speed, on, heat, angle, due: 0 }; this.taps.push(q); return q; }      // Hahn; q.on schaltet ihn, mit angle wird er ein Wasserwerfer
  pour(q, dt) {
    const t = this.tank, s = t.s, p = this.stuff(q.what, q.heat), m = Math.max(1, Math.round(q.width / 2 / s)); q.due = Math.min(3, q.due + q.speed * dt / s);
    if (q.angle !== undefined) { const c = Math.cos(q.angle), e = Math.sin(q.angle); for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const o = i * s * .98, l = (q.due - 1) * s, a = q.x + c * l - e * o, b = q.y + e * l + c * o; if (a > 1 && a < this.width - 1 && b > 1 && b < this.height - 2 && this.room(a, b) > s * .3) t.add(a, b, c * q.speed + rand(-6, 6), e * q.speed + rand(-6, 6), p); } return; }
    for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const a = q.x + i * s * .98, b = q.y + (q.due - 1) * s; if (a > 1 && a < this.width - 1 && b < this.height - 2 && this.room(a, b) > s * .3) t.add(a, b, rand(-3, 3), q.speed, p); }
  }
  bubble(x, y, r = 8) { this.wet().thaw(); if (this.tank.at(x, y) > .5) this.tank.bubble(x, y, Math.PI * r * r); return this; }
  stove(x0, x1, y, power = 130) { const q = { x0, x1, y, power, on: true }; this.wet().thaw(); this.stoves.push(q); return q; }      // Herdplatte, Grad je Sekunde; q.on schaltet sie

  /* ---- Festes und Weiches ---- */
  wall(...points) { const q = { points }; if (!this.tank) { q.line = this.crew.track.add(points, { both: true }); this.thick = this.thick || 5; } this.walls.push(q); this.build(); return q; }
  ground(points, { grip = 1, bounce = 0, layer = 0 } = {}) {      // Boden aus vielen Punkten von links nach rechts; ohne Flüssigkeit wird die Welt so lang wie er. Gezeichnet wird er von dir
    if (!this.tank) { for (const [x, y] of points) { this.far[0] = Math.max(this.far[0], x); this.far[1] = Math.max(this.far[1], y + 400); } this.crew.w = Math.max(this.crew.w, this.far[0]); this.crew.h = Math.max(this.crew.h, this.far[1]); }
    return this.crew.track.add(points, { mu: .6 * grip * grip, hop: bounce, layer });
  }
  add(kind, x, y, size = 50, { angle = 0, height, fixed = false, tough, paint, ...more } = {}) {
    if (SOFTS[kind]) return this.wet().jello(SOFTS[kind], x, y, size); const k = SOLIDS[kind], c = this.crew; if (!k) throw new Error('Unbekannter Körper: ' + kind + '. Möglich: ' + Object.keys({ ...SOLIDS, ...SOFTS }).join(', ') + '.');
    const b = k === 'ball' || k === 'kugel' || k === 'bombe' ? c.ball(k, x, y, size / 2) : k === 'eis' ? (this.tank && this.tank.thaw(), c.ice(x, y, size)) : k === 'boot' ? c.boat(x, y, size) : c.box(k, x, y, size, height || (k === 'brett' ? Math.max(11, size * .12) : k === 'stein' ? size * .78 : k === 'fass' || k === 'dose' ? size * 1.25 : size)); if (angle) { b.a = angle; b.place(); }
    if (fixed) { b.im = b.ii = 0; b.fixed = true; } else if (tough !== undefined) b.tough = tough; else if (this.breakable || k === 'glas' || k === 'fass') b.tough = MATTER[k].tough; if (k === 'fass') b.boom = { r: size * 4.2, power: 1 }; if (k === 'bombe') Object.assign(b, { boom: { r: size * 5, power: 1.2 }, fuse: 3 }); if (paint) b.paint = paint; return Object.assign(b, more);
  }
  rope(a, b) { const p = q => Array.isArray(q) ? [null, q[0], q[1]] : [q, q.x, q.y]; return this.crew.rope(...p(a), ...p(b)); }      // zwischen zwei Körpern oder einem Körper und einem Punkt [x, y]
  pin(a, b, x, y, { motor, force = 3e6, min, max, rub = .3 } = {}) { const o = { rub }; if (motor !== undefined) o.motor = { speed: motor, force: force * 100 }; if (min !== undefined || max !== undefined) { o.lo = min === undefined ? -1e9 : min; o.hi = max === undefined ? 1e9 : max; } return this.crew.pin(a, b, x, y, o); }      // Gelenk, auf Wunsch mit Motor; a darf null sein: an der Wand
  spring(a, b, { length, stiff = 2.5, damp = .15 } = {}) { const p = q => Array.isArray(q) ? [null, q] : [q, [0, 0]]; let [[A, u], [B, v]] = [p(a), p(b)]; if (!B) [A, u, B, v] = [B, v, A, u]; const j = new Spring(this.crew, A, B, u, v, { length, hz: stiff, damp }); this.crew.joints.push(j); return j; }
  bridge(a, b, { parts, size = 9, slack = 1.02, bend } = {}) {   // Hängebrücke aus Brettern zwischen zwei Punkten
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = parts || Math.max(3, Math.round(l / 34)), w = l / n * slack, all = [], t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const e = (i + .5) / n, k = this.crew.box('brett', lerp(a[0], b[0], e), lerp(a[1], b[1], e), w, size, { mu: .9 }); k.a = t; k.place(); this.crew.pin(i ? all[i - 1] : null, k, lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), i && bend ? { rub: 3, lo: -bend, hi: bend } : { rub: 3 }); all.push(k); } const e = all[n - 1]; this.crew.pin(null, e, b[0], b[1], { rub: 3 }); return all;
  }
  car(x, y, o) { const q = new Car(this.crew, x, y, o); this.cars.push(q); return q; }      // q.gas und q.lean von -1 bis 1 steuern es

  /* ---- Wucht ---- */
  on(name, act) { (this.ears[name] = this.ears[name] || []).push(act); return this; }      // hit, break, cut, blast
  ray(x0, y0, x1, y1) { return this.crew.ray(x0, y0, x1, y1); }
  shoot(kind, x, y, angle, speed = 1400, { size = 20, boom, fuse } = {}) {
    const c = this.crew, k = { ball: 'kugel', rocket: 'rakete', bomb: 'bombe' }[kind]; if (!k) throw new Error('Unbekanntes Geschoss: ' + kind + '. Möglich: ball, rocket, bomb.'); const b = k === 'rakete' ? c.box(k, x, y, size * 1.9, size * .62) : c.ball(k, x, y, size / 2); Object.assign(b, { a: angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, swift: true, top: 4200, whole: true, spin: 60 }); b.place();
    if (k === 'rakete') Object.assign(b, { push: 900, touch: true, boom: { r: size * 6.5, power: 1.25, ...boom }, life: 6 }); if (k === 'bombe') Object.assign(b, { boom: { r: size * 6, power: 1.3, ...boom }, fuse: fuse === undefined ? 2 : fuse }); c.still = 0; return b;
  }
  blast(x, y, { r = 150, power = 1 } = {}) { this.fx.boom(x, y, r); this.crew.blast(x, y, r, power); this.crew.tell('blast', { x, y, r, power }); return this; }
  cut(x0, y0, x1, y1) { this.fx.beams.push({ x0, y0, x1, y1, t: 0 }); return this.crew.slice(x0, y0, x1, y1); }      // wie viele Dinge der Schnitt geteilt hat
  hole(x, y, { r = 230, power = 2600, time = 3 } = {}) { const q = { x, y, r, power, time, age: 0 }; this.holes.push(q); return q; }      // zieht alles an, mit negativem power stößt es ab
  suck(q, dt) {
    q.age += dt; const k = Math.min(1, q.age * 3, (q.time - q.age) * 4) * q.power, t = this.tank, pull = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return l > q.r ? 0 : k * (1 - l / q.r * .75) * Math.min(1, l / 18) / l; };
    for (const b of this.crew.list) { if (!b.im || b.car) continue; const dx = q.x - b.x, dy = q.y - b.y, f = pull(dx, dy) * dt; if (!f) continue; b.vx += (dx - dy * .35) * f; b.vy += (dy + dx * .35) * f - this.gravity[1] * dt * .8; b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.6 * dt; b.w += f * 4 * dt; }
    if (t && t.n) { t.calm = 0; for (let i = 0; i < t.n; i++) { const dx = q.x - t.x[i], dy = q.y - t.y[i], f = pull(dx, dy) * dt; if (f) { t.vx[i] += (dx - dy * .35) * f; t.vy[i] += (dy + dx * .35) * f; } } } this.crew.still = 0;
  }
  remove(q) { const t = this.tank; if (this.cars.includes(q)) { this.cars = this.cars.filter(e => e !== q); for (const b of q.list) this.crew.drop(b); return this; } if (this.crew.track.lines.includes(q)) { this.crew.track.drop(q); return this; } if (this.crew.joints.includes(q)) { this.crew.joints = this.crew.joints.filter(j => j !== q); return this; } if (!t && this.walls.includes(q)) this.crew.track.drop(q.line); if (t && t.jells.includes(q)) t.spoon(q); else if (this.crew.list.includes(q)) this.crew.away(q); else for (const k of ['walls', 'taps', 'stoves']) if (this[k].includes(q)) { this[k] = this[k].filter(e => e !== q); if (k === 'walls') this.build(); } return this; }

  /* ---- Ablauf ---- */
  get count() { return this.tank ? this.tank.n : 0; }
  level(x) { return this.wet().surface(clamp(x, 0, this.width)); }      // y der Oberfläche an dieser Stelle
  temperature(x, y) { if (!this.tank) return null; let s = 0, n = 0; const t = this.wet(), R = t.s * 2.5; for (let i = 0; i < t.n; i++) if ((t.x[i] - x) ** 2 + (t.y[i] - y) ** 2 < R * R) { s += t.heat[i]; n++; } return n ? s / n : null; }
  step(dt = this.STEP) {
    const t = this.tank, c = this.crew, [gx, gy] = this.gravity; this.time += dt; this.fx.step(dt); for (const q of this.cars) q.step(dt); if (this.holes.length) { for (const q of this.holes) this.suck(q, dt); this.holes = this.holes.filter(q => q.age < q.time); } if (!t) { c.step(dt, gx, gy); return this; } for (const q of this.taps) if (q.on) this.pour(q, dt); if (this.stoves.length) t.stoves = this.stoves.map(q => ({ ...q, y: q.y - this.thick }));
    const f = this.finger; t.finger = f && !this.grab && !t.tug ? f : null; c.gx = gx; c.gy = gy; if (!t.step(dt, gx, gy, 0)) c.step(dt, gx, gy); t.gx = gx; t.gy = gy; t.warmth(dt); t.pop = 0; if (f) { f.vx *= .8; f.vy *= .8; } return this;
  }
  start() { if (this.running) return this; this.running = true; let last = 0, wait = 0; const turn = at => { if (!this.running) return; requestAnimationFrame(turn); wait = Math.min(.05, wait + (last ? (at - last) / 1000 : 0)); last = at; while (wait >= this.STEP - .002) { this.step(); wait = Math.max(0, wait - this.STEP); } this.between = Math.min(1, wait / this.STEP); this.draw(); this.between = 1; }; requestAnimationFrame(turn); return this; }      // erst das nächste Bild bestellen: So hält ein einzelner Fehler nie alles an
  stop() { this.running = false; return this; }

  /* Finger und Maus: Körper packen und werfen, sonst durch das Wasser rühren */
  touch() {
    const v = this.canvas, spot = e => { const b = v.getBoundingClientRect(), q = this.camera, x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; return q ? [q.x + (x - .5) * b.width / q.zoom, q.y + (y - .5) * b.height / q.zoom] : [x * this.width, y * this.height]; }; let at = 0; v.style.touchAction = 'none';
    v.addEventListener('pointerdown', e => { const [x, y] = spot(e), b = this.crew.at(x, y, 10); v.setPointerCapture(e.pointerId); if (b) this.grab = this.crew.hold(b, x, y); else if (!this.tank || !this.tank.take(x, y)) this.finger = { x, y, vx: 0, vy: 0, r: Math.max(30, Math.min(this.width, this.height) * .09) }; at = e.timeStamp; });
    v.addEventListener('pointermove', e => { const [x, y] = spot(e), f = this.finger, d = Math.max(.004, (e.timeStamp - at) / 1000); at = e.timeStamp; if (this.grab) this.grab.p = [x, y]; else if (this.tank && this.tank.tug) Object.assign(this.tank.tug, { x, y }); else if (f) { f.vx = lerp(f.vx, (x - f.x) / d, .5); f.vy = lerp(f.vy, (y - f.y) / d, .5); f.x = x; f.y = y; } });
    for (const k of ['pointerup', 'pointercancel']) v.addEventListener(k, () => { if (this.grab) this.crew.free(this.grab); this.grab = this.finger = null; if (this.tank) this.tank.tug = null; }); return this;
  }

  /* ---- Bild ---- */
  look(x, y, zoom = 1) { this.camera = { x, y, zoom }; return this; }      // Kamera für Welten, die größer sind als das Bild
  draw(c = this.canvas && this.canvas.getContext('2d'), box) {      // box: nur, was in [x0, y0, x1, y1] liegt
    if (!c) return this; if (this.canvas && this.dpr !== view.dpr) { const d = this.dpr = view.dpr; this.canvas.width = Math.round(this.width * d); this.canvas.height = Math.round(this.height * d); }      // anderer Monitor oder Zoom: gleich wieder scharf
    const k = this.between === undefined ? 1 : this.between; this.crew.show(k); if (this.tank) this.tank.ahead = (k - 1) * this.STEP;      // zwischen zwei Schritten weich weiter
    const t = this.tank, d = this.dpr || 1, [gx, gy] = this.gravity, line = (p, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (p.length === 1) c.lineTo(p[0][0] + .01, p[0][1]); c.stroke(); }; if (this.canvas) { c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.width, this.height); const q = this.camera; if (q) { const w = this.canvas.width / d, h = this.canvas.height / d; c.translate(w / 2, h / 2); c.scale(q.zoom, q.zoom); c.translate(-q.x, -q.y); } }
    c.save(); c.lineCap = c.lineJoin = 'round'; const sun = t && this.light && !this.camera ? Stoff.back(c, this, this.width, this.height, this.crew, this.walls.map(q => [q.points, this.thick * 2])) : null; if (t) { t.crag(c); for (const q of this.stoves) { line([[q.x0, q.y + 11], [q.x1, q.y + 11]], 13, '#2b2440'); line([[q.x0 + 4, q.y + 10], [q.x1 - 4, q.y + 10]], 4, q.on ? '#ff7a2e' : '#6a5f86'); }
    t.show(c, sun ? 1 : .98, { shade: .3, gx: gx || 0, gy: gx || gy ? gy : 1, fine: 2, sun }, null); if (t.heats) t.glow(c, sun ? .5 : 1); t.jelly(c); } for (const q of this.holes) this.swirl(c, q); this.solids(c, box); if (sun && t.n && this.crew.list.length) t.stamp(c, .2); if (t && t.heats) t.haze(c);
    for (const q of this.walls) { const R = this.thick; line(q.points, R * 2, '#a99be0'); line(q.points.map(([x, y]) => [x, y - R * .25]), R * 1.1, '#f4f0ff'); }
    for (const q of this.taps) { const x = q.x, r = q.width / 2 + 6; c.globalAlpha = q.on ? 1 : .5; line([[x, q.y - RIM], [x, q.y - 6]], r * 2, '#a99be0'); line([[x, q.y - RIM], [x, q.y - 8]], r, '#f4f0ff'); c.globalAlpha = 1; } this.fx.draw(c); c.restore(); this.crew.hide(); return this;
  }
  solids(c, box) {
    const w = this.crew, inside = b => !box || b.x1 > box[0] && b.x0 < box[2] && b.y1 > box[1] && b.y0 < box[3]; for (const j of w.joints) if (j.nodes) Wood.rope(c, w, j); else if (j.kind === 'spring') Wood.spring(c, w, j);
    if (w.loose && w.loose.length) { const has = new Set(w.list); w.loose = w.loose.filter(l => l.some(b => has.has(b))); for (const l of w.loose) { const n = l.filter(b => has.has(b)); if (n.length > 1) Wood.rope(c, w, { a: l.a && has.has(l.a) ? l.a : n[0], b: l.b && has.has(l.b) ? l.b : n[n.length - 1], p: l.a && has.has(l.a) ? l.p : l.p && !l.a ? n[0].local(...l.p) : [0, 0], q: l.b && has.has(l.b) ? l.q : l.q && !l.b ? n[n.length - 1].local(...l.q) : [0, 0], nodes: n }); } }
    for (const b of w.list) if (!b.thin && !b.car && inside(b)) Wood.body(c, b); for (const q of this.cars.some(q => q.front) ? this.cars.slice().sort((a, b) => (a.front || 0) - (b.front || 0)) : this.cars) if (inside(q.body)) { for (const j of q.wheels) Wood.body(c, j.b); Wood.body(c, q.body); }
  }
  swirl(c, q) {                                           // ein schwarzes Loch, oder heller Wind, wenn es abstößt
    const k = Math.max(0, Math.min(1, q.age * 4, (q.time - q.age) * 5)), R = q.r * .17 * k, dark = q.power > 0; if (R < .5) return; let g = c.createRadialGradient(q.x, q.y, R * .6, q.x, q.y, q.r * k); g.addColorStop(0, dark ? 'rgba(150, 70, 255, .55)' : 'rgba(120, 230, 255, .5)'); g.addColorStop(.35, dark ? 'rgba(90, 40, 200, .2)' : 'rgba(120, 220, 255, .18)'); g.addColorStop(1, 'rgba(90, 40, 200, 0)'); c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, q.r * k, 0, 7); c.fill();
    c.save(); c.translate(q.x, q.y); c.lineCap = 'round'; for (let i = 0; i < 14; i++) { const t = (i * .618 + q.age * .9) % 1, e = dark ? 1 - t : t, a = i * 2.4 + (dark ? 1 : -1) * t * 3.2, l = R + (q.r * .85 - R) * e; c.globalAlpha = Math.sin(t * Math.PI) * .75 * k; c.strokeStyle = i % 3 ? '#c9a2ff' : '#7df0ff'; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, Math.max(1, l), a, a + .5 + .5 * (1 - e)); c.stroke(); } c.globalAlpha = 1;
    g = c.createRadialGradient(0, 0, R * .5, 0, 0, R * 1.25); if (dark) { g.addColorStop(0, '#08031a'); g.addColorStop(.72, '#12062e'); g.addColorStop(.84, '#d9b3ff'); g.addColorStop(1, 'rgba(160, 90, 255, 0)'); } else { g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(160, 240, 255, 0)'); } c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.25, 0, 7); c.fill(); c.restore();
  }
}
