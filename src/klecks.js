/* =====================================================================
   KLECKS  –  das Spiel mit den Klecksen
   Aus Rohren rutschen Kleckse. Berühren sie sich, verschmelzen sie. Man
   zieht sie mit dem Finger zusammen, bis einer groß genug ist und die
   Wunschfarbe hat, und tippt ihn an: Er platzt. Je größer und reiner,
   desto mehr Punkte. Der Riese zittert, dann ist der beste Moment. Wer zu
   lange wartet, bekommt nur die Hälfte. Was man nicht braucht, frisst der
   Oktopus im Wasser.
   Jedes Level entsteht aus seiner Lösung: Für jeden Wunsch rutschen genau
   die passenden Kleckse herunter, dazu ein paar überzählige und Störer.
   ===================================================================== */
const WISHES = [
  [['gelb'], ['blau'], ['rot'], ['blau', 'gelb'], ['gelb', 'rot'], ['blau', 'rot']],
  [['blau', 'gelb', 'gelb'], ['blau', 'blau', 'gelb'], ['gelb', 'gelb', 'rot'], ['gelb', 'rot', 'rot'], ['blau', 'blau', 'rot'], ['blau', 'rot', 'rot']],
  [['rot', 'weiß'], ['blau', 'weiß'], ['gelb', 'weiß']]
];
const FIRST = [                                           // die ersten Level von Hand: Wünsche, Störer, Text
  { wishes: [['gelb']], extra: [], twice: true, say: '' },
  { wishes: [['blau', 'gelb']], extra: [], say: 'Blau und Gelb ergeben Grün. Nimm von beiden gleich viel.' },
  { wishes: [['gelb', 'rot']], extra: ['blau', 'blau'], say: 'Blau stört hier. Wirf es ins Wasser, der Oktopus freut sich.' },
  { wishes: [['blau', 'rot'], ['gelb']], extra: ['gelb'], say: 'Zwei Wünsche hintereinander. Der nächste steht oben rechts.' },
  { wishes: [['blau', 'gelb'], ['gelb', 'rot'], ['blau', 'rot']], extra: ['rot', 'blau'], say: 'Grün, Orange, Lila. Teil dir die Farben gut ein.' }
];

const Klecks = new (class extends Flock {
  constructor() {
    super();
    Object.assign(this, { MOST: 9, nerve: 2.6, stride: 9, melts: 55, exact: true, leap: .4, push: .3, MIN: 1290, BIG: 2560, SIZE: 21, SEA: 440, level: 1, tank: new Tank(), bars: [], pipes: [], jetsOn: [], queue: [], wishes: [], at0: 0, sum: 0, hits: [], notes: [], time: 0, due: 0, wait: 0, won: false, lost: false, k: 1, ox: 0, oy: 0, page: 0, runs: 0, from: null });
    this.hand = { on: false, x: 0, y: 0, vx: 0, vy: 0, down: false, still: 1, finger: null }; new Octo(this);
  }
  get w() { return RIVER_W; }
  get h() { return RIVER_H; }
  get water() { return this.tank; }
  get walls() { return this.bars; }
  get touch() { return this.hand; }
  get most() { return Math.sqrt(this.BIG); }
  get deep() { return this.tank.level > 40; }
  get data() { return Store.data.klecks; }
  get wish() { return this.wishes[this.at0]; }
  get left() { return this.queue.length; }
  dip(x, y) { return y < this.SEA ? 0 : this.tank.at(x, y); }      // nur unten im Wasser lösen sich Kleckse auf, nicht in den Mulden

  /* ---- Level ---- */
  plan(n) {
    const R = rng(n * 6007 + 13), pick = a => a[R() * a.length | 0], first = FIRST[n - 1]; let list = [], extra = [];
    if (first) { list = first.wishes; extra = first.extra.slice(); } else {
      const pool = [...WISHES[0], ...(n >= 8 ? WISHES[1] : []), ...(n >= 13 ? WISHES[2] : [])], many = n < 8 ? 2 : 2 + (R() < .75 ? 1 : 0);
      while (list.length < many) { const q = pick(pool); if (!list.includes(q) && new Set([...list.flat(), ...q]).size <= 4) list.push(q); }
    }
    const colors = [...new Set([...list.flat(), ...extra])], spare = q => { const c = [...new Set(q)]; return c.length > 1 ? c : [c[0]]; };
    if (!first) { if (colors.length < 2) colors.push(pick(['gelb', 'blau', 'rot'].filter(c => !colors.includes(c)))); const k = Math.min(6, 1 + (n / 4 | 0)); for (let i = 0; i < k; i++) extra.push(pick(colors)); }
    const queue = [], shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    list.forEach((q, i) => { const own = [...Array(6 / q.length).fill(q).flat(), ...spare(q)]; for (let k = Math.ceil((extra.length) / (list.length - i)); k > 0; k--) own.push(extra.pop()); queue.push(...shuffle(own)); });
    const order = shuffle(first && first.twice ? [...colors, ...colors] : colors.slice()), k = order.length, side = R() < .5 ? 0 : 1, gap = 52, bw = (RIVER_W - gap) / k, x0 = side ? 0 : gap, step = n < 4 ? 0 : R() * 3 | 0, bars = [], pipes = [];
    order.forEach((c, i) => {                             // unter jedem Rohr eine Mulde, an einer Seite eine Lücke zum Wasser
      const y = 398 - (step === 1 ? (i % 2) * 40 : step === 2 ? i * 22 : 0), x = x0 + i * bw, a = Math.min(26, bw * .24); pipes.push([Math.round(x + bw / 2), c]);
      bars.push([x + 5, y - 28, x + a, y], [x + a, y, x + bw - a, y], [x + bw - a, y, x + bw - 5, y - 28]);
    });
    return { n, wishes: list.map(q => ({ mix: q, name: this.title(q), ...mixture(q) })), queue, pipes, bars, every: Math.max(1.5, 2.5 - n * .03), mood: Math.min(1.5, .5 + n * .05), leap: n < 6 ? .4 : Math.min(1, .45 + n * .02), say: first ? first.say : '' };
  }
  title(q) { return BLENDS[q.slice().sort().join('+')] || q[0][0].toUpperCase() + q[0].slice(1); }
  recipe(q) { const c = {}; q.mix.forEach(k => { c[k] = (c[k] || 0) + 1; }); const l = Object.keys(c).sort((a, b) => c[b] - c[a]); return l.length < 2 ? 'nur ' + l[0][0].toUpperCase() + l[0].slice(1) : l.map(k => (c[k] > 1 ? c[k] + ' × ' : '') + k[0].toUpperCase() + k.slice(1)).join(' + '); }

  start(n) {
    this.level = clamp(n, 1, River.MOST); const m = this.map = this.plan(this.level), t = this.tank; clearTimeout(this.timer); this.runs++; this.nerve = this.level === 1 ? 6 : 2.6;      // im ersten Level lässt er sich Zeit
    if (!t.cap) { t.fit(0, 0, RIVER_W, RIVER_H, 4.6, 2300, 2); Object.assign(t, { drag: .9, blend: .00004, vivid: .6, part: .07 }); }
    t.ground(); this.bars = m.bars.map(([ax, ay, bx, by]) => { t.block(ax, ay, bx, by, 6); return { ax, ay, bx, by, x: (ax + bx) / 2, y: (ay + by) / 2, r: 6, vx: 0, vy: 0 }; });
    this.pipes = m.pipes.map(([x, c]) => ({ x, c, hex: TINTS[c], p: paintOf(TINTS[c]) })); this.flood(92, this.pipes.map(p => p.p));
    Object.assign(this, { list: [], grip: null, splats: [], ring: null, jetsOn: [], notes: [], queue: m.queue.slice(), wishes: m.wishes, at0: 0, sum: 0, hits: [], time: 0, due: .5, wait: 0, won: false, lost: false, dry: 0, mood: m.mood, leap: m.leap, from: null });
    this.octo.leave(); this.layout(); this.show();
  }
  flood(level, ps) {                                      // ruhiges Wasser in senkrechten Streifen
    const t = this.tank, s = t.s, m = Math.min(t.cap, Math.floor(level * t.w / t.area)), row = Math.floor((t.w - s) / (s * .98)); t.n = 0; t.fresh = true; t.most = m;
    for (let i = 0; i < m; i++) { const x = s * .5 + (i % row + .5) / row * (t.w - s); t.add(x, t.h - s * .5 - Math.floor(i / row) * s * .97, 0, 0, ps[Math.min(ps.length - 1, x / t.w * ps.length | 0)]); } t.most = t.cap; this.full = m; t.tops.fill(t.h - level);
  }
  layout() {                                              // quer steht der Wunsch links neben dem Feld, hochkant darüber
    const short = view.ch < 480, top = short ? 20 : 148, h = view.ch - top - (short ? 9 : 84); this.k = Math.min(view.cw / RIVER_W, h / RIVER_H); this.ox = (view.cw - RIVER_W * this.k) / 2; this.oy = top + (h - RIVER_H * this.k) / 2;
  }

  /* ---- Ablauf ---- */
  step() {
    if ($('vRiver').classList.contains('on') || $('vMap').classList.contains('on')) return;
    this.time += DT; const t = Touch, h = this.hand, k = this.k; Object.assign(h, { on: t.on, down: t.down, still: t.still, x: (t.x - this.ox) / k, y: (t.y - this.oy) / k, vx: t.vx / k, vy: t.vy / k });
    if (!this.won && !this.lost && this.queue.length && this.list.filter(b => !b.crumb).length < this.MOST && (this.due -= DT) <= 0) { this.birth(); this.due = this.time < 4 ? 1 : this.map.every; }
    for (const q of this.jetsOn) { q.y1 = this.floor(q.x); q.step(DT); if (!this.list.some(b => b.on === q)) q.on = false; else if (q.landed && (q.due = (q.due || 0) + DT * 14) >= 1) { q.due = 0; this.tank.add1(q.x + rand(-4, 4), q.y1 - 3, rand(-70, 70), -rand(20, 90), paintOf(q.c)); } } this.jetsOn = this.jetsOn.filter(q => !q.gone);
    super.step(DT); this.fade(DT); this.octo.live(DT);
    for (const q of this.notes) { q.t += DT; q.y -= 26 * DT; } if (this.notes.length) this.notes = this.notes.filter(q => q.t < 1.5);
    if ((this.wait += DT) >= 1 / 60) { this.wait = 0; const w = this.tank; w.movers = this.movers; for (let i = 0; i < 12 && w.n > this.full; i++) { let q = Math.random() * w.n | 0; for (let m = 0; m < 5; m++) { const j = Math.random() * w.n | 0; if (w.y[j] > w.y[q]) q = j; } w.drop(q); } this.seep(); w.step(1 / 60, 1000 * Tilt.gx + Tilt.px, 1000 * Tilt.gy + Tilt.py, Math.min(.01, Tilt.shake * .008)); }
    if (!this.won && !this.lost && !this.queue.length) this.check();
  }
  seep() {                                                // was in den Mulden liegen bleibt, versickert
    const w = this.tank; for (let i = 0; i < 12 && w.n; i++) { const q = Math.random() * w.n | 0; if (w.y[q] < this.SEA - 20 && Math.abs(w.vx[q]) + Math.abs(w.vy[q]) < 60) w.drop(q); }
  }
  floor(x) {                                              // worauf ein Strahl an dieser Stelle trifft
    let y = Math.min(RIVER_H - 4, this.tank.surface(x)); for (const b of this.bars) { const t = Ledges.height(b, x); if (t !== null && t < y) y = t; } for (const b of this.list) if (b.loose && Math.abs(b.x - x) < b.R * .8 && b.y > 60) y = Math.min(y, b.y - b.R * .7); return Math.max(60, y);
  }
  birth() {
    const c = this.queue.shift(), same = this.pipes.filter(q => q.c === c), p = same[this.queue.length % same.length], q = new Stream(p.x, 33, this.floor(p.x), 8, p.hex), b = new Blob(p.x, 34, this.SIZE, p.p); q.left = 9; b.on = q; b.crumb = false; this.jetsOn.push(q); this.add(b); this.show(); return b;
  }
  check() {                                               // reicht, was noch da ist, für die übrigen Wünsche?
    const all = this.list, sum = all.reduce((a, b) => a + b.area, 0), need = (this.wishes.length - this.at0) * this.MIN, hope = all.length > 1 || all.length && this.worth(all[0]) >= 30;
    this.dry = sum >= need && hope || all.some(b => b.on || b.swell) ? 0 : this.dry + DT; if (this.dry > 1.6) this.fail();
  }

  /* ---- Platzen und Punkte ---- */
  pure(b) { const w = this.wish; return w ? clamp(1.1 - (Math.abs(b.p[0] - w.want[0]) + Math.abs(b.p[1] - w.want[1]) + Math.abs(b.p[2] - w.want[2])) * 2, 0, 1) : 0; }
  ready(b) { return b.area >= this.MIN * .98; }
  worth(b) { return this.ready(b) ? Math.round(this.pure(b) * (40 + 60 * clamp((b.area - this.MIN) / (this.BIG - this.MIN), 0, 1))) : 0; }
  boom(b) { this.pop(b, true); }                          // zu lange gewartet, er platzt von selbst
  pop(b, late) {
    const hot = !late && b.swell > 0, base = this.worth(b), points = late ? Math.round(base / 2) : base && hot ? base + 20 : base, good = !this.won && !this.lost && points >= 30, say = (t, y, big) => this.notes.push({ x: clamp(b.x, 60, RIVER_W - 60), y: b.y + y, text: t, t: 0, big });
    super.boom(b, good ? 0 : 2); if (this.won || this.lost) return;
    if (good) { this.sum += points; this.hits.push(points); this.at0++; say('+' + points, -8, true); if (hot) say('Volltreffer!', -40); else if (late) say('Zu spät!', -40); Sound.cling(); if (this.at0 >= this.wishes.length) this.win(); }
    else { say(base ? 'Zu spät!' : 'Falsche Farbe', -8); Sound.bad(); }
    this.show();
  }
  get stars() { const a = this.sum / Math.max(1, this.wishes.length); return a >= 88 ? 3 : a >= 62 ? 2 : 1; }
  win() {
    this.won = true; this.octo.joy = 9; for (const b of this.list) b.joy = 9; const n = this.stars, d = this.data, old = d.stars[this.level] || 0, fresh = this.level % 10 === 0 && !old, coins = old ? Math.max(0, n - old) * 10 : 20 + 10 * n + (fresh ? 50 : 0), sum = this.sum;
    d.stars[this.level] = Math.max(old, n); d.max = Math.max(d.max, Math.min(this.level + 1, River.MOST)); if (coins) Wallet.earn(coins); else Store.flush();
    this.timer = setTimeout(() => { if (Screens.seen === 'klecks') Finish.show(this, { title: 'Platsch!', stars: n, text: sum + ' Punkte. ' + (n === 3 ? 'Große, reine Riesen, genau im richtigen Moment!' : 'Größer, reiner und beim Zittern antippen bringt mehr.'), coins, next: 'Nächstes Level' }); }, 1500);
  }
  fail() { this.lost = true; this.timer = setTimeout(() => { if (Screens.seen === 'klecks') Finish.show(this, { title: 'Keine Kleckse mehr', stars: 0, text: 'Für „' + this.wish.name + '“ hat es nicht gereicht. Versuch es gleich noch einmal!', coins: 0, next: '' }); }, 500); }
  next() { this.start(this.level + 1); }
  again() { this.start(this.level); }
  world(w) { const q = ['Tropfental', 'Blubberbucht', 'Klecksheim', 'Glibbergrund', 'Schmatzwald', 'Quatschquelle', 'Wabbelwiese', 'Prustpfuhl']; return { name: q[w % q.length] + (w >= q.length ? ' ' + (1 + (w / q.length | 0)) : ''), hue: (250 + w * 47) % 360 }; }

  /* ---- Finger ---- */
  spot(e) { return [(e.clientX - this.ox) / this.k, (e.clientY - this.oy) / this.k]; }
  down(e) {
    const [x, y] = this.spot(e), b = this.at(x, y); this.from = [x, y, Touch.now()];
    if (b) { this.grip = b; b.awake = 0; Sound.pick(); } else if (this.octo.over(x, y)) this.octo.poke();
  }
  up(e) {
    const f = this.from, b = this.grip; this.from = null; this.grip = null; if (!f || !b) return; const [x, y] = this.spot(e);
    if (Math.hypot(x - f[0], y - f[1]) < 10 && Touch.now() - f[2] < 350) { if (this.ready(b)) this.pop(b); else { b.joy = 1; b.hop(200); Sound.glug(.8); } }
  }
  show() {
    const w = this.wish, n = this.wishes[this.at0 + 1], css = q => 'rgb(' + q.rgb.join() + ')'; $('klTitle').textContent = this.level.toLocaleString('de-DE') + '. ' + this.world((this.level - 1) / 10 | 0).name; $('klScore').textContent = this.sum + ' Punkte';
    $('klName').textContent = w ? w.name : 'Geschafft!'; $('klMix').textContent = w ? this.recipe(w) : ''; $('klDrop').style.background = w ? css(w) : '#fff'; $('klNext').hidden = !n; if (n) { $('klNextDrop').style.background = css(n); $('klNextName').textContent = n.name; }
    $('klSay').textContent = this.map.say; $('klSay').hidden = !this.map.say; $('klLeft').textContent = this.left ? 'Noch ' + this.left + (this.left === 1 ? ' Klecks' : ' Kleckse') : 'Keine mehr im Rohr';
  }

  /* ---- Bild ---- */
  marks(c) {                                              // was reif ist, bekommt einen Ring und zeigt seine Punkte
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const w = this.wish, text = (t, x, y, size, col) => { c.font = '900 ' + size + 'px system-ui, sans-serif'; c.lineWidth = size * .28; c.strokeStyle = 'rgba(24,8,58,.85)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    if (w && !this.won) for (const b of this.list) {
      if (b.on || !this.ready(b)) continue; const v = this.worth(b), hot = b.swell > 0, R = b.R + 9 + 2 * Math.sin(this.time * (hot ? 16 : 5)), col = v >= 88 ? '#7dffb0' : v >= 30 ? '#ffe08a' : '#ff9dae';
      c.lineWidth = 3.5; c.strokeStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(b.x, b.y, R, 0, 7); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(b.x, b.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (hot ? Math.max(.001, 1 - b.swell / this.nerve) : clamp(b.area / this.BIG, .05, 1))); c.stroke();
      text(v >= 30 ? (hot ? 'Jetzt!' : String(v)) : 'falsch', b.x, Math.max(48, b.y - R - 15), v >= 30 ? 19 : 14, col);
    }
    for (const q of this.notes) { c.globalAlpha = clamp((1.5 - q.t) / .4, 0, 1); text(q.text, q.x, Math.max(50, q.y), q.big ? 30 : 19, q.big ? '#ffffff' : '#ffe08a'); c.globalAlpha = 1; }
  }
  scene(c) {
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (const q of this.jetsOn) q.draw(c, this.time);
    this.tank.show(c, .97, { shade: .4, gx: Tilt.gx, gy: Tilt.gy, fine: 2 }, null); this.bathe(c);
    for (const b of this.bars) River.tube(c, [[b.ax, b.ay], [b.bx, b.by]], 6, '#4b3f8f', '#8477cf');
    this.over(c); River.taps(c, this.pipes); this.mess(c); this.marks(c); c.restore();
  }
  draw(c) {
    if (Screens.seen !== 'klecks' || !this.tank.cap) return; const hue = this.world((this.level - 1) / 10 | 0).hue; River.sky(c, hue);
    const d = view.dpr * this.k; c.setTransform(d, 0, 0, d, this.ox * view.dpr, this.oy * view.dpr);
    c.save(); c.beginPath(); c.roundRect(-3, -14, RIVER_W + 6, RIVER_H + 17, 18); c.clip(); this.scene(c); c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.roundRect(-3, -14, RIVER_W + 6, RIVER_H + 17, 18); c.stroke(); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }
  poster(cv) {                                            // Bild für die Spielauswahl, einmal gezeichnet
    if (cv.width === 440 || !cv.getContext) return; const c = cv.getContext('2d'), keep = Sound.on, level = this.level; cv.width = 440; cv.height = 500; Sound.on = false; this.start(2); this.pipes = []; this.bars = [];
    for (let i = 0; i < 80; i++) this.tank.step(1 / 60, 0, 1000); const put = (x, y, r, p, more) => Object.assign(this.add(new Blob(x, y, r, p)), { blink: 1, look: [.2, -.1], awake: 0 }, more);
    const g = put(190, 372, 62, this.wish.want, { joy: 9, top: this.wish.top }), b = put(276, 330, 27, [0, 0, 1], { joy: 9 }), y = put(92, 418, 24, [0, 1, 0], { wet: true }); g.tone(); g.meals = [{ x: 82, y: -40, r: 24, c: b.c.slice(), t: .12 }]; b.x = 282; b.y = 322; y.y = this.tank.surface(92) - 4;
    const o = this.octo; o.den.tank.tops.fill(RIVER_H - 92); o.enter(); o.x = 292; o.y = RIVER_H - 100; o.look = [-.6, -.5]; o.blink = 1; o.joy = 0; o.fear = 0; for (const a of o.arms) a.pts = a.pts.map((_, i) => { const x = o.x + a.side * o.r * (.74 + i * .2), y = o.y + o.r * (.6 + i * .28); return [x, y, x, y]; }); for (let i = 0; i < 30; i++) o.swimArms(1 / 60, o.y); o.tone();
    c.setTransform(1.72, 0, 0, 1.72, 220 - 195 * 1.72, 500 - 566 * 1.72); this.scene(c); c.setTransform(1, 0, 0, 1, 0, 0); this.list = []; this.tank.n = 0; this.tank.fresh = true; o.leave(); this.level = level; Sound.on = keep;
  }
})();
