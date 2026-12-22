/* =====================================================================
   FREIES MISCHLABOR  –  ein Glas, darüber Rohre mit den Grundfarben.
   Farbe wählen, laufen lassen, Glas kippen, Glas austauschen. Es gibt
   keine Schichten: alles im Glas vermischt sich zu einer Farbe.
   Je Glas zählt nur, wie viele Milliliter jeder Grundfarbe darin sind.
   ===================================================================== */
const BASES = [['Rot', '#ee1c2e'], ['Gelb', '#ffdf1f'], ['Blau', '#2350f5'], ['Weiß', '#fffaff'], ['Schwarz', '#120a1c']];
const BASE_PAINT = BASES.map(b => toPaint(channels(b[1]).map(v => v / 255)));
const SHADES = [...BASES, ['Orange', '#ff8412'], ['Grün', '#2fb02c'], ['Violett', '#7f2ee6'], ['Magenta', '#d91bb8'], ['Türkis', '#0fa89a'], ['Limette', '#b0dc28'], ['Rosa', '#ff9fae'], ['Hellgelb', '#fff09a'], ['Hellblau', '#93a8ff'],
  ['Pfirsich', '#ffc48f'], ['Mint', '#9be0a0'], ['Flieder', '#c79cf2'], ['Dunkelrot', '#76121f'], ['Dunkelblau', '#152a7c'], ['Oliv', '#7d7018'], ['Dunkelgrün', '#175517'], ['Braun', '#7e451a'], ['Pflaume', '#46186f'], ['Hellgrau', '#c4bfca'], ['Grau', '#85808c'], ['Dunkelgrau', '#45404c'], ['Beige', '#dccaa6'], ['Altrosa', '#bf7b83']];
const labOf = hex => {                                    // Abstände darin entsprechen etwa dem Auge (OKLab)
  const [r, g, b] = channels(hex).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
};
const SHADE_LAB = SHADES.map(q => labOf(q[1]));

const Mixer = {
  MIN: 100, MAX: 1000, SHELF: 5, RATE: 150,               // Milliliter je Glas, abgestellte Gläser, Milliliter je Sekunde
  data: null, g: null, s: 1, home: [0, 0], base: 0, open: false, tail: 0, want: 0, ang: 0, empty: false, jet: null, out: null, spill: [], falls: [], past: [], wheel: 0, draft: null, dirty: '',

  none() { return BASES.map(() => 0); },
  glassOf(q) {                                            // ein gültiges Glas oder null
    if (!q || typeof q !== 'object' || !Object.prototype.hasOwnProperty.call(SHAPES, q.shape) || !Number.isFinite(q.ml)) return null;
    const ml = clamp(Math.round(q.ml), this.MIN, this.MAX), parts = BASES.map((_, k) => Array.isArray(q.parts) && Number.isFinite(q.parts[k]) && q.parts[k] > .001 ? q.parts[k] : 0);
    return { ml, shape: q.shape, parts: this.sum(parts) <= ml * SHAPES[q.shape].brim / CAP + .01 ? parts : this.none() };
  },
  clean(d) {                                              // glass null: noch kein Glas ausgesucht
    const q = d && typeof d === 'object' ? d : {};
    return { glass: this.glassOf(q.glass), shelf: (Array.isArray(q.shelf) ? q.shelf : []).map(x => this.glassOf(x)).filter(Boolean).slice(0, this.SHELF) };
  },
  sum(q) { return q.reduce((n, v) => n + v, 0); },
  hex(q) {                                                // Mischfarbe wie beim Malen, mit demselben Ausgleich wie blend()
    const all = this.sum(q);
    if (all < 1e-9) return '#ffffff';
    const p = [0, 0, 0]; let want = 0;
    q.forEach((v, k) => { BASE_PAINT[k].forEach((x, i) => { p[i] += x * v / all; }); want += Math.max(...BASE_PAINT[k]) * v / all; });
    const low = Math.min(...p), top = Math.max(...p), f = top - low < 1e-6 ? 1 : Math.max(1, (want - low) / (top - low));
    const hex = Look.hex(fromPaint(p.map(v => Math.min(1, low + (v - low) * f)))), light = labOf(hex)[0], aim = q.reduce((n, v, k) => n + SHADE_LAB[k][0] * v / all, 0);
    if (light <= aim) return hex;                         // nicht heller als die Zutaten: Blau mit wenig Gelb bleibt dunkel
    const k = (aim / light) ** 3, up = v => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055, down = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    return Look.hex(channels(hex).map(v => up(down(v / 255) * k) * 255));
  },
  name(q) {
    const only = q.findIndex(v => v > this.sum(q) * .995);
    if (only >= 0) return BASES[only][0];
    const a = labOf(this.hex(q)), far = b => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    return SHADES[SHADE_LAB.reduce((best, b, i) => far(b) < far(SHADE_LAB[best]) ? i : best, 0)][0];
  },
  share(q) { const all = this.sum(q); return q.map((v, k) => [v / all, BASES[k][0]]).filter(x => x[0] > .004).sort((a, b) => b[0] - a[0]).map(x => Math.round(x[0] * 100) + ' % ' + x[1]).join(', '); },
  get glass() { return this.data.glass; },
  get units() { return this.sum(this.glass.parts) / this.glass.ml * CAP; },

  /* ---- Glas aussuchen und tauschen ---- */
  show() {
    this.data = Store.data.lab; this.past = []; this.stop();
    if (this.glass) this.place(); else this.g = null;
    this.layout(); this.ui();
    if (!this.glass) this.ask();
  },
  save() { Store.flush(); this.ui(); },
  keep() { if (!this.glass) return; this.past.push(JSON.stringify(this.data)); if (this.past.length > 60) this.past.shift(); },
  stop() { this.open = false; this.empty = false; this.want = this.ang = 0; this.jet = this.out = null; this.spill = []; this.falls = []; },
  place(drop) {                                           // Glas aus dem Speicher auf den Tisch stellen
    const g = this.g = newGlass([]);
    g.shape = this.glass.shape; g.hx = g.bx = g.x = g.ox = this.home[0]; g.hy = this.home[1]; g.by = g.y = g.oy = g.hy - (drop ? 240 : 0);
    this.paint();
  },
  paint() {                                               // eine einzige Schicht in der Mischfarbe
    const q = this.glass.parts, v = this.units;
    if (v < 1e-5) { this.g.layers = []; return; }
    const hex = this.hex(q), l = this.g.layers[0];
    if (l && l.hex === hex) { l.v = v; return; }
    this.g.layers = [{ c: -1, v, hex, fill: shaded(hex), light: glow(hex) }];
  },
  ask() {
    const q = this.glass; this.draft = { ml: q ? q.ml : 500, shape: q ? q.shape : 'klar' };
    this.menu(); $('gzNo').hidden = !q; $('vGlass').classList.add('on'); $('gzYes').focus({ preventScroll: true });
  },
  menu() {
    const d = this.draft, box = $('gzShapes');
    $('gzSize').value = String(d.ml); $('gzMl').textContent = d.ml + ' ml'; box.textContent = '';
    for (const [key, name] of SLOTS.glass.parts) {
      const b = make('button', 'part' + (key === d.shape ? ' on' : '')); b.appendChild(Pics.make('glass.' + key, 52, 64)); b.appendChild(make('small', '', name));
      b.setAttribute('aria-pressed', String(key === d.shape)); b.onclick = () => { d.shape = key; Sound.pick(); this.menu(); }; box.appendChild(b);
    }
  },
  take() {                                                // neues, leeres Glas; das alte kommt gefüllt ins Regal
    this.keep(); this.stop(); this.shelve();
    this.data.glass = { ml: this.draft.ml, shape: this.draft.shape, parts: this.none() };
    $('vGlass').classList.remove('on'); this.layout(); this.place(true); Sound.pick(); this.save();
  },
  shelve() { const q = this.glass; if (!q || this.sum(q.parts) < .5) return; if (this.data.shelf.length >= this.SHELF) this.data.shelf.pop(); this.data.shelf.unshift(q); },
  fetch(i) {                                              // Glas aus dem Regal holen
    const q = this.data.shelf[i]; if (!q) return;
    this.keep(); this.stop(); this.data.shelf.splice(i, 1); this.shelve(); this.data.glass = q;
    this.layout(); this.place(true); Sound.pick(); this.save();
  },
  undo() {
    if (!this.past.length) return;
    this.data = Store.data.lab = this.clean(JSON.parse(this.past.pop())); this.stop();
    if (this.glass) { this.layout(); this.place(); }
    Sound.drop(); this.save();
  },

  /* ---- Bedienung ---- */
  choose(k) { if (this.open) this.flow(false); this.base = k; Sound.pick(); this.ui(); },
  flow(on) {                                              // Hahn auf oder zu; kurz antippen gibt einen Spritzer
    if (on === this.open || !this.glass) return;
    if (on) { this.keep(); this.empty = false; this.tilt(0); this.tail = .12; } else this.save();
    this.open = on; this.ui();
  },
  tilt(v) {                                               // -1 bis 1: so weit soll das Glas geneigt sein
    if (!this.glass) return;
    v = clamp(v, -1, 1);
    if (v && !this.want) { this.keep(); if (this.open) this.open = false; }
    if (!v && this.want) this.save();
    if (v) this.empty = false;
    this.want = v;
  },
  pour() { if (!this.glass || this.sum(this.glass.parts) < .01) { if (this.g) this.g.wig = .5; Sound.bad(); return; } this.tilt(1); this.empty = true; },   // alles ausgießen
  grab: 0, held: false,
  down(px) { this.held = true; this.grab = px; },
  drag(px) { if (this.held) { const v = (px - this.grab) / Math.max(90, 110 * this.s); this.tilt(Math.abs(v) < .06 ? 0 : v); } },
  up() { if (this.held) { this.held = false; if (!this.empty) this.tilt(0); } },

  /* ---- Ablauf ---- */
  layout() {
    const r = $('mxStage').getBoundingClientRect(), ml = this.glass ? this.glass.ml : 500;
    const full = Math.min(r.height / 226, r.width / 250, 3), s = this.s = Math.max(.2, full * (.52 + .48 * Math.pow((ml - this.MIN) / (this.MAX - this.MIN), .7)));
    this.home = [(r.left + r.width / 2) / s, (r.bottom - 14) / s - DEPTH];
    const g = this.g; if (g) { g.hx = g.bx = g.x = g.ox = this.home[0]; g.hy = g.by = g.y = g.oy = this.home[1]; g.vx = g.vy = 0; g.fresh = 3; }
    this.jet = this.out = null; this.spill = []; this.falls = [];
  },
  get mouth() { return $('mxStage').getBoundingClientRect().top + 34; },      // Unterkante des Rohrs auf dem Bildschirm
  lose(units) {                                           // Gemisch verlässt das Glas, das Verhältnis bleibt gleich
    const q = this.glass.parts, all = this.units, k = units >= all - 1e-6 ? 0 : 1 - units / all;
    q.forEach((v, i) => { q[i] = v * k; });
    Pool.add(units * UNIT * this.s * this.s * .5);
  },
  step() {
    const g = this.g, s = this.s;
    if (this.open || this.jet) this.wheel += (this.open ? 5 : 0) * DT;
    for (const q of this.falls) { q.y1 = Pool.surface(q.x) + 5; if (q.landed && !q.gone) Pool.hit(q, DT); q.step(DT); }
    this.falls = this.falls.filter(q => !q.gone);
    if (!g || !this.glass) return;
    g.ox = g.x; g.oy = g.y; g.oth = g.th; g.ophe = g.phe;
    const tilt = use(g).tilt, goal = this.want * tilt, still = !this.want && Math.abs(this.ang) < 1e-3;
    if (still) { this.ang = 0; stepIdle(g); } else {      // um einen Punkt über der Mitte drehen, damit der Ausguss im Bild bleibt
      const d = clamp(goal - this.ang, -2.3 * DT, 2.3 * DT); this.ang += d;
      g.th = this.ang; g.x = g.hx + 95 * Math.sin(g.th); g.y = g.hy + 95 - 95 * Math.cos(g.th); g.bx = g.hx; g.by = g.hy; g.vx = g.vy = 0;
    }
    stepLiquid(g); use(g);
    this.leak(g, s); this.feed(g, s); this.paint();
    if (this.empty && this.units < 1e-5) { this.empty = false; this.tilt(0); }
    const say = this.words(); if (say !== this.dirty && Math.random() < .12) { this.dirty = say; $('mxInfo').textContent = say; }
  },
  leak(g, s) {                                            // über die geneigte Kante hinaus
    const dir = Math.sign(this.ang) || 1, over = dir * R * g.nx - g.c, all = this.units;
    if (!(Math.abs(this.ang) > .15 && over > 0 && all > 1e-5)) { if (this.out) { this.out.on = false; this.out = null; } return; }
    const q = Math.min(QMAX * .7, WEIR * Math.pow(over, 1.5) + Q_MIN), dv = Math.min(all, q * DT / UNIT), hex = this.hex(this.glass.parts);
    const x = (g.x + dir * (R + 3) * Math.cos(this.ang)) * s, y = (g.y + dir * R * Math.sin(this.ang)) * s;
    if (!this.out) { this.out = new Stream(x, y, Pool.surface(x) + 5, 8 * s, hex); this.falls.push(this.out); }
    this.out.x = x; this.out.y0 = y; this.out.c = hex; this.out.w = (4 + 9 * Math.sqrt(q / QMAX)) * s;
    this.lose(dv);
    if ((this.gl = (this.gl || 0) + dv) > .2) { this.gl = 0; Sound.glug(.3); }
  },
  feed(g, s) {                                            // Strahl aus dem Rohr
    this.tail = Math.max(0, this.tail - DT);
    const on = (this.open || this.tail > 0) && !this.ang;
    if (on && (!this.jet || !this.jet.on || this.jet.base !== this.base)) {
      if (this.jet) this.jet = null;
      this.jet = new Stream(g.hx * s, this.mouth, 0, 9 * clamp(s, .8, 1.6), BASES[this.base][1]); this.jet.base = this.base; this.jet.vh = 420;
    }
    const j = this.jet;
    if (!j) { this.over(false); return; }
    if (!on) j.on = false;
    j.y1 = this.ang ? Pool.surface(j.x) + 5 : Math.max(j.y0 + 2, (g.y + levelFor(0, 1, this.units * UNIT) + 3) * s); j.step(DT);
    if (j.gone) { this.jet = null; this.over(false); return; }
    if (!j.landed || this.ang) { this.over(false); return; }
    const dv = this.RATE * DT / this.glass.ml * CAP;
    this.glass.parts[j.base] += this.RATE * DT;
    const much = this.units - BRIM * .995;
    this.over(much > 0); if (much > 0) this.lose(much);
    g.phiV += rand(-.2, .2);
    if (Math.random() < .2) kick(g, rand(-5, 5), -rand(4, 16));
    if (Prefs.effects && Math.random() < .07 && g.bubbles.length < 14) g.bubbles.push({ x: rand(-5, 5), y: levelFor(0, 1, this.units * UNIT) + 6, v: rand(60, 170), up: rand(38, 75), r: rand(.8, 2.4), t: 0, f: rand(0, 6) });
    if ((this.gl = (this.gl || 0) + dv) > .1) { this.gl = 0; Sound.glug(this.units / CAP); }
  },
  over(on) {                                              // randvoll: läuft links und rechts außen herunter
    if (!on) { for (const q of this.spill) q.on = false; this.spill = []; return; }
    const hex = this.hex(this.glass.parts), s = this.s, g = this.g;
    if (!this.spill.length) { this.spill = [-1, 1].map(d => new Stream((g.hx + d * (G.wide + 5.5)) * s, (g.hy - 1) * s, 0, 6 * s, hex)); this.falls.push(...this.spill); }
    for (const q of this.spill) q.c = hex;
  },

  /* ---- Bild ---- */
  pipe(c) {                                               // von jeder Farbtaste ein Rohr zum gemeinsamen Auslauf
    const end = this.mouth, x = this.g ? this.g.hx * this.s : view.cw / 2, stage = $('mxStage').getBoundingClientRect().top;
    const run = k => { const r = $('mxBase' + k).getBoundingClientRect(), a = (r.left + r.right) / 2; c.beginPath(); c.moveTo(a, r.bottom - 2); c.lineTo(a, stage - 2); c.lineTo(x, stage - 2); c.lineTo(x, end - 6); };
    c.save(); c.lineCap = 'butt'; c.lineJoin = 'round';
    const order = BASES.map((_, k) => k).filter(k => k !== this.base).concat(this.base);
    for (const k of order) { run(k); c.strokeStyle = '#565d80'; c.lineWidth = 15; c.stroke(); }
    for (const k of order) { run(k); c.strokeStyle = '#262a48'; c.lineWidth = 10; c.stroke(); }
    run(this.base); c.strokeStyle = BASES[this.base][1]; c.lineWidth = 8; c.stroke();
    if (this.open) { run(this.base); c.strokeStyle = this.base === 3 ? 'rgba(120,120,170,.5)' : 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.setLineDash([12, 20]); c.lineDashOffset = -clock * 170; c.stroke(); c.setLineDash([]); }
    pill(c, x - 14, end - 10, 28, 12); c.fillStyle = '#aab2d6'; c.fill(); c.strokeStyle = '#e8ecff'; c.lineWidth = 1.5; c.stroke();
    c.translate(x, stage + 10); c.rotate(this.wheel);     // Hahn, dreht sich beim Laufen
    c.strokeStyle = '#7a1022'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.stroke(); c.strokeStyle = '#ff5468'; c.lineWidth = 3.6; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.moveTo(-10, 0); c.lineTo(10, 0); c.moveTo(0, -10); c.lineTo(0, 10); c.stroke();
    c.restore();
  },
  draw(c, a) {
    if (Screens.seen !== 'mixer') return;
    const d = view.dpr, k = d * this.s, g = this.g;
    c.setTransform(d, 0, 0, d, 0, 0);
    if (this.jet) this.jet.draw(c, clock);
    this.pipe(c);
    if (!g) return;
    c.setTransform(k, 0, 0, k, 0, 0); drawGlass(g, a, -2);
    if (!this.ang) {                                      // Messstriche neben dem Glas
      const x = g.hx + 33, y = g.y; use(g); c.strokeStyle = 'rgba(243,239,255,.75)'; c.fillStyle = '#f3efff'; c.lineWidth = 1.2; c.font = '600 ' + Math.max(8, 12 / this.s) + 'px "Segoe UI", system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.beginPath();
      for (let i = 1; i <= 4; i++) { const h = y + levelFor(0, 1, i * UNIT); c.moveTo(x, h); c.lineTo(x + 6, h); c.fillText(String(Math.round(this.glass.ml * i / 4)), x + 9, h); }
      c.stroke();
    }
    c.setTransform(d, 0, 0, d, 0, 0); Wet.batch(c, () => { for (const q of this.falls) q.draw(c, clock); });
  },
  words() {
    const q = this.glass;
    if (!q) return 'Such dir zuerst ein Glas aus.';
    const all = this.sum(q.parts);
    return all < .5 ? 'Wähle oben eine Farbe und halte den Knopf gedrückt.' : Math.round(all) + ' ml ' + this.name(q.parts) + ': ' + this.share(q.parts);
  },
  ui() {
    $('mxInfo').textContent = this.dirty = this.words();
    BASES.forEach((b, k) => $('mxBase' + k).setAttribute('aria-pressed', String(this.base === k)));
    $('mxRun').setAttribute('aria-pressed', String(this.open)); $('mxRun').textContent = BASES[this.base][0] + (this.open ? ' läuft …' : ' laufen lassen');
    $('mxUndo').disabled = !this.past.length;
    const box = $('mxShelf'), key = JSON.stringify(this.data.shelf); box.hidden = !this.data.shelf.length;
    if (key === this.shelfKey) return;
    this.shelfKey = key; box.textContent = '';
    this.data.shelf.forEach((q, i) => {
      const b = make('button'), name = Math.round(this.sum(q.parts)) + ' ml ' + this.name(q.parts); b.appendChild(Pics.make('jar', 40, 48, q)); b.setAttribute('aria-label', name + ' wieder holen'); b.title = name;
      b.onclick = () => this.fetch(i); box.appendChild(b);
    });
  }
};
