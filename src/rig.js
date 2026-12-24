/* =====================================================================
   LABOR  –  die Physik zum Anfassen
   Ein großes Becken ohne Ziel: gießen, Wände malen, rühren. Fertige
   Szenen zeigen, was die Flüssigkeit kann, der Röntgenblick zeigt, wie
   sie rechnet: Teilchen, Tempo, Druck und Gitter. Die Zeit lässt sich
   anhalten, verlangsamen und Schritt für Schritt weiterdrehen.
   Gerechnet wird in tank.js. Direkter Link: …/platsch/#labor
   Kisten, Steine, Bälle, Boote und Seile kommen aus bodies.js.
   Alles Feste steht in Anteilen der Breite und Höhe, damit eine Szene
   auf jeden Bildschirm passt und das Drehen des Handys übersteht.
   ===================================================================== */
const RIG_INKS = [['Gelb', '#ffd21f'], ['Blau', '#1f6bff'], ['Rot', '#ff2d45'], ['Weiß', '#ffffff'], ['Bunt', ''], ['Wasser', 'linear-gradient(#dff4ff, #62b4f5)'], ['Öl', 'linear-gradient(#ffe27a, #f0a010)'], ['Honig', 'linear-gradient(#ffb325, #a84a00)'], ['Sand', 'radial-gradient(circle at 35% 30%, #f7e2ae, #cfa65f 70%)'], ['Lava', 'linear-gradient(#ffd84a, #ff5a00 55%, #7a1400)'], ['Luft', 'radial-gradient(circle at 35% 30%, #fff 14%, rgba(150, 215, 255, .35) 40%, #dff4ff 96%)']];
const RIG_ORDER = [5, 6, 7, 8, 9, 10, 1, 2, 0, 3, 4];                 // so stehen sie in der Leiste: zuerst Wasser und Öl
const RIG_PIPE = i => ['#ffd21f', '#1f6bff', '#ff2d45', '#ffffff', '#ff8ad8', '#8fd0ff', '#ffc53a', '#c96a08', '#e3c07c', '#ff5a00', '#dff4ff'][i];      // Ring am Rohr
const RIG_VIEWS = { farbe: 'Farbe', teile: 'Teilchen', tempo: 'Tempo', druck: 'Druck', waerme: 'Wärme', gitter: 'Gitter' };
const RIG_HEAT = [[43, 52, 190], [24, 160, 236], [70, 226, 150], [255, 222, 66], [255, 96, 52], [255, 246, 236]];      // von wenig nach viel
const RIG_THINGS = { kiste: 'Kiste', stein: 'Stein', ball: 'Ball', brett: 'Brett', boot: 'Boot', eis: 'Eis', pudding: 'Pudding', seil: 'Seil' };
const RIG_SCENES = {
  damm: { name: 'Dammbruch', say: 'Gleich gibt die Wand nach.', build(b) {
    const u = b.w > b.h ? .3 : .4; b.gate(u, .12, 1, 1, { at: 1, gone: true });
    b.fill(0, .22, u, 1, 5); b.fill(u, .965, 1, 1, 2);
    const n = b.w > b.h ? 5 : 4, U = Math.min(b.U, (1 - u) * b.w * .8 / n), x = b.w * (u + (1 - u) * .56); for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) b.put('kiste', x + (i - (n - 1 - j) / 2) * (U + 1), b.h - U * (j + .5), U); b.put('ball', x, b.h - U * n - 14, U * .8); } },
  oel: { name: 'Öl und Wasser', say: 'Öl ist leichter. Es steigt durch das Wasser und bleibt oben.', build(b) { b.fill(0, .4, 1, .76, 5); b.fill(0, .76, 1, 1, 6); } },
  honig: { name: 'Honig', say: 'Links Honig, rechts Wasser: derselbe Weg, ein anderes Tempo.', build(b) {
    const { w, h, U } = b, tall = w < h; b.wall([[.5, 0], [.5, 1]]);
    for (const e of [0, 1]) { const X = x => e ? 1 - x : x; b.wall([[X(0), .26], [X(.33), .34]]); b.wall([[X(.5), .5], [X(.17), .58]]); b.tap(X(.09), e ? 5 : 7, tall ? .8 : 1); b.put('ball', w * X(.3), h * .8, U * .8); b.put('stein', w * X(.4), h * .72, U * .8); }
    for (const e of [0, .5]) b.fill(e, .84, e + .5, 1, e ? 5 : 7); b.limit = .42; } },
  strand: { name: 'Sandburg', say: 'Hält der Sand die Flut auf?', build(b) {
    const { w, h, U } = b, u = w > h ? .26 : .3; b.gate(u, .1, 1, 1, { at: 2.4, gone: true }); b.fill(0, .3, u, 1, 5);
    const m = .66, k = Math.min((1 - m - .02), .42 * h / w * 1.7), top = y => k * (y - .56) / .44; b.fill(u, .5, 1, 1, 8, (x, y) => y > .56 && Math.abs(x - m) < top(y) || y > .955); b.put('kiste', w * m, h * .56 - U * .45, U * .8); b.put('ball', w * (m + .2), h * .7, U * .7); b.limit = .7; } },
  lava: { name: 'Lava', say: 'Im Meer wird Lava zu Stein. So entstehen Inseln.', build(b) {
    const tall = b.w < b.h; b.wall([[0, .2], [tall ? .26 : .22, .25], [tall ? .42 : .34, .3]]); b.fill(0, tall ? .74 : .66, 1, 1, 5); b.tap(.07, 9, tall ? .4 : .5, () => b.time < (tall ? 9 : 17) && b.tank.n < b.tank.most * .97); b.put('boot', b.w * .8, b.h * .55, b.U * (tall ? 2.4 : 3)); b.limit = .66; } },
  kochen: { name: 'Kochtopf', say: 'Die Platte heizt. Es blubbert, dampft und tropft von oben zurück.', build(b) {
    const tall = b.w < b.h, k = Math.min(.42, .5 * b.h / b.w); b.wall([[.5 - k, .42], [.5 - k, .93], [.5 + k, .93], [.5 + k, .42]]); b.plate(.5 - k * .8, .5 + k * .8, .93); b.fill(.5 - k, .56, .5 + k, .93, 5, (x, y) => Math.abs(x - .5) < k && y < .93, 62); b.put('ball', b.w * .5, b.h * .5, b.U * .7); } },
  eis: { name: 'Eiswürfel', say: 'Eis schwimmt, kühlt das warme Wasser und schmilzt.', build(b) {
    b.fill(0, .5, 1, 1, 5, null, 75); const n = b.w > b.h ? 6 : 4; for (let i = 0; i < n; i++) b.put('eis', b.w * (i + .7) / (n + .4), b.h * (.3 - .1 * (i % 2)), b.U * (1.25 + .25 * (i % 3))); } },
  blasen: { name: 'Luftblasen', say: 'Kleine Blasen werden zu großen und heben alles hoch.', build(b) {
    b.fill(0, .3, 1, 1, 5); const n = clamp(Math.round(b.w / 260), 2, 4); for (let i = 0; i < n; i++) b.vent((i + .5) / n, .985, .16 + .07 * (i % 3)); b.put('ball', b.w * .5, b.h * .2, b.U); b.put('boot', b.w * (b.w > b.h ? .25 : .5), b.h * .25, b.U * 2.8); b.put('kiste', b.w * .76, b.h * .2, b.U * .9); } },
  regen: { name: 'Farbregen', say: 'Tropfen sinken durch das Öl und platzen erst im Wasser auf.', build(b) {
    b.fill(0, .3, 1, .52, 6); b.fill(0, .52, 1, 1, 5); const n = clamp(Math.round(b.w / 170), 2, 6); for (let i = 0; i < n; i++) b.tap((i + .5) / n, i % 3, .7, () => (b.time * .55 + i * .37) % 1 < .07); b.limit = .75; } },
  tinte: { name: 'Tinte', say: 'Farbe sinkt in Schleiern und löst sich im Wasser auf.', build(b) {
    b.fill(0, .24, 1, 1, 5); const n = clamp(Math.round(b.w / 260), 2, 4); for (let i = 0; i < n; i++) b.tap((i + .5) / n, [1, 2, 0, 1][i], .55, () => (b.time * .3 + i * .41) % 1 < .16 && b.time < 26); b.limit = .8; } },
  gut: { name: 'Treibgut', say: 'Holz schwimmt, Stein sinkt. Und was macht ein volles Boot?', build(b) {
    const { w, h, U } = b; b.fill(0, .5, 1, 1, 5); b.put('boot', w * .5, h * .4, U * (w > h ? 3.6 : 3)); b.put('ball', w * .84, h * .3, U); b.put('kiste', w * .16, h * .36, U); b.put('kiste', w * .2, h * .2, U * .8); b.put('stein', w * .8, h * .12, U * .9); b.put('brett', w * .5, h * .16, U * 2.4); if (w > h) { b.put('kiste', w * .3, h * .3, U * 1.2); b.put('ball', w * .7, h * .2, U * .8); b.put('boot', w * .72, h * .4, U * 2.8); } } },
  turm: { name: 'Kistenturm', say: 'Zieh die Eisenkugel zurück und lass los.', build(b) {
    const { w, h } = b, k = Math.min(b.U * .9, h * .062), x = w * (w > h ? .55 : .66), y = h * .74, e = Math.max(k * 1.6, w * .1); b.wall([[(x - e) / w, y / h], [(x + e) / w, y / h]]); b.fill(0, .84, 1, 1, 1); for (let i = 0; i < 10; i++) b.put('kiste', x, y - b.R - k * (i + .5), k);
    const a = Math.max(34, x - (w > h ? h * .36 : w * .4)), q = b.put('kugel', a, h * .5, k * 1.5); b.crew.rope(null, a, 6, q, a, q.y - q.r + 3, 1); } },
  rad: { name: 'Wasserrad', say: 'Nur das Gewicht des Wassers dreht das Rad.', build(b) {
    const { w, h } = b, r = Math.min(w * .36, h * .27); b.crew.wheel(w * .5, h * .5, r); b.tap(.5 + r * .52 / w, 1, 1); b.tap(.5 + r * .95 / w, 0, .8); b.limit = .2; b.fill(0, .88, 1, 1, 1); } },
  bruecke: { name: 'Hängebrücke', say: 'Stell etwas darauf oder zieh sie nach unten.', build(b) {
    const { w, h, U, crew } = b, x0 = w * .1, x1 = w * .9, y = h * .42, n = Math.max(7, Math.round((x1 - x0) / (U * .95))), l = (x1 - x0) / n * 1.035, t = Math.max(9, U * .22); b.wall([[0, .42], [.1, .42]]); b.wall([[.9, .42], [1, .42]]); b.fill(0, .74, .5, 1, 1); b.fill(.5, .74, 1, 1, 2); let last = null;
    for (let i = 0; i < n; i++) { const q = crew.box('brett', x0 + (i + .5) * (x1 - x0) / n, y + Math.sin((i + .5) / n * Math.PI) * h * .05, l - 3, t, { dens: 1.1 }); crew.pin(last, q, x0 + i * (x1 - x0) / n, y + Math.sin(i / n * Math.PI) * h * .05); last = q; } const e = crew.list[crew.list.length - 1]; crew.joints.push({ kind: 'pin', a: null, b: e, p: [x1, y], q: [(l) / 2, 0], ix: 0, iy: 0, iw: 0, a0: 0 });
    b.put('kiste', w * .42, h * .3, U * .9); b.put('kiste', w * .58, h * .26, U * .75); b.put('ball', w * .5, h * .12, U * .8); b.put('boot', w * .5, h * .66, U * (w > h ? 3.4 : 2.8)); } },
  wippe: { name: 'Wippe', say: 'Ist eine Wanne voll, kippt sie um. Und von vorn.', build(b) {
    const { w, h } = b, l = Math.min(w * .82, h * 1.15), y = .56, q = b.crew.scale(w / 2, h * y, l), k = (l / 2 - l * .075) / w; b.wall([[.5, y + 14 / h], [.5, 1]]); b.tap(.5 - k * .96, 1, .8, () => q.a > .05); b.tap(.5 + k * .96, 2, .8, () => q.a <= .05); b.limit = .2; b.fill(0, .93, 1, 1, 0); } },
  fall: { name: 'Wasserfall', say: 'Drei Farben treffen sich auf dem Weg nach unten.', build(b) {
    b.wall([[0, .24], [.3, .27], [.58, .33]]); b.wall([[1, .45], [.7, .48], [.4, .54]]); b.wall([[0, .66], [.3, .69], [.6, .75]]);
    b.tap(.07, 1, .7); b.tap(.24, 0, .7); b.tap(.85, 2, 1.1); b.limit = .3; } },
  wirbel: { name: 'Mischwirbel', say: 'Die Rührer falten die Farben ineinander.', build(b) {
    const n = clamp(Math.round(b.w / b.h * .9), 1, 3), r = Math.min(b.h * .24, b.w / n * .36); for (let i = 0; i < n; i++) b.wheel((i + .5) / n, .66, r, i % 2 ? -3.4 : 3.4);
    b.fill(0, .36, .34, 1, 0); b.fill(.34, .36, .67, 1, 1); b.fill(.67, .36, 1, 1, 2); } },
  uhr: { name: 'Sanduhr', say: 'Ist sie oben leer, dreht sie sich um.', build(b) {
    const q = Math.min(b.w, b.h * .72) * .43, k = q / b.w, g = b.tank.s * 3.4 / b.w, left = [[.5 - k, .04], [.5 - k, .2], [.5 - g, .47], [.5 - g, .53], [.5 - k, .8], [.5 - k, .96]];
    b.wall(left); b.wall(left.map(([x, y]) => [1 - x, y])); b.wall([[.5 - k, .04], [.5 + k, .04]]); b.wall([[.5 - k, .96], [.5 + k, .96]]); b.turns = true; const x = 16 / b.w, y = 16 / b.h; for (const e of [-1, 1]) { b.mass([.5 + e * (k + x), .04], [.5 + e * (k + x), .96]); b.mass([.5 - k, .5 + e * (.46 + y)], [.5 + k, .5 + e * (.46 + y)]); }
    const inside = (x, y) => Math.abs(x - .5) < (y < .2 ? k : lerp(k, g, (y - .2) / .27)); b.fill(.5 - k, .06, .5 + k, .47, 8, inside); } },
  tor: { name: 'Schleuse', say: 'Tipp auf ein Tor, dann geht es auf oder zu.', build(b) {
    b.gate(.34, .1, 1, .26, { at: 1.4 }); b.gate(.67, .1, 1, .26, { at: 5 }); b.fill(0, .22, .34, 1, 1); b.fill(.34, .55, .67, 1, 0); b.fill(.67, .86, 1, 1, 2);
    b.tap(.1, 1, 1, () => !b.gates[0].want && b.high(.17) > .24); b.drain = () => !b.gates[1].want && b.high(.84) < .84 ? [.7, 1] : null; } },
  pudding: { name: 'Wackelpudding', say: 'Zieh daran, wirf ihn, stapel ihn! Tipp auf die Herdplatte, dann schmilzt der Bär.', build(b) {
    const { w, h, U } = b, t = b.tank, wide = w > h, k = U * 1.75, y = wide ? .52 : .5, a = wide ? .5 : .42, l = (k * .75) / w; b.wall([[a - l, y], [a + l, y]]); b.wall([[1, y], [1 - l * 1.9, y]]); b.plate(1 - l * 1.75, 1, y, 34); b.plates[0].on = false;
    b.fill(0, .74, 1, 1, 5); const x = a * w, f = y * h - b.R; t.jello('pudding', x, f - k * .4, k, 0); t.jello('pudding', x, f - k * 1.2, k * .85, 2); t.jello('stern', w * (wide ? .16 : .2), h * .66, k, 4); if (wide) t.jello('pudding', w * .3, h * .5, k * 1.1, 1); t.jello('baer', w * (1 - l * .95), f - k * .62, k, 3); b.put('ball', w * (wide ? .72 : .75), h * .7, U); b.limit = .8; } },
  stress: { name: 'Stresstest', say: 'Wie viele Teilchen schafft dein Gerät? Zieh am Regler oder tipp auf „Von selbst“.', build(b) {
    b.swing = true; b.limit = .7; b.fill(0, .52, .34, 1, 1); b.fill(.34, .52, .67, 1, 5); b.fill(.67, .52, 1, 1, 2); } },
  leer: { name: 'Leer', say: 'Dein Becken. Gieß hinein, was du magst.', build() { } }
};

class Bench {
  constructor() {
    this.crew = new Bodies(); this.thing = 'kiste'; this.grab = null; this.line = null; this.TICK = 1 / 60; this.R = 5; this.OWN = 40; this.tank = new Tank(); Object.assign(this.tank, { crew: this.crew, vmax: 1600, swift: 9, kinds: true, drag: .1, blend: .0004, vivid: .6, part: .03, twice: true });
    this.x = this.y = this.w = this.h = 0; this.z = 1; this.pace = -1; this.open = false; this.scene = ''; this.view = 'farbe'; this.tool = 'pour'; this.panel = 'pour'; this.ink = 1; this.rub = false; this.still = false; this.slow = false; this.many = 0; this.wait = 0; this.ms = 0; this.fps = 60; this.steps = 0; this.poured = 0; this.hand = { on: false, x: 0, y: 0 }; this.crew.tank = this.tank; this.reset();
  }
  reset() { Object.assign(this, { walls: [], masses: [], gates: [], taps: [], wheels: [], plates: [], vents: [], drain: null, turns: false, swing: false, auto: null, spin: 0, dry: 0, limit: .62, cur: null, time: 0, grab: null, line: null }); this.crew.clear(); this.tank.cool(); this.tank.jells = []; this.tank.tug = null; this.tank.n = 0; this.tank.most = this.tank.cap; this.tank.fresh = true; this.tank.calm = 0; if (this.tank.dye) this.tank.dye.clear(); }

  /* ---- Bausteine der Szenen, alles in Anteilen von Breite und Höhe ---- */
  wall(p) { this.walls.push({ p, own: false }); }
  mass(...p) { this.masses.push(p); }                     // unsichtbar und dick: dahinter ist nichts, wohin Wasser entwischen könnte
  gate(u, from, to, lift, o) { this.gates.push({ u, from, to, lift, k: 0, want: false, ...o }); }      // Tor oder Damm; lift: so weit geht es hoch
  tap(u, ink, wide = 1, when) { this.taps.push({ u, ink, wide, when, on: true, due: 0 }); }
  plate(u0, u1, v, power = 130) { this.plates.push({ u0, u1, v, power, on: true }); this.tank.thaw(); }      // Herdplatte
  vent(u, v, every) { this.vents.push({ u, v, every, due: rand(0, every), on: true }); this.tank.thaw(); }      // hier steigen Blasen auf
  wheel(u, v, r, om) { this.wheels.push({ u, v, r: r / this.h, om, a: 0 }); }
  get U() { return clamp(Math.min(this.w, this.h) * .115, 30, 62); }      // Kantenlänge einer Kiste
  put(kind, x, y, k = this.U, o) { const c = this.crew; return kind === 'ball' || kind === 'kugel' ? c.ball(kind, x, y, k / 2, o) : kind === 'eis' ? (this.tank.thaw(), c.ice(x, y, k, o)) : kind === 'boot' ? c.boat(x, y - k * .15, k, o) : kind === 'brett' ? c.box(kind, x, y, k, Math.max(11, this.U * .27), o) : c.box(kind, x, y, k, kind === 'stein' ? k * .78 : k, o); }
  paint(i) { if (i > 4) return [WATER, OIL, HONEY, SAND, LAVA, GAS][i - 5]; if (RIG_INKS[i][1]) return paintOf(RIG_INKS[i][1]); const h = this.time * .5 % 3, a = [0, 2, 1].map(k => paintOf(RIG_INKS[k][1])), j = h | 0, k = h - j; return a[j].map((v, m) => lerp(v, a[(j + 1) % 3][m], k)); }
  fill(u0, v0, u1, v1, ink, inside, heat) {
    const t = this.tank, s = t.s, p = heat === undefined ? this.paint(ink) : Object.assign([], this.paint(ink), { heat }), x0 = Math.max(u0 * this.w, 0) + s * .5, x1 = u1 * this.w - s * .3; if (heat !== undefined) t.thaw(); this.lay();
    for (let y = v1 * this.h - s * .5; y > v0 * this.h; y -= s * .97) for (let x = x0; x < x1; x += s * .99) if (t.n < t.cap && this.clear(x, y) > s * .45 && (!inside || inside(x / this.w, y / this.h))) t.add(x, y, 0, 0, p);
  }
  clear(x, y) { const L = this.tank.land; return L ? L.d[clamp(Math.round(y / L.G), 0, L.H - 1) * L.W + clamp(Math.round(x / L.G), 0, L.W - 1)] : 14; }      // Abstand zum nächsten Festen
  high(u) { return this.tank.surface(u * this.w) / this.h; }      // Wasserstand an dieser Stelle, 0 oben

  /* ---- Aufbau ---- */
  /* Stresstest: feste Zahl an Teilchen statt der passenden für dieses Gerät */
  crowd(n) {
    this.many = n ? Math.round(clamp(n, 2000, 60000) / 100) * 100 : 0; this.level = -1; if (this.w) this.size(this.x, this.y, this.w, this.h); this.tank.most = this.most; this.ms *= .8;
  }
  rush(now) {                                             // von selbst: immer mehr, bis es ruckelt
    const a = this.auto; if (!a || now - a.at < 1700) return; a.at = now; if (this.fps > 52 && this.ms < 13 && this.many < 60000) { a.best = this.many; const s = this.scene; this.crowd(this.many * 1.25); this.reset(); RIG_SCENES[s].build(this); this.lay(); this.tank.most = this.most; this.auto = a; } else { if (a.best) this.crowd(a.best); this.auto = null; toast('Dein Gerät schafft ' + num(a.best || this.many) + ' Teilchen mit 60 Bildern je Sekunde.'); } this.show();
  }
  get stiff() { const c = this.crew; return c.list.some(b => b.fixed) || c.joints.some(j => j.kind === 'pin') || this.tank.jells.length > 0; }      // Räder, Brücken und Pudding passen nur neu gebaut
  size(x, y, w, h, few = 1) {
    this.x = x; this.y = y; this.z = 1; this.pace = Pace.grain; if (w === this.w && h === this.h && this.tank.cap && this.level === Pace.grain) return; const soft = w === this.w && h === this.h && this.level > 0 && !!this.tank.cap; this.w = w; this.h = h; this.level = Pace.grain;
    const crew = this.crew, back = this.tank.jells.length > 0 || !soft && this.stiff; crew.fit(w, h); crew.MOST = [48, 32, 20][Pace.level];
    const cap = this.many ? Math.ceil(this.many * 1.3) : Math.floor(clamp(5400 * Math.sqrt(w * h / 3e5), 3600, 7600) * Pace.grain * few), s = Math.sqrt(w * h * .62 / cap / .95); this.R = clamp(s * .9, 5, 8); this.tank.fit(0, 0, w, h, s, cap, Math.min(1.6, Math.sqrt((Pace.level ? 5e5 : 1.1e6) / (w * h)))); if (back && this.scene) this.load(this.scene); else { this.lay(); if (soft) this.tank.most = this.most; }      // Räder und Brücken passen nur neu gebaut. Wird es bloß sparsamer (soft), bleibt alles stehen, wie es ist
  }
  layout() {
    const short = view.ch < 480, W = view.cw, H = view.ch, side = short ? Math.min(300, W * .36) + 12 : 0, [top, low] = Pad.room('rgBack', 'rgTools', short ? 58 : 66, short ? 10 : 158, 10, 8, true), h = Math.round(H - top - low), w = Math.round(Math.min(W - 20 - side, h * 2.1));
    if (this.open && this.scene && this.w && (w !== this.w || h !== this.h) && this.stiff) {      // gedreht oder geteilt: Was gerade läuft, bleibt, wie es ist, und wird nur größer oder kleiner gezeigt. Die nächste Szene füllt wieder alles
      const z = this.z = Math.min(w / this.w, h / this.h); this.pace = Pace.grain; this.x = Math.round((W - side - this.w * z) / 2 + (short ? 2 : 0)); this.y = Math.round(top + (h - this.h * z) / 2); return;
    }
    this.size(Math.round((W - side - w) / 2 + (short ? 2 : 0)), top, w, h);
  }
  start() { this.open = true; this.last = 0; this.layout(); if (!this.scene) this.load(this.want || 'damm'); this.show(); }
  leave() { if (!this.open) return; this.open = false; this.let(); this.hand.on = false; this.cur = null; }
  load(id) {
    if (this.z !== 1) { this.scene = ''; this.layout(); }
    if (id === 'stress' ? !this.many : this.many) { this.scene = ''; this.crowd(id === 'stress' ? Math.max(6000, this.tank.cap) : 0); } if (this.panel === 'stress' && id !== 'stress') this.panel = 'scene'; else if (id === 'stress') this.panel = 'stress';
    this.scene = id; this.reset(); RIG_SCENES[id].build(this); this.lay(); this.tank.most = this.most; if (this.still) this.still = false; }
  get most() { return Math.min(this.tank.cap, Math.floor(this.limit * this.w * this.h / this.tank.area)); }
  px(p) { return [p[0] * this.w, p[1] * this.h]; }
  end(g) { return lerp(g.to, Math.max(g.from, g.to - g.lift), g.k) * this.h; }      // Unterkante eines Tors
  lay() {
    const t = this.tank; if (!t.cap) return; t.ground(); this.crew.land = t.land; this.crew.still = 0;
    for (const q of this.walls) { q.px = q.p.map(p => this.px(p)); for (let i = 1; i < q.px.length; i++) t.block(...q.px[i - 1], ...q.px[i], this.R); if (q.px.length === 1) t.block(...q.px[0], ...q.px[0], this.R); }
    for (const [a, b] of this.masses) t.block(...this.px(a), ...this.px(b), 18);
    for (const g of this.gates) if (this.end(g) > g.from * this.h + 2) t.block(g.u * this.w, g.from * this.h, g.u * this.w, this.end(g), 6);
  }

  /* ---- Bedienen ---- */
  spot(e) { return [(e.clientX - this.x) / this.z, (e.clientY - this.y) / this.z]; }
  down(e) {
    const [x, y] = this.spot(e); if (x < -8 || x > this.w + 8 || y < -8 || y > this.h + 8 || this.spin) return;
    const g = this.gates.find(g => !g.gone && Math.abs(x - g.u * this.w) < 22 && y > g.from * this.h - 20 && y < this.end(g) + 24); if (g) { g.want = !g.want; g.at = 0; Sound.glug(g.want ? .7 : .3); return; }
    const o = this.plates.find(q => x > q.u0 * this.w - 10 && x < q.u1 * this.w + 10 && Math.abs(y - q.v * this.h - 8) < 20) || this.vents.find(q => Math.hypot(x - q.u * this.w, y - q.v * this.h) < 24); if (o) { o.on = !o.on; this.tank.thaw(); Sound.pick(); return; }
    const p = this.taps.find(p => Math.hypot(x - p.u * this.w, y - 14) < 28); if (p) { p.on = !p.on; Sound.pick(); return; }
    Object.assign(this.hand, { on: true, x, y, due: 0 }); const c = this.crew, thing = this.tool === 'body' && this.thing, b = this.tool === 'stir' || thing ? c.at(x, y, 10) : null;
    if (thing === 'seil') { const q = b && !b.thin ? b : null; this.line = { a: q, p: q ? q.local(x, y) : [x, y], x, y }; return; }
    if (b) { this.grab = c.hold(b, x, y); Sound.pick(); return; } if ((this.tool === 'stir' || thing) && this.tank.take(x, y)) { Sound.glug(.6); return; }
    if (thing === 'pudding') { const t = this.tank; if (t.jells.length >= 8) { this.hand.on = false; toast('Acht Puddings sind genug. Unter „Wand“ kannst du welche löschen.'); return; } const g = t.jello(['pudding', 'stern', 'baer'][this.served = ((this.served || 0) + 1) % 3], x, y, this.U * 1.75, Math.random() * JELLOS.length | 0); t.tug = { g, qx: 0, qy: 0, x, y }; Sound.glug(.4); return; }
    if (thing) { if (c.count >= c.MOST) { this.hand.on = false; toast('Mehr Körper passen nicht hinein. Unter „Wand“ kannst du welche löschen.'); return; } const q = this.put(thing, clamp(x, 20, this.w - 20), clamp(y, 20, this.h - 20), thing === 'boot' ? this.U * 3 : thing === 'brett' ? this.U * 2.4 : this.U, { own: true }); this.grab = c.hold(q, q.x, q.y); Sound.pick(); return; }
    if (this.tool === 'wall') { if (this.rub) { this.erase(x, y); return; } if (this.walls.filter(q => q.own).length >= this.OWN) { toast('Mehr Wände passen nicht hinein. Lösch zuerst eine.'); return; } this.cur = { p: [this.rel(x, y)], own: true }; this.cur.px = [this.px(this.cur.p[0])]; this.walls.push(this.cur); }
  }
  rel(x, y) { return [clamp(x / this.w, 0, 1), clamp(y / this.h, 0, 1)]; }
  move(e) {
    const h = this.hand; if (!h.on) return;
    for (const z of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = this.spot(z); h.x = x; h.y = y; if (this.tank.tug) { this.tank.tug.x = clamp(x, 4, this.w - 4); this.tank.tug.y = clamp(y, 4, this.h - 4); } if (this.grab) this.grab.p = [clamp(x, 4, this.w - 4), clamp(y, 4, this.h - 4)]; if (this.line) { this.line.x = clamp(x, 2, this.w - 2); this.line.y = clamp(y, 2, this.h - 2); } if (this.tool !== 'wall') continue; if (this.rub) { this.erase(x, y); continue; }
      const q = this.cur, l = q && q.px[q.px.length - 1], p = this.rel(x, y), a = this.px(p); if (!q || q.p.length > 150 || Math.hypot(a[0] - l[0], a[1] - l[1]) < 6) continue; q.p.push(p); q.px.push(a); this.tank.block(...l, ...a, this.R);
    }
  }
  let() {                                                 // losgelassen: Körper fällt oder fliegt weiter, das Seil wird festgemacht
    const c = this.crew, l = this.line; this.tank.tug = null; if (this.grab) c.free(this.grab); this.grab = this.line = null; if (!l) return; const p = l.a ? l.a.world(...l.p) : l.p, at = c.at(l.x, l.y, 8), b = at && !at.thin && at !== l.a ? at : null;
    if (Math.hypot(l.x - p[0], l.y - p[1]) < 26 || !l.a && !b) { toast('Zieh das Seil von einem Körper zu einem anderen oder an eine freie Stelle.'); return; } if (c.joints.filter(j => j.nodes).length >= 10) { toast('Mehr Seile passen nicht hinein.'); return; } c.rope(l.a, p[0], p[1], b, l.x, l.y); Sound.drop();
  }
  up(e) { this.let(); const q = this.cur; this.hand.on = false; this.cur = null; if (!q) return; if (q.p.length < 2 || e && e.palm) this.walls.pop(); else Sound.drop(); this.lay(); }
  erase(x, y) { const b = this.crew.at(x, y, 5); if (b) { this.crew.away(b); Sound.drop(); } const g = this.tank.jells.length && this.tank.jellAt(x, y, 4); if (g && g.g) { this.tank.spoon(g.g); Sound.drop(); }
    const l = this.tank.rocks, m = l.length; if (m) { this.tank.rocks = l.filter(q => Math.hypot(q.x - x, q.y - y) > 16); if (m !== this.tank.rocks.length) { this.tank.bake = 1; this.lay(); } }
    const n = this.walls.length; this.walls = this.walls.filter(q => !q.px.some((p, i) => i && Worlds.near(x, y, ...q.px[i - 1], ...p) < 14)); if (n !== this.walls.length) { this.lay(); Sound.drop(); } }
  empty() {                                               // erst das Wasser, dann auch alles Feste
    Sound.drop(); if (this.tank.n) { this.tank.n = 0; this.tank.jells = []; this.tank.fresh = true; if (this.tank.dye) this.tank.dye.clear(); if (this.crew.list.length || this.walls.length || this.taps.length || this.wheels.length || this.gates.length) toast('Noch einmal „Leeren“ räumt auch alles andere weg.'); for (const p of this.taps) p.on = false; this.spin = 0; return; }
    this.load('leer'); this.show();
  }

  /* ---- Ablauf ---- */
  step() {
    if (!this.open || this.still) return; if (this.pace !== Pace.grain) this.layout(); this.wait += DT; if (this.wait < this.TICK - 1e-6) return; this.wait = Math.min(this.TICK, this.wait - this.TICK); this.tick(this.TICK * (this.slow ? .25 : 1));
  }
  tick(dt) {
    const t = this.tank, h = this.hand; this.time += dt; this.steps++; t.most = this.most;
    if (this.spin) { this.spin += dt / 1.1; if (this.spin >= 1) this.flip(); return; }
    let moved = false; for (const g of this.gates) { if (g.at && this.time > g.at) { g.want = true; g.at = 0; Sound.glug(.6); } const k = clamp(g.k + (g.want ? dt : -dt) * (g.gone ? 5 : 1.6), 0, 1); if (k !== g.k) { g.k = k; moved = true; } } if (moved) this.lay();
    for (const p of this.taps) if (p.on && (!p.when || p.when())) this.jet(p, p.u * this.w, 24, this.paint(p.ink), dt, p.wide);
    if (this.drain) { const d = this.drain(); if (d) for (let k = 0; k < 3; k++) { let q = -1; for (let i = 0; i < 40; i++) { const j = Math.random() * t.n | 0; if (!t.gel[j] && t.x[j] > d[0] * this.w && t.x[j] < d[1] * this.w && (q < 0 || t.y[j] > t.y[q])) q = j; } if (q >= 0) t.drop(q); } }
    if (h.on && this.tool === 'pour' && h.y > 0 && this.clear(h.x, h.y) > 0) { const n = t.n; this.jet(h, clamp(h.x, 4, this.w - 4), clamp(h.y, 4, this.h - 6), this.paint(this.ink), dt, 1); this.poured += dt; if (n < 40) t.calm = 0; }
    const f = Touch.finger, stir = this.tool === 'stir' && !this.grab && !t.tug && f && (h.on || Touch.kind === 'mouse'); const at = stir && this.spot({ clientX: f.x, clientY: f.y }); t.finger = stir ? { x: at[0], y: at[1], vx: f.vx / this.z, vy: f.vy / this.z, r: Math.max(36, Math.min(this.w, this.h) * .1) } : null;
    t.movers = []; for (const q of this.wheels) { q.a += q.om * dt; for (const [e, k] of [[1, .5], [.55, .4]]) for (const s of [0, Math.PI]) { const r = q.r * this.h * e, a = q.a + s, c = Math.cos(a), n = Math.sin(a); t.movers.push({ x: q.u * this.w + c * r, y: q.v * this.h + n * r, vx: -n * r * q.om, vy: c * r * q.om, r: q.r * this.h * .34, k }); } }
    if (this.plates.length) t.stoves = this.plates.map(q => ({ x0: q.u0 * this.w, x1: q.u1 * this.w, y: q.v * this.h - this.R, power: q.power, on: q.on }));
    for (const q of this.vents) if (q.on && t.airs.length < 60 && (q.due -= dt) < 0) { q.due = q.every * rand(.6, 1.5); const r = rand(4, 10); t.bubble(q.u * this.w + rand(-9, 9), q.v * this.h - r, Math.PI * r * r); }
    t.probe = this.view === 'druck'; const began = performance.now(), m = Math.hypot(Tilt.px, Tilt.py) / 1000;
    const c = this.crew, gx = Tilt.ax + (this.swing ? Math.sin(this.time * 1.5) * 620 : 0), gy = Tilt.ay; c.gx = gx; c.gy = gy; if (!t.step(dt, gx, gy, Math.min(.01, Tilt.shake * .008 + m * .001))) c.step(dt, gx, gy); t.gx = gx; t.gy = gy; t.warmth(dt); if (t.pop) { if (this.time > (this.plop || 0)) { this.plop = this.time + .09; Sound.glug(clamp(t.pop / 26, .15, .8)); } t.pop = 0; } if (c.loud > 90 && this.time > (this.hush || 0)) { this.hush = this.time + .07; Sound.knock(c.loud / 700); } this.ms += (performance.now() - began - this.ms) * .06;
    if (this.turns && t.n) { let up = 0; for (let i = 0; i < t.n; i++) if (t.y[i] < this.h * .47) up++; this.dry = up < t.n * .012 ? this.dry + dt : 0; if (this.dry > 1.2) { this.dry = 0; this.spin = .001; } }
  }
  jet(q, x, y, p, dt, wide) {                             // Reihe für Reihe, so fällt der Strahl glatt
    if (p.air) { q.puff = (q.puff || 0) - dt; if (q.puff < 0) { q.puff = .11; const r = rand(4, 11) * Math.min(1.3, wide); if (this.tank.at(x, y) > .5 && this.tank.airs.length < 60) this.tank.bubble(x + rand(-6, 6), y, Math.PI * r * r); } return; }
    const t = this.tank, s = t.s, v = 300, m = Math.max(1, Math.round(clamp(this.w * .022, 7, 15) * wide / s)); q.due = Math.min(3, (q.due || 0) + v * dt / s);
    for (; q.due >= 1; q.due--) for (let i = -m; i <= m; i++) { const a = x + i * s * .98, b = y + (q.due - 1) * s; if (a > 1 && a < this.w - 1 && this.clear(a, b) > s * .3) t.add(a, Math.min(b, this.h - 2), rand(-3, 3), v, p); }
  }
  flip() {                                                // die Sanduhr steht Kopf: jedes Teilchen auf die andere Seite
    const t = this.tank; this.spin = 0; this.let(); this.crew.turn(); for (let i = 0; i < t.n; i++) { t.x[i] = this.w - t.x[i]; t.y[i] = this.h - t.y[i]; t.vx[i] = t.vy[i] = 0; } for (const q of t.rocks) { q.x = this.w - q.x; q.y = this.h - q.y; } if (t.rocks.length) this.lay(); t.fresh = true; t.calm = 0; if (t.dye) t.dye.clear();
  }
  pause(on = !this.still) { this.still = on; Sound.pick(); this.show(); }
  once() { this.still = true; this.tick(this.TICK); this.show(); Sound.tone(660, 660, .05, .08); }

  /* ---- Leisten ---- */
  use(k) { if (k === 'clear') { this.empty(); return; } this.panel = k; if (['pour', 'wall', 'body', 'stir'].includes(k)) this.tool = k; Sound.pick(); this.show(); }
  show() {
    for (const k of ['pour', 'wall', 'body', 'stir', 'scene', 'view']) $('rg-' + k).setAttribute('aria-pressed', String(this.panel === k || k === 'scene' && this.panel === 'stress')); $('rgPause').setAttribute('aria-pressed', String(this.still)); $('rgPause').setAttribute('aria-label', this.still ? 'Weiter' : 'Anhalten'); $('rgSlow').setAttribute('aria-pressed', String(this.slow));
    const box = $('rgPick'), add = (label, on, act, css, pic) => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); if (css) { const i = document.createElement('i'); i.className = 'drip'; i.style.background = css; b.append(i); } if (pic) b.append(pic); s.textContent = label; b.append(s); b.onclick = () => { Sound.pick(); act(); this.show(); }; box.append(b); }; box.textContent = '';
    if (this.panel === 'pour') RIG_ORDER.forEach(i => add(RIG_INKS[i][0], this.ink === i, () => { this.ink = i; }, RIG_INKS[i][1] || 'conic-gradient(#ffd21f, #ff2d45, #1f6bff, #ffd21f)'));
    if (this.panel === 'wall') { add('Malen', !this.rub, () => { this.rub = false; }); add('Löschen', this.rub, () => { this.rub = true; }); }
    if (this.panel === 'body') for (const k in RIG_THINGS) add(RIG_THINGS[k], this.thing === k, () => { this.thing = k; }, '', Bench.icon(k));
    if (this.panel === 'stir') { const p = document.createElement('p'); p.textContent = 'Fahr mit dem Finger durch das Wasser oder pack einen Körper.'; box.append(p); }
    if (this.panel === 'scene') for (const k in RIG_SCENES) add(RIG_SCENES[k].name, this.scene === k, () => { this.load(k); Coach.know('rig'); toast(RIG_SCENES[k].say); });
    if (this.panel === 'stress') {
      const l = document.createElement('label'), s = document.createElement('span'), i = document.createElement('input'), tell = () => { s.textContent = num(this.many) + ' Teilchen'; }; l.className = 'many'; i.type = 'range'; i.min = 0; i.max = 100; i.step = 1; i.value = Math.round(Math.log(this.many / 2000) / Math.log(30) * 100); tell();
      i.oninput = () => { this.auto = null; this.crowd(2000 * 30 ** (i.value / 100)); tell(); }; l.append(s); l.append(i); box.append(l); add(this.auto ? 'Halt' : 'Von selbst', !!this.auto, () => { this.auto = this.auto ? null : { at: performance.now(), best: 0 }; });
    }
    if (this.panel === 'view') for (const k in RIG_VIEWS) add(RIG_VIEWS[k], this.view === k, () => { this.view = k; });
    Pad.edge(box);
    this.count(true);
  }
  count(now) {                                            // die Zahlen oben, viermal je Sekunde
    const at = performance.now(); if (this.last) this.fps += (1000 / Math.max(1, at - this.last) - this.fps) * .05; if (!now) { this.last = at; this.rush(at); } if (!now && at - (this.told || 0) < 250) return; this.told = at;
    this.facts = [num(this.tank.n) + ' Teilchen', ...this.crew.count + this.tank.jells.length ? [num(this.crew.count + this.tank.jells.length) + ' Körper'] : [], ...this.still ? ['Schritt ' + num(this.steps)] : [this.ms.toFixed(1).replace('.', ',') + ' ms je Schritt', Math.round(this.fps) + ' Bilder je Sekunde']]; $('rgStat').textContent = this.still ? 'Angehalten' : this.slow ? 'Zeitlupe' : RIG_SCENES[this.scene || 'leer'].name;
  }

  /* ---- Bild ---- */
  heat(k) { const n = RIG_HEAT.length - 1, a = clamp(k, 0, 1) * n, i = Math.min(n - 1, a | 0), f = a - i, p = RIG_HEAT[i], q = RIG_HEAT[i + 1]; return [0, 1, 2].map(m => Math.round(lerp(p[m], q[m], f))); }
  dots(c, view) {                                         // jedes Teilchen als Punkt, in seiner Farbe, nach Tempo oder nach Druck
    const t = this.tank, { w, h } = this, q = Math.min(view.dpr || 1, 2, Math.sqrt(1.8e6 / (w * h))) * ((view.dpr || 1) < 1.5 ? 1.5 : 1), W = Math.ceil(w * q), H = Math.ceil(h * q), key = [W, H, t.s].join();
    if (this.key !== key) {
      this.key = key; const v = this.sheet = this.sheet || document.createElement('canvas'); v.width = W; v.height = H; this.g2 = v.getContext('2d'); this.img = this.g2.createImageData(W, H); this.pix = new Uint32Array(this.img.data.buffer);
      const r = t.s * q * .43, R = Math.ceil(r + 1); this.stamps = Array.from({ length: 16 }, (_, i) => { const l = [], a = (i & 3) / 4, b = (i >> 2) / 4; for (let y = -R; y <= R + 1; y++) for (let x = -R; x <= R + 1; x++) { const e = clamp(r + .5 - Math.hypot(x + .5 - a, y + .5 - b), 0, 1); if (e > .05) l.push(x, y, Math.round(e * 255)); } return l; });
      this.ramp = this.ramp || Array.from({ length: 256 }, (_, i) => { const [r, g, b] = this.heat(i / 255); return b << 16 | g << 8 | r; });
    }
    const { pix, stamps, ramp } = this, o = [0, 0, 0], kind = this.view, top = this.h * .8 * 1000; pix.fill(0);
    for (let i = 0; i < t.n; i++) {
      let col; if (kind === 'tempo') col = ramp[Math.min(255, Math.hypot(t.vx[i], t.vy[i]) * .42 | 0)]; else if (kind === 'waerme') { const q = t.heat[i]; col = ramp[clamp(q < 100 ? q * 1.75 : 175 + (q - 100) * .08, 0, 255) | 0]; } else if (kind === 'druck') col = ramp[clamp(this.press(t.x[i], t.y[i]) / top * 255 | 0, 0, 255)]; else { paintRgb(t.r[i], t.ye[i], t.b[i], t.top[i], o); vividRgb(o, t.vivid); col = o[2] << 16 | o[1] << 8 | o[0]; }
      const x = t.x[i] * q, y = t.y[i] * q, a = x | 0, b = y | 0, l = stamps[((y - b) * 4 | 0) * 4 + ((x - a) * 4 | 0)];
      for (let k = 0; k < l.length; k += 3) { const u = a + l[k], v = b + l[k + 1]; if (u < 0 || v < 0 || u >= W || v >= H) continue; const z = v * W + u, e = l[k + 2]; if (e > pix[z] >>> 24) pix[z] = (e << 24 | col) >>> 0; }
    }
    this.g2.putImageData(this.img, 0, 0); c.drawImage(this.sheet, 0, 0, W / q, H / q);
  }
  press(x, y) {                                           // Druck an einer Stelle, weich zwischen den Zellen
    const t = this.tank, P = t.head; if (!P || P.length !== t.W * t.H) return 0; const a = clamp((x - t.gx0) / t.C - .5, 0, t.W - 1.001), b = clamp((y - t.gy0) / t.C - .5, 0, t.H - 1.001), i = a | 0, j = b | 0, e = a - i, f = b - j, c = j * t.W + i; let s = 0, w = 0;
    for (const [d, k] of [[c, (1 - e) * (1 - f)], [c + 1, e * (1 - f)], [c + t.W, (1 - e) * f], [c + t.W + 1, e * f]]) if (t.open[d]) { s += P[d] * k; w += k; } return w ? s / w : 0;
  }
  mesh(c) {                                               // das Gitter: nasse Zellen und wohin es in ihnen strömt
    const t = this.tank, { W, H, C, gx0, gy0, den, rest, u, v } = t, m = C < 11 ? 2 : 1, D = C * m; c.fillStyle = 'rgba(70, 150, 255, .3)'; c.beginPath(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (den[j * W + i] / rest > .35) c.rect(gx0 + i * C, gy0 + j * C, C - .6, C - .6); c.fill();
    c.strokeStyle = 'rgba(190, 215, 255, .13)'; c.lineWidth = 1; c.beginPath(); for (let i = 1; i < W; i++) { c.moveTo(gx0 + i * C, 0); c.lineTo(gx0 + i * C, this.h); } for (let j = 1; j < H; j++) { c.moveTo(0, gy0 + j * C); c.lineTo(this.w, gy0 + j * C); } c.stroke();
    const slow = [], fast = []; for (let j = 1; j < H - 1; j += m) for (let i = 1; i < W - 1; i += m) {
      let a = 0, b = 0, n = 0; for (let q = j; q < Math.min(H - 1, j + m); q++) for (let p = i; p < Math.min(W - 1, i + m); p++) { const z = q * W + p; if (den[z] / rest < .35) continue; a += (u[z] + u[z + 1]) / 2; b += (v[z] + v[z + W]) / 2; n++; } if (!n) continue; a /= n; b /= n;
      const l = Math.hypot(a, b), k = Math.min(D * 1.7, l * D / 150) / (l || 1), x = gx0 + i * C + D / 2, y = gy0 + j * C + D / 2; (l > 170 ? fast : slow).push(x, y, x + a * k, y + b * k, k * l);
    }
    c.lineCap = 'round'; for (const [list, col, wide] of [[slow, '#bfe3ff', 1.4], [fast, '#ffe14a', 2]]) { c.strokeStyle = c.fillStyle = col; c.lineWidth = wide; c.beginPath(); for (let i = 0; i < list.length; i += 5) if (list[i + 4] > 1.5) { const [x, y, a, b, l] = list.slice(i, i + 5), dx = (a - x) / l, dy = (b - y) / l, e = Math.min(4, l * .5); c.moveTo(x, y); c.lineTo(a, b); if (l > 5) { c.moveTo(a - dx * e - dy * e * .7, b - dy * e + dx * e * .7); c.lineTo(a, b); c.lineTo(a - dx * e + dy * e * .7, b - dy * e - dx * e * .7); } } c.stroke(); }
  }
  stage(c) {
    const { w, h } = this, spin = this.spin ? (1 - Math.cos(Math.PI * this.spin)) / 2 * Math.PI : 0; c.save(); c.lineCap = c.lineJoin = 'round';
    if (spin) { c.translate(w / 2, h / 2); c.rotate(spin); c.translate(-w / 2, -h / 2); }
    const T = this.tank, own = this.view === 'farbe', sun = own ? this.back(c) : null, warm = T.heats && own; T.crag(c); for (const q of this.plates) Bench.stove(c, q.u0 * w, q.u1 * w, q.v * h, q.on);
    if (own) T.show(c, 1, { shade: .3, gx: Tilt.gx, gy: Tilt.gy, fine: 2, sun }, null); else if (this.view === 'gitter') this.mesh(c); else this.dots(c, view);
    if (warm) T.glow(c, .5); if (own) T.jelly(c); if (own) { Wood.draw(c, this.crew); if (T.n && this.crew.list.length) T.stamp(c, .2); } else Wood.xray(c, this.crew, this.view === 'druck');
    if (T.heats) T.haze(c); for (const q of this.vents) { const x = q.u * w, y = q.v * h; c.fillStyle = '#6d59b8'; c.beginPath(); c.roundRect(x - 13, y - 1, 26, 9, 4); c.fill(); c.fillStyle = '#d9d0ff'; for (const e of [-7, 0, 7]) { c.beginPath(); c.arc(x + e, y + 2, 1.7, 0, 7); c.fill(); } }
    for (const q of this.wheels) { const x = q.u * w, y = q.v * h, r = q.r * h; for (const e of [0, 1]) { const a = q.a + e * Math.PI, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; River.tube(c, [[x, y], [u, v]], 4, '#f4f0ff', '#a99be0'); const n = [-Math.sin(a) * r * .3, Math.cos(a) * r * .3]; River.tube(c, [[u - n[0], v - n[1]], [u + n[0], v + n[1]]], 5, '#fff3c4', '#ffb52b'); } c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#6d59b8'; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
    for (const q of this.walls) if (q.px && q.px.length > 1) River.tube(c, q.px, this.R, '#f4f0ff', q.own ? '#8fd0ff' : '#a99be0');
    for (const g of this.gates) { const x = g.u * w, y = g.from * h, e = this.end(g); if (e > y + 2) River.tube(c, [[x, y], [x, e]], 6, '#fff3c4', '#ffb52b'); if (!g.gone) { c.fillStyle = g.want ? '#7dffb0' : '#ff7a8c'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); } }
    for (const p of this.taps) { const x = p.u * w, r = Math.max(9, clamp(w * .022, 7, 15) * p.wide + 6); c.globalAlpha = p.on ? 1 : .5; River.tube(c, [[x, -8], [x, 18]], r, '#f4f0ff', '#a99be0'); c.fillStyle = RIG_PIPE(p.ink); c.fillRect(x - r + 1.5, 6, r * 2 - 3, 6); c.globalAlpha = 1; }
    const l = this.line; if (l) { const p = l.a ? l.a.world(...l.p) : l.p; c.strokeStyle = '#ffe08a'; c.lineWidth = 3; c.setLineDash([7, 6]); c.beginPath(); c.moveTo(...p); c.lineTo(l.x, l.y); c.stroke(); c.setLineDash([]); } const j = this.grab; if (j) { const p = j.b.world(...j.q); c.strokeStyle = 'rgba(255, 255, 255, .7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(...p); c.lineTo(...j.p); c.stroke(); c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.stroke(); } c.restore();
  }
  legend(c) {                                             // links oben die Zahlen, rechts oben, was die Farben bedeuten
    const z = Pad.z / this.z, W = this.w / z; c.save(); c.scale(z, z);
    if (this.facts) { c.font = '700 12px system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const k = Math.max(...this.facts.map(q => c.measureText(q).width)); c.fillStyle = 'rgba(12, 5, 38, .6)'; c.beginPath(); c.roundRect(7, 7, k + 18, this.facts.length * 16 + 9, 11); c.fill(); c.fillStyle = '#efe8ff'; this.facts.forEach((q, i) => c.fillText(q, 16, 23 + i * 16)); }
    if (!['tempo', 'druck', 'waerme'].includes(this.view)) { c.restore(); return; } const [lo, hi] = { tempo: ['langsam', 'schnell'], druck: ['wenig', 'viel'], waerme: ['kalt', 'heiß'] }[this.view]; const l = 92, x = W - l - 14, y = 14, g = c.createLinearGradient(x, 0, x + l, 0); for (let i = 0; i <= 5; i++) g.addColorStop(i / 5, 'rgb(' + this.heat(i / 5).join() + ')'); c.fillStyle = 'rgba(12, 5, 38, .6)'; c.beginPath(); c.roundRect(x - 8, y - 7, l + 16, 36, 11); c.fill(); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, l, 8, 4); c.fill();
    c.fillStyle = '#efe8ff'; c.font = '700 12px system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillText(lo, x, y + 22); c.textAlign = 'right'; c.fillText(hi, x + l, y + 22); c.restore();
  }
  /* Rückwand mit Schatten; aus derselben Karte malt dye.js Strahlen, Lichtnetz und Schatten ins Wasser */
  back(c) { const { w, h } = this, line = this.walls.filter(q => q.px && q.px.length > 1).map(q => [q.px, this.R * 2]); for (const g of this.gates) { const e = this.end(g); if (e > g.from * h + 2) line.push([[[g.u * w, g.from * h], [g.u * w, e]], 12]); } return Stoff.back(c, this, w, h, this.crew, line); }
  glass(c, f) { c.save(); c.beginPath(); c.roundRect(-2, -2, this.w + 4, this.h + 4, 16); c.clip(); c.fillStyle = this.view === 'farbe' ? '#3d4f88' : 'rgba(10, 6, 40, .55)'; c.fillRect(-2, -2, this.w + 4, this.h + 4); f(); c.restore(); c.lineWidth = 2; c.strokeStyle = 'rgba(255, 255, 255, .34)'; c.beginPath(); c.roundRect(-2, -2, this.w + 4, this.h + 4, 16); c.stroke(); }
  draw(c) {
    if (Screens.seen !== 'rig' || !this.tank.cap) return; River.sky(c, 226); const d = view.dpr, z = d * this.z; c.setTransform(z, 0, 0, z, this.x * d, this.y * d);
    const k = this.still ? 1 : clamp(this.wait / this.TICK, 0, 1); this.tank.ahead = (k - 1) * this.TICK * (this.slow ? .25 : 1); this.crew.show(k); this.glass(c, () => { this.stage(c); this.legend(c); }); this.crew.hide(); c.setTransform(d, 0, 0, d, 0, 0); this.count();
  }
  static stove(c, x0, x1, y, on) {                       // Herdplatte mit glühenden Stäben
    c.fillStyle = '#2b2440'; c.beginPath(); c.roundRect(x0 - 10, y + 3, x1 - x0 + 20, 15, 6); c.fill(); const n = Math.max(3, Math.round((x1 - x0) / 34)); c.save(); if (on) { c.shadowColor = '#ff5a1a'; c.shadowBlur = 14; } c.strokeStyle = on ? '#ff7a2e' : '#6a5f86'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < n; i++) { const a = x0 + (i + .2) / n * (x1 - x0), e = x0 + (i + .8) / n * (x1 - x0); c.moveTo(a, y + 10); c.lineTo(e, y + 10); } c.stroke(); c.restore();
  }
  static icon(kind) {                                     // kleines Bild für die Leiste
    const v = document.createElement('canvas'), c = v.getContext('2d'); v.width = 90; v.height = 60; v.className = 'pic'; c.setTransform(2, 0, 0, 2, 45, 30); const w = new Bodies(); if (kind === 'pudding') { const k = 27, g = { kind, k, css: '', c: channels(JELLOS[0][0]), a: 0 }; g.skin = Mold.get(kind).map(p => [p[0] * k, p[1] * k]); Mold.draw(c, g, q => q); return v; } if (kind === 'seil') { c.strokeStyle = '#6b4320'; c.lineWidth = 5; const l = () => { c.beginPath(); c.moveTo(-17, -9); c.bezierCurveTo(-8, 14, 6, 14, 17, -9); c.stroke(); }; l(); c.strokeStyle = '#e9c48a'; c.lineWidth = 2.6; l(); return v; }
    const b = kind === 'ball' ? w.ball(kind, 0, 0, 12) : kind === 'eis' ? w.ice(0, 0, 25) : kind === 'boot' ? w.boat(0, -5, 38) : kind === 'brett' ? w.box(kind, 0, 0, 38, 9) : w.box(kind, 0, 0, kind === 'stein' ? 28 : 24, kind === 'stein' ? 20 : 24); if (kind === 'boot') { b.y = 0; } b.id = 3; Wood.body(c, b); return v;
  }
  /* Bild für die Spielauswahl: links die Farbe, rechts der Röntgenblick */
  static poster(cv) {
    const f = Pad.sheet(cv); if (!f) return; const c = cv.getContext('2d'), b = new Bench(), keep = Sound.on; Sound.on = false; b.size(0, 0, 293, 333, .5); b.load('wirbel'); for (let i = 0; i < 84; i++) { b.tick(b.TICK); if (Gpu.init() && i % 2) b.tank.show(c, 0, { shade: 0, gx: 0, gy: 1 }, null); }      // die Farbe liegt auf der Grafikkarte und muss mitfließen
    c.setTransform(1.5 * f, 0, 0, 1.5 * f, 0, 0); b.stage(c); c.save(); c.beginPath(); c.moveTo(178, 0); c.lineTo(293, 0); c.lineTo(293, 333); c.lineTo(118, 333); c.clip(); c.clearRect(0, 0, 293, 333); b.view = 'tempo'; b.stage(c); c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(178, 0); c.lineTo(118, 333); c.stroke(); c.setTransform(1, 0, 0, 1, 0, 0); if (b.tank.dye) b.tank.dye.free(); Sound.on = keep;
  }
}
const Rig = new Bench();
