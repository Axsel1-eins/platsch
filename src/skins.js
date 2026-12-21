/* =====================================================================
   SKINS  –  neun unabhängige Plätze, jede Kombination ist erlaubt.
   Teile ändern nur die Zeichnung, nie Volumen, Geometrie oder Regeln.
   ===================================================================== */
const SLOTS = {
  glass: { name: 'Glas', parts: [['klar', 'Klassisch', 0], ['milch', 'Milchglas', 300], ['holz', 'Holzfassung', 400], ['neon', 'Neon', 500], ['kristall', 'Kristall', 600]] },
  rim: { name: 'Rand', parts: [['rund', 'Rund', 0], ['zacken', 'Gezackt', 250], ['kolben', 'Laborkolben', 300], ['gold', 'Gold', 350]] },
  cap: { name: 'Verschluss', parts: [['korken', 'Korken', 0], ['kron', 'Kronkorken', 250], ['schleife', 'Schleife', 300], ['stein', 'Edelstein', 700]] },
  liquid: { name: 'Flüssigkeit', parts: [['glatt', 'Glatt', 0], ['glitzer', 'Glitzer', 500], ['perle', 'Perlmutt', 600], ['lava', 'Lava-Leuchten', 800]] },
  palette: { name: 'Farben', parts: [['standard', 'Standard', 0], ['pastell', 'Pastell', 400], ['kontrast', 'Kontrast', 400]] },
  pour: { name: 'Gießen', parts: [['ohne', 'Ohne', 0], ['dampf', 'Dampf', 300], ['funken', 'Funken', 350], ['noten', 'Notenblätter', 450]] },
  win: { name: 'Sieg', parts: [['konfetti', 'Konfetti', 0], ['regen', 'Farbregen', 400], ['feuer', 'Feuerwerk', 600]] },
  back: { name: 'Hintergrund', parts: [['nacht', 'Nacht', 0], ['labor', 'Labor', 500], ['wasser', 'Unterwasser', 700], ['all', 'Weltraum', 900]] },
  pool: { name: 'Becken', parts: [['farbe', 'Farbe', 0], ['lava', 'Lava', 700], ['sterne', 'Sternenmeer', 800], ['aqua', 'Aquarium', 900]] }
};
const PARTS = {};
for (const slot of Object.keys(SLOTS)) for (const [key, name, price] of SLOTS[slot].parts) PARTS[slot + '.' + key] = { id: slot + '.' + key, slot, key, name, price };
const isPart = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(PARTS, id);
const BASE_COLORS = COLORS.slice();

const Look = {
  trial: {}, slot: 'glass', glass: null, spin: 0, fx: [], tabs: [],

  fresh() { return Object.fromEntries(Object.keys(SLOTS).map(s => [s, SLOTS[s].parts[0][0]])); },
  owns(id) { return isPart(id) && (PARTS[id].price === 0 || Store.data.own.includes(id)); },
  cleanOwn(list) { return Array.isArray(list) ? [...new Set(list)].filter(id => isPart(id) && PARTS[id].price > 0) : []; },
  clean(look, own) {                                      // unbekannte oder nicht gekaufte Teile fallen auf das erste zurück
    const out = this.fresh();
    for (const s of Object.keys(SLOTS)) { const id = s + '.' + (look && typeof look === 'object' ? look[s] : ''); if (isPart(id) && (PARTS[id].price === 0 || own.includes(id))) out[s] = PARTS[id].key; }
    return out;
  },
  cleanSaved(list, own) { return Array.from({ length: 5 }, (_, i) => { const q = Array.isArray(list) ? list[i] : null; return q && typeof q === 'object' ? { name: String(q.name || 'Look ' + (i + 1)).slice(0, 18), look: this.clean(q.look, own) } : null; }); },
  gift() { return Object.values(PARTS).filter(p => p.price > 0 && !this.owns(p.id)).sort((a, b) => a.price - b.price)[0] || null; },

  // Welches Teil gilt gerade? Bei „Bunt gemischt“ bekommt jedes Spielglas ein anderes eigenes Teil.
  of(slot, g) {
    if (Screens.seen === 'look' && (!g || g === this.glass)) return this.trial[slot] || Store.data.look[slot];
    if (Store.data.wild && g && g.no !== undefined && (slot === 'glass' || slot === 'rim' || slot === 'cap')) {
      const own = SLOTS[slot].parts.filter(p => this.owns(slot + '.' + p[0]));
      return own[(g.no * 7 + slot.length * 3) % own.length][0];
    }
    return Store.data.look[slot];
  },

  shade(key) {                                            // Farbpalette in die gemeinsamen Farbtabellen schreiben
    BASE_COLORS.forEach((hex, i) => {
      COLORS[i] = key === 'pastell' ? this.hex(channels(hex).map(v => lerp(v, 255, .2))) : key === 'kontrast' ? this.vivid(hex) : hex;
      LIGHT[i] = mix(COLORS[i], '#ffffff', .5); patternCache[i] = null;
    });
  },
  hex(rgb) { return '#' + rgb.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); },   // alle Farbtabellen erwarten #rrggbb
  vivid(hex) {                                            // kräftiger: weg vom Grau, Helles heller, Dunkles dunkler
    const p = channels(hex), mid = (p[0] + p[1] + p[2]) / 3, lum = luminance(hex) > .3 ? 1.06 : .9;
    return this.hex(p.map(v => (mid + (v - mid) * 1.18) * lum));
  },
  worn: '',
  apply() {                                               // Palette und Hintergrund nur bei einer Änderung neu aufbauen
    const p = this.of('palette'), key = p + '/' + this.of('back');
    if (key === this.worn) return;
    const first = !this.worn; this.worn = key;
    this.shade(p);
    if (view.cw) paintBackground(bg.width, bg.height);
    if (!first) { Paint.buttons(); Lab.key = ''; Lab.sync(); }
  },

  /* ---- Glas, Rand, Verschluss: im Koordinatensystem des Glases ---- */
  walls: {
    klar(c) { c.strokeStyle = 'rgba(226,232,255,.80)'; c.lineWidth = 1.7; c.stroke(OUTER); },
    milch(c) { c.strokeStyle = 'rgba(238,242,255,.34)'; c.lineWidth = 6; c.stroke(OUTER); c.strokeStyle = 'rgba(250,251,255,.9)'; c.lineWidth = 2.2; c.stroke(OUTER); },
    neon(c) { for (const [w, a] of [[10, .13], [6, .24], [3, .95]]) { c.strokeStyle = 'rgba(70,255,226,' + a + ')'; c.lineWidth = w; c.stroke(OUTER); } c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(OUTER); },
    kristall(c) {
      c.strokeStyle = 'rgba(200,238,255,.95)'; c.lineWidth = 2.6; c.stroke(OUTER);
      c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 1; c.beginPath();
      for (let y = 34; y < 128; y += 31) { c.moveTo(-20, y); c.lineTo(0, y + 15); c.lineTo(20, y); c.moveTo(-20, y + 30); c.lineTo(0, y + 15); c.lineTo(20, y + 30); }
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,' + (.5 + .45 * Math.sin(Prefs.calm ? 0 : clock * 3)) + ')'; Look.star(c, 17, 30, 5); Look.star(c, -18, 112, 4);
    },
    holz(c) {
      c.strokeStyle = 'rgba(226,232,255,.7)'; c.lineWidth = 1.6; c.stroke(OUTER); c.lineCap = 'butt';
      for (const [w, s] of [[7, '#4b2a10'], [4.6, '#a8692f'], [1.2, '#d99a58']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.arc(0, CY, 23.6, Math.PI - .15, .15, true); c.stroke(); }
      c.fillStyle = '#a8692f'; c.strokeStyle = '#4b2a10'; c.lineWidth = 1.2;
      for (const x of [-26.5, 21.5]) { c.beginPath(); c.rect(x, 16, 5, CY - 14); c.fill(); c.stroke(); }
      c.lineCap = 'round';
    }
  },
  rims: {
    rund(c) { pill(c, -26, -3.6, 52, 7.2); c.fillStyle = 'rgba(200,210,255,.26)'; c.fill(); c.strokeStyle = 'rgba(240,243,255,.94)'; c.lineWidth = 1.6; c.stroke(); Look.gleam(c, 'rgba(255,255,255,.75)'); },
    gold(c) { pill(c, -26.5, -4.4, 53, 8.8); c.fillStyle = '#f0a91c'; c.fill(); c.strokeStyle = '#fff0a8'; c.lineWidth = 1.7; c.stroke(); c.beginPath(); c.moveTo(-21, 2); c.lineTo(21, 2); c.strokeStyle = '#a86600'; c.lineWidth = 1.5; c.stroke(); Look.gleam(c, '#fffbe0'); },
    zacken(c) { c.beginPath(); c.moveTo(-26, 4); for (let i = 0; i < 8; i++) { c.lineTo(-26 + i * 6.5 + 3.25, -7); c.lineTo(-26 + (i + 1) * 6.5, i === 7 ? 4 : -1); } c.closePath(); c.fillStyle = 'rgba(190,206,255,.45)'; c.fill(); c.strokeStyle = 'rgba(244,246,255,.95)'; c.lineWidth = 1.6; c.stroke(); },
    kolben(c) { c.beginPath(); c.moveTo(-21, 7); c.quadraticCurveTo(-21, -1, -28.5, -6); c.lineTo(28.5, -6); c.quadraticCurveTo(21, -1, 21, 7); c.closePath(); c.fillStyle = 'rgba(200,212,255,.32)'; c.fill(); c.strokeStyle = 'rgba(244,246,255,.95)'; c.lineWidth = 1.8; c.stroke(); Look.gleam(c, '#fff'); }
  },
  gleam(c, s) { c.beginPath(); c.moveTo(-20, -1.2); c.lineTo(-4, -1.2); c.strokeStyle = s; c.lineWidth = 1.3; c.stroke(); },
  star(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); },
  caps: {
    korken(c) {
      c.beginPath(); c.moveTo(-21.5, -15); c.quadraticCurveTo(0, -18, 21.5, -15); c.lineTo(18.5, 14); c.quadraticCurveTo(0, 17, -18.5, 14); c.closePath(); c.fillStyle = CORK; c.fill();
      c.fillStyle = 'rgba(90,50,15,.45)'; for (const s of [[-11, -9, 1.3], [5, -4, 1.6], [12, -11, 1], [-4, 5, 1.2], [10, 7, 1.3], [-13, 2, .9]]) { c.beginPath(); c.arc(s[0], s[1], s[2], 0, 7); c.fill(); }
    },
    kron(c) {
      c.beginPath(); c.moveTo(-24, -1); c.quadraticCurveTo(-22, -13, -13, -14); c.lineTo(13, -14); c.quadraticCurveTo(22, -13, 24, -1);
      for (let i = 7; i >= 0; i--) { c.lineTo(-24 + i * 6 + 3, 5); c.lineTo(-24 + i * 6, -.5); }
      c.closePath(); c.fillStyle = '#e5304a'; c.fill(); c.strokeStyle = '#ffd3d9'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#fff'; Look.star(c, 0, -7, 6);
    },
    schleife(c) {
      pill(c, -23, -6, 46, 12); c.fillStyle = '#c51d78'; c.fill(); c.fillStyle = '#ff5fae'; c.strokeStyle = '#7d0f49'; c.lineWidth = 1.3;
      for (const d of [-1, 1]) {
        c.beginPath(); c.moveTo(d * 2, -1); c.lineTo(d * 13, 17); c.lineTo(d * 5, 15); c.lineTo(0, 1); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(0, -4); c.bezierCurveTo(d * 8, -20, d * 25, -21, d * 22, -6); c.bezierCurveTo(d * 21, 3, d * 8, 2, 0, -4); c.fill(); c.stroke();
      }
      c.beginPath(); c.arc(0, -3, 5, 0, 7); c.fill(); c.stroke();
    },
    stein(c) {
      const face = (p, s) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = s; c.fill(); };
      pill(c, -20, 0, 40, 11); c.fillStyle = '#e0a21a'; c.fill();
      face([[-19, -8], [-10, -18], [10, -18], [19, -8], [0, 9]], '#2fd6e8'); face([[-19, -8], [-10, -18], [-6, -8]], '#a8f6ff'); face([[-6, -8], [6, -8], [0, 9]], '#7ceaf7'); face([[10, -18], [19, -8], [6, -8]], '#14a5c2'); face([[-10, -18], [10, -18], [6, -8], [-6, -8]], '#d9fcff');
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-19, -8); c.lineTo(19, -8); c.stroke();
    }
  },
  cap(c, g) { this.caps[this.of('cap', g)](c); },
  front(c, g) {
    c.lineCap = c.lineJoin = 'round';
    this.walls[this.of('glass', g)](c);
    pill(c, -14.5, 14, 4.6, 128); c.fillStyle = 'rgba(255,255,255,.34)'; c.fill();
    pill(c, -8, 20, 1.6, 74); c.fillStyle = 'rgba(255,255,255,.20)'; c.fill();
    pill(c, 14, 12, 2, 138); c.fillStyle = 'rgba(255,255,255,.20)'; c.fill();
    c.beginPath(); c.arc(0, CY, 15.5, 2.1, 2.75); c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 2.4; c.stroke();
    this.rims[this.of('rim', g)](c);
  },
  liquid(c, g, nx, ny) {                                  // Schimmer über der Flüssigkeit, an ihrem Spiegel abgeschnitten
    const kind = this.of('liquid', g), v = volume(g);
    if (kind === 'glatt' || v < .02) return;
    const top = levelFor(nx, ny, v * UNIT), t = Prefs.calm ? 0 : clock, p = (a, d) => [ny * a + nx * d, -nx * a + ny * d];
    c.save(); c.beginPath();
    [p(-220, top), p(220, top), p(220, top + 300), p(-220, top + 300)].forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]));
    c.closePath(); c.clip();
    if (kind === 'glitzer') for (let i = 0; i < 17; i++) {
      const f = .5 + .5 * Math.sin(t * (1.6 + i % 5 * .45) + i * 2.4);
      c.fillStyle = 'rgba(255,255,255,' + (.15 + .8 * f * f) + ')'; this.star(c, (i * 37 % 33) - 16, 14 + i * 53 % 142 + 3 * Math.sin(t * .7 + i), 1.6 + 2.6 * f);
    }
    if (kind === 'perle') for (let i = 0; i < 7; i++) {
      const y = (i * 27 + t * 7) % 189 - 10;
      c.strokeStyle = ['rgba(255,190,235,.34)', 'rgba(190,240,255,.34)', 'rgba(255,250,205,.32)'][i % 3]; c.lineWidth = 6;
      c.beginPath(); c.moveTo(-26, y); c.bezierCurveTo(-8, y - 13 + 5 * Math.sin(t + i), 8, y + 19, 26, y + 5); c.stroke();
    }
    if (kind === 'lava') for (let i = 0; i < 7; i++) {
      const y = 170 - (t * (7 + i % 3 * 4) + i * 31) % 178, x = 10 * Math.sin(t * .5 + i * 2.1), r = 5 + i % 3 * 2.6;
      c.fillStyle = 'rgba(255,246,190,.2)'; c.beginPath(); c.ellipse(x, y, r + 4, r + 6, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,250,215,.36)'; c.beginPath(); c.ellipse(x, y, r, r + 2, 0, 0, 7); c.fill();
    }
    c.restore();
  },

  /* ---- Effekte beim Gießen ---- */
  puff(kind, x, y, color) {
    const spark = kind === 'funken';
    this.fx.push({ kind, x: x + rand(-20, 20), y: y + rand(-12, 4), vx: rand(-34, 34), vy: spark ? rand(-150, -40) : rand(-52, -26), t: 0, life: spark ? .6 : 1.3, c: color, n: Math.random() < .5 ? '♪' : '♫' });
  },
  stepFx(dt) {
    const kind = this.of('pour');
    if (kind !== 'ohne' && Prefs.effects && !Prefs.calm) {
      const often = dt * (kind === 'noten' ? 7 : 26);
      for (const p of pours) if (p.flow > 0 && this.fx.length < 70 && Math.random() < often) this.puff(kind, p.B.x, p.B.y, LIGHT[p.mix ? p.mix[2] : p.c]);
      if (this.spin > 0) { this.spin -= dt; if (Math.random() < often) this.puff(kind, this.glass.x, this.glass.y - 6, LIGHT[2]); }
    }
    for (const q of this.fx) { q.t += dt / q.life; if (q.kind === 'funken') q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    this.fx = this.fx.filter(q => q.t < 1);
  },
  drawFx(c) {
    for (const q of this.fx) {
      c.globalAlpha = 1 - q.t; c.fillStyle = q.kind === 'dampf' ? 'rgba(235,240,255,.34)' : q.c;
      if (q.kind === 'funken') this.star(c, q.x, q.y, 5 * (1 - q.t * .6));
      else if (q.kind === 'dampf') { c.beginPath(); c.arc(q.x, q.y, 5 + 15 * q.t, 0, 7); c.fill(); }
      else { c.font = '700 21px "Segoe UI Symbol", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(q.n, q.x + 4 * Math.sin(q.t * 9), q.y); }
    }
    c.globalAlpha = 1;
  },
  party() {                                               // Sieg: Teilchen für die Konfetti-Fläche, false = normales Konfetti
    const kind = this.of('win'), out = [];
    if (kind === 'feuer') for (let b = 0; b < 8; b++) {
      const x = rand(.12, .88) * view.cw, y = rand(.12, .5) * view.ch, c = COLORS[VIVID[b % VIVID.length]], v = Math.sqrt(view.ch) * 13;
      for (let i = 0; i < 26; i++) { const w = i / 26 * 6.283, s = v * (i % 2 ? 1 : .6); out.push({ x, y, vx: Math.cos(w) * s, vy: Math.sin(w) * s - 60, a: w, va: 5, f: 0, s: rand(4, 7), c: i % 5 ? c : '#fff', t: -b * .22, end: 1.5, star: true }); }
    } else if (kind === 'regen') for (let i = 0; i < 110; i++) out.push({ x: rand(0, 1) * view.cw, y: rand(-1.3, 0) * view.ch, vx: 0, vy: rand(380, 620), a: 0, va: 0, f: 0, s: rand(3, 6), c: COLORS[VIVID[i % VIVID.length]], t: 0, rain: true });
    return out.length ? out : false;
  },

  /* ---- Hintergründe: einmal gemalt, w und h in Gerätepixeln ---- */
  sky: { nacht: ['#3a1a72', '#24134f', '#0b0f30', '112,72,205'], labor: ['#17464f', '#122f3f', '#0a1626', '60,190,190'], wasser: ['#1377a8', '#0b437c', '#04173f', '70,200,240'], all: ['#1a0b33', '#0b0720', '#030310', '190,60,170'] },
  scenery(c, w, h, rnd, key) {
    const u = w / view.cw, m = Math.min(w, h), dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };
    if (key === 'labor') for (const y of [.2, .47, .74]) { // Regale mit blassen Kolben
      c.fillStyle = 'rgba(150,230,230,.13)'; c.fillRect(0, h * y, w, 5 * u);
      for (let x = (24 + rnd() * 40) * u; x < w; x += (58 + rnd() * 60) * u) {
        const s = (16 + rnd() * 14) * u; c.fillStyle = 'rgba(160,240,235,' + (.05 + rnd() * .07) + ')'; c.beginPath();
        if (rnd() < .5) { c.moveTo(x - s * .22, h * y - s * 1.9); c.lineTo(x + s * .22, h * y - s * 1.9); c.lineTo(x + s * .22, h * y - s * 1.1); c.lineTo(x + s * .85, h * y); c.lineTo(x - s * .85, h * y); c.lineTo(x - s * .22, h * y - s * 1.1); }
        else { c.arc(x, h * y - s * .7, s * .7, 0, 7); c.rect(x - s * .2, h * y - s * 2, s * .4, s * .8); }
        c.fill();
      }
    }
    if (key === 'wasser') {                               // Lichtstrahlen, Blasen, Seegras
      for (let i = 0; i < 6; i++) { const x = rnd() * w, d = (40 + rnd() * 90) * u, g = c.createLinearGradient(0, 0, 0, h * .8); g.addColorStop(0, 'rgba(190,245,255,.13)'); g.addColorStop(1, 'rgba(190,245,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + d * .6, 0); c.lineTo(x + d * 1.9, h * .8); c.lineTo(x + d * .5, h * .8); c.fill(); }
      for (let i = 0; i < 34; i++) { c.strokeStyle = 'rgba(200,245,255,' + (.08 + rnd() * .2) + ')'; c.lineWidth = 1.2 * u; dot(rnd() * w, rnd() * h, (2 + rnd() * 7) * u); c.stroke(); }
      c.lineCap = 'round';
      for (let i = 0; i < 16; i++) { const x = rnd() * w, l = (70 + rnd() * 130) * u; c.strokeStyle = 'rgba(20,150,120,.28)'; c.lineWidth = (5 + rnd() * 6) * u; c.beginPath(); c.moveTo(x, h); c.bezierCurveTo(x + 24 * u, h - l * .4, x - 24 * u, h - l * .7, x + 10 * u, h - l); c.stroke(); }
    }
    if (key === 'all') {                                  // Nebel, Sterne, Planeten
      for (const [x, y, r, q] of [[.2, .3, .6, '180,50,190'], [.85, .62, .55, '40,90,220'], [.5, .9, .5, '220,80,90']]) { const g = c.createRadialGradient(w * x, h * y, 0, w * x, h * y, m * r); g.addColorStop(0, 'rgba(' + q + ',.24)'); g.addColorStop(1, 'rgba(' + q + ',0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      for (let i = 0; i < 190; i++) { c.fillStyle = 'rgba(255,255,255,' + (.2 + rnd() * .7) + ')'; dot(rnd() * w, rnd() * h, (.4 + rnd() * 1.2) * u); c.fill(); }
      const planet = (x, y, r, a, b, ring) => { const g = c.createRadialGradient(x - r * .4, y - r * .4, r * .1, x, y, r); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; dot(x, y, r); c.fill(); if (ring) { c.strokeStyle = 'rgba(255,220,170,.45)'; c.lineWidth = r * .14; c.beginPath(); c.ellipse(x, y, r * 1.8, r * .42, -.35, 0, 7); c.stroke(); } };
      c.globalAlpha = .55; planet(w * .86, h * .17, 30 * u, '#ffcf8a', '#8a3a2a', true); planet(w * .1, h * .72, 19 * u, '#a8d8ff', '#25306e', false); c.globalAlpha = 1;
    }
  },

  /* ---- Becken: eigene Grundfarbe, die einlaufende Farben noch annimmt ---- */
  tide(rgb, x, key) {
    if (key === 'farbe') return rgb;
    const base = key === 'lava' ? [235, 70 + 55 * Math.sin(x * 9 + Flows.time * .7), 12] : key === 'aqua' ? [22, 130, 190] : [40, 22, 104];
    return rgb.map((v, i) => lerp(v, base[i], .62));
  },
  inPool(c, key) {                                        // Bewohner des Beckens
    const W = view.cw, H = view.ch, t = Flows.time, d = Pool.level;
    if (key === 'lava') for (let i = 0; i < 9; i++) { const f = (t * .3 + i * .37) % 1; c.fillStyle = 'rgba(255,225,120,.75)'; c.beginPath(); c.arc((i * .618 % 1) * W, H - d * f * .95, (3 + i % 3 * 2) * Math.sin(Math.PI * f), 0, 7); c.fill(); }
    if (key === 'sterne') for (let i = 0; i < 46; i++) { c.fillStyle = 'rgba(255,248,220,' + (.25 + .7 * Math.pow(.5 + .5 * Math.sin(t * 1.5 + i * 1.9), 2)) + ')'; this.star(c, (i * .618 % 1) * W, H - (i * .381 % 1) * d * .95, 2 + i % 4); }
    if (key === 'aqua') for (let i = 0; i < 5; i++) {
      const dir = i % 2 ? 1 : -1, x = ((i * .23 + dir * t * (.018 + i * .004)) % 1 + 1) % 1 * (W + 60) - 30, y = H - d * (.25 + i % 3 * .22) + 3 * Math.sin(t * 2 + i), s = 8 + i % 3 * 2, w = 3 * Math.sin(t * 9 + i);
      c.save(); c.translate(x, y); c.scale(dir, 1); c.fillStyle = ['#ff9d2e', '#ffe04a', '#ff6fae', '#8dffcf', '#ff7a5c'][i];
      c.beginPath(); c.ellipse(0, 0, s, s * .56, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-s * .8, 0); c.lineTo(-s * 1.6, -s * .5 + w); c.lineTo(-s * 1.6, s * .5 + w); c.closePath(); c.fill();
      c.fillStyle = '#1c0f3e'; c.beginPath(); c.arc(s * .5, -1.5, 1.6, 0, 7); c.fill(); c.restore();
    }
  },

  /* ---- Umkleide ---- */
  show() {
    this.trial = {};
    if (!this.glass) this.glass = newGlass([0, 3, 6, 2]);
    const g = this.glass, cv = $('lkGlass');
    g.cork = 1; g.corkY = 0; g.corkV = 0; g.hx = g.bx = g.x = g.ox = 44; g.hy = g.by = g.y = g.oy = 32; g.vx = g.vy = 0; g.fresh = 3;
    cv.width = Math.round(150 * view.dpr); cv.height = Math.round(230 * view.dpr);
    const box = $('lkSlots'); box.textContent = '';
    this.tabs = Object.keys(SLOTS).map(slot => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = SLOTS[slot].name; b.setAttribute('role', 'tab'); b.onclick = () => { this.slot = slot; Sound.pick(); this.list(); };
      box.appendChild(b); return { slot, b };
    });
    this.list();
  },
  leave() { this.trial = {}; this.fx = []; this.spin = 0; this.apply(); },
  open() { const ids = Object.keys(this.trial).map(s => s + '.' + this.trial[s]).filter(id => !this.owns(id)); return { ids, sum: ids.reduce((n, id) => n + PARTS[id].price, 0) }; },
  list() {
    for (const q of this.tabs) q.b.setAttribute('aria-selected', String(q.slot === this.slot));
    const box = $('lkParts'), look = Store.data.look; box.textContent = '';
    for (const [key, name, price] of SLOTS[this.slot].parts) {
      const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('small'), worn = look[this.slot] === key;
      b.type = 'button'; n.textContent = name; t.textContent = worn ? 'Angelegt' : this.owns(this.slot + '.' + key) ? 'Gehört dir' : price + ' ●';
      b.className = 'part' + ((this.trial[this.slot] || look[this.slot]) === key ? ' on' : ''); b.appendChild(n); b.appendChild(t);
      b.onclick = () => this.wear(this.slot, key); box.appendChild(b);
    }
    const { ids, sum } = this.open(), short = sum - Store.data.wallet.coins;
    $('bLkBuy').hidden = !ids.length; $('bLkBuy').disabled = short > 0;
    $('bLkBuy').textContent = (ids.length > 1 ? ids.length + ' Teile kaufen' : 'Kaufen') + ' für ' + sum.toLocaleString('de-DE') + ' ●';
    $('lkNote').textContent = !ids.length ? 'Tippe ein Teil an, um es anzuprobieren.' : short > 0 ? 'Nur anprobiert. Dir fehlen noch ' + coinText(short) + '.' : 'Nur anprobiert.';
    $('oWild').setAttribute('aria-checked', String(Store.data.wild));
    const saved = $('lkSaved'); saved.textContent = '';
    Store.data.looks.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q ? q.name : 'Platz ' + (i + 1); b.className = q ? 'full' : ''; b.onclick = () => this.edit(i); saved.appendChild(b); });
    this.apply();
  },
  wear(slot, key) {                                       // eigene Teile sitzen sofort, andere nur zur Anprobe
    if (this.owns(slot + '.' + key)) { Store.data.look[slot] = key; delete this.trial[slot]; Store.flush(); } else this.trial[slot] = key;
    Sound.pick(); this.demo(slot); this.list();
  },
  demo(slot) {
    const g = this.glass; g.phiV += 5;
    if (slot === 'cap') { g.corkY = -40; g.corkV = 0; }
    if (slot === 'win') burstConfetti();
    if (slot === 'pour') this.spin = 1.6;
  },
  buy() {
    const { ids, sum } = this.open();
    if (!ids.length || !Wallet.pay(sum)) { Sound.bad(); return; }
    for (const id of ids) { Store.data.own.push(id); Store.data.look[PARTS[id].slot] = PARTS[id].key; }
    this.trial = {}; Store.flush(); Sound.win(); this.list();
  },
  dice() {
    for (const s of Object.keys(SLOTS)) { const own = SLOTS[s].parts.filter(p => this.owns(s + '.' + p[0])); Store.data.look[s] = own[Math.floor(Math.random() * own.length)][0]; }
    this.trial = {}; Store.flush(); Sound.pick(); this.demo(''); this.list();
  },
  edit(i) {                                               // Speicherplatz: anlegen oder mit dem jetzigen Look belegen
    const q = Store.data.looks[i], close = () => $('vLook').classList.remove('on');
    $('kName').value = q ? q.name : 'Look ' + (i + 1); $('bKWear').hidden = !q;
    $('bKWear').onclick = () => { Store.data.look = Object.assign({}, q.look); this.trial = {}; Store.flush(); close(); this.demo(''); this.list(); };
    $('bKSave').onclick = () => { Store.data.looks[i] = { name: String($('kName').value).trim().slice(0, 18) || 'Look ' + (i + 1), look: Object.assign({}, Store.data.look) }; Store.flush(); close(); this.list(); toast('Look gespeichert.'); };
    $('bKNo').onclick = close; $('vLook').classList.add('on');
  },
  step() {
    const g = this.glass;
    if (!g || Screens.seen !== 'look') return;
    g.ox = g.x; g.oy = g.y; g.oth = g.th; g.ophe = g.phe; stepIdle(g); stepLiquid(g);
  },
  draw(a) {                                               // echtes Glas aus derselben Physik auf einer eigenen Fläche
    const g = this.glass;
    if (!g || Screens.seen !== 'look') return;
    const main = ctx, cv = $('lkGlass'), k = view.dpr * 1.12;
    ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(k, 0, 0, k, 25 * view.dpr, 0);
    drawGlass(g, a, -2); this.drawFx(ctx);
    ctx = main;
  },
  tap() { const g = this.glass; g.wig = .5; g.phiV += rand(4, 8) * (Math.random() < .5 ? -1 : 1); Sound.drop(); }
};
