/* =====================================================================
   FARBFLUSS  –  Farbe läuft aus Rohren, man malt Rampen, die Strahlen
   mischen sich unterwegs, und durstige Kleckse wollen eine bestimmte Farbe.
   Unten schaut der Oktopus aus seinem Brunnen und hilft, wenn man ihn antippt.
   Die Flüssigkeit rechnet ein eigener Tank (tank.js) in festen Einheiten,
   damit ein Level auf jedem Bildschirm genau gleich läuft. Die Level
   selbst baut worlds.js, und sie hören nie auf.
   ===================================================================== */
const RIVER_W = 360, RIVER_H = 560;
const River = {
  level: 1, tank: new Tank(), strokes: [], cur: null, drinks: [], time: 0, wait: 0, won: false, used: 0, k: 1, ox: 0, oy: 0, tips: 0, page: 0, demo: null,
  NEED: 340, FLOW: 72, MOST: 9999999, R: 4.6, GRID: 3,

  fresh() { return { max: 1, stars: {} }; },
  clean(s) {
    const d = this.fresh(); if (!s || typeof s !== 'object') return d;
    d.max = Number.isInteger(s.max) ? clamp(s.max, 1, this.MOST) : 1;
    if (s.stars && typeof s.stars === 'object') for (const k of Object.keys(s.stars)) { const i = Number(k), v = s.stars[k]; if (Number.isInteger(i) && i >= 1 && i <= this.MOST && [1, 2, 3].includes(v)) { d.stars[i] = v; d.max = Math.max(d.max, Math.min(i + 1, this.MOST)); } }
    return d;
  },
  get data() { return Store.data.river; },
  get map() { return this.demo || Worlds.get(this.level); },

  runs: 0,
  start(level) {
    this.runs++;
    this.level = clamp(level, 1, this.MOST); const m = this.map, t = this.tank;
    if (!t.cap) { t.fit(0, 0, RIVER_W, RIVER_H, 4, 3000, 2); t.vmax = 470; t.loose = true; }
    t.n = 0; t.fresh = true; this.strokes = []; this.cur = null; this.won = false; this.used = 0; this.time = 0; this.wait = 0; this.tips = 0; this.stale = -1; this.fell = []; this.wet = []; this.puff = null; clearTimeout(this.timer);
    this.pipes = m.pipes.map(([x, c]) => ({ x, hex: TINTS[c], p: paintOf(TINTS[c]), due: 0 }));
    this.drinks = m.drinks.map(([x, y, mix]) => {
      const { parts, want, rgb } = mixture(mix), far = Math.min(...parts.map(p => Math.abs(p[0] - want[0]) + Math.abs(p[1] - want[1]) + Math.abs(p[2] - want[2])));
      const q = new Drop(20);
      return Object.assign(q, { x, y: y + 74, top: y, want, near: far > .05 ? Math.min(.5, far * .62) : .45, need: this.NEED * Math.min(2, mix.length), of: [...new Set(mix)].map(c => TINTS[c]), rgb, c: rgb.slice(), got: 0, seen: 0, yuck: 0, sip: 0, shut: 0 });
    });
    this.wishes(); this.lay(); this.layout(); this.show(); if (this.demo) this.octo.leave(); else this.octo.begin();
  },
  wishes() {                                              // auf welcher Seite die Wunschblase schwebt: im Bild, und keine verdeckt eine andere
    const Q = this.drinks; let best = null, low = 1e9;
    for (let k = 0; k < 1 << Q.length; k++) {
      const p = Q.map((q, i) => { const s = k >> i & 1 ? 1 : -1, gap = Math.min(...Q.map(o => o !== q && (o.x - q.x) * s > 0 ? Math.abs(o.x - q.x) : 999)), tight = gap < 104; return { s, tight, x: q.x + s * (tight ? 35 : 44), y: q.top - (tight ? 33 : 6), gap }; });
      let bad = 0; p.forEach((a, i) => { bad += (a.s > 0) === (Q[i].x > RIVER_W / 2) ? .5 : 0; if (a.tight) bad += 3; if (a.x < 20 || a.x > RIVER_W - 20) bad += 90; p.slice(i + 1).forEach(b => { if (Math.hypot(a.x - b.x, a.y - b.y) < 40) bad += 40; }); }); if (bad < low) { low = bad; best = p; }
    }
    Q.forEach((q, i) => { q.wish = { x: best[i].x - q.x, y: best[i].y - q.top, s: best[i].s }; });
  },
  layout() {
    const short = view.ch < 480, [top, low] = Pad.room('rvSay', 'rvTools', short ? 58 : 122, short ? 8 : 84, 37 * Pad.u, 34 * Pad.u), h = view.ch - top - low;
    this.k = Math.min(view.cw / RIVER_W, h / RIVER_H); this.ox = (view.cw - RIVER_W * this.k) / 2; this.oy = top + (h - RIVER_H * this.k) / 2; this.octo.settle();
  },
  /* Feld der Abstände zu allem Festen: ein Nachschlagen je Teilchen, egal wie viel gemalt ist */
  lay() {
    this.tank.ground(this.GRID);
    for (const [a, b, c, d] of this.map.walls) this.block(a, b, c, d, 6);
    for (const f of this.map.fans) this.block(f[0] - f[2] * 7, f[1] - 24, f[0] - f[2] * 7, f[1] + 24, 6);
    for (const g of this.map.pulls) this.block(g[0], g[1], g[0], g[1], 10);
    const t = this.tank, j = this.map.jumps; t.fly = j.length ? Uint8Array.from({ length: t.W * t.H }, (_, c) => j.some(q => Worlds.near(t.gx0 + (c % t.W + .5) * t.C, t.gy0 + ((c / t.W | 0) + .5) * t.C, ...q) < 46) ? 1 : 0) : null;
    for (const q of this.drinks) { this.block(q.x - 25, q.top, q.x - 20, q.top + 74, 3); this.block(q.x + 25, q.top, q.x + 20, q.top + 74, 3); }
    for (const s of this.strokes) for (let i = 1; i < s.length; i++) this.block(...s[i - 1], ...s[i], this.R);
  },
  block(...a) { this.tank.block(...a); },

  /* ---- Malen ---- */
  at(e) { return [(e.clientX - this.ox) / this.k, (e.clientY - this.oy) / this.k]; },
  down(e) { if (this.won) return; const p = this.at(e); if (this.octo.hit(p)) { this.tip(); return; } if (p[1] < 34 || p[1] > RIVER_H) return; if (this.map.fogs.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < q[2])) { this.veil(p); return; } this.cur = [p]; this.cur.was = this.drinks.map(q => q.got); this.strokes.push(this.cur); },
  move(e) { if (this.cur) for (const q of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) this.to(this.at(q)); },
  to(p) {
    const s = this.cur, l = s[s.length - 1]; p = [clamp(p[0], 0, RIVER_W), clamp(p[1], 34, RIVER_H)]; let len = Math.hypot(p[0] - l[0], p[1] - l[1]); const left = this.map.ink - this.used;
    if (len < 6 && len < left) return;
    if (len > left) { if (left < 1) { this.up(); toast('Deine Farbe zum Malen ist leer. Nimm eine Rampe zurück.'); return; } p = [lerp(l[0], p[0], left / len), lerp(l[1], p[1], left / len)]; len = left; }
    if (this.drinks.some(q => Math.abs(p[0] - q.x) < 22 && p[1] > q.top - 2 && p[1] < q.top + 80)) return;       // niemandem ins Glas malen
    if (this.map.fogs.some(q => Worlds.near(q[0], q[1], ...l, ...p) < q[2])) { this.veil(p); return; }
    const n = this.stars; s.push(p); this.used += len; this.block(...l, ...p, this.R); if (this.stars < n) { this.fell.push({ x: p[0], y: p[1], t: 0 }); Sound.tone(520, 210, .28, .16); } this.show();
  },
  veil(p) {                                               // im Nebel reißt der Strich ab
    this.puff = { x: p[0], y: p[1], t: 0 }; if (this.cur && this.cur.length > 1) this.up(); else if (this.cur) { this.strokes.pop(); this.cur = null; } Sound.tone(300, 170, .16, .1); if (!this.octo.told.fog) { this.octo.told.fog = true; this.octo.tell('Im Nebel hält kein Strich!', 3); }
  },
  up(e) {
    const s = this.cur; this.cur = null; if (!s) return; if (e && e.palm && s.length > 1) { this.erase(this.strokes.indexOf(s)); return; }      // war nur der Handballen
    if (s.length > 1) { Sound.drop(); return; }
    this.strokes.pop(); if (e && e.type === 'pointercancel') return; const [x, y] = s[0];              // nur getippt: eine Rampe an dieser Stelle verschwindet
    const i = this.strokes.findIndex(q => q.some((b, j) => { if (!j) return false; const a = q[j - 1], ux = b[0] - a[0], uy = b[1] - a[1], t = clamp(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t) < 13; }));
    if (i >= 0) this.erase(i);
  },
  /* Ist ein Strich weg, gilt wieder der Stand von davor: Was über ihn getrunken wurde, zählt nicht mehr, und auch nicht die Farbe, die noch unterwegs ist oder sich auf ihm gesammelt hat. Sonst könnte man mit einem Strich alle nacheinander füllen. */
  rewind(was) {
    let lost = false; this.stale = this.tank.time + .001; this.drinks.forEach((q, i) => { const k = Math.min(q.got, was && was[i] || 0); if (q.got - k > q.need * .06) { lost = true; q.sv += 2.4; } q.got = k; if (k < q.need) q.joy = 0; if (Prefs.calm) q.seen = k; });
    for (const s of this.strokes) if (s.was) s.was = s.was.map((v, i) => Math.min(v, was && was[i] || 0)); if (lost) { Sound.glug(.15); if (!this.octo.told.gone) { this.octo.told.gone = true; this.octo.tell('Strich weg, Bauch wieder leer!', 3); } }
  },
  erase(i) { const s = this.strokes.splice(i, 1)[0]; if (!s) return; this.cur = null; this.rewind(s.was); for (let j = 1; j < s.length; j++) this.used -= Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]); this.used = Math.max(0, this.used); if (!this.strokes.length) this.used = 0; this.lay(); this.show(); Sound.drop(); },
  undo() { if (!this.won && this.strokes.length) this.erase(this.strokes.length - 1); },
  wipe() { if (this.won || !this.strokes.length) return; const s = this.strokes[0].was; this.strokes = []; this.cur = null; this.used = 0; this.rewind(s); this.lay(); this.show(); Sound.drop(); },

  /* ---- Ablauf ---- */
  step() {
    if (Prefs.calm && !this.strokes.length && this.time > 1) { this.octo.talk = Math.max(0, this.octo.talk - DT); return; }
    this.time += DT; const t = this.tank;
    for (const p of this.pipes) for (p.due += this.FLOW * DT; p.due >= 1; p.due--) for (let i = -1; i < 2; i++) if (!t.full) t.add(p.x + i * 4.1, 29 + (p.due - 1) * 4 + (i ? 0 : 2), 0, 290, p.p);      // Reihe für Reihe, so fällt der Strahl glatt
    this.forces(t); const f = Touch.finger; t.finger = f && !this.cur && Touch.kind === 'mouse' ? { x: (f.x - this.ox) / this.k, y: (f.y - this.oy) / this.k, vx: f.vx / this.k, vy: f.vy / this.k, r: 17 } : null;
    t.step(DT, 0, 900, .09); const soaks = this.map.soaks;
    for (let i = t.n - 1; i >= 0; i--) {
      if (soaks.length && soaks.some((q, j) => Worlds.near(t.x[i], t.y[i], ...q) < 12 && this.soak(j, i))) { t.drop(i); continue; }
      if (t.y[i] > RIVER_H - 5 || this.lost(i) && Math.random() < DT * 7) { t.drop(i); continue; }      // unten hinaus, oder ein einzelner verirrter Tropfen
      for (const q of this.drinks) if (Math.abs(t.x[i] - q.x) < 21 && t.y[i] > q.top + 9 && t.y[i] < q.top + 74) { if (t.age[i] > this.stale && this.strokes.length) this.drink(q, i); t.drop(i); break; }
    }
    for (const q of this.drinks) { q.step(DT); q.awake = 0; q.sip = Math.max(0, q.sip - DT); q.yuck = Math.max(0, q.yuck - DT); q.shut = clamp(q.shut + (q.got >= q.need ? DT * 3 : -DT * 6), 0, 1); q.seen = Math.max(q.got, q.seen - q.need * 2.2 * DT); }
    for (const e of this.fell) e.t += DT; if (this.fell.length) this.fell = this.fell.filter(e => e.t < 1);
    this.octo.live(DT);
    if (!this.won && this.time > 1 && this.drinks.every(q => q.got >= q.need)) this.win();
  },
  soak(j, i) { const q = this.wet[j] || (this.wet[j] = { c: [210, 190, 235], k: 0 }), t = this.tank, o = [0, 0, 0]; if (Math.random() < .1) { paintRgb(t.r[i], t.ye[i], t.b[i], Math.max(t.r[i], t.ye[i], t.b[i]), o); for (let e = 0; e < 3; e++) q.c[e] += (o[e] - q.c[e]) * .08; } q.k = Math.min(1, q.k + .05); return true; },      // der Schwamm nimmt die Farbe an
  lost(i) {                                               // ganz allein unterwegs, ringsum nichts?
    const t = this.tank, W = t.W, c = clamp((t.y[i] - t.gy0) / t.C | 0, 1, t.H - 2) * W + clamp((t.x[i] - t.gx0) / t.C | 0, 1, W - 2), d = t.den; if (d[c] > 1.05) return false; let n = 0; for (let j = -W; j <= W; j += W) n += d[c + j - 1] + d[c + j] + d[c + j + 1]; return n < 1.7;
  },
  forces(t) {                                             // Wind, Magnete, Trampoline und Sternentore
    const m = this.map; if (!m.fans.length && !m.jumps.length && !m.gates.length && !m.pulls.length) return; const o = [0, 0];
    for (let i = 0; i < t.n; i++) {
      const x = t.x[i], y = t.y[i];
      for (const f of m.fans) t.vx[i] += Worlds.wind(f, x, y) * DT;
      for (const g of m.pulls) if (Worlds.tug(g, x, y, o)) { t.vx[i] += o[0] * DT; t.vy[i] += o[1] * DT; }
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
    else { q.got = Math.max(0, q.got - 1); if (!q.yuck) { q.sv += 3; if (this.time - (q.said || -9) > 3) { q.said = this.time; Sound.bad(); this.octo.yuck(); } } q.yuck = .6; q.bad = [this.tank.r[i], this.tank.ye[i], this.tank.b[i]]; }
  },
  get spare() { const m = this.map, u = this.used, [a, b] = u <= m.three ? [0, m.three] : u <= m.two ? [m.three, m.two] : [m.two, m.ink]; return clamp((b - u) / (b - a || 1), 0, 1); },      // wie viel vom jetzigen Stern noch übrig ist
  get stars() { const n = this.used <= this.map.three ? 3 : this.used <= this.map.two ? 2 : 1; return this.tips > 1 ? Math.min(2, n) : n; },
  win() {
    this.won = true; this.octo.tell('Alle satt, juhu!', 4); this.octo.joy = 6; const n = this.stars, d = this.data, old = d.stars[this.level] || 0, fresh = this.level % Worlds.SIZE === 0 && !old, coins = old ? Math.max(0, n - old) * 10 : 20 + 10 * n + (fresh ? 50 : 0);
    d.stars[this.level] = Math.max(old, n); d.max = Math.max(d.max, Math.min(this.level + 1, this.MOST)); if (coins) Wallet.earn(coins); else Store.flush();
    this.timer = setTimeout(() => {
      if (Screens.seen !== 'river') return;
      const text = fresh ? 'Welt geschafft! Als Nächstes: ' + Worlds.realm(Worlds.of(this.level) + 1).name + '.' : n === 3 ? 'Alle sind satt, und du hast wenig gemalt.' : this.tips > 1 && this.used <= this.map.three ? 'Alle sind satt. Drei Sterne gibt es mit höchstens einem Tipp.' : 'Alle sind satt. Mit weniger Rampen gibt es mehr Sterne.'; Finish.show(this, { title: 'Alle sind satt!', stars: n, text, coins, next: fresh ? 'Zur neuen Welt' : 'Nächstes Level' });
    }, 900);
  },
  next() { this.start(this.level + 1); },
  tip() {                                                 // zeigt die Rampen der Lösung, bei jedem Tippen eine mehr; die erste ist frei, danach sind höchstens zwei Sterne drin
    if (this.won) return; const n = this.map.way.length; if (this.tips >= n) { this.octo.tell('Mehr Rampen braucht es nicht!', 3); return; } this.tips++; this.octo.point(this.map.way[this.tips - 1][0]); this.octo.tell(this.tips === 2 ? 'Und hier entlang! Jetzt sind noch zwei Sterne drin.' : this.tips > 1 ? 'Und hier entlang!' : 'Mal hier entlang!', this.tips === 2 ? 6 : 4); Sound.pick(); this.show();
  },
  again() { this.start(this.level); },
  world(w) { return Worlds.realm(w); },
  show() {
    const m = this.map; $('rvName').textContent = this.level + '. ' + m.name; $('rvSay').textContent = m.say; $('rvSay').dataset.long = m.say.length > 42;
    const n = this.stars, k = this.spare, pct = Math.ceil(k * 100); Stars.row($('rvBar'), [n > 1 ? 1 : Math.max(.22, k), n > 2 ? 1 : n > 1 ? Math.max(.22, k) : 0, n > 2 ? Math.max(.22, k) : 0], n > 1 ? 'Bis du einen verlierst, darfst du noch ' + pct + ' Prozent malen.' : 'Übrige Farbe zum Malen: ' + pct + ' Prozent.');
    $('rvLeft').textContent = 'Noch ' + pct + ' %' + (view.cw < 460 || view.ch < 480 ? n > 1 ? '' : ', letzter Stern' : ' für ' + (n > 1 ? n + ' Sterne' : 'den letzten Stern')); $('rvLeft').dataset.low = String(k < .3);
    $('rvUndo').disabled = $('rvWipe').disabled = !this.strokes.length;
    $('rvTip').disabled = this.tips >= m.way.length;
  },

  /* ---- Bild ---- */
  tube(c, pts, r, a, b) {                                 // glänzende Röhre entlang einer Linie
    const line = dy => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1] + dy) : c.moveTo(p[0], p[1] + dy)); };
    line(0); c.lineWidth = r * 2; c.strokeStyle = a; c.stroke(); line(.9); c.lineWidth = r * 2 - 2.4; c.strokeStyle = b; c.stroke(); line(-1.5); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
  },
  figure(c, q) {                                          // ein Klecks mit offenem Mund; der Bauch füllt sich, satt macht er den Mund zu
    const k = Math.min(1, Math.max(q.got, q.seen) / q.need), h = 74, e = q.shut * q.shut * (3 - 2 * q.shut), rgb = q.rgb.join(), col = 'rgb(' + rgb + ')', lip = 23 * (1 - e), t = 1 - 15 * e, glad = q.joy > 0 || e === 1;
    const body = () => { c.beginPath(); c.moveTo(-lip, t); c.bezierCurveTo(-27 + 20 * e, 14 - 6 * e, -31, 26 - 8 * e, -30, 46); c.bezierCurveTo(-29, 67, -17, h + 1, 0, h + 1); c.bezierCurveTo(17, h + 1, 29, 67, 30, 46); c.bezierCurveTo(31, 26 - 8 * e, 27 - 20 * e, 14 - 6 * e, lip, t); if (e < 1) c.ellipse(0, t, lip, 4.5 * (1 - e), 0, 0, Math.PI); c.closePath(); };
    c.save(); c.translate(q.x, q.top + h - q.lift); const w = (1 + q.s * .5) * (1 + .015 * Math.sin(q.time * 3)), g = 1 + .09 * k; c.scale(w * g, g / w); c.rotate(q.yuck ? Math.sin(q.time * 40) * .05 : q.joy > 0 ? Math.sin(q.time * 7) * .06 : 0); c.translate(0, -h); c.lineCap = c.lineJoin = 'round';
    c.fillStyle = 'rgba(' + q.rgb.map(v => Math.round(v * .6)).join() + ',1)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 11, h + 1, 8, 4.5, 0, 0, 7); c.fill(); }      // Füße
    body(); c.fillStyle = 'rgb(' + q.rgb.map(v => Math.round(lerp(v, 255, .5) * .86)).join() + ')'; c.fill(); c.save(); body(); c.clip();
    if (k > 0) { const y = h + 1 - (h - 2 + 18 * e) * k; c.fillStyle = col; c.beginPath(); c.moveTo(-36, h + 4); for (let i = 0; i <= 12; i++) c.lineTo(-36 + i * 6, y + Math.sin(i * .9 + q.time * 5) * (1 + q.sip * 7) * (1 - e)); c.lineTo(36, h + 4); c.fill(); if (k < 1) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-36, y - 1, 72, 2); } }
    const z = c.createRadialGradient(-11, 20, 2, 0, 38, 46); z.addColorStop(0, 'rgba(255,255,255,.5)'); z.addColorStop(.4, 'rgba(255,255,255,.04)'); z.addColorStop(1, 'rgba(20,4,50,.32)'); c.fillStyle = z; c.fillRect(-36, -20, 72, h + 26); c.restore();
    body(); c.lineWidth = 1.8; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
    if (e < 1) {                                          // der Mund: innen dunkel, mit Zunge, beim Trinken weiter offen
      const m = (4.5 + Math.min(1, q.sip * 5) * (1.6 + Math.sin(q.time * 24))) * (1 - e); c.beginPath(); c.ellipse(0, t, lip, m, 0, 0, 7); c.fillStyle = '#35104f'; c.fill(); c.save(); c.clip(); c.fillStyle = q.yuck ? '#ff9ac0' : '#ff6b9d'; c.beginPath(); c.ellipse(0, t + m * .9, lip * .6, m * .75, 0, 0, 7); c.fill(); c.restore(); c.beginPath(); c.ellipse(0, t, lip, m, 0, 0, 7); c.lineWidth = 3.4; c.strokeStyle = 'rgb(' + q.rgb.map(v => Math.round(lerp(v, 255, .42))).join() + ')'; c.stroke();
    }
    const lx = q.look[0] * 3, ly = (q.look[1] - (e ? 0 : .35)) * 3; for (const s of [-1, 1]) {
      const x = s * 11, y = 31; c.strokeStyle = '#1c0f3e'; c.fillStyle = 'rgba(255,90,140,.4)'; c.beginPath(); c.ellipse(s * 20, 44, 4.6, 3, 0, 0, 7); c.fill();
      if (q.yuck) { c.lineWidth = 2.6; c.beginPath(); c.moveTo(x + s * 5, y - 5); c.lineTo(x - s * 4, y); c.lineTo(x + s * 5, y + 5); c.stroke(); continue; }
      if (glad && q.joy > 0) { c.lineWidth = 2.8; c.beginPath(); c.arc(x, y + 3, 5.4, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); continue; }
      if (q.blink < 0) { c.lineWidth = 2.4; c.beginPath(); c.arc(x, y - 1, 5, .3, Math.PI - .3); c.stroke(); continue; }
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, 7.8, 9.2, 0, 0, 7); c.fill(); c.fillStyle = '#1c0f3e'; c.beginPath(); c.arc(x + lx, y + ly, 4.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + lx - 1.5, y + ly - 1.8, 1.6, 0, 7); c.fill();
    }
    if (e > .5) { c.fillStyle = '#1c0f3e'; c.beginPath(); c.arc(0, 45, q.joy > 0 ? 7 : 4.5, 0, Math.PI); c.fill(); }
    c.restore();
    if (k < 1) {                                          // Wunsch als Blase darüber
      const w = q.wish; c.save(); c.translate(q.x + w.x, q.top + w.y + Math.sin(q.time * 2) * 2); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); const d = -w.s; c.beginPath(); c.arc(d * 18, 13, 3.4, 0, 7); c.fill(); c.beginPath(); c.arc(d * 23, 19, 2, 0, 7); c.fill();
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
  magnets(c) {                                            // Hufeisen mit Feldlinien, die zur Mitte laufen
    const T = this.time; for (const [x, y, R] of this.map.pulls) {
      for (let i = 0; i < 3; i++) { const k = 1 - (T * .55 + i / 3) % 1; c.lineWidth = 1.8; c.strokeStyle = 'rgba(255,150,170,' + (.42 * Math.sin(k * Math.PI)).toFixed(2) + ')'; c.beginPath(); c.arc(x, y, 12 + k * (R - 14), 0, 7); c.stroke(); }
      c.save(); c.translate(x, y); c.rotate(Math.sin(T * 2.3) * .16); c.lineCap = 'butt'; c.lineWidth = 7.5; c.strokeStyle = '#2a1450'; c.beginPath(); c.moveTo(-7.5, -11.5); c.lineTo(-7.5, 1); c.arc(0, 1, 7.5, Math.PI, 0, true); c.lineTo(7.5, -11.5); c.lineWidth = 10; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#ff3b57'; c.stroke();
      c.fillStyle = '#eef1ff'; for (const e of [-7.5, 7.5]) c.fillRect(e - 3.5, -11.5, 7, 5.5); c.lineWidth = 1.6; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(0, 1, 9.3, Math.PI * .98, Math.PI * .62, true); c.stroke(); c.restore();
    }
  },
  sponges(c) {                                            // löchrig und weich, mit der Farbe, die sie getrunken haben
    this.map.soaks.forEach((q, j) => {
      const e = this.wet[j] || { c: [210, 190, 235], k: 0 }, l = Math.hypot(q[2] - q[0], q[3] - q[1]), a = Math.atan2(q[3] - q[1], q[2] - q[0]), rgb = e.c.map((v, i) => Math.round(lerp([246, 206, 120][i], v, e.k * .75))); e.k = Math.max(0, e.k - .004); c.save(); c.translate(q[0], q[1]); c.rotate(a);
      const w = 9.5 + e.k * 1.5 + Math.sin(this.time * 6 + j) * e.k * .6; c.beginPath(); c.roundRect(-9, -w, l + 18, w * 2, 8); c.fillStyle = 'rgb(' + rgb.join() + ')'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgb(' + rgb.map(v => Math.round(v * .62)).join() + ')'; c.stroke();
      c.fillStyle = 'rgba(60,28,20,.34)'; for (let i = 0, x = -3; x < l + 5; x += 6.5, i++) { const y = Math.sin(i * 2.4 + j) * 5; c.beginPath(); c.ellipse(x, y, 1.5 + (i % 3) * .7, 1.3 + (i % 2) * .8, 0, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.roundRect(-4, -w + 2.4, l * .6 + 4, 2.2, 1); c.fill(); c.restore();
    });
  },
  fog(c) {                                                // eine weiche Wolke; wer hineinmalt, wirbelt sie auf
    const T = this.time, p = this.puff; if (p && (p.t += .016) > 1) this.puff = null;
    for (const [x, y, R] of this.map.fogs) {
      for (let i = 0; i < 9; i++) { const a = i * .698 + T * .16, z = i ? R * .56 : 0, u = x + Math.cos(a) * z, v = y + Math.sin(a) * z * .92, e = R * (i ? .5 + .05 * Math.sin(T * 1.3 + i * 2) : .62), g = c.createRadialGradient(u, v, 0, u, v, e); g.addColorStop(0, 'rgba(226,236,255,.4)'); g.addColorStop(.6, 'rgba(206,218,255,.24)'); g.addColorStop(1, 'rgba(200,214,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(u, v, e, 0, 7); c.fill(); }
      c.setLineDash([2, 7]); c.lineDashOffset = -T * 6; c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,' + (p && Math.hypot(p.x - x, p.y - y) < R + 14 ? .95 - p.t * .5 : .42).toFixed(2) + ')'; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.setLineDash([]);
    }
  },
  scene(c) {
    const t = this.tank; c.save(); c.lineCap = c.lineJoin = 'round';
    for (const q of this.map.walls) this.tube(c, [[q[0], q[1]], [q[2], q[3]]], 6, '#39306f', '#6257a8');
    this.sponges(c); this.gear(c); this.magnets(c);
    t.show(c, 1, { shade: 0, gx: 0, gy: 1, fine: 2, cut: 1.25, soft: 1 }, null);
    this.fog(c); this.ramps(c);
    if (this.tips && !this.won) { c.setLineDash([2, 12]); c.lineWidth = 6; c.strokeStyle = 'rgba(255,225,120,' + (.6 + .25 * Math.sin(this.time * 5)).toFixed(2) + ')'; for (const v of this.map.way.slice(0, this.tips)) { c.beginPath(); v.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } c.setLineDash([]); }
    this.taps(c, this.pipes);
    this.octo.paint(c); for (const q of this.drinks) this.figure(c, q); this.octo.bubble(c); this.gauge(c);
    c.restore();
  },
  INKS: [['#f4f0ff', '#a99be0'], ['#ffeeb0', '#e2a63a'], ['#ffc2c8', '#d9546b']],
  ramps(c) {                                              // was einen Stern gekostet hat, ist gelb, was den zweiten gekostet hat, rot
    const m = this.map, ends = [m.three, m.two, 1e9]; let u = 0, z = 0;
    for (const s of this.strokes) {
      let part = [s[0]]; const put = () => { if (part.length > 1) this.tube(c, part, this.R, ...this.INKS[z]); };
      for (let i = 1; i < s.length; i++) {
        let a = s[i - 1], l = Math.hypot(s[i][0] - a[0], s[i][1] - a[1]); while (u + l > ends[z] + .01) { const k = clamp((ends[z] - u) / l, 0, 1), q = [lerp(a[0], s[i][0], k), lerp(a[1], s[i][1], k)]; part.push(q); put(); part = [q]; l -= ends[z] - u; u = ends[z++]; a = q; }
        u += l; part.push(s[i]);
      }
      put();
    }
  },
  star(c, x, y, r) { Stars.shape(c, x, y, r); },
  gauge(c) {                                              // beim Malen stehen die drei Sterne über dem Finger, der vorderste läuft aus
    const s = 1 / this.k, n = this.stars, l = this.cur;
    for (const e of this.fell) { const y = e.y - 50 * s + (e.t * e.t * 260 - e.t * 90) * s; c.save(); c.globalAlpha = clamp(1.6 - e.t * 1.6, 0, 1); c.fillStyle = '#ffe58a'; for (let i = 0; i < 7; i++) { const a = i * .9 + e.x; c.beginPath(); c.arc(e.x + Math.cos(a) * e.t * 58 * s, e.y - 50 * s + (Math.sin(a) * e.t * 58 + e.t * e.t * 60) * s, 3.4 * (1 - e.t) * s, 0, 7); c.fill(); } c.translate(e.x + e.t * 22 * s, y); c.rotate(e.t * 5); Stars.draw(c, 0, 0, 17 * s); c.restore(); }
    if (!l || l.length < 2) return; const p = l[l.length - 1], W = 104 * s, H = 38 * s, up = this.oy + p[1] * this.k > 150, x = clamp(p[0], (8 - this.ox) * s + W / 2, (view.cw - this.ox - 8) * s - W / 2), y = p[1] + (up ? -60 : 54) * s, low = this.spare < .3;
    c.save(); c.fillStyle = 'rgba(24,10,58,.88)'; c.strokeStyle = low ? '#ff7a8c' : 'rgba(255,255,255,.35)'; c.lineWidth = 1.6 * s; c.beginPath(); c.roundRect(x - W / 2, y - H / 2, W, H, 19 * s); c.fill(); c.stroke(); c.restore();
    for (let i = 0; i < 3; i++) Stars.draw(c, x + (i - 1) * 30 * s, y + (low && i === n - 1 ? Math.sin(this.time * 24) * 1.4 * s : 0) + s, 13.5 * s, i < n - 1 ? 1 : i < n ? Math.max(.04, this.spare) : 0, this.time);
  },
  taps(c, pipes) {                                        // Querrohr und Rohre mit farbigem Ring
    if (!pipes.length) return; const h = c.createLinearGradient(0, -13, 0, 5); h.addColorStop(0, '#4b5178'); h.addColorStop(.35, '#dfe4ff'); h.addColorStop(1, '#3c4166'); c.fillStyle = h; const from = Math.min(...pipes.map(p => p.x)) - 22, to = Math.max(...pipes.map(p => p.x)) + 22; c.beginPath(); c.roundRect(from, -13, to - from, 18, 9); c.fill();
    for (const p of pipes) {
      const g = c.createLinearGradient(p.x - 12, 0, p.x + 12, 0); g.addColorStop(0, '#4b5178'); g.addColorStop(.35, '#dfe4ff'); g.addColorStop(1, '#3c4166'); c.fillStyle = g; c.fillRect(p.x - 10, 2, 20, 24); c.fillRect(p.x - 13, 22, 26, 11); c.fillStyle = p.hex; c.fillRect(p.x - 10, 12, 20, 7);
    }
  },
  sky(c, hue) {                                           // jede Welt hat ihr eigenes Licht
    const sky = c.createLinearGradient(0, 0, 0, view.ch); sky.addColorStop(0, 'hsl(' + hue + ' 56% 27%)'); sky.addColorStop(1, 'hsl(' + (hue + 24) + ' 62% 11%)'); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); c.globalAlpha = .62; c.fillStyle = sky; c.fillRect(0, 0, view.cw, view.ch); c.globalAlpha = 1;
  },
  draw(c) {
    if (Screens.seen !== 'river' || !this.tank.cap) return;
    this.sky(c, Worlds.realm(Worlds.of(this.level)).hue);
    const d = view.dpr * this.k; c.setTransform(d, 0, 0, d, Math.round(this.ox * view.dpr), Math.round(this.oy * view.dpr)); this.scene(c); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }
};

/* Der Oktopus wohnt am unteren Rand in einem Brunnen, nimmt die Farbe an, die an ihm vorbeiläuft, und gibt Tipps.
   Er rechnet in einer eigenen kleinen Welt, die um SIDE verschoben ist, weil er auf breiten Bildschirmen neben dem Spielfeld sitzt. */
const SIDE = 400;
class Guide extends Octo {
  constructor(game) {
    const edge = RIVER_H - 12, den = { w: RIVER_W + SIDE * 2, h: RIVER_H + 60, edge, seat: null, held: null, grip: null, jets: [], list: [], deep: true, touch: { on: false, x: 0, y: 0, vx: 0, vy: 0, still: 9 } }; super(den); this.game = game; this.text = ''; this.talk = 0; this.home0 = 180; this.goal = null; this.idle = 0; this.told = {};
    den.water = { n: 1, x: [0], y: [edge], surface: () => edge, at: (x, y) => y > edge ? 1 : 0, add1() {} };
    den.near = () => { const q = game.drinks.find(q => q.got < q.need); return q ? { x: q.x + SIDE, y: q.top } : null; };
    den.taste = (x, y, R) => { const t = game.tank; let n = 0, a = 0, e = 0, d = 0; for (let i = 0; i < t.n; i++) if (Math.abs(t.x[i] + SIDE - x) < R && Math.abs(t.y[i] - edge) < R) { a += t.r[i]; e += t.ye[i]; d += t.b[i]; n++; } return n > 3 ? [a / n, e / n, d / n] : null; };
  }
  settle() {                                              // neben dem Feld, wenn dort Platz ist, sonst in der größten Lücke zwischen den Klecksen
    const G = this.game; if (G.ox / G.k > 96) { this.home0 = -52; this.r = 24; } else { let a = 0, best = [0, 180]; for (const x of [...G.drinks.map(q => q.x).sort((p, q) => p - q), RIVER_W + 30]) { const from = a ? a + 30 : 0, to = x - 30; if (to - from > best[0]) best = [to - from, (from + to) / 2]; a = x; } this.home0 = best[1]; this.r = clamp(best[0] * .3, 15, 24); }
    this.den.water.x[0] = this.home0 + SIDE; if (this.home) { this.x = this.gx = this.home0 + SIDE; this.y = this.den.edge; this.limp(); }
  }
  begin() { this.leave(); this.p = this.p || paintOf('#9b5cff'); const r = this.r; this.enter(); this.r = r; this.vx = this.vy = 0; this.text = ''; this.talk = this.idle = 0; this.told = {}; this.goal = null; this.act = 'peek'; this.left = 3; this.settle(); this.tone(); }
  limp() { for (const a of this.arms) a.pts = a.pts.map((_, k) => { const x = this.x + a.side * this.r * (.74 + k * .1), y = this.y + this.r * (.5 + k * .3); return [x, y, x, y]; }); this.work(0); for (let i = 0; i < 40; i++) this.swimArms(1 / 60, this.den.edge); }
  tell(text, time) { if (!this.home) return; this.text = text; this.talk = time; this.act = 'up'; this.left = time; this.idle = 0; }
  point(p) { this.goal = [p[0] + SIDE, p[1]]; }
  yuck() { if (this.told.yuck) return; this.told.yuck = true; this.tell('Iih, falsche Farbe!', 2.6); this.fear = .8; }
  hit(p) { return this.home && Math.hypot(p[0] + SIDE - this.x, p[1] - this.y + this.r * .3) < Math.max(26, this.r * 1.4); }
  fright() { this.fear = 1; }
  choose() { this.act = this.talk > 0 || Math.random() < .4 ? 'up' : 'peek'; this.left = rand(2.5, 5); this.gx = this.home0 + SIDE + rand(-5, 5); }
  tick(dt) {
    const G = this.game, t = this.den.touch; Object.assign(t, { on: Touch.on, still: Touch.still, x: (Touch.x - G.ox) / G.k + SIDE, y: (Touch.y - G.oy) / G.k, vx: 0, vy: 0 });
    if ((this.talk -= dt) <= 0) { this.talk = 0; this.goal = null; } this.idle = G.cur || G.won ? 0 : this.idle + dt; if (this.idle > 16 && !this.told.help && !G.tips && G.level > 1 && !G.drinks.some(q => q.sip)) { this.told.help = true; this.tell('Tipp mich an, ich helfe dir!', 5); }
    super.tick(dt);
  }
  work() {                                                // zwei Arme halten sich am Rand fest; beim Reden winkt oder zeigt einer
    const A = this.arms, r = this.r, e = this.den.edge; for (const a of A) a.goal = null; this.movers = []; const n = this.LEGS - 2; A[1].goal = [this.x - r * 1.35, e + 1]; A[n].goal = [this.x + r * 1.35, e + 1]; if (!this.talk) return;
    if (this.goal) { const dx = this.goal[0] - this.x, dy = this.goal[1] - this.y, l = Math.hypot(dx, dy) || 1, R = Math.min(l, r * 2.2); A[dx < 0 ? 1 : n].goal = [this.x + dx / l * R, this.y + dy / l * R]; } else A[n].goal = [this.x + r * 1.7 + Math.sin(this.time * 9) * 5, this.y - r * 1.5];
  }
  paint(c) {                                              // Brunnen hinten, Oktopus, Brunnen vorne
    if (!this.home) return; const x = this.home0, r = this.r, y = this.den.edge, R = r * 1.62; c.beginPath(); c.ellipse(x, y, R, 7, 0, 0, 7); c.fillStyle = '#170a38'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#6257a8'; c.stroke();
    c.save(); c.beginPath(); c.moveTo(x - R * 3, y - 400); c.lineTo(x + R * 3, y - 400); c.lineTo(x + R * 3, y + 3); c.lineTo(x + R, y); c.ellipse(x, y, R, 7, 0, 0, Math.PI); c.lineTo(x - R * 3, y + 3); c.closePath(); c.clip(); c.translate(-SIDE, 0); this.show(c); c.restore();
    c.beginPath(); c.moveTo(x - R, y); c.ellipse(x, y, R, 7, 0, Math.PI, 0, true); c.lineTo(x + R * .84, y + 17); c.quadraticCurveTo(x, y + 27, x - R * .84, y + 17); c.closePath(); const g = c.createLinearGradient(x - R, 0, x + R, 0); g.addColorStop(0, '#4b4190'); g.addColorStop(.3, '#8f82dc'); g.addColorStop(1, '#39306f'); c.fillStyle = g; c.fill();
    c.beginPath(); c.ellipse(x, y, R, 7, 0, 0, Math.PI); c.lineWidth = 4.5; c.strokeStyle = '#b3a8f2'; c.stroke();
  }
  bubble(c) {                                             // die Schrift bleibt lesbar, egal wie klein das Feld ist
    if (!this.home || !this.talk || !this.text) return; const G = this.game, s = 1 / G.k, x = this.home0, y = this.den.edge - this.r * 1.75, k = Math.min(1, this.talk * 5); c.save(); c.font = '800 ' + (14.5 * s).toFixed(2) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = this.text.length * 8.1 * s + 26 * s, h = 34 * s, from = 8 * s - G.ox * s, to = (view.cw - G.ox - 8) * s, cx = clamp(x, from + w / 2, Math.max(from + w / 2, to - w / 2));
    let b = y - 9 * s; for (const q of G.drinks) if (q.got < q.need && Math.abs(q.x + (q.x > RIVER_W / 2 ? -44 : 44) - cx) < w / 2 + 20 || Math.abs(q.x - cx) < w / 2 + 30) b = Math.min(b, q.top - 30);      // nie über einem Wunsch
    c.globalAlpha = k; c.fillStyle = 'rgba(255,255,255,.97)'; c.beginPath(); c.roundRect(cx - w / 2, b - h, w, h, 13 * s); c.fill(); for (let i = 0; i < 3; i++) { const e = (i + .6) / 3; c.beginPath(); c.arc(lerp(cx, x, .3 + e * .7), lerp(b, y, e), (6 - i * 1.4) * s, 0, 7); c.fill(); } c.fillStyle = '#24134f'; c.fillText(this.text, cx, b - h / 2 + s * .5); c.restore();
  }
}
River.octo = new Guide(River);

/* Siegesfenster und Levelkarte, für den Farbfluss */
const Finish = {
  game: null,
  show(game, q) {
    this.game = game; const n = q.stars; $('rvTitle').textContent = q.title; Stars.big($('rvStars'), n); $('rvText').textContent = q.text; $('rvCoins').textContent = q.coins ? '+' + q.coins : '';
    $('rvNext').hidden = !q.next; $('rvNext').textContent = q.next; $('rvAgain').classList.toggle('main', !q.next); $('vRiver').classList.add('on'); $(q.next ? 'rvNext' : 'rvAgain').focus({ preventScroll: true }); if (n) { Sound.win(); burstConfetti(); }
  },
  press(k) { if (!$('vRiver').classList.contains('on')) return; $('vRiver').classList.remove('on'); this.game[k](); }
};
const Atlas = {                                          // zehn Level je Welt, und danach kommt immer noch eine
  game: null, page: 0,
  of(n) { return Math.floor((n - 1) / 10); },
  show(game, page) {
    if (game) this.game = game; const G = this.game, n = 10, d = G.data; this.page = clamp(page === undefined ? this.of(G.level) : page, 0, this.of(d.max) + 1); const w = this.page, q = G.world(w), first = w * n + 1; let sum = 0;
    for (let i = 0; i < n; i++) { const l = first + i, b = $('rvLv' + (i + 1)), s = d.stars[l] || 0; sum += s; b.disabled = l > d.max; b.textContent = l.toLocaleString('de-DE'); if (l <= d.max) { const t = document.createElement('span'); t.className = 'tri'; t.dataset.n = String(s); b.append(t); } b.dataset.stars = String(s); b.setAttribute('aria-current', String(l === G.level)); b.setAttribute('aria-label', 'Level ' + l + (s ? ', ' + s + ' von 3 Sternen' : l > d.max ? ', gesperrt' : '')); b.onclick = () => { if (l <= G.data.max) { $('vMap').classList.remove('on'); G.start(l); } }; }
    $('rvWorld').textContent = q.name; $('rvWorld').style.color = 'hsl(' + q.hue + ' 100% 84%)'; $('rvSum').textContent = first > d.max ? 'Noch verschlossen. Schaff erst Level ' + (first - 1).toLocaleString('de-DE') + '.' : sum + ' von ' + 3 * n + ' Sternen'; $('rvPrev').disabled = w === 0; $('rvMore').disabled = w > this.of(d.max); $('vMap').classList.add('on');
  }
};
