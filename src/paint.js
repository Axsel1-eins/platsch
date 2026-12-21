/* =====================================================================
   FARBSPIEL  –  herunterlaufende Farbe im Hintergrund, Farbvorhang beim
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
    for (const id of ['bPlay', 'bLevels', 'bSettings', 'bLvBack', 'bSetBack', 'bUndo', 'bRestart', 'bHint', 'bExtra', 'bSound', 'bPause', 'bNext', 'bResume', 'bStuckUndo', 'bAskYes', 'bCodeOk']) this.color($(id), this.next());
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

/* Farbbahnen: hängen am oberen Rand, laufen ruckweise nach unten und fließen dann ab. */
const Drips = {
  list: [], cw: 0, ch: 0, power: 0, boost: 0,
  make(x, w, c, start) { return { x, w, c, head: start, tail: -60, v: 0, want: rand(18, 60), t: rand(.2, 1.4), f: rand(0, 6), hold: rand(2, 7) }; },
  fit() {
    if (this.cw === view.cw && this.ch === view.ch) return;
    this.cw = view.cw; this.ch = view.ch;
    const n = Math.round(clamp(view.cw / 62, 6, 20));
    this.list = [];
    for (let i = 0; i < n; i++) this.list.push(this.fresh(i, n, rand(-.1, .95) * view.ch));
  },
  fresh(i, n, start) {
    const d = this.make((i + rand(.2, .8)) / n * view.cw, rand(9, 24), Paint.next(), start === undefined ? -40 : start);
    d.i = i; d.n = n;
    return d;
  },
  // zusätzliche Bahn, z. B. wenn ein Glas fertig ist
  pour(x, c) {
    if (!Prefs.effects || Prefs.calm || this.list.length > 40) return;
    const d = this.make(x, rand(16, 26), c, -20); d.want = rand(220, 320); d.t = 3; d.hold = 1.5; d.extra = true;
    this.list.push(d);
  },
  step(dt) {
    this.fit();
    this.boost = Math.max(0, this.boost - dt);
    const goal = !Prefs.effects ? 0 : this.boost ? .55 : Screens.seen === 'menu' ? .62 : Screens.seen === 'game' ? .20 : .50;
    this.power += (goal - this.power) * Math.min(1, dt * 5);
    if (Prefs.calm || !Prefs.effects) return;             // ruhige Einstellung: Bahnen stehen still
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      d.t -= dt;
      if (d.t <= 0) { d.t = rand(.4, 2.2); d.want = Math.random() < .3 ? rand(2, 8) : rand(18, 95); }   // zähe Farbe stockt und rutscht nach
      d.v += (d.want - d.v) * Math.min(1, dt * 2.5);
      if (d.head < view.ch + 60) d.head += d.v * dt;
      else if (d.hold > 0) d.hold -= dt;
      else {
        d.tail += (90 + d.v) * dt;
        if (d.tail > view.ch + 60) { if (d.extra) this.list.splice(i, 1); else this.list[i] = this.fresh(d.i, d.n); }
      }
    }
  },
  draw(c) {
    if (this.power < .01) return;
    for (const d of this.list) {
      const r = d.w / 2, bulb = r * 1.32, top = d.tail < -30 ? -10 : d.tail, y = d.head, len = y - top;
      if (len < bulb) continue;
      const neck = Math.max(top, y - bulb * 3.4), mid = (top + neck) / 2, sway = Math.sin(d.f) * r * .35;
      c.globalAlpha = this.power;
      c.fillStyle = COLORS[d.c];
      c.beginPath();
      if (top < 0) {                                      // breiter Ansatz am oberen Rand
        c.moveTo(d.x - r * 3.2, -10); c.quadraticCurveTo(d.x - r, -4, d.x - r, Math.min(neck, r * 2.6));
      } else { c.moveTo(d.x, top); c.quadraticCurveTo(d.x - r, top + r, d.x - r, Math.min(neck, top + r * 3)); }
      c.quadraticCurveTo(d.x - r * .74 + sway, mid, d.x - r * .8, neck);
      c.bezierCurveTo(d.x - bulb, y - bulb * 1.6, d.x - bulb * 1.15, y, d.x, y);
      c.bezierCurveTo(d.x + bulb * 1.15, y, d.x + bulb, y - bulb * 1.6, d.x + r * .8, neck);
      if (top < 0) {
        c.quadraticCurveTo(d.x + r * .74 + sway, mid, d.x + r, Math.min(neck, r * 2.6));
        c.quadraticCurveTo(d.x + r, -4, d.x + r * 3.2, -10);
      } else { c.quadraticCurveTo(d.x + r * .74 + sway, mid, d.x + r, Math.min(neck, top + r * 3)); c.quadraticCurveTo(d.x + r, top + r, d.x, top); }
      c.closePath(); c.fill();
      c.globalAlpha = this.power * .5;                    // nasser Glanz
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.2, r * .22); c.lineCap = 'round';
      c.beginPath(); c.moveTo(d.x - bulb * .52, y - bulb * 1.15); c.quadraticCurveTo(d.x - bulb * .62, y - bulb * .75, d.x - bulb * .42, y - bulb * .45); c.stroke();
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
    const n = Math.round(clamp(view.cw / 46, 8, 34));
    this.cols = [];
    for (let i = 0; i <= n; i++) this.cols.push([rand(0, 1), rand(0, 1), rand(0, 1), rand(0, 1)]);
  },
  open() { if (this.on && !this.opened) { this.opened = true; this.t = 0; } },
  edge(k, p, c) {                                         // welliger Rand mit Nasen; p = 0 bis 1 über die Höhe
    const n = this.cols.length - 1, w = view.cw / n, H = view.ch, reach = Math.min(170, H * .24);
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
