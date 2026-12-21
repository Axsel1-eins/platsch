/* =====================================================================
   FARBKREISLAUF  –  Farbe strömt von oben, Becken unten, Gläser im Menü
   Die Strahlen füllen die Gläser und rinnen über die Menüknöpfe. Volle
   Gläser kippen um, laufen über oder zerspringen, das Becken fängt alles auf.
   ===================================================================== */
const SPRING = -14;                                       // hier oben, außerhalb des Bildes, beginnt jeder Strahl

/* Becken: gekoppelte Säulen für die Wellen, je Säule eine eigene Farbe, die in die Nachbarn zieht und sich dort mischt.
   Je dicker ein Strahl, desto höher Wellen und Spritzer; darunter breiten sich Farbwolken aus. */
const Pool = {
  N: 60, h: [], v: [], mix: [], drops: [], clouds: [], level: 0, want: 0, cw: 0, ch: 0,
  get low() { return clamp(view.ch * .055, 24, 54); },
  get high() { return view.ch * .19; },
  get amp() { return clamp(view.ch * .055, 18, 48); },    // höchste Welle
  fit() {
    if (this.cw === view.cw && this.ch === view.ch) return;
    this.cw = view.cw; this.ch = view.ch;
    this.h = new Array(this.N).fill(0); this.v = new Array(this.N).fill(0);
    this.drops = []; this.clouds = [];
    if (!this.mix.length) {
      const base = [0, 1, 2, 3].map(() => paintOf(Paint.next()));
      for (let i = 0; i < this.N; i++) { const p = i / (this.N - 1) * 3, j = Math.min(2, Math.floor(p)); this.mix.push(base[j].map((q, k) => lerp(q, base[j + 1][k], p - j))); }
    }
    this.level = this.want = this.low * 1.5;
  },
  cell(x) { return clamp(Math.round(x / view.cw * (this.N - 1)), 0, this.N - 1); },
  y(x) { return view.ch - this.level - (this.h[this.cell(x)] || 0); },
  add(area) { this.want = clamp(this.want + area / view.cw, this.low, this.high); },          // Fläche in Pixeln, negativ = abgepumpt
  hit(q, dt) {                                            // laufender Strahl färbt ein, wühlt auf und spritzt
    const { x, c, w } = q, i = this.cell(x), to = paintOf(c), wide = Math.min(5, 2 + Math.round(w / 9));
    if (!q.wet) { q.wet = true; this.splash(x, Math.min(620, 90 + w * 17)); this.spray(x, c, Math.min(26, 5 + w * .5), Math.min(430, 190 + w * 5)); }
    this.v[i] -= w * dt * (330 + 620 * Math.sin(Flows.time * 6.5 + x));
    for (let j = Math.max(0, i - wide); j <= Math.min(this.N - 1, i + wide); j++) {
      const f = Math.min(1, dt * w * .22 / (1 + (j - i) * (j - i) * .5));
      this.mix[j] = blend(this.mix[j], to, f);
    }
    if (Math.random() < dt * w * .55) this.spray(x, c, 1, 130 + w * 7);
    if ((q.puff = (q.puff || 0) - dt) <= 0) { q.puff = .13; if (this.clouds.length < 44) this.clouds.push({ x: x + rand(-w, w) * .4, y: 6, r: w * .8, vx: rand(-38, 38), t: 0, c }); }
  },
  spray(x, c, n, force) {
    for (let i = 0; i < n && this.drops.length < 90; i++) this.drops.push({ x: x + rand(-5, 5), y: this.y(x) - 2, vx: rand(-.55, .55) * force, vy: -rand(.45, 1) * force, r: rand(1.6, 4.2), c });
  },
  splash(x, force) {
    const i = this.cell(x);
    for (let j = -3; j <= 3; j++) if (this.v[i + j] !== undefined) this.v[i + j] -= force / (1 + j * j * .5);
  },
  step(dt) {
    this.fit();
    this.want += (this.low * 1.9 - this.want) * dt * .07;                            // läuft langsam ab, sonst wäre es bald randvoll
    this.level += (this.want - this.level) * Math.min(1, dt * 2.5);
    const n = this.N, A = Math.min(this.amp, this.level * 1.1), k = Math.pow(250 / (view.cw / n), 2);
    for (let left = dt; left > 1e-6; left -= DT) {
      const d = Math.min(DT, left), h = this.h, v = this.v;
      for (let i = 0; i < n; i++) v[i] += (k * (h[Math.max(0, i - 1)] + h[Math.min(n - 1, i + 1)] - 2 * h[i]) - 9 * h[i] - 1.25 * v[i]) * d;
      let mean = 0;
      for (let i = 0; i < n; i++) { h[i] = clamp(h[i] + v[i] * d, -.7 * A, A); mean += h[i] / n; }
      for (let i = 0; i < n; i++) h[i] -= mean;
    }
    const f = Math.min(.45, dt * 2.6), old = this.mix;
    this.mix = old.map((q, i) => blend(q, blend(old[Math.max(0, i - 1)], old[Math.min(n - 1, i + 1)], .5), f));
    for (const p of this.drops) {
      p.vy += 1000 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vy > 0 && p.y > this.y(p.x)) { p.done = true; this.splash(p.x, 9 * p.r); }
    }
    this.drops = this.drops.filter(p => !p.done);
    for (const p of this.clouds) { p.t += dt / 2.1; p.x += p.vx * dt; p.y += 24 * dt; p.r += 26 * dt; }
    this.clouds = this.clouds.filter(p => p.t < 1);
  },
  draw(c, alpha) {
    const n = this.N, W = view.cw, H = view.ch, key = Look.of('pool'), g = c.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i < n; i += 2) g.addColorStop(i / (n - 1), 'rgb(' + Look.tide(fromPaint(this.mix[i]), i / n, key).map(Math.round).join() + ')');
    const top = off => { for (let i = 0; i < n; i++) { const x = i / (n - 1) * W, y = H - this.level - this.h[i] - Math.sin(Flows.time * 1.6 + i * .33) * 1.6 + off; if (i) c.lineTo(x, y); else c.moveTo(x, y); } };
    c.save(); c.globalAlpha = alpha; c.lineJoin = 'round';
    c.beginPath(); top(0); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fillStyle = g; c.fill();
    if (this.clouds.length) {                             // Wolken aus frischer Farbe, vom Becken begrenzt
      c.save(); c.clip();
      for (const p of this.clouds) {
        const y = this.y(p.x) + p.y, rgb = channels(COLORS[p.c]).join(), b = c.createRadialGradient(p.x, y, 0, p.x, y, p.r);
        b.addColorStop(0, 'rgba(' + rgb + ',' + .9 * (1 - p.t) + ')'); b.addColorStop(.5, 'rgba(' + rgb + ',' + .5 * (1 - p.t) + ')'); b.addColorStop(1, 'rgba(' + rgb + ',0)');
        c.fillStyle = b; c.fillRect(p.x - p.r, y - p.r, p.r * 2, p.r * 2);
      }
      c.restore(); c.beginPath(); top(0); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    }
    Look.inPool(c, key);
    c.beginPath(); top(0); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    const deep = c.createLinearGradient(0, H - this.level, 0, H);
    deep.addColorStop(0, 'rgba(20,6,50,0)'); deep.addColorStop(1, 'rgba(20,6,50,.55)'); c.fillStyle = deep; c.fill();
    c.beginPath(); top(1.5); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.stroke();
    for (const p of this.drops) { c.fillStyle = COLORS[p.c]; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
    c.restore();
  }
};

/* Was mit den Menügläsern passiert. g.act beschreibt, womit ein Glas gerade beschäftigt ist. */
const BRIM = areaBelow(0, 1, 1) / UNIT;                   // so viel passt bis zum Rand hinein
const Acts = {
  streams: [], front: [], rain: [], shards: [],           // hinter den Gläsern, davor, frei über die Knöpfe, Scherben
  next: 1,
  counts: { tip: 0, over: 0, break: 0 },

  rest(g, t) { g.act = { mode: 'idle', t }; },
  reset(all) {                                            // nach einer Größenänderung ruhig neu beginnen
    this.streams = []; this.front = []; this.rain = []; this.shards = []; this.next = .8;
    all.forEach((g, i) => { g.gone = false; g.th = 0; g.f = 0; this.rest(g, .5 + i * 1.3); });
  },
  busy(all) { return all.some(g => !g.off && g.act.big); },
  color(g) { const used = g.layers.map(l => l.c); let c; do c = VIVID[Math.floor(Math.random() * VIVID.length)]; while (used.includes(c)); return c; },
  area(s) { return UNIT * s * s; },

  fill(g, amount, over) { g.f = this.color(g); g.act = { mode: 'fill', left: amount, total: amount, over, big: over, stream: null, spill: null }; },
  tip(g) { g.wig = .5; g.act = { mode: 'wobble', t: .5, big: true, dir: this.side(g), ang: 0, stream: null }; this.counts.tip++; },
  crack(g) {
    const lines = [], x = rand(-8, 8), y = rand(70, 115);
    for (let i = 0; i < 6; i++) {
      const w = i * 1.05 + rand(-.3, .3), l = [[x, y]];
      for (let k = 1; k < 5; k++) l.push([l[k - 1][0] + Math.cos(w + rand(-.6, .6)) * rand(6, 13), l[k - 1][1] + Math.sin(w + rand(-.6, .6)) * rand(9, 17)]);
      lines.push(l);
    }
    g.act = { mode: 'crack', t: 0, big: true, lines, ticks: 0 }; this.counts.break++;
  },
  side(g) {                                               // dorthin kippen, wo der Ausguss sichtbar bleibt
    const s = Menu.s, x = d => g.hx * s + d * 100 * s, c = Menu.col;
    const good = [-1, 1].filter(d => x(d) > 12 && x(d) < view.cw - 12 && !(c && x(d) > c.left - 8 && x(d) < c.right + 8));
    return good.length ? good[Math.floor(Math.random() * good.length)] : g.hx * s < view.cw / 2 ? 1 : -1;
  },
  event(g, by) {
    const v = volume(g), list = v > 4.05 ? ['tip', 'tip', 'crack'] : ['tip', 'tip', 'over', 'over', 'crack'];
    const what = list[Math.floor(Math.random() * list.length)];
    if (what === 'over') { this.fill(g, BRIM - v + rand(1.4, 2.2), true); this.counts.over++; } else this[what](g);
    g.act.by = by;
  },

  step(all) {
    for (const g of all) if (!g.off) this.one(g, all);
    this.drizzle();
    for (const list of [this.streams, this.front, this.rain]) for (const q of list) {
      if (q.pool) { q.y1 = Pool.y(q.x) + 5; if (q.landed && !q.gone) Pool.hit(q, DT); }
      q.step(DT);
    }
    this.streams = this.streams.filter(q => !q.gone); this.front = this.front.filter(q => !q.gone); this.rain = this.rain.filter(q => !q.gone);
    for (const p of this.shards) {
      const wet = p.y > Pool.y(p.x);
      if (wet && !p.wet) { p.wet = true; Pool.splash(p.x, 70); }
      if (wet) { p.vy += (45 - p.vy) * 6 * DT; p.vx *= .97; p.life -= DT * 1.4; } else p.vy += 1100 * DT;
      p.x += p.vx * DT; p.y += p.vy * DT; p.a += p.va * DT * (wet ? .3 : 1);
    }
    this.shards = this.shards.filter(p => p.life > 0 && p.y < view.ch + 40);
  },
  drizzle() {                                             // freie Strahlen, die über Titel und Knöpfe rinnen
    for (const q of this.rain) if (q.on) { q.left -= DT; Pool.add(q.w * 55 * DT); if (q.left <= 0) q.on = false; }
    if ((this.next -= DT) > 0) return;
    this.next = rand(1.6, 4);
    const b = Menu.rects[0];
    if (!b || this.rain.length > 2) return;
    let x = 0;
    for (let i = 0; i < 9; i++) { x = rand(b.left + 26, b.right - 26); if (this.rain.every(q => Math.abs(q.x - x) > 46)) break; }
    this.run(this.rain, x, SPRING, rand(8, 15), Paint.next()).left = rand(2.4, 5);
  },
  run(list, x, y0, w, c) { const q = new Stream(x, y0, y0, w, c); q.pool = true; q.y1 = Pool.y(x); list.push(q); return q; },

  one(g, all) {
    const k = g.act, s = Menu.s;
    if (k.mode === 'idle') {
      if ((k.t -= DT) > 0) return;
      const v = volume(g);
      if (v < 3.05) this.fill(g, Math.min(4 - v, [1, 1.5, 2][Math.floor(rand(0, 2.99))]), false);
      else if (this.busy(all)) k.t = rand(.8, 2.5);
      else this.event(g);
    } else if (k.mode === 'fill') {
      const surface = (g.hy + levelFor(0, 1, volume(g) * UNIT) + 3) * s;
      if (!k.stream) { k.stream = new Stream(g.hx * s, SPRING, surface, 9 * s, g.f); this.streams.push(k.stream); }
      k.stream.y1 = surface;
      if (!k.stream.landed) return;
      let top = g.layers[g.layers.length - 1];
      if (!top || top.c !== g.f) { top = { c: g.f, v: 0 }; g.layers.push(top); }
      const dv = Math.min(k.left, 1.05 * DT);
      k.left -= dv; g.phiV += rand(-.16, .16);
      if (volume(g) + dv <= BRIM) top.v += dv;
      else {                                              // randvoll: läuft links und rechts außen am Glas herunter
        if (!k.spill) k.spill = [-1, 1].map(d => this.run(this.front, (g.hx + d * (R + 5.5)) * s, (g.hy - 1) * s, 7 * s, g.f));
        Pool.add(dv * this.area(s));
      }
      if (k.left <= 1e-9) { k.stream.on = false; if (k.spill) for (const q of k.spill) q.on = false; this.rest(g, k.spill ? rand(2, 4) : rand(1.5, 5)); }
    } else if (k.mode === 'wobble') {
      if ((k.t -= DT) <= 0) { k.mode = 'tip'; k.t = 0; k.pre = Math.max(0, spillAngle(volume(g) * UNIT) - .12); }
    } else if (k.mode === 'tip') this.pourOut(g, k, s);
    else if (k.mode === 'back') {
      k.t += DT; k.ang = k.from * (1 - ease(k.t / .8)); this.lean(g, k);
      if (k.t >= .8) { g.th = 0; g.bx = g.hx; g.by = g.hy; g.vx = g.vy = 0; this.rest(g, rand(.6, 2)); }
    } else if (k.mode === 'crack') {
      k.t += DT;
      if (k.t > k.ticks * .33) { k.ticks++; g.wig = .16; if (k.by) Sound.tone(2600 + 500 * k.ticks, 1900, .04, .1, 'triangle'); }
      if (k.t >= 1) this.shatter(g, k, s);
    } else if (k.mode === 'gone') {
      if ((k.t -= DT) > 0) return;
      g.gone = false; g.by = g.y = g.oy = -230; g.vy = 0; g.fresh = 3; this.rest(g, 1.2);          // neues Glas kommt von oben
    }
  },
  lean(g, k) {                                            // dreht sich um einen Punkt knapp über der Mitte
    g.th = k.dir * k.ang; g.x = g.hx + 95 * Math.sin(g.th); g.y = g.hy + 95 - 95 * Math.cos(g.th);
  },
  pourOut(g, k, s) {
    k.t += DT;
    k.ang = k.t < .7 ? k.pre * ease(k.t / .7) : Math.min(MAX_TILT, k.ang + .85 * DT);
    this.lean(g, k);
    const top = g.layers[g.layers.length - 1];
    if (k.stream && (!top || k.stream.c !== top.c)) { k.stream.on = false; k.stream = null; }
    if (!top) { k.mode = 'back'; k.t = 0; k.from = k.ang; return; }
    const over = k.dir * R * g.nx - g.c, late = k.t > 6;
    if (over <= 0 && !late) return;
    const q = late ? QMAX : Math.min(QMAX * .7, WEIR * Math.pow(over, 1.5) + Q_MIN), dv = Math.min(top.v, q * DT / UNIT);
    const x = (g.x + k.dir * (R + 3) * Math.cos(k.ang)) * s, y = (g.y + R * Math.sin(k.ang)) * s;
    if (!k.stream) k.stream = this.run(this.front, x, y, 8 * s, top.c);
    k.stream.x = x; k.stream.y0 = y; k.stream.w = (4 + 9 * Math.sqrt(q / QMAX)) * s;
    top.v -= dv; if (top.v < 1e-6) g.layers.pop();
    Pool.add(dv * this.area(s));
  },
  shatter(g, k, s) {
    let sum = 0, low = DEPTH;
    for (const l of g.layers) {                           // jede Schicht fällt als ganzer Schwall
      sum += l.v;
      const y = levelFor(0, 1, sum * UNIT), q = this.run(this.front, g.hx * s, (g.hy + y) * s, 2 * R * s, l.c);
      q.head = (g.hy + low) * s; q.on = false; low = y;
    }
    Pool.add(sum * this.area(s));
    for (let i = 0; i < 16; i++) {
      const a = rand(0, 6), size = rand(7, 17) * s, pts = [0, 1, 2].map(j => { const w = a + j * 2.1 + rand(-.5, .5); return [Math.cos(w) * size, Math.sin(w) * size * rand(.5, 1)]; });
      this.shards.push({ x: (g.hx + rand(-R, R)) * s, y: (g.hy + i / 16 * DEPTH) * s, vx: rand(-150, 150), vy: rand(-190, 30), a, va: rand(-7, 7), pts, life: 1, wet: false });
    }
    if (k.by) Sound.cling();
    g.layers = []; g.bubbles = []; g.drops = []; g.gone = true; g.act = { mode: 'gone', t: 1.5, big: true };
  },

  drawCracks(c, g) {
    if (g.act.mode !== 'crack') return;
    const p = Math.min(1, g.act.t / .85) * 4;
    c.save(); c.translate(g.x, g.y); c.rotate(g.th); c.clip(INNER);
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath();
    for (const l of g.act.lines) for (let i = 0; i < Math.min(4, Math.ceil(p)); i++) { const f = Math.min(1, p - i); c.moveTo(l[i][0], l[i][1]); c.lineTo(lerp(l[i][0], l[i + 1][0], f), lerp(l[i][1], l[i + 1][1], f)); }
    c.stroke(); c.restore();
  },
  drawShards(c) {
    for (const p of this.shards) {
      c.save(); c.globalAlpha = clamp(p.life, 0, 1); c.translate(p.x, p.y); c.rotate(p.a);
      c.beginPath(); p.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath();
      c.fillStyle = 'rgba(215,224,255,.38)'; c.fill(); c.strokeStyle = 'rgba(245,248,255,.95)'; c.lineWidth = 1.4; c.stroke(); c.restore();
    }
  }
};

/* Farbe, die über die Menüknöpfe rinnt: Jeder Knopf hat eine eigene Zeichenfläche zwischen Farbe und Schrift. */
const Drips = {
  list: [],
  layout() {
    this.list = ['bPlay', 'bLevels', 'bMix', 'bShop', 'bLook', 'bBuild', 'bSettings'].map(id => {
      const e = $(id), old = this.list.find(d => d.e === e), cv = old ? old.cv : document.createElement('canvas'), r = e.getBoundingClientRect();
      if (!old) { cv.className = 'drip'; cv.setAttribute('aria-hidden', 'true'); e.appendChild(cv); }
      cv.width = Math.max(1, Math.round(r.width * view.dpr)); cv.height = Math.max(1, Math.round(r.height * view.dpr));
      return { e, cv, c: cv.getContext('2d'), r, wet: false };
    });
    return this.list.map(d => d.r);
  },
  draw(time) {
    for (const d of this.list) {
      const { c, r } = d, on = Prefs.effects ? [...Acts.front, ...Acts.rain].filter(q => q.x > r.left - 6 && q.x < r.right + 6 && q.head > r.top && q.tail < r.bottom) : [];
      if (!on.length && !d.wet) continue;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, d.cv.width, d.cv.height);
      if (d.wet !== on.length > 0) { d.wet = on.length > 0; d.e.classList.toggle('wet', d.wet); }
      c.setTransform(view.dpr, 0, 0, view.dpr, -r.left * view.dpr, -r.top * view.dpr);
      for (const q of on) this.strand(c, q, r, time);
    }
  },
  strand(c, q, r, time) {                                 // trifft oben auf, breitet sich aus und rinnt geschlängelt hinunter
    const a = Math.max(r.top - 2, q.tail), b = Math.min(r.bottom + 2, q.head), w = Math.min(q.w, 46), n = 14;
    if (b - a < 1) return;
    const half = y => {
      let h = w * .62 + w * .9 * Math.exp(-(y - r.top) / 7) + Math.sin(y * .12 + q.f + time * 2.2) * w * .1;
      if (q.head < r.bottom) h *= Math.sqrt(clamp((b - y) / (w * .8), 0, 1));
      return q.on ? h : h * clamp((y - q.tail) / 40, 0, 1);
    }, mid = y => q.x + Math.sin((y - r.top) * .075 + q.f) * w * .16 * clamp((r.bottom - y) / 12, 0, 1);
    const ys = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), path = off => { c.beginPath(); ys.forEach((y, i) => i ? c.lineTo(mid(y) - half(y) + off, y + off) : c.moveTo(mid(y) - half(y) + off, y + off)); for (const y of ys.slice().reverse()) c.lineTo(mid(y) + half(y) + off, y + off); c.closePath(); };
    path(1.6); c.fillStyle = 'rgba(20,4,50,.28)'; c.fill();
    path(0); c.fillStyle = COLORS[q.c]; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = Math.max(1.2, w * .13); c.lineCap = 'round'; c.setLineDash([16, 13, 7, 21]); c.lineDashOffset = -time * 90;
    c.beginPath(); ys.forEach((y, i) => { const x = mid(y) - half(y) * .5; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); c.setLineDash([]);
  }
};
