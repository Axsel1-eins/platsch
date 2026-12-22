/* =====================================================================
   STERNE  –  überall dieselben: goldene Gläser voller Farbe
   Der äußerste Stern läuft aus, während man Farbe, Züge oder Kleckse
   verbraucht. Ist er leer, fällt er herunter und der nächste ist dran.
   row: kleine Anzeige im Spiel, big: am Levelende, draw: auf der Leinwand
   ===================================================================== */
const Stars = {
  corners(x, y, R, r = R * .55) { return Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }); },
  trace(put, x, y, R) {                                   // runde Zacken, damit er weich wirkt; put bekommt M, L und Q
    const P = this.corners(x, y, R), at = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; P.forEach((p, i) => { const k = i % 2 ? .12 : .3, a = at(p, P[(i + 9) % 10], k), b = at(p, P[(i + 1) % 10], k); put(i ? 'L' : 'M', a); put('Q', p, b); });
  },
  get path() { if (!this.d) { let d = ''; this.trace((k, ...l) => { d += k + l.map(p => p.map(v => v.toFixed(2)).join(' ')).join(' '); }, 20, 21.2, 18.4); this.d = d + 'Z'; } return this.d; },
  part(i) {
    const d = this.path; return '<svg class="s' + i + '" viewBox="0 0 40 40" aria-hidden="true"><path class="hole" d="' + d + '"/><g clip-path="url(#stClip)"><g class="liq"><path d="M-40 0q5-3.6 10 0t10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0 10 0V46H-40Z"/></g></g><path class="rim" d="' + d + '"/><path class="shine" d="M12.800 17.200q2.400-1 4-4.700"/><path class="fly" d="' + d + '"/></svg>';
  },
  /* fill: wie voll jeder der drei Sterne ist. Wer keinen Inhalt hat, ist verloren. */
  row(el, fill, say) {
    if (!el.dataset.ready) { el.dataset.ready = '1'; el.classList.add('st3'); el.innerHTML = this.part(1) + this.part(2) + this.part(3); } const n = fill.filter(v => v > 0).length, now = fill[Math.max(0, n - 1)];
    el.dataset.stars = String(Math.max(1, n)); el.dataset.low = String(now > 0 && now < .3); fill.forEach((v, i) => el.style.setProperty('--f' + (i + 1), ((1 - clamp(v, 0, 1)) * 31 + (v >= 1 ? -4 : 5)).toFixed(2) + 'px')); el.setAttribute('role', 'img'); el.setAttribute('aria-label', Math.max(1, n) + ' von 3 Sternen' + (say ? '. ' + say : ''));
  },
  big(el, n) { el.classList.add('big3'); el.dataset.stars = String(n); el.innerHTML = [1, 2, 3].map(i => this.part(i)).join(''); el.setAttribute('aria-label', n + ' von 3 Sternen'); el.hidden = !n; },
  shape(c, x, y, R) { c.beginPath(); this.trace((k, a, b) => { if (k === 'M') c.moveTo(a[0], a[1]); else if (k === 'L') c.lineTo(a[0], a[1]); else c.quadraticCurveTo(a[0], a[1], b[0], b[1]); }, x, y, R); c.closePath(); },
  draw(c, x, y, R, fill = 1, time = 0) {                  // auf der Leinwand, fill 0 ist ein leerer Platz
    c.save(); c.lineJoin = 'round'; this.shape(c, x, y, R); c.fillStyle = fill > 0 ? 'rgba(70,38,8,.92)' : 'rgba(10,4,34,.6)'; c.fill();
    if (fill > 0) { c.save(); c.clip(); const h = y + R - 2 * R * fill * (fill < 1 ? .93 : 1.1), g = c.createLinearGradient(0, y - R, 0, y + R); g.addColorStop(0, '#fff2a8'); g.addColorStop(.45, '#ffd23e'); g.addColorStop(1, '#ff9d1f'); c.fillStyle = g; c.beginPath(); c.moveTo(x - R, y + R); for (let i = 0; i <= 8; i++) c.lineTo(x - R + i * R / 4, h + (fill < 1 ? Math.sin(time * 6 + i * 1.1) * R * .07 : 0)); c.lineTo(x + R, y + R); c.closePath(); c.fill(); c.restore(); }
    this.shape(c, x, y, R); c.lineWidth = R * .13; c.strokeStyle = fill > 0 ? '#fff6cf' : 'rgba(255,255,255,.3)'; c.stroke(); if (fill > .55) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = R * .13; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - R * .4, y - R * .2); c.quadraticCurveTo(x - R * .26, y - R * .26, x - R * .17, y - R * .5); c.stroke(); } c.restore();
  }
};
