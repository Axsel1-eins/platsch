/* =====================================================================
   STRECKE UND RENNEN  –  ohne Bild, läuft auch im Test
   Jede Levelnummer ergibt immer dieselbe Strecke. Sie wird aus Stücken
   zusammengesetzt, die glatt anfangen und enden. Mit den Leveln kommen
   neue Stücke dazu, danach wachsen Länge, Steigung und Tempo weiter.
   ===================================================================== */
const STUECKE = [                                         // ab diesem Level, so oft
  ['huegel', 1, 5], ['kisten', 1, 2], ['wellen', 2, 2], ['sprung', 2, 3], ['looping', 3, 2], ['bruecke', 4, 2], ['wippe', 5, 1.5], ['feder', 6, 1.5], ['fass', 7, 1.5], ['schlucht', 8, 1.6], ['doppel', 10, 1.2]
];
const THEMEN = ['wiese', 'wueste', 'winter', 'stadt', 'mond', 'zucker'];
const WAGEN = [                                           // sterne: so viele braucht man, bis er in der Garage steht
  { name: 'Flitzer', sterne: 0, top: 900, power: 1, grip: 1.6, hz: 4.2, travel: 13, nitro: 1, werte: [3, 3, 3], shape: [[[-44, -6], [40, -6], [48, 4], [44, 12], [-44, 12]], [[-28, -24], [6, -24], [20, -6], [-34, -6]]], wheels: [[-28, 16, 15], [28, 16, 15]] },
  { name: 'Brummer', sterne: 8, top: 860, power: 1.25, grip: 1.9, hz: 3, travel: 20, nitro: 1, werte: [2, 5, 5], shape: [[[-44, -16], [42, -16], [47, -4], [42, 5], [-46, 5]], [[-32, -36], [4, -36], [18, -16], [-34, -16]]], wheels: [[-31, 20, 23], [31, 20, 23]] },
  { name: 'Hummel', sterne: 18, top: 960, power: 1.15, grip: 1.7, hz: 4, travel: 15, nitro: 1.15, werte: [4, 4, 2], shape: [[[-32, -8], [24, -12], [33, 0], [20, 10], [-24, 10]], [[-20, -28], [-2, -30], [4, -10], [-22, -8]]], wheels: [[-28, 14, 17], [30, 14, 17]] },
  { name: 'Keil', sterne: 32, top: 1040, power: 1.2, grip: 2, hz: 5.4, travel: 9, nitro: 1, werte: [5, 4, 4], shape: [[[-50, -3], [30, -7], [58, 6], [53, 12], [-50, 12]], [[-24, -18], [-2, -18], [18, -5], [-34, -4]]], wheels: [[-33, 13, 15], [35, 13, 15]] },
  { name: 'Komet', sterne: 50, top: 1040, power: 1.3, grip: 2, hz: 4.6, travel: 14, nitro: 1.7, werte: [5, 5, 4], shape: [[[-52, -10], [30, -10], [60, 1], [30, 11], [-52, 11]], [[-22, -24], [0, -24], [16, -10], [-30, -10]]], wheels: [[-30, 17, 16], [32, 17, 16]] }
];
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, rund = a => Math.atan2(Math.sin(a), Math.cos(a));

const Strecke = {
  hart(n) { return 1 - Math.exp(-(n - 1) / 16); },        // 0 am Anfang, nähert sich 1
  bau(n) {
    const z = Zufall(n * 31 + 7), D = this.hart(n), S = { n, thema: THEMEN[Math.floor((n - 1) / 4) % THEMEN.length], lines: [], loops: [], pads: [], things: [], bridges: [], wippen: [], blitze: [], gaps: [], stuecke: [], start: 420 }; let x = -400, y = 700, line = [[x, y]];
    const zwischen = (a, b) => a + (b - a) * z(), zu = (dx, dy, k = 24) => { const m = Math.max(1, Math.round(dx / k)), x0 = x, y0 = y; for (let i = 1; i <= m; i++) { const t = i / m; line.push([x0 + dx * t, y0 + dy * (1 - Math.cos(t * Math.PI)) / 2]); } x = x0 + dx; y = y0 + dy; }, ab = () => { if (line.length > 1) S.lines.push(line); line = [[x, y]]; };
    const mitte = d => { const e = y + d; return e < 420 ? Math.abs(d) : e > 960 ? -Math.abs(d) : d; }, blitz = (u, v) => S.blitze.push({ x: u, y: v }), pad = (w = 90) => { S.pads.push({ x: x + 20, y, w, art: 'turbo' }); zu(w + 40, 0); };
    const mach = {
      huegel() { const m = 2 + Math.floor(z() * 3); for (let i = 0; i < m; i++) { const d = mitte((z() < .5 ? -1 : 1) * zwischen(40, 90 + 90 * D)); zu(Math.max(200, Math.abs(d) * zwischen(2.8 - .4 * D, 3.8)), d); if (z() < .35) blitz(x, y - 46); } },
      wellen() { const m = 4 + Math.floor(z() * 4), h = zwischen(11, 15 + 8 * D); for (let i = 0; i < m; i++) { zu(88, -h, 11); zu(88, h, 11); } },
      kisten() { zu(260, 0); const h = 2 + Math.floor(z() * (1.5 + D * 2)), s = 34; for (let j = 0; j < 2; j++) for (let i = 0; i < h; i++) S.things.push({ k: 'box', x: x - 60 + j * (s + 1), y: y - s / 2 - i * s, s }); blitz(x - 42, y - h * s - 40); zu(200, 0); },
      fass() { zu(260, 0); for (let i = 0; i < 3; i++) S.things.push({ k: 'box', x: x - 90 + i * 35, y: y - 17, s: 34 }); S.things.push({ k: 'barrel', x: x - 73, y: y - 52, s: 28 }); if (z() < D) S.things.push({ k: 'barrel', x: x - 38, y: y - 52, s: 28 }); zu(220, 0); },
      sprung(weit = zwischen(150, 210 + 90 * D)) { pad(); zu(120, 0); rampe(150, 58); const x0 = x, y0 = y; ab(); S.gaps.push([x0, x0 + weit]); blitz(x0 + weit * .5, y0 - 92); x += weit; y = Math.min(980, y0 + 34); line = [[x, y]]; zu(170, 30); zu(160, 0); },
      schlucht() { this.sprung(zwischen(300, 340 + 110 * D)); },
      looping(r = zwischen(125, 150), vor = 420) { zu(vor, 0); pad(120); zu(170, 0); S.loops.push({ x, y, r }); blitz(x, y - r * 2 + 42); zu(r + 190, 0); },
      doppel() { this.looping(135); this.looping(125, 120); },
      bruecke() { zu(120, 0); const w = zwischen(300, 400 + 160 * D), x0 = x, y0 = y; ab(); S.gaps.push([x0, x0 + w]); S.bridges.push([x0, y0, x0 + w, y0]); x += w; line = [[x, y]]; zu(180, 0); },
      wippe() { zu(330, 0); S.wippen.push({ x: x - 60, y }); blitz(x + 90, y - 96); zu(330, 0); },
      feder() { zu(160, 0); S.pads.push({ x: x + 10, y, w: 64, art: 'feder' }); for (let i = 0; i < 3; i++) blitz(x + 170 + i * 80, y - 170 + Math.abs(i - 1) * 24); zu(90, 0); zu(420, mitte(40)); zu(160, 0); }
    };
    const rampe = (dx, dy) => { const m = Math.round(dx / 15), x0 = x, y0 = y; for (let i = 1; i <= m; i++) { const t = i / m; line.push([x0 + dx * t, y0 - dy * t * t]); } x = x0 + dx; y = y0 - dy; };      // endet steil
    zu(900 + 400, 0); const da = STUECKE.filter(q => q[1] <= n), neu = STUECKE.find(q => q[1] === n), viele = n === 1 ? 8 : 11 + Math.min(14, Math.floor(n * .55)); let vor = '', sum = da.reduce((a, q) => a + q[2], 0);
    for (let i = 0; i < viele; i++) { let art = 'huegel'; for (let tries = 0; tries < 6; tries++) { let k = z() * sum; art = da.find(q => (k -= q[2]) <= 0)[0]; if (art !== vor) break; } if (neu && (i === 1 || i === Math.floor(viele * .6))) art = neu[0]; if (i === 0) art = 'huegel'; const von = x; mach[art](); S.stuecke.push([art, von, x]); vor = art; if (z() < .5) mach.huegel(); }
    zu(300, 0); S.ende = x; zu(2600, 0); ab(); S.breit = x; S.tief = Math.max(...S.lines.flat().map(p => p[1]));
    const N = Math.ceil(x / 20), H = S.hoehe = new Float32Array(N + 1).fill(NaN); for (const l of S.lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, d] = l[i + 1]; for (let k = Math.max(0, Math.ceil(a / 20)); k <= Math.min(N, Math.floor(c / 20)); k++) H[k] = b + (d - b) * (k * 20 - a) / (c - a || 1); } return S;
  },
  boden(S, x) { const k = klemm(x / 20, 0, S.hoehe.length - 2), i = k | 0, a = S.hoehe[i], b = S.hoehe[i + 1]; return a + (b - a) * (k - i); },
  steil(S, x) { const a = this.boden(S, x - 25), b = this.boden(S, x + 25), s = Math.atan2(b - a, 50); return Number.isNaN(s) ? 0 : s; }
};

class Rennen {
  constructor(n, { wagen = 0, gegner = 3, melde = () => {} } = {}) {
    const S = this.S = Strecke.bau(n), D = this.D = Strecke.hart(n), z = Zufall(n * 77 + 5); this.n = n; this.melde = melde; this.zeit = 0; this.vor = 3; this.mond = S.thema === 'mond'; const eis = S.thema === 'winter' ? .86 : 1;
    const w = this.welt = new Platsch.World(null, { width: S.breit, height: S.tief + 1500, liquid: false, sky: true, gravity: [0, this.mond ? 560 : 1000] }); for (const l of S.lines) w.ground(l, { grip: eis });
    for (const L of S.loops) for (const [a, layer] of [[0, 1], [Math.PI, 2]]) w.ground(Array.from({ length: 29 }, (_, i) => { const t = a + i / 28 * Math.PI; return [L.x + Math.sin(t) * L.r, L.y - L.r + Math.cos(t) * L.r]; }), { layer });
    for (const t of S.things) w.add(t.k, t.x, t.y, t.s, { tough: t.k === 'box' ? 35 : 80, shards: { group: 1 }, ...(t.k === 'barrel' ? { height: 36, boom: { r: 120, power: .8 } } : {}) }); for (const b of S.bridges) w.bridge([b[0], b[1]], [b[2], b[3]], { size: 10, slack: 1.004, bend: .11 });
    for (const q of S.wippen) { const b = q.b = w.crew.box('brett', q.x, q.y - 37, 300, 9, { mu: 1.1 }); b.a = -.235; b.place(); w.pin(null, b, q.x + 5, q.y - 37, { min: -.24, max: .24, rub: .5 }); }
    const best = n < 3 ? .82 + .2 * D : n < 5 ? .92 : .97 + .05 * D; this.alle = []; const los = (i, daten, f, ich) => { const x = S.start - i * 78, car = w.car(x, Strecke.boden(S, x) - 40, { ...daten, top: daten.top * f, power: daten.power * (.55 + .45 * f) }); for (const b of car.list) b.brace = .32; const q = { car, i, ich, daten, f, grund: car.top, nitro: ich ? .35 : 0, turbo: 0, sicher: x, still: 0, dach: 0, dreh: 0, fertig: 0, blink: 0, z: Zufall(n * 13 + i) }; this.alle.push(q); return q; };
    this.ich = los(0, WAGEN[wagen], 1, true); for (let i = 1; i <= gegner; i++) los(i, WAGEN[Math.min(WAGEN.length - 1, Math.max(n > 3 ? wagen + 1 - i : 0, Math.floor(z() * (1.2 + D * 3))))], best - (i - 1) * (.075 - .03 * D)); this.eingabe = { gas: 0, bremse: 0, turbo: 0 };
  }
  get reihe() { return this.alle.slice().sort((a, b) => a.fertig && b.fertig ? a.fertig - b.fertig : a.fertig ? -1 : b.fertig ? 1 : b.car.x - a.car.x); }
  get platz() { return this.reihe.indexOf(this.ich) + 1; }
  ziel(q) {                                               // welche Neigung passt? Am Boden die kurz voraus, in der Luft die, wo er landen wird
    const { car } = q, b = car.body, S = this.S; if (car.ground) return Strecke.steil(S, b.x + b.vx * .12); const g = this.welt.gravity[1]; let x = b.x, y = b.y, v = b.vy; for (let i = 0; i < 50; i++) { x += b.vx * .04; v += g * .04; y += v * .04; if (y > Strecke.boden(S, x) - 26) return Strecke.steil(S, x); } return 0;
  }
  lenk(q, dt) {                                           // so fahren die Gegner
    const { car } = q, b = car.body, S = this.S, L = S.loops.find(l => Math.abs(b.x - l.x) < l.r + 30), e = rund(this.ziel(q) - b.a); car.gas = car.air > .05 ? 0 : 1; car.lean = L ? 0 : klemm(e * 3 - b.w * .55, -1, 1); if (q.zurueck > 0) { q.zurueck -= dt; car.gas = -1; }
    const d = b.x - this.ich.car.x; if (!q.ich) car.top = q.grund * (d > 1500 ? .86 : d > 900 ? .94 : d < -900 ? 1.1 : 1); q.will = !q.ich && this.D > .25 && car.ground && Math.abs(Strecke.steil(S, b.x)) < .2 && q.nitro > .8 || q.nitro > .05 && q.will; if (!q.ich) q.nitro = Math.min(1, q.nitro + dt * .06 * this.D);
  }
  hand(q) { const { car } = q, b = car.body, E = this.eingabe, L = this.S.loops.some(l => Math.abs(b.x - l.x) < l.r + 30), e = rund(this.ziel(q) - b.a); car.gas = car.air > .05 ? 0 : E.bremse ? -1 : E.gas ? 1 : 0; if (car.ground) car.lean = L ? 0 : klemm(e * 2.4 - b.w * .4, -.8, .8); else car.lean = E.bremse ? -1 : klemm(e * 2.6 - b.w * .55, -1, 1); q.will = E.turbo && q.nitro > .02; }      // Bremse in der Luft: Salto; sonst richtet er sich von selbst aus
  neu(q, warum) { let x = q.sicher; const S = this.S; q.car.move(x, Strecke.boden(S, x) - 46, Strecke.steil(S, x)); for (const b of q.car.list) { b.layer = 1; b.vx = 260; } q.ring = q.still = q.dach = q.dreh = q.turbo = 0; q.blink = 1.2; if (q.ich) this.melde('neu', q); }
  step(dt) {
    const w = this.welt, S = this.S; if (this.vor > 0) { const a = Math.ceil(this.vor); this.vor -= dt; if (this.vor <= 0) this.melde('los'); else if (Math.ceil(this.vor) !== a || a === 3 && !this.erste) { this.erste = true; this.melde('zahl', Math.ceil(this.vor)); } for (const q of this.alle) { q.car.gas = 0; q.car.lean = 0; for (const b of q.car.list) b.vx *= .8; } w.step(dt); return; }
    this.zeit += dt; for (const p of S.wippen) {                            // Leere Wippen kippen zurück, sonst steht der Nächste vor ihrem hohen Ende. So lange lassen sie jeden durch
      const b = p.b, voll = this.alle.some(q => Math.abs(q.car.x - p.x) < 195); if (p.frei) { b.w = Math.max(b.w - 30 * dt, -2.4); if (b.a < -.19 && !voll) p.frei = false; } else if (b.a > -.15 && !this.alle.some(q => q.car.x > p.x - 172 && q.car.x < p.x + 195)) p.frei = true; b.group = p.frei ? 1 : 0;
    }
    for (const q of this.alle) {
      const { car } = q, b = car.body; if (q.fertig) { car.gas = b.vx > 60 ? -1 : 0; car.lean = 0; q.will = false; } else if (q.ich && !this.selbst) this.hand(q); else this.lenk(q, dt);
      if (q.will && q.nitro > 0) { q.nitro = Math.max(0, q.nitro - dt * .42); q.turbo = Math.max(q.turbo, .06); } q.an = q.turbo > 0; if (q.an) { q.turbo -= dt; const v = car.speed, f = v < q.grund * 1.45 ? 950 * q.daten.nitro : 0; for (const k of car.list) { k.vx += Math.cos(b.a) * f * dt; k.vy += Math.sin(b.a) * f * dt; } } if (q.ich) car.top = q.grund * (q.an ? 1.35 : 1);
      for (const p of S.pads) if (car.ground && b.x > p.x && b.x < p.x + p.w && Math.abs(b.y - p.y) < 70) { if (p.art === 'turbo') { if (q.turbo < .3 && q.ich) this.melde('turbo', q); q.turbo = Math.max(q.turbo, .5); } else if (!(q.sprung > 0)) { q.sprung = .5; for (const k of car.list) { k.vy = -560; k.vx = Math.max(k.vx, 420); } if (q.ich) this.melde('feder', q); } } if (q.sprung > 0) q.sprung -= dt;
      const L = S.loops.find(l => Math.abs(b.x - l.x) < l.r + 70), lay = b.layer; let neu = lay; if (!L) neu = 1; else { const cy = L.y - L.r, in_ = Math.hypot(b.x - L.x, b.y - cy) < L.r; if (lay === 1 && b.x < L.x && b.y < cy && in_) neu = 2; if (in_ && b.y < L.y - 40) { const dx = b.x - L.x, dy = b.y - cy, l = Math.hypot(dx, dy) || 1, v = Math.hypot(b.vx, b.vy); if (v > 260) for (const k of car.list) { k.vx += dx / l * 620 * dt; k.vy += dy / l * 620 * dt; } } } if (neu !== lay) for (const k of car.list) k.layer = neu;
      if (!car.ground) q.dreh += b.w * dt; else { const f = Math.round(Math.abs(q.dreh) / (2 * Math.PI) + .12); if (f && !L && car.ground === 2 && !car.roof) { q.nitro = Math.min(1, q.nitro + .4 * f); if (q.ich) this.melde('salto', f); } if (car.ground === 2 || L) q.dreh = 0; }
      const flach = car.ground === 2 && !L && Math.abs(rund(b.a - Strecke.steil(S, b.x))) < .5; if (flach && !S.gaps.some(g => b.x > g[0] - 380 && b.x < g[1] + 60) && !S.wippen.some(g => Math.abs(b.x - g.x) < 220) && !S.loops.some(g => b.x > g.x - 520 && b.x < g.x + g.r + 40) && !Number.isNaN(Strecke.boden(S, b.x))) q.sicher = b.x;
      q.dach = car.roof && Math.abs(rund(b.a - Strecke.steil(S, b.x))) > 1.1 ? q.dach + dt : !L && Math.abs(rund(b.a - Strecke.steil(S, b.x))) > 1.1 && Math.hypot(b.vx, b.vy) < 130 ? q.dach + dt * .5 : Math.max(0, q.dach - dt * 2); const lahm = Math.hypot(b.vx, b.vy) < 45 && (!q.ich || this.selbst || this.eingabe.gas && !this.eingabe.bremse); q.still = lahm && !q.fertig ? q.still + dt : 0; if (q.still > 1.1 && !(q.zurueck > 0) && !q.mal && (!q.ich || this.selbst)) { q.zurueck = .7; q.mal = 1; } else if (q.still > 2.4) { q.mal = 0; this.neu(q, 'steht'); } if (!lahm) q.mal = q.still ? q.mal : 0;
      q.ring = L && b.x > L.x - L.r - 60 ? (q.ring || 0) + dt : 0; if (q.dach > .7) this.neu(q, 'dach'); else if (q.ring > 4) this.neu(q, 'ring'); else if (b.y > S.tief + 420) this.neu(q, 'loch'); q.blink = Math.max(0, q.blink - dt); if (!q.fertig && b.x > S.ende) { q.fertig = this.zeit; if (q.ich) this.melde('ziel', this.platz); }
      if (q.ich) for (const p of S.blitze) if (!p.weg && Math.hypot(p.x - b.x, p.y - b.y) < 52) { p.weg = true; q.nitro = Math.min(1, q.nitro + .25); this.melde('blitz', p); }
    } w.step(dt);
  }
}
