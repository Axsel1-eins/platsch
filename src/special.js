/* =====================================================================
   SPEZIALGLÄSER  –  Texte und Zeichnung; die Regeln stehen in logic.js
   ===================================================================== */
const SPECIALS = {
  L: { name: 'Schloss', tint: '#ffc53d', text: 'Dieses Glas ist zugesperrt. Es öffnet sich, sobald so viele andere Gläser fertig sind, wie die Zahl anzeigt.' },
  F: { name: 'Filter', tint: '', text: 'Dieses Glas nimmt nur eine einzige Farbe an. Welche, zeigt das Zeichen unten am Glas.' },
  V: { name: 'Ventil', tint: '#6fe3ff', text: 'In dieses Glas kannst du nur hineingießen. Heraus kommt nichts mehr, also überlege gut.' },
  Z: { name: 'Zentrifuge', tint: '#ff8df0', text: 'Dieses Glas kann seinen Inhalt einmal pro Level auf den Kopf drehen. Tippe dafür auf den Drehpfeil unten am Glas.' }
};
const BADGE_R = 15;                                       // Plakette unten am Glas, auf kleinen Gläsern im Verhältnis größer
const badgeScale = () => clamp(.95 / view.s, 1, 1.5);

const Special = {
  tint(k) { return k[0] === 'F' ? COLORS[Position.DIGITS.indexOf(k[1])] : SPECIALS[k[0]].tint; },
  // Sagt, warum ein Glas gerade nicht mitspielt; '' = kein besonderer Grund
  why(tubes, a, b) {
    const left = i => Logic.missing(tubes, i), lock = i => 'Dieses Schloss braucht noch ' + (left(i) === 1 ? 'ein fertiges Glas.' : left(i) + ' fertige Gläser.');
    if (left(a)) return lock(a);
    if (b === undefined) return Logic.kind(tubes, a) === 'V' ? 'Aus einem Ventilglas kommt nichts mehr heraus.' : '';
    if (left(b)) return lock(b);
    const k = Logic.kind(tubes, b), A = tubes[a];
    return k[0] === 'F' && A.length && k[1] !== Position.DIGITS[A[A.length - 1]] ? 'Dieser Filter nimmt nur ' + COLOR_NAMES[Position.DIGITS.indexOf(k[1])] + ' an.' : '';
  },
  sync(open) {                                            // sichtbare Schlösser an die Logik angleichen
    glasses.forEach((g, i) => {
      const k = Game.start.kinds && Game.start.kinds[i] || '', n = Logic.missing(Game.tubes, i);
      if (open && g.lock && !n) { g.openT = .7; Sound.cling(); }
      g.no = i; g.kind = k; g.lock = n; g.spun = k === 'Z' && !Logic.canSpin(Game.tubes, i);
    });
  },
  /* Erklärung am Glas: mit der Maus beim Darüberfahren, am Handy durch langes Drücken */
  over: -1, timer: 0,
  hover(i) {
    if (i >= 0 && !(glasses[i] && glasses[i].kind)) i = -1;
    if (i === this.over) return;
    this.hide(); this.over = i;
    if (i >= 0) this.timer = setTimeout(() => this.info(i), 280);
  },
  hold(i) {
    clearTimeout(this.timer);
    if (i >= 0 && glasses[i].kind) this.timer = setTimeout(() => { if (Game.sel === i) Game.drop(); this.info(i); this.timer = setTimeout(() => this.hide(), 5000); this.held = true; }, 480);
  },
  release() { if (!this.held && this.over < 0) clearTimeout(this.timer); this.held = false; },
  hide() { clearTimeout(this.timer); this.over = -1; this.held = false; $('info').classList.remove('on'); },
  describe(i) {
    const g = glasses[i], k = g.kind;
    if (k[0] === 'L') return g.lock ? SPECIALS.L.text + ' Es fehl' + (g.lock === 1 ? 't noch eines.' : 'en noch ' + g.lock + '.') : 'Dieses Schloss ist offen. Das Glas ist jetzt ganz normal.';
    if (k[0] === 'F') return 'Dieses Glas nimmt nur ' + COLOR_NAMES[Position.DIGITS.indexOf(k[1])] + ' an.';
    if (k === 'Z' && Game.tubes.used >> i & 1) return 'Die Zentrifuge ist in diesem Level schon benutzt. Das Glas ist jetzt ganz normal.';
    return SPECIALS[k[0]].text;
  },
  info(i) {
    const g = glasses[i];
    if (!g || !g.kind || Screens.now !== 'game') return;
    const e = $('info'), x = g.hx * view.s, top = (g.hy - 10) * view.s, low = (g.hy + DEPTH + 18) * view.s;
    this.put($('iIcon'), g.kind, g.lock, g.kind === 'Z' && !!(Game.tubes.used >> i & 1)); $('iName').textContent = SPECIALS[g.kind[0]].name; $('iText').textContent = this.describe(i);
    e.style.setProperty('--tint', this.tint(g.kind)); e.classList.add('on');
    const r = e.getBoundingClientRect(), above = top - r.height > 70;
    e.style.left = clamp(x - r.width / 2, 8, Math.max(8, view.cw - r.width - 8)) + 'px';
    e.style.top = (above ? top - r.height : Math.min(low, view.ch - r.height - 8)) + 'px';
  },
  // Beim ersten Auftauchen einer Art erklärt ein Fenster, was sie kann.
  introduce() {
    if (Screens.seen !== 'game' || Game.free === 'level' || Game.free === 'position' || Game.free === 'duel' || !Game.start.kinds) return;
    const k = Game.start.kinds.map(x => x && x[0]).find(x => x && !Store.data.known.includes(x));
    if (!k) return;
    Store.data.known.push(k); Store.flush();
    const n = Game.start.kinds.findIndex(x => x && x[0] === k);
    this.put($('aIcon'), Game.start.kinds[n], Logic.missing(Game.start, n)); $('aIcon').hidden = false;
    Ask.open('Neu: ' + SPECIALS[k].name, SPECIALS[k].text, 'Verstanden', null).then(() => this.introduce());
  },

  /* Symbole, gezeichnet um den Nullpunkt in einem Kreis mit Radius 15. n: Zahl am Schloss, used: Zentrifuge verbraucht */
  disc(c, rim, light, dark) {
    c.fillStyle = 'rgba(8,2,30,.45)'; c.beginPath(); c.arc(0, 2, 16.2, 0, 7); c.fill();
    const g = c.createLinearGradient(0, -15, 0, 15); g.addColorStop(0, light); g.addColorStop(1, dark);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill(); c.strokeStyle = rim; c.lineWidth = 2.4; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 11.9, 3.7, 5.3); c.stroke();
  },
  icon(c, k, n, used, spin) {
    c.save(); c.lineCap = c.lineJoin = 'round';
    if (k[0] === 'L') {
      c.fillStyle = 'rgba(8,2,30,.4)'; c.beginPath(); c.ellipse(0, 16, 14, 3, 0, 0, 7); c.fill();
      const bow = () => { c.beginPath(); c.moveTo(-8, 0); c.lineTo(-8, -6); c.arc(0, -6, 8, Math.PI, 0); c.lineTo(8, 0); };
      bow(); c.strokeStyle = '#5b6079'; c.lineWidth = 6.4; c.stroke(); bow(); c.strokeStyle = '#e9edfb'; c.lineWidth = 3.6; c.stroke();
      const g = c.createLinearGradient(0, -3, 0, 16); g.addColorStop(0, '#ffe58a'); g.addColorStop(.5, '#ffc02e'); g.addColorStop(1, '#e08a00');
      c.beginPath(); c.moveTo(-10, -3); c.arcTo(14, -3, 14, 16, 4); c.arcTo(14, 16, -14, 16, 5); c.arcTo(-14, 16, -14, -3, 5); c.arcTo(-14, -3, 14, -3, 4); c.closePath(); c.fillStyle = g; c.fill(); c.strokeStyle = '#7a4a00'; c.lineWidth = 1.8; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-9, -.2); c.lineTo(9, -.2); c.stroke();
      c.fillStyle = '#3a2000';
      if (n) { c.font = '900 16px "Segoe UI", Roboto, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 0, 7.6); }
      else { c.beginPath(); c.arc(0, 5, 2.7, 0, 7); c.fill(); c.fillRect(-1.3, 6, 2.6, 6); }
    } else if (k[0] === 'F') {                             // Trichter in der erlaubten Farbe, darunter ein Tropfen
      const tint = this.tint(k);
      this.disc(c, '#fff', '#4a3590', '#1c0d44');
      c.beginPath(); c.moveTo(-9.5, -8.5); c.lineTo(9.5, -8.5); c.lineTo(2.6, .5); c.lineTo(2.6, 4.5); c.lineTo(-2.6, 4.5); c.lineTo(-2.6, .5); c.closePath();
      c.strokeStyle = '#fff'; c.lineWidth = 3.6; c.stroke(); c.fillStyle = tint; c.fill();
      c.beginPath(); c.arc(0, 9.6, 2.5, 0, 7); c.lineWidth = 2.2; c.stroke(); c.fill();
    } else if (k === 'V') {                                // Pfeil durch die offene Klappe hinein, der Rückweg ist zu
      this.disc(c, '#6fe3ff', '#1f8fc4', '#0b3a6b');
      const arrow = () => { c.beginPath(); c.moveTo(0, -9.5); c.lineTo(0, 2); c.moveTo(-5.8, -3); c.lineTo(0, 3); c.lineTo(5.8, -3); c.moveTo(-8, 8.5); c.lineTo(8, 8.5); };
      arrow(); c.strokeStyle = 'rgba(4,24,56,.75)'; c.lineWidth = 6; c.stroke(); arrow(); c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.stroke();
    } else {                                               // Zentrifuge: zwei Pfeile im Kreis
      if (used) this.disc(c, '#a7a3bd', '#6d6886', '#3c3752'); else this.disc(c, '#ffb3f6', '#e14fd0', '#7a1590');
      c.save(); c.rotate(used ? 0 : spin || 0);
      if (used) { c.strokeStyle = '#fff'; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-6, .5); c.lineTo(-1.5, 5); c.lineTo(6.5, -4.5); c.stroke(); }
      else for (const w of [0, Math.PI]) {
        c.save(); c.rotate(w);
        for (const [style, wide] of [['rgba(60,4,70,.6)', 5.6], ['#fff', 3.1]]) { c.strokeStyle = style; c.lineWidth = wide; c.beginPath(); c.arc(0, 0, 7.6, .35, 2.25); c.stroke(); }
        c.translate(7.6 * Math.cos(2.45), 7.6 * Math.sin(2.45)); c.rotate(2.45 + Math.PI / 2);
        c.beginPath(); c.moveTo(4.6, 0); c.lineTo(-2.6, -5); c.lineTo(-2.6, 5); c.closePath(); c.fillStyle = '#fff'; c.fill();
        c.restore();
      }
      c.restore();
    }
    c.restore();
  },
  put(cv, k, n, used) {                                   // Symbol groß in einem Fenster zeigen
    const c = cv.getContext('2d'), size = 58, d = view.dpr;
    cv.width = cv.height = Math.round(size * d); c.setTransform(d * 1.6, 0, 0, d * 1.6, size * d / 2, size * d / 2);
    this.icon(c, k, n, used, .3);
  },

  draw(g) {                                               // im Koordinatensystem des Glases, nach der Vorderseite
    const k = g.kind;
    if (!k) return;
    const tint = this.tint(k), c = ctx, used = k === 'Z' && g.spun, fade = g.lock ? 1 : (g.openT || 0) / .7;
    if (k[0] === 'L' && !(fade > 0)) return;              // offen: ein ganz normales Glas
    c.save(); c.lineCap = c.lineJoin = 'round';
    const wall = () => { c.beginPath(); c.moveTo(-23.5, 8); c.lineTo(-23.5, CY); c.arc(0, CY, 23.5, Math.PI, 0, true); c.lineTo(23.5, 8); };
    c.globalAlpha = g.alpha * (used ? .3 : k[0] === 'L' ? fade : 1);
    wall(); c.strokeStyle = 'rgba(12,4,40,.55)'; c.lineWidth = 5.4; c.stroke(); wall(); c.strokeStyle = tint; c.lineWidth = 3.4; c.stroke();
    if (k[0] === 'F') {
      pill(c, -27, 7, 54, 9); c.fillStyle = tint; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke();
      if (volume(g) < .5) { c.save(); c.translate(0, 82); c.scale(2.3, 2.3); c.globalAlpha = g.alpha * .4; c.fillStyle = tint; c.fill(SYMBOLS[Position.DIGITS.indexOf(k[1])], 'evenodd'); c.restore(); }
    }
    if (k === 'V') for (const d of [-1, 1]) {             // zwei Klappen, die nur nach innen aufgehen
      c.beginPath(); c.moveTo(d * 21, 5); c.lineTo(d * 21, 11); c.lineTo(d * 2.5, 21); c.lineTo(d * 2.5, 17); c.closePath();
      c.fillStyle = '#6fe3ff'; c.fill(); c.strokeStyle = '#eafcff'; c.lineWidth = 1.3; c.stroke();
    }
    c.globalAlpha = g.alpha * (k[0] === 'L' ? fade : 1);
    if (k[0] === 'L') {                                   // Kettenglieder über Kreuz, beim Öffnen fallen sie auseinander
      const off = (1 - fade) * 46;
      for (const d of [-1, 1]) for (let i = 0; i < 7; i++) {
        const t = (i + .5) / 7, x = d * lerp(-22, 22, t) + d * off, y = lerp(36, 100, t) + off * .5;
        c.save(); c.translate(x, y); c.rotate(Math.atan2(64, d * 44)); c.beginPath(); c.ellipse(0, 0, 6.4, i % 2 ? 1.6 : 3.8, 0, 0, 7);
        c.strokeStyle = '#4a4f68'; c.lineWidth = 4.2; c.stroke(); c.strokeStyle = '#dfe4f5'; c.lineWidth = 2; c.stroke(); c.restore();
      }
      const z = Math.min(1.25, badgeScale()); c.translate(0, 64 + off); c.scale(z, z); this.icon(c, k, g.lock);
    } else {
      const z = badgeScale(); c.translate(0, DEPTH - 1); c.scale(z, z); this.icon(c, k, 0, used, Prefs.calm ? .3 : clock * 1.2);
    }
    c.restore();
  },
  whirl(g) {                                              // Strudel im Glas, während die Zentrifuge dreht
    if (!(g.whirl > 0)) return;
    const f = Math.sin(Math.PI * clamp(1 - g.whirl / .7, 0, 1));
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,' + .75 * f + ')'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) { const w = g.whirl * 26 + i * 1.3; ctx.beginPath(); ctx.ellipse(0, 40 + i * 21, 17, 5.5, 0, w, w + 3.6); ctx.stroke(); }
    ctx.restore();
  }
};
