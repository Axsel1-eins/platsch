/* =====================================================================
   TÄGLICHE BELOHNUNG  –  für jeden Tag ein Fläschchen
   Antippen, es rüttelt, der Korken fliegt, Farbe spritzt heraus und
   dazu die Geschenke. Gutgeschrieben wird schon beim Antippen, das Bild
   danach zeigt es nur.
   ===================================================================== */
const POTIONS = [                                         // Name und zwei Farben, Tag 1 bis 7
  ['Goldtropfen', '#ffd23e', '#ff7a1a'], ['Gute Idee', '#ffe94a', '#ff4f9a'], ['Zeitsprudel', '#3fd8ff', '#3346ff'], ['Neuanfang', '#7dff8a', '#009c8e'],
  ['Luftschloss', '#d3a8ff', '#5a2bff'], ['Dicke Freude', '#ff8a5c', '#ff1f7a'], ['Wundertüte', '#ff5fc0', '#2fc9ff']
];
const Gift = {
  W: 302, H: 206, R: 52, on: false, phase: '', t: 0, time: 0, day: 0, level: 1, phi: 0, phiV: 0, tip: 0, drops: [], cork: null, loot: [], cards: [], pal: null, minute: '',
  get still() { return Prefs.calm || !Prefs.effects; },
  get base() { return this.H - 14; },

  open() {
    const can = Wallet.gift(), d = Wallet.data;
    this.now = !can && d.step === 0 && d.day ? 7 : Wallet.step(); this.day = can ? this.now : (d.step + 6) % 7;
    this.on = true; this.phase = can ? 'wait' : 'rest'; this.t = 0; this.level = can ? 1 : .1; this.tip = 0; this.drops = []; this.loot = []; this.cork = can ? { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, free: false } : null;
    this.pal = new Drop(17); this.pal.x = 42; this.pal.y = this.base; if (!can) this.pal.awake = 30;
    this.pal.c = channels(POTIONS[this.day][1]);
    $('dLoot').textContent = ''; $('dStage').classList.remove('open'); this.cards = []; this.shelf(); this.words(); this.draw();
    $('vDaily').classList.add('on'); $('bDaily').focus({ preventScroll: true });
  },
  close() { this.on = false; $('vDaily').classList.remove('on'); },
  press() {
    if (this.phase === 'wait') { Wallet.take(); this.loot = Wallet.loot; this.t = 0; this.phase = 'shake'; this.words(); if (this.still) this.pop(); else Sound.glug(.3); } else if (this.phase !== 'shake') this.close();
  },
  /* Was an einem Tag drin ist: Bild und Text */
  inside(d) {
    if (d.skin) { const p = Look.gift(); return [p ? { pic: p.id, text: p.name } : { pic: 'coins.300', text: coinText(300) }]; }
    return (d.coins ? [{ pic: 'coins.' + d.coins, text: coinText(d.coins), coins: d.coins }] : []).concat(Object.keys(BONUS).filter(k => d[k]).map(k => ({ pic: 'bonus.' + k, text: d[k] + ' ' + (d[k] === 1 ? BONUS[k].name : BONUS[k].many), many: d[k] })));
  },
  say(i) { return 'Tag ' + (i + 1) + ', ' + POTIONS[i][0] + ': ' + (DAILY[i].skin && Look.gift() ? 'Skin „' + Look.gift().name + '“' : this.inside(DAILY[i]).map(q => q.text).join(' und ')) + '.'; },
  shelf() {                                               // die Reihe der sieben Tage
    const box = $('dList'); box.textContent = '';
    DAILY.forEach((d, i) => {
      const done = i < this.now, e = make('button', 'day' + (done ? ' done' : i === this.now && Wallet.gift() ? ' now' : '')), list = this.inside(d); e.type = 'button';
      if (d.skin && done && Store.data.own.length) { const p = PARTS[Store.data.own[Store.data.own.length - 1]]; if (p) list[0] = { pic: p.id, text: p.name }; }
      e.style.setProperty('--a', POTIONS[i][1]); e.style.setProperty('--b', POTIONS[i][2]); e.setAttribute('aria-label', this.say(i) + (done ? ' Abgeholt.' : ''));
      e.appendChild(make('i', '', done ? '✓' : String(i + 1))); const row = make('span', 'pics'); for (const q of list) { const c = Pics.make(q.pic, d.skin ? 46 : q.pic === 'bonus.extra' ? 42 : list.length > 1 ? 31 : 40, 40); row.appendChild(c); } e.appendChild(row);
      e.appendChild(make('b', '', d.skin ? list[0].text : list.map(q => q.coins ? String(q.coins) : q.many + '×').join(' + ')));
      e.onclick = () => { $('dText').textContent = this.say(i); Sound.pick(); };
      box.appendChild(e);
    });
  },
  left() { const d = new Date(), m = Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4)); return (m >= 60 ? Math.floor(m / 60) + ' Std. ' : '') + m % 60 + ' Min.'; },
  words() {
    const p = POTIONS[this.day], next = (this.day + 1) % 7;
    $('dTitle').textContent = '„' + p[0] + '“'; $('bDaily').disabled = this.phase === 'shake';
    if (this.phase === 'wait') { $('dText').textContent = 'Dein Fläschchen für Tag ' + (this.day + 1) + ' ist da. Tipp es an!'; $('bDaily').textContent = 'Öffnen'; }
    else if (this.phase === 'shake') { $('dText').textContent = 'Gleich …'; $('bDaily').textContent = 'Öffnen'; }
    else {
      $('bDaily').textContent = this.phase === 'rest' ? 'Schließen' : 'Super!'; this.minute = this.left();
      $('dText').textContent = (this.phase === 'rest' ? 'Heute ist schon abgeholt.' : DAILY[this.day].skin && !this.loot[0].coins && this.loot[0].pic.slice(0, 5) !== 'coins' ? 'Gehört dir! Anlegen kannst du es in der Umkleide.' : 'Gehört dir!') + ' „' + POTIONS[next][0] + '“ gibt es in ' + this.minute;
    }
    $('dStage').setAttribute('aria-label', this.phase === 'wait' ? 'Fläschchen öffnen' : 'Schließen');
  },
  pop() {                                                 // der Korken fliegt
    this.phase = 'open'; this.t = 0; this.tip = 0; this.pal.joy = 9; this.pal.awake = 0; this.pal.hop(330); this.phiV += 3;
    if (this.cork) Object.assign(this.cork, { free: true, vx: rand(50, 110), vy: -560, va: rand(7, 12) });
    const box = $('dLoot'); box.textContent = '';
    this.cards = this.loot.map((q, i) => { const e = make('span', 'loot'); e.style.setProperty('--i', String(i)); e.appendChild(Pics.make(q.pic, 74, 66)); const b = make('b', '', q.text); e.appendChild(b); box.appendChild(e); return { e, b, q }; });
    $('dStage').classList.add('open'); this.now = Wallet.data.step || 7; this.shelf(); Sound.win(); burstConfetti();
    if (this.still) { this.cork = null; this.level = .1; this.phase = 'done'; this.words(); this.draw(); return; }
    if (Screens.seen === 'menu') { const [, a, b] = POTIONS[this.day]; for (const [c, x] of [[a, .32], [b, .68]]) Pool.spray(view.cw * x, view.ch * .45, paintOf(c), 24, 420); }      // etwas davon landet auch im Becken
    this.spit(46);
  },
  spit(n) { for (let i = 0; i < n && this.drops.length < 130; i++) { const a = rand(-2.05, -1.09), v = rand(170, 560); this.drops.push({ x: this.W / 2 + rand(-8, 8), y: this.base - 2 * this.R - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(2, 6.5), c: Math.random() < .5 ? 1 : 2 }); } },

  step(dt) {
    if (!this.on) return; if (!$('vDaily').classList.contains('on')) { this.on = false; return; }
    if (this.phase === 'rest' || this.phase === 'done') { if (this.left() !== this.minute) { if (Wallet.gift()) { Wallet.show(); this.open(); } else this.words(); } }      // nach Mitternacht steht gleich das nächste da
    if (this.still) return;
    this.t += dt; this.time += dt; const h = Math.min(dt, .033), k = this.cork;
    this.phiV += (-this.phi * 110 - this.phiV * 2.4) * h; this.phi = clamp(this.phi + this.phiV * h, -.5, .5);
    if (this.phase === 'wait' && this.t > 2.2) { this.t = 0; this.phiV += rand(0, 1) < .5 ? -2.6 : 2.6; this.nudge = .5; }
    this.nudge = Math.max(0, (this.nudge || 0) - h);
    if (this.phase === 'shake') { const q = Math.min(1, this.t / .75); this.tip = Math.sin(this.t * 52) * .13 * q; this.phiV += Math.cos(this.t * 52) * q * 1.6; this.pal.fear = .3; if (this.t > .8) this.pop(); }
    else this.tip = Math.sin(this.nudge * 40) * .05 * this.nudge * 2;
    if (this.phase === 'open') {
      this.level = Math.max(.1, this.level - h * 1.5); if (this.t < .55) this.spit(3);
      for (const c of this.cards) if (c.q.coins) c.b.textContent = coinText(Math.round(c.q.coins * clamp((this.t - .3) / .8, 0, 1)));
      if (this.t > 1.5) { for (const c of this.cards) c.b.textContent = c.q.text; this.phase = 'done'; this.words(); }
    }
    for (const q of this.drops) { q.vy += 980 * h; q.x += q.vx * h; q.y += q.vy * h; } this.drops = this.drops.filter(q => q.y < this.H + 12);
    if (k && k.free) { k.vy += 900 * h; k.x += k.vx * h; k.y += k.vy * h; k.a += k.va * h; if (k.y > this.H) this.cork = null; }
    const p = this.pal; p.step(h); if (this.phase !== 'rest') { p.awake = 0; p.look = [.9, this.phase === 'done' ? -.2 : -.55]; }
    this.draw();
  },

  draw() {
    const cv = $('dPic'), c = cv.getContext('2d'), d = view.dpr * Pad.z, W = this.W, H = this.H, R = this.R, x = W / 2, b = this.base, [, one, two] = POTIONS[this.day], T = this.time;
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
    if (this.phase !== 'rest') {                          // Strahlen dahinter
      c.save(); c.translate(x, b - R); const g = c.createRadialGradient(0, 0, 10, 0, 0, 122); g.addColorStop(0, one); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.globalAlpha = .3; c.rotate(T * .22);
      for (let i = 0; i < 9; i++) { c.rotate(Math.PI * 2 / 9); c.beginPath(); c.moveTo(0, 0); c.lineTo(-24, -160); c.lineTo(24, -160); c.closePath(); c.fill(); } c.restore();
    }
    c.fillStyle = 'rgba(8,2,30,.38)'; c.beginPath(); c.ellipse(x, b + 3, R * .92, 7, 0, 0, 7); c.fill();
    c.save(); c.translate(x, b); c.rotate(this.tip); if (this.phase === 'open' || this.phase === 'done') c.globalAlpha = .45;
    const n = 13, cy = -R - 2, a = Math.asin(n / R), top = cy - R - 30;
    const glass = () => { c.beginPath(); c.moveTo(-n, top); c.lineTo(-n, cy - Math.cos(a) * R); c.arc(0, cy, R, -Math.PI / 2 - a, -Math.PI / 2 + a, true); c.lineTo(n, top); };
    glass(); c.closePath(); c.fillStyle = 'rgba(255,255,255,.1)'; c.fill();
    c.save(); glass(); c.closePath(); c.clip();           // Inhalt: zwei Farben, die umeinander ziehen
    const line = cy + R - this.level * (2 * R + 6), wave = (q, z) => line + Math.tan(this.phi) * q + Math.sin(q * .11 + T * z) * (1.6 + Math.abs(this.phiV) * .5), fill = (dy, z) => { c.beginPath(); c.moveTo(-R - 4, 4); for (let q = -R - 4; q <= R + 4; q += 6) c.lineTo(q, wave(q, z) + dy); c.lineTo(R + 4, 4); c.closePath(); c.fill(); };
    c.fillStyle = one; c.globalAlpha *= .55; fill(-3, -2.3); c.globalAlpha /= .55; const g = c.createLinearGradient(0, line, 0, 0); g.addColorStop(0, one); g.addColorStop(1, two); c.fillStyle = g; fill(0, 3.1);
    c.save(); c.beginPath(); c.moveTo(-R - 4, 4); for (let q = -R - 4; q <= R + 4; q += 6) c.lineTo(q, wave(q, 3.1)); c.lineTo(R + 4, 4); c.closePath(); c.clip();
    for (let i = 0; i < 5; i++) { const w = T * (.5 + i * .13) + i * 2.1, m = 15 + i * 3; c.strokeStyle = i % 2 ? one : two; c.lineWidth = 9 - i; c.globalAlpha *= .6; c.beginPath(); c.arc(Math.cos(w) * 17, cy + 6 + Math.sin(w * 1.2) * 19, m, w, w + 2.6); c.stroke(); c.globalAlpha /= .6; }
    c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 9; i++) { const u = (T * (.16 + i * .021) + i * .37) % 1; c.beginPath(); c.arc(Math.sin(i * 2.4 + T) * R * .62, -4 - u * (2 * R), 1.3 + i % 3, 0, 7); c.fill(); } c.restore();
    c.restore();
    glass(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(-n - 4, top); c.lineTo(n + 4, top); c.lineWidth = 6; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; c.beginPath(); c.arc(0, cy, R - 9, Math.PI * .98, Math.PI * 1.27); c.stroke(); c.beginPath(); c.arc(0, cy, R - 9, Math.PI * 1.33, Math.PI * 1.36); c.stroke();
    const k = this.cork; if (k) {
      c.save(); c.translate(k.x, top - 6 + k.y); c.rotate(k.a); const q = c.createLinearGradient(-11, 0, 11, 0); q.addColorStop(0, '#e2ad6c'); q.addColorStop(1, '#9a6230'); c.fillStyle = q; c.beginPath(); c.moveTo(-13, -11); c.lineTo(13, -11); c.lineTo(10, 11); c.lineTo(-10, 11); c.closePath(); c.fill();
      c.fillStyle = 'rgba(90,48,14,.55)'; for (const [p, r] of [[-6, -4], [3, 2], [6, -6], [-3, 6]]) { c.beginPath(); c.arc(p, r, 1.4, 0, 7); c.fill(); } c.restore();
    }
    c.save(); c.translate(n + 3, top + 14); c.rotate(.2 + this.phi * .7); c.strokeStyle = '#ffe9b8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3, -2); c.lineTo(10, 6); c.stroke(); c.fillStyle = '#fff4d6'; c.beginPath(); c.moveTo(9, 8); c.lineTo(17, 1); c.lineTo(56, 1); c.lineTo(56, 22); c.lineTo(17, 22); c.lineTo(9, 15); c.closePath(); c.fill();
    c.fillStyle = '#3a1d6b'; c.font = '800 12px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Tag ' + (this.day + 1), 36, 12); c.restore();
    c.restore();
    for (const q of this.drops) { const v = Math.hypot(q.vx, q.vy), l = 1 + Math.min(.9, v / 700); c.save(); c.translate(q.x, q.y); c.rotate(Math.atan2(q.vy, q.vx)); c.fillStyle = q.c === 1 ? one : two; c.beginPath(); c.ellipse(0, 0, q.r * l, q.r / l, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-q.r * .2, -q.r * .3 / l, q.r * .25, 0, 7); c.fill(); c.restore(); }
    this.pal.draw(c);
  }
};
