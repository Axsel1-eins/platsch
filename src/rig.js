/* =====================================================================
   LABOR  –  die Physik zum Anfassen
   Ein großes Becken ohne Ziel: gießen, Wände malen, rühren. Fertige
   Szenen zeigen, was die Flüssigkeit kann, der Röntgenblick zeigt, wie
   sie rechnet: Teilchen, Tempo, Druck und Gitter. Die Zeit lässt sich
   anhalten, verlangsamen und Schritt für Schritt weiterdrehen.
   Gerechnet wird in tank.js. Direkter Link: …/platsch/#labor
   Alles Feste steht in Anteilen der Breite und Höhe, damit eine Szene
   auf jeden Bildschirm passt und das Drehen des Handys übersteht.
   ===================================================================== */
const RIG_INKS = [['Gelb', '#ffd21f'], ['Blau', '#1f6bff'], ['Rot', '#ff2d45'], ['Weiß', '#ffffff'], ['Bunt', '']];
const RIG_VIEWS = { farbe: 'Farbe', teile: 'Teilchen', tempo: 'Tempo', druck: 'Druck', gitter: 'Gitter' };
const RIG_HEAT = [[43, 52, 190], [24, 160, 236], [70, 226, 150], [255, 222, 66], [255, 96, 52], [255, 246, 236]];      // von wenig nach viel
const RIG_SCENES = {
  damm: { name: 'Dammbruch', say: 'Gleich gibt die Wand nach.', build(b) {
    const u = b.w > b.h ? .3 : .4; b.gate(u, .12, 1, 1, { at: 1, gone: true });
    b.fill(0, .22, u / 2, 1, 1); b.fill(u / 2, .22, u, 1, 2); b.fill(u, .94, 1, 1, 0); } },
  fall: { name: 'Wasserfall', say: 'Drei Farben treffen sich auf dem Weg nach unten.', build(b) {
    b.wall([[0, .24], [.3, .27], [.58, .33]]); b.wall([[1, .45], [.7, .48], [.4, .54]]); b.wall([[0, .66], [.3, .69], [.6, .75]]);
    b.tap(.07, 1, .7); b.tap(.24, 0, .7); b.tap(.85, 2, 1.1); b.limit = .3; } },
  wirbel: { name: 'Mischwirbel', say: 'Die Rührer falten die Farben ineinander.', build(b) {
    const n = clamp(Math.round(b.w / b.h * .9), 1, 3), r = Math.min(b.h * .24, b.w / n * .36); for (let i = 0; i < n; i++) b.wheel((i + .5) / n, .66, r, i % 2 ? -3.4 : 3.4);
    b.fill(0, .36, .34, 1, 0); b.fill(.34, .36, .67, 1, 1); b.fill(.67, .36, 1, 1, 2); } },
  uhr: { name: 'Sanduhr', say: 'Ist sie oben leer, dreht sie sich um.', build(b) {
    const q = Math.min(b.w, b.h * .72) * .43, k = q / b.w, g = Math.max(8, b.tank.s * 1.8) / b.w, left = [[.5 - k, .04], [.5 - k, .2], [.5 - g, .47], [.5 - g, .53], [.5 - k, .8], [.5 - k, .96]];
    b.wall(left); b.wall(left.map(([x, y]) => [1 - x, y])); b.wall([[.5 - k, .04], [.5 + k, .04]]); b.wall([[.5 - k, .96], [.5 + k, .96]]); b.turns = true; const x = 16 / b.w, y = 16 / b.h; for (const e of [-1, 1]) { b.mass([.5 + e * (k + x), .04], [.5 + e * (k + x), .96]); b.mass([.5 - k, .5 + e * (.46 + y)], [.5 + k, .5 + e * (.46 + y)]); }
    const inside = (x, y) => Math.abs(x - .5) < (y < .2 ? k : lerp(k, g, (y - .2) / .27)); b.fill(.5 - k, .1, .5, .47, 1, inside); b.fill(.5, .1, .5 + k, .47, 0, inside); } },
  tor: { name: 'Schleuse', say: 'Tipp auf ein Tor, dann geht es auf oder zu.', build(b) {
    b.gate(.34, .1, 1, .26, { at: 1.4 }); b.gate(.67, .1, 1, .26, { at: 5 }); b.fill(0, .22, .34, 1, 1); b.fill(.34, .55, .67, 1, 0); b.fill(.67, .86, 1, 1, 2);
    b.tap(.1, 1, 1, () => !b.gates[0].want && b.high(.17) > .24); b.drain = () => !b.gates[1].want && b.high(.84) < .84 ? [.7, 1] : null; } },
  leer: { name: 'Leer', say: 'Dein Becken. Gieß hinein, was du magst.', build() { } }
};

class Bench {
  constructor() {
    this.TICK = 1 / 60; this.R = 5; this.OWN = 40; this.tank = new Tank(); Object.assign(this.tank, { vmax: 720, drag: .25, blend: .0004, vivid: .6, part: .03, twice: true });
    this.x = this.y = this.w = this.h = 0; this.pace = -1; this.open = false; this.scene = ''; this.view = 'farbe'; this.tool = 'pour'; this.panel = 'pour'; this.ink = 1; this.rub = false; this.still = false; this.slow = false; this.wait = 0; this.ms = 0; this.fps = 60; this.steps = 0; this.poured = 0; this.hand = { on: false, x: 0, y: 0 }; this.reset();
  }
  reset() { Object.assign(this, { walls: [], masses: [], gates: [], taps: [], wheels: [], drain: null, turns: false, spin: 0, dry: 0, limit: .62, cur: null, time: 0 }); this.tank.n = 0; this.tank.most = this.tank.cap; this.tank.fresh = true; this.tank.calm = 0; if (this.tank.dye) this.tank.dye.clear(); }

  /* ---- Bausteine der Szenen, alles in Anteilen von Breite und Höhe ---- */
  wall(p) { this.walls.push({ p, own: false }); }
  mass(...p) { this.masses.push(p); }                     // unsichtbar und dick: dahinter ist nichts, wohin Wasser entwischen könnte
  gate(u, from, to, lift, o) { this.gates.push({ u, from, to, lift, k: 0, want: false, ...o }); }      // Tor oder Damm; lift: so weit geht es hoch
  tap(u, ink, wide = 1, when) { this.taps.push({ u, ink, wide, when, on: true, due: 0 }); }
  wheel(u, v, r, om) { this.wheels.push({ u, v, r: r / this.h, om, a: 0 }); }
  paint(i) { if (RIG_INKS[i][1]) return paintOf(RIG_INKS[i][1]); const h = this.time * .5 % 3, a = [0, 2, 1].map(k => paintOf(RIG_INKS[k][1])), j = h | 0, k = h - j; return a[j].map((v, m) => lerp(v, a[(j + 1) % 3][m], k)); }
  fill(u0, v0, u1, v1, ink, inside) {
    const t = this.tank, s = t.s, p = this.paint(ink), x0 = Math.max(u0 * this.w, 0) + s * .5, x1 = u1 * this.w - s * .3; this.lay();
    for (let y = v1 * this.h - s * .5; y > v0 * this.h; y -= s * .97) for (let x = x0; x < x1; x += s * .99) if (t.n < t.cap && this.clear(x, y) > s * .45 && (!inside || inside(x / this.w, y / this.h))) t.add(x, y, 0, 0, p);
  }
  clear(x, y) { const L = this.tank.land; return L ? L.d[clamp(Math.round(y / L.G), 0, L.H - 1) * L.W + clamp(Math.round(x / L.G), 0, L.W - 1)] : 14; }      // Abstand zum nächsten Festen
  high(u) { return this.tank.surface(u * this.w) / this.h; }      // Wasserstand an dieser Stelle, 0 oben

  /* ---- Aufbau ---- */
  size(x, y, w, h, few = 1) {
    this.x = x; this.y = y; this.pace = Pace.level; if (w === this.w && h === this.h && this.tank.cap && this.level === Pace.level) return; this.w = w; this.h = h; this.level = Pace.level;
    const cap = Math.floor(clamp(5400 * Math.sqrt(w * h / 3e5), 3600, 7600) * [1, .62, .4][Pace.level] * few), s = Math.sqrt(w * h * .62 / cap / .95); this.R = clamp(s * .9, 5, 8); this.tank.fit(0, 0, w, h, s, cap, Math.min(1.6, Math.sqrt((Pace.level ? 5e5 : 1.1e6) / (w * h)))); this.lay();
  }
  layout() {
    const short = view.ch < 480, W = view.cw, H = view.ch, side = short ? Math.min(300, W * .36) + 12 : 0, top = short ? 58 : 66, low = short ? 10 : 158, h = Math.round(H - top - low), w = Math.round(Math.min(W - 20 - side, h * 2.1));
    this.size(Math.round((W - side - w) / 2 + (short ? 2 : 0)), top, w, h);
  }
  start() { this.open = true; this.last = 0; this.layout(); if (!this.scene) this.load('damm'); this.show(); }
  leave() { if (!this.open) return; this.open = false; this.hand.on = false; this.cur = null; }
  load(id) { this.scene = id; this.reset(); RIG_SCENES[id].build(this); this.lay(); this.tank.most = this.most; if (this.still) this.still = false; }
  get most() { return Math.min(this.tank.cap, Math.floor(this.limit * this.w * this.h / this.tank.area)); }
  px(p) { return [p[0] * this.w, p[1] * this.h]; }
  end(g) { return lerp(g.to, Math.max(g.from, g.to - g.lift), g.k) * this.h; }      // Unterkante eines Tors
  lay() {
    const t = this.tank; if (!t.cap) return; t.ground();
    for (const q of this.walls) { q.px = q.p.map(p => this.px(p)); for (let i = 1; i < q.px.length; i++) t.block(...q.px[i - 1], ...q.px[i], this.R); if (q.px.length === 1) t.block(...q.px[0], ...q.px[0], this.R); }
    for (const [a, b] of this.masses) t.block(...this.px(a), ...this.px(b), 18);
    for (const g of this.gates) if (this.end(g) > g.from * this.h + 2) t.block(g.u * this.w, g.from * this.h, g.u * this.w, this.end(g), 6);
  }

  /* ---- Bedienen ---- */
  spot(e) { return [e.clientX - this.x, e.clientY - this.y]; }
  down(e) {
    const [x, y] = this.spot(e); if (x < -8 || x > this.w + 8 || y < -8 || y > this.h + 8 || this.spin) return;
    const g = this.gates.find(g => !g.gone && Math.abs(x - g.u * this.w) < 22 && y > g.from * this.h - 20 && y < this.end(g) + 24); if (g) { g.want = !g.want; g.at = 0; Sound.glug(g.want ? .7 : .3); return; }
    const p = this.taps.find(p => Math.hypot(x - p.u * this.w, y - 14) < 28); if (p) { p.on = !p.on; Sound.pick(); return; }
    Object.assign(this.hand, { on: true, x, y, due: 0 });
    if (this.tool === 'wall') { if (this.rub) { this.erase(x, y); return; } if (this.walls.filter(q => q.own).length >= this.OWN) { toast('Mehr Wände passen nicht hinein. Lösch zuerst eine.'); return; } this.cur = { p: [this.rel(x, y)], own: true }; this.cur.px = [this.px(this.cur.p[0])]; this.walls.push(this.cur); }
  }
  rel(x, y) { return [clamp(x / this.w, 0, 1), clamp(y / this.h, 0, 1)]; }
  move(e) {
    const h = this.hand; if (!h.on) return;
    for (const z of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = this.spot(z); h.x = x; h.y = y; if (this.tool !== 'wall') continue; if (this.rub) { this.erase(x, y); continue; }
      const q = this.cur, l = q && q.px[q.px.length - 1], p = this.rel(x, y), a = this.px(p); if (!q || q.p.length > 150 || Math.hypot(a[0] - l[0], a[1] - l[1]) < 6) continue; q.p.push(p); q.px.push(a); this.tank.block(...l, ...a, this.R);
    }
  }
  up() { const q = this.cur; this.hand.on = false; this.cur = null; if (!q) return; if (q.p.length < 2) this.walls.pop(); else Sound.drop(); this.lay(); }
  erase(x, y) { const n = this.walls.length; this.walls = this.walls.filter(q => !q.px.some((p, i) => i && Worlds.near(x, y, ...q.px[i - 1], ...p) < 14)); if (n !== this.walls.length) { this.lay(); Sound.drop(); } }
  empty() {                                               // erst das Wasser, dann auch alles Feste
    Sound.drop(); if (this.tank.n) { this.tank.n = 0; this.tank.fresh = true; if (this.tank.dye) this.tank.dye.clear(); if (this.walls.length || this.taps.length || this.wheels.length || this.gates.length) toast('Noch einmal „Leeren“ räumt auch alles andere weg.'); for (const p of this.taps) p.on = false; this.spin = 0; return; }
    this.load('leer'); this.show();
  }

  /* ---- Ablauf ---- */
  step() {
    if (!this.open || this.still) return; if (this.pace !== Pace.level) this.layout(); this.wait += DT; if (this.wait < this.TICK - 1e-6) return; this.wait = 0; this.tick(this.TICK * (this.slow ? .25 : 1));
  }
  tick(dt) {
    const t = this.tank, h = this.hand; this.time += dt; this.steps++; t.most = this.most;
    if (this.spin) { this.spin += dt / 1.1; if (this.spin >= 1) this.flip(); return; }
    let moved = false; for (const g of this.gates) { if (g.at && this.time > g.at) { g.want = true; g.at = 0; Sound.glug(.6); } const k = clamp(g.k + (g.want ? dt : -dt) * (g.gone ? 5 : 1.6), 0, 1); if (k !== g.k) { g.k = k; moved = true; } } if (moved) this.lay();
    for (const p of this.taps) if (p.on && (!p.when || p.when())) this.jet(p, p.u * this.w, 24, this.paint(p.ink), dt, p.wide);
    if (this.drain) { const d = this.drain(); if (d) for (let k = 0; k < 3; k++) { let q = -1; for (let i = 0; i < 40; i++) { const j = Math.random() * t.n | 0; if (t.x[j] > d[0] * this.w && t.x[j] < d[1] * this.w && (q < 0 || t.y[j] > t.y[q])) q = j; } if (q >= 0) t.drop(q); } }
    if (h.on && this.tool === 'pour' && h.y > 0 && this.clear(h.x, h.y) > 0) { const n = t.n; this.jet(h, clamp(h.x, 4, this.w - 4), clamp(h.y, 4, this.h - 6), this.paint(this.ink), dt, 1); this.poured += dt; if (n < 40) t.calm = 0; }
    const f = Touch.finger, stir = this.tool === 'stir' && f && (h.on || Touch.kind === 'mouse'); t.finger = stir ? { x: f.x - this.x, y: f.y - this.y, vx: f.vx, vy: f.vy, r: Math.max(36, Math.min(this.w, this.h) * .1) } : null;
    t.movers = []; for (const q of this.wheels) { q.a += q.om * dt; for (const [e, k] of [[1, .5], [.55, .4]]) for (const s of [0, Math.PI]) { const r = q.r * this.h * e, a = q.a + s, c = Math.cos(a), n = Math.sin(a); t.movers.push({ x: q.u * this.w + c * r, y: q.v * this.h + n * r, vx: -n * r * q.om, vy: c * r * q.om, r: q.r * this.h * .34, k }); } }
    t.probe = this.view === 'druck'; const began = performance.now(), m = Math.hypot(Tilt.px, Tilt.py) / 1000;
    t.step(dt, 1000 * Tilt.gx + Tilt.px, 1000 * Tilt.gy + Tilt.py, Math.min(.01, Tilt.shake * .008 + m * .001)); this.ms += (performance.now() - began - this.ms) * .06;
    if (this.turns && t.n) { let up = 0; for (let i = 0; i < t.n; i++) if (t.y[i] < this.h * .47) up++; this.dry = up < t.n * .012 ? this.dry + dt : 0; if (this.dry > 1.2) { this.dry = 0; this.spin = .001; } }
  }
  jet(q, x, y, p, dt, wide) {                             // Reihe für Reihe, so fällt der Strahl glatt
    const t = this.tank, s = t.s, v = 300, m = Math.max(1, Math.round(clamp(this.w * .022, 7, 15) * wide / s)); q.due = Math.min(3, (q.due || 0) + v * dt / s);
    for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const a = x + i * s * .98, b = y + (q.due - 1) * s; if (a > 1 && a < this.w - 1 && this.clear(a, b) > s * .3) t.add(a, Math.min(b, this.h - 2), rand(-3, 3), v, p); }
  }
  flip() {                                                // die Sanduhr steht Kopf: jedes Teilchen auf die andere Seite
    const t = this.tank; this.spin = 0; for (let i = 0; i < t.n; i++) { t.x[i] = this.w - t.x[i]; t.y[i] = this.h - t.y[i]; t.vx[i] = t.vy[i] = 0; } t.fresh = true; t.calm = 0; if (t.dye) t.dye.clear();
  }
  pause(on = !this.still) { this.still = on; Sound.pick(); this.show(); }
  once() { this.still = true; this.tick(this.TICK); this.show(); Sound.tone(660, 660, .05, .08); }

  /* ---- Leisten ---- */
  use(k) { if (k === 'clear') { this.empty(); return; } this.panel = k; if (['pour', 'wall', 'stir'].includes(k)) this.tool = k; Sound.pick(); this.show(); }
  show() {
    for (const k of ['pour', 'wall', 'stir', 'scene', 'view']) $('rg-' + k).setAttribute('aria-pressed', String(this.panel === k)); $('rgPause').setAttribute('aria-pressed', String(this.still)); $('rgPause').setAttribute('aria-label', this.still ? 'Weiter' : 'Anhalten'); $('rgSlow').setAttribute('aria-pressed', String(this.slow));
    const box = $('rgPick'), add = (label, on, act, css) => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); if (css) { const i = document.createElement('i'); i.className = 'drip'; i.style.background = css; b.append(i); } s.textContent = label; b.append(s); b.onclick = () => { Sound.pick(); act(); this.show(); }; box.append(b); }; box.textContent = '';
    if (this.panel === 'pour') RIG_INKS.forEach(([name, hex], i) => add(name, this.ink === i, () => { this.ink = i; }, hex || 'conic-gradient(#ffd21f, #ff2d45, #1f6bff, #ffd21f)'));
    if (this.panel === 'wall') { add('Malen', !this.rub, () => { this.rub = false; }); add('Löschen', this.rub, () => { this.rub = true; }); }
    if (this.panel === 'stir') { const p = document.createElement('p'); p.textContent = 'Fahr mit dem Finger durch das Wasser.'; box.append(p); }
    if (this.panel === 'scene') for (const k in RIG_SCENES) add(RIG_SCENES[k].name, this.scene === k, () => { this.load(k); toast(RIG_SCENES[k].say); });
    if (this.panel === 'view') for (const k in RIG_VIEWS) add(RIG_VIEWS[k], this.view === k, () => { this.view = k; });
    this.count(true);
  }
  count(now) {                                            // die Zahlen oben, viermal je Sekunde
    const at = performance.now(); if (this.last) this.fps += (1000 / Math.max(1, at - this.last) - this.fps) * .05; if (!now) this.last = at; if (!now && at - (this.told || 0) < 250) return; this.told = at;
    this.facts = [num(this.tank.n) + ' Teilchen', ...this.still ? ['Schritt ' + num(this.steps)] : [this.ms.toFixed(1).replace('.', ',') + ' ms je Schritt', Math.round(this.fps) + ' Bilder je Sekunde']]; $('rgStat').textContent = this.still ? 'Angehalten' : this.slow ? 'Zeitlupe' : RIG_SCENES[this.scene || 'leer'].name;
  }

  /* ---- Bild ---- */
  heat(k) { const n = RIG_HEAT.length - 1, a = clamp(k, 0, 1) * n, i = Math.min(n - 1, a | 0), f = a - i, p = RIG_HEAT[i], q = RIG_HEAT[i + 1]; return [0, 1, 2].map(m => Math.round(lerp(p[m], q[m], f))); }
  dots(c, view) {                                         // jedes Teilchen als Punkt, in seiner Farbe, nach Tempo oder nach Druck
    const t = this.tank, { w, h } = this, q = Math.min(view.dpr || 1, 2, Math.sqrt(1.8e6 / (w * h))) * ((view.dpr || 1) < 1.5 ? 1.5 : 1), W = Math.ceil(w * q), H = Math.ceil(h * q), key = [W, H, t.s].join();
    if (this.key !== key) {
      this.key = key; const v = this.sheet = this.sheet || document.createElement('canvas'); v.width = W; v.height = H; this.g2 = v.getContext('2d'); this.img = this.g2.createImageData(W, H); this.pix = new Uint32Array(this.img.data.buffer);
      const r = t.s * q * .43, R = Math.ceil(r + 1); this.stamps = Array.from({ length: 16 }, (_, i) => { const l = [], a = (i & 3) / 4, b = (i >> 2) / 4; for (let y = -R; y <= R + 1; y++) for (let x = -R; x <= R + 1; x++) { const e = clamp(r + .5 - Math.hypot(x + .5 - a, y + .5 - b), 0, 1); if (e > .05) l.push(x, y, Math.round(e * 255)); } return l; });
      this.ramp = this.ramp || Array.from({ length: 256 }, (_, i) => { const [r, g, b] = this.heat(i / 255); return b << 16 | g << 8 | r; });
    }
    const { pix, stamps, ramp } = this, o = [0, 0, 0], kind = this.view, top = this.h * .8 * 1000; pix.fill(0);
    for (let i = 0; i < t.n; i++) {
      let col; if (kind === 'tempo') col = ramp[Math.min(255, Math.hypot(t.vx[i], t.vy[i]) * .42 | 0)]; else if (kind === 'druck') col = ramp[clamp(this.press(t.x[i], t.y[i]) / top * 255 | 0, 0, 255)]; else { paintRgb(t.r[i], t.ye[i], t.b[i], t.top[i], o); vividRgb(o, t.vivid); col = o[2] << 16 | o[1] << 8 | o[0]; }
      const x = t.x[i] * q, y = t.y[i] * q, a = x | 0, b = y | 0, l = stamps[((y - b) * 4 | 0) * 4 + ((x - a) * 4 | 0)];
      for (let k = 0; k < l.length; k += 3) { const u = a + l[k], v = b + l[k + 1]; if (u < 0 || v < 0 || u >= W || v >= H) continue; const z = v * W + u, e = l[k + 2]; if (e > pix[z] >>> 24) pix[z] = (e << 24 | col) >>> 0; }
    }
    this.g2.putImageData(this.img, 0, 0); c.drawImage(this.sheet, 0, 0, W / q, H / q);
  }
  press(x, y) {                                           // Druck an einer Stelle, weich zwischen den Zellen
    const t = this.tank, P = t.head; if (!P || P.length !== t.W * t.H) return 0; const a = clamp((x - t.gx0) / t.C - .5, 0, t.W - 1.001), b = clamp((y - t.gy0) / t.C - .5, 0, t.H - 1.001), i = a | 0, j = b | 0, e = a - i, f = b - j, c = j * t.W + i; let s = 0, w = 0;
    for (const [d, k] of [[c, (1 - e) * (1 - f)], [c + 1, e * (1 - f)], [c + t.W, (1 - e) * f], [c + t.W + 1, e * f]]) if (t.open[d]) { s += P[d] * k; w += k; } return w ? s / w : 0;
  }
  mesh(c) {                                               // das Gitter: nasse Zellen und wohin es in ihnen strömt
    const t = this.tank, { W, H, C, gx0, gy0, den, rest, u, v } = t, m = C < 11 ? 2 : 1, D = C * m; c.fillStyle = 'rgba(70, 150, 255, .3)'; c.beginPath(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (den[j * W + i] / rest > .35) c.rect(gx0 + i * C, gy0 + j * C, C - .6, C - .6); c.fill();
    c.strokeStyle = 'rgba(190, 215, 255, .13)'; c.lineWidth = 1; c.beginPath(); for (let i = 1; i < W; i++) { c.moveTo(gx0 + i * C, 0); c.lineTo(gx0 + i * C, this.h); } for (let j = 1; j < H; j++) { c.moveTo(0, gy0 + j * C); c.lineTo(this.w, gy0 + j * C); } c.stroke();
    const slow = [], fast = []; for (let j = 1; j < H - 1; j += m) for (let i = 1; i < W - 1; i += m) {
      let a = 0, b = 0, n = 0; for (let q = j; q < Math.min(H - 1, j + m); q++) for (let p = i; p < Math.min(W - 1, i + m); p++) { const z = q * W + p; if (den[z] / rest < .35) continue; a += (u[z] + u[z + 1]) / 2; b += (v[z] + v[z + W]) / 2; n++; } if (!n) continue; a /= n; b /= n;
      const l = Math.hypot(a, b), k = Math.min(D * 1.7, l * D / 150) / (l || 1), x = gx0 + i * C + D / 2, y = gy0 + j * C + D / 2; (l > 170 ? fast : slow).push(x, y, x + a * k, y + b * k, k * l);
    }
    c.lineCap = 'round'; for (const [list, col, wide] of [[slow, '#bfe3ff', 1.4], [fast, '#ffe14a', 2]]) { c.strokeStyle = c.fillStyle = col; c.lineWidth = wide; c.beginPath(); for (let i = 0; i < list.length; i += 5) if (list[i + 4] > 1.5) { const [x, y, a, b, l] = list.slice(i, i + 5), dx = (a - x) / l, dy = (b - y) / l, e = Math.min(4, l * .5); c.moveTo(x, y); c.lineTo(a, b); if (l > 5) { c.moveTo(a - dx * e - dy * e * .7, b - dy * e + dx * e * .7); c.lineTo(a, b); c.lineTo(a - dx * e + dy * e * .7, b - dy * e - dx * e * .7); } } c.stroke(); }
  }
  stage(c) {
    const { w, h } = this, spin = this.spin ? (1 - Math.cos(Math.PI * this.spin)) / 2 * Math.PI : 0; c.save(); c.lineCap = c.lineJoin = 'round';
    if (spin) { c.translate(w / 2, h / 2); c.rotate(spin); c.translate(-w / 2, -h / 2); }
    if (this.view === 'farbe') this.tank.show(c, .98, { shade: .3, gx: Tilt.gx, gy: Tilt.gy, fine: 2 }, null); else if (this.view === 'gitter') this.mesh(c); else this.dots(c, view);
    for (const q of this.wheels) { const x = q.u * w, y = q.v * h, r = q.r * h; for (const e of [0, 1]) { const a = q.a + e * Math.PI, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; River.tube(c, [[x, y], [u, v]], 4, '#f4f0ff', '#a99be0'); const n = [-Math.sin(a) * r * .3, Math.cos(a) * r * .3]; River.tube(c, [[u - n[0], v - n[1]], [u + n[0], v + n[1]]], 5, '#fff3c4', '#ffb52b'); } c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#6d59b8'; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
    for (const q of this.walls) if (q.px && q.px.length > 1) River.tube(c, q.px, this.R, '#f4f0ff', q.own ? '#8fd0ff' : '#a99be0');
    for (const g of this.gates) { const x = g.u * w, y = g.from * h, e = this.end(g); if (e > y + 2) River.tube(c, [[x, y], [x, e]], 6, '#fff3c4', '#ffb52b'); if (!g.gone) { c.fillStyle = g.want ? '#7dffb0' : '#ff7a8c'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); } }
    for (const p of this.taps) { const x = p.u * w, r = Math.max(9, clamp(w * .022, 7, 15) * p.wide + 6); c.globalAlpha = p.on ? 1 : .5; River.tube(c, [[x, -8], [x, 18]], r, '#f4f0ff', '#a99be0'); c.fillStyle = RIG_INKS[p.ink][1]; c.fillRect(x - r + 1.5, 6, r * 2 - 3, 6); c.globalAlpha = 1; } c.restore();
  }
  legend(c) {                                             // links oben die Zahlen, rechts oben, was die Farben bedeuten
    if (this.facts) { c.font = '700 12px system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const k = Math.max(...this.facts.map(q => c.measureText(q).width)); c.fillStyle = 'rgba(12, 5, 38, .6)'; c.beginPath(); c.roundRect(7, 7, k + 18, this.facts.length * 16 + 9, 11); c.fill(); c.fillStyle = '#efe8ff'; this.facts.forEach((q, i) => c.fillText(q, 16, 23 + i * 16)); }
    if (this.view !== 'tempo' && this.view !== 'druck') return; const l = 92, x = this.w - l - 14, y = 14, g = c.createLinearGradient(x, 0, x + l, 0); for (let i = 0; i <= 5; i++) g.addColorStop(i / 5, 'rgb(' + this.heat(i / 5).join() + ')'); c.fillStyle = 'rgba(12, 5, 38, .6)'; c.beginPath(); c.roundRect(x - 8, y - 7, l + 16, 36, 11); c.fill(); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, l, 8, 4); c.fill();
    c.fillStyle = '#efe8ff'; c.font = '700 12px system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillText(this.view === 'tempo' ? 'langsam' : 'wenig', x, y + 22); c.textAlign = 'right'; c.fillText(this.view === 'tempo' ? 'schnell' : 'viel', x + l, y + 22);
  }
  glass(c, f) { c.save(); c.beginPath(); c.roundRect(-2, -2, this.w + 4, this.h + 4, 16); c.clip(); c.fillStyle = 'rgba(10, 6, 40, .55)'; c.fillRect(-2, -2, this.w + 4, this.h + 4); f(); c.restore(); c.lineWidth = 2; c.strokeStyle = 'rgba(255, 255, 255, .34)'; c.beginPath(); c.roundRect(-2, -2, this.w + 4, this.h + 4, 16); c.stroke(); }
  draw(c) {
    if (Screens.seen !== 'rig' || !this.tank.cap) return; River.sky(c, 226); const d = view.dpr; c.setTransform(d, 0, 0, d, this.x * d, this.y * d); this.glass(c, () => { this.stage(c); this.legend(c); }); c.setTransform(d, 0, 0, d, 0, 0); this.count();
  }
  /* Bild für die Spielauswahl: links die Farbe, rechts der Röntgenblick */
  static poster(cv) {
    if (cv.width === 440 || !cv.getContext) return; cv.width = 440; cv.height = 500; const c = cv.getContext('2d'), b = new Bench(), keep = Sound.on; Sound.on = false; b.size(0, 0, 293, 333, .5); b.load('wirbel'); for (let i = 0; i < 84; i++) { b.tick(b.TICK); if (Gpu.init() && i % 2) b.tank.show(c, 0, { shade: 0, gx: 0, gy: 1 }, null); }      // die Farbe liegt auf der Grafikkarte und muss mitfließen
    c.setTransform(1.5, 0, 0, 1.5, 0, 0); b.stage(c); c.save(); c.beginPath(); c.moveTo(178, 0); c.lineTo(293, 0); c.lineTo(293, 333); c.lineTo(118, 333); c.clip(); c.clearRect(0, 0, 293, 333); b.view = 'tempo'; b.stage(c); c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(178, 0); c.lineTo(118, 333); c.stroke(); c.setTransform(1, 0, 0, 1, 0, 0); if (b.tank.dye) b.tank.dye.free(); Sound.on = keep;
  }
}
const Rig = new Bench();
