/* =====================================================================
   SPEZIALGLÄSER  –  Texte und Zeichnung; die Regeln stehen in logic.js
   ===================================================================== */
const SPECIALS = {
  L: { name: 'Schloss', tint: '#ffc53d', text: 'Dieses Glas ist zugesperrt. Es öffnet sich, sobald so viele andere Gläser fertig sind, wie die Zahl anzeigt.' },
  F: { name: 'Filter', tint: '', text: 'Dieses Glas nimmt nur eine einzige Farbe an. Welche, zeigt das Zeichen unten am Glas.' },
  V: { name: 'Ventil', tint: '#6fe3ff', text: 'In dieses Glas kannst du nur hineingießen. Heraus kommt nichts mehr, also überlege gut.' },
  Z: { name: 'Zentrifuge', tint: '#ff8df0', text: 'Dieses Glas kann seinen Inhalt einmal pro Level auf den Kopf drehen. Tippe dafür auf den Drehpfeil unten am Glas.' }
};
const BADGE_R = 13;                                       // Plakette unten am Glas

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
      g.kind = k; g.lock = n; g.spun = k === 'Z' && !Logic.canSpin(Game.tubes, i);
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
    $('iName').textContent = SPECIALS[g.kind[0]].name; $('iText').textContent = this.describe(i);
    e.style.setProperty('--tint', this.tint(g.kind)); e.classList.add('on');
    const r = e.getBoundingClientRect(), above = top - r.height > 70;
    e.style.left = clamp(x - r.width / 2, 8, Math.max(8, view.cw - r.width - 8)) + 'px';
    e.style.top = (above ? top - r.height : Math.min(low, view.ch - r.height - 8)) + 'px';
  },
  // Beim ersten Auftauchen einer Art erklärt ein Fenster, was sie kann.
  introduce() {
    if (Screens.seen !== 'game' || Game.free === 'level' || Game.free === 'position' || !Game.start.kinds) return;
    const k = Game.start.kinds.map(x => x && x[0]).find(x => x && !Store.data.known.includes(x));
    if (!k) return;
    Store.data.known.push(k); Store.flush();
    Ask.open('Neu: ' + SPECIALS[k].name, SPECIALS[k].text, 'Verstanden', null).then(() => this.introduce());
  },

  draw(g) {                                               // im Koordinatensystem des Glases, nach der Vorderseite
    const k = g.kind;
    if (!k) return;
    const tint = this.tint(k), c = ctx;
    c.save(); c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = tint; c.lineWidth = 3.2; c.globalAlpha = g.alpha * (k === 'Z' && g.spun ? .35 : .95);
    c.beginPath(); c.moveTo(-23.5, 6); c.lineTo(-23.5, CY); c.arc(0, CY, 23.5, Math.PI, 0, true); c.lineTo(23.5, 6); c.stroke();
    if (k[0] === 'F') { pill(c, -26, 7, 52, 8); c.fillStyle = tint; c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.2; c.stroke(); }
    if (k === 'V') {                                      // zwei Klappen, die nur nach innen aufgehen
      c.lineWidth = 3; c.beginPath(); c.moveTo(-19, 7); c.lineTo(-3, 17); c.moveTo(19, 7); c.lineTo(3, 17); c.stroke();
    }
    const fade = g.lock ? 1 : (g.openT || 0) / .7;
    if (k[0] === 'L' && fade > 0) {
      const off = (1 - fade) * 46;
      c.globalAlpha = g.alpha * fade; c.strokeStyle = '#d9dcec'; c.lineWidth = 5; c.setLineDash([7, 5]);
      c.beginPath(); c.moveTo(-23 - off, 34); c.lineTo(23 - off, 100); c.moveTo(23 + off, 34); c.lineTo(-23 + off, 100); c.stroke();
      c.setLineDash([]); c.translate(0, 67 + off);
      c.strokeStyle = '#eef0fb'; c.lineWidth = 4; c.beginPath(); c.arc(0, -8, 8, Math.PI, 0); c.lineTo(8, -2); c.moveTo(-8, -8); c.lineTo(-8, -2); c.stroke();
      c.fillStyle = '#ffc53d'; c.fillRect(-14, -3, 28, 23); c.strokeStyle = '#8a5a00'; c.lineWidth = 1.6; c.strokeRect(-14, -3, 28, 23);
      c.fillStyle = '#3a2300'; c.font = '800 19px "Segoe UI", Roboto, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(g.lock || ''), 0, 9.5);
    } else if (k[0] !== 'L') {
      c.translate(0, DEPTH); c.beginPath(); c.arc(0, 0, BADGE_R, 0, 7);
      c.fillStyle = k[0] === 'F' ? tint : '#241052'; c.fill(); c.strokeStyle = k[0] === 'F' ? '#fff' : tint; c.lineWidth = 2; c.stroke();
      if (k[0] === 'F') { const s = SYMBOLS[Position.DIGITS.indexOf(k[1])]; c.lineWidth = 2.6; c.strokeStyle = 'rgba(20,8,45,.85)'; c.stroke(s); c.fillStyle = '#fff'; c.fill(s, 'evenodd'); }
      if (k === 'V') { c.lineWidth = 2.8; c.beginPath(); c.moveTo(0, -7); c.lineTo(0, 6); c.moveTo(-5, 1); c.lineTo(0, 6.5); c.lineTo(5, 1); c.stroke(); }
      if (k === 'Z') {
        if (!g.spun && !Prefs.calm) c.rotate(clock * 1.2);
        c.lineWidth = 2.6; for (const w of [0, Math.PI]) { c.beginPath(); c.arc(0, 0, 6.6, w + .5, w + 2.7); c.stroke(); const x = 6.6 * Math.cos(w + 2.7), y = 6.6 * Math.sin(w + 2.7); c.save(); c.translate(x, y); c.rotate(w + 2.7 + Math.PI / 2); c.beginPath(); c.moveTo(-3.5, -3.6); c.lineTo(1.2, 0); c.lineTo(-3.5, 3.6); c.stroke(); c.restore(); }
      }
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
