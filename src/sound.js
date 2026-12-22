/* =====================================================================
   TON  –  alles per Web Audio erzeugt
   ===================================================================== */
const Sound = {
  on: true, ctx: null, master: null, hiss: null, hissF: null,
  unlock() {
    if (!this.on) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = this.ctx = new AC();
        this.master = c.createGain(); this.master.gain.value = .5; this.master.connect(c.destination);
        const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
        this.hissF = c.createBiquadFilter(); this.hissF.type = 'bandpass'; this.hissF.Q.value = 1.6; this.hissF.frequency.value = 600;
        this.hiss = c.createGain(); this.hiss.gain.value = 0;
        src.connect(this.hissF); this.hissF.connect(this.hiss); this.hiss.connect(this.master); src.start();
      }
      if (this.ctx.state === 'suspended') { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); }
    } catch (e) { this.ctx = null; }
  },
  ready() { return this.on && this.ctx && this.ctx.state === 'running'; },
  tone(f0, f1, len, vol, type, delay) {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.012, len / 4));
    g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + len + .02);
  },
  flow(amount, fill) {                                    // Rauschen des Strahls, einmal pro Bild
    if (!this.ctx || !this.hiss) return;
    const t = this.ctx.currentTime;
    this.hiss.gain.setTargetAtTime(this.on ? amount * .075 : 0, t, .04);
    this.hissF.frequency.setTargetAtTime(420 + 1100 * fill, t, .06);
  },
  glug(fill) { if (document.hidden) return; const f = (230 + 620 * fill) * rand(.9, 1.14); this.tone(f, f * 1.55, rand(.06, .1), .2); },
  pick() { this.tone(520, 700, .07, .12); },
  drop() { this.tone(480, 330, .08, .1); },
  knock(k) { const v = clamp(k, .1, 1), f = rand(150, 210); this.tone(f, f * .55, .06 + .05 * v, .3 * v, 'triangle'); },
  boom() { this.tone(170, 34, .55, .5); this.tone(420, 60, .3, .22, 'triangle'); for (let i = 0; i < 6; i++) this.tone(rand(260, 620), rand(500, 900), .07, .1, 'sine', .08 + i * rand(.05, .09)); },
  bad() { this.tone(170, 110, .16, .24, 'triangle'); this.tone(150, 95, .16, .2, 'triangle', .1); },
  cling() { [1568, 2349, 3136, 4186].forEach((f, i) => this.tone(f, f * .999, .9 - i * .15, .17 / (i + 1), 'sine', i * .035)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { this.tone(f, f, .34, .2, 'triangle', i * .12); this.tone(f * 2, f * 2, .22, .05, 'sine', i * .12); }); }
};
