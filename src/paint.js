/* =====================================================================
   FARBSPIEL  –  strömende Farbe im Hintergrund, Farbvorhang beim
   Bildschirmwechsel, wechselnde Knopffarben und Farbkleckse beim Drücken
   ===================================================================== */
const VIVID = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 14, 18];    // kräftige Farben für Oberfläche und Hintergrund

const Paint = {
  bag: [], last: -1,
  next() {                                                // alle Farben einmal, dann neu gemischt, nie zweimal dieselbe hintereinander
    if (!this.bag.length) {
      this.bag = VIVID.slice();
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
      if (this.bag[this.bag.length - 1] === this.last) this.bag.reverse();
    }
    return this.last = this.bag.pop();
  },
  strong() { let c; do c = this.next(); while (VIVID.indexOf(c) > 7); return c; },      // für Strahlen und Becken: nur satte Farben, blasse würden alles ausbleichen
  // Verteilt neue Farben an die Knöpfe; läuft bei jedem Bildschirmwechsel.
  buttons() {
    for (const id of ['bClassic', 'bMoBack', 'bRaAgain', 'bSettings', 'bDuBack', 'bDuNew', 'bDuDaily', 'bDSend', 'bBdBack', 'bEdBack', 'bMake', 'bEPlay', 'bRecipesOk', 'bDaily', 'bGift', 'bShBack', 'bLkBack', 'bLkBuy', 'bKSave', 'bBack', 'bLvBack', 'bSetBack', 'bUndo', 'bRestart', 'bHint', 'bExtra', 'bSound', 'bPause', 'bNext', 'bResume', 'bStuckUndo', 'bAskYes', 'bCodeOk']) this.color($(id), this.next());
  },
  color(e, c) {
    e.style.setProperty('--paint', COLORS[c]);
    e.style.setProperty('--paint-ink', inkOn(COLORS[c]));
    e.style.setProperty('--paint-light', mix(COLORS[c], '#ffffff', .5));
  },
  splash(e) {                                             // Farbklecks an der Stelle, an der gedrückt wurde
    const b = e.target && e.target.closest && e.target.closest('button');
    if (!b || b.disabled || b.id === 'bPlay' || !Prefs.effects || Prefs.calm) return;
    const r = b.getBoundingClientRect(), s = document.createElement('span'), size = Math.hypot(r.width, r.height) * 2;
    s.className = 'splash'; s.setAttribute('aria-hidden', 'true');
    s.style.width = s.style.height = size + 'px';
    s.style.left = e.clientX - r.left - size / 2 + 'px'; s.style.top = e.clientY - r.top - size / 2 + 'px';
    s.style.background = COLORS[this.next()];
    b.appendChild(s);
    setTimeout(() => s.remove(), 650);
  }
};

/* Farbstrahl im freien Fall. Wie bei echtem Wasser wird er nach unten schneller und darum dünner, denn überall fließt gleich viel.
   Dabei zieht er sich zu Klumpen zusammen: Jeder gehört zu einem Stück Farbe, das zur selben Zeit aus dem Rohr kam, wandert mit ihm hinunter
   und sammelt ein, was zwischen ihm und dem nächsten liegt. Übrig bleibt ein dünner Faden, der weiter unten oft reißt. */
const FALL_G = GRAVITY;
class Stream {
  constructor(x, y0, y1, w, c, v0 = 300) { this.x = x; this.y0 = y0; this.y1 = y1; this.w = w; this.c = c; this.v0 = v0; this.head = this.tail = y0; this.vh = this.vt = v0; this.on = true; this.f = rand(0, 6); this.age = 0; this.beat = Math.max(.07, 1.6 * w / v0); }      // beat: so viele Sekunden liegen zwischen zwei Klumpen
  get paint() { return this.far ? 'rgb(' + channels(ink(this.c)).map((v, i) => Math.round(lerp([38, 22, 84][i], v, .45))).join() + ')' : ink(this.c); }   // ferne Strahlen sind dunkler
  get firm() { return clamp(Math.sqrt(this.w / 9), .8, 2); }                   // dicke Strahlen haben einen dickeren Kern und reißen später
  get landed() { return this.head >= this.y1; }
  get gone() { return !this.on && this.tail >= this.y1; }
  // Wird die Quelle bewegt, ist das Wasser weiter unten noch dort, wo sie vorhin war: der Strahl schwingt hinterher.
  drag(x, dt) {
    if (!this.past) { if (Math.abs(x - this.x) < .02) return; this.past = new Float32Array(120).fill(this.x); this.pi = 0; this.pt = 0; }
    this.x = x; for (this.pt += dt; this.pt >= 1 / 60; this.pt -= 1 / 60) { this.pi = (this.pi + 1) % 120; this.past[this.pi] = x; }
  }
  at(y) {
    if (!this.past) return this.x;
    const a = clamp((this.speed(y) - this.v0) / FALL_G * 60 - this.pt * 60, 0, 118), i = a | 0, p = this.past[(this.pi - i + 240) % 120], q = this.past[(this.pi - i + 239) % 120];
    return p + (q - p) * (a - i);
  }
  get foot() { return this.at(this.y1); }                 // hier trifft er auf
  speed(y) { return Math.sqrt(this.v0 * this.v0 + 2 * FALL_G * Math.max(0, y - this.y0)); }
  slim(y) { return Math.max(.46, Math.sqrt(this.v0 / this.speed(y))); }       // Breite gegenüber der Quelle
  get wide() { return this.w * this.slim(this.y1); }                          // Breite beim Auftreffen
  step(dt) {
    this.age += dt; this.vh += FALL_G * dt; this.head = Math.min(this.y1, this.head + this.vh * dt);
    if (this.on) { this.tail = this.y0; this.vt = this.v0; return; }
    this.vt += FALL_G * dt; this.tail = Math.min(this.y1, this.tail + this.vt * dt);
  }
  luck(i, k) {                                            // fester Zufall je Klumpen; einmal gerechnet, dann gemerkt
    const T = this.know || (this.know = { at: new Int32Array(1536).fill(-1e9), v: new Float64Array(1536) }), z = (i & 31) * 48 + k; if (T.at[z] === i) return T.v[z];
    const v = Math.sin(i * 127.1 + k * 311.7 + this.f * 74.7) * 43758.5453; T.at[z] = i; return T.v[z] = v - Math.floor(v);
  }
  born(i) { return i + .5 + .62 * (this.luck(i, 1) - .5); }                   // wann Klumpen i aus dem Rohr kam, in Vielfachen von beat
  grown(age) { const g = clamp((age - .08) / .46, 0, 1); return g * g * (3 - 2 * g); }      // 0: noch glatter Strahl, 1: ganz zu Klumpen geworden
  edge(y) {                                               // der Strahl selbst, ohne Klumpen: Mitte und halbe Breite an der Stelle y
    const v = this.speed(y), age = (v - this.v0) / FALL_G, s = (this.age - age) / this.beat, g = this.grown(age), thread = clamp(((.3 + .62 * this.luck(Math.floor(s), 4)) * this.firm - age) / .16, 0, 1);
    const i = Math.floor(s), near = Math.min(Math.abs(s - this.born(i - 1)), Math.abs(s - this.born(i)), Math.abs(s - this.born(i + 1))), neck = Math.exp(-((near / .24) ** 2));      // zum Klumpen hin wird der Faden zum Hals
    let h = this.w / 2 * this.slim(y) * (1 + .1 * Math.sin(s * 6.28 + this.f)) * lerp(1, Math.min(1, (.13 + .15 * this.firm) * thread + .5 * neck), g);
    if (!this.on) h *= clamp((y - this.tail) / (this.w * .5), 0, 1);           // rundes Ende, wo er abgerissen ist
    if (!this.landed) { const d = this.head - y, k = this.w * .8; if (d < k * 3) h *= d < k ? 1.22 * Math.sqrt(Math.max(0, 1 - (1 - d / k) ** 2)) : 1 + .22 * (1 - (d - k) / (2 * k)); }      // rundes, etwas dickeres vorderes Ende
    return [this.at(y) + this.w * .1 * g * Math.sin(s * 1.3 + this.f), Math.max(0, h)];
  }
  get fallen() { const old = (this.speed(this.y1) - this.v0) / FALL_G, s = (this.age - old) / this.beat; let i = Math.floor(s); while (this.born(i) > s) i--; return i; }      // Nummer des Klumpens, der zuletzt unten ankam
  lump(i) { return this.w * Math.sqrt(1.6 * (.4 + 1.2 * this.luck(i, 2)) / 4) * this.grown((this.speed(this.y1) - this.v0) / FALL_G); }      // wie dick er ist
  get lumps() {                                           // alle Klumpen, die gerade fallen: Mitte, halbe Breite und Länge, Neigung
    const T = this.beat, now = this.age / T, old = (this.speed(this.y1) - this.v0) / FALL_G, young = this.on ? 0 : (this.vt - this.v0) / FALL_G, l = [];
    for (let i = Math.max(0, Math.floor(now - old / T) - 1); i < now; i++) {
      const age = (now - this.born(i)) * T; if (age < young || age < .05 || age > old + .006) continue; const g = this.grown(age), y = this.y0 + this.v0 * age + FALL_G / 2 * age * age, long = lerp(1, 1.5, this.luck(i, 5) ** 1.5) * lerp(1.5, 1, clamp(age * 1.4 - .3, 0, 1)), R = this.w * Math.sqrt(1.6 * (.4 + 1.2 * this.luck(i, 2)) / (4 * long)) * lerp(.5, 1, g), j = 1 + .13 * g * Math.exp(-age) * Math.sin(this.age * 78 / Math.sqrt(this.w + 8) + i * 2.4);      // Tropfen schwingen: mal länglich, mal flach, kleine schneller
      l.push({ i, x: this.at(y) + this.w * .1 * g * Math.sin((now - age / T) * 1.3 + this.f) + (this.luck(i, 3) - .5) * this.w * .16 * g, y, a: R * j, b: R * long / j, turn: (this.luck(i, 6) - .5) * .24 * g });
    }
    return l;
  }
  get pulse() {                                           // so viel kommt gerade unten an, im Mittel 1: Klumpen platschen, dazwischen ist Ruhe
    const age = (this.speed(this.y1) - this.v0) / FALL_G, s = (this.age - age) / this.beat, g = .88 * this.grown(age), i0 = Math.floor(s); let sum = 0; for (let i = i0 - 1; i <= i0 + 1; i++) sum += (.4 + 1.2 * this.luck(i, 2)) * Math.exp(-(((this.born(i) - s) / .17) ** 2)) / .301; return 1 - g + g * sum;
  }
  blobs() {                                               // derselbe Strahl als weiche Stücke für wet.js: Faden und Klumpen fließen dort zusammen
    const a = this.tail, b = this.head; if (b - a < 1) return; if (this.pig !== this.c) { this.pig = this.c; const p = paintOf(ink(this.c)); this.dye = [p[0], p[1], p[2], Math.max(p[0], p[1], p[2])]; }
    const p = this.dye, far = this.far ? 1 : 0, end = this.solid ? this.y1 : this.y1 + this.w * .4, n = Math.ceil((b - a) / 5), L = this.lumps; let last = null, low = L.length - 1;      // L läuft von unten nach oben, low: der unterste Klumpen, der noch vor uns liegt
    // in einem Klumpen gibt es keinen Faden mehr
    for (let i = 0; i <= n; i++) { const y = a + (b - a) * i / n, [x, h] = this.edge(y); while (low > 0 && L[low].y + L[low].b < y) low--; let in1 = false; for (let e = low; e >= 0 && e > low - 3; e--) { const q = L[e]; if (h < q.a * .8 && Math.abs(y - q.y) < q.b * .8) in1 = true; } if (h > .3 && !in1) { const k = h * 1.36; Wet.put(x, Math.min(y, end - h * .3), k, Math.max(k, 10), last === null ? 0 : Math.atan2(last - x, (b - a) / n), p, far, Math.min(1, h * .9)); } last = x; }
    for (const q of L) {                                  // jeder Klumpen besteht aus einigen ungleichen Stücken, die umeinander schwappen
      const m = q.b > q.a * 1.35 ? 5 : 4, u = -Math.sin(q.turn), v = Math.cos(q.turn);
      for (let j = 0; j < m; j++) { const t = (j / (m - 1) * 2 - 1) * 1.02, r = q.a * lerp(1.04 - .56 * Math.abs(t) ** 1.5 + .1 * t, .5 + .5 * this.luck(q.i, 10 + j), .14), e = (this.luck(q.i, 20 + j) - .5) * q.a * .16 + Math.sin(this.age * 9 + j * 2.1 + q.i) * q.a * .05, k = r * 1.4; Wet.put(q.x + u * q.b * t + v * e, Math.min(q.y + v * q.b * t - u * e, end - r * .5), k, k * lerp(1, 1.2, this.luck(q.i, 30 + j)), q.turn, p, far); }
    }
  }
  draw(c) {
    if (Wet.on || Wet.init()) { Wet.batch(c, () => this.blobs()); return; }
    const a = this.tail, b = this.head, len = b - a; if (len < 1) return;
    const n = Math.max(4, Math.ceil(len / 6)), line = [], L = this.lumps; for (let i = 0; i <= n; i++) { const y = a + len * i / n; line.push([y, ...this.edge(y)]); }
    const lay = (k, dx, dy, col) => {                     // Strahl und Klumpen als eine Fläche; k: wie breit, dx und dy: wohin verschoben
      c.fillStyle = col; c.beginPath(); for (let i = 0; i <= n; i++) { const [y, x, h] = line[i], X = x + dx * h - h * k; if (i) c.lineTo(X, y + dy); else c.moveTo(X, y + dy); } for (let i = n; i >= 0; i--) { const [y, x, h] = line[i]; c.lineTo(x + dx * h + h * k, y + dy); } c.closePath();
      for (const q of L) { const x = q.x + dx * q.a, y = q.y + dy * q.a / this.w * 2, u = Math.sin(q.turn), v = Math.cos(q.turn); c.moveTo(x + q.a * k * v, y + q.a * k * u); c.ellipse(x, y, q.a * k, q.b * k, q.turn, 0, Math.PI * 2, true); if (this.luck(q.i, 7) < .3) { const d = q.b * .8 * (this.luck(q.i, 8) < .5 ? -1 : 1), t = q.turn + .5, X = x - Math.sin(t) * d, Y = y + Math.cos(t) * d, r = q.a * .74 * k; c.moveTo(X + r, Y); c.arc(X, Y, r, 0, Math.PI * 2, true); } }      // manche tragen noch einen Buckel
      c.fill();
    };
    const hit = this.solid && L.some(q => q.y + q.b * 1.6 > b); if (hit) { c.save(); c.beginPath(); c.rect(this.x - 400, a - 60, 800, b - a + 62); c.clip(); }      // auf der Taste geht ein Klumpen im Film auf
    if (this.far) lay(1, 0, 0, this.paint); else {
      if (this.shade !== this.paint) { this.shade = this.paint; this.dark = mix(this.shade, '#12062e', .27); this.light = mix(this.shade, '#ffffff', .5); }
      lay(1, 0, 0, this.dark); lay(.89, -.06, -this.w * .03, this.shade);      // rund wie im Film auf der Taste: unten rechts dunkel, oben links Licht
      if (this.w > 5) { c.fillStyle = this.light; c.beginPath(); for (const q of L) if (q.a > 3) { const u = Math.sin(q.turn), v = Math.cos(q.turn), x = q.x - q.a * .4 * v + q.b * .36 * u, y = q.y - q.b * .36 * v - q.a * .4 * u; c.moveTo(x, y); c.ellipse(x, y, q.a * .17, q.b * .27, q.turn + .3, 0, 7); } c.fill(); c.beginPath(); for (let i = 0; i <= n; i++) { const [y, x, h] = line[i], k = h > 3 ? h : 0; if (i) c.lineTo(x - k * .5, y); else c.moveTo(x - k * .5, y); } for (let i = n; i >= 0; i--) { const [y, x, h] = line[i], k = h > 3 ? h : 0; c.lineTo(x - k * (k ? .24 : .5), y); } c.closePath(); c.fill(); }
    }
    if (hit) c.restore();
  }
}

/* Strahlen außerhalb des Startmenüs: Jeder versiegt nach einer Weile und kommt in einer anderen Farbe wieder.
   Im Startmenü übernimmt scene.js. */
const Flows = {
  tanks: [], extra: [], cw: 0, ch: 0, power: 0, boost: 0, time: 0,
  fit() {
    if (this.cw === view.cw && this.ch === view.ch) return;
    this.cw = view.cw; this.ch = view.ch; this.extra = [];
    const n = Math.round(clamp(view.cw / 88, 4, 14));
    this.tanks = [];
    for (let i = 0; i < n; i++) {
      const t = { x: (i + .5) / n * view.cw + rand(-9, 9), w: rand(9, 17), c: Paint.strong(), level: rand(.15, 1), drain: rand(9, 17), state: 'flow', wait: 0, stream: null };
      if (i % 3 !== 2) { t.stream = this.source(t); t.stream.head = t.stream.y1; t.stream.wet = true; }
      else { t.state = 'wait'; t.wait = rand(.5, 4); }
      this.tanks.push(t);
    }
  },
  source(t) { const q = new Stream(t.x, SPRING, 0, t.w, t.c); q.y1 = Pool.surface(q.foot) + 5; return q; },
  land(q, dt) { q.y1 = Pool.surface(q.foot) + 5; if (q.landed && !q.gone) Pool.hit(q, dt); },
  dodge(t, dt) {
    const p = Touch, d = p.on ? t.x - p.x : 999, k = Math.max(0, 1 - Math.abs(d) / 80), goal = t.x + (d < 0 ? -1 : 1) * 46 * k * k;
    if (t.stream.past || k > 0) t.stream.drag(t.stream.x + (goal - t.stream.x) * Math.min(1, dt * 9), dt);
  },
  // zusätzlicher Strahl, z. B. wenn ein Glas fertig ist
  pour(x, c) {
    if (!Prefs.effects || Prefs.calm || this.extra.length > 24) return;
    const q = new Stream(x, -12, view.ch + 20, rand(14, 22), c); q.left = 1.6;
    this.extra.push(q);
  },
  step(dt) {
    Pool.fit(); this.fit();
    this.boost = Math.max(0, this.boost - dt);
    const goal = !Prefs.effects ? 0 : this.boost ? .55 : Screens.seen === 'menu' ? .72 : Screens.seen === 'game' ? .20 : .50;
    this.power += (goal - this.power) * Math.min(1, dt * 5);
    if (Prefs.calm || !Prefs.effects) return;             // ruhige Einstellung: alles steht still
    this.time += dt;
    if (Screens.seen === 'river') return;                 // Farbfluss hat seine eigene Flüssigkeit
    Pool.step(dt);
    if (Screens.seen !== 'menu') for (const t of this.tanks) {
      if (Screens.seen === 'mixer' && t.state === 'flow') { t.state = 'wait'; t.wait = 1; if (t.stream) t.stream.on = false; }      // im Labor läuft nur das Rohr
      if (t.stream) {
        this.dodge(t, dt); this.land(t.stream, dt);
        t.stream.w = t.w * (.4 + .6 * Math.min(1, t.level * 3));                      // fast leer: der Strahl wird dünn
        t.stream.step(dt);
        if (t.stream.gone) t.stream = null;
      }
      if (t.state === 'flow') {
        t.level -= dt / t.drain;
        if (t.level <= 0) { t.level = 0; t.stream.on = false; t.state = 'wait'; t.wait = rand(1.6, 5); }
      } else if (Screens.seen !== 'mixer' && (t.wait -= dt) <= 0 && !t.stream) {
        const old = t.c; while (t.c === old) t.c = Paint.strong();
        t.state = 'flow'; t.level = 1; t.drain = rand(9, 17); t.stream = this.source(t); }
    }
    for (const q of this.extra) { q.left -= dt; if (q.left <= 0) q.on = false; this.land(q, dt); q.step(dt); }
    this.extra = this.extra.filter(q => !q.gone);
  },
  draw(c) {
    if (this.power < .01 || Screens.seen === 'river') return;
    c.globalAlpha = this.power;
    Wet.batch(c, () => { for (const q of this.extra) q.draw(c, this.time); if (Screens.seen !== 'menu') for (const t of this.tanks) if (t.stream) t.stream.draw(c, this.time); });
    if (Screens.seen !== 'menu') {
      Pool.draw(c, this.power);
    }
    c.globalAlpha = 1;
  }
};

/* Farbvorhang: deckt den alten Bildschirm zu, darunter wird gewechselt, dann läuft er ab.
   Hinein fließt er von oben, zurück steigt er von unten, jedes Mal in neuen Farben. */
const Curtain = {
  COVER: .30, REVEAL: .42, on: false, t: 0, opened: false, up: false, cols: [], colors: [], from: null, spot: null,
  start(up) {
    if (this.on && !this.opened) return;
    this.spot = this.from; this.from = null;              // vom Knopf „Spielen“ aus platzt die Farbe in alle Richtungen
    this.on = true; this.opened = false; this.t = 0; this.up = up;
    this.colors = [Paint.next(), Paint.next(), Paint.next()];
    const n = Math.round(clamp(view.cw / 95, 4, 16));
    this.cols = [];
    for (let i = 0; i <= n; i++) this.cols.push([rand(0, 1), rand(0, 1), rand(0, 1), rand(0, 1)]);
  },
  open() { if (this.on && !this.opened) { this.opened = true; this.t = 0; } },
  edge(k, p, c) {                                         // sanft welliger Rand; p = 0 bis 1 über die Höhe
    const n = this.cols.length - 1, w = view.cw / n, H = view.ch, reach = Math.min(90, H * .14);
    const y = i => { const v = p * (H + reach * 1.3) - reach * this.cols[i][k]; return this.up ? H - v : v; };
    c.lineTo(0, y(0));
    for (let i = 0; i < n; i++) c.bezierCurveTo((i + .5) * w, y(i), (i + .5) * w, y(i + 1), (i + 1) * w, y(i + 1));
  },
  burst(c, smooth) {                                      // ein wachsender Klecks, danach öffnet sich darin ein Loch
    const [x, y, rgb, r0] = this.spot, far = Math.max(Math.hypot(x, y), Math.hypot(view.cw - x, y), Math.hypot(x, view.ch - y), Math.hypot(view.cw - x, view.ch - y)) * 1.25, hex = hexOf(rgb), tones = [mix(hex, '#ffffff', .3), hex, mix(hex, '#170b3c', .22)];
    if (this.opened && this.t >= this.REVEAL) { this.on = false; this.spot = null; return; }
    const blob = (r, m) => { for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832 * (m || 1), q = r * (1 + .085 * Math.sin(a * 5 + x) + .05 * Math.sin(a * 9 + this.t * 7)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); };
    for (let k = 0; k < 3; k++) {
      const p = this.opened ? smooth((this.t - (2 - k) * .04) / (this.REVEAL - .08)) : smooth((this.t - k * .035) / (this.COVER - .07)), r = lerp(this.opened ? 0 : r0 * .6, far, p * p);
      if (!this.opened && p <= 0) continue;
      c.fillStyle = tones[k]; c.beginPath(); if (this.opened) { c.rect(0, 0, view.cw, view.ch); blob(Math.max(.1, r), -1); } else blob(r); c.fill();
    }
  },
  draw(c, dt) {
    if (!this.on) return;
    this.t += dt; if (!this.opened && this.t > 3) this.open();      // Sicherung: Der Vorhang geht auf jeden Fall wieder auf
    const H = view.ch, W = view.cw, from = this.up ? H + 5 : -5, to = this.up ? -5 : H + 5;
    const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    if (this.spot) { this.burst(c, smooth); return; }
    if (!this.opened) {
      for (let k = 0; k < 3; k++) {                       // drei Farben laufen hintereinander her
        const p = smooth((this.t - k * .035) / (this.COVER - .07));
        if (p <= 0) continue;
        c.fillStyle = COLORS[this.colors[k]];
        c.beginPath(); c.moveTo(0, from); this.edge(k, p, c); c.lineTo(W, from); c.closePath(); c.fill();
      }
      return;
    }
    if (this.t >= this.REVEAL) { this.on = false; return; }
    for (let k = 0; k < 3; k++) {                         // der Rest läuft in derselben Richtung ab
      const p = smooth((this.t - (k ? (3 - k) * .04 : .10)) / (this.REVEAL - .10));
      c.fillStyle = COLORS[this.colors[k]];
      c.beginPath(); c.moveTo(0, to); this.edge(k, p, c); c.lineTo(W, to); c.closePath(); c.fill();
    }
  }
};
