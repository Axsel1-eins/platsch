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
  // Verteilt neue Farben an die Knöpfe; läuft bei jedem Bildschirmwechsel.
  buttons() {
    for (const id of ['bPlay', 'bLevels', 'bMix', 'bShop', 'bLook', 'bBuild', 'bDuel', 'bModes', 'bMoBack', 'bRaAgain', 'bSettings', 'bDuBack', 'bDuNew', 'bDuDaily', 'bDSend', 'bBdBack', 'bEdBack', 'bMake', 'bEPlay', 'bRecipesOk', 'bDaily', 'bGift', 'bShBack', 'bLkBack', 'bLkBuy', 'bKSave', 'bBack', 'bLvBack', 'bSetBack', 'bUndo', 'bRestart', 'bHint', 'bExtra', 'bSound', 'bPause', 'bNext', 'bResume', 'bStuckUndo', 'bAskYes', 'bCodeOk']) this.color($(id), this.next());
  },
  color(e, c) {
    e.style.setProperty('--paint', COLORS[c]);
    e.style.setProperty('--paint-ink', inkOn(COLORS[c]));
    e.style.setProperty('--paint-light', mix(COLORS[c], '#ffffff', .5));
  },
  title() {                                               // jeder Buchstabe in einer eigenen Farbe
    for (const [id, text] of [['hWater', 'Water Sort'], ['hPuzzle', 'Puzzle']]) {
      const e = $(id);
      e.textContent = '';
      for (const ch of text) {
        const s = document.createElement('span');
        s.textContent = ch;
        if (ch !== ' ') s.style.color = mix(COLORS[this.next()], '#ffffff', .38);
        e.appendChild(s);
      }
    }
  },
  splash(e) {                                             // Farbklecks an der Stelle, an der gedrückt wurde
    const b = e.target && e.target.closest && e.target.closest('button');
    if (!b || b.disabled || !Prefs.effects || Prefs.calm) return;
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
   Jede Unebenheit wandert mit dem Wasser hinunter und wächst dabei. Dünne Strahlen perlen, ein abgerissenes Ende zerfällt in Tropfen. */
const FALL_G = 1000;
class Stream {
  constructor(x, y0, y1, w, c, v0 = 300) { this.x = x; this.y0 = y0; this.y1 = y1; this.w = w; this.c = c; this.v0 = v0; this.head = this.tail = y0; this.vh = this.vt = v0; this.on = true; this.f = rand(0, 6); }
  get paint() { return this.far ? 'rgb(' + channels(ink(this.c)).map((v, i) => Math.round(lerp([38, 22, 84][i], v, .45))).join() + ')' : ink(this.c); }   // ferne Strahlen sind dunkler
  get landed() { return this.head >= this.y1; }
  get gone() { return !this.on && this.tail >= this.y1; }
  speed(y) { return Math.sqrt(this.v0 * this.v0 + 2 * FALL_G * Math.max(0, y - this.y0)); }
  slim(y) { return Math.max(.46, Math.sqrt(this.v0 / this.speed(y))); }       // Breite gegenüber der Quelle
  get wide() { return this.w * this.slim(this.y1); }                          // Breite beim Auftreffen
  step(dt) {
    this.vh += FALL_G * dt; this.head = Math.min(this.y1, this.head + this.vh * dt);
    if (this.on) { this.tail = this.y0; this.vt = this.v0; return; }
    this.vt += FALL_G * dt; this.tail = Math.min(this.y1, this.tail + this.vt * dt);
  }
  edge(y, time) {                                         // Mitte und halbe Breite an der Stelle y
    const v = this.speed(y), age = (v - this.v0) / FALL_G, grow = Math.min(1, age / .9), om = 2 * Math.PI * this.v0 / (3.1 * this.w), ph = om * (time - age) + this.f;
    const amp = clamp(1.5 / this.w, .05, .34) * (.15 + .85 * grow);
    let h = this.w / 2 * this.slim(y) * (1 + amp * (.68 * Math.sin(ph) + .32 * Math.sin(ph * 1.83 + 1.3)));
    if (!this.on) {                                       // kurz hinter dem Abriss schnürt sich der Strahl zu Tropfen ab
      const back = age - (this.vt - this.v0) / FALL_G, e = clamp(1 - back / .15, 0, 1);
      h *= 1 - e + e * Math.max(0, .3 + 1.15 * Math.sin(ph * 1.35)); h *= Math.min(1, (y - this.tail) / 5);
    }
    if (!this.landed) { const d = this.head - y, k = this.w * .8; if (d < k * 3) h *= d < k ? 1.22 * Math.sqrt(Math.max(0, 1 - (1 - d / k) ** 2)) : 1 + .22 * (1 - (d - k) / (2 * k)); }      // rundes, etwas dickeres vorderes Ende
    return [this.x + this.w * .13 * grow * Math.sin(3.1 * (time - age) + this.f), Math.max(0, h)];
  }
  draw(c, time) {
    const a = this.tail, b = this.head, len = b - a;
    if (len < 1) return;
    const n = Math.max(4, Math.ceil(len / (this.on && this.landed ? 9 : 6))), line = [];
    for (let i = 0; i <= n; i++) { const y = a + len * i / n; line.push([y, ...this.edge(y, time)]); }
    const side = (k, m) => line.forEach(([y, x, h], i) => i ? c.lineTo(x + h * k, y) : m ? c.moveTo(x + h * k, y) : c.lineTo(x + h * k, y)), back = k => { for (let i = n; i >= 0; i--) c.lineTo(line[i][1] + line[i][2] * k, line[i][0]); };
    c.beginPath(); side(-1, true); back(1); c.closePath();
    if (this.far) { c.fillStyle = this.paint; c.fill(); return; }
    if (this.shade !== this.paint) { this.shade = this.paint; this.dark = mix(this.shade, '#12062e', .34); this.light = mix(this.shade, '#ffffff', .42); }
    const g = c.createLinearGradient(this.x - this.w / 2, 0, this.x + this.w / 2, 0);     // rund wie eine Säule: links Licht, rechts Schatten
    g.addColorStop(0, this.dark); g.addColorStop(.2, this.shade); g.addColorStop(.36, this.light); g.addColorStop(.54, this.shade); g.addColorStop(1, this.dark);
    c.fillStyle = g; c.fill();
    if (this.w > 5) { c.save(); c.globalAlpha *= .5; c.fillStyle = '#fff'; c.beginPath(); side(-.46, true); for (let i = n; i >= 0; i--) { const q = line[i]; c.lineTo(q[1] + q[2] * (-.46 + .2 * Math.max(0, Math.sin(q[0] * .021 - time * 9 + this.f))), q[0]); } c.closePath(); c.fill(); c.restore(); }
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
      const t = { x: (i + .5) / n * view.cw + rand(-9, 9), w: rand(9, 17), c: Paint.next(), level: rand(.15, 1), drain: rand(9, 17), state: 'flow', wait: 0, stream: null };
      if (i % 3 !== 2) { t.stream = this.source(t); t.stream.head = t.stream.y1; t.stream.wet = true; }
      else { t.state = 'wait'; t.wait = rand(.5, 4); }
      this.tanks.push(t);
    }
  },
  source(t) { const q = new Stream(t.x, SPRING, 0, t.w, t.c); q.y1 = Pool.y(t.x) + 5; return q; },
  land(q, dt) { q.y1 = Pool.y(q.x) + 5; if (q.landed && !q.gone) Pool.hit(q, dt); },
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
    Pool.step(dt);
    const all = 5200;                                     // Farbe je Strahl als Fläche in Pixeln
    if (Screens.seen !== 'menu') for (const t of this.tanks) {
      if (Screens.seen === 'mixer' && t.state === 'flow') { t.state = 'wait'; t.wait = 1; if (t.stream) t.stream.on = false; }      // im Labor läuft nur das Rohr
      if (t.stream) {
        this.land(t.stream, dt);
        t.stream.w = t.w * (.4 + .6 * Math.min(1, t.level * 3));                      // fast leer: der Strahl wird dünn
        t.stream.step(dt);
        if (t.stream.gone) t.stream = null;
      }
      if (t.state === 'flow') {
        t.level -= dt / t.drain; Pool.add(all * dt / t.drain);
        if (t.level <= 0) { t.level = 0; t.stream.on = false; t.state = 'wait'; t.wait = rand(1.6, 5); }
      } else if (Screens.seen !== 'mixer' && (t.wait -= dt) <= 0 && !t.stream) {
        const old = t.c; while (t.c === old) t.c = Paint.next();
        t.state = 'flow'; t.level = 1; t.drain = rand(9, 17); t.stream = this.source(t); }
    }
    for (const q of this.extra) { q.left -= dt; if (q.left <= 0) q.on = false; this.land(q, dt); q.step(dt); }
    this.extra = this.extra.filter(q => !q.gone);
  },
  draw(c) {
    if (this.power < .01) return;
    c.globalAlpha = this.power;
    for (const q of this.extra) q.draw(c, this.time);
    if (Screens.seen !== 'menu') {
      for (const t of this.tanks) if (t.stream) t.stream.draw(c, this.time);
      Pool.draw(c, this.power);
    }
    c.globalAlpha = 1;
  }
};

/* Farbvorhang: deckt den alten Bildschirm zu, darunter wird gewechselt, dann läuft er ab.
   Hinein fließt er von oben, zurück steigt er von unten, jedes Mal in neuen Farben. */
const Curtain = {
  COVER: .30, REVEAL: .42, on: false, t: 0, opened: false, up: false, cols: [], colors: [],
  start(up) {
    if (this.on && !this.opened) return;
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
  draw(c, dt) {
    if (!this.on) return;
    this.t += dt;
    const H = view.ch, W = view.cw, from = this.up ? H + 5 : -5, to = this.up ? -5 : H + 5;
    const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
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
