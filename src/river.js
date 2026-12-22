/* =====================================================================
   FARBFLUSS  –  Farbe läuft aus Rohren, man malt Rampen, die Strahlen
   mischen sich unterwegs, und durstige Gläser wollen eine bestimmte Farbe.
   Die Flüssigkeit rechnet ein eigener Tank (tank.js) in festen Einheiten,
   damit ein Level auf jedem Bildschirm genau gleich läuft. Die Level
   selbst baut worlds.js, und sie hören nie auf.
   ===================================================================== */
const RIVER_W = 360, RIVER_H = 560;
const River = {
  level: 1, tank: new Tank(), strokes: [], cur: null, drinks: [], time: 0, wait: 0, won: false, used: 0, k: 1, ox: 0, oy: 0, tips: 0, page: 0, demo: null,
  NEED: 340, FLOW: 72, MOST: 99999, R: 4.6, GRID: 3,

  fresh() { return { max: 1, stars: {} }; },
  clean(s) {
    const d = this.fresh(); if (!s || typeof s !== 'object') return d;
    d.max = Number.isInteger(s.max) ? clamp(s.max, 1, this.MOST) : 1;
    if (s.stars && typeof s.stars === 'object') for (const k of Object.keys(s.stars)) { const i = Number(k), v = s.stars[k]; if (Number.isInteger(i) && i >= 1 && i <= this.MOST && [1, 2, 3].includes(v)) { d.stars[i] = v; d.max = Math.max(d.max, Math.min(i + 1, this.MOST)); } }
    return d;
  },
  get data() { return Store.data.river; },
  get map() { return this.demo || Worlds.get(this.level); },

  start(level) {
    this.level = clamp(level, 1, this.MOST); const m = this.map, t = this.tank;
    if (!t.cap) { t.fit(0, 0, RIVER_W, RIVER_H, 4, 3000, 2); t.vmax = 470; t.loose = true; }
    t.n = 0; t.fresh = true; this.strokes = []; this.cur = null; this.won = false; this.used = 0; this.time = 0; this.wait = 0; this.tips = 0; clearTimeout(this.timer);
    this.pipes = m.pipes.map(([x, c]) => ({ x, hex: TINTS[c], p: paintOf(TINTS[c]), due: 0 }));
    this.drinks = m.drinks.map(([x, y, mix]) => {
      const parts = mix.map(c => paintOf(TINTS[c])), want = [0, 1, 2].map(i => parts.reduce((n, p) => n + p[i], 0) / parts.length), top = parts.reduce((n, p) => n + Math.max(...p), 0) / parts.length, o = [0, 0, 0], far = Math.min(...parts.map(p => Math.abs(p[0] - want[0]) + Math.abs(p[1] - want[1]) + Math.abs(p[2] - want[2])));
      paintRgb(want[0], want[1], want[2], top, o); const q = new Drop(20);
      return Object.assign(q, { x, y: y + 74, top: y, want, near: far > .05 ? Math.min(.5, far * .62) : .45, need: this.NEED * Math.min(2, mix.length), of: [...new Set(mix)].map(c => TINTS[c]), rgb: o.map(Math.round), c: o.slice(), got: 0, yuck: 0, sip: 0 });
    });
    this.lay(); this.layout(); this.show();
  },
  layout() {
    const short = view.ch < 480, top = short ? 58 : 118, h = view.ch - top - (short ? 8 : 84);
    this.k = Math.min(view.cw / RIVER_W, h / RIVER_H); this.ox = (view.cw - RIVER_W * this.k) / 2; this.oy = top + (h - RIVER_H * this.k) / 2;
  },
  /* Feld der Abstände zu allem Festen: ein Nachschlagen je Teilchen, egal wie viel gemalt ist */
  lay() {
    const G = this.GRID, W = Math.ceil(RIVER_W / G) + 2, H = Math.ceil(RIVER_H / G) + 2; this.tank.land = { G, W, H, d: new Float32Array(W * H).fill(14) };
    for (const [a, b, c, d] of this.map.walls) this.block(a, b, c, d, 6);
    for (const f of this.map.fans) this.block(f[0] - f[2] * 7, f[1] - 24, f[0] - f[2] * 7, f[1] + 24, 6);
    const t = this.tank, j = this.map.jumps; t.fly = j.length ? Uint8Array.from({ length: t.W * t.H }, (_, c) => j.some(q => Worlds.near(t.gx0 + (c % t.W + .5) * t.C, t.gy0 + ((c / t.W | 0) + .5) * t.C, ...q) < 46) ? 1 : 0) : null;
    for (const q of this.drinks) { this.block(q.x - 25, q.top, q.x - 20, q.top + 74, 3); this.block(q.x + 25, q.top, q.x + 20, q.top + 74, 3); }
    for (const s of this.strokes) for (let i = 1; i < s.length; i++) this.block(...s[i - 1], ...s[i], this.R);
  },
  block(ax, ay, bx, by, r) {
    const { G, W, H, d } = this.tank.land, m = r + 14, ux = bx - ax, uy = by - ay, l = ux * ux + uy * uy || 1;
    for (let j = Math.max(0, Math.floor((Math.min(ay, by) - m) / G)); j <= Math.min(H - 1, (Math.max(ay, by) + m) / G); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - m) / G)); i <= Math.min(W - 1, (Math.max(ax, bx) + m) / G); i++) {
      const x = i * G, y = j * G, t = clamp(((x - ax) * ux + (y - ay) * uy) / l, 0, 1), q = Math.hypot(x - ax - ux * t, y - ay - uy * t) - r; if (q < d[j * W + i]) d[j * W + i] = q;
    }
    this.tank.calm = 0;
  },

  /* ---- Malen ---- */
  at(e) { return [(e.clientX - this.ox) / this.k, (e.clientY - this.oy) / this.k]; },
  down(e) { if (this.won) return; const p = this.at(e); if (p[1] < 34 || p[1] > RIVER_H) return; this.cur = [p]; this.strokes.push(this.cur); },
  move(e) { if (this.cur) for (const q of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) this.to(this.at(q)); },
  to(p) {
    const s = this.cur, l = s[s.length - 1]; p = [clamp(p[0], 0, RIVER_W), clamp(p[1], 34, RIVER_H)]; let len = Math.hypot(p[0] - l[0], p[1] - l[1]); const left = this.map.ink - this.used;
    if (len < 6 && len < left) return;
    if (len > left) { if (left < 1) { this.up(); toast('Deine Farbe zum Malen ist leer. Nimm eine Rampe zurück.'); return; } p = [lerp(l[0], p[0], left / len), lerp(l[1], p[1], left / len)]; len = left; }
    if (this.drinks.some(q => Math.abs(p[0] - q.x) < 22 && p[1] > q.top - 2 && p[1] < q.top + 80)) return;       // niemandem ins Glas malen
    s.push(p); this.used += len; this.block(...l, ...p, this.R); this.show();
  },
  up() {
    const s = this.cur; this.cur = null; if (!s) return;
    if (s.length > 1) { Sound.drop(); return; }
    this.strokes.pop(); const [x, y] = s[0];              // nur getippt: eine Rampe an dieser Stelle verschwindet
    const i = this.strokes.findIndex(q => q.some((b, j) => { if (!j) return false; const a = q[j - 1], ux = b[0] - a[0], uy = b[1] - a[1], t = clamp(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t) < 13; }));
    if (i >= 0) this.erase(i);
  },
  erase(i) { const s = this.strokes.splice(i, 1)[0]; if (!s) return; for (let j = 1; j < s.length; j++) this.used -= Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]); this.used = Math.max(0, this.used); if (!this.strokes.length) this.used = 0; this.lay(); this.show(); Sound.drop(); },
  undo() { if (!this.won && this.strokes.length) this.erase(this.strokes.length - 1); },
  wipe() { if (this.won || !this.strokes.length) return; this.strokes = []; this.used = 0; this.lay(); this.show(); Sound.drop(); },

  /* ---- Ablauf ---- */
  step() {
    if (Prefs.calm && !this.strokes.length && this.time > 1) return;
    this.time += DT; const t = this.tank;
    for (const p of this.pipes) for (p.due += this.FLOW * DT; p.due >= 1; p.due--) for (let i = -1; i < 2; i++) if (!t.full) t.add(p.x + i * 4.1, 33 + (p.due - 1) * 4 + (i ? 0 : 2), 0, 290, p.p);      // Reihe für Reihe, so fällt der Strahl glatt
    this.forces(t); const f = Touch.finger; t.finger = f && !this.cur && Touch.kind === 'mouse' ? { x: (f.x - this.ox) / this.k, y: (f.y - this.oy) / this.k, vx: f.vx / this.k, vy: f.vy / this.k, r: 17 } : null;
    t.step(DT, 0, 900, .09);
    for (let i = t.n - 1; i >= 0; i--) {
      if (t.y[i] > RIVER_H - 5 || this.lost(i) && Math.random() < DT * 7) { t.drop(i); continue; }      // unten hinaus, oder ein einzelner verirrter Tropfen
      for (const q of this.drinks) if (Math.abs(t.x[i] - q.x) < 21 && t.y[i] > q.top + 9 && t.y[i] < q.top + 74) { this.drink(q, i); t.drop(i); break; }
    }
    for (const q of this.drinks) { q.step(DT); q.awake = 0; q.sip = Math.max(0, q.sip - DT); q.yuck = Math.max(0, q.yuck - DT); }
    if (!this.won && this.time > 1 && this.drinks.every(q => q.got >= q.need)) this.win();
  },
  lost(i) {                                               // ganz allein unterwegs, ringsum nichts?
    const t = this.tank, W = t.W, c = clamp((t.y[i] - t.gy0) / t.C | 0, 1, t.H - 2) * W + clamp((t.x[i] - t.gx0) / t.C | 0, 1, W - 2), d = t.den; if (d[c] > 1.05) return false; let n = 0; for (let j = -W; j <= W; j += W) n += d[c + j - 1] + d[c + j] + d[c + j + 1]; return n < 1.7;
  },
  forces(t) {                                             // Wind, Trampoline und Sternentore
    const m = this.map; if (!m.fans.length && !m.jumps.length && !m.gates.length) return;
    for (let i = 0; i < t.n; i++) {
      const x = t.x[i], y = t.y[i];
      for (const f of m.fans) t.vx[i] += Worlds.wind(f, x, y) * DT;
      for (const j of m.jumps) {
        const ux = j[2] - j[0], uy = j[3] - j[1], k = clamp(((x - j[0]) * ux + (y - j[1]) * uy) / (ux * ux + uy * uy), 0, 1), dx = x - j[0] - ux * k, dy = y - j[1] - uy * k, d = Math.hypot(dx, dy) || 1; if (d > 8) continue;
        const nx = dx / d, ny = dy / d, v = t.vx[i] * nx + t.vy[i] * ny; t.x[i] += nx * (8 - d); t.y[i] += ny * (8 - d); if (v >= 0) continue; const e = Math.max(230, -v * .86); t.vx[i] += nx * (e - v); t.vy[i] += ny * (e - v); this.bend = 1;
      }
      for (const g of m.gates) if (Math.hypot(x - g[0], y - g[1]) < 17) { t.x[i] += g[2] - g[0]; t.y[i] += g[3] - g[1]; }
    }
  },
  fits(q, i) {                                            // es zählt, was im Glas zusammenkommt, nicht der einzelne Tropfen
    const t = this.tank, p = [t.r[i], t.ye[i], t.b[i]], m = q.mix = q.mix ? q.mix.map((v, k) => v + (p[k] - v) / 45) : p; return Math.abs(m[0] - q.want[0]) + Math.abs(m[1] - q.want[1]) + Math.abs(m[2] - q.want[2]) < q.near;
  },
  drink(q, i) {
    if (q.got >= q.need) return;
    if (this.fits(q, i)) { q.got++; q.sip = .25; if (q.got % 26 === 0) { q.sv += 1.6; Sound.glug(q.got / q.need); } if (q.got >= q.need) { q.joy = 9; q.hop(300); q.sip = 0; Sound.cling(); } }
    else { q.got = Math.max(0, q.got - .5); if (!q.yuck) { q.sv += 3; if (this.time - (q.said || -9) > 3) { q.said = this.time; Sound.bad(); } } q.yuck = .6; q.bad = [this.tank.r[i], this.tank.ye[i], this.tank.b[i]]; }
  },
  get stars() { return this.used <= this.map.three ? 3 : this.used <= this.map.two ? 2 : 1; },
  win() {
    this.won = true; const n = this.stars, d = this.data, old = d.stars[this.level] || 0, fresh = this.level % Worlds.SIZE === 0 && !old, coins = old ? Math.max(0, n - old) * 10 : 20 + 10 * n + (fresh ? 50 : 0);
    d.stars[this.level] = Math.max(old, n); d.max = Math.max(d.max, Math.min(this.level + 1, this.MOST)); if (coins) Wallet.earn(coins); else Store.flush();
    this.timer = setTimeout(() => {
      if (Screens.seen !== 'river') return;
      $('rvStars').textContent = '★'.repeat(n) + '☆'.repeat(3 - n); $('rvStars').setAttribute('aria-label', n + ' von 3 Sternen'); $('rvText').textContent = fresh ? 'Welt geschafft! Als Nächstes: ' + Worlds.realm(Worlds.of(this.level) + 1).name + '.' : n === 3 ? 'Alle sind satt, und du hast wenig gemalt.' : 'Alle sind satt. Mit weniger Rampen gibt es mehr Sterne.';
      $('rvCoins').textContent = coins ? '+' + coins + ' ●' : ''; $('rvNext').textContent = fresh ? 'Zur neuen Welt' : 'Nächstes Level';
      $('vRiver').classList.add('on'); $('rvNext').focus({ preventScroll: true }); Sound.win(); burstConfetti();
    }, 900);
  },
  next() { $('vRiver').classList.remove('on'); this.start(this.level + 1); },
  tip() {                                                 // zeigt die Rampen der Lösung, bei jedem Tippen eine mehr
    if (this.won) return; const n = this.map.way.length; if (this.tips >= n) { toast('Mehr Rampen braucht es nicht.'); return; } this.tips++; Sound.pick(); this.show();
  },
  book(page) {                                            // die Weltkarte: zehn Level je Welt, und danach kommt immer noch eine
    const n = Worlds.SIZE, d = this.data; this.page = clamp(page === undefined ? Worlds.of(this.level) : page, 0, Worlds.of(d.max) + 1); const w = this.page, q = Worlds.realm(w), first = w * n + 1; let sum = 0;
    for (let i = 0; i < n; i++) { const l = first + i, b = $('rvLv' + (i + 1)), s = d.stars[l] || 0; sum += s; b.disabled = l > d.max; b.textContent = l.toLocaleString('de-DE'); b.dataset.stars = String(s); b.setAttribute('aria-current', String(l === this.level)); b.setAttribute('aria-label', 'Level ' + l + (s ? ', ' + s + ' von 3 Sternen' : l > d.max ? ', gesperrt' : '')); b.onclick = () => { if (l <= this.data.max) { $('vMap').classList.remove('on'); this.start(l); } }; }
    $('rvWorld').textContent = q.name; $('rvWorld').style.color = 'hsl(' + q.hue + ' 100% 84%)'; $('rvSum').textContent = first > d.max ? 'Noch verschlossen. Schaff erst Level ' + (first - 1).toLocaleString('de-DE') + '.' : sum + ' von ' + 3 * n + ' Sternen'; $('rvPrev').disabled = w === 0; $('rvMore').disabled = w > Worlds.of(d.max); $('vMap').classList.add('on');
  },
  again() { $('vRiver').classList.remove('on'); this.start(this.level); },
  show() {
    const m = this.map; $('rvName').textContent = this.level + '. ' + m.name; $('rvSay').textContent = m.say;
    $('rvInk').style.width = Math.max(0, 100 - this.used / m.ink * 100).toFixed(1) + '%'; $('rvInk').dataset.stars = String(this.stars);
    $('rvUndo').disabled = $('rvWipe').disabled = !this.strokes.length;
    $('rvTip').disabled = this.tips >= m.way.length;
  },

  /* ---- Bild ---- */
  tube(c, pts, r, a, b) {                                 // glänzende Röhre entlang einer Linie
    const line = dy => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1] + dy) : c.moveTo(p[0], p[1] + dy)); };
    line(0); c.lineWidth = r * 2; c.strokeStyle = a; c.stroke(); line(.9); c.lineWidth = r * 2 - 2.4; c.strokeStyle = b; c.stroke(); line(-1.5); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
  },
  figure(c, q) {                                          // ein Glas mit Gesicht; der Bauch füllt sich
    const k = Math.min(1, q.got / q.need), h = 74, dy = -q.lift, col = 'rgb(' + q.rgb.join() + ')', body = (g = 0) => { c.beginPath(); c.moveTo(-25 + g, 0); c.lineTo(-20 + g, h - 10); c.quadraticCurveTo(-19 + g, h - g, -9, h - g); c.lineTo(9, h - g); c.quadraticCurveTo(19 - g, h - g, 20 - g, h - 10); c.lineTo(25 - g, 0); };
    c.save(); c.translate(q.x, q.top + h + dy); const w = 1 + q.s * .5; c.scale(w, 1 / w); c.rotate(q.yuck ? Math.sin(q.time * 40) * .05 : q.joy > 0 ? Math.sin(q.time * 7) * .06 : 0); c.translate(0, -h);
    body(); c.closePath(); c.fillStyle = 'rgba(210,225,255,.13)'; c.fill();
    c.save(); body(2); c.closePath(); c.clip();
    const y = h - 3 - (h - 12) * k; if (k > 0) { c.fillStyle = col; c.beginPath(); c.moveTo(-30, h); for (let i = 0; i <= 12; i++) c.lineTo(-30 + i * 5, y + Math.sin(i * .9 + q.time * 5) * (1 + q.sip * 7)); c.lineTo(30, h); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-30, y - 1, 60, 2); }
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(-19, 4, 6, h - 12); c.restore();
    body(); c.lineWidth = 3; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.92)'; c.stroke();
    const lx = q.look[0] * 2.5, ly = q.look[1] * 2.5, open = q.sip > 0, glad = q.joy > 0; c.fillStyle = '#fff'; c.strokeStyle = '#1c0f3e';
    for (const s of [-1, 1]) {
      const x = s * 8.5, y = 34;
      c.lineWidth = 1.4; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, 6.2, q.blink < 0 && !glad ? .8 : 7.2, 0, 0, 7); c.fill(); c.stroke();
      if (glad) { c.lineWidth = 2.4; c.beginPath(); c.arc(x, y + 2, 3.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else if (q.blink >= 0) { c.fillStyle = '#1c0f3e'; c.beginPath(); c.arc(x + lx, y + ly, 3.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + lx - 1, y + ly - 1.2, 1.1, 0, 7); c.fill(); }
    }
    c.fillStyle = '#1c0f3e'; c.lineWidth = 2.2; c.beginPath();
    if (q.yuck) { for (let i = 0; i <= 6; i++) c[i ? 'lineTo' : 'moveTo'](-7 + i * 2.33, 52 + (i % 2 ? 2 : -1)); c.stroke(); } else if (glad) { c.arc(0, 48, 7, 0, Math.PI); c.fill(); } else if (open) { c.ellipse(0, 52, 4.5, 5.5 + Math.sin(q.time * 26), 0, 0, 7); c.fill(); } else { c.arc(0, 57, 5, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
    c.restore();
    if (k < 1) {                                          // Wunsch als Blase darüber
      c.save(); c.translate(q.x + (q.x > RIVER_W / 2 ? -44 : 44), q.top - 6 + Math.sin(q.time * 2) * 2); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); const d = q.x > RIVER_W / 2 ? 1 : -1; c.beginPath(); c.arc(d * 18, 13, 3.4, 0, 7); c.fill(); c.beginPath(); c.arc(d * 23, 19, 2, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(0, -12); c.bezierCurveTo(4, -5, 9.5, -1, 9.5, 4); c.arc(0, 3.6, 9.5, 0, Math.PI); c.bezierCurveTo(-9.5, -1, -4, -5, 0, -12); c.fill();
      c.strokeStyle = 'rgba(28,15,62,.18)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 14.6, 0, 7); c.stroke(); c.strokeStyle = '#35c46b'; c.beginPath(); c.arc(0, 0, 14.6, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); c.stroke();
      if (q.of.length > 1) q.of.forEach((h, i) => { c.fillStyle = h; c.beginPath(); c.arc((i - (q.of.length - 1) / 2) * 12, 26, 4.6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.stroke(); });      // daraus wird es gemischt
      c.restore();
    }
  },
  gear(c) {                                               // Ventilatoren, Trampoline, Sternentore
    const m = this.map, T = this.time;
    for (const [x, y, d, l] of m.fans) {
      c.lineWidth = 2.2; for (let i = 0; i < 9; i++) { const k = (T * 1.5 + i * .37) % 1, a = Math.sin(k * Math.PI) * .5, yy = y - 28 + i * 7; c.strokeStyle = 'rgba(225,240,255,' + a.toFixed(2) + ')'; c.beginPath(); c.moveTo(x + d * (12 + k * l * .8), yy); c.lineTo(x + d * (12 + k * l * .8 + 16), yy); c.stroke(); }
      c.save(); c.translate(x - d * 3, y); c.fillStyle = '#56609a'; c.beginPath(); c.roundRect(-d * 4 - 6, -30, 12, 60, 6); c.fill(); c.strokeStyle = '#c9d4ff'; c.lineWidth = 2; c.stroke();
      c.translate(d * 5, 0); for (let i = 0; i < 3; i++) { const e = Math.cos(T * 21 + i * 2.094); c.fillStyle = 'rgba(' + (e > 0 ? '236,243,255' : '160,175,225') + ',.95)'; c.beginPath(); c.ellipse(0, e * 13, 4.2, Math.abs(e) * 12 + 2, 0, 0, 7); c.fill(); } c.fillStyle = '#ffd23e'; c.beginPath(); c.arc(0, 0, 4.6, 0, 7); c.fill(); c.restore();
    }
    this.bend = (this.bend || 0) * .9;
    for (const [ax, ay, bx, by] of m.jumps) {
      const l = Math.hypot(bx - ax, by - ay), dip = this.bend * (4 + 2 * Math.sin(T * 40)); c.save(); c.translate(ax, ay); c.rotate(Math.atan2(by - ay, bx - ax)); c.strokeStyle = '#8fa0e0'; c.lineWidth = 3; c.beginPath(); c.moveTo(3, 2); c.lineTo(-1, 17); c.moveTo(l - 3, 2); c.lineTo(l + 1, 17); c.stroke(); c.lineWidth = 9; c.strokeStyle = '#ff5fa8'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l / 2, dip, l, 0); c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#ffd9ec'; c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(l / 2, dip - 2, l, -2); c.stroke(); c.restore();
    }
    for (const g of m.gates) for (const [x, y, hue, way] of [[g[0], g[1], 205, 1], [g[2], g[3], 28, -1]]) {
      const q = c.createRadialGradient(x, y, 2, x, y, 21); q.addColorStop(0, 'hsla(' + hue + ',100%,10%,.95)'); q.addColorStop(.7, 'hsla(' + hue + ',100%,42%,.75)'); q.addColorStop(1, 'hsla(' + hue + ',100%,70%,0)'); c.fillStyle = q; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill();
      c.lineWidth = 2.6; for (let i = 0; i < 3; i++) { const a = way * T * 3 + i * 2.094; c.strokeStyle = 'hsl(' + hue + ' 100% ' + (66 + i * 8) + '%)'; c.beginPath(); c.arc(x, y, 18 - i * 4.5, a, a + 1.7); c.stroke(); }
    }
  },
  scene(c) {
    const t = this.tank; c.save(); c.lineCap = c.lineJoin = 'round';
    for (const q of this.map.walls) this.tube(c, [[q[0], q[1]], [q[2], q[3]]], 6, '#39306f', '#6257a8');
    this.gear(c);
    t.show(c, 1, { shade: 0, gx: 0, gy: 1, fine: 2, cut: 1.25 }, null);
    for (const s of this.strokes) if (s.length > 1) this.tube(c, s, this.R, '#f4f0ff', '#a99be0');
    if (this.tips && !this.won) { c.setLineDash([2, 12]); c.lineWidth = 6; c.strokeStyle = 'rgba(255,225,120,' + (.6 + .25 * Math.sin(this.time * 5)).toFixed(2) + ')'; for (const v of this.map.way.slice(0, this.tips)) { c.beginPath(); v.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } c.setLineDash([]); }
    const h = c.createLinearGradient(0, -13, 0, 5); h.addColorStop(0, '#4b5178'); h.addColorStop(.35, '#dfe4ff'); h.addColorStop(1, '#3c4166'); c.fillStyle = h; const from = Math.min(...this.pipes.map(p => p.x)) - 22, to = Math.max(...this.pipes.map(p => p.x)) + 22; c.beginPath(); c.roundRect(from, -13, to - from, 18, 9); c.fill();
    for (const p of this.pipes) {                         // Rohr mit farbigem Ring
      const g = c.createLinearGradient(p.x - 12, 0, p.x + 12, 0); g.addColorStop(0, '#4b5178'); g.addColorStop(.35, '#dfe4ff'); g.addColorStop(1, '#3c4166'); c.fillStyle = g; c.fillRect(p.x - 10, 2, 20, 24); c.fillRect(p.x - 13, 22, 26, 11); c.fillStyle = p.hex; c.fillRect(p.x - 10, 12, 20, 7);
    }
    for (const q of this.drinks) this.figure(c, q);
    c.restore();
  },
  draw(c) {
    if (Screens.seen !== 'river' || !this.tank.cap) return;
    const hue = Worlds.realm(Worlds.of(this.level)).hue, sky = c.createLinearGradient(0, 0, 0, view.ch); sky.addColorStop(0, 'hsl(' + hue + ' 56% 27%)'); sky.addColorStop(1, 'hsl(' + (hue + 24) + ' 62% 11%)'); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); c.globalAlpha = .62; c.fillStyle = sky; c.fillRect(0, 0, view.cw, view.ch); c.globalAlpha = 1;      // jede Welt hat ihr eigenes Licht
    const d = view.dpr * this.k; c.setTransform(d, 0, 0, d, this.ox * view.dpr, this.oy * view.dpr); this.scene(c); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }
};
