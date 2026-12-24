/* =====================================================================
   FARBINSEL  –  die eigene Insel zum Gießen
   Keine Uhr, und Ziele nur, wer mag: Der Oktopus wünscht sich immer etwas.
   Man lässt Farbe regnen, sät Pflanzen, malt Rampen
   und setzt Kleckse aus. Pflanzen trinken, was sie berührt, wachsen und
   bekommen genau diese Farbe. Auch der Boden saugt sich voll.
   Neue Mischungen kommen ins Farbbuch. Jede Farbe hat ihren eigenen Ton,
   so wird die Insel zum Instrument. Im Meer wohnt der Oktopus.
   ===================================================================== */
const PAGES = [                                           // das Farbbuch: Name und Zutaten (g gelb, b blau, r rot, w weiß)
  ['Gelb', 'g'], ['Blau', 'b'], ['Rot', 'r'], ['Weiß', 'w'], ['Grün', 'bg'], ['Orange', 'gr'], ['Lila', 'br'], ['Rosa', 'rw'], ['Himmelblau', 'bw'], ['Vanille', 'gw'], ['Limette', 'bgg'], ['Tanne', 'bbg'],
  ['Mandarine', 'ggr'], ['Koralle', 'grr'], ['Veilchen', 'bbr'], ['Himbeere', 'brr'], ['Flieder', 'brww'], ['Minze', 'bgww'], ['Pfirsich', 'grww'], ['Türkis', 'bbbg'], ['Zitrone', 'bgggg'], ['Kirsche', 'brrrr'], ['Kaugummi', 'brrww'], ['Karamell', 'bgr']
];
const Book = {
  NEAR: .13,                                              // so genau muss eine Mischung sein
  get all() { return this.list || (this.list = PAGES.map(([name, k], i) => { const mix = [...k].map(c => ({ g: 'gelb', b: 'blau', r: 'rot', w: 'weiß' })[c]), q = mixture(mix); return { i, name, mix, p: q.want, top: q.top, rgb: q.rgb, css: 'rgb(' + q.rgb.join() + ')' }; })); },
  near(p, top) { let best = null, l = 1e9; for (const q of this.all) { const d = Math.abs(p[0] - q.p[0]) + Math.abs(p[1] - q.p[1]) + Math.abs(p[2] - q.p[2]) + Math.abs(top - q.top); if (d < l) { l = d; best = q; } } return [best, l]; },
  pitch(i) { return 174.6 * 2 ** (([0, 2, 4, 5, 7, 9, 11][i % 7] + 12 * (i / 7 | 0)) / 12); },
  ring(i, vol = .2) { const f = this.pitch(i); Sound.tone(f, f, .55, vol, 'triangle'); Sound.tone(f * 2, f * 2, .25, vol * .3); },
  recipe(q) { return q.mix.length < 2 ? 'Grundfarbe' : Klecks.recipe(q); }
};
/* Umriss der Insel: runde Kurve durch wenige Punkte, die ersten zwölf davon sind die Oberseite */
const BAY = [[62, 446], [84, 424], [112, 408], [134, 404], [156, 416], [182, 423], [208, 415], [230, 399], [257, 390], [288, 399], [310, 422], [322, 446], [300, 474], [262, 494], [205, 506], [150, 502], [100, 486], [74, 466]], SHORE = 11 * 5 + 1;
const LAND = BAY.flatMap((b, i) => { const n = BAY.length, [a, c, d] = [BAY[(i + n - 1) % n], BAY[(i + 1) % n], BAY[(i + 2) % n]]; return Array.from({ length: 5 }, (_, k) => { const t = k / 5; return [0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)); }); });
const PLANTS = { blume: ['Blume', 60, 'Blumen', 'eine'], baum: ['Baum', 130, 'Bäume', 'einen'], pilz: ['Pilz', 45, 'Pilze', 'einen'], palme: ['Palme', 110, 'Palmen', 'eine'] };      // Name, Durst, mehrere davon, „säe …“

const Isle = new (class extends Flock {
  constructor() {
    super();
    Object.assign(this, { MOST: 5, PAID: 3, GIFT: 15, exact: true, stride: 9, leap: .75, R: 4.6, CELLS: 40, tank: new Tank(), bars: [], strokes: [], plants: [], soil: [], tool: 'pour', color: 0, seed: 'blume', open: false, time: 0, wait: 0, old: 0, rain: 0, notes: [], cur: null, k: 1, ox: 0, oy: 0 });
    this.hand = { on: false, x: 0, y: 0, vx: 0, vy: 0, down: false, still: 1, finger: null }; new Octo(this);
  }
  get w() { return RIVER_W; }
  get h() { return RIVER_H; }
  get water() { return this.tank; }
  get walls() { return this.bars; }
  get touch() { return this.hand; }
  get most() { return 52; }
  get deep() { return this.tank.level > 40; }
  get data() { return Store.data.isle; }
  get paint() { return Book.all[this.color]; }

  /* ---- Speichern ---- */
  fresh() { return { book: [0, 1, 2, 3], wish: { n: 1, got: 0, day: '', paid: 0 }, plants: [{ k: 'blume', x: 118, n: 0, p: [0, 0, 0], t: 0 }], strokes: [], blobs: [], soil: [] }; }
  clean(q) {
    const f = this.fresh(); if (!q || typeof q !== 'object') return f; const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, dye = o => Array.isArray(o.p) && o.p.length === 3 && o.p.every(v => num(v, 0, 1)) && num(o.t, 0, 1), list = (a, n) => Array.isArray(a) ? a.slice(0, n) : [], r3 = p => p.map(v => Math.round(v * 1000) / 1000);
    f.book = [...new Set([0, 1, 2, 3, ...list(q.book, 99).filter(i => Number.isInteger(i) && i >= 0 && i < PAGES.length)])];
    const w = q.wish; if (w && typeof w === 'object') f.wish = { n: Number.isInteger(w.n) && num(w.n, 1, 1e9) ? w.n : 1, got: Number.isInteger(w.got) && num(w.got, 0, 2) ? w.got : 0, day: typeof w.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(w.day) ? Wallet.past(w.day) : '', paid: Number.isInteger(w.paid) && num(w.paid, 0, this.PAID) ? w.paid : 0 };
    if (Array.isArray(q.plants)) f.plants = list(q.plants, 24).filter(o => o && Object.keys(PLANTS).includes(o.k) && num(o.x, 60, 324) && num(o.n, 0, 500) && dye(o)).map(o => ({ k: o.k, x: o.x, n: Math.min(o.n, PLANTS[o.k][1]), p: r3(o.p), t: o.t }));
    f.strokes = list(q.strokes, 24).filter(s => Array.isArray(s) && s.length > 1 && s.length < 80 && s.every(p => Array.isArray(p) && num(p[0], 0, RIVER_W) && num(p[1], 0, RIVER_H))).map(s => s.map(p => [Math.round(p[0]), Math.round(p[1])]));
    f.blobs = list(q.blobs, 5).filter(o => o && num(o.x, 0, RIVER_W) && num(o.y, 0, RIVER_H) && num(o.r, 6, 70) && dye(o)).map(o => ({ x: Math.round(o.x), y: Math.round(o.y), r: Math.round(o.r * 10) / 10, p: r3(o.p), t: o.t }));
    f.soil = list(q.soil, 40).map(o => o && num(o.k, 0, 1) && dye(o) ? { k: Math.round(o.k * 100) / 100, p: r3(o.p), t: o.t } : 0);
    return f;
  }
  save() {
    if (!this.open) return; const pack = b => ({ x: clamp(b.x, 0, RIVER_W), y: clamp(b.y, 0, RIVER_H), r: b.r, p: b.p, t: b.top });
    Store.data.isle = this.clean({ book: this.data.book, wish: this.data.wish, plants: this.plants.map(q => ({ k: q.k, x: q.x, n: q.n, p: q.p, t: q.t })), strokes: this.strokes, blobs: this.list.filter(b => b.loose && b.area > 60).map(pack), soil: this.soil }); this.old = 0; Store.flush();
  }

  /* ---- Aufbau ---- */
  top(x) { for (let i = 1; i < SHORE; i++) { const a = LAND[i - 1], b = LAND[i]; if (x <= b[0] && x >= a[0]) return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return null; }
  start(d = this.data) {
    const t = this.tank; if (!t.cap) { t.fit(0, 0, RIVER_W, RIVER_H, 4.6, 2500, 2); Object.assign(t, { drag: .9, blend: .0004, vivid: .6, part: .07, smear: .02 }); }
    this.strokes = d.strokes.map(s => s.map(p => p.slice())); this.plants = d.plants.map(q => ({ ...q, p: q.p.slice(), s: 0, v: 0, joy: 0, seen: q.n >= PLANTS[q.k][1] })); this.soil = Array.from({ length: this.CELLS }, (_, i) => d.soil[i] ? { ...d.soil[i], p: d.soil[i].p.slice() } : { k: 0, p: [0, 0, 0], t: 0 });
    Object.assign(this, { list: [], grip: null, splats: [], ring: null, notes: [], cur: null, time: 0, wait: 0, old: 0, rain: 0, open: true }); this.lay();
    for (const o of d.blobs) { const b = new Blob(o.x, o.y, o.r, o.p); b.top = o.t; b.age = 2; this.add(b); }
    this.flood(112); this.octo.leave(); this.layout(); this.show();
  }
  leave() { if (!this.open) return; this.save(); this.open = false; this.cur = null; this.grip = null; }
  lay() {                                                 // fest sind die Insel und alle Rampen
    const t = this.tank; t.ground(); this.bars = []; const add = (a, b, r) => { t.block(a[0], a[1], b[0], b[1], r); this.bars.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r, vx: 0, vy: 0 }); };
    LAND.forEach((p, i) => add(p, LAND[(i + 1) % LAND.length], 6)); for (const q of [[92, 448, 296, 448, 18], [112, 466, 268, 474, 22], [244, 422, 292, 424, 20], [96, 434, 128, 424, 14]]) t.block(...q);
    for (const s of this.strokes) for (let i = 1; i < s.length; i++) add(s[i - 1], s[i], this.R);
  }
  flood(level) {                                          // das Meer rund um die Insel, in ruhigen Streifen
    const t = this.tank, s = t.s, L = t.land, ps = [[0, .22, .88], [.02, .32, .8], [0, .12, .6], [.03, .36, .7]]; t.n = 0; t.fresh = true; t.most = t.cap;
    for (let y = t.h - s * .5; y > t.h - level; y -= s * .97) for (let x = s * .5; x < t.w; x += s * .99) if (L.d[Math.round(y / L.G) * L.W + Math.round(x / L.G)] > s * .4 && t.n < t.cap - 400) t.add(x, y, 0, 0, ps[(x / t.w * 4 + Math.sin(y * .05)) & 3]);
    this.full = t.n; t.tops.fill(t.h - level);
  }
  layout() {                                              // quer stehen die Werkzeuge rechts neben der Insel
    const short = view.ch < 480, [top, low] = Pad.room('isWish', 'isTools', short ? 16 : 136, short ? 9 : 172, 30), h = view.ch - top - low; this.k = Math.min(view.cw / RIVER_W, h / RIVER_H); this.ox = (view.cw - RIVER_W * this.k) / 2; this.oy = top + (h - RIVER_H * this.k) / 2;
  }

  /* ---- Ablauf ---- */
  step() {
    if (!this.open || $('vBook').classList.contains('on')) return;
    this.time += DT; const t = Touch, h = this.hand, k = this.k; Object.assign(h, { on: t.on, down: t.down, still: t.still, x: (t.x - this.ox) / k, y: (t.y - this.oy) / k, vx: t.vx / k, vy: t.vy / k });
    super.step(DT); this.fade(DT); this.octo.live(DT);
    for (const q of this.notes) { q.t += DT; q.y -= 20 * DT; } if (this.notes.length) this.notes = this.notes.filter(q => q.t < 2.2);
    for (const q of this.plants) { q.v += (-q.s * 60 - q.v * 5) * DT; q.s += q.v * DT; q.joy = Math.max(0, q.joy - DT); }
    this.wait += DT; const w = this.tank; if (this.wait < 1 / 60 - 1e-6) { w.ahead = this.wait - 1 / 60; return; } this.wait = Math.min(1 / 60, this.wait - 1 / 60); w.ahead = this.wait - 1 / 60;
    if (this.rain && h.down) this.pour(h.x, h.y); else this.rain = 0;
    this.drink(); w.movers = this.movers;
    for (let i = 0; i < 12 && w.n > this.full + 420; i++) { let q = Math.random() * w.n | 0; for (let m = 0; m < 5; m++) { const j = Math.random() * w.n | 0; if (w.y[j] > w.y[q]) q = j; } w.drop(q); }      // was zu viel ist, versickert am Meeresgrund
    w.step(1 / 60, 1000 * Tilt.gx + Tilt.px, 1000 * Tilt.gy + Tilt.py, Math.min(.01, Tilt.shake * .008));
    if (this.time % .5 < 1 / 60) for (const b of this.list) if (b.loose && b.area > 300) this.find(b.p, b.top, b.x, b.y - b.R - 14);
    if ((this.old += 1 / 60) > 20) this.save();
  }
  pour(x, y) {
    const w = this.tank, q = this.paint; if (w.n > w.cap - 160) for (let i = 0; i < 3; i++) w.drop(Math.random() * w.n | 0);
    for (let i = 0; i < 3; i++) { const j = w.add1(x + rand(-3.5, 3.5), Math.max(16, y) + rand(0, 7), rand(-8, 8), rand(150, 210), q.p); w.top[j] = q.top; } this.rain++; if (this.rain % 16 === 1) Sound.glug(rand(.4, .8));
  }
  drink() {                                               // Pflanzen trinken, der Boden saugt sich voll
    const w = this.tank, gone = [];
    for (let i = 0; i < w.n; i++) {
      const x = w.x[i], y = w.y[i]; if (x < 60 || x > 324 || y > 452) continue; const top = this.top(x); if (top === null) continue; const up = top - y; if (up > 84 || up < -4) continue;
      let taken = false; for (const q of this.plants) { const need = PLANTS[q.k][1]; if (q.n >= need || Math.abs(x - q.x) > 13 || up > 16 + q.n / need * 50 || Math.random() > .24) continue; const k = 1 / (q.n + 1); q.p = [lerp(q.p[0], w.r[i], k), lerp(q.p[1], w.ye[i], k), lerp(q.p[2], w.b[i], k)]; q.t = lerp(q.t, w.top[i], k); q.n++; q.v += rand(-.5, .5); gone.push(i); taken = true; if (q.n >= need) this.bloom(q); break; }
      if (!taken && up < 15 && Math.abs(w.vx[i]) + Math.abs(w.vy[i]) < 140 && Math.random() < .03) { const s = this.soil[clamp((x - 62) / 260 * this.CELLS | 0, 0, this.CELLS - 1)], k = .12; s.p = [lerp(s.p[0], w.r[i], s.k ? k : 1), lerp(s.p[1], w.ye[i], s.k ? k : 1), lerp(s.p[2], w.b[i], s.k ? k : 1)]; s.t = lerp(s.t, w.top[i], s.k ? k : 1); s.k = Math.min(1, s.k + .03); if (Math.random() < .35) gone.push(i); }
    }
    for (let i = gone.length - 1; i >= 0; i--) w.drop(gone[i]); if (gone.length) w.calm = 0;
  }
  bloom(q) { q.joy = 2.5; q.v += 5; const [c, d] = Book.near(q.p, q.t); Book.ring(c.i); this.find(q.p, q.t, q.x, this.top(q.x) - 90); if (d < .2) this.grant(q, c); q.seen = true; this.save(); }

  /* ---- Wünsche: Es ist immer genau einer offen, die ersten drei am Tag bringen Münzen ---- */
  dream(n) {                                              // erst einfache Mischungen, dann alle; Pflanze und Zahl wechseln
    const far = n < 4 ? 2 : n < 10 ? 3 : 9, all = Book.all.filter(q => q.mix.length > 1 && q.mix.length <= far), q = all[(n * 7 + 3) % all.length], k = Object.keys(PLANTS)[(n * 3 + (n >> 2)) % 4], many = n < 4 ? 1 : 1 + n % 3, P = PLANTS[k];
    return { k, i: q.i, many, q, text: (many > 1 ? many + ' ' + P[2] : (P[3] === 'eine' ? 'Eine ' : 'Ein ') + P[0]) + ' in ' + q.name };
  }
  grant(p, c) {
    const w = this.data.wish, v = this.dream(w.n); if (p.k !== v.k || c.i !== v.i) return; if (++w.got < v.many) { this.wishes(); return; }
    const t = Wallet.today(); if (t > w.day) { w.day = t; w.paid = 0; } const coins = w.paid < this.PAID ? this.GIFT : 0; if (coins) { w.paid++; Wallet.earn(coins); } w.n++; w.got = 0;
    this.notes.push({ x: clamp(p.x, 110, RIVER_W - 110), y: clamp(this.top(p.x) - 134, 70, 400), t: 0, text: 'Wunsch erfüllt!', css: '#ffd23e' }); this.octo.joy = 3; Sound.win(); burstConfetti(); toast('„' + v.text + '“ ist erfüllt.' + (coins ? ' +' + coins + ' Münzen' : ' Der nächste Wunsch wartet schon.')); this.wishes();
  }
  wishes() { const w = this.data.wish, v = this.dream(w.n); $('isDrip').style.background = v.q.css; $('isWant').textContent = v.text; $('isGot').textContent = v.many > 1 ? w.got + '/' + v.many : ''; $('isWish').setAttribute('aria-label', 'Wunsch: ' + v.text + (v.many > 1 ? ', ' + w.got + ' von ' + v.many + ' fertig' : '')); }
  ask() {                                                 // angetippt: Samen liegt bereit, und es steht da, was darauf gehört
    const v = this.dream(this.data.wish.n), P = PLANTS[v.k], has = this.data.book.includes(v.i); this.seed = v.k; this.tool = 'seed'; if (has) this.color = v.i; this.show(); Sound.pick(); toast('Säe ' + P[3] + ' ' + P[0] + ' und gieß ' + (has ? v.q.name : Book.recipe(v.q)) + ' darauf.');
  }
  find(p, top, x, y) {                                    // steht diese Mischung schon im Farbbuch?
    const [q, d] = Book.near(p, top); if (d > Book.NEAR || this.data.book.includes(q.i)) return false;
    this.data.book.push(q.i); const all = this.data.book.length === PAGES.length; Wallet.earn(all ? 210 : 10); this.notes.push({ x: clamp(x, 80, RIVER_W - 80), y: clamp(y, 60, 400) + this.notes.length * 30, t: 0, text: 'Neu: ' + q.name + '!', css: q.css }); Book.ring(q.i, .26); Sound.cling(); if (all) burstConfetti(); toast(all ? 'Alle ' + PAGES.length + ' Farben entdeckt! +210 Münzen' : q.name + ' steht jetzt im Farbbuch. +10 Münzen'); this.save(); this.show(); return true;
  }

  /* ---- Finger ---- */
  spot(e) { return [(e.clientX - this.ox) / this.k, (e.clientY - this.oy) / this.k]; }
  plantAt(x, y) { return this.plants.find(q => { const h = 24 + q.n / PLANTS[q.k][1] * 60, top = this.top(q.x); return Math.abs(x - q.x) < 20 && y < top + 8 && y > top - h; }); }
  down(e) {
    const [x, y] = this.spot(e); if (x < -4 || x > RIVER_W + 4 || y < -20 || y > RIVER_H + 4) return;
    if (this.tool === 'wipe') { this.wipe(x, y); this.rub = true; return; }
    const b = this.at(x, y); if (b) { this.grip = b; b.awake = 0; this.from = [x, y, Touch.now()]; Sound.pick(); return; }
    const q = this.plantAt(x, y); if (q && q.n > 4) { q.joy = 1.2; q.v += 4; Book.ring(Book.near(q.p, q.t)[0].i); if (this.tool !== 'pour') return; }
    if (!q && this.octo.over(x, y)) { this.octo.poke(); return; }
    if (this.tool === 'pour') { this.rain = 1; return; }
    if (this.tool === 'draw') { if (this.strokes.length >= 24) { toast('Mehr Rampen passen nicht auf die Insel. Radiere eine weg.'); return; } this.cur = [[clamp(x, 0, RIVER_W), clamp(y, 34, RIVER_H)]]; this.strokes.push(this.cur); return; }
    if (this.tool === 'seed') { this.sow(x); return; }
    if (this.tool === 'blob') { if (this.list.filter(b => !b.crumb).length >= this.MOST) { toast('Fünf Kleckse sind genug für eine Insel.'); return; } const q = this.paint, n = new Blob(clamp(x, 24, RIVER_W - 24), clamp(y, 40, 380), 20, q.p); n.top = q.top; n.age = .5; n.joy = 1; this.add(n); Sound.glug(.6); this.save(); }
  }
  sow(x) {
    x = clamp(x, 68, 316); if (this.plants.length >= 24) { toast('Die Insel ist voll. Radiere eine Pflanze weg.'); return false; } if (this.plants.some(q => Math.abs(q.x - x) < 15)) { Sound.bad(); toast('Hier wächst schon etwas. Such dir einen freien Platz.'); return false; }
    this.plants.push({ k: this.seed, x: Math.round(x), n: 0, p: [0, 0, 0], t: 0, s: 0, v: 3, joy: 0 }); Sound.drop(); this.save(); return true;
  }
  move(e) {
    if (this.rub) { this.wipe(...this.spot(e)); return; } if (!this.cur) return;
    for (const z of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) { const s = this.cur, l = s[s.length - 1], q = this.spot(z), p = [clamp(q[0], 0, RIVER_W), clamp(q[1], 34, RIVER_H)]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 9 || s.length > 70) continue; s.push(p); this.tank.block(...l, ...p, this.R); }
  }
  wipe(x, y) {
    let hit = false; const n = this.plants.length, m = this.strokes.length, b = this.at(x, y); if (b) { this.melt(b); hit = true; }
    const q = this.plantAt(x, y); if (q) this.plants = this.plants.filter(p => p !== q); this.strokes = this.strokes.filter(s => !s.some((p, i) => i && Worlds.near(x, y, ...s[i - 1], ...p) < 13)); if (m !== this.strokes.length) this.lay(); if (hit || n !== this.plants.length || m !== this.strokes.length) { Sound.drop(); this.save(); }
  }
  up(e) {
    const s = this.cur, b = this.grip, f = this.from; this.cur = null; this.rain = 0; this.rub = false; this.grip = null; this.from = null; if (!this.open) return;
    if (s) { if (s.length < 2 || e && e.palm) this.strokes.pop(); this.lay(); this.save(); }
    if (b && f) { const [x, y] = this.spot(e); if (Math.hypot(x - f[0], y - f[1]) < 10 && Touch.now() - f[2] < 350) { b.joy = 1; b.hop(260); const [q] = Book.near(b.p, b.top); Book.ring(q.i); } }
  }
  async clear() {
    if (!await Ask.open('Insel leer räumen?', 'Alle Pflanzen, Rampen und Kleckse verschwinden. Dein Farbbuch bleibt.', 'Leer räumen', 'Abbrechen') || !this.open) return;
    const { book, wish } = this.data, f = this.fresh(); f.book = book; f.wish = wish; f.plants = []; Store.data.isle = f; Store.flush(); this.start(); toast('Platz für eine neue Insel.');
  }

  /* ---- Leisten ---- */
  use(tool) { this.tool = tool; this.show(); Sound.pick(); }
  show() {
    this.wishes(); for (const k of ['pour', 'seed', 'draw', 'blob', 'wipe']) $('is-' + k).setAttribute('aria-pressed', String(this.tool === k)); $('isCount').textContent = this.data.book.length + '/' + PAGES.length;
    const box = $('isPick'), kind = this.tool === 'pour' || this.tool === 'blob' ? 'c' + this.data.book.length : this.tool; if (this.kind !== kind) {
      this.kind = kind; box.textContent = ''; const add = (key, label, css, act) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.key = key; if (css) { const i = document.createElement('i'); i.className = 'drip'; i.style.background = css; b.append(i); } const s = document.createElement('small'); s.textContent = label; b.append(s); b.onclick = act; box.append(b); };
      if (kind[0] === 'c') for (const i of this.data.book) { const q = Book.all[i]; add('c' + i, q.name, q.css, () => { this.color = i; Book.ring(i, .14); this.show(); }); }
      else if (kind === 'seed') for (const k in PLANTS) add(k, PLANTS[k][0], '', () => { this.seed = k; this.show(); Sound.pick(); });
      else if (kind === 'wipe') add('all', 'Alles wegräumen', '', () => this.clear()); else { const p = document.createElement('p'); p.textContent = 'Zieh eine Linie. Farbe und Kleckse rutschen darüber.'; box.append(p); }
    }
    for (const b of box.children) if (b.dataset && b.dataset.key) b.setAttribute('aria-pressed', String(b.dataset.key === 'c' + this.color || b.dataset.key === this.seed));
  }
  book() {
    const box = $('bkList'), have = this.data.book; box.textContent = ''; $('bkCount').textContent = have.length + ' von ' + PAGES.length + ' entdeckt';
    for (const q of Book.all) {
      const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), s = document.createElement('small'), on = have.includes(q.i); b.type = 'button'; i.className = 'drip'; if (on) i.style.background = q.css; else { const m = document.createElement('span'); m.textContent = '?'; i.append(m); } n.textContent = on ? q.name : 'Geheim'; s.textContent = on ? Book.recipe(q) : 'aus ' + new Set(q.mix).size + ' Farben'; b.append(i, n, s); b.className = on ? 'got' : '';
      b.onclick = () => { if (!on) { Sound.drop(); return; } Book.ring(q.i); this.color = q.i; if (this.tool !== 'blob') this.tool = 'pour'; this.show(); $('bkSay').textContent = q.name + ' ist jetzt deine Gießfarbe.'; }; box.append(b);
    }
    $('bkSay').textContent = 'Lass eine Pflanze zwei Farben trinken oder zieh Kleckse zusammen.'; $('vBook').classList.add('on'); $('bkDone').focus({ preventScroll: true });
  }

  /* ---- Bild ---- */
  css(p, t, k = 0) { const o = [0, 0, 0]; paintRgb(p[0], p[1], p[2], t, o); return 'rgb(' + o.map(v => Math.round(k < 0 ? v * (1 + k) : lerp(v, 255, k))).join() + ')'; }
  plant(c, q) {
    const need = PLANTS[q.k][1], g = Math.min(1, q.n / need), y = this.top(q.x) - 2, e = .25 + g * .75, sway = (Prefs.calm ? 0 : Math.sin(this.time * 1.4 + q.x) * .035) + clamp(q.s, -.4, .4), full = g >= 1, dye = q.n ? this.css(q.p, q.t) : '#ffffff', soft = q.n ? this.css(q.p, q.t, .45) : '#ffffff', dark = q.n ? this.css(q.p, q.t, -.35) : '#b9b2dd', green = '#5fd6a2';
    c.save(); c.translate(q.x, y); c.rotate(sway); c.lineCap = 'round'; const blob = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const face = (x, y, s) => { if (g < .6) return; const shut = q.joy > 1.8 || (this.time + q.x) % 4 < .12; c.fillStyle = c.strokeStyle = '#2a1458'; c.lineWidth = 1.3 * s; for (const d of [-1, 1]) { c.beginPath(); if (shut) { c.arc(x + d * 3.1 * s, y - .4 * s, 1.5 * s, Math.PI, 0); c.stroke(); } else { c.arc(x + d * 3.1 * s, y - 1 * s, 1.35 * s, 0, 7); c.fill(); } } c.beginPath(); c.arc(x, y + 1.4 * s, (q.joy > 0 ? 2.6 : 1.9) * s, .15, Math.PI - .15); c.stroke(); };
    if (q.n < need * .1) { c.strokeStyle = green; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -8); c.stroke(); c.fillStyle = green; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 5, -10, 5.5, 2.8, d * -.5, 0, 7); c.fill(); } c.restore(); return; }
    if (q.k === 'blume') {
      const h = 50 * e; c.strokeStyle = green; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(5 * e, -h * .5, 0, -h); c.stroke(); c.fillStyle = green; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 7 * e, -h * .36, 8 * e, 3.2 * e, d * -.55, 0, 7); c.fill(); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + this.time * (full ? .12 : 0); blob(Math.cos(a) * 10 * e, -h + Math.sin(a) * 10 * e, 6.8 * e, dark); } for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + this.time * (full ? .12 : 0); blob(Math.cos(a) * 10 * e, -h + Math.sin(a) * 10 * e, 5.6 * e, dye); } blob(0, -h, 8 * e, '#fff6cf'); face(0, -h, 1.05 * e);
    } else if (q.k === 'baum') {
      const h = 52 * e; c.fillStyle = '#c9a5e8'; c.beginPath(); c.moveTo(-6 * e, 3); c.quadraticCurveTo(-2.5 * e, -h * .5, -3 * e, -h); c.lineTo(3 * e, -h); c.quadraticCurveTo(2.5 * e, -h * .5, 6 * e, 3); c.fill(); const at = [[-13, -h / e - 4, 14], [13, -h / e - 3, 14], [0, -h / e - 17, 17], [0, -h / e, 14]]; for (const [x, y, r] of at) blob(x * e, y * e, (r + 1.6) * e, dark); for (const [x, y, r] of at) blob(x * e, y * e, r * e, dye); blob(-5 * e, -h - 22 * e, 5 * e, soft); if (full) for (const [x, y] of [[-14, -h - 2], [13, -h - 8], [3, -h - 27]]) blob(x, y, 2.6, '#fff6cf'); face(0, -h - 7 * e, 1.5 * e);
    } else if (q.k === 'pilz') {
      const h = 20 * e; c.fillStyle = '#fff3e2'; c.beginPath(); c.moveTo(-7 * e, 3); c.quadraticCurveTo(-4 * e, -h * .5, -6 * e, -h); c.lineTo(6 * e, -h); c.quadraticCurveTo(4 * e, -h * .5, 7 * e, 3); c.fill(); face(0, -h * .5, .95 * e); c.fillStyle = dark; c.beginPath(); c.ellipse(0, -h, 18.5 * e, 15.5 * e, 0, Math.PI, 0); c.quadraticCurveTo(0, -h + 6 * e, -18.5 * e, -h); c.fill(); c.fillStyle = dye; c.beginPath(); c.ellipse(0, -h - .8, 17 * e, 13.6 * e, 0, Math.PI, 0); c.quadraticCurveTo(0, -h + 4 * e, -17 * e, -h - .8); c.fill(); for (const [x, y, r] of [[-8, -5, 2.6], [2, -9, 3.2], [9, -4, 2.2]]) blob(x * e, -h + y * e, r * e, '#fff');
    } else {
      const h = 58 * e; c.strokeStyle = '#c9a5e8'; c.lineWidth = 6 * e; c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(11 * e, -h * .5, 4 * e, -h); c.stroke(); c.lineWidth = 7.5 * e; for (const k of [0, 1]) { c.strokeStyle = k ? dye : dark; c.lineWidth = (k ? 5 : 8) * e; for (const [x, y] of [[-26, 6], [-21, -9], [-7, -20], [13, -19], [27, -7], [31, 8]]) { c.beginPath(); c.moveTo(4 * e, -h); c.quadraticCurveTo((4 + x) * .55 * e, -h + (y - 13) * e, (4 + x) * e, -h + y * e); c.stroke(); } } for (const [x, y] of [[-1, 5], [8, 6]]) blob(x * e, -h + y * e, 4.4 * e, '#fff6cf'); face(4 * e, -h - 1, 1.1 * e);
    }
    if (q.joy > 0 && !Prefs.calm) for (let i = 0; i < 4; i++) { const k = (this.time * .9 + i / 4) % 1; c.globalAlpha = (1 - k) * Math.min(1, q.joy); blob(Math.sin(i * 2.4 + k * 3) * 16, -46 * e - k * 34, 2.2, soft); } c.restore();
  }
  land(c) {                                               // Insel aus Zuckerstein; die Oberseite trägt die Farbe, die sie getrunken hat
    const path = () => { c.beginPath(); LAND.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
    path(); c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = '#7d6bc4'; c.stroke(); const g = c.createLinearGradient(0, 390, 0, 510); g.addColorStop(0, '#efe8ff'); g.addColorStop(.45, '#b9a8ee'); g.addColorStop(1, '#6d59b8'); c.fillStyle = g; c.fill(); c.save(); path(); c.clip();
    const soil = this.soil.map((s, i) => { const o = { k: 0, p: [0, 0, 0], t: 0 }; let w = 0; for (let j = -2; j < 3; j++) { const q = this.soil[i + j]; if (!q) continue; const g = 3 - Math.abs(j), h = g * q.k; o.k += h; w += g; if (h) { for (let e = 0; e < 3; e++) o.p[e] += q.p[e] * h; o.t += q.t * h; } } if (o.k) { o.p = o.p.map(v => v / o.k); o.t /= o.k; } o.k /= w; return o; });      // Nachbarn verlaufen ineinander
    const band = f => { const e = c.createLinearGradient(62, 0, 322, 0); soil.forEach((s, i) => e.addColorStop((i + .5) / this.CELLS, f(s))); return e; }, rgba = (s, k) => (s.k ? this.css(s.p, s.t) : 'rgb(239,232,255)').replace('rgb', 'rgba').replace(')', ',' + k.toFixed(3) + ')');
    c.fillStyle = band(s => rgba(s, Math.min(1, s.k * 5) * .3 + s.k * .65)); c.fillRect(56, 380, 272, 100);        // die getrunkene Farbe, nach unten hin schwächer
    const v = c.createLinearGradient(0, 398, 0, 480); v.addColorStop(0, 'rgba(226,217,252,0)'); v.addColorStop(.45, 'rgba(178,160,234,.45)'); v.addColorStop(1, 'rgb(142,123,208)'); c.fillStyle = v; c.fillRect(50, 398, 290, 82);
    const u = c.createLinearGradient(0, 480, 0, 510); u.addColorStop(0, 'rgb(142,123,208)'); u.addColorStop(1, 'rgb(109,89,184)'); c.fillStyle = u; c.fillRect(50, 479, 290, 40); c.restore();
    c.lineCap = 'round'; c.lineWidth = 10; c.strokeStyle = band(s => s.k ? this.css(s.p, s.t, Math.max(.55 - s.k * .4, 1 - s.k * 3)) : '#ffffff'); c.beginPath(); for (let i = 0; i < SHORE; i++) { const p = LAND[i]; if (i) c.lineTo(p[0], p[1] - 2); else c.moveTo(p[0], p[1] - 2); } c.stroke();
  }
  scene(c) {
    c.save(); c.lineCap = c.lineJoin = 'round'; this.tank.show(c, .97, { shade: .4, gx: Tilt.gx, gy: Tilt.gy, fine: 2 }, null); this.bathe(c); this.land(c);
    for (const s of this.strokes) if (s.length > 1) River.tube(c, s, this.R, '#f4f0ff', '#a99be0'); for (const q of this.plants) this.plant(c, q);
    this.over(c); this.mess(c);
    if (this.rain && this.hand.down) { const x = this.hand.x, y = Math.max(16, this.hand.y) - 10; for (const [f, d] of [['rgba(36,19,79,.28)', 2], ['#ffffff', 0]]) { c.fillStyle = f; for (const [a, b, r] of [[-15, 0, 10], [0, -6, 14], [15, 0, 10], [0, 3, 10]]) { c.beginPath(); c.arc(x + a, y + b + d, r, 0, 7); c.fill(); } } c.fillStyle = this.paint.css; c.beginPath(); c.ellipse(x, y + 7, 13, 4, 0, 0, 7); c.fill(); }      // die Gießwolke
    c.textAlign = 'center'; c.textBaseline = 'middle'; for (const q of this.notes) { c.globalAlpha = clamp((2.2 - q.t) / .5, 0, 1); c.font = '900 24px system-ui, sans-serif'; c.lineWidth = 7; c.strokeStyle = 'rgba(24,8,58,.85)'; c.strokeText(q.text, q.x, q.y); c.fillStyle = q.css; c.fillText(q.text, q.x, q.y); } c.globalAlpha = 1; c.restore();
  }
  sky(c) {                                                // Mond und zwei Wolken ziehen langsam vorbei
    const t = Prefs.calm ? 0 : this.time; c.fillStyle = 'rgba(255,246,207,.16)'; c.beginPath(); c.arc(292, 74, 34, 0, 7); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(292, 74, 23, 0, 7); c.fill(); c.fillStyle = 'rgba(236,206,140,.6)'; for (const [x, y, r] of [[285, 68, 5], [299, 80, 4], [297, 64, 2.6]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.13)'; for (const [x0, y, s, v] of [[60, 120, 1, 3], [250, 190, .8, 2]]) { const x = (x0 + t * v) % 460 - 50; for (const [a, b, r] of [[-22, 0, 13], [0, -8, 19], [22, 0, 13], [0, 4, 14]]) { c.beginPath(); c.arc(x + a * s, y + b * s, r * s, 0, 7); c.fill(); } }
  }
  draw(c) {
    if (Screens.seen !== 'isle' || !this.tank.cap) return; River.sky(c, 232); const d = view.dpr * this.k; c.setTransform(d, 0, 0, d, Math.round(this.ox * view.dpr), Math.round(this.oy * view.dpr));
    c.save(); c.beginPath(); c.roundRect(0, -14, RIVER_W, RIVER_H + 14, 18); c.clip(); this.sky(c); this.scene(c); c.restore(); c.lineWidth = 2; c.strokeStyle = 'rgb(128,120,172)'; c.beginPath(); c.roundRect(-1, -15, RIVER_W + 2, RIVER_H + 16, 19); c.stroke(); c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }
  poster(cv) {                                            // Bild für die Spielauswahl, einmal gezeichnet
    const f = Pad.sheet(cv); if (!f) return; const c = cv.getContext('2d'), keep = Sound.on, B = Book.all, own = (k, x, i) => ({ k, x, n: PLANTS[k][1], p: B[i].p, t: B[i].top }); Sound.on = false;
    this.start({ book: [0], strokes: [], blobs: [], plants: [own('palme', 100, 11), own('pilz', 140, 13), own('blume', 176, 8), own('baum', 262, 15), own('blume', 300, 0)], soil: Array.from({ length: 40 }, (_, i) => ({ k: 1, p: B[[4, 17, 19, 8, 6, 15][i / 7 | 0]].p, t: B[[4, 17, 19, 8, 6, 15][i / 7 | 0]].top })) });
    this.kind = ''; this.time = 1; c.setTransform(1.5 * f, 0, 0, 1.5 * f, (220 - 192 * 1.5) * f, (500 - 562 * 1.5) * f); this.tank.smear = .1; for (let i = 0; i < 60; i++) { this.tank.step(1 / 60, 0, 1000); if (i > 20) this.tank.show(c, 0, { shade: .4, gx: 0, gy: 1 }, null); } this.tank.smear = .02; this.sky(c); this.scene(c); c.setTransform(1, 0, 0, 1, 0, 0); this.open = false; this.tank.n = 0; this.list = []; Sound.on = keep;
  }
})();
