/* =====================================================================
   BURGEN UND WAFFEN  –  ohne Bild, läuft auch im Test
   Jede Levelnummer baut immer dieselbe Burg. Ziel: alle Dosen umwerfen.
   u zählt von der Mitte der Burg nach rechts, v vom Boden nach oben.
   ===================================================================== */
const WAFFEN = {                                          // ab: in diesem Level kommt sie dazu
  kanone: { name: 'Kanone', ab: 1, tempo: 1500, text: 'Halte auf eine Dose, ziel und lass los.' },
  rakete: { name: 'Rakete', ab: 2, tempo: 620, text: 'Neu: die Rakete. Sie fliegt gerade und explodiert beim Aufprall.' },
  streu: { name: 'Streuschuss', ab: 4, tempo: 1650, text: 'Neu: der Streuschuss. Sechs Kugeln auf einmal.' },
  laser: { name: 'Laser', ab: 6, text: 'Neu: der Laser. Zieh einen Strich, er schneidet alles entzwei, auch Seile.' },
  bombe: { name: 'Bombe', ab: 8, tempo: 980, text: 'Neu: die Bombe. Sie rollt und geht nach zwei Sekunden hoch.' },
  loch: { name: 'Schwarzes Loch', ab: 11, text: 'Neu: das schwarze Loch. Tippe, wo es alles ansaugen soll.' },
  wasser: { name: 'Wasserwerfer', ab: Infinity, tempo: 1300, text: 'Halten spritzt, bis der Tank leer ist.' }      // nur auf dem Spielplatz: Er spült jede Burg auf einmal weg
};
const ORDNUNG = Object.keys(WAFFEN);

const Burg = {
  hart(n) { return 1 - Math.exp(-(n - 1) / 18); },
  bau(n, hoch = false, ohne = false) {                    // ohne: keine schwebenden Bretter, für das Bild hinter dem Menü
   
    const z = Zufall(n * 53 + 11), D = this.hart(n), L = { n, hoch, W: hoch ? 640 : 1240, H: hoch ? 780 : 640, dinge: [], seile: [], gruppen: 0, thema: ['wiese', 'wueste', 'zucker', 'winter', 'stadt', 'mond'][Math.floor((n - 1) / 5) % 6] }; L.x = hoch ? 440 : 900; L.sockel = !hoch && n % 5 === 3 ? 70 : 0; L.y = L.H - L.sockel; L.kanone = [hoch ? 66 : 110, L.H - 40];
    const dazu = (k, u, v, w, h, more) => { const q = { k, x: L.x + u, y: L.y - v - h / 2, w, h, ...more }; L.dinge.push(q); return q; }, wahl = (...a) => a[Math.floor(z() * a.length)], stoff = () => { const r = z(); return n >= 7 && r < .12 + .3 * D ? 'stone' : n >= 3 && r < .42 ? 'glass' : 'plank'; }, dose = (u, v) => dazu('can', u, v, 25, 32), T = 13;
    const pfeiler = (u, v, h, s) => s === 'plank' ? dazu('plank', u, v, 14, h, { hoch: true }) : dazu(s, u, v, s === 'glass' ? 12 : 20, h), balken = (u, v, l) => dazu('plank', u, v, l, T), fass = (u, v) => dazu('barrel', u, v, 30, 38);
    const teile = {
      haus(c, breit, stock) { L.gruppen++; const n_ = Math.max(1, Math.round(breit / 100)), b = breit / n_, h = 60; let v = 0; for (let f = 0; f < stock; f++) { const s = stoff(); for (let i = 0; i <= n_; i++) pfeiler(c - breit / 2 + 9 + i * (breit - 18) / n_, v, h, s); balken(c, v + h, breit + 6); for (let i = 0; i < n_; i++) { const u = c - breit / 2 + (i + .5) * b; if (n >= 5 && z() < .2) fass(u, v); else if (z() < .5 + .3 * D) dose(u, v); } v += h + T; } if (z() < .8) dose(c, v); else dazu('box', c, v, 36, 36); return v; },
      pyramide(c, breit) { L.gruppen++; const s = 40, m = Math.min(5, Math.max(2, Math.floor(breit / (s + 1)))); let v = 0; for (let j = m; j > 0; j--) { for (let i = 0; i < j; i++) { const u = c + (i - (j - 1) / 2) * (s + 1); if (j < m && i > 0 && i < j - 1 && z() < .3) dazu('box', u, v, s, s, { fass: 0 }); else if (n >= 5 && j === m && i === (m >> 1) && z() < .6) dazu('barrel', u, v, 32, s); else dazu(n >= 7 && z() < D * .5 ? 'stone' : 'box', u, v, s, s); } v += s; } dose(c, v); return v; },
      regal(c, breit, stock) { L.gruppen++; let v = 0; for (let f = 0; f < stock; f++) { const s = 34; for (const e of [-1, 1]) dazu(n >= 7 && z() < .4 ? 'stone' : 'box', c + e * (breit / 2 - 20), v, s, s); balken(c, v + s, breit + 4); v += s + T; } const m = Math.max(1, Math.min(4, Math.floor(breit / 46))); for (let i = 0; i < m; i++) dose(c + (i - (m - 1) / 2) * 42, v); if (m > 2 && z() < .7) { balken(c, v + 32, (m - 1) * 42 + 30); dose(c - 21, v + 32 + T); dose(c + 21, v + 32 + T); } return v; },
      turm(c, breit, stock) { L.gruppen++; let v = 0; const b = Math.min(74, breit); for (let f = 0; f < stock + 1; f++) { const h = 54, s = stoff(); pfeiler(c - b / 2 + 10, v, h, s); pfeiler(c + b / 2 - 10, v, h, s); balken(c, v + h, b + 8); if (z() < .5) dose(c, v); v += h + T; } dose(c, v); return v; },
      schweber(c, v) { L.gruppen++; const m = z() < .5 + .3 * D ? 2 : 1, l = 46 + m * 34; dazu('plank', c, v, l, T, { fest: true }); for (let i = 0; i < m; i++) dose(c + (i - (m - 1) / 2) * 38, v + T); if (n >= 10 && z() < .3 + .3 * D) dazu(n >= 16 ? 'stone' : 'glass', c - l / 2 + 7, v + T, 12, 48); },
      bunker(c) { L.gruppen++; for (const e of [-1, 1]) dazu('stone', c + e * 40, 0, 17, 58); dazu('stone', c, 58, 112, 22); dose(c, 0); if (z() < .6) dose(c, 80); return 80; },
      haken(c, breit) { L.gruppen++; const v = 210 + 60 * z(), m = 2; for (let i = 0; i < m; i++) dose(c + (i ? 36 : -36), 0); const l = dazu('plank', c, v, breit * .8, T, { fest: true }); const k = dazu('iron', c, v - 120, 46, 46); L.seile.push([L.dinge.indexOf(k), [L.x + c, L.y - v]]); return v; }
    };
    if (n === 1) { teile.regal(0, 150, 1); } else if (n === 2) { teile.haus(0, 120, 2); } else {
      const arten = ['haus', 'haus', 'pyramide', 'regal', 'turm', ...(n >= 6 ? ['haken'] : []), ...(n >= 9 ? ['bunker'] : [])], stock = 1 + Math.floor(z() * (1.3 + D * 2.4)), zwei = z() < .45 + .3 * D; if (n === 6) { teile.haken(-66, 130); teile.regal(82, 130, 1); } else if (zwei) { teile[wahl(...arten)](-82, 132, stock); teile[wahl(...arten)](82, 132, 1 + Math.floor(z() * stock)); } else teile[wahl('haus', 'haus', 'pyramide', 'regal')](0, wahl(190, 220, 250), stock);
      const oben = Math.max(...L.dinge.map(q => L.y - q.y + q.h / 2)); if (n !== 6 && !ohne) for (let i = 0, m = n < 3 ? 0 : n < 12 ? 1 : n < 26 ? 1 + Math.floor(z() * 1.6) : 1 + Math.floor(z() * 2.4), e = z() < .5 ? -1 : 1; i < m; i++) teile.schweber(i === 2 ? 0 : (i ? -e : e) * (74 + 40 * z()), Math.min(500, oben + 60 + 70 * z() + (i === 2 ? 90 : 0)));
      if (n >= 9 && z() < .3 + .3 * D) for (let i = 0; i < 2 + Math.floor(z() * 3); i++) dazu('stone', -178, i * 38, 34, 38);
    }
    if (!L.dinge.some(q => q.k === 'can')) { const d = L.dinge.reduce((a, q) => q.k !== 'iron' && q.y - q.h / 2 < a.y - a.h / 2 ? q : a); dose(d.x - L.x, L.y - d.y + d.h / 2); } const N = L.dosen = L.dinge.filter(q => q.k === 'can').length;
    const da = ORDNUNG.filter(k => WAFFEN[k].ab <= n), neu = da.find(k => WAFFEN[k].ab === n), A = L.vorrat = {}; const gib = (k, m = 1) => { A[k] = (A[k] || 0) + m; }; if (neu) gib(neu, n === 1 ? 4 : 2); if (n > 1) { gib('kanone', 1 + (z() < .6 ? 1 : 0)); if (n > 2) gib('rakete'); for (let i = Object.values(A).reduce((a, b) => a + b, 0); i < 2 + Math.min(6, Math.max(L.gruppen, Math.ceil(N / 2)) + (n > 20 ? 1 : 0)); i++) gib(wahl(...da)); if (L.dinge.filter(q => q.k === 'stone').length > 4) { const s = wahl(...da.filter(k => k === 'bombe' || k === 'loch' || k === 'rakete')); gib(s); if (n > 20) gib(A.loch ? 'rakete' : 'loch'); } }      // gegen viel Stein hilft nur, was stark ist
    L.neu = neu; return L;
  }
};

class Gefecht {
  /* frei: Spielplatz ohne Ziel, alles ist unbegrenzt da */
  constructor(n, { hoch = false, ohne = false, frei = false, extra = 0, melde = () => {} } = {}) {
    const L = this.L = Burg.bau(n, hoch, ohne); this.frei = frei; this.melde = melde; this.zeit = 0; this.vorrat = { ...L.vorrat }; this.voll = this.rest; if (extra) this.vorrat.rakete = (this.vorrat.rakete || 0) + extra; if (frei) for (const k of ORDNUNG) this.vorrat[k] = Infinity; this.ruhe = 0; this.schuesse = 0; this.fertig = false; this.strahl = null;
    const w = this.welt = new Platsch.World(null, { width: L.W, height: L.H, liquid: frei, breakable: true, sky: true, detail: .5, full: .3 }); if (L.sockel) w.add('post', L.x + (hoch ? 20 : 0), L.H - L.sockel / 2, hoch ? 440 : 420, { height: L.sockel, fixed: true, paint: () => {}, sockel: true });
    this.dosen = []; const B = L.dinge.map(q => { const b = this.setz(q); if (q.k === 'can') this.dosen.push(b); return b; }); for (const [i, p] of L.seile) w.rope(B[i], p); w.crew.melde = null; w.on('blast', q => this.melde('knall', q)); w.on('break', q => this.melde('bruch', q)); w.on('cut', q => this.melde('schnitt', q)); w.on('hit', q => this.melde('stoss', q));
  }
  setz(q) { const w = this.welt, o = { fixed: !!q.fest }; if (q.k === 'plank') return w.add('plank', q.x, q.y, Math.max(q.w, q.h), { height: Math.min(q.w, q.h), angle: q.hoch ? Math.PI / 2 : 0, ...o }); if (q.k === 'iron') return w.add('iron', q.x, q.y, q.w); const b = w.add(q.k, q.x, q.y, q.w, { height: q.h, ...o }); if (q.k === 'can') { b.start = [q.x, q.y]; b.tough = undefined; } return b; }
  get offen() { return this.dosen.filter(d => !d.hit).length; }
  get rest() { return Object.values(this.vorrat).reduce((a, b) => a + b, 0); }
  ziel(k, x, y) {                                         // Winkel, mit dem ein Schuss durch den Punkt x, y geht; die flache der beiden Bahnen
    const [x0, y0] = this.muendung(0), W = WAFFEN[k], v = W.tempo, g = 1000, dx = x - x0, dy = y0 - y, q = v * v * v * v - g * (g * dx * dx + 2 * dy * v * v); if (k === 'rakete') return Math.atan2(y - y0, dx); if (dx < 8) return Math.atan2(y - y0, dx); if (q < 0) return -Math.PI / 4; return -Math.atan((v * v - Math.sqrt(q)) / (g * dx));
  }
  muendung(l = 46, a = this.winkel || 0) { const [x, y] = this.L.kanone; return [x + Math.cos(a) * l, y + Math.sin(a) * l]; }
  bahn(k, a, n = 60) { const v = WAFFEN[k].tempo, g = k === 'rakete' ? 0 : 1000; let [x, y] = this.muendung(46, a), u = Math.cos(a) * v, w = Math.sin(a) * v; const p = []; for (let i = 0; i < n; i++) { const X = x + u / 60, Y = y + w / 60; w += g / 60; const h = this.welt.ray(x, y, X, Y); if (h) { p.push([h.x, h.y]); p.treffer = h; break; } p.push([x = X, y = Y]); if (y > this.L.H) break; } return p; }
  schuss(k, x, y, x1, y1) {                               // x1, y1 nur für den Laser: Ende des Strichs
    if (this.fertig || !(this.vorrat[k] > 0)) return false; const w = this.welt; if (k === 'laser') { if (Math.hypot(x1 - x, y1 - y) < 30) return false; w.cut(x, y, x1, y1); } else if (k === 'loch') w.hole(x, y, { r: 230, power: 3000, time: 2.6 }); else {
      const a = this.winkel = klemmen(this.ziel(k, x, y), -1.5, .35), [u, v] = this.muendung(50, a), t = WAFFEN[k].tempo; if (k === 'kanone') w.shoot('ball', u, v, a, t, { size: 23 }); else if (k === 'rakete') w.shoot('rocket', u, v, a, t, { size: 21, boom: { r: 112, power: 1 } }); else if (k === 'bombe') w.shoot('bomb', u, v, a, t, { size: 28, fuse: 2, boom: { r: 165, power: 1.35 } }); else if (k === 'streu') for (let i = 0; i < 6; i++) { const b = w.shoot('ball', u, v, a + (i - 2.5) * .035, t * (1 + (i % 2) * .04), { size: 12 }); b.group = 2; } else if (k === 'wasser') { if (this.strahl) return false; this.strahl = w.tap(u, v, 'water', { angle: a, speed: t, width: 22 }); this.strahl.rest = 2.6; }
      this.rueck = 1; if (k !== 'wasser') w.fx.boom(u + Math.cos(a) * 8, v + Math.sin(a) * 8, 17); w.fx.shake = Math.min(w.fx.shake, .25);
    } this.vorrat[k]--; this.schuesse++; this.ruhe = 0; this.melde('schuss', k); return true;
  }
  lenk(x, y) { if (this.strahl) { this.winkel = klemmen(this.ziel('wasser', x, y), -1.5, .35); [this.strahl.x, this.strahl.y] = this.muendung(50); this.strahl.angle = this.winkel; } }
  step(dt) {
    const w = this.welt; this.zeit += dt; this.rueck = Math.max(0, (this.rueck || 0) - dt * 4); if (this.strahl && (this.strahl.rest -= dt) <= 0) { w.remove(this.strahl); this.strahl = null; } w.step(dt); let wild = 0; for (const b of w.crew.list) if (!b.thin && (b.vx * b.vx + b.vy * b.vy > 900 || b.fuse > 0 || b.push)) wild++;
    for (const d of this.dosen) if (!d.hit) { const da = w.crew.list.includes(d), a = Math.abs(Math.atan2(Math.sin(d.a), Math.cos(d.a))); if (!da || a > 1.05 || Math.hypot(d.x - d.start[0], d.y - d.start[1]) > 62 || d.shock > 2.4e5) { d.hit = true; this.melde('dose', d); } }
    this.ruhe = wild || w.holes.length || this.strahl ? 0 : this.ruhe + dt; if (this.fertig || this.frei) return; if (!this.offen) { this.fertig = true; this.melde('sieg', this.rest >= (this.voll > 6 ? 3 : 2) ? 3 : this.rest ? 2 : 1); } else if (!this.rest && (this.ruhe > .8 || (this.leer = (this.leer || 0) + dt) > 9)) { this.fertig = true; this.melde('leer'); }
  }
}
const klemmen = (v, a, b) => v < a ? a : v > b ? b : v;
