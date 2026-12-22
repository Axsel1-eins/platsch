/* =====================================================================
   FARBKREISLAUF  –  Farbe strömt im Startmenü von oben in das Becken.
   Zu Beginn ist das Becken leer und durchsichtig. Die Strahlen rinnen über
   die Menüknöpfe, färben das Wasser, die Farben mischen sich, der Pegel steigt.
   Die Strömung im Becken steht in pool.js.
   ===================================================================== */
const SPRING = -14;                                       // hier oben, außerhalb des Bildes, beginnt jeder Strahl

const Acts = {
  front: [], rain: [], back: [],                          // einzelne Strahlen davor, frei auf die Tasten, ganz hinten
  next: 1, nextBack: .3,
  get most() { return clamp(Math.round(view.cw / 85), 4, 6); },        // so viele freie Strahlen zugleich
  get mostBack() { return clamp(Math.round(view.cw / 70), 5, 12); },   // so viele ferne Strahlen zugleich

  reset() { this.front = []; this.rain = []; this.back = []; this.next = .8; this.nextBack = .3; },      // nach einer Größenänderung ruhig neu beginnen
  step() {
    this.drizzle();
    for (const name of ['back', 'front', 'rain']) { for (const q of this[name]) q.step(DT); this[name] = this[name].filter(q => !q.gone); }
  },
  drizzle() {                                             // freie Strahlen auf die oberste Taste und dünne, dunklere ganz hinten
    for (const [list, flow] of [[this.rain, 30], [this.back, 12]]) for (const q of list) if (q.on) { q.left -= DT; Pool.add(q.w * flow * DT); if (q.left <= 0) q.on = false; }
    const b = Menu.rects[0];
    if (!b) return;
    if ((this.next -= DT) <= 0) { this.next = rand(.5, 1.3); this.pour(this.rain, this.most, b.left + 26, b.right - 26, rand(9, 17), 38, rand(3, 6)); }
    if ((this.nextBack -= DT) <= 0) { this.nextBack = rand(.25, .8); this.pour(this.back, this.mostBack, 6, view.cw - 6, rand(4, 8), 22, rand(3.5, 8)); }
  },
  pour(list, most, from, to, w, gap, left) {              // neuer Strahl an einer freien Stelle, sonst später noch einmal
    if (list.length >= most) return;
    for (let i = 0; i < 9; i++) {
      const x = rand(from, to);
      if (!Ledges.clear(x, w) || list.some(q => Math.abs(q.x - x) < gap)) continue;
      const q = this.run(list, x, SPRING, w, Paint.next()); q.left = left; q.far = list === this.back;
      return;
    }
  },
  run(list, x, y0, w, c) { const q = new Fall(x, y0, w, c); list.push(q); return q; }
};

/* Von der Seite gesehen: Farbe kann weder vor noch hinter einer Taste vorbei. Sie landet oben auf der ersten Taste,
   läuft dort zur Seite, über die Ecke und fällt daneben ins Becken. So berührt sie immer nur eine Taste. */
const Ledges = {
  ROUND: 14, rects: [], tops: [],                         // Eckenradius der Tasten; Menütasten; Tasten und Münzen am oberen Rand
  layout() {
    const rect = id => $(id).getBoundingClientRect();
    this.rects = ['bPlay', 'bModes', 'bLevels', 'bMix', 'bShop', 'bLook', 'bDuel', 'bBuild'].map(rect);
    this.tops = ['tCoinBox', 'bSettings', 'bGift'].map(rect);
    return this.rects;
  },
  under(x, w, y) {                                        // oberste Taste unter einem Strahl oder null; 1 px Spielraum, Tasten sind nicht auf Bruchteile gleich breit
    let best = null;
    for (const r of this.rects) if (x + w / 2 > r.left + 1 && x - w / 2 < r.right - 1 && r.top >= y - 1 && (!best || r.top < best.top)) best = r;
    return best;
  },
  source(x, w) {                                          // Strahlen von oben beginnen unter einer Taste am oberen Rand, nicht dahinter
    return this.tops.reduce((y, r) => x + w / 2 + 3 > r.left && x - w / 2 - 3 < r.right ? Math.max(y, r.bottom) : y, SPRING);
  },
  clear(x, w) { return this.source(x, w) === SPRING; }
};
class Fall extends Stream {
  constructor(x, y0, w, c, v0) { super(x, y0, y0, w, c, v0); this.pool = true; this.ledge = null; this.films = null; this.aim(); }
  aim() {
    if (!this.films) this.ledge = Ledges.under(this.x, this.w, this.y0);
    this.y1 = this.ledge ? this.ledge.top - 1 : Pool.y(this.x) + 5;
  }
  get gone() { return !this.on && this.tail >= this.y1 && (!this.films || this.films.every(m => m.kid && m.kid.gone)); }
  step(dt) {
    this.aim(); super.step(dt);
    if (!this.ledge) { if (this.landed && this.tail < this.y1) Pool.hit(this, dt); return; }
    const b = this.ledge;
    if (this.landed && !this.films) {                     // dünner Strahl zur näheren Seite, dicker Schwall nach beiden
      const near = this.x - b.left < b.right - this.x ? -1 : 1, thick = this.far ? 3.5 : clamp(this.w * .55, 5, 10);
      this.films = (this.w > 20 ? [-1, 1] : [near]).map(dir => ({ dir, thick, from: clamp(this.x, b.left + Ledges.ROUND, b.right - Ledges.ROUND), head: 0, tail: 0, kid: null }));
    }
    for (const m of this.films || []) {
      const len = this.length(m), v = 330 * dt;
      m.head = Math.min(len, m.head + v);
      if (!this.on && this.tail >= this.y1) m.tail = Math.min(len, m.tail + v);
      if (m.head >= len && !m.kid) { m.kid = new Fall((m.dir < 0 ? b.left : b.right) + m.dir * m.thick / 2, b.top + Ledges.ROUND, m.thick, this.c, 190); m.kid.far = this.far; }
      if (m.kid) { if (m.tail >= len) m.kid.on = false; m.kid.step(dt); }
    }
  }
  length(m) { const b = this.ledge, edge = m.dir < 0 ? b.left + Ledges.ROUND : b.right - Ledges.ROUND; return Math.abs(edge - m.from) + Math.PI / 2 * (Ledges.ROUND + m.thick / 2); }
  draw(c, time) {
    super.draw(c, time);
    const b = this.ledge, R = Ledges.ROUND;
    for (const m of this.films || []) {
      if (m.head - m.tail > .5) {
        const edge = m.dir < 0 ? b.left + R : b.right - R, half = m.thick / 2;
        const path = off => { c.beginPath(); c.moveTo(m.from, b.top - half - off); c.lineTo(edge, b.top - half - off); c.arc(edge, b.top + R, R + half + off, -Math.PI / 2, m.dir < 0 ? -Math.PI : 0, m.dir < 0); };
        c.save(); c.lineCap = 'butt'; c.lineJoin = 'round';
        c.setLineDash([m.head - m.tail, 9999]); c.lineDashOffset = -m.tail; path(0); c.strokeStyle = this.paint; c.lineWidth = m.thick + 1.5; c.stroke();
        c.beginPath(); c.fillStyle = this.paint;      // runde Spitze der vorrückenden Farbe
        if (!m.kid && m.head < Math.abs(edge - m.from)) { c.arc(m.from + m.dir * m.head, b.top - half, half + .7, 0, 7); c.fill(); }
        if (m.tail === 0 && this.landed) { c.beginPath(); c.ellipse(clamp(this.x, b.left + R, b.right - R), b.top, Math.min(this.w, 40) * .5 + 7, m.thick + 3, 0, Math.PI, 2 * Math.PI); c.fill(); }   // kleiner Wulst am Auftreffpunkt
        if (m.kid && m.tail === 0) { c.globalAlpha *= this.far ? .16 : .45; c.setLineDash([18, 34]); c.lineDashOffset = -time * 210; path(1); c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.stroke(); }
        c.restore();
      }
      if (m.kid) m.kid.draw(c, time);
    }
  }
}
