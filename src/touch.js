/* =====================================================================
   EINGABE FÜR DIE FLÜSSIGKEIT  –  Neigen, Schütteln, Finger und Maus
   ===================================================================== */

/* Schwerkraft auf dem Bildschirm: (0, 1) heißt aufrecht gehalten. Der Lagesensor dreht sie in jede Richtung,
   der Bewegungssensor schiebt beim Schütteln. Ohne Sensor bleibt alles gerade. Am Rechner schüttelt man das Fenster.
   Ob ein Gerät um Erlaubnis bittet, sieht man ihm vorher nicht an. Darum zählt nur, ob wirklich Werte kommen. */
const GRAVITY = 2000;                                     // Bildpunkte je Sekunde²: So fällt alles gleich, ob Strahl, Knopf, Kiste oder Welle
const Tilt = {
  get ax() { return GRAVITY * this.gx + this.px; }, get ay() { return GRAVITY * this.gy + this.py; },      // was gerade an allem zieht: Schwerkraft und Schütteln
  raw: [0, 1], gx: 0, gy: 1, jerk: [0, 0], hang: null, way: 1, px: 0, py: 0, shake: 0, base: null, on: false, live: false, asked: false, seat: null,
  get active() { return Prefs.tilt && !Prefs.calm; },
  get x() { return Screens.seen === 'mixer' ? 0 : clamp(this.gx, -.6, .6); },              // für die Gläser; im Mischlabor kippt man von Hand
  get angle() { const o = window.screen && window.screen.orientation, a = o && typeof o.angle === 'number' ? o.angle : +window.orientation || 0; return a * Math.PI / 180; },      // ältere iPads kennen nur window.orientation
  turn(x, y) { const a = this.angle; return [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)]; },         // vom Gerät auf den Bildschirm
  read(e) {
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;      // Rechner ohne Sensor melden einmal null
    this.live = true;
    const g = e.gamma * Math.PI / 180, b = e.beta * Math.PI / 180, q = this.turn(Math.cos(b) * Math.sin(g), Math.sin(b)); this.hang = [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
    const flat = Math.max(0, .4 - Math.hypot(q[0], q[1]));                      // liegt das Handy flach, zieht es sanft nach unten
    q[1] += flat; const k = Math.min(1.5, 1 / Math.max(.3, Math.hypot(q[0], q[1])));       // schräg gehalten fließt es fast so flott wie aufrecht
    this.raw = [q[0] * k, q[1] * k];
  },
  move(e) {                                               // Schütteln: das Wasser bleibt zurück, wenn das Handy losfährt
    let a = e.acceleration; const all = e.accelerationIncludingGravity, h = this.hang;
    if (h && a && all && typeof a.x === 'number' && typeof all.x === 'number') { const d = (all.x - a.x) * h[0] + (all.y - a.y) * h[1] + (all.z - a.z) * h[2]; if (Math.abs(d) > 4) this.way = d < 0 ? -1 : 1; }      // iPhone und iPad zählen jede Beschleunigung andersherum; an der Schwerkraft sieht man es
    if (!a || typeof a.x !== 'number') {                  // ohne eigenen Wert: das Langsame ist die Schwerkraft, der Rest ist Schütteln
      if (!all || typeof all.x !== 'number') return;
      this.base = this.base ? [lerp(this.base[0], all.x, .1), lerp(this.base[1], all.y, .1)] : [all.x, all.y]; a = { x: all.x - this.base[0], y: all.y - this.base[1] };
    }
    const q = this.turn(-a.x * this.way, a.y * this.way); this.push(q[0] * 260, q[1] * 260);
  },
  push(x, y) { const l = Math.hypot(x, y), k = l > 9000 ? 9000 / l : 1; this.jerk = l < 160 ? [0, 0] : [x * k, y * k]; this.age = 0; },      // Bildpunkte je Sekunde²
  listen() { if (!this.on) { this.on = true; window.addEventListener('deviceorientation', e => this.read(e)); window.addEventListener('devicemotion', e => this.move(e)); } },
  init() { if (Store.data.settings.tilt !== false) this.listen(); },
  async ask() {                                           // beim Einschalten in den Einstellungen, das iPhone fragt dann nach
    const list = [window.DeviceOrientationEvent, window.DeviceMotionEvent].filter(E => E && typeof E.requestPermission === 'function'); let ok = true; this.asked = true;
    if (!this.live && list.length) try { ok = (await Promise.all(list.map(E => E.requestPermission())))[0] === 'granted'; } catch (e) { ok = false; }
    if (ok) this.listen();
    return ok;
  },
  again() { if (Store.data.settings.tilt === true && !this.live && !this.asked) this.ask(); },        // das iPhone vergisst die Erlaubnis beim Schließen
  step(dt) {
    const goal = this.active ? this.raw : [0, 1], k = Math.min(1, dt * 12);
    this.gx += (goal[0] - this.gx) * k; this.gy += (goal[1] - this.gy) * k; if (Math.abs(this.gx) < 1e-4) this.gx = 0; if (Math.abs(this.gy - 1) < 1e-4) this.gy = 1;
    const at = [window.screenX || 0, window.screenY || 0];
    if (this.seat && !Prefs.calm && dt > 0) {             // Fenster verschoben: wie ein Glas, das man ruckt
      const v = [(at[0] - this.seat[0]) / dt, (at[1] - this.seat[1]) / dt], w = this.speed || [0, 0], a = [(w[0] - v[0]) / Math.max(dt, .016), (w[1] - v[1]) / Math.max(dt, .016)];
      if (a[0] || a[1]) this.push(a[0] * .12, a[1] * .12); this.speed = v;
    }
    this.seat = at;
    if ((this.age += dt) > .12 || Prefs.calm) this.jerk = [0, 0];
    this.px += (this.jerk[0] - this.px) * Math.min(1, dt * 40); this.py += (this.jerk[1] - this.py) * Math.min(1, dt * 40);
    if (Math.hypot(this.px, this.py) < 1) this.px = this.py = 0;
    this.shake = clamp(this.shake + (Math.hypot(this.px, this.py) / 3000 - this.shake * .8) * dt * 3, 0, 1);
  }
};

/* Der Finger oder Mauszeiger auf jedem Bildschirm. Ruht er, schließt sich das Wasser wieder um ihn. */
const Touch = {
  on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, still: 1, down: false, kind: '',
  now() { return window.performance.now(); },
  move(x, y) {
    const t = this.now(), dt = clamp((t - this.t) / 1000, .004, .1), k = this.on ? .5 : 0;
    this.vx = k ? lerp(this.vx, clamp((x - this.x) / dt, -1100, 1100), k) : 0; this.vy = k ? lerp(this.vy, clamp((y - this.y) / dt, -1100, 1100), k) : 0;
    if (Math.hypot(x - this.x, y - this.y) > .5 || !this.on) this.still = 0;
    this.on = true; this.x = x; this.y = y; this.t = t;
  },
  lift() { this.on = this.down = false; this.vx = this.vy = 0; },
  step(dt) { this.still += dt; if (this.still > .05) { const k = Math.exp(-dt * 14); this.vx *= k; this.vy *= k; } },
  get finger() { return this.on && this.still < .7 && !Prefs.calm && Prefs.effects ? { x: this.x, y: this.y, vx: this.vx, vy: this.vy, r: Math.max(30, 24 + Math.hypot(this.vx, this.vy) * .03) * (this.still < .3 ? 1 : 1 - (this.still - .3) / .4 * .9) } : null; }
};

/* Tasten und Buchstaben spüren die Maus: Sie kippen zu ihr hin, ein Licht folgt ihr, und beim Verlassen federn sie zurück. */
const Reach = {
  last: null, letters: null,
  set(b, x, y, on) { const s = b.style; s.setProperty('--rx', x.toFixed(3)); s.setProperty('--ry', y.toFixed(3)); s.setProperty('--on', on); },
  leave() { if (this.last) { this.set(this.last, 0, 0, 0); this.last = null; } this.calm(); },
  move(e) {
    if (Prefs.calm) { this.leave(); return; }
    const b = e.target && e.target.closest && e.target.closest('button');
    if (this.last && this.last !== b) this.set(this.last, 0, 0, 0);
    this.last = b && !b.disabled && b.id !== 'bPlay' ? b : null;
    if (this.last) { const r = b.getBoundingClientRect(); this.set(b, clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1), 1); }
    if (Screens.seen === 'menu') { if (b) this.calm(); else this.title(e.clientX, e.clientY); }
  },
  calm() { if (this.letters) for (const e of this.letters) if (e.style.transform) e.style.transform = ''; },      // über einer Taste gilt der Zeiger der Taste
  title(x, y) {                                           // jeder Buchstabe weicht einzeln aus, aber nur, wenn der Zeiger auf ihm oder knapp daneben ist
    if (!this.letters) { this.letters = document.querySelectorAll ? [...document.querySelectorAll('#title i')] : []; }
    const p = $('title').getBoundingClientRect(), near = x > p.left - 24 && x < p.right + 24 && y > p.top - 24 && y < p.bottom + 24; if (!near) { this.calm(); return; }
    for (const e of this.letters) {
      const w = e.offsetWidth, h = e.offsetHeight, dx = p.left + e.offsetLeft + w / 2 - x, dy = p.top + e.offsetTop + h / 2 - y, d = Math.hypot(dx, dy), k = Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(dx) - w / 2), Math.max(0, Math.abs(dy) - h / 2)) / 24) * Math.max(.25, 1 - d / 80);
      e.style.transform = k ? 'translate(' + (dx / (d + 8) * 26 * k).toFixed(1) + 'px,' + (dy / (d + 8) * 26 * k).toFixed(1) + 'px) rotate(' + (dx * k * .22).toFixed(1) + 'deg) scale(' + (1 + k * .12).toFixed(3) + ')' : '';
    }
  }
};
