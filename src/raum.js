/* =====================================================================
   KLECKS: KETTEN, RÄUME, PERLEN  –  was das Feld spannend hält
   Kette:  Was der Finger zusammenführt, rollt weiter, solange auf einem
           Nachbarfeld ein Gleicher liegt. Lange Ketten bringen Energie.
   Raum:   Sind alle Strahlen offen, führt jeder volle Balken in einen
           Raum mit eigener Regel, später gelten zwei und dann drei zugleich.
   Perle:  Nach jedem Balken nimmt man eine von zwei Verbesserungen mit.
   Kunststück: Jeder Raum stellt eine Aufgabe, dafür gibt es einen Stern
           und einen Pokal in der Sammlung.
   Alles folgt aus der Nummer des Balkens (n), gerechnet wird auf einem
   kleinen Abbild des Rasters (snap). Vorschau und Spiel sind so dasselbe.
   ===================================================================== */
const RULES = {
  stein: { hue: 282, pre: 'Stein', place: 'bruch', word: 'Steine', say: 'Steine versperren Felder. Führ zweimal direkt daneben etwas zusammen, dann zerbricht der Stein.', tip: 'Steine zerbrechen, wenn daneben zweimal etwas verschmilzt.', icon: '<path d="M4 17 6 9l5-4 6 2 3 6-2 6H7zM11 5l1 5-3 3M12 10l4 2"/>' },
  nest: { hue: 14, pre: 'Nest', place: 'bucht', word: 'Nest', say: 'Was im warmen Nest liegt, wächst von allein, alle neun Tropfen um eine Nummer.', tip: 'Im Nest wächst jeder Klecks von allein.', icon: '<path d="M3 13h18c-.5 4-4 6.500-9 6.500S3.500 17 3 13zM6 16.500l5-2M13 17l5-2"/><path d="M12 4c2 2.500 3 3.800 3 5.500a3 3 0 0 1-6 0C9 7.800 10 6.500 12 4z"/>' },
  eis: { hue: 196, pre: 'Eis', place: 'grotte', word: 'Eis', say: 'Manche Tropfen kommen gefroren an. Führ direkt daneben etwas zusammen, dann tauen sie auf.', tip: 'Eis taut, wenn daneben etwas verschmilzt.', icon: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>' },
  regen: { hue: 138, pre: 'Wolken', place: 'wald', word: 'Wolke', say: 'Ist die Wolke voll, regnet es. Alles unter ihr nimmt dann ihre Farbe an, die Zahl bleibt.', tip: 'Unter der Wolke wird alles umgefärbt.', icon: '<path d="M7 14.500a4 4 0 0 1 .600-7.900A5 5 0 0 1 17 7.500a3.500 3.500 0 0 1 0 7zM8 17.500l-1 2.500M12.500 17.500l-1 2.500M17 17.500l-1 2.500"/>' },
  strom: { hue: 214, pre: 'Strudel', place: 'bach', word: 'Strömung', say: 'Jeder Tropfen aus dem Rohr schiebt die Reihe mit den Pfeilen ein Feld weiter.', tip: 'Die Pfeilreihe wandert mit jedem Tropfen.', icon: '<path d="M3 8.500c3-2.500 5 2.500 9 0h7M16 5l3.500 3.500L16 12M3 16c3-2.500 5 2.500 9 0h3"/>' },
  tief: { hue: 238, pre: 'Tief', place: 'see', word: 'Tiefe', say: 'Hier sinkt alles nach unten. Wer geschickt stapelt, bekommt lange Ketten.', tip: 'Hier sinkt alles nach unten.', icon: '<path d="M12 3v12M7.500 11l4.500 4.500 4.500-4.500M4 20c2.700-1.500 5.300 1.500 8 0s5.300-1.500 8 0"/>' }
};
const ROOMS = 'stein nest eis regen strom tief eis+regen nest+strom stein+tief regen+strom stein+eis nest+tief stein+strom nest+regen eis+tief stein+nest eis+strom regen+tief eis+nest regen+stein strom+tief'.split(' ').map(q => q.split('+'));      // erst jede Regel für sich, dann alle Paare, nie zweimal hintereinander dieselbe
const TRIOS = { stein: ['stein', 'eis', 'regen'], nest: ['nest', 'strom', 'tief'], eis: ['eis', 'stein', 'tief'], regen: ['regen', 'nest', 'stein'], strom: ['strom', 'eis', 'tief'], tief: ['tief', 'stein', 'nest'] };      // sind alle 21 Räume geschafft, bringt jeder einfache Raum noch zwei Regeln mit
const PACE = { nest: 9, eis: 4, regen: 6, stein: 16 };      // alle so viele Tropfen geschieht etwas
const LINKS = [0, 0, 1, 4, 8, 13, 19, 26, 34, 43];         // Energie für eine Kette aus so vielen Verschmelzungen
const PERLS = {                                           // die Verbesserungen: Name, Stufen, was sie auf dieser Stufe tut
  luck: { name: 'Glückstropfen', of: [.07, .14, .2, .26], say: () => 'Öfter kommt gleich ein größerer Klecks.', icon: '<path d="M12 3c4 5 6.500 7.500 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10.500 8 8 12 3zM12 11v6M9 14h6"/>' },
  spar: { name: 'Sparhahn', of: [6, 5, 4, 3], say: v => 'Jeder ' + v + '. Klecks kostet keine Energie.', icon: '<path d="M4 9h9a4 4 0 0 1 4 4v2h-4v-2H4zM9 9V5M6 5h6M15 18v.1M15 21v.1"/>' },
  zwei: { name: 'Doppeltropfen', of: [9, 7, 5], say: v => 'Jeder ' + v + '. Tipp bringt gleich zwei Kleckse.', icon: '<path d="M8 5c2.600 3.300 4 5 4 7.500a4 4 0 0 1-8 0C4 10 5.400 8.300 8 5zM16 9c2.600 3.300 4 5 4 7.500a4 4 0 0 1-8 0c0-2.500 1.400-4.200 4-7.500z"/>' },
  blitz: { name: 'Kettenblitz', of: [1, 2, 3], say: v => 'Ab einer Kette × 3 gibt jeder Klecks darin ' + v + ' Energie mehr.', icon: '<path d="M13.500 2 5 13.500h5.500L9 22l9-12h-5.800z"/>' },
  wucht: { name: 'Wuchtwelle', of: [5, 4, 3], say: v => 'Ab einer Kette × ' + v + ' wächst auch der kleinste Klecks.', icon: '<path d="M12 9a3 3 0 1 0 .1 0M6 6a8.500 8.500 0 0 0 0 12M18 6a8.500 8.500 0 0 1 0 12"/>' },
  misch: { name: 'Mischkette', of: [1], say: () => 'Ketten mischen auch Grundfarben, wenn ein Gast die Farbe will.', icon: '<path d="M9 8a5.500 5.500 0 1 0 .1 0M15 5a5.500 5.500 0 1 0 .1 0"/>' },
  meer: { name: 'Meeresgabe', of: [.65, .8], say: () => 'Was du ins Wasser wirfst, gibt mehr Energie zurück.', icon: '<path d="M12 3v8M8.500 7.500 12 11l3.500-3.500M3 15c3-2 6 2 9 0s6-2 9 0M3 20c3-2 6 2 9 0s6-2 9 0"/>' },
  gold: { name: 'Goldzahn', of: [.5, 1, 1.5, 2], say: v => 'Gäste zahlen ' + v * 100 + '\u00A0% mehr Münzen.', icon: '<path d="M12 4a8 8 0 1 0 .1 0M12 8v8M9.500 10h3.700a1.700 1.700 0 0 1 0 3.500H11"/>' },
  krone: { name: 'Hoher Besuch', of: [8, 6], say: v => 'Jeder ' + v + '. Gast ist königlich.', icon: '<path d="M4 18 3 7l5 4 4-7 4 7 5-4-1 11z"/>' },
  tank: { name: 'Großer Tank', of: [25, 50, 75, 100, 125, 150, 175, 200], say: () => 'Der Speicher fasst 25 Energie mehr und wird gleich aufgefüllt.', icon: '<path d="M6 7h12v13H6zM9 4h6v3H9zM6 13h12"/>' }
};
const EXTRA = {                                           // gibt es immer, wenn alle Perlen gesammelt sind
  schatz: { name: 'Schatztruhe', say: () => '200 Münzen', icon: '<path d="M4 11h16v8H4zM5 11a4 4 0 0 1 4-5h6a4 4 0 0 1 4 5M12 11v4"/>' },
  sterne: { name: 'Sternenpaar', say: () => 'Zwei Sterne für dein Feld', icon: '<path d="m12 4 2.400 5 5.500.7-4 3.800 1 5.500-4.900-2.700L7.100 19l1-5.500-4-3.800 5.500-.7z"/>' }
};
const GIFTS = { münzen: 'Dafür gibt es fünfmal so viele Münzen', energie: 'Dafür gibt es % Energie', herz: 'Dafür zählt er wie drei Gäste', stern: 'Dafür gibt es einen Stern' };      // was ein Gast für großen Hunger dabeihat

const Raum = {
  /* ---- Welcher Raum gehört zu diesem Balken? ---- */
  at(n) {
    if (n <= OPENS.length) return { rules: [], lvl: 0, key: '', name: '' }; const k = n - OPENS.length - 1, lvl = k / ROOMS.length | 0, own = ROOMS[k % ROOMS.length];
    return { rules: lvl && own.length < 2 ? TRIOS[own[0]] : own, lvl, key: own.join('+'), name: this.title(own) + (lvl ? ' ' + (lvl + 1) : '') };
  },
  hue(n) { const q = this.at(n).rules, a = RULES[q[0]].hue; return q.length > 1 ? a + (RULES[q[1]].hue - a) * .35 : a; },      // jeder Raum hat sein eigenes Licht
  title(q) { return RULES[q[0]].pre + RULES[q[q.length - 1]].place; },
  plan(n, order) {                                        // Nest, Strömung und Mengen: Teil des Plans in Klecks.plan
    const q = this.at(n), has = k => q.rules.includes(k), row = 1 + n % 4, dir = n % 2 ? 1 : -1, spots = has('tief') ? order.filter(i => i >= GRID.cols * (GRID.rows - 2)) : order;      // in der Tiefe liegt das Nest unten, wo auch etwas liegen bleibt
    return { ...q, nests: has('nest') ? spots.slice(2 + n * 5 % 7).slice(0, q.lvl > 1 ? 2 : 1) : [], rows: has('strom') ? [[row, dir], [(row + 2) % 6, -dir]].slice(0, q.lvl ? 2 : 1) : [], rocks: has('stein') ? Math.min(9, 5 + q.lvl) : 0, frost: has('eis') ? Math.min(7, 4 + q.lvl) : 0 };
  },
  words(m) { const l = m.rules.map(k => RULES[k].word), z = l.pop(); return l.length ? l.join(', ') + ' und ' + z + ' zugleich!' : RULES[m.rules[0]].tip; },
  has(k) { return Klecks.map.rules.includes(k); },
  cloud(n, k) { const R = rng(n * 911 + k * 7717 + 5); return { col: 1 + (R() * (GRID.cols - 2) | 0), hue: OPENS[R() * 4 | 0] }; },      // wo und in welcher Farbe es beim k-ten Mal regnet

  /* ---- Perlen ---- */
  level(k) { return Klecks.data.perls[k] || 0; },
  perl(k, none = 0) { const l = this.level(k); return l ? PERLS[k].of[l - 1] : none; },      // Wirkung auf der jetzigen Stufe
  nth(k) { const v = this.perl(k); return !!v && Klecks.data.drips % v === v - 1; },
  get max() { return POWER.max + this.perl('tank'); },

  /* ---- Spielstand ---- */
  fresh() { return { perls: {}, owed: 0, cups: {}, sterne: 0, chains: 0, longest: 0, raised: 0, used: 0, room: { n: 0, tact: 0, feat: 0, done: false, rocks: [] } }; },
  clean(d, s, int, open) {                                // vor v: 5 gab es das alles nicht: Wer schon weit ist, darf ein paar Perlen nachholen
    const obj = q => q && typeof q === 'object' ? q : {}, P = obj(s.perls), C = obj(s.cups), q = obj(s.room); if (s.v < 5) { d.owed = clamp(d.n - OPENS.length, 0, 4); return; }
    for (const k in PERLS) { const v = int(P[k], 0, PERLS[k].of.length, 0); if (v) d.perls[k] = v; } for (const l of ROOMS) { const k = l.join('+'), v = int(C[k], 0, 3, 0); if (v) d.cups[k] = v; }
    for (const k of ['chains', 'longest', 'raised', 'used']) d[k] = int(s[k], 0, 1e9, 0); d.sterne = int(s.sterne, 0, 99, 0); d.owed = d.n > OPENS.length ? int(s.owed, 0, 99, 0) : 0; if (q.n !== d.n) return;
    const used = new Set(d.board.map(b => b[0])), rocks = this.at(d.n).rules.includes('stein') && Array.isArray(q.rocks) ? q.rocks : []; d.room = { n: d.n, tact: int(q.tact, 0, 1e9, 0), feat: int(q.feat, 0, 999, 0), done: q.done === true, rocks: [] };
    for (const r of rocks.slice(0, 12)) if (Array.isArray(r) && open.includes(r[0]) && !used.has(r[0])) { used.add(r[0]); d.room.rocks.push([r[0], int(r[1], 1, 2, 2), r[2] === 1 ? 1 : 0]); }
  },
  save() { const K = Klecks; K.data.room.rocks = K.rocks.map(r => [r.i, r.hp, r.star ? 1 : 0]); },
  load() { const K = Klecks, d = K.data; Object.assign(K, { rocks: [], run: null, lesson: false, sparks: [], quake: 0, deal: 0, from0: null }); if (d.room.n !== d.n) this.enter(); else K.rocks = d.room.rocks.map(([i, hp, star]) => ({ i, hp, star: !!star, shake: 0, t: 1 })); },
  enter() {                                               // ein neuer Raum: Altes zerfällt, die neue Regel gilt
    const K = Klecks, d = K.data; for (const r of K.rocks) this.puff(...K.mid(r.i), '#a79fc4', 7); for (const b of K.list) if (b.ice) this.thaw(b, true); K.rocks = []; d.room = { n: d.n, tact: 0, feat: 0, done: false, rocks: [] };
    for (let k = 0; k < K.map.rocks; k++) this.boulder(k === 2, k * .09); this.settle();
  },
  school() {                                              // beim zweiten Strahl liegt eine kleine Leiter bereit, damit man die erste Kette gleich ausprobieren kann. Was gerade ein Gast will, würde sie anhalten
    const K = Klecks, low = K.loved({ hue: 'gelb', stage: 2 }) ? 2 : 1, free = i => K.map.open[i] && !K.on(i) && !this.rock(i); for (const i of K.order) if (i % GRID.cols < GRID.cols - 2 && free(i) && free(i + 1) && free(i + 2)) { [low, low, low + 1].forEach((s, k) => { const b = K.put('gelb', s, i + k); b.fly = { x: b.x, y: 44, t: -.25 * k }; }); K.save(); return; }
  },

  /* ---- Abbild des Rasters: null frei, 1 fest, sonst h Farbe, s Zahl ---- */
  near(i, wide) { const { cols, rows } = GRID, x = i % cols, y = i / cols | 0, l = []; for (const [u, v] of wide ? [[1, 0], [-1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0], [0, -1], [0, 1]]) if (x + u >= 0 && x + u < cols && y + v >= 0 && y + v < rows) l.push(i + u + v * cols); return l; },
  rock(i) { return Klecks.rocks.find(r => r.i === i); },
  snap() {
    const K = Klecks, bd = K.map.open.map(v => v ? null : 1); for (const r of K.rocks) bd[r.i] = 1;
    for (const b of K.list) if (b.cell >= 0) bd[b.cell] = { h: b.hue, s: b.stage, ref: b, still: b === K.grip, busy: !b.loose || b === K.grip }; return bd;
  },
  sink(bd, at) {                                          // Tiefsee: Jeder rutscht hinunter, auch ein Gefrorener, bis etwas unter ihm ist. Liefert, wo der von Feld at landet
    if (!this.has('tief')) return at; const w = GRID.cols; for (let i = bd.length - w - 1; i >= 0; i--) { const q = bd[i]; if (!q || q === 1 || q.still) continue; let j = i; while (j + w < bd.length && bd[j + w] === null) j += w; if (j !== i) { bd[j] = q; bd[i] = null; if (i === at) at = j; } } return at;
  },
  settle() { const K = Klecks; if (!this.has('tief')) return; const bd = this.snap(); this.sink(bd, -1); bd.forEach((q, i) => { if (q && q !== 1) q.ref.cell = i; }); },
  link(me, q) {                                           // rollt die Kette in diesen Nachbarn weiter?
    if (!q || q === 1 || q.busy || q.s !== me.s || me.h === 'stern' || q.h === 'stern' || me.s >= Klecks.map.low + PIECES.length - 1) return ''; if (me.h === q.h) return me.h; if (me.h === 'bunt') return q.h; if (q.h === 'bunt') return me.h;
    const hue = this.level('misch') && PAIRS[[me.h, q.h].sort().join('+')]; return hue && Klecks.guests.some(g => g.home && g.off < 0 && g.wish && g.wish.c === hue && g.wish.s > me.s) ? hue : '';
  },
  walk(bd, at, deep = 0) {                                // der längste Weg der Kette ab Feld at: [Feld des Nachbarn, wo er danach liegt, neue Farbe]. Was ein Gast genau so haben will, bleibt liegen
    const me = bd[at]; if (deep > 9 || Klecks.loved({ hue: me.h, stage: me.s })) return []; let best = [];
    for (const j of this.near(at)) { const hue = this.link(me, bd[j]); if (!hue) continue; const nb = bd.slice(); nb[at] = null; nb[j] = { ...me, h: hue, s: me.s + 1 }; const to = this.sink(nb, j), way = this.walk(nb, to, deep + 1); if (way.length + 1 > best.length) best = [[j, to, hue], ...way]; } return best;
  },
  preview(b, to) {                                        // was geschieht, wenn b auf to losgelassen wird
    const hue = Klecks.both(b, to); if (!hue) return null; const bd = this.snap(); bd[b.cell] = null; bd[to.cell] = { h: hue, s: (b.hue === 'stern' ? to : b).stage + 1, ref: to }; const at = this.sink(bd, to.cell); return { at, hue, way: this.walk(bd, at) };
  },
  chance() {                                              // liegt gerade irgendwo eine Kette bereit? Nur alle Viertelsekunde nachgesehen
    const K = Klecks, now = K.time; if (this.last && this.last[0] === K.runs && now - this.last[1] < .25 && now >= this.last[1]) { const q = this.last[2]; return q && K.list.includes(q.a) && K.list.includes(q.b) && K.both(q.a, q.b) ? q : null; }
    let best = null, most = 0; const L = K.list.filter(b => b.loose && b !== K.grip && b.cell >= 0 && b.hue !== 'stern'); for (const a of L) if (!a.ice) for (const b of L) if (a !== b && a.stage === b.stage && a.hue === b.hue) { const q = this.preview(a, b); if (q && q.way.length > most) { most = q.way.length; best = { a, b }; } } this.last = [K.runs, now, best]; return best;
  },

  /* ---- Die Kette ---- */
  begin(b) { const K = Klecks; K.run = { b, n: 1, t: .22 }; this.settle(); this.hit(b.cell); this.count('gross', b.stage); },
  roll(dt) {
    const K = Klecks, q = K.run, b = q.b; if ((q.t -= dt) > 0) return; const way = K.list.includes(b) && b.loose && K.grip !== b ? this.walk(this.snap(), b.cell) : []; if (!way.length) { K.run = null; this.finish(b, q.n, q.pride); return; }
    if (q.n < 2) K.notes = K.notes.filter(z => z.tag !== 'stolz'); const cell = way[0][0], to = K.on(cell); q.n++; K.links = q.n; K.fuse(b, to); b.cell = cell; this.settle(); this.hit(b.cell, q.n > 3); this.count('gross', b.stage); this.shock(b, q.n); K.say('× ' + q.n, b.x, b.y - b.r - 14, q.n > 2, .7, 'kette'); q.t = Math.max(.13, .25 - q.n * .02);
  },
  finish(b, n, pride) {
    const K = Klecks, d = K.data; if (n < 2) { K.save(); return; } const e = LINKS[Math.min(n, LINKS.length - 1)] + (n > 2 ? this.perl('blitz') * n : 0); if (d.n > 1) d.chains++; const top = n > d.longest; if (top) d.longest = n; K.charge(e);
    if (n > 2) { K.say('Kette × ' + n + (top ? ', Rekord!' : ''), K.W / 2, 122, true, 1.6); K.say('+' + e + ' Energie', K.W / 2, 150, false, 1.6); Sound.cling(); } if (pride) K.say(pride, K.W / 2, n > 2 ? 174 : 150, false, 1.9, 'stolz'); if (n > 3) Sound.boom(); this.count('kette', n); const from = this.perl('wucht', 99); if (n >= from) this.wave(b); K.save();
  },
  wave(b) { const K = Klecks, l = K.list.filter(q => q !== b && q.loose && q !== K.grip && !q.ice && KINDS.includes(q.hue) && q.stage < K.map.low + 4).sort((a, b) => a.stage - b.stage); if (l[0]) { this.grow(l[0]); K.say('Wuchtwelle!', l[0].x, l[0].y - 26); } },
  grow(b) { const K = Klecks; b.stage++; b.ov += 5; b.joy = 1.5; b.vy -= 150; this.puff(b.x, b.y, K.hex(b.hue), 6); Sound.tone(400, 900, .25, .12); K.record(b); this.count('gross', b.stage); },
  shock(b, n) {                                           // Wucht: Alle ringsum machen einen Satz, das Bild wackelt
    const K = Klecks; this.puff(b.x, b.y, K.hex(b.hue), 5 + n * 3); if (Prefs.calm) return; K.quake = Math.max(K.quake, (n - 1) * 1.1);
    for (const q of K.list) if (q !== b && q.loose && q !== K.grip && !q.ice) { const dx = q.x - b.x, dy = q.y - b.y, l = Math.hypot(dx, dy) || 1, k = (60 + 55 * n) * Math.exp(-l / (45 + 22 * n)); q.vx += dx / l * k; q.vy += dy / l * k - k * .5; q.ov += k * .012; }
  },
  puff(x, y, hex, n) { const K = Klecks; if (Prefs.calm) return; for (let i = 0; i < n && K.sparks.length < 90; i++) { const a = rand(0, 6.3), v = rand(60, 230); K.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, r: rand(1.8, 4.6), c: hex, t: 0 }); } },
  hit(cell, wide) {                                       // ein Verschmelzen erschüttert die Nachbarfelder: Steine springen, Eis taut
    const K = Klecks; if (cell < 0) return; for (const i of this.near(cell, wide)) { const r = this.rock(i), b = K.on(i); if (r) { r.shake = .35; if (--r.hp > 0) Sound.knock(.6); else this.crack(r); } if (b && b.ice) this.thaw(b); }
  },
  crack(r) {
    const K = Klecks, [x, y] = K.mid(r.i); K.rocks = K.rocks.filter(q => q !== r); this.puff(x, y, '#b9b1d6', 12); Sound.knock(1); Sound.tone(300, 90, .2, .2, 'triangle'); K.charge(2); K.say('+2 Energie', x, y - 20); if (r.star) this.gift(x, y); this.settle(); this.count('stein');
  },
  thaw(b, quiet) { b.ice = 0; b.ov += 4; b.joy = 1.2; this.puff(b.x, b.y, '#d9f4ff', 9); if (quiet) return; Sound.tone(1900, 2900, .1, .07); Sound.tone(2500, 3500, .12, .05, 'sine', .06); this.count('eis'); this.settle(); },

  /* ---- Was mit jedem Tropfen geschieht ---- */
  tact() {
    const K = Klecks, q = K.data.room; q.tact++; if (this.has('strom')) this.flow(); if (this.has('nest') && q.tact % PACE.nest === 0) this.hatch(); if (this.has('regen') && q.tact % PACE.regen === 0) this.rain(q.tact / PACE.regen - 1);
    if (this.has('stein') && q.tact % PACE.stein === 0 && K.rocks.length < K.map.rocks) { this.boulder(!K.rocks.some(r => r.star), 0); this.settle(); }
  },
  boulder(star, late) {                                   // ein Stein fällt auf ein freies Feld, nie neben einen anderen und nie aufs Nest
    const K = Klecks, d = K.data, R = rng(d.n * 4099 + d.room.tact * 31 + K.rocks.length * 7 + 11), l = K.order.filter(i => K.map.open[i] && !K.on(i) && !this.rock(i) && !K.map.nests.includes(i) && !this.near(i).some(j => this.rock(j))); if (!l.length || K.spare < 10) return;
    const low = this.has('tief') ? l.filter(i => i >= GRID.cols * 3) : l, i = (low.length ? low : l)[R() * (low.length || l.length) | 0]; K.rocks.push({ i, hp: 2, star, shake: 0, t: -late }); Sound.knock(.5);
  },
  frozen(tact) { const K = Klecks; return this.has('eis') && tact % PACE.eis === 2 && K.list.filter(b => b.ice).length < K.map.frost && K.spare > 6; },
  flow() {                                                // die Reihe mit den Pfeilen rückt ein Feld weiter, am Rand geht es auf der anderen Seite wieder hinein
    const K = Klecks, w = GRID.cols; for (const [row, dir] of K.map.rows) {
      const l = Array.from({ length: w }, (_, x) => row * w + x).filter(i => { const b = K.on(i); return K.map.open[i] && !this.rock(i) && !(b && (b.ice || b === K.grip)); }); if (l.length < 2) continue; if (dir < 0) l.reverse(); const old = l.map(i => K.on(i));
      l.forEach((i, k) => { const b = old[(k + l.length - 1) % l.length]; if (!b) return; b.cell = i; if (!k && !b.fly) { b.x = K.homes[i][0] - dir * 40; b.r = 3; b.vx = 0; } else b.vx += dir * 90; });
    }
  },
  hatch() { const K = Klecks; for (const i of K.map.nests) { const b = K.on(i); if (!b || !b.loose || b === K.grip || !KINDS.includes(b.hue) || b.ice || b.stage >= K.map.low + 5) continue; this.grow(b); K.say('Gewachsen!', b.x, b.y - 28); this.count('nest'); } },
  rain(k) {
    const K = Klecks, q = this.cloud(K.data.n, k), x = GRID.x + (q.col + .5) * GRID.size; for (const d of [-13, 0, 13]) K.jetsOn.push(new Stream(x + d, GRID.y - 2, K.base - 2, 6, K.hex(q.hue), 620)); Sound.glug(.9); Sound.glug(.4); let n = 0;
    for (let i = q.col; i < K.homes.length; i += GRID.cols) { const b = K.on(i); if (!b || !b.loose || b === K.grip || b.ice || !KINDS.includes(b.hue) || b.hue === q.hue) continue; this.dye(b, q.hue); n++; } if (n) this.count('regen', n);
  },
  dye(b, hue) { const m = Klecks.paint(hue), old = b.c.slice(); b.hue = hue; b.p = m.want.slice(); b.top = m.top; b.tone(); b.meals.push({ x: 0, y: b.r * .5, r: b.r, c: old, t: 0 }); b.joy = 1.2; b.ov += 3; Klecks.record(b); },

  /* ---- Sterne: machen jeden Klecks um eine Nummer größer ---- */
  gift(x, y, n = 1) { const K = Klecks; K.data.sterne += n; K.from0 = [x, y]; },
  serve() { const K = Klecks, d = K.data; if (!d.sterne || K.run || K.spare < 1) return; const [x, y] = K.from0 || [K.W / 2, K.SEA], b = K.put('stern', 0, K.room(K.W / 2, 200)); b.x = x; b.y = y; b.r = 2; b.age = 0; b.fly = { x, y, t: -.1 }; d.sterne--; this.settle(); Sound.cling(); K.save(); },
  back(b) { return b.hue === 'stern' ? 8 : Math.floor(2 ** (b.stage - Math.min(...HUES[b.hue].map(c => b.hue === 'bunt' ? Klecks.power('bunt', Klecks.n) : Klecks.power(c, Klecks.n)))) * this.perl('meer', .5)); },      // so viel Energie gibt das Meer für ihn zurück

  /* ---- Kunststück: eine Aufgabe je Raum ---- */
  feat(n) {
    const early = [null, null, ['kette', 2, 1], ['kette', 2, 3], ['kette', 3, 1], ['hunger', 0, 1]], pack = q => q && { kind: q[0], v: q[1], n: q[2] }; if (n < early.length) return pack(early[n]); const { key, lvl } = this.at(n), rules = key.split('+'), L = Math.min(6, 3 + lvl), j = (n - OPENS.length - 1) % ROOMS.length;
    const own = k => ({ stein: ['stein', 0, Math.min(10, 6 + 2 * lvl)], nest: ['nest', 0, Math.min(6, 3 + lvl)], eis: ['eis', 0, Math.min(14, 6 + 2 * lvl)], regen: ['regen', 0, Math.min(14, 6 + 2 * lvl)], strom: ['kette', L, 3], tief: ['kette', L + 1, 2] })[k]; if (rules.length < 2) return pack(own(rules[0]));
    return pack([own(rules[0]), ['kette', Math.min(6, L + 1), 1], own(rules[1]), ['hunger', 0, 3], ['gross', Klecks.low(n) + 5, 1]][j % 5]);
  },
  task(f) { return { kette: (f.n > 1 ? f.n + '-mal ' : '') + 'Kette × ' + f.v, stein: 'Zerbrich ' + f.n + ' Steine', nest: 'Lass ' + f.n + ' im Nest wachsen', eis: 'Tau ' + f.n + ' Kleckse auf', regen: 'Färb ' + f.n + ' Kleckse um', hunger: (f.n > 1 ? f.n + '-mal' : 'Ein') + ' großer Hunger', gross: 'Mach einen ' + f.v + 'er' }[f.kind]; },
  explain() {                                             // wer das Kunststück antippt, erfährt, wie es geht und was es bringt
    const d = Klecks.data, f = this.feat(d.n); if (!f) return; Sound.pick(); const how = { kette: 'Führ zwei Gleiche so zusammen, dass daneben schon der nächste Gleiche liegt. Dann rollt es von allein weiter. × ' + f.v + ' heißt: ' + f.v + '-mal verschmolzen mit nur einem Zug.', stein: 'Ein Stein zerbricht, wenn direkt neben ihm zweimal etwas verschmilzt.', nest: 'Leg einen Klecks ins Nest. Der gelbe Rand zeigt, wie bald er wächst.', eis: 'Gefrorene Kleckse tauen auf, wenn direkt daneben etwas verschmilzt.', regen: 'Leg Kleckse anderer Farbe unter die Wolke. Sind alle Punkte in der Wolke dunkel, regnet es.', hunger: 'Tipp einen Gast mit Geschenk an, dann hat er großen Hunger. Gib ihm, was in seiner Blase steht.', gross: 'Führ so lange zusammen, bis ein Klecks die ' + f.v + ' trägt.' }[f.kind];
    return Ask.open(this.task(f), how + (d.room.done ? ' Das hast du hier schon geschafft!' : ' Dafür gibt es 30 Münzen' + (this.at(d.n).key ? ', einen Stern und einen Pokal für deine Sammlung.' : ' und einen Stern.')), 'Alles klar', null);
  },
  count(kind, v = 1) {
    const K = Klecks, d = K.data, f = this.feat(d.n), q = d.room; if (!f || q.done || f.kind !== kind || K.trial) return; if (f.v) { if (v < f.v) return; v = 1; } q.feat = Math.min(f.n, q.feat + v); if (q.feat < f.n) { K.show(); return; }
    q.done = true; const { key, lvl } = this.at(d.n); if (key) d.cups[key] = Math.max(d.cups[key] || 0, Math.min(3, lvl + 1)); Wallet.earn(30); K.say('Kunststück geschafft!', K.W / 2, 176, true, 2.2); K.say('+30 ●', K.W / 2, 204, false, 2.2); this.gift(K.W / 2, 190); Sound.win(); if (!Prefs.calm) burstConfetti(); K.show(); K.save();
  },

  /* ---- Großer Hunger: ein Gast mit Geschenk will es eine Nummer größer ---- */
  bait(R, w, low) { const k = w.s - low; if (w.vip || R() > .6) return ''; const l = k > 2 ? ['stern', 'stern', 'herz', 'energie'] : k > 1 ? ['energie', 'herz', 'münzen'] : ['münzen', 'energie']; return l[R() * l.length | 0]; },
  eager() { return Klecks.guests.find(g => g.home && g.off < 0 && g.wish && g.wish.gift && !g.wish.big && !g.wish.got && g.y < Klecks.SEA + 40); },      // ein Gast, der gerade ein Geschenk anbietet
  worth(w) { return Math.max(4, Math.round(1.2 * w.n * 2 ** (w.s - 1 - Klecks.map.low))); },      // so viel Energie hat er dabei: etwas mehr, als die größere Nummer kostet
  raise(g) {
    const K = Klecks, w = g.wish; if (!w || !w.gift || g.off >= 0 || w.got || K.list.some(b => b.gulp && b.gulp.to === g)) return false; w.big = !w.big; w.s += w.big ? 1 : -1; K.data.raised += w.big ? 1 : 0; g.joy = 1; g.vy -= 90; Sound.tone(w.big ? 420 : 620, w.big ? 840 : 420, .14, .12);
    K.notes = K.notes.filter(q => q.tag !== 'gast'); if (w.big) K.say('Großer Hunger!', g.x, g.y - 142, false, 2.2, 'hunger'); K.say(w.big ? GIFTS[w.gift].replace('%', this.worth(w)) : 'Doch lieber kleiner', g.x, g.y - 120, false, 2.2, w.big ? 'gast' : 'hunger'); K.save(); return true;
  },
  thanks(g, w) {                                          // sein Geschenk, wenn der große Hunger gestillt ist
    const K = Klecks; if (!w.big) return 1; if (w.gift === 'energie') { K.charge(this.worth(w)); K.say('+' + this.worth(w) + ' Energie', g.x, g.y - 34); } if (w.gift === 'stern') this.gift(g.x, g.y - 30); this.count('hunger'); return w.gift === 'herz' ? 3 : 1;
  },

  /* ---- Der nächste Raum: Regel lesen, eine von zwei Perlen nehmen ---- */
  offer() {
    const d = Klecks.data, all = Object.values(d.perls).reduce((a, b) => a + b, 0), R = rng(d.n * 131 + all * 977 + 3), pool = Object.keys(PERLS).filter(k => this.level(k) < PERLS[k].of.length), out = []; while (out.length < 2 && pool.length) out.push(pool.splice(R() * pool.length | 0, 1)[0]);
    for (const k in EXTRA) if (out.length < 2) out.push(k); return out;
  },
  ask() {
    const K = Klecks, m = K.map; $('peTitle').textContent = m.name || 'Eine Perle für dich'; const box = $('peRules'); box.textContent = ''; for (const k of m.rules) { const e = document.createElement('p'); e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + RULES[k].icon + '</svg><span>' + (m.lvl ? RULES[k].tip : RULES[k].say) + '</span>'; box.append(e); }
    this.offer().forEach((k, i) => { const b = $('pe' + i), q = PERLS[k] || EXTRA[k], l = PERLS[k] ? this.level(k) : 0; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + q.icon + '</svg><b>' + q.name + '</b><small>' + q.say(PERLS[k] ? q.of[l] : 0) + '</small>' + (PERLS[k] && q.of.length > 1 ? '<i>' + q.of.map((_, j) => '<u' + (j < l ? ' class="on"' : j === l ? ' class="now"' : '') + '></u>').join('') + '</i>' : ''); b.onclick = () => this.take(k); b.disabled = true; });
    $('vPerl').classList.add('on'); Sound.cling(); setTimeout(() => { $('pe0').disabled = $('pe1').disabled = false; $('pe0').focus({ preventScroll: true }); }, 450);      // wer gerade schnell tippt, wählt nicht aus Versehen
  },
  take(k) {
    const K = Klecks, d = K.data; if (!d.owed || !$('vPerl').classList.contains('on')) return; d.owed--; K.notes = []; if (PERLS[k]) { d.perls[k] = this.level(k) + 1; if (k === 'tank') d.e = Math.max(d.e, this.max); } else if (k === 'schatz') Wallet.earn(200); else this.gift(K.W / 2, 120, 2);
    $('vPerl').classList.remove('on'); K.deal = 1.1; Sound.win(); K.pump(); K.show(); K.save(); if (!d.owed) K.say((PERLS[k] || EXTRA[k]).name + '!', K.W / 2, 150, true, 1.8);
  },
  album() {                                               // Perlen und Pokale in der Sammlung
    const d = Klecks.data, tile = (cls, icon, name, small) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg><b>' + name.replace(/(.)(tropfen|blitz|welle|kette|gabe|zahn|hahn|bucht|grotte|wald|bruch|bach)/, '$1\u00AD$2') + '</b><small>' + small + '</small>'; return e; }, p = $('kcPerls'), r = $('kcRooms'), have = Object.keys(PERLS).filter(k => d.perls[k]); p.textContent = r.textContent = '';
    for (const k of have) p.append(tile('got', PERLS[k].icon, PERLS[k].name, 'Stufe ' + d.perls[k] + ' von ' + PERLS[k].of.length)); $('kcPerlN').textContent = have.length ? 'Perlen' : 'Perlen: die erste gibt es, wenn alle Strahlen offen sind';
    ROOMS.forEach((q, i) => { const c = d.cups[q.join('+')] || 0, seen = d.n > OPENS.length + i; r.append(tile((seen ? 'got' : '') + (c ? ' cup c' + c : ''), seen ? q.map((k, j) => q.length > 1 ? '<g transform="translate(' + (j * 11 - 1) + ' ' + (j * 9 - .5) + ') scale(.6)">' + RULES[k].icon + '</g>' : RULES[k].icon).join('') : '<path d="M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z"/>', seen ? this.title(q) : 'Geheim', c ? ['', 'Bronze', 'Silber', 'Gold'][c] : seen ? 'Noch kein Pokal' : 'Balken ' + (OPENS.length + i))); }); $('kcRoomN').textContent = 'Pokale: ' + Object.keys(d.cups).length + ' von ' + ROOMS.length;
  },

  /* ---- Bild ---- */
  step(dt) {
    const K = Klecks; K.quake = Math.max(0, K.quake - dt * (3 + K.quake * 4)); for (const r of K.rocks) { r.t += dt; r.shake = Math.max(0, r.shake - dt); } for (const s of K.sparks) { s.t += dt; s.vy += 620 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } if (K.sparks.length) K.sparks = K.sparks.filter(s => s.t < .6);
    if (K.run) this.roll(dt); if (K.lesson && K.map.slots.every((x, i) => K.guests[i].home && K.guests[i].wish)) { K.lesson = false; if (!K.data.chains) this.school(); } if (K.data.owed && !K.trial && !K.run && !K.grip && !Ask.cancel && (K.deal += dt) > 1.5) { K.deal = 0; this.ask(); }
  },
  under(c) {                                              // unter den Klecksen: Leitern gleicher Farbe, Pfeile, Nest, Wolkenspalte, Steine
    const K = Klecks, { cols, rows, size: s, x: X, y: Y } = GRID, m = K.map, on = K.homes.map(() => null); for (const b of K.list) if (b.cell >= 0 && b.loose && !b.ice && b !== K.grip) on[b.cell] = b;
    if (this.has('tief')) { const g = c.createLinearGradient(0, Y, 0, K.base); g.addColorStop(0, 'rgba(120,220,255,.12)'); g.addColorStop(1, 'rgba(4,10,60,.5)'); c.fillStyle = g; c.beginPath(); c.roundRect(X - 3, Y - 2, cols * s + 6, rows * s + 6, 13); c.fill(); c.strokeStyle = 'rgba(255,255,255,.24)'; c.lineWidth = 2.5; K.homes.forEach(([x, y], i) => { if (!m.open[i] || on[i] || (i % cols + (i / cols | 0)) % 2) return; const t = y - s / 2 - 3 + (K.time * 9 + i * 5) % 12 - 6; c.beginPath(); c.moveTo(x - 6, t); c.lineTo(x, t + 6); c.lineTo(x + 6, t); c.stroke(); }); }
    for (const [row, dir] of m.rows) { const y = Y + (row + .5) * s, f = K.time * 26 % s; c.save(); c.beginPath(); c.roundRect(X, y - s / 2 + 2, cols * s, s - 4, 12); c.clip(); c.fillStyle = 'rgba(88,208,255,.2)'; c.fillRect(X, y - s / 2, cols * s, s); c.strokeStyle = 'rgba(160,232,255,.55)'; c.lineWidth = 4; for (let i = -1; i <= cols * 2; i++) { const x = X + i * s / 2 + dir * f / 2; c.beginPath(); c.moveTo(x - dir * 5, y - 9); c.lineTo(x + dir * 5, y); c.lineTo(x - dir * 5, y + 9); c.stroke(); } c.restore(); }
    if (this.has('regen')) { const q = this.cloud(m.n, K.data.room.tact / PACE.regen | 0), x = X + q.col * s; c.fillStyle = veil(K.hex(q.hue), .2); c.fillRect(x + 1, Y, s - 2, rows * s); c.setLineDash([5, 6]); c.lineDashOffset = -K.time * 12; c.strokeStyle = veil(K.hex(q.hue), .85); c.lineWidth = 2; c.beginPath(); c.moveTo(x, Y + 2); c.lineTo(x, K.base - 2); c.moveTo(x + s, Y + 2); c.lineTo(x + s, K.base - 2); c.stroke(); c.setLineDash([]); }
    for (const i of m.nests) this.nest(c, ...K.mid(i), K.data.room.tact % PACE.nest / PACE.nest);
    on.forEach((a, i) => { if (a && KINDS.concat('bunt').includes(a.hue)) for (const j of [i % cols < cols - 1 ? i + 1 : -1, i + cols]) { const b = on[j]; if (!b || Math.abs(a.stage - b.stage) > 1 || a.hue !== b.hue && a.hue !== 'bunt' && b.hue !== 'bunt' || b.hue === 'stern') continue; c.strokeStyle = veil(K.hex(a.hue === 'bunt' ? b.hue : a.hue), a.stage === b.stage ? .9 : .5); c.lineWidth = a.stage === b.stage ? 13 : 8; c.beginPath(); c.moveTo(a.x, a.y + 3); c.lineTo(b.x, b.y + 3); c.stroke(); } });      // so sieht man, wo eine Kette entlangrollen könnte
    for (const r of K.rocks) if (r.t > 0) this.stone(c, r);
  },
  nest(c, x, y, f) {                                      // warmes Feld mit einer Mulde aus Zweigen, der Rand füllt sich bis zum nächsten Wachsen
    const K = Klecks, h = GRID.size / 2 - 3, g = c.createRadialGradient(x, y + 6, 2, x, y + 6, 32), glow = .75 + .2 * Math.sin(K.time * 3), edge = w => { c.beginPath(); c.moveTo(x, y - h); c.arcTo(x + h, y - h, x + h, y + h, 9); c.arcTo(x + h, y + h, x - h, y + h, 9); c.arcTo(x - h, y + h, x - h, y - h, 9); c.arcTo(x - h, y - h, x + h, y - h, 9); c.lineTo(x, y - h); c.lineWidth = w; };
    g.addColorStop(0, 'rgba(255,196,84,' + (glow * .6).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,110,40,' + (glow * .22).toFixed(3) + ')'); edge(1); c.fillStyle = g; c.fill(); c.fillStyle = '#3d210d'; c.strokeStyle = '#8a5427'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 9, 18, 7, 0, 0, 7); c.fill(); c.stroke(); this.twigs(c, x, y + 9, Math.PI, 2 * Math.PI);
    c.strokeStyle = 'rgba(60,20,40,.55)'; edge(4.5); c.stroke(); if (f > 0) { const all = 8 * h - 15; c.save(); c.setLineDash([all * f, all]); c.strokeStyle = '#ffe27a'; edge(4.5); c.stroke(); c.restore(); }
  },
  twigs(c, x, y, a, b) { ['#6b3d1a', '#b87a3c', '#8a5427', '#d9a15c'].forEach((q, k) => { c.strokeStyle = q; c.lineWidth = 2.2; c.beginPath(); for (let i = k; i < 16; i += 4) { const t = lerp(a, b, (i + .5) / 16), u = t + (i % 2 ? .34 : -.34), r = 1 + (i % 3 - 1) * .1; c.moveTo(x + Math.cos(t) * 18 * r, y + Math.sin(t) * 7.5 * r); c.lineTo(x + Math.cos(u) * 20, y + Math.sin(u) * 7 + (i % 2 ? 2.6 : -2.6)); } c.stroke(); }); },
  brim(c, x, y) {                                         // der vordere Rand des Nests: Wer darin sitzt, schaut heraus
    c.beginPath(); c.moveTo(x - 20, y + 7); c.quadraticCurveTo(x, y + 21, x + 20, y + 7); c.quadraticCurveTo(x + 17, y + 20, x + 8, y + 20.5); c.lineTo(x - 8, y + 20.5); c.quadraticCurveTo(x - 17, y + 20, x - 20, y + 7); c.closePath(); c.fillStyle = '#7a4820'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(45,20,10,.8)'; c.stroke(); this.twigs(c, x, y + 11, Math.PI * .94, Math.PI * .06);
  },
  stone(c, r) {
    const K = Klecks, [x, y] = K.mid(r.i), k = Math.min(1, r.t * 4), h = (1 - k) * (1 - k) * -70, sh = r.shake ? Math.sin(r.shake * 60) * 3 * r.shake * 3 : 0; c.save(); c.translate(x + sh, y + 1 + h); c.rotate(r.i * 1.7 % .5 - .25); c.fillStyle = 'rgba(12,4,36,.35)'; c.beginPath(); c.ellipse(0, 16, 18, 5, 0, 0, 7); c.fill();
    const P = [[-18, 6], [-13, -9], [-3, -17], [10, -13], [18, -1], [14, 13], [-11, 15]], g = c.createLinearGradient(-10, -16, 10, 16), way = l => { c.beginPath(); l.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }; g.addColorStop(0, '#cbc4e2'); g.addColorStop(.5, '#8f86b3'); g.addColorStop(1, '#5d5487'); c.lineJoin = 'round'; way(P); c.lineWidth = 5; c.strokeStyle = 'rgb(38,20,78)'; c.stroke(); c.fillStyle = g; c.strokeStyle = g; c.lineWidth = 2; c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.3)'; way([[-13, -9], [-3, -17], [4, -8], [-6, -2]]); c.fill(); c.fillStyle = 'rgba(30,12,70,.2)'; way([[4, -8], [18, -1], [14, 13], [2, 6]]); c.fill();
    if (r.hp < 2) { c.lineWidth = 2.2; c.strokeStyle = 'rgba(30,12,70,.85)'; c.beginPath(); c.moveTo(-3, -15); c.lineTo(1, -5); c.lineTo(-5, 2); c.lineTo(2, 14); c.moveTo(1, -5); c.lineTo(11, -1); c.stroke(); } if (r.star) { c.rotate(-(r.i * 1.7 % .5 - .25)); Stars.draw(c, 1, 2, 9 + Math.sin(K.time * 4), 1); } c.restore();
  },
  frost(c, b) {
    const s = b.R + 7, y = b.y - b.r * .1; c.save(); c.translate(b.x, y); c.fillStyle = 'rgba(178,232,255,.3)'; c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, 8); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(240,252,255,.95)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.moveTo(-s + 5, -s * .1); c.lineTo(-s * .1, -s + 5); c.moveTo(-s + 6, s * .45); c.lineTo(-s * .5, s * .02); c.stroke(); c.restore();
  },
  over(c) {                                               // über den Klecksen: Wolke und Funken
    const K = Klecks, m = K.map; for (const i of m.nests) this.brim(c, ...K.mid(i)); if (this.has('regen')) {
      const t = K.data.room.tact, q = this.cloud(m.n, t / PACE.regen | 0), f = t % PACE.regen, x = GRID.x + (q.col + .5) * GRID.size + Math.sin(K.time * 1.3) * 2, y = GRID.y - 6, k = .82 + f * .05, hex = K.hex(q.hue); c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.moveTo(-20, 9); c.bezierCurveTo(-33, 8, -30, -8, -18, -6); c.bezierCurveTo(-15, -19, 4, -20, 7, -9); c.bezierCurveTo(17, -15, 27, -6, 21, 0); c.bezierCurveTo(31, 2, 28, 10, 19, 9); c.closePath(); c.fillStyle = mix(this.rgb(hex), '#ffffff', .22); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(30,12,70,.65)'; c.stroke();
      for (let i = 0; i < PACE.regen; i++) { c.beginPath(); c.arc(-15 + i * 6, 2, 2.1, 0, 7); c.fillStyle = i < f ? '#24134f' : 'rgba(36,19,79,.25)'; c.fill(); } c.restore();
    }
    for (const s of K.sparks) { c.globalAlpha = 1 - s.t / .6; c.fillStyle = s.c; c.beginPath(); c.arc(s.x, s.y, s.r * (1 - s.t), 0, 7); c.fill(); } c.globalAlpha = 1;
  },
  rgb(css) { return css[0] === '#' ? css : '#' + css.match(/\d+/g).map(v => (+v).toString(16).padStart(2, '0')).join(''); },
  trail(c, g) {                                           // zeigt beim Ziehen, wohin die Kette rollt
    const K = Klecks, to = K.on(K.cellAt(K.hand.x, K.hand.y)); if (!to || to === g || !to.loose) return; const q = this.preview(g, to); if (!q || !q.way.length) return; const P = [K.mid(q.at), ...q.way.map(w => K.mid(w[0]))], n = q.way.length + 1, col = K.hex(q.way[q.way.length - 1][2]);
    c.save(); for (const [w, s] of [[11, 'rgba(24,8,58,.6)'], [6, col]]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); } c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.setLineDash([4, 9]); c.lineDashOffset = -K.time * 40; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.setLineDash([]);
    const x = P[P.length - 1][0], y = P[P.length - 1][1] - 27; c.fillStyle = '#ffd23e'; c.strokeStyle = 'rgba(30,12,70,.8)'; c.lineWidth = 2; c.beginPath(); c.roundRect(x - 19, y - 13, 38, 26, 13); c.fill(); c.stroke(); c.fillStyle = '#24134f'; c.font = '900 16px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('× ' + n, x, y + 1); c.restore();
  },
  token(c, kind, x, y, r) {                               // kleines Bild eines Geschenks
    c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round'; if (kind === 'stern') Stars.draw(c, 0, 0, r * 1.15, 1); else {
      c.scale(r / 10, r / 10); c.lineWidth = 1.8; c.strokeStyle = 'rgba(70,38,8,.9)'; c.beginPath(); if (kind === 'energie') { c.moveTo(2, -11); c.lineTo(-7, 2); c.lineTo(-1, 2); c.lineTo(-3, 11); c.lineTo(7, -3); c.lineTo(1, -3); c.closePath(); c.fillStyle = '#ffb21f'; } else if (kind === 'herz') { c.moveTo(0, 9); c.bezierCurveTo(-15, -1, -8, -12, 0, -5); c.bezierCurveTo(8, -12, 15, -1, 0, 9); c.closePath(); c.fillStyle = '#ff5f7e'; } else { c.arc(0, 0, 8.5, 0, 7); c.fillStyle = '#ffc62e'; } c.fill(); c.stroke(); if (kind === 'münzen') { c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(-2.5, -2.500, 2.8, 0, 7); c.fill(); }
    } c.restore();
  },
  chip(c, g, W, H) {                                      // an der Blase: Hier wartet ein Geschenk, wenn man den Gast antippt
    const w = g.wish, K = Klecks; if (!w.gift) return; const x = -W / 2 + 5, y = -H / 2 + 3, s = w.big ? 1 : 1 + .07 * Math.sin(K.time * 4 + g.home0); c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = w.big ? '#38d27a' : '#fff6d8'; c.strokeStyle = w.big ? '#fff' : '#ffb21f'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 12.5, 0, 7); c.fill(); c.stroke(); this.token(c, w.gift, 0, 0, 7.5);
    if (!w.big) { c.fillStyle = '#7a2fd0'; c.beginPath(); c.arc(-1, 13, 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3.7, 13); c.lineTo(1.7, 13); c.moveTo(-1, 10.3); c.lineTo(-1, 15.7); c.stroke(); } c.restore();
  }
};
