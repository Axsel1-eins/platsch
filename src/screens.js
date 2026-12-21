/* =====================================================================
   BILDSCHIRME  –  Startmenü, Levelübersicht, Einstellungen, Pause
   Jeder Wechsel ist ein Schritt im Browserverlauf, damit die Zurück-Taste
   von Browser und Handy zum vorherigen Bildschirm führt.
   ===================================================================== */
const Screens = {
  names: ['menu', 'game', 'levels', 'settings'], stack: ['menu'],
  seen: 'menu', timer: 0,                                 // seen: was gerade zu sehen ist, hinkt beim Wechsel kurz hinterher
  get now() { return this.stack[this.stack.length - 1]; },

  init() {
    this.record('replaceState');
    window.addEventListener('popstate', e => {
      const s = e.state && e.state.screens;
      const depth = this.stack.length;
      this.stack = Array.isArray(s) && s.length && s.every(n => this.names.includes(n)) ? s.slice() : ['menu'];
      this.up = this.stack.length < depth;
      this.show();
    });
    this.show(true);
  },
  record(how) { try { window.history[how]({ screens: this.stack.slice() }, ''); this.native = true; } catch (e) { this.native = false; } },
  go(name) {
    if (this.now === name) return;
    if (this.stack[this.stack.length - 2] === name) { this.back(); return; }
    this.stack.push(name);
    this.record('pushState'); this.up = false;
    this.show();
  },
  back(steps) {
    const n = Math.min(steps || 1, this.stack.length - 1);
    if (n < 1) return;
    if (this.native) { window.history.go(-n); return; }   // popstate zeigt dann den Bildschirm
    this.stack.length -= n; this.up = true; this.show();
  },
  home() { this.back(this.stack.length - 1); },

  show(first) {                                           // Spielzustand sofort, das Bild wechselt hinter dem Farbvorhang
    const s = this.now;
    for (const id of ['vPause', 'vWin', 'vStuck', 'vCode']) $(id).classList.remove('on');
    if (Ask.cancel) Ask.cancel();
    if (s !== 'game') { clearTimeout(Game.timer); confetti = []; Game.drop(); Runner.stop('left-game'); }
    if (s === 'game') { if (Game.won) Game.load(); else Game.checkStuck(); }
    if (first || Prefs.calm || !Prefs.effects || document.hidden) { this.reveal(); return; }
    Curtain.start(this.up);
    document.body.classList.add('turning');
    if (!this.timer) this.timer = setTimeout(() => this.reveal(), Curtain.COVER * 1000);
  },
  reveal() {
    const s = this.seen = this.now;
    clearTimeout(this.timer); this.timer = 0;
    document.body.classList.remove('turning');
    document.body.dataset.screen = s;
    for (const [id, name] of [['sMenu', 'menu'], ['sLevels', 'levels'], ['sSettings', 'settings']]) $(id).hidden = s !== name;
    Paint.buttons();
    if (s === 'menu') { Paint.title(); Menu.show(); }
    if (s === 'levels') Overview.show();
    if (s === 'settings') Settings.show();
    Curtain.open();
  },

  play1() { if (this.now !== 'game') this.go('game'); },      // für die API: Spielfeld zeigen, ohne die Stellung zu ändern
  play() { if (Game.won || Game.free) Game.load(); this.go('game'); },
  playLevel(level) {
    if (level > Store.data.max) return;
    if (level === Store.data.current.level) Game.load(); else Game.open({ level, free: 'replay' });
    this.go('game');
  },
  pause(on) { if (this.now === 'game') { Game.drop(); $('vPause').classList.toggle('on', on); if (on) { $('tPause').textContent = Game.title(); $('bResume').focus({ preventScroll: true }); } } }
};

/* Rückfrage mit zwei Knöpfen; eine neue ersetzt die alte. */
const Ask = {
  cancel: null,
  open(title, text, yes, no) {
    if (this.cancel) this.cancel();
    return new Promise(done => {
      const end = ok => { this.cancel = null; $('vAsk').classList.remove('on'); $('bAskYes').onclick = $('bAskNo').onclick = null; done(ok); };
      this.cancel = () => end(false);
      $('aTitle').textContent = title; $('aText').textContent = text;
      $('bAskYes').textContent = yes; $('bAskNo').textContent = no || 'Abbrechen';
      $('bAskYes').onclick = () => end(true); $('bAskNo').onclick = () => end(false);
      $('vAsk').classList.add('on'); $('bAskNo').focus({ preventScroll: true });
    });
  }
};

/* Startmenü: echte Gläser aus derselben Physik, ein Tipp bringt sie zum Schwappen. */
const Menu = {
  glasses: [], s: 1, wait: 1, streams: [], cycle: null, pause: 1.5,
  show() {
    const d = Store.data, run = d.current.moves.length > 0;
    $('tPlay').textContent = d.current.level === 1 && !run ? 'Spielen' : 'Weiterspielen';
    $('tPlaySub').textContent = 'Level ' + d.current.level.toLocaleString('de-DE');
    if (!this.glasses.length) this.glasses = [[0, 0, 7], [2, 3, 3], [1, 8, 8, 1], [5, 9], [6, 6, 2, 2], [4, 0, 4]].map(newGlass);
    this.layout();
  },
  layout() {
    const rect = e => e.getBoundingClientRect(), all = this.glasses, wide = view.cw >= 700;
    if (!all.length) return;
    $('sMenu').classList.toggle('wide', wide);
    const spots = [];
    if (wide) {                                           // links und rechts neben den Knöpfen
      const c = rect($('menuCol')), room = Math.max(60, c.left), each = room > 330 ? 3 : 2;
      this.s = Math.min(room / (each * 62 + 30), view.ch / 260, 2.4);
      for (let i = 0; i < each * 2; i++) {
        const left = i < each, k = i % each, mid = left ? c.left / 2 : (c.right + view.cw) / 2;
        spots.push([mid + (k - (each - 1) / 2) * 66 * this.s, view.ch / 2 - 88 * this.s + (k % 2 ? 14 : -14) * this.s]);
      }
    } else {                                              // eine Reihe zwischen Titel und Knöpfen
      const r = rect($('menuGap')), n = 5;
      this.s = Math.max(.2, Math.min(view.cw / (n * 62 + 24), (r.height - 16) / 196));
      for (let i = 0; i < n; i++) spots.push([view.cw / 2 + (i - (n - 1) / 2) * Math.min(66 * this.s, view.cw / n), r.top + r.height / 2 - 86 * this.s + (i % 2 ? 7 : -7) * this.s]);
    }
    this.streams = []; if (this.cycle) this.cycle.stream = null;
    all.forEach((g, i) => {
      g.off = !spots[i];
      if (g.off) return;
      g.hx = g.bx = g.x = g.ox = spots[i][0] / this.s; g.hy = g.by = g.y = g.oy = spots[i][1] / this.s; g.vx = g.vy = 0; g.fresh = 3;
    });
  },
  step() {
    for (const g of this.glasses) { g.ox = g.x; g.oy = g.y; g.oth = g.th; g.ophe = g.phe; stepIdle(g); stepLiquid(g); }
    if (Prefs.calm) return;
    this.flow();
    this.wait -= DT;
    if (this.wait <= 0) { this.wait = rand(.7, 1.8); this.jolt(this.glasses[Math.floor(Math.random() * this.glasses.length)], rand(1.5, 4)); }
  },
  /* Reihum läuft ein Glas unten aus und wird von oben mit anderen Farben neu gefüllt. */
  flow() {
    for (const q of this.streams) q.step(DT);
    this.streams = this.streams.filter(q => !q.gone);
    if (!Prefs.effects) return;
    if (!this.cycle) {
      this.pause -= DT;
      const ready = this.glasses.filter(g => !g.off && g !== this.lastOne);
      if (this.pause <= 0 && ready.length) this.drain(ready[Math.floor(Math.random() * ready.length)]);
      return;
    }
    const k = this.cycle, g = k.g, s = this.s, x = g.hx * s;
    if (g.off) { this.cycle = null; return; }
    if (k.mode === 'drain') {
      const low = g.layers[0];
      if (k.stream && (!low || k.stream.c !== low.c)) { k.stream.on = false; k.stream = null; }
      if (!low) { k.mode = 'fill'; k.t = .7; return; }
      if (!k.stream) this.streams.push(k.stream = new Stream(x, (g.hy + DEPTH - 2) * s, view.ch + 20, 9 * s, low.c));
      low.v -= .8 * DT;
      if (low.v <= .004) g.layers.shift();
      return;
    }
    if ((k.t -= DT) > 0) return;
    const p = k.plan[0];
    if (!p) { this.cycle = null; this.lastOne = g; this.pause = rand(1.2, 3); return; }
    const surface = (g.hy + levelFor(0, 1, volume(g) * UNIT) + 3) * s;
    if (!k.stream) this.streams.push(k.stream = new Stream(x, -12, surface, 9 * s, p.c));
    for (const q of this.streams) if (q.y0 < 0) q.y1 = surface;
    if (!k.stream.landed && !p.started) return;
    if (!p.started) { p.started = true; g.layers.push({ c: p.c, v: 0 }); }
    const v = Math.min(p.v, .95 * DT);
    g.layers[g.layers.length - 1].v += v; p.v -= v; g.phiV += rand(-.16, .16);
    if (p.v <= 0) { k.stream.on = false; k.stream = null; k.plan.shift(); }
  },
  drain(g) {
    const used = g.layers.map(l => l.c), plan = [];
    for (const v of [[1, 2], [2, 1], [1, 1, 1], [2, 2]][Math.floor(rand(0, 3.99))]) {
      let c; do c = VIVID[Math.floor(Math.random() * VIVID.length)]; while (used.includes(c));
      used.push(c); plan.push({ c, v });
    }
    this.cycle = { g, mode: 'drain', plan, stream: null, t: 0 };
  },
  drawStreams(c) { for (const q of this.streams) q.draw(c, Flows.time); },
  jolt(g, v) {
    g.phiV += v * (Math.random() < .5 ? -1 : 1);
    if (Prefs.effects && g.bubbles.length < 8) for (let i = 0; i < 3; i++) g.bubbles.push({ x: rand(-9, 9), y: rand(130, 160), v: 0, up: rand(38, 75), r: rand(.9, 2.3), t: 0, f: rand(0, 6) });
  },
  tap(px, py) {
    for (const g of this.glasses) {
      if (g.off || Math.abs(px / this.s - g.hx) > 32 || Math.abs(py / this.s - g.hy - 80) > 110) continue;
      g.wig = .5; this.jolt(g, 5); Sound.drop();
      if (!this.cycle && !Prefs.calm && Prefs.effects) this.drain(g);                  // angetippt läuft es aus
      return;
    }
  }
};

/* Levelübersicht: nur sichtbare Reihen stehen im Dokument, so bleibt sie auch bei Tausenden Leveln schnell. */
const Overview = {
  CELL: 84, cols: 4, count: 0, cells: new Map(), from: -1, to: -1,
  show() {
    const list = $('lvList'), d = Store.data;
    let stars = 0;
    for (const k of Object.keys(d.results)) if (!d.results[k].engine) stars += d.results[k].stars;
    $('lvStars').textContent = stars.toLocaleString('de-DE');
    for (const c of this.cells.values()) c.remove();
    this.cells.clear(); this.from = this.to = -1;
    this.cols = Math.max(3, Math.min(10, Math.floor((list.clientWidth - 24) / this.CELL)));
    this.count = Math.min(LEVEL_MAX, Math.max(this.count, Math.min(d.max, 300000) + 60));
    this.size();
    list.scrollTop = Math.max(0, (Math.floor((d.current.level - 1) / this.cols) + .5) * this.CELL - list.clientHeight / 2);
    this.draw();
  },
  size() { $('lvGrid').style.height = Math.ceil(this.count / this.cols) * this.CELL + 'px'; $('lvGrid').style.width = this.cols * this.CELL + 'px'; },
  draw() {
    if (Screens.seen !== 'levels') return;
    const list = $('lvList'), end = Math.ceil(this.count / this.cols);
    if (list.scrollTop + list.clientHeight * 2 > end * this.CELL && this.count < 400000) { this.count += 60; this.size(); }
    const from = Math.max(0, Math.floor(list.scrollTop / this.CELL) - 2), to = Math.min(Math.ceil(this.count / this.cols), from + Math.ceil(list.clientHeight / this.CELL) + 5);
    if (from === this.from && to === this.to) return;
    this.from = from; this.to = to;
    for (const [n, c] of this.cells) { const row = Math.floor((n - 1) / this.cols); if (row < from || row >= to) { c.remove(); this.cells.delete(n); } }
    for (let n = from * this.cols + 1; n <= Math.min(this.count, to * this.cols); n++) if (!this.cells.has(n)) this.cells.set(n, this.cell(n));
  },
  cell(n) {
    const d = Store.data, r = d.results[n], open = n <= d.max, boss = n % 10 === 0, b = document.createElement('button');
    b.type = 'button'; b.disabled = !open;
    b.className = 'lv' + (boss ? ' boss' : '') + (r ? ' done' : '') + (n === d.current.level ? ' now' : '');
    b.style.left = (n - 1) % this.cols * this.CELL + 'px'; b.style.top = Math.floor((n - 1) / this.cols) * this.CELL + 'px';
    const zone = COLORS[VIVID[Math.floor((n - 1) / 10) % VIVID.length]];           // alle zehn Level eine neue Farbe
    b.style.setProperty('--zone', mix(zone, '#1b0f45', .62)); b.style.setProperty('--zone-line', zone);
    const add = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; b.appendChild(s); };
    add('n', String(n));
    if (r) { add(r.engine ? 'st eng' : 'st', '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars)); add('mv', r.engine ? 'Engine' : r.moves + ' Züge'); }
    else add('mv', open ? 'offen' : boss ? 'Boss' : '');
    b.setAttribute('aria-label', (boss ? 'Boss-Level ' : 'Level ') + n + (r ? ', geschafft in ' + r.moves + ' Zügen, ' + r.stars + ' von 3 Sternen' + (r.engine ? ', mit Engine' : '') : open ? ', offen' : ', gesperrt'));
    b.onclick = () => Screens.playLevel(n);
    $('lvGrid').appendChild(b);
    return b;
  }
};

const Settings = {
  rows: { oSound: 'sound', oEffects: 'effects', oCalm: 'calm' },
  show() {
    const on = { sound: Sound.on, effects: Prefs.effects, calm: Prefs.calm };
    for (const id of Object.keys(this.rows)) $(id).setAttribute('aria-checked', String(on[this.rows[id]]));
    for (const l of Store.LABELS) $('oLabel-' + l).setAttribute('aria-checked', String(Store.data.settings.labels === l));
  },
  toggle(name) {
    if (name === 'sound') Game.toggleSound();
    else { Store.data.settings[name] = !Prefs[name]; Store.flush(); }
    Sound.pick(); this.show();
  },
  label(l) { Store.data.settings.labels = l; Store.flush(); Sound.pick(); this.show(); },
  code(mode) {
    const out = mode === 'export', t = $('cText');
    $('cTitle').textContent = out ? 'Spielstand sichern' : 'Spielstand laden';
    $('cInfo').textContent = out ? 'Kopiere diesen Code und bewahre ihn auf. Er enthält deinen ganzen Fortschritt.' : 'Füge einen gesicherten Code ein. Dein jetziger Fortschritt wird dabei ersetzt.';
    t.value = out ? Store.write() : ''; t.readOnly = out;
    $('bCodeOk').textContent = out ? 'Kopieren' : 'Laden';
    $('bCodeOk').onclick = () => out ? this.copy(t) : this.restore(t.value);
    $('vCode').classList.add('on'); t.focus({ preventScroll: true }); if (out) t.select();
  },
  async copy(t) {
    let ok = false;
    try { await navigator.clipboard.writeText(t.value); ok = true; } catch (e) { t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } }
    toast(ok ? 'Code kopiert.' : 'Kopieren nicht möglich. Markiere den Code und kopiere ihn von Hand.');
  },
  restore(text) {
    const d = Store.readCode(text);
    if (!d) { toast('Das ist kein gültiger Spielstand-Code.'); return; }
    this.replace(d); $('vCode').classList.remove('on');
    toast('Spielstand geladen: Level ' + d.current.level + '.');
  },
  replace(d) { Store.data = d; Store.flush(); Sound.on = d.sound; Overview.count = 0; Game.load(); this.show(); },
  async wipe() {
    if (!await Ask.open('Fortschritt löschen?', 'Alle Level, Sterne und Einstellungen gehen verloren. Das lässt sich nicht rückgängig machen.', 'Löschen')) return;
    this.replace(Store.fresh()); toast('Der Fortschritt ist gelöscht.');
  }
};
